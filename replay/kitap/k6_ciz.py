import json, sys, datetime as dt
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md
SP=sys.argv[1]; D=json.load(open(SP+'/k6.json'))
R={'BTC':'#2a78d6','ETH':sys.argv[2],'SOL':sys.argv[3]}
ink,ink2,grid,bg='#1c1c1a','#6b6b66','#e7e6e2','#fcfcfb'
plt.rcParams.update({'font.family':['Segoe UI','DejaVu Sans'],'figure.facecolor':bg,'axes.facecolor':bg,'text.color':ink})
fig,ax=plt.subplots(2,2,figsize=(12.6,7.4),sharex=True)
for a,(k,ad) in zip(ax.flat,[('5','5 dakika (yalnız ★)'),('15','15 dakika'),('30','30 dakika'),('60','1 saat')]):
    H=D[k+'ana']; uc=[]
    for c in ['BTC','ETH','SOL']:
        h=sorted([r for r in H if r['c']==c],key=lambda r:r['tc']); x=[dt.datetime(2020,1,1)]; y=[0]
        for r in h: x.append(dt.datetime.utcfromtimestamp(r['tc'])); y.append(y[-1]+r['R'])
        x.append(dt.datetime(2026,11,23)); y.append(y[-1])
        a.plot(x,y,color=R[c],lw=2,solid_joinstyle='round',drawstyle='steps-post'); uc.append([y[-1],c,y[-1]])
    uc.sort(); lo,hi=a.get_ylim(); ar=(hi-lo)*0.075
    for i in range(1,len(uc)):
        if uc[i][0]-uc[i-1][0]<ar: uc[i][0]=uc[i-1][0]+ar
    for yy,c,v in uc:
        a.plot([dt.datetime(2027,1,10)],[yy],marker='o',ms=6,color=R[c],clip_on=False); a.text(dt.datetime(2027,3,5),yy,f'{c}  {v:+.0f}R',va='center',fontsize=9.5,color=ink)
    n=len(H); kz=100*sum(r['R']>0 for r in H)/n; m=sum(r['R'] for r in H)/n
    a.set_title(ad,loc='left',fontsize=12,fontweight='bold',color=ink,pad=20); a.text(0,1.025,f'{n} sinyal · kazanan %{kz:.0f} · işlem başına {m:+.2f}R',transform=a.transAxes,fontsize=9.5,color=ink2)
    a.axhline(0,color='#b9b8b2',lw=1); a.grid(axis='y',color=grid,lw=0.8); a.set_axisbelow(True)
    for s in a.spines.values(): s.set_visible(False)
    a.tick_params(length=0,labelsize=9,colors=ink2); a.xaxis.set_major_locator(md.YearLocator()); a.xaxis.set_major_formatter(md.DateFormatter('%Y')); a.set_xlim(dt.datetime(2020,1,1),dt.datetime(2027,1,1)); a.yaxis.set_major_formatter(lambda v,p:f'{v:.0f}R')
fig.suptitle('Followoney Al-Sat v31 · BTC ETH SOL · birikimli sonuç (ücret sonrası, R = riskin katı)',x=0.045,ha='left',fontsize=14,fontweight='bold')
fig.text(0.045,0.012,'Süzgeçler 2022–26 döneminde seçildi, 2020–22 döneminde ve 14 başka coinde sınandı; çıkış biçimi bütün dönem görülerek seçildi. Kazancın çoğu birkaç büyük işlemden (dik basamaklar). Geçmiş sonuç geleceği garanti etmez.',fontsize=8.8,color=ink2)
fig.subplots_adjust(left=0.055,right=0.91,top=0.86,bottom=0.075,hspace=0.36,wspace=0.36)
fig.savefig(SP+'/v31-kanit.png',dpi=120); print('ok')
