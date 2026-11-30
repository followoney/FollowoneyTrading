# ÖĞRENEN AJAN — 2. DENEME (ön kayıt: docs/ON_KAYIT_OGRENME.md, "EK"). Ayar araması YOK; 1. denemenin seçtiği ayar aynen:
#   15 dk karar · 1 gizli katman (32) · yapı özelliği yok · l2 1e-2 · 130 epok · maliyet 6 bp / pozisyon değişimi.
# İki düzeltme:
#   1) AYNA VERİ: her eğitim dizisinin baş aşağı çevrilmiş kopyası eklenir (fiyat → 1/fiyat): yönlü özelliklerin işareti
#      çevrilir, tepe↔dip ve üst↔alt fitil yer değiştirir, getiri −R/(1+R). Net long/short eğilimi öğrenilemez.
#   2) İLERİ YÜRÜYÜŞ: Y3'ün her ayı için son 12 ayla (BTC+ETH+SOL + aynaları) yeniden eğitim, 2 tohumun pozisyon ortalaması;
#      o ay işlem. Ay geçişlerinde pozisyon kaldığı yerden devam eder (geçişteki değişimin ücreti ödenir).
# Ölçüt (1. denemeyle aynı): KİLİTLİ 6 sembolün Y3'ünde ortalama yıllık log-büyüme > 0 VE al-tut ile adım momentumundan iyi
#   VE en az 4 sembolde > 0.
# Kullanım: python -I -X utf8 replay/ajan_ileri.py
import json, os, sys, math, time, datetime
import numpy as np
import torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ajan_egit as A
from ajan_sina import gunluk_mom

CFG = { 'k': 3, 'gizli': 32, 'yapi': False, 'l2': 1e-2, 'L': 256, 'yil': 35040, 'epok': 130 }
KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']
TERS = ['z1', 'z3', 'z12', 'z48', 'z288', 'z1152', 'kon12', 'kon48', 'kon288', 'kon1152', 'd1', 'd3', 'd12', 'd48', 'd288', 'govde']
TAKAS = [('tepe48', 'dip48'), ('tepe288', 'dip288'), ('tepe1152', 'dip1152'), ('ustFitil', 'altFitil')]

def ay_baslari():
    out = []; y, m = 2025, 11
    for _ in range(13):
        out.append(int(datetime.datetime(y, m, 1, tzinfo=datetime.timezone.utc).timestamp())); m += 1
        if m > 12: y, m = y + 1, 1
    return out

def main():
    oz = list(range(A.TEMEL_F))
    VERI = {S: A.yukle(S) for S in A.GELISTIRME + KILIT}
    adlar = VERI['BTCUSDT'][4][:A.TEMEL_F]
    ters = [adlar.index(a) for a in TERS]; takas = [(adlar.index(a), adlar.index(b)) for a, b in TAKAS]
    def ayna(X, R):
        Xm = X.copy(); Xm[:, ters] *= -1
        for a, b in takas: Xm[:, a], Xm[:, b] = X[:, b], X[:, a]
        return Xm, -R / (1 + R)
    aylar = ay_baslari()
    F_son = {S: 0.0 for S in VERI}; Fy3 = {S: [] for S in VERI}; Ry3 = {S: [] for S in VERI}; Xy3 = {S: [] for S in VERI}; Ty3 = {S: [] for S in VERI}
    t0 = time.time()
    for a in range(12):
        bas, son = aylar[a], aylar[a + 1]
        egitBas = aylar[a] - 365 * 86400
        Xtr, Rtr = [], []
        for S in A.GELISTIRME:
            X, R, _ = A.adimlar(VERI[S], CFG['k'], egitBas, bas, oz)
            Xm, Rm = ayna(X, R); Xtr += [X, Xm]; Rtr += [R, Rm]
        mu, sd = A.standart(Xtr); Xtr = A.olcekle(Xtr, mu, sd)
        modeller = [A.egit(CFG, Xtr, Rtr, epok=CFG['epok'], tohum=s)[0] for s in [0, 1]]
        for S in VERI:
            X, R, T = A.adimlar(VERI[S], CFG['k'], bas, son, oz)
            Xs = np.clip((X - mu) / sd, -5, 5)
            Fs = []
            for m in modeller:
                with torch.no_grad(): z = m.ic(torch.tensor(Xs)).numpy()
                u = float(m.u.item()); fp = F_son[S]; F = np.zeros(len(z))
                for j in range(len(z)): fp = math.tanh(z[j] + u * fp); F[j] = fp
                Fs.append(F)
            F = np.mean(Fs, 0); F_son[S] = float(F[-1]) if len(F) else F_son[S]
            Fy3[S].append(F); Ry3[S].append(R); Xy3[S].append(X); Ty3[S].append(T)
        ay = datetime.datetime.fromtimestamp(bas, datetime.timezone.utc).strftime('%Y-%m')
        ozet = ' '.join(f"{S[:3]} {A.basari(Fy3[S][-1], Ry3[S][-1], CFG['yil'])['logBuyume']:+.3f}" for S in VERI)
        print(f"{ay} eğitildi ({time.time() - t0:.0f} sn) | bu ayın log-büyümesi: {ozet}", flush=True)
    sonuc = {}
    for baslik, liste in [('GELİŞTİRME sembolleri, Y3', A.GELISTIRME), ('KİLİTLİ 6 sembol, Y3 — ASIL ÖLÇÜ', KILIT)]:
        print('\n' + baslik, flush=True)
        sat = []
        for S in liste:
            F, R, X, T = (np.concatenate(v[S]) for v in (Fy3, Ry3, Xy3, Ty3))
            a = A.basari(F, R, CFG['yil']); b0 = A.basari(np.ones(len(R)), R, CFG['yil'])
            mo = A.basari(np.sign(X[:, 4]), R, CFG['yil']); gm = A.basari(gunluk_mom(X, T), R, CFG['yil']); sm = A.basari(np.full(len(R), F.mean()), R, CFG['yil'])
            sat.append((S, a, b0, mo, gm, sm)); sonuc[S] = { 'ajan': a, 'altut': b0, 'adimMom': mo, 'gunlukMom': gm, 'sabit': sm, 'ortPoz': float(F.mean()) }
            print(f"  {S:9s} AJAN ×{a['carpan']:.2f} (yıllık log {a['yillikLog']:+.3f}, Sharpe {a['sharpe']:+.2f}, düşüş %{100*a['maksDD']:.0f}, devir/yıl {a['devir']:.0f}, long %{100*a['long']:.0f} short %{100*a['short']:.0f}, ort. poz {F.mean():+.2f})"
                  f" | al-tut ×{b0['carpan']:.2f} | sabit maruziyet ×{sm['carpan']:.2f} | günlük mom ×{gm['carpan']:.2f} | adım mom ×{mo['carpan']:.2f}", flush=True)
        o = lambda j: float(np.mean([x[j]['yillikLog'] for x in sat]))
        poz = sum(1 for x in sat if x[1]['yillikLog'] > 0)
        print(f"  ORTALAMA yıllık log: AJAN {o(1):+.3f} | al-tut {o(2):+.3f} | sabit maruziyet {o(5):+.3f} | günlük mom {o(4):+.3f} | adım mom {o(3):+.3f} | ajan artı {poz}/{len(sat)}", flush=True)
        if liste is KILIT:
            tut = o(1) > 0 and o(1) > o(2) and o(1) > o(3) and poz >= 4
            print('  KARAR (önceden kayıtlı ölçüt):', 'TUTTU' if tut else 'tutmadı', flush=True)
            sonuc['karar'] = tut
    json.dump(sonuc, open(os.path.join(A.KOK, 'data', 'results', 'ajan-ileri-latest.json'), 'w'), indent=1)

if __name__ == '__main__':
    main()
