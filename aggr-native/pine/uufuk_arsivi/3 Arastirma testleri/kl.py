import urllib.request, json, time, sys, os
import numpy as np
def kl(sym, tf, start, end):
    out=[]; t=start
    while t<end:
        u=f"https://data-api.binance.vision/api/v3/klines?symbol={sym}&interval={tf}&startTime={t}&endTime={end}&limit=1000"
        for k in range(4):
            try:
                d=json.load(urllib.request.urlopen(u,timeout=30)); break
            except Exception as e: time.sleep(2); d=[]
        if not d: break
        out+= [[x[0]//1000,float(x[1]),float(x[2]),float(x[3]),float(x[4]),float(x[5])] for x in d]
        t=d[-1][0]+1
        if len(d)<1000: break
        time.sleep(0.12)
    return np.array(out)
S=lambda y,m=1:int(time.mktime((y,m,1,0,0,0,0,0,0)))*1000
end=int(time.time()*1000)
