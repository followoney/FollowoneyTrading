# ÖN KAYIT: Mutabakat = merdivendeki işaretli korelasyonların ortalaması (−1..+1). Günlük, long/nakit, işaret t kapanışında, uygulama t+1.
# Geliştirme: BTC, ETH 2018–2022. Sınav: SOL XRP BNB ADA LTC tüm dönem + BTC ETH 2023–2026. Merdiven 20–200 (8), eşik 0 sabit.
# Geçer: sınavda eşit ağırlıklı portföy Sharpe > al-tut VE maks düşüş < al-tut; coin bazında Sharpe'ı al-tuttan iyi olan ≥ 5/7.
# Maliyet: pozisyon değişimi başına 6 bp.
import numpy as np
from motor import ladder
def cons(y,LAD):
    N=len(y); i=np.arange(N); y0=y-y[0]; c1=np.cumsum(y0); c2=np.cumsum(i*y0); c3=np.cumsum(y0*y0)
    at=lambda c,k: np.where(k>=0,c[np.maximum(k,0)],0.0); R=[]
    for L in LAD:
        s=i-L+1; Sy=c1-at(c1,s-1); Sxy=(c2-at(c2,s-1))-s*Sy; Syy=c3-at(c3,s-1)
        xm=(L-1)/2; sxx=L*(L*L-1)/12; cov=Sxy-xm*Sy; sst=np.maximum(Syy-Sy*Sy/L,1e-18)
        r=cov/np.sqrt(sxx*sst); R.append(np.where(s>=0,r,np.nan))
    return np.mean(R,0)
def sharpe(p): return p.mean()/(p.std()+1e-12)*np.sqrt(365)
def dd(p): e=np.cumsum(np.log1p(p)); return 1-np.exp(-(np.maximum.accumulate(e)-e).max())
T=lambda y:int(__import__('calendar').timegm((y,1,1,0,0,0)))
LAD=ladder(20,200,8); print('merdiven',LAD)
if __name__!='__main__': raise SystemExit
res={}
for sym in ['BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','ADAUSDT','LTCUSDT']:
    X=np.load(sym+'_1d.npy'); y=np.log(X[:,4]); k=cons(y,LAD); r=np.r_[0,X[1:,4]/X[:-1,4]-1]
    pos=np.where(np.isnan(k),0,(k>0).astype(float)); p=np.r_[0,pos[:-1]]*r; p-=0.0006*np.abs(np.diff(np.r_[0,np.r_[0,pos[:-1]]]))
    ts=np.r_[0,0]; ts28=np.zeros(len(y)); ts28[28:]=(y[28:]>y[:-28]); q=np.r_[0,ts28[:-1]]*r-0.0006*np.abs(np.diff(np.r_[0,np.r_[0,ts28[:-1]]]))
    for nm,(a,b) in {'gel':(T(2018),T(2023)),'sin':(T(2023),T(2027)),'tum':(T(2018),T(2027))}.items():
        m=(X[:,0]>=a)&(X[:,0]<b)&(~np.isnan(k))
        if m.sum()>200: res[(sym,nm)]=(sharpe(p[m]),dd(p[m]),sharpe(r[m]),dd(r[m]),sharpe(q[m]),dd(q[m]),np.mean(np.abs(np.diff(pos[m]))),p[m],r[m],X[m,0])
for k_,v in res.items(): print(k_,'Mutabakat Sh %.2f DD %%%.0f | al-tut Sh %.2f DD %%%.0f | TSMOM28 Sh %.2f DD %%%.0f | yön değişimi/gün %.3f'%(v[0],100*v[1],v[2],100*v[3],v[4],100*v[5],v[6]))
keys=[('BTCUSDT','sin'),('ETHUSDT','sin')]+[(s,'tum') for s in ('SOLUSDT','XRPUSDT','BNBUSDT','ADAUSDT','LTCUSDT')]
import collections
P=collections.defaultdict(list);Q=collections.defaultdict(list)
for key in keys:
    v=res[key]
    for a,b,t in zip(v[7],v[8],v[9]): P[t].append(a);Q[t].append(b)
tt=sorted(P); pp=np.array([np.mean(P[t]) for t in tt]); qq=np.array([np.mean(Q[t]) for t in tt])
print('SINAV portföy: mutabakat Sh %.2f DD %%%.0f | al-tut Sh %.2f DD %%%.0f | iyi coin %d/7'%(sharpe(pp),100*dd(pp),sharpe(qq),100*dd(qq),sum(res[k][0]>res[k][2] for k in keys)))
