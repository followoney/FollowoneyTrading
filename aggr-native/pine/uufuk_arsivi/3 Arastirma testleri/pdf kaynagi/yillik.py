import sys,os,json; sys.path.insert(0,os.getcwd())
from dcs import *
import datetime as dt
fs=sorted(x for x in os.listdir('.') if x.startswith('y_') and x.endswith('.npy')); P={}
for s in fs:
    X=np.load(s); a=atrp(X); R=lux(X,ob=False)
    for nm,b in (('yp',yapi(X,dcp(X,a,5),False)[1]),('lux',R['bs']),('tut',np.ones(len(X),int))): P.setdefault(nm,[]).append(poz(X,b))
out={}
for nm in P:
    ks=sorted(set().union(*[set(q) for q in P[nm]])); v=np.array([np.mean([q[t] for q in P[nm] if t in q]) for t in ks]); y=np.array([dt.datetime.utcfromtimestamp(t).year for t in ks])
    out[nm]={int(k):round(float(100*(np.exp(np.log1p(np.maximum(v[y==k],-.99)).sum())-1)),0) for k in sorted(set(y))}
print(out); json.dump(out,open('../pdf/yillik.json','w'))
