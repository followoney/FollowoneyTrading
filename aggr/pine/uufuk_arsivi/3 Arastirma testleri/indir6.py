import sys,numpy as np
from kl import *
s=sys.argv[1]; X=kl(s,'1h',S(2021,1),S(2026,11)); np.save('y_'+s+'_1h.npy',np.array(X)); print(s,len(X),flush=True)
