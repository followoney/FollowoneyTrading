"""Kesilmiş imzadan fiyat yolunu (kısmen) geri kurma — polinom moment yöntemi.

Önerme (kanıtı belgelerde, §3.4): zaman-artırımlı X=(t,p) yolu için
    S^{p t^k}(X) = ∫_0^T (T-s)^{k-1}/(k-1)! · (p_s - p_0) ds ,   k ≥ 1.
Dolayısıyla N. dereceye kesilmiş imza, (p - p_0)'ın [0,T] üzerinde derecesi ≤ N-2 olan
polinomlarla iç çarpımlarını (momentlerini) KESİN olarak içerir. En iyi L² geri kurulum,
bu momentlerden elde edilen dik izdüşümdür. (Diğer kelimeler doğrusal olmayan momentler taşır;
bu yöntem kurtarılabilir bilginin bir ALT sınırını verir.)
"""
from __future__ import annotations

from math import factorial

import numpy as np

from . import tensor as T


def moments_from_sig(S, N: int, t_idx: int = 0, p_idx: int = 1, d: int = 2):
    """b_j = ∫ u^j (p_s - p_0) ds ,  u = (T - s)/T ,  j = 0..N-2."""
    Tdur = float(T.coeff(S, (t_idx,), d))
    b = []
    for j in range(0, N - 1):
        w = (p_idx,) + (t_idx,) * (j + 1)
        b.append(float(T.coeff(S, w, d)) * factorial(j) / Tdur ** j)
    return np.array(b), Tdur


def reconstruct_poly(S, N: int, s_grid, d: int = 2, t_idx: int = 0, p_idx: int = 1):
    """Izgara s∈[0,T] üzerinde p̂(s) - p_0 döndürür (derece N-2 L² izdüşümü)."""
    if N < 2:
        Tdur = float(T.coeff(S, (t_idx,), d))
        dp = float(T.coeff(S, (p_idx,), d))
        return np.full_like(s_grid, dp / 2.0, dtype=float)   # tek bilgi: artış; ortalama tahmin
    b, Tdur = moments_from_sig(S, N, t_idx, p_idx, d)
    K = len(b)
    # u-tabanında Legendre (kaydırılmış) ile kararlı çözüm: φ_i(u) = P_i(2u-1)
    # monomial → Legendre dönüşümü: G c = b,  G_ij = ∫ u^{i+j} ds = T/(i+j+1)
    G = np.array([[Tdur / (i + j + 1) for j in range(K)] for i in range(K)])
    c = np.linalg.solve(G, b)
    u = (Tdur - np.asarray(s_grid, float)) / Tdur
    return sum(ci * u ** i for i, ci in enumerate(c))


def step_path_on_grid(t, p, grid):
    """Gerçek adım fonksiyonu fiyat yolu (son işlem fiyatı) ızgarada."""
    k = np.searchsorted(t, grid, side="right") - 1
    k = np.clip(k, 0, len(p) - 1)
    return p[k]


def zigzag_reversals(p, thr):
    """Eşik `thr` (fiyat birimi) ile zigzag dönüş sayısı ve pivotlar."""
    n = len(p)
    if n == 0:
        return 0, []
    pl = p.tolist() if hasattr(p, "tolist") else list(p)
    piv = [0]
    direction, ext = 0, 0
    for i in range(1, n):
        x = pl[i]
        if direction == 0:
            if x - pl[0] >= thr:
                direction, ext = 1, i
            elif pl[0] - x >= thr:
                direction, ext = -1, i
        elif direction == 1:
            if x > pl[ext]:
                ext = i
            elif pl[ext] - x >= thr:
                piv.append(ext)
                direction, ext = -1, i
        else:
            if x < pl[ext]:
                ext = i
            elif x - pl[ext] >= thr:
                piv.append(ext)
                direction, ext = 1, i
    reversals = len(piv) - 1
    if ext != piv[-1]:
        piv.append(ext)
    if piv[-1] != n - 1:
        piv.append(n - 1)
    return reversals, piv
