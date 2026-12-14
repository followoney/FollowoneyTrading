// ===================== HÜCRE → TAHMİN paneli =====================
// Köprü (aggr/tahmin/kopru.mjs, http://127.0.0.1:8768/akis) aynı canlı defterle hücreleri çalıştırır, her hacim adımında
// (10 BTC işlem) hücrelerin kararını TimesFM-fin tahminine bağlar ve ön-kayıtlı karne tutar. Bu panel yalnız gösterir:
//   akış satırı : 8 nöronun kararı → organizma kararı → TimesFM → hücre düzeltmesi → Hücre→TimesFM tahmini
//   grafik      : hacim saatinde fiyat (bp, şimdiye göre), TimesFM %10–%90 yelpazesi ve ortalama yolu, ufuk noktaları,
//                 altta hücre kararı şeridi (her adım bir çizgi, renk = organizma durumu)
//   karne       : her yöntemin gerçekleşmiş sonuçlara göre isabeti, IC (t) ve MSE / rastgele yürüyüş
(function () {
  'use strict';
  var C = { alis: [63, 210, 180], satis: [255, 123, 143], dolum: [255, 204, 102], hayalet: [169, 139, 255], yenile: [111, 214, 255], noron: [199, 182, 255], metin: [232, 235, 242], soluk: [139, 147, 165], sessiz: [86, 96, 115], cizgi: [26, 33, 48], denge: [205, 208, 222] };
  var DR = { 'YUKARI': C.alis, 'AŞAĞI': C.satis, 'DENGE': C.denge, 'SAKİN': C.sessiz, 'EMİLİM': C.dolum, 'BELİRSİZ': C.hayalet };
  var YONTEM = [['tfm', 'TimesFM (yalnız fiyat)', C.noron], ['hucre', 'Hücre kararı', C.yenile], ['hucre_tfm', 'Hücre → TimesFM', C.dolum], ['oy', 'Hücre oyu (ham)', C.soluk], ['ry', 'Rastgele yürüyüş', C.sessiz]];
  function $(i) { return document.getElementById(i); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
  function say(x, k) { return x !== null && x !== undefined && isFinite(x) ? x.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k }) : '—'; }
  function isaretli(x, k) { return x !== null && x !== undefined && isFinite(x) ? (x > 0 ? '+' : x < 0 ? '−' : '') + say(Math.abs(x), k) : '—'; }

  var gecmis = [], son = null, karne = null, kaynak = null, kume = 'hepsi', sonVeriT = 0, kurulumT = 0, es = null, fare = null;
  var cv = $('tCv'), g = cv.getContext('2d');

  /* ---------- veri ---------- */
  function baglan() {
    if (es) { try { es.close(); } catch (e) { /* */ } }
    kurulumT = Date.now();
    try { es = new EventSource('http://127.0.0.1:8768/akis'); } catch (e) { es = null; return; }
    es.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      sonVeriT = Date.now();
      if (m.tur === 'ozet') { gecmis = m.gecmis || []; son = m.sonTahmin; karne = m.karne; kaynak = m.kaynak; }
      else if (m.tur === 'adim') { gecmis.push({ k: m.k, lm: m.lm, gd: m.gd, gp: m.gp, d: m.d, p: m.p, kes: m.kes }); if (gecmis.length > 800) gecmis.splice(0, gecmis.length - 800); akisSatiri(m); }
      else if (m.tur === 'tahmin') { son = m; akisSatiri(null); }
      else if (m.tur === 'karne') { karne = m.karne; kaynak = m.kaynak || kaynak; tablo(); }
    };
    es.onerror = function () { if (es && es.readyState === 2) setTimeout(baglan, 2000); };
  }
  setInterval(function () {
    var bos = Date.now() - sonVeriT, kurulu = Date.now() - kurulumT;
    $('tUyari').style.display = bos > 20000 && kurulu > 8000 ? 'flex' : 'none';
    if (bos > 12000 && kurulu > 12000) baglan();
  }, 2000);

  /* ---------- akış satırı: karar → tahmin ---------- */
  function cip(ad, deger, renk, alt) { return '<div class="tCip"><small>' + ad + '</small><b style="color:' + rgba(renk, 1) + '">' + deger + '</b>' + (alt ? '<em>' + alt + '</em>' : '') + '</div>'; }
  var sonAdim = null;
  function akisSatiri(m) {
    if (m) sonAdim = m;
    var a = sonAdim, h = 32, x = '';
    if (a && a.d) {
      x += '<div class="tNoronlar">' + a.d.map(function (d, i) { return '<i title="' + (window.HUCRE ? HUCRE.NORON_GENOM[i][0] : '') + ': ' + d + ' · p ' + Math.round(a.p[i] * 100) + '%" style="background:' + rgba(DR[d] || C.noron, 0.95) + '"></i>'; }).join('') + '</div>';
      x += cip('organizma kararı', (a.gd || '—'), DR[a.gd] || C.noron, 'p(↑) ' + say(a.gp * 100, 0) + '%');
    }
    if (son && son.f && son.f[h]) {
      var f = son.f[h];
      x += '<span class="tOk">→</span>' + cip('TimesFM · ' + h + ' adım', isaretli(f.tfm, 2) + ' bp', C.noron, 'yalnız fiyat geçmişi');
      x += '<span class="tOk">+</span>' + cip('hücre düzeltmesi', isaretli(f.hucre_tfm - f.tfm, 2) + ' bp', C.yenile, son.isinma ? 'ısınıyor (çift az)' : 'geçmiş hatalardan öğrenilmiş');
      x += '<span class="tOk">=</span>' + cip('Hücre → TimesFM', isaretli(f.hucre_tfm, 2) + ' bp', C.dolum, (h * 10) + ' BTC sonrası için');
    } else x += '<span class="tOk">→</span><div class="kucuk">TimesFM tahmini bekleniyor (ilk 64 adım bağlam toplanır)…</div>';
    $('tAkis').innerHTML = x;
  }

  /* ---------- karne tablosu ---------- */
  var ufuk = 32;
  function tablo() {
    if (!karne || !karne.karne) return;
    var K = karne.karne[kume][ufuk], x = '<table class="tTablo"><thead><tr><th>yöntem</th><th>isabet</th><th>IC (t)</th><th>MSE / RY</th><th>n</th></tr></thead><tbody>';
    YONTEM.forEach(function (y) {
      var s = K[y[0]] || {}, guclu = s.t !== null && s.t !== undefined && Math.abs(s.t) >= 3;
      x += '<tr><td><i style="background:' + rgba(y[2], 1) + '"></i>' + y[1] + '</td>';
      x += '<td>' + (y[0] === 'ry' ? '—' : s.isabet !== null && s.isabet !== undefined ? say(s.isabet * 100, 1) + '%' : '—') + '</td>';
      x += '<td' + (guclu ? ' class="guclu"' : '') + '>' + (y[0] === 'ry' ? '—' : s.ic !== null && s.ic !== undefined ? isaretli(s.ic, 3) + ' <span>(' + isaretli(s.t, 1) + ')</span>' : '—') + '</td>';
      x += '<td>' + (y[0] === 'ry' ? '1,000' : s.mse_ry !== null && s.mse_ry !== undefined ? say(s.mse_ry, 3) : '—') + '</td>';
      x += '<td>' + (s.n || 0).toLocaleString('tr-TR') + '</td></tr>';
    });
    x += '</tbody></table><div class="kucuk tNot">' + ufuk + ' adım = ' + ufuk * karne.ayar.dV + ' BTC işlem sonrası · ' + (kume === 'hepsi' ? 'bütün adımlar' : 'yalnız hücreler YÖN kararı verdiğinde (organizma YUKARI/AŞAĞI)') +
      ' · ısınma ' + (karne.isinma || 0) + ' · atlanan ' + (karne.atlanan || 0) + ' · akış kesintisi ' + (karne.kesinti || 0) + (karne.hata ? ' · TimesFM hatası ' + karne.hata : '') +
      '. MSE/RY < 1 = rastgele yürüyüşten iyi. |t| ≥ 3 vurgulanır (t, etkin örneklem n/h ile).' + (ufuk === karne.ayar.ufuk[0] ? ' Bu ufuk uzlaşı gecikmesi bölgesinde: pozitif IC yapaylık olabilir.' : '') + '</div>';
    $('tKarne').innerHTML = x;
    $('tDurum').textContent = (kaynak && kaynak.bagli ? 'canlı · ' : 'akış yok · ') + (karne.adim || 0).toLocaleString('tr-TR') + ' adım · TimesFM ' + say(karne.ort_ms, 0) + ' ms' + (kaynak && kaynak.kayit ? ' · kayıt ' + kaynak.kayit : '');
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-kume]'), function (b) {
    b.addEventListener('click', function () { kume = b.getAttribute('data-kume'); Array.prototype.forEach.call(document.querySelectorAll('[data-kume]'), function (z) { z.classList.toggle('secili', z === b); }); tablo(); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-ufuk]'), function (b) {
    b.addEventListener('click', function () { ufuk = +b.getAttribute('data-ufuk'); Array.prototype.forEach.call(document.querySelectorAll('[data-ufuk]'), function (z) { z.classList.toggle('secili', z === b); }); tablo(); });
  });

  /* ---------- grafik ---------- */
  function olcu() {
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); return { w: w, h: h };
  }
  function ciz() {
    var o = olcu(), w = o.w, h = o.h; g.clearRect(0, 0, w, h);
    if (!gecmis.length) { g.fillStyle = rgba(C.sessiz, 1); g.font = '12px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('köprü bekleniyor', w / 2, h / 2); return; }
    var N = Math.min(gecmis.length, Math.max(60, Math.floor((w - 120) / 3))), H = 32, seri = gecmis.slice(-N), kSon = seri[seri.length - 1].k, lmSon = seri[seri.length - 1].lm;
    var x0 = 46, x1 = w - 16, serit = 14, y0 = 26, y1 = h - 24 - serit, kBas = seri[0].k, kBit = kSon + H;
    var X = function (k) { return x0 + (k - kBas) / Math.max(1, kBit - kBas) * (x1 - x0); };
    var mn = Infinity, mx = -Infinity; seri.forEach(function (s) { var v = s.lm - lmSon; mn = Math.min(mn, v); mx = Math.max(mx, v); });
    var tah = son && son.yol && son.k0 >= kBas ? son : null;
    if (tah) for (var i = 0; i < H; i++) { var b = tah.lm0 - lmSon; mn = Math.min(mn, b + tah.q10[i]); mx = Math.max(mx, b + tah.q90[i]); }
    var pad = Math.max(1, (mx - mn) * 0.08); mn -= pad; mx += pad;
    var Y = function (v) { return y1 - (v - mn) / (mx - mn) * (y1 - y0); };
    // ızgara (bp)
    var adim = [1, 2, 5, 10, 20, 50, 100].find(function (s) { return (mx - mn) / s <= 6; }) || 200;
    g.font = '10px JetBrains Mono, Consolas, monospace'; g.textAlign = 'right';
    for (var v = Math.ceil(mn / adim) * adim; v <= mx; v += adim) { g.strokeStyle = rgba(C.cizgi, 1); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke(); g.fillStyle = rgba(C.sessiz, 1); g.fillText((v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' bp', x0 - 6, Y(v) + 3); }
    // şimdi çizgisi
    g.strokeStyle = rgba(C.soluk, 0.5); g.setLineDash([3, 4]); g.beginPath(); g.moveTo(X(kSon), y0); g.lineTo(X(kSon), y1 + serit + 4); g.stroke(); g.setLineDash([]);
    g.fillStyle = rgba(C.soluk, 1); g.textAlign = 'center'; g.font = '600 9.5px Inter, system-ui, sans-serif'; g.fillText('ŞİMDİ', X(kSon), h - 6);
    g.textAlign = 'left'; g.fillStyle = rgba(C.sessiz, 1); g.fillText('← ' + N + ' adım geçmiş (her adım 10 BTC)', x0, h - 6);
    g.textAlign = 'right'; g.fillText(H + ' adım ileri →', x1, h - 6);
    // TimesFM yelpazesi ve yolu
    if (tah) {
      var b0 = tah.lm0 - lmSon;
      g.beginPath(); g.moveTo(X(tah.k0), Y(b0));
      for (i = 0; i < H; i++) g.lineTo(X(tah.k0 + i + 1), Y(b0 + tah.q90[i]));
      for (i = H - 1; i >= 0; i--) g.lineTo(X(tah.k0 + i + 1), Y(b0 + tah.q10[i]));
      g.closePath(); g.fillStyle = rgba(C.noron, 0.13); g.fill();
      g.strokeStyle = rgba(C.noron, 0.95); g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(tah.k0), Y(b0));
      for (i = 0; i < H; i++) g.lineTo(X(tah.k0 + i + 1), Y(b0 + tah.yol[i])); g.stroke(); g.setLineDash([]);
      [2, 8, 32].forEach(function (hh) {
        var f = tah.f[hh]; if (!f) return;
        nokta(X(tah.k0 + hh), Y(b0 + f.hucre), C.yenile, 3.5);
        nokta(X(tah.k0 + hh), Y(b0 + f.hucre_tfm), C.dolum, 4.5);
      });
    }
    // fiyat (hacim saatinde)
    // akış kesintisi: çizgi koparılır, kesik dikey işaret (aradaki hareket tek adıma yığılmıştır; karneye girmez)
    seri.forEach(function (s) { if (!s.kes) return; g.strokeStyle = rgba(C.hayalet, 0.45); g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(s.k), y0); g.lineTo(X(s.k), y1); g.stroke(); g.setLineDash([]); });
    g.strokeStyle = rgba(C.metin, 0.92); g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
    seri.forEach(function (s, j) { var xx = X(s.k), yy = Y(s.lm - lmSon); if (j && !s.kes) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke();
    // hücre kararı şeridi
    var bw = Math.max(1, (x1 - x0) / (kBit - kBas));
    seri.forEach(function (s) { g.fillStyle = rgba(DR[s.gd] || C.noron, s.gd === 'SAKİN' ? 0.45 : 0.9); g.fillRect(X(s.k) - bw / 2, y1 + 6, Math.max(1, bw - 0.5), serit - 4); });
    // fare: en yakın adım
    if (fare && fare.x >= x0 && fare.x <= X(kSon)) {
      var kk = Math.round(kBas + (fare.x - x0) / (x1 - x0) * (kBit - kBas)), s2 = null;
      for (var j = seri.length - 1; j >= 0; j--) if (seri[j].k <= kk) { s2 = seri[j]; break; }
      if (s2) {
        var xx = X(s2.k), yy = Y(s2.lm - lmSon);
        g.strokeStyle = rgba(C.soluk, 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y1 + serit); g.stroke();
        nokta(xx, yy, C.metin, 3.5);
        var metin = (kSon - s2.k) + ' adım önce · ' + isaretli(s2.lm - lmSon, 2) + ' bp · ' + (s2.gd || '—') + ' p(↑) ' + say((s2.gp || 0.5) * 100, 0) + '%';
        g.font = '500 11px JetBrains Mono, Consolas, monospace'; var tw = g.measureText(metin).width + 14, tx = Math.min(x1 - tw, Math.max(x0, xx + 10));
        g.fillStyle = 'rgba(11,15,22,0.92)'; g.strokeStyle = rgba(C.cizgi, 1); g.beginPath(); if (g.roundRect) g.roundRect(tx, y0 + 4, tw, 22, 6); else g.rect(tx, y0 + 4, tw, 22); g.fill(); g.stroke();
        g.fillStyle = rgba(C.metin, 0.95); g.textAlign = 'left'; g.fillText(metin, tx + 7, y0 + 19);
      }
    }
  }
  function nokta(x, y, renk, r) { g.fillStyle = rgba(renk, 1); g.strokeStyle = '#05070b'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.stroke(); }
  cv.addEventListener('mousemove', function (e) { var r = cv.getBoundingClientRect(); fare = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  cv.addEventListener('mouseleave', function () { fare = null; });
  setInterval(function () { try { ciz(); } catch (e) { console.error(e); } }, 250);
  baglan();
  window.HT = { gecmis: function () { return gecmis; }, son: function () { return son; }, karne: function () { return karne; } };
})();
