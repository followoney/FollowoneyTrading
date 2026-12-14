"""DENEY 3 — Bilgi korunumu: imzadan neler geri alınabilir, neler alınamaz?

A) Gün ölçeği: (t,p) yolunun TEK küresel imzasından polinom-moment geri kurulumu (N=2..10)
   vs 15 dk / 1 sa mum kapanışları.
B) Pencere ölçeği (1 dk pencereler): pencere özetlerinden pencere özelliklerinin (log RV, aralık,
   dönüş sayısı, tepenin zamanı, maks düşüş, VWAP-kapanış) iç-içe çapraz doğrulamalı ridge R²'si.
   Özellik kümeleri: OHLC(+V), imza (t,p) N=2..4, imza 4-B N=2..3, lead-lag N=2.
C) Oran–bozulma: zaman dilimi × temsil için gün başına bayt vs yol geri kurulum hatası (RMSE, bps).
D) Lead-lag Lévy alanı = ½·RV  (her pencere, kesin özdeşlik).
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import tensor as T
from ea import signature as SG
from ea import embed as EM
from ea import reconstruct as RC

DAY0_US = 1795910400000000  # 2026-11-29 00:00:00 UTC


def sub(tr, a, b):
    return {k: v[a:b] for k, v in tr.items()}


def window_path(tr, a, b, tau_us, t_start):
    """Pencere-yerel normalize 4-B olay yolu: t∈[0,1], p bps (açılışa göre), V,F pencere hacmine bölünmüş."""
    s = sub(tr, a, b)
    D, _ = EM.event_increments(s, integer=True)
    Vw = float(s["qty_s"].sum())
    p0 = float(s["price_c"][0])
    D = D.astype(float)
    D[:, 0] /= tau_us
    D[:, 1] *= 1e4 / p0
    D[:, 2] /= Vw
    D[:, 3] /= Vw
    # pencere başlangıcından ilk işleme kadar bekleme (zaman kanalı t=0'dan başlasın)
    first_wait = np.array([[(s["time_us"][0] - t_start) / tau_us, 0, 0, 0]])
    return np.vstack([first_wait, D]), s


def word_mask(d, N, allowed):
    idx = []
    o = 0
    for k in range(1, N + 1):
        for j in range(d ** k):
            w = T.index_word(j, k, d)
            if all(a in allowed for a in w):
                idx.append(o + j)
        o += d ** k
    return np.array(idx)


def ridge_cv(X, y, alphas=(1e-3, 1e-2, 1e-1, 1, 10, 100, 1000), k=5, seed=0):
    """İç-içe CV ile ridge; dış katlarda R² (örneklem dışı)."""
    rng = np.random.default_rng(seed)
    n = len(y)
    perm = rng.permutation(n)
    folds = np.array_split(perm, k)
    preds = np.zeros(n)
    for i in range(k):
        te = folds[i]
        tr_ = np.concatenate([folds[j] for j in range(k) if j != i])
        # iç seçim
        inner = np.array_split(tr_, 4)
        best, best_a = -np.inf, alphas[0]
        for a in alphas:
            sse = 0.0
            for q in range(4):
                v = inner[q]
                t2 = np.concatenate([inner[r] for r in range(4) if r != q])
                sse += np.sum((_fit_pred(X[t2], y[t2], X[v], a) - y[v]) ** 2)
            if -sse > best:
                best, best_a = -sse, a
        preds[te] = _fit_pred(X[tr_], y[tr_], X[te], best_a)
    return 1 - np.sum((preds - y) ** 2) / np.sum((y - y.mean()) ** 2)


def _fit_pred(Xa, ya, Xb, a):
    # dış-örneklem dışdeğerlemeye karşı: test özellikleri eğitim katının [min, maks] aralığına kırpılır
    # (bütün özellik kümelerine aynı biçimde uygulanır)
    Xb = np.clip(Xb, Xa.min(0), Xa.max(0))
    mu, sd = Xa.mean(0), Xa.std(0) + 1e-12
    A = (Xa - mu) / sd
    B = (Xb - mu) / sd
    ym = ya.mean()
    beta = np.linalg.solve(A.T @ A + a * np.eye(A.shape[1]), A.T @ (ya - ym))
    return B @ beta + ym


def phi(F):
    """Ortak sabit doğrusal olmayan dönüşüm: [x, sign(x)·log(1+|x|)]."""
    return np.hstack([F, np.sign(F) * np.log1p(np.abs(F))])


def part_A(tr, Df):
    t_s = (tr["time_us"] - tr["time_us"][0]) / 1e6
    p = tr["price_c"] / 100.0
    p0 = p[0]
    D2 = EM.time_price_increments(Df)
    grid = np.arange(0, t_s[-1], 1.0)
    actual = RC.step_path_on_grid(t_s, p, grid)
    rows = []
    thr = 0.005 * p0  # %0.5 zigzag eşiği
    rev_actual, _ = RC.zigzag_reversals(actual, thr)
    for N in range(2, 11):
        with Timer() as tm:
            S = SG.sig_blocked(D2, N, block=max(2000, 200000 // 2 ** N))
        rec = p0 + RC.reconstruct_poly(S, N, grid)
        err = rec - actual
        rev, _ = RC.zigzag_reversals(rec, thr)
        rows.append({"N": N, "floats_sig": 2 ** (N + 1) - 2, "floats_logsig": T.logsig_size(2, N),
                     "poly_degree": N - 2, "rmse_usd": float(np.sqrt(np.mean(err ** 2))),
                     "max_abs_err_usd": float(np.max(np.abs(err))),
                     "high_err_usd": float(rec.max() - actual.max()), "low_err_usd": float(rec.min() - actual.min()),
                     "reversals_0.5pct_rec": rev, "secs": tm.s})
        print(f"A: N={N:2d} ({2**(N+1)-2:5d} sayı) RMSE {rows[-1]['rmse_usd']:.1f} USD  dönüş {rev}/{rev_actual}")
        if N in (4, 6, 8, 10):
            np.save(os.path.join(CACHE, f"dayrec_N{N}.npy"), rec[::60])
    np.save(os.path.join(CACHE, "day_actual_1min.npy"), actual[::60])
    # mum kapanışlarından doğrusal interpolasyon
    candles = []
    for tau in (900, 3600):
        edges = np.arange(0, 86400 + tau, tau)
        closes = RC.step_path_on_grid(t_s, p, np.minimum(edges, t_s[-1]))
        rec = np.interp(grid, edges, closes)
        e = rec - actual
        rev, _ = RC.zigzag_reversals(rec, thr)
        candles.append({"tf_s": tau, "floats_ohlc": 4 * (len(edges) - 1), "rmse_usd_close_interp": float(np.sqrt(np.mean(e ** 2))),
                        "max_abs_err_usd": float(np.max(np.abs(e))), "reversals_0.5pct_rec": rev})
    return {"rows": rows, "candles": candles, "reversals_0.5pct_actual": rev_actual,
            "actual_high": float(actual.max()), "actual_low": float(actual.min())}


def window_targets(s, tau_us, t_start):
    p = s["price_c"].astype(float)
    po = p[0]
    pb = 1e4 * (p - po) / po
    q = s["qty_s"].astype(float)
    dp = np.diff(pb)
    rv = float(np.sum(dp ** 2))
    hi = pb.max()
    t_hi = (s["time_us"][int(np.argmax(pb))] - t_start) / tau_us
    runmax = np.maximum.accumulate(pb)
    mdd = float(np.max(runmax - pb))
    rev, _ = RC.zigzag_reversals(pb, 2.0)
    vwap_b = float(np.sum(pb * q) / q.sum())
    return {"logRV": np.log(rv + 1e-6), "range_bps": float(hi - pb.min()), "reversals_2bps": rev,
            "time_of_high": t_hi, "max_drawdown_bps": mdd, "vwap_minus_close_bps": vwap_b - pb[-1]}


def part_B(tr):
    tau = 60_000_000
    W = 1440
    edges = DAY0_US + np.arange(W + 1, dtype=np.int64) * tau
    tb = np.searchsorted(tr["time_us"], edges)
    N = 4
    d = 4
    sig = np.zeros((W, T.sig_size(d, N)))
    ohlc = np.zeros((W, 4))
    base = np.zeros((W, 3))
    ll = np.zeros((W, T.sig_size(2, 2)))
    targets = []
    ll_check = 0.0
    for w in range(W):
        a, b = tb[w], tb[w + 1]
        D, s = window_path(tr, a, b, tau, edges[w])
        sig[w] = T.flatten(SG.sig_block(D, N))
        pb = 1e4 * (s["price_c"] - s["price_c"][0]) / s["price_c"][0]
        ohlc[w] = [0.0, pb.max(), pb.min(), pb[-1]]
        buy = s["qty_s"][s["side"] > 0].sum() / s["qty_s"].sum()
        base[w] = [np.log(s["qty_s"].sum() / 1e8), np.log(b - a), buy]
        Sll = SG.sig_block(EM.lead_lag_increments(pb), 2)
        ll[w] = T.flatten(Sll)
        area = 0.5 * (Sll[2][1] - Sll[2][2])
        rv = 0.5 * np.sum(np.diff(pb) ** 2)
        ll_check = max(ll_check, abs(area - rv) / max(rv, 1e-12))
        targets.append(window_targets(s, tau, edges[w]))
    names = list(targets[0].keys())
    Y = {k: np.array([t[k] for t in targets]) for k in names}
    m_tp = {Nn: word_mask(4, Nn, {0, 1}) for Nn in (1, 2, 3, 4)}
    off = {Nn: T.sig_size(4, Nn) for Nn in (1, 2, 3, 4)}
    sets = {
        "taban (logV, logn, alış oranı)": base,
        "OHLC + taban": np.hstack([base, ohlc[:, 1:]]),
        "imza (t,p) N=2 + taban": np.hstack([base, sig[:, m_tp[2]]]),
        "imza (t,p) N=3 + taban": np.hstack([base, sig[:, m_tp[3]]]),
        "imza (t,p) N=4 + taban": np.hstack([base, sig[:, m_tp[4]]]),
        "imza 4-B N=2 + taban": np.hstack([base, sig[:, :off[2]]]),
        "imza 4-B N=3 + taban": np.hstack([base, sig[:, :off[3]]]),
        "OHLC + imza (t,p) N=3 + taban": np.hstack([base, ohlc[:, 1:], sig[:, m_tp[3]]]),
        "lead-lag(p) N=2 + taban": np.hstack([base, ll]),
        "OHLC + lead-lag N=2 + imza 4-B N=2 + taban": np.hstack([base, ohlc[:, 1:], ll, sig[:, :off[2]]]),
    }
    table = {}
    for sname, F in sets.items():
        X = phi(F)
        table[sname] = {"n_features": int(F.shape[1]),
                        **{tn: float(ridge_cv(X, Y[tn])) for tn in names}}
        print(f"B: {sname:45s} " + " ".join(f"{tn[:10]}={table[sname][tn]:.3f}" for tn in names))
    return {"windows": W, "tau_s": 60, "targets": names, "r2_table": table,
            "leadlag_area_vs_half_RV_max_rel_err": ll_check,
            "target_means": {k: float(v.mean()) for k, v in Y.items()}}


def part_C(tr):
    """Oran–bozulma: gün başına sayı (float64) vs 1 sn ızgarada yol RMSE (bps)."""
    t_rel = tr["time_us"] - DAY0_US
    p = tr["price_c"] / 100.0
    pref = p[0]
    grid = np.arange(0, 86400, 1.0) * 1e6
    actual = RC.step_path_on_grid(t_rel.astype(float), p, grid)
    out = []
    for tau_s in (60, 300, 900, 3600):
        tau = tau_s * 1_000_000
        W = 86400 // tau_s
        edges = np.arange(W + 1, dtype=np.int64) * tau
        tb = np.searchsorted(t_rel, edges)
        rec_ohlc = np.zeros_like(actual)
        rec_close = np.zeros_like(actual)
        rec_sig = {N: np.zeros_like(actual) for N in (2, 3, 4, 5, 6)}
        prev_close = p[0]
        for w in range(W):
            a, b = tb[w], tb[w + 1]
            g = (grid >= edges[w]) & (grid < edges[w + 1])
            gs = (grid[g] - edges[w]) / 1e6
            if b <= a:
                for r in [rec_ohlc, rec_close, *rec_sig.values()]:
                    r[g] = prev_close
                continue
            pw = p[a:b]
            o, h, l, c = pw[0], pw.max(), pw.min(), pw[-1]
            xs = np.array([0, tau_s / 3, 2 * tau_s / 3, tau_s])
            ys = np.array([o, l, h, c]) if c >= o else np.array([o, h, l, c])
            rec_ohlc[g] = np.interp(gs, xs, ys)
            rec_close[g] = np.interp(gs, [0, tau_s], [prev_close, c])
            # pencere-yerel (t,p) yolu: başlangıç = önceki kapanış (zincirleme seviye-1 artışı ile bilinir)
            tt = (t_rel[a:b] - edges[w]) / 1e6
            dtt = np.diff(np.concatenate([[0.0], tt, [tau_s]]))
            pp = np.concatenate([[prev_close], pw])
            dpp = np.diff(pp)
            D = np.zeros((2 * len(pw) + 1, 2))
            D[0:-1:2, 0] = dtt[:-1]
            D[1::2, 1] = dpp
            D[-1, 0] = dtt[-1]
            D = D[np.any(D != 0, axis=1)]
            S6 = SG.sig_block(D, 6)
            for N in rec_sig:
                SN = S6[: N + 1]
                rec_sig[N][g] = prev_close + RC.reconstruct_poly(SN, N, gs)
            prev_close = c
        bps = lambda r: float(np.sqrt(np.mean(((r - actual) / pref * 1e4) ** 2)))
        out.append({"tf_s": tau_s, "windows": W,
                    "close_only": {"floats_per_day": W, "rmse_bps": bps(rec_close)},
                    "ohlc_path": {"floats_per_day": 4 * W, "rmse_bps": bps(rec_ohlc)},
                    **{f"sig_tp_N{N}": {"floats_per_day": (2 ** (N + 1) - 2) * W,
                                        "logsig_floats_per_day": T.logsig_size(2, N) * W,
                                        "rmse_bps": bps(rec_sig[N])} for N in rec_sig}})
        print(f"C: {tau_s:5d}s  kapanış {bps(rec_close):.2f}  OHLC {bps(rec_ohlc):.2f}  "
              + " ".join(f"N{N} {bps(rec_sig[N]):.2f}" for N in rec_sig) + " bps")
    return out


def part_E(tr):
    """Volatilite imza grafiği: örnekleme ölçeğine göre gerçekleşmiş varyans (mikro yapı gürültüsü)."""
    t = tr["time_us"]
    lp = np.log(tr["price_c"].astype(float))
    out = []
    rv_trade = float(np.sum(np.diff(lp) ** 2))
    out.append({"scale": "her işlem", "seconds": 0, "rv_daily_pct2": rv_trade * 1e4, "n_returns": len(lp) - 1})
    for sec in (1, 5, 30, 60, 300, 900, 3600):
        grid = np.arange(DAY0_US, DAY0_US + 86_400_000_000 + 1, sec * 1_000_000)
        k = np.clip(np.searchsorted(t, grid, side="right") - 1, 0, len(t) - 1)
        r = np.diff(lp[k])
        out.append({"scale": f"{sec} s", "seconds": sec, "rv_daily_pct2": float(np.sum(r ** 2)) * 1e4,
                     "n_returns": len(r)})
    # basit TSRV benzeri: 5 dk alt-örnek ortalaması - (n̄/n)·RV_tüm (Zhang, Mykland, Aït-Sahalia 2005)
    K = 300
    grid1 = np.arange(DAY0_US, DAY0_US + 86_400_000_000 + 1, 1_000_000)
    k1 = np.clip(np.searchsorted(t, grid1, side="right") - 1, 0, len(t) - 1)
    lp1 = lp[k1]
    rv_all = np.sum(np.diff(lp1) ** 2)
    subs = [np.sum(np.diff(lp1[o::K]) ** 2) for o in range(K)]
    nbar = (len(lp1) - K + 1) / K
    tsrv = float(np.mean(subs) - nbar / (len(lp1) - 1) * rv_all)
    noise_var = float(rv_all / (2 * (len(lp1) - 1)))
    for row in out:
        print(f"E: {row['scale']:>9s}  RV(gün) = {row['rv_daily_pct2']:.4f} (%²)")
    return {"rows": out, "tsrv_1s_K300_pct2": tsrv * 1e4, "noise_var_est_1s_bps2": noise_var * 1e8,
            "note": "Ölçek küçüldükçe RV'nin büyümesi mikro yapı gürültüsü (sıçrama/bid-ask sekmesi) işaretidir; "
                    "işlem-işlem yol 'pürüzlü'dür ve doğal 2. seviye nesne karesel değişimdir (lead-lag alanı)."}


def main():
    tr = trades()
    Df, idx = increments(tr)
    parts = sys.argv[1:] or ["E", "A", "B", "C"]
    path = os.path.join(OUT, "d3_bilgi.json")
    res = load("d3_bilgi.json") if os.path.exists(path) and sys.argv[1:] else {}
    if "E" in parts:
        res["E_volatility_signature"] = part_E(tr)
    if "A" in parts:
        res["A_day_global"] = part_A(tr, Df)
    if "B" in parts:
        res["B_window_r2"] = part_B(tr)
    if "C" in parts:
        res["C_rate_distortion"] = part_C(tr)
    dump("d3_bilgi.json", res)


if __name__ == "__main__":
    main()
