# Yapi motorlarinin saglamligi (borsa farki kadar gurultu), gecikme, fazla swing
from dcs import *
rng=np.random.default_rng(11)
def swset(P,tol=0): return P
def uyum(A,B): m=(A!=0)&(B!=0); return 100*(A[m]==B[m]).mean()
for nm in ('LUX swing','LUX ic','DC5','DC8'):
    U=[];K=[];GEC=[];ADET=[];BOY=[]
    for s in ('BTC','ETH','SOL','XRP'):
        X=np.load(s+'USDT_1h.npy')[:26000]; a=atrp(X)
        def bias(Z):
            if nm.startswith('LUX'):
                R=lux(Z,ob=False); return (R['bs'] if 'swing' in nm else R['bi']), R['ev']
            P=dcp(Z,atrp(Z),int(nm[2])); e,B,Y=yapi(Z,P,False); return B,e
        B0,e0=bias(X)
        if nm.startswith('LUX'): pv=leg_pivots(X,50 if 'swing' in nm else 5); F=lambda p:(p[0],p[2],p[3])
        else: pv=dcp(X,a,int(nm[2])); F=lambda p:(p[0],p[2],p[3])
        for j in range(1,len(pv)):
            t,b,v=F(pv[j]); t0,b0,v0=F(pv[j-1]); GEC.append(t-b); BOY.append(abs(np.log(v/v0))/a[t])
        ADET.append(len(pv))
        for rr in range(3):
            Z=X.copy(); g=1+rng.normal(0,.0004,(len(X),3)); Z[:,4]*=g[:,0]; Z[:,2]=np.maximum(X[:,2]*g[:,1],np.maximum(Z[:,4],Z[:,1])); Z[:,3]=np.minimum(X[:,3]*g[:,2],np.minimum(Z[:,4],Z[:,1]))
            B1,e1=bias(Z); U.append(uyum(B0[500:],B1[500:]))
            s1=set((t,y) for (t,*r) in e1 for y in [r[1] if nm.startswith('LUX') else r[0]]); 
            q=[(t,(r[1] if nm.startswith('LUX') else r[0])) for (t,*r) in e0 if (not nm.startswith('LUX') or r[0]==('s' if 'swing' in nm else 'i'))]
            K.append(100*np.mean([any((t+d,y) in s1 for d in (-1,0,1)) for t,y in q]))
    print(f"{nm:<10} yon uyumu %{np.mean(U):.1f} kirilim tekrar bulunma %{np.mean(K):.1f} | swing {np.mean(ADET):.0f} gecikme medyan {np.median(GEC):.0f} (10-90: {np.percentile(GEC,10):.0f}-{np.percentile(GEC,90):.0f}) | swing boyu ATR medyan {np.median(BOY):.1f} en kucuk %5 {np.percentile(BOY,5):.1f}")
