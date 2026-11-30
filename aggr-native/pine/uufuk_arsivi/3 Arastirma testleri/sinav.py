# SINAV (ön kayıtlı): cmin=90 sabit. H1: dokunuş→orta gerçek > vekil (birleşik, +5 puan ve z>2). H2: kırılım devam gerçek > vekil ve >%50 (z>2).
import numpy as np, sys, os
from motor import *
rng=np.random.default_rng(11)
sets=[]
for sym in ('BTCUSDT','ETHUSDT','SOLUSDT','XRPUSDT'):
    for tf in ('1h','15m','1d'):
        f=f'{sym}_{tf}.npy'
        if not os.path.exists(f): continue
        X=np.load(f)
        if tf=='1h' and sym=='BTCUSDT': X=X[X[:,0]>=1704067200]
        sets.append((sym,tf,X))
def agg(X,k):
    n=len(X)//k*k; Y=X[:n].reshape(-1,k,6); return np.c_[Y[:,0,0],Y[:,0,1],Y[:,:,2].max(1),Y[:,:,3].min(1),Y[:,-1,4],Y[:,:,5].sum(1)]
for sym,tf,X in list(sets):
    if tf=='1h': sets.append((sym,'4h',agg(X,4)))
tot={}
for sym,tf,X in sets:
    o,h,l,c=X[:,1],X[:,2],X[:,3],X[:,4]
    R=run(o,h,l,c); V=[run(*mirror(o,h,l,c,rng)) for _ in range(3 if tf!='1d' else 8)]
    V=np.concatenate([v for v in V if len(v)]) if any(len(v) for v in V) else np.zeros((0,11))
    print(rapor(R,f'{sym} {tf} G')); print('     ',rapor(V,'V'),flush=True)
    for key in (tf,'hepsi'):
        a=tot.setdefault(key,[[],[]]); a[0].append(R); a[1].append(V)
print()
for key,(a,b) in tot.items():
    A=np.concatenate([x for x in a if len(x)]); B=np.concatenate([x for x in b if len(x)])
    print(rapor(A,key+' G')); print('   ',rapor(B,'V'))
    for col,nm in ((8,'dokunus'),(9,'kirilim')):
        x=A[A[:,col]>=0][:,col]; y=B[B[:,col]>=0][:,col]
        se=np.sqrt(x.var()/len(x)+y.var()/len(y)); print('    ',nm,'fark %.1f puan z=%.2f'%(100*(x.mean()-y.mean()),(x.mean()-y.mean())/se))
np.save('sinav_son.npy',np.array([0]))
