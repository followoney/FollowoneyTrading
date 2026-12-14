"""DENEY 5 — Tarihsel sorgular: hangi model neyi KESİN, neyi YAKLAŞIK, neyi HİÇ cevaplar?

Modeller: Ham (ikili), OHLC 1 dk, İmza paketleri (N=3) [+segment ağacı], Monoid çarpımı
(OHLCV paket özeti + segment ağacı), Halka tampon (son K işlem/hareket), Fiyat→sayı haritası,
Count-Min taslağı, MMR (doğrulama).
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
import hashlib
from ortak import *  # noqa: F403
from ea import tensor as T
from ea import signature as SG
from ea import accumulator as AC
from ea.monoid import OHLCV, SegmentTree, SigElem

DAY0_US = 1795910400000000
PACKET = 1000


class CountMin:
    def __init__(self, w=1 << 14, dd=4, seed=7):
        self.w, self.d = w, dd
        rng = np.random.default_rng(seed)
        self.a = rng.integers(1, 2 ** 31 - 1, dd)
        self.b = rng.integers(0, 2 ** 31 - 1, dd)
        self.tab = np.zeros((dd, w), dtype=np.int64)

    def _h(self, x):
        x = np.asarray(x, dtype=np.int64)
        return ((self.a[:, None] * (x[None, :] % (2 ** 31 - 1)) + self.b[:, None]) % (2 ** 31 - 1)) % self.w

    def add(self, keys):
        h = self._h(keys)
        for r in range(self.d):
            np.add.at(self.tab[r], h[r], 1)

    def query(self, key):
        h = self._h([key])
        return int(min(self.tab[r, h[r, 0]] for r in range(self.d)))


def timed(f, reps=5):
    best = 1e9
    out = None
    for _ in range(reps):
        t0 = time.perf_counter()
        out = f()
        best = min(best, time.perf_counter() - t0)
    return out, best * 1e6


def main():
    tr = trades()
    n = len(tr["id"])
    Df, idx = increments(tr)
    price = tr["price_c"]
    qty = tr["qty_s"]
    t = tr["time_us"]
    side = tr["side"]
    T_end = int(t[-1])
    J = (n + PACKET - 1) // PACKET
    tb = np.minimum(np.arange(J + 1, dtype=np.int64) * PACKET, n)
    sb = np.searchsorted(idx, tb)
    sb[-1] = Df.shape[0]

    # --- yapıları kur (süreleri ölç)
    build = {}
    with Timer() as tm:
        W = 1440
        edges = DAY0_US + np.arange(W + 1, dtype=np.int64) * 60_000_000
        cb = np.searchsorted(t, edges)
        c1 = [OHLCV.of_trades(price[cb[w]:cb[w + 1]], qty[cb[w]:cb[w + 1]], side[cb[w]:cb[w + 1]], t[cb[w]:cb[w + 1]]) for w in range(W)]
    build["ohlc_1m"] = tm.s
    with Timer() as tm:
        pk_ohlc = [OHLCV.of_trades(price[tb[j]:tb[j + 1]], qty[tb[j]:tb[j + 1]], side[tb[j]:tb[j + 1]], t[tb[j]:tb[j + 1]]) for j in range(J)]
        ohlc_tree = SegmentTree(pk_ohlc, OHLCV.identity())
    build["packet_ohlc_tree"] = tm.s
    N = 3
    with Timer() as tm:
        pk_sig = [SG.sig_block(Df[sb[j]:sb[j + 1]], N) for j in range(J)]
        sig_tree = SegmentTree([SigElem(P) for P in pk_sig], SigElem(T.one(4, N)))
    build["packet_sig_N3_tree"] = tm.s
    with Timer() as tm:
        uniq, cnt = np.unique(price, return_counts=True)
        price_map = dict(zip(uniq.tolist(), cnt.tolist()))
    build["price_count_map"] = tm.s
    with Timer() as tm:
        cms = CountMin()
        cms.add(price)
    build["count_min"] = tm.s
    K = 1000
    ring = {k: tr[k][-K:].copy() for k in ("time_us", "price_c", "qty_s", "side")}
    moves_idx = np.nonzero(np.diff(price))[0] + 1
    move_ring = price[moves_idx[-101:]].copy()   # son 100 hareketi tanımlayan 101 fiyat
    with Timer() as tm:
        mmr = AC.MMR()
        leaves = []
        for j in range(J):
            lf = AC.MMR.leaf_hash(AC.encode_events(tr, tb[j], tb[j + 1]))
            leaves.append(lf)
            mmr.append_leaf(lf)
        root = mmr.root()
    build["mmr"] = tm.s

    sizes = {
        "raw33": 33 * n, "ohlc_1m": 64 * W, "packet_ohlc_tree": 64 * 2 * ohlc_tree.n,
        "packet_sig_N3": 8 * T.sig_size(4, N) * J, "packet_sig_N3_tree": 8 * T.sig_size(4, N) * 2 * sig_tree.n,
        "price_count_map": 12 * len(price_map), "count_min": cms.tab.nbytes, "ring_1000": 25 * K,
        "move_ring_101": 8 * 101, "mmr_nodes": 32 * mmr.node_count(),
    }
    Q = {}

    # Q1: son 24 saatin en yüksek fiyatı
    lo = T_end - 24 * 3600 * 1_000_000
    a = int(np.searchsorted(t, lo))
    truth, us_raw = timed(lambda: int(price[a:].max()))
    oh, us_oh = timed(lambda: max(c.h for c in c1 if c.n and c.t1 >= lo))
    Q["Q1_max_24h"] = {"truth": truth / 100,
                       "raw": {"answer": truth / 100, "exact": True, "us": us_raw},
                       "ohlc_1m": {"answer": oh / 100, "exact": oh == truth, "us": us_oh},
                       "signature_only": {"answer": None, "exact": False,
                                          "note": "maks polinom olmayan bir yol fonksiyoneli; sonlu N ile kesin değil (bkz. D3-A)"},
                       "monoid_tree": {"answer": None}}
    v, us_tree = timed(lambda: ohlc_tree.query(int(np.searchsorted(tb, a, side='right') - 1), J)[0].h)
    Q["Q1_max_24h"]["monoid_tree"] = {"answer": v / 100, "exact": v == truth, "us": us_tree}
    # Q1b: hizasız 90 dk pencere
    hi_end = DAY0_US + int((17 * 3600 + 43 * 60 + 21.5) * 1e6)
    hi_lo = hi_end - 90 * 60 * 1_000_000
    a2, b2 = int(np.searchsorted(t, hi_lo)), int(np.searchsorted(t, hi_end))
    truth2 = int(price[a2:b2].max())
    w0, w1 = int((hi_lo - DAY0_US) // 60_000_000), int((hi_end - DAY0_US) // 60_000_000)
    oh2 = max(c.h for c in c1[w0:w1 + 1] if c.n)
    # monoid: tam paketler ağaçtan + kenar paketler ham (hibrit)
    ja = int(np.searchsorted(tb, a2, side="right"))
    jb = int(np.searchsorted(tb, b2, side="right")) - 1

    def hybrid():
        mid = ohlc_tree.query(ja, jb)[0].h if jb > ja else -1
        edge = max(int(price[a2:tb[ja]].max()) if tb[ja] > a2 else -1, int(price[tb[jb]:b2].max()) if b2 > tb[jb] else -1)
        return max(mid, edge)
    hv, us_h = timed(hybrid)
    Q["Q1b_max_unaligned_90min"] = {"truth": truth2 / 100,
                                    "ohlc_1m": {"answer": oh2 / 100, "exact": oh2 == truth2,
                                                "note": "1 dk kenar mumları pencere dışını da kapsar → üst sınır"},
                                    "hybrid_tree_plus_raw_edges": {"answer": hv / 100, "exact": hv == truth2, "us": us_h,
                                                                   "raw_trades_touched": int((tb[ja] - a2) + (b2 - tb[jb]))}}

    # Q2: son 1000 işlemin toplam hacmi
    truth, us_raw = timed(lambda: int(qty[-1000:].sum()))
    rv, us_ring = timed(lambda: int(ring["qty_s"].sum()))
    aligned_last = int(sum(qty[tb[J - 1]:tb[J]]))
    S_last, us_sig = timed(lambda: float(T.coeff(pk_sig[-1], (2,), 4)))
    Q["Q2_volume_last_1000"] = {"truth_btc": truth / 1e8,
                                "raw": {"answer": truth / 1e8, "exact": True, "us": us_raw},
                                "ring_buffer_1000": {"answer": rv / 1e8, "exact": rv == truth, "us": us_ring},
                                "packet_signature": {"answer": S_last, "exact": False,
                                                     "note": f"son paket {tb[J]-tb[J-1]} işlem (n mod 1000 = {n % 1000}); hizalı değil",
                                                     "us": us_sig},
                                "ohlc_1m": {"answer": None, "exact": False, "note": "işlem sayısıyla hizalı değil"}}

    # Q3: 60000.00 seviyesindeki işlem sayısı
    lvl = 6_000_000
    truth, us_raw = timed(lambda: int(np.sum(price == lvl)))
    mv, us_map = timed(lambda: price_map.get(lvl, 0))
    cv, us_cms = timed(lambda: cms.query(lvl))
    Q["Q3_count_at_60000"] = {"truth": truth,
                              "raw": {"answer": truth, "exact": True, "us": us_raw},
                              "price_count_map": {"answer": mv, "exact": mv == truth, "us": us_map, "bytes": sizes["price_count_map"]},
                              "count_min_sketch": {"answer": cv, "exact": cv == truth, "us": us_cms, "bytes": sizes["count_min"],
                                                   "bound": f"≤ gerçek + (e/w)·n = +{np.e/cms.w*n:.0f} (olasılık ≥ 1-e^-4)"},
                              "signature": {"answer": None, "exact": False, "note": "sayım ölçüsü ≠ polinom moment; sonlu N yetmez"},
                              "ohlc": {"answer": None, "exact": False}}

    # Q4: son 100 fiyat hareketinin sırası — imza sırayı AYIRT eder ama GERİ VERMEZ
    last_moves = np.diff(price[moves_idx[-101:]])
    truth_seq = last_moves.tolist()
    rng = np.random.default_rng(1)
    base_inc = np.zeros((100, 2))
    base_inc[:, 0] = 1.0
    base_inc[:, 1] = last_moves / 100.0
    S0 = SG.sig_block(base_inc, 3)
    distinct = 0
    for _ in range(1000):
        perm = rng.permutation(100)
        Sp = SG.sig_block(base_inc[perm], 3)
        if T.max_abs_diff(Sp, S0) > 1e-9:
            distinct += 1
    Q["Q4_order_last_100_moves"] = {"raw": {"exact": True}, "move_ring_101": {"exact": True, "bytes": sizes["move_ring_101"]},
                                    "signature_N3_detects_permutation": f"{distinct}/1000",
                                    "signature_N3_can_reconstruct": False,
                                    "note": "Hareket-indeksli (t,p) yolunun N=3 imzası 14 sayıdır; 100 hareketin sırası "
                                            "100! olasılıktan birini seçmek için ≥ log2(100!) ≈ 525 bit ister. Sıra değişimi "
                                            "algılanır (imza farklı) fakat sıra geri elde edilemez.",
                                    "first_10_moves_cents": truth_seq[:10]}

    # Q5: tarihsel hareket doğrulanabilir mi? (paket 2000)
    j = 2000
    data_j = AC.encode_events(tr, tb[j], tb[j + 1])
    proof = mmr.prove(j)
    ok, us_v = timed(lambda: AC.MMR.verify(AC.MMR.leaf_hash(data_j), proof, root))
    tampered = bytearray(data_j)
    rec = np.frombuffer(bytes(tampered), dtype=AC.EVENT_DTYPE).copy()
    rec["p"][500] += 1          # tek işlemde 1 sent
    bad = AC.MMR.verify(AC.MMR.leaf_hash(rec.tobytes()), proof, root)
    # imza tabanlı kontrol (aynı sahte veri)
    from ea import embed as EM
    sub = {k: tr[k].copy() for k in ("time_us", "price_c", "qty_s", "side")}
    sub["price_c"][tb[j] + 500] += 1
    Dt, _ = EM.event_increments(sub, tb[j], tb[j + 1])
    sig_detect = T.max_abs_diff(SG.sig_block(Dt, N), pk_sig[j]) > 0
    Q["Q5_verify_packet_2000"] = {"mmr_valid_genuine": ok, "mmr_valid_tampered_1cent": bad, "verify_us": us_v,
                                  "proof_bytes": AC.MMR.proof_bytes(proof), "proof_path_len": len(proof["path"]),
                                  "signature_detects_1cent_change": bool(sig_detect),
                                  "note": "İmza dürüst hatayı yakalar; ama çarpışma üretilebilir (bkz. D6) → kanıt değildir."}
    out = {"build_secs": build, "structure_bytes": sizes, "queries": Q, "mmr_root": root.hex()}
    for k, v in Q.items():
        print(k, json.dumps(v, ensure_ascii=False, default=str)[:400])
    dump("d5_sorgu.json", out)


if __name__ == "__main__":
    main()
