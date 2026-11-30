import numpy as np, os, datetime
from zz3 import *
for k in (8,12):
    H=[];say=0;ad=[]
    for f in sorted(x for x in os.listdir('.') if x.startswith('eski_') and x.endswith('.npy')):
        X=np.load(f); R=getiri(X,dcf(X,atrp(X),k,False,False)); r=R[:,0]-0.001/R[:,2]; H.append(r); say+=r.mean()>0; ad.append(f"{f[5:8]} {r.mean():+.2f} (n={len(r)})")
    r=np.concatenate(H); print('SINAV 2018-20 k',k,'net %+.3f t=%+.2f n=%d arti %d/%d'%(r.mean(),r.mean()/r.std()*np.sqrt(len(r)),len(r),say,len(H)),'|',' '.join(ad))
# 2021-26 net
S=[np.load(s+'USDT_1h.npy') for s in ('BTC','ETH','SOL','XRP')]
for k in (3,8,12):
    r=np.concatenate([(lambda R:R[:,0]-0.001/R[:,2])(getiri(X,dcf(X,atrp(X),k,False,False))) for X in S]); print('2021-26 k',k,'net %+.3f t=%+.2f n=%d'%(r.mean(),r.mean()/r.std()*np.sqrt(len(r)),len(r)))
