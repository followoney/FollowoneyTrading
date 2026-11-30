# KESİN SINAV — H3 günlük trend (zaman serisi momentumu), H4 Donchian topluluğu, H5 gün içi gürültü alanı, H6 fonlama taşıması.
# Ön kayıt: docs/ON_KAYIT_FVG.md (EK, EK 2). Dönem A = 2020-01..2023-10 (KARAR). B = 2023-11..2026-10 (bilgi).
# H4 için ayrıca YAYIN SONRASI = 2025-04..2026-10 (makalenin örneklemi 2025-03'te bitiyor).
# Maliyet: pozisyon değişimi başına 6 bp; fonlama taşımasında her giriş/çıkış 12 bp (4 bacak toplam 24 bp).
# Kullanım: python -I -X utf8 replay/sinav_gunluk.py
import os, json, math
import numpy as np
import pandas as pd

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = os.path.join(KOK, 'data', 'history', 'arsiv')
DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']
TS = lambda s: pd.Timestamp(s, tz='UTC')
DONEM = {'A': (TS('2020-01-01'), TS('2023-11-01')), 'B': (TS('2023-11-01'), TS('2026-11-01')), 'YS': (TS('2025-04-01'), TS('2026-11-01'))}
MAL = 0.0006

def oku(tur, S):
    yol = os.path.join(AR, tur, S + '.csv')
    if not os.path.exists(yol): return None
    df = pd.read_csv(yol); df.index = pd.to_datetime(df['t'], unit='s', utc=True); return df.drop(columns='t')

def olcu(p):
    """günlük getiri serisi → yıllık log, Sharpe, maks düşüş, yıllar"""
    p = p.dropna()
    if len(p) < 30: return None
    lg = np.log1p(p); yil = len(p) / 365.0; eq = lg.cumsum()
    dd = float((eq.cummax() - eq).max())
    yillar = {str(y): float(np.expm1(v.sum())) for y, v in lg.groupby(lg.index.year)}
    return {'yillikLog': float(lg.sum() / yil), 'sharpe': float(p.mean() / (p.std() + 1e-12) * math.sqrt(365)), 'maksDD': 1 - math.exp(-dd), 'carpan': float(math.exp(lg.sum())), 'yillar': yillar}

def kes(p, d): a, b = DONEM[d]; return p[(p.index >= a) & (p.index < b)]

def yaz(ad, o):
    if not o: return f'{ad}: veri yok'
    return f"{ad}: yıllık log {o['yillikLog']:+.3f} (×{o['carpan']:.2f}) · Sharpe {o['sharpe']:+.2f} · maks düşüş %{100*o['maksDD']:.0f} · yıllar " + ' '.join(f"{y}:{100*v:+.0f}%" for y, v in o['yillar'].items())

def main():
    sonuc = {}
    # ---------- günlük veri ----------
    C = pd.DataFrame({S: oku('spot_1d', S)['c'] for S in DOKUZ if oku('spot_1d', S) is not None}).sort_index()
    r = C.pct_change(); lr = np.log(C).diff(); vol = lr.rolling(30).std() * math.sqrt(365)
    def portfoy(w):
        w = w.where(C.notna() & vol.notna())
        pnl = (w.shift(1) * r) - MAL * (w.fillna(0).diff().abs()).shift(1)
        pnl = pnl.where(w.shift(1).notna())
        return pnl.mean(axis=1, skipna=True), pnl
    al_tut = r.where(vol.notna()).mean(axis=1, skipna=True)

    # ---------- H3 zaman serisi momentumu ----------
    isaret = np.sign(C / C.shift(28) - 1); boy = (0.5 / vol).clip(upper=1)
    print('\n=== H3 Günlük trend (28 gün işareti, %50 oynaklık hedefi) ===')
    sonuc['H3'] = {}
    for tur, w in [('long/short', isaret * boy), ('long/nakit', isaret.clip(lower=0) * boy)]:
        port, tek = portfoy(w); sonuc['H3'][tur] = {}
        for d in ['A', 'B']:
            o = olcu(kes(port, d)); b0 = olcu(kes(al_tut, d))
            arti = sum(1 for S in tek if (olcu(kes(tek[S], d)) or {'yillikLog': -1})['yillikLog'] > 0)
            print('  ' + yaz(f'{tur} {d}', o)); print('     ' + yaz(f'eşit ağırlık al-tut {d}', b0) + f' · artı coin {arti}/{tek.shape[1]}')
            sonuc['H3'][tur][d] = {'strateji': o, 'altut': b0, 'arti': arti}
            if d == 'A':
                tut = o['yillikLog'] > 0 and o['sharpe'] > 0.5 and o['sharpe'] > b0['sharpe'] and arti >= 5
                print(f'  KARAR ({tur}): ' + ('TUTTU' if tut else 'tutmadı')); sonuc['H3'][tur]['karar'] = tut

    # ---------- H4 Donchian topluluğu ----------
    print('\n=== H4 Donchian topluluğu (yalnız long, %25 oynaklık hedefi, eşit ağırlık) ===')
    LB = [5, 10, 20, 30, 60, 90, 150, 250, 360]
    ens = pd.DataFrame(0.0, index=C.index, columns=C.columns)
    for S in C.columns:
        c = C[S].values
        for L in LB:
            hi = C[S].shift(1).rolling(L).max().values; lo = C[S].shift(1).rolling(max(2, L // 2)).min().values
            st = 0; durum = np.zeros(len(c))
            for i in range(len(c)):
                if np.isnan(c[i]): st = 0
                elif st == 0 and not np.isnan(hi[i]) and c[i] > hi[i]: st = 1
                elif st == 1 and not np.isnan(lo[i]) and c[i] < lo[i]: st = 0
                durum[i] = st
            ens[S] += durum / len(LB)
    w4 = ens * (0.25 / vol).clip(upper=1)
    port, tek = portfoy(w4); sonuc['H4'] = {}
    for d in ['A', 'B', 'YS']:
        o = olcu(kes(port, d)); b0 = olcu(kes(al_tut, d))
        etiket = {'A': 'A (KARAR)', 'B': 'B', 'YS': 'YAYIN SONRASI 2025-04..2026-10'}[d]
        print('  ' + yaz(f'topluluk {etiket}', o)); print('     ' + yaz('eşit ağırlık al-tut', b0))
        sonuc['H4'][d] = {'strateji': o, 'altut': b0}
        if d == 'A':
            tut = o['sharpe'] > 0.7 and o['sharpe'] > b0['sharpe'] and o['maksDD'] < b0['maksDD']
            print('  KARAR: ' + ('TUTTU' if tut else 'tutmadı')); sonuc['H4']['karar'] = tut

    # ---------- H5 gün içi gürültü alanı ----------
    print('\n=== H5 Gün içi gürültü alanı (30 dk, BTC ve ETH) ===')
    sonuc['H5'] = {}
    for S in ['BTCUSDT', 'ETHUSDT']:
        df = oku('um_30m', S)
        if df is None: print(f'  {S} veri yok'); continue
        df['gun'] = df.index.floor('D'); df['k'] = (df.index.hour * 2 + df.index.minute // 30)
        tam = df.groupby('gun')['k'].count(); gunler = tam[tam == 48].index
        d2 = df[df['gun'].isin(gunler)]
        CL = d2.pivot(index='gun', columns='k', values='c').values; OP = d2.pivot(index='gun', columns='k', values='o')[0].values
        M = np.abs(CL / OP[:, None] - 1)
        gunluk = np.full(len(gunler), np.nan)
        for d in range(14, len(gunler)):
            if (gunler[d] - gunler[d - 14]).days != 14: continue  # eksik gün varsa atla
            sig = M[d - 14:d].mean(0); O = OP[d]; poz = 0.0; top = 0.0
            for k in range(47):
                p = CL[d, k]; ust, alt = O * (1 + sig[k]), O * (1 - sig[k]); yeni = poz
                if p > ust: yeni = 1.0
                elif p < alt: yeni = -1.0
                elif (poz > 0 and p <= ust) or (poz < 0 and p >= alt): yeni = 0.0
                top += -MAL * abs(yeni - poz); poz = yeni
                top += poz * (CL[d, k + 1] / CL[d, k] - 1)
            top += -MAL * abs(poz); gunluk[d] = top
        p = pd.Series(gunluk, index=gunler)
        sonuc['H5'][S] = {}
        for d in ['A', 'B']:
            o = olcu(kes(p, d)); print('  ' + yaz(f'{S} {d}', o)); sonuc['H5'][S][d] = o
        oa = sonuc['H5'][S]['A']; artiYil = sum(1 for v in oa['yillar'].values() if v > 0)
        tut = oa['sharpe'] > 0.5 and artiYil >= 3
        print(f'  KARAR {S}: ' + ('TUTTU' if tut else 'tutmadı') + f' (artı yıl {artiYil}/{len(oa["yillar"])})'); sonuc['H5'][S]['karar'] = tut

    # ---------- H6 fonlama taşıması ----------
    print('\n=== H6 Fonlama taşıması (7 günlük ortalama yıllık > %10 iken spot long + vadeli short) ===')
    tek = {}
    for S in DOKUZ:
        df = oku('fon', S)
        if df is None or len(df) < 50: continue
        rate = df['oran'].astype(float); t = rate.index
        yedi = rate.rolling('7D').sum() * 365 / 7
        dur = (yedi > 0.10).astype(float)
        getiri = dur.shift(1).fillna(0) * rate - 0.0012 * dur.diff().abs().fillna(dur.iloc[0])
        tek[S] = getiri.groupby(getiri.index.floor('D')).sum()
    G = pd.DataFrame(tek).sort_index()
    sonuc['H6'] = {}
    for d in ['A', 'B']:
        a, b = DONEM[d]; g = G[(G.index >= a) & (G.index < b)]
        yillik = {str(y): float(v.mean(axis=1, skipna=True).sum()) for y, v in g.groupby(g.index.year)}  # eşit ağırlık, yıllık basit getiri
        yil = (min(b, g.index.max()) - a).days / 365.0
        ort = float(g.mean(axis=1, skipna=True).sum() / yil)
        coin = {S: float(g[S].sum() / max(1e-9, g[S].notna().sum() / 365)) for S in g.columns if g[S].notna().any()}
        print(f'  {d}: eşit ağırlık yıllık net %{100*ort:+.1f} · yıllar ' + ' '.join(f'{y}:{100*v:+.1f}%' for y, v in yillik.items()))
        print('     coin başına yıllık: ' + ' '.join(f"{S.replace('USDT','')} {100*v:+.1f}%" for S, v in coin.items()))
        sonuc['H6'][d] = {'yillik': ort, 'yillar': yillik, 'coin': coin}
        if d == 'A':
            tut = ort > 0.05 and sum(1 for v in yillik.values() if v > 0) >= 3
            print('  KARAR: ' + ('TUTTU' if tut else 'tutmadı')); sonuc['H6']['karar'] = tut
    json.dump(sonuc, open(os.path.join(KOK, 'data', 'results', 'sinav-gunluk-latest.json'), 'w'), indent=1, default=float)

if __name__ == '__main__':
    main()
