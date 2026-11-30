# Guclu/zayif uc: mesafeye gore sans payi (kumarbazin iflasi) ile gercek oran
from dcs import *
G={'GEL BTC+ETH':['BTCUSDT_1h','ETHUSDT_1h'],'SOL+XRP':['SOLUSDT_1h','XRPUSDT_1h'],'eski 18-20':['eski_%sUSDT_1h'%s for s in('BTC','ETH','BNB','LTC','ADA')],'VEKIL':['BTCUSDT_1h','ETHUSDT_1h','SOLUSDT_1h','XRPUSDT_1h']}
rng=np.random.default_rng(5)
def ol(X,P,B,ucidx):
    H,L,c=X[:,2],X[:,3],np.log(X[:,4]); lH,lL=np.log(H),np.log(L); hi=lo=None; out=[]
    for p in P:
        t=p[0]
        if p[1]=='H': hi=np.log(p[ucidx])
        else: lo=np.log(p[ucidx])
        if hi is None or lo is None or B[t]==0 or not (lo<c[t]<hi): continue
        e=min(len(c),t+3000); u=np.nonzero(lH[t+1:e]>=hi)[0]; d=np.nonzero(lL[t+1:e]<=lo)[0]; iu=u[0] if len(u) else 10**9; idd=d[0] if len(d) else 10**9
        if iu==idd: continue
        q=(c[t]-lo)/(hi-lo); up=iu<idd
        out.append((q if B[t]>0 else 1-q, up if B[t]>0 else not up, 1 if p[1]=='L' else -1, B[t]))
    return np.array(out,float)
for ad,fs in G.items():
    print('==',ad)
    for nm in ('LUX swing','LUX ic','DC3','DC5','DC8'):
        O=[]
        for f in fs:
            X=np.load(f+'.npy')
            if ad=='VEKIL': X=mirror(X,rng)
            if nm.startswith('LUX'):
                R=lux(X,ob=False); P=[(t,k,b,v) for t,k,b,v in leg_pivots(X,50 if 'swing' in nm else 5)]; B=R['bs'] if 'swing' in nm else R['bi']; u=3
            else:
                P=dcp(X,atrp(X),int(nm[2])); ev,B,Y=yapi(X,P,False); u=4
            O.append(ol(X,P,B,u))
        O=np.concatenate(O)
        for et,m in (('hepsi',O[:,0]>-1),('geri cekilme bitti (yonde donus)',O[:,2]==O[:,3]),('karsi bacak basladi',O[:,2]!=O[:,3])):
            q=O[m]; f=q[:,1]-q[:,0]; print(f"  {nm:<10}{et:<34} sans %{100*q[:,0].mean():.1f} gercek %{100*q[:,1].mean():.1f} fark {100*f.mean():+.1f} z={f.mean()/f.std()*np.sqrt(len(f)):+.1f} n={len(q)}")
