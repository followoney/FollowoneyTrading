import sys,os,json,collections
sys.path.insert(0,os.getcwd())
import numpy as np, datetime as dt
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.lines import Line2D
from dcs import *
plt.rcParams.update({'font.family':'Segoe UI','font.size':9,'svg.fonttype':'path','axes.spines.top':False,'axes.spines.right':False,'axes.edgecolor':'#c9c7c0','axes.linewidth':.7,'xtick.color':'#52514e','ytick.color':'#52514e','xtick.major.width':.6,'ytick.major.width':.6,'text.color':'#0b0b0b','axes.labelcolor':'#52514e'})
MAVI,TUR,GRI,IZG='#2a78d6','#eb6834','#8d8b84','#e6e4de'; G='../pdf/g/'
vir=lambda s:s.replace('.',',')
def kaydet(f,ad):
    f.savefig(G+ad+'.svg',bbox_inches='tight',pad_inches=.04); f.savefig(G+ad+'.png',dpi=110,bbox_inches='tight',facecolor='white'); plt.close(f)
which=sys.argv[1:] or ['arsiv','uclar','egri','kanit']
bas=dict(loc='left',fontsize=9.5,fontweight='semibold')

if 'arsiv' in which:
    E=json.load(open('../pdf/E2.json',encoding='utf-8')); Y=collections.Counter(e['d'][:4] for e in E); K=collections.Counter(e['k'] for e in E)
    f,(a,b)=plt.subplots(1,2,figsize=(7.2,2.75),gridspec_kw=dict(width_ratios=[1,1.15],wspace=.75))
    ys=sorted(Y); a.bar(ys,[Y[y] for y in ys],color=MAVI,width=.62)
    for y in ys: a.text(y,Y[y]+2,Y[y],ha='center',va='bottom',fontsize=8,color='#52514e')
    a.set_yticks([]); a.set_ylim(0,150); a.spines['left'].set_visible(False); a.tick_params(length=0,labelsize=7.5); a.set_title('Yıllara göre kayıt',**bas)
    ks=sorted(K,key=K.get); b.barh(ks,[K[k] for k in ks],color=MAVI,height=.62)
    for k in ks: b.text(K[k]+1.5,k,K[k],va='center',fontsize=8,color='#52514e')
    b.set_xticks([]); b.spines['bottom'].set_visible(False); b.tick_params(length=0); b.set_title('Konulara göre kayıt (otomatik etiket)',**bas)
    kaydet(f,'arsiv')

if 'uclar' in which:
    X=np.load('BTCUSDT_1h.npy'); a=atrp(X); N=len(X); g=420; i0=N-g; H,L,o,c=X[:,2],X[:,3],X[:,1],X[:,4]
    ts=[dt.datetime.utcfromtimestamp(x) for x in X[i0:,0]]; x=np.arange(i0,N)
    def mum(ax):
        up=c[x]>=o[x]
        for m,cl in ((up,'#c4c2bb'),(~up,'#8d8b84')):
            ax.vlines(x[m],L[x][m],H[x][m],color=cl,lw=.55); ax.vlines(x[m],np.minimum(o,c)[x][m],np.maximum(o,c)[x][m],color=cl,lw=1.25)
        ax.set_xlim(i0-4,N+6); ax.yaxis.tick_right(); ax.spines['left'].set_visible(False); ax.tick_params(length=0,labelsize=8); ax.grid(axis='y',color=IZG,lw=.6); ax.set_axisbelow(True)
        ax.yaxis.set_major_formatter(lambda v,_:f'{v:,.0f}'.replace(',','.'))
    def nokta(ax,ps,cl,s,bos=False):
        for (b,v,t) in ps: ax.plot(b,v,'v' if t=='H' else '^',ms=s,mfc='white' if bos else cl,mec=cl,mew=1.0)
    f,ax=plt.subplots(2,1,figsize=(7.2,5.6),sharex=True,gridspec_kw=dict(hspace=.22))
    kay=lambda b,v,t,k:(b,v*(1+k) if t=='H' else v*(1-k),t)
    ls=[kay(b,v,k,.005) for (t,k,b,v) in leg_pivots(X,50) if b>=i0]; li=[kay(b,v,k,.0015) for (t,k,b,v) in leg_pivots(X,5) if b>=i0]
    d5=[kay(p[2],p[3],p[1],.007) for p in dcp(X,a,5) if p[2]>=i0]; d2=[kay(p[2],p[3],p[1],.003) for p in dcp(X,a,2) if p[2]>=i0]
    mum(ax[0]); nokta(ax[0],li,TUR,3.2,True); nokta(ax[0],ls,TUR,7); mum(ax[1]); nokta(ax[1],d2,MAVI,3.2,True); nokta(ax[1],d5,MAVI,7)
    ax[0].set_title(f'LuxAlgo: {len(ls)} ana uç (dolu), {len(li)} iç uç (boş)',**bas); ax[1].set_title(f'Yapı Pro: {len(d5)} ana uç (dolu), {len(d2)} iç uç (boş)',**bas)
    tk=x[::70]; ax[1].set_xticks(tk); ax[1].set_xticklabels([ts[i-i0].strftime('%d.%m') for i in tk]); print('pencere',ts[0],ts[-1],len(ls),len(li),len(d5),len(d2))
    kaydet(f,'uclar')

if 'egri' in which:
    fs=sorted(x for x in os.listdir('.') if x.startswith('y_') and x.endswith('.npy')); P={}
    for s in fs:
        X=np.load(s); a=atrp(X); R=lux(X,ob=False); ev,B,Y=yapi(X,dcp(X,a,5),False)
        for nm,b in (('Yapı Pro',B),('LuxAlgo',R['bs']),('Al-tut',np.ones(len(X),int))): P.setdefault(nm,[]).append(poz(X,b))
    f,ax=plt.subplots(figsize=(7.2,3.0)); S={}
    for nm,cl in (('Al-tut',GRI),('LuxAlgo',TUR),('Yapı Pro',MAVI)):
        ks=sorted(set().union(*[set(q) for q in P[nm]])); v=np.array([np.mean([q[t] for q in P[nm] if t in q]) for t in ks]); e=np.exp(np.cumsum(np.log1p(np.maximum(v,-.99))))
        T=[dt.datetime.utcfromtimestamp(t) for t in ks][::24]; ax.plot(T,e[::24],color=cl,lw=1.7 if nm!='Al-tut' else 1.3,label=nm)
        dd=1-(e/np.maximum.accumulate(e)).min(); S[nm]=(round(v.mean()/v.std()*np.sqrt(8760),2),round(e[-1],2),round(dd,2))
        ax.annotate(nm+'  '+vir(f'{e[-1]:.1f}')+'×',(T[-1],e[-1]),xytext=(6,0),textcoords='offset points',va='center',fontsize=8.5,color='#0b0b0b')
    ax.set_yscale('log'); ax.set_yticks([1,2,5,10,20]); ax.yaxis.set_major_formatter(lambda v,_:vir(f'{v:g}×')); ax.yaxis.set_minor_locator(matplotlib.ticker.NullLocator()); ax.grid(axis='y',color=IZG,lw=.6); ax.spines['left'].set_visible(False); ax.tick_params(length=0)
    ax.legend(frameon=False,fontsize=8.5,loc='upper left',ncol=3); ax.set_xlim(T[0]-dt.timedelta(days=40),T[-1]+dt.timedelta(days=330)); ax.set_xticks([dt.datetime(y,1,1) for y in range(2021,2027)]); ax.set_xticklabels(range(2021,2027)); ax.set_ylim(.9,32); print(S); json.dump(S,open('../pdf/egri.json','w')); kaydet(f,'egri')

if 'kanit' in which:
    K=json.load(open('../pdf/kanit.json')); hv=lambda k:(sum(a for a,_ in K[k]),sum(b for _,b in K[k]))
    cnt=lambda p,n:(p/100*n,n)
    R=[('Yapı Pro: iç kırılım',hv('ic kirilim')),('Yapı Pro: ana BOS',hv('ana BOS')),('Yapı Pro: ana CHoCH',hv('ana CHoCH')),('FVG dokunuşu',hv('FVG dokunus')),('OB dokunuşu',hv('OB dokunus')),('LuxAlgo: iç kırılım',hv('LUX ic kirilim')),('Süpürme sonrası ters işlem',hv('supurme tersi')),
       ('OtoTrend: kırılım devamı',cnt((54.9*1238+52.7*918)/(1238+918),1238+918)),('OtoTrend: sınırdan dönüş',cnt((44.3*1274+46.2*983)/(1274+983),1274+983)),
       ('WaveTrend: trendde geri çekilme',cnt((51.0*2766+53.3*2681)/(2766+2681),2766+2681)),('WaveTrend: aşırı alımda aşağı',cnt(51.8,5938)),('WaveTrend: aşırı satımda yukarı',cnt(50.1,5928)),('WaveTrend: boğa uyumsuzluğu',cnt(50.3,2066)),('WaveTrend: ayı uyumsuzluğu',cnt(51.7,2231))]
    R=[(n,)+tuple(wil(*q))+(q[1],) for n,q in R]; R.sort(key=lambda r:r[1]); json.dump(R,open('../pdf/kanit_tablo.json','w'),ensure_ascii=False)
    f,ax=plt.subplots(figsize=(7.2,4.3)); ax.axvline(50,color='#52514e',lw=1)
    for i,(n,p,lo,hi,k) in enumerate(R):
        cl=MAVI if lo>50 else TUR if hi<50 else GRI; ax.plot([lo,hi],[i,i],color=cl,lw=2,solid_capstyle='round'); ax.plot(p,i,'o',ms=6.5,color=cl,mec='white',mew=1.2)
        ax.text(59.6,i,vir(f'%{p:.1f}'),va='center',ha='right',fontsize=8.5); ax.text(62.2,i,f'{k:,}'.replace(',','.'),va='center',ha='right',fontsize=8.5,color='#52514e')
    ax.text(59.6,len(R)-.25,'tutma',ha='right',fontsize=8,color='#52514e'); ax.text(62.2,len(R)-.25,'olay',ha='right',fontsize=8,color='#52514e')
    ax.set_yticks(range(len(R))); ax.set_yticklabels([r[0] for r in R]); ax.set_xlim(42.4,62.4); ax.set_xticks([44,46,48,50,52,54,56]); ax.set_xticklabels(['%44','%46','%48','%50\nşans','%52','%54','%56']); ax.grid(axis='x',color=IZG,lw=.6); ax.set_axisbelow(True); ax.spines['left'].set_visible(False); ax.tick_params(length=0); ax.set_ylim(-.7,len(R)+.5)
    ax.legend(handles=[Line2D([],[],color=q,marker='o',lw=2,label=t) for q,t in ((MAVI,'şansın üstünde'),(GRI,'şanstan farksız'),(TUR,'şansın altında'))],frameon=False,fontsize=8.5,ncol=3,loc='upper center',bbox_to_anchor=(.4,-.1)); kaydet(f,'kanit')
    for r in R: print(r)
