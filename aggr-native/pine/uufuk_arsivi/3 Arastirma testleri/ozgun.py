# Matriks formulunu satir satir yorumla, sonra kapali bicimle karsilastir
import numpy as np
c=np.load('BTCUSDT_1h.npy')[-3000:,4]; Pe,n=144,5; N=len(c); T=N-1
cum=np.arange(1,N+1); LV=lambda x:x[-1]
refc=np.r_[np.full(n,np.nan),c[:-n]]
Y1=-( (cum[-1]-n)-Pe+1<=cum ).astype(float)          # Matriks: dogru = -1
w=refc[-Pe:]; x=np.arange(Pe); b,a=np.polyfit(x,w,1); Z=a+b*(Pe-1)      # LinearReg son deger, egim
Y=(cum[-1]-n)-cum; U=Z-b*Y
def highestsince_lastvalue(cond,data):
    i=np.where(cond)[0][-1]; return np.nanmax(data[i:])
ust=highestsince_lastvalue(Y1==0,-Y1*(refc-U)); alt=highestsince_lastvalue(Y1==0,-Y1*(U-refc))
upL=(-Y1*(U+ust))[-1]; dnL=(-Y1*(U-alt))[-1]; mid=(-Y1*U)[-1]
# dogru hizali
j=np.arange(T-n-Pe+1,T-n+1); ln=Z-b*((T-n)-j); r=c[j]-ln
print('matriks  ust-orta %.3f  orta-alt %.3f  egim*n %.3f'%(upL-mid,mid-dnL,b*n))
print('hizali   ust-orta %.3f  orta-alt %.3f'%(r.max(),(-r).max()))
# kapali bicim: pencere i=T-n-Pe+1..T, kapanis c[i-n], cizgi u(i)
i=np.arange(T-n-Pe+1,T+1); rr=c[i-n]-(Z-b*((T-n)-i)); print('kapali   ust-orta %.3f  orta-alt %.3f'%(max(rr.max(),0),max((-rr).max(),0)))
