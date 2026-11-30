import numpy as np
X=np.load('BTCUSDT_1h.npy')[-26000:]; c=X[:,4]; h=X[:,2]; l=X[:,3]; N=len(c)
tr=np.maximum(h[1:],c[:-1])-np.minimum(l[1:],c[:-1]); atr=np.r_[np.nan,np.convolve(tr,np.ones(14)/14,'full')[:len(tr)]]
Pe,n=144,5
def ch(t):
    w=c[t-n-Pe+1:t-n+1]; x=np.arange(Pe); b,a=np.polyfit(x,w,1); ln=a+b*x
    return a,b,(w-ln).max(),(ln-w).max(),1-((w-ln)**2).sum()/((w-w.mean())**2).sum()
sh5=[];sh20=[];R=[];out=[]
for t in range(400,N-60,37):
    a,b,u,d,r=ch(t); R.append(r)
    val=lambda p,s0: p[0]+p[1]*(s0)+p[2]
    # ayni fiyat barindaki (t) ust sinir degeri: t aninda, t+5'te, t+20'de
    v0=a+b*(Pe-1+n)+u
    for k,lst in ((5,sh5),(20,sh20)):
        a2,b2,u2,d2,_=ch(t+k); v=a2+b2*(Pe-1+n-k)+u2; lst.append(abs(v-v0)/atr[t])
print('R2 medyan %.2f  R2<0.5 orani %%%.0f'%(np.median(R),100*np.mean(np.array(R)<.5)))
print('ust sinir kaymasi (ATR): 5 bar sonra medyan %.2f, 20 bar sonra medyan %.2f, %%90lik %.2f'%(np.median(sh5),np.median(sh20),np.quantile(sh20,.9)))
# uc deger bagimliligi: ust siniri belirleyen tek kapanis kaldirilirsa
dif=[]
for t in range(400,N-60,61):
    w=c[t-n-Pe+1:t-n+1]; x=np.arange(Pe); b,a=np.polyfit(x,w,1); r=np.sort(w-(a+b*x)); dif.append((r[-1]-np.quantile(r,.975))/(r[-1]-r[0]))
print('tek ucun payi: kanal genisliginin %%%.0f (medyan), %%90lik %%%.0f'%(100*np.median(dif),100*np.quantile(dif,.9)))
