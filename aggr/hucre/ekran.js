// ===================== HÜCRE MİKROSKOBU · ekran =====================
// Sol: birleşik emir defteri bir dokudur. Her bp kademesi bir hücre (üstte satış, altta alış); bekleyen likidite hücrenin
// boyu, tutunma zarın kalınlığı, gerçeklik çekirdeğin parlaklığı. Her olay o hücrede canlanır: ekleme içeri akar, iptal
// dışarı söner, hayalet mor halka olarak patlar, dolum kehribar parçacık olarak orta fiyata çekilir, yenilenme zarda parlar.
// Sağda 8 asistan nöron; dendritleri okudukları kademelere uzanır. Mikroskop seçili hücrenin içini organel organel gösterir.
(function () {
  'use strict';
  var C = { alis: [63, 210, 180], satis: [255, 123, 143], dolum: [255, 204, 102], hayalet: [169, 139, 255], yenile: [111, 214, 255], noron: [199, 182, 255], metin: [232, 235, 242], soluk: [139, 147, 165], sessiz: [86, 96, 115], cizgi: [26, 33, 48], denge: [205, 208, 222] };
  var DR = { 'YUKARI': C.alis, 'AŞAĞI': C.satis, 'DENGE': C.denge, 'SAKİN': C.sessiz, 'EMİLİM': C.dolum, 'BELİRSİZ': C.hayalet };
  var KANAL_RENK = { up: C.alis, dn: C.satis, sh: C.hayalet, pm: C.dolum };
  function $(i) { return document.getElementById(i); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }
  function say(x, k) { return isFinite(x) ? x.toLocaleString('tr-TR', { minimumFractionDigits: k, maximumFractionDigits: k }) : '—'; }
  function hash(n) { var x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); }
  var org = HUCRE.Organizma(), D = HUCRE.D, son = null, sonVeriT = 0, parca = [], kuant = 0.5, zaman = 0, sonKare = 0, rnd = Math.random;
  var secim = { tur: 'noron', i: 1 }, gor = { b: new Float64Array(D), a: new Float64Array(D) }, isik = { b: new Float64Array(D), a: new Float64Array(D) };
  var NV = D, dCv = $('doku'), dg = dCv.getContext('2d'), mCv = $('mikro'), mg = mCv.getContext('2d'), geo = null;

  /* ---------- veri: birleşik defter servisi (SSE) ---------- */
  // bağlantı dayanıklı: kapanırsa ya da 6 sn veri gelmezse (ör. pencere arka plandayken koparsa) yeniden kurulur
  var es = null, kurulumT = 0;
  function baglan() {
    if (es) { try { es.close(); } catch (e) { /* */ } }
    kurulumT = Date.now();
    try { es = new EventSource('http://127.0.0.1:8767/akis'); } catch (e) { es = null; return; }
    es.onmessage = function (ev) {
      var c; try { c = JSON.parse(ev.data); } catch (e) { return; }
      son = c; sonVeriT = Date.now(); $('uyari').style.display = 'none';
      var akis = HUCRE.cerceve(org, c); veriGuncelle(); parcaUret(c, akis);
    };
    es.onerror = function () { if (es && es.readyState === 2) setTimeout(baglan, 2000); };
  }
  // kısa takılma (bilgisayar yoğunken servis birkaç saniye gecikebilir) üst çubukta sayaçla gösterilir;
  // büyük uyarı ancak 20 sn hiç veri gelmezse çıkar; yeniden bağlanma 12 sn sonra denenir
  setInterval(function () {
    var bos = Date.now() - sonVeriT, kurulu = Date.now() - kurulumT;
    var b = $('bekle'); if (b) { b.style.display = sonVeriT && bos > 3000 && bos <= 20000 ? 'inline' : 'none'; b.textContent = 'akış bekleniyor · ' + Math.round(bos / 1000) + ' sn'; }
    $('uyari').style.display = bos > 20000 && kurulu > 8000 ? 'flex' : 'none';
    if (bos > 12000 && kurulu > 12000) baglan();
  }, 1000);

  /** veri geldikçe: görünen derinlik (hafif yumuşatma) ve ölçek (ortanca); çizim döngüsünden bağımsız */
  function veriGuncelle() {
    for (var k = 0; k < D; k++) { gor.b[k] += 0.5 * (org.doku.b[k].q - gor.b[k]); gor.a[k] += 0.5 * (org.doku.a[k].q - gor.a[k]); }
    var t = Array.prototype.slice.call(gor.b, 0, NV).concat(Array.prototype.slice.call(gor.a, 0, NV)).sort(function (x, y) { return x - y; });
    olcekQ = Math.max(1e-6, t[Math.floor(t.length * 0.5)]);
  }

  /* ---------- geometri ---------- */
  function olcu(cv) {
    var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    var g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return { w: w, h: h };
  }
  function geometri(w, h) {
    // görünen kademe sayısı ekran yüksekliğine göre: her satır en az 7 piksel
    var ust = 22, alt = 44; NV = Math.max(8, Math.min(D, Math.floor((h - ust - alt) / 14 - 0.5)));
    var rowH = (h - ust - alt) / (2 * NV + 1), x0 = 86, LW = Math.max(160, w * 0.5), xn = Math.min(w - 150, x0 + LW + Math.max(120, w * 0.14));
    var yc = ust + D * rowH + rowH / 2;
    return { w: w, h: h, rowH: rowH, x0: x0, LW: LW, xn: xn, yc: yc, y: function (s, k) { return s === 'a' ? yc - (k + 1) * rowH : yc + (k + 1) * rowH; },
      ny: function (i) { var n = org.noron.length, ust2 = ust + rowH * 6, alt2 = h - alt - rowH * 6; return ust2 + (alt2 - ust2) * (i + 0.5) / n; } };
  }
  // hücre boyu: derinlik / ortanca derinlik; sıradan kademe yarım boy, ortancanın 2 katı ve üstü (duvar) tam boy
  var olcekQ = 1;
  function boy(s, k, G) { return Math.min(0.9, 0.45 * gor[s][k] / olcekQ) * G.LW; }

  /* ---------- olay parçacıkları ---------- */
  function yuvarla(x) { var f = Math.floor(x); return f + (rnd() < x - f ? 1 : 0); }
  function parcaUret(c, akis) {
    if (!geo) { if (!dCv.clientWidth) return; geo = geometri(dCv.clientWidth, dCv.clientHeight); }
    var top = 0, t, k, s, su = performance.now();
    for (var j = parca.length - 1; j >= 0; j--) if (su - parca[j].dogum > parca[j].T * 1000) parca.splice(j, 1);
    for (t in c.olay) for (k = 0; k < D; k++) top += c.olay[t].b[k] + c.olay[t].a[k];
    kuant += 0.05 * (Math.max(0.01, top / 160) - kuant);
    for (k = 0; k < NV; k++) for (var y = 0; y < 2; y++) {
      s = y ? 'a' : 'b';
      var L = boy(s, k, geo), yy = geo.y(s, k), x1 = geo.x0 + 12 + L;
      [['ekle', 3], ['iptal', 3], ['hayalet', 3], ['dolum', 4], ['yenile', 2]].forEach(function (z) {
        var n = Math.min(z[1], yuvarla(c.olay[z[0]][s][k] / kuant)); if (z[0] === 'dolum' && c.olay.dolum[s][k] > 0) isik[s][k] = 1;
        for (var q = 0; q < n && parca.length < 1400; q++) parca.push({ dogum: su, tip: z[0], s: s, k: k, x: x1, y: yy + (rnd() - 0.5) * geo.rowH * 0.5, t: 0, T: z[0] === 'dolum' ? 0.9 : 0.75, ox: (rnd() - 0.3) * 60 });
      });
    }
    if (akis.al + akis.sat > 0) for (var i = 0; i < Math.min(6, Math.round((akis.al + akis.sat) / (kuant * 4))); i++) parca.push({ dogum: su, tip: 'islem', s: rnd() < akis.al / (akis.al + akis.sat) ? 'a' : 'b', k: 0, x: geo.x0 + 10, y: geo.yc, t: 0, T: 0.6, ox: 0 });
  }

  /* ---------- defter dokusu ---------- */
  function dokuCiz(dt) {
    var o = olcu(dCv), G = geo = geometri(o.w, o.h), g = dg, k, s;
    g.clearRect(0, 0, G.w, G.h);
    var bg = g.createRadialGradient(G.x0 + G.LW * 0.3, G.yc, 10, G.x0 + G.LW * 0.3, G.yc, G.h); bg.addColorStop(0, '#0d1320'); bg.addColorStop(1, '#05070b'); g.fillStyle = bg; g.fillRect(0, 0, G.w, G.h);
    for (k = 0; k < D; k++) { isik.b[k] *= Math.exp(-dt * 2.5); isik.a[k] *= Math.exp(-dt * 2.5); }
    var sn = secim.tur === 'noron' ? org.noron[secim.i] : null;
    if (sn && sn.g.kitap) { g.fillStyle = 'rgba(199,182,255,0.045)'; for (var y2 = 0; y2 < 2; y2++) { s = y2 ? 'a' : 'b'; var ya = G.y(s, sn.g.b0), yb = G.y(s, Math.min(NV, sn.g.b1) - 1); g.fillRect(G.x0 - 6, Math.min(ya, yb) - G.rowH / 2, G.LW + 30, Math.abs(yb - ya) + G.rowH); } }
    // kademe hücreleri
    for (k = 0; k < NV; k++) for (var z = 0; z < 2; z++) {
      s = z ? 'a' : 'b';
      var c = org.doku[s][k], renk = s === 'a' ? C.satis : C.alis, L = boy(s, k, G), yy = G.y(s, k), h = Math.max(2, G.rowH * 0.74), x = G.x0 + 12;
      if (L > 1) {
        var gr = g.createLinearGradient(x, 0, x + L, 0); gr.addColorStop(0, rgba(renk, 0.06 + 0.22 * c.gerceklik)); gr.addColorStop(1, rgba(renk, 0.2 + 0.45 * c.gerceklik));
        kapsul(g, x, yy - h / 2, L, h); g.fillStyle = gr; g.fill();
        g.lineWidth = 0.5 + 2 * c.tutunma; g.strokeStyle = rgba(renk, 0.35 + 0.4 * c.tutunma); g.stroke();
        if (isik[s][k] > 0.02) { g.fillStyle = rgba(C.dolum, 0.5 * isik[s][k]); g.fill(); }
        if (c.etiket) { g.setLineDash([2, 3]); g.strokeStyle = rgba(C.hayalet, 0.8); g.lineWidth = 1; kapsul(g, x - 2, yy - h / 2 - 2, L + 4, h + 4); g.stroke(); g.setLineDash([]); }
        var cr = Math.min(h * 0.28, 4); g.fillStyle = rgba(C.metin, 0.2 + 0.7 * c.gerceklik); g.beginPath(); g.arc(x + Math.min(L - cr - 2, h * 0.6), yy, cr, 0, 6.283); g.fill();
      }
      if (secim.tur === 'kademe' && secim.s === s && secim.k === k) { g.strokeStyle = rgba(C.metin, 0.9); g.lineWidth = 1; g.strokeRect(G.x0 - 4, yy - G.rowH / 2, G.LW + 24, G.rowH); }
      if (k % 5 === 4 && son && son.mid > 0) { g.fillStyle = rgba(C.sessiz, 0.9); g.font = '10px JetBrains Mono, Consolas, monospace'; g.textAlign = 'right'; g.fillText(say(son.mid * (1 + (s === 'a' ? 1 : -1) * (k + 1) / 1e4), 1), G.x0 - 8, yy + 3); }
    }
    // orta fiyat ekseni
    g.strokeStyle = 'rgba(232,235,242,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(G.x0 - 4, G.yc); g.lineTo(G.x0 + G.LW + 20, G.yc); g.stroke();
    if (son && son.mid > 0) { g.fillStyle = rgba(C.metin, 0.95); g.font = '600 11px JetBrains Mono, Consolas, monospace'; g.textAlign = 'right'; g.fillText(say(son.mid, 1), G.x0 - 8, G.yc + 4); }
    g.textAlign = 'left'; g.font = '600 9.5px Inter, system-ui, sans-serif'; g.fillStyle = rgba(C.satis, 0.7); g.fillText('SATIŞ KADEMELERİ ↑', G.x0 + 12, 14); g.fillStyle = rgba(C.alis, 0.7); g.fillText('ALIŞ KADEMELERİ ↓', G.x0 + 12, G.h - 30);
    // parçacıklar
    for (var i = parca.length - 1; i >= 0; i--) {
      var p = parca[i], u = (performance.now() - p.dogum) / 1000 / p.T; if (u >= 1) { parca.splice(i, 1); continue; }
      var e = u * u * (3 - 2 * u), rk = p.s === 'a' ? C.satis : C.alis;
      if (p.tip === 'ekle') { g.fillStyle = rgba(rk, 0.8 * (1 - u)); g.beginPath(); g.arc(p.x + 50 * (1 - e) + p.ox * 0.2, p.y, 1.6, 0, 6.283); g.fill(); }
      else if (p.tip === 'iptal') { g.fillStyle = rgba(rk, 0.55 * (1 - u)); g.beginPath(); g.arc(p.x + 46 * e + p.ox * 0.3, p.y - 6 * e, 1.4, 0, 6.283); g.fill(); }
      else if (p.tip === 'hayalet') { g.strokeStyle = rgba(C.hayalet, 0.9 * (1 - u)); g.lineWidth = 1; g.beginPath(); g.arc(p.x + 6, p.y, 2 + 7 * e, 0, 6.283); g.stroke(); }
      else if (p.tip === 'yenile') { g.strokeStyle = rgba(C.yenile, 0.8 * (1 - u)); g.lineWidth = 1.5; g.beginPath(); g.arc(p.x - 2, p.y, 3 + 4 * e, -1.2, 1.2); g.stroke(); }
      else if (p.tip === 'dolum') { var tx = G.x0 + 10, ty = G.yc; g.fillStyle = rgba(C.dolum, 0.95 * (1 - u * 0.6)); g.beginPath(); g.arc(p.x + (tx - p.x) * e, p.y + (ty - p.y) * e, 2, 0, 6.283); g.fill(); }
      else if (p.tip === 'islem') { var yy2 = G.yc + (p.s === 'a' ? -1 : 1) * G.rowH * 2 * e; g.fillStyle = rgba(C.dolum, 0.9 * (1 - u)); g.beginPath(); g.arc(G.x0 + 10 + 30 * e, yy2, 2.5 * (1 - u) + 1, 0, 6.283); g.fill(); }
    }
    noronCiz(g, G);
  }
  function kapsul(g, x, y, w, h) { var r = Math.min(h / 2, w / 2); g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + h / 2, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h); g.arc(x + r, y + h / 2, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); }

  /* ---------- nöronlar ve dendritler ---------- */
  function noronCiz(g, G) {
    org.noron.forEach(function (n, i) {
      var x = G.xn, y = G.ny(i), sec = secim.tur === 'noron' && secim.i === i, renk = DR[n.durum] || C.noron;
      var kitapAktif = 0; for (var j = 2; j <= 10; j++) kitapAktif += n.R[j].a; kitapAktif /= 9;
      var hedefler = [];
      if (n.g.kitap) for (var k = n.g.b0; k < Math.min(NV, n.g.b1); k += Math.max(1, Math.round((n.g.b1 - n.g.b0) / 4))) { hedefler.push([G.x0 + 14 + Math.min(boy('a', k, G), G.LW * 0.9), G.y('a', k)]); hedefler.push([G.x0 + 14 + Math.min(boy('b', k, G), G.LW * 0.9), G.y('b', k)]); }
      if (n.g.akis) hedefler.push([G.x0 + 30, G.yc]);
      hedefler.forEach(function (h) {
        var a = (sec ? 0.35 : 0.08) + 0.4 * kitapAktif;
        g.strokeStyle = rgba(renk, a); g.lineWidth = sec ? 1.1 : 0.7;
        g.beginPath(); g.moveTo(x - 14, y); g.bezierCurveTo(x - (x - h[0]) * 0.45, y, h[0] + (x - h[0]) * 0.35, h[1], h[0], h[1]); g.stroke();
        g.fillStyle = rgba(renk, a + 0.2); g.beginPath(); g.arc(h[0], h[1], 1.5, 0, 6.283); g.fill();
      });
      var ca = Math.min(1, Math.abs(n.Ca) / 3), r = 12;
      var hale = g.createRadialGradient(x, y, r * 0.5, x, y, r * (2 + 2.5 * ca)); hale.addColorStop(0, rgba(renk, 0.35 * (0.3 + ca))); hale.addColorStop(1, rgba(renk, 0)); g.fillStyle = hale; g.beginPath(); g.arc(x, y, r * (2 + 2.5 * ca), 0, 6.283); g.fill();
      var soma = g.createRadialGradient(x - 3, y - 3, 1, x, y, r); soma.addColorStop(0, rgba(C.metin, 0.9 - 0.5 * n.mito.hasar)); soma.addColorStop(0.45, rgba(renk, 0.85 - 0.4 * n.mito.hasar)); soma.addColorStop(1, rgba(renk, 0.25)); g.fillStyle = soma; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      g.strokeStyle = rgba(C.dolum, 0.85); g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 4, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, n.mito.ATP / 2)); g.stroke();
      if (sec) { g.strokeStyle = rgba(C.metin, 0.8); g.lineWidth = 1; g.beginPath(); g.arc(x, y, r + 8, 0, 6.283); g.stroke(); }
      g.textAlign = 'left'; g.font = '600 11px Inter, system-ui, sans-serif'; g.fillStyle = rgba(C.metin, 0.92); g.fillText(n.ad, x + r + 14, y - 3);
      g.font = '500 10px JetBrains Mono, Consolas, monospace'; g.fillStyle = rgba(renk, 0.95); g.fillText(n.durum + '  ↑' + Math.round(n.p * 100) + '%', x + r + 14, y + 10);
    });
  }

  /* ---------- mikroskop: hücrenin içi ---------- */
  function mikroCiz() {
    var o = olcu(mCv), g = mg, w = o.w, h = o.h; g.clearRect(0, 0, w, h);
    if (secim.tur === 'noron') noronMikro(g, w, h, org.noron[secim.i]); else kademeMikro(g, w, h, org.doku[secim.s][secim.k]);
  }
  function noronMikro(g, w, h, n) {
    var cx = w * 0.42, cy = h * 0.52, R = Math.min(w * 0.3, h * 0.4), renk = DR[n.durum] || C.noron, i, a;
    var zemin = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); zemin.addColorStop(0, 'rgba(30,38,58,0.9)'); zemin.addColorStop(1, 'rgba(14,18,28,0.95)'); g.fillStyle = zemin; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.fill();
    // kalsiyum bulutu (süreklilik)
    var ca = Math.max(-1, Math.min(1, n.Ca / 3)), cr = R * (0.3 + 0.55 * Math.abs(ca)), cc = ca >= 0 ? C.alis : C.satis;
    var bulut = g.createRadialGradient(cx, cy, 0, cx, cy, cr); bulut.addColorStop(0, rgba(cc, 0.28 * Math.abs(ca) + 0.04)); bulut.addColorStop(1, rgba(cc, 0)); g.fillStyle = bulut; g.beginPath(); g.arc(cx, cy, cr, 0, 6.283); g.fill();
    // mitokondriler (ATP)
    for (i = 0; i < 3; i++) {
      var mx = cx - R * 0.55 + i * R * 0.14, my = cy - R * 0.42 + i * R * 0.2, dol = Math.min(1, n.mito.ATP / 2);
      g.save(); g.translate(mx, my); g.rotate(0.6 + i * 0.4); g.beginPath(); g.ellipse(0, 0, R * 0.13, R * 0.06, 0, 0, 6.283); g.strokeStyle = rgba(C.dolum, 0.7); g.lineWidth = 1.2; g.stroke();
      g.fillStyle = rgba(C.dolum, 0.15 + 0.55 * dol); g.beginPath(); g.ellipse(0, 0, R * 0.13 * dol + 1, R * 0.05, 0, 0, 6.283); g.fill(); g.restore();
    }
    // ROS lekeleri ve hasar çatlakları
    var nRos = Math.min(40, Math.round(n.mito.ROS * 25));
    for (i = 0; i < nRos; i++) { a = hash(i) * 6.283; var rr = R * (0.2 + 0.7 * hash(i + 50)); g.fillStyle = 'rgba(255,90,90,0.7)'; g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.3, 0, 6.283); g.fill(); }
    if (n.mito.hasar > 0.02) { g.strokeStyle = 'rgba(0,0,0,' + (0.7 * n.mito.hasar) + ')'; g.lineWidth = 1.5; for (i = 0; i < 4; i++) { a = hash(i + 9) * 6.283; g.beginPath(); g.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + 0.2) * R * 0.6, cy + Math.sin(a + 0.25) * R * 0.6); g.lineTo(cx + Math.cos(a - 0.1) * R * 0.4, cy + Math.sin(a - 0.1) * R * 0.4); g.stroke(); } }
    // çekirdek: transkripsiyon faktörleri halkaları
    var nr = R * 0.27, TF = n.cekirdek.TF;
    g.fillStyle = 'rgba(58,48,92,0.9)'; g.beginPath(); g.arc(cx + R * 0.08, cy + R * 0.05, nr, 0, 6.283); g.fill(); g.strokeStyle = rgba(C.noron, 0.6); g.lineWidth = 1; g.stroke();
    [[TF.gurultu, C.hayalet], [TF.trend, C.dolum], [TF.aclik, C.soluk]].forEach(function (x, j) { g.strokeStyle = rgba(x[1], 0.9); g.lineWidth = 2.2; g.beginPath(); g.arc(cx + R * 0.08, cy + R * 0.05, nr - 4 - j * 4, -Math.PI / 2, -Math.PI / 2 + 6.283 * x[0]); g.stroke(); });
    g.fillStyle = rgba(C.metin, 0.7); g.font = '600 9px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('ÇEKİRDEK', cx + R * 0.08, cy + R * 0.05 + 3);
    // zar ve reseptörler
    g.strokeStyle = rgba(renk, 0.75); g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
    g.strokeStyle = rgba(renk, 0.25); g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, R + 4, 0, 6.283); g.stroke();
    for (i = 0; i < 12; i++) {
      var r = n.R[i], ang = -Math.PI / 2 + i * 6.283 / 12, kr = KANAL_RENK[HUCRE.RESEPTOR[i].kanal];
      g.save(); g.translate(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); g.rotate(ang + Math.PI / 2);
      g.fillStyle = rgba(kr, 0.15 + 0.8 * r.o * r.rho); g.strokeStyle = rgba(kr, 0.9); g.lineWidth = 0.6 + 1.8 * r.rho;
      g.beginPath(); if (g.roundRect) g.roundRect(-4, -11, 8, 22, 3); else g.rect(-4, -11, 8, 22); g.fill(); g.stroke();
      g.restore();
      g.fillStyle = rgba(C.soluk, 0.85); g.font = '9px JetBrains Mono, Consolas, monospace'; g.textAlign = 'center';
      g.fillText(String(i + 1), cx + Math.cos(ang) * (R + 20), cy + Math.sin(ang) * (R + 20) + 3);
    }
    // iyon kanalı akıları: içeri (yukarı), dışarı (aşağı), şant
    [[n.kanal.up, C.alis, Math.PI * 0.82], [n.kanal.dn, C.satis, Math.PI * 1.18], [n.kanal.sh, C.hayalet, Math.PI * 1.5 + 0.35]].forEach(function (x) {
      var aa = x[2], ux = Math.cos(aa), uy = Math.sin(aa), ww = 1 + 5 * Math.min(1, x[0]);
      g.strokeStyle = rgba(x[1], 0.85); g.lineWidth = ww; g.beginPath(); g.moveTo(cx + ux * (R + 26), cy + uy * (R + 26)); g.lineTo(cx + ux * (R - 18), cy + uy * (R - 18)); g.stroke();
    });
    // akson ve çıktı
    var ax = cx + R, ay = cy; g.strokeStyle = rgba(renk, 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.bezierCurveTo(ax + 30, ay, ax + 30, ay - 20, w - 110, ay - 20); g.stroke();
    g.textAlign = 'left'; g.fillStyle = rgba(renk, 1); g.font = '700 14px Inter, system-ui, sans-serif'; g.fillText(n.durum, w - 104, ay - 16);
    g.fillStyle = rgba(C.metin, 0.85); g.font = '500 11px JetBrains Mono, Consolas, monospace'; g.fillText('p(↑) ' + say(n.p * 100, 1) + '%', w - 104, ay + 2);
    // zar potansiyeli izi
    var iz = n.gecmis, x0 = 16, y0 = h - 30, iw = w * 0.36; g.strokeStyle = 'rgba(232,235,242,0.12)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + iw, y0); g.stroke();
    g.strokeStyle = rgba(renk, 0.9); g.lineWidth = 1.4; g.beginPath(); iz.forEach(function (v, j) { var xx = x0 + j / Math.max(1, iz.length - 1) * iw, yy = y0 - v * 18; if (j) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke();
    g.fillStyle = rgba(C.sessiz, 1); g.font = '9.5px Inter, system-ui, sans-serif'; g.fillText('zar potansiyeli V (son 60 sn)', x0, h - 8);
  }
  function kademeMikro(g, w, h, c) {
    var renk = c.yan === 'a' ? C.satis : C.alis, cx = w * 0.42, cy = h * 0.5, L = w * 0.62, H2 = h * 0.42, x = cx - L / 2, y = cy - H2 / 2, i;
    kapsul(g, x, y, L, H2); var gr = g.createLinearGradient(x, 0, x + L, 0); gr.addColorStop(0, rgba(renk, 0.08)); gr.addColorStop(1, rgba(renk, 0.3)); g.fillStyle = gr; g.fill();
    g.lineWidth = 1 + 6 * c.tutunma; g.strokeStyle = rgba(renk, 0.8); g.stroke();
    if (c.etiket) { g.setLineDash([4, 5]); g.lineWidth = 1.5; g.strokeStyle = rgba(C.hayalet, 0.9); kapsul(g, x - 6, y - 6, L + 12, H2 + 12); g.stroke(); g.setLineDash([]); }
    var nPar = Math.min(160, Math.round(Math.sqrt(c.q) * 12));
    for (i = 0; i < nPar; i++) { var px = x + H2 / 2 + hash(i) * (L - H2), py = y + H2 * (0.18 + 0.64 * hash(i + 77)); g.fillStyle = rgba(renk, 0.35 + 0.5 * c.gerceklik * hash(i + 3)); g.beginPath(); g.arc(px, py, 1.6, 0, 6.283); g.fill(); }
    g.fillStyle = rgba(C.metin, 0.25 + 0.7 * c.gerceklik); g.beginPath(); g.arc(x + H2 * 0.6, cy, H2 * 0.18, 0, 6.283); g.fill();
    g.fillStyle = rgba(C.metin, 0.9); g.font = '600 11px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText((c.yan === 'a' ? 'SATIŞ' : 'ALIŞ') + ' · ' + c.k + '–' + (c.k + 1) + ' bp', cx, y - 12);
    var olay = [['ekle', C.alis], ['iptal', C.soluk], ['dolum', C.dolum], ['hayalet', C.hayalet], ['yenile', C.yenile]], en = 1e-9;
    olay.forEach(function (o) { en = Math.max(en, c.ew[o[0]]); });
    olay.forEach(function (o, j) { var bx = x + j * (L / 5) + 6, bw = L / 5 - 12, bh = 34 * c.ew[o[0]] / en; g.fillStyle = rgba(o[1], 0.8); g.fillRect(bx, h - 22 - bh, bw, bh); g.fillStyle = rgba(C.soluk, 1); g.font = '9.5px Inter, system-ui, sans-serif'; g.fillText(o[0], bx + bw / 2, h - 8); });
  }

  /* ---------- organel tabloları ---------- */
  function cubuk(ad, deger, en, metin, renk, iki) {
    var v = iki ? Math.max(-1, Math.min(1, deger / en)) : Math.max(0, Math.min(1, deger / en));
    var stil = iki ? (v >= 0 ? 'left:50%;width:' + (v * 50) + '%' : 'left:' + (50 + v * 50) + '%;width:' + (-v * 50) + '%') : 'width:' + (v * 100) + '%';
    return '<div class="satir"><span title="' + ad + '">' + ad + '</span><div class="yol"><i style="' + stil + ';background:' + rgba(renk, 0.85) + '"></i></div><span class="deger">' + metin + '</span></div>';
  }
  function bolum(ad, ek, icerik, formul) { return '<div class="org"><h4>' + ad + (ek ? '<em>' + ek + '</em>' : '') + '</h4>' + (formul ? '<div class="formul">' + formul + '</div>' : '') + icerik + '</div>'; }
  function tablolar() {
    var el = $('organeller');
    if (secim.tur === 'noron') {
      var n = org.noron[secim.i], g = n.g, m = n.mito, c = n.cekirdek, me = n.mekano, x = '';
      $('secAd').textContent = n.ad + ' nöronu'; $('secAlt').textContent = (g.kitap ? 'alıcı alanı ' + g.b0 + '–' + g.b1 + ' bp' : 'yalnız işlem akışı') + (g.akis ? '' : ' · işlem akışını okumaz') + ' · hacim ufku ' + g.H + ' BTC';
      x += bolum('ZAR RESEPTÖRLERİ', 'o = L̂ⁿ/(1+L̂ⁿ) · ρ yoğunluk', n.R.map(function (r, i) { var R = HUCRE.RESEPTOR[i]; return cubuk((i + 1) + ' · ' + R.ad, r.o * r.rho, 1, say(r.o, 2) + '·' + say(r.rho, 2), KANAL_RENK[R.kanal]); }).join(''), 'ligand defter olayından gelir; sürekli uyarılan reseptör içeri alınır (ρ düşer), uyaran kalkınca geri döner');
      x += bolum('İYON KANALLARI', 'V* = (g↑ − g↓)/(g↑ + g↓ + gş + gL)', cubuk('g↑ yukarı kanalı', n.kanal.up, 3, say(n.kanal.up, 2), C.alis) + cubuk('g↓ aşağı kanalı', n.kanal.dn, 3, say(n.kanal.dn, 2), C.satis) + cubuk('gş şant (gürültü + denge)', n.kanal.sh, 3, say(n.kanal.sh, 2), C.hayalet) + cubuk('V zar potansiyeli (yön)', n.V, 1, say(n.V, 2), n.V >= 0 ? C.alis : C.satis, true) + cubuk('G etkinlik / ortalaması', n.G / (n.Gort + 1e-9), 2, say(n.G / (n.Gort + 1e-9), 2), C.metin), 'bölücü normalizasyon: iki taraf birden güçlüyse şant V\'yi sıfıra çeker (denge); etkinlik düşükse (sakin) G küçülür');
      x += bolum('MEKANORESEPTÖR', 'λ = cov(ΔP, F)/var(F)', cubuk('λ fiyat tepkisi (bp/BTC)', me.lambda, Math.max(0.05, me.lambda * 2), say(me.lambda, 3), C.dolum) + cubuk('A emilim', me.A, 1, say(me.A, 2), C.dolum) + cubuk('F saldırgan akış (BTC)', me.F, Math.max(1, me.Fort * 3), say(me.F, 2), me.F >= 0 ? C.alis : C.satis, true), 'emilim A = 1 − ΔP·sgn(F)/|λF|: akış gelir ama fiyat beklenen kadar gitmezse karşı taraf emiyordur');
      x += bolum('KALSİYUM', 'dCa/dt = −Ca/τ + κ·V·G', cubuk('Ca²⁺ süreklilik', n.Ca, 3, say(n.Ca, 2), n.Ca >= 0 ? C.alis : C.satis, true), 'yönlü baskının yavaş integrali: τ = ' + g.tauCa + ' sn');
      x += bolum('MİTOKONDRİ', 'ATP · ROS · hasar', cubuk('ATP enerji', m.ATP, 2, say(m.ATP, 2), C.dolum) + cubuk('ROS', m.ROS, 1.5, say(m.ROS, 2), [255, 90, 90]) + cubuk('hasar → güveni büzer', m.hasar, 1, say(m.hasar, 2), [255, 90, 90]), 'ATP doğru tahminden gelir, reseptör ve etkinlik harcar; ROS olağan üstü hayalet ve yanlış tahminden doğar; hasar p\'yi 0,5\'e doğru büzer (kalibrasyon)');
      x += bolum('ÇEKİRDEK', 'gen düzenleme ağı', cubuk('TF gürültü', c.TF.gurultu, 1, say(c.TF.gurultu, 2), C.hayalet) + cubuk('TF trend', c.TF.trend, 1, say(c.TF.trend, 2), C.dolum) + cubuk('TF açlık', c.TF.aclik, 1, say(c.TF.aclik, 2), C.soluk) + cubuk('ifade: dolum reseptörü', c.ifade.guvenDolum, 1, say(c.ifade.guvenDolum, 2), C.dolum) + cubuk('ifade: derinlik reseptörü', c.ifade.derinlik, 1, say(c.ifade.derinlik, 2), C.alis) + cubuk('ifade: kalsiyum kazancı', c.ifade.kalsiyum, 1, say(c.ifade.kalsiyum, 2), C.noron) + cubuk('reseptör yoğunluk tavanı', c.ifade.reseptorYogunluk, 1, say(c.ifade.reseptorYogunluk, 2), C.soluk),
        'genom: Hill n ' + say(g.hill, 1) + ' · τm ' + g.tauM + ' · τCa ' + g.tauCa + ' · κ ' + g.kappa + ' · η ' + g.eta + ' · duyarsızlaşma ' + g.duyar);
      var wAd = ['sabit', 'V yön', 'Ca süreklilik', 'emilim (ters)', 'gerçeklik dengesi'];
      x += bolum('SİNAPSLAR', 'Δw = η·kapı·(y − p)·iz', n.sinaps.w.map(function (w, i) { return cubuk(wAd[i], w, 4, say(w, 2), w >= 0 ? C.alis : C.satis, true); }).join('') + cubuk('dopamin (son RPE)', n.dopamin, 0.3, say(n.dopamin, 3), n.dopamin >= 0 ? C.dolum : C.soluk, true), 'sonuç ' + g.H + ' BTC hacim sonra gelir; şaşırtıcı sonuç öğrenmeyi açar');
      x += bolum('AKSON · KARNE', '', '<div class="kucuk">durum <b>' + n.durum + '</b> · p(yukarı) ' + say(n.p * 100, 1) + '% · ' + n.karne.n + ' puanlı tahmin · ortalama log-skor ' + (n.karne.n ? say(n.karne.top / n.karne.n * 1000, 2) + '‰' : '—') + '</div><div class="kucuk" style="margin-top:6px">Karne 0\'ın altındaysa hücre yazı-turadan iyi değildir; bu ekran onu saklamaz.</div>');
      el.innerHTML = x;
    } else {
      var k = org.doku[secim.s][secim.k];
      $('secAd').textContent = (k.yan === 'a' ? 'Satış' : 'Alış') + ' kademe hücresi · ' + k.k + '–' + (k.k + 1) + ' bp';
      $('secAlt').textContent = son && son.mid > 0 ? 'fiyat ≈ ' + say(son.mid * (1 + (k.yan === 'a' ? 1 : -1) * (k.k + 0.5) / 1e4), 1) + ' · ' + (son.kullanilan ? son.kullanilan.length : 0) + ' borsanın toplamı' : '';
      el.innerHTML = bolum('ZAR · STOK', '', cubuk('bekleyen likidite (BTC)', k.q, Math.max(1, k.q * 1.5), say(k.q, 2), k.yan === 'a' ? C.satis : C.alis) + cubuk('etkin likidite (gerçeklik ağırlıklı)', k.qEtkin, Math.max(1, k.q * 1.5), say(k.qEtkin, 2), C.metin) + cubuk('tutunma (zar kalınlığı)', k.tutunma, 1, say(k.tutunma, 2), C.yenile), 'tutunma = önceki derinliğin iptal ve dolumdan sağ kalan payı (10 sn ortalama)')
        + bolum('METABOLİZMA · OLAY HIZI', 'BTC/sn, 10 sn', cubuk('ekleme', k.ew.ekle, Math.max(1e-6, k.ew.ekle, k.ew.iptal) * 1.2, say(k.ew.ekle, 2), C.alis) + cubuk('iptal', k.ew.iptal, Math.max(1e-6, k.ew.ekle, k.ew.iptal) * 1.2, say(k.ew.iptal, 2), C.soluk) + cubuk('dolum (tüketim)', k.ew.dolum, Math.max(1e-6, k.ew.dolum) * 1.5, say(k.ew.dolum, 3), C.dolum) + cubuk('hayalet', k.ew.hayalet, Math.max(1e-6, k.ew.iptal) * 1.2, say(k.ew.hayalet, 2), C.hayalet) + cubuk('yenilenme (gizli likidite)', k.ew.yenile, Math.max(1e-6, k.ew.yenile) * 1.5, say(k.ew.yenile, 3), C.yenile) + cubuk('devir hızı (1/sn)', k.devir, Math.max(1, k.devir * 1.5), say(k.devir, 2), C.metin))
        + bolum('BAĞIŞIKLIK', '', cubuk('gerçeklik = 1 − hayalet/iptal', k.gerceklik, 1, say(k.gerceklik, 2), C.metin) + '<div class="kucuk">' + (k.etiket ? '<b style="color:#a98bff">Şüpheli etiketli</b>: likidite sürekli titriyor ve hızla dönüyor; nöronlara indirimli gider.' : 'Etiket yok: likidite olağan davranıyor.') + ' Hayalet, manipülasyon kanıtı değildir; piyasa yapıcıların teklif güncellemesi de böyle görünür.</div>');
    }
  }

  /* ---------- üst çubuk ---------- */
  function ust() {
    if (son && son.mid > 0) $('fiyat').textContent = say(son.mid, 1);
    var v = HUCRE.gorus(org), renk = DR[v.durum] || C.noron;
    $('gorus').textContent = (v.durum || '—') + ' · ' + Math.round(v.pay * 100) + '%'; $('gorus').style.color = rgba(renk, 1); $('gorus').style.borderColor = rgba(renk, 0.45);
    $('noktalar').innerHTML = org.noron.map(function (n) { return '<i title="' + n.ad + ': ' + n.durum + '" style="background:' + rgba(DR[n.durum] || C.noron, 0.95) + '"></i>'; }).join('');
    if (son) $('kaynak').textContent = 'birleşik defter · ' + son.kullanilan.length + '/' + Object.keys(son.borsa).length + ' borsa · ' + parca.length + ' parçacık';
  }

  /* ---------- etkileşim ve döngü ---------- */
  dCv.addEventListener('click', function (e) {
    if (!geo) return;
    var r = dCv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, G = geo;
    for (var i = 0; i < org.noron.length; i++) if (Math.hypot(x - G.xn, y - G.ny(i)) < 22 || (x > G.xn && x < G.xn + 130 && Math.abs(y - G.ny(i)) < 14)) { secim = { tur: 'noron', i: i }; tablolar(); return; }
    if (x < G.x0 + G.LW + 30) { var d = (y - G.yc) / G.rowH, k = Math.round(Math.abs(d)) - 1; if (k >= 0 && k < NV) { secim = { tur: 'kademe', s: d < 0 ? 'a' : 'b', k: k }; tablolar(); } }
  });
  // çizim 24 kare/sn ile sınırlı: 60 kare/sn bu makinede işlemciyi doldurup defter servisini aç bırakıyordu
  var KARE_MS = 1000 / 24;
  function dongu(su) {
    requestAnimationFrame(dongu);
    if (sonKare && su - sonKare < KARE_MS) return;
    var dt = sonKare ? Math.min(0.1, (su - sonKare) / 1000) : 0.016; sonKare = su; zaman += dt;
    try { dokuCiz(dt); mikroCiz(); } catch (e) { console.error(e); }
  }
  setInterval(function () { try { tablolar(); ust(); } catch (e) { console.error(e); } }, 400);
  baglan(); requestAnimationFrame(dongu);
  window.HM = { org: org, parca: function () { return parca; }, kuant: function () { return kuant; }, NV: function () { return NV; } };
})();
