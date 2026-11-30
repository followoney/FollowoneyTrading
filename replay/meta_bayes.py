# BAYES OLASILIK SÜZGECİ (meta-etiketleme, López de Prado 2018) — ön kayıt: docs/ON_KAYIT_OGRENME.md §C.
# Kullanıcının kuralının (kural_tp12) her adayı için P(kâr) tahmin edilir: ön inanç = eğitimdeki kazanma oranı,
# kanıtlar = tetik anındaki özellikler (emir akışı, hacim, fraktal getiri, aralıkta konum, oynaklık, yapı, stop genişliği, RR).
# Lojistik model = log-olasılık oranlarının toplanması (Bayes güncellemesinin doğrusal hâli).
# Yönlü özellikler işlem yönüyle çarpılır (LONG ve SHORT aynı "trend yönünde mi?" sorusunu paylaşır).
# Karar: Kelly kesri f* = p − (1 − p) / b > 0 ise işlem (b = eğitimde ortalama kazanç / ortalama kayıp).
# Eğitim: BTC+ETH+SOL Y1+Y2. Sınama: BTC+ETH+SOL Y3 ve KİLİTLİ 6 sembolün tamamı.
# Kullanım: python -I replay/meta_bayes.py
import json, os, math
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML = os.path.join(KOK, 'data', 'ml')
Y = [1698796800, 1730419200, 1761955200, 1793491200]
GEL = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']; KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']
YONLU = {'z1', 'z3', 'z12', 'z48', 'z288', 'z1152', 'kon12', 'kon48', 'kon288', 'kon1152', 'd1', 'd3', 'd12', 'd48', 'd288', 'govde', 'tr15', 'tr60', 'tr240', 'eq60', 'eq240'}
TAKAS = {'tepe48': 'dip48', 'dip48': 'tepe48', 'tepe288': 'dip288', 'dip288': 'tepe288', 'tepe1152': 'dip1152', 'dip1152': 'tepe1152', 'ustFitil': 'altFitil', 'altFitil': 'ustFitil'}

def ozellik_tablosu(S):
    m = json.load(open(os.path.join(ML, S + '.json')))
    X = np.fromfile(os.path.join(ML, S + '.f32'), dtype=np.float32).reshape(m['N'], m['F'])
    return X, {t: i for i, t in enumerate(m['t'])}, m['adlar']

def satirlar(islemler, S, tab):
    X, idx, adlar = tab
    out, ys, Rs, ts = [], [], [], []
    for x in islemler:
        i = idx.get(x['tetikT'])
        if i is None: continue
        v = X[i]; yon = x['yon']; r = []
        for j, a in enumerate(adlar):
            if a in YONLU: r.append(v[j] * yon)
            elif a in TAKAS and yon < 0: r.append(v[adlar.index(TAKAS[a])])
            else: r.append(v[j])
        r += [math.log(max(x['riskBp'], 1)), math.log(max(x['rr'], 0.5)), 1.0 if x.get('poi') == '4H' else 0.0, float(yon)]
        out.append(r); ys.append(1 if x['R'] > 0 else 0); Rs.append(x['R']); ts.append(x['tetikT'])
    return np.array(out), np.array(ys), np.array(Rs), np.array(ts)

def ozet(R):
    n = len(R)
    if n == 0: return '   n    0'
    o = R.mean(); sd = R.std(ddof=1) if n > 1 else 0
    return f"n {n:4d} ortR {o:+.3f} t {o / (sd / math.sqrt(n)) if sd > 0 else 0:+.2f}"

def main():
    hepsi = json.load(open(os.path.join(KOK, 'data', 'results', 'kural-tp12-islemler.json')))
    tablar = {S: ozellik_tablosu(S) for S in GEL + KILIT if os.path.exists(os.path.join(ML, S + '.f32'))}
    sonuc = {}
    for ad in hepsi:
        D = {S: satirlar(hepsi[ad][S], S, tablar[S]) for S in tablar}
        egit = [(X[t < Y[2]], y[t < Y[2]], R[t < Y[2]]) for S, (X, y, R, t) in D.items() if S in GEL]
        Xe = np.concatenate([a[0] for a in egit]); ye = np.concatenate([a[1] for a in egit]); Re = np.concatenate([a[2] for a in egit])
        sc = StandardScaler().fit(Xe); md = LogisticRegression(C=0.05, max_iter=2000).fit(sc.transform(Xe), ye)
        b = Re[Re > 0].mean() / -Re[Re <= 0].mean(); esik = 1 / (1 + b)
        print(f"\n{ad}: eğitim {ozet(Re)} | ön inanç P(kâr) = {ye.mean():.2f}, ödül/kayıp b = {b:.2f} → Kelly eşiği p > {esik:.2f}")
        def degerlendir(etiket, X, y, R):
            if len(R) < 5: print(f"  {etiket:26s} az veri"); return None
            p = md.predict_proba(sc.transform(X))[:, 1]
            auc = roc_auc_score(y, p) if 0 < y.sum() < len(y) else float('nan')
            sec = p > esik
            q = np.quantile(p, [0.2, 0.4, 0.6, 0.8]); dilim = np.digitize(p, q)
            dl = ' '.join(f"{R[dilim == k].mean():+.2f}" if (dilim == k).any() else '  -  ' for k in range(5))
            print(f"  {etiket:26s} hepsi {ozet(R)} | SÜZGEÇ {ozet(R[sec])} | AUC {auc:.3f} | p dilimleri (düşük→yüksek) ortR {dl}")
            return { 'hepsi': float(R.mean()), 'suzgec': float(R[sec].mean()) if sec.any() else None, 'nSuzgec': int(sec.sum()), 'n': int(len(R)), 'auc': auc }
        sonuc[ad] = {}
        sonuc[ad]['egitim'] = degerlendir('eğitim (Y1+Y2, 3 sembol)', Xe, ye, Re)
        Xs = np.concatenate([X[t >= Y[2]] for S, (X, y, R, t) in D.items() if S in GEL]); ysn = np.concatenate([y[t >= Y[2]] for S, (X, y, R, t) in D.items() if S in GEL]); Rs = np.concatenate([R[t >= Y[2]] for S, (X, y, R, t) in D.items() if S in GEL])
        sonuc[ad]['y3'] = degerlendir('SINAMA Y3 (BTC+ETH+SOL)', Xs, ysn, Rs)
        kl = [S for S in KILIT if S in D]
        if kl:
            Xk = np.concatenate([D[S][0] for S in kl]); yk = np.concatenate([D[S][1] for S in kl]); Rk = np.concatenate([D[S][2] for S in kl])
            sonuc[ad]['kilitli'] = degerlendir(f'KİLİTLİ {len(kl)} sembol (3 yıl)', Xk, yk, Rk)
            for S in kl: degerlendir('   ' + S, D[S][0], D[S][1], D[S][2])
        ad_ = [a for a in tablar['BTCUSDT'][2]] + ['logRisk', 'logRR', 'poi4H', 'yon']
        w = md.coef_[0]; sira = np.argsort(-np.abs(w))[:8]
        print('  en güçlü kanıtlar (yönlü; + = kâr olasılığını artırır):', ', '.join(f"{ad_[j]} {w[j]:+.2f}" for j in sira))
    json.dump(sonuc, open(os.path.join(KOK, 'data', 'results', 'meta-bayes-latest.json'), 'w'), indent=1, default=float)

if __name__ == '__main__':
    main()
