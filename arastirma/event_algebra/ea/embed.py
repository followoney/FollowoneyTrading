"""Piyasa olaylarını sürekli bir yola gömme.

OLAY GÖMMESİ (bu çalışmanın tasarımı; literatürdeki "rectilinear / lead-lag" gömmelerin
dört kanallı, işlem-olayına uyarlanmış biçimi):

  Kanallar  X = (t, p, V, F)
     t : zaman                      (saniye  | tamsayı kipte µs)
     p : fiyat - p_ref              (USD     | tamsayı kipte sent)
     V : kümülatif hacim            (BTC     | satoshi)
     F : kümülatif işaretli akış     (BTC     | satoshi)   (CVD; alıcı saldırgan +, satıcı -)

  İşlem i üç temel harekete açılır (sıra bilinçli seçilmiştir):
     (a) bekleme   : Δ = (t_i - t_{i-1}) e_t            fiyat t_{i-1}..t_i boyunca p_{i-1}'de sabit
     (b) fiyat     : Δ = (p_i - p_{i-1}) e_p            fiyat keşfi (sıçrama)
     (c) yürütme   : Δ = q_i e_V + s_i q_i e_F          hacim YENİ fiyatta gerçekleşir

  Bu sıra sayesinde 2. seviye imza koordinatları kesin finansal büyüklüklerdir:
     S^{pt} = Σ (p_{i-1}-p_0)(t_i - t_{i-1})   = (TWAP - p_0)·süre      (adım fonksiyonu TWAP'ı)
     S^{pV} = Σ (p_i - p_0) q_i                = (VWAP - p_0)·hacim
     S^{pF} = Σ (p_i - p_0) s_i q_i
     S^{Fp} = Σ (F_{i-1}-F_0)(p_i - p_{i-1})   akışın fiyattan ÖNCE birikip birikmediği
"""
from __future__ import annotations

import numpy as np

CHANNELS = ("t", "p", "V", "F")
FLOAT_UNITS = {"t": 1e-6, "p": 1e-2, "V": 1e-8, "F": 1e-8}   # tamsayı birimden float birime çarpan


def event_increments(tr, a: int = 0, b: int | None = None, integer: bool = False, drop_zero: bool = True):
    """[a, b) işlemleri için yol artışları. Dönen: (D (m,4), trade_of_seg (m,))."""
    b = len(tr["time_us"]) if b is None else b
    t = tr["time_us"][a:b]
    p = tr["price_c"][a:b]
    q = tr["qty_s"][a:b]
    s = tr["side"][a:b].astype(np.int64)
    n = b - a
    t_prev = tr["time_us"][a - 1] if a > 0 else t[0]
    p_prev = tr["price_c"][a - 1] if a > 0 else p[0]
    dt = np.diff(t, prepend=t_prev)
    dp = np.diff(p, prepend=p_prev)
    seg = np.zeros((n, 3, 4), dtype=np.int64)
    seg[:, 0, 0] = dt
    seg[:, 1, 1] = dp
    seg[:, 2, 2] = q
    seg[:, 2, 3] = s * q
    flat = seg.reshape(3 * n, 4)
    idx = np.repeat(np.arange(a, b, dtype=np.int64), 3)
    if drop_zero:
        keep = np.any(flat != 0, axis=1)
        flat, idx = flat[keep], idx[keep]
    if integer:
        return flat, idx
    scale = np.array([FLOAT_UNITS[c] for c in CHANNELS])
    return flat.astype(np.float64) * scale, idx


def seg_bounds_for_trades(trade_of_seg, trade_bounds):
    """İşlem sınırlarını parça sınırlarına çevirir (blok [a,b) işlemleri ↔ parça aralığı)."""
    return np.searchsorted(trade_of_seg, np.asarray(trade_bounds), side="left")


def lead_lag_increments(x):
    """1-B seri için lead-lag gömmesi: (x_i, x_{i-1}) → (x_i, x_i) sırasıyla önce lead, sonra lag.
    Lévy alanı A(lead,lag) = ½ Σ (Δx)^2  (gerçekleşmiş karesel değişimin yarısı)."""
    dx = np.diff(np.asarray(x, dtype=float))
    out = np.zeros((2 * len(dx), 2))
    out[0::2, 0] = dx
    out[1::2, 1] = dx
    return out


def time_price_increments(D4):
    """4-B olay yolunun (t, p) izdüşümü (doğrusal izdüşüm imzayla değişmeli; sıfır parçalar atılır)."""
    D = D4[:, :2]
    return D[np.any(D != 0, axis=1)]
