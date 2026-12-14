/*
 * Followoney aggr motoru (eski adı LIE V4) — sürüm 52 (TradingView düzeni: sol araçlar, sağ simgeler, indikatör sistemi)
 * aggr.trade şablonunun içinde çalışır (gösterge betiğine onaltılık metin olarak gömülür). Grafik: her borsanın her piyasası.
 *  - KABUK (engine/kabuk.js): üst çubuk (sembol, favori zaman dilimleri, indikatörler), sol çizim araçları, sağ simgeler + açılır panel.
 *  - İNDİKATÖRLER (engine/gosterge.js): grafiğe yapışık hiçbir şey yok; BOS/CHoCH dahil her katman eklenir, ayarlanır, kaldırılır.
 *  - ZAMAN (engine/zaman.js): arka planda uyumayan sayaç, saniyeye inen dilimler, aggr'da olmayan geçmiş için OKX mumları.
 *  - DEFTER paneli (engine/defter.js), canlı veri (engine/veri.js), tema (engine/tema.js), çizim (engine/cizim.js).
 *  - HABER: Tree of Alpha, Blockchair, Binance/Bybit/Bitget duyuruları; Türkçeye çevrilir.
 *  - PİYASA YAPISI: Followoney (fy-cekirdek.js, kendi motorumuz); kullanıcının MTF stratejisi (mtf-cekirdek.js) ve 4 saatlik OTE.
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : globalThis;
  var SURUM = 57;
  if (W.LIE && W.LIE.surum === SURUM) return;
  if (W.LIE && typeof W.LIE.durdur === 'function') { try { W.LIE.durdur(); } catch (e) { /* */ } }
  if (W.BIRDEF && typeof W.BIRDEF.durdur === 'function') { try { W.BIRDEF.at = function () { return null; }; W.BIRDEF.durdur(); } catch (e) { /* */ } }
  // v53: tek etkin motor. Eski sürüm durdurulduktan sonra bekleyen bir istek / ağ yanıtı onu yeniden çizdirirse grafiğe ikinci, dokunulmaz bir
  // çizim katmanı (hayalet çizimler) bırakıyordu; şimdi her motorun numarası var ve yalnız en son yüklenen çizer, kaydeder, dinler.
  var MOTOR_NO = W.__lieMotorNo = (W.__lieMotorNo || 0) + 1;
  function aktifMi() { return W.__lieMotorNo === MOTOR_NO; }

  /* =========================== TEMA / YARDIMCI =========================== */
/*__TEMA__*/
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function niceStep(x) {
    if (!(x > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  function usd(x) {
    if (!isFinite(x)) return '-';
    var a = Math.abs(x);
    if (a >= 1e9) return (x / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (x / 1e6).toFixed(a >= 1e7 ? 0 : 1) + 'M';
    if (a >= 1e3) return (x / 1e3).toFixed(0) + 'K';
    return x.toFixed(0);
  }
  function ondalik(p) { p = Math.abs(p); return p >= 1000 ? 1 : p >= 10 ? 2 : p >= 1 ? 3 : p >= 0.01 ? 5 : 7; }
  function fmtPx(p) { if (!isFinite(p)) return '-'; var d = SEM && SEM.dec !== undefined && sonFiyat && Math.abs(p) > sonFiyat.p * 0.2 ? SEM.dec : ondalik(p); return p.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }); }
  function fmtPx0(p) { if (!isFinite(p)) return '-'; var d = p >= 1 && p < 10 ? 4 : ondalik(p); return p.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d }); }
  function simdi() { return Date.now() + (saatFark || 0); } // borsa saati (fiyat doğrulama ölçer, engine/dogrulama.js)
  function perf() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function saat(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2); }

/*__ZAMAN__*/

/*__YAPI_CEKIRDEK__*/

/*__MTF_CEKIRDEK__*/

/*__OTO_CEKIRDEK__*/

/*__MERDIVEN__*/
/*__ORUNTU__*/
/*__FY_CEKIRDEK__*/

/*__IZ_CEKIRDEK__*/

/*__ALSAT_CEKIRDEK__*/

/*__TC_CEKIRDEK__*/

/*__TARAMA_CEKIRDEK__*/

/*__RADAR_CEKIRDEK__*/

/*__PRO_CEKIRDEK__*/

/*__FORMUL_CEKIRDEK__*/

/*__AKIS_CEKIRDEK__*/
/*__KADEME_CEKIRDEK__*/

  /* =========================== OTE STRATEJİSİ =========================== */
  // Kırılım kaynağı Followoney iç yapısıdır. 15 coin serisi (2017–2026, 4 saat, maliyet dahil): 1.179 işlem, +0,08R/işlem, t≈1,9 (zayıf kanıt).
  function OTE(o) {
    this.o = Object.assign({ yapi: 'ic', hedef: 'tepe', supurme: false, htf: null, gecerlilik: 40, tutma: 120, maliyet: { maker: 2, taker: 5, kayma: 1 } }, o || {});
    this.reset();
  }
  OTE.prototype.reset = function () { this.setup = null; this.poz = null; this.trades = []; this.ev = 0; this.olaylar = []; };
  OTE.prototype.seviyeler = function (k) {
    var uzun = k.yon > 0, bacak = Math.abs(k.uc - k.koken);
    return {
      giris: uzun ? k.uc - 0.705 * bacak : k.uc + 0.705 * bacak,
      bant1: uzun ? k.uc - 0.62 * bacak : k.uc + 0.62 * bacak,
      bant2: uzun ? k.uc - 0.79 * bacak : k.uc + 0.79 * bacak,
      stop: uzun ? k.koken - 0.05 * bacak : k.koken + 0.05 * bacak,
      hedef: this.o.hedef === 'tepe' ? k.uc : (uzun ? k.uc + 0.27 * bacak : k.uc - 0.27 * bacak)
    };
  };
  OTE.prototype.kapat = function (cikis, tur, b) {
    var p = this.poz, uzun = p.yon > 0, M = this.o.maliyet;
    var risk = Math.abs(p.giris - p.stop);
    var brut = uzun ? cikis - p.giris : p.giris - cikis;
    var mbp = M.maker + (tur === 'hedef' ? M.maker : M.taker + M.kayma);
    var tr = { t: p.giris_t, yon: p.yon, giris: p.giris, stop: p.stop, hedef: p.hedef, cikis: cikis, cikis_t: b.t, tur: tur, R: brut / risk, Rnet: (brut - (mbp / 1e4) * p.giris) / risk, riskBp: (risk / p.giris) * 1e4 };
    this.trades.push(tr);
    this.olaylar.push({ tip: 'kapandi', tr: tr });
    this.poz = null;
  };
  /** motor bu mumu işlemeden ÖNCE: pozisyon ve bekleyen kurulum bu mumla yönetilir */
  OTE.prototype.oncesi = function (b, i) {
    if (this.poz) {
      var p = this.poz, uzun = p.yon > 0;
      var durdu = uzun ? b.l <= p.stop : b.h >= p.stop;
      var hedefte = uzun ? b.h >= p.hedef : b.l <= p.hedef;
      if (durdu) this.kapat(p.stop, 'durdur', b);
      else if (hedefte && i > p.giris_i) this.kapat(p.hedef, 'hedef', b);
      else if (i - p.giris_i >= this.o.tutma) this.kapat(b.c, 'zaman', b);
    }
    if (!this.poz && this.setup) {
      var k = this.setup, uz = k.yon > 0, sv = this.seviyeler(k);
      var kirildi = uz ? b.l <= k.koken : b.h >= k.koken;
      var yeniUc = uz ? b.h > k.uc : b.l < k.uc;
      var doldu = uz ? b.l <= sv.giris : b.h >= sv.giris;
      if (i > k.bitis) { this.setup = null; this.olaylar.push({ tip: 'sure', k: k }); }
      else if (yeniUc && doldu) k.uc = uz ? b.h : b.l;
      else if (doldu && !kirildi) {
        this.poz = { yon: k.yon, giris: sv.giris, stop: sv.stop, hedef: sv.hedef, giris_i: i, giris_t: b.t, kur_t: k.t };
        this.setup = null;
        this.olaylar.push({ tip: 'doldu', poz: this.poz });
        if (uz ? b.l <= sv.stop : b.h >= sv.stop) this.kapat(sv.stop, 'durdur', b);
      } else if (kirildi) { this.setup = null; this.olaylar.push({ tip: 'iptal', k: k }); }
      else if (yeniUc) k.uc = uz ? b.h : b.l;
    }
  };
  /** motor bu mumu işledikten SONRA: yeni iç yapı kırılımından kurulum (kök = kırılımı doğuran onaylı iç uç) */
  OTE.prototype.sonrasi = function (b, i, fy) {
    var o = this.o, t = this;
    fy.olaylar.forEach(function (e) {
      if (e.i !== i || e.tip !== 'ic' || t.poz) return;
      if (o.htf && o.htf(b.t) !== e.yon) return;
      var s = e.yon > 0 ? fy.ic.alt : fy.ic.ust, uc = e.yon > 0 ? b.h : b.l;
      if (!s || (e.yon > 0 ? s.f >= uc : s.f <= uc)) return;
      t.setup = { yon: e.yon, koken: s.f, koken_t: fy.T[s.fi], uc: uc, bitis: i + o.gecerlilik, tag: e.choch ? 'CHoCH' : 'BOS', t: b.t };
      t.olaylar.push({ tip: 'kurulum', k: t.setup });
    });
  };

  /* =========================== ÇOKLU ZAMAN DİLİMİ (OKX mumları) =========================== */
  var LADDER = [
    ['1m', 60, '1m'], ['3m', 180, '3m'], ['5m', 300, '5m'], ['15m', 900, '15m'], ['30m', 1800, '30m'],
    ['1H', 3600, '1H'], ['2H', 7200, '2H'], ['3H', 10800, '1H'], ['4H', 14400, '4H'],
    ['1D', 86400, '1Dutc'], ['1W', 604800, '1Wutc'], ['1M', 2592000, '1Mutc']
  ];
  // SEMBOL: grafikteki OKX vadeli piyasası (sol üstten aranıp değiştirilebilir). Tüm kaynaklar buna göre kurulur.
  //   tick: defter fiyat hassasiyeti (fiyat × tick tam sayı), birim: kademe adımı birimi, olcek: USD eşiklerinin BTC'ye oranı
  var SEM = { base: 'BTC', pazar: 'OKEX:BTC-USDT-SWAP', borsa: 'OKEX', ad: 'BTCUSDT.P', tur: 'perp', kat: 1, okx: 'BTC-USDT-SWAP', ctVal: 0.01, gateMul: 0.0001, lighter: 1, tick: 10, birim: 1, olcek: 1, hazir: true, dec: 1 };
  var OKX_ID = SEM.okx;
  function semKur(base, fiyat, pazar) {
    var pz = pazarOku(pazar) || pazarOku(okxPazar(String(base || 'BTC').toUpperCase()));
    base = pz.base;
    var btc = base === 'BTC' && pz.quote.indexOf('USD') === 0;
    var tick = fiyat > 0 ? Math.pow(10, Math.max(1, 5 - Math.floor(Math.log10(fiyat)))) : 10;
    SEM = { base: base, pazar: pz.pazar, borsa: pz.borsa, ad: pz.ad, tur: pz.tur, kat: pz.carpan, quote: pz.quote, okx: base + '-USDT-SWAP', ctVal: btc ? 0.01 : null, gateMul: btc ? 0.0001 : null, lighter: btc ? 1 : null, tick: btc ? 10 : tick,
      birim: btc ? 1 : (fiyat > 0 ? niceStep(fiyat * 1.6e-5) : 1), olcek: btc ? 1 : 0.1, hazir: btc };
    if (btc) SEM.dec = 1;
    OKX_ID = SEM.okx;
    if (btc) return;
    // kontrat büyüklükleri ve hacim ölçeği borsalardan okunur (gelene kadar OKX/Gate defteri beklenir)
    fetch('https://www.okx.com/api/v5/public/instruments?instType=SWAP&instId=' + SEM.okx).then(function (r) { return r.json(); })
      .then(function (j) { if (j && Array.isArray(j.data) && !j.data[0] && SEM.base === base) { SEM.okxYok = true; SEM.hazir = true; ['okx', 'okxK'].forEach(sockYenile); } if (j && j.data && j.data[0] && SEM.base === base) { SEM.ctVal = +j.data[0].ctVal; SEM.hazir = true; var tk = String(j.data[0].tickSz || ''), nk = tk.indexOf('.'); if (SEM.borsa === 'OKEX' && tk && !/e/i.test(tk)) SEM.dec = nk < 0 ? 0 : tk.length - nk - 1; } }).catch(function () { /* */ });
    fetch('https://api.gateio.ws/api/v4/futures/usdt/contracts/' + base + '_USDT').then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.quanto_multiplier && SEM.base === base) SEM.gateMul = +j.quanto_multiplier; }).catch(function () { /* */ });
    fetch('https://mainnet.zklighter.elliot.ai/api/v1/orderBooks').then(function (r) { return r.json(); })
      .then(function (j) { var b = (j.order_books || []).find(function (x) { return x.symbol === base; }); if (b && SEM.base === base) SEM.lighter = b.market_id; }).catch(function () { /* */ });
    Promise.all(['BTC-USDT-SWAP', SEM.okx].map(function (id) { return fetch('https://www.okx.com/api/v5/market/ticker?instId=' + id).then(function (r) { return r.json(); }); }))
      .then(function (j) { var v = j.map(function (x) { var d = x && x.data && x.data[0]; return d ? +d.volCcy24h * +d.last : 0; }); if (v[0] > 0 && v[1] > 0 && SEM.base === base) SEM.olcek = clamp(v[1] / v[0], 0.01, 1); }).catch(function () { /* */ });
  }
  /** USD eşiği sembolün hacmine göre (BTC'de aynen) */
  function esikUsd(x) { return x * SEM.olcek; }
  var mtf = {}; // key -> {key, sec, mumlar, sonCek, sonKapali, bolge, yukleniyor, hata}

  function mtfSecim(chartSec, liste) {
    if (liste === 'kapali') return [];
    if (liste && liste !== 'otomatik') {
      return String(liste).split(',').map(function (s) { return s.trim(); }).filter(function (k) { return LADDER.some(function (x) { return x[0] === k; }); });
    }
    var idx = 0;
    for (var i = 0; i < LADDER.length; i++) if (LADDER[i][1] <= chartSec) idx = i;
    var sec = [];
    if (idx > 0 && LADDER[idx][1] === chartSec) sec.push(LADDER[idx - 1][0]);
    else if (LADDER[idx][1] < chartSec) sec.push(LADDER[idx][0]);
    for (var j = idx + 1; j < LADDER.length && sec.length < 3; j++) if (LADDER[j][1] > chartSec) sec.push(LADDER[j][0]);
    ['4H', '1D'].forEach(function (k) {
      var s = LADDER.find(function (x) { return x[0] === k; })[1];
      if (s > chartSec && sec.indexOf(k) < 0) sec.push(k);
    });
    return sec.slice(0, 5);
  }
  function aralikMs(sec) { return sec <= 300 ? 20000 : sec <= 3600 ? 45000 : sec <= 14400 ? 90000 : 300000; }

  function mtfCek(key) {
    var d = LADDER.find(function (x) { return x[0] === key; });
    var m = mtf[key] || (mtf[key] = { key: key, sec: d[1], mumlar: [], sonCek: 0, sonKapali: 0, bolge: null, yukleniyor: false, hata: '' });
    if (m.yukleniyor || simdi() - m.sonCek < aralikMs(d[1])) return;
    m.yukleniyor = true;
    m.sonCek = simdi();
    mtfMumlar(d)
      .then(function (rows) {
        if (key === '3H') rows = yenidenOrnekle(rows, 10800);
        m.mumlar = rows;
        var kap = rows.filter(function (x) { return x.kapali; });
        var son = kap.length ? kap[kap.length - 1].t : 0;
        if (son !== m.sonKapali) { m.sonKapali = son; m.bolge = bolgeHesapla(key, d[1], kap); istek(); }
        m.hata = '';
      })
      .catch(function (e) { m.hata = String(e && e.message || e); })
      .then(function () { m.yukleniyor = false; });
  }
  /** grafikteki borsanın son 300 mumu {t,o,h,l,c,kapali}. OKX'te tek istek; öbürlerinde hafta/ay günlükten toplanır */
  function mtfMumlar(d) {
    var K = mumKaynagi(SEM.pazar);
    if (!K || K.borsa === 'OKEX') return fetch('https://www.okx.com/api/v5/market/candles?instId=' + (K ? K.pid : OKX_ID) + '&bar=' + d[2] + '&limit=300').then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !Array.isArray(j.data)) throw new Error('biçim');
      return j.data.slice().reverse().map(function (x) { return { t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], kapali: x[8] === '1' }; });
    });
    var sn = d[0] === '3H' ? 3600 : d[1], alt = sn > 86400 ? 86400 : sn, su = simdi() / 1000, son = zdTaban(alt, su) + alt;
    return mumlar(SEM.pazar, alt, son - Math.min(300 * sn, 2000 * 86400) , son, 60).then(function (l) {
      if (alt === sn) return l.map(function (x) { return { t: x.t, o: x.o, h: x.h, l: x.l, c: x.c, kapali: x.t + sn <= su - 3 }; });
      var m = [], su2 = null; // hafta: pazartesi, ay: ayın biri (UTC)
      l.forEach(function (x) { var g = new Date(x.t * 1000), t = sn === 604800 ? x.t - ((g.getUTCDay() + 6) % 7) * 86400 : Date.UTC(g.getUTCFullYear(), g.getUTCMonth(), 1) / 1000; if (!su2 || su2.t !== t) { su2 = { t: t, o: x.o, h: x.h, l: x.l, c: x.c, kapali: true }; m.push(su2); } else { su2.h = Math.max(su2.h, x.h); su2.l = Math.min(su2.l, x.l); su2.c = x.c; } });
      if (m.length) m[m.length - 1].kapali = false;
      return m;
    });
  }
  function yenidenOrnekle(rows, sec) {
    var out = [], cur = null, n = 0, adet = sec / 3600;
    rows.forEach(function (b) {
      var t = b.t - (b.t % sec);
      if (!cur || cur.t !== t) { if (cur) { cur.kapali = cur.kapali && n === adet; out.push(cur); } cur = { t: t, o: b.o, h: b.h, l: b.l, c: b.c, kapali: b.kapali }; n = 0; }
      cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; cur.kapali = cur.kapali && b.kapali; n++;
    });
    if (cur) { cur.kapali = cur.kapali && n === adet; out.push(cur); }
    return out;
  }

  /** Bir zaman diliminin kapanmış mumlarından yapı, bölgeler, likidite (+ OTE zaman diliminde strateji) */
  function bolgeHesapla(key, sec, kap) {
    var y = new Yapi({ k: yapiK() }), yi = new Yapi({ k: 1, choch: 'son' });
    var s = null, ote = null;
    if (key === (opt.oteTf || '4H')) {
      s = new Followoney({});
      ote = new OTE({ yapi: 'ic', hedef: opt.oteHedef === 'uzanti' ? 'uzanti' : 'tepe' });
    }
    for (var i = 0; i < kap.length; i++) {
      var b = { t: kap[i].t, o: kap[i].o, h: kap[i].h, l: kap[i].l, c: kap[i].c, tf: sec };
      y.step(b); yi.step(b);
      if (ote) { ote.oncesi(b, i); s.ekle(b); ote.sonrasi(b, i, s); }
    }
    var lk = y.likidite();
    return {
      key: key, sec: sec, son: kap.length ? kap[kap.length - 1] : null, trend: y.trend, icTrend: yi.trend, atr: y.atr,
      obs: y.obs.slice(0, 8), fvgs: y.fvgs.slice(0, 10), bsl: lk.bsl.slice(0, 6), ssl: lk.ssl.slice(0, 6),
      korunan: y.korunan, sonKirilim: y.sonKirilim, aralik: y.aralik(),
      ote: ote ? { setup: ote.setup, seviye: ote.setup ? ote.seviyeler(ote.setup) : null, poz: ote.poz, trades: ote.trades.slice(-30), olaylar: ote.olaylar.slice(-10) } : null
    };
  }

  /* =========================== BİRLEŞİK EMİR DEFTERİ =========================== */
  function Book() { this.b = new Map(); this.a = new Map(); this.t = 0; this.ok = false; this.v = 0; } // v: her değişimde artar (profil önbelleği)
  Book.prototype.clear = function () { this.b.clear(); this.a.clear(); this.v++; };
  Book.prototype.set = function (side, p, q) {
    var f = this.f || 1, tk = Math.round(+p * f * SEM.tick); if (f !== 1) q = +q / f;
    if (!(tk > 0)) return;
    var m = side ? this.a : this.b; this.v++;
    if (+q > 0) m.set(tk, +q); else m.delete(tk);
  };
  Book.prototype.kapsam = function () {
    var lo = Infinity, hi = -Infinity;
    this.b.forEach(function (q, tk) { if (tk < lo) lo = tk; });
    this.a.forEach(function (q, tk) { if (tk > hi) hi = tk; });
    return { lo: lo / SEM.tick, hi: hi / SEM.tick };
  };
  var feeds = {
    okxF: { ad: 'OKX', kisa: 'O', book: new Book(), hizli: true },
    okxD: { ad: 'OKX derin', kisa: 'O', book: new Book(), derin: true, ust: 'okxF' },
    binance: { ad: 'Binance', kisa: 'B', book: new Book(), hizli: true },
    bybit: { ad: 'Bybit', kisa: 'Y', book: new Book(), hizli: true },
    bitget: { ad: 'Bitget', kisa: 'G', book: new Book(), hizli: true }, // v53: WebSocket 100 ms (veri.js bitgetKitap)
    gate: { ad: 'Gate', kisa: 'T', book: new Book() },
    // DEX (merkeziyetsiz vadeli): Hyperliquid en büyük hacim; ince defter $10, derin defter $100 kovalarla
    hl: { ad: 'Hyperliquid', kisa: 'H', book: new Book(), hizli: true, dex: true },
    hlD: { ad: 'Hyperliquid derin', kisa: 'H', book: new Book(), derin: true, ust: 'hl', dex: true },
    dydx: { ad: 'dYdX', kisa: 'D', book: new Book(), dex: true },
    paradex: { ad: 'Paradex', kisa: 'P', book: new Book(), dex: true },
    lighter: { ad: 'Lighter', kisa: 'L', book: new Book(), dex: true }
  };
  var FEED_SIRA = Object.keys(feeds);
  var timers = [], feedTimers = [], restIsler = [], socks = {}, feedsOn = false, semAd = {};

  function restPoll(key, url, parse, opts) {
    var f = feeds[key];
    if (f.busy) return;
    f.busy = true;
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch(url, Object.assign(ctl ? { signal: ctl.signal } : {}, opts || {}))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var d = parse(j);
        if (!d) throw new Error('biçim');
        if (f.wsT && simdi() - f.wsT < 6000) return; // canlı WebSocket defterinin üstüne yazma
        f.book.clear();
        for (var k = 0; k < d.b.length; k++) f.book.set(false, d.b[k][0], d.b[k][1] * d.m);
        for (var m = 0; m < d.a.length; m++) f.book.set(true, d.a[m][0], d.a[m][1] * d.m);
        f.book.ok = true; f.book.t = simdi(); f.err = '';
      })
      .catch(function (e) { f.err = String(e && e.message || e); })
      .then(function () { clearTimeout(to); f.busy = false; });
  }

  function binanceDepth() {
    var f = feeds.binance, ws;
    var bv = semBorsa('BINANCE_FUTURES', SEM.base.toLowerCase() + 'usdt');
    try { ws = new WebSocket('wss://fstream.binance.com/public/ws/' + bv.pid.toLowerCase() + '@depth@100ms'); } catch (e) { return; } // v53: 250 ms → 100 ms (olay ayrıştırmaya katılır)
    sockBasla('bnDepth', ws, binanceDepth);
    var s = { buf: [], synced: false, lastU: null, loading: false, snap: null };
    f.book.clear(); f.book.ok = false;
    function apply(e) {
      for (var k = 0; k < e.b.length; k++) f.book.set(false, e.b[k][0], e.b[k][1]);
      for (var m = 0; m < e.a.length; m++) f.book.set(true, e.a[m][0], e.a[m][1]);
    }
    function snap() {
      if (s.loading) return;
      s.loading = true;
      fetch('https://fapi.binance.com/fapi/v1/depth?symbol=' + bv.pid.toUpperCase() + '&limit=1000').then(function (r) { return r.json(); })
        .then(function (j) { s.loading = false; if (socks.bnDepth !== ws) return; s.snap = j; dene(); })
        .catch(function () { s.loading = false; setTimeout(function () { if (socks.bnDepth === ws && !s.synced) snap(); }, 4000); });
    }
    function dene() {
      var L = s.snap.lastUpdateId;
      s.buf = s.buf.filter(function (e) { return e.u >= L; });
      if (!s.buf.length) return;
      if (s.buf[0].U > L) { s.snap = null; snap(); return; }
      f.book.clear();
      s.snap.bids.forEach(function (x) { f.book.set(false, x[0], x[1]); });
      s.snap.asks.forEach(function (x) { f.book.set(true, x[0], x[1]); });
      var prev = null;
      for (var n = 0; n < s.buf.length; n++) {
        if (prev !== null && s.buf[n].pu !== prev) { s.snap = null; s.buf = []; snap(); return; }
        apply(s.buf[n]); prev = s.buf[n].u;
      }
      s.lastU = prev; s.synced = true; s.buf = []; s.snap = null; f.book.ok = true; f.book.t = f.wsT = simdi();
    }
    ws.onmessage = function (ev) {
      if (socks.bnDepth !== ws) return;
      sockT.bnDepth = simdi();
      var e; try { e = JSON.parse(ev.data); } catch (x) { return; }
      if (e.e !== 'depthUpdate') return;
      if (s.synced) {
        if (e.pu !== s.lastU) { s.synced = false; s.buf = [e]; f.book.ok = false; f.wsT = 0; snap(); return; }
        apply(e); s.lastU = e.u; f.book.t = f.wsT = simdi(); return;
      }
      s.buf.push(e); if (s.buf.length > 600) s.buf.shift();
      if (s.snap) dene(); else snap();
    };
    ws.onclose = function () { if (socks.bnDepth !== ws) return; f.book.ok = false; if (feedsOn) setTimeout(binanceDepth, 3000); };
  }

  /* --------- işlem ve likidasyon akışı --------- */
  var buyuk = [];     // {t(ms), venue, side, usd, px, yeni}
  var liks = [];      // {t, side, usd, px}
  var sonFiyat = { t: 0, p: 0, hi: 0, lo: Infinity, pencere: [] };
  var kume = {};      // venue+side -> {t0, usd, qty, pxq}
  var akis = {}; // dakika -> [alış USD, satış USD]
  function islemEkle(venue, side, px, qty, ts) {
    var usdv = px * qty;
    if (!(usdv > 0) || !isFinite(ts)) return;
    var dk = Math.floor(ts / 60000), a = akis[dk] || (akis[dk] = [0, 0]);
    a[side > 0 ? 0 : 1] += usdv; mikroEkle(side, usdv, ts);
    if (venue === anaVenue()) anaFiyat.t = simdi();
    if (venue === anaVenue() || simdi() - anaFiyat.t > 10000) {
      var pw = sonFiyat.pencere;
      pw.push([ts, px]);
      while (pw.length && pw[0][0] < ts - 6000) pw.shift();
      sonFiyat.t = ts; sonFiyat.p = px; mikroFiyat(px);
    }
    hacimEkle(venue, side, px, usdv, ts); kdIslem(px, usdv, side, ts, venue);
    var key = venue + side, k = kume[key];
    if (!k || ts - k.t0 > 120) {
      if (k) kumeKapat(venue, side, k);
      k = kume[key] = { t0: ts, usd: 0, qty: 0, pxq: 0 };
    }
    k.usd += usdv; k.qty += qty; k.pxq += px * qty;
  }
  var anaVenueAd = '', anaVenueP = '';
  function anaVenue() { if (anaVenueP !== SEM.pazar) { anaVenueP = SEM.pazar; var o = pazarOku(SEM.pazar); anaVenueAd = o ? venueAdi(o) : 'OKX'; } return anaVenueAd; }
  function kumeKapat(venue, side, k) {
    var esik = esikUsd(+opt.balonMin > 0 ? +opt.balonMin : 300000);
    bantEkle({ t: k.t0, venue: venue, side: side, usd: k.usd, px: k.pxq / k.qty });
    if (k.usd >= esik) {
      var b = { t: k.t0, venue: venue, side: side, usd: k.usd, px: k.pxq / k.qty, dogum: perf() };
      buyuk.push(b);
      if (buyuk.length > 600) buyuk.shift();
      if (k.usd >= esikUsd(+opt.alarmIslem > 0 ? +opt.alarmIslem : 2000000)) alarm('buyuk', (side > 0 ? 'Büyük ALIM ' : 'Büyük SATIM ') + usd(k.usd), venue + ' · ' + fmtPx(b.px), side > 0 ? T.bull : T.bear);
      istek();
    }
  }
  function akisNet(dakika) {
    var su = Math.floor(simdi() / 60000), al = 0, sat = 0;
    for (var k in akis) { if (+k < su - 120) delete akis[k]; else if (+k > su - dakika) { al += akis[k][0]; sat += akis[k][1]; } }
    return { al: al, sat: sat };
  }
  function kumeTemizle() {
    var t = simdi();
    for (var key in kume) {
      var k = kume[key];
      if (t - k.t0 > 300) { kumeKapat(key.replace(/-?1$/, '').replace(/-$/, ''), key.slice(-2) === '-1' ? -1 : 1, k); delete kume[key]; }
    }
  }
  function okxWs() {
    var ws; if (SEM.okxYok) return;
    try { ws = new WebSocket('wss://ws.okx.com/ws/v5/public'); } catch (e) { return; }
    sockBasla('okx', ws, okxWs);
    ws.onopen = function () {
      ws.send(JSON.stringify({ op: 'subscribe', args: [{ channel: 'trades', instId: OKX_ID }, { channel: 'liquidation-orders', instType: 'SWAP' }] }));
    };
    ws.onmessage = function (ev) {
      if (socks.okx !== ws) return;
      sockT.okx = simdi();
      if (ev.data === 'pong') return;
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (!m.arg || !m.data) return;
      if (m.arg.channel === 'trades') {
        var kt = SEM.kat || 1; m.data.forEach(function (x) { dgOkxIslem(+x.ts, +x.px * kt); if (SEM.ctVal) islemEkle('OKX', x.side === 'buy' ? 1 : -1, +x.px * kt, +x.sz * SEM.ctVal / kt, +x.ts); });
      } else if (m.arg.channel === 'liquidation-orders') {
        m.data.forEach(function (d) {
          if (d.instId !== OKX_ID) return;
          (d.details || []).forEach(function (x) {
            var kt2 = SEM.kat || 1, px = +x.bkPx * kt2, q = +x.sz * (SEM.ctVal || 0) / kt2;
            liks.push({ t: +x.ts, side: x.side === 'buy' ? 1 : -1, usd: px * q, px: px, dogum: perf() });
            if (liks.length > 300) liks.shift();
          });
        });
        istek();
      }
    };
    ws.onclose = function () { if (socks.okx !== ws) return; if (feedsOn) setTimeout(okxWs, 3000); };
  }
  function binanceTrades() {
    var ws;
    var bv = semBorsa('BINANCE_FUTURES', SEM.base.toLowerCase() + 'usdt');
    try { ws = new WebSocket('wss://fstream.binance.com/market/ws/' + bv.pid.toLowerCase() + '@aggTrade'); } catch (e) { return; }
    sockBasla('bnTr', ws, binanceTrades);
    ws.onmessage = function (ev) {
      if (socks.bnTr !== ws) return;
      sockT.bnTr = simdi();
      var t; try { t = JSON.parse(ev.data); } catch (x) { return; }
      if (t.e === 'aggTrade') islemEkle('Binance', t.m ? -1 : 1, +t.p * bv.f, +t.q / bv.f, t.T);
    };
    ws.onclose = function () { if (socks.bnTr !== ws) return; if (feedsOn) setTimeout(binanceTrades, 3000); };
  }
  function bybitTrades() {
    var ws;
    try { ws = new WebSocket('wss://stream.bybit.com/v5/public/linear'); } catch (e) { return; }
    sockBasla('byTr', ws, bybitTrades);
    var bv = semBorsa('BYBIT', SEM.base + 'USDT');
    ws.onopen = function () { ws.send(JSON.stringify({ op: 'subscribe', args: ['publicTrade.' + bv.pid] })); };
    ws.onmessage = function (ev) {
      if (socks.byTr !== ws) return;
      sockT.byTr = simdi();
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (m.topic && m.data) m.data.forEach(function (x) { islemEkle('Bybit', x.S === 'Buy' ? 1 : -1, +x.p * bv.f, +x.v / bv.f, x.T); });
    };
    ws.onclose = function () { if (socks.byTr !== ws) return; if (feedsOn) setTimeout(bybitTrades, 3000); };
  }

  function hlWs() {
    var ws;
    try { ws = new WebSocket('wss://api.hyperliquid.xyz/ws'); } catch (e) { return; }
    sockBasla('hl', ws, hlWs);
    var bv = semBorsa('HYPERLIQUID', SEM.base);
    ws.onopen = function () { ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'trades', coin: bv.pid } })); };
    ws.onmessage = function (ev) {
      if (socks.hl !== ws) return;
      sockT.hl = simdi();
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (m.channel === 'trades' && m.data) m.data.forEach(function (x) { islemEkle('Hyperliquid', x.side === 'B' ? 1 : -1, +x.px * bv.f, +x.sz / bv.f, +x.time); });
    };
    ws.onclose = function () { if (socks.hl !== ws) return; if (feedsOn) setTimeout(hlWs, 3000); };
  }
  function dydxWs() {
    var ws;
    try { ws = new WebSocket('wss://indexer.dydx.trade/v4/ws'); } catch (e) { return; }
    sockBasla('dydx', ws, dydxWs);
    ws.onopen = function () { ws.send(JSON.stringify({ type: 'subscribe', channel: 'v4_trades', id: SEM.base + '-USD' })); };
    ws.onmessage = function (ev) {
      if (socks.dydx !== ws) return;
      sockT.dydx = simdi();
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (m.type !== 'channel_data' || !m.contents || !m.contents.trades) return; // ilk "subscribed" mesajı geçmiştir, atlanır
      m.contents.trades.forEach(function (x) { islemEkle('dYdX', x.side === 'BUY' ? 1 : -1, +x.price, +x.size, Date.parse(x.createdAt)); });
    };
    ws.onclose = function () { if (socks.dydx !== ws) return; if (feedsOn) setTimeout(dydxWs, 3000); };
  }
  /* --------- açık pozisyon (OI): Binance (geçmiş 24 saat + canlı) + OKX canlı --------- */
  var oiGecmis = [], oiOkx = null;
  function bnSem() { return semBorsa('BINANCE_FUTURES', SEM.base.toLowerCase() + 'usdt').pid.toUpperCase(); }
  function oiYokla(ilk) {
    if (ilk) fetch('https://fapi.binance.com/futures/data/openInterestHist?symbol=' + bnSem() + '&period=5m&limit=300').then(function (r) { return r.json(); })
      .then(function (j) { if (Array.isArray(j)) { var e = j.map(function (x) { return { t: x.timestamp, oi: +x.sumOpenInterest }; }); oiGecmis = e.concat(oiGecmis.filter(function (x) { return x.t > e[e.length - 1].t; })); } }).catch(function () { /* */ });
    fetch('https://fapi.binance.com/fapi/v1/openInterest?symbol=' + bnSem()).then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.openInterest) { oiGecmis.push({ t: j.time || simdi(), oi: +j.openInterest }); if (oiGecmis.length > 2000) oiGecmis.shift(); } }).catch(function () { /* */ });
    fetch('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=' + OKX_ID).then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.data && j.data[0]) oiOkx = { t: +j.data[0].ts, oi: +j.data[0].oiCcy }; }).catch(function () { /* */ });
  }
  /** OI değişimi (%): şimdi ile "sn" saniye önce arasındaki Binance OI farkı */
  function oiDegisim(sn) {
    if (oiGecmis.length < 2) return null;
    var son = oiGecmis[oiGecmis.length - 1], hedef = son.t - sn * 1000, once = null;
    for (var k = oiGecmis.length - 1; k >= 0; k--) if (oiGecmis[k].t <= hedef) { once = oiGecmis[k]; break; }
    return once ? (son.oi / once.oi - 1) * 100 : null;
  }
/*__VERI__*/
/*__DOGRULAMA__*/

/*__BORSA__*/
/*__MUMDEPO__*/

/*__EKDEFTER__*/

/*__MIKRO__*/

  function feedsStart() {
    if (feedsOn) return;
    feedsOn = true;
    semAd = { bn: semBorsa('BINANCE_FUTURES', SEM.base.toLowerCase() + 'usdt'), by: semBorsa('BYBIT', SEM.base + 'USDT'), bg: semBorsa('BITGET', SEM.base + 'USDT'), gt: semBorsa('GATEIO', SEM.base + '_USDT'), hl: semBorsa('HYPERLIQUID', SEM.base) };
    feeds.okxF.book.f = feeds.okxD.book.f = SEM.kat || 1; feeds.binance.book.f = semAd.bn.f; feeds.bybit.book.f = semAd.by.f; feeds.bitget.book.f = semAd.bg.f; feeds.gate.book.f = semAd.gt.f; feeds.hl.book.f = feeds.hlD.book.f = semAd.hl.f;
    if (opt.defterBinance !== false) binanceDepth();
    okxWs(); binanceTrades(); bybitTrades(); veriBaslat(); dogrulamaBaslat();
    var hizli = function () {
      if (opt.defterOkx !== false && SEM.ctVal && !(simdi() - (feeds.okxF.wsT || 0) < 6000)) restPoll('okxF', 'https://www.okx.com/api/v5/market/books?instId=' + OKX_ID + '&sz=400', function (j) { return j && j.data && j.data[0] ? { b: j.data[0].bids, a: j.data[0].asks, m: SEM.ctVal } : null; });
      if (opt.defterBybit !== false && !(simdi() - (feeds.bybit.wsT || 0) < 6000)) restPoll('bybit', 'https://api.bybit.com/v5/market/orderbook?category=linear&symbol=' + semAd.by.pid + '&limit=500', function (j) { return j && j.result && j.result.b ? { b: j.result.b, a: j.result.a, m: 1 } : null; });
    };
    var orta = function () {
      if (opt.defterBitget !== false) restPoll('bitget', 'https://api.bitget.com/api/v2/mix/market/merge-depth?symbol=' + semAd.bg.pid + '&productType=usdt-futures&limit=max', function (j) { return j && j.data && j.data.bids ? { b: j.data.bids, a: j.data.asks, m: 1 } : null; });
      if (opt.defterGate !== false && SEM.gateMul) restPoll('gate', 'https://api.gateio.ws/api/v4/futures/usdt/order_book?contract=' + semAd.gt.pid + '&limit=300', function (j) {
        return j && j.bids ? { b: j.bids.map(function (x) { return [x.p, x.s]; }), a: j.asks.map(function (x) { return [x.p, x.s]; }), m: SEM.gateMul } : null; // kontrat × çarpan
      });
    };
    var dex = function () {
      if (opt.defterHyperliquid === false) return;
      var hlAyr = function (j) { return j && j.levels ? { b: j.levels[0].map(function (x) { return [x.px, x.sz]; }), a: j.levels[1].map(function (x) { return [x.px, x.sz]; }), m: 1 } : null; };
      var hlIstek = function (sig) { return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'l2Book', coin: semAd.hl.pid, nSigFigs: sig }) }; };
      restPoll('hl', 'https://api.hyperliquid.xyz/info', hlAyr, hlIstek(4)); // v53 ölçüm: WS l2Book ya 12 sn'de 1 mesaj (20 kova) ya 0,5 sn'de 5 kova (fast) veriyor; 4 sn'lik REST 20 kova ile daha iyi
      restPoll('hlD', 'https://api.hyperliquid.xyz/info', hlAyr, hlIstek(3));
    };
    var dex2 = function () {
      if (opt.defterDydx !== false) restPoll('dydx', 'https://indexer.dydx.trade/v4/orderbooks/perpetualMarket/' + SEM.base + '-USD', function (j) {
        return j && j.bids ? { b: j.bids.map(function (x) { return [x.price, x.size]; }), a: j.asks.map(function (x) { return [x.price, x.size]; }), m: 1 } : null;
      });
      if (opt.defterParadex !== false) restPoll('paradex', 'https://api.prod.paradex.trade/v1/orderbook/' + SEM.base + '-USD-PERP?depth=100', function (j) {
        return j && j.bids ? { b: j.bids, a: j.asks, m: 1 } : null;
      });
      if (opt.defterLighter !== false && SEM.lighter !== null) restPoll('lighter', 'https://mainnet.zklighter.elliot.ai/api/v1/orderBookOrders?market_id=' + SEM.lighter + '&limit=250', function (j) {
        if (!j || !j.bids) return null;
        var top = function (l) { var m = {}; l.forEach(function (x) { m[x.price] = (m[x.price] || 0) + +x.remaining_base_amount; }); return Object.keys(m).map(function (p) { return [p, m[p]]; }); };
        return { b: top(j.bids), a: top(j.asks), m: 1 };
      });
    };
    var derin = function () {
      if (opt.defterOkx !== false && SEM.ctVal) restPoll('okxD', 'https://www.okx.com/api/v5/market/books-full?instId=' + OKX_ID + '&sz=5000', function (j) { return j && j.data && j.data[0] ? { b: j.data[0].bids, a: j.data[0].asks, m: SEM.ctVal } : null; });
    };
    restIsler = [hizli, orta, derin, dex, dex2];
    hizli(); orta(); derin(); dex(); dex2(); oiYokla(true);
    if (opt.defterHyperliquid !== false) hlWs();
    if (opt.defterDydx !== false) dydxWs();
    feedTimers.push(her(3000, hizli));
    feedTimers.push(her(5000, orta));
    feedTimers.push(her(15000, derin));
    feedTimers.push(her(4000, dex));
    feedTimers.push(her(5000, dex2));
    feedTimers.push(her(30000, function () { oiYokla(false); }));
    feedTimers.push(her(2000, function () { try { isiOrnek(); } catch (e) { hataYaz('ısı örnek', e); } }));
    feedTimers.push(her(250, kumeTemizle));
    feedTimers.push(her(1000, cekilmeIzle));
  }
  function feedsStop() {
    feedsOn = false;
    feedTimers.forEach(herDur); restIsler = [];
    feedTimers = [];
    for (var k in socks) { try { socks[k].close(); } catch (e) { /* */ } }
    socks = {};
    if (ekIsci) ekIsci.postMessage({ tur: 'dur' }); // akış işçisinin soketleri de kapanır (engine/ekdefter.js)
    for (var f in feeds) feeds[f].book.ok = false;
  }

  /** Birleşik profil: {step, base, n, bid[], ask[], mid, kapsam[], canli[]} */
  var profOnb = {}, profOnbN = 0;
  function profil(pLo, pHi, step, sadeceHizli, secim) { // döner: kova dizileri + en iyi alış (bb) / satış (ba) + borsaların kapsamı
    var n = Math.ceil((pHi - pLo) / step) + 2, base = Math.floor(pLo / step) * step;
    var bid = new Float64Array(n), ask = new Float64Array(n);
    var bidK = new Int8Array(n).fill(-1), askK = new Int8Array(n).fill(-1), bidKm = new Float64Array(n), askKm = new Float64Array(n);
    var t = simdi(), canli = [], bb = -Infinity, ba = Infinity, kapsam = [], bF = {}, aF = {};
    for (var k in feeds) {
      if (secim && !secim(k)) continue;
      var f = feeds[k], bk = f.book, fi = FEED_SIRA.indexOf(k);
      if (!bk.ok || t - bk.t > (f.derin ? 60000 : 20000)) continue;
      if (sadeceHizli && !f.hizli) continue;
      if (!f.derin) canli.push(f.ad);
      // derin defter, aynı borsanın ince defterinin kapsadığı fiyatları çift saymaz
      var ub = f.derin && feeds[f.ust] ? feeds[f.ust].book : null, okxFk = ub && ub.ok && t - ub.t < 15000 ? (ub.kapsamV === ub.v ? ub.kapsamO : (ub.kapsamV = ub.v, ub.kapsamO = ub.kapsam())) : null;
      // v53 önbellek: defter son çağrıdan beri değişmediyse (REST defterleri 3–15 sn'de bir gelir) aynı kova dizileri yeniden kullanılır;
      // 5000 kademelik derin defter artık saniyede beş kez baştan taranmıyor.
      var okey = k + '#' + base + '|' + step + '|' + n, on = profOnb[okey], anah = bk.v + '|' + (okxFk ? okxFk.lo + '|' + okxFk.hi : '');
      if (on && on.anah === anah) {
        bF[k] = on.B; aF[k] = on.A;
        for (var r0 = 0; r0 < n; r0++) { var vb = on.B[r0], va = on.A[r0]; if (vb) { bid[r0] += vb; if (vb > bidKm[r0]) { bidKm[r0] = vb; bidK[r0] = fi; } } if (va) { ask[r0] += va; if (va > askKm[r0]) { askKm[r0] = va; askK[r0] = fi; } } }
        if (!f.derin) { if (on.bb > bb) bb = on.bb; if (on.ba < ba) ba = on.ba; kapsam.push({ ad: f.kisa, lo: on.lo, hi: on.hi }); } else if (isFinite(on.lo)) kapsam.push({ ad: 'O+', lo: on.lo, hi: on.hi });
        continue;
      }
      var satirB = new Float64Array(n), satirA = new Float64Array(n), bbF = -Infinity, baF = Infinity;
      bF[k] = satirB; aF[k] = satirA;
      var lo = Infinity, hi = -Infinity;
      bk.b.forEach(function (q, tk) {
        var p = tk / SEM.tick;
        if (f.derin && okxFk && p >= okxFk.lo) return;
        if (!f.derin && p > bbF) bbF = p;
        if (p < lo) lo = p;
        var r = Math.floor((p - base) / step + 1e-7);
        if (r >= 0 && r < n) { bid[r] += p * q; satirB[r] += p * q; }
      });
      bk.a.forEach(function (q, tk) {
        var p = tk / SEM.tick;
        if (f.derin && okxFk && p <= okxFk.hi) return;
        if (!f.derin && p < baF) baF = p;
        if (p > hi) hi = p;
        var r = Math.floor((p - base) / step + 1e-7);
        if (r >= 0 && r < n) { ask[r] += p * q; satirA[r] += p * q; }
      });
      for (var rr = 0; rr < n; rr++) {
        if (satirB[rr] > bidKm[rr]) { bidKm[rr] = satirB[rr]; bidK[rr] = fi; }
        if (satirA[rr] > askKm[rr]) { askKm[rr] = satirA[rr]; askK[rr] = fi; }
      }
      if (bbF > bb) bb = bbF; if (baF < ba) ba = baF;
      if (++profOnbN > 400) { profOnb = {}; profOnbN = 0; }
      profOnb[okey] = { anah: anah, B: satirB, A: satirA, bb: bbF, ba: baF, lo: lo, hi: hi };
      if (!f.derin) kapsam.push({ ad: f.kisa, lo: lo, hi: hi });
      else if (isFinite(lo)) kapsam.push({ ad: 'O+', lo: lo, hi: hi });
    }
    return { step: step, base: base, n: n, bid: bid, ask: ask, bidK: bidK, askK: askK, mid: (bb + ba) / 2, bb: bb, ba: ba, canli: canli, kapsam: kapsam, bF: bF, aF: aF };
  }

  /* --------- çekilen / eklenen likidite (piyasa yapıcı davranışı vekili) --------- */
  // Bir olay ancak İKİ ardışık ölçümde (≈2 sn arayla) sürerse kaydedilir: REST anlık görüntü gürültüsü elenir.
  var cekGecmis = [], cekOlay = [], cekSon = {}, cekAday = {};
  function cekilmeIzle() {
    var t = simdi();
    var mid0 = sonFiyat.p;
    if (!(mid0 > 0)) return;
    var step = niceStep(mid0 * 0.0004);
    var pr = profil(mid0 * 0.994, mid0 * 1.006, step, true);
    if (pr.canli.length < 2) return;
    cekGecmis.push({ t: t, pr: pr });
    while (cekGecmis.length && cekGecmis[0].t < t - 12000) cekGecmis.shift();
    var eski = cekGecmis.find(function (x) { return x.t >= t - 6000; });
    if (!eski || eski === cekGecmis[cekGecmis.length - 1] || eski.pr.base !== pr.base || eski.pr.step !== pr.step) return;
    var minDuvar = esikUsd(+opt.duvarMin > 0 ? +opt.duvarMin : 3000000);
    var dokunma = sonFiyat.pencere;
    var pmin = Infinity, pmax = -Infinity;
    dokunma.forEach(function (x) { if (x[0] >= eski.t) { pmin = Math.min(pmin, x[1]); pmax = Math.max(pmax, x[1]); } });
    var gorulen = {};
    for (var r = 0; r < pr.n; r++) {
      var p = pr.base + (r + 0.5) * step;
      [[eski.pr.bid[r], pr.bid[r], 1], [eski.pr.ask[r], pr.ask[r], -1]].forEach(function (z) {
        var once = z[0], simd = z[1], yon = z[2];
        var dokundu = p >= pmin - 2 * step && p <= pmax + 2 * step;
        var key = yon + ':' + Math.round(p);
        if (cekSon[key] && t - cekSon[key] < 30000) return;
        var tip = null, mik = 0;
        if (once >= minDuvar && simd < 0.35 * once && !dokundu) { tip = 'cekildi'; mik = once - simd; }
        else if (simd - once >= minDuvar && simd >= 3 * Math.max(once, 1)) { tip = 'eklendi'; mik = simd - once; }
        if (!tip) return;
        var aday = cekAday[key];
        gorulen[key] = 1;
        if (!aday || aday.tip !== tip) { cekAday[key] = { tip: tip, t: t }; return; } // ilk görülme: aday
        if (t - aday.t < 1800) return;
        delete cekAday[key];
        cekSon[key] = t;
        cekOlay.push({ t: t, p: p, usd: mik, yon: yon, tip: tip, dogum: perf() });
        if (tip === 'cekildi' && Math.abs(p - mid0) / mid0 < 0.005 && mik >= esikUsd(+opt.alarmCekilme > 0 ? +opt.alarmCekilme : 5000000)) {
          alarm('cekilme', usd(mik) + ' ' + (yon > 0 ? 'alış' : 'satış') + ' duvarı çekildi', fmtPx(p) + ' · fiyat gelmeden', T.amber);
        }
      });
    }
    for (var ak in cekAday) if (!gorulen[ak]) delete cekAday[ak]; // sürmeyen aday düşer
    while (cekOlay.length && cekOlay[0].t < t - 300000) cekOlay.shift();
  }

  /* =========================== ISI VERİSİ (defter panosu için) =========================== */
  // Her 2 sn'de birleşik defter (CEX + DEX) ±%3 içinde ~5$ kovalara toplanır; 10 sn'lik sütunlarda ortalanır (son 60 dk).
  // Grafiğe ÇİZİLMEZ; DEFTER panosundaki ısı haritası bundan çizilir (seçilen kademe adımına göre yeniden toplanır).
  var ISI_KOL = 360, ISI_SN = 10, isi = null;
  function isiOrnek() {
    if (typeof document === 'undefined') return;
    var mid = sonFiyat.p;
    if (!(mid > 0)) return;
    if (!isi || mid < isi.taban + isi.kova * 40 || mid > isi.taban + isi.kova * (isi.satir - 40)) {
      var kova = niceStep(mid * 0.00008), satir = Math.ceil((mid * 0.06) / kova);
      isi = { kova: kova, satir: satir, taban: Math.floor((mid * 0.97) / kova) * kova, veri: new Float32Array(ISI_KOL * satir), say: new Uint16Array(ISI_KOL), orta: new Float64Array(ISI_KOL), kol0: Math.floor(simdi() / 1000 / ISI_SN), sonKol: -1 };
    }
    var kol = Math.floor(simdi() / 1000 / ISI_SN), c = kol % ISI_KOL, S = isi.satir;
    if (kol !== isi.sonKol) {
      // atlanan sütunlar (sekme uyuduysa) temizlenir
      for (var ara = Math.max(isi.sonKol < 0 ? kol : isi.sonKol + 1, kol - ISI_KOL + 1); ara <= kol; ara++) { var cc = ara % ISI_KOL; isi.veri.fill(0, cc * S, (cc + 1) * S); isi.say[cc] = 0; isi.orta[cc] = 0; }
      isi.sonKol = kol; if (kol - isi.kol0 >= ISI_KOL) isi.kol0 = kol - ISI_KOL + 1;
    }
    var pr = profil(isi.taban, isi.taban + S * isi.kova, isi.kova, false);
    if (!pr.canli.length) return;
    var r0 = Math.round((pr.base - isi.taban) / isi.kova);
    for (var r = 0; r < pr.n; r++) { var rr = r0 + r; if (rr >= 0 && rr < S) isi.veri[c * S + rr] += pr.bid[r] + pr.ask[r]; }
    isi.say[c]++;
    isi.orta[c] = isFinite(pr.mid) ? pr.mid : mid;
  }

  /* =========================== TAKOZLAR (duran / tutan / çekilen duvarlar) =========================== */
  // ±%1,5 içinde 20$ satırlar; duvar = ortancanın ≥4 katı ve ≥3M$. Fiyat duvara değip ondan uzaklaşırsa ve duvar hâlâ
  // duruyorsa "TUTTU" sayılır (fiyatı tutan seviye). Fiyat gelmeden kaybolan duvar ayrıca cekOlay ile izlenir.
  var takoz = {}, takozT = 0;
  function takozIzle() {
    var fy = sonFiyat.p;
    if (!(fy > 0)) return;
    var step = 20 * SEM.birim, pr = profil(fy * 0.985, fy * 1.015, step, false);
    if (!pr.canli.length) return;
    var vals = [];
    for (var r = 0; r < pr.n; r++) { if (pr.bid[r] > 0) vals.push(pr.bid[r]); if (pr.ask[r] > 0) vals.push(pr.ask[r]); }
    vals.sort(function (a, b) { return a - b; });
    var med = vals.length ? vals[vals.length >> 1] : 0, su = simdi(), gorulen = {};
    for (r = 0; r < pr.n; r++) {
      [[pr.bid[r], 1, pr.bidK[r]], [pr.ask[r], -1, pr.askK[r]]].forEach(function (z) {
        if (!(z[0] >= Math.max(esikUsd(3e6), 4 * med))) return;
        var p = pr.base + (r + 0.5) * step, id = z[1] + ':' + Math.round(p / step);
        gorulen[id] = 1;
        var w = takoz[id] || (takoz[id] = { p: p, yon: z[1], ilk: su, tuttu: 0, degdi: false, k: z[2] });
        w.v = z[0]; w.son = su; w.k = z[2];
        var uzak = Math.abs(fy - p);
        if (uzak <= step * 1.2) w.degdi = true;
        else if (w.degdi && uzak >= step * 4) { w.degdi = false; w.tuttu++; if (su - w.ilk > 60000) anlat('tuttu' + id, fmtPx(p).replace('.0', '') + ' ' + usd(w.v) + ' ' + (w.yon > 0 ? 'ALIŞ' : 'SATIŞ') + ' duvarı fiyatı TUTTU (' + w.tuttu + '. kez) — güçlü ' + (w.yon > 0 ? 'destek' : 'direnç'), w.yon > 0 ? T.bull : T.bear, 1.5, 60000); }
      });
    }
    for (var id2 in takoz) if (!gorulen[id2] && su - takoz[id2].son > 4000) delete takoz[id2];
  }

  /* =========================== HABER KANALI (çok kaynaklı, ücretsiz) =========================== */
  // Tree of Alpha (traderların hızlı haber akışı: X/Twitter'daki önemli hesaplar, borsa duyuruları, bloglar),
  // Blockchair haber toplayıcı (ana akım kripto yayınları), Binance / Bybit / Bitget resmî duyuruları.
  // Başlıklar Türkçeye çevrilir (tarayıcının yerleşik çevirmeni, yoksa Google Çeviri). Önemli haber defterin altındaki
  // AKIŞ alanında belirir, okunacak kadar durur, sonra akış geri gelir.
  var haberler = [], haberGor = {}, haberKuyruk = [], haberAktif = null, haberIlk = {}, haberZaman = {};
  var ONEMLI = /bitcoin|\bbtc\b|etf|\bfed\b|fomc|powell|\bcpi\b|inflation|rate (cut|hike)|\bsec\b|liquidat|hack|exploit|binance|coinbase|blackrock|microstrategy|strategy|saylor|treasury|tariff|trump|sanction|halt|delist|futures|perpetual|stablecoin|tether|usdt|circle|el salvador|reserve/i;
  var ceviriOnbellek = {}, ceviriciVar = null, ceviriSira = [], ceviriAktif = 0;
  /** sıralı çeviri: aynı anda en fazla 2 istek (sayfayı ve ağı yormaz) */
  function cevirSirali(h, sonra) {
    if (sonra) (h.bekleyen || (h.bekleyen = [])).push(sonra);
    if (h.tr) { bekleyenleriCalistir(h); return; }
    if (h.cevriliyor) return;
    h.cevriliyor = true;
    ceviriSira.push(h);
    ceviriPompa();
    // çeviri 6 sn'de gelmezse haber İngilizce olarak geçer (akış durmasın)
    if (sonra) setTimeout(function () { bekleyenleriCalistir(h); }, 6000);
  }
  function bekleyenleriCalistir(h) { var b = h.bekleyen || []; h.bekleyen = []; b.forEach(function (f) { try { f(); } catch (e) { /* */ } }); }
  function ceviriPompa() {
    while (ceviriAktif < 2 && ceviriSira.length) {
      var h = ceviriSira.shift();
      ceviriAktif++;
      cevir(h.baslik).then(function (hh) { return function (tr) { hh.tr = tr; bekleyenleriCalistir(hh); }; }(h)).catch(function () { /* */ }).then(function () { ceviriAktif--; ceviriPompa(); });
    }
  }
  function cevir(metin) {
    if (ceviriOnbellek[metin]) return Promise.resolve(ceviriOnbellek[metin]);
    var bitir = function (s) { ceviriOnbellek[metin] = s; return s; };
    var gtx = function () {
      return fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t&q=' + encodeURIComponent(metin.slice(0, 400)))
        .then(function (r) { return r.json(); })
        .then(function (j) { return bitir(j && j[0] ? j[0].map(function (p) { return p[0]; }).join('') : metin); })
        .catch(function () { return metin; });
    };
    try {
      if (ceviriciVar === null && W.Translator && W.Translator.availability) {
        ceviriciVar = Promise.race([
          W.Translator.availability({ sourceLanguage: 'en', targetLanguage: 'tr' }).then(function (d) { return d === 'available' ? W.Translator.create({ sourceLanguage: 'en', targetLanguage: 'tr' }) : null; }),
          new Promise(function (r) { setTimeout(function () { r(null); }, 3000); })
        ]).catch(function () { return null; });
      }
    } catch (e) { ceviriciVar = Promise.resolve(null); }
    return Promise.resolve(ceviriciVar).then(function (c) { return c ? c.translate(metin).then(bitir).catch(gtx) : gtx(); });
  }
  function haberEkle(h, ilkYukleme) {
    var anahtar = (h.baslik || '').toLowerCase().replace(/\W+/g, ' ').slice(0, 80);
    if (!anahtar || haberGor[anahtar]) return;
    haberGor[anahtar] = 1;
    h.onemli = ONEMLI.test(h.baslik);
    haberler.push(h);
    haberler.sort(function (a, b) { return b.t - a.t; });
    if (haberler.length > 40) haberler.length = 40;
    // her haber Türkçeye çevrilir; önemli ve taze olan ÇEVİRİ BİTİNCE (en geç 6 sn) bildirilir ve defterin altında gösterilir
    var duyur = !ilkYukleme && h.onemli && simdi() - h.t < 15 * 60000, taze = !ilkYukleme && simdi() - h.t < 30 * 60000;
    cevirSirali(h, duyur ? function () {
      if (h.duyuruldu) return;
      h.duyuruldu = true;
      haberKuyruk.push(h);
      anlat('haber' + anahtar.slice(0, 40), 'HABER · ' + h.kaynak + ' · ' + (h.tr || h.baslik).slice(0, 120), T.violet, ui.acik.length || dTam ? 0.5 : 1);
    } : taze ? function () { akisEkle({ metin: (h.tr || h.baslik).slice(0, 140), etiket: h.kaynak || 'Haber', renk: T.violet, tur: 'haber', sem: null }); } : null); // önemsizler yalnız alttaki kayan yazıda
  }
  function haberGetir(ad, url, ayr, ms) {
    if (haberZaman[ad] && simdi() - haberZaman[ad] < ms) return;
    haberZaman[ad] = simdi();
    var ilk = !haberIlk[ad];
    fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      (ayr(j) || []).forEach(function (h) { if (h && h.baslik) haberEkle(h, ilk); });
      haberIlk[ad] = true;
    }).catch(function () { /* kaynak geçici olarak yok */ });
  }
  function haberYokla() {
    haberGetir('tree', 'https://news.treeofalpha.com/api/news?limit=30', function (j) {
      return Array.isArray(j) ? j.filter(function (x) { return x.title && !/^[^:]{1,60}: https?:\/\/\S+$/.test(x.title.trim()); }).map(function (x) {
        return { kaynak: 'Tree · ' + (x.source || ''), baslik: String(x.title).replace(/\s+/g, ' ').trim(), t: +x.time || simdi(), url: x.url || '' };
      }) : [];
    }, 20000);
    haberGetir('blockchair', 'https://api.blockchair.com/news?limit=15', function (j) {
      return j && j.data ? j.data.filter(function (x) { return x.language === 'en' || !x.language; }).map(function (x) { return { kaynak: x.source || 'Blockchair', baslik: x.title, t: Date.parse((x.time || '').replace(' ', 'T') + 'Z') || simdi(), url: x.link || '' }; }) : [];
    }, 120000);
    haberGetir('binance', 'https://www.binance.com/bapi/composite/v1/public/cms/article/list/query?type=1&pageNo=1&pageSize=6', function (j) {
      var out = [];
      if (j && j.data && j.data.catalogs) j.data.catalogs.forEach(function (c) { (c.articles || []).slice(0, 3).forEach(function (a) { out.push({ kaynak: 'Binance · ' + c.catalogName, baslik: a.title, t: +a.releaseDate || simdi(), url: '' }); }); });
      return out;
    }, 120000);
    haberGetir('bybit', 'https://api.bybit.com/v5/announcements/index?locale=en-US&limit=8', function (j) {
      return j && j.result && j.result.list ? j.result.list.map(function (x) { return { kaynak: 'Bybit · ' + ((x.type && x.type.title) || 'duyuru'), baslik: x.title, t: +x.dateTimestamp || simdi(), url: x.url || '' }; }) : [];
    }, 180000);
    haberGetir('bitget', 'https://api.bitget.com/api/v2/public/annoucements?language=en_US', function (j) {
      return j && Array.isArray(j.data) ? j.data.slice(0, 8).map(function (x) { return { kaynak: 'Bitget · ' + (x.annDesc || 'duyuru'), baslik: x.annTitle, t: +x.cTime || simdi(), url: x.annUrl || '' }; }) : [];
    }, 180000);
  }

  /* =========================== ARAYÜZ DURUMU =========================== */
  var ui = { alarm: true, alarmAkis: false, tost: false, ses: true, arac: 'imlec', miknatis: false, surekli: false, cizimKilit: false, cizimGizli: false, grupArac: {}, hesap: 0, riskYuzde: 1, tema: 'koyu', palet: 'yumusak', mum: 'tema', izgara: false,
    gst: [], favGst: null, favZd: null, ekZd: [], favSem: ['BTC', 'ETH', 'SOL'], lejKapali: false, panelW: 392,
    acik: [], acikTam: ['isi', 'islem'], igne: {}, oran: { dom: 1.45, islem: 0.85 }, grup: { defter: 10, dom: 10, isi: 20 }, isiDk: 30, birim: 'usd', yogun: 'normal', kol: {}, psSn: 10, izSn: 60, donem: 'gun',
    borsaKapali: {}, bantMin: 10000, bantYon: 'hepsi', isiKon: 0.55, balon: true, ucret: 5, duvarEsik: 0, tumBorsa: true };
  try { var kay = W.localStorage && W.localStorage.getItem('lie.v11.ui'); if (kay) ui = Object.assign(ui, JSON.parse(kay)); } catch (e) { /* */ }
  ui.arac = 'imlec';
  if ((+ui.tasarim || 0) < 34) { ui.tasarim = 34; ui.palet = 'yumusak'; ui.mum = 'tema'; ui.izgara = false; if (ui.efekt === 'cyber') ui.efekt = 'sade'; } // tasarım dili v34: yumuşak renkler
  if ((+ui.tasarim || 0) < 45) { ui.tasarim = 45; ui.surekli = false; ui.acik = (ui.acik || []).filter(function (k) { return k !== 'defter' && k !== 'dom'; }); ui.acikTam = (ui.acikTam || []).filter(function (k) { return k !== 'defter' && k !== 'dom'; }); if (kay) ui.kdEkle = true; } // kayıtlı ayarı olan kullanıcıya kademe profili bir kez eklenir // v45: çizimden sonra imlece dön (kayıtlı "sürekli" kipi sıfırlanır)
  ['igne', 'oran', 'grup', 'kol', 'borsaKapali', 'grupArac', 'czVars', 'czSablon'].forEach(function (k) { if (!ui[k] || typeof ui[k] !== 'object') ui[k] = {}; });
  function uiKaydet() { if (!aktifMi()) return; try { W.localStorage.setItem('lie.v11.ui', JSON.stringify(ui)); } catch (e) { /* */ } }

  var sesCtx = null, sonAlarm = {}, sonSes = 0;
  function sesHazirla() {
    try { sesCtx = sesCtx || new (W.AudioContext || W.webkitAudioContext)(); if (sesCtx.state === 'suspended') sesCtx.resume(); } catch (e) { /* */ }
  }
  /* Grafikle etkileşim (kaydırma, yakınlaştırma, sürükleme, zaman dilimi geçişi) sürerken ikincil paneller bekler; grafik kareleri öncelikli. */
  function etkilesimBildir() { W.__lieEtk = perf(); }
  function etkilesimde() { return perf() - (W.__lieEtk || 0) < 220; }
  if (typeof document !== 'undefined' && !W.__lieEtkDinle) {
    W.__lieEtkDinle = true;
    var etkHedef = function (e) { var t = e.target; return !(t && t.closest && t.closest('.lie-defter, .lie-pop, .lie-cza, .lie-ga')); };
    document.addEventListener('wheel', function (e) { if (etkHedef(e)) W.__lieEtk = perf(); }, { capture: true, passive: true });
    document.addEventListener('pointermove', function (e) { if (e.buttons && etkHedef(e)) W.__lieEtk = perf(); }, { capture: true, passive: true });
  }
  if (typeof document !== 'undefined' && !W.__lieSesDinle) {
    W.__lieSesDinle = true;
    document.addEventListener('pointerdown', function () { sesHazirla(); }, { capture: true });
  }
  function bip(renk) {
    if (!ui.ses || !sesCtx || simdi() - sonSes < 1500) return;
    sonSes = simdi();
    try {
      var su = sesCtx.currentTime, f = renk === T.bear ? [659, 523] : renk === T.amber ? [587, 587] : renk === T.violet ? [523, 784] : [523, 659];
      f.forEach(function (hz, k) {
        var o = sesCtx.createOscillator(), g = sesCtx.createGain(), t0 = su + k * 0.12;
        o.type = 'triangle'; o.frequency.value = hz;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        o.connect(g); g.connect(sesCtx.destination); o.start(t0); o.stop(t0 + 0.3);
      });
    } catch (e) { /* */ }
  }
  /** Alarm: anlatıcıya yazar; önem ≥1,5 ses, önem 2 (kurulum/OTE) ayrıca masaüstü bildirimi (sekme gizliyse) */
  function alarm(tur, baslik, metin, renk) {
    if (tur === 'buyuk' || tur === 'cekilme') return; // anlatıcı kendi eşikleriyle yazar
    var t = simdi();
    if (sonAlarm[tur + baslik] && t - sonAlarm[tur + baslik] < 30000) return;
    sonAlarm[tur + baslik] = t;
    var onem = tur === 'kurulum' || tur === 'ote' ? 2 : tur === 'yaklasma' ? 1.5 : 1;
    anlat(tur + baslik, baslik + (metin ? ' · ' + metin : ''), renk || T.violet, onem, 30000);
    try {
      if (ui.alarm && onem >= 2 && typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification('Followoney · ' + baslik, { body: metin });
    } catch (e) { /* */ }
  }

  /* =========================== RİSK: pozisyon boyutu, maliyet, karne =========================== */
  // Boyut = hesap × risk% ÷ stop mesafesi (kaldıraç boyutu DEĞİŞTİRMEZ, yalnız teminatı). Kâğıt hesap: emir gönderilmez.
  // Maliyet (OKX VIP0): limit giriş 2 bp + stop 5 bp + 1 bp kayma = 8 bp → stop dar ise riskin büyük payı ücrete gider.
  var MALIYET_BP = 8;
  function riskBp(giris, stop) { return Math.abs(giris - stop) / giris * 1e4; }
  function maliyetR(giris, stop) { var r = riskBp(giris, stop); return r > 0 ? MALIYET_BP / r : NaN; }
  function boyutYazi(giris, stop, hesap, yuzde) {
    var h = hesap === undefined ? +ui.hesap : +hesap, rz = clamp(+(yuzde === undefined ? ui.riskYuzde : yuzde) || 1, 0.1, 5), m = Math.abs(giris - stop);
    if (!(h > 0) || !(m > 0)) return '';
    var riskUsd = h * rz / 100, adet = riskUsd / m, kont = SEM.ctVal > 0 ? adet / SEM.ctVal : NaN;
    var ad = adet >= 100 ? adet.toFixed(0) : adet >= 1 ? adet.toFixed(2) : adet.toPrecision(2);
    return 'boyut ' + ad + ' ' + SEM.base + (isFinite(kont) ? ' (' + (kont >= 10 ? kont.toFixed(0) : kont.toFixed(1)) + ' kontrat)' : '') + ' · risk $' + riskUsd.toFixed(riskUsd < 100 ? 2 : 0);
  }
  function sonFiyatAl() { if (sonFiyat.p > 0) return sonFiyat.p; var m = mtf['5m']; var x = m && m.mumlar && m.mumlar[m.mumlar.length - 1]; return x ? x.c : 0; }
  function kisaBoyut(giris, stop) { var b = boyutYazi(giris, stop); return b ? ' · ' + b.replace(/ · risk.*/, '').replace('boyut ', '') : ''; }
  function riskOzet(giris, stop) {
    var r = riskBp(giris, stop), mr = maliyetR(giris, stop), b = boyutYazi(giris, stop);
    return 'stop ' + r.toFixed(0) + ' bp · ücret ≈ ' + (isFinite(mr) ? mr.toFixed(2) : '-') + 'R' + (mr > 0.15 ? ' ⚠ dar stop' : '') + (b ? ' · ' + b : '');
  }
  // 3 yıllık geçmiş test (2023-11..2026-10, maliyet sonrası; docs/ARASTIRMA_SETUP_TR.md §8)
  var KARNE = {
    mtf: '3 yıl BTC −0,10R/işlem · ETH −0,08 · SOL −0,07 · KANIT YOK',
    ote: '15 coin serisi, 1.179 işlem: +0,08R/işlem · zayıf kanıt'
  };
  function riskPaneli(anchor) {
    popAc(anchor, function (e) {
      pBas(e, 'RİSK · POZİSYON BOYUTU'); pNot(e, 'Kâğıt hesap; emir gönderilmez.');
      var ornek = el('div', 'pn ornek');
      var guncelle = function () {
        var p = sonFiyatAl(), st = p ? p * (1 - 0.004) : 0;
        ornek.textContent = p ? 'Örnek: ' + fmtPx(p) + ' giriş, %0,4 stop → ' + (boyutYazi(p, st) || 'hesap girin') + ' · ücret ≈ ' + maliyetR(p, st).toFixed(2) + 'R' : '';
      };
      [['hesap', 'Hesap (USDT)', +ui.hesap > 0 ? +ui.hesap : ''], ['riskYuzde', 'İşlem başı risk %', +ui.riskYuzde || 1]].forEach(function (z) {
        var l = el('label', 'gir'), inp = el('input'); l.appendChild(el('span', '', z[1])); inp.value = z[2]; inp.setAttribute('inputmode', 'decimal');
        inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') popKapat(); });
        inp.addEventListener('input', function () { var v = parseFloat(String(inp.value).replace(',', '.')); ui[z[0]] = isFinite(v) && v > 0 ? v : (z[0] === 'hesap' ? 0 : 1); uiKaydet(); guncelle(); kabukYenile(); istek(true); });
        l.appendChild(inp); e.appendChild(l);
      });
      e.appendChild(ornek); guncelle(); pCiz(e);
      pNot(e, 'Boyut = hesap × risk % ÷ stop mesafesi. Kaldıraç boyutu değiştirmez, yalnız teminatı değiştirir. Yaygın sınır: işlem başı %0,5–1.');
    });
  }

  /* =========================== BİLDİRİMLER (sağdan sola açılan, bekleyip kaybolan) =========================== */
  var bildirimKutu = null, bildirimKuyruk = [], bildirimSon = 0;
  function anlat(anahtar, metin, renk, onem, sure) {
    var t = simdi();
    if (!ui.alarm && onem < 2 && sure !== 0) onem = Math.min(onem || 0, 0.5);
    if (anlatSon[anahtar] && t - anlatSon[anahtar] < (sure || 120000)) return;
    anlatSon[anahtar] = t;
    if (!ui.alarmAkis && /^(cek|ekl|denge|duvar|emilim|oi[+-]|b\d|l\d)/.test(anahtar)) onem = 0; // defter/akış olayları: istenmedikçe yalnız listede
    anlatim.push({ t: t, metin: metin, renk: renk || T.text, onem: onem || 0 });
    if ((onem || 0) >= 0.5 && !/^(kdpin|ekran|dok)/.test(anahtar)) akisEkle({ metin: metin, renk: renk || T.text, tur: /^haber/.test(anahtar) ? 'haber' : 'gosterge', sem: /^haber/.test(anahtar) ? null : SEM.base, onem: onem }); // v51: alttaki kayan yazı
    if (anlatim.length > 40) anlatim.shift();
    if ((onem || 0) < 1) return; // v52: grafiğin üstüne bildirim düşmez; hepsi alttaki kayan yazıda (ve Bildirimler listesinde). Ses kalır.
    if (ui.alarm && onem >= 2) zilCal(1); else if (ui.alarm && onem >= 1.5) bip(renk);
  }
  var anlatim = [], anlatSon = {};
  function bildirimPompa() {
    if (!bildirimKutu || !bildirimKuyruk.length) return;
    var su = simdi();
    if (su - bildirimSon < 2200) return;
    bildirimSon = su;
    // önemliler önce
    bildirimKuyruk.sort(function (a, b) { return b.onem - a.onem || a.t - b.t; });
    var b = bildirimKuyruk.shift();
    var k = document.createElement('div');
    k.className = 'lie-tost' + (b.onem >= 2 ? ' onemli' : '');
    k.style.setProperty('--r', b.renk);
    var z = document.createElement('i'); z.textContent = saat(b.t).slice(0, 5);
    var m = document.createElement('span'); m.textContent = b.metin;
    k.appendChild(z); k.appendChild(m);
    bildirimKutu.insertBefore(k, bildirimKutu.firstChild);
    while (bildirimKutu.children.length > 3) bildirimKutu.removeChild(bildirimKutu.lastChild);
    var kal = b.onem >= 2 ? 11000 : 7000;
    setTimeout(function () { k.classList.add('cik'); setTimeout(function () { k.remove(); }, 450); }, kal);
  }

  /* =========================== ANLATICI (olayları cümleye çevirir) =========================== */
  var anlatiDurum = { kir: null, sup: 0, supHazir: false, htf: {}, cek: 0, buyuk: 0, lik: 0, oi: 0, denge: 0, emilim: 0, ozet: 0, duvar: {} };
  function anlatiTara() {
    var su = simdi(), A = anlatiDurum, fy = bars.length ? bars[bars.length - 1].c : sonFiyat.p;
    if (!(fy > 0)) return;
    var k = yapi.sonKirilim, yv = false; // yapı bildirimlerini Followoney verir
    if (k && k !== A.kir) {
      if (yv && A.kir !== null && k.i >= yapi.i - 1) anlat('kir' + k.t2, zdYaz(tf) + ' ' + (k.yon > 0 ? '▲ ' : '▼ ') + k.tag + ' ' + fmtPx(k.p) + (k.tag === 'CHoCH' ? ' — trend DÖNDÜ (' + (k.yon > 0 ? 'yükseliş' : 'düşüş') + ')' : ' — trend ' + (k.yon > 0 ? 'yükselişte' : 'düşüşte') + ' devam'), k.yon > 0 ? T.bull : T.bear, k.tag === 'CHoCH' ? 1.5 : 1);
      A.kir = k;
    }
    var ik = icYapi.sonKirilim;
    if (ik && ik !== A.ik) {
      if (yv && A.ik && ik.i >= icYapi.i - 1 && ik.tag === 'CHoCH') anlat('ik' + ik.t2, zdYaz(tf) + ' iç yapı ' + (ik.yon > 0 ? '▲' : '▼') + ' CHoCH ' + fmtPx(ik.p) + (yapi.trend && ik.yon !== yapi.trend ? ' — ana trend ' + (yapi.trend > 0 ? 'yükselişte' : 'düşüşte') + ', bu bir DÜZELTME' : ' — düzeltme bitti, ana trend yönüne döndü'), ik.yon > 0 ? T.bull : T.bear, 1);
      A.ik = ik;
    }
    if (!A.pd) A.pd = {};
    oncekiSeviyeler().forEach(function (s0) {
      var id = s0.ad + s0.t, gecti = s0.ust ? fy > s0.p : fy < s0.p;
      if (A.pd[id] === undefined) { A.pd[id] = gecti; return; }
      if (gecti && !A.pd[id] && gstUyari('seviye')) anlat('pd' + id, s0.ad + ' ' + fmtPx(s0.p) + (s0.ust ? ' aşıldı' : ' kırıldı') + ' — önceki ' + (s0.ad.charAt(1) === 'D' ? 'gün' : s0.ad.charAt(1) === 'W' ? 'hafta' : 'ay') + (s0.ust ? ' tepesindeki' : ' dibindeki') + ' stoplar alındı', T.amber, 1.5);
      A.pd[id] = gecti;
    });
    ['15m', '30m', '1H', '4H'].forEach(function (key) {
      var m = mtf[key];
      if (!m || !m.bolge || m.sec <= tf || !m.bolge.sonKirilim) return;
      var s2 = m.bolge.sonKirilim, id = s2.t2 + ':' + s2.tag;
      if (yv && A.htf[key] && A.htf[key] !== id) anlat('htf' + key + id, kAd(key) + ' ' + (s2.yon > 0 ? '▲ ' : '▼ ') + s2.tag + ' ' + fmtPx(s2.p) + (s2.tag === 'CHoCH' ? ' — ' + kAd(key) + ' trendi döndü' : ''), s2.yon > 0 ? T.bull : T.bear, 1.5);
      A.htf[key] = id;
    });
    if (!A.supHazir) { yapi.olaylar.forEach(function (e0) { if (e0.tip === 'supurme' && e0.t > A.sup) A.sup = e0.t; }); A.supHazir = true; }
    for (var q = 0; q < yapi.olaylar.length; q++) {
      var e = yapi.olaylar[q];
      if (e.tip !== 'supurme' || e.t <= A.sup) continue;
      A.sup = e.t;
      if (!gstUyari('likidite')) continue;
      var geri = e.tur > 0 ? fy < e.p : fy > e.p;
      anlat('sup' + e.p, (e.tur > 0 ? 'BSL ' : 'SSL ') + fmtPx(e.p) + ' süpürüldü — ' + (e.tur > 0 ? 'üstteki' : 'alttaki') + ' stoplar alındı' + (geri ? ', fiyat geri döndü (av olabilir)' : ''), T.amber, 1);
    }
    for (; A.cek < cekOlay.length; A.cek++) {
      var c = cekOlay[A.cek];
      if (c.tip === 'cekildi') anlat('cek' + Math.round(c.p), fmtPx(c.p).replace('.0', '') + '\'de ' + usd(c.usd) + ' ' + (c.yon > 0 ? 'ALIŞ' : 'SATIŞ') + ' duvarı fiyat gelmeden ÇEKİLDİ — sahte olabilir', T.amber, 1);
      else anlat('ekl' + Math.round(c.p), fmtPx(c.p).replace('.0', '') + '\'e +' + usd(c.usd) + ' ' + (c.yon > 0 ? 'ALIŞ' : 'SATIŞ') + ' emri yığıldı', c.yon > 0 ? T.bull : T.bear, 1);
    }
    if (A.cek > cekOlay.length) A.cek = cekOlay.length;
    var esik = esikUsd(+opt.alarmIslem > 0 ? +opt.alarmIslem : 2000000);
    for (; A.buyuk < buyuk.length; A.buyuk++) {
      var bb = buyuk[A.buyuk];
      if (bb.usd >= esik) anlat('b' + bb.t + bb.venue, (bb.side > 0 ? 'Büyük ALIM ' : 'Büyük SATIM ') + usd(bb.usd) + ' · ' + bb.venue + ' · ' + fmtPx(bb.px), bb.side > 0 ? T.bull : T.bear, 1, 1000);
    }
    if (A.buyuk > buyuk.length) A.buyuk = buyuk.length;
    for (; A.lik < liks.length; A.lik++) {
      var lq = liks[A.lik];
      if (lq.usd >= esikUsd(300000)) anlat('l' + lq.t, usd(lq.usd) + ' ' + (lq.side > 0 ? 'SHORT' : 'LONG') + ' likidasyonu (OKX) ' + fmtPx(lq.px), T.amber, 1, 1000);
    }
    if (A.lik > liks.length) A.lik = liks.length;
    if (su - A.denge > 30000) {
      A.denge = su;
      var pr = profil(fy * 0.99, fy * 1.01, niceStep(fy * 0.0005), false), sb = 0, sa = 0;
      for (var r = 0; r < pr.n; r++) { sb += pr.bid[r]; sa += pr.ask[r]; }
      var oran = sb + sa > 0 ? sb / (sb + sa) : 0.5;
      if (oran >= 0.6) anlat('denge+', '±%1 içinde ALICILAR baskın (%' + Math.round(oran * 100) + ') — altta kalın destek', T.bull, 1, 180000);
      else if (oran <= 0.4) anlat('denge-', '±%1 içinde SATICILAR baskın (%' + Math.round((1 - oran) * 100) + ') — üstte kalın direnç', T.bear, 1, 180000);
      for (var id in takoz) {
        var w = takoz[id];
        if (!w.bildirildi && su - w.ilk >= 300000) { w.bildirildi = true; var ven = w.k >= 0 ? feeds[FEED_SIRA[w.k]].ad : ''; anlat('duvar' + id, fmtPx(w.p).replace('.0', '') + '\'de ' + usd(w.v) + ' ' + (w.yon > 0 ? 'ALIŞ' : 'SATIŞ') + ' duvarı 5 dk\'dır duruyor' + (ven ? ' (' + ven + ')' : ''), w.yon > 0 ? T.bull : T.bear, 1); }
      }
    }
    if (su - A.emilim > 30000 && bars.length > 6) {
      A.emilim = su;
      var ak = akisNet(5), net = ak.al - ak.sat, tb = bars.length - 1, once = bars[Math.max(0, tb - Math.max(1, Math.round(300 / tf)))].c, deg = (fy / once - 1) * 100;
      if (net <= -esikUsd(3e6) && deg >= -0.02) anlat('emilim+', 'Son 5 dk ' + usd(net) + ' agresif SATIŞ ama fiyat düşmüyor → emilim: büyük pasif ALICI var', T.bull, 1.5, 300000);
      else if (net >= esikUsd(3e6) && deg <= 0.02) anlat('emilim-', 'Son 5 dk +' + usd(net) + ' agresif ALIŞ ama fiyat çıkmıyor → emilim: büyük pasif SATICI var', T.bear, 1.5, 300000);
    }
    if (su - A.oi > 60000) {
      A.oi = su;
      var od = oiDegisim(900);
      if (od !== null && od <= -0.3) anlat('oi-', 'OI 15 dk ' + od.toFixed(2) + '% → pozisyonlar kapanıyor (stop/likidasyon temizliği)', T.mint, 1, 600000);
      else if (od !== null && od >= 0.4) anlat('oi+', 'OI 15 dk +' + od.toFixed(2) + '% → yeni kaldıraçlı pozisyon birikiyor', T.amber, 1, 600000);
    }
    if (gstUyari('kurulum')) mtfAnlat();
    if (su - A.ozet > 180000) {
      A.ozet = su;
      var parca = [zdYaz(tf) + (yapi.trend > 0 ? ' ▲' : yapi.trend < 0 ? ' ▼' : ' ·')];
      ['15m', '1H', '4H'].forEach(function (key) { var m = mtf[key]; if (m && m.bolge && m.sec > tf) parca.push(kAd(key) + (m.bolge.trend > 0 ? ' ▲' : m.bolge.trend < 0 ? ' ▼' : ' ·')); });
      anlat('ozet' + su, 'ÖZET · ' + parca.join(' · '), T.text, 0, 1000);
    }
  }

  /* =========================== GRAFİK VE PANO BAĞLANTISI =========================== */
  var kdTuval = null, kdCtx = null;
  var ch = null, canvas = null, ctx = null, unsub = null, cizimKatman = null, hostDinle = null, hostEl = null;
  var dKok = null, dTuval = null, dCtx = null, dAlt = null, dPano = null, dGovde = null, dtAgirBitis = 0;
  function grafikBul() {
    if (typeof document === 'undefined') return null;
    var el = document.querySelector('.pane-chart');
    if (!el || !el.__vue__) return null;
    var seen = new Set();
    function f(c, d) {
      if (!c || d > 7 || seen.has(c)) return null;
      seen.add(c);
      var ks = Object.keys(c);
      for (var k = 0; k < ks.length; k++) { try { var x = c[ks[k]]; if (x && typeof x === 'object' && x.loadedIndicators && x.chartInstance) return x; } catch (e) { /* */ } }
      var kids = c.$children || [];
      for (var m = 0; m < kids.length; m++) { var r = f(kids[m], d + 1); if (r) return r; }
      return null;
    }
    return f(el.__vue__, 0);
  }
  function priceApi() {
    if (!ch) return null;
    var p = ch.loadedIndicators.find(function (x) { return x.id === 'price'; });
    return p && p.apis && p.apis[0] ? p : null;
  }
  function baglan() {
    if (!calisiyor || !aktifMi()) { if (canvas || cizimKatman) kaldirDom(); return false; } // durdurulmuş ya da yerini yeni sürüme bırakmış motor DOM kuramaz
    var c = grafikBul();
    if (!c) return false;
    if (c !== ch || !canvas || !canvas.isConnected) {
      kaldirDom();
      ch = c;
      var host = ch.chartElement;
      if (!host) return false;
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      stilEkle();
      canvas = document.createElement('canvas');
      canvas.className = 'lie-katman';
      canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:3;';
      host.appendChild(canvas);
      ctx = canvas.getContext('2d');
      // v51: kademe kendi tuvalinde — kendi yumuşatma karesi yalnız bu tuvali yeniden çizer, bütün katmanları değil (kasma kaynağıydı)
      kdTuval = document.createElement('canvas'); kdTuval.className = 'lie-katman lie-kd'; kdTuval.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:3;'; host.appendChild(kdTuval); kdCtx = kdTuval.getContext('2d');
      cizimKatman = document.createElement('div');
      cizimKatman.className = 'lie-cizim';
      host.appendChild(cizimKatman);
      hostEl = host;
      efektKur(host);
      alarmKur(host);
      cizimOlaylari(host);
      wgKur(host);
      lejKur(host);
      cizimCubuk();
      bildirimKutu = document.createElement('div');
      bildirimKutu.className = 'lie-bildirim';
      host.appendChild(bildirimKutu);
      var ts = ch.chartInstance.timeScale();
      var cb = function () { istek(true); };
      ts.subscribeVisibleLogicalRangeChange(cb);
      var ha = typeof ch.chartInstance.subscribeCrosshairMove === 'function' ? function (p) { var t0 = p && p.time !== undefined ? +p.time : null, p0 = p && p.point ? p.point : null; if (t0 === fareT && !p0 && !fareP) return; fareT = t0; fareP = p0; istek(true); } : null;
      if (ha) ch.chartInstance.subscribeCrosshairMove(ha);
      var ci = ch.chartInstance;
      unsub = function () { ts.unsubscribeVisibleLogicalRangeChange(cb); if (ha) ci.unsubscribeCrosshairMove(ha); };
      kabukKur();
      if (kabukRO) { try { kabukRO.disconnect(); } catch (e) { /* */ } }
      if (typeof ResizeObserver !== 'undefined' && host.parentElement) { kabukRO = new ResizeObserver(function () { boyutla(); }); kabukRO.observe(host.parentElement); }
    }
    if (kb && (!dKok || !dKok.isConnected)) defterKur(kb.govde);
    return true;
  }
  function kaldirDom() {
    for (var pk in panelEl) { panelEl[pk].remove(); delete panelEl[pk]; }
    efektKaldir(); wgKaldir();
    alarmKaldir(); pozKaldir();
    popKapat();
    if (dRO) { try { dRO.disconnect(); } catch (e) { /* */ } dRO = null; }
    [canvas, kdTuval, bildirimKutu, cizimKatman, dKok, dIp, lej, czEl].forEach(function (e) { if (e) e.remove(); }); kdTuval = kdCtx = null; kd.sonC = null;
    for (var q in altEl) altEl[q].remove();
    canvas = bildirimKutu = cizimKatman = dKok = dIp = dAlt = dKap = dBas = lej = czEl = null; altEl = {}; dB = {}; dTam = false;
    kabukKaldir();
    if (hostDinle) { try { hostDinle(); } catch (e) { /* */ } hostDinle = null; }
    if (unsub) { try { unsub(); } catch (e) { /* */ } unsub = null; }
  }

/*__STIL__*/

/*__KABUK__*/

/*__CIZIM__*/

/*__CIZIM_AYAR__*/

/*__CIZIM_ARAC__*/

/*__DEFTER__*/

/*__OTO__*/

/*__FY__*/

/*__FY_BOLGE__*/

/*__IZ__*/

/*__ALSAT__*/

/*__TC__*/

/*__ZIL__*/

/*__RADAR__*/

/*__PRO__*/

/*__MASA__*/

/*__LWC__*/

/*__MERKEZ_HIKAYE__*/

/*__MERKEZ__*/

/*__POZISYON__*/

/*__KUTUPHANE__*/
/*__GOSTERGE__*/
/*__KARNE__*/
/*__KADEME__*/
/*__WIDGET__*/
/*__PENCERE__*/
/*__EDITOR__*/

/*__IPUCU__*/

/*__EFEKT__*/

/*__YARDIMCI__*/

/*__SOHBET__*/

/*__OYNAT__*/

/*__KAGIT__*/

/*__TAKIP__*/

  /* =========================== SEMBOL DEĞİŞTİRME =========================== */
  function grafikSembolu() {
    try { return depo().state.panes.panes.chart.markets[0] || null; } catch (e) { return null; }
  }
  var semDegisiyor = false;
  /** hedef: "SOL" (OKX vadeli) ya da "BORSA:parite" */
  function semHedef(x) {
    x = String(x || '').trim();
    var m = x.indexOf(':') > 0 ? x : okxPazar(x.toUpperCase().replace(/[^A-Z0-9]/g, '')), o = pazarOku(m);
    return o && o.base && o.base !== '' && m !== 'OKEX:-USDT-SWAP' ? o : null;
  }
  /** Sembolü değiştir: (aggr grafiğini de çevir) → tüm kaynakları ve durumu sıfırla → yeni sembolle yeniden başlat */
  function semDegistir(hedef, aggrDegistir) {
    var o = semHedef(hedef);
    if (!o || o.pazar === SEM.pazar || semDegisiyor) return;
    if (rp.on || rp.sec) rpBitir(); // oynatma tek sembolde: önce canlıya dön
    semDegisiyor = true; try { kartlariKapat(); } catch (e) { /* */ }
    if (aggrDegistir) {
      try {
        var st = depo();
        gecmisBildir(o.pazar, ch && ch.timeframe || tf);
        st.dispatch('panes/setMarketsForPane', { id: 'chart', markets: [o.pazar] });
        st.commit('panes/SET_PANE_NAME', { id: 'chart', name: borsaAdi(o.borsa) + ' · ' + o.ad });
      } catch (e) { hataYaz('sembol', e); }
    }
    feedsStop();
    for (var k in feeds) { var f = feeds[k]; f.book.clear(); f.book.ok = false; f.book.t = 0; f.busy = false; f.err = ''; }
    for (var k2 in mtf) delete mtf[k2];
    buyuk.length = 0; liks.length = 0; cekOlay.length = 0; cekGecmis.length = 0; cekSon = {}; cekAday = {}; kume = {}; akis = {};
    oiGecmis = []; oiOkx = null; isi = null; takoz = {}; mk = null; mkAnahtar = ''; mkAnlat = { kur: {}, hazir: '' };
    bars = []; yapi = new Yapi({ k: yapiK() }); icYapi = new Yapi({ k: 1, choch: 'son' }); bolgeGor = {}; likDurum = {}; bolgeAlarm = {};
    anlatiDurum = { kir: null, sup: 0, supHazir: false, htf: {}, cek: 0, buyuk: 0, lik: 0, oi: 0, denge: 0, emilim: 0, ozet: 0, duvar: {} };
    defterSifirla(); veriSifirla(); mikroSifirla(); kdSifirla(); pozPanel(null); sonOffset = null; gecmisDenendi = ''; cizimSec(null); gstRun = {};
    sonFiyat = { t: 0, p: 0, hi: 0, lo: Infinity, pencere: [] }; anaFiyat = { p: 0, t: 0 }; tapT = {}; tapSay = {}; tapUsd = {}; tapSuphe = {}; tapCek = { v: 0, t: 0 };
    ilkFiyat(o).then(function (p) { semKur(o.base, p, o.pazar); if (p > 0) sonFiyat.p = p; })
      .catch(function () { semKur(o.base, 0, o.pazar); })
      .then(function () { semDegisiyor = false; tumAnahtar = ''; borsaTikT = 0; defterKontrolYenile(); if (calisiyor) feedsStart(); kabukYenile(); istek(true); });
  }

  /** yeni sembolün ilk fiyatı: kendi borsasının son mumu (OKX'te anlık fiyat) */
  function ilkFiyat(o) {
    if (o.borsa === 'OKEX') return fetch('https://www.okx.com/api/v5/market/ticker?instId=' + o.pid).then(function (r) { return r.json(); }).then(function (j) { var d = j && j.data && j.data[0]; return d ? +d.last : 0; });
    return mumKuyruk(o.pazar, 60).then(function (k) { return k.l.length ? k.l[k.l.length - 1].c : 0; });
  }

  /* =========================== DURUM =========================== */
  var yapi = new Yapi({ k: 2 });
  // İÇ YAPI: k=1, CHoCH = son karşı salınım kırılımı (erken dönüş / düzeltme). Ana yapı (k=2, güçlü CHoCH) 12 ayda en sağlıklısı çıktı.
  var icYapi = new Yapi({ k: 1, choch: 'son' });
  var bars = [];
  var opt = {};
  var tf = 60, tzOff = 0;
  var sonCagri = 0, calisiyor = false, cizIstegi = false, animZam = 0, sonOffset = null, offTs = null, offT = 0;
  var oteBildirilen = {};
  var hataSay = {};
  var sessizBitis = 0;

  function tfAd(sec) {
    var d = LADDER.find(function (x) { return x[1] === sec; });
    return d ? d[0] : sec < 60 ? sec + 'sn' : sec % 3600 === 0 ? sec / 3600 + 'H' : +(sec / 60).toFixed(2) + 'm';
  }
  function kAd(key) { var d = LADDER.find(function (x) { return x[0] === key; }); return d ? zdYaz(d[1]) : key; }
  function kAdlar(l) { return l.map(kAd).join('+'); }
  function yapiK() { var k = +opt.yapiK; return k >= 0.5 && k <= 6 ? k : 2; }
  function finalize(bar) {
    if (bar.done) return;
    bar.done = true;
    yapi.step({ t: bar.t, o: bar.o, h: bar.h, l: bar.l, c: bar.c });
    icYapi.step({ t: bar.t, o: bar.o, h: bar.h, l: bar.l, c: bar.c });
  }
  function secili(S) { return S.mtf === false ? [] : mtfSecim(tf, opt.mtfListe || 'otomatik').filter(function (k) { return k !== tfAd(tf); }); }
  /** yalnız grafikteki indikatörlerin gerektirdiği üst dilimler indirilir */
  function gerekliTf() {
    var l = [];
    if (gstVar('bolge') || gstVar('likidite') || gstVar('trend')) l = l.concat(mtfSecim(tf, opt.mtfListe || 'otomatik'));
    if (gstVar('ote')) l.push(opt.oteTf || '4H');
    if (gstVar('kurulum')) l = l.concat(['5m', '15m', '30m', '1H', '4H']);
    if (gstVar('seviye')) l = l.concat(['1D', '1W', '1M']);
    if (gstVar('oto')) l = l.concat(otoTfler());
    return l.filter(function (k, i) { return l.indexOf(k) === i; });
  }
  function baslat() {
    if (calisiyor) return;
    calisiyor = true;
    temaUygula(); temaDinle();
    feedsStart();
    timers.push(her(1000, function () {
      if (ch && ch.chartElement && ch.chartElement.isConnected === false) {
        kopukT = kopukT || simdi();
        if (simdi() - kopukT > 2500) { var g2 = grafikBul(); if (!g2 || !g2.loadedIndicators.some(function (x) { return x.id === 'lie_motor'; })) { durdur(); return; } kopukT = 0; }
      } else kopukT = 0;
      // grafik gerçekten kalktıysa dur; sekme arka planda ya da bilgisayar uykudaysa ÇALIŞMAYA DEVAM ET
      if (simdi() - sonCagri > 120000 && !gizliMi()) { var gb = grafikBul(); if (!gb || !gb.loadedIndicators.some(function (x) { return x.id === 'lie_motor'; })) { durdur(); return; } }
      var gs = grafikSembolu();
      if (gs && gs !== SEM.pazar && !semDegisiyor && pazarOku(gs)) { semDegistir(gs, false); return; }
      if (semDegisiyor) return;
      gecmisTazele(); try { borsaTik(); } catch (e) { hataYaz('borsalar', e); }
      gerekliTf().forEach(mtfCek);
      if (gstUyari('ote')) oteAlarm();
      try { if (gstVar('oto')) otoTik(); } catch (e) { hataYaz('OtoTrend', e); }
      try { if (gstVar('tcizgi')) tcTik(); tcAlarmTik(); } catch (e) { hataYaz('Trend çizgileri', e); }
      try { if (gstVar('fy')) fyTik(); } catch (e) { hataYaz('Followoney', e); }
      try { if (gstVar('iz')) izTik(); } catch (e) { hataYaz('İz süren stop', e); }
      try { if (gstVar('alsat')) asTik(); } catch (e) { hataYaz('Al-Sat', e); }
      try { masaTik(); } catch (e) { hataYaz('masa', e); }
      try { alarmTik(); uyariTik(); pozTik(); czPozTik(); } catch (e) { hataYaz('alarm', e); }
      try { veriKayitTik(); sohbetTik(); } catch (e) { hataYaz('veri kaydı ve sohbet', e); }
      try { kagitTik(); } catch (e) { hataYaz('kâğıt işlem', e); }
      try { if (gstVar('kurulum')) mtfGuncelle(); } catch (e) { hataYaz('kurulum', e); }
      try { anlatiTara(); } catch (e) { hataYaz('anlatıcı', e); }
      try { if (opt.haber !== false) haberYokla(); } catch (e) { hataYaz('haber', e); }
      if (gizliMi()) return;
      try { defterAltYenile(); kabukYenile(); } catch (e) { hataYaz('kabuk', e); }
      istek();
    }));
    timers.push(her(2000, function () { if (!semDegisiyor) takozIzle(); }));
    timers.push(her(220, function () { if (!gizliMi()) dIstek(); }));
    timers.push(her(500, function () { if (!gizliMi()) bildirimPompa(); }));
    if (!W.__lieUyan) W.__lieUyan = [];
    if (typeof document !== 'undefined' && document.addEventListener && !W.__lieUyan.length) ['visibilitychange', 'resume', 'online', 'focus'].forEach(function (ad) { var f = function () { if (W.LIE && W.LIE.uyan) W.LIE.uyan(); }; W.__lieUyan.push(f); (ad === 'online' || ad === 'focus' ? W : document).addEventListener && (ad === 'online' || ad === 'focus' ? W : document).addEventListener(ad, f); });
  }
  /** sekmeye dönünce / uykudan uyanınca: kopan bağlantıları HEMEN kur, REST defterlerini hemen yenile */
  var uyanT = 0, kopukT = 0;
  function uyan() {
    if (!calisiyor || gizliMi() || simdi() - uyanT < 1500) return;
    uyanT = simdi(); sonCagri = simdi();
    if (feedsOn && !semDegisiyor) {
      for (var ad in socks) { var w = socks[ad]; if (w && (w.readyState > 1 || simdi() - (sockT[ad] || 0) > 15000)) sockYenile(ad); }
      restIsler.forEach(function (f) { try { f(); } catch (e) { hataYaz('uyan', e); } });
    }
    istek(true); dIstek(true);
  }
  function durdur() {
    calisiyor = false;
    timers.forEach(herDur);
    timers = [];
    feedsStop();
    if (ekIsci) { try { ekIsci.terminate(); } catch (e) { /* */ } ekIsci = null; }
    kaldirDom();
    gecmisGeriAl();
    ch = null;
  }
  var sonCiz = 0;
  function istek(hemen) {
    if (cizIstegi || typeof document === 'undefined' || !calisiyor || !aktifMi()) return;
    cizIstegi = true;
    var raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (f) { return setTimeout(f, 16); };
    var bekle = hemen ? 0 : Math.max(0, 250 - (perf() - sonCiz));
    var calis = function () { raf(function () { cizIstegi = false; sonCiz = perf(); var t0 = perf(); try { ciz(); } catch (e) { hataYaz('çizim', e); } var d = perf() - t0, k = katSure['∑ çizim'] || (katSure['∑ çizim'] = { o: d, en: d, n: 0 }); k.o += (d - k.o) * 0.1; k.en = Math.max(k.en * 0.995, d); k.n++; }); };
    if (bekle > 0) setTimeout(calis, bekle); else calis();
  }
  function animPlanla() {
    if (animZam) return;
    if (typeof requestAnimationFrame === 'function') animZam = requestAnimationFrame(function () { animZam = 0; istek(true); });
    else animZam = setTimeout(function () { animZam = 0; istek(true); }, 33);
  }
  function hataYaz(ad, e) {
    hataSay[ad] = (hataSay[ad] || 0) + 1;
    if (hataSay[ad] <= 3 && W.console) console.warn('[LIE] ' + ad, e);
  }
  function oteAlarm() {
    var m = mtf[opt.oteTf || '4H'];
    if (!m || !m.bolge || !m.bolge.ote) return;
    var o = m.bolge.ote, k = o.setup, p = o.poz;
    if (k && o.seviye && !oteBildirilen['k' + k.t]) {
      oteBildirilen['k' + k.t] = 1;
      var sv = o.seviye;
      alarm('ote', 'OTE ' + kAd(m.key) + ' ' + (k.yon > 0 ? 'LONG' : 'SHORT') + ' kurulumu', 'limit %70,5 ' + fmtPx(sv.giris) + ' · stop ' + fmtPx(sv.stop) + ' · hedef ' + fmtPx(sv.hedef) + ' · ' + riskOzet(sv.giris, sv.stop) + (m.key === '4H' ? ' · ' + KARNE.ote : ''), T.violet);
    }
    if (p && !oteBildirilen['p' + p.giris_t]) {
      oteBildirilen['p' + p.giris_t] = 1;
      alarm('ote', 'OTE ' + kAd(m.key) + ' ' + (p.yon > 0 ? 'LONG' : 'SHORT') + ' doldu', 'giriş ' + fmtPx(p.giris) + ' · stop ' + fmtPx(p.stop) + ' · hedef ' + fmtPx(p.hedef) + (boyutYazi(p.giris, p.stop) ? ' · ' + boyutYazi(p.giris, p.stop) : ''), p.yon > 0 ? T.bull : T.bear);
    }
  }

  /* ---------- KULLANICININ STRATEJİSİ: üst TF OB → 5m CHoCH → %61,8 limit → 2R ---------- */
  var mk = null, mkAnahtar = '', mkAnlat = { kur: {}, hazir: '' };
  function kapaliMum(key) { var m = mtf[key]; return m && m.mumlar.length ? m.mumlar.filter(function (x) { return x.kapali; }) : null; }
  function mtfGuncelle() {
    var b5 = kapaliMum('5m'), b15 = kapaliMum('15m'), b30 = kapaliMum('30m'), b60 = kapaliMum('1H'), b240 = kapaliMum('4H');
    if (!b5 || !b60 || !b240 || b5.length < 60) return;
    var an = b5[b5.length - 1].t + ':' + b60[b60.length - 1].t + ':' + b240[b240.length - 1].t + ':' + (b15 ? b15.length : 0);
    if (an === mkAnahtar) return;
    mkAnahtar = an;
    mk = mtfKurulum({ b5: b5, b15: b15 || [], b30: b30 || [], poi: [{ bars: b60, sec: 3600, ad: '1H' }, { bars: b240, sec: 14400, ad: '4H' }] }, { choch: 'son', poiTur: 'OB', giris: '0.618', hedef: '2R' });
    istek();
  }
  function cakisma(p) {
    var bulunan = [];
    ['15m', '30m', '1H'].forEach(function (key) {
      var m = mtf[key]; if (!m || !m.bolge) return;
      m.bolge.ssl.forEach(function (sv) { if (Math.abs(sv.p - p) / p < 0.0008) bulunan.push(key + ' SSL'); });
      m.bolge.bsl.forEach(function (sv) { if (Math.abs(sv.p - p) / p < 0.0008) bulunan.push(key + ' BSL'); });
      m.bolge.obs.forEach(function (o) { if (p <= o.ust * 1.0008 && p >= o.alt * 0.9992) bulunan.push(key + ' OB'); });
    });
    bulunan = bulunan.filter(function (x, i) { return bulunan.indexOf(x) === i; });
    return bulunan.length ? ' · ÇAKIŞMA: ' + bulunan.slice(0, 3).join(', ') : '';
  }
  function mtfAnlat() {
    if (!mk) return;
    var A = mkAnlat, ilk = A.ilk !== true;
    var hz = mk.hazir.map(function (h) { return h.ad + h.yon + Math.round(h.alt); }).join('|');
    if (hz && hz !== A.hazir && !ilk) mk.hazir.forEach(function (h) {
      anlat('hz' + h.ad + Math.round(h.alt), h.ad + ' ' + (h.yon > 0 ? 'boğa' : 'ayı') + ' OB\'ye değdi (' + fmtPx(h.alt) + ' – ' + fmtPx(h.ust) + ') → 5m CHoCH ' + (h.yon > 0 ? '▲' : '▼') + ' bekleniyor', T.violet, 1.5);
    });
    A.hazir = hz;
    mk.kurulumlar.forEach(function (k) {
      var id = k.tetikT, eski = A.kur[id];
      if (eski === k.durum) return;
      A.kur[id] = k.durum;
      if (ilk) return;
      var yon = k.yon > 0 ? 'LONG' : 'SHORT', c = k.yon > 0 ? T.bull : T.bear;
      if (k.durum === 'bekliyor') alarm('kurulum', 'KURULUM ' + yon + ' · ' + k.poi.ad + ' OB + 5m CHoCH', 'limit %61,8 ' + fmtPx(k.giris) + ' · stop ' + fmtPx(k.stop) + ' · hedef ' + fmtPx(k.hedef) + ' (2R)' + cakisma(k.giris) + ' · ' + riskOzet(k.giris, k.stop) + ' · ' + KARNE.mtf, c);
      else if (k.durum === 'doldu') alarm('kurulum', yon + ' DOLDU ' + fmtPx(k.giris), 'stop ' + fmtPx(k.stop) + ' · hedef ' + fmtPx(k.hedef) + (boyutYazi(k.giris, k.stop) ? ' · ' + boyutYazi(k.giris, k.stop) : ''), c);
      else if (k.durum === 'iptal' || k.durum === 'kacti') anlat('kurIptal' + id, yon + ' kurulumu ' + (k.durum === 'kacti' ? 'kaçtı (fiyat girişe dönmeden hedefe gitti)' : 'iptal (3 saatte dolmadı)'), T.muted, 1);
      else if (k.durum === 'hedef') alarm('kurulum', yon + ' HEDEF ✓', fmtPx(k.hedef) + ' · +2R', T.mint);
      else if (k.durum === 'stop') alarm('kurulum', yon + ' STOP ✕', fmtPx(k.stop) + ' · −1R', T.amber);
    });
    A.ilk = true;
  }

  /* =========================== GRAFİK ÇİZİMİ =========================== */
  // İlke: GRAFİK TEMİZ. Yalnız eklenen indikatörler çizilir. Etiketler sağdaki boş gelecek alanında (mumların üstünde değil).
  // Alt bölmeler (RSI, MACD, CVD…) aynı tuvalin altında opak şerittir; fiyat ölçeğinin alt boşluğu onlara göre açılır.
  var FIYAT_UST = 0.09, FIYAT_ALT = 0.045;
  function ciz() {
    if (gizliMi() || !baglan()) return;
    var pa = priceApi();
    if (!pa) return;
    var api = pa.apis[0], chart = ch.chartInstance, ts = chart.timeScale(), host = ch.chartElement;
    var paneW = ts.width(), paneH = host.clientHeight - ts.height();
    if (!(paneW > 0) || !(paneH > 0)) return;
    var hostW = Math.max(paneW, host.clientWidth), dpr = W.devicePixelRatio || 1;
    [canvas, kdTuval].forEach(function (cv) {
      if (!cv || (cv.width === Math.round(hostW * dpr) && cv.height === Math.round(paneH * dpr))) return;
      cv.width = Math.round(hostW * dpr); cv.height = Math.round(paneH * dpr); cv.style.width = hostW + 'px'; cv.style.height = paneH + 'px';
    });
    kd.dpr = dpr; kd.tW = hostW; kd.tH = paneH;
    // alt bölmeler
    var alt = altListe(), pay = alt.reduce(function (a, I) { return a + (I.pay || 0.19); }, 0), olcekle = pay > 0.6 ? 0.6 / pay : 1, altPay = pay * olcekle, yAlt = Math.round(paneH * (1 - altPay));
    var sm = { top: FIYAT_UST * (1 - altPay), bottom: altPay + FIYAT_ALT * (1 - altPay) };
    try {
      var ps = chart.priceScale && chart.priceScale('right'), su = ps && ps.options().scaleMargins;
      if (su && (Math.abs(su.top - sm.top) > 0.002 || Math.abs(su.bottom - sm.bottom) > 0.002)) ps.applyOptions({ scaleMargins: sm });
    } catch (e) { hataYaz('ölçek', e); }
    if (cizimKatman) { cizimKatman.style.width = paneW + 'px'; cizimKatman.style.height = yAlt + 'px'; }
    var g = ctx;
    if (typeof g.reset === 'function') g.reset();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, hostW, paneH);
    var yTop = 0, yBot = yAlt;
    var tsA = (ts.options && ts.options()) || {}, ayarAralik = tsA.barSpacing || 6, spacing = gercekAralik(ts, ayarAralik);
    try {
      var kdI = ui.gst.filter(function (I) { return !I.gizli && I.tur === 'kademe'; })[0], kdPx = kdI ? (+gstAyar(kdI).gen || 110) + 34 : 0;
      var hedefOffset = Math.ceil(Math.max(kdPx, ui.gst.some(function (I) { return !I.gizli && GST[I.tur].grup === 'kendi'; }) ? 190 : ui.gst.some(function (I) { return !I.gizli && (GST[I.tur].grup === 'lie' || I.tur === 'gunprofil'); }) ? 120 : 60) / Math.max(1, spacing)) + 1; // sağda etiketler için boş gelecek alanı
      var sp = ts.scrollPosition(), ci0 = ch && ch.chartInstance;
      // tema ya da sembol değişince aggr grafiği yeniden kurar ve kendi boşluğunu geri koyar: ilk 4 saniye sağ kenar tutulur
      if (offTs !== ci0 || (sonOffset !== null && tsA.rightOffset !== undefined && tsA.rightOffset !== sonOffset)) { offTs = ci0; offT = simdi(); sonOffset = null; }
      var yeniG = simdi() - offT < 4000 && bars.length > 0, eskiO = sonOffset;
      if (sonOffset !== hedefOffset && sp > -3) { ts.applyOptions({ rightOffset: hedefOffset }); if (eskiO === null || Math.abs(sp - (eskiO || 0)) < 3) ts.scrollToPosition(hedefOffset, false); sonOffset = hedefOffset; }
      else if (yeniG && sp >= 0 && sp < hedefOffset - 2) ts.scrollToPosition(hedefOffset, false);
    } catch (e) { /* */ }
    var pHi = api.coordinateToPrice(yTop), pLo = api.coordinateToPrice(yBot);
    if (!(isFinite(pHi) && isFinite(pLo) && pHi > pLo)) return;
    var last = bars.length ? bars[bars.length - 1] : null;
    var lastX = last ? ts.timeToCoordinate(last.t) : null;
    function x(t) {
      var v = ts.timeToCoordinate(t);
      if (v !== null) return v;
      if (last && t > last.t && lastX !== null) return lastX + ((t - last.t) / tf) * spacing;
      if (!bars.length || t < bars[0].t) return -60;
      var lo = 0, hi = bars.length - 1;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (bars[mid].t < t) lo = mid + 1; else hi = mid; }
      var v2 = ts.timeToCoordinate(bars[lo].t);
      return v2 === null ? -60 : v2;
    }
    function y(p) { var v = api.priceToCoordinate(p); return v === null || !isFinite(v) ? NaN : v; }
    // görünen mum aralığı
    var i1 = bars.length - 1, i0 = 0;
    if (bars.length > 1) {
      var ara = function (sinir) { var lo = 0, hi = bars.length - 1; while (lo < hi) { var mid = (lo + hi) >> 1; if (x(bars[mid].t) < sinir) lo = mid + 1; else hi = mid; } return lo; };
      i0 = Math.max(0, ara(-spacing) - 1); i1 = ara(paneW + spacing);
    }
    var C = {
      g: g, x: x, y: y, api: api, xr: paneW, yTop: yTop, yBot: yBot, yAlt: yAlt, pLo: pLo, pHi: pHi, paneW: paneW, paneH: paneH, hostW: hostW, spacing: spacing, i0: i0, i1: i1,
      fiyat: last ? last.c : null, su: perf(), hizli: false, yerler: [], plotH: yBot - yTop, D: Math.max(1.5 * (yapi.atr || 0), 0.08 * (pHi - pLo))
    };
    sonC = C;
    g.save();
    g.beginPath(); g.rect(0, 0, paneW, yAlt); g.clip();
    C.panelIs = []; C.etiketIs = []; C.ipu = []; C.ortam = [];
    imlecAyar(); eksenAyar();
    katman(g, 'kâğıt yer', function () { kagitYer(C); }); // emir haplarının satırları önce ayrılır, diğer sağ etiketler kaçar
    var kdVar = false;
    ui.gst.forEach(function (I) {
      if (I.gizli || GST[I.tur].alt) return;
      if (I.tur === 'kademe' && kdCtx) { kdVar = true; kd.sonC = C; kd.sonI = I; kdKatmanCiz(); return; }
      katman(g, GST[I.tur].kisa, function () { gstCiz(C, I); });
    });
    if (!kdVar && kd.sonC && kdCtx) { kd.sonC = null; kdCtx.setTransform(1, 0, 0, 1, 0, 0); kdCtx.clearRect(0, 0, kdTuval.width, kdTuval.height); }
    katman(g, 'çizimler', function () { cizimCiz(C); czKonum(); });
    katman(g, 'oda işlemleri', function () { sohbetCiz(C); });
    katman(g, 'oynatma', function () { rpCiz(C); });
    katman(g, 'pozisyon', function () { pozCiz(C); });
    katman(g, 'alarmlar', function () { alarmCizEl(C); });
    // en üstte: paneller, sonra sağ sütun etiketleri, en son fare ipucu
    C.panelIs.concat(C.etiketIs).forEach(function (is) { katman(g, 'panel', is); });
    katman(g, 'kâğıt işlemler', function () { kagitCiz(C); }); // emir / pozisyon hapları en üstte (tıklanır, sürüklenir)
    panelTemizle();
    katman(g, 'ipucu', function () { ipuCiz(C, C.ipu); });
    g.restore();
    katman(g, 'kâğıt eksen', function () { kagitEksen(C); }); // pozisyon / emir fiyat etiketleri eksende
    katman(g, 'geri sayım', function () { geriSayim(C); }); // v53: eksende, fiyat etiketinin altında (grafik alanı kırpması dışında)
    var yy = yAlt; altBolge = [];
    alt.forEach(function (I, k) {
      var P = { I: I, y0: yy, y1: k === alt.length - 1 ? paneH : Math.round(yy + paneH * (I.pay || 0.19) * olcekle) };
      yy = P.y1; altBolge.push(P);
      katman(g, GST[I.tur].kisa, function () { altCiz(C, I, P); });
    });
    if (alt.length) katman(g, 'artı', function () { artiCiz(C); });
    try { lejYenile(C); } catch (e) { hataYaz('lejant', e); }
    if (C.hizli) animPlanla();
    if (C.ortam.length) efDongu();
  }
  /** iki mum arası GERÇEK piksel: tekerlekle yakınlaştırınca options().barSpacing eski kalır, gelecek çizgileri kırılırdı */
  function gercekAralik(ts, ayar) {
    var n = bars.length, k = Math.min(20, n - 1); if (k < 1) return ayar;
    var a = ts.timeToCoordinate(bars[n - 1 - k].t), b = ts.timeToCoordinate(bars[n - 1].t);
    return a !== null && b !== null && b > a ? (b - a) / k : ayar;
  }
  /** mumun kapanmasına kalan süre: fiyat EKSENİNDE, fiyat etiketinin hemen altında (v53: grafikteyken kademe çubuklarının üstüne biniyordu) */
  function geriSayim(C) {
    var b = bars[bars.length - 1]; if (!b || tf < 5) return;
    var kal = Math.round(b.ts + tf - simdi() / 1000); if (kal < 0 || kal > tf) return;
    var yy = C.y(b.c); if (!sonlu(yy) || yy < 4 || yy > C.yAlt - 24) return;
    var ew = C.hostW - C.paneW - 1; if (!(ew > 24)) return;
    var iki = function (n) { return ('0' + n).slice(-2); }, g = C.g;
    var m = kal >= 86400 ? Math.floor(kal / 86400) + 'g ' + iki(Math.floor(kal % 86400 / 3600)) + 's' : kal >= 3600 ? Math.floor(kal / 3600) + ':' + iki(Math.floor(kal % 3600 / 60)) + ':' + iki(kal % 60) : iki(Math.floor(kal / 60)) + ':' + iki(kal % 60);
    var y0 = Math.round(yy) + 10; C.yerler.push(y0 + 7);
    g.fillStyle = zem(0.92); g.fillRect(C.paneW + 1, y0, ew, 14);
    g.font = '600 10px ' + T.mono; g.fillStyle = kal <= 10 ? T.amber : T.ikincil; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(m, C.paneW + 6, y0 + 7.5);
  }
  /** fare çizgisi: ince ama belirgin; tema değişince yeniden uygulanır */
  var imlecAn = '', imlecCh = null;
  function imlecAyar() {
    var an = T.mod + T.vurgu, ci = ch && ch.chartInstance; if (!ci || typeof ci.applyOptions !== 'function' || (imlecAn === an && imlecCh === ci)) return;
    try { var rk = T.acik ? 'rgba(18,26,41,0.72)' : 'rgba(225,236,255,0.78)', z = T.acik ? '#131A28' : '#2B3A57'; ci.applyOptions({ crosshair: { vertLine: { color: rk, width: 1, style: 2, visible: true, labelVisible: true, labelBackgroundColor: z }, horzLine: { color: rk, width: 1, style: 2, visible: true, labelVisible: true, labelBackgroundColor: z } } }); imlecAn = an; imlecCh = ci; } catch (e) { hataYaz('imleç', e); imlecAn = an; imlecCh = ci; }
  }
  /** eksen yazıları sabit 10 px (v50: fareyle büyüme kaldırıldı — eksen yeniden ölçülünce grafik kayıyordu) */
  var eksen = { boy: 0, hedef: 10, z: 0, ci: null };
  function eksenAyar(hedef) {
    if (hedef) eksen.hedef = hedef;
    var ci = ch && ch.chartInstance; if (!ci || typeof ci.applyOptions !== 'function') return;
    if (eksen.ci !== ci) { eksen.ci = ci; eksen.boy = 0; }
    if (eksen.boy === eksen.hedef || eksen.z) return;
    var adim = function () {
      eksen.z = 0; var b = eksen.boy ? eksen.boy + clamp(eksen.hedef - eksen.boy, -0.5, 0.5) : eksen.hedef;
      try { ci.applyOptions({ layout: { fontSize: b, fontFamily: T.font } }); } catch (e) { return; }
      eksen.boy = b; if (b !== eksen.hedef) eksen.z = setTimeout(adim, 28);
    };
    adim();
  }
  /** alt bölmelerde artı imleci (grafiğinki opak şeridin altında kalır) */
  function artiCiz(C) {
    if (!fareP) return;
    var g = C.g, p0 = altBolge[0].y0;
    g.strokeStyle = notr(0.7); g.lineWidth = 1; g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(Math.round(fareP.x) + 0.5, p0); g.lineTo(Math.round(fareP.x) + 0.5, C.paneH); g.stroke();
    var P = altBolge.find(function (z) { return fareP.y >= z.y0 && fareP.y < z.y1; });
    if (P && P.v) {
      g.beginPath(); g.moveTo(0, Math.round(fareP.y) + 0.5); g.lineTo(C.paneW, Math.round(fareP.y) + 0.5); g.stroke(); g.setLineDash([]);
      g.fillStyle = T.acik ? '#131A28' : '#3A465C'; g.fillRect(C.paneW + 1, fareP.y - 9, C.hostW - C.paneW - 1, 18);
      g.fillStyle = '#FFFFFF'; g.font = '600 10.5px ' + T.font; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(P.bicim(P.v(fareP.y)), C.paneW + 6, fareP.y + 0.5);
    }
    g.setLineDash([]);
  }
  /** katman: her çizim katmanının süresi üstel ortalamayla tutulur (LIE.perf() ile okunur; kasma avı) */
  var katSure = {};
  function katman(g, ad, f) { var t0 = perf(); g.save(); try { f(); } catch (e) { hataYaz(ad, e); } g.restore(); var d = perf() - t0, k = katSure[ad] || (katSure[ad] = { o: d, en: d, n: 0 }); k.o += (d - k.o) * 0.1; k.en = Math.max(k.en * 0.995, d); k.n++; }
  function sonlu() { for (var k = 0; k < arguments.length; k++) if (!isFinite(arguments[k])) return false; return true; }
  function yer(C, yy) {
    for (var k = 0; k < 9; k++) {
      var a = yy + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 12;
      if (!C.yerler.some(function (u) { return Math.abs(u - a) < 12; })) { C.yerler.push(a); return a; }
    }
    C.yerler.push(yy); return yy;
  }
  /** sağdaki boş gelecek alanına etiket */
  function sagYaz(C, yy, metin, renk, boy, zemin) { etiket(C.g, C.xr - 4, yer(C, yy), metin, renk, 'right', boy || 9, zemin === undefined ? 0.75 : zemin); }
  function yumusak(v) { return 1 - Math.pow(1 - v, 3); }

  /* ---------- bölgeler: fiyat yaklaşınca açılan, uzaklaşınca kapanan şeffaf kutular ---------- */
  var bolgeGor = {}, bolgeAlarm = {};
  function tumBolgeler(C, S) {
    var out = [];
    var ekle = function (key, sec, obs, fvgs, kaydir) {
      if (S.ob) obs.forEach(function (ob) { out.push({ tip: 'OB', key: key, sec: sec, yon: ob.yon, ust: ob.ust, alt: ob.alt, t: ob.t + kaydir }); });
      if (S.fvg) fvgs.forEach(function (f) { out.push({ tip: 'FVG', key: key, sec: sec, yon: f.yon, ust: f.ust, alt: f.alt, t: f.t + kaydir }); });
    };
    secili(S).forEach(function (key) { var m = mtf[key]; if (m && m.bolge) ekle(key, m.sec, m.bolge.obs, m.bolge.fvgs, tzOff); });
    ekle(tfAd(tf), tf, yapi.obs, yapi.fvgs, 0);
    return out;
  }
  function ortusme(a, b) {
    var o = Math.min(a.ust, b.ust) - Math.max(a.alt, b.alt);
    return o <= 0 ? 0 : o / Math.max(1e-9, Math.max(a.ust - a.alt, b.ust - b.alt));
  }
  function bolgeCiz(C, S) {
    var fiyat = C.fiyat; if (!fiyat) return;
    var birles = [];
    tumBolgeler(C, S).sort(function (a, b) { return b.sec - a.sec; }).forEach(function (z) {
      var es = birles.find(function (c) { return c.tip === z.tip && c.yon === z.yon && ortusme(c, z) >= 0.5; });
      if (es) { if (es.keys.indexOf(z.key) < 0) es.keys.push(z.key); return; }
      z.keys = [z.key]; z.id = z.key + z.tip + z.yon + ':' + z.t; birles.push(z);
    });
    var D = C.D;
    birles.forEach(function (z) { z.d = fiyat > z.ust ? fiyat - z.ust : fiyat < z.alt ? z.alt - fiyat : 0; });
    var icinde = birles.filter(function (z) { return z.d === 0; }).slice(0, 2);
    var yakin = birles.filter(function (z) { var g0 = bolgeGor[z.id]; return z.d > 0 && (z.d <= D || (g0 && g0.h === 1 && z.d <= 1.6 * D)); }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    var aktif = {};
    icinde.concat(yakin).forEach(function (z) {
      aktif[z.id] = 1;
      var g0 = bolgeGor[z.id] || (bolgeGor[z.id] = { v: 0, h: 1, t: C.su });
      g0.h = 1; g0.z = z; g0.ic = z.d === 0;
      if (!bolgeAlarm[z.id] && z.sec >= Math.max(tf, 900)) {
        bolgeAlarm[z.id] = 1;
        if (S.uyari && simdi() > sessizBitis) alarm('yaklasma', (z.d === 0 ? 'Fiyat ' : 'Yaklaşıyor: ') + kAdlar(z.keys) + ' ' + (z.yon > 0 ? 'boğa' : 'ayı') + ' ' + z.tip + (z.d === 0 ? ' içinde' : ''), fmtPx(z.alt) + ' – ' + fmtPx(z.ust) + (z.yon > 0 ? ' · talep: long tetiği aranır' : ' · arz: short tetiği aranır'), z.yon > 0 ? T.bull : T.bear);
      }
    });
    birles.forEach(function (z) { var g0 = bolgeGor[z.id]; if (g0 && !aktif[z.id]) { g0.h = 0; g0.z = z; if (z.d > 2.5 * D) delete bolgeAlarm[z.id]; } });
    for (var id in bolgeGor) {
      var g0 = bolgeGor[id];
      if (!aktif[id]) g0.h = 0;
      var dt = Math.min(0.2, (C.su - g0.t) / 1000); g0.t = C.su;
      g0.v = clamp(g0.v + (g0.h ? dt / 0.55 : -dt / 0.45), 0, 1);
      if (g0.v <= 0 && !g0.h) { delete bolgeGor[id]; continue; }
      if (g0.v > 0 && g0.v < 1) C.hizli = true;
      bolgeKutu(C, g0.z, g0.v, g0.ic && g0.h);
    }
    // sıradaki bölgeler (açılmamış): yalnız sağ kenarda kısa noktalı ipucu
    var ana = birles.filter(function (z) { return z.sec >= tf && !aktif[z.id] && !bolgeGor[z.id]; });
    [ana.filter(function (z) { return z.alt > fiyat; }).sort(function (a, b) { return a.d - b.d; })[0], ana.filter(function (z) { return z.ust < fiyat; }).sort(function (a, b) { return a.d - b.d; })[0]].forEach(function (z) {
      if (!z || z.ust < C.pLo || z.alt > C.pHi) return;
      var c = z.yon > 0 ? T.bull : T.bear, ye = C.y(z.alt > fiyat ? z.alt : z.ust);
      if (!sonlu(ye)) return;
      C.g.strokeStyle = rgba(c, 0.45); C.g.setLineDash([1, 3]); C.g.lineWidth = 1;
      C.g.beginPath(); C.g.moveTo(C.xr - 60, ye); C.g.lineTo(C.xr, ye); C.g.stroke(); C.g.setLineDash([]);
      sagYaz(C, ye + (z.alt > fiyat ? -7 : 7), kAdlar(z.keys) + ' ' + z.tip, rgba(c, 0.6), 8, 0);
    });
  }
  function bolgeKutu(C, z, v, ic) {
    if (!z || z.ust < C.pLo || z.alt > C.pHi) return;
    var g = C.g, c = z.yon > 0 ? T.bull : T.bear;
    var xHam = C.x(z.t), xa = clamp(xHam, 0, C.xr), ya = C.y(z.ust), yb = C.y(z.alt);
    if (!sonlu(xa, ya, yb)) return;
    var e = yumusak(v), xs = C.xr - (C.xr - xa) * e, h = Math.max(1, yb - ya), dev = h > 0.3 * C.plotH;
    var onKenar = v < 1 || xHam > 2; // başlangıcı ekranın solunda kalan bölgede sol kenara dikey çizgi çizilmez
    if (!dev) { g.fillStyle = rgba(c, (ic ? 0.085 : 0.05) * v); g.fillRect(xs, ya, C.xr - xs, h); }
    g.strokeStyle = rgba(c, (ic ? 0.85 : 0.6) * v); g.lineWidth = ic ? 1.2 : 1; g.setLineDash(z.tip === 'FVG' ? [2, 3] : [6, 4]);
    g.beginPath(); g.moveTo(xs, ya + 0.5); g.lineTo(C.xr, ya + 0.5); g.moveTo(xs, yb - 0.5); g.lineTo(C.xr, yb - 0.5); g.stroke(); g.setLineDash([]);
    // açılan ön kenar (neon)
    if (onKenar) {
      g.shadowColor = c; g.shadowBlur = par(v < 1 ? 10 : (ic ? 6 : 0));
      g.fillStyle = rgba(c, 0.9 * v); g.fillRect(xs, Math.max(ya, C.yTop), 1.5, Math.min(yb, C.yBot) - Math.max(ya, C.yTop));
      g.shadowBlur = 0;
    }
    g.globalAlpha = v;
    var ly = dev ? (Math.abs(C.fiyat - z.ust) < Math.abs(C.fiyat - z.alt) ? ya + 8 : yb - 8) : (ya + yb) / 2;
    sagYaz(C, ly, (ic ? '● ' : '') + kAdlar(z.keys) + ' ' + z.tip, c, 9, 0.7);
    g.globalAlpha = 1;
  }

  /* ---------- likidite (noktalı), yapı (kesik / düz) ---------- */
  var likDurum = {};
  function likiditeCiz(C, S) {
    var fiyat = C.fiyat; if (!fiyat) return;
    var g = C.g, aday = [];
    var ekle = function (key, sec, bsl, ssl, kaydir) {
      bsl.forEach(function (s) { aday.push({ ust: true, tag: s.eq ? 'EQH' : 'BSL', key: key, sec: sec, p: s.p, t: s.t + kaydir }); });
      ssl.forEach(function (s) { aday.push({ ust: false, tag: s.eq ? 'EQL' : 'SSL', key: key, sec: sec, p: s.p, t: s.t + kaydir }); });
    };
    secili(S).forEach(function (key) { var m = mtf[key]; if (m && m.bolge && m.sec >= tf) ekle(key, m.sec, m.bolge.bsl, m.bolge.ssl, tzOff); });
    var lk = yapi.likidite();
    ekle(tfAd(tf), tf, lk.bsl.slice(0, 6), lk.ssl.slice(0, 6), 0);
    var sec1 = function (l) {
      if (!l[0]) return [];
      var o = l[0], es = l.filter(function (a) { return Math.abs(a.p - o.p) / o.p < 0.0006; }).sort(function (a, b) { return b.sec - a.sec; });
      o.keys = []; es.forEach(function (a) { if (o.keys.indexOf(a.key) < 0) o.keys.push(a.key); });
      o.t = Math.min.apply(null, es.map(function (a) { return a.t; }));
      return [o];
    };
    sec1(aday.filter(function (a) { return a.ust && a.p > fiyat; }).sort(function (a, b) { return a.p - b.p; }))
      .concat(sec1(aday.filter(function (a) { return !a.ust && a.p < fiyat; }).sort(function (a, b) { return b.p - a.p; })))
      .forEach(function (l) {
        if (l.p < C.pLo || l.p > C.pHi) return;
        var yy = C.y(l.p), xl = clamp(C.x(l.t), 0, C.xr);
        if (!sonlu(yy, xl)) return;
        var d = Math.abs(l.p - fiyat), yakin = d <= C.D, id = l.tag + Math.round(l.p);
        if (yakin && !likDurum[id]) { likDurum[id] = 1; if (S.uyari && l.sec >= Math.max(tf, 900) && simdi() > sessizBitis) alarm('likidite', 'Likiditeye yaklaşıyor: ' + kAdlar(l.keys) + ' ' + l.tag, fmtPx(l.p) + (l.ust ? ' · üstteki stoplar' : ' · alttaki stoplar'), T.amber); }
        else if (!yakin && likDurum[id] && d > 2.5 * C.D) delete likDurum[id];
        g.strokeStyle = rgba(T.amber, yakin ? 0.85 : 0.5); g.lineWidth = 1; g.setLineDash([1, 3]);
        if (yakin) { g.shadowColor = T.amber; g.shadowBlur = par(6); }
        g.beginPath(); g.moveTo(xl, yy); g.lineTo(C.xr, yy); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
        sagYaz(C, yy + (l.ust ? -7 : 7), '$ ' + kAdlar(l.keys) + ' ' + l.tag, rgba(T.amber, 0.9), 8.5, 0.6);
      });
    if (!S.supurme) return;
    var sup = [];
    for (var k = yapi.olaylar.length - 1; k >= 0 && sup.length < 3; k--) { var e = yapi.olaylar[k]; if (e.tip === 'supurme') sup.push(e); }
    sup.forEach(function (e) {
      var xx = C.x(e.t), yy = C.y(e.p);
      if (!sonlu(xx, yy) || xx < 0 || xx > C.xr) return;
      g.strokeStyle = T.amber; g.lineWidth = 1.3; g.shadowColor = T.amber; g.shadowBlur = par(5);
      g.beginPath(); g.moveTo(xx - 3, yy - 3); g.lineTo(xx + 3, yy + 3); g.moveTo(xx + 3, yy - 3); g.lineTo(xx - 3, yy + 3); g.stroke(); g.shadowBlur = 0;
    });
  }
  /** önceki gün / hafta / ay tepe-dipleri (son KAPANMIŞ mum) */
  function oncekiSeviyeler() {
    var out = [];
    [['1D', 'PD'], ['1W', 'PW'], ['1M', 'PM']].forEach(function (z) {
      var m = mtf[z[0]]; if (!m || !m.mumlar.length) return;
      var kap = m.mumlar.filter(function (x) { return x.kapali; }), son = kap[kap.length - 1];
      if (!son) return;
      out.push({ ad: z[1] + 'H', p: son.h, t: son.t, ust: true }); out.push({ ad: z[1] + 'L', p: son.l, t: son.t, ust: false });
    });
    return out;
  }
  function seviyeCiz(C, S) {
    var g = C.g;
    oncekiSeviyeler().forEach(function (s0) {
      var z = s0.ad.charAt(1); if ((z === 'D' && !S.gun) || (z === 'W' && !S.hafta) || (z === 'M' && !S.ay)) return;
      if (s0.p < C.pLo || s0.p > C.pHi) return;
      var yy = C.y(s0.p), xs = clamp(C.x(s0.t + tzOff), 0, C.xr);
      if (!sonlu(yy, xs)) return;
      g.strokeStyle = notr(0.45); g.setLineDash([10, 6]); g.lineWidth = 1;
      g.beginPath(); g.moveTo(xs, yy); g.lineTo(C.xr, yy); g.stroke(); g.setLineDash([]);
      sagYaz(C, yy + (s0.ust ? -7 : 7), s0.ad + ' ' + fmtPx(s0.p), yazi(0.75), 8, 0.55);
    });
  }
  function yapiCiz(C, S) {
    var g = C.g;
    // iç yapı (erken dönüş / düzeltme): ince noktalı, küçük etiket
    if (S.ic) icYapi.kirilimlar.slice(-S.adet).forEach(function (k) {
      var xa = C.x(k.t1), xb = C.x(k.t2), yy = C.y(k.p);
      if (!sonlu(xa, xb, yy) || xb < 0 || xa > C.xr) return;
      var c = k.yon > 0 ? T.bull : T.bear;
      g.strokeStyle = rgba(c, 0.5); g.lineWidth = 1; g.setLineDash([1, 3]);
      g.beginPath(); g.moveTo(Math.max(0, xa), yy); g.lineTo(xb, yy); g.stroke(); g.setLineDash([]);
      etiket(g, (Math.max(0, xa) + xb) / 2, yy + (k.yon > 0 ? -6 : 6), 'i-' + k.tag, rgba(c, 0.8), 'center', 7.5, 0);
    });
    // ana işlem aralığı: EQ (%50) ve zayıf tepe/dip (hedef likidite)
    var ar = yapi.aralik();
    if (ar && ar.trend && yapi.korunan) {
      var ye = C.y(ar.eq);
      if (S.eq && sonlu(ye) && ar.eq >= C.pLo && ar.eq <= C.pHi) {
        g.strokeStyle = rgba(T.violet, 0.35); g.setLineDash([2, 6]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(Math.max(0, C.x(yapi.korunan.t)), ye); g.lineTo(C.xr, ye); g.stroke(); g.setLineDash([]);
        sagYaz(C, ye, 'EQ %50 · ' + (C.fiyat > ar.eq ? 'pahalı' : 'ucuz'), rgba(T.violet, 0.75), 8, 0.5);
      }
      var zp = ar.trend > 0 ? ar.ust : ar.alt, yz = C.y(zp);
      if (S.guclu && sonlu(yz) && zp >= C.pLo && zp <= C.pHi) sagYaz(C, yz + (ar.trend > 0 ? -7 : 7), ar.trend > 0 ? 'zayıf tepe' : 'zayıf dip', rgba(ar.trend > 0 ? T.bear : T.bull, 0.8), 8, 0.55);
    }
    if (S.ana) yapi.kirilimlar.slice(-S.adet).forEach(function (k) {
      var xa = C.x(k.t1), xb = C.x(k.t2), yy = C.y(k.p);
      if (!sonlu(xa, xb, yy) || xb < 0 || xa > C.xr) return;
      var c = k.yon > 0 ? T.bull : T.bear, choch = k.tag === 'CHoCH';
      g.strokeStyle = rgba(c, choch ? 0.95 : 0.7); g.lineWidth = choch ? 1.4 : 1; g.setLineDash(choch ? [] : [5, 4]);
      if (choch) { g.shadowColor = c; g.shadowBlur = par(6); }
      g.beginPath(); g.moveTo(Math.max(0, xa), yy); g.lineTo(xb, yy); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
      etiket(g, (Math.max(0, xa) + xb) / 2, yy + (k.yon > 0 ? -7 : 7), k.tag, c, 'center', choch ? 9 : 8.5, 0);
    });
    if (S.salinim) {
      yapi.tepeler.slice(-4).concat(yapi.dipler.slice(-4)).sort(function (a, b) { return a.t - b.t; }).slice(-6).forEach(function (s) {
        var xx = C.x(s.t), yy = C.y(s.p);
        if (!sonlu(xx, yy) || xx < 0 || xx > C.xr) return;
        etiket(g, xx, yy + (s.tur > 0 ? -8 : 8), s.tag, notr(0.6), 'center', 7.5, 0);
      });
    }
    var kr = yapi.korunan;
    if (S.guclu && kr && kr.p >= C.pLo && kr.p <= C.pHi) {
      var xk = C.x(kr.t), yk = C.y(kr.p);
      if (sonlu(xk, yk) && xk < C.xr) {
        var c2 = kr.yon > 0 ? T.bull : T.bear;
        g.strokeStyle = rgba(c2, 0.45); g.setLineDash([1, 4]); g.lineWidth = 1;
        g.beginPath(); g.moveTo(Math.max(0, xk), yk); g.lineTo(C.xr, yk); g.stroke(); g.setLineDash([]);
        sagYaz(C, yk + (kr.yon > 0 ? 7 : -7), (kr.yon > 0 ? 'güçlü dip' : 'güçlü tepe') + ' · CHoCH', c2, 8.5, 0.6);
      }
    }
  }

  /* ---------- ince LONG / SHORT etiketleri, kurulumlar, OTE ---------- */
  var etiketDogum = {};
  function islemEtiketi(C, id, te, giris, yon, sonucR, renkOzel) {
    var g = C.g, xe = C.x(te), ye = C.y(giris);
    if (!sonlu(xe, ye) || xe < -20 || xe > C.xr) return;
    var uz = yon > 0, c = renkOzel || (uz ? T.bull : T.bear);
    var yarim = (C.spacing > 0 ? 24 / C.spacing : 4) * tf, u = aralikUc(te - yarim, te + yarim);
    var yp = uz ? (isFinite(u.lo) ? C.y(u.lo) + 13 : ye + 16) : (isFinite(u.hi) ? C.y(u.hi) - 13 : ye - 16);
    if (!sonlu(yp)) return;
    yp = clamp(yp, C.yTop + 8, C.yBot - 16);
    if (!etiketDogum[id]) etiketDogum[id] = C.su;
    var e = clamp((C.su - etiketDogum[id]) / 350, 0, 1); if (e < 1) C.hizli = true;
    g.globalAlpha = e;
    g.strokeStyle = rgba(c, 0.5); g.lineWidth = 1;
    g.beginPath(); g.moveTo(xe, ye); g.lineTo(xe, yp + (uz ? -6 : 6)); g.stroke();
    g.fillStyle = c; g.beginPath(); g.arc(xe, ye, 2, 0, Math.PI * 2); g.fill();
    var w = 34, h = 11;
    g.shadowColor = c; g.shadowBlur = par(6);
    kutu(g, xe - w / 2, yp - h / 2, w, h, 3); g.fillStyle = zem(0.85); g.fill();
    g.strokeStyle = c; g.lineWidth = 1; kutu(g, xe - w / 2 + 0.5, yp - h / 2 + 0.5, w - 1, h - 1, 3); g.stroke();
    g.shadowBlur = 0;
    g.font = '700 7.5px ' + T.font; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(uz ? 'LONG' : 'SHORT', xe, yp + 0.5);
    if (sonucR !== null && sonucR !== undefined) etiket(g, xe, yp + (uz ? 10 : -10), (sonucR >= 0 ? '+' : '') + sonucR.toFixed(1) + 'R', sonucR > 0 ? T.mint : T.muted, 'center', 7.5, 0);
    g.globalAlpha = 1;
  }
  function aralikUc(t1, t2) {
    var lo = Infinity, hi = -Infinity;
    if (!bars.length) return { lo: lo, hi: hi };
    var a = 0, b = bars.length - 1;
    while (a < b) { var m = (a + b) >> 1; if (bars[m].t < t1) a = m + 1; else b = m; }
    for (var k = a; k < bars.length && bars[k].t <= t2; k++) { lo = Math.min(lo, bars[k].l); hi = Math.max(hi, bars[k].h); }
    return { lo: lo, hi: hi };
  }
  function dokunusZamani(t0, sure, p, yukari) {
    if (tf >= sure) return t0;
    var a = 0, b = bars.length - 1;
    while (a < b) { var m = (a + b) >> 1; if (bars[m].t < t0) a = m + 1; else b = m; }
    for (var k = a; k < bars.length && bars[k].t < t0 + sure; k++) if (yukari ? bars[k].h >= p : bars[k].l <= p) return bars[k].t;
    return t0;
  }
  function mumBul(t) {
    if (!bars.length) return null;
    var lo = 0, hi = bars.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (bars[mid].t <= t) lo = mid; else hi = mid - 1; }
    return bars[lo].t <= t && t < bars[lo].t + tf ? bars[lo] : null;
  }
  function seviyeCizgi(C, xa, p, c, dash, w, ad) {
    var yy = C.y(p);
    if (!sonlu(yy, xa) || p < C.pLo || p > C.pHi) return;
    var g = C.g;
    g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash);
    g.beginPath(); g.moveTo(Math.max(0, xa), yy); g.lineTo(C.xr, yy); g.stroke(); g.setLineDash([]);
    if (ad) sagYaz(C, yy - 7, ad, c, 8.5, 0.8);
  }
  function kurulumCiz(C, S) {
    if (!mk) return;
    if (S.gecmis) mk.islemler.forEach(function (tr) {
      var te = dokunusZamani(tr.t + tzOff, 300, tr.giris, tr.yon < 0);
      islemEtiketi(C, 'mk' + tr.t, te, tr.giris, tr.yon, tr.R);
      var tc = dokunusZamani(tr.cikisT + tzOff, 300, tr.cikis, tr.yon > 0 ? tr.tur === 'hedef' : tr.tur !== 'hedef');
      var xe = C.x(te), ye = C.y(tr.giris), xc = C.x(tc), yc = C.y(tr.cikis);
      if (sonlu(xe, ye, xc, yc) && xc > xe && xe < C.xr) {
        C.g.strokeStyle = rgba(tr.yon > 0 ? T.bull : T.bear, 0.35); C.g.setLineDash([2, 3]); C.g.lineWidth = 1;
        C.g.beginPath(); C.g.moveTo(xe, ye); C.g.lineTo(xc, yc); C.g.stroke(); C.g.setLineDash([]);
        C.g.fillStyle = tr.R > 0 ? T.mint : T.muted; C.g.fillRect(xc - 2, yc - 2, 4, 4);
      }
    });
    var acik = mk.poz, bek = mk.emir;
    if (acik) {
      var c = acik.yon > 0 ? T.bull : T.bear, xp = C.x(dokunusZamani(acik.t + tzOff, 300, acik.giris, acik.yon < 0));
      islemEtiketi(C, 'mkp' + acik.t, xp, acik.giris, acik.yon, null);
      seviyeCizgi(C, xp, acik.giris, rgba(c, 0.9), [], 1.2, (acik.yon > 0 ? 'LONG' : 'SHORT') + ' açık ' + fmtPx(acik.giris) + kisaBoyut(acik.giris, acik.stop));
      seviyeCizgi(C, xp, acik.stop, rgba(T.amber, 0.85), [2, 3], 1, 'stop ' + fmtPx(acik.stop));
      seviyeCizgi(C, xp, acik.hedef, rgba(T.mint, 0.9), [2, 3], 1, 'hedef ' + fmtPx(acik.hedef) + ' · 2R');
    } else if (bek) {
      var xt = C.x(bek.tetikT + tzOff), cb = bek.yon > 0 ? T.bull : T.bear;
      seviyeCizgi(C, xt, bek.giris, rgba(T.violet, 0.95), [4, 3], 1.1, (bek.yon > 0 ? 'LONG' : 'SHORT') + ' limit ' + fmtPx(bek.giris) + ' · stop ' + riskBp(bek.giris, bek.stop).toFixed(0) + ' bp' + (maliyetR(bek.giris, bek.stop) > 0.15 ? ' ⚠' : '') + kisaBoyut(bek.giris, bek.stop));
      seviyeCizgi(C, xt, bek.stop, rgba(T.amber, 0.8), [2, 3], 1, 'stop ' + fmtPx(bek.stop));
      seviyeCizgi(C, xt, bek.hedef, rgba(T.mint, 0.85), [2, 3], 1, 'hedef ' + fmtPx(bek.hedef) + ' · 2R');
      var yb = C.y(bek.giris);
      if (sonlu(xt, yb) && xt > 0 && xt < C.xr) { C.g.fillStyle = cb; C.g.shadowColor = cb; C.g.shadowBlur = par(8); C.g.beginPath(); C.g.moveTo(xt, yb - 4); C.g.lineTo(xt + 4, yb); C.g.lineTo(xt, yb + 4); C.g.lineTo(xt - 4, yb); C.g.closePath(); C.g.fill(); C.g.shadowBlur = 0; }
    }
  }
  function oteCiz(C, S) {
    var key = opt.oteTf || '4H', m = mtf[key];
    if (!m || !m.bolge || !m.bolge.ote) return;
    var o = m.bolge.ote, sure = m.sec;
    if (S.gecmis) o.trades.forEach(function (tr) { islemEtiketi(C, 'ote' + tr.t, dokunusZamani(tr.t + tzOff, sure, tr.giris, tr.yon < 0), tr.giris, tr.yon, tr.Rnet, T.violet); });
    if (o.poz) {
      var p = o.poz, xp = C.x(dokunusZamani(p.giris_t + tzOff, sure, p.giris, p.yon < 0));
      seviyeCizgi(C, xp, p.giris, rgba(T.violet, 0.9), [], 1.2, kAd(key) + ' OTE ' + (p.yon > 0 ? 'LONG' : 'SHORT') + ' açık' + kisaBoyut(p.giris, p.stop));
      seviyeCizgi(C, xp, p.stop, rgba(T.amber, 0.7), [2, 3], 1, 'OTE stop');
      seviyeCizgi(C, xp, p.hedef, rgba(T.mint, 0.75), [2, 3], 1, 'OTE hedef');
    }
    if (o.setup && o.seviye) {
      var sv = o.seviye, b1 = Math.max(sv.bant1, sv.bant2), b2 = Math.min(sv.bant1, sv.bant2);
      if (b2 > C.pHi || b1 < C.pLo) return;
      var y1 = Math.max(C.yTop, C.y(b1)), y2 = Math.min(C.yBot, C.y(b2)), xa = clamp(C.x(o.setup.t + tzOff), 0, C.xr);
      if (!sonlu(y1, y2, xa)) return;
      C.g.fillStyle = rgba(T.violet, 0.05); C.g.fillRect(xa, y1, C.xr - xa, y2 - y1);
      C.g.strokeStyle = rgba(T.violet, 0.6); C.g.setLineDash([6, 4]); C.g.strokeRect(xa + 0.5, y1 + 0.5, C.xr - xa, y2 - y1); C.g.setLineDash([]);
      sagYaz(C, (y1 + y2) / 2, kAd(key) + ' OTE ' + (o.setup.yon > 0 ? 'LONG' : 'SHORT') + ' bölgesi', T.violet, 8.5, 0.7);
    }
  }

  function etiket(g, xx, yy, text, color, align, size, bgAlpha) {
    if (!isFinite(xx) || !isFinite(yy)) return;
    g.font = '600 ' + size + 'px ' + T.font;
    var w = g.measureText(text).width + 8, hh = size + 5;
    var xa = align === 'center' ? xx - w / 2 : align === 'right' ? xx - w : xx;
    if (bgAlpha > 0) { g.fillStyle = zem(bgAlpha); kutu(g, xa, yy - hh / 2, w, hh, 3); g.fill(); }
    g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText(text, xa + 4, yy + 0.5);
  }
  function kutu(g, xx, yy, w, h, r) {
    g.beginPath();
    g.moveTo(xx + r, yy); g.lineTo(xx + w - r, yy); g.quadraticCurveTo(xx + w, yy, xx + w, yy + r);
    g.lineTo(xx + w, yy + h - r); g.quadraticCurveTo(xx + w, yy + h, xx + w - r, yy + h);
    g.lineTo(xx + r, yy + h); g.quadraticCurveTo(xx, yy + h, xx, yy + h - r);
    g.lineTo(xx, yy + r); g.quadraticCurveTo(xx, yy, xx + r, yy);
    g.closePath();
  }
  function tara(g, x0, y0, w, h) {
    if (!(w > 0) || !(h > 0)) return;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    g.strokeStyle = notr(0.1); g.lineWidth = 1;
    for (var k = -h; k < w; k += 6) { g.beginPath(); g.moveTo(x0 + k, y0 + h); g.lineTo(x0 + k + h, y0); g.stroke(); }
    g.restore();
  }

  /* =========================== DIŞ ARAYÜZ =========================== */
  W.LIE = {
    surum: SURUM,
    Yapi: Yapi,
    mtfKurulum: mtfKurulum,
    OTE: OTE,
    risk: { boyut: boyutYazi, maliyetR: maliyetR, riskBp: riskBp, ozet: riskOzet, KARNE: KARNE },
    LADDER: LADDER,
    mtfSecim: mtfSecim,
    oto: { OtoTrend: OtoTrend, mutabakat: otoMutabakat, guven: otoGuven, yuzdelik: otoYuzdelik, merdiven: otoMerdiven, wilson: otoWilson, orta: otoOrta },
    otoTik: function () { otoTik(); },
    fyTik: function () { fyTik(); }, izTik: function () { izTik(); }, IzStop: IzStop, atrIz: function (B, n, k, yum) { return atrIz(B, n, k, yum); }, izCumle: izCumle, FyAlSat: FyAlSat, TcCizgi: TcCizgi, tcFiyat: tcFiyat, tcSecim: tcSecim, veriOzet: function () { return veriOzet(); }, takip: { ekle: function (b, i) { return tkEkle(b, i); }, sil: function (b) { tkSil(b); }, liste: function () { return tkListe(); }, veri: function (b) { return tkVeri(b); } }, kagit: { emir: function (o) { return kgEmir(o); }, tik: function () { kagitTik(); }, hesap: function () { return kgH(); }, kapat: function (pz) { kgKapat(pz); }, iptal: function (id) { kgIptal(id); }, ozet: function () { return kgOzet(kgH()); }, analiz: function () { return kgAnaliz(kgH()); }, sifirla: function (b) { kg = { hesaplar: { h1: kgYeniHesap('Deneme', b || 10000) } }; ui.kagit.hesap = 'h1'; kgSonT = {}; } }, oynat: { sec: function () { rpSecimBasla(); }, basla: function (t) { rpBasla(t); }, bitir: function () { rpBitir(); }, ileri: function () { rpIleri(); }, oynat: function (h) { if (h) rp.hiz = h; rp.oynuyor = true; rp.sonTik = 0; }, dur: function () { rp.oynuyor = false; }, durum: function () { return { on: rp.on, sec: rp.sec, t: rp.t, t0: rp.t0, base: rp.base, kuyruk: rp.alt.length, oynuyor: rp.oynuyor, mesaj: rp.mesaj }; }, derin: function (sn) { return rpDerin(sn); }, islem: function (m) { rp.base = rp.base || 60; return rpIslem(m); }, saat: function (t, acik, pz) { rp.t = t; if (acik !== undefined) rp.on = acik; if (pz) rp.pazar = pz; } }, veriSaglik: function () { return veriSaglik(); }, veriGozlem: function (o) { return veriGozlem(o); }, sohbet: { kimlik: function (ad) { shKimlikKur(ad); return shBen(); }, odaAc: function (ad) { return shOdaAc(ad); }, katil: function (k) { return shOdayaKatil(k); }, gonder: function (o, t, m, e) { shMesajGonder(o, t, m, e); }, mesajlar: function (o) { return (shMesaj[o] || []).slice(); }, davet: function (o) { return shDavetKodu(o); }, coz: function (k) { return shDavetCoz(k); }, al: function (o) { shAl(o, 'sunucu'); }, paylas: function (o) { return shIslemPaylas(o); } }, efektKare: function (t, o, ms) { return efektKare(t, o || {}, ms || 0); }, tzOff: function () { return tzOff; }, tcTik: function () { tcTik(); }, tcAlarmTik: function () { tcAlarmTik(); }, tcAlarmBak: function (a, l) { tcAlarmBak(a, l); }, tcVurus: function (x, y) { return tcVurus(x, y); }, asCumle: asCumle, asHazir: asHazir, zil: { cal: function (o) { return zilCal(o || 1, true); }, uyari: uyariVer, liste: function () { return uyari.slice(); }, kapat: uyariKapat, kayit: function () { return zilKayit.slice(); }, tik: uyariTik }, alarmlar: { ekle: alarmEkle, sil: alarmSil, fiyat: alarmFiyat, liste: function () { return ui.alarmlar; } }, poz: { hesap: pozHesap, oku: pozOku, secenek: pozSecenek, olay: pozOlay, tik: function () { pzT = 0; pozTik(); }, koy: function (P) { if (P) ui.pozlar[SEM.pazar] = P; else delete ui.pozlar[SEM.pazar]; }, durum: function () { return pzDurum[SEM.pazar]; }, uygula: pozUygula, al: pozAl }, mikro: { ekle: mikroEkle, fiyat: mikroFiyat, ozet: mikroOzet, egim: mikroEgim, hafiza: mikroHafiza, etki: mikroEtki, cikis: mikroCikis, muzayede: muzayede }, tarama: { olc: trOlc, tara: trTara, yakin: trYakin, ilerlet: trIlerlet, R: trR, STRATEJI: TR_STRATEJI, Noron: Noron, bant: trBant }, kasa: { ekle: kasaEkle, mum: kasaMum, kapat: kasaKapat, ozet: kasaOzet, gec: kasaGec, durum: function () { return ui.kasa; } }, sinyal: { liste: function () { return msSinyal; }, coin: function () { return msCoin; }, ver: msVer, degerlendir: msDegerlendir, gecmis: msGecmis, aday: function () { return msAday; }, sekme: function (x) { msSekme = x; }, sifirla: function () { msSinyal = []; msCoin = {}; msAday = []; msPusu = []; } }, pro: { durum: function () { return pr; }, sinyaller: function () { return prSin; }, MODEL: PR_MODEL, POMPA0: PR_POMPA0, baglam: prBaglam, satirlar: prSatirlar, hazirla: prHazirla, izler: prIzler, puan: prPuan, sinif: prSinif, DON: PR_DON }, radar: { MODEL: RD_MODEL, OZ: RD_OZ, hesapla: rdHesapla, puan: rdPuan, evren: rdEvren, sinif: rdSinif, isiEkle: rdIsiEkle, isiOran: rdIsiOran, sonuc: rdSonuc, fon: rdFon, tik: function () { rdTik(); }, durum: function () { return rd; }, sinyaller: function () { return rdSin; } }, merkez: { lwc: function () { return { lisans: TM_LWC_LISANS, iz: TM_LWC_IZ, kur: tmLwc }; }, satirlar: tmSatirlar, sonuc: tmSonuc, kpi: tmKpiHtml, tablo: tmTabloHtml, detay: tmDetayHtml, karne: tmKarneHtml, mini: tmMiniHtml, ust: tmUstHtml, durum: function () { return tm; }, ac: tmAc, tik: tmTik, HIK: TM_HIK }, masa: { tik: function () { masaTik(); }, html: function () { return masaHtml(); }, tikla: function (ev) { masaTikla(ev); }, bas: function (t) { msBasT = t; }, say: function () { msDurumSay(); return msSay; } }, asTik: function () { asTik(); },
    bolge: { tek: fyBolgeTek, defter: fyDefterHesap, hal: fyHal, ortak: fyOrtak, liste: function () { var I = ui.gst.find(function (x) { return x.tur === 'fy'; }); if (!I) return []; var S = gstAyar(I), D = gstVeri(I, S); return D && D.hazir ? fyBolgeler(D, S) : []; }, izle: function () { var I = ui.gst.find(function (x) { return x.tur === 'fy'; }); if (I) { var S = gstAyar(I); fyBolgeIzle(gstVeri(I, S), S, I); } }, karne: function () { return ui.bolgeKarne; }, fiyat: function (p) { sonFiyat.p = p; sonFiyat.t = simdi(); } },
    efekt: function (t, o) { efekt(t, o || {}); return efL.length; }, konus: function (m) { konus('el' + simdi(), m, T.vurgu, 2); },
    Followoney: Followoney, Merdiven: Merdiven, OruntuMakinesi: OruntuMakinesi, oruntuModelleri: ORUNTU_MODELLER, fySeviye: function (e, b) { return fySeviye(e, b); }, fyCumle: fyCumle, ipuclari: function () { return IPUCU; }, ipucuAc: function (t) { ipucuAc(t); },
    derin: function (sn) { var e = derinMum(sn || tf); return { hazir: e.hazir, tam: e.tam, yuk: e.yuk, hata: e.hata, mum: e.l.length, ver: e.ver, ilk: e.l.length ? e.l[0].t : 0, son: e.l.length ? e.l[e.l.length - 1].t : 0 }; },
    /** Gösterge betiği her güncellemede çağırır: {t (yerel sn), ts (UTC sn), tf (sn), o,h,l,c, kapali, opt} */
    mum: function (o) {
      sonCagri = simdi();
      if (o.opt) opt = o.opt;
      if (!calisiyor) baslat();
      if (!(o.h > 0) || !(o.l > 0)) return 0;
      if (semDegisiyor) return 0;
      dgGrafik(o.ts, o.c);
      tf = o.tf || 60;
      tzOff = o.t - o.ts;
      var last = bars.length ? bars[bars.length - 1] : null;
      if (!last || o.t < last.t) sessizBitis = simdi() + 6000;
      if (!last || o.t < last.t) etkilesimBildir();
      if (last && o.t < last.t) { yapi = new Yapi({ k: yapiK() }); icYapi = new Yapi({ k: 1, choch: 'son' }); bars = []; last = null; bolgeGor = {}; likDurum = {}; anlatiDurum.kir = null; anlatiDurum.supHazir = false; anlatiDurum.sup = 0; }
      if (!last && yapi.o.k !== yapiK()) yapi = new Yapi({ k: yapiK() });
      if (last && o.t === last.t) { if (!last.done) { last.h = o.h; last.l = o.l; last.c = o.c; last.va = +o.va || 0; last.vt = +o.vt || 0; } }
      else {
        if (last && !last.done) finalize(last);
        last = { t: o.t, ts: o.ts, o: o.o, h: o.h, l: o.l, c: o.c, va: +o.va || 0, vt: +o.vt || 0, done: false };
        bars.push(last);
        if (bars.length > 6000) bars.shift();
      }
      if (o.kapali && !last.done) finalize(last);
      if (!sonFiyat.t) sonFiyat.p = o.c; // ilk işlem gelene kadar son mumun kapanışı (en eski mumunki değil)
      return 1;
    },
    trend: function (t) { var v = yapi.trendAt.get(t); return v !== undefined ? v : yapi.trend; },
    durdur: durdur, tap: function (tr) { return tapIsle(tr); }, kayan: function (o) { if (o) akisEkle(o); return { bekleyen: akis.kuyruk.length, aktif: akis.aktif ? akis.aktif.o.metin : null, gecmis: akis.gecmis.length }; }, kdc: { KdZ: KdZ, oran: kdOran, atr: kdAtr, temas: kdTemas, profil: kdHacimProfili, izle: kdIzle, varlik: kdVarlik, guc: kdGuc, medyan: kdMedyan, ayir: kdAyir, ofi: kdOfi, ofiEtki: kdOfiEtki, denge: kdDenge, agirlikliOrta: kdAgirlikliOrta, aktor: kdAktor, KdNicelik: KdNicelik, KdRegresyon: KdRegresyon, uzakSinif: kdUzakSinif, tepe: kdTepe, logBoy: kdLogBoy, guven: kdGuven, delta: kdDelta }, akis: { AkTop: AkTop, AkUstel: AkUstel, AkOrt: AkOrt, AkPencere: AkPencere, AkAyak: AkAyak, AkKademe: AkKademe, emilim: akEmilim, yuzdelik: akYuzdelik }, kademe: function () { return { adim: kd.adim, taban: kd.taban, m: kd.m, kademe: kd.iz.k.size, kaynak: kd.kaynak || 0, hazir: kd.hazir, bolge: kd.bolge, sec: kd.sec, kart: !!kd.kart, pin: kdPinler().slice(), mikro: kd.mikro, medB: kd.medB, cek60: (function () { var c = 0, e = 0, y = 0, n = 0; kd.iz.k.forEach(function (x) { c += x.cek60 || 0; e += x.em60 || 0; y += x.yen60 || 0; if (x.sok) n++; }); return { cek: c, em: e, yen: y, sok: n }; })() }; }, kademeTikla: function (x, y) { var r = kdTikla({ x: x, y: y }); istek(true); return r; }, akisIsciKaynak: function () { return ekIsciKaynak(); }, perf: function () { var o = {}; Object.keys(katSure).forEach(function (k) { o[k] = { ort: +katSure[k].o.toFixed(2), en: +katSure[k].en.toFixed(2), n: katSure[k].n }; }); return o; }, kurulum: { hesap: function (c) { return pozHesapla(c); }, durum: function (c, B) { return pozDurum(c, B); }, tp: function (c) { return pozTpler(c); } }, ekranlar: function () { return (ui.ekranlar || []).map(function (e) { return e.ad; }); }, ekranKaydet: function (ad) { ekranKaydet(ad); }, ekranYukle: function (ad) { ekranYukle(ad); },
    depo: { al: function (pz, sn, a, b, o) { return mdAl(pz, sn, a, b, o); }, ozet: mdOzet, onYukle: mdOnYukle, sifirla: function () { md.bel.clear(); md.ucus = {}; md.onGor = {}; for (var k in md.say) md.say[k] = 0; }, kapsam: function (pz, sn) { var E = md.bel.get(pz + '|' + sn), o = []; if (E) Array.from(E.blok.values()).sort(function (a, b) { return a.no - b.no; }).forEach(function (B) { B.kap.forEach(function (k) { mdAralikEkle(o, k[0], k[1]); }); }); return o; }, tamamla: function (r, j, pz, sn, a, b) { return gecmisTamamla(r, j, pz, sn, a, b); }, rpGecmis: function (pz, sn, a, b) { return rpGecmis(pz, sn, a, b); } },
    borsa: { oku: pazarOku, kaynak: mumKaynagi, mumlar: mumlar, kuyruk: mumKuyruk, hepsi: function (b) { return tumPazarlar(b); }, urunler: function (l) { if (l) { urunler = l; urunIndeks = {}; l.forEach(function (o) { (urunIndeks[o.base] || (urunIndeks[o.base] = [])).push(o); }); } return urunler; }, canli: function () { return tapT; }, say: function () { return tapSay; }, liste: function () { return tumListe; } },
    uyan: uyan,
    sinyalKarne: { hesap: karneHesap, gst: function (id) { var I = ui.gst.find(function (x) { return x.id === id; }); return I ? gstKarne(I) : null; } },
    zdYaz: zdYaz, zdOku: zdOku, zdTaban: zdTaban, mumTopla: mumTopla, zamanDilimi: zamanDilimi,
    gosterge: { liste: function () { return Object.keys(GST); }, ekle: function (t) { var I = gstEkle(t); return I && I.id; }, sil: gstSil, listedenSil: gstListedenSil, geriGetir: gstGeriGetir, katalog: function () { return gstKatalog(); }, tablo: function (id, hal) { var I = ui.gst.find(function (x) { return x.id === id; }); if (I) panelDegis(I, hal); }, hepsiniSil: function () { ui.gst = []; gstDegisti(); }, ekli: function () { return ui.gst.map(function (I) { return I.tur; }); }, ayar: function (id, k, v) { var I = ui.gst.find(function (x) { return x.id === id; }); if (I) { I.ayar[k] = v; gstDegisti(); } }, hesap: function (tur, S) { var I = { id: 'hesap', tur: tur, ayar: S || {} }; return GST[tur].hesap(gstAyar(I), I); } },
    arac: aracSec,
    pencere: function () { gstPencere(); },
    defterAc: function (id) { if (dB[id] && !acikMi(id)) bolumAc(id); return acikListe().slice(); },
    tema: function (t, r) { temaSec(t, r); return Object.assign({ palet: ui.palet }, T); },
    anlatim: function () { return anlatim.slice(); },
    sembol: function () { return Object.assign({}, SEM); },
    zaman: function () { return simdi(); }, FORMUL: FORMUL,
    json: { uygula: function (m) { return jeUygula(m); }, dene: function (m) { var d = jeDene(m); return { hata: d.hata || null, ozet: d.ozet || '' }; }, liste: function (s) { return jgListe(s); }, copeAt: function (k) { kutSil(k); }, geriGetir: function (k) { kutGeri(k); }, kaydet: function (k) { return jgKaydet(k); }, ac: function (id, m) { jeAc(id, m); }, kapat: jeKapat, sil: function (id) { jeSil(id); }, kutuphane: function () { return { uufuk: UUFUK_KUT.length, seckin: SECKIN_KUT.length }; } }, dogrulama: function () { return dogrulamaOzet(); }, dogrulamaHtml: function () { return dogrulamaHtml(); },
    semDegistir: function (b) { semDegistir(b, typeof document !== 'undefined' && !!document.querySelector && !!document.querySelector('#app')); },
    haberler: function () { return haberler.slice(); },
    cizimler: function () { return cizimler.slice(); }, cizimEkle: function (c) { c.id = c.id || 'c' + simdi(); cizimEkle(czVarsayilan(c)); return c.id; }, cizimAyar: function (id, sekme) { czAyarAc(cizimBul(id), sekme); }, cizimSec: function (id, mod) { cizimSec(id, mod); },
    durum: function () {
      var d = {};
      for (var k in feeds) d[k] = { ok: feeds[k].book.ok, yas: feeds[k].book.t ? simdi() - feeds[k].book.t : null, bid: feeds[k].book.b.size, ask: feeds[k].book.a.size, hata: feeds[k].err || '' };
      var m = {};
      for (var k2 in mtf) {
        var z = mtf[k2].bolge;
        m[k2] = { mum: mtf[k2].mumlar.length, trend: z ? z.trend : null, bolge: z ? { ob: z.obs.length, fvg: z.fvgs.length, bsl: z.bsl.length, ssl: z.ssl.length, ote: z.ote ? { setup: !!z.ote.setup, poz: !!z.ote.poz, islem: z.ote.trades.length } : null } : null, hata: mtf[k2].hata };
      }
      return {
        isi: isi ? { kova: isi.kova, satir: isi.satir, sutun: isi.sonKol - isi.kol0 + 1 } : null, oi: oiDegisim(900), akis5: akisNet(5),
        kurulum: mk ? { islem: mk.islemler.length, kurulum: mk.kurulumlar.length, emir: !!mk.emir, poz: !!mk.poz, hazir: mk.hazir.length } : null,
        kanal: { soket: Object.keys(socks), yenidenKurulan: sockYeniden, okxWs: feeds.okxF.wsT ? simdi() - feeds.okxF.wsT : null, bybitWs: feeds.bybit.wsT ? simdi() - feeds.bybit.wsT : null }, gun: gun.profil ? { mum: gun.mum.length, poc: gun.profil.poc, vah: gun.profil.vah, val: gun.profil.val, vwap: gun.profil.vwap, oncekiPoc: gun.once ? gun.once.poc : null } : gun.hata, piyasa: Object.keys(piyasa), bant: bant.length, tema: T.mod + '/' + ui.palet,
        gecmis: { mum: gecmisSay, hata: gecmisHata, tahmin: Object.keys(gecmisTahmin) }, sayac: sayacIsci ? 'worker' : sayacYedek ? 'yedek' : 'yok', gst: ui.gst.map(function (I) { return I.tur; }), anlatim: anlatim.length, haber: haberler.length, takoz: Object.keys(takoz).length, defterPanosu: !!dKok, cizim: cizimler.length,
        bars: bars.length, yapiBar: yapi.i + 1, trend: yapi.trend, kirilim: yapi.kirilimlar.length, ob: yapi.obs.length, fvg: yapi.fvgs.length,
        defter: d, mtf: m, buyukIslem: buyuk.length, likidasyon: liks.length, cekilme: cekOlay.length, bagli: !!canvas, ui: ui, tf: tf, hata: hataSay
      };
    }
  };
})();
