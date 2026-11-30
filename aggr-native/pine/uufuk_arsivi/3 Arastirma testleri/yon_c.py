# ÖN KAYIT: Mutabakat = merdivendeki işaretli korelasyonların ortalaması (−1..+1). Günlük, long/nakit, işaret t kapanışında, uygulama t+1.
# Geliştirme: BTC, ETH 2018–2022. Sınav: SOL XRP BNB ADA LTC tüm dönem + BTC ETH 2023–2026. Merdiven 20–200 (8), eşik 0 sabit.
# Geçer: sınavda eşit ağırlıklı portföy Sharpe > al-tut VE maks düşüş < al-tut; coin bazında Sharpe'ı al-tuttan iyi olan ≥ 5/7.
# Maliyet: pozisyon değişimi başına 6 bp.
import numpy as np
from motor import ladder
def cons(y,LAD):
    N=len(y); i=np.arange(N); y0=y-y[0]; c1=np.cumsum(y0); c2=np.cumsum(i*y0); c3=np.cumsum(y0*y0)
    at=lambda c,k: np.where(k>=0,c[np.maximum(k,0)],0.0); R=[]
    for L in LAD:
        s=i-L+1; Sy=c1-at(c1,s-1); Sxy=(c2-at(c2,s-1))-s*Sy; Syy=c3-at(c3,s-1)
        xm=(L-1)/2; sxx=L*(L*L-1)/12; cov=Sxy-xm*Sy; sst=np.maximum(Syy-Sy*Sy/L,1e-18)
        r=cov/np.sqrt(sxx*sst); R.append(np.where(s>=0,r,np.nan))
    return np.mean(R,0)
