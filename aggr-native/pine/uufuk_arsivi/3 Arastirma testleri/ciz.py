import numpy as np, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from esdeger import *
from yon_c import cons
def col(k): 
    return '#8a94a6' if abs(k['r'])<.5 else ('#22b8a7' if k['b']>0 else '#f0616d')
def ciz(X,ad,T,geri,dosya):
    X=X[:T]; o,h,l,c=X[:,1],X[:,2],X[:,3],X[:,4]
    ev,K,k,st,(g,bz,bL,bb,ba,bR)=calis(o,h,l,c); t=len(c)-1; i0=t-geri
    fig,ax=plt.subplots(figsize=(14,7.4),facecolor='#131722'); ax.set_facecolor('#131722')
    x=np.arange(i0,t+1); up=c[x]>=o[x]
    for s,cl in ((up,'#3a7d74'),(~up,'#8c4450')):
        ax.vlines(x[s],l[x][s],h[x][s],color=cl,lw=.7); ax.vlines(x[s],np.minimum(o,c)[x][s],np.maximum(o,c)[x][s],color=cl,lw=2.2)
    L=lambda k,a,b,f: (np.arange(a,b+1),np.exp(k['a']+k['b']*(np.arange(a,b+1)-k['son'])+f))
    def seg(k,a,b,f,**kw):
        a=max(a,i0)
        if b>a: ax.plot(*L(k,a,b,f),**kw)
    for kk in K[-2:]:
        for f in ('U','D'):
            seg(kk,kk['bas'],kk['kilit'],kk[f],color=col(kk),alpha=.25,lw=1,ls=':'); seg(kk,kk['kilit'],kk['bitis'],kk[f],color=col(kk),alpha=.5,lw=1.1)
    akt=k; kilitli=k is not None
    if k is None:
        e=t-5; U,D,tU,tA,ok=kur(np.log(c),np.log(h),np.log(l),None,bb[e],ba[e],bL[e],t,5,2.5,.1)
        akt=dict(bas=e-bL[e]+1,son=e,kilit=t,boy=int(bL[e]),a=ba[e],b=bb[e],U=U,D=D,g=g[e],r=np.sign(bb[e])*np.sqrt(max(bR[e],0)),iU=tU,iA=tA,dU=0,dA=0,ky=0)
    cc=col(akt); pr=20
    def fill(a,b,al):
        a=max(a,i0); xs,u=L(akt,a,b,akt['U']); _,d=L(akt,a,b,akt['D']); ax.fill_between(xs,d,u,color=cc,alpha=al,lw=0)
    if kilitli:
        fill(akt['bas'],akt['kilit'],.05); fill(akt['kilit'],t+pr,.11)
        for f in ('U','D'):
            seg(akt,akt['bas'],akt['kilit'],akt[f],color=cc,alpha=.65,lw=1,ls='--'); seg(akt,akt['kilit'],t,akt[f],color=cc,lw=2); seg(akt,t,t+pr,akt[f],color=cc,alpha=.55,lw=1,ls=':')
    else:
        fill(akt['bas'],t+pr,.04)
        for f in ('U','D'): seg(akt,akt['bas'],t+pr,akt[f],color=cc,alpha=.5,lw=1,ls=':')
    mid=(akt['U']+akt['D'])/2; seg(akt,akt['bas'],t+pr,mid,color=cc,alpha=.4,lw=1,ls=':')
    for (tt,n,y) in ev:
        if tt<i0: continue
        if n=='kir': ax.text(tt,l[tt]*.997 if y>0 else h[tt]*1.003,'▲' if y>0 else '▼',color='#22b8a7' if y>0 else '#f0616d',ha='center',va='top' if y>0 else 'bottom',fontsize=11)
        if n=='tuzak': ax.text(tt,h[tt]*1.003 if y>0 else l[tt]*.997,'✕',color='#8a94a6',ha='center',va='bottom' if y>0 else 'top',fontsize=10,fontname='DejaVu Sans')
    ym=np.exp(akt['a']+akt['b']*(t+pr-akt['son'])+mid)
    ax.text(t+pr+1,ym,f" {'kilitli' if kilitli else 'aday'} · %{akt['g']:.0f} · {akt['boy']} bar ",color='#d1d4dc',fontsize=9,va='center',bbox=dict(fc=cc,ec='none',alpha=.28,pad=3))
    W=akt['U']-akt['D']; kn=100*(np.log(c[t])-(akt['a']+akt['b']*(t-akt['son'])+akt['D']))/W
    lad=ladder(20,200,8); m=cons(np.log(c),lad)[-1]
    f=lambda m:('▲' if m>.2 else '▼' if m<-.2 else '◆')+f' {m:+.2f}'
    dN,dK=st[1],st[0]; kN,kK=st[3],st[2]
    def karne(w,n):
        if n<20: return f'veri az (n={n})'
        z=1.96;p=w/n;pay=p+z*z/(2*n);yr=z*np.sqrt(p*(1-p)/n+z*z/(4*n*n));b=1+z*z/n; a,u=(pay-yr)/b,(pay+yr)/b
        return f"%{100*p:.0f} (n={n}) "+('şansın üstünde' if a>.5 else 'şansın altında' if u<.5 else 'şanstan farksız')
    dolu=int(round(max(0,min(100,kn))/10))
    rows=[('OtoTrend Pro','KİLİTLİ' if kilitli and not akt['ky'] else 'KIRILIM' if kilitli else 'ADAY'),('Kanal güveni',f"%{akt['g']:.0f}"),('Kanaldaki yer','▰'*dolu+'▱'*(10-dolu)+f' %{kn:.0f}'),('Genişlik · eğim',f"%{100*(np.exp(W)-1):.2f} · {100*(np.exp(akt['b'])-1):+.3f}%/bar"),('Dokunuş (üst/alt)',f"{akt['iU']}/{akt['iA']}"+(f" → {akt['dU']}/{akt['dA']}" if kilitli else '')),('Yön: bu grafik',f(m)),('Sınırdan dönüş',karne(dK,dN)),('Kırılım devamı',karne(kK,kN)),('Kanal · kırılım · tuzak',f"{len(K)+kilitli} · {sum(e[1]=='kir' for e in ev)} · {sum(e[1]=='tuzak' for e in ev)}")]
    for i,(a,b) in enumerate(rows):
        yy=.965-i*.036; ax.text(.70,yy,a,transform=ax.transAxes,color='#9aa0ac' if i else '#e6e8ee',fontsize=9,fontweight='bold' if i==0 else None,va='top',fontname='DejaVu Sans'); ax.text(.985,yy,b,transform=ax.transAxes,color=cc if i in(0,1) else '#d1d4dc',fontsize=9,ha='right',va='top',fontweight='bold' if i==0 else None,fontname='DejaVu Sans')
    ax.add_patch(plt.Rectangle((.69,.965-len(rows)*.036-.005),.305,len(rows)*.036+.025,transform=ax.transAxes,fc='#131722',ec='#363a45',alpha=.9,zorder=2.5))
    for tx in ax.texts: tx.set_zorder(5)
    ax.set_xlim(i0,t+pr+48); ax.tick_params(colors='#787b86',labelsize=8); ax.yaxis.tick_right(); [s.set_color('#2a2e39') for s in ax.spines.values()]; ax.grid(color='#1e222d',lw=.6); ax.set_title(ad,color='#b2b5be',fontsize=10,loc='left')
    lo=min(l[x].min(),0+np.exp(akt['a']+akt['b']*(np.array([max(akt['bas'],i0),t+pr])-akt['son'])+akt['D']).min()); hi=max(h[x].max(),np.exp(akt['a']+akt['b']*(np.array([max(akt['bas'],i0),t+pr])-akt['son'])+akt['U']).max()); ax.set_ylim(lo*.99,hi+(hi-lo)*.30)
    plt.tight_layout(); plt.savefig(dosya,dpi=95,facecolor=fig.get_facecolor()); print(dosya,'kilitli' if kilitli else 'aday',akt['g'],akt['boy'],st,len(K))
if __name__=='__main__':
    X=np.load('ETHUSDT_1h.npy')[-9000:]
    ev,K,k,st,_=calis(X[:,1],X[:,2],X[:,3],X[:,4])
    # kilitten sonra uzun yasayan bir kanal sec (gorsel icin), kanalin ortasinda kes
    uz=sorted(K,key=lambda q:-(q['bitis']-q['kilit']))[:6]
    for q in uz: print(q['kilit'],q['boy'],q['bitis']-q['kilit'],round(q['r'],2),q['dU'],q['dA'])
    q=uz[0]; ciz(X,'ETHUSDT · 1s',q['bitis']-3,330,'g1.png')
    ciz(np.load('BTCUSDT_1h.npy')[-9000:],'BTCUSDT · 1s · son durum',9000,330,'g2.png')
