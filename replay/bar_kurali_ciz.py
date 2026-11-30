# Kullanıcının "tek mum kararı" bar kuralını OKX BTC-USDT-SWAP son 200 mumda çizer (5m, 15m, 1H, 4H). replay/bar_kurali.mjs ile AYNI.
# Kullanım: python -I -X utf8 replay/bar_kurali_ciz.py → docs/gorseller/bar_kurali_200.png
import json, os, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bar_trend_ciz import okx, BULL, BEAR, ZEMIN, METIN
from pivot_ciz import pivot_merdiven

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def bar_kurali(o, h, l, c):
    n = len(c); st = np.zeros(n, dtype=int); gu = np.zeros(n, dtype=bool); uy = np.zeros(n, dtype=bool); s = 0; u = -1
    for i in range(2, n):
        if s == 0:
            if c[i] > h[i - 1]: s = 1
            elif c[i] < l[i - 1]: s = -1
            st[i] = s; continue
        if u >= 0:
            if s == 1: s = 1 if (c[i] > l[u] and h[i] > h[u - 1]) else -1
            else: s = -1 if (c[i] < h[u] and l[i] < l[u - 1]) else 1
            u = -1
        elif s == 1:
            if c[i] < l[i - 1]: u = i
            elif h[i] > h[i - 1]: gu[i] = True
        else:
            if c[i] > h[i - 1]: u = i
            elif l[i] < l[i - 1]: gu[i] = True
        st[i] = s; uy[i] = u >= 0
    return st, gu, uy

def tutarlilik():
    yol = os.path.join(KOK, 'data', 'results', 'bar-kurali-kontrol.json')
    if not os.path.exists(yol): return 'Node çıktısı yok (denetim atlandı)'
    k = json.load(open(yol)); b = np.array(k['bars'], dtype=float)
    st, _, _ = bar_kurali(b[:, 1], b[:, 2], b[:, 3], b[:, 4])
    return f"Node ile tutarlılık (BTC 1H 600 mum): %{100 * (st == np.array(k['st'])).mean():.1f}"

def ciz(ax, b, ad):
    t, o, h, l, c = b.T; n = len(c); x = np.arange(n)
    st, gu, uy = bar_kurali(o, h, l, c); pst, *_ = pivot_merdiven(h, l, c, 3, 1, 0.0)
    for i in range(n - 200, n):
        if st[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, alpha=0.20 if not uy[i] else 0.06, lw=0)
    renk = np.where(c >= o, BULL, BEAR); g = slice(n - 200, n)
    ax.vlines(x[g], l[g], h[g], color=renk[g], lw=0.7)
    ax.bar(x[g], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[g], bottom=np.minimum(o, c)[g], color=renk[g], width=0.6)
    for i in range(n - 200, n):
        if gu[i]: ax.plot(i, l[i] - (h - l).mean() * 0.3 if st[i] > 0 else h[i] + (h - l).mean() * 0.3, 'o', color=BULL if st[i] > 0 else BEAR, ms=2.2, alpha=0.8)
    for i in range(n - 199, n):
        if st[i] != st[i - 1] and st[i - 1] != 0:
            ax.annotate('▲' if st[i] > 0 else '▼', (i, l[i] if st[i] > 0 else h[i]), xytext=(0, -14 if st[i] > 0 else 6), textcoords='offset points', ha='center', color=BULL if st[i] > 0 else BEAR, fontsize=10)
    d1 = int(sum(1 for i in range(n - 199, n) if st[i] != st[i - 1] and st[i - 1] != 0))
    d2 = int(sum(1 for i in range(n - 199, n) if pst[i] != pst[i - 1] and pst[i - 1] != 0))
    ax.set_title(f'{ad} · son 200 mum · bar kuralı {d1} dönüş (pivot merdiveni {d2})', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(n - 200.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for sp in ax.spines.values(): sp.set_color('#1A2238')

def main():
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad) in zip(axs.flat, [('5m', '5 dk'), ('15m', '15 dk'), ('1H', '1 saat'), ('4H', '4 saat')]):
        ciz(ax, okx(bar, 400), f'OKX BTC-USDT-SWAP {ad}')
    fig.suptitle('Bar kuralı (tek mum kararı) — zemin: yükseliş / düşüş · soluk: uyarı mumu · nokta: güçlü trend mumu · ▲▼ dönüş', color=METIN, fontsize=11)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    yol = os.path.join(KOK, 'docs', 'gorseller', 'bar_kurali_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
