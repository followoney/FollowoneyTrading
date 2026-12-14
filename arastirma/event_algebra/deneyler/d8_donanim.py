"""D8 — Düşük donanım sorusu: ölçülen gecikme (Rust, bu dizüstü) + analitik işlem sayısı + bellek.

ÖLÇÜLEN: Rust tek-parça güncelleme gecikmesi (p50/p99), Chen çarpımı süresi, Python paket maliyeti.
HESAPLANAN: güncelleme başına çarpma+toplama sayısı (yoğun Horner ve eksen-hizalı seyrek çekirdek).
TAHMİN (ölçülmedi): hesap makinesi / mikrodenetleyici sınıfı için güncelleme/s — varsayımlar açıkça yazılır.
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import tensor as T


def flops_dense(d, N):
    f = 0
    for k in range(1, N + 1):
        f += 2 * d
        for j in range(1, k):
            f += 2 * d ** j + d ** (j + 1)
        f += d ** k
    return f


def flops_axis(d, N):
    # Δ = δ e_a :  S_k[..., a-blok] += Σ_m S_{k-m} δ^m/m!   → 2·d^{k-m} işlem / terim
    return sum(2 * d ** (k - m) for k in range(1, N + 1) for m in range(1, k + 1)) + N  # + δ^m/m! hazırlığı


def main():
    res = {"measured": {}, "analytic": {}, "estimates": {}}
    inc = os.path.join(CACHE, "incr_f64.bin")
    for N in (1, 2, 3, 4):
        lat = rust("latency", inc, N, 2_000_000)
        ch = rust("chenbench", 4, N, 200_000 if N < 4 else 50_000)
        res["measured"][N] = {"rust_update_p50_ns": lat["p50_ns"], "rust_update_p99_ns": lat["p99_ns"],
                              "rust_update_max_ns": lat["max_ns"], "rust_chen_mul_ns": ch["ns_per_mul"],
                              "state_bytes_f64": 8 * T.sig_size(4, N), "state_bytes_f32": 4 * T.sig_size(4, N)}
        res["analytic"][N] = {"flops_dense_horner": flops_dense(4, N), "flops_axis_aligned": flops_axis(4, N),
                              "sig_floats": T.sig_size(4, N), "logsig_floats": T.logsig_size(4, N)}
        print(N, res["measured"][N], res["analytic"][N])
    # Tahminler — VARSAYIMLAR
    seg_per_trade = load("d0_veri.json")["segments_per_trade"]
    trades_per_s_avg = load("d0_veri.json")["n_trades"] / 86400
    devices = {
        "Cortex-M4F @ 64 MHz (f32 FPU), varsayım: 4 çevrim / kayan nokta işlemi (yük/sakla dahil)": 64e6 / 4,
        "eZ80 @ 48 MHz (TI-84 Plus CE sınıfı, FPU yok), varsayım: ~2000 çevrim / yazılım float işlemi": 48e6 / 2000,
        "Z80 @ 15 MHz (klasik TI-84 Plus), varsayım: ~4000 çevrim / yazılım float işlemi": 15e6 / 4000,
    }
    for dev, flops_per_s in devices.items():
        res["estimates"][dev] = {}
        for N in (1, 2, 3, 4):
            per_trade = res["analytic"][N]["flops_axis_aligned"] * seg_per_trade
            tps = flops_per_s / per_trade
            res["estimates"][dev][N] = {"trades_per_sec_ESTIMATE": tps,
                                        "keeps_up_with_avg_BTC_spot": tps >= trades_per_s_avg,
                                        "state_bytes_9B_TI_float": 9 * T.sig_size(4, N)}
    res["btc_avg_trades_per_sec"] = trades_per_s_avg
    res["segments_per_trade"] = seg_per_trade
    dump("d8_donanim.json", res)
    for dev, v in res["estimates"].items():
        print(dev, {N: round(x["trades_per_sec_ESTIMATE"]) for N, x in v.items()})


if __name__ == "__main__":
    main()
