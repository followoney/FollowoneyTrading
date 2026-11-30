from dcs import *
import os
G={'1s 4 coin 21-26':[s+'USDT_1h' for s in('BTC','ETH','SOL','XRP')],'1s 6 yeni coin 21-26':[f[:-4] for f in sorted(os.listdir('.')) if f.startswith('y_') and f.endswith('.npy')],'1s eski 18-20':['eski_%sUSDT_1h'%s for s in('BTC','ETH','BNB','LTC','ADA')],'15dk 4 coin':[s+'USDT_15m' for s in('BTC','ETH','SOL','XRP')]}
for ad,fs in G.items():
    print('==',ad,flush=True); D={};BC=[];BL=[]
    for f in fs:
        X=np.load(f+'.npy'); a=atrp(X); at=rma(tr_(X),14); o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; N=len(c)
        P5=dcp(X,a,5); ev,B,Y=yapi(X,P5,False); P2=dcp(X,a,2); e2,B2,Y2=yapi(X,P2,False)
        BC.append(bacak(X,B,a,5)); 
        ek=lambda nm,t,y: D.setdefault(nm,[]).append(yaris(X,at,t,y))
        for (t,y,tag,pb) in ev: ek('ana '+('BOS' if tag=='B' else 'CHoCH'),t,y)
        for (t,y,tag,pb) in e2: ek('ic kirilim',t,y); ek('ic kirilim ana yonunde' if B[t]==y else 'ic kirilim ana tersine',t,y)
        for PP,ee in ((P5,ev),(P2,e2)):
            q={'L':None,'H':None};it=iter(PP);pi=0
            for (t,y,tag,pb) in ee:
                while pi<len(PP) and PP[pi][0]<=t: q[PP[pi][1]]=PP[pi]; pi+=1
                z=q['L' if y>0 else 'H']
                if z is None: continue
                b=z[6]; j=b
                while j>b-10 and j>1 and not ((c[j]<o[j]) if y>0 else (c[j]>o[j])): j-=1
                hi,lo=H[j],L[j]; e=min(N,t+1500); w=np.nonzero(L[t+1:e]<=hi)[0] if y>0 else np.nonzero(H[t+1:e]>=lo)[0]
                if len(w): ek('OB dokunus',t+1+w[0],y)
        for (t,tip,hb,v,w,_,_) in P2:
            e=min(N,t+1500)
            z=np.nonzero(H[t+1:e]>w)[0] if tip=='H' else np.nonzero(L[t+1:e]<w)[0]
            if len(z):
                j=t+1+z[0]; y=-1 if tip=='H' else 1
                if (c[j]<w) if tip=='H' else (c[j]>w): ek('supurme tersi',j,y)
        dp=np.r_[0,(c[:-1]-o[:-1])]
        for t in range(202,N-1):
            for y,ok,hi,lo in ((1,L[t]>H[t-2] and dp[t]>.5*at[t],L[t],H[t-2]),(-1,H[t]<L[t-2] and -dp[t]>.5*at[t],L[t-2],H[t])):
                if ok and hi-lo>.25*at[t]:
                    e=min(N,t+1500); w=np.nonzero(L[t+1:e]<=hi)[0] if y>0 else np.nonzero(H[t+1:e]>=lo)[0]
                    if len(w): ek('FVG dokunus',t+1+w[0],y)
    for k in sorted(D): yaz(k,D[k])
    r=np.concatenate(BC); print(f"  ana yapi yonu bacak {r.mean():+.2f} t={r.mean()/r.std()*np.sqrt(len(r)):+.1f} n={len(r)} arti {sum(x.mean()>0 for x in BC)}/{len(BC)} kazanan %{100*(r>0).mean():.0f}")
