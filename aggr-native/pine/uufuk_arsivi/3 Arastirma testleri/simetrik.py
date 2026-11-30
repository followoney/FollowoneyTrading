# Simetrik yarış: olay barının KAPANIŞINDAN ±X genişlik; şans tam %50 (martingale). Ön kayıt: X=0.25, cmin=90.
# H3: sınır dokunuşu sonrası içeri dönüş >%50; H4: kırılım sonrası devam >%50. Geçer: birleşik z>2 ve her iki yarı dönemde >%50.
import numpy as np, sys, os
from motor import *
def olaylar(o,h,l,c,X=.25,cmin=90,n=5,qt=.975,buf=.10,tmin=2,LAD=ladder(),trap=5):
    y=np.log(c);H=np.log(h);Lw=np.log(l);N=len(y); bz,bL,bb,ba,bR=scan(y,LAD); cf=conf(bz); D=[];K=[];t=LAD[-1]+10;TU=[0,0]
    def race(j,dirn,tgt,maxb):
        g=j+1
        while g<min(N,j+maxb):
            up=H[g]-y[j]>=tgt; dn=y[j]-Lw[g]>=tgt
            if up and dn: return None
            if up or dn: return 1 if (up and dirn>0) or (dn and dirn<0) else 0
            g+=1
        return None
    while t<N-2:
        e=t-n
        if cf[e]<cmin or bL[e]==0: t+=1; continue
        L=bL[e]; s=e-L+1; b=bb[e]; a=ba[e]; k=np.arange(s,e+1); ln=a+b*(k-e); rh=H[s:e+1]-ln; rl=Lw[s:e+1]-ln
        U=np.quantile(rh,qt); Dn=np.quantile(rl,1-qt); W=U-Dn; kk=np.arange(e+1,t+1); ll=a+b*(kk-e)
        if np.any(y[kk]>ll+U+buf*W) or np.any(y[kk]<ll+Dn-buf*W): t+=1; continue
        def touch(r,lev,sgn):
            cnt=0; armed=True
            for v in r:
                if sgn*(v-lev)>=-.12*W:
                    if armed: cnt+=1; armed=False
                elif sgn*(v-lev)<-.40*W: armed=True
            return cnt
        if touch(rh,U,1)<tmin or touch(rl,Dn,-1)<tmin: t+=1; continue
        j=t+1; arm=[True,True]; end=min(N-1,t+L); done=False
        while j<=end:
            m=a+b*(j-e); u=m+U; d=m+Dn
            if y[j]>u+buf*W or y[j]<d-buf*W:
                dr=1 if y[j]>u else -1
                r=race(j,dr,X*W,4*L)
                if r is not None: K.append((j,r))
                break
            if H[j]>=u and arm[0]:
                arm[0]=False; r=race(j,-1,X*W,4*L); 
                if r is not None: D.append((j,r))
            if Lw[j]<=d and arm[1]:
                arm[1]=False; r=race(j,1,X*W,4*L)
                if r is not None: D.append((j,r))
            if y[j]<u-.4*W: arm[0]=True
            if y[j]>d+.4*W: arm[1]=True
            j+=1
        t=j+1
    return np.array(D).reshape(-1,2),np.array(K).reshape(-1,2)
def agg(X,k):
    n=len(X)//k*k; Y=X[:n].reshape(-1,k,6); return np.c_[Y[:,0,0],Y[:,0,1],Y[:,:,2].max(1),Y[:,:,3].min(1),Y[:,-1,4],Y[:,:,5].sum(1)]
if __name__=='__main__':
    tot={}
    for f in sorted(x for x in os.listdir('.') if x.endswith('.npy') and 'USDT_' in x):
        A=np.load(f); tf=f.split('_')[1][:-4]; L=[(tf,A)]
        if tf=='1h': L.append(('4h',agg(A,4)))
        for tf2,B in L:
            D,K=olaylar(B[:,1],B[:,2],B[:,3],B[:,4])
            for nm,E in (('dönüş',D),('kırılım',K)):
                if len(E): tot.setdefault((nm,tf2),[]).append(np.c_[E[:,0]/len(B),E[:,1]]); tot.setdefault((nm,'hepsi'),[]).append(np.c_[E[:,0]/len(B),E[:,1]])
            print(f,tf2,'dönüş %.0f%% n=%d | kırılım %.0f%% n=%d'%(100*D[:,1].mean() if len(D) else 0,len(D),100*K[:,1].mean() if len(K) else 0,len(K)),flush=True)
    for k,v in sorted(tot.items()):
        E=np.concatenate(v); p=E[:,1].mean(); n=len(E); a=E[E[:,0]<.5,1]; b=E[E[:,0]>=.5,1]
        print(k,'%%%.1f n=%d z=%.2f | ilk yarı %%%.1f ikinci %%%.1f'%(100*p,n,(p-.5)/np.sqrt(.25/n),100*a.mean(),100*b.mean()))
