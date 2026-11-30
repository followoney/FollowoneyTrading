from dcs import *
rng=np.random.default_rng(21); I=[];S=[];F=[]
for s in ('BTC','ETH','SOL','XRP'):
    for _ in range(2):
        X=mirror(np.load(s+'USDT_1h.npy'),rng); a=atrp(X); at=rma(tr_(X),14); H,L,c=X[:,2],X[:,3],X[:,4]; N=len(c)
        P=dcp(X,a,2); e2,_,_=yapi(X,P,False); I+=[yaris(X,at,t,y) for (t,y,_,_) in e2]
        for (t,tip,hb,v,w,_,_) in P:
            e=min(N,t+1500); z=np.nonzero(H[t+1:e]>w)[0] if tip=='H' else np.nonzero(L[t+1:e]<w)[0]
            if len(z):
                j=t+1+z[0]
                if (c[j]<w) if tip=='H' else (c[j]>w): S.append(yaris(X,at,j,-1 if tip=='H' else 1))
yaz('VEKIL ic kirilim',I); yaz('VEKIL supurme tersi',S)
