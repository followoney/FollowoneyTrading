  /* =========================== SİNYAL MASASI: pusu taraması + kâğıt kasa =========================== */
  // Üç katman, kullanıcı coin eklemez:
  //  1) GÖZLEMCİ: Binance, OKX, Bybit, Bitget, Gate ve Hyperliquid'deki bütün USDT vadelileri 20 saniyede bir toplu okunur; her coinin
  //     bir "nöronu" vardır (hacim hızı, fiyat ivmesi, uç, açık pozisyon). Yeterince uyarılan ateşler ve ADAY olur.
  //  2) TARAMA: Binance'te günlük hacmi 10 M$ üstü coinlerin 1 saatlik mumları (piyasa alıcısı/satıcısı ayrımıyla) hazır tutulur. Her saat
  //     kapanışında hepsi, ateşleyenler önce, bağımsız stratejilerden geçer. Adayların açık mumu da izlenir: kurulmaya yakınsa PUSUDA.
  //  3) SİNYAL: saat kapanışında bütün koşullar doluysa zil + ekran uyarısı. Kâğıt üzerindedir; emir gönderilmez.
  var MS_N = 420, MS_MIN_GUN = TR_GUN, MS_TOPLU = 20000, msCoin = {}, msBn = {}, msBasT = 0, msTopluT = {}, msYuk = 0, msSonKapanis = 0, msSira = [], msPusuT = 0, msPusu = [], msAday = [], msHata = '', msBekle = 0, msSay = { gozlem: 0, tarama: 0, hazir: 0 }, msSinyal = [];
  if (!ui.masa || typeof ui.masa !== 'object') ui.masa = {};
  if (ui.masa.tara === undefined) ui.masa.tara = true; if (ui.masa.bil === undefined) ui.masa.bil = true;
  if (!ui.masa.kapali || typeof ui.masa.kapali !== 'object') ui.masa.kapali = {};
  if (ui.masa.tar !== 'v2' && ui.masa.tar !== 'pro') ui.masa.tar = 'pro'; // Radar sekmesinde gösterilen tarayıcı
  if (!ui.kasa || typeof ui.kasa !== 'object') ui.kasa = { bas: 1000, para: 1000, risk: 1, oto: false, acik: [], biten: [], egri: [] };
  try { var msKay = W.localStorage && W.localStorage.getItem('lie.v32.sinyal'); if (msKay) msSinyal = JSON.parse(msKay) || []; } catch (e) { msSinyal = []; }
  function msKaydet() { try { W.localStorage.setItem('lie.v32.sinyal', JSON.stringify(msSinyal.slice(-120))); } catch (e) { /* */ } }
  // Sınav sonuçları (ön kayıtlı; ayrıntı git geçmişinde: arsiv/replay/tarama, 37afd9a). durum: gecti | zayif | kaldi
  // [dönem, işlem, kazanan %, ort. R]. Ön kayıtlı sınav (2020–22, hiç bakılmamış veri): üçü birlikte 3.844 işlem +0,17R, t 1,9 → geçti.
  // Sıkışma'nın yalnız SAT olması ve toplamanın %3 yerine %2 eşiği sınavdan SONRA seçildi; aşağıdaki satırlar o son hâlin ölçümüdür.
  var MS_KARNE = {
    sikisma: { durum: 'gecti', satir: [['2020–22', 1719, 43, 0.24], ['2023–24/6', 1288, 39, 0.11], ['2024/7–26/11 (kurulduğu)', 2824, 45, 0.28], ['yalnız 2026', 912, 35, -0.01]] },
    toplama: { durum: 'gecti', satir: [['2020–22', 152, 40, 0.16], ['2023–24/6', 151, 46, 0.35], ['2024/7–26/11 (kurulduğu)', 505, 42, 0.22], ['yalnız 2026', 306, 42, 0.23]] },
    dagitim: { durum: 'gecti', satir: [['2020–22', 1544, 41, 0.17], ['2023–24/6', 308, 45, 0.30], ['2024/7–26/11 (kurulduğu)', 904, 47, 0.35], ['yalnız 2026', 299, 38, 0.07]] }
  };
  function msIzin(id) { var k = MS_KARNE[id]; return (!k || k.durum !== 'kaldi') && !ui.masa.kapali[id]; }
  /** BTC bağlamı (t saatinin kapanışında): son 24 saat ve 50 günlük ortalamaya göre yer */
  var msBtcL = null, msBtcYuk = false, msBtcDene = 0;
  function msBtc(t) {
    var l = msBtcL; if (!l) return null; var i = l.length - 1; while (i >= 0 && l[i].t > t) i--; if (i < 0 || t - l[i].t > 7200) return null;
    if (i < 1199) return { b24: i >= 24 ? Math.log(l[i].c / l[i - 24].c) : NaN, bt: 0 };
    var s = 0; for (var k = i - 1199; k <= i; k++) s += l[k].c; return { b24: Math.log(l[i].c / l[i - 24].c), bt: l[i].c > s / 1200 ? 1 : -1 };
  }
  function msBtcTik() {
    var kap = Math.floor((simdi() - 3000) / 3600000) * 3600;
    if (msBtcYuk || simdi() < msBtcDene || (msBtcL && msBtcL[msBtcL.length - 1].t >= kap - 3600)) return; msBtcYuk = true;
    msMum('BTCUSDT', msBtcL ? 5 : 1400).then(function (y) { y = y.filter(function (x) { return x.t + 3600 <= kap; }); if (!y.length) throw new Error('boş'); msBtcL = (msBtcL || []).filter(function (x) { return x.t < y[0].t; }).concat(y).slice(-1500); msBtcYuk = false; if (msBtcL[msBtcL.length - 1].t < kap - 3600) msBtcDene = simdi() + 3000; }).catch(function () { msBtcYuk = false; msBtcDene = simdi() + 20000; });
  }
  function masaPx(p) { if (!isFinite(p)) return '-'; var d = p >= 10000 ? 1 : p >= 100 ? 2 : p >= 1 ? 4 : p >= 0.01 ? 5 : Math.min(10, 3 - Math.floor(Math.log10(p))); return p.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: Math.min(d, p >= 1 ? 2 : d) }); }
  function msR(x) { return (x < 0 ? '−' : '+') + Math.abs(x).toFixed(2) + 'R'; }

  /* ---------- 1) gözlemci ---------- */
  function msVer(base, d, kaynak) {
    var c = msCoin[base]; if (!c && kaynak !== 'bn' && !msKriptoMu(base)) return; if (!c) c = msCoin[base] = { base: base, n: new Noron(base), kay: kaynak, pz: '' };
    var oncelik = { bn: 0, okx: 1, by: 2, bg: 3, gt: 4, hl: 5 };
    if (d.oi > 0) { c.oi = d.oi; c.fon = d.fon; }
    if (c.kay !== kaynak && oncelik[kaynak] > oncelik[c.kay] && d.t - c.n.t < 90) return; // daha derin kaynak yaşıyorsa onu dinle
    if (c.kay !== kaynak) { c.kay = kaynak; c.n = new Noron(base); }
    c.son = d; c.pz = d.pz;
    d.oi = c.oi;
    if (c.n.gor(d)) { c.atesT = simdi(); msAday.push({ base: base, t: simdi(), neden: c.n.neden, d5: c.n.d5, hk: c.n.hk, p: d.p }); if (msAday.length > 80) msAday.shift(); }
  }
  function msToplu(ad, ms, adres, ayr, secenek) {
    if (simdi() - (msTopluT[ad] || 0) < ms) return; msTopluT[ad] = simdi();
    (secenek ? fetch(adres, secenek) : fetch(adres)).then(function (r) { return r.json(); }).then(function (j) { ayr(j, Math.floor(simdi() / 1000)); msHata = ''; }).catch(function (e) { msHata = ad + ': ' + String(e && e.message || e); msTopluT[ad] = simdi() + 20000; });
  }
  // hisse, endeks, emtia, döviz vadelileri ayıklanır: borsaların kendi etiketleri (günde bir okunur)
  var msKr = null, msKrYuk = false;
  function msKripto() {
    if (msKr || msKrYuk) return; msKrYuk = true;
    try { var y = JSON.parse(W.localStorage.getItem('lie.v32.kripto') || 'null'); if (y && simdi() - y.t < 864e5 && y.n > 200) { msKr = y; return; } } catch (e) { /* */ }
    var K = {}, R = {}, al = function (u, fn) { return fetch(u).then(function (r) { return r.json(); }).then(fn).catch(function () { /* */ }); }, koy = function (b, kr) { (kr ? K : R)[coinAdi(b)] = 1; };
    al('https://www.okx.com/api/v5/public/instruments?instType=SWAP', function (j) { (j.data || []).forEach(function (x) { koy(x.instId.split('-')[0], !x.instCategory || x.instCategory === '1'); }); })
      .then(function () { return al('https://api.bybit.com/v5/market/instruments-info?category=linear&limit=1000', function (j) { j.result.list.forEach(function (x) { if (x.quoteCoin === 'USDT') koy(x.baseCoin, !x.symbolType || x.symbolType === 'innovation'); }); }); })
      .then(function () { return al('https://api.bitget.com/api/v2/mix/market/contracts?productType=usdt-futures', function (j) { j.data.forEach(function (x) { koy(x.baseCoin, x.isRwa !== 'YES'); }); }); })
      .then(function () { return al('https://api.gateio.ws/api/v4/futures/usdt/contracts', function (j) { j.forEach(function (x) { koy(x.name.replace(/_USDT$/, ''), !x.contract_type); }); }); })
      .then(function () { var n = 0; for (var b in K) if (R[b]) delete K[b]; else n++; msKr = { t: simdi(), n: n, k: K }; for (var c in msCoin) if (n > 200 && !msKriptoMu(c)) delete msCoin[c]; try { W.localStorage.setItem('lie.v32.kripto', JSON.stringify(msKr)); } catch (e) { /* */ } });
  }
  function msKriptoMu(b) { return !msKr || msKr.n < 200 || !!msKr.k[b] || !!(msBn.__coin && msBn.__coin[b]); }
  function msGozle() {
    msKripto();
    if (!msBn.__hazir) {
      msToplu('bilgi', 60000, 'https://fapi.binance.com/fapi/v1/exchangeInfo', function (j) {
        msBn.__coin = {}; (j.symbols || []).forEach(function (s) { if (s.contractType === 'PERPETUAL' && s.quoteAsset === 'USDT' && s.status === 'TRADING' && (!s.underlyingType || s.underlyingType === 'COIN')) { msBn[s.symbol] = coinAdi(s.baseAsset); msBn.__coin[coinAdi(s.baseAsset)] = 1; } });
        msBn.__hazir = true;
      });
      return;
    }
    msToplu('bn', MS_TOPLU, 'https://fapi.binance.com/fapi/v1/ticker/24hr', function (j, t) {
      var n = 0; j.forEach(function (x) { var b = msBn[x.symbol]; if (typeof b !== 'string') return; n++; msVer(b, { t: t, p: +x.lastPrice, q: +x.quoteVolume, h: +x.highPrice, l: +x.lowPrice, pz: 'BINANCE_FUTURES:' + x.symbol.toLowerCase(), sem: x.symbol, deg: +x.priceChangePercent }, 'bn'); });
    });
    msToplu('okx', MS_TOPLU, 'https://www.okx.com/api/v5/market/tickers?instType=SWAP', function (j, t) {
      (j.data || []).forEach(function (x) { if (!/-USDT-SWAP$/.test(x.instId)) return; msVer(coinAdi(x.instId.replace('-USDT-SWAP', '')), { t: t, p: +x.last, q: +x.volCcy24h * +x.last, h: +x.high24h, l: +x.low24h, pz: 'OKEX:' + x.instId, deg: (+x.last / +x.open24h - 1) * 100 }, 'okx'); });
    });
    msToplu('by', 30000, 'https://api.bybit.com/v5/market/tickers?category=linear', function (j, t) {
      ((j.result || {}).list || []).forEach(function (x) { if (!/USDT$/.test(x.symbol)) return; msVer(coinAdi(x.symbol.replace(/USDT$/, '')), { t: t, p: +x.lastPrice, q: +x.turnover24h, h: +x.highPrice24h, l: +x.lowPrice24h, oi: +x.openInterestValue, fon: +x.fundingRate, pz: 'BYBIT:' + x.symbol, deg: +x.price24hPcnt * 100 }, 'by'); });
    });
    msToplu('bg', 45000, 'https://api.bitget.com/api/v2/mix/market/tickers?productType=usdt-futures', function (j, t) {
      (j.data || []).forEach(function (x) { msVer(coinAdi(x.symbol.replace(/USDT$/, '')), { t: t, p: +x.lastPr, q: +x.quoteVolume, h: +x.high24h, l: +x.low24h, pz: 'BITGET:' + x.symbol, deg: +x.change24h * 100 }, 'bg'); });
    });
    msToplu('gt', 45000, 'https://api.gateio.ws/api/v4/futures/usdt/tickers', function (j, t) {
      (j || []).forEach(function (x) { msVer(coinAdi(x.contract.replace(/_USDT$/, '')), { t: t, p: +x.last, q: +x.volume_24h_quote || +x.volume_24h_settle, h: +x.high_24h, l: +x.low_24h, pz: 'GATEIO:' + x.contract, deg: +x.change_percentage }, 'gt'); });
    });
    msToplu('hl', 60000, 'https://api.hyperliquid.xyz/info', function (j, t) {
      var U = (j[0] || {}).universe || [], C = j[1] || []; U.forEach(function (u, i) { var x = C[i]; if (!x || u.isDelisted || !(+x.dayNtlVlm > 0)) return; var p = +x.markPx; msVer(coinAdi(u.name), { t: t, p: p, q: +x.dayNtlVlm, h: p, l: p, pz: 'HYPERLIQUID:' + u.name, deg: (p / +x.prevDayPx - 1) * 100 }, 'hl'); });
    }, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"type":"metaAndAssetCtxs"}' });
  }

  /* ---------- 2) tarama: Binance 1 saatlik mumlar ---------- */
  function msMum(sem, n) { return fetch('https://fapi.binance.com/fapi/v1/klines?symbol=' + sem + '&interval=1h&limit=' + n).then(function (r) { if (r.status === 429 || r.status === 418) { msBekle = simdi() + 60000; throw new Error('sınır'); } return r.json(); }).then(bnAyr); }
  function msYukle() {
    if (simdi() < msBekle) return;
    // hacme göre sıralı, geçmişi olmayan coinler: aynı anda en çok 3
    for (var kez = 0; kez < 3 && msYuk < 4; kez++) {
      var en = null; for (var b in msCoin) { var c = msCoin[b]; if (c.l || c.yuk || c.kay !== 'bn' || !(c.son && c.son.q >= MS_MIN_GUN * 0.6) || (c.dene || 0) > simdi()) continue; if (!en || c.son.q > en.son.q) en = c; }
      if (!en) break; { msYuk++; en.yuk = true; (function (c) { msMum(c.son.sem, MS_N + 1).then(function (l) { if (l.length) { c.acikMum = l.pop(); } c.l = l; c.yuk = false; msYuk--; msGecmis(c); }, function () { c.yuk = false; c.dene = simdi() + 60000; msYuk--; }); })(en); }
    }
    // saat kapanışı: yeni mumlar (ateşleyenler ve pusudakiler önce)
    var kap = Math.floor((simdi() - 4000) / 3600000) * 3600; // son kapanan saatin bitişi (sn)
    if (kap > msSonKapanis) {
      msSonKapanis = kap; msSira = [];
      for (var b2 in msCoin) { var c2 = msCoin[b2]; if (c2.l && c2.l.length && c2.l[c2.l.length - 1].t < kap - 3600) msSira.push(c2); }
      msSira.sort(function (a, z) { return (z.atesT || 0) - (a.atesT || 0) || (z.oran || 0) - (a.oran || 0) || z.son.q - a.son.q; });
    }
    for (var k = 0; k < 6 && msSira.length && msYuk < 8; k++) msKapanis(msSira.shift(), kap);
  }
  function msKapanis(c, kap) {
    msYuk++;
    var eksik = Math.min(MS_N, Math.max(2, Math.round((kap - c.l[c.l.length - 1].t) / 3600)) + 1);
    msMum(c.son.sem, eksik).then(function (l) {
      msYuk--;
      var son = c.l[c.l.length - 1].t, yeni = l.filter(function (x) { return x.t > son && x.t + 3600 <= kap; }), acik = l[l.length - 1];
      if (acik && acik.t >= kap) c.acikMum = acik;
      // mum henüz yerine oturmadıysa (borsa gecikmesi) tekrar sıraya
      if (!yeni.length || yeni[yeni.length - 1].t + 3600 < kap) { c.tekrar = (c.tekrar || 0) + 1; if (c.tekrar < 5) setTimeout(function () { msSira.push(c); }, 3000); return; }
      c.tekrar = 0;
      yeni.forEach(function (b) { c.l.push(b); if (c.l.length > MS_N) c.l.shift(); msDegerlendir(c, true); });
    }, function () { msYuk--; c.tekrar = (c.tekrar || 0) + 1; if (c.tekrar < 5) setTimeout(function () { msSira.push(c); }, 5000); });
  }
  function msDegerlendir(c, canli) {
    var M = trOlc(c.l); if (!M) return;
    c.M = M; c.oran = 0;
    msSinyal.forEach(function (S) { if (S.base === c.base && S.acik) msIlerlet(S, c.l[c.l.length - 1]); });
    if (M.gun < MS_MIN_GUN) return;
    trTara(c.l, msIzin, msBtc(M.t)).forEach(function (x) { msEkle(c, x, canli); });
  }
  /** yeni yüklenen coin: son 72 saatin sinyalleri de hesaplanır (zil çalmaz), böylece sayfa yeni açılsa da liste dolu gelir */
  function msGecmis(c) {
    if (!c.l || c.l.length < 300) return;
    var tam = c.l, son = tam[tam.length - 1].t, eski = {};
    msSinyal.forEach(function (S) { if (S.base === c.base) eski[S.s + S.t] = 1; });
    for (var i = Math.max(290, tam.length - 72); i < tam.length; i++) {
      var dl = tam.slice(0, i + 1);
      msSinyal.forEach(function (S) { if (S.base === c.base && S.acik && S.sonT < dl[i].t && dl[i].t > S.t) msIlerlet(S, dl[i]); });
      var b = tam[i], v7 = 0; for (var q = i - 168; q < i; q++) v7 += tam[q].v;
      if (b.v <= 1.5 * v7 / 168) continue;
      var M = trOlc(dl); if (!M || M.gun < MS_MIN_GUN) continue;
      trTara(dl, msIzin, msBtc(M.t)).forEach(function (x) { if (!eski[x.s + x.t]) msEkle(c, x, false); });
    }
    c.M = trOlc(tam); msDurumSay();
  }
  function msEkle(c, x, canli) {
    if (!isFinite(x.r)) return;
    if (msSinyal.some(function (S) { return S.base === c.base && S.s === x.s && (S.acik || S.t === x.t); })) return;
    var st = trStrateji(x.s), S = { id: c.base + ':' + x.s + ':' + x.t, base: c.base, pz: c.son ? c.son.pz : '', s: x.s, yon: x.yon, p: x.p, stop: x.stop, stop0: x.stop, r: x.r, t: x.t, sonT: x.t, cikis: st.cikis, acik: true, canli: !!canli, kat: x.M.kat, akis: x.M.akis, akis72: x.M.akis72, yildiz: !!x.yildiz, ilkUc: x.yon > 0 ? x.M.l : x.M.h };
    msSinyal.push(S); msSinyal.sort(function (a, b) { return a.t - b.t; }); if (msSinyal.length > 160) msSinyal.splice(0, msSinyal.length - 160);
    msKaydet();
    if (canli && simdi() / 1000 - (x.t + 3600) < 900) msDuyur(S);
    return S;
  }
  function msDuyur(S) {
    var st = trStrateji(S.s), ad = S.yon > 0 ? 'AL' : 'SAT', rk = S.yon > 0 ? T.bull : T.bear, metin = st.ad + ' · giriş ' + masaPx(S.p) + ' · stop ' + masaPx(S.stop) + ' (' + trYuz(S.r, 1) + ')' + ' · hedef 2R ' + masaPx(S.p * (1 + S.yon * 2 * S.r));
    anlat('ms' + S.id, 'Sinyal · ' + S.base + ' ' + ad + ' · ' + metin, rk, 1);
    if (ui.masa.bil) uyariVer({ anahtar: 'ms' + S.id, baslik: S.base + ' ' + ad + (S.yildiz ? ' ★' : '') + ' SİNYALİ', metin: metin, renk: rk, onem: 2, tikla: function () { msGit(S.pz); } });
    if (ui.kasa.oto && ui.kasa.acik.length < (ui.kasa.azami || 8)) kasaAl(S);
  }
  function msIlerlet(S, b) {
    if (b.t <= S.sonT) return; S.sonT = b.t;
    var z = trIlerlet(S, b);
    if (z) { S.acik = false; S.R = z.R; S.cp = z.p; S.ct = b.t + 3600; S.neden = z.neden; delete S.uc; if (S.canli) anlat('msb' + S.id, 'Sinyal bitti · ' + S.base + ' ' + trStrateji(S.s).ad + ' · ' + msR(z.R) + ' (' + z.neden + ')', z.R > 0 ? T.mint : T.amber, 1); }
    msKaydet();
  }
  /** en olası adayların açık mumu: koşulların kaçı doldu? */
  function msPusuTik() {
    if (simdi() - msPusuT < 45000 || simdi() < msBekle) return; msPusuT = simdi();
    var L = []; for (var b in msCoin) { var c = msCoin[b]; if (!c.l || !c.M || c.M.gun < MS_MIN_GUN || !c.son) continue; c.ham = (simdi() - (c.atesT || 0) < 2700000 ? 1 : 0) + c.n.V + (c.oran || 0) * 1.5 + Math.abs((c.n.yer || 0.5) - 0.5); L.push(c); }
    L.sort(function (a, z) { return z.ham - a.ham; });
    var is = L.slice(0, 24), bitti = 0, P = [];
    if (!is.length) return;
    is.forEach(function (c, q) {
      setTimeout(function () {
        msMum(c.son.sem, 1).then(function (l) {
          var a = l[0]; if (!a || a.t <= c.l[c.l.length - 1].t) return;
          c.acikMum = a; var tum = c.l.concat([a]), y = trYakin(tum, null, msIzin, msBtc(a.t)); if (!y) return;
          c.oran = y.oran; c.yakin = y; P.push(c);
        }).catch(function () { /* */ }).then(function () { if (++bitti === is.length) { msPusu = P.filter(function (c) { return c.yakin && c.yakin.tamam >= c.yakin.n - 2 && c.oran > 0.62; }).sort(function (a2, z2) { return z2.yakin.tamam / z2.yakin.n + z2.oran - a2.yakin.tamam / a2.yakin.n - a2.oran; }); } });
      }, q * 120);
    });
  }
  function msDurumSay() { var g = 0, h = 0, t2 = 0; for (var b in msCoin) { g++; var c = msCoin[b]; if (c.l) { h++; if (c.M && c.M.gun >= MS_MIN_GUN) t2++; } } msSay = { gozlem: g, hazir: h, tarama: t2 }; }
  function masaTik() {
    tmTik();
    kasaTik();
    if (!ui.masa.tara) return;
    if (!msBasT) msBasT = simdi();
    if (simdi() - msBasT < 5000) return; // sayfa açılışını yavaşlatma
    try { rdTik(); } catch (e) { rd.hata = 'radar: ' + String(e && e.message || e); }
    msGozle(); msBtcTik(); if (msBtcL) { msYukle(); msPusuTik(); }
    if (Math.floor(simdi() / 1000) % 5 === 0) msDurumSay();
  }
  function msGit(pz) { if (!pz) return; if (pz !== SEM.pazar) semDegistir(pz, true); }
  function msFiyat(base) { var c = msCoin[base]; return c && c.son ? c.son.p : NaN; }

  /* ---------- 3) kâğıt kasa ---------- */
  // Emir gönderilmez. Her işlem: kasa × risk% ÷ stop mesafesi kadar. Ücret + kayma gidiş-dönüş 12 bp (taker 5 + 1, iki yön).
  var KASA_BP = 6, kasaT = 0;
  function kasaParaR(T2, R) { return R * T2.riskUsd - T2.buyukluk * 2 * KASA_BP / 1e4; }
  function kasaAl(S) {
    if (ui.kasa.acik.some(function (x) { return x.sid === S.id; })) return null;
    return kasaEkle({ sid: S.id, base: S.base, pz: S.pz, yon: S.yon, p: S.p, stop: S.stop, cikis: S.cikis, hedef: S.p * (1 + S.yon * 2 * S.r), kaynak: trStrateji(S.s).ad, t: simdi(), ilkUc: S.ilkUc });
  }
  /** o: {base, pz, yon, p, stop, hedef?, cikis?, riskUsd?, buyukluk?} */
  function kasaEkle(o) {
    var r = (o.p - o.stop) * o.yon / o.p; if (!(o.p > 0) || !(r > 0.0005)) return null;
    var K = ui.kasa, risk = o.riskUsd > 0 ? o.riskUsd : o.buyukluk > 0 ? o.buyukluk * r : K.para * clamp(+K.risk || 1, 0.05, 20) / 100, buy = risk / r;
    if (buy > K.para * 10) { buy = K.para * 10; risk = buy * r; } // en çok 10 kat
    var T2 = { id: 'k' + simdi().toString(36) + K.acik.length, sid: o.sid || '', base: o.base, pz: o.pz, yon: o.yon, p: o.p, stop: o.stop, stop0: o.stop, r: r, hedef: o.hedef > 0 ? o.hedef : 0, cikis: o.cikis || 'elle', kaynak: o.kaynak || 'elle', riskUsd: risk, buyukluk: buy, t: o.t || simdi(), sonT: Math.floor((o.t || simdi()) / 60000) * 60, n: 0, ilkUc: o.ilkUc || o.p, son: o.p };
    K.acik.push(T2); uiKaydet(); return T2;
  }
  /** bir 1 dakikalık mum: stop önce (kötümser), sonra hedef / yarı; saat dolunca iz süren stop */
  function kasaMum(T2, b) {
    if (b.t <= T2.sonT) return null; T2.sonT = b.t; T2.son = b.c;
    var y = T2.yon, h1 = T2.p * (1 + y * T2.r);
    if (y > 0 ? b.l <= T2.stop : b.h >= T2.stop) return kasaKapat(T2, y > 0 ? Math.min(b.o, T2.stop) : Math.max(b.o, T2.stop), T2.yari ? 'iz süren stop' : 'stop', b.t);
    if (T2.hedef && (y > 0 ? b.h >= T2.hedef : b.l <= T2.hedef)) return kasaKapat(T2, T2.hedef, 'hedef', b.t);
    if (T2.cikis === 'iz') {
      if (!T2.yari && (y > 0 ? b.h >= h1 : b.l <= h1)) { T2.yari = h1; T2.stop = T2.p; }
      var sa = T2.sa || (T2.sa = { u: y > 0 ? Infinity : -Infinity, t: 0 }); sa.u = y > 0 ? Math.min(sa.u, b.l) : Math.max(sa.u, b.h);
    }
    if ((b.t + 60) % 3600 === 0) {
      T2.n++;
      if (T2.cikis === 'iz') {
        (T2.uc || (T2.uc = [])).push(T2.sa.u); if (T2.uc.length > 48) T2.uc.shift(); T2.sa = null;
        if (T2.yari && T2.n >= 12) { var u = T2.uc.concat(T2.n < 48 ? [T2.ilkUc] : []).reduce(function (a, x) { return y > 0 ? Math.min(a, x) : Math.max(a, x); }, y > 0 ? Infinity : -Infinity); if ((b.c - u) * y > 0) T2.stop = y > 0 ? Math.max(T2.stop, u) : Math.min(T2.stop, u); }
      } else if (T2.cikis === 'h2' && T2.n >= 168) return kasaKapat(T2, b.c, '7 gün doldu', b.t);
    }
    return null;
  }
  function kasaR(T2, p) { var g = (p / T2.p - 1) * T2.yon / T2.r; return T2.yari ? (g + 1) / 2 : g; }
  function kasaKapat(T2, p, neden, t) {
    var K = ui.kasa, R = kasaR(T2, p), usdK = kasaParaR(T2, R);
    K.acik = K.acik.filter(function (x) { return x !== T2 && x.id !== T2.id; });
    K.para += usdK;
    K.biten.push({ base: T2.base, yon: T2.yon, kaynak: T2.kaynak, p: T2.p, cp: p, R: R, usd: usdK, t: T2.t, ct: (t || simdi() / 1000) * 1000, neden: neden }); if (K.biten.length > 400) K.biten.shift();
    if (!Array.isArray(K.egri)) K.egri = []; if (!K.egri.length) K.egri.push([T2.t, K.bas]); K.egri.push([simdi(), K.para]); if (K.egri.length > 500) K.egri.splice(1, 1);
    uiKaydet();
    anlat('kasa' + T2.id, 'Kâğıt kasa · ' + T2.base + ' ' + (T2.yon > 0 ? 'AL' : 'SAT') + ' kapandı (' + neden + ') · ' + msR(R) + ' · ' + kasaUsd(usdK) + ' · kasa ' + kasaUsd(K.para).replace('+', ''), usdK > 0 ? T.mint : T.amber, 1);
    return R;
  }
  function kasaUsd(x) { var a = Math.abs(x); return (x < 0 ? '−' : '+') + '$' + a.toLocaleString('en-US', { maximumFractionDigits: a < 100 ? 2 : 0, minimumFractionDigits: a < 100 ? 2 : 0 }); }
  /** açık kâğıt işlemler: dakikada bir kendi borsasının 1 dk mumlarıyla ilerler (fitiller kaçmaz, sayfa kapalıyken olanlar da işlenir) */
  function kasaTik() {
    var K = ui.kasa; if (!K.acik.length || simdi() - kasaT < 20000) return; kasaT = simdi();
    K.acik.slice().forEach(function (T2) {
      var su = simdi() / 1000; if (T2.yuk || su < T2.sonT + 64) return;
      T2.yuk = true; var bas = Math.max(T2.sonT + 60, su - 60 * 20000);
      mumlar(T2.pz, 60, bas, Math.floor(su / 60) * 60, 60).then(function (l) { l.forEach(function (b) { if (b.t + 60 <= su - 2 && ui.kasa.acik.indexOf(T2) >= 0) kasaMum(T2, b); }); }, function () { /* */ }).then(function () { delete T2.yuk; uiKaydet(); });
    });
  }
  function kasaOzet() {
    var K = ui.kasa, B = K.biten, k = B.filter(function (x) { return x.usd > 0; }).length, R = B.reduce(function (a, x) { return a + x.R; }, 0), acik = 0, tepe = K.bas, dd = 0, para = K.bas;
    K.acik.forEach(function (T2) { var p = msFiyat(T2.base); if (T2.pz === SEM.pazar && anaFiyat.p > 0) p = anaFiyat.p; if (!(p > 0)) p = T2.son; acik += kasaParaR(T2, kasaR(T2, p)); });
    (K.egri || []).forEach(function (x) { para = x[1]; if (para > tepe) tepe = para; dd = Math.max(dd, 1 - para / tepe); });
    return { para: K.para, acikUsd: acik, toplam: K.para + acik, getiri: (K.para + acik) / K.bas - 1, n: B.length, kaz: B.length ? k / B.length : 0, R: B.length ? R / B.length : 0, dd: dd };
  }
  function kasaEgri() {
    var E = (ui.kasa.egri || []).slice(-120); if (E.length < 2) return '';
    var mn = Infinity, mx = -Infinity; E.forEach(function (x) { mn = Math.min(mn, x[1]); mx = Math.max(mx, x[1]); }); mn = Math.min(mn, ui.kasa.bas); mx = Math.max(mx, ui.kasa.bas);
    var X = function (i) { return (i / (E.length - 1) * 320).toFixed(1); }, Y = function (v) { return (56 - (v - mn) / ((mx - mn) || 1) * 50).toFixed(1); }, p = E.map(function (x, i) { return (i ? 'L' : 'M') + X(i) + ' ' + Y(x[1]); }).join('');
    return '<svg class="ks-egri" viewBox="0 0 320 60" preserveAspectRatio="none"><path d="M0 ' + Y(ui.kasa.bas) + 'H320" class="b"/><path d="' + p + '" class="' + (E[E.length - 1][1] >= ui.kasa.bas ? 'i' : 'd') + '"/></svg>';
  }

  /* ---------- görünüm ---------- */
  var msSekme = 'radar';
  function msGun(t) { var d = new Date(t * 1000), b = new Date(simdi()); return (d.getDate() === b.getDate() && d.getMonth() === b.getMonth() ? '' : ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ') + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  /** sonraki saat kapanışına kalan, dakika (saniyelik olsa panel her saniye baştan çizilir ve tıklama kaçabilir) */
  function msKalan() { var s = 3600 - Math.floor(simdi() / 1000) % 3600; return Math.max(1, Math.ceil(s / 60)) + ' dk'; }
  function masaHtml() {
    var dugme = function (ms, ad, ac, ip) { return '<button data-ms="' + ms + '" class="' + (ac ? 'ac' : '') + '"' + (ip ? ' title="' + kac(ip) + '"' : '') + '>' + ad + '</button>'; };
    var acikS = msSinyal.filter(function (S) { return S.acik; }), h = '<div class="ms">';
    h += '<div class="ms-ust">' + dugme('tara', 'Tarama ' + (ui.masa.tara ? 'açık' : 'kapalı'), ui.masa.tara) + dugme('bil', 'Zil ' + (ui.masa.bil ? 'açık' : 'kapalı'), ui.masa.bil) + dugme('dene', 'Zili dene', false, 'Uyarının nasıl geleceğini gör ve duy') + '</div>';
    var eski = msSekme === 'sinyal' || msSekme === 'pusu' || msSekme === 'kural', R = tmHepsi(), nT = R.filter(function (r) { return r.durum === 'takip'; }).length, n2 = R.filter(function (r) { return r.durum === 'x2'; }).length, nS = R.filter(function (r) { return r.durum === 'stop'; }).length;
    if (msSekme === 'rsin' || msSekme === 'karne') msSekme = 'takip';
    h += ui.masa.tara ? rdDurumHtml() : '<div class="ms-pusu"><span class="rd"><i></i></span><div><b>DURDU</b><em>Tarama kapalı: radar ve eski stratejiler bakmıyor</em></div><u>' + msKalan() + '<s>sonraki saat</s></u></div>';
    h += '<button class="ms-merkez" data-ms="merkez" title="Sinyal defteri, grafikler ve karne: tam ekran">' + TM_LOGO + '<span><b>Tarama Merkezi</b><em>' + (R.length ? nT + ' takipte · ×2 ' + n2 + ' · −%30 ' + nS : 'sinyal defteri, grafikler, karne') + '</em></span><u>Aç ›</u></button>';
    h += '<div class="ms-sek">' + [['radar', 'Radar'], ['takip', 'Takip' + (nT ? ' ' + nT : '')], ['kasa', 'Kasa']].map(function (x) { return '<button data-sek="' + x[0] + '" class="' + (msSekme === x[0] || (x[0] === 'kasa' && eski) ? 'ac' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (msSekme === 'radar') h += '<div class="ms-tar">' + [['pro', 'Uyanan Alpha PRO', 'dipte, koşmadan önce'], ['v2', 'Ateşleme v2', 'hacim uyanınca']].map(function (x) { return '<button data-tar="' + x[0] + '" class="' + (ui.masa.tar === x[0] ? 'ac' : '') + '"><b>' + x[1] + '</b><em>' + x[2] + '</em></button>'; }).join('') + '</div>' + (ui.masa.tar === 'pro' ? prListeHtml() : rdRadarHtml());
    else if (msSekme === 'takip') h += tmMiniHtml(R) + '<button class="ms-merkez alt" data-ms="merkez">' + TM_LOGO + '<span><b>Hepsini Tarama Merkezi’nde aç</b><em>grafik, neden bulundu, hikâye ve mühürlü karne</em></span><u>›</u></button>';
    else {
      if (msSekme === 'kasa') h += kasaHtml();
      // eski üç strateji (sıkışma, toplama, dağıtım) silinmedi: Kasa sekmesinin altında durur
      h += '<div class="ms-eski"><em>ESKİ STRATEJİLER</em>' + [['sinyal', 'Sinyaller' + (acikS.length ? ' ' + acikS.length : '')], ['pusu', 'Pusu ' + msPusu.length], ['kural', 'Kurallar']].map(function (x) { return '<button data-sek="' + x[0] + '" class="' + (msSekme === x[0] ? 'ac' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
      if (eski) h += '<div class="ms-pusu' + (msPusu.length ? ' var' : '') + '"><span class="rd"><i></i></span><div><b>' + (ui.masa.tara ? (msSay.hazir ? 'PUSUDA' : 'HAZIRLANIYOR') : 'DURDU') + '</b><em>' + msSay.gozlem + ' coin gözleniyor · ' + msSay.tarama + ' coin taranıyor' + (msSay.hazir && ui.masa.tara ? '' : ' (geçmiş iniyor)') + '</em></div><u>' + msKalan() + '<s>sonraki tetik</s></u></div>';
      if (msSekme === 'sinyal') h += msSinyalHtml(acikS); else if (msSekme === 'pusu') h += msPusuHtml(); else if (msSekme === 'kural') h += msKuralHtml();
    }
    return h + '</div>';
  }
  function msSinyalHtml(A) {
    var h = '', B = msSinyal.filter(function (S) { return !S.acik; });
    if (!A.length) h += '<div class="ac">Açık sinyal yok. Pusu her saat kapanışında bütün piyasaya bakar; koşullar dolunca zil çalar ve kart ekranda kalır.</div>';
    A.slice().reverse().slice(0, 14).forEach(function (S) {
      var p = msFiyat(S.base), R = p > 0 ? trR(S, p) : NaN, st = trStrateji(S.s), kasada = ui.kasa.acik.some(function (x) { return x.sid === S.id; });
      h += '<div class="sk ' + (S.yon > 0 ? 'al' : 'sat') + '"><button class="sg" data-pz="' + kac(S.pz) + '" title="Grafiğe git"><b>' + kac(S.base) + '</b><i>' + (S.yon > 0 ? 'AL' : 'SAT') + (S.yildiz ? ' ★' : '') + '</i><span>' + kac(st.ad) + '</span><em>' + msGun(S.t + 3600) + '</em></button><div class="sv"><span>giriş <b>' + masaPx(S.p) + '</b></span><span>stop <b>' + masaPx(S.stop) + '</b></span><span>hedef <b>' + masaPx(S.p * (1 + S.yon * 2 * S.r)) + '</b></span><span class="r" style="color:' + (R >= 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + (isFinite(R) ? msR(R) : '-') + '</span></div><div class="sb"><span>hacim ' + S.kat.toFixed(1) + '× · saat akışı ' + trYuz(S.akis) + (isFinite(S.akis72) ? ' · 72s ' + trYuz(S.akis72, 1) : '') + '</span><button data-kasa="' + kac(S.id) + '"' + (kasada ? ' class="ac" disabled' : '') + '>' + (kasada ? 'kasada' : 'Kâğıt kasaya al') + '</button></div></div>';
    });
    if (B.length) h += '<h4>BİTENLER</h4><div class="hl">' + B.slice(-12).reverse().map(function (S) { return '<div class="h"><span class="hz">' + msGun(S.ct) + '</span><span class="hb">' + kac(S.base) + ' ' + (S.yon > 0 ? 'al' : 'sat') + ' · ' + kac(trStrateji(S.s) ? trStrateji(S.s).ad : S.s) + (S.canli ? '' : ' <i>geçmiş</i>') + '</span><span class="hk" style="color:' + (S.R > 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + msR(S.R) + '</span></div>'; }).join('') + '</div>';
    return h;
  }
  function msPusuHtml() {
    var h = '';
    if (!msPusu.length) h += '<div class="ac">Şu an kurulmaya yakın coin yok.</div>';
    msPusu.slice(0, 10).forEach(function (c) {
      var y = c.yakin, st = trStrateji(y.s);
      h += '<div class="pk"><button class="sg" data-pz="' + kac(c.son.pz) + '"><b>' + kac(c.base) + '</b><i class="' + (y.yon > 0 ? 'al' : 'sat') + '">' + (y.yon > 0 ? 'AL' : 'SAT') + '</i><span>' + kac(st.ad) + '</span><em>' + y.tamam + ' / ' + y.n + '</em></button><div class="pc2">' + y.kosul.map(function (k) { return '<span class="' + (k.ok ? 'ok' : '') + '" title="' + kac(k.ad) + '"><i style="width:' + Math.round(k.o * 100) + '%"></i><em>' + kac(k.ad) + '</em></span>'; }).join('') + '</div></div>';
    });
    var at = msAday.slice(-8).reverse();
    if (at.length) h += '<h4>AZ ÖNCE ATEŞLEYENLER</h4><div class="hl">' + at.map(function (a) { return '<button class="h" data-pz="' + kac((msCoin[a.base] || {}).pz || '') + '"><span class="hz">' + saat(a.t).slice(0, 5) + '</span><span class="hb">' + kac(a.base) + ' · ' + kac(a.neden) + ' · hız ' + a.hk.toFixed(1) + '×</span><span class="hk" style="color:' + (a.d5 >= 0 ? 'var(--l-b)' : 'var(--l-r)') + '">' + (a.d5 >= 0 ? '+' : '−') + '%' + Math.abs((Math.exp(a.d5) - 1) * 100).toFixed(1) + '</span></button>'; }).join('') + '</div>';
    return h + '<div class="ac">Gözlemci, coinin hacim hızı, fiyat ivmesi, gün ucu ve açık pozisyonundan beslenir; eşiği aşan "ateşler" ve öne alınır. Sinyal yalnız saat kapanınca, bütün koşullar doluysa verilir.</div>';
  }
  function kasaHtml() {
    var K = ui.kasa, o = kasaOzet(), h = '<div class="ks"><div class="ks-u"><div><em>KÂĞIT KASA</em><b>$' + o.toplam.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + '</b></div><div class="kg" style="color:' + (o.getiri >= 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + (o.getiri >= 0 ? '+' : '−') + '%' + Math.abs(o.getiri * 100).toFixed(2) + '</div></div>' + kasaEgri();
    h += '<div class="ks-s"><span><em>başlangıç</em>$' + K.bas + '</span><span><em>biten</em>' + o.n + '</span><span><em>kazanan</em>' + (o.n ? '%' + (o.kaz * 100).toFixed(0) : '-') + '</span><span><em>ort.</em>' + (o.n ? msR(o.R) : '-') + '</span><span><em>en derin düşüş</em>%' + (o.dd * 100).toFixed(1) + '</span></div></div>';
    h += '<div class="ms-ust"><button data-ms="kekle">+ İşlem ekle</button><button data-ms="kayar">Kasa ayarı</button><button data-ms="oto" class="' + (K.oto ? 'ac' : '') + '" title="Yeni sinyaller kendiliğinden kâğıt kasaya girsin">Sinyalleri al: ' + (K.oto ? 'açık' : 'kapalı') + '</button></div>';
    if (K.acik.length) h += '<h4>AÇIK · ' + K.acik.length + '</h4>';
    K.acik.slice().reverse().forEach(function (T2) {
      var p = T2.pz === SEM.pazar && anaFiyat.p > 0 ? anaFiyat.p : msFiyat(T2.base); if (!(p > 0)) p = T2.son; var R = kasaR(T2, p), u = kasaParaR(T2, R);
      h += '<div class="sk ' + (T2.yon > 0 ? 'al' : 'sat') + '"><button class="sg" data-pz="' + kac(T2.pz) + '"><b>' + kac(T2.base) + '</b><i>' + (T2.yon > 0 ? 'AL' : 'SAT') + '</i><span>' + kac(T2.kaynak) + '</span><em style="color:' + (u >= 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + kasaUsd(u) + '</em></button><div class="sv"><span>giriş <b>' + masaPx(T2.p) + '</b></span><span>stop <b>' + masaPx(T2.stop) + '</b></span><span>' + (T2.hedef ? 'hedef <b>' + masaPx(T2.hedef) + '</b>' : T2.yari ? 'yarısı cepte' : 'büyüklük <b>$' + usd(T2.buyukluk) + '</b>') + '</span><span class="r">' + msR(R) + '</span></div><div class="sb"><span>şimdi ' + masaPx(p) + '</span><button data-kap="' + kac(T2.id) + '">Kapat</button></div></div>';
    });
    if (K.biten.length) h += '<h4>BİTENLER</h4><div class="hl">' + K.biten.slice(-14).reverse().map(function (x) { return '<div class="h"><span class="hz">' + msGun(x.ct / 1000) + '</span><span class="hb">' + kac(x.base) + ' ' + (x.yon > 0 ? 'al' : 'sat') + ' · ' + kac(x.kaynak) + ' · ' + kac(x.neden) + '</span><span class="hk" style="color:' + (x.usd > 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + kasaUsd(x.usd) + '</span></div>'; }).join('') + '</div>';
    return h + '<div class="ac">Gerçek para ve emir yok. Ücret + kayma (gidiş-dönüş 12 bp) düşülür; işlemler 1 dakikalık mumlarla yürür, stop her zaman önce sayılır.</div>';
  }
  function msKuralHtml() {
    var h = '<div class="ac">Her strateji bağımsızdır ve bütün coinlere aynı kuralla bakar. Rakamlar 513 coinde ücret sonrası ölçümdür (stop 3 ATR, hedef 2R; R = göze alınan risk). Yalnız bugün hâlâ listede olan coinler ölçülebildi; geçmiş sonuç geleceği garanti etmez.</div>';
    TR_STRATEJI.forEach(function (s) {
      var k = MS_KARNE[s.id], ac = msIzin(s.id), kl = k && k.durum === 'kaldi';
      h += '<div class="kr ' + (k ? k.durum : '') + (ac ? '' : ' kap') + '"><div class="k0"><b>' + kac(s.ad) + '</b><i>' + (s.yonler.length > 1 ? 'AL ve SAT' : s.yonler[0] > 0 ? 'AL' : 'SAT') + '</i><u>' + (k ? (k.durum === 'gecti' ? 'sınavı geçti' : k.durum === 'zayif' ? 'zayıf kanıt' : 'sınavda kaldı') : '') + '</u>' + (kl ? '' : '<button data-kural="' + s.id + '" class="' + (ac ? 'ac' : '') + '">' + (ac ? 'açık' : 'kapalı') + '</button>') + '</div><p>' + kac(s.ne) + '</p><div class="k2">' + s.kosul({ c: 1, h2: 1, l2: 1, h3: 1, l3: 1, bu: 1, ba: 1, bant: 1, atr: 1, kat: 1, akis: 0, akis72: 0, en72: 1, b24: 0, bt: 0 }, s.yonler[0]).map(function (x) { return kac(x.ad); }).join(' · ') + '</div>' + (k ? '<div class="k1">' + k.satir.map(function (x) { return '<span><em>' + kac(x[0]) + '</em>' + x[1] + ' işlem · %' + x[2] + ' kazanan · <b>' + msR(x[3]) + '</b></span>'; }).join('') + '</div>' : '') + '</div>';
    });
    h += '<h4>DENENİP ELENENLER</h4><div class="hl">' + TR_KALAN.map(function (x) { return '<div class="h"><span class="hb" style="grid-column:1/-1"><b style="color:var(--l-t)">' + kac(x[0]) + '</b> · ' + kac(x[1]) + '</span></div>'; }).join('') + '</div>';
    return h;
  }
  function kasaAyarPop(anchor) {
    popAc(anchor, function (e) {
      pBas(e, 'KÂĞIT KASA');
      var gir = function (ad, v, fn) { var l = el('label', 'gir'), i = el('input'); l.appendChild(el('span', '', ad)); i.value = v; i.setAttribute('inputmode', 'decimal'); i.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') popKapat(); }); i.addEventListener('input', function () { var n = sayiOku(i.value); if (n > 0) { fn(n); uiKaydet(); dIstek(true); } }); l.appendChild(i); e.appendChild(l); };
      gir('Başlangıç (USDT)', ui.kasa.bas, function (n) { var f = n - ui.kasa.bas; ui.kasa.bas = n; ui.kasa.para += f; if (ui.kasa.egri && ui.kasa.egri.length) ui.kasa.egri = ui.kasa.egri.map(function (x) { return [x[0], x[1] + f]; }); });
      gir('İşlem başı risk %', ui.kasa.risk, function (n) { ui.kasa.risk = clamp(n, 0.05, 20); });
      pCiz(e); var sor = false, b = pDug(e, { ad: 'Kasayı sıfırla (bütün kâğıt işlemler silinir)', im: false, acikKal: true, fn: function () { if (!sor) { sor = true; b.innerHTML = '<span>Emin misin? Bir daha bas: silinir</span>'; return; } ui.kasa = { bas: ui.kasa.bas, para: ui.kasa.bas, risk: ui.kasa.risk, oto: ui.kasa.oto, acik: [], biten: [], egri: [] }; uiKaydet(); popKapat(); dIstek(true); } });
      pNot(e, 'Büyüklük = kasa × risk % ÷ stop mesafesi, en çok kasanın 10 katı. Otomatik alışta aynı anda en çok 8 işlem. Geçmiş benzetimde (8 işlem, %0,5 risk) 2020–22 ×3,9, 2023–24/6 ×2,1, 2024/7–26 ×7,4; en derin düşüş %21–25. %1 riskte düşüş %38–44 olur.');
    });
  }
  function kasaEklePop(anchor) {
    var p0 = dFiyat() || sonFiyatAl(), o = { yon: 1, p: p0 > 0 ? adimYuvarla(p0) : NaN, stop: NaN, hedef: NaN, buy: NaN };
    popAc(anchor, function (e, yenile) {
      pBas(e, 'KÂĞIT İŞLEM · ' + SEM.ad + ' (' + borsaAdi(SEM.borsa) + ')');
      pSeg(e, [['1', '▲ AL'], ['-1', '▼ SAT']], String(o.yon), function (v) { o.yon = +v; yenile(); });
      var not = el('div', 'pn ornek'), yaz = function () { var r = (o.p - o.stop) * o.yon / o.p; not.textContent = !(r > 0) ? 'Stop, girişin ' + (o.yon > 0 ? 'altında' : 'üstünde') + ' olmalı.' : 'Risk ' + trYuz(r, 2) + ' · ' + (o.buy > 0 ? 'büyüklük $' + usd(o.buy) + ', risk $' + (o.buy * r).toFixed(2) : 'büyüklük $' + usd(Math.min(ui.kasa.para * 10, ui.kasa.para * ui.kasa.risk / 100 / r)) + ' (kasanın %' + ui.kasa.risk + '\'i riskte)') + (o.hedef > 0 ? ' · ödül/risk ' + ((o.hedef / o.p - 1) * o.yon / r).toFixed(2) : ''); };
      [['p', 'Giriş fiyatı'], ['stop', 'Stop fiyatı'], ['hedef', 'Hedef (isteğe bağlı)'], ['buy', 'Büyüklük $ (boş = riskten)']].forEach(function (z) { var l = el('label', 'gir'), i = el('input'); l.appendChild(el('span', '', z[1])); i.value = isFinite(o[z[0]]) ? o[z[0]] : ''; i.setAttribute('inputmode', 'decimal'); i.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); }); i.addEventListener('input', function () { o[z[0]] = sayiOku(i.value); yaz(); }); l.appendChild(i); e.appendChild(l); });
      e.appendChild(not); yaz(); pCiz(e);
      pDug(e, { ad: 'Kâğıt işlemi aç', im: false, acikKal: true, fn: function () { var t = kasaEkle({ base: SEM.base, pz: SEM.pazar, yon: o.yon, p: o.p, stop: o.stop, hedef: o.hedef, buyukluk: o.buy > 0 ? o.buy : 0 }); if (t) { popKapat(); msSekme = 'kasa'; dIstek(true); } else yaz(); } });
    });
  }
  function masaTikla(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-ms],[data-pz],[data-sek],[data-kasa],[data-kap],[data-kural],[data-tar],[data-tmac]') : null; if (!b) return;
    if (b.getAttribute('data-tar')) { ui.masa.tar = b.getAttribute('data-tar'); uiKaydet(); }
    var al = function (k) { return b.getAttribute('data-' + k); }, m = al('ms');
    if (al('pz')) msGit(al('pz'));
    if (al('tmac')) tmAc(al('tmac')); if (m === 'merkez') tmAc();
    if (al('sek')) msSekme = al('sek');
    if (al('kasa')) { var S = msSinyal.filter(function (x) { return x.id === al('kasa'); })[0]; if (S) { var T2 = kasaAl(S); if (T2 && simdi() / 1000 - S.t > 5400) { var p = msFiyat(S.base); if (p > 0) kasaGec(T2, p); } } }
    if (al('kap')) { var T3 = ui.kasa.acik.filter(function (x) { return x.id === al('kap'); })[0]; if (T3) { var p3 = T3.pz === SEM.pazar && anaFiyat.p > 0 ? anaFiyat.p : msFiyat(T3.base); kasaKapat(T3, p3 > 0 ? p3 : T3.son, 'elle'); } }
    if (al('kural')) { ui.masa.kapali[al('kural')] = !ui.masa.kapali[al('kural')]; uiKaydet(); }
    if (m === 'tara') { ui.masa.tara = !ui.masa.tara; uiKaydet(); } if (m === 'bil') { ui.masa.bil = !ui.masa.bil; uiKaydet(); if (ui.masa.bil) { try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* */ } } }
    if (m === 'dene') { zilSon = 0; uyariVer({ anahtar: 'dene' + simdi(), baslik: 'DENEME · SİNYAL BÖYLE GELİR', metin: 'Kart, sen kapatana kadar ekranda kalır.', renk: T.vurgu, onem: 2 }); }
    if (m === 'oto') { ui.kasa.oto = !ui.kasa.oto; uiKaydet(); }
    if (m === 'kekle') kasaEklePop(b); if (m === 'kayar') kasaAyarPop(b);
    if (dB.masa) { dB.masa.htmlT = 0; dB.masa.sonHtml = ''; } dIstek(true);
  }
  /** gecikmeli alınan sinyal: giriş şimdiki fiyattan, stop aynı (risk yeniden hesaplanır); stopun ötesindeyse alınmaz */
  function kasaGec(T2, p) { var r = (p - T2.stop) * T2.yon / p; if (!(r > 0.0005)) { ui.kasa.acik = ui.kasa.acik.filter(function (x) { return x !== T2; }); uiKaydet(); return; } T2.p = p; T2.r = r; T2.buyukluk = Math.min(T2.riskUsd / r, ui.kasa.para * 10); T2.riskUsd = T2.buyukluk * r; if (T2.hedef && (T2.hedef - p) * T2.yon <= 0) T2.hedef = 0; uiKaydet(); }
