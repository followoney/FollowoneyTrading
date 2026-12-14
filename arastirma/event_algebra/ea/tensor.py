"""Kesilmiş tensör cebiri T^(N)(R^d).

Gösterim: bir eleman `levels` listesidir; levels[k].shape == batch + (d**k,).
levels[0] skaler bileşendir (son ekseni 1 uzunluklu). Kelime (i1..ik) <-> düz indeks
sum_j i_j * d**(k-j)  (satır-öncelikli, numpy reshape ile uyumlu).

Burada yazılan her işlem literatürde tanımlıdır (Chen 1954/1957, Reutenauer 1993);
kodun doğruluğu tests/test_cebir.py içindeki kesin (rasyonel) testlerle sınanır.
"""
from __future__ import annotations

from fractions import Fraction
from functools import lru_cache
from math import factorial

import numpy as np


# ---------------------------------------------------------------- temel yapılar
def level_dims(d: int, N: int) -> list[int]:
    return [d ** k for k in range(N + 1)]


def sig_size(d: int, N: int, include_zero: bool = False) -> int:
    s = sum(d ** k for k in range(1, N + 1))
    return s + 1 if include_zero else s


def one(d: int, N: int, batch=(), dtype=float):
    out = [np.zeros(tuple(batch) + (d ** k,), dtype=dtype) for k in range(N + 1)]
    out[0][...] = 1
    return out


def zero(d: int, N: int, batch=(), dtype=float):
    return [np.zeros(tuple(batch) + (d ** k,), dtype=dtype) for k in range(N + 1)]


def _outer(a, b):
    shape = np.broadcast_shapes(a.shape[:-1], b.shape[:-1])
    return (a[..., :, None] * b[..., None, :]).reshape(shape + (a.shape[-1] * b.shape[-1],))


def add(A, B):
    return [a + b for a, b in zip(A, B)]


def sub(A, B):
    return [a - b for a, b in zip(A, B)]


def scale(A, c):
    return [a * c for a in A]


def mul(A, B, N: int | None = None):
    """Tensör (Chen) çarpımı: (A⊗B)_k = Σ_{i=0..k} A_i ⊗ B_{k-i}."""
    N = len(A) - 1 if N is None else N
    out = []
    for k in range(N + 1):
        acc = None
        for i in range(k + 1):
            t = _outer(A[i], B[k - i])
            acc = t if acc is None else acc + t
        out.append(acc)
    return out


def exp_vec(v, N: int):
    """Doğrusal bir parçanın imzası: exp(v) = Σ v^{⊗k}/k!  (v.shape = batch+(d,))."""
    v = np.asarray(v)
    out = [np.ones(v.shape[:-1] + (1,), dtype=v.dtype if v.dtype != object else object)]
    if v.dtype == object:
        out[0] = np.full(v.shape[:-1] + (1,), Fraction(1), dtype=object)
    for k in range(1, N + 1):
        out.append(_outer(out[-1], v) / k)
    return out


def antipode(S, d: int):
    """Grup-benzeri elemanın tersi: (S^{-1})_k = (-1)^k · kelime-ters(S_k)  (Chen 1954, Ree 1958)."""
    out = []
    for k, lev in enumerate(S):
        if k <= 1:
            out.append(lev * (-1) ** k)
            continue
        batch = lev.shape[:-1]
        t = lev.reshape(batch + (d,) * k)
        nb = len(batch)
        perm = tuple(range(nb)) + tuple(range(nb + k - 1, nb - 1, -1))
        out.append(((-1) ** k) * np.transpose(t, perm).reshape(batch + (d ** k,)))
    return out


def inverse_series(S):
    """Genel ters (S_0 = 1): S^{-1} = Σ_m (1-S)^m. Grup-benzeri olmayan elemanlarda da geçerli."""
    N = len(S) - 1
    X = [np.zeros_like(S[0])] + [-s for s in S[1:]]          # X = 1 - S (level0 = 0)
    res = [np.ones_like(S[0])] + [np.zeros_like(s) for s in S[1:]]
    P = [np.ones_like(S[0])] + [np.zeros_like(s) for s in S[1:]]
    for _ in range(N):
        P = mul(P, X)
        res = add(res, P)
    return res


def log(S):
    """Tensör logaritması: log(1+X) = Σ_{m=1..N} (-1)^{m+1} X^m / m  (X = S - 1)."""
    N = len(S) - 1
    X = [np.zeros_like(S[0])] + [s.copy() for s in S[1:]]
    res = [np.zeros_like(s) for s in S]
    P = [np.ones_like(S[0])] + [np.zeros_like(s) for s in S[1:]]
    for m in range(1, N + 1):
        P = mul(P, X)
        c = (1.0 if m % 2 == 1 else -1.0) / m
        res = add(res, scale(P, c))
    return res


def exp_tensor(L):
    """exp(L) = Σ L^m/m!  (L_0 = 0 varsayılır)."""
    N = len(L) - 1
    res = [np.ones_like(L[0])] + [np.zeros_like(l) for l in L[1:]]
    P = [np.ones_like(L[0])] + [np.zeros_like(l) for l in L[1:]]
    for m in range(1, N + 1):
        P = scale(mul(P, L), 1.0 / m)
        res = add(res, P)
    return res


def flatten(S, include_zero=False):
    parts = S if include_zero else S[1:]
    return np.concatenate([np.asarray(p).reshape(p.shape[:-1] + (-1,)) for p in parts], axis=-1)


def unflatten(vec, d: int, N: int):
    vec = np.asarray(vec)
    out = [np.ones(vec.shape[:-1] + (1,), dtype=vec.dtype)]
    o = 0
    for k in range(1, N + 1):
        out.append(vec[..., o:o + d ** k])
        o += d ** k
    return out


def max_abs_diff(A, B):
    return max(float(np.max(np.abs(np.asarray(a, float) - np.asarray(b, float)))) for a, b in zip(A, B))


def rel_err_levels(A, B):
    """Seviye başına göreli hata: ||A_k - B_k||_inf / max(||B_k||_inf, tiny)."""
    out = []
    for a, b in zip(A[1:], B[1:]):
        a = np.asarray(a, float)
        b = np.asarray(b, float)
        den = max(float(np.max(np.abs(b))), 1e-300)
        out.append(float(np.max(np.abs(a - b))) / den)
    return out


# ---------------------------------------------------------------- kelimeler
def word_index(word, d: int) -> int:
    idx = 0
    for a in word:
        idx = idx * d + a
    return idx


def index_word(idx: int, k: int, d: int):
    w = []
    for _ in range(k):
        w.append(idx % d)
        idx //= d
    return tuple(reversed(w))


def coeff(S, word, d: int):
    k = len(word)
    return S[k][..., word_index(word, d)]


# ---------------------------------------------------------------- Lyndon / log-imza
def mobius(n: int) -> int:
    res, m, p = 1, n, 2
    while p * p <= m:
        if m % p == 0:
            m //= p
            if m % p == 0:
                return 0
            res = -res
        p += 1
    if m > 1:
        res = -res
    return res


def witt_dim(d: int, k: int) -> int:
    """Serbest Lie cebirinin k. derece boyutu (Witt formülü)."""
    s = 0
    for m in range(1, k + 1):
        if k % m == 0:
            s += mobius(m) * d ** (k // m)
    return s // k


def logsig_size(d: int, N: int) -> int:
    return sum(witt_dim(d, k) for k in range(1, N + 1))


@lru_cache(maxsize=None)
def lyndon_words(d: int, N: int):
    """Duval algoritması: uzunluğu <= N olan Lyndon kelimeleri (sözlük sırasında)."""
    out = []
    w = [-1]
    while w:
        w[-1] += 1
        out.append(tuple(w))
        m = len(w)
        while len(w) < N:
            w.append(w[len(w) - m])
        while w and w[-1] == d - 1:
            w.pop()
    return tuple(sorted(out, key=lambda x: (len(x), x)))


def _is_lyndon(w):
    n = len(w)
    return all(w < w[i:] + w[:i] for i in range(1, n)) if n > 1 else True


def standard_factorization(w):
    """w = u v; v w'nin en uzun öz Lyndon soneki (Chen–Fox–Lyndon)."""
    for i in range(1, len(w)):
        if _is_lyndon(w[i:]):
            return w[:i], w[i:]
    raise ValueError(w)


@lru_cache(maxsize=None)
def lyndon_bracket_tensor(w, d: int):
    """P_w Lie elemanının kelime açılımı (seviye |w| vektörü, tamsayı katsayılı)."""
    k = len(w)
    if k == 1:
        v = np.zeros(d, dtype=np.int64)
        v[w[0]] = 1
        return v
    u, v = standard_factorization(w)
    a = lyndon_bracket_tensor(u, d)
    b = lyndon_bracket_tensor(v, d)
    return np.outer(a, b).reshape(-1) - np.outer(b, a).reshape(-1)


def logsig_lyndon(S, d: int):
    """log S'yi Lyndon tabanında (P_w) yazar. Döndürür: katsayılar listesi (seviye başına) ve
    yeniden kurulum artığı (log S gerçekten bir Lie elemanıysa ~0 olmalı; Ree 1958)."""
    L = log(S)
    N = len(S) - 1
    coeffs, residual = [], 0.0
    for k in range(1, N + 1):
        words = [w for w in lyndon_words(d, N) if len(w) == k]
        M = np.stack([lyndon_bracket_tensor(w, d).astype(float) for w in words], axis=1)  # (d^k, nk)
        rows = [word_index(w, d) for w in words]
        A = M[rows, :]                         # üçgensel (Reutenauer Thm 5.1)
        c = np.linalg.solve(A, np.asarray(L[k], float)[rows])
        residual = max(residual, float(np.max(np.abs(M @ c - np.asarray(L[k], float)))))
        coeffs.append(c)
    return coeffs, residual


def binom(n: int, k: int) -> int:
    return factorial(n) // (factorial(k) * factorial(n - k))
