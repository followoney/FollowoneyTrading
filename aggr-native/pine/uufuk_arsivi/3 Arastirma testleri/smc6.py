# ON KAYITLI SINAV: 6 yeni coin
from dcs import *
import os,datetime
fs=sorted(f for f in os.listdir('.') if f.startswith('y_') and f.endswith('.npy')); print(fs)
Bac={};Pz={}
for f in fs:
    X=np.load(f); a=atrp(X); R=lux(X,ob=False)
    T={'LUX swing yon':R['bs'],'LUX ic yon':R['bi'],'al-tut':np.ones(len(X),int)}
    for k in (5,8):
        P=dcp(X,a,k); ev,B,Y=yapi(X,P,False); T['DC%d yapi'%k]=B; T['DC%d bacak'%k]=Y
    for nm,B in T.items():
        if nm!='al-tut': Bac.setdefault(nm,[]).append(bacak(X,B,a,8))
        Pz.setdefault(nm,[]).append(poz(X,B))
for nm in Pz:
    s,d,e=sharpe(Pz[nm]); L=''
    if nm in Bac:
        r=np.concatenate(Bac[nm]); L=f"bacak {r.mean():+.3f} t={r.mean()/r.std()*np.sqrt(len(r)):+.1f} n={len(r)} arti {sum(x.mean()>0 for x in Bac[nm])}/{len(fs)} kazanan %{100*(r>0).mean():.0f} | "
    print(f"{nm:<16}{L}al/nakit Sharpe {s:.2f} dusus %{100*d:.0f}")
