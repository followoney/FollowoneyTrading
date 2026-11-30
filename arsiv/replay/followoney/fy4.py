from fy2 import *
from fy3 import durum, satir
import os
G={'A':[f for f in sorted(os.listdir('.')) if f.startswith('y_') and f.endswith('.npy')],'B':[f for f in sorted(os.listdir('.')) if f.startswith('eski_') and f.endswith('.npy')]}
H=[]
for ad,fs in G.items():
    Xs=[np.load(f) for f in fs]; A=[atrp(X) for X in Xs]; AT=[rma(tr_(X),14) for X in Xs]
    print('==',ad,[len(x) for x in Xs]); ozet('E1 temel k5',Xs,A,AT,5); ozet('E1 korunan k5',Xs,A,AT,5,kural='korunan'); ozet('   temel k8',Xs,A,AT,8); ozet('   korunan k8',Xs,A,AT,8,kural='korunan')
    D={}; Pz={'ilerde':[], 'hepsi':[]}
    for X,a,at in zip(Xs,A,AT):
        B,Dw,ARD,SB,Q=durum(X,a,at); c=X[:,4]; r=np.r_[(c[1:]-c[:-1])/at[:-1],np.nan]*B; r[:300]=np.nan
        il=((Q>1)&(B>0))|((Q<0)&(B<0)); ic=(Q>=0)&(Q<=1)&(B!=0); uc=ic&(((Q<.5)&(B>0))|((Q>.5)&(B<0)))
        for nm,m in (('hepsi',B!=0),('E2 aralik disi ilerde',il),('E2 aralik ici',ic),('E4 aralikta ucuz yari',uc),('aralikta pahali yari',ic&~uc),('dow tam uyumlu',Dw==2),('son kirilim <50',(SB<50)&(B!=0))): D.setdefault(nm,[]).append(np.where(m,r,np.nan)[np.where(m)[0]])
        Pz['ilerde'].append(poz(X,np.where(il,B,0))); Pz['hepsi'].append(poz(X,B))
        ev,B2=motor(X,a,at,2,kural='son'); P=dcp(X,a,2)
        for q in ozellik(X,a,at,ev,B,P,2): q['w1']=yaris2(X,at,q['t'],q['y'],1.0); q['w3']=yaris2(X,at,q['t'],q['y'],3.0); H.append(q)
    for nm in D: satir(nm,np.concatenate(D[nm]))
    for nm in Pz: s,d,e=sharpe(Pz[nm]); print('   al/nakit',nm,'S %.2f dusus %%%.0f'%(s,100*d))
for nm,f in (('E3 itis',lambda q:q['govde']>=1.8 and q['rvol']>=2),('itissiz',lambda q:not(q['govde']>=1.8 and q['rvol']>=2))):
    for w in('w1','w3'):
        x=[q[w] for q in H if f(q) and q[w] is not None]; p=wil(sum(x),len(x)); print(f"  {nm} {w} %{p[0]:.1f} [{p[1]:.1f}-{p[2]:.1f}] n={len(x)}")
