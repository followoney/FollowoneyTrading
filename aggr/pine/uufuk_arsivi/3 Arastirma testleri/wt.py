# WaveTrend sinavi: olay kapanisindan +-1 ATR(14) simetrik yaris (sans %50). Olaylar: asiri bolgede kesisim, duzenli uyumsuzluk, bolgesiz kesisim
import numpy as np, os
from zz2_agg import agg
def ema(x,n):
    a=2/(n+1);o=np.empty(len(x));e=x[0]
    for i,v in enumerate(x): e=v*a+e*(1-a);o[i]=e
    return o
def wt(X,n1=10,n2=21):
    ap=(X[:,2]+X[:,3]+X[:,4])/3; e=ema(ap,n1); d=ema(np.abs(ap-e),n1); ci=(ap-e)/(.015*np.maximum(d,1e-12)); w1=ema(ci,n2); w2=np.convolve(w1,np.ones(4)/4,'full')[:len(w1)]
    return w1,w2
def atr(X,n=14):
    c=X[:,4];tr=np.r_[X[0,2]-X[0,3],np.maximum(X[1:,2],c[:-1])-np.minimum(X[1:,3],c[:-1])];o=np.empty(len(tr));e=tr[0]
    for i,v in enumerate(tr): e+=(v-e)/n;o[i]=e
    return o
def race(X,A,t,d,k=1.0,mx=200):
    c=X[t,4];g=k*A[t]
    for j in range(t+1,min(len(X),t+mx)):
        u=X[j,2]-c>=g;n=c-X[j,3]>=g
        if u and n: return None
        if u or n: return 1 if (u and d>0) or (n and d<0) else 0
    return None
def olay(X):
    w1,w2=wt(X);A=atr(X);N=len(X);ev={}
    up=np.r_[False,(w1[1:]>w2[1:])&(w1[:-1]<=w2[:-1])];dn=np.r_[False,(w1[1:]<w2[1:])&(w1[:-1]>=w2[:-1])]
    for t in range(300,N-5):
        if up[t]:
            ev.setdefault('kesisim (bolgesiz)',[]).append((t,1))
            if w2[t]<-53: ev.setdefault('asiri satimda yukari',[]).append((t,1))
        if dn[t]:
            ev.setdefault('kesisim (bolgesiz)',[]).append((t,-1))
            if w2[t]>53: ev.setdefault('asiri alimda asagi',[]).append((t,-1))
    # uyumsuzluk: wt1 pivotu (5 sol, 5 sag) onay bari = pivot+5
    r=5;pl=ph=None
    for p in range(300,N-r-5):
        seg=w1[p-r:p+r+1]
        if w1[p]==seg.min():
            lo=X[max(0,p-2):p+3,3].min()
            if pl and 5<=p-pl[0]<=60 and w1[p]>pl[1] and lo<pl[2] and pl[1]<-40: ev.setdefault('duzenli boga uyumsuzlugu',[]).append((p+r,1))
            if pl and 5<=p-pl[0]<=60 and w1[p]<pl[1] and lo>pl[2]: ev.setdefault('gizli boga uyumsuzlugu',[]).append((p+r,1))
            pl=(p,w1[p],lo)
        if w1[p]==seg.max():
            hi=X[max(0,p-2):p+3,2].max()
            if ph and 5<=p-ph[0]<=60 and w1[p]<ph[1] and hi>ph[2] and ph[1]>40: ev.setdefault('duzenli ayi uyumsuzlugu',[]).append((p+r,-1))
            if ph and 5<=p-ph[0]<=60 and w1[p]>ph[1] and hi<ph[2]: ev.setdefault('gizli ayi uyumsuzlugu',[]).append((p+r,-1))
            ph=(p,w1[p],hi)
    return {k:[x for x in (race(X,A,t,d) for t,d in v) if x is not None] for k,v in ev.items()}
if __name__=='__main__':
    T={}
    for f in sorted(x for x in os.listdir('.') if x.endswith('.npy') and 'USDT_' in x and not x.startswith('eski')):
        Y=np.load(f);tf=f.split('_')[1][:-4];L=[(tf,Y)]
        if tf=='1h': L.append(('4h',agg(Y,4)))
        for tf2,B in L:
            for k,v in olay(B).items(): T.setdefault((k,tf2),[]).extend(v); T.setdefault((k,'hepsi'),[]).extend(v)
    for k,v in sorted(T.items()):
        p=np.mean(v);n=len(v); print(f"{k[0]:28s} {k[1]:6s} %{100*p:.1f} n={n} z={(p-.5)/np.sqrt(.25/n):+.2f}")
