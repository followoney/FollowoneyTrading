# Pine durum makinesinin Python karsiligi (tuzak dahil) + yeniden cizmeme sinamasi
import numpy as np
from motor import MU,SD,conf,ladder,scan
def pct(a,p):  # Pine percentile_linear_interpolation
    a=np.sort(a); n=len(a); k=p/100*n-0.5
    if k<=0: return a[0]
    if k>=n-1: return a[-1]
    i=int(np.floor(k)); return a[i]+(k-i)*(a[i+1]-a[i])
def kur(y,H,L,c_e,b,a,Ln,t,n,uc,buf):
    e=t-n; s=e-Ln+1; k=np.arange(s,e+1); ln=a+b*(k-e); rh=H[s:e+1]-ln; rl=L[s:e+1]-ln
    U=pct(rh,100-uc) if uc>0 else rh.max(); D=pct(rl,uc) if uc>0 else rl.min(); W=U-D
    tU=tA=0;kU=kA=True
    for x,w in zip(rh,rl):
        if x>=U-.12*W:
            if kU: tU+=1;kU=False
        elif x<U-.4*W: kU=True
        if w<=D+.12*W:
            if kA: tA+=1;kA=False
        elif w>D+.4*W: kA=True
    ok=W>0
    for kk in range(e+1,t+1):
        l=a+b*(kk-e)
        if y[kk]>l+U+buf*W or y[kk]<l+D-buf*W: ok=False
    return U,D,tU,tA,ok
def calis(o,h,l,c,n=5,ges=90,uc=2.5,dok=2,buf=.10,tuz=5,omur=1.0,LAD=None):
    LAD=ladder() if LAD is None else LAD
    y=np.log(c);H=np.log(h);Lw=np.log(l);N=len(y); bz,bL,bb,ba,bR=scan(y,LAD); g=conf(bz)
    ev=[];K=[];k=None;races=[];dN=dK=kN=kK=0
    for t in range(N):
        for r in races[:]:
            up=H[t]-r['ref']>=r['tg'];dn=r['ref']-Lw[t]>=r['tg']
            if up and dn: races.remove(r)
            elif up or dn:
                w=(up and r['y']>0) or (dn and r['y']<0)
                if r['d']: dN+=1;dK+=w
                else: kN+=1;kK+=w
                races.remove(r)
            elif t>=r['bit']: races.remove(r)
        bitti=False
        if k:
            m=k['a']+k['b']*(t-k['son']);u=m+k['U'];d=m+k['D'];W=k['U']-k['D'];p=buf*W
            if k['ky']!=0:
                ic=y[t]<u if k['ky']>0 else y[t]>d
                if ic and t-k['kb']<=tuz: ev.append((t,'tuzak',k['ky']));k['ky']=0;k['kU']=k['kA']=False
                elif t-k['kb']>=tuz: k['bitis']=k['kb'];K.append(k);k=None;bitti=True
            elif y[t]>u+p or y[t]<d-p:
                yn=1 if y[t]>u+p else -1; ev.append((t,'kir',yn));k['ky']=yn;k['kb']=t;k['olay'].append(t)
                races.append(dict(ref=y[t],tg=.25*W,y=yn,bit=t+4*k['boy'],d=False))
            else:
                if H[t]>=u and k['kU']: k['dU']+=1;k['kU']=False;races.append(dict(ref=y[t],tg=.25*W,y=-1,bit=t+4*k['boy'],d=True));ev.append((t,'dok',1))
                if Lw[t]<=d and k['kA']: k['dA']+=1;k['kA']=False;races.append(dict(ref=y[t],tg=.25*W,y=1,bit=t+4*k['boy'],d=True));ev.append((t,'dok',-1))
                if y[t]<u-.4*W:k['kU']=True
                if y[t]>d+.4*W:k['kA']=True
                if t-k['kilit']>=int(omur*k['boy']): k['bitis']=t;K.append(k);k=None;bitti=True
        if k is None and not bitti and t>=n and bL[t-n]>0 and g[t-n]>=ges:
            e=t-n; U,D,tU,tA,ok=kur(y,H,Lw,None,bb[e],ba[e],bL[e],t,n,uc,buf)
            if ok and tU>=dok and tA>=dok:
                k=dict(bas=e-bL[e]+1,son=e,kilit=t,boy=int(bL[e]),a=ba[e],b=bb[e],U=U,D=D,g=g[e],r=np.sign(bb[e])*np.sqrt(max(bR[e],0)),iU=tU,iA=tA,dU=0,dA=0,kU=True,kA=True,ky=0,kb=0,olay=[]); ev.append((t,'kilit',int(bL[e])))
    return ev,K,k,(dK,dN,kK,kN),(g,bz,bL,bb,ba,bR)
if __name__=='__main__':
    X=np.load('ETHUSDT_1h.npy')[-6000:]; o,h,l,c=X[:,1],X[:,2],X[:,3],X[:,4]
    ev,K,k,st,_=calis(o,h,l,c); print('olay',len(ev),'kanal',len(K)+(k is not None),'karne',st)
    # yeniden cizmeme: her 500 barda bir keserek calistir; olaylar tam serinin on eki olmali
    ok=True
    for T in range(1000,6000,500):
        e2,_,_,_,_=calis(o[:T],h[:T],l[:T],c[:T]); ref=[e for e in ev if e[0]<T]
        if e2!=ref: ok=False; print('FARK',T,len(e2),len(ref))
    print('yeniden cizmeme sinamasi:', 'GECTI' if ok else 'KALDI')
