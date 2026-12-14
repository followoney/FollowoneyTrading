// ===================== HÜCRE EVRİMİ · ekran =====================
// Veri: evrim servisi (aggr/evrim/servis.mjs, http://127.0.0.1:8771/akis). Popülasyon serviste yaşar; bu sayfa yalnız gösterir.
// Petri kabı bir genom haritasıdır: dilim = görev, açı = alıcı alanın merkezi (0–40 bp), yarıçap = hacim ufku (log 5–200 BTC),
// boyut = enerji, parlaklık = hücrenin gerçek etiketlere göre ortalama bilgi kazancı. Evrim, kümelerin kayması olarak görünür.
(function () {
  'use strict';
  var RENK = { yon: [199, 182, 255], oyn: [255, 204, 102], hiz: [111, 214, 255], cek: [255, 159, 110] }, SIRA = ['yon', 'oyn', 'hiz', 'cek'];
  var C = { metin: [232, 235, 242], soluk: [139, 147, 165], sessiz: [86, 96, 115], cizgi: [26, 33, 48], iyi: [63, 210, 180], kotu: [255, 123, 143] };
  function $(i) { return document.getElementById(i); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
  function say(x, k) { return x !== null && x !== undefined && isFinite(x) ? x.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k }) : '—'; }
  function isaretli(x, k) { return x !== null && x !== undefined && isFinite(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + say(Math.abs(x), k) : '—'; }
  function hash(n) { var x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); }

  var hucre = new Map(), efekt = [], dogumBekle = {}, gorevBilgi = {}, gecmis = [], son = null, secili = null, sonVeriT = 0, kurulumT = 0, es = null, fare = null, geo = null, sonZamanNokta = 0;
  var cv = $('kap'), g = cv.getContext('2d'), zc = $('zaman'), zg = zc.getContext('2d');

  /* ---------- veri ---------- */
  function baglan() {
    if (es) { try { es.close(); } catch (e) { /* */ } }
    kurulumT = Date.now();
    try { es = new EventSource('http://127.0.0.1:8771/akis'); } catch (e) { es = null; return; }
    es.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      sonVeriT = Date.now();
      if (m.tur === 'ozet') { if (m.hucreTur) { var mb = document.querySelector('.marka b'); if (mb) mb.textContent = 'HÜCRE ' + String(m.hucreTur).toUpperCase() + ' EVRİMİ'; } (m.gorevler || []).forEach(function (x) { gorevBilgi[x.kod] = x; }); gecmis = (m.gecmis || []).map(function (x) { return { t: x.t, gorev: x.gorev }; }); }
      else if (m.tur === 'anlik') anlikIsle(m);
      else if (m.tur === 'olay') m.liste.forEach(olayIsle);
    };
    es.onerror = function () { if (es && es.readyState === 2) setTimeout(baglan, 2000); };
  }
  setInterval(function () {
    var bos = Date.now() - sonVeriT, kurulu = Date.now() - kurulumT;
    $('uyari').style.display = bos > 20000 && kurulu > 8000 ? 'flex' : 'none';
    if (bos > 12000 && kurulu > 12000) baglan();
  }, 1000);

  function anlikIsle(m) {
    son = m;
    var gorulen = {};
    m.hucre.forEach(function (r) {
      var id = r[0], h = hucre.get(id); gorulen[id] = 1;
      if (!h) { h = { id: id, yeni: true }; hucre.set(id, h); }
      h.gorev = r[1]; h.enerji = r[2]; h.nesil = r[3]; h.H = r[4]; h.b0 = r[5]; h.b1 = r[6]; h.p = r[7]; h.sonBit = r[8]; h.yas = r[9]; h.ebeveyn = r[10]; h.puan = r[11]; h.bitOrt = r[12];
    });
    hucre.forEach(function (h, id) { if (!gorulen[id]) { if (h.x !== undefined) efekt.push({ tur: 'olum', x: h.x, y: h.y, r: h.r || 5, renk: RENK[h.gorev], t0: performance.now() }); hucre.delete(id); if (secili === id) secili = null; } });
    // ekran üstü
    if (m.mid) $('fiyat').textContent = say(m.mid, 1);
    $('hN').textContent = m.N; $('hNesil').textContent = m.nesilEn; $('hDogum').textContent = (m.sayac.dogum || 0).toLocaleString('tr-TR'); $('hOlum').textContent = ((m.sayac.olum || 0) + (m.sayac.bicilen || 0)).toLocaleString('tr-TR');
    $('durum').textContent = (m.bagli ? 'canlı · ' : 'defter akışı yok · ') + Math.round(m.V).toLocaleString('tr-TR') + ' BTC işlem izlendi';
    if (Date.now() - sonZamanNokta > 10000) { sonZamanNokta = Date.now(); gecmis.push({ t: Date.now(), gorev: m.gorev }); if (gecmis.length > 720) gecmis.shift(); zamanCiz(); }
    gorevTablo(m.gorev);
  }
  function olayIsle(o) {
    if (o.tur === 'dogum') dogumBekle[o.id] = o.ebeveyn;
  }

  /* ---------- görev karnesi ---------- */
  function gorevTablo(G) {
    $('gorevler').innerHTML = SIRA.map(function (k) {
      var x = G[k] || {}, b = gorevBilgi[k] || { ad: k, aciklama: '' }, renk = x.bit > 0 ? C.iyi : x.bit < 0 ? C.kotu : C.soluk;
      return '<div class="gorev"><i style="background:' + rgba(RENK[k], 1) + '"></i><div><div class="ad">' + b.ad + '</div><div class="ac">' + b.aciklama + '</div></div>' +
        '<div class="say">' + (x.say || 0) + ' hücre</div><div class="bit" style="color:' + rgba(renk, 1) + '">' + isaretli(x.bit, 4) + '<small>' + (x.n || 0).toLocaleString('tr-TR') + ' tahmin</small></div></div>';
    }).join('');
  }

  /* ---------- zaman çizgisi: üstte görev sayıları (yığılı), altta bit/tahmin (ayrı eksen, ayrı çizim) ---------- */
  function zamanCiz() {
    var w = zc.clientWidth, h = zc.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (zc.width !== Math.round(w * d)) { zc.width = Math.round(w * d); zc.height = Math.round(h * d); }
    zg.setTransform(d, 0, 0, d, 0, 0); zg.clearRect(0, 0, w, h);
    var n = gecmis.length, x0 = 30, x1 = w - 6, ust0 = 4, ust1 = 86, alt0 = 100, alt1 = h - 14;
    zg.font = '9.5px Inter, system-ui, sans-serif'; zg.fillStyle = rgba(C.sessiz, 1); zg.textAlign = 'left';
    if (n < 2) { zg.fillText('ilk noktalar 10 sn arayla birikir…', x0, 40); return; }
    var X = function (i) { return x0 + i / (n - 1) * (x1 - x0); }, NM = 64;
    var alt = new Array(n).fill(0);
    SIRA.forEach(function (k) {
      zg.beginPath();
      for (var i = 0; i < n; i++) { var v = alt[i] + ((gecmis[i].gorev[k] || {}).say || 0); zg[i ? 'lineTo' : 'moveTo'](X(i), ust1 - v / NM * (ust1 - ust0)); }
      for (i = n - 1; i >= 0; i--) zg.lineTo(X(i), ust1 - alt[i] / NM * (ust1 - ust0));
      zg.closePath(); zg.fillStyle = rgba(RENK[k], 0.55); zg.fill();
      for (i = 0; i < n; i++) alt[i] += ((gecmis[i].gorev[k] || {}).say || 0);
    });
    zg.fillStyle = rgba(C.sessiz, 1); zg.textAlign = 'right'; zg.fillText('64', x0 - 4, ust0 + 8); zg.fillText('0', x0 - 4, ust1);
    // bit/tahmin çizgileri
    var mn = -0.02, mx = 0.02;
    gecmis.forEach(function (p) { SIRA.forEach(function (k) { var b = (p.gorev[k] || {}).bit; if (b !== null && b !== undefined && isFinite(b)) { mn = Math.min(mn, b); mx = Math.max(mx, b); } }); });
    var Y = function (v) { return alt1 - (v - mn) / (mx - mn) * (alt1 - alt0); };
    zg.strokeStyle = rgba(C.soluk, 0.5); zg.setLineDash([3, 3]); zg.beginPath(); zg.moveTo(x0, Y(0)); zg.lineTo(x1, Y(0)); zg.stroke(); zg.setLineDash([]);
    SIRA.forEach(function (k) {
      zg.strokeStyle = rgba(RENK[k], 0.95); zg.lineWidth = 1.6; zg.beginPath(); var bas = false;
      for (var i = 0; i < n; i++) { var b = (gecmis[i].gorev[k] || {}).bit; if (b === null || b === undefined || !isFinite(b)) { bas = false; continue; } zg[bas ? 'lineTo' : 'moveTo'](X(i), Y(b)); bas = true; }
      zg.stroke();
    });
    zg.fillStyle = rgba(C.sessiz, 1); zg.textAlign = 'right'; zg.fillText('0 bit', x0 - 4, Y(0) + 3);
    zg.textAlign = 'left'; zg.fillText('üstte: görev başına hücre sayısı · altta: bit/tahmin (kesik çizgi = 0)', x0, h - 2);
  }

  /* ---------- petri kabı ---------- */
  function olcu() {
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); return { w: w, h: h };
  }
  function hedef(h, G) {
    var s = SIRA.indexOf(h.gorev), pay = 0.07, a0 = -Math.PI / 2 + s * Math.PI / 2 + pay, a1 = a0 + Math.PI / 2 - 2 * pay;
    var mrk = Math.min(1, ((h.b0 + h.b1) / 2) / 40), aci = a0 + mrk * (a1 - a0) + (hash(h.id) - 0.5) * 0.12;
    var rr = G.R * (0.16 + 0.78 * Math.max(0, Math.min(1, Math.log(h.H / 5) / Math.log(40)))) + (hash(h.id + 7) - 0.5) * G.R * 0.05;
    return [G.cx + Math.cos(aci) * rr, G.cy + Math.sin(aci) * rr];
  }
  function ciz() {
    var o = olcu(), w = o.w, h = o.h; g.clearRect(0, 0, w, h);
    if (w < 60 || h < 60) return; // tuval henüz ölçülmedi (gizli panel): konumlar (0,0)'dan başlamasın
    var G = geo = { cx: w / 2, cy: h / 2, R: Math.min(w, h) * 0.44 };
    var bg = g.createRadialGradient(G.cx, G.cy, G.R * 0.1, G.cx, G.cy, G.R * 1.2); bg.addColorStop(0, '#0e1422'); bg.addColorStop(1, '#05070b'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // kap: dilimler ve ufuk halkaları
    SIRA.forEach(function (k, s) {
      var a0 = -Math.PI / 2 + s * Math.PI / 2, a1 = a0 + Math.PI / 2;
      g.beginPath(); g.moveTo(G.cx, G.cy); g.arc(G.cx, G.cy, G.R, a0, a1); g.closePath(); g.fillStyle = rgba(RENK[k], 0.035); g.fill();
      g.strokeStyle = rgba(C.cizgi, 1); g.lineWidth = 1; g.beginPath(); g.moveTo(G.cx, G.cy); g.lineTo(G.cx + Math.cos(a0) * G.R, G.cy + Math.sin(a0) * G.R); g.stroke();
      var am = (a0 + a1) / 2, lx = G.cx + Math.cos(am) * (G.R + 18), ly = G.cy + Math.sin(am) * (G.R + 18);
      var x = son && son.gorev ? son.gorev[k] : null;
      g.textAlign = Math.cos(am) > 0.2 ? 'left' : Math.cos(am) < -0.2 ? 'right' : 'center'; g.font = '600 11px Inter, system-ui, sans-serif'; g.fillStyle = rgba(RENK[k], 1);
      g.fillText(((gorevBilgi[k] || {}).ad || k).toUpperCase() + (x ? '  ' + x.say : ''), lx, ly);
      if (x && x.bit !== null && x.bit !== undefined) { g.font = '500 10px JetBrains Mono, Consolas, monospace'; g.fillStyle = rgba(x.bit > 0 ? C.iyi : C.kotu, 0.95); g.fillText(isaretli(x.bit, 4) + ' bit', lx, ly + 13); }
    });
    [10, 50, 200].forEach(function (H) {
      var rr = G.R * (0.16 + 0.78 * Math.log(H / 5) / Math.log(40));
      g.strokeStyle = rgba(C.cizgi, 1); g.setLineDash([2, 4]); g.beginPath(); g.arc(G.cx, G.cy, rr, 0, 6.283); g.stroke(); g.setLineDash([]);
      g.fillStyle = rgba(C.sessiz, 1); g.font = '9.5px JetBrains Mono, Consolas, monospace'; g.textAlign = 'left'; g.fillText(H + ' BTC', G.cx + 4, G.cy - rr - 3);
    });
    g.strokeStyle = rgba(C.soluk, 0.35); g.lineWidth = 1.5; g.beginPath(); g.arc(G.cx, G.cy, G.R, 0, 6.283); g.stroke();
    // hücreler
    var su = performance.now(), yakin = null, yakinD = 1e9;
    hucre.forEach(function (c) {
      var hd = hedef(c, G);
      if (c.x === undefined) {
        var eb = dogumBekle[c.id] !== undefined ? hucre.get(dogumBekle[c.id]) : null;
        if (eb && eb.x !== undefined) { c.x = eb.x; c.y = eb.y; efekt.push({ tur: 'dogum', x0: eb.x, y0: eb.y, id: c.id, renk: RENK[c.gorev], t0: su }); }
        else { c.x = hd[0]; c.y = hd[1]; }
        delete dogumBekle[c.id];
      }
      if (Math.hypot(hd[0] - c.x, hd[1] - c.y) > G.R * 0.6) { c.x = hd[0]; c.y = hd[1]; } // boyut değişti ya da görev değişti: doğrudan yerine
      else { c.x += (hd[0] - c.x) * 0.15; c.y += (hd[1] - c.y) * 0.15; }
      c.r = 2.5 + 6 * Math.sqrt(Math.max(0, Math.min(1.6, c.enerji / 2)));
      var beceri = Math.max(0, Math.min(1, (c.bitOrt + 0.01) / 0.05)), renk = RENK[c.gorev] || C.soluk;
      if (c.bitOrt > 0.005 && c.puan > 30) { var hale = g.createRadialGradient(c.x, c.y, c.r * 0.5, c.x, c.y, c.r * 3); hale.addColorStop(0, rgba(renk, 0.35 * beceri)); hale.addColorStop(1, rgba(renk, 0)); g.fillStyle = hale; g.beginPath(); g.arc(c.x, c.y, c.r * 3, 0, 6.283); g.fill(); }
      g.fillStyle = rgba(renk, 0.22 + 0.68 * beceri); g.beginPath(); g.arc(c.x, c.y, c.r, 0, 6.283); g.fill();
      g.strokeStyle = rgba(renk, 0.85); g.lineWidth = c.nesil > 0 ? Math.min(2.5, 0.8 + c.nesil / 10) : 0.6; g.stroke();
      if (secili === c.id) { g.strokeStyle = rgba(C.metin, 0.95); g.lineWidth = 1.3; g.beginPath(); g.arc(c.x, c.y, c.r + 5, 0, 6.283); g.stroke(); }
      if (fare) { var dd = Math.hypot(fare.x - c.x, fare.y - c.y); if (dd < Math.max(10, c.r + 4) && dd < yakinD) { yakin = c; yakinD = dd; } }
    });
    // doğum ve ölüm
    for (var i = efekt.length - 1; i >= 0; i--) {
      var e = efekt[i], u = (su - e.t0) / (e.tur === 'dogum' ? 1400 : 900);
      if (u >= 1) { efekt.splice(i, 1); continue; }
      if (e.tur === 'dogum') {
        var c2 = hucre.get(e.id); if (!c2) { efekt.splice(i, 1); continue; }
        g.strokeStyle = rgba(e.renk, 0.8 * (1 - u)); g.lineWidth = 1.4; g.beginPath(); g.moveTo(e.x0, e.y0); g.lineTo(c2.x, c2.y); g.stroke();
        g.beginPath(); g.arc(c2.x, c2.y, (c2.r || 4) + 14 * u, 0, 6.283); g.stroke();
      } else { g.strokeStyle = rgba(C.soluk, 0.7 * (1 - u)); g.lineWidth = 1.2; g.beginPath(); g.arc(e.x, e.y, Math.max(0.5, e.r * (1 - u)), 0, 6.283); g.stroke(); }
    }
    if (efekt.length > 300) efekt.splice(0, efekt.length - 300);
    // fare ipucu
    cv.style.cursor = yakin ? 'pointer' : 'crosshair';
    if (yakin) {
      var gb = gorevBilgi[yakin.gorev] || { ad: yakin.gorev };
      var m = '#' + yakin.id + ' · ' + gb.ad + ' · nesil ' + yakin.nesil + ' · enerji ' + say(yakin.enerji, 2) + ' · ufuk ' + say(yakin.H, 0) + ' BTC · alan ' + yakin.b0 + '–' + yakin.b1 + ' bp · ' + isaretli(yakin.bitOrt, 4) + ' bit';
      g.font = '500 11px JetBrains Mono, Consolas, monospace'; var tw = g.measureText(m).width + 14, tx = Math.min(w - tw - 8, Math.max(8, yakin.x + 12)), ty = Math.max(8, yakin.y - 34);
      g.fillStyle = 'rgba(11,15,22,0.94)'; g.strokeStyle = rgba(C.cizgi, 1); g.beginPath(); if (g.roundRect) g.roundRect(tx, ty, tw, 22, 6); else g.rect(tx, ty, tw, 22); g.fill(); g.stroke();
      g.fillStyle = rgba(C.metin, 0.95); g.textAlign = 'left'; g.fillText(m, tx + 7, ty + 15);
    }
    fare && (fare.yakin = yakin);
  }
  cv.addEventListener('mousemove', function (e) { var r = cv.getBoundingClientRect(); fare = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  cv.addEventListener('mouseleave', function () { fare = null; });
  cv.addEventListener('click', function (ev) {
    var r = cv.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, en = null, enD = 1e9;
    hucre.forEach(function (c) { if (c.x === undefined) return; var d = Math.hypot(x - c.x, y - c.y); if (d < Math.max(12, (c.r || 4) + 6) && d < enD) { en = c; enD = d; } });
    if (en) { secili = en.id; detay(); }
  });

  /* ---------- seçili hücre ---------- */
  function cubuk(ad, v, en, metin, renk, iki) {
    var x = iki ? Math.max(-1, Math.min(1, v / en)) : Math.max(0, Math.min(1, v / en));
    var stil = iki ? (x >= 0 ? 'left:50%;width:' + (x * 50) + '%' : 'left:' + (50 + x * 50) + '%;width:' + (-x * 50) + '%') : 'left:0;width:' + (x * 100) + '%';
    return '<div class="satir"><span title="' + ad + '">' + ad + '</span><div class="yol"><i style="' + stil + ';background:' + rgba(renk, 0.85) + '"></i></div><span class="deger">' + metin + '</span></div>';
  }
  function detay() {
    if (secili === null) return;
    fetch('http://127.0.0.1:8771/hucre?id=' + secili).then(function (r) { return r.json(); }).then(function (d) {
      var el = $('secili');
      if (d.hata) { el.innerHTML = '<h4>SEÇİLİ HÜCRE <em>#' + secili + '</em></h4><div class="kucuk">Bu hücre artık yaşamıyor (enerjisi bitti ya da biçildi). Kaptan yenisini seçin.</div>'; secili = null; return; }
      var renk = RENK[d.gorev], gn = d.genom, f = d.fizyoloji;
      var x = '<h4 style="color:' + rgba(renk, 1) + '">' + d.gorevAd.toUpperCase() + ' HÜCRESİ <em>#' + d.id + (d.ebeveyn ? ' · ebeveyn #' + d.ebeveyn : ' · kurucu') + '</em></h4>';
      x += '<div class="kucuk">' + d.aciklama + '. Taban oranı ' + say(d.taban * 100, 1) + '%; hücrenin şu anki tahmini ' + say(d.p * 100, 1) + '%.</div>';
      x += '<div class="genom">' + [['NESİL', d.nesil], ['ENERJİ', say(d.enerji, 3)], ['BİT / TAHMİN', isaretli(d.bitGercekOrt, 4)], ['PUANLI TAHMİN', d.puan.toLocaleString('tr-TR')], ['ALICI ALAN', gn.kitap ? gn.b0 + '–' + gn.b1 + ' bp' : 'yalnız işlem'], ['UFUK', say(gn.H, 0) + ' BTC'],
        ['UNUTMA (η)', say(gn.eta, 3)], ['τ ZAR', say(gn.tauM, 2) + ' sn'], ['τ Ca', say(gn.tauCa, 0) + ' sn']].map(function (z) { return '<div><small>' + z[0] + '</small><b>' + z[1] + '</b></div>'; }).join('') + '</div>';
      var en = Math.max(0.02, Math.max.apply(null, d.sinaps.map(function (s) { return Math.abs(s.w); })));
      x += '<h4>GÖREV SİNAPSLARI <em>Bayesçi okuma ağırlıkları (Kalman lojistik)</em></h4>' + d.sinaps.map(function (s) { return cubuk(s.ad, s.w, en, isaretli(s.w, 3), s.w >= 0 ? C.iyi : C.kotu, true); }).join('');
      if (d.v3) {
        var v = d.v3, o = v.organ, s = v.saglik, eceRenk = s.ece === null ? C.soluk : s.ece < 0.05 ? C.iyi : s.ece < 0.1 ? RENK.oyn : C.kotu;
        x += '<h4 style="margin-top:12px">SAĞLIK <em>hücre kendini ölçer</em></h4>' +
          cubuk('kalibrasyon hatası (ECE)', s.ece || 0, 0.2, s.ece === null ? '< 100 tahmin' : say(s.ece, 3), eceRenk) +
          '<div class="kucuk">Sapma alarmı (Page–Hinkley) ' + s.sapmaAlarmi + ' · bozuk duyu ' + s.bozukDuyu + ' · okuma sıfırlama ' + s.okumaSifirlama + '. ECE < 0,05 sağlıklı, 0,05–0,1 dikkat, ≥ 0,1 kötü kalibre.</div>';
        if (v.organel) {
          var enK = Math.max(0.005, Math.max.apply(null, Object.values(v.organel).map(function (z) { return Math.abs(z); })));
          x += '<h4 style="margin-top:12px">ORGANEL KATKISI <em>çevrimiçi ablasyon · açıklanan varyans</em></h4>' + Object.keys(v.organel).map(function (k) { return cubuk(k, v.organel[k], enK, say(v.organel[k] * 100, 2) + '%', v.organel[k] >= 0 ? C.iyi : C.kotu); }).join('') +
            '<div class="kucuk">Grup çıkarılınca görev sinyalinin açıklanan payı ne kadar düşüyor. ~0 olan organel bu hücrenin görevine katkı vermiyor demektir.</div>';
        }
        x += '<h4 style="margin-top:12px">ORGANELLER <em>hucre3.js · ilkeller.js</em></h4>' +
          cubuk('akson durumu (GK anahtarı + FFL kapısı)', f.pYukari, 1, f.durum, renk) +
          cubuk('rejim çekirdeği: etkin olasılığı', o.rejimEtkin, 1, say(o.rejimEtkin * 100, 0) + '%', RENK.hiz) +
          cubuk('bellek anahtarı (iki durumlu)', o.bellek, 1, say(o.bellek, 2), RENK.yon) +
          cubuk('FFL: kalıcı dengesizlik', o.ffl, 1, say(o.ffl, 2), RENK.oyn) +
          cubuk('hayalet payı (kinetik düzeltme)', o.hayaletPayi, 1, say(o.hayaletPayi * 100, 0) + '%', RENK.yon) +
          cubuk('doğrulanmış derinlik dengesizliği', o.dogrulanmisDengesizlik, 1, isaretli(o.dogrulanmisDengesizlik, 2), o.dogrulanmisDengesizlik >= 0 ? C.iyi : C.kotu, true) +
          cubuk('OFI (Cont–Kukanov–Stoikov)', o.ofi, 1, isaretli(o.ofi, 2), o.ofi >= 0 ? C.iyi : C.kotu, true) +
          cubuk('endojenlik n̂ (Hawkes)', o.endojenlik, 1, say(o.endojenlik, 2), RENK.cek) +
          ['alış tarafı', 'satış tarafı', 'işlem', 'gerçeklik'].map(function (ad, i) { return cubuk('dendrit dalı: ' + ad, o.dallar[i], 1, say(o.dallar[i], 2), renk); }).join('');
      } else x += '<h4 style="margin-top:12px">FİZYOLOJİ <em>hucre.js, organeller açık</em></h4>' + cubuk('akson durumu · p(yukarı)', f.pYukari, 1, f.durum + ' ' + say(f.pYukari * 100, 0) + '%', renk) + cubuk('zar potansiyeli V', f.V, 1, isaretli(f.V, 2), f.V >= 0 ? C.iyi : C.kotu, true) + cubuk('kalsiyum', f.Ca, 3, isaretli(f.Ca, 2), renk, true) + cubuk('ATP', f.ATP, 2, say(f.ATP, 2), RENK.oyn) + cubuk('ROS', f.ROS, 1.5, say(f.ROS, 2), C.kotu) + cubuk('hasar', f.hasar, 1, say(f.hasar, 2), C.kotu);
      el.innerHTML = x;
    }).catch(function () { /* servis yoksa sessiz */ });
  }
  setInterval(detay, 2000);
  setInterval(function () { try { ciz(); } catch (e) { console.error(e); } }, 1000 / 24);
  window.addEventListener('resize', zamanCiz);
  baglan();
  window.HE = { hucre: hucre, son: function () { return son; }, gecmis: function () { return gecmis; } };
})();
