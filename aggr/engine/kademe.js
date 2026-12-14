  /* =========================== KADEME PROFİLİ: birleşik defter fiyatın hizasında, grafiğin sağ kenarında =========================== */
  // İlke: mumlar korunur. Kademe profili mumların bittiği yerin sağındaki boş gelecek alanında, ince ve yarı saydam çizgilerdir;
  // fare üstünde gezerken hiçbir rakam yazılmaz. Bir kademeye TIKLANINCA o fiyattan sola, mumlara doğru ince bir ışın uzanır ve
  // yanında küçük bir kart açılır (tutar, yaş, gerçekleşen hacim, emilim). Kart: İğnele (kalıcı ışın, sembol başına saklanır),
  // Yaklaşınca haber ver, Kapat. Boşa tıklanınca iğnelenmemiş seçim kapanır. Çubuklar üstel yumuşatılır: titremez, süzülür.
  // Sağdaki ince şerit o fiyatta gerçekleşen hacimdir (son ~10 dk, sönümlü); en koyu çentik POC.
  // v47: KALICI TABAN. Defter, grafiğin zaman diliminden ve görünen aralıktan bağımsız, sabit ince kovalarla (fiyatın ~%0,005'i)
  // fiyatın ±%6'sında sürekli izlenir. Zaman dilimi ya da yakınlaştırma değişince yalnız ekran satırı (birkaç taban kovanın toplamı)
  // değişir; kademelerin yaşı, yumuşatması ve iğneler korunur. Kademe sönmez: duran emir durdukça görünür.
  var kd = { taban: 0, ref: 0, adim: 0, m: 1, iz: new AkKademe(60000), ayak: null, kisa: null, t: 0, cizT: 0, hazir: false, fare: null, bolge: null, satir: null, sec: null, kart: null, kartT: 0, alarmT: {}, animZ: 0, izK: new AkKademe(60000), tabanK: 0, tK: 0, kaba: false, olay: [], medB: 0, medT: 0, gecmis: null, gecmisT: 0, kalib: null, kalibN: -1, profil: null, profilN: -1, temas: null };
  function kdSifirla() { kd.taban = 0; kd.tabanK = 0; kd.adim = 0; kd.iz = new AkKademe(60000); kd.izK = new AkKademe(60000); kd.ayak = kd.kisa = null; kd.hazir = false; kd.satir = null; kd.olay = []; kd.gecmis = null; kd.kalib = null; kd.kalibN = -1; kd.profil = null; kd.profilN = -1; kd.temas = null; kdSecKapat(); }
  /** her işlem (bütün borsalar) ayak izine: 10 dk yarı ömür (profil) ve 20 sn yarı ömür (emilim için anlık çarpma) */
  function kdIslem(px, usdv, yon, ts) {
    if (!(px > 0) || !(usdv > 0)) return;
    if (!kd.ayak || px < kd.ayak.ref * 0.7 || px > kd.ayak.ref * 1.3) { var a = niceStep(px * 0.00005); kd.ayak = new AkAyak(a, 600000); kd.ayak.ref = px; kd.kisa = new AkAyak(a, 20000); }
    kd.ayak.ekle(px, usdv, yon, ts); kd.kisa.ekle(px, usdv, yon, ts);
  }
  function kdPinler() { var P = ui.kdPin || (ui.kdPin = {}); return P[SEM.base] || (P[SEM.base] = []); }
  /** taban defteri: en çok 200 ms'de bir, fiyatın ±%6'sı, sabit kova. Ekran satırı = m taban kova. */
  function kdVeri(C, S) {
    var mid = sonFiyat.p > 0 ? sonFiyat.p : C.fiyat, su = perf(), t = simdi();
    if (!(mid > 0)) return;
    if (!kd.taban || mid < kd.ref * 0.7 || mid > kd.ref * 1.3) { kd.taban = Math.max(niceStep(mid * 0.00005), 1 / (SEM.tick || 1e8)); kd.ref = mid; kd.iz = new AkKademe(60000); kd.t = 0; }
    var satirPx = +S.satir || 3, hedef = (C.pHi - C.pLo) / Math.max(24, C.plotH / satirPx);
    // v49: geniş görünüm (ör. günlük) için ikinci, kaba iz: fiyatın ±%30'u, kova ≈ %0,2. İnce taban yakın görünümde kalır.
    if (!kd.tabanK || mid < kd.refK * 0.8 || mid > kd.refK * 1.2) { kd.tabanK = niceStep(mid * 0.002); kd.refK = mid; kd.izK = new AkKademe(60000); kd.tK = 0; }
    var ns = niceStep(hedef); kd.kaba = ns >= kd.tabanK * 1.5;
    kd.m = Math.max(1, Math.round(ns / (kd.kaba ? kd.tabanK : kd.taban))); kd.adim = kd.m * (kd.kaba ? kd.tabanK : kd.taban);
    if (su - kd.tK > 1000) {
      kd.tK = su; var pk = profil(mid * 0.7, mid * 1.3, kd.tabanK, S.kaynak === 'hizli'), j0 = Math.round(pk.base / kd.tabanK);
      for (var rk = 0; rk < pk.n; rk++) { if (pk.bid[rk] > 0 || kd.izK.k.has((j0 + rk) * 2)) kd.izK.yaz((j0 + rk) * 2, pk.bid[rk], t); if (pk.ask[rk] > 0 || kd.izK.k.has((j0 + rk) * 2 + 1)) kd.izK.yaz((j0 + rk) * 2 + 1, pk.ask[rk], t); }
      if (kd.kaba) kd.hazir = kd.hazir || pk.canli.length > 0;
    }
    if (kd.hazir && su - kd.t < 200) return;
    var pr = profil(mid * 0.94, mid * 1.06, kd.taban, S.kaynak === 'hizli');
    kd.t = su; kd.hazir = pr.canli.length > 0; kd.kaynak = pr.canli.length;
    if (!kd.hazir) return;
    var i0 = Math.round(pr.base / kd.taban);
    // v51: her kovaya olay izleyici (kdIzle): büyük bir kademe 8 sn içinde erirse — o fiyatta işlem olduysa YENİLDİ, olmadıysa ÇEKİLDİ
    if (su - kd.medT > 2000) { kd.medT = su; var ornek = []; kd.iz.k.forEach(function (x) { if (x.ham > 0 && ornek.length < 3000) ornek.push(x.ham); }); kd.medB = kdMedyan(ornek); }
    var esikOlay = Math.max(esikUsd(150000), 25 * (kd.medB || 0));
    for (var r = 0; r < pr.n; r++) for (var yn = 0; yn < 2; yn++) {
      var v0 = yn ? pr.ask[r] : pr.bid[r], an = (i0 + r) * 2 + yn; if (!(v0 > 0) && !kd.iz.k.has(an)) continue;
      var rc = kd.iz.yaz(an, v0, t); if (!rc || !(rc.tepe >= esikOlay || v0 >= esikOlay)) { if (rc) { if (!(rc.tepe > 0) || v0 >= rc.tepe) { rc.tepe = v0; rc.tepeT = t; } } continue; }
      var pp = (i0 + r) * kd.taban, ol = kdIzle(rc, v0, t, function () { if (!kd.kisa) return 0; var a = kd.kisa.aralik(pp, pp + kd.taban, t); return yn ? a.al : a.sat; });
      if (ol && ol.usd >= esikOlay) { ol.p = pp + kd.taban / 2; ol.yon = yn; kd.olay.push(ol); if (kd.olay.length > 300) kd.olay.splice(0, kd.olay.length - 300); }
    }
    if (kd.iz.k.size > 12000) { var a0 = i0 * 2, a1 = (i0 + pr.n) * 2; kd.iz.k.forEach(function (x, k) { if ((k < a0 || k >= a1 || x.ham <= 0) && x.v < 1) kd.iz.k.delete(k); }); }
    var adim = kd.adim, r0 = Math.floor(C.pLo / adim) - 1, r1 = Math.ceil(C.pHi / adim) + 1, n = r1 - r0 + 1;
    var S2 = { r0: r0, n: n, adim: adim, al: new Float64Array(n), sat: new Float64Array(n), kAl: new Float64Array(n), kSat: new Float64Array(n), poc: -1 };
    if (kd.ayak) {
      var en = 0;
      for (var q = 0; q < n; q++) {
        var p0 = (r0 + q) * adim, v = kd.ayak.aralik(p0, p0 + adim, t), k = kd.kisa.aralik(p0, p0 + adim, t);
        S2.al[q] = v.al; S2.sat[q] = v.sat; S2.kAl[q] = k.al; S2.kSat[q] = k.sat;
        if (v.al + v.sat > en) { en = v.al + v.sat; S2.poc = q; }
      }
      if (Math.random() < 0.02) { kd.ayak.buda(t, en * 1e-4); kd.kisa.buda(t, en * 1e-4); }
    }
    kd.satir = S2;
    var fy = sonFiyat.p;
    if (fy > 0) kdPinler().forEach(function (P) {
      if (!P.alarm) return; var yakin = Math.abs(fy - P.p) / P.p < 0.001, an = P.p.toFixed(8);
      if (yakin && !kd.alarmT[an]) { kd.alarmT[an] = 1; alarm('kademe', 'Kademeye geldi ' + fmtPx(P.p), (P.yon ? 'satış' : 'alış') + ' kademesi · şimdi ' + usd(kdTutar(P.p, P.yon)), P.yon ? T.bear : T.bull); }
      else if (!yakin && Math.abs(fy - P.p) / P.p > 0.003) delete kd.alarmT[an];
    });
  }
  /** ekran satırı r'nin (yon: 0 alış, 1 satış) toplamı: m taban kovadan; yaş = en büyük üyenin yaşı */
  function kdSatir(r, yon) {
    var o = { v: 0, ham: 0, yavas: 0, ilk: 0, en: 0 }, b0 = r * kd.m, iz = kd.kaba ? kd.izK : kd.iz;
    for (var b = b0; b < b0 + kd.m; b++) { var x = iz.k.get(b * 2 + yon); if (!x) continue; o.v += x.v; o.ham += x.ham; o.yavas += x.yavas; if (x.v > o.en) { o.en = x.v; o.ilk = x.ilk; } }
    return o;
  }
  function kdTutar(p, yon) { return kd.adim ? kdSatir(Math.floor(p / kd.adim), yon).v : 0; }
  function kdRec(p, yon) { if (!kd.adim) return null; var o = kdSatir(Math.floor(p / kd.adim), yon); return o.v > 0 ? o : null; }
  function kademeCiz(C, S) {
    kdVeri(C, S);
    var g = C.g, G = +S.gen || 110, x2 = C.xr - 2, hW = S.hacim ? 12 : 0, sol = S.yasla === 'sol', x1 = x2 - G;
    var dW = G - hW - (hW ? 5 : 0), dx0 = sol ? x1 + (hW ? hW + 5 : 0) : x1, dx1 = sol ? x2 : x2 - hW - (hW ? 5 : 0);
    var su = perf(), dt = kd.cizT ? Math.min(250, su - kd.cizT) : 16, tau = +S.yum, hareket = false, olayVar = false, t = simdi(), adim = kd.adim, m = kd.m;
    kd.cizT = su; kd.bolge = { x1: x1, x2: x2, yTop: C.yTop, yAlt: C.yAlt };
    if (!kd.hazir || !adim) return;
    var cAl = renkCoz(S.renkAl || '*bull'), cSat = renkCoz(S.renkSat || '*bear');
    var r0 = Math.floor(C.pLo / adim), r1 = Math.ceil(C.pHi / adim), L = [], vals = [], lg = [], iz = kd.kaba ? kd.izK : kd.iz;
    for (var r = r0; r <= r1; r++) for (var yon = 0; yon < 2; yon++) {
      var b0 = r * m, top = 0, ham = 0, yav = 0, en = 0, ilk = 0, enR = null;
      for (var b = b0; b < b0 + m; b++) { var x = iz.k.get(b * 2 + yon); if (!x) continue; if (iz.kay(x, dt, tau)) hareket = true; top += x.v; ham += x.ham; yav += x.yavas; if (x.v > en) { en = x.v; ilk = x.ilk; enR = x; } }
      if (top > 1) { L.push([r, yon, { v: top, ham: ham, yavas: yav, ilk: ilk, r: enR }]); vals.push(top); lg.push(Math.log(top)); }
    }
    var Z = new KdZ(lg), olcek = Math.max(1, akYuzdelik(vals, 0.97));
    kdProfilHazirla(adim); kdKalibre();
    var PR = kd.profil;
    var satY = function (r) { var a = C.y((r + 1) * adim), b = C.y(r * adim); return [Math.min(a, b), Math.abs(b - a)]; };
    g.save(); g.setLineDash([]);
    var balina = [];
    L.forEach(function (x) {
      var r = x[0], y2 = x[1], rec = x[2], yy = satY(r);
      if (yy[0] + yy[1] < C.yTop || yy[0] > C.yAlt) return;
      var h = Math.max(1.5, Math.min(5, yy[1] * 0.7)), yc = yy[0] + yy[1] / 2, fr = Math.min(1, Math.sqrt(rec.v / olcek)), w = 2 + (dW - 2) * fr;
      var c = y2 ? cSat : cAl, yas = t - rec.ilk, z = Z.z(Math.log(rec.v)), bal = z >= (+S.z || 2.2) && yas >= 30000 && (!rec.r || kdVarlik(rec.r) >= 0.6); // balina: büyük + en az 30 sn + zamanın ≥ %60'ında yerinde
      var al = (bal ? 0.95 : 0.3 + 0.5 * fr) * (yas < 5000 ? 0.65 : 1), xs = sol ? dx0 : dx1 - w, xu = sol ? dx0 + w : dx1 - w;
      g.fillStyle = rgba(c, al); g.fillRect(xs, yc - h / 2, w, h);
      if (yas >= 60000) { g.fillStyle = rgba(c, bal ? 1 : 0.7); g.fillRect(sol ? xu : xu - 1, yc - h / 2, 1, h); }
      if (bal) balina.push([rec.v, yc, xu, c, yas, (r + 0.5) * adim, y2, z, rec]);
      if (S.emilim && kd.satir) { var H = kd.satir, q2 = r - H.r0; if (q2 >= 0 && q2 < H.n) { var vur = y2 ? H.kAl[q2] : H.kSat[q2]; if (vur > esikUsd(250000) && rec.ham >= 0.5 * rec.yavas && akEmilim(vur, rec.yavas, rec.ham) >= 3) { var ex = sol ? xu + 3.5 : xu - 3.5; g.fillStyle = c; g.beginPath(); g.moveTo(ex - 2.5, yc); g.lineTo(ex, yc - 2.5); g.lineTo(ex + 2.5, yc); g.lineTo(ex, yc + 2.5); g.closePath(); g.fill(); } } }
    });
    g.font = '500 9px ' + T.font; g.textBaseline = 'bottom'; g.textAlign = sol ? 'left' : 'right';
    balina.sort(function (a, b) { return b[0] - a[0]; });
    var sonY = [];
    balina.slice(0, 4).forEach(function (b) {
      if (sonY.some(function (y) { return Math.abs(y - b[1]) < 11; })) return; sonY.push(b[1]);
      var gc = kdGuc(b[7], b[4], b[8].r ? kdVarlik(b[8].r) : 1, kd.kalib ? (b[6] ? kd.kalib.sat : kd.kalib.al).alt : 0, PR ? PR.ust(b[5]) : 0);
      g.font = (gc >= 60 ? '600 ' : '500 ') + '9px ' + T.font; g.fillStyle = rgba(b[3], 1);
      g.fillText(usd(b[0]) + ' · ' + (b[4] >= 60000 ? Math.floor(b[4] / 60000) + 'dk' : Math.round(b[4] / 1000) + 'sn'), sol ? Math.min(x2 - 22, b[2] + 3) : Math.max(x1 + 22, b[2] - 3), b[1] - 1.5);
    });
    kdGecmisYaz(balina, t);
    // hacim düğümleri (son 200 mumun hacim profili): bandın iç kenarında ince çentik; POC uzun
    if (PR && PR.adim === adim) { g.fillStyle = notr(0.45); PR.hvn.concat([PR.poc]).forEach(function (q, i, A) { var yq = satY(PR.r0 + q); if (yq[0] < C.yTop || yq[0] > C.yAlt) return; var uz = i === A.length - 1 ? 8 : 4; g.fillRect(sol ? x2 - uz : x1 - 6, yq[0] + yq[1] / 2 - 0.5, uz, 1); }); }
    // ÇEKİLDİ / YENİLDİ olayları (20 sn sönerek): çekilen = boş ok (piyasa yapıcı geri aldı), yenilen = dolu kare (piyasa yedi)
    var olayY = [];
    kd.olay.forEach(function (e) {
      var yas3 = (t - e.t) / 20000; if (yas3 > 1 || e.p < C.pLo || e.p > C.pHi) return; olayVar = true;
      var ye = C.y(e.p); if (!sonlu(ye)) return; var ec = e.tur === 'yenildi' ? (e.yon ? cSat : cAl) : T.amber, ex = x1 - 10;
      g.globalAlpha = 1 - yas3; g.strokeStyle = ec; g.fillStyle = ec; g.lineWidth = 1.2;
      if (e.tur === 'cekildi') { g.beginPath(); g.moveTo(ex - 3, ye - 3); g.lineTo(ex + 1, ye); g.lineTo(ex - 3, ye + 3); g.stroke(); }
      else if (e.tur === 'yenildi') g.fillRect(ex - 2.5, ye - 2.5, 5, 5);
      if (yas3 < 0.6 && !olayY.some(function (y) { return Math.abs(y - ye) < 11; })) { olayY.push(ye); g.font = '500 9px ' + T.font; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText((e.tur === 'cekildi' ? 'çekildi ' : e.tur === 'yenildi' ? 'yenildi ' : '') + usd(e.usd), ex - 6, ye); }
      g.globalAlpha = 1;
    });
    kdOzetCiz(C, x1, x2, cAl, cSat, t);
    var H2 = kd.satir;
    if (hW && H2 && H2.adim === adim) {
      var hmax = 1, hx = sol ? x1 : x2; for (var q = 0; q < H2.n; q++) hmax = Math.max(hmax, H2.al[q] + H2.sat[q]);
      for (q = 0; q < H2.n; q++) {
        var tp = H2.al[q] + H2.sat[q]; if (!(tp > hmax * 0.02)) continue;
        var yv = satY(H2.r0 + q), hv = Math.max(1.5, Math.min(5, yv[1] * 0.7)), wv = hW * Math.sqrt(tp / hmax);
        g.fillStyle = notr(q === H2.poc ? 0.85 : 0.25 + 0.4 * (tp / hmax)); g.fillRect(sol ? hx : hx - wv, yv[0] + yv[1] / 2 - hv / 2, wv, hv);
      }
    }
    if (S.olay && false) cekOlay.forEach(function (e) { // v51: yerini kdIzle olayları aldı
      var yas2 = (t - e.t) / 12000; if (yas2 > 1 || e.p < C.pLo || e.p > C.pHi) return;
      var ye = C.y(e.p); if (!sonlu(ye)) return;
      g.globalAlpha = 1 - yas2; g.fillStyle = e.tip === 'eklendi' ? (e.yon > 0 ? cAl : cSat) : T.amber;
      g.beginPath(); if (e.tip === 'eklendi') { g.moveTo(x1 - 8, ye + 2); g.lineTo(x1 - 5, ye - 2); g.lineTo(x1 - 2, ye + 2); } else { g.moveTo(x1 - 8, ye - 2); g.lineTo(x1 - 5, ye + 2); g.lineTo(x1 - 2, ye - 2); } g.closePath(); g.fill();
      g.globalAlpha = 1; olayVar = true;
    });
    var f = kd.fare;
    if (f && f.x >= x1 - 4 && f.x <= x2 + 2 && f.y >= C.yTop && f.y <= C.yAlt) {
      var pf = C.api.coordinateToPrice(f.y);
      if (isFinite(pf)) { var yh = satY(Math.floor(pf / adim)); g.fillStyle = notr(0.08); g.fillRect(x1 - 4, yh[0], x2 - x1 + 6, Math.max(1, yh[1])); }
    }
    kd.cAl = cAl; kd.cSat = cSat;
    kdPinler().forEach(function (P) { kdIsin(C, P, true, x1); });
    if (kd.sec && !kdPinli(kd.sec.p)) kdIsin(C, kd.sec, false, x1);
    g.restore();
    if (kd.kart && su - kd.kartT > 250) kdKartYaz();
    if (kd.temas && kd.sec) kdTemasCiz(C);
    if (hareket) kdAnim(100); else if (olayVar) kdAnim(500);
  }
  /** kademe kendi hızında çizer: yumuşatma sürerken 15 kare/sn, yalnız sönen işaret varsa 2,5 kare/sn; durgunken hiç */
  function kdAnim(ms) { if (kd.animZ) return; kd.animZ = setTimeout(function () { kd.animZ = 0; kdYenile(); }, ms); }
  function kdYenile() { (typeof requestAnimationFrame === "function" ? requestAnimationFrame : setTimeout)(kdKatmanCiz); }
  /** son 200 mumun hacim profili (ekran satırı adımında), yeni mumda yenilenir */
  function kdProfilHazirla(adim) {
    var key = bars.length + ':' + adim + ':' + (bars.length ? bars[bars.length - 1].t : 0);
    if (kd.profilN === key) return; kd.profilN = key;
    kd.profil = bars.length > 20 ? kdHacimProfili(bars, adim, 200, mumHacim) : null;
  }
  /** MM özeti (bandın üstünde iki satır): ±%0,5 içinde defter dengesi ve son 5 dk'da çekilen / yenilen duvarlar */
  function kdOzetCiz(C, x1, x2, cAl, cSat, t) {
    var g = C.g, mid = sonFiyat.p; if (!(mid > 0)) return;
    var a = 0, s2 = 0, lo = mid * 0.995, hi = mid * 1.005; kd.iz.k.forEach(function (x, k) { var p = (k >> 1) * kd.taban; if (p < lo || p > hi) return; if (k & 1) s2 += x.yavas; else a += x.yavas; });
    var top = a + s2; if (!(top > 0)) return;
    var c5 = { al: [0, 0], sat: [0, 0], ye: [0, 0] }; kd.olay.forEach(function (e) { if (t - e.t > 300000) return; if (e.tur === 'cekildi') { var q = e.yon ? c5.sat : c5.al; q[0]++; q[1] += e.usd; } else if (e.tur === 'yenildi') c5.ye[e.yon]++; });
    var w = x2 - x1, y = C.yTop + 8, pa = a / top;
    g.fillStyle = rgba(cAl, 0.85); g.fillRect(x1, y, w * pa, 3); g.fillStyle = rgba(cSat, 0.85); g.fillRect(x1 + w * pa, y, w * (1 - pa), 3);
    g.font = '500 9px ' + T.font; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = rgba(cAl, 1); g.fillText('AL %' + Math.round(pa * 100), x1, y + 5);
    g.textAlign = 'right'; g.fillStyle = rgba(cSat, 1); g.fillText('%' + Math.round((1 - pa) * 100) + ' SAT', x2, y + 5);
    var cek = c5.al[0] + c5.sat[0];
    if (cek) { g.textAlign = 'left'; g.fillStyle = T.amber; g.fillText('çekilen 5dk · ' + (c5.al[0] ? 'AL ' + c5.al[0] + ' ' : '') + (c5.sat[0] ? 'SAT ' + c5.sat[0] : ''), x1, y + 17); }
    kd.ozet = { denge: pa, cekAl: c5.al, cekSat: c5.sat, yenAl: c5.ye[0], yenSat: c5.ye[1] };
  }
  /** balina geçmişi: sembol başına, ekranda görülen balina duvarları (fiyat, yön, ilk, son). Kalibrasyonun ham verisi. Tarayıcıda saklanır. */
  function kdGecmisYukle() {
    if (kd.gecmis && kd.gecmis.sem === SEM.base) return kd.gecmis;
    var l = []; try { l = JSON.parse(localStorage.getItem('lie.kdGecmis.' + SEM.base) || '[]'); } catch (e) { l = []; }
    kd.gecmis = { sem: SEM.base, l: Array.isArray(l) ? l : [] }; kd.kalibN = -1; return kd.gecmis;
  }
  function kdGecmisYaz(balina, t) {
    var G = kdGecmisYukle(), deg = false;
    balina.slice(0, 4).forEach(function (b) {
      var p = b[5], v = G.l.filter(function (x) { return x.y === b[6] && Math.abs(x.p - p) / p < 0.0015; })[0];
      if (v) { if (t - v.son > 1000) { v.son = t; v.tepe = Math.max(v.tepe, b[0]); deg = true; } } else { G.l.push({ p: p, y: b[6], ilk: t - b[4], son: t, tepe: b[0] }); deg = true; }
    });
    if (G.l.length > 150) G.l.splice(0, G.l.length - 150);
    if (deg && t - kd.gecmisT > 30000) { kd.gecmisT = t; try { localStorage.setItem('lie.kdGecmis.' + SEM.base, JSON.stringify(G.l)); } catch (e) { /* kota */ } }
  }
  /** kalibrasyon: geçmişteki her balina duvarı, göründüğü andan sonraki mumlarda (son 200) sınandı mı, tuttu mu? Yön başına Beta özeti. */
  function kdKalibre() {
    var G = kdGecmisYukle(), key = bars.length + ':' + (bars.length ? bars[bars.length - 1].t : 0) + ':' + G.l.length;
    if (kd.kalibN === key || bars.length < 30) return; kd.kalibN = key;
    var atr = kdAtr(bars), say = [[0, 0], [0, 0]], i0 = Math.max(0, bars.length - 200);
    G.l.forEach(function (w) {
      var j = i0; while (j < bars.length && bars[j].t < w.ilk + tzOff) j++; if (j >= bars.length - 1) return;
      var T2 = kdTemas(bars.slice(Math.max(0, j - 1)), w.p, { n: 200, atr: atr });
      var ilkT = T2.liste.filter(function (x) { return x.sonuc === 'tuttu' || x.sonuc === 'kirildi'; })[0]; // duvarın ilk sınavı
      if (ilkT) say[w.y][ilkT.sonuc === 'tuttu' ? 0 : 1]++;
    });
    kd.kalib = { al: kdOran(say[0][0], say[0][1]), sat: kdOran(say[1][0], say[1][1]) };
  }
  /** seçili kademenin son 200 mumdaki temasları grafikte: ● tuttu, × kırıldı, ○ sürüyor */
  function kdTemasCiz(C) {
    var g = C.g, T2 = kd.temas, c = kd.sec.yon ? (kd.cSat || T.bear) : (kd.cAl || T.bull), y = C.y(kd.sec.p); if (!sonlu(y)) return;
    T2.liste.forEach(function (o) {
      var x = C.x(o.t); if (!sonlu(x) || x < 0 || x > C.xr) return;
      g.strokeStyle = o.sonuc === 'kirildi' ? T.amber : c; g.fillStyle = c; g.lineWidth = 1.4;
      if (o.sonuc === 'tuttu') { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
      else if (o.sonuc === 'kirildi') { g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke(); }
    });
  }
  /** yalnız kademe tuvali: son grafik bağlamıyla (C) yeniden çizer. Grafik kayınca ana çizim zaten bunu da çağırır. */
  function kdKatmanCiz() {
    var C = kd.sonC, I = kd.sonI; if (!C || !I || !kdCtx || gizliMi()) return;
    var g = kdCtx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, kdTuval.width, kdTuval.height); g.setTransform(kd.dpr || 1, 0, 0, kd.dpr || 1, 0, 0);
    var C2 = Object.create(C); C2.g = g;
    katman(g, 'Kademe', function () { gstCiz(C2, I); });
  }
  function kdPinli(p) { return kdPinler().some(function (P) { return Math.abs(P.p - p) < 1e-9 * Math.max(1, p); }); }
  function kdIsin(C, P, pinli, x1) {
    var g = C.g, y = C.y(P.p); if (!sonlu(y) || y < C.yTop || y > C.yAlt) return;
    var c = P.yon ? (kd.cSat || T.bear) : (kd.cAl || T.bull), v = kdTutar(P.p, P.yon), yc = Math.round(y) + 0.5;
    var gr = g.createLinearGradient(0, 0, x1 - 6, 0); var ust = pinli && kd.fareP === P; gr.addColorStop(0, rgba(c, ust ? 0.35 : 0.08)); gr.addColorStop(0.35, rgba(c, pinli ? 0.75 : 0.55)); gr.addColorStop(1, rgba(c, 1));
    g.strokeStyle = gr; g.lineWidth = ust ? 2 : 1.2; g.setLineDash(pinli ? [] : [3, 3]); g.beginPath(); g.moveTo(0, yc); g.lineTo(x1 - 6, yc); g.stroke(); g.setLineDash([]);
    g.fillStyle = c; g.beginPath(); g.arc(x1 - 6, yc, pinli ? 2.5 : 2, 0, Math.PI * 2); g.fill();
    if (pinli) { g.font = '500 9px ' + T.font; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillStyle = c; g.fillText(fmtPx(P.p) + (v > 1 ? ' · ' + usd(v) : '') + (ust ? '  · tıkla: iğneyi kaldır' : ''), x1 - 12, yc - 2); }
  }
  /** grafiğe tıklama: kademe sütunundaysa seç (kart açılır) ve true döner; değilse açık seçimi kapatır */
  function kdTikla(k) {
    var B = kd.bolge, C = sonC;
    if (!B || !C || !kd.adim || !ui.gst.some(function (I) { return I.tur === 'kademe' && !I.gizli; })) return false;
    var Pn = kdPinYakin(k); if (Pn && kd.pinD > 2.5 && vurus(k.x, k.y)) Pn = null; // tam ışının üstü iğnenin, biraz uzağı çizimin
    if (Pn) { ui.kdPin[SEM.base] = kdPinler().filter(function (x) { return x !== Pn; }); kd.fareP = null; uiKaydet(); if (kd.sec && Math.abs(kd.sec.p - Pn.p) < 1e-9 * Math.max(1, Pn.p)) kdSecKapat(); anlat('kdpin' + simdi(), 'İğne kaldırıldı · ' + fmtPx(Pn.p), T.soluk, 1, 4000); kdYenile(); return true; }
    if (k.x >= B.x1 - 4 && k.x <= B.x2 + 2 && k.y >= B.yTop && k.y <= B.yAlt) {
      var p = C.api.coordinateToPrice(k.y); if (!isFinite(p)) return false;
      var r = Math.floor(p / kd.adim), pc = (r + 0.5) * kd.adim, b = kdSatir(r, 0), a = kdSatir(r, 1);
      var yon = a.v > b.v ? 1 : b.v > 1 ? 0 : pc > (sonFiyat.p || 0) ? 1 : 0;
      kd.sec = { p: pc, yon: yon, t: simdi() }; kd.temas = kdTemas(bars, pc, { n: 200 }); kdKartAc(); kdYenile(); return true;
    }
    if (kd.sec) { kdSecKapat(); kdYenile(); }
    return false;
  }
  /** iğneli ışına yakın tıklama / gezinme: 5 px içindeki iğne */
  function kdPinYakin(k) {
    var C = sonC, B = kd.bolge; if (!C || !B || k.x >= B.x1 - 4) return null;
    var en = null, d0 = 5; kdPinler().forEach(function (P) { var y = C.y(P.p); if (sonlu(y) && Math.abs(y - k.y) <= d0) { d0 = Math.abs(y - k.y); en = P; } });
    kd.pinD = d0; return en;
  }
  function kdSecKapat() { kd.sec = null; kd.temas = null; if (kd.kart) { var e = kd.kart; kd.kart = null; e.classList.add('kapan'); setTimeout(function () { e.remove(); }, 160); } }
  function kdKartAc() {
    var host = cizimKatman && cizimKatman.parentNode; if (!host) return;
    if (!kd.kart) { kd.kart = el('div', 'lie-cam lie-kdk'); kd.kart.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); }); host.appendChild(kd.kart); }
    kdKartYaz();
  }
  function kdKartYaz() {
    var K = kd.kart, P = kd.sec, C = sonC, B = kd.bolge; if (!K || !P || !C || !B) return;
    kd.kartT = perf();
    var rec = kdRec(P.p, P.yon), kar = kdRec(P.p, 1 - P.yon), H = kd.satir, q = H ? Math.floor(P.p / kd.adim) - H.r0 : -1, al = q >= 0 && H && q < H.n ? H.al[q] : 0, sat = q >= 0 && H && q < H.n ? H.sat[q] : 0;
    var pin = kdPinli(P.p), Pk = kdPinler().filter(function (x) { return Math.abs(x.p - P.p) < 1e-9 * Math.max(1, P.p); })[0], yas = rec ? Math.round((simdi() - rec.ilk) / 1000) : 0;
    var vur = q >= 0 && H && q < H.n ? (P.yon ? H.kAl[q] : H.kSat[q]) : 0, em = rec && vur > 0 ? akEmilim(vur, rec.yavas, rec.ham) : 0;
    var c = P.yon ? 'var(--l-r)' : 'var(--l-b)', uz = sonFiyat.p > 0 ? (P.p / sonFiyat.p - 1) * 100 : 0;
    var satir = function (a, b) { return '<div class="kv"><span>' + a + '</span><b>' + b + '</b></div>'; };
    K.innerHTML = '<div class="kb"><i style="background:' + c + '"></i><b>' + fmtPx(P.p) + '</b><em>' + (uz >= 0 ? '+' : '') + uz.toFixed(2) + '%</em></div>' +
      satir(P.yon ? 'Satış kademesi' : 'Alış kademesi', rec ? usd(rec.v) : '—') + (kar && kar.v > 1 ? satir('Karşı taraf', usd(kar.v)) : '') +
      satir('Duruyor', yas >= 60 ? Math.floor(yas / 60) + ' dk ' + (yas % 60) + ' sn' : yas + ' sn') + satir('Gerçekleşen (10 dk)', usd(al) + ' / ' + usd(sat)) +
      (em >= 3 ? '<div class="ke" style="color:' + c + '">Emilim: çarpan hacim ' + em.toFixed(1) + '× ama kademe erimiyor</div>' : '') +
      (function () {
        var T2 = kd.temas; if (!T2) return '';
        var O = T2.oran, PR = kd.profil, hv = PR ? PR.ust(P.p) : 0, Zl = [], vr = rec && rec.r ? kdVarlik(rec.r) : 0;
        kd.iz.k.forEach(function (x) { if (x.ham > 0 && Zl.length < 2000) Zl.push(Math.log(x.ham)); });
        var gc = rec ? kdGuc(new KdZ(Zl).z(Math.log(Math.max(1, rec.v / Math.max(1, kd.m)))), yas * 1000, vr || 1, O.alt, hv) : 0;
        return satir('Son 200 mum', (T2.tuttu + T2.kirildi + T2.belirsiz) + ' temas · ' + T2.tuttu + ' tuttu · ' + T2.kirildi + ' kırıldı') +
          (O.n ? satir('Tutma olasılığı', '%' + Math.round(O.ort * 100) + ' (en az %' + Math.round(O.alt * 100) + ')') : '') +
          satir('Hacim düğümü', hv >= 0.6 ? 'güçlü' : hv >= 0.3 ? 'orta' : 'zayıf') + (rec ? satir('Güç', gc + ' / 100') : '');
      })() +
      '<div class="kd"><button data-k="pin" class="' + (pin ? 'ac' : '') + '">' + (pin ? 'İğneli' : 'İğnele') + '</button><button data-k="alarm" class="' + (Pk && Pk.alarm ? 'ac' : '') + '"' + (pin ? '' : ' disabled') + '>Haber ver</button><button data-k="kapat">Kapat</button></div>';
    var y = C.y(P.p), w = 200, x = Math.max(8, B.x1 - w - 14), top = clamp((sonlu(y) ? y : 0) - 40, C.yTop + 6, Math.max(C.yTop + 6, C.yAlt - 150));
    K.style.left = x + 'px'; K.style.top = top + 'px'; K.style.width = w + 'px';
    K.querySelectorAll('button').forEach(function (b) { b.onclick = function () {
      var k = b.getAttribute('data-k'), L = kdPinler();
      if (k === 'pin') { if (pin) ui.kdPin[SEM.base] = L.filter(function (x) { return Math.abs(x.p - P.p) >= 1e-9 * Math.max(1, P.p); }); else L.push({ p: P.p, yon: P.yon, t: simdi(), alarm: false }); uiKaydet(); }
      else if (k === 'alarm' && Pk) { Pk.alarm = !Pk.alarm; uiKaydet(); }
      else if (k === 'kapat') { kdSecKapat(); kdYenile(); return; }
      kdKartYaz(); kdYenile();
    }; });
  }
