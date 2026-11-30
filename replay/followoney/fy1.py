# Followoney yapi: kural varyantlari. GELISTIRME = BTC ETH SOL XRP (1s + 15dk). SINAV (6 yeni coin + eski 5 coin) bu betikte YOK.
from dcs import *
import sys
def motor(X,a,at,k,kural='son',pay=0.0,iki=False,bas=200):
    """kural: son = son onayli uc; korunan = kirilimi doguran uc (SMC), BOS = son kirilimdan sonraki en uc tepe
    pay: kirilim payi (ATR14); iki: art arda iki kapanis. donen: ev[(t,yon,tag)], B"""
    c=X[:,4]; N=len(c); yon=0; tepe=dip=c[bas]; ust=alt=None; uK=aK=True; kU=kA=None; tr=0; ev=[]; B=np.zeros(N,int); sU=sA=0
    enU=enA=None  # son kirilimdan sonra onaylanan en uc tepe/dip
    sonDip=sonTepe=None
    for i in range(bas+1,N):
        e=min(max(k*a[i],1e-4),.6); p=c[i]
        if yon>=0 and p>tepe: tepe=p
        if yon<=0 and p<dip: dip=p
        if yon>=0 and p<=tepe*np.exp(-e): yon=-1; ust=tepe; uK=False; sonTepe=tepe; enU=tepe if enU is None else max(enU,tepe); dip=p
        elif yon<=0 and p>=dip*np.exp(e): yon=1; alt=dip; aK=False; sonDip=dip; enA=dip if enA is None else min(enA,dip); tepe=p
        b=pay*at[i] if at[i]==at[i] else 0
        if kural=='son': lu=None if uK else ust; la=None if aK else alt
        else:
            if tr>0: lu=enU; la=kA
            elif tr<0: lu=kU; la=enA
            else: lu=None if uK else ust; la=None if aK else alt
        gu=lu is not None and p>lu+b; ga=la is not None and p<la-b
        sU=sU+1 if gu else 0; sA=sA+1 if ga else 0
        if iki: gu=gu and sU>=2; ga=ga and sA>=2
        if gu or ga:
            y=1 if gu else -1; ev.append((i,y,'C' if tr==-y else 'B',lu if gu else la)); tr=y
            if gu: uK=True; kA=sonDip if sonDip is not None else p; enU=None
            else: aK=True; kU=sonTepe if sonTepe is not None else p; enA=None
            if gu: enA=None
            else: enU=None
            sU=sA=0
        B[i]=tr
    return ev,B
def ozet(ad,Xs,A,AT,k,**kw):
    Bc=[];Pz=[];fl=0;n=0;wh=0;wt=0
    for X,a,at in zip(Xs,A,AT):
        ev,B=motor(X,a,at,k,**kw); Bc.append(bacak(X,B,a,8)); Pz.append(poz(X,B)); fl+=len(Bc[-1]); n+=len(X)
        # fake: CHoCH'tan sonra yon 1 esik (k ATR) ilerlemeden geri donen bacak
        c=np.log(X[:,4]); ch=np.nonzero(np.diff(B))[0]+1
        for j in range(len(ch)-1):
            s,e=ch[j],ch[j+1]
            if B[s]==0: continue
            mfe=((c[s:e]-c[s])*B[s]).max(); wt+=1; wh+=mfe<a[s]*k
    r=np.concatenate(Bc); s,d,e=sharpe(Pz)
    print(f"{ad:<34} bacak {r.mean():+.3f} t={r.mean()/r.std()*np.sqrt(len(r)):+.1f} n={len(r)} arti {sum(x.mean()>0 for x in Bc)}/{len(Bc)} kazanan %{100*(r>0).mean():.0f} | sahte %{100*wh/wt:.0f} | 1000 barda donus {1000*fl/n:.1f} | al/nakit S {s:.2f} dusus %{100*d:.0f}",flush=True)
if __name__=='__main__':
    for tf in ('1h','15m'):
        Xs=[np.load(s+'USDT_%s.npy'%tf) for s in('BTC','ETH','SOL','XRP')]; A=[atrp(X) for X in Xs]; AT=[rma(tr_(X),14) for X in Xs]
        print('== GELISTIRME',tf,[len(x) for x in Xs])
        for k in (5,8):
            for kw in ({}, {'kural':'korunan'}, {'pay':.25},{'pay':.5},{'iki':True},{'kural':'korunan','pay':.25},{'kural':'korunan','iki':True}):
                ozet('k%d %s'%(k,' '.join('%s=%s'%z for z in kw.items()) or 'temel (Yapi Pro)'),Xs,A,AT,k,**kw)
