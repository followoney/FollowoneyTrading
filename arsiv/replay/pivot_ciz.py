# Pivot Merdiveni'ni OKX BTC-USDT-SWAP son 200 kapanmış mumda çizer (5m, 15m, 1H, 4H). Kural replay/pivot_merdiven.mjs ile AYNI.
# Kullanım: python -I -X utf8 replay/pivot_ciz.py [k] [M] [tampon]   → docs/gorseller/pivot_merdiveni_200.png
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bar_trend_ciz import okx, bar_trend, BULL, BEAR, ZEMIN, METIN

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def atr14(h, l, c):
    A = np.zeros(len(c)); a = float('nan')
    for i in range(len(c)):
        tr = max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) if i else h[i] - l[i]
        a = tr if a != a else a + (tr - a) / min(14, i + 1); A[i] = a
    return A

def pivot_merdiven(h, l, c, k=3, M=1, tampon=0.0):
    n = len(c); A = atr14(h, l, c); st = np.zeros(n, dtype=int); bas = np.full(n, np.nan); uy = np.zeros(n, dtype=bool)
    PL = PH = None; tepe = -np.inf; dip = np.inf; s = 0; W = None; phs, pls = [], []
    for i in range(n):
        p = i - k
        if p >= k:
            ph = all(h[j] < h[p] for j in range(p - k, p + k + 1) if j != p)
            pl = all(l[j] > l[p] for j in range(p - k, p + k + 1) if j != p)
            if ph: PH = h[p]; dip = min(l[p:i]) if i > p else np.inf; phs.append(p)
            if pl: PL = l[p]; tepe = max(h[p:i]) if i > p else -np.inf; pls.append(p)
        tepe = max(tepe, h[i]); dip = min(dip, l[i])
        if s == 0:
            if PH is not None and c[i] > PH: s = 1
            elif PL is not None and c[i] < PL: s = -1
        elif s == 1:
            if W is not None:
                if c[i] > W[0]: W = None
                elif c[i] < W[1] - tampon * A[i]: s = -1; W = None
            elif PL is not None and c[i] < PL: W = (tepe, min(l[max(0, i - M + 1):i + 1]))
        else:
            if W is not None:
                if c[i] < W[0]: W = None
                elif c[i] > W[1] + tampon * A[i]: s = 1; W = None
            elif PH is not None and c[i] > PH: W = (dip, max(h[max(0, i - M + 1):i + 1]))
        st[i] = s; bas[i] = PL if s == 1 else (PH if s == -1 else np.nan); uy[i] = W is not None
    return st, bas, uy, phs, pls

def tutarlilik():
    yol = os.path.join(KOK, 'data', 'results', 'pivot-kontrol.json')
    if not os.path.exists(yol): return 'Node çıktısı yok (denetim atlandı)'
    k = json.load(open(yol)); b = np.array(k['bars'], dtype=float)
    st, *_ = pivot_merdiven(b[:, 2], b[:, 3], b[:, 4], 3, 1, 0.0)
    return f"Node ile tutarlılık (BTC 1H 600 mum, K3): %{100 * (st == np.array(k['st'])).mean():.1f}"

def ciz(ax, b, ad, k, M, tampon):
    t, o, h, l, c = b.T; n = len(c); x = np.arange(n)
    st, bas, uy, phs, pls = pivot_merdiven(h, l, c, k, M, tampon); bst, _ = bar_trend(o, h, l, c)
    for i in range(n - 200, n):
        if st[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, alpha=0.20 if not uy[i] else 0.07, lw=0)
    renk = np.where(c >= o, BULL, BEAR); g = slice(n - 200, n)
    ax.vlines(x[g], l[g], h[g], color=renk[g], lw=0.7)
    ax.bar(x[g], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[g], bottom=np.minimum(o, c)[g], color=renk[g], width=0.6)
    for i in range(n - 200, n):
        if not np.isnan(bas[i]): ax.hlines(bas[i], i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, lw=1.8)
    for p in phs:
        if p >= n - 200: ax.plot(p, h[p], 'o', color=BEAR, ms=3, alpha=0.7)
    for p in pls:
        if p >= n - 200: ax.plot(p, l[p], 'o', color=BULL, ms=3, alpha=0.7)
    for i in range(n - 199, n):
        if st[i] != st[i - 1] and st[i - 1] != 0:
            ax.annotate('▲' if st[i] > 0 else '▼', (i, l[i] if st[i] > 0 else h[i]), xytext=(0, -13 if st[i] > 0 else 5), textcoords='offset points', ha='center', color=BULL if st[i] > 0 else BEAR, fontsize=10)
    d1 = int(sum(1 for i in range(n - 199, n) if st[i] != st[i - 1] and st[i - 1] != 0))
    d2 = int(sum(1 for i in range(n - 199, n) if bst[i] != bst[i - 1] and bst[i - 1] != 0))
    ax.set_title(f'{ad} · son 200 mum · pivot merdiveni {d1} dönüş (mum merdiveni {d2})', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(n - 200.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for sp in ax.spines.values(): sp.set_color('#1A2238')

def main():
    k = int(sys.argv[1]) if len(sys.argv) > 1 else 3; M = int(sys.argv[2]) if len(sys.argv) > 2 else 1; tampon = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad) in zip(axs.flat, [('5m', '5 dk'), ('15m', '15 dk'), ('1H', '1 saat'), ('4H', '4 saat')]):
        ciz(ax, okx(bar, 400), f'OKX BTC-USDT-SWAP {ad}', k, M, tampon)
    fig.suptitle(f'Pivot Merdiveni (pivot gücü {k}, teyit {M} mum, tampon {tampon} ATR) — kalın çizgi: basamak (son pivot dip / tepe) · noktalar: pivotlar · soluk zemin: uyarıda · ▲▼ dönüş', color=METIN, fontsize=10.5)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    yol = os.path.join(KOK, 'docs', 'gorseller', 'pivot_merdiveni_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
