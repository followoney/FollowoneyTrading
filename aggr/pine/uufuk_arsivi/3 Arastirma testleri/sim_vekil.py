import numpy as np
from simetrik import *
rng=np.random.default_rng(9); D=[];K=[]
for f in ('BTCUSDT_1h','BTCUSDT_15m','ETHUSDT_1h'):
    A=np.load(f+'.npy')
    for r in range(2):
        o,h,l,c=mirror(A[:,1],A[:,2],A[:,3],A[:,4],rng); d,k=olaylar(o,h,l,c); D.append(d[:,1]);K.append(k[:,1])
D=np.concatenate(D);K=np.concatenate(K)
for n,E in (('dönüş',D),('kırılım',K)): print('VEKIL',n,'%%%.1f n=%d z=%.2f'%(100*E.mean(),len(E),(E.mean()-.5)/np.sqrt(.25/len(E))))
# W boyu ve kazanc olcegi
A=np.load('BTCUSDT_1h.npy'); R=run(A[:,1],A[:,2],A[:,3],A[:,4]); print('BTC 1s kanal genisligi medyan %%%.1f, L medyan %d'%(100*np.median(R[:,4]),np.median(R[:,1])))
