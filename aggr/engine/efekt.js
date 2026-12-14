  /* =========================== CYBERPUNK EFEKTLER VE KONUŞAN GRAFİK =========================== */
  // Efektler ayrı, saydam bir tuvalde çizilir; grafik yeniden çizilmez. Her efekt bir indikatörün GERÇEK olayına bağlıdır:
  // kırılım ışını, bölge kilidi, dokunuş kıvılcımı, stop akışı, sinyal patlaması. Olay yokken ekranda hareket yoktur (yalnız iz süren stop açıksa çizgisinde akış).
  // Olay sırasında en çok 30, ortamda 11 kare/sn. Sekme gizliyken durur. Hareket azaltma tercihi açıksa çalışmaz.
  var efC = null, efX = null, efL = [], efRaf = 0, efZam = 0, efSon = 0, efSay = 0;
  var EF_SURE = { tcKir: 2200, kirilim: 2400, sok: 1300, kivilcim: 950, hud: 1700, kirik: 1400, glitch: 1900, sinyal: 2300, isin: 900 };
  var EF_SADE = { tcKir: 1, kirilim: 1, sok: 1, sinyal: 1 };
  if (['cyber', 'sade', 'yok'].indexOf(ui.efekt) < 0) ui.efekt = 'sade';
  if (['yazi', 'ses', 'yok'].indexOf(ui.konus) < 0) ui.konus = 'yazi';
  function efAzalt() { try { return W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function efAcik() { return ui.efekt !== 'yok' && typeof requestAnimationFrame === 'function' && !efAzalt(); }
  function efektKur(host) {
    efC = document.createElement('canvas'); efC.className = 'lie-efekt'; efC.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4;';
    host.appendChild(efC); efX = efC.getContext('2d'); konusKur(host);
  }
  function efektKaldir() { efL = []; if (efC) efC.remove(); efC = efX = null; if (konEl) konEl.remove(); konEl = null; clearTimeout(konZam); clearInterval(konYaz); konSira = []; konAktif = null; }
  // Kırılım yazılı animasyonlar (KIRILDI, BOS ▲, STOP KIRILDI, trend çizgisi kırılımı) kaldırıldı: grafikte gürültü. Kırılım yalnız etiketle görünür.
  var EF_KAPALI = { kirik: 1, kirilim: 1, tcKir: 1 };
  function efekt(tip, o) {
    if (EF_KAPALI[tip]) return;
    if (!efAcik() || !efC || gizliMi() || (ui.efekt === 'sade' && !EF_SADE[tip])) return;
    o.tip = tip; o.t0 = perf(); o.sure = o.sure || EF_SURE[tip] || 1200; o.no = ++efSay; efL.push(o); if (efL.length > 22) efL.shift(); efDongu();
  }
  /** tek kare (deneme ve görsel kontrol): efekti verilen ms anındaki hâliyle efekt tuvaline çizer */
  function efektKare(tip, o, ms) {
    var C = sonC, F = EF_CIZ[tip] || EF_ORTAM[tip]; if (!efC || !C || !F) return false;
    var dpr = W.devicePixelRatio || 1, w = Math.round(C.paneW * dpr), h = Math.round(C.yAlt * dpr), g = efX;
    if (efC.width !== w || efC.height !== h) { efC.width = w; efC.height = h; efC.style.width = C.paneW + 'px'; efC.style.height = C.yAlt + 'px'; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, C.paneW, C.yAlt); o.no = o.no || 1; o.sure = o.sure || EF_SURE[tip] || 1200;
    g.save(); try { if (EF_CIZ[tip]) F(g, C, o, clamp(ms / o.sure, 0, 1), ms); else F(g, C, o, ms / 1000); } catch (e) { hataYaz('efekt ' + tip, e); } g.restore(); return true;
  }
  function efDongu() { if (efRaf || !efC || !efAcik()) return; clearTimeout(efZam); efRaf = requestAnimationFrame(efKare); }
  function efKare() {
    efRaf = 0;
    if (!efC || gizliMi() || !efAcik()) { if (efC && efX) efX.clearRect(0, 0, efC.width, efC.height); return; }
    var C = sonC, t = perf(); if (!C) return;
    var ort = C.ortam ? C.ortam.filter(function (o) { return o.hep || ui.efekt === 'cyber'; }) : [], aktif = efL.length > 0, ara = aktif ? 30 : ort.some(function (o) { return o.hizli; }) ? 45 : 88;
    if (t - efSon < ara) { if (aktif) efRaf = requestAnimationFrame(efKare); else { clearTimeout(efZam); efZam = setTimeout(efDongu, ara); } return; }
    efSon = t;
    var dpr = W.devicePixelRatio || 1, w = Math.round(C.paneW * dpr), h = Math.round(C.yAlt * dpr);
    if (efC.width !== w || efC.height !== h) { efC.width = w; efC.height = h; efC.style.width = C.paneW + 'px'; efC.style.height = C.yAlt + 'px'; }
    var g = efX; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, C.paneW, C.yAlt);
    ort.forEach(function (o) { g.save(); try { EF_ORTAM[o.tip](g, C, o, t / 1000); } catch (e) { hataYaz('ortam ' + o.tip, e); } g.restore(); });
    efL = efL.filter(function (o) { var u = (t - o.t0) / o.sure; if (u >= 1) return false; g.save(); try { EF_CIZ[o.tip](g, C, o, u, t - o.t0); } catch (e) { hataYaz('efekt ' + o.tip, e); g.restore(); return false; } g.restore(); return true; });
    if (efL.length) efRaf = requestAnimationFrame(efKare);
    else if (ort.length) { clearTimeout(efZam); efZam = setTimeout(efDongu, ara); }
  }
  function efIsik(g, renk, n) { if (T.isik) { g.shadowColor = renk; g.shadowBlur = n; } }
  function efRas(o, k) { var x = Math.sin((o.no * 127.1 + k * 311.7)) * 43758.5453; return x - Math.floor(x); }
  /** kırmızı-mavi kaymalı "glitch" yazı */
  function efGlitch(g, x, y, metin, renk, boy, ms, alfa) {
    g.font = '800 ' + boy + 'px ' + T.font; g.textAlign = 'center'; g.textBaseline = 'middle';
    var titre = ms < 620, k = titre ? (Math.floor(ms / 55) % 3 - 1) * 2.4 : 0, dy = titre && Math.floor(ms / 90) % 4 === 0 ? 1.6 : 0;
    g.globalAlpha = alfa * 0.55; if (titre) { g.fillStyle = T.bear; g.fillText(metin, x - 2 - k, y + dy); g.fillStyle = T.bull; g.fillText(metin, x + 2 + k, y - dy); }
    g.globalAlpha = alfa; efIsik(g, renk, 14); g.fillStyle = renk; g.fillText(metin, x + k * 0.4, y); g.shadowBlur = 0;
    if (titre) { g.globalAlpha = alfa * 0.8; g.fillStyle = zem(0.9); var w = g.measureText(metin).width; g.fillRect(x - w / 2, y - boy * 0.3 + (Math.floor(ms / 40) % 3) * boy * 0.22, w, 1.5); }
  }
  var EF_CIZ = {
    /** trend çizgisi kırıldı: çizgi boyunca ışık taraması, kırılan yerde kırmızı-mavi kayma, nişangâh, kıvılcım, kısa yazı */
    tcKir: function (g, C, o, u, ms) {
      var xA = C.x(o.t1), yA = C.y(o.p1), xK = C.x(o.t), yK = C.y(o.p); if (!sonlu(xK, yK)) return;
      if (!sonlu(xA, yA)) { xA = xK - 60 * C.spacing; yA = C.y(o.p - o.eg * 60); } // tepe ekranda değil
      var xE = xK + 14 * C.spacing, yE = C.y(o.p + o.eg * 14), sol = 1 - clamp((ms - 1500) / 700, 0, 1), dk = T.acik ? 0.75 : 1, CY = '#00E5FF', MG = '#FF2BD6';
      var f = yumusak(clamp(ms / 560, 0, 1));
      if (ms < 900 && sonlu(xA, yA)) { // 1) tarama: parlak baş tepeden kırılım noktasına koşar
        var hx = xA + (xK - xA) * f, hy = yA + (yK - yA) * f, kx = xA + (xK - xA) * Math.max(0, f - 0.22), ky = yA + (yK - yA) * Math.max(0, f - 0.22), gr = g.createLinearGradient(kx, ky, hx + 0.01, hy);
        gr.addColorStop(0, rgba(o.renk, 0)); gr.addColorStop(1, rgba(o.renk, 0.9 * (1 - clamp((ms - 600) / 300, 0, 1))));
        g.strokeStyle = gr; g.lineWidth = 1.6; efIsik(g, o.renk, 10); g.beginPath(); g.moveTo(kx, ky); g.lineTo(hx, hy); g.stroke(); g.shadowBlur = 0;
        if (ms < 600) { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(hx, hy, 1.6, 0, Math.PI * 2); g.fill(); }
      }
      if (ms < 480 || !sonlu(xE, yE)) return;
      var t2 = ms - 480, k = clamp(t2 / 900, 0, 1), d = 3.2 * (1 - yumusak(k)) + 0.6;
      g.globalAlpha = sol * dk; g.lineWidth = 1; g.setLineDash([5, 4]); g.lineDashOffset = -t2 / 30; // 2) kırılan parça: kayma sönerek birleşir
      g.strokeStyle = rgba(MG, 0.8); g.beginPath(); g.moveTo(xK + d, yK - d * 0.5); g.lineTo(xE + d, yE - d * 0.5); g.stroke();
      g.strokeStyle = rgba(CY, 0.8); g.beginPath(); g.moveTo(xK - d, yK + d * 0.5); g.lineTo(xE - d, yE + d * 0.5); g.stroke();
      g.strokeStyle = rgba(o.renk, 1); g.beginPath(); g.moveTo(xK, yK); g.lineTo(xE, yE); g.stroke(); g.setLineDash([]);
      if (t2 < 900) { var kare = Math.floor(t2 / 60); for (var q = 0; q < 5; q++) { var r1 = efRas(o, q + kare * 7), r2 = efRas(o, q + 30 + kare * 7); g.fillStyle = rgba(q % 2 ? CY : MG, 0.55 * (1 - k)); g.fillRect(xK - 26 + r1 * 40, yK - 14 + q * 6 + r2 * 3, 6 + r2 * 22, 1); } } // 3) titreşen ince bantlar
      var bo = 20 - 11 * yumusak(clamp(t2 / 260, 0, 1)), L = 4; // 4) nişangâh: köşe parantezleri oturur, iki kez kırpar
      if (t2 < 260 || t2 > 1100 || Math.floor(t2 / 110) % 2 === 0) { g.strokeStyle = rgba(o.renk, 0.95); g.lineWidth = 1; efIsik(g, o.renk, 6); g.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (s) { var cx = xK + s[0] * bo, cy = yK + s[1] * bo; g.moveTo(cx, cy - s[1] * L); g.lineTo(cx, cy); g.lineTo(cx - s[0] * L, cy); }); g.stroke(); g.shadowBlur = 0; }
      if (t2 < 700) { var sk = t2 / 700; g.lineWidth = 1; for (var q2 = 0; q2 < 9; q2++) { var aci = -o.yon * Math.PI / 2 + (efRas(o, q2 + 60) - 0.5) * 1.6, v = 18 + 40 * efRas(o, q2 + 80), x1 = xK + Math.cos(aci) * v * sk, y1 = yK + Math.sin(aci) * v * sk; g.strokeStyle = rgba(q2 % 3 ? o.renk : CY, 0.9 * (1 - sk)); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(aci) * 5, y1 - Math.sin(aci) * 5); g.stroke(); } } // 5) kıvılcım
      g.globalAlpha = 1;
      efGlitch(g, clamp(xK + 36, 50, C.xr - 50), clamp(yK - o.yon * 24, 18, C.yAlt - 18), o.ad, o.renk, 11, t2, sol * dk); // 6) kısa yazı
    },
    /** kırılım: seviye boyunca ışın, kırılan yerde halka, glitch yazı */
    kirilim: function (g, C, o, u, ms) {
      var y = C.y(o.p), x2 = C.x(o.t), x1 = Math.max(0, C.x(o.t1)); if (!sonlu(x1, x2, y)) return;
      var b = clamp(ms / 520, 0, 1), xb = x1 + (x2 - x1) * yumusak(b), sol = 1 - clamp((ms - 1500) / 900, 0, 1);
      var gr = g.createLinearGradient(x1, 0, Math.max(x1 + 1, xb), 0); gr.addColorStop(0, rgba(o.renk, 0)); gr.addColorStop(1, rgba(o.renk, 0.95 * sol));
      g.strokeStyle = gr; g.lineWidth = 3; efIsik(g, o.renk, 16); g.beginPath(); g.moveTo(x1, y); g.lineTo(xb, y); g.stroke();
      g.globalAlpha = sol; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(xb, y, 2.6, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.globalAlpha = 1;
      for (var k = 0; k < 2; k++) { var r = clamp((ms - 420 - k * 190) / 900, 0, 1); if (r > 0 && r < 1) { g.strokeStyle = rgba(o.renk, 0.75 * (1 - r)); g.lineWidth = 2.2 * (1 - r) + 0.4; g.beginPath(); g.arc(x2, y, 6 + 66 * yumusak(r), 0, Math.PI * 2); g.stroke(); } }
      if (ms > 260) efGlitch(g, clamp(x2, 70, C.xr - 70), clamp(y - o.yon * 34, 26, C.yAlt - 26), o.ad, o.renk, 19, ms - 260, 1 - clamp((ms - 1700) / 700, 0, 1));
    },
    sok: function (g, C, o, u) { var x = o.x !== undefined ? o.x : C.x(o.t), y = o.y !== undefined ? o.y : C.y(o.p); if (!sonlu(x, y)) return; for (var k = 0; k < 3; k++) { var r = clamp((u - k * 0.14) / 0.72, 0, 1); if (r > 0 && r < 1) { g.strokeStyle = rgba(o.renk, 0.7 * (1 - r)); g.lineWidth = 2 * (1 - r) + 0.3; efIsik(g, o.renk, 8); g.beginPath(); g.arc(x, y, 4 + (o.r || 44) * yumusak(r), 0, Math.PI * 2); g.stroke(); } } },
    /** dokunuş kıvılcımları */
    kivilcim: function (g, C, o, u, ms) { var x = C.x(o.t), y = C.y(o.p); if (!sonlu(x, y)) return; for (var k = 0; k < (o.n || 16); k++) { var a = (efRas(o, k) - 0.5) * 2.4 - o.yon * Math.PI / 2, v = 34 + 80 * efRas(o, k + 50), s = ms / 1000, px = x + Math.cos(a) * v * s, py = y + Math.sin(a) * v * s + 70 * s * s; g.globalAlpha = (1 - u) * 0.95; g.fillStyle = k % 4 ? o.renk : '#FFFFFF'; efIsik(g, o.renk, 6); g.fillRect(px - 1, py - 1, 2.2, 2.2); } },
    /** hedef kilidi: köşe parantezleri kutuya oturur */
    hud: function (g, C, o, u, ms) {
      var y1 = C.y(o.ust), y2 = C.y(o.alt), x1 = Math.max(2, C.x(o.t)), x2 = C.xr - 8; if (!sonlu(y1, y2, x1)) return; x1 = Math.max(x1, x2 - 260);
      var k = 1 - yumusak(clamp(ms / 380, 0, 1)), ac = 26 * k, al = u > 0.7 ? (1 - u) / 0.3 : ms > 380 && Math.floor(ms / 130) % 2 && ms < 900 ? 0.35 : 1, L = 12; x1 -= ac; x2 += ac; y1 -= ac + 2; y2 += ac + 2;
      g.globalAlpha = al; g.strokeStyle = o.renk; g.lineWidth = 2; efIsik(g, o.renk, 10); g.beginPath();
      g.moveTo(x1, y1 + L); g.lineTo(x1, y1); g.lineTo(x1 + L, y1); g.moveTo(x2 - L, y1); g.lineTo(x2, y1); g.lineTo(x2, y1 + L); g.moveTo(x2, y2 - L); g.lineTo(x2, y2); g.lineTo(x2 - L, y2); g.moveTo(x1 + L, y2); g.lineTo(x1, y2); g.lineTo(x1, y2 - L); g.stroke();
    },
    /** stop kırıldı: çizgi parçalanıp düşer */
    kirik: function (g, C, o, u, ms) {
      var x = C.x(o.t), y = C.y(o.p); if (!sonlu(x, y)) return; var n = 11, s = ms / 1000;
      for (var k = 0; k < n; k++) { var px = x - 84 + k * 14 + (efRas(o, k) - 0.5) * 40 * s, py = y + (efRas(o, k + 20) - 0.6) * 46 * s + 150 * s * s; g.save(); g.translate(px, py); g.rotate((efRas(o, k + 40) - 0.5) * 5 * s); g.globalAlpha = 1 - u; g.strokeStyle = o.renk; g.lineWidth = 2.4; efIsik(g, o.renk, 8); g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke(); g.restore(); }
      efGlitch(g, clamp(x, 60, C.xr - 60), clamp(y - 26, 24, C.yAlt - 24), o.ad || 'STOP', T.amber, 17, ms, 1 - clamp((u - 0.65) / 0.35, 0, 1));
    },
    glitch: function (g, C, o, u, ms) { var x = C.x(o.t), y = C.y(o.p); if (!sonlu(x, y)) return; efGlitch(g, clamp(x, 60, C.xr - 60), clamp(y + (o.dy || 0), 22, C.yAlt - 22), o.ad, o.renk, o.boy || 15, ms, 1 - clamp((u - 0.65) / 0.35, 0, 1)); },
    /** al / sat sinyali: dikey ışık sütunu + halka + yazı */
    sinyal: function (g, C, o, u, ms) {
      var x = C.x(o.t), y = C.y(o.p); if (!sonlu(x, y)) return; var b = yumusak(clamp(ms / 420, 0, 1)), sol = 1 - clamp((u - 0.45) / 0.55, 0, 1), y0 = o.yon > 0 ? C.yAlt : 0, yt = y0 + (y - y0) * b;
      var gr = g.createLinearGradient(0, y0, 0, yt === y0 ? y0 + 1 : yt); gr.addColorStop(0, rgba(o.renk, 0)); gr.addColorStop(1, rgba(o.renk, 0.55 * sol)); g.fillStyle = gr; g.fillRect(x - 7, Math.min(y0, yt), 14, Math.abs(yt - y0));
      g.fillStyle = rgba(o.renk, 0.9 * sol); efIsik(g, o.renk, 14); g.fillRect(x - 1, Math.min(y0, yt), 2, Math.abs(yt - y0)); g.shadowBlur = 0;
      EF_CIZ.sok(g, C, { x: x, y: y, renk: o.renk, r: 58 }, clamp((ms - 380) / 1300, 0, 1));
      if (ms > 300) efGlitch(g, clamp(x, 60, C.xr - 60), clamp(y - o.yon * 40, 26, C.yAlt - 26), o.ad, o.renk, 24, ms - 300, 1 - clamp((u - 0.6) / 0.4, 0, 1));
    },
    isin: function (g, C, o, u) { var y = C.y(o.p); if (!isFinite(y)) return; var x = C.xr * u, gr = g.createLinearGradient(Math.max(0, x - 160), 0, Math.max(1, x), 0); gr.addColorStop(0, rgba(o.renk, 0)); gr.addColorStop(1, rgba(o.renk, 0.8 * (1 - u))); g.strokeStyle = gr; g.lineWidth = 2; efIsik(g, o.renk, 10); g.beginPath(); g.moveTo(Math.max(0, x - 160), y); g.lineTo(x, y); g.stroke(); }
  };
  var EF_ORTAM = {
    /** kırılan / kırılmakta olan trend çizgisi: üzerinde kayan kesikler; nabiz: canlı fiyatın çizgiyi kestiği yerde halka */
    yuruyen: function (g, C, o, s) {
      var P = o.pts; if (P.length < 2) return; var d = o.desen || [7, 6], top = d[0] + d[1], al = o.alfa || 0.95, hiz = o.hiz || 28;
      if (o.titre) al *= 0.65 + 0.35 * Math.abs(Math.sin(s * 9.3) * Math.sin(s * 3.1 + 1)); // kırılıyor: kararsız titreme
      var yol = function (dx, dy) { g.beginPath(); P.forEach(function (z, q) { if (q) g.lineTo(z[0] + dx, z[1] + dy); else g.moveTo(z[0] + dx, z[1] + dy); }); g.stroke(); };
      g.setLineDash(d); g.lineCap = 'round';
      if (o.krom) { g.lineWidth = 1; g.lineDashOffset = -((s * hiz * 1.15) % top); g.strokeStyle = rgba('#FF2BD6', al * (T.acik ? 0.3 : 0.42)); yol(1.2, -0.6); g.lineDashOffset = -((s * hiz * 0.85) % top); g.strokeStyle = rgba('#00E5FF', al * (T.acik ? 0.3 : 0.42)); yol(-1.2, 0.6); } // kırmızı-mavi kayma
      g.strokeStyle = rgba(o.renk, al); g.lineWidth = o.kal || 1.8; g.lineDashOffset = -((s * hiz) % top); efIsik(g, o.renk, 6); yol(0, 0); g.setLineDash([]); g.shadowBlur = 0;
      if (o.nabiz) { var r = (s * 1.2) % 1; g.strokeStyle = rgba(o.renk, 0.8 * (1 - r)); g.lineWidth = 1.2; g.beginPath(); g.arc(o.nabiz[0], o.nabiz[1], 3 + 11 * r, 0, Math.PI * 2); g.stroke(); g.fillStyle = o.renk; g.beginPath(); g.arc(o.nabiz[0], o.nabiz[1], 2, 0, Math.PI * 2); g.fill(); }
    },
    /** stop çizgisi boyunca akan enerji */
    akis: function (g, C, o, s) { var P = o.pts; if (P.length < 2) return; var top = 0, i, L = []; for (i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(d); top += d; } if (top < 20) return; for (var k = 0; k < 2; k++) { var h = ((s * 0.16 + k * 0.5) % 1) * top, q = 0; while (q < L.length - 1 && h > L[q]) { h -= L[q]; q++; } var f = L[q] > 0 ? h / L[q] : 0, x = P[q][0] + (P[q + 1][0] - P[q][0]) * f, y = P[q][1] + (P[q + 1][1] - P[q][1]) * f; g.fillStyle = '#FFFFFF'; efIsik(g, o.renk, 14); g.beginPath(); g.arc(x, y, 2.3, 0, Math.PI * 2); g.fill(); g.fillStyle = rgba(o.renk, 0.35); g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill(); } }
  };

  /* ---------- konuşan grafik: alttaki kısa cümle (daktilo), istenirse sesli ---------- */
  var konEl = null, konSira = [], konAktif = null, konZam = 0, konYaz = 0, konSon = {}, konSonT = 0;
  function konusKur(host) { konEl = el('div', 'lie-konus'); host.appendChild(konEl); konAktif = null; }
  /** bir olayı söyle. onem 2: sıraya öne girer. aynı anahtar 3 dakikada bir */
  function konus(an, metin, renk, onem) {
    if (ui.konus === 'yok') return;
    var t = simdi(); if (konSon[an] && t - konSon[an] < 180000) return; konSon[an] = t;
    // v52: indikatör anlatımı grafiğin üstüne yazılmaz, alttaki kayan yazıya girer (zaman dilimi değişince eski "selam" sıradakiyle değişir)
    akisEkle({ metin: metin, renk: renk || T.vurgu, tur: 'gosterge', sem: SEM.base, onem: onem || 1, grup: /^selam/.test(an) ? 'selam' : null });
    if (ui.konus === 'ses') konSes(metin);
    return;
    var o = { metin: metin, renk: renk || T.vurgu, onem: onem || 1, t: t };
    if (o.onem >= 2) konSira.unshift(o); else konSira.push(o);
    if (konSira.length > 3) konSira.length = 3;
    konPompa();
  }
  function konPompa() {
    if (konAktif || !konSira.length || !konEl) return;
    var o = konSira.shift(); if (simdi() - o.t > 45000) { konPompa(); return; }
    konAktif = o; konEl.innerHTML = ''; konEl.style.setProperty('--k', o.renk);
    var i = el('i'), s = el('span'); konEl.appendChild(i); konEl.appendChild(s); konEl.className = 'lie-konus acik';
    var k = 0; clearInterval(konYaz);
    konYaz = setInterval(function () { k += 2; if (!konEl) { clearInterval(konYaz); return; } s.textContent = o.metin.slice(0, k); if (k >= o.metin.length) clearInterval(konYaz); }, 34);
    if (ui.konus === 'ses') konSes(o.metin);
    clearTimeout(konZam); konZam = setTimeout(function () { if (konEl) konEl.className = 'lie-konus'; konZam = setTimeout(function () { konAktif = null; konPompa(); }, 450); }, 3800 + o.metin.length * 62);
  }
  function konSes(m) { try { var S = W.speechSynthesis; if (!S || S.speaking) return; var u = new W.SpeechSynthesisUtterance(m.replace(/·/g, ',').replace(/▲|▼|●/g, '')), v = S.getVoices().find(function (x) { return /^tr/i.test(x.lang); }); u.lang = 'tr-TR'; if (v) u.voice = v; u.rate = 1.06; u.volume = 0.85; S.speak(u); } catch (e) { /* */ } }
  function efektMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'EFEKTLER');
      [['cyber', 'Cyberpunk', 'ışın, kilit, kıvılcım'], ['sade', 'Sade', 'yalnız önemli olay'], ['yok', 'Kapalı', '']].forEach(function (a) { pDug(e, { ad: a[1], not: a[2], secili: ui.efekt === a[0], acikKal: true, fn: function () { ui.efekt = a[0]; uiKaydet(); efL = []; if (efX && efC) efX.clearRect(0, 0, efC.width, efC.height); istek(true); efDongu(); yenile(); } }); });
      pBas(e, 'GRAFİK KONUŞSUN');
      [['yazi', 'Yazıyla', ''], ['ses', 'Yazı ve Türkçe ses', ''], ['yok', 'Kapalı', '']].forEach(function (a) { pDug(e, { ad: a[1], not: a[2], secili: ui.konus === a[0], acikKal: true, fn: function () { ui.konus = a[0]; uiKaydet(); if (a[0] === 'yok' && konEl) { konEl.className = 'lie-konus'; konSira = []; } else { konSon = {}; konus('selam' + simdi(), 'Buradayım. Önemli bir şey olunca söylerim.', T.vurgu, 2); } yenile(); } }); });
      pNot(e, 'Yalnız grafikteki indikatörlerin gerçek olayları konuşur ve parlar. Tavsiye vermez, olanı anlatır.');
    });
  }
