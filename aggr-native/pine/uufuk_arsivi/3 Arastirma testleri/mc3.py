import numpy as np
rng=np.random.default_rng(3); q=4
mu=lambda L:-0.16138+6.6804/L+29.2655/L**2
sd=lambda L:0.56097-9.7924/L+38.807/L**2
def z(y,L):
    w=y[:,-L:]; x=np.arange(L); xm=(L-1)/2; sxx=L*(L*L-1)/12
    ym=w.mean(1,keepdims=True); sxy=((x-xm)*(w-ym)).sum(1); syy=((w-ym)**2).sum(1); sse=syy-sxy**2/sxx
    d=w[:,q:]-w[:,:-q]; s2=((d*d).mean(1)-d.mean(1)**2)/q
    return (np.log(sse/L/(s2*L/15))-mu(L))/sd(L)
for (a,b,n) in ((40,400,14),(30,300,14),(50,250,14),(40,400,8)):
    r=(b/a)**(1/(n-1)); LAD=sorted({int(round(a*r**k)) for k in range(n)})
    zm=[]
    for rep in range(4):
        y=np.cumsum(rng.standard_normal((15000,410)),1); zm.append(np.min([z(y,L) for L in LAD],0))
    zm=np.concatenate(zm); Q=[.01,.02,.05,.1,.15,.2,.3,.4,.5,.7,.9]
    print(a,b,n,len(LAD),dict(zip(Q,np.round(np.quantile(zm,Q),3))))
