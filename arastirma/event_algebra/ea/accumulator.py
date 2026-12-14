"""Kriptografik katman: kanonik olay kodlaması, SHA-256 hash zinciri, Merkle Mountain Range.

Rₙ = H(Rₙ₋₁ || Eₙ)  — sıralı bütünlük (Lamport 1981; Haber & Stornetta 1991).
MMR                  — eklemeli Merkle ormanı; O(log n) kapsama kanıtı (P. Todd; FlyClient 2020).
Alan ayrımı (domain separation): yaprak 0x00, iç düğüm 0x01, tepe torbalama 0x02.

NOT: Bu yapı olayların SIRASINI ve BÜTÜNLÜĞÜNÜ taahhüt eder. Fiyat hesaplamaz, hash'ten veri geri
gelmez ve kaynağın (borsanın) doğru veri yayınladığını kanıtlamaz.
"""
from __future__ import annotations

import hashlib
import json

import numpy as np

EVENT_DTYPE = np.dtype([("id", "<i8"), ("t", "<i8"), ("p", "<i8"), ("q", "<i8"), ("s", "i1")])  # 33 bayt


def encode_events(tr, a: int, b: int) -> bytes:
    rec = np.empty(b - a, dtype=EVENT_DTYPE)
    rec["id"] = tr["id"][a:b]
    rec["t"] = tr["time_us"][a:b]
    rec["p"] = tr["price_c"][a:b]
    rec["q"] = tr["qty_s"][a:b]
    rec["s"] = tr["side"][a:b]
    return rec.tobytes()


def H(*parts: bytes) -> bytes:
    h = hashlib.sha256()
    for x in parts:
        h.update(x)
    return h.digest()


def hash_chain(buf: bytes, rec_size: int = EVENT_DTYPE.itemsize, R0: bytes = b"\x00" * 32,
               keep_every: int = 0):
    """Rₙ = SHA256(Rₙ₋₁ || Eₙ). keep_every>0 ise her keep_every olayda kökü kaydeder."""
    R = R0
    kept = []
    sha = hashlib.sha256
    mv = memoryview(buf)
    n = len(buf) // rec_size
    for i in range(n):
        h = sha(R)
        h.update(mv[i * rec_size:(i + 1) * rec_size])
        R = h.digest()
        if keep_every and (i + 1) % keep_every == 0:
            kept.append(R)
    return R, kept


class MMR:
    def __init__(self):
        self.levels: list[list[bytes]] = [[]]

    @staticmethod
    def leaf_hash(data: bytes) -> bytes:
        return H(b"\x00", data)

    def append_leaf(self, leaf: bytes):
        self.levels[0].append(leaf)
        h = 0
        while len(self.levels[h]) % 2 == 0:
            if len(self.levels) == h + 1:
                self.levels.append([])
            L, R = self.levels[h][-2], self.levels[h][-1]
            self.levels[h + 1].append(H(b"\x01", L, R))
            h += 1

    def size(self):
        return len(self.levels[0])

    def peaks(self):
        """(yükseklik, hash) — yüksekten alçağa."""
        out = []
        for h in range(len(self.levels) - 1, -1, -1):
            if len(self.levels[h]) % 2 == 1:
                out.append((h, self.levels[h][-1]))
        return out

    @staticmethod
    def bag(peaks):
        acc = None
        for _, ph in peaks:
            acc = ph if acc is None else H(b"\x02", acc, ph)
        return acc

    def root(self):
        return self.bag(self.peaks())

    def node_count(self):
        return sum(len(l) for l in self.levels)

    def prove(self, i: int):
        path = []
        h, j = 0, i
        while True:
            sib = j ^ 1
            parent_exists = h + 1 < len(self.levels) and (j >> 1) < len(self.levels[h + 1])
            if not parent_exists:
                break
            path.append((sib < j, self.levels[h][sib]))  # (kardeş solda mı, hash)
            j >>= 1
            h += 1
        peak = (h, self.levels[h][j])
        return {"leaf_index": i, "path": path, "peak": peak, "peaks": self.peaks()}

    @staticmethod
    def verify(leaf: bytes, proof, root: bytes) -> bool:
        x = leaf
        for left, sib in proof["path"]:
            x = H(b"\x01", sib, x) if left else H(b"\x01", x, sib)
        if x != proof["peak"][1]:
            return False
        if not any(ph == x for _, ph in proof["peaks"]):
            return False
        return MMR.bag(proof["peaks"]) == root

    @staticmethod
    def proof_bytes(proof):
        return 32 * (len(proof["path"]) + len(proof["peaks"])) + 8


def checkpoint_commitment(mmr_root: bytes, chain_head: bytes, n_events: int, sig_modp, sig_float, params: dict):
    """Cₖ = SHA256("EA/1" || MMR kökü || zincir başı || n || mod-p imza || float imza || parametreler)."""
    mp = b"".join(np.asarray(l, dtype="<u8").tobytes() for l in sig_modp)
    fl = b"".join(np.asarray(l, dtype="<f8").tobytes() for l in sig_float)
    pj = json.dumps(params, sort_keys=True, separators=(",", ":")).encode()
    return H(b"EA/1", mmr_root, chain_head, int(n_events).to_bytes(8, "little"), mp, fl, pj)
