# Yonlu degisim (DC) tabanli yapi motoru
from smc import *
def dcp(X,a,k,bas=200):
    """kapanis tabanli DC; uc seviyesi kapanis ve fitil ayri. donen: liste (t, 'H'/'L', ucbar, kapanis ucu, fitil ucu, esik)"""
    H,L,c=X[:,2],X[:,3],X[:,4]; out=[]; d=0; hi=lo=c[bas]; hb=lb=bas; b0=bas
    for i in range(bas+1,len(c)):
        t=min(max(a[i]*k,1e-4),.6)
        if d>=0 and c[i]>hi: hi=c[i];hb=i
        if d<=0 and c[i]<lo: lo=c[i];lb=i
        if d>=0 and c[i]<=hi*np.exp(-t):
            seg=H[b0:i+1]; w=seg.max(); wb=b0+int(seg.argmax()); out.append((i,'H',hb,hi,w,t,wb)); d=-1;lo=c[i];lb=i;b0=hb
        elif d<=0 and c[i]>=lo*np.exp(t):
            seg=L[b0:i+1]; w=seg.min(); wb=b0+int(seg.argmin()); out.append((i,'L',lb,lo,w,t,wb)); d=1;hi=c[i];hb=i;b0=lb
    return out
def yapi(X,P,fitil=True):
    """P pivot olaylari (t,tip,bar,..); kapanis kirilimi -> BOS/CHoCH. donen ev, bias dizisi, dc yon dizisi"""
    c=X[:,4]; N=len(c); D={p[0]:p for p in P}; hi=lo=None; hc=lc=True; bias=0; ev=[]; B=np.zeros(N,int); Y=np.zeros(N,int); y=0
    for t in range(N):
        p=D.get(t)
        if p:
            v=p[4] if fitil else p[3]
            if p[1]=='H': hi=v;hc=False;hb=p[2];y=-1
            else: lo=v;lc=False;lb=p[2];y=1
        if hi is not None and not hc and c[t]>hi: hc=True; ev.append((t,1,'C' if bias<0 else 'B',hb)); bias=1
        if lo is not None and not lc and c[t]<lo: lc=True; ev.append((t,-1,'C' if bias>0 else 'B',lb)); bias=-1
        B[t]=bias; Y[t]=y
    return ev,B,Y
def bacak(X,B,a,k):  # yon dizisinin bacak getirisi, esik biriminde, 10bp maliyet
    c=np.log(X[:,4]); ch=np.nonzero(np.diff(B))[0]+1; r=[]
    for j in range(len(ch)-1):
        s,e=ch[j],ch[j+1]
        if B[s]!=0: r.append(((c[e]-c[s])*B[s]-.001)/(a[s]*k))
    return np.array(r)
def sharpe(cols):
    ks=sorted(set().union(*[set(c) for c in cols])); v=np.array([np.mean([c[t] for c in cols if t in c]) for t in ks]); e=np.cumsum(np.log1p(np.maximum(v,-.99)))
    return v.mean()/v.std()*np.sqrt(8760),1-np.exp(-(np.maximum.accumulate(e)-e).max()),e[-1]
def poz(X,B,uzun=True):
    p=np.maximum(B,0) if uzun else B; r=np.r_[0,X[1:,4]/X[:-1,4]-1]; q=np.r_[0,p[:-1]]; return dict(zip(X[:,0],q*r-.0005*np.abs(np.diff(np.r_[0,q]))))
