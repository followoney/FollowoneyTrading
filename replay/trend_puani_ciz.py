# Trend Puanı'nı OKX BTC-USDT-SWAP son 200 mumda çizer (15m, 1H, 4H, 1D). replay/trend_puani.mjs ile AYNI (önce tutarlılık denetimi).
# Kullanım: python -I -X utf8 replay/trend_puani_ciz.py [eşik] → docs/gorseller/trend_puani_200.png
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bar_trend_ciz import okx, BULL, BEAR, ZEMIN, METIN

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def trend_puani(h, l, c, esik=3.0, pencere=4):
    n = len(c); st = np.zeros(n, dtype=int); S = np.zeros(n); P = np.zeros(n); s = 0; uo = False; son = []
    for i in range(2, n):
        if s == 0:
            if c[i] > h[i - 1]: s = 1
            elif c[i] < l[i - 1]: s = -1
            st[i] = s; continue
        uy = c[i] < l[i - 1] if s > 0 else c[i] > h[i - 1]
        if uo:
            if s > 0: pt = -2 if c[i] < l[i - 1] else -1 if c[i] < c[i - 1] else 0 if c[i] <= h[i - 1] else (2 if h[i] > h[i - 2] else 1)
            else: pt = -2 if c[i] > h[i - 1] else -1 if c[i] > c[i - 1] else 0 if c[i] >= l[i - 1] else (2 if l[i] < l[i - 2] else 1)
        else:
            R = h[i - 1] - l[i - 1]
            if s > 0:
                if c[i] > h[i - 1]: pt = 1
                elif uy: pt = -1
                elif R > 0: d = (h[i - 1] - c[i]) / R; pt = 0.5 if d < 0.382 else 0 if d < 0.705 else -0.5
                else: pt = 0
            else:
                if c[i] < l[i - 1]: pt = 1
                elif uy: pt = -1
                elif R > 0: d = (c[i] - l[i - 1]) / R; pt = 0.5 if d < 0.382 else 0 if d < 0.705 else -0.5
                else: pt = 0
        son.append(pt); son = son[-pencere:]; top = sum(son); uo = uy; P[i] = pt; S[i] = top
        if top <= -esik: s = -s; son = []; uo = False; S[i] = 0
        st[i] = s
    return st, S, P

def tutarlilik():
    yol = os.path.join(KOK, 'data', 'results', 'trend-puani-kontrol.json')
    if not os.path.exists(yol): return 'Node çıktısı yok (denetim atlandı)'
    k = json.load(open(yol)); b = np.array(k['bars'], dtype=float); st, _, _ = trend_puani(b[:, 2], b[:, 3], b[:, 4], 3.0)
    return f"Node ile tutarlılık (BTC 4H 800 mum, eşik 3): %{100 * (st == np.array(k['st'])).mean():.1f}"

def ciz(ax, b, ad, esik):
    t, o, h, l, c = b.T; n = len(c); x = np.arange(n); st, S, P = trend_puani(h, l, c, esik)
    for i in range(n - 200, n):
        if st[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, alpha=0.20, lw=0)
    renk = np.where(c >= o, BULL, BEAR); g = slice(n - 200, n)
    ax.vlines(x[g], l[g], h[g], color=renk[g], lw=0.7)
    ax.bar(x[g], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[g], bottom=np.minimum(o, c)[g], color=renk[g], width=0.6)
    for i in range(n - 199, n):
        if st[i] != st[i - 1] and st[i - 1] != 0:
            ax.annotate('▲' if st[i] > 0 else '▼', (i, l[i] if st[i] > 0 else h[i]), xytext=(0, -14 if st[i] > 0 else 6), textcoords='offset points', ha='center', color=BULL if st[i] > 0 else BEAR, fontsize=10)
        elif P[i] <= -1: ax.plot(i, h[i] if st[i] > 0 else l[i], 'x', color='#FFC857', ms=3.5, alpha=0.8)
    d1 = int(sum(1 for i in range(n - 199, n) if st[i] != st[i - 1] and st[i - 1] != 0))
    ax.set_title(f'{ad} · son 200 mum · {d1} dönüş · şimdiki trend puanı {S[-1]:+.1f}', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(n - 200.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for sp in ax.spines.values(): sp.set_color('#1A2238')

def main():
    esik = float(sys.argv[1]) if len(sys.argv) > 1 else 3.0
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad) in zip(axs.flat, [('15m', '15 dk'), ('1H', '1 saat'), ('4H', '4 saat'), ('1Dutc', '1 gün')]):
        ciz(ax, okx(bar, 400), f'OKX BTC-USDT-SWAP {ad}', esik)
    fig.suptitle(f'Trend Puanı (eşik {esik}, son 4 mum) — zemin: trend · ▲▼ dönüş · sarı ×: eksi puan (uyarı / zayıflama)', color=METIN, fontsize=11)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    yol = os.path.join(KOK, 'docs', 'gorseller', 'trend_puani_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
