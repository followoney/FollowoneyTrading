import numpy as np, time, os
from kl import kl,S,end
for sym in ['ETHUSDT','SOLUSDT','XRPUSDT','BNBUSDT','ADAUSDT','LTCUSDT']:
    f=f'{sym}_1d.npy'
    if not os.path.exists(f):
        a=kl(sym,'1d',S(2018),end); np.save(f,a); print(f,a.shape,flush=True)
