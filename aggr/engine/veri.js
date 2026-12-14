  /* =========================== CANLI VERİ: hızlı defter, bağlantı bekçisi, fiyat başına hacim, gün profili, piyasa =========================== */
  // Bağlantı bekçisi: ağ sessizce koparsa WebSocket "kapandı" demeyebilir (24 saatlik kayıtta yaşandı). Her soketin son mesaj
  // zamanı tutulur; sınırı aşan soket kapatılıp yeniden kurulur.
  var sockT = {}, sockKur = {}, sockYeniden = 0;
  function sockBasla(ad, ws, kur) { socks[ad] = ws; sockT[ad] = simdi(); sockKur[ad] = kur; }
  function sockYenile(ad) {
    var w = socks[ad], kur = sockKur[ad];
    delete socks[ad]; sockYeniden++;
    try { if (w) w.close(); } catch (e) { /* */ }
    if (feedsOn && kur) kur();
  }
  function sockIzle() {
    var btc = SEM.base === 'BTC', sinir = { okx: 45000, okxK: btc ? 12000 : 45000, byK: btc ? 12000 : 45000, bnDepth: btc ? 12000 : 45000, bgK: btc ? 12000 : 45000, bnTr: btc ? 30000 : 120000, byTr: 50000, hl: 70000, dydx: 180000 };
    for (var ad in sinir) if (socks[ad] && simdi() - sockT[ad] >= sinir[ad]) sockYenile(ad);
    for (var ad2 in socks) if (socks[ad2] && socks[ad2].readyState === 3 && simdi() - sockT[ad2] > 6000) sockYenile(ad2);
  }
  /** bağlantıyı canlı tutan ping (her soket için tek yerden) */
  function sockPing() {
    var p = { okx: 'ping', okxK: 'ping', byTr: '{"op":"ping"}', byK: '{"op":"ping"}', bgK: 'ping', hl: '{"method":"ping"}' };
    for (var ad in p) { try { if (socks[ad] && socks[ad].readyState === 1) socks[ad].send(p[ad]); } catch (e) { /* */ } }
  }
  /** OKX defteri WebSocket ile (400 kademe, ~100 ms; sıra numarası denetimli). REST yalnız yedek. */
  function okxKitap() {
    if (opt.defterOkx === false || SEM.okxYok) return;
    var ws; try { ws = new WebSocket('wss://ws.okx.com/ws/v5/public'); } catch (e) { return; }
    sockBasla('okxK', ws, okxKitap);
    var f = feeds.okxF, son = null, hazir = false, beklT = 0;
    var abone = function (op) { try { ws.send(JSON.stringify({ op: op, args: [{ channel: 'books', instId: OKX_ID }] })); } catch (e) { /* */ } };
    var yenile = function () { if (simdi() - beklT < 3000) return; beklT = simdi(); hazir = false; abone('unsubscribe'); abone('subscribe'); };
    ws.onopen = function () { abone('subscribe'); };
    ws.onmessage = function (ev) {
      if (socks.okxK !== ws) return;
      sockT.okxK = simdi();
      if (ev.data === 'pong') return;
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (!m.data || !m.arg || m.arg.channel !== 'books' || m.arg.instId !== OKX_ID) return;
      var d = m.data[0];
      if (!SEM.ctVal) return;
      if (m.action === 'snapshot') { f.book.clear(); hazir = true; }
      else if (!hazir || (son !== null && d.prevSeqId !== son)) { yenile(); return; }
      for (var k = 0; k < d.bids.length; k++) f.book.set(false, d.bids[k][0], d.bids[k][1] * SEM.ctVal);
      for (var q = 0; q < d.asks.length; q++) f.book.set(true, d.asks[q][0], d.asks[q][1] * SEM.ctVal);
      son = d.seqId; f.book.ok = true; f.book.t = f.wsT = simdi(); f.err = '';
    };
    ws.onclose = function () { if (socks.okxK !== ws) return; if (feedsOn) setTimeout(okxKitap, 3000); };
  }
  /** Bybit defteri WebSocket ile (200 kademe, 100 ms) */
  function bybitKitap() {
    if (opt.defterBybit === false) return;
    var ws; try { ws = new WebSocket('wss://stream.bybit.com/v5/public/linear'); } catch (e) { return; }
    sockBasla('byK', ws, bybitKitap);
    var f = feeds.bybit, hazir = false, bv = semBorsa('BYBIT', SEM.base + 'USDT');
    ws.onopen = function () { ws.send(JSON.stringify({ op: 'subscribe', args: ['orderbook.1000.' + bv.pid] })); };
    ws.onmessage = function (ev) {
      if (socks.byK !== ws) return;
      sockT.byK = simdi();
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (!m.topic || !m.data || m.data.s !== bv.pid) return;
      if (m.type === 'snapshot') { f.book.clear(); hazir = true; } else if (!hazir) return;
      var b = m.data.b || [], a = m.data.a || [];
      for (var k = 0; k < b.length; k++) f.book.set(false, b[k][0], b[k][1]);
      for (var q = 0; q < a.length; q++) f.book.set(true, a[q][0], a[q][1]);
      f.book.ok = true; f.book.t = f.wsT = simdi(); f.err = '';
    };
    ws.onclose = function () { if (socks.byK !== ws) return; if (feedsOn) setTimeout(bybitKitap, 3000); };
  }
  /** Bitget defteri WebSocket ile (v53: REST 5 sn yerine; ilk anlık 500 kademe, sonra ~100 ms artımlı; seq / pseq zinciri denetimli) */
  function bitgetKitap() {
    if (opt.defterBitget === false) return;
    var ws; try { ws = new WebSocket('wss://ws.bitget.com/v2/ws/public'); } catch (e) { return; }
    sockBasla('bgK', ws, bitgetKitap);
    var f = feeds.bitget, son = null, hazir = false, beklT = 0, bv = semBorsa('BITGET', SEM.base + 'USDT');
    var abone = function (op) { try { ws.send(JSON.stringify({ op: op, args: [{ instType: 'USDT-FUTURES', channel: 'books', instId: bv.pid }] })); } catch (e) { /* */ } };
    var yenile = function () { if (simdi() - beklT < 3000) return; beklT = simdi(); hazir = false; f.wsT = 0; abone('unsubscribe'); abone('subscribe'); };
    ws.onopen = function () { abone('subscribe'); };
    ws.onmessage = function (ev) {
      if (socks.bgK !== ws) return;
      sockT.bgK = simdi();
      if (ev.data === 'pong') return;
      var m; try { m = JSON.parse(ev.data); } catch (x) { return; }
      if (!m.action || !m.data || !m.data[0] || !m.arg || m.arg.instId !== bv.pid) return;
      var d = m.data[0];
      if (m.action === 'snapshot') { f.book.clear(); hazir = true; }
      else if (!hazir || (son !== null && +d.pseq !== son)) { yenile(); return; }
      for (var k = 0; k < d.bids.length; k++) f.book.set(false, d.bids[k][0], d.bids[k][1]);
      for (var q = 0; q < d.asks.length; q++) f.book.set(true, d.asks[q][0], d.asks[q][1]);
      son = +d.seq; f.book.ok = true; f.book.t = f.wsT = simdi(); f.err = '';
    };
    ws.onclose = function () { if (socks.bgK !== ws) return; if (feedsOn) setTimeout(bitgetKitap, 3000); };
  }
  /** Binance akışı çok uzak fiyatları da yollar; ±%10 dışı düşürülür (işlemciyi yormasın) */
  function kitapBuda() {
    var p = sonFiyat.p; if (!(p > 0)) return;
    var lo = p * 0.9 * SEM.tick, hi = p * 1.1 * SEM.tick, b = feeds.binance.book;
    b.v++; b.b.forEach(function (q, tk) { if (tk < lo) b.b.delete(tk); });
    b.a.forEach(function (q, tk) { if (tk > hi) b.a.delete(tk); });
  }

  /* ---------- gerçekleşen işlemler: fiyat kovası × borsa (DOM'un Δ / HACİM / SATIM / ALIM kolonları) ---------- */
  var FIYAT_BORSA = ['OKX', 'Binance', 'Bybit', 'Hyperliquid', 'dYdX', 'Diğer'], BORSA_FEED = { OKX: 'okxF', Binance: 'binance', Bybit: 'bybit', Hyperliquid: 'hl', dYdX: 'dydx', 'Diğer': 'diger' };
  var hacDk = {}, hacSn = {}, hacIlk = 0, sonIslem = new Map(), bant = [], sonB = {}, hacBudaT = 0;
  function kovaNo(p) { return Math.floor(p / SEM.birim + 1e-7); }
  function hacimEkle(venue, side, px, usdv, ts) {
    var vi = FIYAT_BORSA.indexOf(venue); if (vi < 0) vi = 5; // öbür borsalar tek kolonda toplanır
    sonB[venue] = { p: px, t: simdi(), onceki: sonB[venue] && sonB[venue].p !== px ? sonB[venue].p : (sonB[venue] && sonB[venue].onceki) };
    var kv = kovaNo(px), j = vi * 2 + (side > 0 ? 0 : 1);
    if (!hacIlk) hacIlk = simdi();
    [[hacDk, Math.floor(ts / 60000)], [hacSn, Math.floor(ts / 1000)]].forEach(function (z) {
      var m = z[0][z[1]] || (z[0][z[1]] = new Map()), d = m.get(kv);
      if (!d) { d = new Float64Array(FIYAT_BORSA.length * 2); m.set(kv, d); }
      d[j] += usdv;
    });
    if (sonIslem.size > 4000) sonIslem.clear();
    sonIslem.set(kv * 2 + (side > 0 ? 0 : 1), perf());
  }
  function hacimBuda() {
    if (simdi() - hacBudaT < 5000) return;
    hacBudaT = simdi();
    var sn = Math.floor(simdi() / 1000) - 330, dk = Math.floor(simdi() / 60000) - 245;
    for (var k in hacSn) if (+k < sn) delete hacSn[k];
    for (var k2 in hacDk) if (+k2 < dk) delete hacDk[k2];
  }
  function bantEkle(b) { if (b.usd < 2000 * SEM.olcek) return; bant.push(b); if (bant.length > 1500) bant.splice(0, 300); }
  /** [kLo, kLo+R) satırlarına alış/satış USD toplamı. kaynak: hacSn ya da hacDk, anahtar ≥ bas; kat = satır başına kova */
  function hacimTopla(kaynak, bas, kLo, R, kat, borsaAcikMi) {
    var al = new Float64Array(R), sat = new Float64Array(R), vis = [];
    FIYAT_BORSA.forEach(function (v, i) { if (!borsaAcikMi || borsaAcikMi(BORSA_FEED[v])) vis.push(i); });
    for (var k in kaynak) {
      if (+k < bas) continue;
      kaynak[k].forEach(function (d, kv) {
        var r = Math.floor(kv / kat) - kLo; if (r < 0 || r >= R) return;
        for (var q = 0; q < vis.length; q++) { al[r] += d[vis[q] * 2]; sat[r] += d[vis[q] * 2 + 1]; }
      });
    }
    return { al: al, sat: sat };
  }

  /* ---------- GÜN PROFİLİ (00:00 UTC'den beri, Binance 1 dk mumları): POC / VAH / VAL / VWAP, önceki gün, CVD ---------- */
  // 1 dk mumun hacmi o mumun düşük–yüksek aralığına eşit dağıtılır (yaklaşık); VWAP ve CVD mumdan tam hesaplanır.
  var gun = { base: '', bas: 0, mum: [], profil: null, once: null, yuk: false, hata: '' };
  function klineAyr(x) { return { t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], q: +x[7], al: +x[10] }; }
  function profilKur(mumlar, adim, gercekKullan) {
    var m = new Map(), sq = 0, sv = 0, hi = -Infinity, lo = Infinity, top = 0;
    var ekle = function (k, u, s) { var d = m.get(k); if (!d) { d = [0, 0]; m.set(k, d); } d[0] += u; d[1] += s; };
    mumlar.forEach(function (x) {
      sq += x.q; sv += x.v; top += x.q; if (x.h > hi) hi = x.h; if (x.l < lo) lo = x.l;
      var gr = gercekKullan ? hacDk[Math.floor(x.t / 60000)] : null, gt = 0;
      if (gr) { gr.forEach(function (d) { gt += d[2] + d[3]; }); if (Math.abs(gt / x.q - 1) < 0.1) { gr.forEach(function (d, k) { if (d[2] + d[3] > 0) ekle(k, d[2], d[3]); }); return; } } // tam görülen dakika
      var a = kovaNo(x.l), b = Math.min(kovaNo(x.h), a + 4000), n = b - a + 1, u = x.al / n, s = (x.q - x.al) / n;
      for (var k = a; k <= b; k++) ekle(k, u, s);
    });
    if (!m.size) return null;
    // değer alanı: geniş kovalarda POC, sonra %70'e kadar iki yana genişlet
    var kat = Math.max(1, Math.round(adim / SEM.birim)), kaba = new Map();
    m.forEach(function (d, k) { var g = Math.floor(k / kat); kaba.set(g, (kaba.get(g) || 0) + d[0] + d[1]); });
    var pocK = null, enb = -1;
    kaba.forEach(function (v, g) { if (v > enb) { enb = v; pocK = g; } });
    var u2 = pocK, a2 = pocK, birik = enb;
    var gMin = Infinity, gMax = -Infinity; kaba.forEach(function (q, g) { if (g < gMin) gMin = g; if (g > gMax) gMax = g; });
    while (birik < 0.7 * top && (u2 < gMax || a2 > gMin)) {
      var yu = u2 < gMax ? kaba.get(u2 + 1) || 0 : -1, as = a2 > gMin ? kaba.get(a2 - 1) || 0 : -1;
      if (yu >= as) { u2++; birik += Math.max(0, yu); } else { a2--; birik += Math.max(0, as); }
    }
    var ad = kat * SEM.birim;
    return { kova: m, poc: (pocK + 0.5) * ad, vah: (u2 + 1) * ad, val: a2 * ad, vwap: sv > 0 ? sq / sv : 0, hi: hi, lo: lo, top: top, adim: ad };
  }
  function gunHesapla() {
    var p = sonFiyatAl() || (gun.mum.length ? gun.mum[gun.mum.length - 1].c : 0);
    if (!(p > 0) || !gun.mum.length) return;
    var adim = niceStep(p * 0.00012), bu = [], dun = [];
    gun.mum.forEach(function (x) { (x.t >= gun.bas ? bu : dun).push(x); });
    gun.profil = profilKur(bu, adim, true);
    if (!gun.once && dun.length > 600) gun.once = profilKur(dun, adim);
    var c = 0; gun.cvd = bu.map(function (x) { c += 2 * x.al - x.q; return { t: x.t, v: c, p: x.c }; });
  }
  function gunYokla() {
    var base = SEM.base, bas = Math.floor(simdi() / 864e5) * 864e5;
    if (gun.base !== base || gun.bas !== bas) gun = { base: base, bas: bas, mum: [], profil: null, once: null, yuk: false, hata: '', cvd: [] };
    if (gun.yuk) return;
    var G = gun; G.yuk = true;
    var adres = 'https://fapi.binance.com/fapi/v1/klines?symbol=' + bnSem() + '&interval=1m', kt = semBorsa('BINANCE_FUTURES', base.toLowerCase() + 'usdt').f;
    var al = function (ek) { return fetch(adres + ek).then(function (r) { return r.json(); }).then(function (j) { if (!Array.isArray(j)) throw new Error('gün profili'); return j.map(function (x) { var y = klineAyr(x); if (kt !== 1) { y.o *= kt; y.h *= kt; y.l *= kt; y.c *= kt; y.v /= kt; } return y; }); }); };
    var is = G.mum.length ? al('&limit=5') : al('&startTime=' + (bas - 864e5) + '&limit=1500').then(function (a) { return a.length < 1500 ? a : al('&startTime=' + (a[a.length - 1].t + 60000) + '&limit=1500').then(function (b) { return a.concat(b); }); });
    is.then(function (y) {
      if (gun !== G) return;
      var ilk = y.length ? y[0].t : 0;
      G.mum = G.mum.filter(function (x) { return x.t < ilk; }).concat(y); G.hata = '';
      gunHesapla();
    }).catch(function (e) { G.hata = String(e && e.message || e); }).then(function () { G.yuk = false; });
  }

  /* ---------- PİYASA: fonlama, işaret/endeks fiyatı, 24 saat, uzun/kısa oranı ---------- */
  var piyasa = {};
  function piyasaYokla() {
    var base = SEM.base, P = piyasa;
    var al = function (u, f) { fetch(u).then(function (r) { return r.json(); }).then(function (j) { if (SEM.base === base && piyasa === P) f(j); }).catch(function () { /* */ }); };
    al('https://www.okx.com/api/v5/market/ticker?instId=' + OKX_ID, function (j) { var d = j && j.data && j.data[0]; if (d) P.tk = { son: +d.last, ac: +d.open24h, hi: +d.high24h, lo: +d.low24h, hacim: +d.volCcy24h * +d.last, bid: +d.bidPx, ask: +d.askPx }; });
    al('https://api.exchange.coinbase.com/products/' + base + '-USD/ticker', function (j) { if (j && +j.price > 0) P.cb = { p: +j.price, t: simdi() }; }); // Coinbase primi: ABD spot alıcısı
    al('https://www.okx.com/api/v5/public/funding-rate?instId=' + OKX_ID, function (j) { var d = j && j.data && j.data[0]; if (d) P.fonO = { r: +d.fundingRate, t: +d.fundingTime }; });
    al('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + bnSem(), function (j) { if (j && j.markPrice) P.fonB = { r: +j.lastFundingRate, t: +j.nextFundingTime, isaret: +j.markPrice, endeks: +j.indexPrice }; });
    if (!P.oranT || simdi() - P.oranT > 120000) {
      P.oranT = simdi();
      al('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=' + bnSem() + '&period=5m&limit=1', function (j) { if (j && j[0]) P.kalabalik = +j[0].longAccount; });
      al('https://fapi.binance.com/futures/data/topLongShortPositionRatio?symbol=' + bnSem() + '&period=5m&limit=1', function (j) { if (j && j[0]) P.buyukler = +j[0].longAccount; });
    }
  }
  /** Piyasa emri maliyeti: tek borsanın defterinde usd kadar yürü → ortalama fiyat ve orta fiyata göre bp */
  function kayma(feedKey, usdMik, alis) {
    var f = feeds[feedKey], bk = f && f.book;
    if (!bk || !bk.ok || simdi() - bk.t > 20000) return null;
    var enB = -Infinity, enA = Infinity;
    bk.b.forEach(function (q, tk) { if (tk > enB) enB = tk; });
    bk.a.forEach(function (q, tk) { if (tk < enA) enA = tk; });
    var orta = (enB + enA) / 2 / SEM.tick; if (!(orta > 0) || !isFinite(orta)) return null;
    var lst = []; (alis ? bk.a : bk.b).forEach(function (q, tk) { lst.push([tk, q]); });
    lst.sort(function (x, y) { return alis ? x[0] - y[0] : y[0] - x[0]; });
    var kalan = usdMik, adet = 0, para = 0;
    for (var k = 0; k < lst.length && kalan > 0; k++) { var p = lst[k][0] / SEM.tick, u = Math.min(kalan, p * lst[k][1]); para += u; adet += u / p; kalan -= u; }
    if (kalan > 0 || !(adet > 0)) return { yetersiz: true };
    var ort = para / adet;
    return { ort: ort, bp: (alis ? ort / orta - 1 : 1 - ort / orta) * 1e4 };
  }
  /** Bir borsanın en iyi alış/satışı (makas) */
  function enIyi(feedKey) {
    var f = feeds[feedKey], bk = f && f.book; if (!bk || !bk.ok || simdi() - bk.t > 10000) return null;
    var b = -Infinity, a = Infinity;
    bk.b.forEach(function (q, tk) { if (tk > b) b = tk; }); bk.a.forEach(function (q, tk) { if (tk < a) a = tk; });
    return isFinite(b) && isFinite(a) ? { b: b / SEM.tick, a: a / SEM.tick } : null;
  }
  function veriSifirla() {
    dogrulamaSifirla(); hacDk = {}; hacSn = {}; hacIlk = 0; sonIslem = new Map(); bant = []; sonB = {}; piyasa = {};
    gun = { base: '', bas: 0, mum: [], profil: null, once: null, yuk: false, hata: '', cvd: [] };
  }
  function veriBaslat() {
    okxKitap(); bybitKitap(); bitgetKitap(); gunYokla(); piyasaYokla(); ekBaslat();
    feedTimers.push(her(4000, sockIzle));
    feedTimers.push(her(18000, sockPing));
    feedTimers.push(her(5000, hacimBuda));
    feedTimers.push(her(30000, kitapBuda));
    feedTimers.push(her(20000, gunYokla));
    feedTimers.push(her(12000, piyasaYokla));
    feedTimers.push(her(4000, mdOnYukle)); // takip listesinin geçmişi ağ boştayken hazırlanır: sembole geçince grafik anında dolar
  }
