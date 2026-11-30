curl -s -m 60 -X POST "https://pine-facade.tradingview.com/pine-facade/translate_light?user_name=Guest&v=3" -H "Referer: https://www.tradingview.com/" -H "Origin: https://www.tradingview.com" -F "source=<$1" > derle.json
python -X utf8 - <<'P'
import json
d=json.load(open('derle.json',encoding='utf-8'))
r=d.get('result',{})
print('success',d.get('success'),d.get('reason','')[:800] if isinstance(d.get('reason'),str) else d.get('reason'))
for k in ('errors','errors2','warnings','warnings2'):
    for e in (r.get(k) or []): print(k,e.get('start'),e.get('message','')[:300])
P
