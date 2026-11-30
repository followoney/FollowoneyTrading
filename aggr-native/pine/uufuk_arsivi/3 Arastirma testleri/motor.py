# ÖN KAYIT (24.11.2026): geliştirme = BTC 1s 2021–2023; sınav = BTC 2024–26, ETH, SOL, XRP 1s (hepsi), 15dk, 1g.
# Ölçüler: (1) kilit sonrası ömür, (2) ilk dokunuş → orta çizgi yarışı, (3) kırılım → ±0.5 genişlik yarışı.
# Karşılaştırma: aynı serinin her mumunu %50 olasılıkla ters çeviren vekil seri (oynaklık kümelenmesi korunur, yön bilgisi silinir).
import numpy as np
MU=lambda L:-0.16138+6.6804/L+29.2655/L**2
SD=lambda L:0.56097-9.7924/L+38.807/L**2
ZQ=np.array([-2.44,-2.307,-2.107,-1.92,-1.793,-1.688,-1.506,-1.346,-1.193,-0.866,-0.354]); PQ=np.array([.01,.02,.05,.1,.15,.2,.3,.4,.5,.7,.9])
def conf(z): return 100*(1-np.interp(z,ZQ,PQ,left=.005,right=.95))
def ladder(a=40,b=400,n=14):
    r=(b/a)**(1/(n-1)); return np.array(sorted({int(round(a*r**k)) for k in range(n)}))
def scan(y,LAD,q=4):
    """her bar için: en iyi z, L, eğim, kesişim(son nokta)  — O(1) önek toplamları"""
    N=len(y); i=np.arange(N); y0=y-y[0]
    c1=np.cumsum(y0); c2=np.cumsum(i*y0); c3=np.cumsum(y0*y0)
    d=np.zeros(N); d[q:]=y0[q:]-y0[:-q]; e1=np.cumsum(d); e2=np.cumsum(d*d)
    bz=np.full(N,np.inf); bL=np.zeros(N,int); bb=np.zeros(N); ba=np.zeros(N); bR=np.zeros(N)
    at=lambda c,k: np.where(k>=0,c[np.maximum(k,0)],0.0)
    for L in LAD:
        s=i-L+1; ok=s>=q
        Sy=c1-at(c1,s-1); Sxy=(c2-at(c2,s-1))-s*Sy; Syy=c3-at(c3,s-1)
        xm=(L-1)/2; sxx=L*(L*L-1)/12; b=(Sxy-xm*Sy)/sxx; sst=Syy-Sy*Sy/L; sse=np.maximum(sst-b*b*sxx,1e-18)
        m=L-q; D1=(e1-at(e1,s+q-1))/m; D2=(e2-at(e2,s+q-1))/m; s2=np.maximum((D2-D1*D1)/q,1e-18)
        z=(np.log(sse/L/(s2*L/15))-MU(L))/SD(L); z=np.where(ok,z,np.inf)
        up=z<bz; bz[up]=z[up]; bL[up]=L; bb[up]=b[up]; ba[up]=(Sy/L+b*xm)[up]+y[0]; bR[up]=(1-sse/np.maximum(sst,1e-18))[up]
    return bz,bL,bb,ba,bR   # ba = regresyonun son bardaki değeri
def mirror(o,h,l,c,rng):
    lo,lh,ll,lc=np.log(o),np.log(h),np.log(l),np.log(c)
    pc=np.r_[lo[0],lc[:-1]]; s=np.where(rng.random(len(c))<.5,-1.0,1.0)
    dc=(lc-pc)*s; do=(lo-pc)*s; dh=np.where(s>0,lh-pc,-(ll-pc)); dl=np.where(s>0,ll-pc,-(lh-pc))
    C=lo[0]+np.cumsum(dc); P=np.r_[lo[0],C[:-1]]
    return np.exp(P+do),np.exp(P+dh),np.exp(P+dl),np.exp(C)
def run(o,h,l,c,LAD=ladder(),n=5,cmin=90,qt=.975,buf=.10,tmin=2,maxage=1.0,band=.12,horizon=None):
    y=np.log(c); H=np.log(h); Lw=np.log(l); N=len(y)
    bz,bL,bb,ba,bR=scan(y,LAD)
    out=[]; t=LAD[-1]+10; last=-1
    cf=conf(bz)
    while t<N-2:
        e=t-n
        if cf[e]<cmin or bL[e]==0: t+=1; continue
        L=bL[e]; s=e-L+1; b=bb[e]; a=ba[e]            # çizgi(k)=a+b*(k-e)
        k=np.arange(s,e+1); ln=a+b*(k-e); rh=H[s:e+1]-ln; rl=Lw[s:e+1]-ln
        U=np.quantile(rh,qt); D=np.quantile(rl,1-qt); W=U-D
        kk=np.arange(e+1,t+1); ll=a+b*(kk-e)
        if np.any(y[kk]>ll+U+buf*W) or np.any(y[kk]<ll+D-buf*W): t+=1; continue
        # dokunuş sayımı (histerezisli)
        def touch(r,lev,sgn):
            cnt=0; armed=True
            for v in r:
                if sgn*(v-lev)>=-band*W:
                    if armed: cnt+=1; armed=False
                elif sgn*(v-lev)<-.40*W: armed=True
            return cnt
        tu=touch(rh,U,1); td=touch(rl,D,-1)
        if tu<tmin or td<tmin: t+=1; continue
        # kilit
        end=min(N-1,t+int(maxage*L)); brk=0; j=t+1; first=None; res=None
        while j<=end:
            m=a+b*(j-e)
            if y[j]>m+U+buf*W: brk=1; break
            if y[j]<m+D-buf*W: brk=-1; break
            if first is None:
                if H[j]>=m+U: first=1; fj=j
                elif Lw[j]<=m+D: first=-1; fj=j
            elif res is None and j>fj:
                mid=m+(U+D)/2
                if first==1 and Lw[j]<=mid: res=1
                if first==-1 and H[j]>=mid: res=1
            j+=1
        if first is not None and res is None and brk!=0: res=0 if brk==first else 1 if True else 0
        # kırılım yarışı
        fr=None
        if brk!=0:
            m=a+b*(j-e); ref=y[j]; tgt=.5*W
            g=j+1
            while g<min(N,j+3*L):
                up=H[g]-ref>=tgt; dn=ref-Lw[g]>=tgt
                if up and dn: fr=None; break
                if up or dn: fr=1 if (up and brk==1) or (dn and brk==-1) else 0; break
                g+=1
        out.append((t,L,cf[e],b*L/W,W,j-t,brk,first if first else 0,-1 if res is None else res,-1 if fr is None else fr,bR[e]))
        t=j+1 if brk else j+1
    return np.array(out)
def rapor(O,ad):
    if len(O)==0: return f'{ad}: kanal yok'
    r=O[O[:,8]>=0]; f=O[O[:,9]>=0]
    return f"{ad}: kanal {len(O)} ort L {O[:,1].mean():.0f} ömür/L {np.mean(O[:,5]/O[:,1]):.2f} kırılmadan biten %{100*np.mean(O[:,6]==0):.0f} | dokunuş→orta %{100*r[:,8].mean():.1f} (n={len(r)}) | kırılım devam %{100*f[:,9].mean():.1f} (n={len(f)})"
if __name__=='__main__':
    X=np.load('BTCUSDT_1h.npy'); X=X[X[:,0]<1704067200]
    o,h,l,c=X[:,1],X[:,2],X[:,3],X[:,4]
    rng=np.random.default_rng(5)
    for cm in (0,50,80,90,95,98):
        print('cmin',cm,rapor(run(o,h,l,c,cmin=cm),'GERÇEK'))
        S=[run(*mirror(o,h,l,c,rng),cmin=cm) for _ in range(6)]
        print('        ',rapor(np.concatenate([s for s in S if len(s)]),'VEKİLx6'))
