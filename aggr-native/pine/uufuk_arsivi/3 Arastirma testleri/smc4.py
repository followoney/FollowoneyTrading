# Bolgeler: OB / FVG / EQH / likidite supurme, YAPI YONU ile suzulunce (BTC+ETH gelistirme, SOL+XRP ayri, eski ayri)
from dcs import *
G={'GEL BTC+ETH':['BTCUSDT_1h','ETHUSDT_1h'],'SOL+XRP':['SOLUSDT_1h','XRPUSDT_1h'],'eski 18-20':['eski_%sUSDT_1h'%s for s in('BTC','ETH','BNB','LTC','ADA')]}
for ad,fs in G.items():
    print('==',ad); D={}
    for f in fs:
        X=np.load(f+'.npy'); a=atrp(X); at=rma(tr_(X),14); o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; N=len(c)
        P5=dcp(X,a,5); ev,B,Y=yapi(X,P5,False); P3=dcp(X,a,3); e3,B3,Y3=yapi(X,P3,False)
        def ek(nm,t,y):
            r=yaris(X,at,t,y); D.setdefault(nm,[]).append(r)
            D.setdefault(nm+(' | yon uyumlu' if B[t]==y else ' | yon ters'),[]).append(r)
        # FVG
        dp=np.r_[0,(c[:-1]-o[:-1])]; 
        for t in range(202,N-1):
            for y,ok,hi,lo in ((1,L[t]>H[t-2] and dp[t]>.5*at[t],L[t],H[t-2]),(-1,H[t]<L[t-2] and -dp[t]>.5*at[t],L[t-2],H[t])):
                if ok and hi-lo>.25*at[t]:
                    e=min(N,t+500); w=np.nonzero(L[t+1:e]<=hi)[0] if y>0 else np.nonzero(H[t+1:e]>=lo)[0]
                    if len(w): ek('FVG dokunus',t+1+w[0],y)
        # OB: DC3 kirilimini yapan bacagin kok mumu (son ters mum)
        for (t,y,tag,pb) in e3:
            # bacagin baslangic ucu
            q=[p for p in P3 if p[0]<=t and p[1]==('L' if y>0 else 'H')]
            if not q: continue
            b=q[-1][6]; j=b
            while j>b-10 and j>1 and not ((c[j]<o[j]) if y>0 else (c[j]>o[j])): j-=1
            hi,lo=H[j],L[j]; e=min(N,t+500); w=np.nonzero(L[t+1:e]<=hi)[0] if y>0 else np.nonzero(H[t+1:e]>=lo)[0]
            if len(w): ek('OB (kok mum) dokunus',t+1+w[0],y)
        # Likidite supurme: DC3 tepe/dibinin fitille asilip kapanisin geri donmesi
        for k in range(1,len(P3)):
            (t,tip,hb,v,w,_,_)=P3[k]; e=min(N,t+500)
            if tip=='H':
                z=np.nonzero(H[t+1:e]>w)[0]
                if len(z):
                    j=t+1+z[0]; 
                    if c[j]<w: ek('Supurme (ters yon)',j,-1)
                    else: ek('Kirilim (devam)',j,1)
            else:
                z=np.nonzero(L[t+1:e]<w)[0]
                if len(z):
                    j=t+1+z[0]
                    if c[j]>w: ek('Supurme (ters yon)',j,1)
                    else: ek('Kirilim (devam)',j,-1)
        # Indirim/prim: yapi yonu yukariyken araligin alt ucte birine ilk inis
        hi=lo=None; ic=True
        D5={p[0]:p for p in P5}
        for t in range(N):
            p=D5.get(t)
            if p:
                if p[1]=='H': hi=p[3]
                else: lo=p[3]
                ic=True
            if hi and lo and hi>lo and ic and B[t]!=0:
                q=(c[t]-lo)/(hi-lo)
                if B[t]>0 and 0<q<.38: ek('Indirimde yapi yonunde',t,1); ic=False
                elif B[t]<0 and .62<q<1: ek('Indirimde yapi yonunde',t,-1); ic=False
    for k in sorted(D): yaz(k,D[k])
