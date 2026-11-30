from smc import *
from zz2_agg import agg
# 1) Ust zaman dilimi FVG: gecmis cizim (son H/L ile) vs canli (ilk 15dk bari kapaninca)
g=c_=0; yalan=0; kayip=0; dolu=0
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_15m.npy'); i0=int(np.argmax(X[:,0]%3600==0)); X=X[i0:]; n=len(X)//4; X=X[:n*4]; R=X.reshape(n,4,6)
    if not np.all(R[:,0,0]%3600==0): print('hiza uyarisi',s,(R[:,0,0]%3600!=0).sum())
    o,cl=R[:,0,1],R[:,-1,4]; H,L=R[:,:,2].max(1),R[:,:,3].min(1); h1,l1=R[:,0,2],R[:,0,3]
    for t in range(2,n):
        G=(L[t]>H[t-2] and cl[t-1]>H[t-2]) or (H[t]<L[t-2] and cl[t-1]<L[t-2])
        C=(l1[t]>H[t-2] and cl[t-1]>H[t-2]) or (h1[t]<L[t-2] and cl[t-1]<L[t-2])
        g+=G;c_+=C;yalan+=C and not G;kayip+=G and not C
print('1 saatlik FVG, 15dk grafik: gecmiste',g,'canlida',c_,'canlida dogup gecmiste gorunmeyen %%%.0f'%(100*yalan/c_))
# 2) Onay suzgeci: kirilim mumunun gucune etkisi
P=[];Rj=[];W={0:[],1:[]}
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy'); o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; at=rma(tr_(X),14); R=lux(X,ob=False)
    for (t,nm,y,tag,pb) in R['ev']:
        if nm!='i' or H[t]==L[t]: continue
        ok=(H[t]-max(c[t],o[t])>min(c[t],o[t]-L[t])) if y>0 else (H[t]-max(c[t],o[t])<min(c[t],o[t]-L[t]))
        kon=(c[t]-L[t])/(H[t]-L[t]); kon=kon if y>0 else 1-kon
        (P if ok else Rj).append(kon); W[int(ok)].append(yaris(X,at,t,y))
print('suzgec gecen %d (kapanis konumu ort %.2f) elenen %d (%.2f)'%(len(P),np.mean(P),len(Rj),np.mean(Rj))); yaz('suzgecten gecen kirilim',W[1]); yaz('suzgecin eledigi kirilim',W[0])
# 3) kirilim onayi: bar kapanmadan dusen sinyal (canli titreme): H seviyeyi asip kapanis altinda kalan bar orani
tot=gec=0
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy'); H,L,c=X[:,2],X[:,3],X[:,4]
    for sz in (50,):
        hi=lo=None;D={p[0]:p for p in leg_pivots(X,sz)}; hc=lc=True
        for t in range(1,len(c)):
            p=D.get(t)
            if p:
                if p[1]=='H': hi=p[3];hc=False
                else: lo=p[3];lc=False
            if hi and not hc and H[t]>hi:
                tot+=1
                if c[t]<=hi: gec+=1
                else: hc=True
            if lo and not lc and L[t]<lo:
                tot+=1
                if c[t]>=lo: gec+=1
                else: lc=True
print('swing seviyesi bar icinde asildi',tot,'kapanista geri donen %%%.0f (canli alarm yanlis calar)'%(100*gec/tot))
