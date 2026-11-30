  /* =========================== PATLAMA RADARI: veri, sinyaller, görünüm =========================== */
  // Binance'teki Alpha etiketli ya da genç (≤ 320 gün) USDT vadelilerinin 1 saatlik mumları (işlem sayısı ve alıcı hacmiyle),
  // yaklaşık 100 gün geriye. Mumlar tarayıcıda saklanır (IndexedDB 'lie-radar'); sonraki açılışta yalnız eksik saatler iner.
  // Her saat kapanışında: piyasa ısısı sayılır, evrendeki kontratların fonlaması tazelenir, dondurulmuş formülle puanlanır.
  // Sinyal: P2 / P3 / P4 sınıfına giren kontrat (sınıf başına, aynı kontratta 72 saat soğuma; sınavdaki kural). Emir yok.
  var RD_GERI = 2450, RD_GENC = 320, RD_AGIRLIK = 1500, RD_SOG = 72 * 3600, RD_SINIF = ['P4', 'P3', 'P2'];
  var RD_SABIT = /^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|EUR|XUSD|USD1|RLUSD|USDE)USDT$/;
  var rd = { liste: null, listeT: 0, listeYuk: false, coin: {}, btc: null, btcT: 0, btcYuk: false, hesapKap: 0, fonBek: 0, durum: 'bekliyor', hata: '', liste15: [], evrenN: 0, agirlik: 0, agDak: 0, bekle: 0, fon: {}, fonT: {}, db: null, dbDurum: 0, islenen: 0, acilis: 0, kapBas: 0 };
  var rdSin = [];
  try { var rdK = W.localStorage && W.localStorage.getItem('lie.radar'); if (rdK) { var rdO = JSON.parse(rdK) || {}; rdSin = Array.isArray(rdO.s) ? rdO.s : []; rd.islenen = +rdO.i || 0; } } catch (e) { rdSin = []; }
  function rdKaydet() { try { W.localStorage.setItem('lie.radar', JSON.stringify({ s: rdSin.slice(-300), i: rd.islenen })); } catch (e) { /* */ } }
  /** son kapanan saatin bitişi (sn) */
  function rdKapT() { return Math.floor((simdi() - 5000) / 3600000) * 3600; }

  /* ---------- ağ: Binance dakikalık ağırlık sınırının altında kalınır (bütün sayfa için 2400; radar en çok 900 kullanır) ---------- */
  function rdAl(yol, agirlik) {
    return agSira('fapi.binance.com', 1, function () {
      var dk = Math.floor(simdi() / 60000); if (dk !== rd.agDak) { rd.agDak = dk; rd.agirlik = 0; }
      if (simdi() < rd.bekle || rd.agirlik + agirlik > RD_AGIRLIK) return Promise.reject(new Error('bekle'));
      rd.agirlik += agirlik;
      return fetch('https://fapi.binance.com' + yol).then(function (r) {
        if (r.status === 429 || r.status === 418) { rd.bekle = simdi() + (r.status === 418 ? 300000 : 65000); rd.hata = 'Binance istek sınırı: kısa bir bekleme'; throw new Error('sınır'); }
        return r.json();
      });
    });
  }
  /* ---------- tarayıcı deposu ---------- */
  function rdDbAc() {
    if (rd.dbDurum) return; rd.dbDurum = 1;
    var idb = typeof indexedDB !== 'undefined' ? indexedDB : null; if (!idb) { rd.dbDurum = 3; return; }
    try {
      var q = idb.open('lie-radar', 1);
      q.onupgradeneeded = function () { try { q.result.createObjectStore('mum'); } catch (e) { /* */ } };
      q.onerror = function () { rd.dbDurum = 3; };
      q.onsuccess = function () {
        rd.db = q.result; var tx, st, c;
        try { tx = rd.db.transaction('mum', 'readonly'); st = tx.objectStore('mum'); c = st.openCursor(); } catch (e) { rd.dbDurum = 3; return; }
        var gelen = {};
        c.onsuccess = function () { var k = c.result; if (k) { gelen[k.key] = k.value; k.continue(); } };
        tx.oncomplete = function () { rd.onbellek = gelen; rd.dbDurum = 2; for (var s in rd.coin) rdOnbellektenAl(rd.coin[s]); };
        tx.onerror = function () { rd.dbDurum = 3; };
      };
    } catch (e) { rd.dbDurum = 3; }
  }
  function rdOnbellektenAl(C) {
    var F = rd.onbellek && rd.onbellek[C.s]; if (!F || C.ham.length || !(F.length >= 8)) return;
    for (var i = 0; i + 7 < F.length; i += 8) C.ham.push([F[i], F[i + 1], F[i + 2], F[i + 3], F[i + 4], F[i + 5], F[i + 6], F[i + 7]]);
    C.D = null;
  }
  function rdDbYaz(C) {
    if (!rd.db) return;
    try { var F = new Float64Array(C.ham.length * 8); C.ham.forEach(function (r, i) { for (var q = 0; q < 8; q++) F[i * 8 + q] = r[q]; }); rd.db.transaction('mum', 'readwrite').objectStore('mum').put(F, C.s); } catch (e) { /* */ }
  }
  /* ---------- liste, BTC, mumlar ---------- */
  function rdListe() {
    if (rd.listeYuk || (rd.liste && simdi() - rd.listeT < 3600000)) return; rd.listeYuk = true;
    rdAl('/fapi/v1/exchangeInfo', 1).then(function (j) {
      var su = simdi() / 1000, L = [];
      (j.symbols || []).forEach(function (x) {
        if (x.contractType !== 'PERPETUAL' || x.quoteAsset !== 'USDT' || x.status !== 'TRADING' || (x.underlyingType && x.underlyingType !== 'COIN') || RD_SABIT.test(x.symbol)) return;
        var et = x.underlyingSubType || [], bas = Math.floor(x.onboardDate / 1000), alpha = et.indexOf('Alpha') >= 0;
        // bütün vadeliler indirilir (PRO bütün piyasayı ister); Ateşleme radarı yalnız h = Alpha ya da genç olanlarla hesaplanır
        L.push({ s: x.symbol, base: coinAdi(x.baseAsset), bas: bas, alpha: alpha ? 1 : 0, meme: et.indexOf('Meme') >= 0 ? 1 : 0, etiket: et.slice(), h: alpha || (su - bas) / 86400 < RD_GENC });
      });
      if (!L.length) throw new Error('liste boş');
      rd.liste = L; rd.listeT = simdi(); rd.listeYuk = false; rd.hata = '';
      L.forEach(function (m) { var C = rd.coin[m.s]; if (!C) { C = rd.coin[m.s] = { s: m.s, ham: [], D: null, yuk: false, dene: 0, tamT: 0 }; rdOnbellektenAl(C); } C.meta = m; C.base = m.base; C.pz = 'BINANCE_FUTURES:' + m.s.toLowerCase(); });
    }).catch(function (e) { rd.listeYuk = false; if (e && e.message !== 'bekle') rd.hata = 'Binance listesi alınamadı'; rd.listeT = rd.liste ? rd.listeT : 0; rd.listeDene = simdi() + 15000; });
  }
  function rdBtc() {
    var kap = rdKapT(); if (rd.btcYuk || rd.btcT >= kap) return; rd.btcYuk = true;
    rdAl('/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=60', 1).then(function (j) {
      var y = rdMumAyr(j), M = new Map(); for (var i = 24; i < y.length; i++) M.set(y[i][0], y[i][4] / y[i - 24][4] - 1);
      rd.btc = M; rd.btcYuk = false; if (y.length && y[y.length - 1][0] + 3600 >= kap) rd.btcT = kap;
    }, function () { rd.btcYuk = false; });
  }
  function rdMumAyr(j) { var su = simdi(); return (Array.isArray(j) ? j : []).filter(function (x) { return x[6] < su; }).map(function (x) { return [x[0] / 1000, +x[1], +x[2], +x[3], +x[4], +x[7], +x[8], +x[10]]; }); }
  function rdIndir(C, kap) {
    var son = C.ham.length ? C.ham[C.ham.length - 1][0] : 0, bas = son ? son + 3600 : Math.max(C.meta.bas - 3600, kap - RD_GERI * 3600);
    if (bas > kap - 3600) { C.tamT = kap; return; }
    var n = Math.min(1000, Math.round((kap - bas) / 3600) + 1), w = n < 100 ? 1 : n < 500 ? 2 : 5;
    C.yuk = true;
    rdAl('/fapi/v1/klines?symbol=' + C.s + '&interval=1h&startTime=' + bas * 1000 + '&limit=' + n, w).then(function (j) {
      var y = rdMumAyr(j).filter(function (r) { return r[0] > son && r[0] + 3600 <= kap; });
      y.forEach(function (r) { C.ham.push(r); }); if (C.ham.length > RD_GERI + 150) C.ham.splice(0, C.ham.length - RD_GERI - 150);
      if (y.length) { C.D = null; C.kirli = true; }
      C.yuk = false; if (!y.length || y[y.length - 1][0] + 3600 >= kap || y.length < n - 1) C.tamT = kap;
    }, function (e) { C.yuk = false; C.dene = simdi() + (e && e.message === 'bekle' ? 1500 : 20000); });
  }
  function rdD(C) {
    if (C.D) return C.D; var n = C.ham.length, D = { say: n }; ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a'].forEach(function (k, q) { var x = new Float64Array(n); for (var i = 0; i < n; i++) x[i] = C.ham[i][q]; D[k] = x; });
    C.D = D; return D;
  }
  function rdFonAl(s, kap) {
    if (rd.fonT[s] >= kap || rd.fonT[s] === -1) return; rd.fonT[s] = -1; rd.fonBek++;
    rdAl('/fapi/v1/fundingRate?symbol=' + s + '&startTime=' + (kap - 16 * 86400) * 1000 + '&limit=1000', 1).then(function (j) {
      rd.fon[s] = (Array.isArray(j) ? j : []).map(function (x) { return [Math.floor(x.fundingTime / 1000), +x.fundingRate]; }).sort(function (a, b) { return a[0] - b[0]; });
      rd.fonT[s] = kap; rd.fonBek--;
    }, function () { rd.fonT[s] = 0; rd.fonBek--; });
  }

  /* ---------- saat başı hesap ---------- */
  function rdTik() {
    if (!rd.acilis) rd.acilis = simdi();
    rdDbAc(); if (rd.dbDurum === 1) return; // depo okunurken bekle
    if (simdi() >= (rd.listeDene || 0)) rdListe(); rdBtc();
    if (!rd.liste) { rd.durum = 'liste'; return; }
    var kap = rdKapT(), eksik = 0, C;
    if (kap !== rd.kapBas) { rd.kapBas = kap; rd.kapIlk = simdi(); }
    for (var s in rd.coin) { C = rd.coin[s]; if (!C.meta || C.tamT >= kap) continue; eksik++; if (!C.yuk && simdi() >= C.dene) rdIndir(C, kap); }
    rd.eksik = eksik;
    var gecikti = simdi() - rd.kapIlk > 6 * 60000; // 6 dakikada inmeyen birkaç kontrat beklenmez
    if (!rd.btc || rd.btcT < kap && !gecikti || (eksik && !gecikti)) { rd.durum = rd.hesapKap ? 'hazir' : 'iniyor'; return; }
    if (rd.hesapKap < kap) rdHesap(kap, gecikti);
    if (rd.hesapKap >= kap && pr.hesapKap < kap) proHesap(kap, gecikti); // PRO, Ateşleme bittikten sonra (fonlama sırası çakışmasın)
  }
  function rdHesap(kap, gecikti) {
    // 1) ısı (fonlamasız, ısısız geçiş) ve fonlaması gereken evren kontratları — saat başına bir kez
    var Q = rd.asama;
    if (!Q || Q.kap !== kap) {
      Q = rd.asama = { kap: kap, say: new Map(), A: [], ilk: Math.max(kap - 3600 - 7 * 86400, rd.islenen ? rd.islenen + 3600 : 0) };
      for (var s in rd.coin) {
        var C0 = rd.coin[s]; if (!C0.meta || !C0.meta.h || C0.ham.length < 960) continue;
        var D0 = rdD(C0), X0 = rdHesapla(D0, C0.meta, rd.btc, null, null, D0.say - 1000); rdIsiEkle(Q.say, X0);
        if (X0.some(function (x) { return x.t >= Math.min(Q.ilk, kap - 3600) && rdEvren(x); })) rdFonAl(s, kap);
        Q.A.push(C0);
      }
    }
    if (rd.fonBek > 0 && !gecikti) { rd.durum = 'fon'; return; }
    var say = Q.say, A = Q.A, ilk = Q.ilk, isi = { say: say, oran: rdIsiOran(say) }, son = 0, L15 = [], yeni = [];
    // 2) puan ve sinyaller (mühürlü sınavdaki kural: sınıf başına aynı kontratta 72 saat soğuma)
    A.forEach(function (C) {
      var D = rdD(C), X = rdHesapla(D, C.meta, rd.btc, isi, rd.fon[C.s] || null, D.say - 200), z = X[X.length - 1];
      if (D.say) son = Math.max(son, D.t[D.say - 1]);
      X.forEach(function (x) {
        if (x.t < ilk || !rdEvren(x)) return;
        var p = rdPuan(x);
        RD_SINIF.forEach(function (k) {
          if (p < RD_MODEL.esik1[{ P4: '0.995', P3: '0.99', P2: '0.95' }[k]]) return;
          var once = rdSin.filter(function (S) { return S.s === C.s && S.k === k; }).reduce(function (m, S) { return Math.max(m, S.t); }, -Infinity);
          if (x.t - once < RD_SOG) return;
          var S = { id: C.s + k + x.t, s: C.s, base: C.base, pz: C.pz, k: k, t: x.t, c: x.c, p: +p.toFixed(4), r24: x.r24, vk3: x.vk3, alpha: x.alpha, canli: simdi() / 1000 - (x.t + 3600) < 4200 };
          rdSin.push(S); yeni.push(S);
        });
      });
      if (z && z.t + 3600 >= kap && rdEvren(z)) { var pz2 = rdPuan(z); L15.push({ s: C.s, base: C.base, pz: C.pz, p: pz2, k: rdSinif(pz2), c: z.c, r3: z.r3, r24: z.r24, vk3: z.vk3, alpha: z.alpha, yas: z.yas }); }
      if (C.kirli) { rdDbYaz(C); C.kirli = false; }
    });
    rdSin.sort(function (a, b) { return a.t - b.t; }); if (rdSin.length > 300) rdSin.splice(0, rdSin.length - 300);
    // 3) açık sinyallerin gidişatı
    rdSin.forEach(function (S) { if (S.bitti) return; var C = rd.coin[S.s]; if (!C || !C.ham.length) { if (simdi() / 1000 - S.t > 9 * 86400) { S.bitti = true; S.veriYok = true; } return; } var D = rdD(C), i = rdBul(D.t, S.t); if (i < 0) return; S.g = rdSonuc(D, i); if (S.g.bitti) S.bitti = true; });
    rd.islenen = Math.max(rd.islenen, son); rd.hesapKap = kap; rd.isiN = say.size; rd.evrenN = L15.length;
    rd.liste15 = L15.sort(function (a, b) { return b.p - a.p; }).slice(0, 15); rd.durum = 'hazir'; rd.hata = '';
    rdKaydet();
    yeni.filter(function (S) { return S.canli; }).forEach(rdDuyur);
  }
  function rdBul(t, x) { var a = 0, b = t.length - 1; while (a <= b) { var m = (a + b) >> 1; if (t[m] === x) return m; if (t[m] < x) a = m + 1; else b = m - 1; } return -1; }
  function rdDuyur(S) {
    var metin = 'Patlama puanı ' + S.k + ' · giriş ' + masaPx(S.c) + ' · son 24 saat ' + rdYuz(S.r24) + ' · hacim ' + S.vk3.toFixed(1) + '× · al-sat önerisi değil';
    anlat('rd' + S.id, 'Radar · ' + S.base + ' ' + S.k + ' · ' + metin, T.violet || T.vurgu, 1);
    if (ui.masa.bil) uyariVer({ anahtar: 'rd' + S.id, baslik: S.base + ' · PATLAMA RADARI ' + S.k, metin: metin, renk: T.violet || T.vurgu, onem: S.k === 'P2' ? 1 : 2, tikla: function () { msGit(S.pz); } });
  }
  function rdYuz(x, d) { return isFinite(x) ? (x >= 0 ? '+' : '−') + '%' + Math.abs(x * 100).toFixed(d === undefined ? (Math.abs(x) >= 1 ? 0 : 1) : d) : '-'; }

  /* ---------- görünüm ---------- */
  function rdDurumHtml() {
    var N = rd.liste ? rd.liste.length : 0, hazir = N - (rd.eksik || 0), yazi, alt;
    if (!rd.hesapKap) { yazi = 'RADAR HAZIRLANIYOR'; alt = rd.liste ? hazir + ' / ' + N + ' coinin geçmişi indi (ilk açılışta 2–3 dakika)' : 'Binance listesi alınıyor'; }
    else { yazi = 'TARAMA ÇALIŞIYOR'; alt = N + ' vadeli izleniyor · Ateşleme evreni ' + rd.evrenN + ' · PRO ' + (pr.hesapKap >= rd.hesapKap ? 'dipte ' + pr.dipteN : 'hesaplanıyor ' + (pr.asama ? Math.min(pr.asama.sira, pr.asama.K.length) + '/' + pr.asama.K.length : '')); }
    if (rd.hata) alt = rd.hata;
    return '<div class="ms-pusu' + (rd.hesapKap ? ' var' : '') + '"><span class="rd"><i></i></span><div><b>' + yazi + '</b><em>' + kac(alt) + '</em></div><u>' + msKalan() + '<s>sonraki saat</s></u></div>';
  }
  function rdRadarHtml() {
    var h = '', L = rd.liste15, e = RD_MODEL.esik1, alt = e['0.5'], ust = e['0.995'];
    if (!rd.hesapKap) return h + '<div class="ac">Radar her saat kapanışında Binance\'teki Alpha etiketli ve genç vadelilere dondurulmuş patlama formülüyle bakar. İlk hesap, geçmiş indikten sonra yapılır.</div>';
    if (!L.length) h += '<div class="ac">Şu an evrende coin yok: son 3 saatte hacmi normalin 2 katını aşan Alpha ya da genç kontrat bulunmuyor.</div>';
    L.forEach(function (x) {
      var w = Math.max(4, Math.min(100, (x.p - alt) / (ust - alt) * 100)), icinde = x.r24 >= 1;
      h += '<button class="rd-s" data-pz="' + kac(x.pz) + '" title="Grafiğe git"><b>' + kac(x.base) + '</b><i class="pl ' + (x.k ? x.k.toLowerCase() : 'p0') + '">' + (x.k || '·') + '</i><span class="br"><i style="width:' + w.toFixed(0) + '%"></i></span><em class="' + (x.r24 >= 0 ? 'ar' : 'ek') + '">' + rdYuz(x.r24) + '</em>' +
        '<small>hacim ' + x.vk3.toFixed(1) + '× · 3 saat ' + rdYuz(x.r3) + (x.alpha ? ' · Alpha' : '') + (x.yas < 250 ? ' · ' + x.yas.toFixed(0) + ' günlük' : '') + (icinde ? '<u>patlamanın içinde</u>' : '') + '</small></button>';
    });
    return h + '<div class="ac">Çubuk: patlama puanı (P1 üst %20 · P2 üst %5 · P3 üst %1 · P4 üst %0,5). Sağdaki sayı: son 24 saat. Bu liste nereye bakılacağını gösterir, al sinyali değildir.</div>';
  }
  function rdSinyalHtml() {
    var A = rdSin.filter(function (S) { return !S.bitti; }).slice().reverse(), B = rdSin.filter(function (S) { return S.bitti && !S.veriYok; }).slice(-12).reverse(), h = '';
    if (!A.length) h += '<div class="ac">Açık radar sinyali yok. Bir coin P2, P3 ya da P4 sınıfına girince zil çalar ve kart 7 gün boyunca burada izlenir.</div>';
    A.slice(0, 16).forEach(function (S) {
      var g = S.g || {};
      h += '<div class="sk rd-k ' + S.k.toLowerCase() + '"><button class="sg" data-pz="' + kac(S.pz) + '" title="Grafiğe git"><b>' + kac(S.base) + '</b><i class="pl ' + S.k.toLowerCase() + '">' + S.k + '</i><span>' + (S.canli ? 'canlı' : 'sayfa açılmadan önce') + '</span><em>' + msGun(S.t + 3600) + '</em></button>' +
        '<div class="sv"><span>giriş <b>' + masaPx(S.c) + '</b></span><span>şimdi <b>' + rdYuz(g.simdi - 1) + '</b></span><span>tepe <b>' + rdYuz(g.tepe - 1) + '</b></span><span>dip <b>' + rdYuz(g.dip - 1) + '</b></span></div>' +
        '<div class="sb"><span>' + (isFinite(g.saat) ? '7 günün ' + g.saat + '. saati' : 'yeni') + ' · sinyalde 24 saat ' + rdYuz(S.r24) + '</span></div></div>';
    });
    if (B.length) h += '<h4>7 GÜNÜ DOLANLAR</h4><div class="hl">' + B.map(function (S) { var g = S.g || {}, iki = g.y168 >= 2; return '<button class="h" data-pz="' + kac(S.pz) + '"><span class="hz">' + msGun(S.t + 3600) + '</span><span class="hb">' + kac(S.base) + ' ' + S.k + ' · tepe ' + rdYuz(g.y168 - 1) + ' · dip ' + rdYuz(g.dip - 1) + '</span><span class="hk" style="color:' + (iki ? 'var(--l-m)' : 'var(--l-s)') + '">' + (iki ? '×2 oldu' : 'olmadı') + '</span></button>'; }).join('') + '</div>';
    return h + '<div class="ac">Kâğıt üstünde: giriş, sinyal saatinin kapanış fiyatı. Sınavda en yüksek puanlı coinlerin %44\'ünde fiyat önce üçte bir düştü.</div>';
  }
  var RD_SINAV = [['P1 · üst %20', 11.1, 7.6, 1104], ['P2 · üst %5', 19.4, 13.2, 315], ['P3 · üst %1', 29.2, 20.0, 89], ['P4 · üst %0,5', 32.7, 22.4, 55]];
  var RD_MUHUR = Date.parse('2026-11-30T12:00:00Z') / 1000;
  function rdKarneHtml() {
    var h = '<h4>SINAV · FORMÜLÜN HİÇ GÖRMEDİĞİ 6 AY (HAZİRAN–KASIM 2026)</h4><div class="rd-t"><span></span><span>sinyal</span><span>7 günde ×2</span><span>rastgeleye göre</span>';
    RD_SINAV.forEach(function (x) { h += '<b>' + x[0] + '</b><span>' + x[3] + '</span><em>%' + x[1].toFixed(1).replace('.', ',') + '</em><span>' + x[2].toFixed(0) + ' kat</span>'; });
    h += '<b>Rastgele bir saat</b><span>—</span><em>%1,5</em><span>—</span></div>';
    h += '<div class="ac">Patlayacak coini bulmada sınavı geçti. Kâr etmede önceden yazılan ölçüt geçmedi: en üst dilimlerde işlem başına +%8 ile +%12 görüldü, ama örnek küçük ve önceden yazılmamıştı.</div>';
    var S = rdSin.filter(function (x) { return x.t >= RD_MUHUR && x.bitti && !x.veriYok; });
    h += '<h4>BU SAYFANIN KAYDI (30 KASIM 12:00 UTC SONRASI)</h4><div class="rd-t"><span></span><span>sonuçlanan</span><span>7 günde ×2</span><span>D işlemi ort.</span>';
    RD_SINIF.slice().reverse().forEach(function (k) {
      var K = S.filter(function (x) { return x.k === k; }), n = K.length, iki = K.filter(function (x) { return x.g && x.g.y168 >= 2; }).length, d = K.reduce(function (a, x) { return a + (x.g ? x.g.Dx : 0); }, 0);
      h += '<b>' + k + '</b><span>' + n + '</span><em>' + (n ? '%' + (100 * iki / n).toFixed(0) : '-') + '</em><span>' + (n ? rdYuz(d / n) : '-') + '</span>';
    });
    h += '</div><div class="ac">Asıl kanıt bilgisayardaki mühürlü defterde birikir (npm run radar:surekli). Kâr kararı, P3\'te 60 sinyal sonuçlanınca bir kez verilir. İlk sonuçlar 7 Aralık\'ta.</div>';
    return h;
  }
