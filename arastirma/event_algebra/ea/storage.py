"""Depolama biçimleri ve gerçek bayt maliyetleri.

  raw_binary       : 33 bayt/işlem (id, t, p, q, s) — kayıpsız
  delta_varint     : id-farkı, zaman-farkı, fiyat-farkı (zigzag) + LEB128 varint; miktar lot cinsinden;
                     taraf bitleri paketli. Kayıpsız, gidiş-dönüş doğrulanır.
  delta_varint+lzma: yukarıdakinin sütun-sütun LZMA'sı
  gorilla_bits     : Pelkonen ve ark. (2015) kuralları ile BİT SAYIMI (fiyat XOR + zaman delta-of-delta).
                     Bit akışı yazılmaz; yalnız boyut kesin hesaplanır (bkz. belgeler).
"""
from __future__ import annotations

import lzma
import zlib

import numpy as np


# ------------------------------------------------------------------ varint
def zigzag(x):
    x = np.asarray(x, dtype=np.int64)
    return ((x << 1) ^ (x >> 63)).astype(np.uint64)


def unzigzag(u):
    u = np.asarray(u, dtype=np.uint64)
    return ((u >> np.uint64(1)).astype(np.int64)) ^ (-(u & np.uint64(1)).astype(np.int64))


def varint_encode(u) -> bytes:
    u = np.asarray(u, dtype=np.uint64)
    nbytes = np.ones(len(u), dtype=np.int64)
    v = u >> np.uint64(7)
    while np.any(v):
        nbytes += (v > 0)
        v = v >> np.uint64(7)
    total = int(nbytes.sum())
    out = np.zeros(total, dtype=np.uint8)
    starts = np.concatenate([[0], np.cumsum(nbytes)[:-1]])
    v = u.copy()
    for j in range(int(nbytes.max())):
        sel = nbytes > j
        byte = (v[sel] & np.uint64(0x7F)).astype(np.uint8)
        more = nbytes[sel] > j + 1
        out[starts[sel] + j] = byte | (more.astype(np.uint8) << 7)
        v[sel] = v[sel] >> np.uint64(7)
    return out.tobytes()


def varint_decode(buf: bytes, n: int):
    b = np.frombuffer(buf, dtype=np.uint8)
    ends = np.nonzero(b < 0x80)[0]
    assert len(ends) == n
    starts = np.concatenate([[0], ends[:-1] + 1])
    lens = ends - starts + 1
    out = np.zeros(n, dtype=np.uint64)
    for j in range(int(lens.max())):
        sel = lens > j
        out[sel] |= (b[starts[sel] + j] & 0x7F).astype(np.uint64) << np.uint64(7 * j)
    return out


# ------------------------------------------------------------------ işlem kodeki
def encode_trades(tr, a=0, b=None):
    b = len(tr["id"]) if b is None else b
    ids, t, p, q, s = (tr["id"][a:b], tr["time_us"][a:b], tr["price_c"][a:b], tr["qty_s"][a:b], tr["side"][a:b])
    assert np.all(q % 1000 == 0)
    head = np.array([ids[0], t[0], p[0]], dtype="<i8").tobytes()
    cols = {
        "id": varint_encode(zigzag(np.diff(ids) - 1)),
        "time": varint_encode(np.diff(t).astype(np.uint64)),
        "price": varint_encode(zigzag(np.diff(p))),
        "qty": varint_encode((q // 1000).astype(np.uint64)),
        "side": np.packbits(s > 0).tobytes(),
    }
    return head, cols, b - a


def decode_trades(head, cols, n):
    h = np.frombuffer(head, dtype="<i8")
    ids = np.concatenate([[h[0]], h[0] + np.cumsum(unzigzag(varint_decode(cols["id"], n - 1)) + 1)])
    t = np.concatenate([[h[1]], h[1] + np.cumsum(varint_decode(cols["time"], n - 1).astype(np.int64))])
    p = np.concatenate([[h[2]], h[2] + np.cumsum(unzigzag(varint_decode(cols["price"], n - 1)))])
    q = varint_decode(cols["qty"], n).astype(np.int64) * 1000
    s = np.where(np.unpackbits(np.frombuffer(cols["side"], dtype=np.uint8))[:n] == 1, 1, -1).astype(np.int8)
    return {"id": ids, "time_us": t, "price_c": p, "qty_s": q, "side": s}


def compressed_sizes(cols):
    return {
        "zlib9": {k: len(zlib.compress(v, 9)) for k, v in cols.items()},
        "lzma": {k: len(lzma.compress(v, preset=9 | lzma.PRESET_EXTREME)) for k, v in cols.items()},
    }


# ------------------------------------------------------------------ Gorilla bit sayımı
def gorilla_float_bits(x):
    """Pelkonen ve ark. 2015, §4.1.2: XOR sıkıştırma. İlk değer 64 bit."""
    u = np.asarray(x, dtype=np.float64).view(np.uint64)
    xo = (u[1:] ^ u[:-1]).astype(np.uint64)
    bits = 64
    prev_lz, prev_tz = 65, 65   # başlangıçta "pencere yok"
    xs = xo.tolist()
    for v in xs:
        if v == 0:
            bits += 1
            continue
        lz = 64 - v.bit_length()
        tz = (v & -v).bit_length() - 1
        lz = min(lz, 31)
        if prev_lz <= 64 and lz >= prev_lz and tz >= prev_tz:
            bits += 2 + (64 - prev_lz - prev_tz)
        else:
            bits += 2 + 5 + 6 + (64 - lz - tz)
            prev_lz, prev_tz = lz, tz
    return bits


def gorilla_ts_bits(t):
    """§4.1.1 delta-of-delta kova kodlaması (zaman damgaları burada µs)."""
    t = np.asarray(t, dtype=np.int64)
    if len(t) < 3:
        return 64 * len(t)
    dd = np.diff(np.diff(t))
    bits = 64 + 14  # ilk damga + ilk delta (makaledeki 14 bit; taşarsa daha fazla)
    a = np.abs(dd)
    bits += int(np.sum(dd == 0)) * 1
    m1 = (dd != 0) & (dd >= -63) & (dd <= 64)
    m2 = ~m1 & (dd != 0) & (dd >= -255) & (dd <= 256)
    m3 = ~m1 & ~m2 & (dd != 0) & (dd >= -2047) & (dd <= 2048)
    m4 = (dd != 0) & ~m1 & ~m2 & ~m3
    bits += int(m1.sum()) * (2 + 7) + int(m2.sum()) * (3 + 9) + int(m3.sum()) * (4 + 12)
    big = a[m4] >= 2 ** 31
    bits += int((~big).sum()) * (4 + 32) + int(big.sum()) * (4 + 64)
    return bits
