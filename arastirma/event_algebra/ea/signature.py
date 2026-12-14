"""Yol imzası hesapları — dört bağımsız yol.

1) horner_update / sig_fold      : tek parçalı, sıralı (akış) güncelleme. S <- S ⊗ exp(Δ).
                                   "Fused multiply-exponentiate" (Kidger & Lyons 2021, Signatory).
2) sig_block / sig_blocked       : blok içinde seviye-seviye vektörel özyineleme + kümülatif toplam,
                                   bloklar arasında Chen çarpımı.
3) sig_definition_exact          : TANIMDAN (yinelenmiş integral) kesin rasyonel hesap. Her parçada
                                   S^{w a}(s) = S^{w a}(0) + Δ_a ∫_0^s S^w(σ) dσ polinom integrali.
                                   Chen özdeşliği KULLANILMAZ; diğer yöntemleri sınamak içindir.
4) sig_block_modp / chen_modp    : tamsayı artışlarda T_k = k!·S_k ∈ Z (bkz. Lemma, belgeler);
                                   mod p kesin, platformdan bağımsız, bit-bit tekrarlanabilir.
"""
from __future__ import annotations

from fractions import Fraction
from math import comb

import numpy as np

from . import tensor as T


# ---------------------------------------------------------------- 1) akış güncellemesi
def horner_update(S, delta, N: int):
    """S <- S ⊗ exp(delta), yerinde değil; yeni liste döndürür. delta.shape=(d,)."""
    S = [s.copy() for s in S]
    for k in range(N, 0, -1):
        t = S[0] * (delta / k)
        for j in range(1, k):
            t = np.multiply.outer(t + S[j], delta / (k - j)).reshape(-1)
        S[k] = S[k] + t
    return S


def sig_fold(D, N: int, S0=None):
    D = np.asarray(D)
    d = D.shape[1]
    if S0 is None:
        S = T.one(d, N, dtype=D.dtype)
        if D.dtype == object:
            S = [np.array([Fraction(1)], dtype=object)] + [np.full(d ** k, Fraction(0), dtype=object)
                                                           for k in range(1, N + 1)]
    else:
        S = [s.copy() for s in S0]
    for delta in D:
        S = horner_update(S, delta, N)
    return S


# ---------------------------------------------------------------- 2) blok-vektörel
def sig_block(D, N: int):
    """Parçalı doğrusal yolun imzası, tek blok, tam vektörel.

    Özyineleme (Chen'in parça düzeyindeki biçimi):
      P^(k)_j = P^(k)_{j-1} + Σ_{i=1..k} P^(k-i)_{j-1} ⊗ Δ_j^{⊗i}/i!
    Önce düşük seviyelerin önek dizileri, sonra üst seviye yalnız toplam olarak hesaplanır.
    Bellek O(m·d^N), işlem O(N·m·d^N)."""
    D = np.asarray(D, dtype=float)
    m, d = D.shape
    if m == 0:
        return T.one(d, N)
    Dp = [np.ones((m, 1))]
    for i in range(1, N + 1):
        Dp.append((Dp[-1][:, :, None] * D[:, None, :]).reshape(m, -1) / i)
    excl = [np.ones((m, 1))]
    final = [np.ones(1)]
    for k in range(1, N + 1):
        inc = np.zeros((m, d ** k))
        for i in range(1, k + 1):
            inc += (excl[k - i][:, :, None] * Dp[i][:, None, :]).reshape(m, -1)
        if k < N:
            cs = np.cumsum(inc, axis=0)
            final.append(cs[-1].copy())
            ex = np.empty_like(cs)
            ex[0] = 0.0
            ex[1:] = cs[:-1]
            excl.append(ex)
            del cs
        else:
            final.append(inc.sum(axis=0))
        del inc
    return final


def sig_blocked(D, N: int, block: int = 20000, S0=None):
    D = np.asarray(D, dtype=float)
    d = D.shape[1]
    S = T.one(d, N) if S0 is None else S0
    for a in range(0, D.shape[0], block):
        S = T.mul(S, sig_block(D[a:a + block], N))
    return S


def window_signatures(D, bounds, N: int, max_block: int = 20000):
    """Her [bounds[i], bounds[i+1]) parça aralığı için imza. Dönen: düz (W, sig_size) dizi."""
    d = D.shape[1]
    out = np.zeros((len(bounds) - 1, T.sig_size(d, N)))
    for i in range(len(bounds) - 1):
        a, b = int(bounds[i]), int(bounds[i + 1])
        S = sig_blocked(D[a:b], N, block=max_block) if b - a > max_block else sig_block(D[a:b], N)
        out[i] = T.flatten(S)
    return out


# ---------------------------------------------------------------- 3) tanımdan kesin
def sig_definition_exact(D, N: int):
    """Yinelenmiş integrallerin tanımından, kesin rasyonel aritmetikle.

    S^{()} = 1 ;  S^{w a}(t) = ∫_0^t S^w(u) dX^a(u).
    Parça j üzerinde X(u) = X_{j-1} + s Δ_j (s ∈ [0,1]) ⇒ dX^a = Δ_j^a ds; S^w(s) s'nin polinomudur.
    """
    D = [[Fraction(x) for x in row] for row in D]
    d = len(D[0])
    words = [()]
    by_len = {0: [()]}
    for k in range(1, N + 1):
        by_len[k] = [w + (a,) for w in by_len[k - 1] for a in range(d)]
        words += by_len[k]
    val = {w: Fraction(0) for w in words}
    val[()] = Fraction(1)
    for delta in D:
        poly = {(): [Fraction(1)]}  # katsayılar s^0, s^1, ...
        for k in range(1, N + 1):
            for w in by_len[k]:
                prefix, a = w[:-1], w[-1]
                p = poly[prefix]
                integ = [val[w]] + [delta[a] * c / (i + 1) for i, c in enumerate(p)]
                poly[w] = integ
        for w in words[1:]:
            val[w] = sum(poly[w], Fraction(0))  # s = 1'de değer
    out = [np.array([Fraction(1)], dtype=object)]
    for k in range(1, N + 1):
        out.append(np.array([val[w] for w in by_len[k]], dtype=object))
    return out


# ---------------------------------------------------------------- 4) mod-p kesin (k!-ölçekli tamsayı imza)
P_DEFAULT = 2 ** 31 - 1  # Mersenne asalı


def sig_block_modp(Dint, N: int, p: int = P_DEFAULT):
    """T_k = k!·S_k (mod p).  T^(k)_j = T^(k)_{j-1} + Σ_i C(k,i) T^(k-i)_{j-1} ⊗ Δ_j^{⊗i}."""
    D = np.asarray(Dint, dtype=np.int64) % p
    m, d = D.shape
    pw = [np.ones((m, 1), dtype=np.int64)]
    for i in range(1, N + 1):
        pw.append(((pw[-1][:, :, None] * D[:, None, :]) % p).reshape(m, -1))
    excl = [np.ones((m, 1), dtype=np.int64)]
    final = [np.ones(1, dtype=np.int64)]
    for k in range(1, N + 1):
        inc = np.zeros((m, d ** k), dtype=np.int64)
        for i in range(1, k + 1):
            prod = ((excl[k - i][:, :, None] * pw[i][:, None, :]) % p).reshape(m, -1)
            inc = (inc + comb(k, i) * prod) % p
        if k < N:
            cs = np.cumsum(inc, axis=0) % p   # m*p < 2^63 (m < 2^32)
            final.append(cs[-1].copy())
            ex = np.zeros_like(cs)
            ex[1:] = cs[:-1]
            excl.append(ex)
        else:
            final.append(inc.sum(axis=0) % p)
    return final


def chen_modp(A, B, p: int = P_DEFAULT):
    """(A⊗B)_k = Σ_a C(k,a) A_a ⊗ B_{k-a}  (k!-ölçekli gösterimde Chen)."""
    N = len(A) - 1
    out = []
    for k in range(N + 1):
        acc = None
        for a in range(k + 1):
            t = (np.multiply.outer(A[a], B[k - a]).reshape(-1) % p) * comb(k, a) % p
            acc = t if acc is None else (acc + t) % p
        out.append(acc)
    return out


def sig_blocked_modp(Dint, N: int, p: int = P_DEFAULT, block: int = 20000):
    D = np.asarray(Dint, dtype=np.int64)
    d = D.shape[1]
    S = [np.ones(1, dtype=np.int64)] + [np.zeros(d ** k, dtype=np.int64) for k in range(1, N + 1)]
    for a in range(0, D.shape[0], block):
        S = chen_modp(S, sig_block_modp(D[a:a + block], N, p), p)
    return S


def scaled_int_from_rational(S, p: int | None = None):
    """Rasyonel imzadan k!-ölçekli tamsayı imzaya (paydalar k!'i böler; Lemma 1)."""
    from math import factorial
    out = []
    for k, lev in enumerate(S):
        vals = []
        for x in lev:
            y = Fraction(x) * factorial(k)
            assert y.denominator == 1, f"payda k! bölmüyor: seviye {k}, {y}"
            vals.append(int(y.numerator) % p if p else int(y.numerator))
        out.append(np.array(vals, dtype=np.int64 if p else object))
    return out
