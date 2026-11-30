# Bacak getirisi: onay kapanisindan bir sonraki onay kapanisina, yon isaretli, esik (theta) cinsinden. Martingalde beklenti 0.
import numpy as np, os
from zz import dc
def agg(X,k):
    n=len(X)//k*k; Y=X[:n].reshape(-1,k,6); return np.c_[Y[:,0,0],Y[:,0,1],Y[:,:,2].max(1),Y[:,:,3].min(1),Y[:,-1,4],Y[:,:,5].sum(1)]
def atrp(X,n=100):
    c=X[:,4]; tr=np.r_[X[0,2]-X[0,3],np.maximum(X[1:,2],c[:-1])-np.minimum(X[1:,3],c[:-1])]/c
    a=np.zeros(len(c)); a[0]=tr[0]
    for i in range(1,len(c)): a[i]=a[i-1]+(tr[i]-a[i-1])/min(i+1,n)
    return a
T={}
for f in sorted(x for x in os.listdir('.') if x.endswith('.npy') and 'USDT_' in x):
    A=np.load(f); tf=f.split('_')[1][:-4]; L=[(tf,A)]
    if tf=='1h': L.append(('4h',agg(A,4)))
    for tf2,B in L:
        c=B[:,4]; a=atrp(B); lc=np.log(c)
        for k in (2,3,4,6,8,12):
            th=np.clip(a*k,1e-4,.6); E=dc(c,B[:,2],B[:,3],th)
            E=[e for e in E if e[0]>200]
            if len(E)<3: continue
            r=[ (lc[E[j+1][0]]-lc[E[j][0]])*E[j][1]/th[E[j][0]] for j in range(len(E)-1)]
            n=[ lc[E[j+1][0]]-lc[E[j][0]] for j in range(len(E)-1)]
            T.setdefault((tf2,k),[]).append((np.array(r),np.mean(th[200:]),f))
print('zd  k(ATR)  bacak  ort getiri(esik)  t   maliyet sonrasi(esik, 10bp)  arti sembol')
for (tf,k),v in sorted(T.items(),key=lambda z:(['15m','1h','4h','1d'].index(z[0][0]),z[0][1])):
    r=np.concatenate([x[0] for x in v]); thm=np.mean([x[1] for x in v]); t=r.mean()/r.std()*np.sqrt(len(r))
    print(f"{tf:4s} {k:3d}  {len(r):6d}  {r.mean():+.3f}  t={t:+.2f}   {r.mean()-0.001/thm:+.3f}   {sum(x[0].mean()>0 for x in v)}/{len(v)}  esik %{100*thm:.2f}")
