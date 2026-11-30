# Eğitilmiş ajanı (data/ml/ajan.json) sınar: geliştirme sembollerinin Y3'ü + KİLİTLİ 6 sembol.
# Ön kayıt: docs/ON_KAYIT_OGRENME.md §A. Başarı ölçütü: kilitli 6 sembolün Y3'ünde ortalama yıllık log-büyüme > 0 VE
# al-tut ile momentumdan iyi VE en az 4 sembolde > 0.
# Ek kıyaslar (ölçütü değiştirmez, yorum için): sabit maruziyet (ajanın ortalama pozisyonu hiç değişmeden → zamanlama
# becerisi var mı?) ve günlük momentum (24 saat getirisinin işareti, günde bir kez güncellenir).
# Kullanım: python -I -X utf8 replay/ajan_sina.py [maliyet_bp]
import json, os, sys, math
import numpy as np
import torch
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ajan_egit as A

def gunluk_mom(X, T):
    F = np.zeros(len(T)); cur = 0.0
    for j, t in enumerate(T):
        if (t + 300) % 86400 == 0 or j == 0: cur = float(np.sign(X[j, 4]))
        F[j] = cur
    return F

def main():
    if len(sys.argv) > 1: A.MALIYET = float(sys.argv[1]) / 1e4
    kay = json.load(open(os.path.join(A.ML, 'ajan.json')))
    cfg, oz = kay['cfg'], kay['oz']; mu, sd = np.array(kay['mu']), np.array(kay['sd'])
    modeller = []
    for sdict in kay['modeller']:
        m = A.Politika(len(oz), cfg['gizli']).double(); m.load_state_dict({k: torch.tensor(v, dtype=torch.float64) for k, v in sdict.items()}); modeller.append(m)
    print(f"Ajan: karar {cfg['k']*5} dk · gizli {cfg['gizli']} · yapı {cfg['yapi']} · maliyet {A.MALIYET*1e4:.0f} bp / pozisyon değişimi")
    KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT']
    gruplar = [('GELİŞTİRME sembolleri, Y3 (2025-11..2026-10)', A.GELISTIRME, A.Y[2], True),
               ('KİLİTLİ 6 sembol, Y3 (2025-11..2026-10) — ASIL ÖLÇÜ', KILIT, A.Y[2], True),
               ('KİLİTLİ 6 sembol, 3 yılın tamamı (bilgi)', KILIT, A.Y[0], False)]
    for baslik, liste, bas, karar in gruplar:
        print('\n' + baslik)
        sat = []
        for S in liste:
            X, R, T = A.adimlar(A.yukle(S), cfg['k'], bas, A.Y[3], oz)
            Xs = np.clip((X - mu) / sd, -5, 5)
            F = np.mean([A.pozisyonlar(m, Xs) for m in modeller], 0)
            a = A.basari(F, R, cfg['yil']); b0 = A.basari(np.ones(len(R)), R, cfg['yil'])
            mo = A.basari(np.sign(X[:, 4]), R, cfg['yil']); gm = A.basari(gunluk_mom(X, T), R, cfg['yil'])
            sm = A.basari(np.full(len(R), F.mean()), R, cfg['yil'])
            sat.append((S, a, b0, mo, gm, sm))
            print(f"  {S:9s} AJAN ×{a['carpan']:.2f} (yıllık log {a['yillikLog']:+.3f}, Sharpe {a['sharpe']:+.2f}, düşüş %{100*a['maksDD']:.0f}, devir/yıl {a['devir']:.0f}, long %{100*a['long']:.0f} short %{100*a['short']:.0f}, ort. poz {F.mean():+.2f})"
                  f" | al-tut ×{b0['carpan']:.2f} | sabit maruziyet ×{sm['carpan']:.2f} | günlük mom ×{gm['carpan']:.2f} | adım mom ×{mo['carpan']:.2f}")
        o = lambda j: float(np.mean([x[j]['yillikLog'] for x in sat]))
        poz = sum(1 for x in sat if x[1]['yillikLog'] > 0)
        print(f"  ORTALAMA yıllık log: AJAN {o(1):+.3f} | al-tut {o(2):+.3f} | sabit maruziyet {o(5):+.3f} | günlük mom {o(4):+.3f} | adım mom {o(3):+.3f} | ajan artı {poz}/{len(sat)}")
        if karar and liste is KILIT:
            tut = o(1) > 0 and o(1) > o(2) and o(1) > o(3) and poz >= 4
            print('  KARAR (önceden kayıtlı ölçüt):', 'TUTTU' if tut else 'tutmadı')

if __name__ == '__main__':
    main()
