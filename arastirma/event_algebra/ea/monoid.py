"""Birleştirilebilir özetler (monoidler) ve aralık sorguları için segment ağacı.

Ana gözlem: Event Algebra durumu bir ÇARPIM MONOİDİDİR
    𝔈 = G^(N)(R^d) [Chen ⊗]  ×  OHLC [ilk/son/maks/min]  ×  (sayım, hacim, …) [+]  ×  MMR [kanonik ekleme]
Her bileşenin birleştirmesi birleşmeli (associative) olduğundan:
  · akış güncellemesi O(1) (sabit boyut),
  · parçalara ayırıp paralel hesap + birleştirme (Agarwal ve ark. 2013, "mergeable summaries"),
  · segment ağacı ile O(log n) aralık sorgusu
mümkündür. Kriptografik hash'ler bilinçli olarak birleşmeli DEĞİLDİR → MMR kanonik ağaç şekli kullanır.
"""
from __future__ import annotations

import numpy as np

from . import tensor as T


class OHLCV:
    __slots__ = ("o", "h", "l", "c", "v", "bv", "n", "t0", "t1")

    def __init__(self, o=np.nan, h=-np.inf, l=np.inf, c=np.nan, v=0.0, bv=0.0, n=0, t0=None, t1=None):
        self.o, self.h, self.l, self.c, self.v, self.bv, self.n, self.t0, self.t1 = o, h, l, c, v, bv, n, t0, t1

    @staticmethod
    def identity():
        return OHLCV()

    @staticmethod
    def of_trades(price, qty, side, t):
        if len(price) == 0:
            return OHLCV()
        return OHLCV(price[0], price.max(), price.min(), price[-1], qty.sum(), qty[side > 0].sum(), len(price), t[0], t[-1])

    def merge(self, other: "OHLCV") -> "OHLCV":
        if self.n == 0:
            return other
        if other.n == 0:
            return self
        return OHLCV(self.o, max(self.h, other.h), min(self.l, other.l), other.c, self.v + other.v,
                     self.bv + other.bv, self.n + other.n, self.t0, other.t1)


class SigElem:
    """Chen grubu elemanı (kesilmiş imza) — monoid sarmalayıcı."""
    __slots__ = ("S",)

    def __init__(self, S):
        self.S = S

    def merge(self, other):
        return SigElem(T.mul(self.S, other.S))


class Product:
    """Çarpım monoidi: bileşen bileşen birleştirme."""
    __slots__ = ("parts",)

    def __init__(self, *parts):
        self.parts = parts

    def merge(self, other):
        return Product(*[a.merge(b) for a, b in zip(self.parts, other.parts)])


class TwoStackWindow:
    """Kayan pencere toplayıcı (iki yığın / FIFO): ters eleman gerektirmez, itme/çekme amortize O(1)
    birleştirme, çıkarma yapmaz → sayısal olarak kararlı. Sıra korunur: sorgu = (eski ön) ⊗ (yeni arka)."""

    def __init__(self, identity):
        self.e = identity
        self.front = []          # (eleman, eleman ⊗ ... ⊗ ön-yığının en yenisi)  — en eski sonda
        self.back = []
        self.back_agg = identity
        self.merges = 0

    def push(self, x):
        self.back.append(x)
        self.back_agg = self.back_agg.merge(x)
        self.merges += 1

    def pop(self):
        if not self.front:
            acc = self.e
            while self.back:
                x = self.back.pop()
                acc = x.merge(acc)
                self.merges += 1
                self.front.append((x, acc))
            self.back_agg = self.e
        self.front.pop()

    def query(self):
        self.merges += 1
        f = self.front[-1][1] if self.front else self.e
        return f.merge(self.back_agg)


class SegmentTree:
    """Herhangi bir monoid için aralık birleştirme; sorgu O(log n) birleştirme.
    Birleştirme sırası korunur (değişmeli olmayan Chen çarpımı için şart)."""

    def __init__(self, leaves, identity):
        n = 1
        while n < len(leaves):
            n *= 2
        self.n = n
        self.identity = identity
        self.tree = [identity] * (2 * n)
        for i, x in enumerate(leaves):
            self.tree[n + i] = x
        for i in range(n - 1, 0, -1):
            self.tree[i] = self.tree[2 * i].merge(self.tree[2 * i + 1])

    def query(self, a: int, b: int):
        """[a, b) yapraklarının sıralı birleşimi."""
        left, right = self.identity, self.identity
        a += self.n
        b += self.n
        n_merges = 0
        while a < b:
            if a & 1:
                left = left.merge(self.tree[a]); a += 1; n_merges += 1
            if b & 1:
                b -= 1; right = self.tree[b].merge(right); n_merges += 1
            a >>= 1
            b >>= 1
        return left.merge(right), n_merges + 1
