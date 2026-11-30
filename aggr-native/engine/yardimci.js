  /* =========================== YARDIMCI (eş pilot) · VERİ YOLU =========================== */
  // Bu kadar veriyi insanın tek başına izlemesi zor. Motor bütün akışları tek düzenli özete toplar (veriOzet), her kaynağın
  // tazeliğini denetler (veriSaglik), dakikada bir kaydı tarayıcıda tutar (IndexedDB, son 14 gün, dışa aktarılabilir).
  // Yapay zekâ bağlantısı isteğe bağlı: adres ve anahtarı kullanıcı kendisi girer, yalnız bu tarayıcıda saklanır.
  // Gönderilen: yalnız piyasa özeti ve soru (kişisel veri yok). Yardımcı tavsiye vermez; veriyi, çelişkiyi ve riski anlatır.
  if (!ui.yardimci || typeof ui.yardimci !== 'object') ui.yardimci = {};
  ['adres', 'anahtar', 'model'].forEach(function (k) { if (typeof ui.yardimci[k] !== 'string') ui.yardimci[k] = ''; });
  if (ui.yardimci.bicim !== 'openai' && ui.yardimci.bicim !== 'ozel') ui.yardimci.bicim = 'ozel';
  if (ui.yardimci.kayit === undefined) ui.yardimci.kayit = true;
  var VERI_EKSIK = [
    ['Opsiyon verisi (Deribit): örtük oynaklık, çarpıklık, put/call, max pain', 'sunucu', 'Tarayıcıdan erişim engelli; sunucu toplamalı'],
    ['Stablecoin arzı (USDT/USDC basım ve yakım)', 'sunucu', 'DefiLlama; tarayıcıdan engelli'],
    ['ETF akışları (IBIT, FBTC…)', 'sunucu', 'Günlük; resmî kaynaktan sunucu toplamalı'],
    ['Makro: DXY, S&P 500, ABD 10 yıllık faiz, altın', 'sunucu', 'Kripto dışı saatlerde de etkili'],
    ['Ekonomik takvim (CPI, FOMC, istihdam)', 'sunucu', 'Olay saatlerinde oynaklık patlar'],
    ['Borsa net akışları (zincir üstü)', 'yok', 'Çoğu ücretli (Glassnode, CryptoQuant)'],
    ['Likidasyon haritası (birikmiş kaldıraç seviyeleri)', 'yok', 'Gerçekleşen likidasyonlar var; birikmiş seviye tahmini yok'],
    ['Spot ve vadeli alıcı akışının ayrımı', 'kismi', 'Spot defterler var; işlem akışında spot/vadeli ayrımı yapılmalı'],
    ['Defter geçmişi', 'kismi', 'Defter yalnız canlı, ısı haritası 30 dk; uzun kayıt sunucuda tutulmalı'],
    ['Kalıcı zaman serisi deposu', 'kismi', 'Dakikalık kayıt artık tarayıcıda (14 gün); asıl depo Jev AI sunucusunda olmalı'],
    ['Saat eşitleme', 'kismi', 'Bilgisayar saati kayabiliyor; borsa saatine göre düzeltilmeli']
  ];
  function vYuz(v, d) { return v === null || v === undefined || !isFinite(v) ? null : +(+v).toFixed(d === undefined ? 2 : d); }
  function vPay(al, sat) { return al + sat > 0 ? vYuz(100 * al / (al + sat), 1) : null; }
  function vFark(a, b) { return a > 0 && b > 0 ? (a / b - 1) * 100 : null; }
  /** bütün akışlardan tek, düzenli piyasa özeti (yapay zekâya bağlam, kayda satır) */
  function veriOzet() {
    var P = piyasa || {}, su = simdi(), mid = dFiyat(), a5 = akisNet(5), a60 = akisNet(60), dg = mid > 0 ? dengeAl(mid) : null;
    var lk = liks.filter(function (x) { return x.t > su - 900000; }), bu = buyuk.filter(function (x) { return x.t > su - 900000; });
    var top = function (l, f) { return Math.round(l.reduce(function (s, x) { return s + (f(x) ? x.usd : 0); }, 0)); };
    var gs = [];
    ui.gst.forEach(function (I) { if (I.gizli) return; var G = GST[I.tur]; if (!G || !G.deger || !G.hesap) return; try { var D = gstVeri(I, gstAyar(I)); if (!D) return; var v = G.deger(D, bars.length - 1); if (v && v.length) gs.push({ ad: G.kisa, deger: v.map(function (z) { return String(z[0]); }).join(' · ') }); } catch (e) { /* */ } });
    return {
      zaman: new Date(su).toISOString(), sembol: SEM.ad, pazar: SEM.pazar, zamanDilimi: zdYaz(tf),
      fiyat: { son: vYuz(mid, 6), degisim24sYuzde: P.tk ? vYuz(vFark(P.tk.son, P.tk.ac)) : null, hacim24sUsd: P.tk ? Math.round(P.tk.hacim) : null, gunVwap: gun.profil ? vYuz(gun.profil.vwap, 6) : null, gunPoc: gun.profil ? gun.profil.poc : null, degerAlani: gun.profil ? [gun.profil.val, gun.profil.vah] : null, oncekiGunPoc: gun.once ? gun.once.poc : null },
      akis: { son5dkAlisPayiYuzde: vPay(a5.al, a5.sat), son5dkNetUsd: Math.round(a5.al - a5.sat), son60dkAlisPayiYuzde: vPay(a60.al, a60.sat), son60dkNetUsd: Math.round(a60.al - a60.sat), eldekiDakika: (function () { var en = Infinity; for (var k in akis) en = Math.min(en, +k); return isFinite(en) ? Math.min(120, Math.floor(su / 60000) - en + 1) : 0; })() },
      defter: dg ? { alisPayiYuzde_05: vPay(dg[0].b, dg[0].a), alisPayiYuzde_1: vPay(dg[1].b, dg[1].a), alisPayiYuzde_2: vPay(dg[2].b, dg[2].a) } : null,
      turev: { fonlamaOkxYuzde: P.fonO ? vYuz(P.fonO.r * 100, 4) : null, fonlamaBinanceYuzde: P.fonB ? vYuz(P.fonB.r * 100, 4) : null, bazYuzde: P.fonB ? vYuz(vFark(P.fonB.isaret, P.fonB.endeks), 3) : null, kalabalikLongYuzde: P.kalabalik ? vYuz(P.kalabalik * 100, 1) : null, buyuklerLongYuzde: P.buyukler ? vYuz(P.buyukler * 100, 1) : null, oi1sYuzde: vYuz(oiDegisim(3600)), oi4sYuzde: vYuz(oiDegisim(14400)), oi24sYuzde: vYuz(oiDegisim(86400)), coinbasePrimiYuzde: P.cb && P.fonB ? vYuz(vFark(P.cb.p, P.fonB.endeks), 3) : null },
      likidasyon15dk: { longUsd: top(lk, function (x) { return x.side < 0; }), shortUsd: top(lk, function (x) { return x.side > 0; }) },
      buyukIslem15dk: { alisUsd: top(bu, function (x) { return x.side > 0; }), satisUsd: top(bu, function (x) { return x.side < 0; }), adet: bu.length },
      gostergeler: gs,
      haberler: haberler.slice(0, 3).map(function (h) { return { zaman: new Date(h.t).toISOString().slice(11, 16), baslik: h.tr || h.baslik }; })
    };
  }
  /** her kaynağın tazeliği: ok / gecikmeli / yok */
  function veriSaglik() {
    var P = piyasa || {}, su = simdi(), l = [], kay = function (ad, yas, esik, not) { l.push({ ad: ad, durum: yas === null ? 'yok' : yas <= esik ? 'ok' : 'gec', yas: yas, not: not || '' }); };
    var ok = 0, top = 0; for (var k in feeds) { if (!feeds[k].book) continue; top++; if (feeds[k].book.ok && su - feeds[k].book.t < 20000) ok++; }
    l.push({ ad: 'Emir defterleri', durum: ok >= Math.min(3, top) ? 'ok' : ok ? 'gec' : 'yok', yas: null, not: ok + ' / ' + top + ' borsa canlı' });
    kay('İşlem akışı (bütün borsalar)', sonFiyat.t ? su - sonFiyat.t : null, 15000, 'aggr akışı');
    var e = derin[SEM.pazar + ':' + tf]; l.push({ ad: 'Mum geçmişi (göstergeler)', durum: e && e.hazir ? 'ok' : e && e.hata ? 'yok' : 'gec', yas: null, not: e && e.hazir ? e.l.length + ' kapanmış mum' : e && e.hata ? e.hata : 'yükleniyor' });
    var Z = mdOzet(); l.push({ ad: 'Mum deposu (bu tarayıcı)', durum: Z.hata && !Z.indirme ? 'yok' : 'ok', yas: null, not: Z.mum + ' mum · ' + Z.piyasa + ' piyasa' + (Z.onbellek ? ' · ' + Z.onbellek + ' tarayıcıdan' : '') + (Z.aggrYama ? ' · ' + Z.aggrYama + ' eksik mum tamamlandı' : '') + (Z.dolgu ? ' · ' + Z.dolgu + ' boş mum düz dolduruldu' : '') + (Z.hata ? ' · ' + Z.hata + ' hata' : '') });
    l.push({ ad: 'Fonlama, işaret ve endeks', durum: P.fonB || P.fonO ? 'ok' : 'yok', yas: null, not: [P.fonO ? 'OKX' : '', P.fonB ? 'Binance' : ''].filter(Boolean).join(' + ') || 'yok' });
    kay('Açık pozisyon (OI)', oiGecmis.length ? su - oiGecmis[oiGecmis.length - 1].t : null, 120000, oiGecmis.length > 100 ? '24 saat geçmişli' : 'geçmiş az');
    l.push({ ad: 'Uzun / kısa oranı', durum: P.kalabalik ? 'ok' : 'yok', yas: null, not: 'Binance kalabalık ve büyükler' });
    l.push({ ad: 'Gün profili (POC, değer alanı, VWAP)', durum: gun.profil ? 'ok' : gun.hata ? 'yok' : 'gec', yas: null, not: gun.profil ? gun.mum.length + ' dakika' : gun.hata || 'yükleniyor' });
    kay('Coinbase primi', P.cb ? su - P.cb.t : null, 60000, 'yeni · ABD alıcısı');
    kay('Likidasyonlar', liks.length ? su - liks[liks.length - 1].t : null, 1800000, liks.length + ' kayıt');
    kay('Haberler', haberler.length ? su - haberler[0].t : null, 7200000, haberler.length + ' haber');
    bkAc(); l.push({ ad: 'Bölge dokunuş kaydı (bu tarayıcı)', durum: bkSay > 0 ? 'ok' : 'gec', yas: null, not: bkSay ? bkSay + ' dokunuş kayıtlı' + (bkTut ? ' · bu oturumda ' + bkTut + ' tuttu' : '') : 'ilk dokunuş bekleniyor (Followoney bölgeleri açık olmalı)' });
    l.push({ ad: 'Dakikalık kayıt (bu tarayıcı)', durum: !ui.yardimci.kayit ? 'yok' : vkHata ? 'yok' : vkDb ? 'ok' : 'gec', yas: null, not: !ui.yardimci.kayit ? 'kapalı' : vkHata || (vkSay ? vkSay + ' satır bu oturumda' : 'ilk dakika bekleniyor') });
    return l;
  }
  // ---- dakikalık kayıt (IndexedDB 'lie-veri' / 'dk'): son 14 gün
  var vkDb = null, vkSonDk = 0, vkHata = '', vkSay = 0, vkAciliyor = null;
  function vkAc() {
    if (vkDb) return Promise.resolve(vkDb);
    if (vkAciliyor) return vkAciliyor;
    vkAciliyor = new Promise(function (ok) {
      try { var q = W.indexedDB.open('lie-veri', 1); q.onupgradeneeded = function () { if (!q.result.objectStoreNames.contains('dk')) q.result.createObjectStore('dk', { keyPath: 'k' }); }; q.onsuccess = function () { vkDb = q.result; ok(vkDb); }; q.onerror = function () { vkHata = 'depo açılamadı'; ok(null); }; } catch (e) { vkHata = 'depo yok'; ok(null); }
    });
    return vkAciliyor;
  }
  function veriKayitTik() {
    if (!ui.yardimci.kayit || typeof W.indexedDB === 'undefined') return;
    var dk = Math.floor(simdi() / 60000); if (dk === vkSonDk) return; vkSonDk = dk;
    var o; try { o = veriOzet(); } catch (e) { hataYaz('veri özeti', e); return; }
    if (!(o.fiyat.son > 0)) return;
    vkAc().then(function (db) {
      if (!db) return;
      try {
        var st = db.transaction('dk', 'readwrite').objectStore('dk'); st.put({ k: SEM.pazar + '|' + dk, pazar: SEM.pazar, t: dk * 60, o: o }); vkSay++;
        if (dk % 60 === 0) { var sinir = (dk - 14 * 1440) * 60; st.openCursor().onsuccess = function (ev) { var c = ev.target.result; if (!c) return; if (c.value.t < sinir) c.delete(); c.continue(); }; }
      } catch (e) { vkHata = String(e && e.message || e).slice(0, 60); }
    });
  }
  function veriDisaAktar() {
    vkAc().then(function (db) {
      if (!db) return;
      var q = db.transaction('dk', 'readonly').objectStore('dk').getAll();
      q.onsuccess = function () { var veri = JSON.stringify({ kaynak: 'Followoney dakikalık kayıt', satir: q.result.length, kayit: q.result }), a = el('a'); a.href = URL.createObjectURL(new Blob([veri], { type: 'application/json' })); a.download = 'lie-veri-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
    });
  }
  /** kural tabanlı gözlemler: sinyal değil; verideki uyum ve çelişkiler */
  function veriGozlem(o) {
    var l = [], t = o.turev, a = o.akis, d = o.defter;
    if (t.oi1sYuzde !== null && o.fiyat.degisim24sYuzde !== null) { if (t.oi1sYuzde > 1 && a.son60dkNetUsd < 0) l.push(['Son 1 saatte açık pozisyon artarken akış satıcı ağırlıklı: yeni kısa pozisyonlar açılıyor olabilir.', 'r']); if (t.oi1sYuzde > 1 && a.son60dkNetUsd > 0) l.push(['Son 1 saatte açık pozisyon artarken akış alıcı ağırlıklı: yeni uzun pozisyonlar açılıyor olabilir.', 'b']); if (t.oi1sYuzde < -1) l.push(['Son 1 saatte açık pozisyon düşüyor: pozisyonlar kapanıyor (likidasyon ya da kâr alma).', 'i']); }
    if (d && a.son5dkAlisPayiYuzde !== null && d.alisPayiYuzde_1 !== null) { if (a.son5dkAlisPayiYuzde > 58 && d.alisPayiYuzde_1 < 42) l.push(['Piyasa emri alıcıdan geliyor ama ±%1 içinde bekleyen satış daha ağır: alım duvara çarpabilir.', 'a']); if (a.son5dkAlisPayiYuzde < 42 && d.alisPayiYuzde_1 > 58) l.push(['Piyasa emri satıcıdan geliyor ama ±%1 içinde bekleyen alış daha ağır: satış emilebilir.', 'a']); }
    if (t.fonlamaBinanceYuzde !== null && Math.abs(t.fonlamaBinanceYuzde) >= 0.03) l.push(['Fonlama yüksek (' + t.fonlamaBinanceYuzde + '%): ' + (t.fonlamaBinanceYuzde > 0 ? 'uzun' : 'kısa') + ' taraf kalabalık ve ödüyor.', 'a']);
    if (t.coinbasePrimiYuzde !== null && Math.abs(t.coinbasePrimiYuzde) >= 0.05) l.push(['Coinbase ' + (t.coinbasePrimiYuzde > 0 ? 'primli' : 'iskontolu') + ' (' + t.coinbasePrimiYuzde + '%): ABD spot alıcısı ' + (t.coinbasePrimiYuzde > 0 ? 'istekli' : 'isteksiz') + '.', t.coinbasePrimiYuzde > 0 ? 'b' : 'r']);
    var lk = o.likidasyon15dk; if (lk.longUsd + lk.shortUsd >= 2e6) l.push(['Son 15 dakikada ' + usd(lk.longUsd) + ' uzun, ' + usd(lk.shortUsd) + ' kısa likidasyon.', lk.longUsd > lk.shortUsd ? 'r' : 'b']);
    if (!l.length) l.push(['Belirgin çelişki yok. Veriler birbirini doğruluyor ya da nötr.', 'i']);
    return l;
  }
  // ---- yapay zekâ bağlantısı: 'ozel' = Jev AI / TypeSafe ({soru, ozet, sistem} → {cevap}), 'openai' = OpenAI uyumlu sohbet tamamlama
  var YZ_SISTEM = 'Sen bir kripto vadeli işlem yardımcısısın (eş pilot). Sana verilen piyasa özetini (JSON) yorumla. Kesin al-sat tavsiyesi verme; veriye dayalı gözlemleri, çelişkileri ve riskleri kısa ve sade Türkçe ile anlat. Sayıları yalnız özetten al, uydurma. Bilmediğini söyle.';
  var yzGecmis = [], yzBekle = false;
  function yzSor(soru) {
    var Y = ui.yardimci, ozet = veriOzet();
    if (!Y.adres) return Promise.reject(new Error('Bağlantı adresi girilmedi'));
    var openai = Y.bicim === 'openai', govde = openai ? { model: Y.model || undefined, temperature: 0.2, messages: [{ role: 'system', content: YZ_SISTEM }, { role: 'user', content: soru + '\n\nPiyasa özeti (JSON):\n' + JSON.stringify(ozet) }] } : { soru: soru, ozet: ozet, sistem: YZ_SISTEM, model: Y.model || undefined };
    var bas = { 'Content-Type': 'application/json' }; if (Y.anahtar) bas.Authorization = 'Bearer ' + Y.anahtar;
    return fetch(Y.adres, { method: 'POST', headers: bas, body: JSON.stringify(govde) }).then(function (r) {
      if (!r.ok) return r.text().then(function (x) { throw new Error('HTTP ' + r.status + ' ' + String(x).slice(0, 140)); });
      return r.text().then(function (x) { var j = null; try { j = JSON.parse(x); } catch (e) { return x; } return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || j.cevap || j.answer || j.text || j.output || (j.content && j.content[0] && j.content[0].text) || x; });
    });
  }

  /* ---------- panel: Özet · Veri · Bağlantı ---------- */
  function yardimciCiz(B) {
    if (!B.yk || !B.yk.isConnected) {
      B.ic.innerHTML = ''; B.yk = el('div', 'yk'); B.ic.appendChild(B.yk);
      B.yk.innerHTML = '<div class="yk-sek"><button data-s="ozet">Özet</button><button data-s="veri">Veri</button><button data-s="bag">Yapay zekâ</button></div><div class="yk-gov"></div><div class="yk-sor"><textarea rows="2" placeholder="Yardımcıya sor: örn. şu an akış ile defter uyumlu mu?"></textarea><button class="gon">Sor</button></div><div class="yk-cev"></div>';
      B.yk.querySelector('.yk-sek').addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('button'); if (!b) return; ui.yardimci.sekme = b.getAttribute('data-s'); uiKaydet(); B.ykAn = ''; yardimciCiz(B); });
      var ta = B.yk.querySelector('textarea'), gon = B.yk.querySelector('.gon');
      ta.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); gon.click(); } });
      gon.onclick = function () {
        var q = ta.value.trim(); if (!q || yzBekle) return;
        if (!ui.yardimci.adres) { yzGecmis.unshift({ s: q, c: 'Yapay zekâ bağlı değil. "Yapay zekâ" sekmesinden Jev AI / TypeSafe adresini gir. Bu arada aşağıdaki "Özeti kopyala" ile özeti elle yapıştırabilirsin.', h: true }); yzCevapYaz(B); return; }
        yzBekle = true; gon.textContent = '…'; yzGecmis.unshift({ s: q, c: 'Düşünüyor…', bek: true }); yzCevapYaz(B);
        yzSor(q).then(function (c) { yzGecmis[0] = { s: q, c: String(c) }; }, function (e) { yzGecmis[0] = { s: q, c: 'Bağlantı hatası: ' + (e && e.message || e) + '. Adres, anahtar ve sunucunun CORS izni kontrol edilmeli.', h: true }; }).then(function () { yzBekle = false; gon.textContent = 'Sor'; ta.value = ''; if (yzGecmis.length > 8) yzGecmis.length = 8; yzCevapYaz(B); });
      };
      B.ykAn = '';
      yzCevapYaz(B);
    }
    var sek = ui.yardimci.sekme || 'ozet', gov = B.yk.querySelector('.yk-gov');
    [].forEach.call(B.yk.querySelectorAll('.yk-sek button'), function (b) { b.className = b.getAttribute('data-s') === sek ? 'secili' : ''; });
    B.yk.querySelector('.yk-sor').style.display = sek === 'bag' ? 'none' : '';
    if (sek === 'bag') { if (B.ykAn !== 'bag') { B.ykAn = 'bag'; yzBagCiz(gov); } return; }
    B.ykAn = sek;
    var h = '';
    if (sek === 'ozet') {
      var o = veriOzet(), t = o.turev, a = o.akis, d = o.defter, sat = function (ad, v, son, rk) { return '<div class="yk-s"><span>' + ad + '</span><b' + (rk ? ' class="' + rk + '"' : '') + '>' + (v === null || v === undefined ? '—' : v) + (son || '') + '</b></div>'; };
      var renk = function (v, orta) { return v === null ? '' : v > orta + 5 ? 'b' : v < orta - 5 ? 'r' : ''; };
      h += '<div class="yk-k"><h5>Fiyat · ' + kac(o.sembol) + ' · ' + kac(o.zamanDilimi) + '</h5>' + sat('Son', fmtPx(o.fiyat.son)) + sat('24 saat', o.fiyat.degisim24sYuzde, '%', o.fiyat.degisim24sYuzde > 0 ? 'b' : o.fiyat.degisim24sYuzde < 0 ? 'r' : '') + sat('Gün VWAP · POC', o.fiyat.gunVwap ? fmtPx(o.fiyat.gunVwap) + ' · ' + fmtPx(o.fiyat.gunPoc) : null) + '</div>';
      h += '<div class="yk-k"><h5>Akış ve defter</h5>' + sat('Alıcı payı · 5 dk', a.son5dkAlisPayiYuzde, '%', renk(a.son5dkAlisPayiYuzde, 50)) + sat('Alıcı payı · ' + (a.eldekiDakika < 60 ? 'eldeki ' + a.eldekiDakika + ' dk' : '60 dk'), a.son60dkAlisPayiYuzde, '%', renk(a.son60dkAlisPayiYuzde, 50)) + (d ? sat('Bekleyen alış payı ±%0,5 · ±%1 · ±%2', d.alisPayiYuzde_05 + ' · ' + d.alisPayiYuzde_1 + ' · ' + d.alisPayiYuzde_2, '%') : '') + '</div>';
      h += '<div class="yk-k"><h5>Türev</h5>' + sat('Fonlama Binance · OKX', (t.fonlamaBinanceYuzde === null ? '—' : t.fonlamaBinanceYuzde) + ' · ' + (t.fonlamaOkxYuzde === null ? '—' : t.fonlamaOkxYuzde), '%') + sat('Baz (işaret / endeks)', t.bazYuzde, '%') + sat('Açık poz. 1s · 4s · 24s', [t.oi1sYuzde, t.oi4sYuzde, t.oi24sYuzde].map(function (v) { return v === null ? '—' : (v > 0 ? '+' : '') + v; }).join(' · '), '%') + sat('Uzun oranı kalabalık · büyükler', (t.kalabalikLongYuzde === null ? '—' : t.kalabalikLongYuzde) + ' · ' + (t.buyuklerLongYuzde === null ? '—' : t.buyuklerLongYuzde), '%') + sat('Coinbase primi', t.coinbasePrimiYuzde, '%', t.coinbasePrimiYuzde > 0 ? 'b' : t.coinbasePrimiYuzde < 0 ? 'r' : '') + '</div>';
      if (o.gostergeler.length) h += '<div class="yk-k"><h5>Grafikteki göstergeler</h5>' + o.gostergeler.map(function (g) { return sat(kac(g.ad), kac(g.deger)); }).join('') + '</div>';
      h += '<div class="yk-k"><h5>Gözlemler <i>sinyal değil</i></h5>' + veriGozlem(o).map(function (x) { return '<p class="yk-g ' + x[1] + '">' + kac(x[0]) + '</p>'; }).join('') + '</div>';
      h += '<div class="yk-alt"><button class="kop">Özeti kopyala</button><span>Yapay zekâya bağlam olarak giden özet</span></div>';
    } else {
      var S = veriSaglik();
      h += '<div class="yk-k"><h5>Veri sağlığı</h5>' + S.map(function (x) { return '<div class="yk-v"><i class="' + x.durum + '"></i><span>' + kac(x.ad) + '</span><em>' + kac(x.not) + (x.yas !== null ? ' · ' + (x.yas < 60000 ? Math.round(x.yas / 1000) + ' sn' : Math.round(x.yas / 60000) + ' dk') : '') + '</em></div>'; }).join('') + '</div>';
      h += '<div class="yk-k"><h5>Eksikler <i>daha sağlıklı analiz için</i></h5>' + VERI_EKSIK.map(function (x) { return '<div class="yk-v"><i class="' + (x[1] === 'kismi' ? 'gec' : x[1] === 'sunucu' ? 'sv' : 'yok') + '"></i><span>' + kac(x[0]) + '</span><em>' + kac(x[2]) + '</em></div>'; }).join('') + '<p class="yk-n">Mavi: Jev AI sunucusu toplamalı (tarayıcıdan erişilemiyor). Sarı: kısmen var. Gri: yok.</p></div>';
      h += '<div class="yk-alt"><button class="ind">Kaydı indir (JSON)</button><button class="bki">Bölge dokunuşlarını indir</button><button class="kyt">' + (ui.yardimci.kayit ? 'Kaydı durdur' : 'Kaydı başlat') + '</button></div>';
    }
    if (gov.__h !== h) {
      gov.__h = h; gov.innerHTML = h;
      var kop = gov.querySelector('.kop'); if (kop) kop.onclick = function () { try { navigator.clipboard.writeText(JSON.stringify(veriOzet(), null, 1)); kop.textContent = 'Kopyalandı'; setTimeout(function () { kop.textContent = 'Özeti kopyala'; }, 1500); } catch (e) { /* */ } };
      var ind = gov.querySelector('.ind'); if (ind) ind.onclick = veriDisaAktar;
      var bki = gov.querySelector('.bki'); if (bki) bki.onclick = bolgeDisaAktar;
      var kyt = gov.querySelector('.kyt'); if (kyt) kyt.onclick = function () { ui.yardimci.kayit = !ui.yardimci.kayit; uiKaydet(); gov.__h = ''; yardimciCiz(B); };
    }
  }
  function yzCevapYaz(B) {
    var c = B.yk && B.yk.querySelector('.yk-cev'); if (!c) return;
    c.innerHTML = yzGecmis.map(function (x) { return '<div class="yk-q"><b>' + kac(x.s) + '</b><p class="' + (x.h ? 'h' : x.bek ? 'bek' : '') + '">' + kac(x.c).replace(/\n/g, '<br>') + '</p></div>'; }).join('');
  }
  function yzBagCiz(gov) {
    var Y = ui.yardimci;
    gov.__h = '';
    gov.innerHTML = '<div class="yk-k"><h5>Yapay zekâ bağlantısı</h5>' +
      '<p class="yk-n">Jev AI / TypeSafe veri motorunun adresini gir. Motor bu ekranın piyasa özetini bağlam olarak alır, sorularını yanıtlar. Anahtar yalnız bu tarayıcıda saklanır; özet kişisel veri içermez.</p>' +
      '<label>Biçim<select class="bc"><option value="ozel">Jev AI / TypeSafe (soru + özet → cevap)</option><option value="openai">OpenAI uyumlu sohbet tamamlama</option></select></label>' +
      '<label>Adres<input class="ad" placeholder="https://… /yardimci"></label><label>Model (isteğe bağlı)<input class="md" placeholder="model adı"></label><label>Anahtar (isteğe bağlı)<input class="an" type="password" placeholder="Bearer anahtarı"></label>' +
      '<div class="yk-alt"><button class="kay">Kaydet</button><button class="dn">Bağlantıyı dene</button><span class="snc"></span></div></div>' +
      '<div class="yk-k"><h5>Jev AI motoru için sözleşme</h5><p class="yk-n">İstek: POST, JSON {soru, ozet, sistem, model}. Yanıt: JSON {cevap} ya da düz metin. Sunucu CORS ile aggr.trade adresine izin vermeli.</p></div>';
    var q = function (s) { return gov.querySelector(s); };
    q('.bc').value = Y.bicim; q('.ad').value = Y.adres; q('.md').value = Y.model; q('.an').value = Y.anahtar;
    [].forEach.call(gov.querySelectorAll('input,select'), function (x) { x.addEventListener('keydown', function (ev) { ev.stopPropagation(); }); });
    var kaydet = function () { Y.bicim = q('.bc').value; Y.adres = q('.ad').value.trim(); Y.model = q('.md').value.trim(); Y.anahtar = q('.an').value.trim(); uiKaydet(); };
    q('.kay').onclick = function () { kaydet(); q('.snc').textContent = 'Kaydedildi'; };
    q('.dn').onclick = function () { kaydet(); q('.snc').textContent = 'Deneniyor…'; yzSor('Bağlantı denemesi: tek cümleyle piyasa özetinin sembolünü ve son fiyatını söyle.').then(function (c) { q('.snc').textContent = 'Bağlı ✓ ' + String(c).slice(0, 60); }, function (e) { q('.snc').textContent = 'Olmadı: ' + String(e && e.message || e).slice(0, 80); }); };
  }
