from smc import *
D={1:[0,0,[],[]],-1:[0,0,[],[]]}
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy'); o,H,L,c=X[:,1],X[:,2],X[:,3],X[:,4]; R=lux(X,ob=False)
    for (t,nm,y,tag,pb) in R['ev']:
        if nm!='i' or H[t]==L[t]: continue
        ok=(H[t]-max(c[t],o[t])>min(c[t],o[t]-L[t])) if y>0 else (H[t]-max(c[t],o[t])<min(c[t],o[t]-L[t]))
        k=(c[t]-L[t])/(H[t]-L[t]); k=k if y>0 else 1-k
        D[y][0]+=1; D[y][1]+=ok; D[y][2 if ok else 3].append(k)
for y in D: print('yukari' if y>0 else 'asagi','kirilim',D[y][0],'gecen %%%.0f'%(100*D[y][1]/D[y][0]),'gecenin kapanis konumu %.2f elenenin %.2f'%(np.mean(D[y][2]),np.mean(D[y][3] or [0])))
# seffaf kosu: suzgec acikken kacan kirilim ve ic yon farki
u=[]
for s in ('BTC','ETH','SOL','XRP'):
    X=np.load(s+'USDT_1h.npy'); A=lux(X,ob=False)['bi']; B=lux(X,conf=True,ob=False)['bi']; m=(A!=0)&(B!=0); u.append((A[m]!=B[m]).mean()); print(s,'suzgec acik: ic yon asagi kalma orani %%%.0f (kapali %%%.0f)'%(100*(B[m]<0).mean(),100*(A[m]<0).mean()))
print('ic yon farkli bar %%%.0f'%(100*np.mean(u)))
