"""Tüm deney JSON'larından benchmark_results.csv (uzun biçim) üretir.

Sütunlar: section, model, variant, metric, value, unit, status, notes
  status: measured (ölçüldü) | exact_check (kesin doğrulama) | estimated (tahmin) | computed (analitik)
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
import csv
from ortak import *  # noqa: F403

ROWS = []


def row(section, model, variant, metric, value, unit="", status="measured", notes=""):
    if isinstance(value, float):
        value = f"{value:.6g}"
    ROWS.append([section, model, variant, metric, value, unit, status, notes])


def main():
    d0 = load("d0_veri.json")
    row("D0 veri", "raw", "Binance BTCUSDT spot 2026-11-29", "n_trades", d0["n_trades"], "işlem")
    row("D0 veri", "raw", "", "segments_event_embedding", d0["segments"], "parça")
    row("D0 veri", "raw", "", "load_secs", d0["load_secs"], "s")
    row("D0 veri", "Model C", "S^{pV}/S^V vs doğrudan", "vwap_abs_err", d0["interpretation_check_first_100k"]["abs_err_vwap"], "USD", "exact_check")
    row("D0 veri", "Model C", "S^{pt}/S^t vs doğrudan", "twap_abs_err", d0["interpretation_check_first_100k"]["abs_err_twap"], "USD", "exact_check")

    d1 = load("d1_chen.json")
    for N, v in d1["float"].items():
        if not N.isdigit():
            continue
        row("D1 Chen", "Model C", f"N={N}", "sig_size_floats", v["sig_size"], "float", "computed")
        row("D1 Chen", "Model C", f"N={N} Rust tek geçiş", "secs_full_day", v["rust_onepass_secs"], "s")
        row("D1 Chen", "Model C", f"N={N} Rust tek geçiş", "ns_per_segment", v["rust_ns_per_segment"], "ns")
        row("D1 Chen", "Model C", f"N={N} Python blok-vektörel", "secs_full_day", v["python_blocked_secs"], "s")
        row("D1 Chen", "Model C", f"N={N} Chen birleştirme", "merge_secs", v["chen_merge_secs"], "s")
        row("D1 Chen", "Model C", f"N={N} Chen(2 yarı) vs tek geçiş", "max_rel_err", max(v["rel_err_per_level_chen_vs_onepass"]), "", "measured")
        row("D1 Chen", "Model C", f"N={N} Python vs Rust", "max_rel_err", max(v["rel_err_per_level_python_vs_rust"]), "")
    for K, v in d1["float"]["multi_split_N4"].items():
        row("D1 Chen", "Model C", f"N=4, K={K} parça", "max_rel_err_vs_onepass", max(v["rel_err_per_level"]), "")
        row("D1 Chen", "Model C", f"N=4, K={K} parça", "merge_us_per_chen", v["merge_us_per_chen"], "µs")
    for N, v in d1["float"]["f32_onepass"].items():
        row("D1 Chen", "Model C", f"N={N} f32 tek geçiş", "max_rel_err_vs_f64", max(v["rel_err_per_level_f32_vs_f64"]), "")
    for N, v in d1["modp"].items():
        row("D1 Chen", "Model C mod-p", f"N={N}", "bit_exact_rust_onepass_eq_python_chen", v["bit_exact_equal"], "bool", "exact_check")
        row("D1 Chen", "Model C mod-p", f"N={N}", "rust_secs", v["rust_secs"], "s")
    r = d1["rational"]
    row("D1 Chen", "Model C rasyonel", f"{r['n_trades']} gerçek işlem, tanımdan", "chen_exact_equal", r["chen_exact_equal_from_definition"], "bool", "exact_check")
    row("D1 Chen", "Model C rasyonel", "float vs kesin", "max_rel_err", max(r["float_rel_err_per_level_vs_exact"]), "", "exact_check")

    d2 = load("d2_artimli.json")
    for N, v in d2["incremental"].items():
        row("D2 artımlı", "Model C", f"N={N} artımlı (1000'lik paket)", "total_secs", v["total_secs"], "s")
        row("D2 artımlı", "Model C", f"N={N} artımlı", "per_packet_us_median", v["per_packet_us_median"], "µs")
        row("D2 artımlı", "Model C", f"N={N} artımlı", "per_trade_us", v["per_trade_us"], "µs")
        row("D2 artımlı", "Model C", f"N={N} artımlı", "state_bytes", v["state_bytes"], "B", "computed")
        row("D2 artımlı", "Model C", f"N={N} artımlı", "tracemalloc_peak_bytes", v["tracemalloc_peak_bytes"], "B")
        row("D2 artımlı", "Model C", f"N={N} artımlı vs Rust tek geçiş", "max_rel_err", max(v["rel_err_vs_rust_onepass"]), "")
    for N, v in d2["recompute"].items():
        row("D2 artımlı", "Model C", f"N={N} yeniden hesap (tüm geçmiş)", "secs_at_last_packet", v["sample_secs"][-1], "s")
        row("D2 artımlı", "Model C", f"N={N} yeniden hesap her pakette", "total_secs_ESTIMATE", v["ESTIMATED_total_secs_all_packets"], "s", "estimated", "doğrusal uyum, 5 örnek")
        row("D2 artımlı", "Model C", f"N={N} yeniden hesap", "tracemalloc_peak_bytes", v["tracemalloc_peak_bytes"], "B")
        row("D2 artımlı", "Model C", f"N={N}", "speedup_incremental_ESTIMATE", v["speedup_estimated"], "x", "estimated")
    for N, v in d2["sliding"].items():
        row("D2 pencere", "Model C", f"N={N} önek tersi", "max_rel_err_top_level", v["max_rel_err_prefix_inverse_top_level"], "")
        row("D2 pencere", "Model C", f"N={N} segment ağacı", "max_rel_err_top_level", v["max_rel_err_segment_tree_top_level"], "")
        row("D2 pencere", "Model C", f"N={N} iki-yığın", "max_rel_err_top_level", v["max_rel_err_two_stack_top_level"], "")
        row("D2 pencere", "Model C", f"N={N} iki-yığın", "merges_per_slide", v["two_stack_merges_per_slide"], "Chen")
        rows = v["rows"]
        row("D2 pencere", "Model C", f"N={N} önek tersi", "query_us_median", float(np.median([x["t_prefix_inverse_us"] for x in rows])), "µs")
        row("D2 pencere", "Model C", f"N={N} segment ağacı", "query_us_median", float(np.median([x["t_segment_tree_us"] for x in rows])), "µs")

    d3 = load("d3_bilgi.json")
    for rr in d3["A_day_global"]["rows"]:
        row("D3 bilgi", "Model C (t,p)", f"gün imzası N={rr['N']}", "rmse_usd", rr["rmse_usd"], "USD")
        row("D3 bilgi", "Model C (t,p)", f"gün imzası N={rr['N']}", "floats", rr["floats_sig"], "float", "computed")
    for c in d3["A_day_global"]["candles"]:
        row("D3 bilgi", "Model A", f"{c['tf_s']//60} dk kapanış interpolasyonu", "rmse_usd", c["rmse_usd_close_interp"], "USD")
    for sname, v in d3["B_window_r2"]["r2_table"].items():
        for tname in d3["B_window_r2"]["targets"]:
            row("D3 bilgi R2", sname, tname, "r2_out_of_sample", v[tname], "", "measured", "1 dk pencere, iç-içe 5 katlı CV ridge")
    row("D3 bilgi", "lead-lag", "1 dk pencereler", "max_rel_err_area_vs_half_RV", d3["B_window_r2"]["leadlag_area_vs_half_RV_max_rel_err"], "", "exact_check")
    for c in d3["C_rate_distortion"]:
        for k, v in c.items():
            if isinstance(v, dict):
                row("D3 oran-bozulma", k, f"{c['tf_s']}s pencere", "rmse_bps", v["rmse_bps"], "bps")
                row("D3 oran-bozulma", k, f"{c['tf_s']}s pencere", "bytes_per_day", v["floats_per_day"] * 8, "B", "computed")
    for rr in d3["E_volatility_signature"]["rows"]:
        row("D3 RV ölçeği", "raw", rr["scale"], "rv_daily_pct2", rr["rv_daily_pct2"], "%²")

    d4 = load("d4_bellek.json")
    for f in d4["formats"]:
        row("D4 bellek", f["format"], "kayıpsız" if f["lossless"] else "kayıplı", "bytes", f["bytes"], "B",
            "computed" if "Gorilla" in f["format"] else "measured", f["keeps"] + " | kayıp: " + f["loses"])
        row("D4 bellek", f["format"], "", "ratio_vs_csv", f["ratio_vs_csv"], "x")
        row("D4 bellek", f["format"], "", "ratio_vs_raw33", f["ratio_vs_raw33"], "x")
    e = d4["entropy"]
    row("D4 entropi", "raw", "sütun bağımsız H0 toplamı", "bits_per_trade", e["sum_H0_bits_per_trade"], "bit", "estimated")
    row("D4 entropi", "raw", "delta+varint+LZMA gerçek", "bits_per_trade", e["lzma_bits_per_trade_actual"], "bit")

    d5 = load("d5_sorgu.json")
    for q, v in d5["queries"].items():
        for model, ans in v.items():
            if isinstance(ans, dict):
                if "exact" in ans:
                    row("D5 sorgu", model, q, "exact", ans["exact"], "bool", "exact_check", ans.get("note", ""))
                if "us" in ans:
                    row("D5 sorgu", model, q, "query_us", ans["us"], "µs")
    for k, v in d5["structure_bytes"].items():
        row("D5 sorgu", k, "yapı boyutu", "bytes", v, "B")

    d6 = load("d6_kripto.json")
    a = d6["a_costs"]
    row("D6 kripto", "hash zinciri", "SHA-256, 33 B/olay", "ns_per_event", a["hash_chain_ns_per_event"], "ns")
    row("D6 kripto", "MMR", f"{a['packets']} paket", "secs", a["mmr_secs"], "s")
    row("D6 kripto", "kontrol noktası", "imza N=3 + mod-p + MMR + taahhüt", "us_per_packet", a["checkpoint_us_per_packet"], "µs")
    row("D6 kripto", "dolum bölme", "imza mod-p N=4", "signature_equal", d6["b_fill_split"]["signature_equal_modp_N4_all_coords"], "bool", "exact_check")
    row("D6 kripto", "dolum bölme", "SHA-256", "hash_equal", d6["b_fill_split"]["hash_equal"], "bool", "exact_check")
    c = d6["c1_exact_N2_forgery"]
    row("D6 kripto", "sahte tepe+dip (tick-geçerli)", "+50/-50 USD", "signature_equal_N2", c["signature_equal_N2_modp"], "bool", "exact_check")
    row("D6 kripto", "sahte tepe+dip (tick-geçerli)", "+50/-50 USD", "signature_equal_N3", c["signature_equal_N3_modp"], "bool", "exact_check")
    row("D6 kripto", "sahte tepe+dip (tick-geçerli)", "+50/-50 USD", "mmr_verify", c["mmr_verify_forged"], "bool", "exact_check")
    c = d6["c2_numeric_N3_attempt"]
    row("D6 kripto", "N=3 sayısal sahtecilik denemesi", "+50 USD, 119 serbest fiyat", "converged", c["converged"], "bool", "measured")
    row("D6 kripto", "N=3 sayısal sahtecilik denemesi", "", "rel_diff_level3_after", c["rel_diff_per_level_after"][-1], "", "measured")
    row("D6 kripto", "ağaç-benzeri sapma", "mod-p parmak izi", "fingerprint_equal", d6["d_treelike_fingerprint"]["fingerprint_equal_after_treelike_excursion"], "bool", "exact_check")

    d8 = load("d8_donanim.json")
    for N, v in d8["measured"].items():
        row("D8 donanım", "Rust f64 (i5-5200U)", f"N={N}, d=4", "update_p50_ns", v["rust_update_p50_ns"], "ns")
        row("D8 donanım", "Rust f64 (i5-5200U)", f"N={N}, d=4", "update_p99_ns", v["rust_update_p99_ns"], "ns")
        row("D8 donanım", "Rust f64 (i5-5200U)", f"N={N}, d=4", "chen_mul_ns", v["rust_chen_mul_ns"], "ns")
        row("D8 donanım", "durum", f"N={N}, d=4", "state_bytes_f64", v["state_bytes_f64"], "B", "computed")
        row("D8 donanım", "analitik", f"N={N}, d=4", "flops_dense", d8["analytic"][N]["flops_dense_horner"], "flop", "computed")
        row("D8 donanım", "analitik", f"N={N}, d=4", "flops_axis_aligned", d8["analytic"][N]["flops_axis_aligned"], "flop", "computed")
    for dev, v in d8["estimates"].items():
        for N, x in v.items():
            row("D8 donanım", dev, f"N={N}", "trades_per_sec_ESTIMATE", x["trades_per_sec_ESTIMATE"], "işlem/s", "estimated",
                "ölçülmedi; varsayım cihaz adında")

    d7 = load("d7_eventscript.json")
    for k, v in d7["direct_check"].items():
        row("D7 EVENT SCRIPT", "eventscript", k, "abs_err_vs_direct", v["abs_err"], "USD/BTC", "exact_check")
    row("D7 EVENT SCRIPT", "eventscript", "toplam", "total_secs", d7["timing"]["total_secs"], "s")

    out = os.path.join(PKG, "benchmark_results.csv")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["section", "model", "variant", "metric", "value", "unit", "status", "notes"])
        w.writerows(ROWS)
    print(out, len(ROWS), "satır")


if __name__ == "__main__":
    main()
