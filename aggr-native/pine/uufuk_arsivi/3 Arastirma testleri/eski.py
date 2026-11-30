# ÖN KAYIT (24.11.2026, veri inmeden yazildi): 1s, k=8 ve k=12 ATR(100) yonlu degisim, hep-islemde. Sinav: BTC, ETH, BNB, LTC, ADA 2018-01..2020-12.
# Gecer: havuzlanmis ortalama bacak getirisi 10 bp sonrasi > 0, t > 1.65 ve en az 4/5 sembol arti.
import numpy as np, os
from kl import kl,S
for sym in ['BTCUSDT','ETHUSDT','BNBUSDT','LTCUSDT','ADAUSDT']:
    f=f'eski_{sym}_1h.npy'
    if not os.path.exists(f):
        a=kl(sym,'1h',S(2018),S(2021)); np.save(f,a); print(f,a.shape,flush=True)
