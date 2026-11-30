# Bar Yapısı OTT'yi OKX BTC-USDT-SWAP son 200 kapanmış mumda çizer (5m, 15m, 1H, 4H); ham bar yapısıyla karşılaştırma için dönüş sayıları.
# Kural replay/ott_yapi.mjs ile AYNI (önce Node çıktısıyla tutarlılık denetlenir). Çıktı: docs/gorseller/bar_yapisi_ott_200.png
# Kullanım: python -I -X utf8 replay/ott_ciz.py
import json, os, math, sys
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bar_trend_ciz import okx, BULL, BEAR, ZEMIN, METIN

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AMBER = '#FFC857'

def ott(o, h, l, c, kaynak='yapi', uzunluk=2, yuzdeP=1.4):
    n = len(c); a = 2 / (uzunluk + 1); p = yuzdeP / 100
    yu = np.zeros(n); asg = np.zeros(n)
    for i in range(1, n):
        if kaynak == 'kapanis':
            d = c[i] - c[i - 1]
            if d > 0: yu[i] = d
            else: asg[i] = -d
        else:
            dh, dl = h[i] - h[i - 1], l[i] - l[i - 1]
            if dh > 0 and dl > 0: yu[i] = dh + dl
            elif dh < 0 and dl < 0: asg[i] = -(dh + dl)
    VAR = np.zeros(n); OTT = np.zeros(n); poz = np.zeros(n, dtype=int)
    U = D = 0.0; v = c[0]; ls = ss = float('nan'); dr = 1
    for i in range(n):
        U += yu[i]; D += asg[i]
        if i >= 9: U -= yu[i - 9]; D -= asg[i - 9]
        cmo = (U - D) / (U + D) if U + D > 0 else 0.0; k = a * abs(cmo)
        v = c[0] if i == 0 else k * c[i] + (1 - k) * v; VAR[i] = v
        fark = v * p; lso = v - fark if math.isnan(ls) else ls; sso = v + fark if math.isnan(ss) else ss
        ls = max(v - fark, lso) if v > lso else v - fark
        ss = min(v + fark, sso) if v < sso else v + fark
        dr = 1 if (dr == -1 and v > sso) else (-1 if (dr == 1 and v < lso) else dr)
        MT = ls if dr == 1 else ss
        OTT[i] = MT * (200 + yuzdeP) / 200 if v > MT else MT * (200 - yuzdeP) / 200
        poz[i] = 0 if i < 10 else (1 if v > OTT[i] else -1)
    return poz, VAR, OTT

def ham(h, l):
    st = np.zeros(len(h), dtype=int); s = 0
    for i in range(1, len(h)):
        dh, dl = h[i] - h[i - 1], l[i] - l[i - 1]
        if dh > 0 and dl > 0: s = 1
        elif dh < 0 and dl < 0: s = -1
        st[i] = s
    return st

def tutarlilik():
    yol = os.path.join(KOK, 'data', 'results', 'ott-kontrol.json')
    if not os.path.exists(yol): return 'Node çıktısı yok (denetim atlandı)'
    k = json.load(open(yol)); b = np.array(k['bars'], dtype=float)
    poz, VAR, _ = ott(b[:, 1], b[:, 2], b[:, 3], b[:, 4], 'yapi', 2, 1.4 * math.sqrt(60 / 1440))
    return f"Node ile tutarlılık (BTC 1H son 300 mum): pozisyon %{100 * (poz[-300:] == np.array(k['poz'])[-300:]).mean():.1f}, VAR en büyük fark %{100 * np.max(np.abs(VAR[-300:] / np.array(k['VAR'])[-300:] - 1)):.4f}"

def ciz(ax, b, ad, dk):
    t, o, h, l, c = b.T; n = len(c); x = np.arange(n)
    poz, VAR, OTT = ott(o, h, l, c, 'yapi', 2, 1.4 * math.sqrt(dk / 1440)); hs = ham(h, l)
    for i in range(n - 200, n):
        if poz[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if poz[i] > 0 else BEAR, alpha=0.16, lw=0)
    renk = np.where(c >= o, BULL, BEAR); g = slice(n - 200, n)
    ax.vlines(x[g], l[g], h[g], color=renk[g], lw=0.7)
    ax.bar(x[g], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[g], bottom=np.minimum(o, c)[g], color=renk[g], width=0.6)
    ax.plot(x[g], VAR[g], color='#F2F6FF', lw=1.1, alpha=0.9); ax.plot(x[g], OTT[g], color=AMBER, lw=1.6)
    for i in range(n - 199, n):
        if poz[i] != poz[i - 1] and poz[i - 1] != 0:
            ax.annotate('▲' if poz[i] > 0 else '▼', (i, l[i] if poz[i] > 0 else h[i]), xytext=(0, -12 if poz[i] > 0 else 4), textcoords='offset points', ha='center', color=BULL if poz[i] > 0 else BEAR, fontsize=9)
    d1 = int(sum(1 for i in range(n - 199, n) if poz[i] != poz[i - 1] and poz[i - 1] != 0))
    d2 = int(sum(1 for i in range(n - 199, n) if hs[i] != hs[i - 1] and hs[i - 1] != 0))
    ax.set_title(f'{ad} · son 200 mum · Bar Yapısı OTT {d1} dönüş (ham bar yapısı {d2})', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(n - 200.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for s in ax.spines.values(): s.set_color('#1A2238')

def main():
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad, dk) in zip(axs.flat, [('5m', '5 dk', 5), ('15m', '15 dk', 15), ('1H', '1 saat', 60), ('4H', '4 saat', 240)]):
        ciz(ax, okx(bar, 400), f'OKX BTC-USDT-SWAP {ad}', dk)
    fig.suptitle('Bar Yapısı OTT — beyaz: uyarlanır ortalama (bar yapısı CMO) · sarı: OTT çizgisi · zemin: long / short · ▲▼ dönüş', color=METIN, fontsize=11)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    yol = os.path.join(KOK, 'docs', 'gorseller', 'bar_yapisi_ott_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
