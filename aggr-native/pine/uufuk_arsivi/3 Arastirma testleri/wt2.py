# Trend yonuyle uyumlu kesisim ile uyumsuz kesisim farkli mi? (ayni zd 20-200 mutabakat; gelistirme BTC,ETH; sinav SOL,XRP + gunlukte BNB,ADA,LTC)
import numpy as np, os
from wt import *
from yon_c import cons
from motor import ladder
T={}
for f in sorted(x for x in os.listdir('.') if x.endswith('.npy') and 'USDT_' in x and not x.startswith('eski')):
    sym=f[:3]; grup='gel' if sym in('BTC','ETH') else 'sin'
    Y=np.load(f);tf=f.split('_')[1][:-4];L=[(tf,Y)]
    if tf=='1h': L.append(('4h',agg(Y,4)))
    for tf2,X in L:
        w1,w2=wt(X);A=atr(X);m=cons(np.log(X[:,4]),ladder(20,200,8))
        up=np.r_[False,(w1[1:]>w2[1:])&(w1[:-1]<=w2[:-1])];dn=np.r_[False,(w1[1:]<w2[1:])&(w1[:-1]>=w2[:-1])]
        for t in range(300,len(X)-5):
            if up[t] or dn[t]:
                d=1 if up[t] else -1; s=m[t]*d; kat='uyumlu' if s>.2 else 'ters' if s<-.2 else 'notr'
                z=w2[t]*d; bol='geri cekilme' if z<0 else 'uzamis'
                r=race(X,A,t,d)
                if r is not None:
                    T.setdefault((kat,bol,tf2 if tf2=='1d' else 'gun ici',grup),[]).append(r)
for k,v in sorted(T.items()): p=np.mean(v);n=len(v);print(k,'%%%.1f n=%d z=%+.2f'%(100*p,n,(p-.5)/np.sqrt(.25/n)))
