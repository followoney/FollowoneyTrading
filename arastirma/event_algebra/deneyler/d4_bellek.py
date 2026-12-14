"""DENEY 4 — Bellek / sıkıştırma: aynı gün, farklı biçimler, GERÇEK bayt sayıları."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
import zipfile
from ortak import *  # noqa: F403
from ea import data as DA
from ea import tensor as T
from ea import signature as SG
from ea import storage as ST
from ea import accumulator as AC

DAY0_US = 1795910400000000
PACKET = 1000


def ohlc_bytes(tr, tf_s):
    W = 86400 // tf_s
    edges = DAY0_US + np.arange(W + 1, dtype=np.int64) * tf_s * 1_000_000
    tb = np.searchsorted(tr["time_us"], edges)
    rows = []
    for w in range(W):
        a, b = tb[w], tb[w + 1]
        if b <= a:
            continue
        p = tr["price_c"][a:b]
        q = tr["qty_s"][a:b]
        rows.append((edges[w], p[0], p.max(), p.min(), p[-1], q.sum(), q[tr["side"][a:b] > 0].sum(), b - a))
    arr = np.array(rows, dtype=np.int64)       # 8 alan × 8 bayt
    raw = arr.tobytes()
    return {"candles": len(rows), "bytes": len(raw), "bytes_lzma": len(__import__("lzma").compress(raw))}


def H(x):
    _, c = np.unique(x, return_counts=True, axis=0)
    p = c / c.sum()
    return float(-(p * np.log2(p)).sum())


def Hcond(x):
    """H(X_i | X_{i-1}) eklenti tahmini (küçük alfabe için)."""
    pairs = np.stack([x[:-1], x[1:]], 1)
    return H(pairs) - H(x[:-1])


def entropy_estimates(tr, n, add_lzma_bits):
    dt = np.diff(tr["time_us"])
    dp = np.diff(tr["price_c"])
    lots = tr["qty_s"] // 1000
    side = tr["side"]
    out = {
        "H0_dt_bits": H(dt), "H0_dprice_bits": H(dp), "H0_qty_bits": H(lots), "H0_side_bits": H(side),
        "H_side_given_prev_bits": Hcond(side),
        "H_dt_zero_given_prev_bits": Hcond((dt == 0).astype(np.int8)),
        "H_dprice_sign_given_prev_bits": Hcond(np.sign(dp).astype(np.int8)),
        "distinct_dt": int(len(np.unique(dt))), "distinct_qty": int(len(np.unique(lots))),
    }
    out["sum_H0_bits_per_trade"] = out["H0_dt_bits"] + out["H0_dprice_bits"] + out["H0_qty_bits"] + out["H0_side_bits"]
    out["sum_H0_side_cond_bits_per_trade"] = out["sum_H0_bits_per_trade"] - out["H0_side_bits"] + out["H_side_given_prev_bits"]
    out["lzma_bits_per_trade_actual"] = add_lzma_bits
    out["H0_total_MB_estimate"] = out["sum_H0_bits_per_trade"] * n / 8e6
    out["note"] = ("Sütun bağımsızlığı varsayan eklenti (plug-in) tahminleri; gerçek entropi oranının üst sınırı "
                   "değildir ve büyük alfabelerde aşağı yanlıdır. LZMA'nın bunun altına inmesi sütunlar arası/"
                   "zamansal bağımlılığın kullanıldığını gösterir.")
    return out


def main():
    tr = trades()
    n = len(tr["id"])
    Df, idx = increments(tr)
    res = {"n_trades": n, "formats": []}
    csv_bytes = zipfile.ZipFile(DA.zip_path()).infolist()[0].file_size
    raw33 = 33 * n
    F = res["formats"]

    def add(name, nbytes, lossless, keeps, loses, extra=None):
        F.append({"format": name, "bytes": int(nbytes), "MB": nbytes / 1e6,
                  "ratio_vs_csv": csv_bytes / nbytes, "ratio_vs_raw33": raw33 / nbytes,
                  "lossless": lossless, "keeps": keeps, "loses": loses, **(extra or {})})

    add("1. Ham CSV (Binance)", csv_bytes, True, "her şey (metin)", "-")
    add("1b. Ham CSV ZIP (Binance dağıtımı)", os.path.getsize(DA.zip_path()), True, "her şey", "-")
    add("1c. Ham ikili 33 B/işlem", raw33, True, "her şey", "-")

    for tf in (60, 300, 900):
        o = ohlc_bytes(tr, tf)
        add(f"2. OHLCV mum {tf//60} dk (8 alan×int64)", o["bytes"], False,
            "pencere O/H/L/C, hacim, alış hacmi, sayı", "pencere içi sıra, yol, tek tek işlemler",
            {"candles": o["candles"]})

    # Gorilla (bit sayımı)
    with Timer() as tg:
        gb_price = ST.gorilla_float_bits(tr["price_c"] / 100.0)
        gb_qty = ST.gorilla_float_bits(tr["qty_s"] / 1e8)
        gb_ts = ST.gorilla_ts_bits(tr["time_us"])
    gb_total = (gb_price + gb_qty + gb_ts + n * 1 + 64 + n * 1) // 8  # +taraf biti +id (delta-of-delta=0 → 1 bit)
    add("3a. Gorilla (makale kuralları, bit sayımı)", gb_total, True, "her şey", "-",
        {"bits_per_trade": gb_total * 8 / n, "price_bits": gb_price, "qty_bits": gb_qty, "ts_bits": gb_ts,
         "secs": tg.s, "note": "bit akışı yazılmadı; boyut kurallara göre kesin sayıldı"})

    # delta + varint (gerçek, gidiş-dönüş doğrulanmış)
    with Timer() as te:
        head, cols, cnt = ST.encode_trades(tr)
    with Timer() as tdc:
        back = ST.decode_trades(head, cols, cnt)
    ok = all(np.array_equal(back[k], tr[k]) for k in ("id", "time_us", "price_c", "qty_s", "side"))
    dv = len(head) + sum(len(v) for v in cols.values())
    add("3b. Delta+zigzag+varint (gerçek kodlama)", dv, ok, "her şey", "-",
        {"roundtrip_ok": ok, "encode_secs": te.s, "decode_secs": tdc.s,
         "per_column_bytes": {k: len(v) for k, v in cols.items()}})
    with Timer() as tz:
        cs = ST.compressed_sizes(cols)
    add("3c. Delta+varint + LZMA (sütun başına)", len(head) + sum(cs["lzma"].values()), True, "her şey", "-",
        {"per_column_bytes": cs["lzma"], "secs": tz.s, "bits_per_trade": (len(head) + sum(cs["lzma"].values())) * 8 / n})
    add("3d. Delta+varint + zlib-9", len(head) + sum(cs["zlib9"].values()), True, "her şey", "-")

    # Kesilmiş imzalar
    S_full4 = np.load(os.path.join(CACHE, "S_full_N4.npy"))
    J = (n + PACKET - 1) // PACKET
    tb = np.minimum(np.arange(J + 1, dtype=np.int64) * PACKET, n)
    sb = np.searchsorted(idx, tb)
    sb[-1] = Df.shape[0]
    for N in (1, 2, 3, 4):
        k = T.sig_size(4, N)
        add(f"4a. Tek gün imzası N={N} (4-B)", 8 * k, False, "küresel integraller (VWAP, TWAP, akış alanları…)",
            "yerel yapı, uçlar, sıra ayrıntısı", {"floats": k, "logsig_floats": T.logsig_size(4, N)})
    for N in (2, 3, 4):
        k = T.sig_size(4, N)
        add(f"4b. Paket(1000 işlem) imzaları N={N}", 8 * k * J, False,
            "paket düzeyinde integraller + Chen ile her paket-hizalı aralık", "paket içi sıra ayrıntısı, uçlar",
            {"packets": J, "floats_per_packet": k})
        add(f"4c. Paket log-imzaları N={N} (Lyndon)", 8 * T.logsig_size(4, N) * J, False,
            "4b ile aynı bilgi (log/exp bijeksiyonu)", "4b ile aynı", {"floats_per_packet": T.logsig_size(4, N)})
    for N in (2, 3):
        k = T.sig_size(4, N)
        ck = 8 * k * J + 32 * (J + 1)      # + sınır olayı (t,p,V,F int64)
        add(f"5. İmza N={N} + olay kontrol noktaları (paket sınırı durumu)", ck, False,
            "4b + paket sınırlarında kesin (t,p,V,F)", "paket içi sıra, uçlar")
        mmr_nodes = 2 * J - bin(J).count("1")
        acc = ck + 32 * mmr_nodes + 32 + 32 * J
        add(f"6. İmza N={N} + kontrol noktası + MMR/hash taahhüdü", acc, False,
            "5 + her paketin ham verisinin bütünlük taahhüdü (doğrulama için ham veri arşivde gerekir)",
            "5 ile aynı (taahhüt veri geri getirmez)", {"mmr_nodes": mmr_nodes})
    # Hibrit: kayıpsız delta+lzma + imza + MMR
    lz = len(head) + sum(cs["lzma"].values())
    hyb = lz + 8 * T.sig_size(4, 3) * J + 32 * (2 * J) + 32
    add("7. Hibrit: delta+LZMA ham + paket imzası N=3 + MMR", hyb, True, "her şey + O(log n) sorgu + doğrulama", "-")
    res["entropy"] = entropy_estimates(tr, n, add_lzma_bits=(len(head) + sum(cs["lzma"].values())) * 8 / n)
    print("entropi:", res["entropy"])
    for f in F:
        print(f"{f['format']:58s} {f['bytes']:>12,d} B  CSV/x={f['ratio_vs_csv']:>9.1f}  33B/x={f['ratio_vs_raw33']:>8.1f}  "
              f"{'kayıpsız' if f['lossless'] else 'KAYIPLI'}")
    dump("d4_bellek.json", res)


if __name__ == "__main__":
    main()
