import json,re
E=json.load(open('E2.json',encoding='utf-8'))
for i in (529,530,451,519,476,172,293,432,461): print(i,E[i-1]['t'][:50],'|',E[i-1]['c'][:110].replace('\n',' '))
A={'Overal':[464,466],'AĞAÇORMAN (renko)':[443],'Zigzagson':[245,325,330,338],'Zmost':[446,486],'OtoTrend':[290,307],'Regresyon kanalı':[81,288],'OtoFibo':[7,8,440],'MOST açık formülü':[163,289,442,483,491],'MOST, oynaklığa uyan':[450,521],'Volatility Stop':[534],'Sniper':[392],'QQE':[220,520],'SuperTrend':[121,122,123,175,391],'OTT':[533],'MACD fiyat üstünde':[169],'Squeeze':[525],'UUFUK / MA Trend Filter':[405,406,409],'ARSI':[277],'WaveTrend':[529,530],'VWAP':[476],'MIDAS (tarihten başlayan VWAP)':[451],'Inverse Fisher RSI':[293,294,295,432,461]}
for e in E: e.pop('ad',None)
for a,l in A.items():
    for i in l: E[i-1]['ad']=a
json.dump(E,open('E2.json','w',encoding='utf-8'),ensure_ascii=False); print(sum('ad' in e for e in E),'ad')
