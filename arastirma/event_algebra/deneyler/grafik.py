"""EVENT_GRAPH.png — Çok ölçekli olay grafiği vs klasik 5 dk mum grafiği (gerçek BTCUSDT, 2026-11-29).

Tasarım ilkeleri (tek eksen, ince işaretler, renk = tek iş):
  · Mavi = alıcı saldırgan / yükselen, kırmızı = satıcı saldırgan / düşen, gri orta = dengeli (ıraksak çift).
  · Olay bacağı = zigzag (eşik θ) ile tanımlı monoton fiyat hareketi; zaman dilimi değil, OLAY tanımlar.
  · Bacak kalınlığı ∝ √hacim, rengi ∝ akış dengesizliği ΔF/V.
  · Akış-öncülük katsayısı ρ = 2·A(F,p) / (ΔF·Δp)   (A: 2. seviye imzadan Lévy alanı)
        ρ ≈ +1 : akış önce birikti, fiyat sonra gitti (akış öncü)
        ρ ≈ -1 : fiyat önce gitti, akış sonra geldi (fiyat öncü)
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm
from matplotlib.lines import Line2D
from matplotlib.patches import Rectangle
from ea import signature as SG
from ea import tensor as T
from ea import embed as EM
from ea import reconstruct as RC

DAY0_US = 1795910400000000
SURF = "#fcfcfb"
INK = "#0b0b0b"
INK2 = "#52514e"
MUTED = "#8a8984"
GRID = "#e6e5e1"
BLUE = "#2a78d6"
RED = "#e34948"
MID = "#c9c8c3"   # nötr orta (yüzeyde görünür olması için #f0efec'ten bir ton koyu)
CMAP = LinearSegmentedColormap.from_list("flow", [RED, MID, BLUE])

plt.rcParams.update({
    "figure.facecolor": SURF, "axes.facecolor": SURF, "savefig.facecolor": SURF,
    "axes.edgecolor": GRID, "axes.labelcolor": INK2, "xtick.color": INK2, "ytick.color": INK2,
    "text.color": INK, "font.size": 9.5, "axes.titlesize": 11, "axes.titleweight": "bold",
    "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.6, "grid.linestyle": "-",
    "axes.spines.top": False, "axes.spines.right": False, "font.family": "DejaVu Sans",
})


def tr_int(x):
    return f"{int(x):,}".replace(",", ".")


def hours(t_us):
    return (np.asarray(t_us) - DAY0_US) / 3.6e9


def fmt_hours(ax):
    ticks = ax.get_xticks()
    ax.set_xticks(ticks)
    ax.set_xticklabels([f"{int(h):02d}:{int(round((h % 1) * 60)) % 60:02d}" for h in ticks])


def candles(tr, a, b, tf_us, t0):
    t = tr["time_us"][a:b]
    edges = np.arange(t0, t[-1] + tf_us, tf_us)
    k = np.searchsorted(t, edges) + a
    out = []
    for i in range(len(edges) - 1):
        x, y = k[i], k[i + 1]
        if y <= x:
            continue
        p = tr["price_c"][x:y] / 100
        q = tr["qty_s"][x:y] / 1e8
        s = tr["side"][x:y]
        out.append(dict(t0=edges[i], o=p[0], h=p.max(), l=p.min(), c=p[-1], vb=q[s > 0].sum(), vs=q[s < 0].sum(), a=x, b=y))
    return out


def draw_candles(ax, cs, tf_us, lw=0.8):
    w = tf_us / 3.6e9 * 0.68
    for c in cs:
        x = hours(c["t0"] + tf_us / 2)
        col = BLUE if c["c"] >= c["o"] else RED
        ax.plot([x, x], [c["l"], c["h"]], color=col, lw=lw, solid_capstyle="butt", zorder=2)
        lo, hi = min(c["o"], c["c"]), max(c["o"], c["c"])
        ax.add_patch(Rectangle((x - w / 2, lo), w, max(hi - lo, 0.5), facecolor=col, edgecolor=col, lw=0.6, zorder=3))


def legs_of(tr, a, b, thr_frac):
    p = tr["price_c"][a:b] / 100
    _, piv = RC.zigzag_reversals(p, thr_frac * p[0])
    legs = []
    for i in range(len(piv) - 1):
        x, y = a + piv[i], a + piv[i + 1]
        if y <= x:
            continue
        sub = {k: tr[k][x:y + 1] for k in ("time_us", "price_c", "qty_s", "side")}
        D, _ = EM.event_increments(sub)
        S = SG.sig_block(D, 2)
        A = 0.5 * (float(T.coeff(S, (3, 1), 4)) - float(T.coeff(S, (1, 3), 4)))
        dF = float(T.coeff(S, (3,), 4))
        dp = float(T.coeff(S, (1,), 4))
        V = float(T.coeff(S, (2,), 4))
        rho = np.clip(2 * A / (dF * dp), -1.5, 1.5) if abs(dF * dp) > 1e-9 else np.nan
        legs.append(dict(ia=x, ib=y, ta=tr["time_us"][x], tb=tr["time_us"][y], pa=tr["price_c"][x] / 100,
                         pb=tr["price_c"][y] / 100, V=V, dF=dF, imb=dF / V if V > 0 else 0.0, rho=rho, A=A,
                         n=y - x))
    return legs


def draw_legs(ax, legs, vmax, lw_scale=4.2, alpha=1.0, z=4):
    segs = [[(hours(L["ta"]), L["pa"]), (hours(L["tb"]), L["pb"])] for L in legs]
    widths = [0.7 + lw_scale * np.sqrt(L["V"] / vmax) for L in legs]
    cols = [CMAP((np.clip(L["imb"], -0.6, 0.6) + 0.6) / 1.2) for L in legs]
    lc = LineCollection(segs, colors=cols, linewidths=widths, alpha=alpha, zorder=z, capstyle="round")
    ax.add_collection(lc)
    xs = [s[0][0] for s in segs] + [segs[-1][1][0]]
    ys = [s[0][1] for s in segs] + [segs[-1][1][1]]
    ax.scatter(xs, ys, s=9, color=INK, zorder=z + 1, linewidths=0)


def main():
    tr = trades()
    t = tr["time_us"]
    p = tr["price_c"] / 100
    # en geniş fiyat aralığına sahip 2 saatlik pencere (5 dk ızgara)
    best, best_s = -1, 0
    for s0 in range(0, 22 * 12 + 1):
        lo = DAY0_US + s0 * 300_000_000
        a, b = np.searchsorted(t, [lo, lo + 7_200_000_000])
        r = p[a:b].max() - p[a:b].min()
        if r > best:
            best, best_s = r, s0
    W0 = DAY0_US + best_s * 300_000_000
    W1 = W0 + 7_200_000_000
    a, b = (int(x) for x in np.searchsorted(t, [W0, W1]))
    cs5 = candles(tr, a, b, 300_000_000, W0)
    fine = legs_of(tr, a, b, 0.0008)
    coarse = legs_of(tr, a, b, 0.004)
    vmax = max(L["V"] for L in fine)

    fig = plt.figure(figsize=(17, 11.5), dpi=150)
    gs = fig.add_gridspec(3, 2, height_ratios=[3.0, 1.05, 2.1], hspace=0.42, wspace=0.12,
                          left=0.055, right=0.985, top=0.885, bottom=0.06)
    axA = fig.add_subplot(gs[0, 0])
    axC = fig.add_subplot(gs[0, 1], sharey=axA)
    axAv = fig.add_subplot(gs[1, 0], sharex=axA)
    axCr = fig.add_subplot(gs[1, 1], sharex=axC)
    axZ1 = fig.add_subplot(gs[2, 0])
    axZ2 = fig.add_subplot(gs[2, 1])

    # ---------- A: klasik 5 dk mum
    draw_candles(axA, cs5, 300_000_000)
    axA.set_title(f"MODEL A — Klasik 5 dk mum grafiği   ({len(cs5)} mum × 5 sayı = {5*len(cs5)} sayı)", loc="left")
    axA.set_ylabel("BTCUSDT (USD)")
    # ---------- C: olay grafiği
    axC.plot(hours(t[a:b]), p[a:b], color=MID, lw=0.35, zorder=1)
    draw_legs(axC, fine, vmax)
    axC.set_title(f"MODEL C — Olay grafiği   ({len(fine)} bacak, θ=%0,08 × 6 sayı = {tr_int(6 * len(fine))} sayı)",
                  loc="left")
    big = sorted(fine, key=lambda L: -L["V"])[:3]
    for L in big:
        xm, ym = hours((L["ta"] + L["tb"]) / 2), (L["pa"] + L["pb"]) / 2
        axC.annotate(f"{L['V']:.0f} BTC\nΔF/V={L['imb']:+.2f}\nρ={L['rho']:+.2f}", (xm, ym), xytext=(12, -6),
                     textcoords="offset points", fontsize=8, color=INK2,
                     bbox=dict(boxstyle="round,pad=0.25", fc=SURF, ec=GRID, lw=0.6), zorder=9)
    leg_items = [Line2D([], [], color=BLUE, lw=3, label="alıcı akışı baskın (ΔF/V > 0)"),
                 Line2D([], [], color=MID, lw=3, label="dengeli"),
                 Line2D([], [], color=RED, lw=3, label="satıcı akışı baskın (ΔF/V < 0)"),
                 Line2D([], [], color=MID, lw=0.8, label="ham işlem yolu (Model B)")]
    axC.legend(handles=leg_items, loc="lower right", fontsize=8, frameon=True, facecolor=SURF, edgecolor=GRID,
               title="kalınlık ∝ √hacim", title_fontsize=8)
    # ---------- A': hacim (alıcı/satıcı)
    w = 300_000_000 / 3.6e9 * 0.68
    xs = [hours(c["t0"] + 150_000_000) for c in cs5]
    axAv.bar(xs, [c["vb"] for c in cs5], width=w, color=BLUE, label="alıcı saldırgan hacmi", edgecolor=SURF, lw=0.5)
    axAv.bar(xs, [c["vs"] for c in cs5], width=w, bottom=[c["vb"] for c in cs5], color=RED,
             label="satıcı saldırgan hacmi", edgecolor=SURF, lw=0.5)
    axAv.set_ylabel("BTC / 5 dk")
    axAv.legend(loc="upper left", fontsize=8, frameon=False, ncol=2)
    axAv.set_title("Mum hacmi (pencere içi sıra kaybolur)", loc="left", fontsize=10)
    # ---------- C': akış-öncülük katsayısı
    for L in fine:
        if np.isnan(L["rho"]):
            continue
        x0, x1 = hours(L["ta"]), hours(L["tb"])
        axCr.add_patch(Rectangle((x0, 0), max(x1 - x0, 1e-4), L["rho"], facecolor=INK2, edgecolor=SURF, lw=0.4))
    axCr.axhline(0, color=INK2, lw=0.6)
    axCr.set_ylim(-1.6, 1.6)
    axCr.set_ylabel("ρ = 2A(F,p)/(ΔF·Δp)")
    axCr.set_title("Akış-öncülük katsayısı (2. seviye imza, Lévy alanı):  +1 akış önce  ·  −1 fiyat önce",
                   loc="left", fontsize=10)
    for ax in (axA, axC, axAv, axCr):
        ax.set_xlim(hours(W0), hours(W1))
    for ax in (axAv, axCr):
        fmt_hours(ax)
        ax.set_xlabel("UTC saat (2026-11-29)")
    plt.setp(axA.get_xticklabels(), visible=False)
    plt.setp(axC.get_xticklabels(), visible=False)

    # ---------- alt sıra: tek bir 5 dk mumun içi
    zc = max(cs5, key=lambda c: RC.zigzag_reversals(p[c["a"]:c["b"]], 0.0004 * c["o"])[0] * (c["h"] - c["l"]))
    za, zb = zc["a"], zc["b"]
    draw_candles(axZ1, [zc], 300_000_000, lw=1.6)
    xm = hours(zc["t0"] + 150_000_000)
    axZ1.set_xlim(xm - 0.06, xm + 0.06)
    axZ1.set_xticks([xm])
    axZ1.set_xticklabels([f"{int(hours(zc['t0'])):02d}:{int(round(hours(zc['t0']) % 1 * 60)) % 60:02d} mumu"])
    axZ1.set_ylabel("USD")
    nrev = RC.zigzag_reversals(p[za:zb], 0.0004 * zc["o"])[0]
    axZ1.set_title(f"Bu tek mum: O={zc['o']:.0f} H={zc['h']:.0f} L={zc['l']:.0f} C={zc['c']:.0f}  (4 sayı)",
                   loc="left", fontsize=10)
    sub_legs = legs_of(tr, za, zb, 0.0004)
    qz = tr["qty_s"][za:zb] / 1e8
    sz = tr["side"][za:zb]
    tz = (t[za:zb] - zc["t0"]) / 1e6
    axZ2.plot(tz, p[za:zb], color=MID, lw=0.6, zorder=1, drawstyle="steps-post")
    axZ2.scatter(tz[sz > 0], p[za:zb][sz > 0], s=2 + 40 * np.sqrt(qz[sz > 0] / qz.max()), color=BLUE, alpha=0.55,
                 linewidths=0, zorder=2, label="alıcı saldırgan işlem")
    axZ2.scatter(tz[sz < 0], p[za:zb][sz < 0], s=2 + 40 * np.sqrt(qz[sz < 0] / qz.max()), color=RED, alpha=0.55,
                 linewidths=0, zorder=2, label="satıcı saldırgan işlem")
    segs = [[((L["ta"] - zc["t0"]) / 1e6, L["pa"]), ((L["tb"] - zc["t0"]) / 1e6, L["pb"])] for L in sub_legs]
    vm = max(L["V"] for L in sub_legs)
    axZ2.add_collection(LineCollection(segs, colors=[CMAP((np.clip(L["imb"], -.6, .6) + .6) / 1.2) for L in sub_legs],
                                       linewidths=[1 + 4 * np.sqrt(L["V"] / vm) for L in sub_legs], zorder=3))
    axZ2.set_xlim(0, 300)
    axZ2.set_xlabel("mum içindeki saniye")
    axZ2.set_title(f"Aynı 5 dakikanın olay yolu: {tr_int(zb-za)} işlem, {len(sub_legs)} bacak (θ=%0,04), "
                   f"{nrev} yön değişimi", loc="left", fontsize=10)
    axZ2.legend(loc="upper left", fontsize=8, frameon=False, markerscale=2.5)
    axZ1.set_ylim(axZ2.get_ylim())

    fig.suptitle("Mum grafiği ile olay grafiği yan yana — gerçek Binance BTCUSDT spot işlemleri, 2026-11-29 "
                 f"{int(hours(W0)):02d}:{int(round(hours(W0)%1*60))%60:02d}–{int(hours(W1)):02d}:"
                 f"{int(round(hours(W1)%1*60))%60:02d} UTC ({tr_int(b-a)} işlem)",
                 x=0.055, y=0.975, ha="left", fontsize=13.5, fontweight="bold")
    fig.text(0.055, 0.952, "Olay grafiği öğeleri zaman dilimiyle değil fiyat hareketiyle tanımlanır; her bacak "
             "olay yolunun 4-B imzasından (t, p, V, F) özet taşır.\n"
             "Renk: mavi = alıcı saldırgan / yükselen mum, kırmızı = satıcı saldırgan / düşen mum, gri = dengeli. "
             "Bu pencerede olay grafiği mumdan DAHA ÇOK sayı kullanır (yoğun anlarda çözünürlük artar, sakin anlarda azalır).",
             fontsize=9.5, color=INK2, va="top", linespacing=1.5)
    out = os.path.join(PKG, "EVENT_GRAPH.png")
    fig.savefig(out)
    stats = {"window_utc_hours": [hours(W0), hours(W1)], "trades": b - a, "candles_5m": len(cs5),
             "fine_legs": len(fine), "coarse_legs": len(coarse),
             "rho_mean": float(np.nanmean([L["rho"] for L in fine])),
             "rho_frac_positive": float(np.nanmean([L["rho"] > 0 for L in fine])),
             "zoom_candle_trades": zb - za, "zoom_legs": len(sub_legs), "zoom_reversals": nrev,
             "leg_volume_imbalance_vs_return_corr": float(np.corrcoef([L["imb"] for L in fine],
                                                                      [L["pb"] - L["pa"] for L in fine])[0, 1])}
    dump("grafik.json", stats)
    print(out, stats)


if __name__ == "__main__":
    main()
