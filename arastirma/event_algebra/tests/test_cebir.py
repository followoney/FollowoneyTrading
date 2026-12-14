"""Cebirsel özdeşliklerin KESİN (rasyonel) sınanması.

Çalıştır:  python -I arastirma/event_algebra/tests/test_cebir.py
Çıktı:     arastirma/event_algebra/sonuclar/test_cebir.json
"""
from __future__ import annotations

import json
import os
import random
import sys
import time
from collections import Counter
from fractions import Fraction
from math import factorial

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import numpy as np  # noqa: E402

from ea import tensor as T  # noqa: E402
from ea import signature as SG  # noqa: E402
from ea import embed as EM  # noqa: E402

RESULTS = {}


def frac_arr(rows):
    return np.array([[Fraction(x) for x in r] for r in rows], dtype=object)


def eq_exact(A, B):
    return all(all(x == y for x, y in zip(a, b)) for a, b in zip(A, B))


def check(name, cond, info=None):
    RESULTS[name] = {"ok": bool(cond), **({"info": info} if info is not None else {})}
    print(("  OK  " if cond else "  FAIL") + f"  {name}" + (f"  {info}" if info is not None else ""))
    assert cond, name


def shuffle(u, v):
    if not u:
        return Counter({v: 1})
    if not v:
        return Counter({u: 1})
    out = Counter()
    for w, c in shuffle(u[:-1], v).items():
        out[w + (u[-1],)] += c
    for w, c in shuffle(u, v[:-1]).items():
        out[w + (v[-1],)] += c
    return out


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass
    rnd = random.Random(20261129)
    d, N = 3, 4

    # 1) tek parça: tanım = exp(Δ)
    delta = [Fraction(rnd.randint(-9, 9)) for _ in range(d)]
    S_def = SG.sig_definition_exact([delta], N)
    S_exp = T.exp_vec(np.array(delta, dtype=object), N)
    check("tek_parca_tanim_eq_exp", eq_exact(S_def, S_exp))

    # 2) Chen özdeşliği TANIMDAN: S(X*Y) = S(X) ⊗ S(Y)  (kesin)
    X = [[rnd.randint(-9, 9) for _ in range(d)] for _ in range(7)]
    Y = [[rnd.randint(-9, 9) for _ in range(d)] for _ in range(6)]
    SX, SY, SXY = SG.sig_definition_exact(X, N), SG.sig_definition_exact(Y, N), SG.sig_definition_exact(X + Y, N)
    check("chen_tanimdan_kesin", eq_exact(T.mul(SX, SY), SXY), "d=3,N=4, 7+6 parça, rasyonel")

    # 3) Horner (Chen tabanlı akış) = tanım (kesin)
    S_h = SG.sig_fold(frac_arr(X + Y), N)
    check("horner_eq_tanim_kesin", eq_exact(S_h, SXY))

    # 4) Blok-vektörel float ≈ tanım
    S_b = SG.sig_block(np.array(X + Y, float), N)
    err = max(T.rel_err_levels(S_b, [np.array([float(x) for x in l]) for l in SXY]))
    check("blok_float_yakinsar", err < 1e-12, f"maks göreli hata {err:.2e}")

    # 5) Kullanıcının örneği: 58000→58100→58050 | 58050→58200→58300, zaman artırımlı (t,p)
    A_pts = [(0, 58000), (1, 58100), (2, 58050)]
    B_pts = [(2, 58050), (3, 58200), (4, 58300)]
    inc = lambda pts: [[pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]] for i in range(len(pts) - 1)]
    N3 = 3
    SA = SG.sig_definition_exact(inc(A_pts), N3)
    SB = SG.sig_definition_exact(inc(B_pts), N3)
    SAB = SG.sig_definition_exact(inc(A_pts) + inc(B_pts[0:]), N3)
    chen = T.mul(SA, SB)
    check("kullanici_ornegi_chen_kesin", eq_exact(chen, SAB))
    show = lambda S: {f"S^{''.join('tp'[i] for i in T.index_word(j, k, 2))}": str(S[k][j])
                      for k in range(1, len(S)) for j in range(2 ** k)}
    RESULTS["kullanici_ornegi"] = {"S(A)": show(SA), "S(B)": show(SB), "S(A)⊗S(B)": show(chen), "S(A*B) dogrudan": show(SAB)}

    # 5b) Akış A vs B (100→110→105→115 ve 100→105→110→115), (t,p) yolu
    fa = SG.sig_definition_exact([[1, 10], [1, -5], [1, 10]], 3)
    fb = SG.sig_definition_exact([[1, 5], [1, 5], [1, 5]], 3)
    RESULTS["akis_A_vs_B"] = {"A": show(fa), "B": show(fb)}
    check("akis_A_B_seviye1_ayni", eq_exact(fa[1:2], fb[1:2]))
    check("akis_A_B_seviye2_AYNI_alan_sifir", eq_exact(fa[2:3], fb[2:3]),
          f"Lévy alanı A={Fraction(fa[2][1]-fa[2][2])/2} B={Fraction(fb[2][1]-fb[2][2])/2} "
          "(A'nın kirişten sapması +5/-5 simetrik)")
    diff3 = {f"S^{''.join('tp'[i] for i in T.index_word(j, 3, 2))}": (str(fa[3][j]), str(fb[3][j]))
             for j in range(8) if fa[3][j] != fb[3][j]}
    check("akis_A_B_seviye3_farkli", len(diff3) > 0, f"farklı 3. seviye kelimeleri: {diff3}")
    RESULTS["akis_A_B_seviye3_fark"] = diff3
    # 1-B fiyat yolu (zamansız): tüm seviyeler sadece artışa bağlı → A ve B ayırt edilemez
    ga = SG.sig_definition_exact([[10], [-5], [10]], 4)
    gb = SG.sig_definition_exact([[5], [5], [5]], 4)
    check("tek_kanal_fiyat_ayirt_edemez", eq_exact(ga, gb), "1-B yol: S^k = (Δp)^k/k!")

    # 6) Karıştırma (shuffle) özdeşliği: S^u S^v = Σ_{w∈u⧢v} S^w
    words = [()]
    for k in range(1, N + 1):
        words += [T.index_word(j, k, d) for j in range(d ** k)]
    n_checked, ok = 0, True
    for u in words[1:]:
        for v in words[1:]:
            if len(u) + len(v) > N:
                continue
            lhs = T.coeff(SXY, u, d) * T.coeff(SXY, v, d)
            rhs = sum((c * T.coeff(SXY, w, d) for w, c in shuffle(u, v).items()), Fraction(0))
            ok &= (lhs == rhs)
            n_checked += 1
    check("shuffle_ozdesligi_kesin", ok, f"{n_checked} kelime çifti")

    # 7) Antipod = ters = ters yönlü yolun imzası; S ⊗ S^{-1} = 1
    Sinv = T.antipode(SXY, d)
    one = T.mul(SXY, Sinv)
    check("antipod_ters_kesin", eq_exact(one, [np.array([Fraction(1)])] + [np.zeros(d ** k, dtype=object) + Fraction(0) for k in range(1, N + 1)]))
    rev = [[-x for x in row] for row in reversed(X + Y)]
    check("ters_yol_imzasi_eq_antipod", eq_exact(SG.sig_definition_exact(rev, N), Sinv))
    # ağaç-benzeri: X sonra ters X → imza 1 (bütün seviyelerde)
    tl = SG.sig_definition_exact(X + [[-x for x in r] for r in reversed(X)], N)
    check("agac_benzeri_iptal", all(all(v == 0 for v in tl[k]) for k in range(1, N + 1)),
          "X·X^{-1} imzası = 1: yol bilgisi tamamen kaybolur")

    # 8) Genel seri tersi ile antipod aynı (float)
    Sf = SG.sig_block(np.array(X + Y, float), N)
    e8 = T.max_abs_diff(T.inverse_series(Sf), T.antipode(Sf, d))
    check("ters_seri_eq_antipod_float", e8 < 1e-6 * max(np.max(np.abs(l)) for l in Sf), f"{e8:.2e}")

    # 9) log/exp gidiş-dönüş ve Lyndon (log-imza bir Lie elemanıdır, Ree 1958)
    Ls = T.log(Sf)
    back = T.exp_tensor(Ls)
    e9 = max(T.rel_err_levels(back, Sf))
    check("log_exp_gidis_donus", e9 < 1e-10, f"{e9:.2e}")
    coeffs, resid = T.logsig_lyndon(Sf, d)
    scale_ = max(np.max(np.abs(l)) for l in Ls[1:])
    check("logsig_lie_elemani", resid / scale_ < 1e-10, f"artık/ölçek {resid/scale_:.2e}")
    dims = [T.witt_dim(d, k) for k in range(1, N + 1)]
    check("lyndon_sayisi_eq_witt", [len(c) for c in coeffs] == dims, f"d=3 Witt {dims}")

    # 10) Lemma: tamsayı artışlarda k!·S_k ∈ Z  ve mod-p blok algoritması = tanım (kesin)
    p = SG.P_DEFAULT
    Tint = SG.scaled_int_from_rational(SXY, p)
    Tmod = SG.sig_block_modp(np.array(X + Y, dtype=np.int64), N, p)
    check("lemma_kfakt_tamsayi_ve_modp", all(np.array_equal(a.astype(np.int64), b) for a, b in zip(Tint, Tmod)))
    Tchen = SG.chen_modp(SG.sig_block_modp(np.array(X, np.int64), N, p), SG.sig_block_modp(np.array(Y, np.int64), N, p), p)
    check("chen_modp_kesin", all(np.array_equal(a, b) for a, b in zip(Tchen, Tmod)))

    # 11) Doğrusal değişmezlik: S(LX)_k = L^{⊗k} S(X)_k
    L = np.array([[2.0, 0, 1], [0, -1, 0], [1, 1, 1]])
    S_lx = SG.sig_block(np.array(X + Y, float) @ L.T, N)
    S_t = [Sf[0]]
    Lk = np.ones((1, 1))
    for k in range(1, N + 1):
        Lk = np.kron(Lk, L)
        S_t.append(Lk @ Sf[k])
    e11 = max(T.rel_err_levels(S_lx, S_t))
    check("dogrusal_degismezlik", e11 < 1e-10, f"{e11:.2e}  (birim/kanal dönüşümü yeniden hesap gerektirmez)")

    # 12) Lead-lag alanı = ½ Σ (Δx)^2
    x = np.cumsum(np.array([rnd.randint(-5, 5) for _ in range(200)], float))
    S_ll = SG.sig_block(EM.lead_lag_increments(x), 2)
    area = 0.5 * (S_ll[2][1] - S_ll[2][2])
    qv = 0.5 * np.sum(np.diff(x) ** 2)
    check("leadlag_alan_eq_yarim_QV", abs(area - qv) < 1e-9 * qv, f"alan={area:.6f}  ½QV={qv:.6f}")

    # 13) Kesilmiş imza benzersiz değil: seviye<=2 aynı, seviye 3 farklı iki yol
    P1 = [[1, 0], [0, 1], [-1, 0], [0, -1], [2, 1]]          # birim kare döngü + doğru
    P2 = [[2, 1], [1, 0], [0, 1], [-1, 0], [0, -1]]          # aynı döngü sonda
    s1, s2 = SG.sig_definition_exact(P1, 3), SG.sig_definition_exact(P2, 3)
    check("kesilmis_imza_benzersiz_degil", eq_exact(s1[:3], s2[:3]) and not eq_exact(s1[3:], s2[3:]),
          "aynı artış + aynı Lévy alanı, farklı yol; ayrım ancak seviye 3'te")

    # 14) Sayısal ölçek: float blok imzası, Fraction Horner ile 2000 parçalık rastgele yolda
    Z = [[rnd.randint(-50, 50) for _ in range(d)] for _ in range(400)]
    t0 = time.perf_counter()
    S_ex = SG.sig_fold(frac_arr(Z), 3)
    t_ex = time.perf_counter() - t0
    S_fl = SG.sig_block(np.array(Z, float), 3)
    e14 = max(T.rel_err_levels(S_fl, [np.array([float(v) for v in l]) for l in S_ex]))
    check("float_vs_kesin_400_parca", e14 < 1e-12, f"maks göreli {e14:.2e}, kesin hesap {t_ex:.2f}s")

    os.makedirs(os.path.join(os.path.dirname(HERE), "sonuclar"), exist_ok=True)
    with open(os.path.join(os.path.dirname(HERE), "sonuclar", "test_cebir.json"), "w", encoding="utf-8") as f:
        json.dump(RESULTS, f, ensure_ascii=False, indent=1)
    print(f"\n{sum(1 for v in RESULTS.values() if isinstance(v, dict) and v.get('ok'))} kontrol geçti.")


if __name__ == "__main__":
    main()
