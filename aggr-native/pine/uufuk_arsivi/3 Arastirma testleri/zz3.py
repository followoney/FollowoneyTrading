import numpy as np, os
from zz2_agg import agg
def atrp(X,n=100):
    c=X[:,4]; tr=np.r_[X[0,2]-X[0,3],np.maximum(X[1:,2],c[:-1])-np.minimum(X[1:,3],c[:-1])]/c
    a=np.empty(len(c)); e=tr[0]
    for i in range(len(c)): e+=(tr[i]-e)/min(i+1,n); a[i]=e
    return a
def dcf(X,a,k,hl=False,donuk=True,bas=200):
    """esik bacak basinda donar (donuk) -> donus seviyesi tek yonlu ilerler. donus: [(bar, yon, esik)]"""
    c=X[:,4];H=X[:,2] if hl else c;L=X[:,3] if hl else c
    ev=[];d=0;hi=H[bas];lo=L[bas];th=a[bas]*k
    for i in range(bas+1,len(c)):
        t=th if donuk and d!=0 else min(max(a[i]*k,1e-4),.6)
        if d>=0 and H[i]>hi: hi=H[i]
        if d<=0 and L[i]<lo: lo=L[i]
        if d>=0 and c[i]<=hi*np.exp(-t): d=-1;th=min(max(a[i]*k,1e-4),.6);ev.append((i,-1,th));lo=L[i]
        elif d<=0 and c[i]>=lo*np.exp(t): d=1;th=min(max(a[i]*k,1e-4),.6);ev.append((i,1,th));hi=H[i]
    return ev
def getiri(X,ev):
    lc=np.log(X[:,4]); return np.array([[(lc[ev[j+1][0]]-lc[ev[j][0]])*ev[j][1]/ev[j][2],ev[j][1],ev[j][2],X[ev[j][0],0]] for j in range(len(ev)-1)])
def mirror(X,rng):
    o,h,l,c=[np.log(X[:,i]) for i in (1,2,3,4)];pc=np.r_[o[0],c[:-1]];s=np.where(rng.random(len(c))<.5,-1.,1.)
    dc=(c-pc)*s;dh=np.where(s>0,h-pc,-(l-pc));dl=np.where(s>0,l-pc,-(h-pc));C=o[0]+np.cumsum(dc);P=np.r_[o[0],C[:-1]]
    Y=X.copy();Y[:,1]=np.exp(P+(o-pc)*s);Y[:,2]=np.exp(P+dh);Y[:,3]=np.exp(P+dl);Y[:,4]=np.exp(C);return Y
if __name__=='__main__':
    import datetime
    S={s:np.load(s+'USDT_1h.npy') for s in ('BTC','ETH','SOL','XRP')}
    for donuk in (False,True):
        for hl in (False,True):
            out=[]
            for k in (3,4,6,8,12):
                R=np.concatenate([getiri(X,dcf(X,atrp(X),k,hl,donuk)) for X in S.values()]); r=R[:,0]; out.append(f"k{k}: {r.mean():+.3f} t={r.mean()/r.std()*np.sqrt(len(r)):+.1f} n={len(r)}")
            print('1s donuk' if donuk else '1s oynak','H/L' if hl else 'kapanis',' | '.join(out))
    R=np.concatenate([getiri(X,dcf(X,atrp(X),8)) for X in S.values()])
    print('k8 uzun %.3f kisa %.3f'%(R[R[:,1]>0,0].mean(),R[R[:,1]<0,0].mean()),'| yillar',{y:round(R[[datetime.datetime.utcfromtimestamp(t).year==y for t in R[:,3]],0].mean(),3) for y in range(2021,2027)},'kazanan %%%.0f'%(100*(R[:,0]>0).mean()))
    rng=np.random.default_rng(4); V=[]
    for X in S.values():
        for _ in range(3): Y=mirror(X,rng); V.append(getiri(Y,dcf(Y,atrp(Y),8))[:,0])
    V=np.concatenate(V); print('VEKIL k8 ort %+.3f t=%+.2f n=%d'%(V.mean(),V.mean()/V.std()*np.sqrt(len(V)),len(V)))
