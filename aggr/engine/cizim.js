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
  function cizimKaydet() { try { W.localStorage.setItem('lie.cizimler.v1', JSON.stringify(cizimler)); } catch (e) { /* */ } }
  function cizimYedek() { cizimGecmis.push(JSON.stringify(cizimler)); cizimIleri = []; if (cizimGecmis.length > 40) cizimGecmis.shift(); }
  function cizimGeriAl() { if (!cizimGecmis.length) return; cizimIleri.push(JSON.stringify(cizimler)); cizimler = JSON.parse(cizimGecmis.pop()); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); }
  function cizimIleriAl() { if (!cizimIleri.length) return; cizimGecmis.push(JSON.stringify(cizimler)); cizimler = JSON.parse(cizimIleri.pop()); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); }
  function bizimCizim(c) { return (c.s || 'BTC') === SEM.base; }
  function cizimListe() { return cizimler.filter(bizimCizim); }
  function cizimBul(id) { return cizimler.find(function (c) { return c.id === id; }) || null; }
  function cizimSec(id) { if (seciliCizim === id) return; seciliCizim = id; cizimCubuk(); istek(true); }
  function cizimEkle(c) { cizimYedek(); delete c.basX; delete c.basY; c.s = SEM.base; cizimler.push(c); cizimKaydet(); cizimSec(c.id); if (!ui.surekli) aracSec('imlec', true); kabukYenile(); istek(true); }
  function cizimSil() {
    if (seciliCizim) { cizimYedek(); var id = seciliCizim; cizimler = cizimler.filter(function (c) { return c.id !== id; }); cizimSec(null); cizimKaydet(); kabukYenile(); istek(true); return; }
    if (!cizimListe().length) { anlat('silBos' + simdi(), 'Bu sembolde çizim yok', T.muted, 1, 0); return; }
    if (simdi() - silOnay < 2500) { cizimYedek(); cizimler = cizimler.filter(function (c) { return !bizimCizim(c); }); cizimKaydet(); kabukYenile(); istek(true); anlat('silindi' + simdi(), SEM.base + ' çizimleri silindi (geri al ile döner)', T.muted, 1, 0); }
    else { silOnay = simdi(); anlat('silOnay' + simdi(), SEM.base + ' sembolündeki tüm çizimleri silmek için çöp kutusuna bir kez daha tıkla', T.amber, 1, 0); }
  }
  function aracSec(a, seciliKalsin) {
    ui.arac = a; taslak = null; olcum = null;
    if (a !== 'imlec') ARAC_GRUP.forEach(function (g, i) { if (g.indexOf(a) >= 0) ui.grupArac[i] = a; });
    if (!seciliKalsin) cizimSec(null);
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
  function tutamaklar(c, n) {
    if (c.tip === 'uzun' || c.tip === 'kisa') return [['a', n.xa, n.ya], ['b', n.xb, n.yb], ['s', n.xa, n.ys]];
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
      else if (c.tip === 'kutu') { var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb), y1 = Math.min(n.ya, n.yb), y2 = Math.max(n.ya, n.yb); d = x >= x1 - 4 && x <= x2 + 4 && y >= y1 - 4 && y <= y2 + 4 ? Math.min(Math.abs(x - x1), Math.abs(x - x2), Math.abs(y - y1), Math.abs(y - y2), 4) : 99; }
      else if (c.tip === 'uzun' || c.tip === 'kisa') { var u1 = Math.min(n.yb, n.ys), u2 = Math.max(n.yb, n.ys); d = x >= Math.min(n.xa, n.xb) && x <= Math.max(n.xa, n.xb) && y >= u1 && y <= u2 ? 4 : 99; }
      else if (c.tip === 'fib') { var lo2 = Math.min(n.ya, n.yb), hi2 = Math.max(n.ya, n.yb); d = x >= Math.min(n.xa, n.xb) - 4 && y >= lo2 - 4 && y <= hi2 + 4 ? 4 : 99; }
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
    return c;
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
          if (surukle.tut === 's') c.st = n2.p; else c[surukle.tut] = n2;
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
      host.style.cursor = v || (k.x <= sonC.paneW && tcVurus(k.x, k.y)) ? 'pointer' : k.x <= sonC.paneW && kagitUstunde(k) ? (kagitUstunde(k) === 'kapat' ? 'pointer' : 'ns-resize') : '';
    };
    var cift = function (e) { var k = konum(e), v = vurus(k.x, k.y); if (v && v.c.tip === 'metin') { e.stopPropagation(); metinSor(host, k, null, v.c); } };
    host.addEventListener('pointerdown', asagi, true);
    host.addEventListener('pointermove', ustunde);
    host.addEventListener('dblclick', cift, true);
    hostDinle = function () { host.removeEventListener('pointerdown', asagi, true); host.removeEventListener('pointermove', ustunde); host.removeEventListener('dblclick', cift, true); };
  }
  function metinSor(host, k, n, c) {
    var e = el('input', 'lie-mgir'); e.value = c ? c.m : ''; e.placeholder = 'Yaz, Enter';
    e.style.left = k.x + 'px'; e.style.top = (k.y - 13) + 'px';
    host.appendChild(e);
    var bitti = false, bitir = function (kaydet) {
      if (bitti) return; bitti = true;
      var m = e.value.trim(); e.remove();
      if (kaydet && m) { if (c) { cizimYedek(); c.m = m; cizimKaydet(); istek(true); } else { var y = yeniCizim('metin', n); y.m = m; cizimEkle(y); } }
      else if (!c) aracSec('imlec');
    };
    e.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') bitir(true); if (ev.key === 'Escape') bitir(false); });
    e.addEventListener('blur', function () { bitir(true); });
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    setTimeout(function () { e.focus(); }, 20);
  }
  /** seçili çizimin üstünde küçük ayar çubuğu: renk, kalınlık, stil, kilit, sil */
  var czEl = null;
  function cizimCubuk() {
    if (!cizimKatman || !cizimKatman.parentNode) return;
    if (czEl) { czEl.remove(); czEl = null; }
    var c = seciliCizim ? cizimBul(seciliCizim) : null;
    if (!c) return;
    czEl = el('div', 'lie-cz');
    var dug = function (html, baslik, fn, secili, sinif) { var b = el('button', (secili ? 'secili ' : '') + (sinif || ''), html); b.title = baslik; b.onclick = function (ev) { ev.stopPropagation(); fn(b); }; czEl.appendChild(b); return b; };
    var ayr = function () { czEl.appendChild(el('span', 'ay')); };
    var degis = function (f, kalsin) { cizimYedek(); f(c); cizimKaydet(); if (!kalsin) cizimCubuk(); istek(true); };
    var cizgili = c.tip !== 'uzun' && c.tip !== 'kisa', dolgulu = c.tip === 'kutu' || c.tip === 'kanal';
    czEl.appendChild(el('span', 'ad', kac(ARAC[c.tip] ? ARAC[c.tip].ad : c.tip)));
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
      if (c.tip === 'trend') {
        ayr();
        dug(svg('<path d="M1.5 8h4M3.5 6L1.5 8l2 2"/><path d="M7 8h7.5"/>'), 'Sola uzat', function () { degis(function (z) { z.sol = !z.sol; }); }, !!c.sol);
        dug(svg('<path d="M10.5 8h4M12.5 6l2 2-2 2"/><path d="M1.5 8H9"/>'), 'Sağa uzat', function () { degis(function (z) { z.sag = !z.sag; }); }, !!c.sag);
        dug(svg('<rect x="2" y="5" width="12" height="6" rx="2"/><path d="M5 8h6"/>'), 'Fiyat ve yüzde etiketi', function () { degis(function (z) { z.etiket = !z.etiket; }); }, !!c.etiket);
      }
    }
    ayr();
    dug(svg('<rect x="5" y="5" width="8.5" height="8.5" rx="1.5"/><path d="M3 10.5V3.8A1.3 1.3 0 0 1 4.3 2.5H10.5"/>'), 'Kopyala (biraz sağa)', function () {
      var y = JSON.parse(JSON.stringify(c)); y.id = 'c' + Math.floor(simdi()).toString(36) + Math.floor(Math.random() * 1e3); var kay = 5 * tf;
      ['a', 'b', 'c'].forEach(function (q) { if (y[q] && y[q].t) y[q].t += kay; }); y.kilit = false; cizimYedek(); cizimler.push(y); cizimKaydet(); cizimSec(y.id); kabukYenile(); istek(true);
    });
    dug(svg(c.kilit ? IKON.kilit : IKON.kilitAc), c.kilit ? 'Kilidi aç' : 'Kilitle', function () { degis(function (z) { z.kilit = !z.kilit; }); }, c.kilit);
    dug(svg(IKON.sil), 'Sil (Delete)', function () { cizimSil(); }, false, 'sil');
    czEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    cizimKatman.parentNode.appendChild(czEl);
  }
  function cizimRenk(c) { return c.renk || (c.tip === 'fib' ? T.amber : c.tip === 'uzun' ? T.mint : c.tip === 'kisa' ? T.bear : T.mavi); }
  var CZ_STIL = [[], [6, 4], [2, 3]];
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
      }
      else if ((c.tip === 'isinC' || c.tip === 'uzat') && sonlu(n.xb, n.yb)) {
        var dx = n.xb - n.xa, dy = n.yb - n.ya, L = Math.hypot(dx, dy) || 1, k = 4000 / L;
        cz(c.tip === 'uzat' ? n.xa - dx * k : n.xa, c.tip === 'uzat' ? n.ya - dy * k : n.ya, n.xa + dx * k, n.ya + dy * k);
      } else if (c.tip === 'yatay' || c.tip === 'isin') { cz(c.tip === 'yatay' ? 0 : n.xa, n.ya, C.xr, n.ya); g.setLineDash([]); sagYaz(C, n.ya - 7, fmtPx(c.a.p), renk, 9, 0.85); }
      else if (c.tip === 'dikey') cz(n.xa, C.yTop, n.xa, C.yAlt);
      else if (c.tip === 'kanal' && sonlu(n.xb, n.yb)) {
        cz(n.xa, n.ya, n.xb, n.yb);
        if (c.c && sonlu(n.xc, n.yc)) {
          var ky = n.yc - (n.xb !== n.xa ? n.ya + (n.yb - n.ya) * (n.xc - n.xa) / (n.xb - n.xa) : n.ya);
          cz(n.xa, n.ya + ky, n.xb, n.yb + ky);
          g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.06); g.beginPath(); g.moveTo(n.xa, n.ya); g.lineTo(n.xb, n.yb); g.lineTo(n.xb, n.yb + ky); g.lineTo(n.xa, n.ya + ky); g.closePath(); g.fill();
          g.setLineDash([4, 4]); g.globalAlpha = 0.5; cz(n.xa, n.ya + ky / 2, n.xb, n.yb + ky / 2); g.globalAlpha = 1;
        }
      } else if (c.tip === 'kutu' && sonlu(n.xb, n.yb)) {
        g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.1); g.fillRect(Math.min(n.xa, n.xb), Math.min(n.ya, n.yb), Math.abs(n.xb - n.xa), Math.abs(n.yb - n.ya));
        g.strokeRect(Math.min(n.xa, n.xb) + 0.5, Math.min(n.ya, n.yb) + 0.5, Math.abs(n.xb - n.xa), Math.abs(n.yb - n.ya));
      } else if (c.tip === 'uzun' || c.tip === 'kisa') pozCiz(C, c, n, sec);
      else if (c.tip === 'metin') { g.font = '600 ' + (c.yazi || 13) + 'px ' + T.font; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = renk; g.fillText(c.m || '', n.xa + 4, n.ya); }
      else if (c.tip === 'fib' && sonlu(n.xb, n.yb)) {
        var x1 = Math.min(n.xa, n.xb), seviye = [0, 0.236, 0.382, 0.5, 0.618, 0.705, 0.786, 1];
        var fy = function (Lv) { return c.b.p - Lv * (c.b.p - c.a.p); };
        var y618 = C.y(fy(0.618)), y786 = C.y(fy(0.786));
        g.fillStyle = rgba(T.violet, 0.07); g.fillRect(x1, Math.min(y618, y786), C.xr - x1, Math.abs(y786 - y618));
        seviye.forEach(function (Lv) {
          var yy = C.y(fy(Lv)), ote = Lv === 0.618 || Lv === 0.705;
          g.strokeStyle = ote ? T.violet : renk; g.globalAlpha = ote || Lv === 0 || Lv === 1 ? 0.9 : 0.55; g.lineWidth = ote ? 1.4 : 1; g.setLineDash(Lv === 0 || Lv === 1 ? [] : [4, 3]);
          cz(x1, yy, C.xr, yy); g.setLineDash([]); g.globalAlpha = 1;
          etiket(g, x1 + 4, yy - 6, Lv.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + ' · ' + fmtPx(fy(Lv)), ote ? T.violet : renk, 'left', 8.5, 0.6);
        });
        g.strokeStyle = renk; g.globalAlpha = 0.35; g.setLineDash([2, 3]); cz(n.xa, n.ya, n.xb, n.yb); g.globalAlpha = 1;
      }
      if (sec) {
        g.setLineDash([]); g.fillStyle = T.zemin; g.strokeStyle = renk; g.lineWidth = 1.5;
        tutamaklar(c, n).forEach(function (q) { if (!sonlu(q[1], q[2])) return; g.beginPath(); g.arc(q[1], q[2], 4.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
      }
      g.restore();
    });
  }
  /** Long / short pozisyon kutusu: hedef yeşil, stop kırmızı; R oranı, yüzde ve risk ayarı girildiyse boyut */
  function pozCiz(C, c, n, sec) {
    var g = C.g, x1 = Math.min(n.xa, n.xb), w = Math.max(30, Math.abs(n.xb - n.xa)), risk = Math.abs(c.a.p - c.st), kar = Math.abs(c.b.p - c.a.p), yon = c.b.p >= c.a.p ? 1 : -1;
    if (!sonlu(n.yb, n.ys)) return;
    g.setLineDash([]);
    g.fillStyle = rgba(T.mint, 0.14); g.fillRect(x1, Math.min(n.ya, n.yb), w, Math.abs(n.yb - n.ya));
    g.fillStyle = rgba(T.bear, 0.14); g.fillRect(x1, Math.min(n.ya, n.ys), w, Math.abs(n.ys - n.ya));
    g.strokeStyle = notr(0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(x1, n.ya); g.lineTo(x1 + w, n.ya); g.stroke();
    if (!sec && (w < 70 || Math.abs(n.yb - n.ys) < 34)) return; // uzaktan bakınca yazılar birbirine girmesin
    var yz = function (p) { return (Math.abs(p / c.a.p - 1) * 100).toFixed(2) + '%'; }, net = risk > 0 ? kar / risk : 0, uc = maliyetR(c.a.p, c.st);
    etiket(g, x1 + w / 2, n.yb + (yon > 0 ? -9 : 9), 'Hedef ' + fmtPx(c.b.p) + ' · ' + yz(c.b.p), T.mint, 'center', 9, 0.85);
    etiket(g, x1 + w / 2, n.ys + (yon > 0 ? 9 : -9), 'Stop ' + fmtPx(c.st) + ' · ' + yz(c.st), T.bear, 'center', 9, 0.85);
    etiket(g, x1 + w / 2, n.ya, (yon > 0 ? 'Long ' : 'Short ') + fmtPx(c.a.p) + ' · R/Ö ' + net.toFixed(2) + (isFinite(uc) ? ' · ücret ' + uc.toFixed(2) + 'R' : '') + kisaBoyut(c.a.p, c.st), T.text, 'center', 9, 0.9);
    // sonuç: girişten sonra hangisi önce geldi
    if (!sec) return;
    var bt = null, durum = '';
    for (var i = 0; i < bars.length; i++) { var b = bars[i]; if (b.t < c.a.t + tzOff) continue; if (!bt) { if (b.l <= c.a.p && b.h >= c.a.p) bt = b; else continue; } if (yon > 0 ? b.l <= c.st : b.h >= c.st) { durum = 'stop oldu'; break; } if (b !== bt && (yon > 0 ? b.h >= c.b.p : b.l <= c.b.p)) { durum = 'hedef oldu'; break; } }
    if (durum) etiket(g, x1 + w / 2, n.ya + 14, durum, durum === 'hedef oldu' ? T.mint : T.bear, 'center', 9, 0.9);
  }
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
