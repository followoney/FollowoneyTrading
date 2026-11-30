# "Yılda birkaç işlem zengin etmez" itirazına rakamla cevap (BİLGİ — yeni hipotez değil; H3/H4 kuralları aynen, yalnız boyut ölçeklenir).
# 1) Trend kazancı saat başına kaç bp, bir işlemin ücreti kaç bp → gün içi işlem bu kazancı toplayabilir mi?
# 2) H4 Donchian topluluğu ve H3 günlük trend (long/nakit), VADELİDE tutulup FONLAMA ödenerek, farklı oynaklık hedefleriyle
#    (%25 / %50 / %75 / %100; en fazla 3 kat): yıllık büyüme, en büyük düşüş, 1.000 $'ın vardığı yer.
# 3) Pozisyon değişikliği sayısı (yılda kaç kez ayar yapılıyor).
# Kullanım: python -I -X utf8 replay/kaldirac_olcek.py
import os, math
import numpy as np
import pandas as pd

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = os.path.join(KOK, 'data', 'history', 'arsiv')
DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']
TS = lambda s: pd.Timestamp(s, tz='UTC')
DON = {'A 2020-01..2023-10': (TS('2020-01-01'), TS('2023-11-01')), 'B 2023-11..2026-10': (TS('2023-11-01'), TS('2026-11-01')), 'Yayın sonrası 2025-04..2026-10': (TS('2025-04-01'), TS('2026-11-01'))}
MAL = 0.0006

def oku(tur, S):
    df = pd.read_csv(os.path.join(AR, tur, S + '.csv')); df.index = pd.to_datetime(df['t'], unit='s', utc=True); return df.drop(columns='t')

C = pd.DataFrame({S: oku('spot_1d', S)['c'] for S in DOKUZ}).sort_index()
r = C.pct_change(); lr = np.log(C).diff(); vol = lr.rolling(30).std() * math.sqrt(365)
FON = pd.DataFrame({S: oku('fon', S)['oran'].astype(float).groupby(lambda x: x.floor('D')).sum() for S in DOKUZ}).reindex(C.index).fillna(0.0)

# 1) saat başına trend kazancı
LB = [5, 10, 20, 30, 60, 90, 150, 250, 360]
ens = pd.DataFrame(0.0, index=C.index, columns=C.columns)
for S in C.columns:
    c = C[S].values
    for L in LB:
        hi = C[S].shift(1).rolling(L).max().values; lo = C[S].shift(1).rolling(max(2, L // 2)).min().values; st = 0; d = np.zeros(len(c))
        for i in range(len(c)):
            if np.isnan(c[i]): st = 0
            elif st == 0 and not np.isnan(hi[i]) and c[i] > hi[i]: st = 1
            elif st == 1 and not np.isnan(lo[i]) and c[i] < lo[i]: st = 0
            d[i] = st
        ens[S] += d / len(LB)
tam = ens.shift(1) >= 0.999  # dünkü kapanışta 9 modelin hepsi long
a, b = DON['A 2020-01..2023-10']
m = (r.index >= a) & (r.index < b)
g = r[m].where(tam[m]).stack()
print('1) TREND KAZANCI vs ÜCRET (Dönem A, tam long günler, spot)')
print(f'   ortalama günlük getiri {1e4 * g.mean():.1f} bp → saat başına {1e4 * g.mean() / 24:.2f} bp | bir gün içi işlemin ücreti (limit giriş + stop) ≈ 8 bp')
print(f'   → ücreti çıkarmak için trendde ortalama {8 / max(1e-9, 1e4 * g.mean() / 24):.0f} saat tutmak gerekir; 5 dk-1 saatlik işlem bu kazancın küçük bir dilimini alır, ücretin tamamını öder.\n')

def calistir(wtemel, hedef, cap=3.0):
    w = (wtemel * (hedef / vol)).clip(upper=cap).where(C.notna() & vol.notna())
    pnl = w.shift(1) * r - MAL * w.fillna(0).diff().abs().shift(1) - w.shift(1).clip(lower=0) * FON  # long vadelide fonlama öder
    pnl = pnl.where(w.shift(1).notna())
    return pnl.mean(axis=1, skipna=True), w

def olcu(p):
    p = p.dropna(); lg = np.log1p(p.clip(lower=-0.99)); yil = len(p) / 365.0; eq = lg.cumsum(); dd = float((eq.cummax() - eq).max())
    return lg.sum() / yil, 1 - math.exp(-dd), math.exp(lg.sum()), p.mean() / (p.std() + 1e-12) * math.sqrt(365)

isaret = np.sign(C / C.shift(28) - 1).clip(lower=0)
altut = r.where(vol.notna()).mean(axis=1, skipna=True)
print('2) BOYUT ÖLÇEKLEME (vadelide, ücret + fonlama düşülmüş; eşit ağırlık 9 coin; en fazla 3 kat)')
for ad, wt in [('H4 Donchian topluluğu', ens), ('H3 günlük trend long/nakit', isaret)]:
    print(f'  {ad}')
    for hedef in [0.25, 0.5, 0.75, 1.0]:
        p, w = calistir(wt, hedef)
        sat = []
        for dad, (x, y) in DON.items():
            yl, dd, car, sh = olcu(p[(p.index >= x) & (p.index < y)])
            sat.append(f'{dad.split(" ")[0]}: yıllık %{100 * (math.exp(yl) - 1):+.0f}, düşüş %{100 * dd:.0f}, 1.000$→{1000 * car:,.0f}$')
        ortKald = float(w[(w.index >= TS('2020-01-01'))].sum(axis=1).div(w.notna().sum(axis=1)).mean())
        print(f'    oynaklık hedefi %{int(hedef * 100):3d} (ort. kaldıraç {ortKald:.2f}) | ' + ' | '.join(sat))
for dad, (x, y) in DON.items():
    yl, dd, car, sh = olcu(altut[(altut.index >= x) & (altut.index < y)])
    print(f'  al-tut sepet {dad}: yıllık %{100 * (math.exp(yl) - 1):+.0f}, düşüş %{100 * dd:.0f}, 1.000$→{1000 * car:,.0f}$')

print('\n3) POZİSYON DEĞİŞİKLİĞİ SAYISI (H4, %50 hedef; bir coinde günlük ağırlık değişimi > %5 = bir ayar)')
_, w = calistir(ens, 0.5)
dw = w.diff().abs()
for dad, (x, y) in DON.items():
    q = dw[(dw.index >= x) & (dw.index < y)]; yil = len(q) / 365.0
    print(f'  {dad}: 9 coinde yılda {int((q > 0.05).sum().sum() / yil)} ayar (coin başına ~{int((q > 0.05).sum().mean() / yil)})')
