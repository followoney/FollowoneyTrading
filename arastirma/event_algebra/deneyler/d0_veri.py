"""D0 — Veri: yükle, doğrula, olay yolunu kur, Rust için ikili dosyaları yaz."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import data as DA
from ea import embed as EM
from ea import tensor as T
from ea import signature as SG


def main():
    with Timer() as tm:
        tr = trades()
    v = DA.validate(tr)
    v["load_secs"] = tm.s
    v["source"] = "https://data.binance.vision/data/spot/daily/trades/BTCUSDT/BTCUSDT-trades-2026-11-29.zip"
    v["zip_sha256"] = DA.sha256_file(DA.zip_path())
    v["zip_bytes"] = os.path.getsize(DA.zip_path())
    import zipfile
    with zipfile.ZipFile(DA.zip_path()) as z:
        v["csv_bytes"] = z.infolist()[0].file_size
    with Timer() as tm:
        Df, idx = increments(tr, integer=False)
        Di, _ = increments(tr, integer=True)
    v["segments"] = int(Df.shape[0])
    v["segments_per_trade"] = Df.shape[0] / v["n_trades"]
    v["embed_secs"] = tm.s
    # segment türleri
    v["seg_wait"] = int(np.sum(Di[:, 0] != 0))
    v["seg_price"] = int(np.sum(Di[:, 1] != 0))
    v["seg_exec"] = int(np.sum(Di[:, 2] != 0))
    # en büyük tamsayı artış (taşma analizi için)
    v["max_abs_int_increment"] = {c: int(np.max(np.abs(Di[:, i]))) for i, c in enumerate(EM.CHANNELS)}
    v["int_path_total_variation"] = {c: int(np.sum(np.abs(Di[:, i]))) for i, c in enumerate(EM.CHANNELS)}
    write_incr(os.path.join(CACHE, "incr_f64.bin"), Df)
    write_incr(os.path.join(CACHE, "incr_i64.bin"), Di)

    # Olay gömmesinin finansal anlamı: 2. seviye koordinatlar = kesin TWAP / VWAP (ilk 100k işlem)
    n = 100_000
    b = np.searchsorted(idx, n)
    S = SG.sig_blocked(Df[:b], 2)
    d = 4
    t_, p_, V_, F_ = 0, 1, 2, 3
    c = lambda w: float(T.coeff(S, w, d))
    price = tr["price_c"][:n] / 100.0
    qty = tr["qty_s"][:n] / 1e8
    side = tr["side"][:n]
    ts = tr["time_us"][:n] / 1e6
    p0 = price[0]
    vwap_direct = float(np.sum(price * qty) / np.sum(qty))
    vwap_sig = p0 + c((p_, V_)) / c((V_,))
    twap_direct = float(np.sum(price[:-1] * np.diff(ts)) / (ts[-1] - ts[0]))
    twap_sig = p0 + c((p_, t_)) / c((t_,))
    flow_px_direct = float(np.sum((price - p0) * side * qty))
    v["interpretation_check_first_100k"] = {
        "VWAP_direct": vwap_direct, "VWAP_from_S^{pV}/S^{V}": vwap_sig, "abs_err_vwap": abs(vwap_direct - vwap_sig),
        "TWAP_direct": twap_direct, "TWAP_from_S^{pt}/S^{t}": twap_sig, "abs_err_twap": abs(twap_direct - twap_sig),
        "sum((p-p0)·s·q)_direct": flow_px_direct, "S^{pF}": c((p_, F_)),
        "volume_direct": float(qty.sum()), "S^{V}": c((V_,)),
        "CVD_direct": float(np.sum(side * qty)), "S^{F}": c((F_,)),
        "LevyArea(F,p)": 0.5 * (c((F_, p_)) - c((p_, F_))),
    }
    dump("d0_veri.json", v)
    for k, val in v.items():
        print(f"{k:32s} {val}")


if __name__ == "__main__":
    main()
