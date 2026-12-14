  /* =========================== FİYAT DOĞRULAMA: grafik fiyatı ↔ OKX ↔ dış dünya, ayrıştırılmış sapma =========================== */
  // Kullanıcının "OKX'te gördüğüm fiyat grafiktekiyle aynı değil" sorusunun ölçülebilir cevabı. Fark beş bağımsız terime ayrılır:
  //   grafik − CoinGecko(USD) = [grafik − OKX son işlem]      veri / ekran gecikmesi (hata olan TEK terim; ≈ 0 olmalı)
  //                           + [OKX vadeli − OKX spot]        baz: vadeli ile spot arasındaki fark (fonlama, vade beklentisi)
  //                           + [OKX spot − OKX endeks]        tek borsa spotu ile çok borsa endeksi farkı
  //                           + [USDT → USD]                   endeks USDT cinsinden; USD sitesi için × USDT/USD kuru
  //                           + [OKX USD karşılığı − toplayıcı] toplayıcının (CoinGecko/CMC) kendi ağırlığı ve bayatlığı
  // SAAT: borsanın sunucu saatiyle bilgisayar saati arasındaki fark NTP mantığıyla ölçülür (en kısa gidiş-dönüşlü örnek, Cristian):
  //   θ = t_sunucu − (t_gönder + t_al)/2, belirsizlik ±RTT/2. simdi() bu farkla düzeltilir: mum kapanışı, yaş ve gecikme borsa saatindedir.
  // GECİKME: grafiğin her güncellemesi (fiyat, an) OKX işlem akışıyla hizalanır; ortalama mutlak farkı en küçük yapan kaydırma τ
  //   grafiğin gerçek gecikmesidir (borsa → ekran). Ekran hatası = her 20 ms'de ekranda duran fiyat ile o anki gerçek fiyat farkının ortalaması.
  // YÜK KORUYUCU: OKX işleminin borsa zamanı ile tarayıcıya varış anı (saat düzeltilmiş) farkı = akış gecikmesi. Ölçüm (6 Ara 2026):
  //   aynı anda temiz bir sekmede ~50 ms, motor + 53 piyasalı aggr sekmesinde hareketli piyasada 1–4 sn. Ana iş parçacığı boştu
  //   (MessageChannel ≈ 0,1 ms); darboğaz sekmenin saniyede binlerce WebSocket mesajı. Motor durunca gecikme kayboldu.
  //   Geri besleme: 20 sn ortancası 800 ms'yi aşarsa 11 ek defter (saniyede ~550 mesaj, en ağırı Kraken ~490) durdurulur;
  //   gecikme 60 sn boyunca 300 ms altında kalırsa yeniden açılır.
  var saatFark = 0, saatOrnek = [], saatHata = NaN, saatT = 0;
  var dg = { okxIz: [], grafikIz: [], gec: [], ref: {}, olc: null, olcT: 0, ekDurdu: false, ekT: 0, iyiT: 0 };
  function saatOlc() {
    var t0 = Date.now();
    return fetch('https://www.okx.com/api/v5/public/time').then(function (r) { return r.json(); }).then(function (j) {
      var t1 = Date.now(), ts = j && j.data && j.data[0] ? +j.data[0].ts : NaN; if (!(ts > 0)) return;
      saatOrnek.push({ rtt: t1 - t0, th: ts - (t0 + t1) / 2, t: t1 });
      saatOrnek = saatOrnek.filter(function (x) { return t1 - x.t < 600000; }).slice(-12);
      var en = saatOrnek.slice().sort(function (a, b) { return a.rtt - b.rtt; })[0];
      saatHata = en.rtt / 2;
      if (Math.abs(en.th - saatFark) > Math.max(25, saatHata)) saatFark = Math.round(en.th); // küçük titremeyle oynamaz
      saatT = t1;
    }).catch(function () { /* */ });
  }
  function saatBaslat() { saatOrnek = []; for (var k = 0; k < 5; k++) setTimeout(saatOlc, k * 700); }
  /** OKX işlem akışından (ws) gelen her fiyat, borsa zamanıyla: son 3 dk */
  function dgOkxIslem(ts, px) { var z = dg.okxIz, su = simdi(); z.push([ts, px]); if (isFinite(saatHata)) { dg.gec.push([su, su - ts]); if (dg.gec.length > 4000 || dg.gec[0][0] < su - 20000) { while (dg.gec.length && (dg.gec.length > 4000 || dg.gec[0][0] < su - 20000)) dg.gec.shift(); } } if (z.length > 6000 || (z.length && z[0][0] < ts - 180000)) { while (z.length && (z.length > 6000 || z[0][0] < ts - 180000)) z.shift(); } }
  /** grafiğin (aggr'ın) her güncellemesi: düzeltilmiş an ve kapanış; aynı mumun yeniden çağrısı da sayılır */
  function dgGrafik(ts, c) { var z = dg.grafikIz, t = simdi(), son = z[z.length - 1]; if (son && ts < son[2]) return; z.push([t, c, ts]); while (z.length && z[0][0] < t - 180000) z.shift(); }
  function dgFiyatAn(z, t) { // t anındaki son değer (ikili arama)
    var lo = 0, hi = z.length - 1, r = -1;
    while (lo <= hi) { var m = (lo + hi) >> 1; if (z[m][0] <= t) { r = m; lo = m + 1; } else hi = m - 1; }
    return r < 0 ? NaN : z[r][1];
  }
  function dgAkis() {
    var l = dg.gec.map(function (x) { return x[1]; }).sort(function (a, b) { return a - b; });
    return l.length >= 20 ? { ort: l[l.length >> 1], p90: l[Math.floor(l.length * 0.9)], n: l.length } : null;
  }
  function yukKoru() {
    var a = dgAkis(), su = simdi(); if (!a || ui.ekDefter === false) return;
    if (!dg.ekDurdu && a.ort > 800 && su - dg.ekT > 30000) {
      dg.ekDurdu = true; dg.ekT = su; dg.iyiT = 0;
      for (var id in EK) ekKapat(id);
      anlat('yuk' + su, 'Akış ' + (a.ort / 1000).toFixed(1) + ' sn gecikiyor: 11 ek defter durduruldu (gecikme düşünce geri açılır)', T.amber, 1, 12000);
    } else if (dg.ekDurdu) {
      if (a.p90 < 300) { if (!dg.iyiT) dg.iyiT = su; } else dg.iyiT = 0;
      if (dg.iyiT && su - dg.iyiT > 60000) { dg.ekDurdu = false; dg.ekT = su; var n = 0; for (var id2 in EK) (function (x, k) { setTimeout(function () { if (feedsOn && !dg.ekDurdu) ekBagla(x); }, 500 * k); })(id2, n++); }
    }
  }
  function dgOlc() {
    yukKoru();
    var G = dg.grafikIz, O = dg.okxIz, su = simdi();
    if (G.length < 5 || O.length < 20 || SEM.borsa !== 'OKEX') { dg.olc = null; return; }
    var bas = Math.max(O[0][0] + 3000, su - 90000), egri = [], en = null;
    for (var tau = 0; tau <= 3000; tau += 50) {
      var s = 0, n = 0;
      for (var i = 0; i < G.length; i++) { if (G[i][0] < bas) continue; var p = dgFiyatAn(O, G[i][0] - tau); if (isFinite(p)) { s += Math.abs(G[i][1] - p); n++; } }
      if (n >= 5) { var e = s / n; egri.push([tau, e]); if (!en || e < en[1] - 1e-9) en = [tau, e]; }
    }
    var hata = [], adim = [];
    for (var t = bas; t < su - 300; t += 20) { var g = dgFiyatAn(G, t), q = dgFiyatAn(O, t); if (isFinite(g) && isFinite(q)) hata.push(Math.abs(g - q)); }
    for (var k = 1; k < G.length; k++) if (G[k][0] >= bas) adim.push(G[k][0] - G[k - 1][0]);
    hata.sort(function (a, b) { return a - b; }); adim.sort(function (a, b) { return a - b; });
    var son = O[O.length - 1][1];
    dg.olc = en && hata.length ? {
      gecikme: en[0], hizaliFark: en[1], ekranOrt: hata.reduce(function (a, b) { return a + b; }, 0) / hata.length, ekranP95: hata[Math.floor(hata.length * 0.95)],
      aralik: adim.length ? adim[adim.length >> 1] : NaN, bayat: su - G[G.length - 1][0], grafik: G[G.length - 1][1], okx: son, an: su, egri: egri
    } : null;
    dg.olcT = su;
  }
  function dgRefYokla() {
    var base = SEM.base, R = dg.ref, al = function (u, f) { var t0 = Date.now(); fetch(u).then(function (r) { return r.json(); }).then(function (j) { if (SEM.base === base && dg.ref === R) f(j, Date.now() - t0); }).catch(function () { /* */ }); };
    var d0 = function (j) { return j && j.data && j.data[0]; };
    al('https://www.okx.com/api/v5/market/ticker?instId=' + OKX_ID, function (j, rtt) { var d = d0(j); if (d) { R.vadeli = { p: +d.last, b: +d.bidPx, a: +d.askPx, ts: +d.ts, rtt: rtt }; var ws = dgFiyatAn(dg.okxIz, +d.ts); R.vadeli.ws = ws; } });
    al('https://www.okx.com/api/v5/market/ticker?instId=' + base + '-USDT', function (j) { var d = d0(j); if (d) R.spot = { p: +d.last, ts: +d.ts }; });
    al('https://www.okx.com/api/v5/market/index-tickers?instId=' + base + '-USDT', function (j) { var d = d0(j); if (d) R.endeks = { p: +d.idxPx, ts: +d.ts }; });
    al('https://www.okx.com/api/v5/public/mark-price?instType=SWAP&instId=' + OKX_ID, function (j) { var d = d0(j); if (d) R.isaret = { p: +d.markPx, ts: +d.ts }; });
    if (!R.kurT || simdi() - R.kurT > 30000) { R.kurT = simdi(); al('https://www.okx.com/api/v5/market/ticker?instId=USDT-USD', function (j) { var d = d0(j); if (d) R.usdt = { p: (+d.bidPx + +d.askPx) / 2 || +d.last, ts: +d.ts }; }); }
    if (!R.cgT || simdi() - R.cgT > 60000) {
      R.cgT = simdi();
      var id = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', XRP: 'ripple', DOGE: 'dogecoin', BNB: 'binancecoin', ADA: 'cardano', LINK: 'chainlink', SUI: 'sui', BCH: 'bitcoin-cash', LTC: 'litecoin', AVAX: 'avalanche-2', TRX: 'tron', TON: 'the-open-network', DOT: 'polkadot', NEAR: 'near', OP: 'optimism', UNI: 'uniswap', HYPE: 'hyperliquid', ENA: 'ethena', XMR: 'monero', ZEC: 'zcash' }[base];
      if (id) al('https://api.coingecko.com/api/v3/simple/price?ids=' + id + '&vs_currencies=usd&precision=full&include_last_updated_at=true', function (j) { var d = j && j[id]; if (d && d.usd > 0) R.cg = { p: +d.usd, ts: (+d.last_updated_at || 0) * 1000 }; });
    }
  }
  /** Ayrıştırma: her terim $ ve bp; toplamı grafik − CoinGecko farkına eşittir (eksik terim varsa null) */
  function dgAyristir() {
    var R = dg.ref, O = dg.olc, g = O ? O.grafik : sonFiyat.p, kur = R.usdt ? R.usdt.p : NaN;
    if (!(g > 0)) return null;
    var okx = O ? O.okx : R.vadeli ? R.vadeli.p : NaN, sp = R.spot ? R.spot.p : NaN, ix = R.endeks ? R.endeks.p : NaN, cg = R.cg ? R.cg.p : NaN;
    var t = [
      ['Grafik − OKX son işlem', g - okx, 'veri ve ekran gecikmesi (hata payı; ≈ 0 olmalı)'],
      ['Vadeli − spot (baz)', okx - sp, 'vadeli kontrat spotun ' + (okx >= sp ? 'üstünde' : 'altında') + ' işlem görüyor: fonlama ve vade beklentisi'],
      ['OKX spot − endeks', sp - ix, 'tek borsanın spotu ile çok borsalı endeks farkı'],
      ['USDT → USD', ix - ix * kur, 'endeks USDT cinsinden; 1 USDT = ' + (isFinite(kur) ? kur.toFixed(5) : '?') + ' $, yani USDT fiyatı USD fiyatından bu kadar yüksek görünür'],
      ['USD karşılığı − CoinGecko', ix * kur - cg, 'toplayıcının (CoinGecko/CMC) kendi borsa ağırlığı ve ' + (R.cg && R.cg.ts ? Math.round((simdi() - R.cg.ts) / 1000) + ' sn bayatlığı' : 'bayatlığı')]
    ];
    // özdeşlik: terimlerin toplamı = grafik − CoinGecko (teleskop toplam: g−okx + okx−sp + sp−ix + ix−ix·kur + ix·kur−cg)
    return { g: g, okx: okx, cg: cg, toplam: g - cg, terim: t };
  }
  function dogrulamaHtml() {
    var A = dgAyristir(), O = dg.olc, R = dg.ref; if (!A) return '';
    var bp = function (x) { return isFinite(x) && A.g > 0 ? (x >= 0 ? '+' : '−') + Math.abs(x / A.g * 1e4).toFixed(1) + ' bp' : '—'; };
    var dl = function (x) { return isFinite(x) ? (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(Math.abs(x) >= 100 ? 0 : SEM.dec !== undefined ? Math.max(1, SEM.dec) : 2) : '—'; };
    var renkS = function (x, sinir) { return !isFinite(x) ? 'var(--l-s)' : Math.abs(x) <= sinir ? 'var(--l-b)' : 'var(--l-a, #f5b94a)'; };
    var h = '<h4>FİYAT DOĞRULAMA · ' + kac(SEM.ad) + '</h4><table class="kt"><tr><th>Kaynak</th><th>Fiyat</th><th>Grafiğe göre</th></tr>';
    var sat = function (ad, p, ip) { h += '<tr title="' + kac(ip || '') + '"><td>' + ad + '</td><td>' + (isFinite(p) ? fmtPx(p) : '—') + '</td><td>' + (isFinite(p) ? bp(p - A.g) : '—') + '</td></tr>'; };
    sat('Grafik (aggr)', A.g, 'Grafiğin son mum kapanışı');
    sat('OKX vadeli son işlem', A.okx, 'OKX işlem akışı (WebSocket), grafikle aynı kontrat');
    if (R.isaret) sat('OKX işaret (mark)', R.isaret.p, 'Tasfiye ve PnL fiyatı');
    if (R.spot) sat('OKX spot ' + kac(SEM.base) + '-USDT', R.spot.p, 'OKX sitesinde spot sayfası bunu gösterir');
    if (R.endeks) sat('OKX endeks (USDT)', R.endeks.p, 'Çok borsalı spot endeksi');
    if (R.endeks && R.usdt) sat('OKX endeks (USD karşılığı)', R.endeks.p * R.usdt.p, 'endeks × USDT/USD');
    if (R.cg) sat('CoinGecko (USD)', R.cg.p, 'CoinMarketCap ile aynı türden toplayıcı fiyat');
    h += '</table><h4>SAPMA AYRIŞTIRMASI (grafik − CoinGecko)</h4><table class="kt"><tr><th>Terim</th><th>$</th><th>bp</th></tr>';
    A.terim.forEach(function (x, i) { h += '<tr title="' + kac(x[2]) + '"><td>' + x[0] + '</td><td style="color:' + (i === 0 ? renkS(x[1], Math.max(A.g * 2e-5, 1e-12)) : 'var(--l-t)') + '">' + dl(x[1]) + '</td><td>' + bp(x[1]) + '</td></tr>'; });
    h += '<tr><td><b>Toplam</b></td><td><b>' + dl(A.toplam) + '</b></td><td><b>' + bp(A.toplam) + '</b></td></tr></table>';
    var sa = isFinite(saatHata) ? (saatFark >= 0 ? '+' : '−') + Math.abs(saatFark) + ' ms (±' + Math.round(saatHata) + ')' : 'ölçülüyor';
    h += '<h4>GECİKME</h4><table class="kt">';
    h += '<tr title="Bilgisayar saati borsadan bu kadar geride (+) ya da ileride (−). Motor bunu düzeltir; Windows: Ayarlar → Saat ve dil → Şimdi eşitle."><td>Saat farkı (borsa − bilgisayar)</td><td style="color:' + renkS(saatFark, 250) + '">' + sa + '</td></tr>';
    if (O) {
      h += '<tr title="Grafik fiyatı borsa zamanındaki OKX fiyatına en iyi bu kaydırmayla oturuyor: borsadaki işlemden ekrana kadar geçen süre"><td>Uçtan uca gecikme (borsa → ekran)</td><td style="color:' + renkS(O.gecikme, 400) + '">' + O.gecikme + ' ms · kalan fark ' + dl(O.hizaliFark) + '</td></tr>';
      h += '<tr title="Grafik kaç ms\'de bir yenileniyor"><td>Ekran tazeleme</td><td style="color:' + renkS(O.aralik, 300) + '">' + (isFinite(O.aralik) ? Math.round(O.aralik) + ' ms' : '—') + '</td></tr>';
      h += '<tr title="Her an ekranda duran fiyat ile o anki gerçek OKX fiyatı farkı (son 90 sn)"><td>Ekran hatası ort / %95</td><td style="color:' + renkS(O.ekranOrt, A.g * 3e-5) + '">' + dl(O.ekranOrt).replace('+', '') + ' / ' + dl(O.ekranP95).replace('+', '') + ' $</td></tr>';
    }
    var ak = dgAkis();
    if (ak) h += '<tr title="OKX işleminin borsa zamanından bu sekmeye varışına kadar (saat farkı düzeltilmiş). Temiz bağlantıda ≈ 50–250 ms."><td>Akış gecikmesi ortanca / %90</td><td style="color:' + renkS(ak.ort, 400) + '">' + Math.round(ak.ort) + ' / ' + Math.round(ak.p90) + ' ms</td></tr>';
    h += '<tr title="Akış 0,8 sn\'den fazla gecikirse 11 ek defter durur; düzelince geri açılır"><td>Yük koruyucu</td><td style="color:' + (dg.ekDurdu ? 'var(--l-a, #f5b94a)' : 'var(--l-b)') + '">' + (ui.ekDefter === false ? 'ek defterler kapalı' : dg.ekDurdu ? 'ek defterler durduruldu' : 'normal') + '</td></tr>';
    if (R.vadeli && isFinite(R.vadeli.ws)) h += '<tr title="REST anlık fiyatı, aynı borsa anındaki WebSocket fiyatıyla karşılaştırılır: akış eksiksiz mi?"><td>Akış bütünlüğü (REST ↔ WS)</td><td style="color:' + renkS(R.vadeli.p - R.vadeli.ws, A.g * 2e-5) + '">' + dl(R.vadeli.p - R.vadeli.ws) + '</td></tr>';
    h += '</table><div class="ac">Grafik OKX vadeli (' + kac(OKX_ID) + ') son işlem fiyatıdır. OKX\'te spot sayfası ya da CoinMarketCap/CoinGecko farklı enstrüman ve para birimi gösterir; fark yukarıda terim terim ayrıştırılır. Yalnız ilk satır hatadır.</div>';
    return h;
  }
  function dogrulamaOzet() { var A = dgAyristir(); return { akis: dgAkis(), ekDurdu: dg.ekDurdu, saatFark: saatFark, saatHata: saatHata, olc: dg.olc ? Object.assign({}, dg.olc, { egri: undefined }) : null, ref: dg.ref, ayristirma: A }; }
  /** aggr'ın grafik tazeleme aralığı: 1000 ms'de fiyat saniyede bir kıpırdar (ölçüm: ort. 2,3 $ ekran hatası); 100 ms'de 0,5 $ */
  function tazelemeAyarla() {
    var hedef = +opt.tazeleme > 0 ? +opt.tazeleme : 100;
    try { var st = depo(); if (st && st.state.chart && st.state.chart.refreshRate > hedef) st.commit('chart/SET_REFRESH_RATE', hedef); } catch (e) { /* */ }
  }
  function dogrulamaSifirla() { dg = { okxIz: [], grafikIz: [], gec: [], ref: {}, olc: null, olcT: 0, ekDurdu: dg.ekDurdu, ekT: dg.ekT, iyiT: 0 }; }
  function dogrulamaBaslat() {
    saatBaslat(); dgRefYokla(); tazelemeAyarla();
    feedTimers.push(her(60000, saatOlc));
    feedTimers.push(her(5000, dgRefYokla));
    feedTimers.push(her(3000, dgOlc));
    feedTimers.push(her(30000, tazelemeAyarla));
  }
