# Opera'da donan aggr'ı kurtarma (hiçbir şey silinmez)

**Neden donuyor:** Opera'daki aggr, eski LIE sürüm 11/12 çalışma alanını açmaya çalışıyor. O sürümün motor metni aggr'ın betik okuyucusunu kilitliyor. Sürüm 13 ve sonrasında bu sorun yok.

**Ne yapacağız:** aggr'ı açmadan, aynı sitenin boş bir sayfasından:
1. Donduran alanın motor göstergesiz bir kopyasını "KURTARMA" adıyla ekleyeceğiz.
2. aggr'ı ona yönlendireceğiz.

## En kolay yol (konsol gerekmez)

Opera'daki aggr'da saklamak istediğiniz başka bir çalışma alanı yoksa bu yol yeterli. Bu yol Opera'daki **bütün aggr kayıtlarını** siler.

1. `aggr.trade/manifest.json` sayfasındayken adres çubuğunun solundaki simgeye (kilit / ayar) tıklayın.
2. **Site ayarları** (Site settings) bölümüne girin ve **Verileri sil** (Clear data / Delete data) düğmesine basın.
3. `aggr.trade` adresini normal açın; aggr boş açılır.
4. ⋯ → Settings → Workspaces → New → Upload template file ile `Followoney.json` dosyasını yükleyin.

## Konsol yolu: tek satırlık kod (hiçbir şey silinmez)

1. Konsolun en altındaki **`>`** işaretinin hemen sağına tıklayın. Yazının gideceği satır orası.
2. Opera `allow pasting` yazmanızı isterse oraya yazıp Enter'a basın, sonra yeniden o satıra tıklayın.
3. Aşağıdaki **tek satırı** kopyalayın, **Ctrl+V** ile yapıştırın ve Enter'a basın:

```js
(async()=>{const db=await new Promise((o,n)=>{const r=indexedDB.open('aggr');r.onsuccess=()=>o(r.result);r.onerror=()=>n(r.error)});const h=await new Promise((o,n)=>{const q=db.transaction('workspaces').objectStore('workspaces').getAll();q.onsuccess=()=>o(q.result);q.onerror=()=>n(q.error)});const b=h.find(w=>{const m=w.states&&w.states.chart&&w.states.chart.indicators&&w.states.chart.indicators.lie_motor;return m&&Math.max(...(m.script.match(/\w+/g)||['']).map(x=>x.length))>120})||h[0];if(!b){console.log('Kayit yok: aggr.trade adresini normal acin');return}const k=JSON.parse(JSON.stringify(b));k.id='kurtarma';k.name='KURTARMA';k.createdAt=k.updatedAt=Date.now();if(k.states&&k.states.chart&&k.states.chart.indicators){delete k.states.chart.indicators.lie_motor;k.states.chart.indicatorOrder=(k.states.chart.indicatorOrder||[]).filter(x=>x!=='lie_motor')}await new Promise((o,n)=>{const t=db.transaction('workspaces','readwrite');t.objectStore('workspaces').put(k);t.oncomplete=o;t.onerror=()=>n(t.error)});localStorage.setItem('workspace','kurtarma');console.log('HAZIR - simdi aggr.trade/kurtarma adresini acin')})()
```

4. Konsolda **HAZIR** yazısını görünce `aggr.trade/kurtarma` adresini açın.
5. Eski "LIE V4" kaydını silin ve yeni şablonu yükleyin.

## Adımlar (uzun anlatım)

1. Opera'nın adres çubuğuna şunu yazıp Enter'a basın:
   `aggr.trade/manifest.json`
   Ekranda "404 Not Found" yazısı çıkacak. Doğru sayfa bu; aggr bilerek açılmıyor.

2. Klavyede **Ctrl + Shift + J** tuşlarına aynı anda basın. Sağda ya da altta "Console" (konsol) penceresi açılır.

3. Konsolun en altındaki yazı satırına tıklayın.
   - Opera, yapıştırmadan önce bir uyarı gösterip `allow pasting` yazmanızı isteyebilir. İsterse bunu yazıp Enter'a basın.

4. Aşağıdaki kodun tamamını kopyalayın, konsola yapıştırın ve Enter'a basın:

```js
(async () => {
  const db = await new Promise((ok, no) => { const r = indexedDB.open('aggr'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const hepsi = await new Promise((ok, no) => { const q = db.transaction('workspaces').objectStore('workspaces').getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const bozuk = hepsi.filter((w) => { const m = w.states?.chart?.indicators?.lie_motor; return m && Math.max(...(m.script.match(/\w+/g) || ['']).map((x) => x.length)) > 120; });
  const kaynak = bozuk[0] || hepsi[0];
  if (!kaynak) { console.log('Çalışma alanı yok: aggr.trade adresini normal açın.'); return; }
  const k = JSON.parse(JSON.stringify(kaynak));
  k.id = 'kurtarma'; k.name = 'KURTARMA'; k.createdAt = k.updatedAt = Date.now();
  if (k.states?.chart?.indicators) { delete k.states.chart.indicators.lie_motor; k.states.chart.indicatorOrder = (k.states.chart.indicatorOrder || []).filter((x) => x !== 'lie_motor'); }
  await new Promise((ok, no) => { const tx = db.transaction('workspaces', 'readwrite'); tx.objectStore('workspaces').put(k); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
  localStorage.setItem('workspace', 'kurtarma');
  console.log('HAZIR. Donduran alan sayısı: ' + bozuk.length + '. Şimdi aggr.trade/kurtarma adresini açın.');
})();
```

5. Konsolda **"HAZIR"** yazısını görünce adres çubuğuna şunu yazıp Enter'a basın:
   `aggr.trade/kurtarma`
   aggr açılacak.

6. **⋯ → Settings → Workspaces** listesinde **"LIE V4"** adlı eski kayıtları silin.
   - "KURTARMA"ya dokunmayın, şu an açık olan alan o.
   - Listeden silmek o alanı açmaz, sayfa donmaz.

7. **New → Upload template file** ile yeni şablonu yükleyin:
   `C:\Users\follo\Desktop\Trading\Followoney\aggr-native\LIE_V4.json`

8. Yeni sürüm açılınca isterseniz KURTARMA alanını da silebilirsiniz.

**Bir daha olmaması için:** Sürüm 13'ten itibaren şablonda iki önlem var:
- Testler, aggr'ın betik okuyucusunun 2 saniyeden uzun sürmesini engelliyor.
- Adrese `?lie=kapali` eklerseniz motor hiç başlamaz.
