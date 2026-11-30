# Kullanıcının bar yapısı trend kuralını OKX BTC-USDT-SWAP'ın son 200 kapanmış mumunda çizer (5m, 15m, 1H, 4H).
# Kural replay/bar_trend.mjs ile AYNI (önce Node çıktısıyla tutarlılık denetlenir). Çıktı: docs/gorseller/bar_trend_200.png
# Kullanım: python -I -X utf8 replay/bar_trend_ciz.py
import json, os, urllib.request
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BULL, BEAR, ZEMIN, METIN = '#29E7FF', '#FF3DA6', '#05070D', '#D6E2F4'

def bar_trend(o, h, l, c):
    n = len(c); st = np.zeros(n, dtype=int); s = 0; W = None; uyari = np.zeros(n, dtype=bool)
    for i in range(3, n):
        hi3, lo3 = max(h[i - 3], h[i - 2], h[i - 1]), min(l[i - 3], l[i - 2], l[i - 1])
        if s == 0:
            if c[i] > hi3: s = 1
            elif c[i] < lo3: s = -1
        elif s == 1:
            if W is not None:
                if c[i] > W[0]: W = None
                elif c[i] < W[1]: s = -1; W = None
            elif c[i] < l[i - 1]: W = (hi3, l[i])
        else:
            if W is not None:
                if c[i] < W[0]: W = None
                elif c[i] > W[1]: s = 1; W = None
            elif c[i] > h[i - 1]: W = (lo3, h[i])
        st[i] = s; uyari[i] = W is not None
    return st, uyari

def tutarlilik():
    yol = os.path.join(KOK, 'data', 'results', 'bar-trend-kontrol.json')
    if not os.path.exists(yol): return 'Node çıktısı yok (denetim atlandı)'
    k = json.load(open(yol)); b = np.array(k['bars'], dtype=float)
    st, _ = bar_trend(b[:, 1], b[:, 2], b[:, 3], b[:, 4]); ns = np.array(k['st'])
    esit = (st[-300:] == ns[-300:]).mean()
    return f'Node ile tutarlılık (BTC 1H son 300 mum): %{100 * esit:.1f}'

def okx(bar, adet=203):
    u = f'https://www.okx.com/api/v5/market/candles?instId=BTC-USDT-SWAP&bar={bar}&limit=300'
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'grafik/1.0'}), timeout=30) as r: d = json.loads(r.read())['data']
    d = [x for x in d if x[8] == '1'][::-1][-adet:]  # yalnız kapanmış mumlar, eskiden yeniye
    return np.array([[float(x[0]) / 1000, float(x[1]), float(x[2]), float(x[3]), float(x[4])] for x in d])

def ciz(ax, b, ad):
    t, o, h, l, c = b.T; st, uy = bar_trend(o, h, l, c); n = len(c); x = np.arange(n)
    gos = slice(n - 200, n)  # ilk 3 mum ısınma
    for i in range(n - 200, n):
        if st[i] != 0: ax.axvspan(i - 0.5, i + 0.5, color=BULL if st[i] > 0 else BEAR, alpha=0.22 if not uy[i] else 0.08, lw=0)
    renk = np.where(c >= o, BULL, BEAR)
    ax.vlines(x[gos], l[gos], h[gos], color=renk[gos], lw=0.7)
    ax.bar(x[gos], np.maximum(np.abs(c - o), (h - l).mean() * 0.02)[gos], bottom=np.minimum(o, c)[gos], color=renk[gos], width=0.6)
    for i in range(n - 199, n):
        if st[i] != st[i - 1] and st[i - 1] != 0:
            if st[i] > 0: ax.annotate('▲', (i, l[i]), xytext=(0, -12), textcoords='offset points', ha='center', color=BULL, fontsize=9)
            else: ax.annotate('▼', (i, h[i]), xytext=(0, 4), textcoords='offset points', ha='center', color=BEAR, fontsize=9)
    donus = int(sum(1 for i in range(n - 199, n) if st[i] != st[i - 1] and st[i - 1] != 0))
    import datetime as dt
    son = dt.datetime.fromtimestamp(t[-1], dt.timezone.utc).strftime('%d.%m %H:%M UTC')
    ax.set_title(f'{ad} · son 200 mum · {donus} dönüş · son mum {son}', color=METIN, fontsize=10, loc='left')
    ax.set_xlim(n - 200.5, n - 0.5); ax.set_facecolor(ZEMIN); ax.tick_params(colors='#7D8AA8', labelsize=7); ax.set_xticks([])
    for s in ax.spines.values(): s.set_color('#1A2238')

def main():
    print(tutarlilik())
    fig, axs = plt.subplots(2, 2, figsize=(16, 9), facecolor=ZEMIN)
    for ax, (bar, ad) in zip(axs.flat, [('5m', '5 dk'), ('15m', '15 dk'), ('1H', '1 saat'), ('4H', '4 saat')]):
        ciz(ax, okx(bar), f'OKX BTC-USDT-SWAP {ad}')
    fig.suptitle('Bar yapısı trend kuralı — camgöbeği zemin: yükseliş · pembe: düşüş · soluk: uyarıda (geri alma bekleniyor) · ▲▼ dönüş', color=METIN, fontsize=11)
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    cik = os.path.join(KOK, 'docs', 'gorseller'); os.makedirs(cik, exist_ok=True)
    yol = os.path.join(cik, 'bar_trend_200.png'); fig.savefig(yol, dpi=110, facecolor=ZEMIN); print('yazıldı:', yol)

if __name__ == '__main__':
    main()
