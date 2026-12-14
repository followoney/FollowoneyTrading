"""DENEY 1 — Chen özdeşliği gerçek BTC verisinde.

(a) float64: tek geçiş (Rust, sıralı) vs. iki parça + Chen çarpımı; çok parçalı birleştirme hatası
(b) kesin mod-p: Rust sıralı (tek geçiş)  ==  Python blok-vektörel iki yarı + chen_modp  (bit-bit)
(c) kesin rasyonel: gerçek ilk 1500 işlem, TANIMDAN (Chen kullanmadan) iki parça vs bütün
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import tensor as T
from ea import signature as SG
from ea import embed as EM
from fractions import Fraction


def rust_fold(N, a, b, f32=False):
    out = os.path.join(CACHE, "rust_out.bin")
    info = rust("fold32" if f32 else "fold", os.path.join(CACHE, "incr_f64.bin"), N, a, b, out)
    return T.unflatten(read_f64(out)[1:], 4, N), info


def rust_fold_modp(N, a, b, p=SG.P_DEFAULT):
    out = os.path.join(CACHE, "rust_out_modp.bin")
    info = rust("foldmodp", os.path.join(CACHE, "incr_i64.bin"), N, p, a, b, out)
    v = read_u64(out)
    return T.unflatten(v[1:], 4, N), info


def main():
    tr = trades()
    Df, idx = increments(tr)
    Di, _ = increments(tr, integer=True)
    m = Df.shape[0]
    n = len(tr["id"])
    res = {"n_trades": n, "segments": m, "float": {}, "modp": {}, "rational": {}}

    split_trade = n // 2
    s = int(np.searchsorted(idx, split_trade))
    res["split_trade"] = split_trade
    res["split_segment"] = s

    for N in (1, 2, 3, 4):
        S_full, i_full = rust_fold(N, 0, m)
        S_a, i_a = rust_fold(N, 0, s)
        S_b, i_b = rust_fold(N, s, m)
        with Timer() as tc:
            S_chen = T.mul(S_a, S_b)
        with Timer() as tp:
            S_py = SG.sig_blocked(Df, N, block=20000 if N < 4 else 8000)
        rel_chen = T.rel_err_levels(S_chen, S_full)
        rel_py = T.rel_err_levels(S_py, S_full)
        # koordinat başına göreli hata (|değer| > 1e-6·seviye normu olan koordinatlarda)
        coord = []
        for k in range(1, N + 1):
            ref = S_full[k]
            mask = np.abs(ref) > 1e-6 * np.max(np.abs(ref))
            coord.append(np.abs(S_chen[k][mask] - ref[mask]) / np.abs(ref[mask]))
        coord = np.concatenate(coord)
        res["float"][N] = {
            "sig_size": T.sig_size(4, N),
            "rust_onepass_secs": i_full["secs"], "rust_ns_per_segment": i_full["ns_per_segment"],
            "rust_half_a_secs": i_a["secs"], "rust_half_b_secs": i_b["secs"],
            "chen_merge_secs": tc.s,
            "python_blocked_secs": tp.s,
            "rel_err_per_level_chen_vs_onepass": rel_chen,
            "rel_err_per_level_python_vs_rust": rel_py,
            "coord_rel_err_median": float(np.median(coord)), "coord_rel_err_max": float(np.max(coord)),
        }
        print(f"N={N}  Rust tek geçiş {i_full['secs']:.2f}s ({i_full['ns_per_segment']:.0f} ns/parça)  "
              f"Chen-vs-tek {max(rel_chen):.2e}  Py-vs-Rust {max(rel_py):.2e}  Py {tp.s:.1f}s")
        if N == 4:
            np.save(os.path.join(CACHE, "S_full_N4.npy"), T.flatten(S_full))

    # çok parçalı birleştirme: K eşit parça
    N = 4
    S_full = T.unflatten(np.load(os.path.join(CACHE, "S_full_N4.npy")), 4, N)
    multi = {}
    for K in (2, 8, 64, 512, 3861):
        bounds = np.searchsorted(idx, np.linspace(0, n, K + 1).astype(np.int64))
        bounds[-1] = m
        with Timer() as tb:
            parts = [SG.sig_block(Df[bounds[i]:bounds[i + 1]], N) if bounds[i + 1] - bounds[i] <= 8000
                     else SG.sig_blocked(Df[bounds[i]:bounds[i + 1]], N, block=8000) for i in range(K)]
        with Timer() as tm:
            S = T.one(4, N)
            for P in parts:
                S = T.mul(S, P)
        rel = T.rel_err_levels(S, S_full)
        multi[K] = {"rel_err_per_level": rel, "parts_secs": tb.s, "merge_secs": tm.s,
                    "merge_us_per_chen": tm.s / K * 1e6}
        print(f"K={K:5d} parça: maks göreli hata {max(rel):.2e}  birleştirme {tm.s*1e3:.1f} ms")
    res["float"]["multi_split_N4"] = multi

    # f32 (düşük donanım) tek geçiş hatası
    f32 = {}
    for N in (2, 3, 4):
        S32, i32 = rust_fold(N, 0, m, f32=True)
        S64, _ = rust_fold(N, 0, m)
        f32[N] = {"rel_err_per_level_f32_vs_f64": T.rel_err_levels(S32, S64), "secs": i32["secs"]}
        print(f"f32 N={N}: {['%.1e' % e for e in f32[N]['rel_err_per_level_f32_vs_f64']]}")
    res["float"]["f32_onepass"] = f32

    # (b) kesin mod-p, bütün gün, iki bağımsız uygulama
    p = SG.P_DEFAULT
    for N in (2, 3, 4):
        R_full, ir = rust_fold_modp(N, 0, m, p)
        with Timer() as tpy:
            A = SG.sig_blocked_modp(Di[:s], N, p, block=20000 if N < 4 else 8000)
            B = SG.sig_blocked_modp(Di[s:], N, p, block=20000 if N < 4 else 8000)
            C = SG.chen_modp(A, B, p)
        equal = all(np.array_equal(x.astype(np.int64), y.astype(np.int64)) for x, y in zip(C, R_full))
        res["modp"][N] = {"p": p, "bit_exact_equal": equal, "rust_secs": ir["secs"], "python_secs": tpy.s,
                          "n_coords": T.sig_size(4, N),
                          "fingerprint_head": [int(x) for x in R_full[1]] + [int(x) for x in R_full[2][:4]]}
        print(f"mod-p N={N}: Rust tek geçiş == Python iki-yarı+Chen : {equal}  (Rust {ir['secs']:.1f}s, Py {tpy.s:.1f}s)")

    # (c) kesin rasyonel, gerçek veri, tanımdan
    n_ex = 1500
    b_ex = int(np.searchsorted(idx, n_ex))
    s_ex = int(np.searchsorted(idx, n_ex // 2))
    Dex = [[int(x) for x in row] for row in Di[:b_ex]]
    N = 4
    with Timer() as te:
        SA = SG.sig_definition_exact(Dex[:s_ex], N)
        SB = SG.sig_definition_exact(Dex[s_ex:], N)
        SAB = SG.sig_definition_exact(Dex, N)
    eq = all(all(x == y for x, y in zip(a, b)) for a, b in zip(T.mul(SA, SB), SAB))
    # aynı parçada float hatası (float birimlerde)
    Sf = SG.sig_block(Df[:b_ex], N)
    scale = np.array([EM.FLOAT_UNITS[c] for c in EM.CHANNELS])
    ex_float = []
    for k in range(N + 1):
        if k == 0:
            ex_float.append(np.ones(1))
            continue
        fac = np.ones(1)
        for _ in range(k):
            fac = np.multiply.outer(fac, scale).reshape(-1)
        ex_float.append(np.array([float(v) for v in SAB[k]]) * fac)
    rel_f = T.rel_err_levels(Sf, ex_float)
    lemma = SG.scaled_int_from_rational(SAB)          # k!·S_k tamsayı mı? (assert içerir)
    max_digits = max(len(str(abs(int(v)))) for lev in lemma[1:] for v in lev)
    res["rational"] = {"n_trades": n_ex, "segments": b_ex, "split_segment": s_ex,
                       "chen_exact_equal_from_definition": eq, "secs": te.s,
                       "float_rel_err_per_level_vs_exact": rel_f,
                       "lemma_k!S_k_integer": True, "max_decimal_digits_k!S_k": max_digits}
    print(f"rasyonel (gerçek {n_ex} işlem, {b_ex} parça): Chen kesin eşit = {eq}  float hata {max(rel_f):.1e}  "
          f"k!S_k en çok {max_digits} basamak  ({te.s:.1f}s)")
    dump("d1_chen.json", res)


if __name__ == "__main__":
    main()
