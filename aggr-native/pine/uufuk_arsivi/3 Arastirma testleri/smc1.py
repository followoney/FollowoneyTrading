from smc import *
import datetime
G={'1s gelistirme BTC+ETH':['BTCUSDT_1h','ETHUSDT_1h'],'1s SOL+XRP':['SOLUSDT_1h','XRPUSDT_1h']}
# A) yapisal kalite
tH=tM=0; kr=atl=0; ks=[]; un=[]
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy'); H,L,c=X[:,2],X[:,3],X[:,4]; a=rma(tr_(X),100)
    P=leg_pivots(X,50)
    for j in range(1,len(P)-1):
        t,k,b,v=P[j]; b0=P[j-1][2]; b1=P[j+1][2]; tH+=1
        if k=='H': tM+= H[b0:b1+1].max()>v
        else: tM+= L[b0:b1+1].min()<v
        ks.append(abs(c[t]-v)/a[t]); un.append(b1-b)
    R=lux(X); kr+=R['kr']; atl+=R['atl']
    b=R['bi']!=0; 
print('swing sayisi',tH,'gercek uc degil %%%.1f'%(100*tM/tH),'| onayda uzaklik ATR medyan %.1f  %%10-%%90: %.1f-%.1f'%(np.median(ks),*np.percentile(ks,[10,90])))
print('ic kirilim',kr,'swing ile ayni seviye diye yok sayilan %%%.1f'%(100*atl/kr))
# ic yon yok sayildigi icin yanlis kalan bar orani: yok saymadan hesapla
for ad,fs in G.items():
    print(ad); D={}
    for f in fs:
        X=np.load(f+'.npy'); a=rma(tr_(X),14); R=lux(X)
        for (t,n,y,tag,pb) in R['ev']:
            r=yaris(X,a,t,y); D.setdefault(('swing' if n=='s' else 'ic')+' '+('CHoCH' if tag=='C' else 'BOS'),[]).append(r)
        # OB ilk dokunus
        for (t,n,y,top,bot,k) in R['obs']:
            hi,lo=max(top,bot),min(top,bot); e=min(len(X),t+500)
            w=np.nonzero(X[t+1:e,3]<=hi)[0] if y>0 else np.nonzero(X[t+1:e,2]>=lo)[0]
            if len(w): D.setdefault(('swing' if n=='s' else 'ic')+' OB dokunus',[]).append(yaris(X,a,t+1+w[0],y))
        # FVG (grafik zd) olusum + ilk dokunus
        o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; dp=np.r_[0,(c[:-1]-o[:-1])/o[:-1]]; th=np.cumsum(np.abs(dp))/np.maximum(np.arange(len(c)),1)*2
        for t in range(2,len(c)-1):
            for y,ok,hi,lo in ((1,L[t]>H[t-2] and c[t-1]>H[t-2] and dp[t]>th[t],L[t],H[t-2]),(-1,H[t]<L[t-2] and c[t-1]<L[t-2] and -dp[t]>th[t],L[t-2],H[t])):
                if ok:
                    D.setdefault('FVG olusum (yonunde)',[]).append(yaris(X,a,t,y)); e=min(len(X),t+500)
                    w=np.nonzero(L[t+1:e]<=hi)[0] if y>0 else np.nonzero(H[t+1:e]>=lo)[0]
                    if len(w): D.setdefault('FVG ilk dokunus',[]).append(yaris(X,a,t+1+w[0],y))
        # EQH/EQL
        pv=leg_pivots(X,3); a200=R['a200']; last={'H':None,'L':None}
        for (t,k,b,v) in pv:
            if last[k] is not None and abs(last[k]-v)<.1*a200[t]: D.setdefault('EQH/EQL sonrasi ters yon',[]).append(yaris(X,a,t,-1 if k=='H' else 1))
            last[k]=v
    for k in sorted(D): yaz(k,D[k])
