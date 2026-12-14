"""OKX ↔ birleşik BTC fiyatı: fark, sapma, korelasyon, öncülük ve fırsat sınaması (kayıtlı canlı veri üzerinde).

Kullanım: python -I arastirma/okx_fark/analiz.py [kayit.jsonl]
Girdi: kaydet.mjs çıktısı (veri/okx_fark/kayit_*.jsonl). Çıktı: arastirma/okx_fark/sonuclar/analiz.json + grafik PNG.

İki saat ayrı incelenir:
  borsa saati : borsanın kendi zaman damgası (gerçek öncülük; ağ gecikmesi yok)
  alım saati  : bu bilgisayarın mesajı aldığı an (buradan işlem yapan birinin gerçekte gördüğü)
Birleşik fiyat = OKX HARİÇ taze borsaların orta fiyat medyanı (en az 3 borsa).
Fırsat sınamaları kâğıt üstüdür; komisyonla kıyaslanır, kayma ve kuyruk sırası hesaba katılmaz (lehte varsayım).
"""
import glob
import json
import math
import os
import sys

import numpy as np

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CIKIS = os.path.join(KOK, 'arastirma', 'okx_fark', 'sonuclar')
OKX = ('okx_swap', 'okx_spot')
TAZE_MS = 2000
UCRET = {'okx_taker': 5.0, 'okx_maker': 2.0, 'diger_taker': 4.5, 'diger_maker': 2.0}


def oku(yol):
    v = {}
    with open(yol, encoding='utf-8') as f:
        for satir in f:
            try:
                b, tr, te, x, y = json.loads(satir)
            except Exception:
                continue
            if b.startswith('T:'):
                continue
            d = v.setdefault(b, ([], [], []))
            d[0].append(tr)
            d[1].append(te if te else np.nan)
            d[2].append((x + y) / 2)
    return {b: (np.array(d[0], float), np.array(d[1], float), np.array(d[2], float)) for b, d in v.items()}


def orneklem(t, p, izgara):
    """asof örnekleme: ızgara anındaki son değer; TAZE_MS'den eskiyse NaN"""
    sira = np.argsort(t, kind='stable')
    t, p = t[sira], p[sira]
    i = np.searchsorted(t, izgara, side='right') - 1
    ok = i >= 0
    out = np.full(len(izgara), np.nan)
    out[ok] = p[i[ok]]
    yas = np.full(len(izgara), np.inf)
    yas[ok] = izgara[ok] - t[i[ok]]
    out[yas > TAZE_MS] = np.nan
    return out


def kor(x, y):
    m = np.isfinite(x) & np.isfinite(y)
    if m.sum() < 30:
        return float('nan')
    return float(np.corrcoef(x[m], y[m])[0, 1])


def nw_se(x, lag):
    """Newey-West standart hatası (ortalama için), çakışan ufuklar için"""
    x = x[np.isfinite(x)]
    n = len(x)
    if n < 10:
        return float('nan')
    e = x - x.mean()
    s = np.dot(e, e) / n
    for l in range(1, min(lag, n - 1) + 1):
        w = 1 - l / (lag + 1)
        s += 2 * w * np.dot(e[l:], e[:-l]) / n
    return float(math.sqrt(max(s, 0) / n))


def ozet(x):
    x = x[np.isfinite(x)]
    if not len(x):
        return {}
    return {'n': int(len(x)), 'ort': float(x.mean()), 'medyan': float(np.median(x)), 'sd': float(x.std()),
            'p01': float(np.percentile(x, 1)), 'p05': float(np.percentile(x, 5)), 'p95': float(np.percentile(x, 95)), 'p99': float(np.percentile(x, 99))}


def ewm(x, alfa):
    out = np.full(len(x), np.nan)
    m = np.nan
    for i, v in enumerate(x):
        if np.isfinite(v):
            m = v if not np.isfinite(m) else m + alfa * (v - m)
        out[i] = m
    return out


def analiz_saat(V, saat, adim_ms=100):
    k = 0 if saat == 'alim' else 1
    adlar = [b for b in V if saat == 'alim' or np.isfinite(V[b][1]).mean() > 0.9]
    bas = max(np.nanmin(V[b][k]) for b in adlar if b in ('okx_swap', 'binance_fut')) + 5000
    son = min(np.nanmax(V[b][k]) for b in adlar if b in ('okx_swap', 'binance_fut')) - 5000
    izgara = np.arange(bas, son, adim_ms, dtype=np.float64)
    S = {b: orneklem(V[b][k], V[b][2], izgara) for b in adlar}
    diger = [b for b in adlar if b not in OKX]
    yigin = np.vstack([S[b] for b in diger])
    taze = np.isfinite(yigin).sum(0)
    kons = np.where(taze >= 3, np.nanmedian(np.where(np.isfinite(yigin), yigin, np.nan), axis=0), np.nan)
    lo, lk = np.log(S['okx_swap']), np.log(kons)
    fark = (lo - lk) * 1e4
    adim_sn = adim_ms / 1000
    kalici = ewm(fark, 1 - math.exp(-adim_sn / 300))
    gecici = fark - kalici
    sig = np.sqrt(ewm(gecici ** 2, 1 - math.exp(-adim_sn / 300)))
    z = gecici / sig
    R = {'saat': saat, 'izgara_ms': adim_ms, 'sure_dk': float((son - bas) / 60000), 'borsalar': adlar, 'konsensus_borsa_ort': float(np.mean(taze))}
    R['fark_bp'] = ozet(fark)
    R['okx_spot_fark_bp'] = ozet((np.log(S['okx_spot']) - lk) * 1e4) if 'okx_spot' in S else {}
    R['borsa_fark_bp'] = {b: ozet((np.log(S[b]) - lk) * 1e4) for b in adlar if b not in OKX}
    R['gecici_bp'] = ozet(gecici)
    R['z_buyuk_pay'] = {str(e): float(np.mean(np.abs(z[np.isfinite(z)]) >= e)) for e in (2, 3)}
    R['gecici_esik_pay'] = {str(e): float(np.mean(np.abs(gecici[np.isfinite(gecici)]) >= e)) for e in (2, 5, 10, 19)}
    # yarı ömür (AR(1), 250 ms ve 1 sn adımda)
    yo = {}
    for a in (250, 1000):
        h = a // adim_ms
        g = gecici[::h]
        m = np.isfinite(g[1:]) & np.isfinite(g[:-1])
        phi = float(np.dot(g[1:][m], g[:-1][m]) / np.dot(g[:-1][m], g[:-1][m])) if m.sum() > 30 else float('nan')
        yo[str(a)] = {'phi': phi, 'yari_omur_sn': float(-math.log(2) / math.log(phi) * a / 1000) if 0 < phi < 1 else None}
    R['yari_omur'] = yo
    # korelasyon ve oynaklık oranı (Epps etkisi): ufuk büyüdükçe korelasyon artar
    K = {}
    for ms in (100, 250, 1000, 5000, 30000, 60000):
        h = ms // adim_ms
        ro, rk = np.diff(lo[::h]) * 1e4, np.diff(lk[::h]) * 1e4
        m = np.isfinite(ro) & np.isfinite(rk)
        K[str(ms)] = {'kor': kor(ro, rk), 'oynaklik_orani': float(ro[m].std() / rk[m].std()) if m.sum() > 30 else None, 'n': int(m.sum())}
    R['korelasyon'] = K
    # öncülük: 100 ms getirilerin çapraz korelasyonu, ±2 sn (pozitif gecikme: birleşik önde)
    ro, rk = np.diff(lo) * 1e4, np.diff(lk) * 1e4
    egri = []
    for l in range(-20, 21):
        if l >= 0:
            c = kor(ro[l:], rk[:len(rk) - l])
        else:
            c = kor(ro[:l], rk[-l:])
        egri.append({'gecikme_ms': l * adim_ms, 'kor': c})
    tepe = max(egri, key=lambda e: e['kor'] if np.isfinite(e['kor']) else -9)
    R['onculuk'] = {'egri': egri, 'tepe_ms': tepe['gecikme_ms'], 'tepe_kor': tepe['kor'],
                    'birlesik_onde_toplam': float(np.nansum([e['kor'] for e in egri if e['gecikme_ms'] > 0])),
                    'okx_onde_toplam': float(np.nansum([e['kor'] for e in egri if e['gecikme_ms'] < 0]))}
    # Binance vadeli ile ikili öncülük
    if 'binance_fut' in S:
        rb = np.diff(np.log(S['binance_fut'])) * 1e4
        eg2 = []
        for l in range(-20, 21):
            c = kor(ro[l:], rb[:len(rb) - l]) if l >= 0 else kor(ro[:l], rb[-l:])
            eg2.append({'gecikme_ms': l * adim_ms, 'kor': c})
        t2 = max(eg2, key=lambda e: e['kor'] if np.isfinite(e['kor']) else -9)
        R['onculuk_binance'] = {'tepe_ms': t2['gecikme_ms'], 'tepe_kor': t2['kor'], 'egri': eg2}
    # fırsat sınamaları (kâğıt üstü)
    F = {}
    tek_t, tek_m = 2 * UCRET['okx_taker'], 2 * UCRET['okx_maker']
    cift_t, cift_m = 2 * (UCRET['okx_taker'] + UCRET['diger_taker']), 2 * (UCRET['okx_maker'] + UCRET['diger_maker'])
    for ms in (1000, 5000, 30000):
        h = ms // adim_ms
        gelecek = np.full(len(lo), np.nan)
        gelecek[:-h] = (lo[h:] - lo[:-h]) * 1e4
        gfark = np.full(len(gecici), np.nan)
        gfark[:-h] = gecici[h:] - gecici[:-h]
        # regresyon: OKX'in gelecekteki getirisi ~ şimdiki geçici sapma
        m = np.isfinite(gelecek) & np.isfinite(gecici)
        x, y = gecici[m], gelecek[m]
        beta = float(np.dot(x - x.mean(), y - y.mean()) / np.dot(x - x.mean(), x - x.mean())) if m.sum() > 100 else float('nan')
        res = y - (y.mean() + beta * (x - x.mean()))
        se_b = nw_se(res * (x - x.mean()), h) / (np.var(x) if np.var(x) > 0 else np.nan)
        # olay: |z| ≥ 2, olaylar arası en az h (çakışmasız)
        idx, son_i = [], -10 ** 9
        for i in np.where(np.isfinite(z) & (np.abs(z) >= 2) & np.isfinite(gelecek))[0]:
            if i - son_i >= h:
                idx.append(i)
                son_i = i
        idx = np.array(idx, dtype=int)
        yak = -np.sign(gecici[idx]) * gelecek[idx] if len(idx) else np.array([])
        kap = -np.sign(gecici[idx]) * gfark[idx] if len(idx) else np.array([])
        F[str(ms)] = {
            'beta_bp_bp': beta, 'beta_t': float(beta / se_b) if se_b and np.isfinite(se_b) else None,
            'olay_n': int(len(idx)),
            'okx_tek_bacak': {'brut_ort': float(np.nanmean(yak)) if len(yak) else None, 'se': float(np.nanstd(yak) / math.sqrt(len(yak))) if len(yak) > 1 else None,
                              'maliyet_taker': tek_t, 'maliyet_maker': tek_m, 'brut_p90': float(np.nanpercentile(yak, 90)) if len(yak) else None},
            'cift_bacak_kapanis': {'brut_ort': float(np.nanmean(kap)) if len(kap) else None, 'se': float(np.nanstd(kap) / math.sqrt(len(kap))) if len(kap) > 1 else None,
                                   'maliyet_taker': cift_t, 'maliyet_maker': cift_m},
        }
    # öncü-izleyici: birleşik 250 ms içinde ≥ 2 bp oynadı → OKX'in sonraki 1 sn hareketi aynı yönde
    h250, h1 = 250 // adim_ms, 1000 // adim_ms
    rk250 = np.full(len(lk), np.nan)
    rk250[h250:] = (lk[h250:] - lk[:-h250]) * 1e4
    ro250 = np.full(len(lo), np.nan)
    ro250[h250:] = (lo[h250:] - lo[:-h250]) * 1e4
    go1 = np.full(len(lo), np.nan)
    go1[:-h1] = (lo[h1:] - lo[:-h1]) * 1e4
    idx, son_i = [], -10 ** 9
    for i in np.where(np.isfinite(rk250) & (np.abs(rk250) >= 2) & np.isfinite(go1) & np.isfinite(ro250))[0]:
        if np.sign(ro250[i]) != np.sign(rk250[i]) and i - son_i >= h1:
            idx.append(i)
            son_i = i
    idx = np.array(idx, dtype=int)
    yak = np.sign(rk250[idx]) * go1[idx] if len(idx) else np.array([])
    F['oncu_izleyici_1sn'] = {'olay_n': int(len(idx)), 'brut_ort': float(np.nanmean(yak)) if len(yak) else None,
                             'se': float(np.nanstd(yak) / math.sqrt(len(yak))) if len(yak) > 1 else None, 'maliyet_taker': tek_t, 'maliyet_maker': tek_m}
    R['firsat'] = F
    R['_seri'] = {'t': izgara, 'fark': fark, 'kalici': kalici, 'gecici': gecici, 'z': z}
    return R


def gecikme(V):
    out = {}
    for b, (tr, te, _) in V.items():
        m = np.isfinite(te)
        if m.mean() < 0.9:
            continue
        g = tr[m] - te[m]
        out[b] = {'medyan_ms': float(np.median(g)), 'p10_ms': float(np.percentile(g, 10)), 'p90_ms': float(np.percentile(g, 90)), 'p99_ms': float(np.percentile(g, 99))}
    return out


def ciz(R_b, R_a, yol):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'figure.facecolor': '#0f131b', 'axes.facecolor': '#0f131b', 'axes.edgecolor': '#2a3346', 'axes.labelcolor': '#c9cfdb',
                         'xtick.color': '#9099ac', 'ytick.color': '#9099ac', 'text.color': '#e7eaf1', 'grid.color': '#1d2433', 'font.size': 9})
    fig, ax = plt.subplots(2, 2, figsize=(13, 7.5))
    s = R_b['_seri']
    t = (s['t'] - s['t'][0]) / 60000
    a = ax[0, 0]
    a.plot(t, s['fark'], color='#f2c35b', lw=0.5, label='fark (OKX − birleşik)')
    a.plot(t, s['kalici'], color='#6ea8ff', lw=1.2, label='kalıcı (5 dk)')
    a.set_title('OKX vadeli − birleşik (OKX hariç medyan), bp · borsa saati')
    a.set_xlabel('dakika'); a.grid(True); a.legend(frameon=False)
    a = ax[0, 1]
    g = s['gecici'][np.isfinite(s['gecici'])]
    a.hist(g, bins=120, color='#b49cff', alpha=0.85)
    for c, ad in ((10, 'tek bacak alıcı 10 bp'), (4, 'tek bacak yapıcı 4 bp')):
        a.axvline(c, color='#ff5d7d', ls='--', lw=1); a.axvline(-c, color='#ff5d7d', ls='--', lw=1)
        a.text(c, a.get_ylim()[1] * 0.9, ' ' + ad, color='#ff8aa2', fontsize=8)
    a.set_title('Geçici sapma dağılımı (bp) ve komisyon eşikleri'); a.set_yscale('log'); a.grid(True)
    a = ax[1, 0]
    for R, renk, ad in ((R_b, '#2fd4a0', 'borsa saati'), (R_a, '#ff5d7d', 'alım saati (bu bilgisayar)')):
        e = R['onculuk']['egri']
        a.plot([x['gecikme_ms'] for x in e], [x['kor'] for x in e], color=renk, marker='o', ms=3, lw=1, label=ad)
    a.axvline(0, color='#5d6679', lw=0.8)
    a.set_title('Öncülük: corr(OKX getirisi_t, birleşik getirisi_t−gecikme), 100 ms'); a.set_xlabel('gecikme (ms) · pozitif = birleşik önde'); a.grid(True); a.legend(frameon=False)
    a = ax[1, 1]
    K = R_b['korelasyon']
    xs = [int(k) / 1000 for k in K]
    a.plot(xs, [K[k]['kor'] for k in K], color='#6ea8ff', marker='o', label='korelasyon (borsa saati)')
    K2 = R_a['korelasyon']
    a.plot(xs, [K2[k]['kor'] for k in K2], color='#ff5d7d', marker='o', label='korelasyon (alım saati)')
    a.set_xscale('log'); a.set_ylim(0, 1.02); a.set_xlabel('getiri ufku (sn)')
    a.set_title('Ufka göre korelasyon (Epps etkisi)'); a.grid(True); a.legend(frameon=False)
    fig.tight_layout()
    fig.savefig(yol, dpi=130)


def main():
    yol = sys.argv[1] if len(sys.argv) > 1 else sorted(glob.glob(os.path.join(KOK, 'veri', 'okx_fark', 'kayit_*.jsonl')))[-1]
    V = oku(yol)
    os.makedirs(CIKIS, exist_ok=True)
    R_b = analiz_saat(V, 'borsa')
    R_a = analiz_saat(V, 'alim')
    ciz(R_b, R_a, os.path.join(CIKIS, 'okx_fark.png'))
    for R in (R_b, R_a):
        R.pop('_seri')
    sonuc = {'kayit': os.path.basename(yol), 'satir_sayisi': {b: int(len(v[0])) for b, v in V.items()}, 'ucret_bp': UCRET,
             'gecikme_alim_eksi_borsa': gecikme(V), 'borsa_saati': R_b, 'alim_saati': R_a}
    with open(os.path.join(CIKIS, 'analiz.json'), 'w', encoding='utf-8') as f:
        json.dump(sonuc, f, ensure_ascii=False, indent=1, default=lambda o: None)
    kisa = {k: sonuc[k] for k in ('kayit', 'satir_sayisi', 'gecikme_alim_eksi_borsa')}
    for ad, R in (('BORSA', R_b), ('ALIM', R_a)):
        kisa[ad] = {k: R[k] for k in ('sure_dk', 'fark_bp', 'gecici_bp', 'z_buyuk_pay', 'gecici_esik_pay', 'yari_omur', 'korelasyon')}
        kisa[ad]['onculuk'] = {k: R['onculuk'][k] for k in ('tepe_ms', 'tepe_kor', 'birlesik_onde_toplam', 'okx_onde_toplam')}
        if 'onculuk_binance' in R:
            kisa[ad]['onculuk_binance'] = {k: R['onculuk_binance'][k] for k in ('tepe_ms', 'tepe_kor')}
        kisa[ad]['firsat'] = R['firsat']
    print(json.dumps(kisa, ensure_ascii=False, indent=1, default=lambda o: None))


if __name__ == '__main__':
    main()
