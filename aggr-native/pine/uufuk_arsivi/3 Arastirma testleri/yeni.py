import numpy as np, os
from simetrik import *
D=[];K=[]
for f in ('SOLUSDT_15m','XRPUSDT_1h','XRPUSDT_15m'):
    if not os.path.exists(f+'.npy'): print('yok',f); continue
    A=np.load(f+'.npy'); L=[(f,A)]
    if f.endswith('1h'): L.append((f+'→4h',agg(A,4)))
    for nm,B in L:
        d,k=olaylar(B[:,1],B[:,2],B[:,3],B[:,4]); print(nm,'donus %.0f%% n=%d | kirilim %.0f%% n=%d'%(100*d[:,1].mean(),len(d),100*k[:,1].mean(),len(k)),flush=True); D.append(d[:,1]);K.append(k[:,1])
for nm,E in (('DONUS',np.concatenate(D)),('KIRILIM',np.concatenate(K))):
    p=E.mean();n=len(E);z=1.96;pay=p+z*z/(2*n);y=z*np.sqrt(p*(1-p)/n+z*z/(4*n*n));b=1+z*z/n
    print(nm,'%%%.1f n=%d aralik %%%.1f–%%%.1f z=%.2f'%(100*p,n,100*(pay-y)/b,100*(pay+y)/b,(p-.5)/np.sqrt(.25/n)))
