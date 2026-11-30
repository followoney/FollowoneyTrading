# Trend Puanı + Yapı Süzgeci: Pine kodunun (aggr-native/pine/trend_puani_yapi.pine) satır satır Python karşılığı.
# 1) replay/yapi_suzgeci.mjs çıktısıyla tutarlılık denetimi, 2) OKX ETH-USDT-SWAP son 200 mum grafiği (1D, 4H, 1H, 30m).
# Kullanım: python -I -X utf8 replay/yapi_ciz.py [k] → docs/gorseller/trend_puani_yapi_200.png
import json, math, os, sys, urllib.request
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bar_trend_ciz import BULL, BEAR, ZEMIN, METIN

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
nan = float('nan')

def tp_yapi(h, l, c, esik=1.0, pencere=1, k=3):
    n = len(c); f = 0; uo = False; kac = 0; ptH = np.zeros(n); fH = np.zeros(n, dtype=int)
    O = 0; refLow = refHigh = extHigh = extLow = nan; donusBar = -1
    st = np.zeros(n, dtype=int); ara = np.zeros(n, dtype=bool); sev = np.full(n, nan)
    for i in range(n):
        h1 = h[i-1] if i >= 1 else h[i]; l1 = l[i-1] if i >= 1 else l[i]; c1 = c[i-1] if i >= 1 else c[i]
        h2 = h[i-2] if i >= 2 else h1; l2 = l[i-2] if i >= 2 else l1
        pt = 0.0; uy = False
        if i >= 2:
            if f == 0:
                if c[i] > h1: f = 1
                elif c[i] < l1: f = -1
            else:
                uy = c[i] < l1 if f > 0 else c[i] > h1
                R = h1 - l1
                if uo:
                    if f > 0: pt = -2.0 if c[i] < l1 else -1.0 if c[i] < c1 else 0.0 if c[i] <= h1 else (2.0 if h[i] > h2 else 1.0)
                    else: pt = -2.0 if c[i] > h1 else -1.0 if c[i] > c1 else 0.0 if c[i] >= l1 else (2.0 if l[i] < l2 else 1.0)
                else:
                    if f > 0:
                        d = (h1 - c[i]) / R if R > 0 else 0.5
                        pt = 1.0 if c[i] > h1 else -1.0 if uy else ((0.5 if d < 0.382 else 0.0 if d < 0.705 else -0.5) if R > 0 else 0.0)
                    else:
                        d = (c[i] - l1) / R if R > 0 else 0.5
                        pt = 1.0 if c[i] < l1 else -1.0 if uy else ((0.5 if d < 0.382 else 0.0 if d < 0.705 else -0.5) if R > 0 else 0.0)
                ptH[i] = pt
                kac = min(kac + 1, pencere)
                toplam = sum(ptH[i - j] for j in range(kac))
                uo = uy
                if toplam <= -esik: f = -f; kac = 0; uo = False
        ptH[i] = pt; fH[i] = f
        fOnce = fH[i-1] if i >= 1 else 0
        extHigh = h[i] if math.isnan(extHigh) else max(extHigh, h[i]); extLow = l[i] if math.isnan(extLow) else min(extLow, l[i])
        isPH = isPL = i >= 2 * k
        if i >= 2 * k:
            for j in range(1, k + 1):
                if h[i-k] <= h[i-k-j] or h[i-k] <= h[i-k+j]: isPH = False
                if l[i-k] >= l[i-k-j] or l[i-k] >= l[i-k+j]: isPL = False
        if i - k > donusBar:
            if isPL and O == 1: refLow = l[i-k]
            if isPH and O == -1: refHigh = h[i-k]
        araS = False
        if O == 0:
            if f != 0:
                O = f; donusBar = i; refLow = min(l[max(0, i-9):i+1]); refHigh = max(h[max(0, i-9):i+1]); extHigh = h[i]; extLow = l[i]
        elif O == 1:
            if f == -1 and c[i] < refLow: O = -1; refHigh = extHigh; refLow = nan; donusBar = i; extHigh = h[i]; extLow = l[i]
            elif f != fOnce and fOnce != 0: araS = True
        else:
            if f == 1 and c[i] > refHigh: O = 1; refLow = extLow; refHigh = nan; donusBar = i; extHigh = h[i]; extLow = l[i]
            elif f != fOnce and fOnce != 0: araS = True
        st[i] = O; ara[i] = araS; sev[i] = refLow if O == 1 else (refHigh if O == -1 else nan)
    return st, ara, sev, fH

def tutarlilik():
    k = json.load(open(os.path.join(KOK, 'data', 'results', 'yapi-suzgeci-kontrol.json')))
    out = []
    for ad, v in k.items():
        b = np.array(v['bars'], dtype=float); st, ara, _, _ = tp_yapi(b[:, 2], b[:, 3], b[:, 4], 1.0, 1, 3)
        out.append(f"{ad}: durum %{100*(st == np.array(v['st'])).mean():.1f}, ara sinyal %{100*(ara == np.array(v['ara'], dtype=bool)).mean():.1f} aynı")
    return 'Pine mantığı vs testteki kod (k 3, 2500 mum): ' + ' · '.join(out)

def okx(bar, adet=400):
    u = f'https://www.okx.com/api/v5/market/candles?instId=ETH-USDT-SWAP&bar={bar}&limit=300'
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'grafik/1.0'}), timeout=30) as r: d = json.loads(r.read())['data']
    d = [x for x in d if x[8] == '1'][::-1][-adet:]
    return np.array([[float(x[0]) / 1000, float(x[1]), float(x[2]), float(x[3]), float(x[4])] for x in d])

def ciz(ax, b, ad, kk):
    t, o, h, l, c = b.T; n = len(c); x = np.arange(n); st, ara, sev, fH = tp_yapi(h, l, c, 1.0, 1, kk); g0 = n - 200
    for i in range(g0, n):
        if st[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, alpha=0.18, lw=0)
    renk = np.where(c >= o, BULL, BEAR); g = slice(g0, n)
    ax.vlines(x[g], l[g], h[g], color=renk[g], lw=0.7)
    ax.bar(x[g], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[g], bottom=np.minimum(o, c)[g], color=renk[g], width=0.6)
    for i in range(g0, n):
        if not math.isnan(sev[i]): ax.hlines(sev[i], i - 0.5, i + 0.5, color=BEAR if st[i] > 0 else BULL, lw=1.4, alpha=0.9)
    don = ara_say = 0
    for i in range(g0 + 1, n):
        if st[i] != st[i-1] and st[i-1] != 0:
            don += 1; ax.annotate('▲' if st[i] > 0 else '▼', (i, l[i] if st[i] > 0 else h[i]), xytext=(0, -15 if st[i] > 0 else 6), textcoords='offset points', ha='center', color=BULL if st[i] > 0 else BEAR, fontsize=13)
        elif ara[i]:
            ara_say += 1; ax.annotate('▲' if fH[i] > 0 else '▼', (i, l[i] if fH[i] > 0 else h[i]), xytext=(0, -11 if fH[i] > 0 else 4), textcoords='offset points', ha='center', color='#7D8AA8', fontsize=6, alpha=0.6)
    ax.set_title(f'{ad} · son 200 mum · {don} yapı onaylı dönüş · {ara_say} ara sinyal süzüldü (gri)', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(g0 - 0.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for sp in ax.spines.values(): sp.set_color('#1A2238')

def main():
    kk = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad) in zip(axs.flat, [('1Dutc', '1 gün'), ('4H', '4 saat'), ('1H', '1 saat'), ('30m', '30 dk')]):
        ciz(ax, okx(bar), f'OKX ETH-USDT-SWAP {ad}', kk)
    fig.suptitle(f'Trend Puanı (1, 1) + Yapı Süzgeci (pivot gücü {kk}) — büyük ▲▼: yapı onaylı dönüş · gri küçük: süzülen ara sinyal · çizgi: izlenen HL / LH', color=METIN, fontsize=10.5)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    yol = os.path.join(KOK, 'docs', 'gorseller', 'trend_puani_yapi_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
