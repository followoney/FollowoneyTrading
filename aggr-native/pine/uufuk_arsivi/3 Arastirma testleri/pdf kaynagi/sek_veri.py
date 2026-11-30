# PDF grafikleri icin sayilar: smc9 ayni motorla yeniden kosar, havuzlanmis sayilar json'a yazilir
import sys,json,os; sys.path.insert(0,os.getcwd())
src=open('smc9.py',encoding='utf-8').read()
import dcs
ACC={}
def yaz2(ad,r):
    r=[x for x in r if x is not None]; a=ACC.setdefault(ad,[]); a.append((sum(r),len(r)))
dcs.yaz=yaz2
ns={}
exec(compile(src.replace("from dcs import *","from dcs import *\nfrom dcs import yaz"),'smc9','exec'),ns)
# LuxAlgo ic kirilim, ayni gruplar
from dcs import *
for ad,fs in ns['G'].items():
    r=[]
    for f in fs:
        X=np.load(f+'.npy'); at=rma(tr_(X),14); R=lux(X,ob=False)
        r+=[yaris(X,at,t,y) for (t,nm,y,tag,pb) in R['ev'] if nm=='i']
    yaz2('LUX ic kirilim',r)
json.dump({k:v for k,v in ACC.items()},open('../pdf/kanit.json','w'))
for k,v in ACC.items():
    w=sum(a for a,_ in v);n=sum(b for _,b in v); print(k,'%.1f [%.1f-%.1f]'%wil(w,n),n,['%.1f'%(100*a/b) for a,b in v])
