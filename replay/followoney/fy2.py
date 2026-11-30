# Kirilim kalitesi + yatay durum: hangi ozellik kirilimin devamini ayirt ediyor? (GELISTIRME verisi; SINAV ayri)
from fy1 import *
def yaris2(X,at,t,yon,k,ufuk=400): return yaris(X,at,t,yon,k,ufuk)
def ozellik(X,a,at,ev,B5,P,k):
    """her kirilim icin: govde(ATR), kapanis konumu, rvol, hiz (bacak ATR/bar), uzaklik (kapanis-seviye ATR), dow uyumu, donus sikligi, ust yon"""
    o,H,L,c,v=X[:,1],X[:,2],X[:,3],X[:,4],X[:,5]; N=len(c)
    vo=np.convolve(v,np.ones(20)/20)[:N]; out=[]
    piv=[(p[0],p[1],p[3],p[2]) for p in P]; j=0; hs=[];ls=[]; chs=[]
    for (t,y,tag,lev) in ev:
        while j<len(piv) and piv[j][0]<=t:
            (hs if piv[j][1]=='H' else ls).append((piv[j][2],piv[j][3])); j+=1
        if at[t]!=at[t] or len(hs)<3 or len(ls)<3 or t<300: chs.append((t,tag)); continue
        A=at[t]; g=(c[t]-o[t])*y/A; r=H[t]-L[t]; kon=((c[t]-L[t])/r if y>0 else (H[t]-c[t])/r) if r>0 else .5
        dow=(np.sign(hs[-1][0]-hs[-2][0])+np.sign(ls[-1][0]-ls[-2][0]))*y  # 2 uyumlu, 0 karisik, -2 ters
        son=[q for q in chs[-4:] if q[1]=='C']; alt=len(son)
        bas=(ls if y>0 else hs)[-1]; bl=max(1,t-bas[1]); hiz=abs(c[t]-bas[0])/A/bl
        er=abs(c[t]-c[t-100])/max(1e-12,np.abs(np.diff(c[t-100:t+1])).sum())
        # daralan aralik: son iki tepe-dip arasi / ATR
        gen=(max(hs[-1][0],hs[-2][0])-min(ls[-1][0],ls[-2][0]))/A
        ayni=1 if np.sign(c[t]-c[t-100])==y else 0
        out.append(dict(t=t,y=y,tag=tag,govde=g,konum=kon,rvol=v[t]/vo[t-1] if vo[t-1]>0 else 1,hiz=hiz,uzak=(c[t]-lev)*y/A,dow=dow,don=alt,er=er,gen=gen,ayni=ayni,ust=B5[t]*y))
        chs.append((t,tag))
    return out
def tablo(R,ad,anah,kes):
    print('  ',ad,anah)
    v=np.array([r[anah] for r in R],float);
    q=kes if kes is not None else list(np.quantile(v,[0,.2,.4,.6,.8,1]))
    for a,b in zip(q[:-1],q[1:]):
        m=[r for r,x in zip(R,v) if a<=x<(b if b<q[-1] else b+1e-9)]
        for nm in ('w1','w3'):
            w=[r[nm] for r in m if r[nm] is not None]; p=wil(sum(w),len(w))
            print(f"      [{a:+.2f},{b:+.2f}) {nm} %{p[0]:.1f} [{p[1]:.1f}-{p[2]:.1f}] n={len(w)}",end='')
        print()
if __name__=='__main__':
    for tf in ('1h','15m'):
        for k in (2,5):
            R=[]
            for s in('BTC','ETH','SOL','XRP'):
                X=np.load(s+'USDT_%s.npy'%tf); a=atrp(X); at=rma(tr_(X),14)
                ev,B=motor(X,a,at,k,kural='korunan' if k==5 else 'son'); e5,B5=motor(X,a,at,5,kural='korunan'); P=dcp(X,a,k)
                for r in ozellik(X,a,at,ev,B5,P,k): r['w1']=yaris2(X,at,r['t'],r['y'],1.0); r['w3']=yaris2(X,at,r['t'],r['y'],3.0); R.append(r)
            print('==',tf,'k',k,'kirilim',len(R))
            for tg in ('B','C'):
                for nm in('w1','w3'):
                    w=[r[nm] for r in R if r['tag']==tg and r[nm] is not None]; p=wil(sum(w),len(w)); print(f"  {tg} {nm} %{p[0]:.1f} [{p[1]:.1f}-{p[2]:.1f}] n={len(w)}")
            for an,kes in (('govde',None),('konum',None),('rvol',None),('hiz',None),('uzak',None),('er',None),('gen',None),('dow',[-2.5,-1,1,2.5]),('don',[0,1,2,3,5]),('ust',[-1.5,-.5,.5,1.5])):
                tablo(R,'tumu',an,kes)
