# Binance resmî arşivinden (data.binance.vision) aylık dosyaları indirir → data/history/arsiv/<tür_aralık>/<SEMBOL>.csv
#   um_1h / um_30m : USDⓈ-M vadeli mumlar  (t sn, o, h, l, c, q = USD hacim, tb = agresif alış USD)
#   spot_1d        : spot günlük mumlar      (aynı sütunlar; 2025'ten sonra mikro-saniye zaman damgası düzeltilir)
#   fon            : vadeli fonlama oranı    (t sn, oran)
# Kullanım: python -I -X utf8 replay/arsiv_indir.py
import io, os, sys, time, zipfile, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIK = os.path.join(KOK, 'data', 'history', 'arsiv')
B = 'https://data.binance.vision/data'
DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']

def aylar(bas, son):
    y, m = map(int, bas.split('-')); Y, M = map(int, son.split('-')); out = []
    while (y, m) <= (Y, M):
        out.append(f'{y:04d}-{m:02d}'); m += 1
        if m > 12: y, m = y + 1, 1
    return out

def adres(tur, S, ym):
    if tur == 'um_1h': return f'{B}/futures/um/monthly/klines/{S}/1h/{S}-1h-{ym}.zip'
    if tur == 'um_30m': return f'{B}/futures/um/monthly/klines/{S}/30m/{S}-30m-{ym}.zip'
    if tur == 'spot_1d': return f'{B}/spot/monthly/klines/{S}/1d/{S}-1d-{ym}.zip'
    if tur == 'fon': return f'{B}/futures/um/monthly/fundingRate/{S}/{S}-fundingRate-{ym}.zip'

def getir(u):
    for d in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'veri-indirici/1.0'}), timeout=60) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(2 * (d + 1))
        except Exception:
            time.sleep(2 * (d + 1))
    raise RuntimeError('indirilemedi: ' + u)

def satirlar(tur, zb):
    z = zipfile.ZipFile(io.BytesIO(zb)); out = []
    for n in z.namelist():
        for l in z.read(n).decode('utf8', 'replace').splitlines():
            c = l.split(',')
            if not c or not c[0].strip().isdigit(): continue  # başlık
            t = int(c[0]); t = t // 1000000 if t > 10**14 else t // 1000
            if tur == 'fon': out.append((t, f'{t},{c[2]}'))
            else: out.append((t, f'{t},{c[1]},{c[2]},{c[3]},{c[4]},{c[7]},{c[10]}'))
    return out

def is_(tur, S, yms):
    hedef = os.path.join(CIK, tur, S + '.csv')
    if os.path.exists(hedef): return f'{tur} {S} var'
    os.makedirs(os.path.dirname(hedef), exist_ok=True)
    with ThreadPoolExecutor(6) as ex: parcalar = list(ex.map(lambda ym: getir(adres(tur, S, ym)), yms))
    sat = {}
    for zb in parcalar:
        if zb:
            for t, s in satirlar(tur, zb): sat[t] = s
    with open(hedef, 'w', encoding='utf8') as f:
        f.write('t,oran\n' if tur == 'fon' else 't,o,h,l,c,q,tb\n')
        for t in sorted(sat): f.write(sat[t] + '\n')
    return f'{tur} {S}: {len(sat)} satır, {sum(1 for p in parcalar if p)}/{len(yms)} ay'

YENI10 = ['LTCUSDT', 'DOTUSDT', 'TRXUSDT', 'ATOMUSDT', 'ETCUSDT', 'BCHUSDT', 'NEARUSDT', 'FILUSDT', 'UNIUSDT', 'XLMUSDT']

def main():
    if len(sys.argv) > 1 and sys.argv[1] == 'um30':  # FTR sınavı için: 19 coinin vadeli 30 dk mumları
        for S in DOKUZ + YENI10:
            print(is_('um_30m', S, aylar('2020-01', '2026-10')), flush=True)
        print('HEPSI_BITTI', flush=True)
        return
    if len(sys.argv) > 1 and sys.argv[1] == 'yeni10':
        for S in YENI10:
            print(is_('um_1h', S, aylar('2020-01', '2026-10')), flush=True)
            print(is_('spot_1d', S, aylar('2019-01', '2026-10')), flush=True)
        print('HEPSI_BITTI', flush=True)
        return
    isler = []
    for S in DOKUZ:
        isler.append(('um_1h', S, aylar('2020-01', '2026-10')))
        isler.append(('spot_1d', S, aylar('2017-08', '2026-10')))
        isler.append(('fon', S, aylar('2020-01', '2026-10')))
    for S in ['BTCUSDT', 'ETHUSDT']: isler.append(('um_30m', S, aylar('2020-01', '2026-10')))
    for tur, S, yms in isler: print(is_(tur, S, yms), flush=True)
    print('HEPSI_BITTI', flush=True)

if __name__ == '__main__':
    main()
