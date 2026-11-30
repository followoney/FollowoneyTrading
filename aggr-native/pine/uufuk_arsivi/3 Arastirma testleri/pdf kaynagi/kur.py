import json,re,sys,html,subprocess,os,collections
import mistune,fitz
sys.stdout.reconfigure(encoding='utf-8')
H=os.path.dirname(os.path.abspath(__file__)); os.chdir(H)
E=json.load(open('E2.json',encoding='utf-8'))
for i,e in enumerate(E,1): e['no']=i
md=mistune.create_markdown(escape=False,plugins=['table','strikethrough'])
esc=html.escape
# ---- sohbetteki rapor bolumleri
R=[t for n,k,t in json.load(open('tr.json',encoding='utf-8')) if n==1117][0]
R=R.replace('🖼','[resim]').replace(' ✔',' ✔')
bol=re.split(r'^## (\d)\. .*$',R,flags=re.M); bol={bol[i]:bol[i+1].strip().rstrip('-').strip() for i in range(1,len(bol),2)}
def alt(t,ek):  # ### 2.1 -> numara atar, **baslik** satirlari kalir
    return re.sub(r'^### (?:\d\.\d )?(.*)$',lambda m:'## '+m.group(1),t,flags=re.M)
rap=alt(bol['2'],0)+'\n\n## Explorer (tarama) ve filtreler\n\n'+bol['3']+'\n\n'+alt(bol['4'],0)
rap=rap.replace('## Yöntemi','## MTF yöntemi').replace('**Yalnız dizinde olanlar:**','**Yalnız Ek A\'da olanlar:**').replace('dizinde)','Ek A\'da)').replace('Ayrıca dizinde:','Ayrıca Ek A\'da:')
rap=re.sub(r"`uufuk`(?=(\w*))",lambda m:"uufuk"+("'" if m.group(1) else ""),rap)
atf=re.sub(r"`uufuk`(?=(\w*))",lambda m:"uufuk"+("'" if m.group(1) else ""),bol["5"]).replace("üç arşiv sayfasında 99 ilgili mesaj buldum","üç arşiv sayfasında 99 ilgili mesaj bulundu").replace("(dosyaları indirmedim)","(dosyalar indirilmedi)")
atf=atf.replace('Bulamadığım yerler','Bulunamayan yerler')
# ---- bolumler
M=open('metin.txt',encoding='utf-8').read()
parca=re.split(r'^@@BOLUM (\w+) (.*)$',M,flags=re.M)[1:]
B=[(parca[i],parca[i+1].strip(),parca[i+2]) for i in range(0,len(parca),3)]
def grafik(m):
    ad,yazi=m.group(1),m.group(2); svg=open(f'g/{ad}.svg',encoding='utf-8').read(); svg=svg[svg.index('<svg'):]
    # ayni sayfada id cakismasin
    svg=re.sub(r'id="([^"]+)"',rf'id="{ad}_\1"',svg); svg=re.sub(r'(xlink:href="#|url\(#)',rf'\g<1>{ad}_',svg)
    svg=re.sub(r'<svg ([^>]*?)width="[^"]+" height="[^"]+"',r'<svg \1',svg,1) if 'width=' in svg[:400] else svg
    return f'\n\n<figure>{svg}<figcaption>{yazi}</figcaption></figure>\n\n'
def coz(t):
    t=t.replace('@@RAPOR',rap).replace('@@ATIF',atf)
    G={}
    def sakla(m): k=f'XXGRAFIK{len(G)}XX'; G[k]=grafik(m); return '\n\n'+k+'\n\n'
    t=re.sub(r'^@@GRAFIK (\w+) (.*)$',sakla,t,flags=re.M)
    h=md(t)
    for k,v in G.items(): h=h.replace(f'<p>{k}</p>',v)
    return h
TOC=[]; govde=''
for n,(id_,ad,t) in enumerate(B,1):
    h=coz(t); s=[0]
    def h2(m):
        s[0]+=1; i=f'{id_}_{s[0]}'; TOC.append((2,f'{n}.{s[0]}',re.sub('<.*?>','',m.group(1)),i)); return f'<h2 id="{i}"><span class="no">{n}.{s[0]}</span> {m.group(1)}</h2>'
    TOC.append((1,str(n),ad,id_)); h=re.sub(r'<h2>(.*?)</h2>',h2,h)
    govde+=f'<section class="bolum {id_}"><h1 id="{id_}"><span class="no">{n}</span>{esc(ad)}</h1>{h}</section>'
# ---- Ek A
sira=[k for k,_ in collections.Counter(e['k'] for e in E).most_common()]; sira=[k for k in sira if k!='Diğer']+['Diğer']
KS={'Eski Matriks (2013–17)':'Eski Matriks','Yeni Matriks (2017–19)':'Yeni Matriks','MTF başlığı (2017–19)':'MTF','MetaStock başlığı (2017–19)':'MetaStock'}
TOC.append((1,'A','Ek A: 539 formül kaydı','ekA')); ek=''
for j,k in enumerate(sira,1):
    L=[e for e in E if e['k']==k]; L.sort(key=lambda e:(e['d'],e['no'])); i=f'ekA_{j}'; TOC.append((2,f'A.{j}',f'{k} ({len(L)})',i))
    ek+=f'<h2 id="{i}" class="kat"><span class="no">A.{j}</span> {esc(k)} <span class="say">{len(L)} kayıt</span></h2><div class="kol">'
    for e in L:
        d='.'.join(reversed(e['d'].split('-'))); res=' '.join(f'<a href="{esc(u)}">resim{" "+str(q) if len(e["i"])>1 else ""}</a>' for q,u in enumerate(e['i'],1))
        ek+=f'<div class="kay{" kisa" if len(e["c"])<1100 and e["c"].count(chr(10))<22 else ""}"><div class="kb"><b>{e["no"]}</b>{"<i>"+esc(e["ad"])+"</i>" if "ad" in e else ""}<span>{d}</span><span>{KS[e["s"]]} {esc(e["n"])}</span><a href="{esc(e["l"])}">kaynak</a>{res}</div><div class="kt">{esc(e["t"])}</div><pre>{esc(e["c"])}</pre></div>'
    ek+='</div>'
ek=f'<section class="bolum"><h1 id="ekA"><span class="no">A</span>Ek A: 539 formül kaydı</h1><p>Konulara göre, kendi içinde tarih sırasıyla. Soldaki kalın sayı <b>kayıt numarasıdır</b>; aranabilir dizinde de aynıdır. Altındaki satır mesajdaki kısa nottur; bazen alıntılanan sorudur. Kod, programla mesajdan ayıklandı. Matriks\'te karşılaştırma doğruyken −1 üretir.</p>{ek}</section>'
CSS=open('stil.css',encoding='utf-8').read()
def sayfa(no):
    ic=''.join(f'<a class="t{s}" href="#{i}"><span class="tn">{n}</span><span class="ta">{esc(html.unescape(a))}</span><span class="ts">{no.get(i,"")}</span></a>' for s,n,a,i in TOC)
    return f'''<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>uufuk arşivi ve Pine çalışmaları</title><style>{CSS}</style></head><body>
<section class="kapak"><div class="ust">hisse.net · Matriks · TradingView</div><div class="ad">uufuk arşivi<br>ve Pine çalışmaları</div><p class="alt">539 formül kaydı, bu fikirlerden yazılan dört gösterge, gerçek veride aldıkları notlar ve bundan sonraki yol.</p>
<dl><div><dt>Mesaj</dt><dd>1.451</dd></div><div><dt>Formül kaydı</dt><dd>539</dd></div><div><dt>Yeni gösterge</dt><dd>4</dd></div><div><dt>Kapsanan yıllar</dt><dd>2013–2019</dd></div></dl><div class="tar">24 Kasım 2026 · kişisel çalışma arşivi</div></section>
<section class="icin"><div class="ib">İçindekiler</div>{ic}</section>{govde}{ek}</body></html>'''
CH=r'C:\Program Files\Google\Chrome\Application\chrome.exe'
def bas(no,cikti):
    open('belge.html','w',encoding='utf-8').write(sayfa(no))
    subprocess.run([CH,'--headless=new','--disable-gpu','--no-first-run',f'--user-data-dir={H}\\chr','--no-pdf-header-footer','--generate-pdf-document-outline',f'--print-to-pdf={H}\\{cikti}','file:///'+H.replace('\\','/')+'/belge.html'],check=True,timeout=280,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def yerler(pdf):
    d=fitz.open(pdf); out={}; hedef=[]
    for p in range(1,5):
        for l in d[p].get_links():
            if l['kind'] in (fitz.LINK_GOTO,fitz.LINK_NAMED): hedef.append((p,l['from'].y0,l['page']))
    ids=[i for *_,i in TOC]; hedef=sorted(hedef)[:len(ids)]
    for i,(p,y,g) in zip(ids,hedef): out[i]=g+1
    return out,d.page_count,len(hedef)
if __name__=='__main__':
    bas({},'p1.pdf'); no,n,h=yerler('p1.pdf'); print('tur1',n,'sayfa',h,'baglanti',len(TOC),'baslik')
    bas(no,'p2.pdf'); no2,n2,_=yerler('p2.pdf'); print('tur2',n2,no==no2)
    if no!=no2: bas(no2,'p2.pdf'); print('tur3',yerler('p2.pdf')[0]==no2)
    d=fitz.open('p2.pdf'); d.set_metadata({'title':'uufuk arşivi ve Pine çalışmaları','subject':'hisse.net Matriks formülleri, Pine göstergeleri, ölçümler','author':'','creator':'','producer':''}); print('yer imi',len(d.get_toc()))
    d.save('uufuk_arsivi_ve_arastirma.pdf',garbage=3,deflate=True); print(os.path.getsize('uufuk_arsivi_ve_arastirma.pdf')//1024,'KB')
