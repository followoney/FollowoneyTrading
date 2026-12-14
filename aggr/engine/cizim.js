  /* =========================== ÇİZİM ARAÇLARI (sol çubuk) + MIKNATIS =========================== */
  // Noktalar {t: UTC sn, p: fiyat} olarak saklanır (zaman dilimi değişse de yerinde kalır); sembol başına ayrı, tarayıcıda kalıcı.
  // Çizim: {id, tip, s: sembol, a, b, c, st: stop fiyatı, m: metin, renk, kal, stil, kilit}
  var ARAC = {
    imlec: { ad: 'İmleç', tus: 'Esc' }, trend: { ad: 'Trend çizgisi', n: 2, tus: 'Alt+T' }, isinC: { ad: 'Işın', n: 2 }, uzat: { ad: 'Uzatılmış çizgi', n: 2 },
    yatay: { ad: 'Yatay çizgi', n: 1, tus: 'Alt+H' }, isin: { ad: 'Yatay ışın', n: 1, tus: 'Alt+J' }, dikey: { ad: 'Dikey çizgi', n: 1, tus: 'Alt+V' }, kanal: { ad: 'Paralel kanal', n: 3 },
    fib: { ad: 'Fibonacci düzeltme', n: 2, tus: 'Alt+F' }, kutu: { ad: 'Dikdörtgen', n: 2 }, uzun: { ad: 'Long pozisyon', n: 1 }, kisa: { ad: 'Short pozisyon', n: 1 },
    metin: { ad: 'Metin', n: 1 }, cetvel: { ad: 'Cetvel (ölç)', n: 2 }
  };
  var ARAC_GRUP = [['imlec'], ['trend', 'isinC', 'uzat', 'yatay', 'isin', 'dikey', 'kanal'], ['fib'], ['kutu'], ['uzun', 'kisa'], ['metin'], ['cetvel']];
  var RENKLER = ['#3B65B5', '#5DA9E9', '#2E8C72', '#58B79C', '#C8566B', '#DE7A87', '#E2B36A', '#B5621E', '#6B58C2', '#A89BEF', '#8A857A', '#2D323B'];
  var cizimler = [], cizimGecmis = [], cizimIleri = [], seciliCizim = null, taslak = null, surukle = null, silOnay = 0, sonC = null, olcum = null;
  try { cizimler = JSON.parse(W.localStorage.getItem('lie.cizimler.v1') || '[]') || []; } catch (e) { cizimler = []; }
  function cizimKaydet() { if (!aktifMi()) return; try { W.localStorage.setItem('lie.cizimler.v1', JSON.stringify(cizimler)); } catch (e) { /* */ } }
  function cizimYedek() { cizimGecmis.push(JSON.stringify(cizimler)); cizimIleri = []; if (cizimGecmis.length > 40) cizimGecmis.shift(); }
  function cizimGeriAl() { if (!cizimGecmis.length) return; cizimIleri.push(JSON.stringify(cizimler)); cizimler = JSON.parse(cizimGecmis.pop()); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); }
  function cizimIleriAl() { if (!cizimIleri.length) return; cizimGecmis.push(JSON.stringify(cizimler)); cizimler = JSON.parse(cizimIleri.pop()); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); }
  function bizimCizim(c) { return (c.s || 'BTC') === SEM.base; }
  function cizimListe() { return cizimler.filter(function (c) { return bizimCizim(c) && czGorunur(c); }); } // v53: görünürlük (zaman dilimi aralığı) dışındakiler çizilmez, seçilmez
  function cizimBul(id) { return cizimler.find(function (c) { return c.id === id; }) || null; }
  // v47 seçim kipi: tek tık = çizimin sağ üstünde küçük hap (ayarlar · sil); çift tık = ayarlar (long/short'ta bilgi kartı)
  var czMod = 'hap';
  function cizimSec(id, mod) { if (seciliCizim === id && (!mod || mod === czMod)) return; seciliCizim = id; czMod = mod || 'hap'; cizimCubuk(); istek(true); }
  function cizimEkle(c) { cizimYedek(); delete c.basX; delete c.basY; c.s = SEM.base; cizimler.push(c); cizimKaydet(); cizimSec(c.id); if (!ui.surekli) { aracSec('imlec', true); if (cizimKatman) cizimKatman.className = 'lie-cizim'; } kabukYenile(); istek(true); }
  function cizimSil() {
    if (seciliCizim) { cizimYedek(); var id = seciliCizim; cizimler = cizimler.filter(function (c) { return c.id !== id; }); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); return; }
    if (!cizimListe().length) { anlat('silBos' + simdi(), 'Bu sembolde çizim yok', T.muted, 1, 0); return; }
    if (simdi() - silOnay < 2500) { cizimYedek(); cizimler = cizimler.filter(function (c) { return !bizimCizim(c); }); cizimKaydet(); kabukYenile(); istek(true); anlat('silindi' + simdi(), SEM.base + ' çizimleri silindi (geri al ile döner)', T.muted, 1, 0); }
    else { silOnay = simdi(); anlat('silOnay' + simdi(), SEM.base + ' sembolündeki tüm çizimleri silmek için çöp kutusuna bir kez daha tıkla', T.amber, 1, 0); }
  }
  function aracSec(a, seciliKalsin) {
    ui.arac = a; taslak = null; olcum = null;
    if (a !== 'imlec') ARAC_GRUP.forEach(function (g, i) { if (g.indexOf(a) >= 0) ui.grupArac[i] = a; });
    if (a !== 'imlec') ui.sonArac = [a].concat((ui.sonArac || []).filter(function (x) { return x !== a; })).slice(0, 3); // + düğmesinin yanındaki hızlı hap
    if (!seciliKalsin) cizimSec(null);
    if (cizimKatman) { cizimKatman.className = 'lie-cizim' + (a !== 'imlec' ? ' aktif' : ''); if (a === 'imlec' && cizimKatman.parentNode) cizimKatman.parentNode.style.cursor = ''; }
    uiKaydet(); kabukYenile(); istek(true);
  }
  function xToT(x) {
    var C = sonC; if (!C || !bars.length) return null;
    var son = bars[bars.length - 1], lx = C.x(son.t);
    if (x >= lx) return son.t + Math.round((x - lx) / C.spacing) * tf - tzOff;
    var lo = 0, hi = bars.length - 1;
    while (lo < hi) { var m = (lo + hi) >> 1; if (C.x(bars[m].t) < x) lo = m + 1; else hi = m; }
    if (lo > 0 && Math.abs(C.x(bars[lo - 1].t) - x) < Math.abs(C.x(bars[lo].t) - x)) lo--;
    return bars[lo].t - tzOff;
  }
  function nokta(x, y, serbest) {
    var C = sonC; if (!C) return null;
    var t = xToT(x), p = C.api.coordinateToPrice(y);
    if (t === null || p === null || !isFinite(p)) return null;
    if (ui.miknatis && !serbest) {
      var b = mumBul(t + tzOff);
      if (b) {
        var en = null, ed = 18;
        [b.o, b.h, b.l, b.c].forEach(function (v) { var d = Math.abs(C.y(v) - y); if (d < ed) { ed = d; en = v; } });
        if (en !== null) { p = en; t = b.t - tzOff; }
      }
    }
    return { t: t, p: p };
  }
  function cizimNoktalari(c, C) {
    var xa = C.x(c.a.t + tzOff), ya = C.y(c.a.p);
    var n = { xa: xa, ya: ya, xb: c.b ? C.x(c.b.t + tzOff) : xa, yb: c.b ? C.y(c.b.p) : ya };
    if (c.c) { n.xc = C.x(c.c.t + tzOff); n.yc = C.y(c.c.p); }
    if (c.st !== undefined) n.ys = C.y(c.st);
    return n;
  }
  /** tutamaklar: [ad, x, y] */
  /** kutunun görünen yatay sınırları: sola uzatılmışsa grafiğin başı, sağa uzatılmışsa SON MUM (fiyatın olduğu yer) — grafik kaysa da son muma yapışık kalır */
  function kutuX(c, n, C) {
    var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb);
    if (c.sol) x1 = Math.min(x1, 0);
    if (c.sag && bars.length) { var xs = C.x(bars[bars.length - 1].t); x2 = Math.max(x2, sonlu(xs) ? xs + C.spacing * 0.5 : C.xr); }
    return [x1, x2];
  }
  function tutamaklar(c, n) {
    if (c.tip === 'kutu' && c.b && sonC) { // köşeler + dört kenarın ortası (sola / sağa / yukarı / aşağı çekip uzatma)
      var kx = kutuX(c, n, sonC), xa = Math.min(n.xa, n.xb), xb = Math.max(n.xa, n.xb), ym = (n.ya + n.yb) / 2, xm = (xa + xb) / 2;
      return [['a', n.xa, n.ya], ['b', n.xb, n.yb], ['kl', xa, ym], ['kr', c.sag ? Math.min(kx[1], sonC.xr - 6) : xb, ym], ['ku', xm, Math.min(n.ya, n.yb)], ['kd', xm, Math.max(n.ya, n.yb)]];
    }
    if (c.tip === 'uzun' || c.tip === 'kisa') { var tl = [['a', n.xa, n.ya], ['b', n.xb, n.yb], ['s', n.xa, n.ys]], xm = (n.xa + n.xb) / 2, d0 = c.b.p - c.a.p; (c.tp || []).forEach(function (t, j) { if (t && isFinite(t[0]) && sonC) tl.push(['t' + j, xm, sonC.y(c.a.p + t[0] * d0)]); }); return tl; }
    var l = [['a', n.xa, n.ya]];
    if (c.b) l.push(['b', n.xb, n.yb]);
    if (c.c) l.push(['c', n.xc, n.yc]);
    return l;
  }
  function dogruUzaklik(x, y, x1, y1, x2, y2, uMin, uMax) {
    var dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy, u = L ? clamp(((x - x1) * dx + (y - y1) * dy) / L, uMin, uMax) : 0;
    return Math.hypot(x - (x1 + u * dx), y - (y1 + u * dy));
  }
  function vurus(x, y) { // en yakın çizim ve tutamak
    var C = sonC; if (!C || ui.cizimGizli) return null;
    var en = null;
    cizimListe().forEach(function (c) {
      var n = cizimNoktalari(c, C), d = 99, tut = null;
      tutamaklar(c, n).forEach(function (h) { if (Math.hypot(x - h[1], y - h[2]) < 8) { d = 0; tut = h[0]; } });
      if (tut) { /* tutamak */ }
      else if (c.tip === 'yatay') d = Math.abs(y - n.ya);
      else if (c.tip === 'dikey') d = Math.abs(x - n.xa);
      else if (c.tip === 'isin') d = x >= n.xa - 4 ? Math.abs(y - n.ya) : 99;
      else if (c.tip === 'metin') d = x >= n.xa - 4 && x <= n.xa + 8 + String(c.m || '').length * 7 && Math.abs(y - n.ya) < 10 ? 2 : 99;
      else if (c.tip === 'kutu') { var kxx = kutuX(c, n, C), x1 = kxx[0], x2 = kxx[1], y1 = Math.min(n.ya, n.yb), y2 = Math.max(n.ya, n.yb); d = x >= x1 - 4 && x <= x2 + 4 && y >= y1 - 4 && y <= y2 + 4 ? Math.min(Math.abs(x - x1), Math.abs(x - x2), Math.abs(y - y1), Math.abs(y - y2), 4) : 99; }
      else if (c.tip === 'uzun' || c.tip === 'kisa') { var u1 = Math.min(n.yb, n.ys), u2 = Math.max(n.yb, n.ys); d = x >= Math.min(n.xa, n.xb) && x <= Math.max(n.xa, n.xb) && y >= u1 && y <= u2 ? 4 : 99; }
      else if (c.tip === 'fib') { var lo2 = Math.min(n.ya, n.yb), hi2 = Math.max(n.ya, n.yb); d = x >= Math.min(n.xa, n.xb) - 4 && y >= lo2 - 4 && y <= hi2 + 4 ? 4 : 99; }
      else if (CZ_EK[c.tip]) d = CZ_EK[c.tip].vur(x, y, n, c, C);
      else if (c.tip === 'kanal' && c.c) d = Math.min(dogruUzaklik(x, y, n.xa, n.ya, n.xb, n.yb, 0, 1), dogruUzaklik(x, y, n.xc, n.yc, n.xc + n.xb - n.xa, n.yc + n.yb - n.ya, 0, 1));
      else d = dogruUzaklik(x, y, n.xa, n.ya, n.xb, n.yb, c.tip === 'uzat' ? -1e4 : 0, c.tip === 'uzat' || c.tip === 'isinC' ? 1e4 : 1);
      if (d < 6 && (!en || d < en.d)) en = { c: c, d: d, tut: tut };
    });
    return en;
  }
  function yeniCizim(tip, n) {
    var c = { id: 'c' + simdi(), tip: tip, a: n };
    if (tip === 'uzun' || tip === 'kisa') {
      var y = tip === 'uzun' ? 1 : -1, atr = yapi.atr || n.p * 0.004, r = Math.max(atr * 1.5, n.p * 0.0008), C0 = sonC, gen = 40;
      if (C0 && C0.api) { var p0 = C0.api.coordinateToPrice(C0.yAlt * 0.5), p1 = C0.api.coordinateToPrice(C0.yAlt * 0.5 + 30); if (isFinite(p0) && isFinite(p1)) r = Math.max(r, Math.abs(p0 - p1)); gen = Math.max(12, Math.round((C0.i1 - C0.i0) * 0.16)); } // ekranda en az 30 px risk, görünen genişliğin ~%16'sı
      c.b = { t: n.t + gen * tf, p: n.p + y * 2 * r }; c.st = n.p - y * r;
    }
    return czVarsayilan(c);
  }
  function cizimOlaylari(host) {
    var konum = function (e) { var r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    // oluşturma: araç seçiliyken çizim katmanı olayları alır (tıkla-tıkla ya da sürükle)
    cizimKatman.addEventListener('pointerdown', function (e) {
      if (ui.arac === 'imlec') return;
      e.preventDefault(); e.stopPropagation();
      if (e.button === 2) { aracSec('imlec'); return; }
      var k = konum(e), n = nokta(k.x, k.y), ta = ui.arac, ad = ARAC[ta]; if (!n || !ad) return;
      if (ta === 'cetvel') { if (olcum && olcum.bitti) { olcum = null; aracSec('imlec'); return; } if (!olcum) olcum = { a: n, b: n, basX: k.x, basY: k.y }; else { olcum.b = n; olcum.bitti = true; } istek(true); return; }
      if (ta === 'metin') { metinSor(host, k, n); return; }
      if (ta === 'uzun' || ta === 'kisa') { taslak = yeniCizim(ta, n); taslak.basX = k.x; taslak.basY = k.y; taslak.poz = true; istek(true); return; } // bas-sürükle: hedefi fare belirler
      if (ad.n === 1) { cizimEkle(yeniCizim(ta, n)); return; }
      if (!taslak) { taslak = yeniCizim(ta, n); taslak.b = n; taslak.basX = k.x; taslak.basY = k.y; }
      else if (ad.n === 3 && !taslak.c) { taslak.b = n; taslak.c = n; delete taslak.basX; }
      else { if (ad.n === 3) taslak.c = n; else taslak.b = n; var bit = taslak; taslak = null; cizimEkle(bit); }
      istek(true);
    });
    cizimKatman.addEventListener('pointermove', function (e) {
      if (!taslak && !(olcum && !olcum.bitti)) return;
      var k = konum(e), n = nokta(k.x, k.y, e.ctrlKey); if (!n) return;
      if (taslak && taslak.poz) { if (Math.hypot(k.x - taslak.basX, k.y - taslak.basY) > 6) { var yy = taslak.tip === 'uzun' ? 1 : -1, d = Math.abs(n.p - taslak.a.p); if (d > 0) { taslak.b = { t: Math.max(n.t, taslak.a.t + 8 * tf), p: taslak.a.p + yy * d }; taslak.st = taslak.a.p - yy * d / 2; } } istek(true); return; }
      if (olcum && !olcum.bitti) olcum.b = n; else if (taslak.c) taslak.c = n; else taslak.b = n;
      if (taslak && e.shiftKey && !taslak.c && taslak.tip !== 'kutu') taslak.b = { t: n.t, p: taslak.a.p }; // Shift: yatay
      istek(true);
    });
    cizimKatman.addEventListener('pointerup', function (e) {
      if (taslak && taslak.poz) { var bp = taslak; taslak = null; delete bp.poz; delete bp.basX; cizimEkle(bp); return; }
      var k = konum(e), hd = olcum && !olcum.bitti ? olcum : taslak;
      if (!hd || hd.basX === undefined || Math.hypot(k.x - hd.basX, k.y - hd.basY) <= 6) return;
      var n = nokta(k.x, k.y, e.ctrlKey); if (n) hd.b = n; // sürükleyerek çizildi
      if (hd === olcum) { olcum.bitti = true; istek(true); return; }
      if (ARAC[hd.tip].n === 3) { hd.c = hd.b; delete hd.basX; istek(true); return; }
      taslak = null; cizimEkle(hd);
    });
    cizimKatman.addEventListener('contextmenu', function (e) { if (ui.arac !== 'imlec') { e.preventDefault(); aracSec('imlec'); } });
    // imleç kipinde: çizime tıklanırsa seç / sürükle (grafik kaydırması engellenir); boşa tıklanırsa grafiğe bırak
    var asagi = function (e) {
      if (ui.arac !== 'imlec' || e.button !== 0 || (e.target && e.target.closest && e.target.closest('.lie-lej,.lie-cz,.lie-alt-tut,.lie-altbas,.lie-mgir'))) return;
      var k = konum(e), C0 = sonC;
      if (!C0 || k.x > C0.paneW || k.y > C0.yAlt) return;
      if (kdTikla(k)) { e.stopPropagation(); e.preventDefault(); return; } // kademe profili: tıklanan kademe seçilir (engine/kademe.js)
      var v = vurus(k.x, k.y);
      if (!v) { if (kagitTikla(k, e)) return; cizimSec(null); tcTikla(k, e); return; }
      e.stopPropagation(); e.preventDefault();
      cizimSec(v.c.id);
      if (v.c.kilit || ui.cizimKilit) return;
      var kopya = JSON.parse(JSON.stringify(v.c)), yedek = false;
      surukle = { id: v.c.id, tut: v.tut, x: k.x, y: k.y, o: kopya };
      var hareket = function (e2) {
        var k2 = konum(e2), c = cizimBul(surukle.id), C = sonC, o = surukle.o;
        if (!c || !C || (Math.abs(k2.x - k.x) + Math.abs(k2.y - k.y) < 3 && !yedek)) return;
        if (!yedek) { yedek = true; cizimYedek(); }
        if (surukle.tut) {
          var n2 = nokta(k2.x, k2.y, e2.ctrlKey); if (!n2) return;
          if (/^k[lrud]$/.test(surukle.tut)) { // kutu kenarı: yalnız o kenar kayar
            var sa = c.a.t <= c.b.t, ua = c.a.p >= c.b.p, kt = surukle.tut;
            if (kt === 'kl') { if (sa) c.a.t = n2.t; else c.b.t = n2.t; } else if (kt === 'kr') { if (c.sag) { c.sag = false; } if (sa) c.b.t = n2.t; else c.a.t = n2.t; }
            else if (kt === 'ku') { if (ua) c.a.p = n2.p; else c.b.p = n2.p; } else { if (ua) c.b.p = n2.p; else c.a.p = n2.p; }
            c.a = { t: c.a.t, p: c.a.p }; c.b = { t: c.b.t, p: c.b.p };
          } else if (surukle.tut === 's') c.st = n2.p; else if (/^t\d/.test(surukle.tut)) { var tj = +surukle.tut.slice(1), dd = c.b.p - c.a.p; if (c.tp && c.tp[tj] && dd) c.tp[tj][0] = clamp((n2.p - c.a.p) / dd, 0.03, 0.97); } else c[surukle.tut] = n2;
          if ((c.tip === 'uzun' || c.tip === 'kisa') && surukle.tut === 'a') { c.a = { t: n2.t, p: n2.p }; }
        } else {
          var dx = k2.x - surukle.x, dp = C.api.coordinateToPrice(k2.y) - C.api.coordinateToPrice(surukle.y);
          var tasi = function (p0) { var t2 = xToT(C.x(p0.t + tzOff) + dx); return { t: t2 === null ? p0.t : t2, p: p0.p + dp }; };
          if (!isFinite(dp)) return;
          c.a = tasi(o.a); if (o.b) c.b = tasi(o.b); if (o.c) c.c = tasi(o.c); if (o.st !== undefined) c.st = o.st + dp;
        }
        istek(true);
      };
      var birak = function () { W.removeEventListener('pointermove', hareket, true); W.removeEventListener('pointerup', birak, true); surukle = null; cizimKaydet(); kabukYenile(); };
      W.addEventListener('pointermove', hareket, true);
      W.addEventListener('pointerup', birak, true);
    };
    var ustunde = function (e) { // imleç çizimin üstündeyse el işareti
      if (ui.arac !== 'imlec' || surukle || !sonC) return;
      var k = konum(e), v = k.x <= sonC.paneW ? vurus(k.x, k.y) : null;
      var fid = v ? v.c.id : null; if (fid !== czFare) { czFare = fid; istek(true); }
      host.style.cursor = v || (k.x <= sonC.paneW && tcVurus(k.x, k.y)) ? 'pointer' : k.x <= sonC.paneW && kagitUstunde(k) ? (kagitUstunde(k) === 'kapat' ? 'pointer' : 'ns-resize') : '';
    };
    var cift = function (e) { var k = konum(e), v = vurus(k.x, k.y); if (!v) return; e.stopPropagation(); if (v.c.tip === 'metin') { metinSor(host, k, null, v.c); return; } seciliCizim = null; if (v.c.tip === 'uzun' || v.c.tip === 'kisa') cizimSec(v.c.id, 'kart'); else { cizimSec(v.c.id, 'hap'); czAyarAc(v.c); } }; // v53: çift tık TradingView'deki gibi ayar penceresini açar
    // kademe profili: fare kademe sütunundayken ışın çizilir; çıkınca kaybolur (engine/kademe.js)
    var kdHareket = function (e) { var k = konum(e), B = kd.bolge, ic = !!(B && ui.arac === 'imlec' && k.x >= B.x1 - 4 && k.x <= B.x2 + 2 && k.y >= B.yTop && k.y <= B.yAlt), pn = ui.arac === 'imlec' && !surukle ? kdPinYakin(k) : null; if (pn !== kd.fareP) { kd.fareP = pn; kdYenile(); } if (ic || pn) host.style.cursor = 'pointer'; if (ic || kd.fare) { kd.fare = ic ? k : null; kdYenile(); } };
    var kdCik = function () { if (kd.fare) { kd.fare = null; kdYenile(); } };
    host.addEventListener('pointerdown', asagi, true);
    host.addEventListener('pointermove', ustunde);
    host.addEventListener('pointermove', kdHareket);
    host.addEventListener('pointerleave', kdCik);
    host.addEventListener('dblclick', cift, true);
    hostDinle = function () { host.removeEventListener('pointerdown', asagi, true); host.removeEventListener('pointermove', ustunde); host.removeEventListener('pointermove', kdHareket); host.removeEventListener('pointerleave', kdCik); host.removeEventListener('dblclick', cift, true); };
  }
  function metinSor(host, k, n, c, adKipi) {
    var e = el('input', 'lie-mgir'); e.value = c ? (c.m || '') : ''; e.placeholder = adKipi ? 'Ad (ör. destek, OB 4s), Enter' : 'Yaz, Enter';
    e.style.left = k.x + 'px'; e.style.top = (k.y - 13) + 'px';
    host.appendChild(e);
    var bitti = false, bitir = function (kaydet) {
      if (bitti) return; bitti = true;
      var m = e.value.trim(); e.remove();
      if (kaydet && adKipi && c) { cizimYedek(); if (m) c.m = m; else delete c.m; cizimKaydet(); cizimCubuk(); istek(true); }
      else if (kaydet && m) { if (c) { cizimYedek(); c.m = m; cizimKaydet(); istek(true); } else { var y = yeniCizim('metin', n); y.m = m; cizimEkle(y); } }
      else if (!c) aracSec('imlec');
    };
    e.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') bitir(true); if (ev.key === 'Escape') bitir(false); });
    e.addEventListener('blur', function () { bitir(true); });
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    setTimeout(function () { e.focus(); }, 20);
  }
  /** seçili çizimin üstünde küçük ayar çubuğu: renk, kalınlık, stil, kilit, sil */
  var czEl = null;
  /** seçili çizimin ekrandaki kutusu (host koordinatı): sağ üst köşesine hap / kart oturur; grafik kayınca czKonum her karede taşır */
  function czKutu(c) {
    var C = sonC; if (!C) return null; var n = cizimNoktalari(c, C), xs = [n.xa], ys = [n.ya];
    if (c.b) { xs.push(n.xb); ys.push(n.yb); } if (c.c) { xs.push(n.xc); ys.push(n.yc); } if (c.st !== undefined) ys.push(n.ys);
    if (c.tip === 'yatay' || c.tip === 'isin' || c.tip === 'fib') xs.push(C.xr - 60); if (c.tip === 'dikey') { ys = [C.yTop + 30]; }
    if (c.tip === 'kutu' && c.b) { var kx = kutuX(c, n, C); xs = [Math.min(kx[1], C.xr - 10)]; }
    var x2 = Math.max.apply(null, xs.filter(isFinite)), y1 = Math.min.apply(null, ys.filter(isFinite));
    return sonlu(x2, y1) ? { x: clamp(x2, 60, C.xr - 10), y: clamp(y1, C.yTop + 8, C.yAlt - 40), C: C } : null;
  }
  function czKonum() {
    if (!czEl || !seciliCizim) return; var c = cizimBul(seciliCizim), K = c ? czKutu(c) : null; if (!K) return;
    var sagS = kd.bolge && ui.gst.some(function (I) { return I.tur === 'kademe' && !I.gizli; }) ? Math.min(K.C.xr, kd.bolge.x1) : K.C.xr; // kademe bandının altında kalmasın
    var w = czEl.offsetWidth || 120, h = czEl.offsetHeight || 32, x = clamp(K.x - w + 8, 8, sagS - w - 8), y = K.y - h - 10;
    if (y < K.C.yTop + 6) y = K.y + 14;
    czEl.style.left = Math.round(x) + 'px'; czEl.style.top = Math.round(Math.min(y, K.C.yAlt - h - 6)) + 'px';
  }
  function czHapKur(c) {
    czEl = el('div', 'lie-cz lie-cz-hap');
    var d = function (ik, baslik, fn, sinif) { var b = el('button', sinif || '', svg(ik)); b.title = baslik; b.onclick = function (ev) { ev.stopPropagation(); fn(); }; czEl.appendChild(b); };
    if (c.tip === 'uzun' || c.tip === 'kisa') d('<circle cx="8" cy="8" r="5.6"/><path d="M8 7.2v3.6M8 5.2v.1"/>', 'Bilgi: R:R, kâr / zarar, paylaş, inşa et (çift tık)', function () { czMod = 'kart'; cizimCubuk(); });
    d(IK.ayar, 'Ayarlar (çift tık)', function () { czMod = 'ayar'; cizimCubuk(); });
    d(c.kilit ? IKON.kilit : IKON.kilitAc, c.kilit ? 'Kilidi aç' : 'Kilitle', function () { cizimYedek(); c.kilit = !c.kilit; cizimKaydet(); cizimCubuk(); });
    d(IKON.sil, 'Sil (Delete)', function () { cizimSil(); }, 'sil');
    czEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    cizimKatman.parentNode.appendChild(czEl); czKonum();
  }
  /** long / short bilgi kartı: R:R, kâr, zarar, boyut; Ayarlar · Paylaş › · İnşa et · Sil */
  function czKartKur(c) {
    var H = pozHesapla(c), yon = c.tip === 'uzun' ? 1 : -1;
    czEl = el('div', 'lie-cz-kart lie-cam');
    var sat = function (a, b, renk) { return '<div class="kv"><span>' + a + '</span><b' + (renk ? ' style="color:' + renk + '"' : '') + '>' + b + '</b></div>'; };
    czEl.innerHTML = '<div class="kb"><i style="background:' + (yon > 0 ? 'var(--l-m)' : 'var(--l-r)') + '"></i><b>' + (yon > 0 ? 'Long' : 'Short') + ' ' + kac(SEM.base) + '</b><em>' + fmtPx(c.a.p) + '</em></div>' +
      '<div class="rr"><span>R:R</span><b>' + rrYazi(H.rr) + '</b>' + (H.usd && isFinite(H.netRR) ? '<em title="Gidiş-dönüş ücreti (' + MALIYET_BP + ' bp) düşüldükten sonra">net ' + rrYazi(H.netRR) + '</em>' : '') + '</div>' +
      H.tps.map(function (t, j) { return sat('TP' + (j + 1) + ' ' + fmtPx(t.p) + ' · %' + Math.round(t.yz), '+' + (Math.abs(t.p - c.a.p) / c.a.p * 100).toFixed(2) + '%', 'var(--l-m)'); }).join('') + sat('Hedef ' + fmtPx(c.b.p), '+' + H.hY.toFixed(2) + '%' + (H.usd ? ' · +$' + usdTam(H.tps.length ? H.kar : H.tamKar) : ''), 'var(--l-m)') + (H.karaStop ? sat('Kâra stop ' + fmtPx(c.st), '+' + (-H.sY).toFixed(2) + '%' + (H.usd ? ' · +$' + usdTam(-H.zarar) : ''), 'var(--l-a)') : sat('Stop ' + fmtPx(c.st), '−' + H.sY.toFixed(2) + '%' + (H.usd ? ' · −$' + usdTam(H.zarar) : ''), 'var(--l-r)')) +
      (H.usd && !H.karaStop ? sat('Stopta kayıp (ücret dahil)', '−$' + usdTam(H.zarar), 'var(--l-r)') : '') +
      (H.usd ? sat('Boyut', (H.adet >= 1 ? H.adet.toFixed(3) : H.adet.toPrecision(3)) + ' ' + kac(SEM.base) + ' · ' + H.kaldirac.toFixed(1) + '×', H.kaldirac > 20 ? T.amber : null) + sat('Bakiye · risk', '$' + usdTam(pozBakiye()) + ' · %' + (+ui.riskYuzde || 1)) : '') +
      '<div class="mn"></div>';
    var mn = czEl.querySelector('.mn'), sira = function (ik, ad, fn, ok, sinif) { var b = el('button', sinif || '', '<span class="ik">' + svg(ik) + '</span><span>' + ad + '</span>' + (ok ? '<u>›</u>' : '')); b.onclick = function (ev) { ev.stopPropagation(); fn(b); }; mn.appendChild(b); };
    sira(IK.ayar, 'Ayarlar', function () { czMod = 'ayar'; cizimCubuk(); }, true);
    sira('<circle cx="12" cy="4" r="1.8"/><circle cx="4" cy="8" r="1.8"/><circle cx="12" cy="12" r="1.8"/><path d="M5.6 7.1l4.8-2.3M5.6 8.9l4.8 2.3"/>', 'Paylaş', function (b) {
      popAc(b, function (e) {
        pBas(e, 'PAYLAŞ');
        var odalar = ui.sohbet && ui.sohbet.odalar ? Object.keys(ui.sohbet.odalar).map(function (k) { return ui.sohbet.odalar[k]; }) : [];
        if (odalar.length) odalar.forEach(function (o) { pDug(e, { ad: o.ad, not: 'sohbet odası', im: false, fn: function () { var h = shIslemPaylas(o.id); anlat('paylas' + simdi(), h || 'Kurulum "' + o.ad + '" odasına gönderildi', h ? T.amber : T.mint, 1, 0); } }); });
        else pNot(e, 'Henüz sohbet odan yok: Menü › Sohbet odaları\'ndan oda aç ya da davetle katıl.');
        pCiz(e);
        pDug(e, { ad: 'Metin olarak kopyala', im: false, fn: function () { var m = (yon > 0 ? 'LONG ' : 'SHORT ') + SEM.ad + ' · giriş ' + fmtPx(c.a.p) + ' · stop ' + fmtPx(c.st) + ' · hedef ' + fmtPx(c.b.p) + ' · R:R ' + rrYazi(H.rr); try { navigator.clipboard.writeText(m); anlat('kopya' + simdi(), 'Kurulum panoya kopyalandı', T.mint, 1, 0); } catch (x) { /* */ } } });
      }, 'sag');
    }, true);
    sira('<path d="M3 13.5h10M5 13.5V7l3-3.5L11 7v6.5"/><path d="M7 10h2"/>', 'İnşa et · kâğıt emir', function () {
      var p = kgFiyat(SEM.pazar), adet = H.usd ? H.adet : 0;
      if (!(adet > 0)) { anlat('insa' + simdi(), 'İnşa için bakiye gerekli: Ayarlar › bakiye ve risk', T.amber, 1, 0); return; }
      var tip = p > 0 && (yon > 0 ? c.a.p > p : c.a.p < p) ? 'stop' : 'limit';
      var E = kgEmir({ yon: yon, tip: tip, fiyat: c.a.p, adet: adet, sl: c.st, tp: c.b.p });
      if (E) { c.emir = E.id; cizimKaydet(); kgPanelYenile(true); czEl && czEl.querySelector('.mn').insertAdjacentHTML('afterend', '<div class="ok">Emir verildi · Hesap Yöneticisi › Emirler</div>'); }
    });
    sira(IKON.sil, 'Sil', function () { cizimSil(); }, false, 'sil');
    czEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    cizimKatman.parentNode.appendChild(czEl); czKonum();
  }
  function cizimCubuk() {
    if (!cizimKatman || !cizimKatman.parentNode) return;
    if (czEl) { czEl.remove(); czEl = null; }
    var c = seciliCizim ? cizimBul(seciliCizim) : null;
    if (!c) return;
    if (czMod === 'hap') { czHapKur(c); return; }
    if (czMod === 'kart') { czKartKur(c); return; }
    czEl = el('div', 'lie-cz lie-cz-ayar');
    var dug = function (html, baslik, fn, secili, sinif) { var b = el('button', (secili ? 'secili ' : '') + (sinif || ''), html); b.title = baslik; b.onclick = function (ev) { ev.stopPropagation(); fn(b); }; czEl.appendChild(b); return b; };
    var ayr = function () { czEl.appendChild(el('span', 'ay')); };
    var degis = function (f, kalsin) { cizimYedek(); f(c); czHatirla(c); cizimKaydet(); if (!kalsin) cizimCubuk(); istek(true); };
    var cizgili = c.tip !== 'uzun' && c.tip !== 'kisa', dolgulu = c.tip === 'kutu' || c.tip === 'kanal';
    czEl.appendChild(el('span', 'ad', kac(ARAC[c.tip] ? ARAC[c.tip].ad : c.tip)));
    if (!cizgili) {
      ayr();
      var Hh = pozHesapla(c);
      dug('<span class="st">$' + usdTam(pozBakiye()) + ' · risk %' + (+ui.riskYuzde || 1) + '</span>' + svg(IKON.asagi), 'Bakiye ve işlem başı risk: kâr / zarar USD olarak hesaplanır', function (b) {
        popAc(b, function (e, yenile) {
          pBas(e, 'HESAP');
          var g2 = el('div', 'pgir');
          [['hesap', 'Bakiye (USD) · boşsa kâğıt hesap', +ui.hesap || ''], ['riskYuzde', 'İşlem başı risk (%)', +ui.riskYuzde || 1]].forEach(function (z) {
            var sat = el('label', '', '<span>' + z[1] + '</span>'), inp = el('input'); inp.type = 'number'; inp.step = 'any'; inp.value = z[2];
            inp.onkeydown = function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') inp.blur(); };
            inp.oninput = function () { var v = parseFloat(String(inp.value).replace(',', '.')); ui[z[0]] = isFinite(v) && v > 0 ? (z[0] === 'riskYuzde' ? clamp(v, 0.1, 5) : v) : (z[0] === 'hesap' ? 0 : 1); uiKaydet(); istek(true); };
            inp.onchange = function () { cizimCubuk(); };
            sat.appendChild(inp); g2.appendChild(sat);
          });
          e.appendChild(g2);
          if (Hh.usd) pNot(e, 'Boyut ' + (Hh.adet >= 1 ? Hh.adet.toFixed(3) : Hh.adet.toPrecision(3)) + ' ' + SEM.base + ' · nominal $' + usdTam(Hh.nominal) + ' · ücret ≈ $' + usdTam(Hh.ucret) + ' (giriş + çıkış, 8 bp)');
          else pNot(e, 'Bakiye girilince hedefteki kâr ve stoptaki zarar USD olarak yazılır.');
        });
      }, false, 'gen');
      var tpS = (c.tp || []).length;
      dug('<span class="st">TP' + (tpS ? ' ' + tpS : '') + '</span>' + svg(IKON.asagi), 'Kâr alma planı: TP1, TP2 … ve her birinde kapanan pay', function (b) {
        popAc(b, function (e, yenile) {
          pBas(e, 'KÂR ALMA PLANI');
          var L = c.tp || [], d0 = c.b.p - c.a.p, g2 = el('div', 'pgir lie-tp');
          L.forEach(function (t, j) {
            var sat = el('label', '', '<span>TP' + (j + 1) + '</span>'), fp = el('input'), yz = el('input'), x = el('button', 'fx', '×');
            fp.type = 'number'; fp.step = 'any'; fp.value = parseFloat(fmtPx(c.a.p + t[0] * d0).replace(/,/g, '')); fp.title = 'Fiyat';
            yz.type = 'number'; yz.min = 1; yz.max = 100; yz.value = Math.round(t[1]); yz.title = 'Bu TP\'de kapanan pay (%)'; yz.className = 'yz';
            [fp, yz].forEach(function (inp) { inp.onkeydown = function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') inp.blur(); }; });
            fp.onchange = function () { var v = parseFloat(String(fp.value).replace(',', '.')); if (isFinite(v) && d0) degis(function (z) { z.tp[j][0] = clamp((v - z.a.p) / d0, 0.03, 0.97); }, true); yenile(); };
            yz.onchange = function () { var v = parseFloat(yz.value); if (isFinite(v)) degis(function (z) { z.tp[j][1] = clamp(v, 1, 100); }, true); yenile(); };
            x.onclick = function (ev) { ev.stopPropagation(); degis(function (z) { z.tp.splice(j, 1); if (!z.tp.length) delete z.tp; }, true); yenile(); };
            sat.appendChild(fp); sat.appendChild(yz); sat.appendChild(el('i', '', '%')); sat.appendChild(x); g2.appendChild(sat);
          });
          e.appendChild(g2);
          var top = L.reduce(function (a2, t) { return a2 + (+t[1] || 0); }, 0);
          pNot(e, L.length ? 'Ana hedefte kalan pay: %' + Math.max(0, 100 - Math.round(top)) + ' · ortalama R:R ' + rrYazi(pozHesapla(c).rr) : 'TP eklersen kârın bir kısmı erken alınır; çizgiyi grafikte sürükleyebilirsin.');
          if (L.length < 4) pDug(e, { ad: '+ TP ekle', im: false, acikKal: true, fn: function () { degis(function (z) { var l = z.tp || (z.tp = []), k = l.length ? Math.min(0.9, l[l.length - 1][0] + (1 - l[l.length - 1][0]) / 2) : 0.5; l.push([+k.toFixed(3), l.length ? 25 : 50]); }, true); yenile(); } });
          pDug(e, { ad: 'Stopu girişe çek (başabaş)', im: false, fn: function () { degis(function (z) { z.st = z.a.p; }); } });
        });
      });
      var Al = c.alarm || {};
      dug(svg(IKON.alarm) + svg(IKON.asagi), 'Bildirimler: giriş, TP, hedef, stop · ses', function (b) {
        popAc(b, function (e, yenile) {
          pBas(e, 'BİLDİRİM');
          [['giris', 'İşleme girince'], ['tp', 'TP gelince'], ['hedef', 'Hedef gelince'], ['stop', 'Stop / kâra stop olunca'], ['ses', 'Zil sesi']].forEach(function (z) {
            pDug(e, { ad: z[1], secili: (c.alarm || {})[z[0]] !== 0, acikKal: true, fn: function () { degis(function (q) { var A = q.alarm || (q.alarm = {}); if (A[z[0]] === 0) delete A[z[0]]; else A[z[0]] = 0; }, true); yenile(); } });
          });
          pCiz(e); pNot(e, 'Seçimin sonraki kurulumlara da geçer. Sekme arka plandayken masaüstü bildirimi gelir.');
        });
      }, Object.keys(Al).some(function (k) { return Al[k] === 0; }));
    }
    if (cizgili) {
      ayr();
      dug('<i class="rn" style="background:' + cizimRenk(c) + ';opacity:' + (c.saydam > 0 ? c.saydam : 1) + '"></i>' + svg(IKON.asagi), 'Renk ve saydamlık', function (b) {
        popAc(b, function (e, yenile) {
          pBas(e, 'RENK');
          var k = el('div', 'renkler'); RENKLER.forEach(function (r) { var x = el('button', c.renk === r ? 'secili' : '', '<i style="background:' + r + '"></i>'); x.onclick = function () { degis(function (z) { z.renk = r; }, true); yenile(); }; k.appendChild(x); }); e.appendChild(k);
          pBas(e, 'SAYDAMLIK');
          pSeg(e, [[1, '100%'], [0.75, '75%'], [0.5, '50%'], [0.3, '30%']], c.saydam > 0 ? c.saydam : 1, function (v) { degis(function (z) { z.saydam = v; }, true); yenile(); });
          if (dolgulu) { pBas(e, 'DOLGU'); pSeg(e, [[0, 'Yok'], [0.06, 'Hafif'], [0.12, 'Orta'], [0.22, 'Koyu']], c.dolgu >= 0 ? c.dolgu : (c.tip === 'kutu' ? 0.1 : 0.06), function (v) { degis(function (z) { z.dolgu = v; }, true); yenile(); }); }
        });
      }, false, 'gen');
      if (c.tip !== 'metin') {
        dug('<i class="kl" style="height:' + (c.kal || 1) + 'px"></i>' + svg(IKON.asagi), 'Kalınlık', function (b) { popAc(b, function (e) { pBas(e, 'KALINLIK'); [1, 1.5, 2, 3, 4].forEach(function (k) { pDug(e, { ad: k + ' px', secili: (c.kal || 1) === k, on: '<i class="kl" style="height:' + k + 'px"></i>', fn: function () { degis(function (z) { z.kal = k; }); } }); }); }); }, false, 'gen');
        dug('<span class="st">' + ['──', '╌╌', '┈┈'][c.stil || 0] + '</span>' + svg(IKON.asagi), 'Çizgi stili', function (b) { popAc(b, function (e) { pBas(e, 'ÇİZGİ STİLİ'); [['Düz', '──'], ['Kesikli', '╌╌'], ['Noktalı', '┈┈']].forEach(function (x, i) { pDug(e, { ad: x[0], secili: (c.stil || 0) === i, on: '<span class="st">' + x[1] + '</span>', fn: function () { degis(function (z) { z.stil = i; }); } }); }); }); }, false, 'gen');
      } else {
        dug('<span class="st">' + (c.yazi || 13) + ' px</span>' + svg(IKON.asagi), 'Yazı boyutu', function (b) { popAc(b, function (e) { pBas(e, 'YAZI BOYUTU'); [11, 13, 16, 20, 26].forEach(function (k) { pDug(e, { ad: k + ' px', secili: (c.yazi || 13) === k, fn: function () { degis(function (z) { z.yazi = k; }); } }); }); }); }, false, 'gen');
        dug(svg('<path d="M2.5 13.5l.8-3L10 3.8a1.4 1.4 0 0 1 2 0l.2.2a1.4 1.4 0 0 1 0 2L5.5 12.7z"/>'), 'Metni değiştir (çift tık)', function () { var C0 = sonC, n = C0 ? cizimNoktalari(c, C0) : null; if (n && typeof metinSor === 'function') metinSor(cizimKatman.parentNode, { x: n.xa, y: n.ya }, null, c); });
      }
      var uzar = c.tip === 'trend' || c.tip === 'kanal' || c.tip === 'kutu' || c.tip === 'fib';
      if (uzar) {
        ayr();
        var sagAcik = c.tip === 'fib' ? c.sag !== false : !!c.sag;
        dug(svg('<path d="M1.5 8h4M3.5 6L1.5 8l2 2"/><path d="M7 8h7.5"/>'), 'Sola uzat', function () { degis(function (z) { z.sol = !z.sol; }); }, !!c.sol);
        dug(svg('<path d="M10.5 8h4M12.5 6l2 2-2 2"/><path d="M1.5 8H9"/>'), 'Sağa uzat', function () { degis(function (z) { z.sag = !sagAcik; }); }, sagAcik);
      }
      if (c.tip === 'trend') dug(svg('<rect x="2" y="5" width="12" height="6" rx="2"/><path d="M5 8h6"/>'), 'Fiyat ve yüzde etiketi', function () { degis(function (z) { z.etiket = !z.etiket; }); }, !!c.etiket);
      if (c.tip === 'kutu' || c.tip === 'kanal') { var ortaAcik = c.tip === 'kanal' ? c.orta !== false : !!c.orta; dug(svg('<rect x="2" y="3.5" width="12" height="9" rx="1"/><path d="M2 8h12" stroke-dasharray="2 2"/>'), 'Orta çizgi', function () { degis(function (z) { z.orta = !ortaAcik; }); }, ortaAcik); }
      if (c.tip === 'yatay' || c.tip === 'isin' || c.tip === 'fib') dug(svg('<path d="M2 8h7"/><rect x="9.5" y="5.5" width="5" height="5" rx="1"/>'), 'Fiyat etiketi', function () { degis(function (z) { z.fiyat = z.fiyat === false ? undefined : false; }); }, c.fiyat !== false);
      if (c.tip === 'fib') { var ortaFib = fibSeviye(c).indexOf(0.5) >= 0; dug('<span class="st">0,5</span>', ortaFib ? 'Orta çizgiyi (0,5) gizle' : 'Orta çizgiyi (0,5) göster', function () { degis(function (z) { var L = czKopya(z.sev || FIB_VARS), x = L.filter(function (q) { return +q[0] === 0.5; })[0]; if (x) x[1] = ortaFib ? 0 : 1; else L.push([0.5, 1]); z.sev = L; }); }, ortaFib); }
      if (c.tip === 'fib') dug('<span class="st">Seviyeler</span>' + svg(IKON.asagi), 'Fibonacci seviyeleri: aç / kapat / değiştir / ekle', function (b) { popAc(b, function (e, yenile) { fibSeviyeMenu(e, yenile, c, degis); }); }, false, 'gen');
      if (c.tip !== 'metin') {
        ayr();
        dug('<span class="st">T</span>', c.m ? 'Adı değiştir: ' + c.m : 'Çizgiye ad yaz (ne olduğunu not et)', function () { var C0 = sonC, nn = C0 ? cizimNoktalari(c, C0) : null; if (nn) metinSor(cizimKatman.parentNode, { x: sonlu(nn.xb) ? (nn.xa + nn.xb) / 2 : nn.xa, y: Math.min(nn.ya, sonlu(nn.yb) ? nn.yb : nn.ya) - 14 }, null, c, true); }, !!c.m);
        if (c.m) dug('<span class="st">' + (c.yazi || 12) + ' px</span>' + svg(IKON.asagi), 'Ad yazı boyutu', function (b) { popAc(b, function (e) { pBas(e, 'YAZI BOYUTU'); [10, 12, 14, 16, 20].forEach(function (k) { pDug(e, { ad: k + ' px', secili: (c.yazi || 12) === k, fn: function () { degis(function (z) { z.yazi = k; }); } }); }); }); }, false, 'gen');
      }
    }
    ayr();
    dug(svg(IK.ayar) + '<span class="st">Tümü</span>', 'Bütün ayarlar: Stil · Koordinatlar · Görünürlük (çift tık)', function () { czAyarAc(c); });
    dug('<span class="st">Şablon</span>' + svg(IKON.asagi), 'Bu görünümü adıyla kaydet, kayıtlı şablona geç, yeni çizimlerin varsayılanı yap', function (b) { popAc(b, function (e, yenile) { czSablonMenu(e, yenile, c, degis); }); }, false, 'gen');
    ayr();
    dug(svg('<rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.8A1.3 1.3 0 0 1 4.3 2.5H10.5"/>'), 'Kopyala (biraz sağa)', function () {
      var y = JSON.parse(JSON.stringify(c)); y.id = 'c' + Math.floor(simdi()).toString(36) + Math.floor(Math.random() * 1e3); var kay = 5 * tf;
      ['a', 'b', 'c'].forEach(function (q) { if (y[q] && y[q].t) y[q].t += kay; }); y.kilit = false; cizimYedek(); cizimler.push(y); cizimKaydet(); cizimSec(y.id); kabukYenile(); istek(true);
    });
    dug(svg(c.kilit ? IKON.kilit : IKON.kilitAc), c.kilit ? 'Kilidi aç' : 'Kilitle', function () { degis(function (z) { z.kilit = !z.kilit; }); }, c.kilit);
    dug(svg(IKON.sil), 'Sil (Delete)', function () { cizimSil(); }, false, 'sil');
    czEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    cizimKatman.parentNode.appendChild(czEl); czKonum();
  }
  /** Fibonacci seviye düzenleyici: her satır = aç/kapat + değer; seviye ekle; varsayılana dön */
  function fibSeviyeMenu(e, yenile, c, degis) {
    pBas(e, 'FİBONACCİ SEVİYELERİ');
    var L = czKopya(c.sev || FIB_VARS), yaz = function () { degis(function (z) { z.sev = L.slice().sort(function (a, b) { return a[0] - b[0]; }); }, true); };
    var kut = el('div', 'fsv');
    L.forEach(function (x, i) {
      var r = el('div', 'fs' + (x[1] ? ' on' : ''));
      var rk = el('button', 'fr'); rk.title = 'Seviye rengi (tıkla: sıradaki)'; rk.style.background = x[2] || 'var(--cam-k)';
      rk.onclick = function () { var l = [null].concat(RENKLER), i = l.indexOf(x[2] || null); x[2] = l[(i + 1) % l.length]; if (!x[2]) x.length = 2; yaz(); yenile(); };
      var ac = el('button', 'fk', x[1] ? '✓' : ''); ac.title = x[1] ? 'Gizle' : 'Göster';
      ac.onclick = function () { x[1] = x[1] ? 0 : 1; yaz(); yenile(); };
      var inp = el('input'); inp.type = 'number'; inp.step = '0.001'; inp.value = String(x[0]);
      inp.onchange = function () { var v = parseFloat(inp.value); if (isFinite(v)) { x[0] = v; yaz(); } };
      inp.onkeydown = function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') inp.blur(); };
      var sl = el('button', 'fx', '×'); sl.title = 'Seviyeyi kaldır'; sl.onclick = function () { L.splice(i, 1); yaz(); yenile(); };
      r.appendChild(ac); r.appendChild(rk); r.appendChild(inp); r.appendChild(sl); kut.appendChild(r);
    });
    e.appendChild(kut);
    pCiz(e);
    pDug(e, { ad: '+ Seviye ekle', im: false, acikKal: true, fn: function () { L.push([L.length ? +(L[L.length - 1][0] + 0.5).toFixed(3) : 0.5, 1]); yaz(); yenile(); } });
    pDug(e, { ad: 'Varsayılan seviyelere dön', im: false, acikKal: true, fn: function () { degis(function (z) { delete z.sev; }, true); yenile(); } });
  }
  /** Şablonlar: araç başına adlı görünüm kayıtları (renk, saydamlık, kalınlık, stil, dolgu, fib seviyeleri, uzatma …) */
  function czSablonMenu(e, yenile, c, degis) {
    var tip = c.tip, L = (ui.czSablon[tip] = ui.czSablon[tip] || []), vars = ui.czVars[tip];
    pBas(e, (ARAC[tip] ? ARAC[tip].ad : tip).toLocaleUpperCase('tr') + ' · ŞABLONLAR');
    if (!L.length) pNot(e, 'Kayıtlı şablon yok. Görünümü ayarla, aşağıya bir ad yazıp kaydet.');
    L.forEach(function (sb, i) {
      var r = el('div', 'sbr'), b = el('button', 'sba', '<span>' + kac(sb.ad) + '</span>' + (vars && JSON.stringify(vars) === JSON.stringify(sb.st) ? '<span class="nt">varsayılan</span>' : ''));
      b.onclick = function () { degis(function (z) { czStilVer(z, sb.st); }); popKapat(); };
      var x = el('button', 'fx', '×'); x.title = 'Şablonu sil'; x.onclick = function (ev) { ev.stopPropagation(); L.splice(i, 1); uiKaydet(); yenile(); };
      r.appendChild(b); r.appendChild(x); e.appendChild(r);
    });
    pCiz(e);
    var g = el('div', 'sbk'), inp = el('input'); inp.placeholder = 'Şablon adı'; inp.maxLength = 40;
    var kay = el('button', 'sbk-b', 'Kaydet');
    var kaydet = function () { var ad = inp.value.trim(); if (!ad) { inp.focus(); return; } var st = czStilAl(c), v = L.filter(function (z) { return z.ad === ad; })[0]; if (v) v.st = st; else L.push({ ad: ad, st: st }); ui.czVars[tip] = czKopya(st); uiKaydet(); yenile(); }; // kaydedilen şablon aracın varsayılanı olur
    kay.onclick = kaydet; inp.onkeydown = function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') kaydet(); };
    g.appendChild(inp); g.appendChild(kay); e.appendChild(g);
    pDug(e, { ad: 'Değişiklikleri hatırla (yeni çizim son ayarla doğar)', secili: ui.czHatirla !== false, acikKal: true, fn: function () { ui.czHatirla = ui.czHatirla === false ? true : false; if (ui.czHatirla) ui.czVars[tip] = czStilAl(c); uiKaydet(); yenile(); } });
    if (vars) pDug(e, { ad: 'Varsayılanı sıfırla', im: false, acikKal: true, fn: function () { delete ui.czVars[tip]; uiKaydet(); yenile(); } });
    setTimeout(function () { if (!L.length) inp.focus(); }, 30);
  }
  function cizimRenk(c) { return c.renk || (c.tip === 'fib' ? T.amber : c.tip === 'uzun' ? T.mint : c.tip === 'kisa' ? T.bear : T.mavi); }
  var CZ_STIL = [[], [6, 4], [2, 3]];
  // Fibonacci: [seviye, açık mı]. Kullanıcı seviyeleri açar / kapatır / değiştirir / ekler; çizimde c.sev olarak saklanır.
  var FIB_VARS = [[0, 1], [0.236, 1], [0.382, 1], [0.5, 1], [0.618, 1], [0.705, 1], [0.786, 1], [1, 1], [1.272, 0], [1.618, 0], [2.618, 0], [-0.272, 0], [-0.618, 0]];
  // şablona giren görünüm alanları (noktalar ve metin hariç)
  var CZ_ALAN = ['renk', 'saydam', 'kal', 'stil', 'dolgu', 'sev', 'sol', 'sag', 'orta', 'yazi', 'etiket', 'fiyat', 'tp', 'alarm', 'trendCiz', 'trendRenk', 'trendStil', 'tekRenk', 'arka', 'arkaS', 'karsit', 'kademeYaz', 'etkX', 'etkY', 'fyazi', 'log', 'gor'];
  /** kullanıcının son ayarı o aracın varsayılanı olur: bir dahaki çizim aynı görünümle doğar (Şablon › 'Değişiklikleri hatırla' ile kapatılır) */
  function czHatirla(c) { if (ui.czHatirla === false || !c || !c.tip) return; ui.czVars = ui.czVars || {}; ui.czVars[c.tip] = czStilAl(c); uiKaydet(); }
  function czKopya(x) { return JSON.parse(JSON.stringify(x)); }
  function czStilAl(c) { var o = {}; CZ_ALAN.forEach(function (k) { if (c[k] !== undefined) o[k] = czKopya(c[k]); }); return o; }
  function czStilVer(c, st) { CZ_ALAN.forEach(function (k) { delete c[k]; }); Object.keys(st || {}).forEach(function (k) { c[k] = czKopya(st[k]); }); }
  /** yeni çizim: bu aracın varsayılan şablonu varsa onunla doğar */
  function czVarsayilan(c) { var v = ui.czVars && ui.czVars[c.tip]; if (v) Object.keys(v).forEach(function (k) { if (c[k] === undefined) c[k] = czKopya(v[k]); }); return c; }
  /** seviyenin kendi rengi (kullanıcı seçtiyse): c.sev = [[değer, açık, renk?], …] */
  function fibRenk(c, Lv) { var x = (c.sev || []).filter(function (z) { return +z[0] === Lv && z[2]; })[0]; return x ? x[2] : null; }
  function fibSeviye(c) { return (c.sev || FIB_VARS).filter(function (x) { return x[1] && isFinite(x[0]); }).map(function (x) { return +x[0]; }).sort(function (a, b) { return a - b; }); }
  /** çizginin üstüne yazılan ad (trend, yatay, kutu, fib …): çizgiye paralel değil, okunaklı kalsın diye yatay */
  function czAd(g, c, x, y, renk, hiza) {
    if (!c.m || c.tip === 'metin') return;
    g.save(); g.setLineDash([]); g.globalAlpha = 1; g.font = '500 ' + (c.yazi || 11) + 'px ' + T.font; g.textBaseline = 'bottom'; g.textAlign = hiza || 'center'; g.fillStyle = renk; g.globalAlpha = 0.9;
    g.fillText(c.m, x, y - 4); g.restore();
  }
  /** v53 Fibonacci (TradingView düzeni): seviye renkleri, arkaplan, karşıt yön, log ölçek, uzatma, etiket konumu, değer / yüzde, trend çizgisi */
  function fibCiz(C, g, c, n, sec, renk, cz) {
    var x1 = c.sol ? 0 : Math.min(n.xa, n.xb), x2 = c.sag === false ? Math.max(n.xa, n.xb) : C.xr, seviye = fibSeviye(c), al = c.saydam > 0 ? c.saydam : 1;
    var p0 = c.karsit ? c.a.p : c.b.p, p1 = c.karsit ? c.b.p : c.a.p, lg = c.log && p0 > 0 && p1 > 0;
    var fy = function (Lv) { return lg ? Math.exp(Math.log(p0) - Lv * (Math.log(p0) - Math.log(p1))) : p0 - Lv * (p0 - p1); };
    var lrenk = function (Lv) { if (c.tekRenk) return c.tekRenk; var lr = fibRenk(c, Lv); return lr || (Lv === 0.618 || Lv === 0.705 ? T.violet : renk); };
    if (!seviye.length) return;
    // arkaplan: ardışık iki seviye arası, üstteki seviyenin renginde (TradingView); kapalıysa eski hafif OTE bandı
    if (c.arka) {
      for (var i = 0; i + 1 < seviye.length; i++) { var ya = C.y(fy(seviye[i])), yb = C.y(fy(seviye[i + 1])); if (!sonlu(ya, yb)) continue; g.fillStyle = rgba(lrenk(seviye[i + 1]), (c.arkaS > 0 ? c.arkaS : 0.08) * al); g.fillRect(x1, Math.min(ya, yb), x2 - x1, Math.abs(yb - ya)); }
    } else if (seviye.indexOf(0.618) >= 0 && seviye.indexOf(0.786) >= 0 && (c.dolgu === undefined || c.dolgu > 0)) { var y618 = C.y(fy(0.618)), y786 = C.y(fy(0.786)); g.fillStyle = rgba(c.tekRenk || T.violet, (c.dolgu > 0 ? c.dolgu : 0.045) * al); g.fillRect(x1, Math.min(y618, y786), x2 - x1, Math.abs(y786 - y618)); }
    if (c.trendCiz || sec) { g.save(); g.strokeStyle = c.trendRenk || renk; g.globalAlpha = (c.trendCiz ? 0.7 : 0.3) * al; g.lineWidth = 1; g.setLineDash(CZ_STIL[c.trendStil === undefined ? 1 : c.trendStil] || [2, 3]); cz(n.xa, n.ya, n.xb, n.yb); g.restore(); }
    var boy = c.fyazi || 9, ex = c.etkX === 'sag' ? 'sag' : 'sol', ey = c.etkY || 'ust';
    seviye.forEach(function (Lv) {
      var pr = fy(Lv), yy = C.y(pr); if (!sonlu(yy)) return;
      var lc = lrenk(Lv), uc = Lv === 0 || Lv === 1, vurgu = uc || Lv === 0.618 || Lv === 0.705;
      g.strokeStyle = lc; g.globalAlpha = (c.tekRenk || fibRenk(c, Lv) ? 0.8 : vurgu ? 0.6 : 0.32) * al; g.lineWidth = c.kal || 1;
      g.setLineDash(c.stil !== undefined ? CZ_STIL[c.stil] : uc ? [] : [2, 3]); cz(x1, yy, x2, yy); g.setLineDash([]);
      var ks = c.kademeYaz === false ? '' : c.kademeYaz === 'yuzde' ? (+(Lv * 100).toFixed(1)) + '%' : Lv.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
      var fs = c.fiyat === false ? '' : fmtPx(pr), metin = ks && fs ? ks + ' (' + fs + ')' : ks || fs; if (!metin) return;
      g.globalAlpha = 0.9 * al; g.font = '500 ' + boy + 'px ' + T.font; g.fillStyle = lc;
      var tx = ex === 'sol' ? x1 + 4 : (c.sag === false ? x2 + 6 : x2 - 4), hz = ex === 'sol' ? 'left' : (c.sag === false ? 'left' : 'right');
      g.textAlign = hz; g.textBaseline = ey === 'ust' ? 'bottom' : ey === 'alt' ? 'top' : 'middle';
      var ty = ey === 'ust' ? yy - 2 : ey === 'alt' ? yy + 2 : yy;
      if (ey === 'orta') { g.save(); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = rgba(T.zemin, 0.92); g.strokeText(metin, tx, ty); g.restore(); }
      g.fillText(metin, tx, ty); g.globalAlpha = 1;
    });
    czAd(g, c, x1 + 4, Math.min(C.y(fy(seviye[0])), C.y(fy(seviye[seviye.length - 1]))) - 8, renk, 'left');
  }
  function cizimCiz(C) {
    if (olcum) olcumCiz(C);
    if (ui.cizimGizli) return;
    var g = C.g, liste = taslak ? cizimListe().concat([taslak]) : cizimListe();
    liste.forEach(function (c) {
      var n = cizimNoktalari(c, C), sec = c.id === seciliCizim || c === taslak, renk = cizimRenk(c);
      if (!sonlu(n.xa, n.ya)) return;
      g.save();
      g.globalAlpha = c.saydam > 0 ? c.saydam : 1; g.strokeStyle = renk; g.lineWidth = (c.kal || 1) + (sec ? 0.6 : 0.2); g.setLineDash(CZ_STIL[c.stil || 0]); g.lineCap = 'round';
      var cz = function (x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      if (c.tip === 'trend' && sonlu(n.xb, n.yb)) {
        var tdx = n.xb - n.xa, tdy = n.yb - n.ya, tk = 4000 / (Math.hypot(tdx, tdy) || 1);
        cz(c.sol ? n.xa - tdx * tk : n.xa, c.sol ? n.ya - tdy * tk : n.ya, c.sag ? n.xa + tdx * tk : n.xb, c.sag ? n.ya + tdy * tk : n.yb);
        if (c.etiket) { etiket(g, n.xa, n.ya + (n.ya <= n.yb ? -9 : 9), fmtPx(c.a.p), renk, 'center', 9, 0.85); etiket(g, n.xb, n.yb + (n.yb < n.ya ? -9 : 9), fmtPx(c.b.p) + ' · ' + ((c.b.p / c.a.p - 1) * 100).toFixed(2) + '%', renk, 'center', 9, 0.85); }
        czAd(g, c, (n.xa + n.xb) / 2, Math.min(n.ya, n.yb) + Math.abs(n.yb - n.ya) / 2, renk);
      }
      else if ((c.tip === 'isinC' || c.tip === 'uzat') && sonlu(n.xb, n.yb)) {
        var dx = n.xb - n.xa, dy = n.yb - n.ya, L = Math.hypot(dx, dy) || 1, k = 4000 / L;
        cz(c.tip === 'uzat' ? n.xa - dx * k : n.xa, c.tip === 'uzat' ? n.ya - dy * k : n.ya, n.xa + dx * k, n.ya + dy * k);
        czAd(g, c, (n.xa + n.xb) / 2, (n.ya + n.yb) / 2, renk);
      } else if (c.tip === 'yatay' || c.tip === 'isin') { cz(c.tip === 'yatay' ? 0 : n.xa, n.ya, C.xr, n.ya); g.setLineDash([]); if (c.fiyat !== false) sagYaz(C, n.ya - 7, fmtPx(c.a.p), renk, 9, 0.85); czAd(g, c, c.tip === 'yatay' ? 8 : n.xa + 6, n.ya, renk, 'left'); }
      else if (c.tip === 'dikey') { cz(n.xa, C.yTop, n.xa, C.yAlt); czAd(g, c, n.xa + 6, C.yTop + 18, renk, 'left'); }
      else if (c.tip === 'kanal' && sonlu(n.xb, n.yb)) {
        var kdx = n.xb - n.xa, kdy = n.yb - n.ya, kk = 4000 / (Math.hypot(kdx, kdy) || 1);
        var kx1 = c.sol ? n.xa - kdx * kk : n.xa, ky1 = c.sol ? n.ya - kdy * kk : n.ya, kx2 = c.sag ? n.xa + kdx * kk : n.xb, ky2 = c.sag ? n.ya + kdy * kk : n.yb;
        cz(kx1, ky1, kx2, ky2);
        if (c.c && sonlu(n.xc, n.yc)) {
          var ky = n.yc - (n.xb !== n.xa ? n.ya + (n.yb - n.ya) * (n.xc - n.xa) / (n.xb - n.xa) : n.ya);
          cz(kx1, ky1 + ky, kx2, ky2 + ky);
          g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.06); g.beginPath(); g.moveTo(kx1, ky1); g.lineTo(kx2, ky2); g.lineTo(kx2, ky2 + ky); g.lineTo(kx1, ky1 + ky); g.closePath(); g.fill();
          if (c.orta !== false) { g.setLineDash([4, 4]); g.globalAlpha = 0.5; cz(kx1, ky1 + ky / 2, kx2, ky2 + ky / 2); g.globalAlpha = 1; }
          czAd(g, c, (n.xa + n.xb) / 2, Math.min((n.ya + n.yb) / 2, (n.ya + n.yb) / 2 + ky), renk);
        }
      } else if (c.tip === 'kutu' && sonlu(n.xb, n.yb)) {
        var bkx = kutuX(c, n, C), bx1 = bkx[0], bx2 = bkx[1], by1 = Math.min(n.ya, n.yb), by2 = Math.max(n.ya, n.yb);
        g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.1); g.fillRect(bx1, by1, bx2 - bx1, by2 - by1);
        if ((c.kal || 1) > 0) g.strokeRect(bx1 + 0.5, by1 + 0.5, bx2 - bx1, by2 - by1);
        if (c.orta) { g.setLineDash([4, 4]); g.globalAlpha = (c.saydam > 0 ? c.saydam : 1) * 0.7; cz(bx1, (by1 + by2) / 2, bx2, (by1 + by2) / 2); g.globalAlpha = c.saydam > 0 ? c.saydam : 1; g.setLineDash(CZ_STIL[c.stil || 0]); }
        czAd(g, c, bx1 + 6, by1, renk, 'left');
      } else if (c.tip === 'uzun' || c.tip === 'kisa') pozKutuCiz(C, c, n, sec);
      else if (c.tip === 'metin') { g.font = '600 ' + (c.yazi || 13) + 'px ' + T.font; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = renk; g.fillText(c.m || '', n.xa + 4, n.ya); }
      else if (c.tip === 'fib' && sonlu(n.xb, n.yb)) fibCiz(C, g, c, n, sec, renk, cz);
      else if (CZ_EK[c.tip] && (CZ_EK[c.tip].n === 1 || sonlu(n.xb, n.yb))) { CZ_EK[c.tip].ciz(C, g, c, n, renk, cz, sec); czAd(g, c, n.xa + 6, n.ya - 6, renk, 'left'); }
      if (sec) {
        g.setLineDash([]); g.fillStyle = T.zemin; g.strokeStyle = renk; g.lineWidth = 1.5;
        tutamaklar(c, n).forEach(function (q) { if (!sonlu(q[1], q[2])) return; g.beginPath(); g.arc(q[1], q[2], 4.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
      }
      g.restore();
    });
  }
  /** Long / short (v49): kâr alma planı (TP1, TP2 …), kâra stop, canlı ilerleme.
   *  Boyut = bakiye × risk% ÷ stop mesafesi. Stop girişin kâr tarafına çekildiyse (kâra stop / başabaş) boyut son geçerli riskten (c.r0) gelir.
   *  c.tp = [[k, yüzde]]: k hedef mesafesinin kesri (0–1, hedefle birlikte kayar), yüzde = o TP'de kapanan pay. Kalan ana hedefte kapanır. */
  function pozTpler(c) {
    var d = c.b.p - c.a.p;
    return (c.tp || []).filter(function (x) { return x && isFinite(x[0]) && x[0] > 0 && x[0] < 1; }).map(function (x) { return { p: c.a.p + x[0] * d, yz: clamp(+x[1] || 0, 0, 100), k: x[0] }; }).sort(function (a, b) { return a.k - b.k; });
  }
  function pozHesapla(c) {
    var yon = c.b.p >= c.a.p ? 1 : -1, giris = c.a.p, hedef = c.b.p, stop = c.st, kar = Math.abs(hedef - giris), riskY = (giris - stop) * yon;
    if (riskY > 0) c.r0 = riskY;
    var risk = riskY > 0 ? riskY : (c.r0 > 0 ? c.r0 : kar / 2), h = pozBakiye(), rz = clamp(+ui.riskYuzde || 1, 0.1, 5), tps = pozTpler(c), kalan = 100, ort = 0;
    tps.forEach(function (t) { var y = Math.min(t.yz, kalan); ort += y / 100 * Math.abs(t.p - giris); kalan -= y; });
    ort += kalan / 100 * kar;
    var o = { yon: yon, rr: riskY > 0 ? ort / riskY : Infinity, hY: kar / giris * 100, ortY: ort / giris * 100, sY: riskY / giris * 100, karaStop: riskY <= 0, usd: false, tps: tps };
    if (h > 0 && risk > 0) {
      // v53: risk % = ÜCRET DAHİL en fazla kayıp. Eskiden boyut yalnız stop mesafesinden hesaplanıp ücret üstüne ekleniyordu: stop
      // daraldıkça boyut ve ücret büyüyor, stopta kayıp riskin 2–3 katına çıkıyordu. Şimdi boyut = risk ÷ (stop mesafesi + gidiş-dönüş
      // ücreti); stop nerede olursa olsun stopta kayıp = bakiye × risk %. Dar stopun bedeli artık kârda görünür (net R:R düşer).
      var riskUsd = h * rz / 100, birimUcret = giris * MALIYET_BP / 1e4, adet = riskUsd / (risk + birimUcret), ucret = adet * birimUcret;
      o.usd = true; o.adet = adet; o.kar = adet * ort - ucret; o.tamKar = adet * kar - ucret; o.zarar = riskY > 0 ? adet * riskY + ucret : adet * riskY + ucret; o.ucret = ucret; o.nominal = adet * giris; o.kaldirac = o.nominal / h;
      o.netRR = riskY > 0 && o.zarar > 0 ? o.kar / o.zarar : Infinity; o.riskUsd = riskUsd;
    }
    return o;
  }
  function rrYazi(rr) { return isFinite(rr) ? rr.toFixed(2) : '∞'; }
  /** kurulumun mumlar üstündeki yolu: giriş mumu, TP'ler, çıkış (hedef / stop / kâra stop), fiyat izi */
  function pozDurum(c, Bs) {
    var bars0 = bars; if (Bs) bars = Bs; try { return pozDurumIc(c); } finally { bars = bars0; }
  }
  function pozDurumIc(c) {
    var yon = c.b.p >= c.a.p ? 1 : -1, t0 = c.a.t + tzOff, o = { yon: yon, giris: -1, cikis: null, yol: [], tpV: [], son: null }, tps = pozTpler(c), karaStop = (c.a.p - c.st) * yon <= 0, zirve = -Infinity;
    var lo = 0, hi = bars.length; while (lo < hi) { var m = (lo + hi) >> 1; if (bars[m].t < t0) lo = m + 1; else hi = m; }
    for (var i = lo; i < bars.length; i++) {
      var b = bars[i];
      if (o.giris < 0) { if (b.l <= c.a.p && b.h >= c.a.p) { o.giris = i; o.girisT = b.t; o.yol.push([b.t, c.a.p]); } else continue; }
      var uc = yon > 0 ? b.h : -b.l, stopV = yon > 0 ? b.l <= c.st : b.h >= c.st;
      if (karaStop) stopV = stopV && zirve >= c.st * yon; // kâra stop: fiyat stopu geçmiş olmalı, geri dönünce tetiklenir
      zirve = Math.max(zirve, uc);
      tps.forEach(function (t, j) { if (!o.tpV[j] && i > o.giris && (yon > 0 ? b.h >= t.p : b.l <= t.p)) o.tpV[j] = b.t; });
      if (stopV) { o.cikis = { t: b.t, p: c.st, tur: karaStop ? 'karaStop' : 'stop' }; o.yol.push([b.t, c.st]); break; }
      if (i > o.giris && (yon > 0 ? b.h >= c.b.p : b.l <= c.b.p)) { o.cikis = { t: b.t, p: c.b.p, tur: 'hedef' }; o.yol.push([b.t, c.b.p]); break; }
      if (i > o.giris) o.yol.push([b.t, b.c]);
    }
    o.son = o.cikis ? o.cikis.p : (o.giris >= 0 && bars.length ? bars[bars.length - 1].c : null);
    return o;
  }
  /** okunaklı yazı: hap yok; zemin renginde ince hale ile çizgilerin üstünde de okunur */
  function czYazi(g, x, y, metin, renk, hiza, boy, kalin) {
    g.save(); g.setLineDash([]); g.font = (kalin ? '600 ' : '500 ') + (boy || 10) + 'px ' + T.font; g.textAlign = hiza || 'left'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = rgba(T.zemin, 0.9); g.strokeText(metin, x, y); g.fillStyle = renk; g.fillText(metin, x, y); g.restore();
  }
  var czFare = null; // fare üstündeki çizim (yazılar ayrıntılanır)
  function pozKutuCiz(C, c, n, sec) {
    var g = C.g; if (!sonlu(n.ya, n.yb, n.ys)) return;
    var H = pozHesapla(c), yon = H.yon, D = pozDurum(c), ac = sec || czFare === c.id;
    var x1 = Math.min(n.xa, n.xb), x2 = x1 + Math.max(40, Math.abs(n.xb - n.xa));
    var yolX = D.yol.map(function (q) { return C.x(q[0]); }), xSon = yolX.length ? yolX[yolX.length - 1] + C.spacing * 0.5 : x2;
    if (D.giris >= 0 && sonlu(xSon) && xSon > x2) x2 = xSon; // işlem kutudan uzun sürdüyse kutu fiyatı izler
    var w = x2 - x1, bitti = !!D.cikis, sonuk = bitti && !ac ? 0.55 : 1, karR = T.mint, zarR = T.bear, girR = T.mavi;
    var yb1 = Math.min(n.ya, n.yb), yb2 = Math.max(n.ya, n.yb), ys1 = Math.min(n.ya, n.ys), ys2 = Math.max(n.ya, n.ys);
    g.save(); g.setLineDash([]); g.globalAlpha = sonuk;
    // 1) bölgeler: çok hafif
    g.fillStyle = rgba(karR, ac ? 0.075 : 0.05); g.fillRect(x1, yb1, w, yb2 - yb1);
    if (!H.karaStop) { g.fillStyle = rgba(zarR, ac ? 0.075 : 0.05); g.fillRect(x1, ys1, w, ys2 - ys1); }
    else { g.fillStyle = rgba(T.amber, 0.06); g.fillRect(x1, ys1, w, ys2 - ys1); } // kilitli kâr bandı
    // 2) ilerleme: girişten sonra fiyat bölgeyi bir ton koyu boyayarak hedefe / stopa yürür
    if (D.yol.length > 1 || (D.giris >= 0 && !bitti)) {
      var pts = D.yol.map(function (q, k) { return [yolX[k], C.y(q[1])]; }).filter(function (q) { return sonlu(q[0], q[1]); });
      if (!bitti && D.son !== null) pts.push([x2, C.y(D.son)]);
      if (pts.length > 1) {
        var yol = function () { g.beginPath(); g.moveTo(pts[0][0], n.ya); pts.forEach(function (q) { g.lineTo(q[0], clamp(q[1], Math.min(yb1, ys1), Math.max(yb2, ys2))); }); g.lineTo(pts[pts.length - 1][0], n.ya); g.closePath(); };
        [[yb1, yb2, karR], [ys1, ys2, H.karaStop ? T.amber : zarR]].forEach(function (z) {
          g.save(); g.beginPath(); g.rect(x1, z[0], w, z[1] - z[0]); g.clip(); yol();
          var gr = g.createLinearGradient(0, n.ya, 0, z[0] === n.ya ? z[1] : z[0]); gr.addColorStop(0, rgba(z[2], 0.1)); gr.addColorStop(1, rgba(z[2], 0.34)); g.fillStyle = gr; g.fill(); g.restore();
        });
        g.strokeStyle = rgba(T.text, 0.18); g.lineWidth = 1; g.beginPath(); pts.forEach(function (q, k) { if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke();
      }
    }
    // 3) kıl çizgiler + TP'ler
    var kil = function (y, renk, a, kesik) { g.strokeStyle = rgba(renk, a); g.lineWidth = 1; g.setLineDash(kesik ? [3, 3] : []); g.beginPath(); g.moveTo(x1, Math.round(y) + 0.5); g.lineTo(x2, Math.round(y) + 0.5); g.stroke(); g.setLineDash([]); };
    kil(n.yb, karR, 0.55); kil(n.ys, H.karaStop ? T.amber : zarR, 0.55); kil(n.ya, girR, 0.6);
    H.tps.forEach(function (t, j) { var yy = C.y(t.p); if (sonlu(yy)) kil(yy, karR, D.tpV[j] ? 0.65 : 0.38, true); });
    // 4) neon: canlı işlemde fiyat çizgisi; hedefe / stopa yaklaştıkça parlaklık genişler, girişe dönünce daralır
    if (D.giris >= 0 && !bitti && D.son !== null) {
      var yc = C.y(D.son), ilerle = (D.son - c.a.p) * yon, oran = ilerle >= 0 ? ilerle / Math.max(1e-12, Math.abs(c.b.p - c.a.p)) : -ilerle / Math.max(1e-12, H.karaStop ? Math.abs(c.b.p - c.a.p) : Math.abs(c.a.p - c.st)), nr = ilerle >= 0 ? karR : zarR;
      oran = clamp(oran, 0, 1);
      if (sonlu(yc)) {
        g.save(); g.shadowColor = rgba(nr, 0.9); g.shadowBlur = 3 + 11 * oran; g.strokeStyle = rgba(nr, 0.55 + 0.4 * oran); g.lineWidth = 1 + oran * 0.8;
        var xg = yolX[0] !== undefined && sonlu(yolX[0]) ? Math.max(x1, yolX[0]) : x1;
        g.beginPath(); g.moveTo(xg, yc); g.lineTo(x2, yc); g.stroke();
        g.fillStyle = rgba(nr, 1); g.beginPath(); g.arc(x2, yc, 2.2 + oran * 1.3, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }
    if (bitti) { var xe = C.x(D.cikis.t), ye = C.y(D.cikis.p), sr = D.cikis.tur === 'hedef' ? karR : D.cikis.tur === 'karaStop' ? T.amber : zarR; if (sonlu(xe, ye)) { g.fillStyle = rgba(sr, 0.95); g.beginPath(); g.arc(xe, ye, 3, 0, Math.PI * 2); g.fill(); g.strokeStyle = rgba(sr, 0.35); g.lineWidth = 4; g.stroke(); } }
    g.restore();
    // 5) yazılar: hap yok; dar kutuda yalnız R:R, fare üstüne gelince / seçilince ayrıntı (USD)
    var bosH = function (a, b) { return Math.abs(a - b) >= 26; }, sol = Math.max(x1, 0) + 7, sag = Math.min(x2, C.xr) - 7;
    czYazi(g, sag, n.ya + (yon > 0 ? 9 : -9), 'R:R ' + rrYazi(H.rr), rgba(T.text, ac ? 0.95 : 0.7), 'right', 10, true);
    if (ac || (bosH(n.ya, n.yb) && w >= 110)) {
      var ust = bosH(n.ya, n.yb) ? n.yb + yon * 10 : n.yb - yon * 10;
      czYazi(g, sol, ust, 'Hedef  +' + H.hY.toFixed(2) + '%' + (ac && H.usd ? '  +$' + usdTam(H.tamKar) : ''), karR, 'left', 10);
    }
    if (ac || (bosH(n.ya, n.ys) && w >= 110)) {
      var alt = bosH(n.ya, n.ys) ? n.ys - yon * 10 : n.ys + yon * 10;
      var sy = H.karaStop ? (Math.abs(c.st - c.a.p) / c.a.p < 1e-5 ? 'Başabaş' : 'Kâra stop  +' + (-H.sY).toFixed(2) + '%' + (ac && H.usd ? '  +$' + usdTam(-H.zarar) : '')) : 'Stop  −' + H.sY.toFixed(2) + '%' + (ac && H.usd ? '  −$' + usdTam(H.zarar) : '');
      czYazi(g, sol, alt, sy, H.karaStop ? T.amber : zarR, 'left', 10);
    }
    if (ac) H.tps.forEach(function (t, j) { var yy = C.y(t.p); if (sonlu(yy) && Math.abs(yy - n.ya) > 14 && Math.abs(yy - n.yb) > 14) czYazi(g, sag, yy - 7, 'TP' + (j + 1) + ' · %' + Math.round(t.yz) + (D.tpV[j] ? ' ✓' : ''), karR, 'right', 9); });
    var ek = C.eksenEk || (C.eksenEk = []);
    ek.push({ y: n.ya, renk: rgba(girR, 0.92), fs: fmtPx(c.a.p) }, { y: n.yb, renk: rgba(karR, 0.92), fs: fmtPx(c.b.p) }, { y: n.ys, renk: rgba(H.karaStop ? T.amber : zarR, 0.92), fs: fmtPx(c.st) });
    if (ac) H.tps.forEach(function (t) { ek.push({ y: C.y(t.p), renk: rgba(karR, 0.6), fs: fmtPx(t.p) }); });
  }
  /** kurulum bildirimleri: giriş, TP'ler, hedef, stop, kâra stop. c.alarm = {giris, tp, hedef, stop, ses} (0 = kapalı). Bir kez söylenen c.bil'de tutulur. */
  function czPozTik() {
    if (ui.cizimGizli === 'x') return;
    cizimListe().forEach(function (c) {
      if (c.tip !== 'uzun' && c.tip !== 'kisa') return;
      var D = pozDurum(c), A = c.alarm || {}, olay = [], ad = (c.tip === 'uzun' ? 'Long ' : 'Short ') + SEM.base;
      if (D.giris >= 0) olay.push(['giris', 'giris', ad + ' · işleme girdi', 'Giriş ' + fmtPx(c.a.p), T.mavi]);
      D.tpV.forEach(function (v, j) { if (v) olay.push(['tp' + j, 'tp', ad + ' · TP' + (j + 1) + ' geldi', 'Kısmi kâr alındı · ' + fmtPx(pozTpler(c)[j].p), T.mint]); });
      if (D.cikis) olay.push(['cikis', D.cikis.tur === 'hedef' ? 'hedef' : 'stop', ad + (D.cikis.tur === 'hedef' ? ' · HEDEF geldi' : D.cikis.tur === 'karaStop' ? ' · kâra stop çalıştı' : ' · STOP oldu'), fmtPx(D.cikis.p), D.cikis.tur === 'hedef' ? T.mint : D.cikis.tur === 'karaStop' ? T.amber : T.bear]);
      var ilk = !c.bil; if (ilk) c.bil = {};
      var yeni = false;
      olay.forEach(function (o) {
        if (c.bil[o[0]]) return; c.bil[o[0]] = 1; yeni = true; if (ilk || A[o[1]] === 0) return;
        if (A.ses === 0) anlat('cz' + c.id + o[0], o[2] + ' · ' + o[3], o[4], 1, 20000);
        else uyariVer({ anahtar: 'cz' + c.id + o[0], baslik: o[2], metin: o[3], renk: o[4], onem: o[1] === 'giris' ? 1 : 2, sn: 30 });
      });
      Object.keys(c.bil).forEach(function (k) { if (!olay.some(function (o) { return o[0] === k; })) { delete c.bil[k]; yeni = true; } }); // kurulum taşındıysa yeniden kurulur
      if (yeni) cizimKaydet();
    });
  }
  /** bakiye: kullanıcının girdiği; girmediyse seçili kâğıt hesabın sermayesi */
  function pozBakiye() { if (+ui.hesap > 0) return +ui.hesap; try { var H = kgH(); return H ? kgOzet(H).sermaye : 0; } catch (e) { return 0; } }
  function usdTam(x) { return Math.abs(x) >= 1000 ? Math.round(x).toLocaleString('en-US') : Math.abs(x).toFixed(2); }
  function olcumCiz(C) {
    var g = C.g, n = cizimNoktalari({ a: olcum.a, b: olcum.b }, C); if (!sonlu(n.xa, n.ya, n.xb, n.yb)) return;
    var yuk = olcum.b.p >= olcum.a.p, c = yuk ? T.mavi : T.bear, fark = olcum.b.p - olcum.a.p, x1 = Math.min(n.xa, n.xb), y1 = Math.min(n.ya, n.yb), w = Math.abs(n.xb - n.xa), h = Math.abs(n.yb - n.ya), sure = Math.abs(olcum.b.t - olcum.a.t);
    g.save();
    g.fillStyle = rgba(c, 0.14); g.fillRect(x1, y1, w, h);
    g.strokeStyle = c; g.lineWidth = 1; g.beginPath(); g.moveTo(x1 + w / 2, n.ya); g.lineTo(x1 + w / 2, n.yb); g.moveTo(n.xa, y1 + h / 2); g.lineTo(n.xb, y1 + h / 2); g.stroke();
    var sg = sure >= 86400 ? Math.floor(sure / 86400) + 'g ' + Math.floor(sure % 86400 / 3600) + 's' : sure >= 3600 ? Math.floor(sure / 3600) + 's ' + Math.floor(sure % 3600 / 60) + 'dk' : sure >= 60 ? Math.floor(sure / 60) + 'dk' : sure + 'sn';
    var yb = yuk ? y1 - 22 : y1 + h + 22;
    etiket(g, x1 + w / 2, yb - 7, (fark >= 0 ? '+' : '−') + fmtPx(Math.abs(fark)) + ' (' + (fark >= 0 ? '+' : '−') + (Math.abs(fark) / olcum.a.p * 100).toFixed(2) + '%)', c, 'center', 10, 0.95);
    etiket(g, x1 + w / 2, yb + 8, Math.round(sure / tf) + ' mum · ' + sg, T.ikincil, 'center', 9, 0.95);
    g.restore();
  }
