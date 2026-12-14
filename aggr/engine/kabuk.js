  /* =========================== KABUK: üst çubuk · sol araçlar · sağ simgeler · açılır panel =========================== */
  // Grafik ortada tek parça; aggr'ın kendi başlığı ve üst yazıları gizlenir (aggr menüsü sağ çubuğun altında durur).
  // Sağ simge: bas = panel sola açılır, bir daha bas = kapanır. Panel kapalıyken grafik bütün genişliği kullanır.
  var UST_H = 44, SOL_W = 0, SAG_W = 0, BOSLUK = 8; // SOL_W 0: sol çubuk yok, araçlar grafiğin sol altındaki + düğmesinde (v46)
  var IKON = {
    imlec: '<path d="M8 1.5v5M8 9.5v5M1.5 8h5M9.5 8h5"/>',
    trend: '<path d="M4.2 11.8l7.6-7.6"/><circle cx="3.2" cy="12.8" r="1.5"/><circle cx="12.8" cy="3.2" r="1.5"/>',
    isinC: '<path d="M4.2 11.8L14.5 1.5"/><circle cx="3.2" cy="12.8" r="1.5"/><circle cx="9" cy="7" r="1.5" fill="var(--l-z)"/>',
    uzat: '<path d="M1.5 14.5l13-13"/><circle cx="5" cy="11" r="1.5" fill="var(--l-z)"/><circle cx="11" cy="5" r="1.5" fill="var(--l-z)"/>',
    yatay: '<path d="M1.2 8h5.3M9.5 8h5.3"/><circle cx="8" cy="8" r="1.5"/>',
    isin: '<path d="M4.8 8h10"/><circle cx="3.2" cy="8" r="1.5"/>',
    dikey: '<path d="M8 1.2v5.3M8 9.5v5.3"/><circle cx="8" cy="8" r="1.5"/>',
    kanal: '<path d="M2 10l9-8M5 14l9-8"/><circle cx="2" cy="10" r="1.2" fill="var(--l-z)"/><circle cx="11" cy="2" r="1.2" fill="var(--l-z)"/><circle cx="9.5" cy="10" r="1.2" fill="var(--l-z)"/>',
    kutu: '<rect x="2.5" y="4" width="11" height="8"/><circle cx="2.5" cy="4" r="1.2" fill="var(--l-z)"/><circle cx="13.5" cy="12" r="1.2" fill="var(--l-z)"/>',
    fib: '<path d="M2 3.2h12M2 6.8h12M2 10h12M2 13.2h12"/><circle cx="3.4" cy="13.2" r="1.2" fill="var(--l-z)"/><circle cx="12.6" cy="3.2" r="1.2" fill="var(--l-z)"/>',
    uzun: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M2.5 9h11"/><path d="M8 7V4.5M6.6 5.9L8 4.5l1.4 1.4"/>',
    kisa: '<rect x="2.5" y="2.5" width="11" height="11" rx="1.5"/><path d="M2.5 7h11"/><path d="M8 9v2.5M6.6 10.1L8 11.5l1.4-1.4"/>',
    metin: '<path d="M3 4.5V3h10v1.5M8 3v10M6 13h4"/>',
    cetvel: '<path d="M2 11L11 2l3 3-9 9zM4.2 8.8l1.4 1.4M6.4 6.6L8.2 8.4M8.6 4.4L10 5.8"/>',
    miknatis: '<path d="M4 2.5v5.5a4 4 0 0 0 8 0V2.5M4 2.5h2.6v5.5a1.4 1.4 0 0 0 2.8 0V2.5H12"/><path d="M4 5h2.6M9.4 5H12"/>',
    surekli: '<path d="M2.5 13.5l.8-3L10 3.8a1.4 1.4 0 0 1 2 0l.2.2a1.4 1.4 0 0 1 0 2L5.5 12.7z"/><path d="M10.5 12.5h3.4M12.2 10.8v3.4"/>',
    kilit: '<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>',
    kilitAc: '<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 4.8-.9"/>',
    goz: '<path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
    gozKapali: '<path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z"/><path d="M2.5 13.5l11-11"/>',
    geri: '<path d="M6 4L2.8 7.2 6 10.4"/><path d="M3 7.2h6.5a3.3 3.3 0 0 1 0 6.6H7.5"/>',
    ileri: '<path d="M10 4l3.2 3.2L10 10.4"/><path d="M13 7.2H6.5a3.3 3.3 0 0 0 0 6.6h2"/>',
    sil: '<path d="M3 4.5h10M6.2 4.5V3h3.6v1.5M4.5 4.5l.8 9h5.4l.8-9"/>',
    alarm: '<path d="M8 1.8a4 4 0 0 0-4 4v2.2L2.8 10.3h10.4L12 8V5.8a4 4 0 0 0-4-4zM6.5 11.8a1.5 1.5 0 0 0 3 0"/>',
    alarmKapali: '<path d="M8 1.8a4 4 0 0 0-4 4v2.2L2.8 10.3h10.4L12 8V5.8a4 4 0 0 0-4-4zM6.5 11.8a1.5 1.5 0 0 0 3 0M2.5 14l11-12"/>',
    tema: '<circle cx="8" cy="8" r="5.2"/><path d="M8 2.8a5.2 5.2 0 0 1 0 10.4z" fill="currentColor"/>',
    risk: '<path d="M3.5 12.5l9-9"/><circle cx="4.6" cy="4.6" r="1.7"/><circle cx="11.4" cy="11.4" r="1.7"/>',
    fx: '<path d="M2 12.5l3.2-5 2.6 2.6L11 4.5"/><circle cx="12.6" cy="3" r="1.5"/><path d="M2 14.5h12"/>',
    ara: '<circle cx="7" cy="7" r="4.4"/><path d="M10.4 10.4L14 14"/>',
    asagi: '<path d="M4 6.2L8 10.2l4-4"/>', yukari: '<path d="M4 9.8l4-4 4 4"/>',
    yildiz: '<path d="M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z"/>',
    yildizDolu: '<path d="M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z" fill="currentColor"/>',
    efekt: '<path d="M9 1.6L3.4 9h4l-.6 5.4L12.6 7h-4z"/>',
    tablo: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M2 6.4h12M6.4 6.4V13"/>',
    lamba: '<path d="M5.7 10.4a4.5 4.5 0 1 1 4.6 0c-.5.4-.7.9-.7 1.5H6.4c0-.6-.2-1.1-.7-1.5z"/><path d="M6.6 13.9h2.8"/>', carpi: '<path d="M4 4l8 8M12 4l-8 8"/>', zil: '<path d="M2.5 4h11M2.5 8h11M2.5 12h7"/>', mum: '<path d="M5 2v2M5 10v3M11 3v2M11 11v2"/><rect x="3.4" y="4" width="3.2" height="6"/><rect x="9.4" y="5" width="3.2" height="6" fill="currentColor"/>'
  };
  var kb = null, kabukRO = null, altRozet = {};
  function kabukKur() {
    if (kb && kb.ust.isConnected) return;
    if (!document.body) return;
    kabukKaldir();
    kb = { ust: el('div', 'lie-ust'), sol: el('div', 'lie-sol'), sag: el('div', 'lie-sag'), panel: el('div', 'lie-panel') };
    ustKur(); solKur(); sagKur();
    var tut = el('div', 'lp-tut'); tut.title = 'Sürükle: panel genişliği'; kb.panel.appendChild(tut); panelTut(tut);
    kb.govde = el('div', 'lp-gov'); kb.panel.appendChild(kb.govde);
    var bos = el('span', 'dok-bos'); kb.akis = el('div', 'dok-akis'); bos.appendChild(kb.akis); kb.sol.appendChild(bos); kb.sol.appendChild(kb.sag); akisSurPlan(300); // v50: tek alt şerit — solda + ve araçlar, sağda Kâğıt ve Menü
    [kb.ust, kb.sol, kb.panel].forEach(function (x) { document.body.appendChild(x); });
    balonBagla(kb.ust, 'alt'); balonBagla(kb.sol, 'ust');
    kagitKur();
    if (document.body.classList) document.body.classList.add('lie-kabuk');
    document.addEventListener('keydown', kabukTus, true);
    panelUygula();
  }
  function kabukKaldir() {
    modalKapat();
    if (kabukRO) { try { kabukRO.disconnect(); } catch (e) { /* */ } kabukRO = null; }
    if (!kb) return;
    kagitKaldir();
    if (kb.fabDis) { document.removeEventListener('pointerdown', kb.fabDis, true); document.removeEventListener('keydown', kb.fabTus, true); }
    if (kb.menDis) { document.removeEventListener('pointerdown', kb.menDis, true); document.removeEventListener('keydown', kb.menTus, true); }
    [kb.ust, kb.sol, kb.sag, kb.panel].forEach(function (x) { x.remove(); });
    kb = null;
    document.removeEventListener('keydown', kabukTus, true);
    if (document.body && document.body.classList) document.body.classList.remove('lie-kabuk');
  }
  /** panel genişliği → grafiğin yeri (CSS değişkeni) → aggr grafiğini yeniden boyutla */
  function panelUygula() {
    if (!kb) return;
    var ac = ui.acik.length > 0 && !dTam, w = panelW();
    kb.panel.className = 'lie-panel' + (ac ? ' acik' : '');
    kb.panel.style.width = w + 'px';
    document.documentElement.style.setProperty('--lsag', (SAG_W + BOSLUK + (ac ? w + BOSLUK : 0)) + 'px');
    boyutla();
  }
  function panelW() { return Math.round(clamp(+ui.panelW || 392, 270, Math.max(280, (W.innerWidth || 1366) * 0.62))); }
  var boyutBekle = false;
  function boyutla() {
    if (boyutBekle) return; boyutBekle = true;
    var f = function () { boyutBekle = false; if (ch && ch.refreshChartDimensions) { try { ch.refreshChartDimensions(); } catch (e) { hataYaz('boyut', e); } } istek(true); dIstek(true); };
    setTimeout(f, 0);
  }
  function panelTut(t) {
    t.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); var x0 = ev.clientX, w0 = panelW();
      var har = function (e2) { ui.panelW = w0 + (x0 - e2.clientX); panelUygula(); };
      var bir = function () { W.removeEventListener('pointermove', har, true); W.removeEventListener('pointerup', bir, true); uiKaydet(); };
      W.addEventListener('pointermove', har, true); W.addEventListener('pointerup', bir, true);
    });
    t.addEventListener('dblclick', function () { ui.panelW = 392; uiKaydet(); panelUygula(); });
  }

  /* ---------- balon: düğmenin yanında hemen açılan kısa açıklama ---------- */
  var balonEl = null;
  function balonBagla(kap, yon) {
    kap.addEventListener('pointerover', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !kap.contains(b)) return;
      if (b.title) { b.setAttribute('data-ad', b.title); b.setAttribute('aria-label', b.title); b.removeAttribute('title'); }
      var m = b.getAttribute('data-ad'); if (m) balonGoster(b, m, yon);
    });
    kap.addEventListener('pointerout', function (e) { if (!e.relatedTarget || !kap.contains(e.relatedTarget) || !(e.relatedTarget.closest && e.relatedTarget.closest('button'))) balonGizle(); });
    kap.addEventListener('pointerdown', balonGizle);
  }
  function balonGoster(b, m, yon) {
    if (!balonEl || !balonEl.isConnected) { balonEl = el('div', 'lie-balon'); document.body.appendChild(balonEl); }
    if (balonEl.textContent !== m) balonEl.textContent = m;
    var r = b.getBoundingClientRect(), w = balonEl.offsetWidth, h = balonEl.offsetHeight, x, y;
    if (yon === 'sag') { x = r.right + 10; y = r.top + r.height / 2 - h / 2; } else if (yon === 'sol') { x = r.left - w - 10; y = r.top + r.height / 2 - h / 2; } else if (yon === 'ust') { x = r.left + r.width / 2 - w / 2; y = r.top - h - 10; } else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 8; }
    balonEl.style.left = Math.round(clamp(x, 4, W.innerWidth - w - 4)) + 'px'; balonEl.style.top = Math.round(clamp(y, 4, W.innerHeight - h - 4)) + 'px'; balonEl.className = 'lie-balon acik';
  }
  function balonGizle() { if (balonEl) balonEl.className = 'lie-balon'; }

  /* ---------- üst çubuk ---------- */
  function ustKur() {
    var u = kb.ust; u.innerHTML = '';
    var dug = function (sinif, html, baslik, f) { var b = el('button', sinif, html); b.title = baslik; b.onclick = function (e) { e.stopPropagation(); f(b); }; u.appendChild(b); return b; };
    var ayr = function () { u.appendChild(el('span', 'ayr')); };
    kb.sem = dug('sem', svg(IKON.ara) + '<b></b><i></i>', 'Sembol ara: bütün borsalar (harf yazmaya başlaman yeter)', function () { sembolPencere(''); });
    ayr();
    kb.zd = el('div', 'zd'); u.appendChild(kb.zd);
    kb.zdMenu = dug('zdm', svg(IKON.asagi), 'Bütün zaman dilimleri (rakam yazmaya başlaman yeter: 45, 15sn, 2s)', zdMenuAc);
    ayr();
    kb.fx = dug('fx', svg(IKON.fx) + '<span>İndikatörler</span>', 'İndikatör ekle ( / )', function () { gstPencere(); });
    kb.favG = dug('fv', svg(IKON.yildiz), 'Favori indikatörler', gstFavMenu);
    ayr();
    kb.alarm = dug('', '', 'Alarmlar, zil ve bildirimler', alarmMenu);
    kb.geri = dug('', svg(IKON.geri), 'Geri al (Ctrl+Z)', cizimGeriAl);
    kb.ileri = dug('', svg(IKON.ileri), 'Yinele (Ctrl+Y)', cizimIleriAl);
    ayr();
    kb.oynat = dug('oyn', svg('<path d="M7.5 3.5L3 8l4.5 4.5M13 3.5L8.5 8l4.5 4.5"/>') + '<span>Oynat</span>', 'Geçmişi oynat: grafiği bir mumda kes, oradan ileri oynat (Alt+R)', function () { if (rp.on || rp.sec) rpBitir(); else rpSecimBasla(); });
    u.appendChild(el('span', 'bos'));
    kb.isl = dug('isl', svg('<path d="M2.5 12.5l3.5-4 3 2.5 4.5-6"/><path d="M10.5 5h3v3"/>') + '<span>İşlem</span>', 'Kâğıt işlem: sağdan açılan emir paneli (pozisyonlar alttaki Hesap Yöneticisinde)', function () { emirAc(true); });
    kb.risk = dug('poz', svg(IKON.risk) + '<span></span>', 'Pozisyonum: açık pozisyonunu gir ve izle · hesap ve risk %', pozPenceresi);
    kb.efekt = dug('', svg(IKON.efekt), 'Efektler ve konuşan grafik', efektMenu);
    kb.mum = dug('', svg(IKON.mum), 'Mum renkleri', mumMenu);
    kb.tema = dug('', svg(IKON.tema), 'Görünüm: karanlık / açık / sistem ve renkler', temaMenu);
    dug('', svg(IK.kamera), 'Grafiğin görüntüsünü kopyala', grafikFoto);
    dug('', svg(IK.tam), 'Tam ekran (F11)', function () { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { /* */ } });
    zdYenile();
  }
  function favZd() { if (!Array.isArray(ui.favZd) || !ui.favZd.length) ui.favZd = ZD_FAV.slice(); return ui.favZd.slice().sort(function (a, b) { return a - b; }); }
  function zdYenile() {
    if (!kb) return;
    var l = favZd(), su = ch && ch.timeframe ? ch.timeframe : tf, gos = l.indexOf(su) >= 0 ? l : l.concat([su]), an = gos.join(',') + '|' + su;
    if (kb.zdAn === an) return; kb.zdAn = an;
    kb.zd.innerHTML = '';
    gos.forEach(function (sn) { var b = el('button', sn === su ? 'secili' : '', zdYaz(sn)); b.title = zdUzun(sn); b.onclick = function () { [].forEach.call(kb.zd.children, function (x) { x.classList.toggle('secili', x === b); }); zamanDilimi(sn); }; kb.zd.appendChild(b); });
  }
  function zdFav(sn) { var l = favZd(), i = l.indexOf(sn); if (i >= 0) { if (l.length > 1) l.splice(i, 1); } else l.push(sn); ui.favZd = l; uiKaydet(); kb.zdAn = ''; zdYenile(); }
  function zdMenuAc(anchor) {
    popAc(anchor, function (e, yenile) {
      var su = ch && ch.timeframe ? ch.timeframe : tf, fav = favZd();
      var sira = function (sn) {
        var r = el('div', 'zs' + (sn === su ? ' secili' : '')), a = el('button', 'zn', '<b>' + zdYaz(sn) + '</b><span>' + zdUzun(sn) + '</span>'), y = el('button', 'yl' + (fav.indexOf(sn) >= 0 ? ' var' : ''), svg(fav.indexOf(sn) >= 0 ? IKON.yildizDolu : IKON.yildiz));
        a.onclick = function () { zamanDilimi(sn); popKapat(); };
        y.title = fav.indexOf(sn) >= 0 ? 'Üst çubuktan çıkar' : 'Üst çubuğa ekle'; y.onclick = function (ev) { ev.stopPropagation(); zdFav(sn); yenile(); };
        r.appendChild(a); r.appendChild(y); return r;
      };
      var g = el('div', 'zg');
      var ek = (ui.ekZd || []).slice().sort(function (a, b) { return a - b; });
      ZDLER.concat(ek.length ? [['ÖZEL', ek]] : []).forEach(function (z) { var k = el('div', 'zk'); k.appendChild(el('div', 'pb', z[0])); z[1].forEach(function (sn) { k.appendChild(sira(sn)); }); g.appendChild(k); });
      e.appendChild(g); pCiz(e);
      var l = el('label', 'gir'), inp = el('input'); l.appendChild(el('span', '', 'Özel dilim')); inp.placeholder = '7d · 20sn · 90d · 5s'; inp.style.width = '130px'; inp.style.textAlign = 'left';
      inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') { var sn = zdOku(inp.value); if (!sn) { inp.classList.add('hata'); return; } var bilinen = ZDLER.some(function (z) { return z[1].indexOf(sn) >= 0; }); ui.ekZd = ui.ekZd || []; if (!bilinen && ui.ekZd.indexOf(sn) < 0) ui.ekZd.push(sn); uiKaydet(); zamanDilimi(sn); popKapat(); } });
      l.appendChild(inp); e.appendChild(l);
      pNot(e, 'sn = saniye, d = dakika, s = saat, g = gün. Yıldız = üst çubukta göster.');
    });
  }
  function gstFavMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'FAVORİ İNDİKATÖRLER');
      if (!ui.favGst.length) pNot(e, 'Henüz favori yok. İndikatörler penceresinde yıldıza bas.');
      ui.favGst.filter(function (k) { return GST[k] && !ui.silGst[k]; }).forEach(function (k) { var g = GST[k], n = gstVar(k); pDug(e, { ad: g.kisa, not: n && g.coklu ? '+1 ekle' : '', secili: n, acikKal: true, fn: function () { if (n && !g.coklu) gstTurSil(k); else gstEkle(k); yenile(); } }); });
      pCiz(e);
      pDug(e, { ad: 'Bütün indikatörler…', im: false, fn: function () { gstPencere('hepsi'); } });
      if (ui.gst.length) pDug(e, { ad: 'Grafiği temizle', not: ui.gst.length + ' indikatör', im: false, fn: function () { ui.gst = []; gstDegisti(); } });
    });
  }
  function alarmMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      e.classList.add('al-pop');
      var L = ui.alarmlar.slice().sort(function (a, b) { return (b.acik ? 1 : 0) - (a.acik ? 1 : 0) || b.t - a.t; });
      pBas(e, 'ALARMLAR · ' + ui.alarmlar.filter(function (a) { return a.acik; }).length + ' kurulu');
      if (!L.length) pNot(e, 'Alarm yok. Grafikte fareyi gezdir, fiyat etiketinin solundaki + düğmesine bas. Sayı sınırı yok.');
      var kt = el('div', 'al-l');
      L.forEach(function (a) {
        var r = el('div', 'al-s' + (a.acik ? '' : ' bitti')), b = el('button', 'al-m', '<b>' + kac(a.ad) + '</b><span>' + masaPx(a.p) + (a.not ? ' · ' + kac(a.not) : '') + '</span><i>' + (a.acik ? (a.tek ? 'bir kez' : 'her geçişte') : 'çaldı ' + saat(a.caldi).slice(0, 5)) + '</i>');
        b.title = 'Grafiğine git'; b.onclick = function () { popKapat(); semDegistir(a.m, true); };
        var t = el('button', 'al-k', a.acik ? 'durdur' : 'yeniden kur'); t.onclick = function () { a.acik = !a.acik; a.caldi = 0; uiKaydet(); yenile(); istek(true); };
        var x = el('button', 'al-x', svg(IKON.carpi)); x.title = 'Sil'; x.onclick = function () { alarmSil(a.id); yenile(); };
        r.appendChild(b); r.appendChild(t); r.appendChild(x); kt.appendChild(r);
      });
      e.appendChild(kt);
      pDug(e, { ad: 'Şimdiki fiyata alarm kur', im: false, acikKal: true, fn: function () { var p = pozFiyat(); if (p > 0) { alarmEkle(adimYuvarla(p)); yenile(); } } });
      pCiz(e); pBas(e, 'ZİL');
      pSeg(e, Object.keys(ZILLER).map(function (k) { return [k, ZILLER[k]]; }), ui.zil, function (v) { ui.zil = v; uiKaydet(); zilSon = 0; zilCal(2, true); yenile(); });
      pSeg(e, [['0.35', 'Kısık'], ['0.8', 'Normal'], ['1.4', 'Yüksek']], String(ui.zilSes), function (v) { ui.zilSes = +v; uiKaydet(); zilSon = 0; zilCal(2, true); yenile(); });
      pCiz(e); pBas(e, 'BİLDİRİMLER');
      [['tost', 'Piyasa olaylarını grafikte göster'], ['alarm', 'Alarmlarımı ekranda göster'], ['ses', 'Sesli uyarı'], ['alarmAkis', 'Defter ve akış olayları da']].forEach(function (a) {
        pDug(e, { ad: a[1], secili: ui[a[0]], acikKal: true, fn: function () {
          ui[a[0]] = !ui[a[0]];
          if (ui[a[0]] && a[0] === 'ses') { zilSon = 0; zilCal(1, true); }
          if (a[0] === 'alarm' && ui.alarm) { try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch (x) { /* */ } }
          uiKaydet(); kabukYenile(); yenile();
        } });
      });
      pDug(e, { ad: 'Bildirim geçmişi', im: false, fn: function () { if (!acikMi('bildirim')) bolumAc('bildirim'); } });
    });
  }
  function mumMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'MUM RENKLERİ');
      Object.keys(MUM_RENK).forEach(function (k) {
        var c = mumRenk(k);
        pDug(e, { ad: MUM_RENK[k].ad, not: MUM_RENK[k].not, secili: (ui.mum || 'tema') === k, acikKal: true, on: '<span class="ren"><i style="background:' + c[0] + '"></i><i style="background:' + c[1] + '"></i></span>', fn: function () { ui.mum = k; uiKaydet(); temaUygula(); yenile(); } });
      });
      pNot(e, 'Yalnız mumları değiştirir; defter ve indikatör renkleri görünüm menüsünden gelir.');
    });
  }
  function grafikFoto() {
    try {
      var a = ch.chartInstance.takeScreenshot(), k = document.createElement('canvas'); k.width = a.width; k.height = a.height;
      var g = k.getContext('2d'); g.fillStyle = T.zemin; g.fillRect(0, 0, k.width, k.height); g.drawImage(a, 0, 0); g.drawImage(canvas, 0, 0);
      var d = W.devicePixelRatio || 1; g.font = '700 ' + 13 * d + 'px ' + T.font; g.fillStyle = T.text; g.textBaseline = 'top'; g.fillText(SEM.ad + ' · ' + zdYaz(tf) + ' · OKX · ' + new Date().toLocaleString('tr-TR'), 12 * d, 10 * d);
      fotoVer(k, 'grafik');
    } catch (e) { hataYaz('görüntü', e); }
  }
  function fotoVer(k, ad) {
    k.toBlob(function (bl) {
      var indir = function () { var a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = ad + '-' + SEM.base + '-' + simdi() + '.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); };
      try { navigator.clipboard.write([new ClipboardItem({ 'image/png': bl })]).then(function () { anlat('foto' + simdi(), 'Görüntü panoya kopyalandı (Ctrl+V ile yapıştır)', T.mint, 1, 0); }, indir); } catch (e) { indir(); }
    });
  }

  /* ---------- çizim araçları: grafiğin sol altında + düğmesi (v46) ---------- */
  // Sol çubuk kalktı, grafik genişledi. Sol altta cam bir hap: imleç + son kullanılan üç araç; yanında + düğmesi.
  // + basılınca araç ızgarası düğmeden "doğar" (+ döner, × olur). Kategoriler iç içe: "Çizgiler" içine girilir, ‹ ile dönülür.
  // Araç seçilince ızgara kapanır; çizim bitince imlece dönülür. Dışarı tıklamak ya da Esc ızgarayı kapatır.
  var ARAC_KAT = [ // v53: TradingView kategorileri
    { id: 'cizgi', ad: 'Çizgiler', ikon: 'trend', alt: ['trend', 'isinC', 'bilgi', 'uzat', 'aci', 'yatay', 'isin', 'dikey', 'kesisim'] },
    { id: 'kanal', ad: 'Kanallar', ikon: 'kanal', alt: ['kanal', 'regresyon', 'duzTD'] },
    { id: 'dirgen', ad: 'Dirgenler', ikon: 'dirgen', alt: ['dirgen'] },
    { id: 'fib', ad: 'Fibonacci', ikon: 'fib', alt: ['fib', 'fibUzat', 'fibZaman'] },
    { id: 'sekil', ad: 'Şekiller', ikon: 'kutu', alt: ['kutu', 'metin'] },
    { id: 'poz', ad: 'Tahmin', ikon: 'uzun', alt: ['uzun', 'kisa'] },
    { id: 'hacim', ad: 'Hacim tabanlı', ikon: 'hprofil', alt: ['avwap', 'hprofil'] },
    { id: 'olcum', ad: 'Ölçümler', ikon: 'cetvel', alt: ['fiyatAr', 'tarihAr', 'cetvel'] },
    { id: 'ayar', ad: 'Çizim ayarı', ikon: 'miknatis', alt: [{ ayar: 'miknatis', ad: 'Mıknatıs', ikon: 'miknatis' }, { ayar: 'surekli', ad: 'Çizimde kal', ikon: 'surekli' }, { ayar: 'cizimKilit', ad: 'Hepsini kilitle', ikon: 'kilit' }, { ayar: 'cizimGizli', ad: 'Hepsini gizle', ikon: 'goz' }] },
    { islem: 'sil', ad: 'Temizle', ikon: 'sil' }
  ];
  var KISA_AD = { trend: 'Trend', isinC: 'Işın', uzat: 'Uzatılmış', yatay: 'Yatay', isin: 'Yatay ışın', dikey: 'Dikey', kanal: 'Kanal', fib: 'Fibonacci', kutu: 'Kutu', uzun: 'Long', kisa: 'Short', metin: 'Metin', cetvel: 'Tarih + fiyat', imlec: 'İmleç' };
  var fab = { acik: false, sayfa: null };
  function sonAraclar() { var l = (ui.sonArac || []).filter(function (a) { return ARAC[a] && a !== 'imlec'; }); ['trend', 'yatay', 'fib'].forEach(function (a) { if (l.length < 3 && l.indexOf(a) < 0) l.push(a); }); return l.slice(0, 3); }
  function solKur() {
    var s = kb.sol; s.innerHTML = ''; kb.arac = []; kb.ayar = {};
    // v50: + en solda; yanında sağa doğru açılıp kapanan sık kullanılanlar çekmecesi (sürükle-bırak ile sıralanır)
    var hap = el('div', 'fab-hap'), arti = el('button', 'fab-arti', '<i></i><i></i>'), izg = el('div', 'fab-izg lie-cam'), ck = el('button', 'dok-ck', svg('<path d="M6 4l4 4-4 4"/>'));
    arti.title = 'Bütün çizim araçları · bir aracı çekmeceye sürükleyerek ekle'; arti.onclick = function (ev) { ev.stopPropagation(); fabAc(!fab.acik); };
    ck.title = 'Sık kullanılanlar: aç / kapat'; ck.onclick = function (ev) { ev.stopPropagation(); ui.dokKapali = !ui.dokKapali; uiKaydet(); dokDurum(); };
    s.appendChild(izg); s.appendChild(arti); s.appendChild(ck); s.appendChild(hap);
    kb.fab = { hap: hap, arti: arti, izg: izg, ck: ck };
    fabHap(); dokDurum();
    if (!kb.fabDis) {
      kb.fabDis = function (ev) { if (fab.acik && kb.fab && !kb.fab.izg.contains(ev.target) && !kb.fab.arti.contains(ev.target)) fabAc(false); };
      kb.fabTus = function (ev) { if (fab.acik && ev.key === 'Escape') { ev.stopPropagation(); fabAc(false); } };
      document.addEventListener('pointerdown', kb.fabDis, true); document.addEventListener('keydown', kb.fabTus, true);
    }
  }
  /** v49: sol alt uzun cam çubuk (yatay kenar çubuğu). İmleç · çubuktaki araçlar · mıknatıs, kilit, gizle · temizle; + bütün araçlar.
   *  Çubuktaki araç: sağ tık çıkarır. Izgaradaki araç: sağ tık çubuğa ekler. Seçim tarayıcıda saklanır (ui.aracDok). */
  var DOK_VARS = ['trend', 'yatay', 'fib', 'kutu', 'uzun', 'kisa', 'metin', 'cetvel'];
  function dokAraclar() { var l = Array.isArray(ui.aracDok) ? ui.aracDok.filter(function (a) { return ARAC[a] && a !== 'imlec'; }) : DOK_VARS.slice(); return l.length ? l : DOK_VARS.slice(); }
  function dokDegis(a, ekle) { var l = dokAraclar().filter(function (x) { return x !== a; }); if (ekle) l.push(a); if (!l.length) return; ui.aracDok = l.slice(0, 12); uiKaydet(); fabHap(); }
  function dokDurum() { if (kb && kb.sol) kb.sol.classList.toggle('dok-kapali', !!ui.dokKapali); }
  /* ---------- sürükle-bırak (v50): çekmecede sıralama, ızgaradan çekmeceye ekleme, şeritten yukarı çekip çıkarma; menüde bölüm sıralama ----------
   * Fare 5 px kıpırdamadan bırakılırsa normal tıklamadır. Sürüklerken öğe imleci izler, diğerleri yer açar. */
  var sur = null;
  function surBasla(ev, o) {
    if (ev.button !== 0) return;
    var x0 = ev.clientX, y0 = ev.clientY, hayalet = null, basladi = false;
    var hareket = function (e) {
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!basladi) { if (Math.abs(dx) + Math.abs(dy) < 6) return; basladi = true; sur = o; hayalet = o.hayalet(); document.body.appendChild(hayalet); document.body.classList.add('lie-surukle'); if (o.basla) o.basla(); }
      hayalet.style.transform = 'translate(' + (e.clientX - 16) + 'px,' + (e.clientY - 16) + 'px)'; o.hedef(e);
    };
    var bit = function (e) {
      document.removeEventListener('pointermove', hareket, true); document.removeEventListener('pointerup', bit, true);
      if (!basladi) return;
      e.preventDefault(); e.stopPropagation(); hayalet.remove(); document.body.classList.remove('lie-surukle'); sur = null;
      var dur = function (c) { c.preventDefault(); c.stopPropagation(); document.removeEventListener('click', dur, true); }; document.addEventListener('click', dur, true); setTimeout(function () { document.removeEventListener('click', dur, true); }, 50);
      o.birak(e);
    };
    document.addEventListener('pointermove', hareket, true); document.addEventListener('pointerup', bit, true);
  }
  function hayaletYap(html) { var h = el('div', 'lie-hayalet lie-cam', html); return h; }
  /** çekmecedeki araçların sırası içinde imlecin x'ine göre yer */
  function dokYer(e) {
    var H = kb.fab.hap, l = [].slice.call(H.querySelectorAll('button[data-a]')).filter(function (b) { return b.getAttribute('data-a') !== 'imlec'; }), i = 0;
    l.forEach(function (b, k) { var r = b.getBoundingClientRect(); if (e.clientX > r.left + r.width / 2) i = k + 1; });
    var r0 = kb.sol.getBoundingClientRect(), ic = e.clientY > r0.top - 30 && e.clientY < r0.bottom + 20 && e.clientX > r0.left - 20 && e.clientX < r0.right;
    l.forEach(function (b, k) { b.classList.toggle('yer-sol', ic && k === i); b.classList.toggle('yer-sag', ic && i === l.length && k === l.length - 1); });
    return ic ? i : -1;
  }
  function dokTemizle() { kb.fab.hap.querySelectorAll('.yer-sol,.yer-sag,.suruklenen').forEach(function (b) { b.classList.remove('yer-sol', 'yer-sag', 'suruklenen'); }); }
  function dokSurukle(ev, a, btn) {
    surBasla(ev, {
      hayalet: function () { return hayaletYap(svg(IKON[a])); },
      basla: function () { if (btn) btn.classList.add('suruklenen'); if (ui.dokKapali) { ui.dokKapali = false; dokDurum(); } },
      hedef: function (e) { dokYer(e); },
      birak: function (e) {
        var i = dokYer(e), l = dokAraclar(), eski = l.indexOf(a); dokTemizle();
        if (i < 0) { if (btn && l.length > 1) { l.splice(eski, 1); ui.aracDok = l; uiKaydet(); anlat('dok' + simdi(), ARAC[a].ad + ' çekmeceden çıkarıldı', T.soluk, 1, 3000); } fabHap(); return; }
        if (eski >= 0) { l.splice(eski, 1); if (eski < i) i--; }
        l.splice(i, 0, a); ui.aracDok = l.slice(0, 14); uiKaydet(); fabHap();
      }
    });
  }
  function fabHap() {
    var H = kb.fab && kb.fab.hap; if (!H) return;
    var l = ['imlec'].concat(dokAraclar()), ay = [['miknatis', 'miknatis', 'Mıknatıs: mum uçlarına yapış'], ['cizimKilit', 'kilit', 'Bütün çizimleri kilitle'], ['cizimGizli', ui.cizimGizli ? 'gozKapali' : 'goz', 'Bütün çizimleri gizle / göster']];
    var an = l.join() + '|' + ui.arac + '|' + ay.map(function (x) { return ui[x[0]] ? 1 : 0; }).join('');
    if (H.__an === an || sur) return; H.__an = an; H.innerHTML = '';
    l.forEach(function (a, i) {
      if (i === 1) H.appendChild(el('span', 'ay'));
      var b = el('button', ui.arac === a ? 'ac' : '', svg(IKON[a])); b.setAttribute('data-a', a); b.title = ARAC[a].ad + (ARAC[a].tus ? ' (' + ARAC[a].tus + ')' : '') + (a !== 'imlec' ? ' · sürükle: sırala, yukarı çek: çıkar' : '');
      b.onclick = function () { aracSec(ui.arac === a && a !== 'imlec' ? 'imlec' : a); };
      if (a !== 'imlec') { b.onpointerdown = function (ev) { dokSurukle(ev, a, b); }; b.oncontextmenu = function (ev) { ev.preventDefault(); ev.stopPropagation(); dokDegis(a, false); }; }
      H.appendChild(b);
    });
    H.appendChild(el('span', 'ay'));
    ay.forEach(function (x) { var b = el('button', ui[x[0]] ? 'ac yu' : 'yu', svg(IKON[x[1]])); b.title = x[2]; b.onclick = function () { ui[x[0]] = !ui[x[0]]; uiKaydet(); if (x[0] === 'cizimGizli') cizimSec(null); fabHap(); kabukYenile(); istek(true); }; H.appendChild(b); });
    var sl = el('button', 'yu sil', svg(IKON.sil)); sl.title = 'Bu sembolün bütün çizimlerini sil (iki kez bas)'; sl.onclick = function () { cizimSil(); }; H.appendChild(sl);
  }
  function fabAc(ac) {
    fab.acik = ac; if (!ac) fab.sayfa = null;
    var F = kb.fab; if (!F) return;
    kb.sol.classList.toggle('acik', ac);
    if (ac) { popKapat(); fabIzgara(); }
  }
  function fabIzgara() {
    var Z = kb.fab.izg, K = fab.sayfa ? ARAC_KAT.filter(function (k) { return k.id === fab.sayfa; })[0] : null;
    Z.innerHTML = ''; Z.className = 'fab-izg lie-cam' + (K ? ' ic' : '');
    var kare = function (ikon, ad, fn, ac, ok) { var b = el('button', 'kr' + (ac ? ' ac' : ''), '<span>' + svg(IKON[ikon]) + (ok ? '<u>›</u>' : '') + '</span><em>' + kac(ad) + '</em>'); b.onclick = function (ev) { ev.stopPropagation(); fn(); }; Z.appendChild(b); return b; };
    if (K) {
      var bas = el('button', 'geri', '<b>‹</b><span>' + kac(K.ad) + '</span>'); bas.onclick = function (ev) { ev.stopPropagation(); fab.sayfa = null; fabIzgara(); }; Z.appendChild(bas);
      K.alt.forEach(function (a) {
        if (typeof a === 'string') { var kb2 = kare(a, KISA_AD[a], function () { aracSec(a); fabAc(false); }, ui.arac === a); kb2.title = ARAC[a].ad + ' · çekmeceye sürükle ya da sağ tıkla: ekle'; kb2.oncontextmenu = function (ev) { ev.preventDefault(); ev.stopPropagation(); dokDegis(a, true); fabIzgara(); }; kb2.onpointerdown = function (ev) { dokSurukle(ev, a, null); }; }
        else kb.ayar[a.ayar] = kare(a.ayar === 'cizimGizli' && ui.cizimGizli ? 'gozKapali' : a.ikon, a.ad, function () { ui[a.ayar] = !ui[a.ayar]; uiKaydet(); if (a.ayar === 'cizimGizli') cizimSec(null); fabIzgara(); kabukYenile(); istek(true); }, ui[a.ayar]);
      });
      return;
    }
    ARAC_KAT.forEach(function (k) {
      if (k.id) kare(k.ikon, k.ad, function () { fab.sayfa = k.id; fabIzgara(); }, k.alt.some(function (x) { return x === ui.arac || (x.ayar && ui[x.ayar]); }), true);
      else if (k.a) { var kb3 = kare(k.a, KISA_AD[k.a], function () { aracSec(k.a); fabAc(false); }, ui.arac === k.a); kb3.title = ARAC[k.a].ad + ' · çekmeceye sürükle ya da sağ tıkla: ekle'; kb3.oncontextmenu = function (ev) { ev.preventDefault(); ev.stopPropagation(); dokDegis(k.a, true); }; kb3.onpointerdown = function (ev) { dokSurukle(ev, k.a, null); }; }
      else if (k.ayar) kb.ayar[k.ayar] = kare(k.ayar === 'cizimGizli' && ui.cizimGizli ? 'gozKapali' : k.ikon, k.ad, function () { ui[k.ayar] = !ui[k.ayar]; uiKaydet(); if (k.ayar === 'cizimGizli') cizimSec(null); fabIzgara(); kabukYenile(); istek(true); }, ui[k.ayar]);
      else kare(k.ikon, k.ad, function () { cizimSil(); });
    });
  }


  /* ---------- sağ çubuk: panel simgeleri ---------- */
  /* ---------- sağ panel menüsü (v46): ray yerine grafiğin sağ altında "Menü" hapı ----------
   * Hap basılınca cam bir liste doğar: arama, bölümler (simge · ad · rozet). Bölüme basılınca panel sağdan açılır, liste söner.
   * Açık bölümler hapın üstünde küçük nokta olarak görünür. Dışarı tıklamak ya da Esc listeyi kapatır. */
  var men = { acik: false };
  function sagKur() {
    var s = kb.sag; s.innerHTML = ''; kb.sim = {};
    var pan = el('div', 'men-pan lie-cam'), ara = el('div', 'men-ara', svg(IKON.ara) + '<input placeholder="Ara"><kbd>/</kbd>'), l = el('div', 'men-l');
    pan.appendChild(ara); pan.appendChild(l);
    menSirali().forEach(function (t) {
      var i = BOLUMLER.indexOf(t);
      var b = el('button', 'si', '<span class="ik">' + svg(t.ikon) + '</span><em></em><b>' + kac(t.ad.charAt(0) + t.ad.slice(1).toLocaleLowerCase('tr')) + '</b><kbd>Alt ' + (i + 1) + '</kbd>');
      b.onclick = function () { if (dTam) tamEkran(true); bolumAc(t.id); menAc(false); }; kb.sim[t.id] = b; b.__ad = t.ad; b.setAttribute('data-b', t.id);
      b.onpointerdown = function (ev) { menSurukle(ev, t, b, l); };
      l.appendChild(b);
    });
    var tam = el('button', 'si tm', '<span class="ik">' + svg(IK.tam) + '</span><em></em><b>Hepsi yan yana</b><kbd>tam ekran</kbd>'); tam.onclick = function () { tamEkran(); menAc(false); }; l.appendChild(tam);
    l.appendChild(el('div', 'men-ipucu', 'Bölümleri sürükleyerek sırala'));
    l.appendChild(el('div', 'men-b', 'WIDGET'));
    Object.keys(WG).forEach(function (k) { var b = el('button', 'si wg', '<span class="ik">' + svg(WG[k].ikon) + '</span><em></em><b>' + kac(WG[k].ad) + '</b><kbd>' + (wgVar(k) ? 'ekli' : 'ekle') + '</kbd>'); b.onclick = function () { if (wgVar(k)) wgSil(wgListe().filter(function (w) { return w.tur === k; })[0].id); else wgEkle(k); b.querySelector('kbd').textContent = wgVar(k) ? 'ekli' : 'ekle'; b.classList.toggle('secili', wgVar(k)); }; if (wgVar(k)) b.classList.add('secili'); l.appendChild(b); });
    l.appendChild(el('div', 'men-b', 'EKRANLARIM')); var ekk = el('div', 'men-ek'); l.appendChild(ekk); kb.menEk = ekk; ekranListe();
    var ag = el('button', 'si tm', '<span class="ik">' + svg(IK.ayar) + '</span><em></em><b>aggr ayarları</b><kbd>çalışma alanı</kbd>'); ag.onclick = function () { menAc(false); var m = document.querySelector('#menu .menu__button'); if (m) m.click(); }; l.appendChild(ag);
    var hap = el('button', 'men-hap lie-cam', '<i></i><i></i><i></i><span>Menü</span><u></u>'); hap.onclick = function (ev) { ev.stopPropagation(); menAc(!men.acik); };
    var sira = el('div', 'men-sira'), kgh = el('button', 'kg-hap lie-cam');
    kgh.onclick = function (ev) { ev.stopPropagation(); menAc(false); if (!kgEl) return; ui.kagit.acik = !ui.kagit.acik; uiKaydet(); kgYerlesim(); kgPanelYenile(true); };
    sira.appendChild(kgh); sira.appendChild(hap); kb.kgHap = kgh;
    s.appendChild(pan); s.appendChild(sira);
    try { kgPanelYenile(true); } catch (e) { /* hesap henüz kurulmadı */ }
    var inp = ara.querySelector('input');
    inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Escape') menAc(false); if (ev.key === 'Enter') { var g = l.querySelector('button:not(.gizli)'); if (g) g.click(); } });
    inp.addEventListener('input', function () { var q = inp.value.toLocaleLowerCase('tr').trim(); l.querySelectorAll('button').forEach(function (b) { b.classList.toggle('gizli', !!q && (b.textContent || '').toLocaleLowerCase('tr').indexOf(q) < 0); }); });
    kb.men = { pan: pan, hap: hap, inp: inp };
    if (!kb.menDis) {
      kb.menDis = function (ev) { if (men.acik && kb.sag && !kb.sag.contains(ev.target)) menAc(false); };
      kb.menTus = function (ev) { if (ev.key === 'Escape' && men.acik) { ev.stopPropagation(); menAc(false); } };
      document.addEventListener('pointerdown', kb.menDis, true); document.addEventListener('keydown', kb.menTus, true);
    }
  }
  /* ---------- ekranlarım (v49): kullanıcının kurduğu ekran adıyla saklanır, tek tıkla geri gelir ----------
   * Ekran = indikatörler ve ayarları, açık paneller ve genişlik, tema / palet / mum, widget'lar, araç çubuğu, çizim varsayılanları ve
   * şablonları, zaman dilimi, kâğıt panelinin durumu. Ayarlar zaten her değişiklikte tarayıcıya yazılır; ekranlar farklı düzenler arasında geçiş içindir. */
  var EKRAN_ALAN = ['gst', 'acik', 'acikTam', 'igne', 'panelW', 'tema', 'palet', 'mum', 'izgara', 'wg', 'wgNot', 'aracDok', 'dokKapali', 'menSira', 'czVars', 'czSablon', 'czHatirla', 'favZd', 'favGst', 'lejKapali', 'birim', 'yogun', 'oran', 'grup', 'hesap', 'riskYuzde'];
  function ekranAl() { var v = {}; EKRAN_ALAN.forEach(function (k) { if (ui[k] !== undefined) v[k] = JSON.parse(JSON.stringify(ui[k])); }); v.kagit = { acik: !!ui.kagit.acik, h: ui.kagit.h, sekme: ui.kagit.sekme }; v.zd = tf; return v; }
  function ekranKaydet(ad) {
    ad = String(ad || '').trim().slice(0, 32); if (!ad) return;
    var L = ui.ekranlar || (ui.ekranlar = []), v = L.filter(function (e) { return e.ad === ad; })[0];
    if (v) { v.v = ekranAl(); v.t = simdi(); } else L.push({ ad: ad, t: simdi(), v: ekranAl() });
    ui.ekranSon = ad; uiKaydet(); ekranListe(); anlat('ekran' + simdi(), 'Ekran kaydedildi · ' + ad, T.mint, 1, 4000);
  }
  function ekranYukle(ad) {
    var E = (ui.ekranlar || []).filter(function (e) { return e.ad === ad; })[0]; if (!E) return;
    var v = JSON.parse(JSON.stringify(E.v));
    EKRAN_ALAN.forEach(function (k) { if (v[k] !== undefined) ui[k] = v[k]; });
    if (v.kagit) { ui.kagit.acik = v.kagit.acik; if (v.kagit.h) ui.kagit.h = v.kagit.h; if (v.kagit.sekme) ui.kagit.sekme = v.kagit.sekme; }
    ui.ekranSon = ad; uiKaydet();
    try { temaUygula(); } catch (e) { hataYaz('ekran tema', e); }
    try { gstDegisti(); defterDuzen(); panelUygula(); kgYerlesim(); kgPanelYenile(true); wgKur(); fabHap(); } catch (e) { hataYaz('ekran', e); }
    if (v.zd > 0 && v.zd !== tf) zamanDilimi(v.zd);
    ekranListe(); istek(true); anlat('ekran' + simdi(), 'Ekran yüklendi · ' + ad, T.mavi, 1, 3000);
  }
  function ekranListe() {
    var E = kb && kb.menEk; if (!E) return; E.innerHTML = '';
    (ui.ekranlar || []).forEach(function (x, i) {
      var b = el('button', 'si ek' + (ui.ekranSon === x.ad ? ' secili' : ''), '<span class="ik">' + svg('<rect x="2" y="3" width="12" height="9" rx="1.5"/><path d="M5.5 14h5"/>') + '</span><em></em><b>' + kac(x.ad) + '</b><kbd class="ux" title="Üzerine kaydet">↻</kbd><kbd class="sx" title="Sil">×</kbd>');
      b.onclick = function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest('kbd') : null;
        if (t && t.classList.contains('sx')) { ev.stopPropagation(); if (!confirm('"' + x.ad + '" ekranı silinsin mi?')) return; ui.ekranlar.splice(i, 1); if (ui.ekranSon === x.ad) delete ui.ekranSon; uiKaydet(); ekranListe(); return; }
        if (t && t.classList.contains('ux')) { ev.stopPropagation(); ekranKaydet(x.ad); return; }
        ekranYukle(x.ad); menAc(false);
      };
      E.appendChild(b);
    });
    var yeni = el('div', 'men-ekk'), inp = el('input'), k = el('button', '', 'Kaydet');
    inp.placeholder = 'Bu ekranı adıyla kaydet'; inp.maxLength = 32;
    var git = function () { if (!inp.value.trim()) { inp.focus(); return; } ekranKaydet(inp.value); inp.value = ''; };
    k.onclick = function (ev) { ev.stopPropagation(); git(); };
    inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') git(); if (ev.key === 'Escape') menAc(false); });
    yeni.appendChild(inp); yeni.appendChild(k); E.appendChild(yeni);
  }
  /* ---------- alt şeridin kayan yazısı (v51) ----------
   * Haberler, indikatör bildirimleri, tarama ve uyarılar sıraya girer; biri bitmeden diğeri başlamaz (yenisi eskisini silmez).
   * Yazı Kâğıt düğmesinin solundan doğar, sola akar; çekmece açıksa onun altından geçer (alanı çekmecenin sağında biter), kapalıysa +'ya kadar.
   * Yalnız açık grafiğin sembolüne ait olanlar ile genel haber / tarama gösterilir; sembol değişince eskilerin sırası düşer.
   * Fare üstündeyken durur; tıklayınca ilgili bölüm açılır. Hareket tarayıcının kompozitöründe (transform): boştayken işlemci harcamaz. */
  var akis = { kuyruk: [], aktif: null, son: {}, gecmis: [] };
  var AKIS_HIZ = 64; // px / sn
  function akisEkle(o) {
    if (!o || !o.metin) return;
    var t = simdi(), k = (o.tur || '') + '|' + o.metin; if (akis.son[k] && t - akis.son[k] < 180000) return; akis.son[k] = t;
    o.t = t; if (o.sem === undefined) o.sem = SEM.base;
    if (o.grup) akis.kuyruk = akis.kuyruk.filter(function (x) { return x.grup !== o.grup; }); // aynı gruptan bekleyen eski haber yenisiyle değişir
    akis.kuyruk.push(o); akis.gecmis.push(o); if (akis.gecmis.length > 60) akis.gecmis.shift();
    if (akis.kuyruk.length > 24) { var i = akis.kuyruk.findIndex(function (x) { return (x.onem || 0) < 1; }); akis.kuyruk.splice(i >= 0 ? i : 0, 1); } // taşarsa önce önemsiz olan düşer
    akisSur();
  }
  function akisUygun(o) { return !o.sem || o.sem === SEM.base; }
  var AKIS_ETIKET = { haber: 'HABER', tarama: 'TARAMA', uyari: 'UYARI', gosterge: '' };
  function akisSurPlan(ms) { if (akis.bekT) return; akis.bekT = setTimeout(function () { akis.bekT = 0; akisSur(); }, ms); } // v53: tek bekleyen zamanlayıcı (eskiden her yeni haber ayrı bir 1,5 sn döngüsü açıyor, dar alanda saniyede ~90 uyanmaya çıkıyordu)
  function akisSur() {
    if (akis.aktif || !kb || !kb.akis || !kb.akis.isConnected) return;
    while (akis.kuyruk.length && !akisUygun(akis.kuyruk[0])) akis.kuyruk.shift();
    var o = akis.kuyruk.shift(); if (!o) return;
    var A = kb.akis, W = A.clientWidth;
    if (W < 80) { akis.kuyruk.unshift(o); akisSurPlan(1500); return; } // alan çok dar (çekmece geniş): bekle
    var et = o.etiket || AKIS_ETIKET[o.tur] || '', zm = new Date(o.t), saat = ('0' + zm.getHours()).slice(-2) + ':' + ('0' + zm.getMinutes()).slice(-2);
    var e = el('div', 'ak-o', '<i style="background:' + (o.renk || T.text) + '"></i>' + (et ? '<b>' + kac(et) + '</b>' : '') + '<span>' + kac(o.metin) + '</span><em>' + saat + '</em>');
    A.appendChild(e);
    var w = e.offsetWidth, sure = (W + w) / AKIS_HIZ * 1000, bitti = function () { e.remove(); akis.aktif = null; akisSurPlan(400); };
    akis.aktif = { o: o, e: e };
    e.onclick = function () { if (o.tikla) { try { o.tikla(); } catch (er) { /* */ } } else bolumAc(o.tur === 'haber' ? 'haber' : 'bildirim'); };
    if (typeof e.animate !== 'function') { e.style.transform = 'translateX(0)'; setTimeout(bitti, Math.min(sure, 8000)); return; }
    var an = e.animate([{ transform: 'translateX(' + W + 'px)' }, { transform: 'translateX(' + (-w) + 'px)' }], { duration: sure, easing: 'linear', fill: 'forwards' });
    akis.aktif.an = an; an.onfinish = bitti;
    e.onmouseenter = function () { an.pause(); }; e.onmouseleave = function () { an.play(); };
  }
  function menSirali() { var S = Array.isArray(ui.menSira) ? ui.menSira : [], l = BOLUMLER.slice(); l.sort(function (a, b) { var x = S.indexOf(a.id), y = S.indexOf(b.id); return (x < 0 ? 99 + BOLUMLER.indexOf(a) : x) - (y < 0 ? 99 + BOLUMLER.indexOf(b) : y); }); return l; }
  function menSurukle(ev, t, btn, L) {
    var yer = function (e) { var l = [].slice.call(L.querySelectorAll('button[data-b]')), i = 0; l.forEach(function (b, k) { var r = b.getBoundingClientRect(); if (e.clientY > r.top + r.height / 2) i = k + 1; b.classList.remove('yer-ust', 'yer-alt'); }); if (i < l.length) l[i].classList.add('yer-ust'); else l[l.length - 1].classList.add('yer-alt'); return i; };
    surBasla(ev, {
      hayalet: function () { return hayaletYap('<span class="hy-ad">' + kac(t.ad.charAt(0) + t.ad.slice(1).toLocaleLowerCase('tr')) + '</span>'); },
      basla: function () { btn.classList.add('suruklenen'); },
      hedef: yer,
      birak: function (e) {
        var i = yer(e), l = menSirali().map(function (x) { return x.id; }), eski = l.indexOf(t.id);
        L.querySelectorAll('.yer-ust,.yer-alt,.suruklenen').forEach(function (b) { b.classList.remove('yer-ust', 'yer-alt', 'suruklenen'); });
        l.splice(eski, 1); if (eski < i) i--; l.splice(i, 0, t.id); ui.menSira = l; uiKaydet();
        var dur = men.acik; sagKur(); if (dur) menAc(true);
      }
    });
  }
  function menAc(ac) {
    men.acik = ac; if (!kb || !kb.men) return;
    kb.sag.classList.toggle('acik', ac);
    if (ac) { popKapat(); kb.men.inp.value = ''; kb.men.pan.querySelectorAll('button').forEach(function (b) { b.classList.remove('gizli'); }); setTimeout(function () { try { kb.men.inp.focus(); } catch (e) { /* */ } }, 60); }
  }
  /** simgelerdeki küçük sayı: görülmemiş haber ve bildirim */
  function rozetYenile() {
    if (!kb) return;
    var say = { haber: haberler.filter(function (h) { return h.t > (ui.gorHaber || 0); }).length, bildirim: anlatim.filter(function (a) { return a.onem >= 1 && a.t > (ui.gorBil || 0); }).length };
    if (acikMi('haber') && haberler.length) { ui.gorHaber = Math.max.apply(null, haberler.map(function (h) { return h.t; })); say.haber = 0; }
    if (acikMi('bildirim') && anlatim.length) { ui.gorBil = anlatim[anlatim.length - 1].t; say.bildirim = 0; }
    for (var k in say) { var b = kb.sim[k], e = b && b.children && b.children[1], m = say[k] ? (say[k] > 99 ? '99+' : String(say[k])) : ''; if (e && e.textContent !== m) { e.textContent = m; e.className = m ? 'var' : ''; } }
    var top = say.haber + say.bildirim, hu = kb.men && kb.men.hap.querySelector('u'), hm = top ? (top > 99 ? '99+' : String(top)) : ''; if (hu && hu.textContent !== hm) { hu.textContent = hm; hu.className = hm ? 'var' : ''; }
  }
  function kabukYenile() {
    if (!kb) return;
    var b = kb.sem.querySelector('b'), bi = kb.sem.querySelector('i'); if (b && b.textContent !== SEM.ad) b.textContent = SEM.ad; if (bi && bi.textContent !== borsaAdi(SEM.borsa)) bi.textContent = borsaAdi(SEM.borsa);
    zdYenile();
    var ik = svg(ui.alarm ? IKON.alarm : IKON.alarmKapali) + (als ? '<em>' + als + '</em>' : ''); if (kb.alarm.__h !== ik) { kb.alarm.innerHTML = ik; kb.alarm.__h = ik; }
    kb.geri.className = cizimGecmis.length ? '' : 'sonuk'; kb.ileri.className = cizimIleri.length ? '' : 'sonuk';
    var PZ = pozAl(), pzs = kb.risk.children[1], pzm = ''; if (PZ) { var pzp = pozFiyat(), pzh = pzp > 0 ? pozHesap(PZ, pzp) : null; pzm = pzh ? kasaUsd(pzh.net) + (isFinite(pzh.R) ? ' · ' + msR(pzh.R) : '') : 'takipte'; kb.risk.className = 'poz ' + (pzh && pzh.net >= 0 ? 'arti' : 'eksi'); } else { pzm = 'Pozisyon'; kb.risk.className = 'poz' + (+ui.hesap > 0 ? ' acik' : ''); } if (pzs && pzs.textContent !== pzm) pzs.textContent = pzm;
    var als = ui.alarmlar.filter(function (a) { return a.acik; }).length; if (kb.alarm.__n !== als) { kb.alarm.__n = als; kb.alarm.__h = ''; }
    kb.fx.className = 'fx' + (ui.gst.length ? ' acik' : ''); if (kb.oynat) kb.oynat.className = 'oyn' + (rp.on || rp.sec ? ' acik' : '');
    fabHap();
    for (var s in kb.sim) kb.sim[s].className = 'si' + (!dTam && ui.acik.indexOf(s) >= 0 ? ' secili' : '');
    if (cizimKatman) cizimKatman.className = 'lie-cizim' + (ui.arac !== 'imlec' ? ' aktif' : '');
    rozetYenile();
  }

  /* ---------- pencereler (ortada açılan) ---------- */
  var modal = null;
  function modalKapat() { if (!modal) return; var m = modal; modal = null; popKapat(); m.kok.remove(); document.removeEventListener('keydown', m.k, true); setTimeout(ipucuSira, 60); }
  function modalAc(sinif, kur, saydam) {
    modalKapat(); popKapat(); ipGizle();
    var kok = el('div', 'lie-mod' + (saydam ? ' saydam' : '')), e = el('div', 'lie-pen ' + sinif);
    kok.appendChild(e);
    kok.addEventListener('pointerdown', function (ev) { if (ev.target === kok) modalKapat(); });
    var k = function (ev) { if (ev.key === 'Escape' && !popAcik) { ev.stopPropagation(); modalKapat(); } };
    document.addEventListener('keydown', k, true);
    document.body.appendChild(kok);
    modal = { kok: kok, k: k };
    kur(e, modalKapat);
    penSurukle(e, sinif);
  }
  /** v54: pencereler başlığından tutulup sürüklenir; son konum pencere türü başına hatırlanır (ekran dışına taşmaz) */
  function penSurukle(e, sinif) {
    var P = ui.penPoz || (ui.penPoz = {}), koy = function (x, y) { var w = e.offsetWidth, h = e.offsetHeight; x = clamp(x, 8 - w + 80, W.innerWidth - 80); y = clamp(y, 8, W.innerHeight - 48); e.style.position = 'fixed'; e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px'; e.style.margin = '0'; return [x, y]; };
    if (P[sinif]) koy(P[sinif][0], P[sinif][1]);
    if (e.__suruk) return; e.__suruk = true;
    e.addEventListener('pointerdown', function (ev) {
      var bas = ev.target && ev.target.closest && ev.target.closest('.mb,.gyb'); if (!bas || ev.button !== 0 || ev.target.closest('button,input,select')) return;
      ev.preventDefault(); var r = e.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top, son = null;
      e.classList.add('suruk');
      var hr = function (m) { son = koy(m.clientX - dx, m.clientY - dy); };
      var bt = function () { W.removeEventListener('pointermove', hr, true); W.removeEventListener('pointerup', bt, true); e.classList.remove('suruk'); if (son) { P[sinif] = son; uiKaydet(); } };
      W.addEventListener('pointermove', hr, true); W.addEventListener('pointerup', bt, true);
    });
  }
  var semListe = null, semListeT = 0, semFiyat = {};
  /** fiyat / hacim: OKX, Binance, Bybit, Gate, Bitget toplu listeleri (her biri tek istek); yoksa o satırda boş kalır */
  function semListesiGetir() {
    if (semListe && simdi() - semListeT < 60000) return Promise.resolve(semListe);
    var al = function (u, fn) { return fetch(u).then(function (r) { return r.json(); }).then(fn).catch(function () { /* */ }); };
    var koy = function (m, p, deg, q) { if (p > 0) semFiyat[m] = { p: p, d: deg, q: q }; };
    return Promise.all([
      al('https://www.okx.com/api/v5/market/tickers?instType=SWAP', function (j) { (j.data || []).forEach(function (x) { koy('OKEX:' + x.instId, +x.last, (+x.last / +x.open24h - 1) * 100, +x.volCcy24h * (/USDT|USDC/.test(x.instId) ? +x.last : 1)); }); }),
      al('https://www.okx.com/api/v5/market/tickers?instType=SPOT', function (j) { (j.data || []).forEach(function (x) { koy('OKEX:' + x.instId, +x.last, (+x.last / +x.open24h - 1) * 100, +x.volCcy24h); }); }),
      al('https://fapi.binance.com/fapi/v1/ticker/24hr', function (j) { j.forEach(function (x) { koy('BINANCE_FUTURES:' + x.symbol.toLowerCase(), +x.lastPrice, +x.priceChangePercent, +x.quoteVolume); }); }),
      al('https://data-api.binance.vision/api/v3/ticker/24hr?type=MINI', function (j) { j.forEach(function (x) { koy('BINANCE:' + x.symbol.toLowerCase(), +x.lastPrice, (+x.lastPrice / +x.openPrice - 1) * 100, +x.quoteVolume); }); }),
      al('https://api.bybit.com/v5/market/tickers?category=linear', function (j) { j.result.list.forEach(function (x) { koy('BYBIT:' + x.symbol, +x.lastPrice, +x.price24hPcnt * 100, +x.turnover24h); }); }),
      al('https://api.bitget.com/api/v2/mix/market/tickers?productType=usdt-futures', function (j) { j.data.forEach(function (x) { koy('BITGET:' + x.symbol, +x.lastPr, +x.change24h * 100, +x.quoteVolume); }); }),
      al('https://api.gateio.ws/api/v4/futures/usdt/tickers', function (j) { j.forEach(function (x) { koy('GATEIO:' + x.contract, +x.last, +x.change_percentage, +x.volume_24h_quote || 0); }); }),
      urunGetir(true).catch(function () { return []; })
    ]).then(function () {
      var gor = {}, L = [];
      var ekle = function (o) { if (!o || gor[o.pazar]) return; gor[o.pazar] = 1; var f = semFiyat[o.pazar]; L.push({ o: o, pazar: o.pazar, base: o.base, last: f ? f.p : NaN, deg: f ? f.d : NaN, hacim: f ? f.q || 0 : 0, sira: BORSA_SIRA.indexOf(o.borsa) }); };
      urunler.forEach(ekle);
      Object.keys(semFiyat).forEach(function (m) { if (!gor[m]) ekle(pazarOku(m)); });
      semListe = L.sort(function (a, b) { return b.hacim - a.hacim || a.sira - b.sira; }); semListeT = simdi();
      return semListe;
    });
  }
  /** yazılan metne göre piyasalar: tam coin önce, sonra kod başlangıcı; vadeliler spotlardan önce, hacim sırasıyla */
  function semAra(L, yazi) {
    var ham = String(yazi || '').toUpperCase(), tur = /\.P\b|PERP|VADEL/.test(ham) ? 'perp' : /SPOT/.test(ham) ? 'spot' : '', parca = ham.replace(/\.P\b|PERP|VADEL[İI]|SPOT/g, ' ').split(/[\s:]+/).filter(Boolean), q = (parca[0] || '').replace(/[^A-Z0-9]/g, ''), brs = parca.slice(1).join(' ');
    if (!q) return [];
    // "okx btc" ya da "btc okx": borsa adı yazıldıysa süz
    var borsaMi = function (t) { return t && Object.keys(BORSA_AD).some(function (b) { return BORSA_AD[b].toUpperCase().indexOf(t) === 0 || b === t; }); };
    if (borsaMi(parca[0]) && parca[1]) { brs = parca[0]; q = parca[1].replace(/[^A-Z0-9]/g, ''); }
    var saf = q.replace(/(USDT|USDC|USD)P?$/, '') || q, o = [];
    L.forEach(function (x) {
      if (tur && x.o.tur !== tur) return;
      if (brs && borsaAdi(x.o.borsa).toUpperCase().indexOf(brs) < 0 && x.o.borsa.indexOf(brs) < 0) return;
      var k = x.o.kod, s = -1;
      if (x.base === q) s = 0; else if (k === q || k === q.replace(/P$/, '')) s = 0; else if (x.base === saf && k.indexOf(q) === 0) s = 1; else if (x.base === saf) s = 2; else if (x.base.indexOf(saf) === 0) s = 3; else if (k.indexOf(q) === 0) s = 4; else if (saf.length > 2 && x.base.indexOf(saf) > 0) s = 6;
      if (s < 0) return;
      o.push({ x: x, s: s + (x.o.tur === 'perp' ? 0 : x.o.tur === 'spot' ? 0.4 : 0.7) + (x.o.quote === 'USDT' ? 0 : x.o.quote === 'USD' || x.o.quote === 'USDC' ? 0.05 : 0.3) });
    });
    return o.sort(function (a, b) { return a.s - b.s || b.x.hacim - a.x.hacim || a.x.sira - b.x.sira; }).map(function (z) { return z.x; });
  }
  function sembolPencere(bas) {
    modalAc('lie-sp', function (e, kapat) {
      var kat = (ui.favSem || []).length && !bas ? 'fav' : 'hepsi', secim = 0, sonuc = [], goster = 80;
      e.innerHTML = '<div class="mb"><b>Sembol ara</b><button class="kp">' + svg(IKON.carpi) + '</button></div><div class="ma">' + svg(IKON.ara) + '<input placeholder="BTC, BTCUSDT.P, SOL mexc, PEPE spot…" spellcheck="false"></div><div class="mt"></div><div class="ml"></div><div class="mz"><span></span></div>';
      var inp = e.querySelector('input'), ml = e.querySelector('.ml'), mt = e.querySelector('.mt'), mz = e.querySelector('.mz span');
      e.querySelector('.kp').onclick = kapat;
      inp.value = bas || '';
      var sec = function (p) { if (!p) return; kapat(); semDegistir(p, true); };
      var favM = function (f) { return f.indexOf(':') > 0 ? f : okxPazar(f); };
      var yaz = function () {
        var q = inp.value.trim(), L = semListe || [], fav = (ui.favSem || []).map(favM);
        mt.innerHTML = '';
        [['fav', '★ Favoriler'], ['hepsi', 'Hacim'], ['art', 'Yükselenler'], ['az', 'Düşenler'], ['spot', 'Spot']].forEach(function (k) { var b = el('button', k[0] === kat && !q ? 'secili' : '', k[1]); b.onclick = function () { kat = k[0]; inp.value = ''; secim = 0; goster = 80; yaz(); inp.focus(); }; mt.appendChild(b); });
        if (q) sonuc = semAra(L, q);
        else if (kat === 'fav') sonuc = fav.map(function (m) { return L.filter(function (x) { return x.pazar === m; })[0] || { o: pazarOku(m), pazar: m, base: (pazarOku(m) || {}).base, last: NaN, deg: NaN, hacim: 0 }; }).filter(function (x) { return x.o; });
        else if (kat === 'spot') sonuc = L.filter(function (x) { return x.o.tur === 'spot' && x.hacim > 0; });
        else { sonuc = L.filter(function (x) { return x.o.tur === 'perp'; }); if (kat !== 'hepsi') sonuc = sonuc.filter(function (x) { return x.hacim > 3e6 && isFinite(x.deg); }).sort(function (a, b) { return kat === 'art' ? b.deg - a.deg : a.deg - b.deg; }); }
        var top = sonuc.length; secim = clamp(secim, 0, Math.max(0, Math.min(goster, top) - 1));
        ml.innerHTML = '';
        if (!top) ml.appendChild(el('div', 'bos', !semListe ? 'bütün borsaların listesi yükleniyor…' : kat === 'fav' && !q ? 'Favori yok. Yıldıza basarak ekle.' : 'bulunamadı'));
        sonuc.slice(0, goster).forEach(function (x, i) {
          var fv = fav.indexOf(x.pazar) >= 0, o = x.o, r = el('div', 'ss' + (i === secim ? ' sec' : '') + (x.pazar === SEM.pazar ? ' simdi' : ''));
          r.innerHTML = '<button class="yl' + (fv ? ' var' : '') + '">' + svg(fv ? IKON.yildizDolu : IKON.yildiz) + '</button><b>' + kac(o.ham) + '<i>' + kac(o.quote + (o.tur === 'perp' ? '.P' : '')) + '</i></b><em class="br">' + kac(borsaAdi(o.borsa)) + '<i>' + ({ perp: 'vadeli', spot: 'spot', vade: 'tarihli' }[o.tur]) + '</i></em><span>' + (x.last > 0 ? masaPx(x.last) : '') + '</span><span style="color:' + (x.deg >= 0 ? 'var(--l-b)' : 'var(--l-r)') + '">' + (isFinite(x.deg) ? (x.deg >= 0 ? '+' : '−') + Math.abs(x.deg).toFixed(2) + '%' : '') + '</span><span class="h">' + (x.hacim > 0 ? usd(x.hacim) : '') + '</span>';
          r.querySelector('.yl').onclick = function (ev) { ev.stopPropagation(); ui.favSem = (ui.favSem || []).map(favM); var k = ui.favSem.indexOf(x.pazar); if (k >= 0) ui.favSem.splice(k, 1); else ui.favSem.push(x.pazar); uiKaydet(); yaz(); };
          r.onclick = function () { sec(x.pazar); };
          ml.appendChild(r);
        });
        if (top > goster) { var d2 = el('button', 'dh', (top - goster) + ' tane daha göster'); d2.onclick = function () { goster += 120; yaz(); }; ml.appendChild(d2); }
        var bs = {}; L.forEach(function (x) { bs[x.o.borsa] = 1; }); mz.textContent = semListe ? L.length.toLocaleString('tr-TR') + ' piyasa · ' + Object.keys(bs).length + ' borsa' + (q ? ' · ' + top + ' sonuç' : '') + ' · geçmişi olmayanın mumları aynı coinin en derin piyasasından tamamlanır' : 'yükleniyor…';
      };
      inp.addEventListener('input', function () { secim = 0; goster = 80; yaz(); });
      inp.addEventListener('keydown', function (ev) {
        ev.stopPropagation();
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); secim = clamp(secim + (ev.key === 'ArrowDown' ? 1 : -1), 0, sonuc.length - 1); yaz(); var s = ml.querySelector('.sec'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' }); }
        else if (ev.key === 'Enter') sec(sonuc[secim] ? sonuc[secim].pazar : '');
        else if (ev.key === 'Escape') kapat();
      });
      semListesiGetir().then(yaz).catch(function () { ml.innerHTML = '<div class="bos">liste alınamadı — bağlantıyı kontrol et</div>'; });
      yaz(); setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 20);
    });
  }
  /** rakam yazınca: zaman dilimi değiştir (TradingView'deki gibi) */
  function zdHizli(bas) {
    modalAc('lie-zh', function (e, kapat) {
      e.innerHTML = '<div class="mb"><b>Zaman dilimi</b></div><input spellcheck="false"><div class="zo"></div>';
      var inp = e.querySelector('input'), zo = e.querySelector('.zo');
      inp.value = bas || '';
      var yaz = function () { var sn = zdOku(inp.value); zo.textContent = sn ? zdUzun(sn) : 'örn. 5 = 5 dakika · 15sn · 2s = 2 saat · 1g'; zo.className = 'zo' + (sn ? ' ok' : ''); };
      inp.addEventListener('input', yaz);
      inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Escape') kapat(); if (ev.key === 'Enter') { var sn = zdOku(inp.value); if (sn) { kapat(); zamanDilimi(sn); } } });
      yaz(); setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 20);
    }, true);
  }
  /** klavye: harf = sembol ara, rakam = zaman dilimi, / = indikatör, Alt+T/H/J/V/F = çizim, Ctrl+Z/Y, Delete, Esc */
  function kabukTus(e) {
    var h = e.target && e.target.tagName;
    if (!kb || modal || h === 'INPUT' || h === 'TEXTAREA' || h === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (document.querySelector('.dialog-container,.dialog,.dialog-mask')) return; // aggr'ın kendi penceresi açık
    var dur2 = function () { e.preventDefault(); e.stopPropagation(); };
    if (rpTus(e)) { dur2(); return; }
    if (e.ctrlKey || e.metaKey) {
      if (/^z$/i.test(e.key) && !e.shiftKey) { dur2(); cizimGeriAl(); } else if (/^y$/i.test(e.key) || (/^z$/i.test(e.key) && e.shiftKey)) { dur2(); cizimIleriAl(); }
      return;
    }
    if (e.altKey) {
      if (e.code && /^Digit[1-8]$/.test(e.code)) { dur2(); var t = BOLUMLER[+e.code.slice(5) - 1]; if (t) bolumAc(t.id); return; }
      if (e.code === 'KeyR') { dur2(); if (rp.on || rp.sec) rpBitir(); else rpSecimBasla(); return; }
      var a = { KeyT: 'trend', KeyH: 'yatay', KeyJ: 'isin', KeyV: 'dikey', KeyF: 'fib' }[e.code]; if (a) { dur2(); aracSec(a); }
      return;
    }
    if (e.key === 'Escape') { if (popAcik) return; kartlariKapat(); if (dTam) { dur2(); tamEkran(true); return; } if (taslak || olcum || ui.arac !== 'imlec') { dur2(); aracSec('imlec'); } else cizimSec(null); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && seciliCizim) { dur2(); cizimSil(); return; }
    if (e.key === '/') { dur2(); gstPencere(); return; }
    if (/^[0-9]$/.test(e.key)) { dur2(); zdHizli(e.key); return; }
    if (/^[a-z]$/i.test(e.key) && e.key.length === 1) { dur2(); sembolPencere(e.key.toUpperCase()); }
  }
