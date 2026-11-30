from dcs import *
G={'GEL 1s BTC+ETH 21-26':['BTCUSDT_1h','ETHUSDT_1h'],'1s SOL+XRP 21-26':['SOLUSDT_1h','XRPUSDT_1h'],'1s eski 5 coin 18-20':['eski_%sUSDT_1h'%s for s in('BTC','ETH','BNB','LTC','ADA')]}
import sys
for ad,fs in G.items():
    print('==',ad); D={}; Bac={}; Pz={}
    for f in fs:
        X=np.load(f+'.npy'); a=atrp(X); at=rma(tr_(X),14)
        R=lux(X,ob=False)
        for (t,n,y,tag,pb) in R['ev']: D.setdefault('LUX '+('swing' if n=='s' else 'ic')+' '+tag,[]).append(yaris(X,at,t,y))
        for nm,B in (('LUX swing yon',R['bs']),('LUX ic yon',R['bi'])):
            Bac.setdefault(nm,[]).append(bacak(X,B,a,8)); Pz.setdefault(nm,[]).append(poz(X,B))
        for k in (3,5,8):
            P=dcp(X,a,k)
            for ft in (True,False):
                ev,B,Y=yapi(X,P,ft); nm='DC%d %s'%(k,'fitil' if ft else 'kapan')
                for (t,y,tag,pb) in ev: D.setdefault(nm+' '+tag,[]).append(yaris(X,at,t,y))
                Bac.setdefault(nm+' yapi yon',[]).append(bacak(X,B,a,8)); Pz.setdefault(nm+' yapi yon',[]).append(poz(X,B))
            Bac.setdefault('DC%d bacak yon'%k,[]).append(bacak(X,Y,a,8)); Pz.setdefault('DC%d bacak yon'%k,[]).append(poz(X,Y))
        Pz.setdefault('al-tut',[]).append(poz(X,np.ones(len(X))))
    for k in sorted(D): yaz(k,D[k])
    for k,v in Bac.items():
        r=np.concatenate(v); s,d,e=sharpe(Pz[k]); print(f"  {k:<26} bacak {r.mean():+.3f} (t={r.mean()/r.std()*np.sqrt(len(r)):+.1f}, n={len(r)}) | al/nakit Sharpe {s:.2f} dusus %{100*d:.0f}")
    s,d,e=sharpe(Pz['al-tut']); print('  al-tut Sharpe %.2f dusus %%%.0f'%(s,100*d))
