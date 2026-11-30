# LuxAlgo SMC'nin sadik Python kopyasi (satir satir) + olcumler
import numpy as np
from zz3 import atrp, mirror
from collections import deque
def kayan_max(a,n):   # ta.highest(a,n): t dahil son n bar
    from numpy.lib.stride_tricks import sliding_window_view as sw
    r=np.full(len(a),np.nan); r[n-1:]=sw(a,n).max(1); return r
def kayan_min(a,n): return -kayan_max(-a,n)
def rma(x,n):
    r=np.full(len(x),np.nan); r[n-1]=x[:n].mean()
    for i in range(n,len(x)): r[i]=(r[i-1]*(n-1)+x[i])/n
    return r
def tr_(X):
    c=X[:,4]; return np.r_[X[0,2]-X[0,3],np.maximum(X[1:,2],c[:-1])-np.minimum(X[1:,3],c[:-1])]
def leg_pivots(X,size):
    """donen: t -> ('H'/'L', pivot bar, seviye)"""
    H,L=X[:,2],X[:,3]; hh=kayan_max(H,size); ll=kayan_min(L,size); leg=0; out=[]
    for t in range(size,len(H)):
        nh=H[t-size]>hh[t]; nl=L[t-size]<ll[t]; p=leg
        if nh: leg=0
        elif nl: leg=1
        if leg!=p: out.append((t,'L' if leg==1 else 'H',t-size,L[t-size] if leg==1 else H[t-size]))
    return out
def lux(X,swing=50,inner=5,conf=False,ob=True):
    """donen dict: events[(t,katman,yon,tag,pivotbar)], bias_s, bias_i, obs[(t,yon,top,bot,katman)], tutarsiz"""
    o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; N=len(c); tr=tr_(X); a200=rma(tr,200)
    hv=(H-L)>=2*a200; pH=np.where(hv,L,H); pL=np.where(hv,H,L)
    P={}
    for nm,s in (('s',swing),('i',inner)):
        d={}
        for (t,k,b,v) in leg_pivots(X,s): d[t]=(k,b,v)
        P[nm]=d
    st={n:{'hi':[np.nan,np.nan,True,0],'lo':[np.nan,np.nan,True,0],'bias':0} for n in 'si'}  # level, oncekibar level, crossed, bar
    for n in 'si': st[n]['hi'][2]=False; st[n]['lo'][2]=False
    ev=[];obs=[];bs=np.zeros(N,int);bi=np.zeros(N,int);atl=0;kr=0;fatl=0
    for t in range(1,N):
        for n in 'si':
            g=P[n].get(t)
            S=st[n]
            S['hi'][1]=S['hi'][0] if True else 0; S['lo'][1]=S['lo'][0]
            if g:
                q=S['lo' if g[0]=='L' else 'hi']; q[0]=g[2];q[2]=False;q[3]=g[1]
        for n in 'is':
            S=st[n]; bb=br=True
            if conf:
                bb=H[t]-max(c[t],o[t])>min(c[t],o[t]-L[t]); br=H[t]-max(c[t],o[t])<min(c[t],o[t]-L[t])
            for side,yon in (('hi',1),('lo',-1)):
                q=S[side]
                if np.isnan(q[0]) or np.isnan(q[1]): continue
                cr=(c[t]>q[0] and c[t-1]<=q[1]) if yon>0 else (c[t]<q[0] and c[t-1]>=q[1])
                if cr and not q[2]:
                    if n=='i':
                        kr+=1
                        if q[0]==st['s'][side][0]: atl+=1; continue
                        if not (bb if yon>0 else br): fatl+=1; continue
                    tag='C' if S['bias']==-yon else 'B'
                    q[2]=True; S['bias']=yon; ev.append((t,n,yon,tag,q[3]))
                    if ob and t>q[3]:
                        if yon<0: k=q[3]+int(np.argmax(pH[q[3]:t]))
                        else: k=q[3]+int(np.argmin(pL[q[3]:t]))
                        obs.append((t,n,yon,pH[k],pL[k],k))
        bs[t]=st['s']['bias']; bi[t]=st['i']['bias']
    return dict(ev=ev,obs=obs,bs=bs,bi=bi,atl=atl,kr=kr,fatl=fatl,a200=a200)
def yaris(X,atr,t,yon,k=1.0,ufuk=200):
    """kapanistan +-k ATR; sans %50"""
    H,L,c=X[:,2],X[:,3],X[:,4]; h=k*atr[t]
    if np.isnan(h) or h<=0: return None
    e=min(len(c),t+1+ufuk); u=np.nonzero(H[t+1:e]>=c[t]+h)[0]; d=np.nonzero(L[t+1:e]<=c[t]-h)[0]
    iu=u[0] if len(u) else 10**9; idd=d[0] if len(d) else 10**9
    if iu==idd: return None
    return 1 if (iu<idd)==(yon>0) else 0
def wil(w,n,z=1.96):
    if n==0: return (np.nan,)*3
    p=w/n; b=1+z*z/n; m=(p+z*z/(2*n))/b; y=z*np.sqrt(p*(1-p)/n+z*z/4/n/n)/b; return 100*p,100*(m-y),100*(m+y)
def yaz(ad,r):
    r=[x for x in r if x is not None]; p=wil(sum(r),len(r)); print(f"  {ad:<34} %{p[0]:.1f}  [{p[1]:.1f}-{p[2]:.1f}]  n={len(r)}")
    return sum(r),len(r)
