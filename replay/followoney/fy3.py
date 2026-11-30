# Yatay durum: yapi yonu hangi DURUMDA bilgi tasiyor? durumlar bar bar, geleceksiz. (GELISTIRME)
from fy1 import *
def durum(X,a,at,k=5):
    """D: 2 trend (son iki tepe+dip yonle uyumlu), 1 karisik, 0 ters/yatay; R: yatay kutu icinde mi"""
    c=X[:,4]; N=len(c); P=dcp(X,a,k); ev,B=motor(X,a,at,k,kural='korunan'); j=0; hs=[];ls=[]; D=np.full(N,-1); sonBos=-1; SB=np.zeros(N); e={t:(y,g) for (t,y,g,_) in ev}; ard=0; ARD=np.zeros(N,int); Q=np.full(N,np.nan)
    for t in range(N):
        while j<len(P) and P[j][0]<=t: (hs if P[j][1]=='H' else ls).append(P[j][3]); j+=1
        if t in e:
            sonBos=t; ard=ard+1 if e[t][1]=='C' else 0
        ARD[t]=ard; SB[t]=t-sonBos if sonBos>=0 else np.nan
        if len(hs)>=2 and len(ls)>=2 and B[t]!=0:
            u=np.sign(hs[-1]-hs[-2])*B[t]; l=np.sign(ls[-1]-ls[-2])*B[t]; D[t]=int(u>0)+int(l>0)
            hi=max(hs[-2:]);lo=min(ls[-2:]); Q[t]=(c[t]-lo)/(hi-lo) if hi>lo else np.nan
    return B,D,ARD,SB,Q
def satir(ad,x):
    x=x[np.isfinite(x)]
    # 24 barlik bloklarla t (bar bagimliligi)
    n=len(x)//48; m=x[:n*48].reshape(n,48).sum(1); print(f"   {ad:<34} bar {len(x):7d}  ort {1000*x.mean():+.2f}e-3 ATR/bar  t={m.mean()/m.std()*np.sqrt(n):+.1f}")
if __name__=='__main__':
    for tf in ('1h','15m'):
        G={}
        for s in('BTC','ETH','SOL','XRP'):
            X=np.load(s+'USDT_%s.npy'%tf); a=atrp(X); at=rma(tr_(X),14); B,D,ARD,SB,Q=durum(X,a,at); c=X[:,4]; r=np.r_[(c[1:]-c[:-1])/at[:-1],np.nan]*B
            r[:300]=np.nan
            for nm,m in (('hepsi',B!=0),('dow tam uyumlu',D==2),('dow karisik',D==1),('dow ters',D==0),('art arda 0 CHoCH',(ARD==0)&(B!=0)),('art arda 1 CHoCH',ARD==1),('art arda 2+ CHoCH',ARD>=2),('son kirilim <50 bar',(SB<50)&(B!=0)),('50-150',(SB>=50)&(SB<150)),('150+',SB>=150),('aralikta ucuz yari (yone gore)',((Q<.5)&(B>0))|((Q>.5)&(B<0))),('aralikta pahali yari (yone gore)',((Q>=.5)&(Q<=1)&(B>0))|((Q<=.5)&(Q>=0)&(B<0))),('aralik disi ilerde',((Q>1)&(B>0))|((Q<0)&(B<0)))): G.setdefault(nm,[]).append(np.where(m,r,np.nan)[np.where(m)[0]])
        print('==',tf)
        for nm in G: satir(nm,np.concatenate(G[nm]))
