# Zigzagson: (1) ozgun sinyal gercekten yeniden cizmiyor mu, (2) bacak getirisi sanstan farkli mi (martingal tabani = 0)
import numpy as np
def zig(c,p):
    """Matriks/MetaStock Zig(C,p,%): butun veriyi bilerek donusleri bulur, aralar dogrusal"""
    N=len(c); piv=[]; d=0; hi=lo=0
    for i in range(1,N):
        if d>=0 and c[i]>c[hi]: hi=i
        if d<=0 and c[i]<c[lo]: lo=i
        if d>=0 and c[i]<=c[hi]*(1-p/100): piv.append(hi); d=-1; lo=i
        elif d<=0 and c[i]>=c[lo]*(1+p/100): piv.append(lo); d=1; hi=i
    last=hi if d>0 else lo
    P=sorted(set(([0]+piv+[last,N-1])))
    return np.interp(np.arange(N),P,c[P])
def zigzagson(c,p):
    Z=zig(c,p); N=len(c); last=np.full(N,np.nan); L=np.nan
    for t in range(2,N):
        if (Z[t]>Z[t-1] and Z[t-1]<Z[t-2]) or (Z[t]<Z[t-1] and Z[t-1]>Z[t-2]): L=Z[t-1]
        last[t]=L
    pc=100*(c-last)/last
    b=np.zeros(N,bool); s=np.zeros(N,bool)
    b[1:]=(pc[1:]>p)&(pc[:-1]<=p); s[1:]=(pc[1:]<-p)&(pc[:-1]>=-p)
    return b,s
def dc(c,h,l,th):
    """yonlu degisim: th oran dizisi (her bar). dondurur: (onay bari, yon, tepe/dip bari)"""
    ev=[]; d=0; hi=lo=0
    for i in range(1,len(c)):
        if d>=0 and c[i]>c[hi]: hi=i
        if d<=0 and c[i]<c[lo]: lo=i
        if d>=0 and c[i]<=c[hi]*(1-th[i]): ev.append((i,-1,hi)); d=-1; lo=i
        elif d<=0 and c[i]>=c[lo]*(1+th[i]): ev.append((i,1,lo)); d=1; hi=i
    return ev
if __name__=='__main__':
    X=np.load('BTCUSDT_1h.npy')[-2500:]; c=X[:,4]; p=1.5
    # canli sinyal: her barda o ana kadarki veriyle hesapla
    live=[]
    for t in range(60,len(c)):
        b,s=zigzagson(c[:t+1],p)
        if b[-1]: live.append((t,1))
        if s[-1]: live.append((t,-1))
    b,s=zigzagson(c,p); hist=sorted([(t,1) for t in np.where(b)[0] if t>=60]+[(t,-1) for t in np.where(s)[0] if t>=60])
    A,B=set(live),set(hist); print('canli',len(A),'gecmis',len(B),'ortak',len(A&B),'| gecmiste olup canlida olmayan',len(B-A),'canlida olup silinen',len(A-B))
    D=dc(c,X[:,2],X[:,3],np.full(len(c),p/100)); Dk=set((i,d) for i,d,_ in D if i>=60); print('yonlu degisim',len(Dk),'gecmis sinyallerle ortak',len(Dk&B),'ayni bacakta tekrar eden',len(B)-len(B&Dk))
