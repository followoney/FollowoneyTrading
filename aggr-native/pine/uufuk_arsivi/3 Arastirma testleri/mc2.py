import numpy as np
from math import erf
rng=np.random.default_rng(2); q=4
def V(y,L):
    w=y[:,-L:]; x=np.arange(L); xm=(L-1)/2; sxx=L*(L*L-1)/12
    ym=w.mean(1,keepdims=True); sxy=((x-xm)*(w-ym)).sum(1); syy=((w-ym)**2).sum(1); sse=syy-sxy**2/sxx
    d=w[:,q:]-w[:,:-q]; s2=((d*d).mean(1)-d.mean(1)**2)/q
    return np.log(sse/L/(s2*L/15))
Ls=[30,40,55,75,100,140,200,300,420]
M=30000; rows=[]
acc={L:[] for L in Ls}
for rep in range(3):
    y=np.cumsum(rng.standard_normal((M,430)),1)
    for L in Ls: acc[L].append(V(y,L))
Q=[.005,.01,.02,.05,.1,.2,.35,.5]
from statistics import NormalDist
N=NormalDist()
for L in Ls:
    v=np.concatenate(acc[L]); m,s=v.mean(),v.std()
    sk=((v-m)**3).mean()/s**3
    print(L,'mu %.3f sd %.3f skew %.3f'%(m,s,sk),'z@q',np.round((np.quantile(v,Q)-m)/s,3),'norm',np.round([N.inv_cdf(p) for p in Q],3) if L==30 else '')
    rows.append((L,m,s))
R=np.array(rows)
A=np.c_[np.ones(len(R)),1/R[:,0],1/R[:,0]**2]
for k in (1,2):
    c,res,_,_=np.linalg.lstsq(A,R[:,k],rcond=None); print('fit',k,c,'max err',np.abs(A@c-R[:,k]).max())
np.save('mu_sd.npy',R)
