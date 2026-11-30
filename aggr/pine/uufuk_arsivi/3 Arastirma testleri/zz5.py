import numpy as np, os
from zz3 import *
def seri(X,k,uzun=False):
    ev=dcf(X,atrp(X),k,False,False); N=len(X); pos=np.zeros(N); 
    for j,(i,d,_) in enumerate(ev): pos[i:]=d if not uzun else max(d,0)
    r=np.r_[0,X[1:,4]/X[:-1,4]-1]; p=np.r_[0,pos[:-1]]*r-0.0005*np.abs(np.diff(np.r_[0,np.r_[0,pos[:-1]]])); return p,r
def oz(p): e=np.cumsum(np.log1p(np.maximum(p,-.99))); return p.mean()/p.std()*np.sqrt(8760),1-np.exp(-(np.maximum.accumulate(e)-e).max())
for ad,fs in (('2018-20 (5 coin)',[f for f in sorted(os.listdir('.')) if f.startswith('eski_') and f.endswith('.npy')]),('2021-26 (4 coin)',[s+'USDT_1h.npy' for s in('BTC','ETH','SOL','XRP')])):
    M={}
    for nm,u in (('uzun/kisa',False),('uzun/nakit',True)):
        cols=[]; 
        for f in fs:
            X=np.load(f); p,r=seri(X,8,u); cols.append(dict(zip(X[:,0],p)))
            if u: M.setdefault('al-tut',[]).append(dict(zip(X[:,0],r)))
        M[nm]=cols
    for nm,cols in M.items():
        ks=sorted(set().union(*[c.keys() for c in cols])); v=np.array([np.mean([c[t] for c in cols if t in c]) for t in ks]); s,d=oz(v); print(ad,nm,'Sharpe %.2f maks dusus %%%.0f'%(s,100*d))
