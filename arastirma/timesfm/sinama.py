"""TimesFM-fin sınaması: BTC mumlarında geleceği görmeyen (yürüyen) tahmin; basit tabanlarla kıyas.

Kullanım:
  python -I arastirma/timesfm/sinama.py --aralik 1h --bar 6000          # yalnız tabanlar (model gerekmez)
  veri/timesfm/venv/Scripts/python.exe -I arastirma/timesfm/sinama.py --aralik 1h --bar 6000 --timesfm  # + TimesFM-fin
Veri: Binance vadeli BTCUSDT mumları (herkese açık REST), veri/timesfm/ altında önbellek.
Değerlendirme yalnız model yayımından (2024-08-02) sonraki başlangıçlarda (--oos). Her başlangıç noktasında bağlam = son 512 log kapanış; ufuk h mum. Başlangıçlar h aralıklı (çakışmasız) seçilir.
Ölçüler: yön isabeti (sıfır getiri hariç), IC = corr(tahmin, gerçek), MSE / rastgele yürüyüş MSE,
basit sinyal: pozisyon = işaret(tahmin), getiri − komisyon (pozisyon değişiminde taraf başına 4 bp) → yıllık Sharpe.
"""
import argparse, calendar, json, math, os, sys, time, urllib.request

import numpy as np

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
VERI = os.path.join(KOK, 'veri', 'timesfm')
BAG = 512
YIL_BAR = {'5m': 105120, '15m': 35040, '1h': 8760, '4h': 2190, '1d': 365}


def mumlar(aralik, adet):
    os.makedirs(VERI, exist_ok=True)
    yol = os.path.join(VERI, f'btcusdt_{aralik}_{adet}.npy')
    if os.path.exists(yol):
        return np.load(yol)
    son, out = None, []
    while len(out) < adet:
        url = f'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval={aralik}&limit=1500' + (f'&endTime={son}' if son else '')
        j = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'arastirma/1.0'}), timeout=30))
        if not j:
            break
        out = j + out
        son = j[0][0] - 1
        time.sleep(0.25)
    a = np.array([[x[0] / 1000, float(x[4])] for x in out[-adet:]])
    np.save(yol, a)
    return a


def ar1(baglam):
    r = np.diff(baglam)
    if len(r) < 10 or r[:-1].std() == 0:
        return lambda h: 0.0
    phi = np.dot(r[1:] - r.mean(), r[:-1] - r.mean()) / np.dot(r[:-1] - r.mean(), r[:-1] - r.mean())
    mu, son = r.mean(), r[-1]
    return lambda h: sum(mu + (phi ** k) * (son - mu) for k in range(1, h + 1))


def timesfm_yukle():
    # pfnet/timesfm-1.0-200m-fin → Google'ın PyTorch kod çözücüsü (model.py; venv: veri/timesfm/venv)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I betik klasörünü yola koymaz
    import model as tm
    return tm, tm.varsayilan()


def degerlendir(lp, h, yontemler, yil_bar, ilk=BAG):
    sonuc = {}
    basla = list(range(max(BAG, ilk), len(lp) - h, h))
    gercek = np.array([lp[i + h] - lp[i] for i in basla]) * 1e4
    for ad, f in yontemler.items():
        tah = np.array(f([lp[i - BAG:i] for i in basla], h)) * 1e4
        m = (gercek != 0)
        isabet = float(np.mean(np.sign(tah[m]) == np.sign(gercek[m]))) if ad != 'rastgele_yuruyus' else None
        ic = float(np.corrcoef(tah, gercek)[0, 1]) if tah.std() > 0 else None
        poz = np.sign(tah)
        net = poz * gercek - 4.0 * np.abs(np.diff(np.concatenate([[0], poz])))
        sharpe = float(net.mean() / net.std() * math.sqrt(yil_bar / h)) if net.std() > 0 else None
        n = len(gercek)
        sonuc[ad] = {'n': n, 'isabet': isabet, 'isabet_se': math.sqrt(0.25 / max(1, m.sum())), 'ic': ic, 'ic_se': 1 / math.sqrt(max(1, n - 3)),
                     'mse_orani': float(np.mean((tah - gercek) ** 2) / np.mean(gercek ** 2)), 'sharpe_net': sharpe, 'ort_net_bp': float(net.mean())}
    return sonuc


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--aralik', default='1h'); ap.add_argument('--bar', type=int, default=6000)
    ap.add_argument('--ufuk', default='1,4,16'); ap.add_argument('--timesfm', action='store_true')
    ap.add_argument('--oos', default='2024-08-05', help='yalnız bu tarihten sonraki başlangıçlar (model 2024-08-02 yayımlandı: eğitim verisine sızıntı olmasın)')
    a = ap.parse_args()
    d = mumlar(a.aralik, a.bar); lp = np.log(d[:, 1])
    ilk = int(np.searchsorted(d[:, 0], calendar.timegm(time.strptime(a.oos, '%Y-%m-%d'))))
    yontemler = {
        'rastgele_yuruyus': lambda B, h: [0.0] * len(B),
        'ar1': lambda B, h: [ar1(b)(h) for b in B],
        'momentum_16': lambda B, h: [(b[-1] - b[-17]) / 16 * h for b in B],
    }
    if a.timesfm:
        tm, tfm = timesfm_yukle()
        medyan = {}
        def tf(B, h):
            t0 = time.time()
            p, q = tm.tahmin(tfm, [b - b[-1] for b in B], h)
            medyan[h] = [float(x[h - 1, 5]) for x in q]  # 0: ortalama, 1..9: %10..%90 nicelikleri → 5 = %50
            print(f'  timesfm h={h}: {len(B)} bağlam {time.time() - t0:.0f} sn', flush=True)
            return [float(x[h - 1]) for x in p]
        yontemler['timesfm_fin'] = tf
        yontemler['timesfm_fin_medyan'] = lambda B, h: medyan[h]
    sonuc = {'veri': f'Binance vadeli BTCUSDT {a.aralik}, {len(d)} mum, {time.strftime("%Y-%m-%d", time.gmtime(d[0, 0]))} → {time.strftime("%Y-%m-%d", time.gmtime(d[-1, 0]))}', 'baglam': BAG, 'oos_baslangic': a.oos, 'ilk_baslangic': time.strftime('%Y-%m-%d', time.gmtime(d[max(BAG, ilk), 0])), 'ufuk': {}}
    for h in [int(x) for x in a.ufuk.split(',')]:
        sonuc['ufuk'][h] = degerlendir(lp, h, yontemler, YIL_BAR.get(a.aralik, 8760), ilk)
    os.makedirs(os.path.join(KOK, 'arastirma', 'timesfm', 'sonuclar'), exist_ok=True)
    with open(os.path.join(KOK, 'arastirma', 'timesfm', 'sonuclar', f'sinama_{a.aralik}.json'), 'w', encoding='utf-8') as f:
        json.dump(sonuc, f, ensure_ascii=False, indent=1)
    sys.stdout.reconfigure(encoding='utf-8')
    print(sonuc['veri'], '| değerlendirme başlangıcı', sonuc['ilk_baslangic'])
    for h, r in sonuc['ufuk'].items():
        for ad, x in r.items():
            print(f"h={h:<3} {ad:<17} n={x['n']:<5} isabet={'—' if x['isabet'] is None else f'{x[chr(105)+chr(115)+chr(97)+chr(98)+chr(101)+chr(116)]:.3f}'}±{x['isabet_se']:.3f}  IC={'—' if x['ic'] is None else f'{x[chr(105)+chr(99)]:.3f}'}±{x['ic_se']:.3f}  MSE/RY={x['mse_orani']:.3f}  Sharpe(net)={'—' if x['sharpe_net'] is None else f'{x[chr(115)+chr(104)+chr(97)+chr(114)+chr(112)+chr(101)+chr(95)+chr(110)+chr(101)+chr(116)]:.2f}'}")


if __name__ == '__main__':
    main()
