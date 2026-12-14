  /* =========================== ZİL · SİNYAL UYARISI · SINIRSIZ ALARM =========================== */
  // Zil: gerçek çan tınısı (uyumsuz kısmi sesler + yankı), hazır ses dosyası yok. Uyarı: ekran kenarında ışıma + üstte kart; kart
  // "gördüm" denene kadar kalır, sekme gizliyse masaüstü bildirimi ve yanıp sönen sekme adı. Alarm: fiyat etiketinin yanındaki +.
  var ZILLER = { can: 'Büyük çan', gong: 'Gong', gemi: 'Gemi çanı', kristal: 'Kristal' };
  if (!Array.isArray(ui.alarmlar)) ui.alarmlar = [];
  if (!ZILLER[ui.zil]) ui.zil = 'can';
  if (!(ui.zilSes >= 0)) ui.zilSes = 0.8;
  var zilYanki = null, zilSon = 0, zilKayit = [];
  function zilYankiKur() {
    if (zilYanki || !sesCtx || !sesCtx.createConvolver) return zilYanki;
    var sr = sesCtx.sampleRate, n = Math.round(sr * 2.6), b = sesCtx.createBuffer(2, n, sr), k = sesCtx.createConvolver(), tohum = 7;
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) { tohum = (tohum * 16807 + c) % 2147483647; d[i] = (tohum / 1073741823.5 - 1) * Math.pow(1 - i / n, 3.2); } }
    k.buffer = b; zilYanki = k; return k;
  }
  // kısmi sesler: [frekans oranı, şiddet, sönme sn]
  var ZIL_TINI = {
    can: { f: 392, l: [[0.5, 0.5, 4.2], [1, 1, 3.2], [1.183, 0.55, 2.6], [1.506, 0.4, 2.1], [2, 0.7, 1.9], [2.514, 0.28, 1.3], [2.662, 0.22, 1.1], [3.011, 0.2, 0.9], [4.166, 0.15, 0.6], [5.433, 0.1, 0.4]] },
    gong: { f: 130, l: [[1, 1, 5], [1.21, 0.6, 4.4], [1.48, 0.5, 4], [1.93, 0.45, 3.2], [2.44, 0.35, 2.4], [3.1, 0.3, 1.8], [4.2, 0.22, 1.2], [5.7, 0.14, 0.8]] },
    gemi: { f: 659, l: [[0.5, 0.35, 2.2], [1, 1, 1.8], [1.19, 0.4, 1.5], [2, 0.6, 1.1], [2.74, 0.3, 0.8], [3.76, 0.2, 0.5], [5.4, 0.12, 0.3]] },
    kristal: { f: 1046, l: [[1, 1, 2.2], [2.76, 0.5, 1.4], [5.4, 0.25, 0.7], [8.93, 0.12, 0.4]] }
  };
  function zilVur(tur, t0, siddet, yuk) {
    var Z = ZIL_TINI[tur], cikis = sesCtx.createGain(), y = zilYankiKur(), ana = ui.zilSes * siddet * 0.5;
    cikis.gain.value = ana; cikis.connect(sesCtx.destination);
    if (y) { var yg = sesCtx.createGain(); yg.gain.value = 0.5; cikis.connect(yg); yg.connect(y); if (!y.__bagli) { y.connect(sesCtx.destination); y.__bagli = true; } }
    var top = Z.l.reduce(function (a, p) { return a + p[1]; }, 0);
    Z.l.forEach(function (p) {
      var o = sesCtx.createOscillator(), g = sesCtx.createGain();
      o.type = 'sine'; o.frequency.value = Z.f * p[0] * (yuk || 1); if (o.detune) o.detune.value = (p[0] * 13) % 5 - 2;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, p[1] / top), t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + p[2]);
      o.connect(g); g.connect(cikis); o.start(t0); o.stop(t0 + p[2] + 0.05);
    });
  }
  /** zili çal. siddet 1 = alarm, 2 = sinyal (üç vuruş). Ses kapalıysa ya da tarayıcı sese henüz izin vermediyse false */
  function zilCal(onem, zorla) {
    zilKayit.push({ t: simdi(), onem: onem }); if (zilKayit.length > 50) zilKayit.shift();
    if (!ui.ses && !zorla) return false;
    sesHazirla();
    if (!sesCtx || (simdi() - zilSon < 900 && !zorla)) return false;
    zilSon = simdi();
    try {
      var t = sesCtx.currentTime + 0.02, tur = ui.zil, say = onem >= 2 ? 3 : 2, ara = tur === 'gong' ? 0.95 : tur === 'gemi' ? 0.34 : 0.62;
      for (var k = 0; k < say; k++) zilVur(tur, t + k * ara, onem >= 2 ? 1 : 0.8, tur === 'kristal' && k ? (k === 1 ? 1.2599 : 1.4983) : 1);
    } catch (e) { hataYaz('zil', e); return false; }
    return true;
  }

  /* ---------- ekran uyarısı: görülene kadar kalır ---------- */
  // u: {anahtar, baslik, metin, renk, tikla: fn, onem 1|2, sn: kendiliğinden kapanma (0 = kapanmaz)}
  var uyari = [], uyariEl = null, uyariIsik = null, baslikAsil = '', baslikSay = 0;
  function uyariVer(u) {
    var a = u.anahtar; if (uyari.some(function (x) { return x.anahtar === a; })) return false;
    u.t = simdi(); uyari.push(u); if (uyari.length > 12) uyari.shift();
    akisEkle({ metin: u.baslik + (u.metin ? ' · ' + String(u.metin).replace(/<[^>]+>/g, '') : ''), renk: u.renk, tur: /^(rd|pr)/.test(a) ? 'tarama' : 'uyari', sem: null, tikla: u.tikla, onem: u.onem || 1 });
    zilCal(u.onem || 1); // v52: grafik üstüne kart düşmez; uyarı alttaki kayan yazıda akar (yukarıda), ses ve masaüstü bildirimi sürer
    try { if (gizliMi() && typeof Notification !== 'undefined' && Notification.permission === 'granted') { var n = new Notification(u.baslik, { body: u.metin || '', tag: a, requireInteraction: (u.onem || 1) >= 2 }); n.onclick = function () { try { W.focus(); } catch (e) { /* */ } if (u.tikla) u.tikla(); n.close(); }; } } catch (e) { /* */ }
    return true;
  }
  function uyariKapat(a) { uyari = uyari.filter(function (x) { return x.anahtar !== a; }); uyariCiz(false); }
  function uyariCiz(yeni) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!uyariEl || !uyariEl.isConnected) { uyariEl = el('div', 'lie-uy'); document.body.appendChild(uyariEl); }
    uyariEl.innerHTML = '';
    var L = uyari.slice().reverse(), gos = L.slice(0, 3);
    gos.forEach(function (u, i) {
      var k = el('div', 'uk' + (u.onem >= 2 ? ' buyuk' : '') + (yeni && !i ? ' yeni' : '')); k.style.setProperty('--r', u.renk || T.vurgu);
      k.appendChild(el('span', 'zi', svg(IKON.alarm)));
      var m = el('button', 'um', '<b>' + kac(u.baslik) + '</b><span>' + kac(u.metin || '') + '</span><i>' + saat(u.t).slice(0, 5) + (u.tikla ? ' · tıkla, grafiğe git' : '') + '</i>');
      m.onclick = function () { uyariKapat(u.anahtar); if (u.tikla) u.tikla(); };
      k.appendChild(m);
      var x = el('button', 'ux', svg(IKON.carpi)); x.title = 'Gördüm'; x.onclick = function () { uyariKapat(u.anahtar); }; k.appendChild(x);
      uyariEl.appendChild(k);
    });
    if (L.length > 3) { var d = el('button', 'uh', '+' + (L.length - 3) + ' uyarı daha · hepsini gördüm'); d.onclick = function () { uyari = []; uyariCiz(false); }; uyariEl.appendChild(d); }
    if (yeni && gos.length) {
      if (!uyariIsik || !uyariIsik.isConnected) { uyariIsik = el('div', 'lie-isik'); document.body.appendChild(uyariIsik); }
      uyariIsik.style.setProperty('--r', gos[0].renk || T.vurgu); uyariIsik.className = 'lie-isik'; void uyariIsik.offsetWidth; uyariIsik.className = 'lie-isik yan' + (gos[0].onem >= 2 ? ' guclu' : '');
    }
    if (!L.length && baslikAsil) { document.title = baslikAsil; baslikAsil = ''; }
  }
  /** saniyede bir: süreli kartlar kapanır, sekme adı yanıp söner */
  function uyariTik() {
    var su = simdi(), n = uyari.length;
    uyari = uyari.filter(function (u) { return !u.sn || su - u.t < u.sn * 1000; });
    if (uyari.length !== n) uyariCiz(false);
    if (typeof document === 'undefined') return;
    if (uyari.length && gizliMi()) { if (!baslikAsil) baslikAsil = document.title; baslikSay++; document.title = baslikSay % 2 ? '🔔 ' + uyari[uyari.length - 1].baslik : baslikAsil; }
    else if (baslikAsil) { document.title = baslikAsil; baslikAsil = ''; }
  }

  /* ---------- fiyat alarmları: sınırsız, kalıcı, sembole bağlı ---------- */
  // {id, m: piyasa, ad, p, not, tek: bir kez, acik, t, caldi}. Grafikteki sembol her işlemde, öbürleri toplu fiyatla (10 sn) denetlenir.
  var alarmSon = {}, alarmNo = 0, artiEl = null, alarmEl = {}, alarmSurukle = null;
  function alarmEkle(p, secenek) {
    var A = Object.assign({ id: 'a' + simdi().toString(36) + (++alarmNo), m: SEM.pazar, ad: SEM.ad, base: SEM.base, p: +p, not: '', tek: true, acik: true, t: simdi(), caldi: 0 }, secenek || {});
    if (!(A.p > 0)) return null;
    ui.alarmlar.push(A); uiKaydet(); istek(true);
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* */ }
    return A;
  }
  function alarmSil(id) { ui.alarmlar = ui.alarmlar.filter(function (a) { return a.id !== id; }); uiKaydet(); alarmCizEl(sonC); istek(true); }
  function alarmBul(id) { return ui.alarmlar.filter(function (a) { return a.id === id; })[0]; }
  /** m piyasasının yeni fiyatı: aradan geçilen alarmlar çalar */
  function alarmFiyat(m, p) {
    if (!(p > 0)) return;
    var o = alarmSon[m]; alarmSon[m] = p;
    if (!(o > 0) || o === p) return;
    ui.alarmlar.forEach(function (a) {
      if (!a.acik || a.m !== m || (o < a.p) === (p < a.p) && p !== a.p) return;
      if (o === a.p) return; // alarm tam eski fiyatta kuruldu: önce uzaklaşsın
      if (!a.tek && simdi() - (a.caldi || 0) < 60000) return;
      a.caldi = simdi(); if (a.tek) a.acik = false; uiKaydet();
      var yon = p > o ? 'yukarı' : 'aşağı', px = masaPx(a.p), metin = a.ad + ' ' + px + ' ' + yon + ' geçildi' + (a.not ? ' · ' + a.not : '');
      anlat('alarm' + a.id + a.caldi, 'Alarm · ' + metin, p > o ? T.bull : T.bear, 1, 1000);
      uyariVer({ anahtar: 'alarm' + a.id + ':' + a.caldi, baslik: 'ALARM · ' + a.ad + ' ' + px, metin: (p > o ? '▲ ' : '▼ ') + 'fiyat ' + yon + ' geçti, şimdi ' + masaPx(p) + (a.not ? ' · ' + a.not : ''), renk: p > o ? T.bull : T.bear, onem: 2, tikla: function () { semDegistir(a.m, true); } });
      istek(true);
    });
  }
  var alarmYokT = 0;
  /** başka sembollerdeki alarmlar: kendi borsasının son mumundan (10 sn'de bir, en çok 8 piyasa sırayla) */
  var alarmSira = 0;
  function alarmTik() {
    if (rp.on) return; // oynatma fiyatı canlı alarmları çaldırmasın
    var p = anaFiyat.p > 0 && simdi() - anaFiyat.t < 20000 ? anaFiyat.p : sonFiyat.p;
    if (p > 0 && !semDegisiyor) alarmFiyat(SEM.pazar, p);
    if (simdi() - alarmYokT < 10000) return; alarmYokT = simdi();
    var M = {}; ui.alarmlar.forEach(function (a) { if (a.acik && a.m !== SEM.pazar) M[a.m] = 1; });
    var L = Object.keys(M); if (!L.length) return;
    for (var k = 0; k < Math.min(8, L.length); k++) (function (m) {
      mumKuyrukSon(m).then(function (px) { if (m !== SEM.pazar) alarmFiyat(m, px); }).catch(function () { /* */ });
    })(L[(alarmSira + k) % L.length]);
    alarmSira = (alarmSira + 8) % Math.max(1, L.length);
  }
  /** piyasanın son fiyatı: son 1 dk mumu (kapanmamış olan dahil) */
  function mumKuyrukSon(m) {
    var K = mumKaynagi(m); if (!K) return Promise.reject(new Error('piyasa'));
    return vekilBul(K).then(function (k) { var s = (Math.floor(simdi() / 60000) + 1) * 60000; return mumIste(k.m, k.m.kuy ? k.m.kuy(k.pid, mumBar(k.m, 60)[1]) : k.m.url(k.pid, mumBar(k.m, 60)[1], s - 300000, s, 5)).then(function (l) { if (!l.length) throw new Error('fiyat yok'); l.sort(function (a, b) { return a.t - b.t; }); return l[l.length - 1].c * (k.f || 1); }); });
  }
  function alarmDuzenle(a, x, y) {
    if (!artiEl) return;
    var capa = el('span', ''); capa.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;width:1px;height:1px'; document.body.appendChild(capa);
    popAc(capa, function (e) {
      pBas(e, 'ALARM · ' + a.ad);
      var gir = function (ad, deger, fn, sayi) { var l = el('label', 'gir'), inp = el('input'); l.appendChild(el('span', '', ad)); inp.value = deger; if (sayi) inp.setAttribute('inputmode', 'decimal'); inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') popKapat(); }); inp.addEventListener('input', function () { fn(inp.value); uiKaydet(); istek(true); }); l.appendChild(inp); e.appendChild(l); };
      gir('Fiyat', String(a.p), function (v) { var n = sayiOku(v); if (n > 0) { a.p = n; a.acik = true; a.caldi = 0; } }, true);
      gir('Not', a.not || '', function (v) { a.not = v.slice(0, 80); });
      pSeg(e, [['tek', 'Bir kez'], ['her', 'Her geçişte']], a.tek ? 'tek' : 'her', function (v) { a.tek = v === 'tek'; a.acik = true; uiKaydet(); popKapat(); });
      pCiz(e);
      pDug(e, { ad: 'Alarmı sil', im: false, fn: function () { alarmSil(a.id); } });
      pNot(e, 'Kapanınca kaydedilir. Alarm sayısında sınır yok; sayfa açık olduğu sürece çalışır.');
    });
    setTimeout(function () { var i = setInterval(function () { if (!popAcik || popAcik.anchor !== capa) { clearInterval(i); capa.remove(); } }, 300); }, 300);
  }
  function sayiOku(v) { v = String(v).trim().replace(/\s/g, ''); if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) v = v.replace(/,/g, ''); else v = v.replace(',', '.'); var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function adimYuvarla(p) { var d = SEM.dec !== undefined && p > sonFiyat.p * 0.2 ? SEM.dec : ondalik(p); return +p.toFixed(d); }
  /** fiyat etiketinin hemen solundaki + düğmesi ve alarm etiketleri */
  function alarmKur(host) {
    artiEl = el('button', 'lie-arti', '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>'); artiEl.title = 'Buraya alarm ekle';
    host.appendChild(artiEl);
    var sonP = NaN;
    host.addEventListener('pointermove', function (ev) {
      if (ev.target === artiEl || (artiEl.contains && artiEl.contains(ev.target))) return;
      var C0 = sonC, r = host.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
      if (!C0 || ui.arac !== 'imlec' || x < 0 || x > C0.paneW || y < 2 || y > C0.yAlt - 2) { artiEl.className = 'lie-arti'; return; }
      var pa = priceApi(), p = pa ? pa.apis[0].coordinateToPrice(y) : NaN; if (!(p > 0)) { artiEl.className = 'lie-arti'; return; }
      sonP = p; artiEl.style.left = (C0.paneW - 19) + 'px'; artiEl.style.top = Math.round(y - 9) + 'px'; artiEl.className = 'lie-arti ac';
    });
    host.addEventListener('pointerleave', function () { artiEl.className = 'lie-arti'; });
    artiEl.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    artiEl.addEventListener('click', function (ev) { ev.stopPropagation(); if (!(sonP > 0)) return; var a = alarmEkle(adimYuvarla(sonP)); if (a) { zilCal(1); alarmDuzenle(a, ev.clientX - 190, ev.clientY + 8); } });
  }
  function alarmCizEl(C) {
    if (!hostEl || !C) return;
    var gor = {};
    ui.alarmlar.forEach(function (a) {
      if (a.m !== SEM.pazar) return;
      var y = C.y(a.p); if (!sonlu(y) || y < 6 || y > C.yAlt - 6) return;
      gor[a.id] = 1;
      var e = alarmEl[a.id];
      if (!e || !e.isConnected) {
        e = alarmEl[a.id] = el('button', 'lie-al', svg(IKON.alarm) + '<span></span>'); hostEl.appendChild(e);
        e.title = 'Alarm: tıkla düzenle, sürükle taşı';
        e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); ev.preventDefault(); alarmSurukle = { id: a.id, y0: ev.clientY, oynadi: false }; try { e.setPointerCapture(ev.pointerId); } catch (x) { /* */ } });
        e.addEventListener('pointermove', function (ev) { if (!alarmSurukle || alarmSurukle.id !== a.id) return; if (Math.abs(ev.clientY - alarmSurukle.y0) > 3) alarmSurukle.oynadi = true; if (!alarmSurukle.oynadi) return; var A = alarmBul(a.id), pa = priceApi(), r = hostEl.getBoundingClientRect(), p = pa ? pa.apis[0].coordinateToPrice(ev.clientY - r.top) : NaN; if (A && p > 0) { A.p = adimYuvarla(p); A.acik = true; A.caldi = 0; istek(true); } });
        e.addEventListener('pointerup', function (ev) { ev.stopPropagation(); var s = alarmSurukle; alarmSurukle = null; var A = alarmBul(a.id); if (!A) return; if (s && s.oynadi) { uiKaydet(); return; } alarmDuzenle(A, ev.clientX - 180, ev.clientY + 10); });
      }
      var m = masaPx(a.p) + (a.not ? ' · ' + a.not : '') + (a.acik ? '' : ' · çaldı'), sp = e.children[1];
      if (sp && sp.textContent !== m) sp.textContent = m;
      e.className = 'lie-al' + (a.acik ? '' : ' bitti');
      e.style.top = Math.round(y - 9) + 'px'; e.style.right = (C.hostW - C.paneW + 24) + 'px';
      var g = C.g; g.strokeStyle = rgba(T.amber, a.acik ? 0.75 : 0.3); g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(C.paneW, Math.round(y) + 0.5); g.stroke(); g.setLineDash([]);
    });
    for (var id in alarmEl) if (!gor[id]) { alarmEl[id].remove(); delete alarmEl[id]; }
  }
  function alarmKaldir() { if (artiEl) { artiEl.remove(); artiEl = null; } for (var id in alarmEl) alarmEl[id].remove(); alarmEl = {}; if (uyariEl) { uyariEl.remove(); uyariEl = null; } if (uyariIsik) { uyariIsik.remove(); uyariIsik = null; } }
