# ÖĞRENEN AJAN — doğrudan pekiştirme (Moody & Saffell 2001 "Learning to trade via direct reinforcement";
# Deng ve ark. 2017 "Deep Direct Reinforcement Learning"). Ön kayıt: docs/ON_KAYIT_OGRENME.md (A).
# Ajana hiçbir strateji öğretilmez. Her karar adımında pozisyonunu seçer: F ∈ [−1, +1] (−1 short, 0 nakit, +1 long, kaldıraçsız).
#   F_t = tanh( g(x_t) + u · F_{t−1} )      g = doğrusal ya da 1 gizli katmanlı ağ; u = "alışkanlık" (gereksiz işlemi önler)
#   ödül_t = log(1 + F_t · getiri_{t→t+1} − maliyet · |F_t − F_{t−1}|)  → toplam ödül = bileşik büyüme (Kelly ölçütü)
# Piyasa ajanın hamlesiyle değişmediği için ödülün türevi tam alınır (zaman içinde geri yayılım) — öz-oyundan daha verimli.
# Bölümler: Y1 eğitim, Y2 doğrulama (ayar + erken durdurma), sonra Y1+Y2 ile yeniden eğitim, Y3 sınama.
# Kullanım: python -I replay/ajan_egit.py [izgara|son]
import json, os, sys, time, math
import numpy as np
import torch

torch.set_num_threads(4)
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ML = os.path.join(KOK, 'data', 'ml')
Y = [1698796800, 1730419200, 1761955200, 1793491200]  # 2023-11-01, 2024-11-01, 2025-11-01, 2026-11-01 (UTC)
GELISTIRME = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']
MALIYET = 0.0006  # pozisyon değişimi başına 6 bp (taker 5 + kayma 1)
TEMEL_F = 31       # ilk 31 özellik = fiyat/hacim/akış; son 5 = LIE Yapı

def yukle(S):
    m = json.load(open(os.path.join(ML, S + '.json')))
    X = np.fromfile(os.path.join(ML, S + '.f32'), dtype=np.float32).reshape(m['N'], m['F'])
    return X, np.array(m['t'], dtype=np.int64), np.array(m['c'], dtype=np.float64), np.array(m['gecerli'], dtype=bool), m['adlar']

def adimlar(V, k, bas, son, oz):
    X, t, c, g, _ = V
    kap = t + 300
    sel = np.where(g & (kap % (k * 300) == 0) & (t >= bas) & (t < son))[0]
    sel = sel[sel + k < len(c)]
    return X[sel][:, oz].astype(np.float64), c[sel + k] / c[sel] - 1.0, t[sel]

class Politika(torch.nn.Module):
    def __init__(s, F, gizli):
        super().__init__()
        s.gizli = gizli
        if gizli: s.l1 = torch.nn.Linear(F, gizli)
        s.l2 = torch.nn.Linear(gizli or F, 1)
        torch.nn.init.normal_(s.l2.weight, std=0.01); torch.nn.init.zeros_(s.l2.bias)
        s.u = torch.nn.Parameter(torch.tensor([0.5]))
    def ic(s, x):
        h = torch.tanh(s.l1(x)) if s.gizli else x
        return s.l2(h).squeeze(-1)
    def forward(s, X):  # X [B, L, F] → F [B, L]
        z = s.ic(X); Fp = torch.zeros(X.shape[0], dtype=X.dtype); out = []
        for j in range(X.shape[1]):
            Fp = torch.tanh(z[:, j] + s.u * Fp); out.append(Fp)
        return torch.stack(out, 1)

def odul_t(Fs, R):
    Fprev = torch.cat([torch.zeros_like(Fs[:, :1]), Fs[:, :-1]], 1)
    return torch.log1p(Fs * R - MALIYET * torch.abs(Fs - Fprev))

def parcala(Xs, Rs, L):
    bx, br = [], []
    for X, R in zip(Xs, Rs):
        for a in range(0, len(R) - L + 1, L): bx.append(X[a:a + L]); br.append(R[a:a + L])
    return torch.tensor(np.stack(bx)), torch.tensor(np.stack(br))

def pozisyonlar(model, X):
    """Tam dizi boyunca (parçasız) pozisyon"""
    with torch.no_grad(): z = model.ic(torch.tensor(X)).numpy()
    u = float(model.u.item()); F = np.zeros(len(z)); fp = 0.0
    for j in range(len(z)): fp = math.tanh(z[j] + u * fp); F[j] = fp
    return F

def basari(F, R, yil_adim):
    Fprev = np.concatenate([[0.0], F[:-1]])
    r = np.log1p(F * R - MALIYET * np.abs(F - Fprev))
    eq = np.cumsum(r); dd = float(np.max(np.maximum.accumulate(eq) - eq)) if len(eq) else 0.0
    yil = len(R) / yil_adim
    return { 'logBuyume': float(r.sum()), 'yillikLog': float(r.sum() / yil), 'carpan': float(math.exp(r.sum())), 'sharpe': float(r.mean() / (r.std() + 1e-12) * math.sqrt(yil_adim)),
             'maksDD': float(1 - math.exp(-dd)), 'devir': float(np.abs(F - Fprev).sum() / yil), 'long': float((F > 0.3).mean()), 'short': float((F < -0.3).mean()) }

def egit(cfg, Xtr, Rtr, Xva=None, Rva=None, epok=200, tohum=0, log=None):
    torch.manual_seed(tohum); np.random.seed(tohum)
    F = Xtr[0].shape[1]
    model = Politika(F, cfg['gizli']).double()
    opt = torch.optim.Adam(model.parameters(), lr=cfg.get('lr', 2e-3))
    BX, BR = parcala(Xtr, Rtr, cfg['L'])
    en, enEpok, enDurum, gecmis = -1e9, 0, None, []
    for ep in range(1, epok + 1):
        opt.zero_grad()
        r = odul_t(model(BX), BR)
        l2 = sum((p ** 2).sum() for n, p in model.named_parameters() if 'weight' in n)
        kayip = -r.mean() * 1e4 + cfg['l2'] * l2  # 1e4: bp ölçeği
        kayip.backward(); opt.step()
        if Xva is not None and (ep % 10 == 0 or ep == epok):
            v = sum(basari(pozisyonlar(model, X), R, cfg['yil'])['logBuyume'] for X, R in zip(Xva, Rva))
            gecmis.append((ep, v))
            if v > en: en, enEpok, enDurum = v, ep, {k: x.clone() for k, x in model.state_dict().items()}
    if enDurum is not None: model.load_state_dict(enDurum)
    return model, en, enEpok, gecmis

def standart(Xs):
    A = np.concatenate(Xs); mu = A.mean(0); sd = A.std(0) + 1e-9
    return mu, sd

def hazirla(cfg, donem_bas, donem_son, VERI, mu=None, sd=None):
    oz = list(range(TEMEL_F)) + (list(range(TEMEL_F, TEMEL_F + 5)) if cfg['yapi'] else [])
    Xs, Rs, Ts = [], [], []
    for S in GELISTIRME:
        X, R, T = adimlar(VERI[S], cfg['k'], donem_bas, donem_son, oz); Xs.append(X); Rs.append(R); Ts.append(T)
    return Xs, Rs, Ts, oz

def olcekle(Xs, mu, sd): return [np.clip((X - mu) / sd, -5, 5) for X in Xs]

def kiyas(R, X, oz_ad):
    al = np.ones(len(R)); mom = np.sign(X[:, 4]); return al, mom

def main():
    kip = sys.argv[1] if len(sys.argv) > 1 else 'izgara'
    VERI = {S: yukle(S) for S in GELISTIRME}
    adlar = VERI['BTCUSDT'][4]
    sonuc_yol = os.path.join(KOK, 'data', 'results', 'ajan-izgara.json')
    if kip == 'izgara':
        izgara = []
        for k in [3, 12]:
            for gizli in [0, 32]:
                for yapi in [False, True]:
                    for l2 in [1e-3, 1e-2]:
                        izgara.append({ 'k': k, 'gizli': gizli, 'yapi': yapi, 'l2': l2, 'L': 256 if k == 3 else 168, 'yil': 35040 if k == 3 else 8760 })
        out = []
        for cfg in izgara:
            t0 = time.time()
            Xtr, Rtr, _, oz = hazirla(cfg, Y[0], Y[1], VERI); mu, sd = standart(Xtr); Xtr = olcekle(Xtr, mu, sd)
            Xva, Rva, _, _ = hazirla(cfg, Y[1], Y[2], VERI); Xva = olcekle(Xva, mu, sd)
            vs = []
            for tohum in [0, 1]:
                _, v, ep, gec = egit(cfg, Xtr, Rtr, Xva, Rva, epok=200, tohum=tohum)
                vs.append((v, ep))
            v_ort = float(np.mean([x[0] for x in vs])); ep_ort = int(np.mean([x[1] for x in vs]))
            out.append({ **cfg, 'dogrulamaLog': v_ort, 'epok': ep_ort, 'tohumlar': vs })
            print(f"k={cfg['k']:>2} gizli={cfg['gizli']:>2} yapi={int(cfg['yapi'])} l2={cfg['l2']:.0e} | Y2 doğrulama log-büyüme (3 sembol toplam) {v_ort:+.3f} | en iyi epok {ep_ort} | {time.time()-t0:.0f} sn", flush=True)
        # kıyas (Y2)
        for k in [3, 12]:
            cfg = { 'k': k, 'yapi': False, 'yil': 35040 if k == 3 else 8760 }
            Xva, Rva, _, _ = hazirla(cfg, Y[1], Y[2], VERI)
            al = sum(basari(np.ones(len(R)), R, cfg['yil'])['logBuyume'] for R in Rva)
            mom = sum(basari(np.sign(X[:, 4]), R, cfg['yil'])['logBuyume'] for X, R in zip(Xva, Rva))
            print(f"KIYAS k={k}: al-tut Y2 {al:+.3f} · momentum(24s) Y2 {mom:+.3f} · nakit 0", flush=True)
        json.dump(out, open(sonuc_yol, 'w'), indent=1)
    elif kip == 'son':
        out = json.load(open(sonuc_yol))
        cfg = max(out, key=lambda x: x['dogrulamaLog'])
        print('SEÇİLEN (Y2 doğrulamaya göre):', {k: cfg[k] for k in ['k', 'gizli', 'yapi', 'l2', 'epok', 'dogrulamaLog']}, flush=True)
        Xtr, Rtr, _, oz = hazirla(cfg, Y[0], Y[2], VERI); mu, sd = standart(Xtr); Xtr = olcekle(Xtr, mu, sd)
        Xte, Rte, Tte, _ = hazirla(cfg, Y[2], Y[3], VERI); Xte_ham = [x.copy() for x in Xte]; Xte = olcekle(Xte, mu, sd)
        modeller = []
        for tohum in range(5):
            m, _, _, _ = egit(cfg, Xtr, Rtr, epok=max(20, cfg['epok']), tohum=tohum); modeller.append(m)
        kayit = { 'cfg': cfg, 'oz': oz, 'adlar': [adlar[i] for i in oz], 'mu': mu.tolist(), 'sd': sd.tolist(), 'maliyet': MALIYET, 'modeller': [] }
        for m in modeller:
            sdict = {k: v.numpy().tolist() for k, v in m.state_dict().items()}; kayit['modeller'].append(sdict)
        json.dump(kayit, open(os.path.join(ML, 'ajan.json'), 'w'))
        print('\nY3 SINAMA (maliyet sonrası; topluluk = 5 tohumun pozisyon ortalaması):', flush=True)
        for S, X, R, Xh in zip(GELISTIRME, Xte, Rte, Xte_ham):
            F = np.mean([pozisyonlar(m, X) for m in modeller], 0)
            a, b0, mo = basari(F, R, cfg['yil']), basari(np.ones(len(R)), R, cfg['yil']), basari(np.sign(Xh[:, 4]), R, cfg['yil'])
            print(f"  {S}: AJAN çarpan ×{a['carpan']:.2f} (yıllık log {a['yillikLog']:+.3f}, Sharpe {a['sharpe']:+.2f}, maks düşüş %{100*a['maksDD']:.0f}, devir/yıl {a['devir']:.0f}, long %{100*a['long']:.0f} short %{100*a['short']:.0f})"
                  f" | al-tut ×{b0['carpan']:.2f} | momentum ×{mo['carpan']:.2f}", flush=True)

if __name__ == '__main__':
    main()
