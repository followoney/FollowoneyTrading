"""Deney sonuç şekilleri (sekiller/*.png). Renk: referans paletin ilk yuvaları; tek eksen; ince işaret."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from grafik import (SURF, INK, INK2, GRID, BLUE, RED, MID, hours, candles, draw_candles, fmt_hours, DAY0_US)

S1, S2, S3, S4, S5 = "#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4"
MARK = ["o", "s", "^", "D", "v"]


def save(fig, name):
    p = os.path.join(FIG, name)
    fig.savefig(p, dpi=150)
    plt.close(fig)
    print(p)


def fig_chen():
    d1 = load("d1_chen.json")
    d2 = load("d2_artimli.json")
    fig, (a, b) = plt.subplots(1, 2, figsize=(13, 4.6))
    multi = d1["float"]["multi_split_N4"]
    Ks = sorted(int(k) for k in multi)
    for lev, col, mk in zip(range(4), [S1, S2, S3, S4], MARK):
        a.plot(Ks, [max(multi[str(K)]["rel_err_per_level"][lev], 1e-18) for K in Ks], color=col, marker=mk, ms=6, lw=1.8,
               label=f"seviye {lev+1}")
    a.set_xscale("log")
    a.set_yscale("log")
    a.set_xlabel("birleştirilen parça sayısı K (Chen çarpımı sayısı)")
    a.set_ylabel("göreli hata ‖S_Chen − S_tek‖∞ / ‖S_tek‖∞")
    a.set_title("Deney 1 — Chen birleştirmesi vs tek geçiş (float64, N=4)", loc="left")
    a.axhline(2.2e-16, color=INK2, lw=0.8)
    a.text(Ks[0], 3e-16, "float64 makine epsilonu", fontsize=8, color=INK2)
    a.legend(frameon=False, fontsize=8)
    rows = d2["sliding"]["4"]["rows"]
    x = [r["end_packet"] for r in rows]
    b.plot(x, [r["rel_err_prefix_inverse"][-1] for r in rows], color=S2, marker="o", ms=4, lw=1.8,
           label="önek tersi  S_a⁻¹ ⊗ S_b  (O(1))")
    b.plot(x, [max(r["rel_err_segment_tree"][-1], 1e-18) for r in rows], color=S1, marker="s", ms=4, lw=1.8,
           label="segment ağacı (O(log J) Chen)")
    b.plot(x, [max(r["rel_err_two_stack"][-1], 1e-18) for r in rows], color=S3, marker="^", ms=4, lw=1.8,
           label="iki-yığın kayan pencere (amortize O(1))")
    b.set_yscale("log")
    b.set_xlabel("pencere sonu (1000 işlemlik paket no; gün içinde ilerleme)")
    b.set_ylabel("seviye-4 göreli hata (1 saatlik pencere)")
    b.set_title("Deney 2 — kayan pencere: önek tersi sayısal olarak çöker", loc="left")
    b.legend(frameon=False, fontsize=8)
    fig.tight_layout()
    save(fig, "chen_ve_pencere_hatasi.png")


def fig_incremental():
    d2 = load("d2_artimli.json")
    fig, a = plt.subplots(figsize=(8.5, 4.6))
    J = d2["packets"]
    for N, col, mk in zip(("2", "4"), (S1, S2), MARK):
        inc = d2["incremental"][N]
        rec = d2["recompute"][N]
        j = np.arange(1, J + 1)
        a.plot(j, j * inc["total_secs"] / J, color=col, lw=1.8, label=f"artımlı (Chen), N={N} — ölçülen")
        segs = np.array(rec["sample_segments"])
        a.plot(rec["sample_packets"], np.array(rec["sample_secs"]), ls="none",
               marker=mk, color=col, ms=6, label=f"tek bir yeniden hesap, N={N} — ölçülen örnek")
        fit = rec["linear_fit_secs_per_segment"]
        seg_per_packet = segs[-1] / rec["sample_packets"][-1]
        cum = np.cumsum(fit * seg_per_packet * j + rec["linear_fit_intercept"])
        a.plot(j, cum, color=col, lw=1.0, alpha=0.6, label=f"her pakette baştan, N={N} — TAHMİN (doğrusal uyum)")
    a.set_yscale("log")
    a.set_xscale("log")
    a.set_xlabel("işlenen paket (1000 işlem)")
    a.set_ylabel("toplam süre (s)")
    a.set_title("Artımlı güncelleme vs her pakette yeniden hesap", loc="left")
    a.legend(frameon=False, fontsize=7.5)
    fig.tight_layout()
    save(fig, "artimli_vs_yeniden.png")


def fig_day():
    d3 = load("d3_bilgi.json")
    actual = np.load(os.path.join(CACHE, "day_actual_1min.npy"))
    x = np.arange(len(actual)) / 60
    fig, a = plt.subplots(figsize=(12, 4.8))
    a.plot(x, actual, color=INK, lw=1.2, label="gerçek fiyat yolu (1 dk örnek)")
    for N, col in ((4, S1), (8, S2), (10, S3)):
        rec = np.load(os.path.join(CACHE, f"dayrec_N{N}.npy"))
        row = next(r for r in d3["A_day_global"]["rows"] if r["N"] == N)
        a.plot(x[:len(rec)], rec, color=col, lw=1.8,
               label=f"tek küresel imzadan, N={N} ({row['floats_sig']} sayı) — RMSE {row['rmse_usd']:.0f} $")
    c15 = next(c for c in d3["A_day_global"]["candles"] if c["tf_s"] == 900)
    a.set_xlabel("UTC saat (2026-11-29)")
    a.set_ylabel("USD")
    a.set_title("Deney 3A — Tek bir gün imzası gün içi yapıyı taşıyamaz: yalnız düşük dereceli polinom izdüşümü "
                f"(karş.: 15 dk kapanış interpolasyonu RMSE {c15['rmse_usd_close_interp']:.0f} $)", loc="left", fontsize=10)
    a.legend(frameon=False, fontsize=8, loc="upper left")
    a.set_xlim(0, 24)
    fig.tight_layout()
    save(fig, "gun_imzasi_geri_kurulum.png")


def fig_rd():
    d3 = load("d3_bilgi.json")
    C = d3["C_rate_distortion"]
    fig, a = plt.subplots(figsize=(8.8, 5))
    series = [("close_only", "yalnız kapanış", S1), ("ohlc_path", "OHLC (O→H/L→C yolu)", S2),
              ("sig_tp_N3", "imza (t,p) N=3", S3), ("sig_tp_N4", "imza (t,p) N=4", S4), ("sig_tp_N6", "imza (t,p) N=6", S5)]
    for (key, lab, col), mk in zip(series, MARK):
        xs = [c[key]["floats_per_day"] * 8 for c in C]
        ys = [c[key]["rmse_bps"] for c in C]
        a.plot(xs, ys, color=col, marker=mk, ms=6, lw=1.8, label=lab)
    for c in C:
        a.annotate(f"{c['tf_s']//60} dk", (c["close_only"]["floats_per_day"] * 8, c["close_only"]["rmse_bps"]),
                   xytext=(-8, 6), textcoords="offset points", fontsize=7.5, color=INK2, ha="right")
    a.set_xscale("log")
    a.set_xlabel("gün başına bayt (float64)")
    a.set_ylabel("yol geri kurulum RMSE (bps, 1 sn ızgara)")
    a.set_title("Deney 3C — Oran–bozulma: aynı bayta hangi özet daha iyi yol taşır?", loc="left")
    a.legend(frameon=False, fontsize=8)
    fig.tight_layout()
    save(fig, "oran_bozulma.png")


def fig_storage():
    d4 = load("d4_bellek.json")
    F = [f for f in d4["formats"] if not f["format"].startswith("1b")]
    F = sorted(F, key=lambda f: f["bytes"])
    fig, a = plt.subplots(figsize=(11, 7.2))
    y = np.arange(len(F))
    cols = [S1 if f["lossless"] else S2 for f in F]
    a.barh(y, [f["bytes"] for f in F], color=cols, height=0.62, edgecolor=SURF, lw=1.0)
    a.set_yticks(y)
    a.set_yticklabels([f["format"] for f in F], fontsize=8)
    a.set_xscale("log")
    for yi, f in zip(y, F):
        lab = f"{f['bytes']/1e6:.3f} MB" if f["bytes"] >= 1e4 else f"{f['bytes']:,} B"
        a.text(f["bytes"] * 1.15, yi, lab, va="center", fontsize=7.5, color=INK2)
    a.set_xlabel("bayt (log ölçek) — aynı gün, 3.86 M işlem")
    from matplotlib.patches import Patch
    a.legend(handles=[Patch(color=S1, label="kayıpsız"), Patch(color=S2, label="kayıplı (özet)")], frameon=False,
             loc="lower right")
    a.set_title("Deney 4 — Depolama maliyeti (gerçek bayt; Gorilla satırı kurallara göre bit sayımı)", loc="left")
    a.grid(axis="y", visible=False)
    fig.tight_layout()
    save(fig, "depolama.png")


def fig_models():
    tr = trades()
    g = load("grafik.json")
    W0 = int(DAY0_US + g["window_utc_hours"][0] * 3.6e9)
    W1 = int(DAY0_US + g["window_utc_hours"][1] * 3.6e9)
    t = tr["time_us"]
    a_, b_ = (int(x) for x in np.searchsorted(t, [W0, W1]))
    fig, axs = plt.subplots(2, 2, figsize=(15, 8.5), sharey=True)
    for ax, tf, lab in ((axs[0, 0], 60, "1 dk"), (axs[0, 1], 300, "5 dk"), (axs[1, 0], 900, "15 dk")):
        cs = candles(tr, a_, b_, tf * 1_000_000, W0)
        draw_candles(ax, cs, tf * 1_000_000, lw=0.6 if tf == 60 else 0.9)
        ax.set_title(f"MODEL A — {lab} mum ({len(cs)} mum)", loc="left")
        ax.set_xlim(hours(W0), hours(W1))
        fmt_hours(ax)
    ax = axs[1, 1]
    p = tr["price_c"][a_:b_] / 100
    q = tr["qty_s"][a_:b_] / 1e8
    s = tr["side"][a_:b_]
    x = hours(t[a_:b_])
    big = q >= np.quantile(q, 0.98)
    ax.plot(x, p, color=MID, lw=0.35, zorder=1, label="işlem-işlem fiyat yolu")
    ax.scatter(x[big & (s > 0)], p[big & (s > 0)], s=4 + 60 * np.sqrt(q[big & (s > 0)] / q.max()), color=BLUE,
               alpha=0.6, linewidths=0, label="büyük alıcı saldırgan işlem (üst %2)")
    ax.scatter(x[big & (s < 0)], p[big & (s < 0)], s=4 + 60 * np.sqrt(q[big & (s < 0)] / q.max()), color=RED,
               alpha=0.6, linewidths=0, label="büyük satıcı saldırgan işlem (üst %2)")
    ax.set_title(f"MODEL B — olay tabanlı: {b_-a_:,} işlemin tamamı (mum yok)".replace(",", "."), loc="left")
    ax.legend(frameon=False, fontsize=8, loc="upper left")
    ax.set_xlim(hours(W0), hours(W1))
    fmt_hours(ax)
    for ax in axs.flat:
        ax.set_xlabel("UTC saat")
    axs[0, 0].set_ylabel("USD")
    axs[1, 0].set_ylabel("USD")
    fig.tight_layout()
    save(fig, "model_A_B.png")


if __name__ == "__main__":
    which = sys.argv[1:] or ["chen", "incremental", "day", "rd", "storage", "models"]
    for w in which:
        {"chen": fig_chen, "incremental": fig_incremental, "day": fig_day, "rd": fig_rd, "storage": fig_storage,
         "models": fig_models}[w]()
