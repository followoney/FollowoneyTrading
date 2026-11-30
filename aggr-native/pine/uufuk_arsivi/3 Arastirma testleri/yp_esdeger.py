# Pine motorunun (artimli) birebir Python'u; dcs.py ile karsilastir + onek (repaint) sinavi
from dcs import *
def pine(X,a,k,bas=200):
    o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; yon=0; tepe=dip=c[bas]; tB=dB=bas; tF=H[bas];tFB=bas;dF=L[bas];dFB=bas
    ust=alt=None;uK=aK=True;yapi=0;ev=[];pv=[]
    for i in range(bas+1,len(c)):
        e=min(max(k*a[i],1e-4),.6)
        if H[i]>tF: tF,tFB=H[i],i
        if L[i]<dF: dF,dFB=L[i],i
        if yon>=0 and c[i]>tepe: tepe,tB=c[i],i; dF,dFB=L[i],i
        if yon<=0 and c[i]<dip: dip,dB=c[i],i; tF,tFB=H[i],i
        if yon>=0 and c[i]<=tepe*np.exp(-e):
            yon=-1;ust=tepe;uB=tB;uK=False;pv.append((i,'H',tB,tepe,tF,tFB)); dip,dB=c[i],i; tF,tFB=H[i],i
        elif yon<=0 and c[i]>=dip*np.exp(e):
            yon=1;alt=dip;aB=dB;aK=False;pv.append((i,'L',dB,dip,dF,dFB)); tepe,tB=c[i],i; dF,dFB=L[i],i
        kir=0
        if ust is not None and not uK and c[i]>ust: uK=True;kir=1;b=uB
        elif alt is not None and not aK and c[i]<alt: aK=True;kir=-1;b=aB
        if kir: ev.append((i,kir,'C' if yapi==-kir else 'B',b)); yapi=kir
    return pv,ev
fark=0;top=0
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy')[:20000]; a=atrp(X)
    for k in (2,5,8):
        pv,ev=pine(X,a,k); P=dcp(X,a,k); E,B,Y=yapi(X,P,False)
        A=[(p[0],p[1],p[2],p[3]) for p in pv]; Bp=[(p[0],p[1],p[2],p[3]) for p in P]
        w=sum(abs(x[4]-y[4])>1e-12 for x,y in zip(pv[2:],P[2:])); top+=len(A); fark+=(A!=Bp)+(ev!=E); print(s,k,'uc',len(A),A==Bp,'fitil farki',w,'kirilim',len(ev),ev==E)
        for T in (9000,15001):
            pv2,ev2=pine(X[:T],a[:T],k); assert pv2==[p for p in pv if p[0]<T] and ev2==[q for q in ev if q[0]<T]
print('onek sinavi gecti, fark',fark)
