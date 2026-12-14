  /* =========================== ZAMANLAYICI (arka planda uyumaz) =========================== */
  // Tarayıcı, arka plandaki sekmede setInterval'i dakikada bire düşürür: defter ve ısı haritası delinir. Küçük bir Worker'ın
  // tikleri düşürülmez; bütün işler ondan tetiklenir. Worker yoksa (test ortamı) setInterval yedeği çalışır.
  var sayaclar = [], sayacNo = 0, sayacIsci = null, sayacYedek = 0;
  function sayacTik() {
    var t = simdi();
    sayaclar.slice().forEach(function (s) { if (t - s.son >= s.ms - 30) { s.son = t; try { s.fn(); } catch (e) { hataYaz('sayaç', e); } } });
  }
  function sayacBasla() {
    if (sayacIsci || sayacYedek) return;
    try {
      if (typeof Worker === 'function' && typeof Blob === 'function' && typeof document !== 'undefined' && document.body) {
        sayacIsci = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},100)'], { type: 'text/javascript' })));
        sayacIsci.onmessage = sayacTik;
        sayacIsci.onerror = function () { try { sayacIsci.terminate(); } catch (e) { /* */ } sayacIsci = null; sayacYedek = setInterval(sayacTik, 100); };
        return;
      }
    } catch (e) { sayacIsci = null; }
    sayacYedek = setInterval(sayacTik, 100);
  }
  function her(ms, fn) { var s = { id: ++sayacNo, ms: ms, fn: fn, son: simdi() }; sayaclar.push(s); sayacBasla(); return s.id; }
  function herDur(id) {
    sayaclar = sayaclar.filter(function (s) { return s.id !== id; });
    if (sayaclar.length) return;
    if (sayacIsci) { try { sayacIsci.terminate(); } catch (e) { /* */ } sayacIsci = null; }
    if (sayacYedek) { clearInterval(sayacYedek); sayacYedek = 0; }
  }
  function gizliMi() { return typeof document !== 'undefined' && document.hidden === true; }

  /* =========================== ZAMAN DİLİMLERİ (saniyeden aya) =========================== */
  var ZDLER = [
    ['SANİYE', [1, 3, 5, 10, 15, 30, 45]], ['DAKİKA', [60, 120, 180, 300, 600, 900, 1800, 2700]],
    ['SAAT', [3600, 7200, 10800, 14400, 21600, 28800, 43200]], ['GÜN', [86400, 259200, 604800, 2592000]]
  ];
  var ZD_FAV = [15, 60, 180, 300, 900, 1800, 3600, 14400, 86400];
  /** kısa ad: 15sn · 5d · 4s · G · H · A (TradingView'in Türkçe kısaltmaları) */
  function zdYaz(sn) {
    sn = +sn;
    if (sn === 86400) return 'G';
    if (sn === 604800) return 'H';
    if (sn === 2592000) return 'A';
    if (sn < 60) return sn + 'sn';
    if (sn < 3600) return +(sn / 60).toFixed(2) + 'd';
    if (sn < 86400) return +(sn / 3600).toFixed(2) + 's';
    return +(sn / 86400).toFixed(2) + 'G';
  }
  function zdUzun(sn) {
    sn = +sn;
    if (sn === 604800) return '1 hafta';
    if (sn === 2592000) return '30 gün';
    return sn < 60 ? sn + ' saniye' : sn < 3600 ? +(sn / 60).toFixed(2) + ' dakika' : sn < 86400 ? +(sn / 3600).toFixed(2) + ' saat' : +(sn / 86400).toFixed(2) + ' gün';
  }
  /** "45" → dakika · "45sn" · "7d" · "2s" / "2saat" · "3g" → saniye (geçersizse 0) */
  function zdOku(metin) {
    var m = /^\s*(\d+(?:[.,]\d+)?)\s*([a-zığüşöç]*)\s*$/i.exec(String(metin || ''));
    if (!m) return 0;
    var n = parseFloat(m[1].replace(',', '.')), b = m[2].toLowerCase() || 'd';
    var BIRIM = { sn: 1, san: 1, saniye: 1, d: 60, dk: 60, dakika: 60, m: 60, s: 3600, sa: 3600, saat: 3600, h: 3600, g: 86400, gun: 86400, 'gün': 86400, hf: 604800, hafta: 604800, w: 604800, ay: 2592000 };
    if (!BIRIM[b]) return 0;
    var sn = Math.round(n * BIRIM[b]);
    return sn >= 1 && sn <= 2592000 ? sn : 0;
  }

  /* =========================== GEÇMİŞ MUMLAR: aggr'da olmayanı OKX'ten tamamla =========================== */
  // aggr sunucusu yalnız 17 OKX coininin geçmişini ve 5 sn üstü belirli dilimleri tutar; diğerleri boş açılırdı. Grafiğin geçmiş
  // isteği araya girilerek OKX'in herkese açık mumlarıyla yanıtlanır (1 sn dahil bütün dilimler, bütün OKX USDT vadelileri).
  // OKX mumunda alış/satış ayrımı YOKTUR: hacim mum yönüne yazılır ve gecmisTahmin işaretlenir (CVD gibi göstergeler uyarır).
  var aggrAsil = null, asilFetch = null, gecmisTahmin = {}, gecmisSay = 0, gecmisHata = '', gecmisDenendi = '';
  function depo() { try { return document.querySelector('#app').__vue__.$store; } catch (e) { return null; } }
  function aggrdaVar(pazar, sn) { return !!aggrAsil && aggrAsil.pazar.indexOf(pazar) >= 0 && aggrAsil.zd.indexOf(String(sn)) >= 0; }
  /** aggr'ın mum başlangıcı kuralı (floorTimestampToTimeframe) */
  function zdTaban(sn, t) {
    if (sn < 86400 && 86400 % sn !== 0) { var g0 = Math.floor(t / 86400) * 86400; return g0 + Math.floor((t - g0) / sn) * sn; }
    return Math.floor(t / sn) * sn;
  }
  /** Alt dilim mumlarını "sn" saniyelik mumlara toplar (yinelenen ve aralık dışı mumlar atılır) */
  function mumTopla(ham, sn, bas, son) {
    var m = new Map(), onceki = -1;
    ham.sort(function (a, b) { return a.t - b.t; });
    ham.forEach(function (x) {
      if (x.t === onceki || x.t < bas || x.t >= son) return;
      onceki = x.t;
      var t = zdTaban(sn, x.t), y = m.get(t);
      if (!y) m.set(t, x.tb === undefined ? { t: t, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v } : { t: t, o: x.o, h: x.h, l: x.l, c: x.c, v: x.v, tb: x.tb });
      else { if (x.h > y.h) y.h = x.h; if (x.l < y.l) y.l = x.l; y.c = x.c; y.v += x.v; if (x.tb !== undefined) y.tb = (y.tb || 0) + x.tb; }
    });
    return Array.from(m.values()).sort(function (a, b) { return a.t - b.t; });
  }
  var GECMIS_SUTUN = { time: 0, cbuy: 1, close: 2, csell: 3, high: 4, lbuy: 5, low: 6, lsell: 7, market: 8, open: 9, vbuy: 10, vsell: 11 };
  function gecmisSatir(x, pazar) { var al = x.tb !== undefined ? x.tb : x.c >= x.o ? x.v : 0, sat = x.v - al; return [x.t, al > 0 ? 1 : 0, x.c, sat > 0 ? 1 : 0, x.h, 0, x.l, 0, pazar, x.o, al, sat]; }
  function jsonYanit(j) { return new Response(JSON.stringify(j), { status: 200, headers: { 'content-type': 'application/json' } }); }
  /** grafiğin geçmiş isteğini mum deposundan yanıtlar (deliksiz, tarayıcıda saklı) */
  function gecmisYanit(pazar, sn, bas, son) {
    return mdAl(pazar, sn, bas, son, { oncelik: 0 }).then(function (l) {
      gecmisSay += l.length; gecmisHata = '';
      if (l.length) gecmisTahmin[pazar + ':' + sn] = l[0].tb === undefined;
      return jsonYanit({ format: 'point', columns: GECMIS_SUTUN, results: l.map(function (x) { return gecmisSatir(x, pazar); }) });
    }).catch(function (e) { gecmisHata = String(e && e.message || e); throw e; });
  }
  // aggr sunucusu düşük dilimlerde geçmişi kısa tutar (ölçülen: 1 dk ~3,5 gün, 5 dk ~15 gün). Sınıra denk gelen istekte
  // yarım cevap verir; eskiden yarım cevap olduğu gibi geçip grafikte delik bırakırdı. Şimdi cevaptaki her mum yeri
  // denetlenir, eksikler depodan (borsanın kendi mumlarından) tamamlanıp zaman sırasıyla araya konur.
  function gecmisTamamla(r, j, pz, sn, bas, son) {
    if (!mdOnbellekli(sn)) return Promise.resolve(r);
    var c = j.columns || GECMIS_SUTUN, ti = c.time !== undefined ? c.time : 0, H = zdTaban(sn, simdi() / 1000), ust = Math.min(son, H), gor = {}, bos = [];
    var zamani = function (x) { return Array.isArray(x) ? +x[ti] : +x.time / 1000; };
    j.results.forEach(function (x) { var t = zamani(x); if (t > 0) gor[zdTaban(sn, t)] = 1; });
    for (var t = zdTaban(sn, bas), g = 0; t < ust && g < 50000; t = zdSonraki(sn, t), g++) if (!gor[t]) mdAralikEkle(bos, t, zdSonraki(sn, t));
    if (!bos.length) return Promise.resolve(r);
    return mdAl(pz, sn, bos[0][0], bos[bos.length - 1][1], { oncelik: 0 }).then(function (l) {
      var ek = l.filter(function (x) { if (gor[x.t]) return false; for (var i = 0; i < bos.length; i++) if (x.t >= bos[i][0] && x.t < bos[i][1]) return true; return false; });
      if (!ek.length) return r;
      md.say.aggrYama += ek.length;
      if (ek.some(function (x) { return x.tb === undefined; })) gecmisTahmin[pz + ':' + sn] = true;
      var n = 0; for (var k in c) n = Math.max(n, c[k] + 1);
      var yeni = ek.map(function (x) { var s = gecmisSatir(x, pz), a = new Array(n); for (var k2 in GECMIS_SUTUN) if (c[k2] !== undefined) a[c[k2]] = s[GECMIS_SUTUN[k2]]; return a; });
      var j2 = {}; for (var k3 in j) j2[k3] = j[k3];
      j2.results = j.results.concat(yeni).sort(function (a, b) { return zamani(a) - zamani(b); }); // aggr satırların artan sırada gelmesini ister
      return jsonYanit(j2);
    }, function () { return r; });
  }
  /** aggr'ın geçmiş isteğine araya gir (tek piyasa isteyenlerde: grafik hep tek piyasadır) */
  function gecmisKur() {
    var st = depo();
    if (!st || !st.state.app) return false;
    if (!aggrAsil) {
      if (!st.state.app.historicalMarkets.length || !st.state.app.apiSupportedTimeframes.length) return false;
      aggrAsil = W.__lieAsil || (W.__lieAsil = { pazar: st.state.app.historicalMarkets.slice(), zd: st.state.app.apiSupportedTimeframes.slice() });
    }
    if (!st.__lieBildirim) { // zaman dilimi değişince ekranın ortasında çıkan "Fetching N bars" kutusu gösterilmez (kullanıcı istedi)
      st.__lieBildirim = true; var asilD = st.dispatch;
      st.dispatch = function (tip, yuk) { if (tip === 'app/showNotice' && yuk && /^fetching-/.test(String(yuk.id || ''))) return Promise.resolve(); return asilD.apply(this, arguments); };
    }
    if (asilFetch) return true;
    asilFetch = W.__lieAsilFetch || (W.__lieAsilFetch = W.fetch);
    W.fetch = function (u) {
      var adr = typeof u === 'string' ? u : (u && u.url) || '', m = /\/historical\/(\d+)\/(\d+)\/(\d+)\/([^?]+)$/.exec(adr), pz = '';
      if (!m) return asilFetch.apply(W, arguments);
      try { pz = decodeURIComponent(m[4]); } catch (e) { pz = m[4]; }
      if (pz.indexOf('+') >= 0 || !pazarOku(pz)) return asilFetch.apply(W, arguments);
      var sn = Math.round(+m[3] / 1000), bas = +m[1] / 1000, son = +m[2] / 1000;
      if (rp.on && pz === rp.pazar) return rpGecmis(pz, sn, bas, son); // oynatma: geçmiş, oynatma saatini aşmaz
      var kendi = function () { return gecmisYanit(pz, sn, bas, son); };
      if (!aggrdaVar(pz, sn)) return kendi();
      return asilFetch.apply(W, arguments).then(function (r) {
        return r.clone().json().then(function (j) { return j && j.format === 'point' && j.results && j.results.length ? gecmisTamamla(r, j, pz, sn, bas, son) : kendi(); }, kendi);
      }, kendi);
    };
    return true;
  }
  function gecmisGeriAl() { if (asilFetch) { W.fetch = asilFetch; asilFetch = null; } }
  /** aggr'a "bu piyasa / bu dilim var" de; yoksa geçmiş isteğini hiç göndermez */
  function gecmisBildir(pz, sn) {
    if (!gecmisKur()) return false;
    var st = depo(), A = st.state.app, degisti = false;
    if (A.historicalMarkets.indexOf(pz) < 0) { st.commit('app/SET_HISTORICAL_MARKETS', A.historicalMarkets.concat([pz])); degisti = true; }
    if (sn && A.apiSupportedTimeframes.indexOf(String(sn)) < 0) { st.commit('app/SET_API_SUPPORTED_TIMEFRAMES', A.apiSupportedTimeframes.concat([String(sn)]).join(',')); degisti = true; }
    return degisti;
  }
  /** sayfa, aggr'da geçmişi olmayan bir sembol/dilimle açıldıysa geçmişi şimdi iste */
  function gecmisTazele() {
    if (!ch || !ch.refreshMarkets) return;
    var sn = ch.timeframe || tf, an = SEM.pazar + ':' + sn;
    if (gecmisDenendi === an) return;
    var d = gecmisBildir(SEM.pazar, sn);
    if (!aggrAsil) return;
    gecmisDenendi = an;
    if (d) Promise.resolve(ch.refreshMarkets()).then(function () { ch.hasReachedEnd = false; ch.fetch(); }).catch(function (e) { hataYaz('geçmiş', e); });
  }
  // Hızlı art arda seçimde aggr her geçişte mumları baştan kurar (~250 ms). Bu sürede gelen seçimler biriktirilmez:
  // yalnız en son seçilen dilim, önceki geçiş bitince uygulanır.
  var zdSonT = 0, zdBekleyen = 0, zdZam = null;
  function zamanDilimi(sn) {
    if (!(sn > 0)) return;
    etkilesimBildir();
    var bek = 350 - (perf() - zdSonT);
    if (bek > 0) {
      zdBekleyen = sn;
      if (!zdZam) zdZam = setTimeout(function () { zdZam = null; var s = zdBekleyen; zdBekleyen = 0; if (s) zdUygula(s); }, bek);
      return;
    }
    zdUygula(sn);
  }
  function zdUygula(sn) {
    var st = depo();
    if (!st) return;
    zdSonT = perf(); etkilesimBildir();
    try {
      gecmisBildir(SEM.pazar, sn); gecmisDenendi = SEM.pazar + ':' + sn;
      var hiz = sn <= 15 ? 250 : 1000;
      if (+st.state.chart.refreshRate !== hiz) st.commit('chart/SET_REFRESH_RATE', hiz);
      st.commit('chart/SET_TIMEFRAME', String(sn));
    } catch (e) { hataYaz('zaman dilimi', e); }
  }

  /* =========================== DERİN GEÇMİŞ (indikatörler için) =========================== */
  // Grafikte yüklü mum sayısı ekran genişliğine göre değişir; hafızalı indikatörler (OtoTrend) ona bağlı olursa kaydırınca ya da
  // yenileyince farklı sonuç verir. Bu yüzden grafikteki borsanın KAPANMIŞ mumları ayrıca tutulur: önce son 1500, sonra geriye doğru 6000.
  var DERIN_ILK = 1500, DERIN_SON = 6000, derin = {};
  /** kisa = true: yalnız son 1500 mum (üst zaman dilimleri); grafiğin kendi dilimi 6000'e kadar geriye genişler */
  /** yapı için uzun geçmiş: 1 yıl (en çok 40.000 mum; 1 sa 8.760, 15 dk 35.040). Parça parça uzar, tarayıcıda saklanır */
  function derinYilHedef(sn) { return Math.max(DERIN_SON, Math.min(40000, Math.ceil(365 * 86400 / sn))); }
  function derinMum(sn, kisa, yil) {
    if (rp.on) return rpDerin(sn); // oynatma: yalnız oynatma saatine kadar kapanmış mumlar
    var an = SEM.pazar + ':' + sn + (yil ? ':yil' : ''), e = derin[an];
    if (!e) {
      var l = Object.keys(derin).sort(function (a, b) { return derin[a].kul - derin[b].kul; });
      while (l.length > 13) delete derin[l.shift()];
      e = derin[an] = { base: SEM.base, pazar: SEM.pazar, sn: sn, l: [], hazir: false, tam: false, yuk: false, hata: '', ver: 0, dene: 0, ilkT: 0, kul: 0, bos: 0 };
    }
    e.kul = simdi(); if (!kisa) e.uzun = true; if (yil && sn >= 60 && sn <= 86400) e.hedef = derinYilHedef(sn);
    if (!e.yuk && e.kul >= e.dene) derinIlerle(e);
    return e;
  }
  function derinIlerle(e) {
    var su = simdi() / 1000, sn = e.sn, sonT = e.l.length ? e.l[e.l.length - 1].t : 0, is = null;
    if (!e.hazir) {
      var son = zdTaban(sn, su);
      // son kova tam kapanmamış olabilir: bırakılır, kuyruk onu doğrulayarak ekler
      is = mdAl(e.pazar, sn, son - (sn > 86400 ? Math.ceil(4000 * 86400 / sn) : DERIN_ILK) * sn, son, { oncelik: 1 }).then(function (l) { if (l.length) l.pop(); if (!l.length) throw new Error('mum yok'); e.akisHata = 0; e.l = l; akisYaz(l, e, 8000).then(function () { e.akisHazir = true; e.ver++; if (calisiyor) istek(); }); e.hazir = true; e.ilkT = simdi(); e.ver++; e.dene = 0; });
    } else if (su >= zdSonraki(sn, zdSonraki(sn, sonT)) + 0.4) {
      is = derinKuyruk(e, sonT).then(function (n) { if (n) { e.ver++; e.bos = 0; e.dene = simdi() + clamp(sn * 250, 1500, 4000); } else { e.bos++; e.dene = simdi() + Math.min(8000, 700 * e.bos); } });
    } else if (!e.tam && e.uzun && sn >= 60 && sn <= 86400 && simdi() - e.ilkT > 4000) {
      var bas = e.l[0].t, hedef = e.hedef || DERIN_SON, adim = Math.min(12000, Math.max(0, hedef - e.l.length));
      if (adim < 50) { e.tam = true; e.ver++; }
      else is = mdAl(e.pazar, sn, bas - adim * sn, bas, { oncelik: 1 }).then(function (l) { return akisYaz(l, e, 8000); }).then(function (l) { var eski = l.filter(function (x) { return x.t < bas; }); e.l = eski.concat(e.l); if (e.l.length >= hedef - 50 || eski.length < adim * 0.5) e.tam = true; e.ver++; }); // piyasa daha yeniyse (eski az) durur
    } else if (!e.tam && (sn < 60 || sn > 86400)) { e.tam = true; e.ver++; }
    if (!is) return;
    e.yuk = true;
    is.then(function () { e.hata = ''; }, function (x) { e.hata = String(x && x.message || x); e.dene = simdi() + (e.hazir ? 15000 : 6000); e.ver++; }).then(function () { e.yuk = false; if (calisiyor) istek(); });
  }
  /** mumlara akış yazar (ak = (2·alıcı − hacim)/hacim). Kaynak sırası: kendi mumları, aynı coinin Binance vadelisi, yoksa boş bırakılır */
  function akisYaz(l, e, azami) {
    var bos = l.filter(function (x) { if (x.tb !== undefined && x.ak === undefined) x.ak = x.v > 0 ? (2 * x.tb - x.v) / x.v : 0; return x.ak === undefined; });
    if (!bos.length) { e.akisNe = 'kendi'; return Promise.resolve(l); }
    if (e.sn < 60 || e.akisYok) return Promise.resolve(l);
    var o = pazarOku(e.pazar), pid = o ? (urunIndeks[o.base] || []).filter(function (x) { return x.borsa === 'BINANCE_FUTURES' && x.tur === 'perp' && x.quote === 'USDT'; })[0] : null, kod = pid ? pid.pid : o ? o.base.toLowerCase() + 'usdt' : '';
    var sure = new Promise(function (r, ret) { setTimeout(function () { ret(new Error('süre')); }, azami || 8000); });
    return Promise.race([mdAl('BINANCE_FUTURES:' + kod, e.sn, bos[0].t, bos[bos.length - 1].t + e.sn, { oncelik: 1, sayfa: 120, deneme: 0 }), sure]).then(function (y) {
      var m = new Map(); y.forEach(function (x) { if (x.tb !== undefined && x.v > 0) m.set(x.t, (2 * x.tb - x.v) / x.v); });
      bos.forEach(function (x) { if (m.has(x.t)) x.ak = m.get(x.t); }); e.akisNe = m.size ? 'Binance' : ''; return l;
    }, function (h) { if (++e.akisHata >= 3 || /Invalid symbol|mum$/.test(String(h && h.message))) e.akisYok = true; return l; });
  }
  /** bir sonraki mumun başlangıcı (güne tam bölünmeyen dilimlerde gün sonunda kısalır) */
  function zdSonraki(sn, t) { var a = t + sn; return sn < 86400 && 86400 % sn !== 0 ? Math.min(a, (Math.floor(t / 86400) + 1) * 86400) : a; }
  /** kapandığı kesinleşen yeni mumları ekler; eklenen sayıyı döndürür */
  function derinKuyruk(e, sonT) {
    var sn = e.sn, bas = zdSonraki(sn, sonT);
    return mumKuyruk(e.pazar, sn).then(function (k) {
      var ham = k.l; if (!ham.length) return 0;
      var uc = ham[ham.length - 1].t + k.tb, hazir = ham[0].t <= bas ? Promise.resolve(ham) : mumlar(e.pazar, k.tb, bas, ham[0].t, 60).then(function (l) { return l.concat(ham); });
      return hazir.then(function (h) {
        var l = mumTopla(h, sn, bas, uc).filter(function (x) { return zdSonraki(sn, x.t) <= uc; });
        return akisYaz(l, e, 2500).then(function () {
          l.forEach(function (x) { e.l.push(x); });
          var hd = e.hedef || DERIN_SON; if (e.l.length > hd + 3000) e.l = e.l.slice(-hd);
          return l.length;
        });
      });
    });
  }
