# Sifir dagilimi: rastgele yuruyus (surukleme serbest) icin kanal siklik orani V
# V = (SSE/L) / (s2 * L/15),  s2 = ort((y_t - y_{t-q})^2)/q  ; kucuk V = gercek kanal
import numpy as np, sys
rng=np.random.default_rng(1)
q=4
LAD=[int(round(40*1.2**k)) for k in range(13)]; LAD=[l for l in LAD if l<=400]
print(LAD)
def stats(y,L):
    # y: (M,T) son L bar
    w=y[:,-L:]; x=np.arange(L); xm=(L-1)/2; sxx=L*(L*L-1)/12
    ym=w.mean(1,keepdims=True); sxy=((x-xm)*(w-ym)).sum(1); b=sxy/sxx
    syy=((w-ym)**2).sum(1); sse=syy-b*sxy
    d=w[:,q:]-w[:,:-q]; s2=(d*d).mean(1)/q
    # surukleme payini cikar: d ortalamasi
    s2c=((d-d.mean(1,keepdims=True))**2).mean(1)/q
    return sse/L/(s2c*L/15), 1-sse/syy
M=20000
r=rng.standard_normal((M,420)); y=np.cumsum(r,1)
t=rng.standard_t(3,(M,420)); yt=np.cumsum(t,1)
for nm,Y in (('gauss',y),('t3',yt)):
    Vs=[];Rs=[]
    for L in LAD:
        V,R=stats(Y,L); Vs.append(V);Rs.append(R)
        if L in (40,48,100,120,247,357,386): print(nm,L,'V q05,10,25,50',np.round(np.quantile(V,[.05,.1,.25,.5]),3),'R2 q50,90,95',np.round(np.quantile(R,[.5,.9,.95]),3))
    Vm=np.min(Vs,0); Rm=np.max(Rs,0)
    print(nm,'min V merdiven: q01,05,10,25,50',np.round(np.quantile(Vm,[.01,.05,.1,.25,.5]),3),' max R2 q50 q90 q95',np.round(np.quantile(Rm,[.5,.9,.95]),3))
