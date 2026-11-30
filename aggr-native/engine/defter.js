  /* =========================== DEFTER PANELİ (sağ simgelerle açılır) =========================== */
  // Sağ çubuktaki simge bölümü sola açar, ikinci basış kapatır. İğne = bölüm açık kalsın, sonraki altına açılsın (aradaki çizgi
  // sürüklenir). Tam ekranda bütün bölümler yan yana durur. Fiyat merdivenleri: tekerlek/sürükle = kaydır, çift tık = fiyata dön.
  var KADEMELER = [1, 5, 10, 20, 30, 50, 100];
  var SATIR = { sik: { h: 13, f: 9.5 }, normal: { h: 16, f: 10.5 }, genis: { h: 20, f: 11.5 } };
  var BOLUMLER = [
    { id: 'takip', ad: 'TAKİP LİSTESİ', ikon: '<path d="M3 3.5h10M3 8h10M3 12.5h6"/><path d="M11.5 11l1.2 1.2 2-2.4"/>', html: true, kendi: function (B) { takipCiz(B); } },
    { id: 'emir', ad: 'İŞLEM · EMİR', ikon: '<path d="M5 13V3M2.6 5.4L5 3l2.4 2.4M11 3v10M8.6 10.6L11 13l2.4-2.4"/>', html: true, kendi: function (B) { emirPanelCiz(B); } },
    { id: 'defter', ad: 'EMİR DEFTERİ', ikon: '<path d="M2 3.5h7M2 6.5h11M2 9.5h5M2 12.5h9"/>', mer: true },
    { id: 'dom', ad: 'FOLLOWONEY · MERDİVEN', ikon: '<path d="M5.5 2v12M10.5 2v12M2 5h12M2 8h12M2 11h12"/>', mer: true },
    { id: 'isi', ad: 'ISI HARİTASI', ikon: '<path d="M2.5 2.5h3v3h-3zM6.5 6.5h3v3h-3zM10.5 10.5h3v3h-3z" fill="currentColor"/><path d="M10.5 2.5h3v3h-3zM2.5 10.5h3v3h-3z"/>', mer: true },
    { id: 'islem', ad: 'İŞLEMLER', ikon: '<path d="M2 11l3.2-4 2.8 2.6L11 5l3 3"/><path d="M2 14h12"/>' },
    { id: 'piyasa', ad: 'PİYASA', ikon: '<path d="M2.5 13.5v-4M6.2 13.5v-7M9.8 13.5v-5.5M13.5 13.5v-11"/>', html: true },
    { id: 'haber', ad: 'HABERLER', ikon: '<path d="M2.5 3h9v10h-9zM11.5 6h2v6a1 1 0 0 1-2 0M4.5 5.5h5M4.5 8h5M4.5 10.5h3"/>', html: true },
    { id: 'bildirim', ad: 'BİLDİRİMLER', ikon: '<path d="M8 1.8a4 4 0 0 0-4 4v2.2L2.8 10.3h10.4L12 8V5.8a4 4 0 0 0-4-4zM6.5 11.8a1.5 1.5 0 0 0 3 0"/>', html: true },
    { id: 'masa', ad: 'TARAMA', ikon: '<path d="M2 3h12v8.5H2zM5.5 14h5M8 11.5V14"/><path d="M4.5 8.5l2-2.2 1.8 1.4 3-3.2"/>', html: true },
    { id: 'yardimci', ad: 'YARDIMCI · VERİ', ikon: '<path d="M8 1.8l1.4 3.4 3.4 1.4-3.4 1.4L8 11.4 6.6 8 3.2 6.6l3.4-1.4z"/><path d="M12.6 10.6l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z"/>', html: true, kendi: function (B) { yardimciCiz(B); } },
    { id: 'sohbet', ad: 'SOHBET ODALARI', ikon: '<path d="M2.5 3.5h8.2a1.3 1.3 0 0 1 1.3 1.3v4.4a1.3 1.3 0 0 1-1.3 1.3H6.2L3.6 12.6v-2.1h-1.1V3.5z"/><path d="M12 6.2h1.2a1.3 1.3 0 0 1 1.3 1.3v4.2a1.3 1.3 0 0 1-1.3 1.3h-.6v1.6l-2.1-1.6H7.6"/>', html: true, kendi: function (B) { sohbetCizPanel(B); } }
  ];
  var IK = {
    chv: '<path d="M6 3.5L10.5 8 6 12.5"/>', igne: '<path d="M6 2.5h4l-.6 4 2.1 2.2H4.5l2.1-2.2zM8 8.7v4.8"/>', kamera: '<path d="M2 5.2h2.6L6 3.2h4l1.4 2H14v7.6H2z"/><circle cx="8" cy="8.8" r="2.3"/>',
    tam: '<path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5l-4.5 4.5M2.5 13.5L7 9"/>', ayar: '<circle cx="8" cy="8" r="2.1"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6L11 5M5 11l-1.4 1.4"/>',
    hedef: '<circle cx="8" cy="8" r="4.2"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"/>'
  };
  var dB = {}, dBas = null, dKap = null, dIp = null, dGenis = false, dTam = false, dRO = null, dCizBekle = false, dSonCiz = 0, dAnimBitis = 0, dOzetT = 0;
  var dtDenge = null, dtDengeT = 0, isiKanvas = null, haberBitis = 0, dAltIcerik = '', popAcik = null;
  function svg(yol) { return '<svg viewBox="0 0 16 16">' + yol + '</svg>'; }
  function el(ad, sinif, html) { var e = document.createElement(ad); if (sinif) e.className = sinif; if (html !== undefined) e.innerHTML = html; return e; }
  function kac(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function yuvarla(x, d) { return x.toFixed(d === undefined ? 0 : d); }
  function grupK(id) { var k = (ui.grup || {})[id]; return KADEMELER.indexOf(k) >= 0 ? k : 10; }
  function adim(id) { return grupK(id) * SEM.birim; }
  function adimYazi(k) { var v = k * SEM.birim; return v >= 1 ? String(+v.toFixed(2)) : String(+v.toPrecision(2)); }
  function ondalikAdim(step) { return step >= 1 ? 0 : Math.min(8, Math.ceil(-Math.log10(step) - 1e-9)); }
  function dFiyat() { return anaFiyat.p > 0 && simdi() - anaFiyat.t < 20000 ? anaFiyat.p : sonFiyat.p; }
  /** USD değeri seçilen birimle yazar (USD · coin · OKX kontrat) */
  function mik(v, p) {
    if (!(Math.abs(v) > 0)) return '';
    if (ui.birim === 'usd' || !(p > 0)) return Math.abs(v) < 1000 ? (v < 0 ? '−' : '') + '<1K' : usd(v);
    var c = v / p, s = ui.birim === 'kont' && SEM.ctVal > 0 ? c / SEM.ctVal : c, a = Math.abs(s);
    if (a >= 1e6) return (s / 1e6).toFixed(1) + 'M';
    if (a >= 1e4) return (s / 1e3).toFixed(0) + 'K';
    if (a >= 1e3) return (s / 1e3).toFixed(1) + 'K';
    return a >= 100 ? s.toFixed(0) : a >= 10 ? s.toFixed(1) : a >= 1 ? s.toFixed(2) : s.toFixed(3);
  }
  function yuzdeYaz(v, d) { return (v < 0 ? '−' : '') + '%' + Math.abs(v).toFixed(d); }
  function artili(v, p) { var m = mik(v, p); return m && v > 0 ? '+' + m : m; }
  function borsaAnahtar(k) { return feeds[k] && feeds[k].ust ? feeds[k].ust : k; }
  function borsaAcik(k) { return !(ui.borsaKapali && ui.borsaKapali[borsaAnahtar(k)]); }
  function anaBorsalar() { return FEED_SIRA.filter(function (k) { return !feeds[k].derin; }); }
  function borsaCanli(k) { var f = feeds[k]; return f.book.ok && simdi() - f.book.t < 20000; }
  function coklu() { return dTam; }
  function acikListe() { return coklu() ? ui.acikTam : ui.acik; }
  function acikMi(id) { return acikListe().indexOf(id) >= 0; }

  /* ---------- açılır menüler ---------- */
  function popKapat() {
    var p = popAcik; if (!p) return;
    popAcik = null; p.e.remove();
    document.removeEventListener('pointerdown', p.d, true); document.removeEventListener('keydown', p.k, true);
  }
  function popAc(anchor, kur, yon) {
    if (popAcik && popAcik.anchor === anchor) { popKapat(); return; }
    popKapat(); ipGizle();
    var e = el('div', 'lie-pop'), yenile = function () { e.innerHTML = ''; kur(e, yenile); };
    yenile();
    document.body.appendChild(e);
    var r = anchor.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight;
    if (yon === 'sag') { e.style.left = Math.round(r.right + 8) + 'px'; e.style.top = Math.round(clamp(r.top - 6, 6, Math.max(6, W.innerHeight - h - 6))) + 'px'; }
    else {
    e.style.left = Math.round(clamp(r.left, 6, Math.max(6, W.innerWidth - w - 6))) + 'px';
    e.style.top = Math.round(r.bottom + h + 8 > W.innerHeight && r.top - h - 4 > 6 ? r.top - h - 4 : Math.max(6, Math.min(r.bottom + 4, W.innerHeight - h - 6))) + 'px';
    }
    var d = function (ev) { if (!e.contains(ev.target) && !anchor.contains(ev.target)) popKapat(); };
    var k = function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); popKapat(); } };
    document.addEventListener('pointerdown', d, true); document.addEventListener('keydown', k, true);
    popAcik = { e: e, anchor: anchor, d: d, k: k };
  }
  function pBas(e, s) { e.appendChild(el('div', 'pb', kac(s))); }
  function pNot(e, s) { e.appendChild(el('div', 'pn', kac(s))); }
  function pCiz(e) { e.appendChild(el('div', 'pc')); }
  function pDug(e, o) {
    var b = el('button', o.secili ? 'secili' : '', (o.im === false ? '' : '<span class="im">' + (o.secili ? '✓' : '') + '</span>') + (o.on || '') + '<span>' + kac(o.ad) + '</span>' + (o.not ? '<span class="nt">' + kac(o.not) + '</span>' : ''));
    b.onclick = function () { o.fn(); if (!o.acikKal) popKapat(); };
    e.appendChild(b); return b;
  }
  function pSeg(e, liste, secili, fn) {
    var s = el('div', 'seg');
    liste.forEach(function (x) { var b = el('button', x[0] === secili ? 'secili' : '', x[1]); b.onclick = function () { fn(x[0]); }; s.appendChild(b); });
    e.appendChild(s);
  }
  function secMenu(anchor, baslik, liste, secili, fn, not) {
    popAc(anchor, function (e) {
      pBas(e, baslik);
      liste.forEach(function (x) { pDug(e, { ad: x[1], not: x[2], secili: x[0] === secili, fn: function () { fn(x[0]); } }); });
      if (not) { pCiz(e); pNot(e, not); }
    });
  }
  function uiDegis() { uiKaydet(); dugYenile(); dIstek(true); }
  /** Görünüm menüsü: karanlık / açık / sistem + renk takımı */
  function temaMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'GÖRÜNÜM');
      pSeg(e, [['koyu', '☾ Karanlık'], ['acik', '☀ Açık'], ['oto', '◐ Sistem']], ui.tema, function (v) { temaSec(v, null); yenile(); });
      pDug(e, { ad: 'Izgara çizgileri', not: ui.izgara ? 'açık' : 'kapalı', secili: !!ui.izgara, acikKal: true, fn: function () { ui.izgara = !ui.izgara; uiKaydet(); aggrTema(); istek(true); yenile(); } });
      pBas(e, 'YÜKSELİŞ · DÜŞÜŞ RENGİ');
      Object.keys(TEMA_RENK).forEach(function (k) {
        var r = TEMA_RENK[k], c = r[T.mod];
        pDug(e, { ad: r.ad, not: r.not, secili: ui.palet === k, acikKal: true, on: '<span class="ren"><i style="background:' + c[0] + '"></i><i style="background:' + c[1] + '"></i></span>', fn: function () { temaSec(null, k); yenile(); } });
      });
    });
  }
  function borsaMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      ui.borsaKapali = ui.borsaKapali || {};
      pBas(e, 'DEFTERE KATILAN BORSALAR');
      var ana = anaBorsalar(), tekOkx = ana.every(function (k) { return k === 'okxF' ? borsaAcik(k) : !borsaAcik(k); }), hepsi = ana.every(borsaAcik);
      pSeg(e, [['hepsi', 'Hepsi'], ['okx', 'Yalnız OKX'], ['cex', 'Yalnız CEX']], hepsi ? 'hepsi' : tekOkx ? 'okx' : '', function (v) {
        ana.forEach(function (k) { ui.borsaKapali[k] = v === 'okx' ? k !== 'okxF' : v === 'cex' ? !!feeds[k].dex : false; });
        defterGecmisTemizle(); uiDegis(); yenile();
      });
      ana.forEach(function (k) {
        var f = feeds[k], yas = f.book.t ? simdi() - f.book.t : Infinity, ok = f.book.ok && yas < 20000;
        pDug(e, { ad: f.ad, not: ok ? (yas < 1500 ? 'canlı' : Math.round(yas / 1000) + ' sn önce') : 'veri yok', secili: borsaAcik(k), acikKal: true, on: '<span class="nokta' + (ok ? (yas < 6000 ? ' ok' : ' gec') : '') + '"></span>', fn: function () { ui.borsaKapali[k] = borsaAcik(k); if (!ana.some(borsaAcik)) ui.borsaKapali[k] = false; defterGecmisTemizle(); uiDegis(); yenile(); } });
      });
      pCiz(e); pNot(e, 'Seçim EMİR DEFTERİ, DOM ve İŞLEMLER için geçerlidir. Isı haritası her zaman tüm borsaları toplar.');
    });
  }
  function ayarMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'SATIR SIKLIĞI');
      pSeg(e, [['sik', 'Sık'], ['normal', 'Normal'], ['genis', 'Geniş']], ui.yogun, function (v) { ui.yogun = v; uiDegis(); yenile(); });
      pBas(e, 'BİRİM');
      pSeg(e, [['usd', 'USD'], ['coin', kac(SEM.base)], ['kont', 'Kontrat']], ui.birim, function (v) { ui.birim = v; uiDegis(); yenile(); });
      pBas(e, 'DOM KOLONLARI');
      [['delta', 'Δ (alıcı − satıcı)'], ['hacim', 'Hacim'], ['etk', 'POC / VAH / VAL / VWAP'], ['ce', 'Ç/E (çekilen / eklenen)'], ['iz', 'Satım / Alım (son işlemler)'], ['durus', 'Duruş şeridi']].forEach(function (x) {
        pDug(e, { ad: x[1], secili: ui.kol[x[0]] !== false, acikKal: true, fn: function () { ui.kol[x[0]] = ui.kol[x[0]] === false; uiDegis(); yenile(); } });
      });
      pBas(e, 'SATIM / ALIM PENCERESİ');
      pSeg(e, [[30, '30 sn'], [60, '1 dk'], [300, '5 dk']], ui.izSn, function (v) { ui.izSn = v; uiDegis(); yenile(); });
      pBas(e, 'BÜYÜK EMİR EŞİĞİ');
      pSeg(e, [[0, 'Oto'], [1e6, '1M$'], [3e6, '3M$'], [5e6, '5M$']], ui.duvarEsik, function (v) { ui.duvarEsik = v; uiDegis(); yenile(); });
      pCiz(e);
      var l = el('label', 'gir', '<span>Piyasa emri ücreti (bp)</span>'), inp = el('input'); inp.value = ui.ucret; inp.setAttribute('inputmode', 'decimal');
      inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') popKapat(); });
      inp.addEventListener('input', function () { var v = parseFloat(String(inp.value).replace(',', '.')); if (isFinite(v) && v >= 0 && v < 100) { ui.ucret = v; uiKaydet(); } });
      l.appendChild(inp); e.appendChild(l);
    });
  }

  /* ---------- kurulum ---------- */
  function defterKur(pano) {
    if (dRO) { try { dRO.disconnect(); } catch (e) { /* */ } }
    if (dKok) dKok.remove();
    popKapat();
    dPano = pano; dB = {}; dTam = false; dAltIcerik = '';
    if (getComputedStyle(pano).position === 'static') pano.style.position = 'relative';
    dKok = el('div', 'lie-defter');
    dBas = {};
    var bas = el('div', 'dt-bas');
    [['sem', 'span', 'dsem'], ['ad', 'span', 'dad'], ['fy', 'span', 'dfy'], ['mk', 'span', 'dmk'], ['bos', 'span', 'bos']].forEach(function (x) { dBas[x[0]] = el(x[1], x[2]); bas.appendChild(dBas[x[0]]); });
    var dug = function (ad, html, baslik, f, sinif) { var b = el('button', sinif || '', html); b.title = baslik; b.onclick = function (ev) { f(b, ev); }; bas.appendChild(b); dBas[ad] = b; };
    dug('kan', '<i></i><span></span>', 'Canlı borsa sayısı — tıkla: borsa seç', borsaMenu, 'kan');
    dug('igne', svg(IK.igne), 'Sabitle: bu bölüm açık kalsın, sonraki altına açılsın', function () { var id = ui.acik[0]; if (!id) return; if (ui.igne[id]) delete ui.igne[id]; else ui.igne[id] = true; uiKaydet(); defterDuzen(); });
    dug('ayar', svg(IK.ayar), 'Ayarlar: satır, birim, kolonlar, eşikler', ayarMenu);
    dug('foto', svg(IK.kamera), 'Ekran görüntüsü (panoya kopyalar, olmazsa dosya indirir)', function () { defterFoto(); });
    dug('tam', svg(IK.tam), 'Tam ekran: bölümler yan yana (Esc ile çık)', function () { tamEkran(); });
    dug('kp', svg(IK.chv), 'Paneli kapat', function () { if (dTam) tamEkran(true); else { ui.acik = []; ui.igne = {}; uiKaydet(); defterDuzen(); } });
    dKok.appendChild(bas);
    dKap = el('div', 'dt-kap'); dGovde = dKap;
    BOLUMLER.forEach(function (t) { dB[t.id] = bolumKur(t); dKap.appendChild(dB[t.id].kok); });
    dKok.appendChild(dKap);
    dAlt = el('div', 'dt-alt'); dAlt.addEventListener('click', function () { haberBitis = 0; if (!acikMi('haber')) bolumAc('haber'); });
    dKok.appendChild(dAlt);
    dIp = el('div', 'lie-ip');
    if (document.body) document.body.appendChild(dIp);
    pano.appendChild(dKok);
    if (typeof ResizeObserver !== 'undefined') {
      dRO = new ResizeObserver(function () { dIstek(true); });
      dRO.observe(dKap); BOLUMLER.forEach(function (t) { if (dB[t.id].tuv) dRO.observe(dB[t.id].tuv); });
    }
    defterDuzen();
  }
  function bolumKur(t) {
    var B = { id: t.id, t: t, merkez: null, elle: false, step: 0, gec: [], fare: null, pr: null, prT: 0 };
    B.kok = el('div', 'bl'); B.kok.setAttribute('data-b', t.id);
    B.tut = el('div', 'bl-tut'); B.kok.appendChild(B.tut); tutamakOlay(B);
    B.bas = el('div', 'bl-bas'); B.bas.setAttribute('role', 'button'); B.bas.setAttribute('tabindex', '0');
    B.bas.title = t.ad + ' — aç / kapat (Alt+' + (BOLUMLER.indexOf(t) + 1) + ')';
    B.bas.appendChild(el('span', 'chv', svg(IK.chv)));
    B.bas.appendChild(el('span', 'ikn', svg(t.ikon)));
    B.bas.appendChild(el('span', 'ad', kac(t.ad)));
    B.oz = el('span', 'oz'); B.bas.appendChild(B.oz);
    B.ig = el('button', 'ig', svg(IK.igne)); B.ig.title = 'Sabitle: başka bölüm açılınca bu kapanmaz';
    B.ig.onclick = function (ev) { ev.stopPropagation(); if (ui.igne[t.id]) delete ui.igne[t.id]; else ui.igne[t.id] = true; uiKaydet(); defterDuzen(); };
    B.bas.appendChild(B.ig);
    B.bas.addEventListener('click', function () { bolumAc(t.id); });
    B.bas.addEventListener('keydown', function (ev) { if (ev.target === B.bas && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); bolumAc(t.id); } });
    B.kok.appendChild(B.bas);
    B.gov = el('div', 'bl-gov');
    B.dug = [];
    if (!t.html) { B.ara = el('div', 'bl-ara'); aracKur(B); B.gov.appendChild(B.ara); }
    B.tuv = el('div', 'bl-tuv');
    if (t.html) { B.ic = el('div', 'bl-ic'); B.tuv.appendChild(B.ic); if (t.id === 'masa') B.ic.addEventListener('click', masaTikla); }
    else { B.c = el('canvas'); B.g = B.c.getContext('2d'); B.tuv.appendChild(B.c); tuvalOlay(B); }
    B.gov.appendChild(B.tuv); B.kok.appendChild(B.gov);
    return B;
  }
  function aracKur(B) {
    var dug = function (yaz, baslik, f, secili) { var b = el('button'); b.title = baslik; b.onclick = function () { f(b); }; B.ara.appendChild(b); B.dug.push({ b: b, yaz: yaz, secili: secili }); };
    var bosluk = function () { B.ara.appendChild(el('span', 'bos')); };
    if (B.t.mer) {
      dug(function () { return 'Grup <b>' + adimYazi(grupK(B.id)) + '</b><em>▾</em>'; }, 'Bir satırın fiyat genişliği', function (b) {
        secMenu(b, 'SATIR GENİŞLİĞİ', KADEMELER.map(function (k) { return [k, adimYazi(k) + ' $', k === 1 ? 'en ince' : k === 100 ? 'en geniş' : '']; }), grupK(B.id), function (k) { ui.grup[B.id] = k; B.elle = false; B.merkez = null; B.gec = []; uiDegis(); });
      });
      dug(function () { return svg(IK.hedef) + 'Oto'; }, 'Fiyatı ortada tut (çift tık da ortalar)', function () { B.elle = false; B.merkez = null; uiDegis(); }, function () { return !B.elle; });
    }
    if (B.id === 'defter' || B.id === 'dom') {
      dug(function () { return (ui.birim === 'usd' ? 'USD' : ui.birim === 'coin' ? kac(SEM.base) : 'Kontrat') + '<em>▾</em>'; }, 'Miktar birimi', function (b) { secMenu(b, 'BİRİM', [['usd', 'USD', 'dolar değeri'], ['coin', SEM.base, 'adet'], ['kont', 'Kontrat', 'OKX kontratı']], ui.birim, function (v) { ui.birim = v; uiDegis(); }); });
    }
    if (B.id === 'dom') {
      dug(function () { return 'Hacim <b>' + { gun: 'Gün', canli: 'Canlı', '15': '15dk', '60': '1s' }[ui.donem] + '</b><em>▾</em>'; }, 'Δ ve HACİM kolonlarının dönemi', function (b) {
        secMenu(b, 'Δ ve HACİM DÖNEMİ', [['gun', 'Gün', 'Binance · 1 dk mum'], ['60', 'Son 1 saat', 'canlı işlemler'], ['15', 'Son 15 dakika', 'canlı işlemler'], ['canli', 'Açılıştan beri', 'canlı işlemler']], ui.donem, function (v) { ui.donem = v; uiDegis(); }, 'Gün: 00:00 UTC\'den beri Binance. Pano açılmadan önceki dakikalar 1 dk mumdan yaklaşık, sonrası gerçek işlemlerden. Diğerleri: pano açıkken görülen gerçek işlemler (OKX, Binance, Bybit, Hyperliquid, dYdX).');
      });
    }
    if (B.id === 'defter' || B.id === 'dom') {
      dug(function () { return 'Ç/E <b>' + ui.psSn + 'sn</b><em>▾</em>'; }, 'Çekilen / eklenen emir penceresi', function (b) { secMenu(b, 'ÇEKİLEN / EKLENEN PENCERESİ', [[5, '5 saniye'], [10, '10 saniye'], [30, '30 saniye']], ui.psSn, function (v) { ui.psSn = v; uiDegis(); }, 'Bekleyen emirlerin bu süredeki değişimi. Gerçekleşen işlemler düşülür: kalan artı = yeni emir, eksi = geri çekilen emir.'); });
    }
    if (B.id === 'isi') {
      [15, 30, 60].forEach(function (d) { dug(function () { return d + 'dk'; }, 'Son ' + d + ' dakika', function () { ui.isiDk = d; uiDegis(); }, function () { return ui.isiDk === d; }); });
      dug(function () { return 'Kontrast <b>' + { '0.4': 'az', '0.55': 'orta', '0.8': 'çok' }[ui.isiKon] + '</b><em>▾</em>'; }, 'Isı kontrastı', function (b) { secMenu(b, 'KONTRAST', [[0.4, 'Az', 'küçük emirler de görünür'], [0.55, 'Orta'], [0.8, 'Çok', 'yalnız büyük duvarlar']], ui.isiKon, function (v) { ui.isiKon = v; uiDegis(); }); });
      dug(function () { return '● Balon'; }, 'Büyük işlemleri nokta olarak göster', function () { ui.balon = !ui.balon; uiDegis(); }, function () { return ui.balon; });
    }
    if (B.id === 'islem') {
      dug(function () { return 'En az <b>' + usd(ui.bantMin) + '$</b><em>▾</em>'; }, 'En küçük işlem', function (b) { secMenu(b, 'EN KÜÇÜK İŞLEM', [[2000, '2K$'], [10000, '10K$'], [50000, '50K$'], [100000, '100K$'], [500000, '500K$'], [1000000, '1M$']], ui.bantMin, function (v) { ui.bantMin = v; uiDegis(); }, 'Aynı borsada 0,12 sn içinde aynı yöndeki işlemler tek satırda toplanır.'); });
      [['hepsi', 'Hepsi'], ['al', 'Alım'], ['sat', 'Satım'], ['lik', 'Likidasyon']].forEach(function (x) { dug(function () { return x[1]; }, x[1], function () { ui.bantYon = x[0]; uiDegis(); }, function () { return ui.bantYon === x[0]; }); });
    }
    bosluk();
  }
  function dugYenile() {
    BOLUMLER.forEach(function (t) {
      var B = dB[t.id]; if (!B || !B.dug) return;
      B.dug.forEach(function (d) { var h = d.yaz(), s = d.secili && d.secili() ? 'secili' : ''; if (d.son !== h) { d.b.innerHTML = h; d.son = h; } if (d.b.className !== s) d.b.className = s; });
    });
  }
  /** Bölüm aç/kapat. Dar panoda tek bölüm (sabitlenenler hariç), geniş/tam ekranda bağımsız. */
  function bolumAc(id) {
    var L = acikListe(), i = L.indexOf(id);
    if (coklu()) { if (i >= 0) { if (L.length > 1) L.splice(i, 1); } else L.push(id); }
    else if (i >= 0) { L.splice(i, 1); delete ui.igne[id]; }
    else ui.acik = L.filter(function (x) { return ui.igne[x]; }).concat([id]);
    uiKaydet(); defterDuzen();
  }
  function defterDuzen() {
    if (!dKok) return;
    if (!Array.isArray(ui.acik)) ui.acik = ['dom'];
    ui.acik = ui.acik.filter(function (id) { return dB[id]; });
    if (!Array.isArray(ui.acikTam) || !ui.acikTam.length) ui.acikTam = ['defter', 'dom', 'isi', 'islem'];
    dKok.className = 'lie-defter' + (coklu() ? ' genis' : ' dar') + (dTam ? ' tam' : '') + (!coklu() && ui.acik.length === 1 ? ' tek' : '');
    var tekB = !coklu() && ui.acik.length === 1 ? dB[ui.acik[0]] : null;
    if (dBas.ad) dBas.ad.textContent = dTam ? '' : tekB ? tekB.t.ad : ui.acik.length ? ui.acik.length + ' BÖLÜM' : dBas.ad.textContent;
    if (dBas.igne) { dBas.igne.style.display = tekB ? '' : 'none'; dBas.igne.className = tekB && ui.igne[tekB.id] ? 'secili' : ''; }
    var onceki = null;
    BOLUMLER.forEach(function (t) {
      var B = dB[t.id], ac = acikMi(t.id);
      B.kok.className = 'bl' + (ac ? ' acik' : '') + (ui.igne[t.id] && ac && !coklu() ? ' igneli' : '') + (ac && onceki ? ' tutamak' : '');
      B.kok.style.setProperty('--o', ac ? String((ui.oran && ui.oran[t.id]) || 1) : '0');
      B.bas.setAttribute('aria-expanded', ac ? 'true' : 'false');
      B.ig.style.display = coklu() ? 'none' : '';
      B.onceki = ac ? onceki : null;
      if (ac) onceki = B;
    });
    if (dBas.tam) dBas.tam.title = dTam ? 'Tam ekrandan çık (Esc)' : 'Tam ekran: bölümler yan yana';
    dAnimBitis = perf() + 360; dOzetT = 0;
    dugYenile(); panelUygula(); kabukYenile(); dIstek(true);
  }
  function tutamakOlay(B) {
    B.tut.addEventListener('pointerdown', function (ev) {
      var A = B.onceki; if (!A) return;
      ev.preventDefault(); ev.stopPropagation();
      var yan = coklu(), a0 = yan ? A.kok.getBoundingClientRect().left : A.kok.getBoundingClientRect().top, b1 = yan ? B.kok.getBoundingClientRect().right : B.kok.getBoundingClientRect().bottom;
      var top = ((ui.oran && ui.oran[A.id]) || 1) + ((ui.oran && ui.oran[B.id]) || 1);
      var hareket = function (e2) { var u = clamp(((yan ? e2.clientX : e2.clientY) - a0) / Math.max(1, b1 - a0), 0.15, 0.85); ui.oran[A.id] = +(top * u).toFixed(3); ui.oran[B.id] = +(top * (1 - u)).toFixed(3); A.kok.style.setProperty('--o', ui.oran[A.id]); B.kok.style.setProperty('--o', ui.oran[B.id]); dIstek(true); };
      var birak = function () { W.removeEventListener('pointermove', hareket, true); W.removeEventListener('pointerup', birak, true); uiKaydet(); };
      W.addEventListener('pointermove', hareket, true); W.addEventListener('pointerup', birak, true);
    });
  }
  function tuvalOlay(B) {
    var c = B.c, birikim = 0, surY = null, surM = 0;
    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      var dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      if (B.t.mer) {
        if (B.merkez === null) return;
        birikim += dy; var n = Math.trunc(birikim / 33); if (!n) return; birikim -= n * 33;
        B.elle = true; B.merkez -= n * adim(B.id); dugYenile();
      } else { B.kay = clamp((B.kay || 0) + Math.sign(dy) * 3, 0, 1400); }
      dIstek(true);
    }, { passive: false });
    c.addEventListener('pointerdown', function (e) { B.basNokta = [e.clientX, e.clientY]; if (!B.t.mer || B.merkez === null) return; surY = e.clientY; surM = B.merkez; try { c.setPointerCapture(e.pointerId); } catch (x) { /* */ } });
    c.addEventListener('pointermove', function (e) {
      var r = c.getBoundingClientRect(); B.fare = { x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY };
      if (surY !== null) { var dy = e.clientY - surY; if (Math.abs(dy) > 3) { B.elle = true; B.merkez = surM + (dy / (B.satirH || 16)) * adim(B.id); dugYenile(); } }
      dIstek(true);
    });
    c.addEventListener('pointerup', function (e) {
      var tik = B.basNokta && Math.abs(e.clientX - B.basNokta[0]) + Math.abs(e.clientY - B.basNokta[1]) < 5; surY = null; B.basNokta = null;
      var rc = c.getBoundingClientRect(), fx = e.clientX - rc.left, fy = e.clientY - rc.top;
      if (!tik || !B.sonM || fy < B.sonUst) return;
      var k = B.sonM.satir(fy); if (k === null || k === undefined) return;
      B.sec = B.sec === k ? null : k; B.secX = fx; if (B.sec === null) kartYaz(B, null); dIstek(true);
    });
    c.addEventListener('pointerleave', function () { B.fare = null; surY = null; ipGizle(); dIstek(true); });
    c.addEventListener('dblclick', function () { B.elle = false; B.merkez = null; B.kay = 0; dugYenile(); dIstek(true); });
  }
  function ipGizle() { if (dIp) dIp.style.display = 'none'; }
  /** tıklanan kademe: satırın hemen altında (yer yoksa üstünde) açılan kart; fareyle gezerken kutu açılmaz */
  function kartYaz(B, html, y, rowH) {
    var k = B.kart;
    if (!k) {
      if (html === null || !B.tuv) return;
      k = B.kart = el('div', 'dt-kart'); B.tuv.appendChild(k);
      k.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      k.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('.kx')) { B.sec = null; k.style.display = 'none'; dIstek(true); } });
    }
    if (html === null || !(y >= 0)) { if (k.style.display !== 'none') k.style.display = 'none'; return; }
    var ic = '<button class="kx" title="Kapat (aynı kademeye yeniden tıkla)">' + svg('<path d="M4 4l8 8M12 4l-8 8"/>') + '</button>' + html;
    if (k.__h !== ic) { k.innerHTML = ic; k.__h = ic; }
    k.style.display = 'block';
    var H = B.tuv.clientHeight || 0, h = k.offsetHeight, alt = y + rowH + 4, ust = y - h - 4, yuk = !(alt + h <= H - 4) && ust >= 0;
    k.style.top = Math.round(yuk ? ust : Math.min(alt, Math.max(0, H - h - 4))) + 'px'; k.className = 'dt-kart' + (yuk ? ' yukari' : '');
  }
  function kartlariKapat() { for (var id in dB) { var B = dB[id]; if (B) { B.sec = null; if (B.kart) B.kart.style.display = 'none'; } } }
  function ipGoster(html, cx, cy) {
    if (!dIp || popAcik) return;
    if (dIp.__h !== html) { dIp.innerHTML = html; dIp.__h = html; }
    dIp.style.display = 'block';
    var w = dIp.offsetWidth, h = dIp.offsetHeight;
    dIp.style.left = Math.round(cx + 16 + w > W.innerWidth - 4 ? cx - w - 14 : cx + 16) + 'px';
    dIp.style.top = Math.round(clamp(cy + 14, 4, Math.max(4, W.innerHeight - h - 6))) + 'px';
  }
  function ipSatir(a, b) { return '<div class="sr"><span>' + a + '</span><span>' + b + '</span></div>'; }
  function tamEkran(kapat) {
    if (!dKok || !dPano) return;
    popKapat(); ipGizle();
    dTam = kapat ? false : !dTam;
    if (!dTam && !kb) return;
    (dTam ? document.body : dPano).appendChild(dKok);
    defterDuzen();
  }
  function defterFoto() {
    var acik = BOLUMLER.map(function (t) { return dB[t.id]; }).filter(function (B) { return B && B.c && acikMi(B.id) && B.c.width > 0; });
    if (!acik.length) return;
    var dpr = Math.min(3, W.devicePixelRatio || 1), yan = coklu(), bh = 26 * dpr, w = 0, h = 0;
    acik.forEach(function (B) { if (yan) { w += B.c.width; h = Math.max(h, B.c.height); } else { w = Math.max(w, B.c.width); h += B.c.height + bh; } });
    var k = document.createElement('canvas'); k.width = w; k.height = yan ? h + 2 * bh : h + bh;
    var g = k.getContext('2d'); g.fillStyle = T.zemin; g.fillRect(0, 0, k.width, k.height);
    g.textBaseline = 'middle'; g.font = '700 ' + 12 * dpr + 'px ' + T.font; g.fillStyle = T.text; g.fillText(SEM.ad + ' · ' + fmtPx(dFiyat()) + ' · ' + new Date().toLocaleString('tr-TR'), 10 * dpr, bh / 2);
    var x = 0, y = bh;
    acik.forEach(function (B) { g.fillStyle = T.ikincil; g.font = '800 ' + 10 * dpr + 'px ' + T.font; g.fillText(B.t.ad, x + 10 * dpr, y + bh / 2); g.drawImage(B.c, x, y + bh); if (yan) x += B.c.width; else y += B.c.height + bh; });
    fotoVer(k, 'defter');
  }
  function defterGecmisTemizle() { BOLUMLER.forEach(function (t) { var B = dB[t.id]; if (B) { B.gec = []; B.pr = null; } }); dtDenge = null; }
  function defterSifirla() { defterGecmisTemizle(); BOLUMLER.forEach(function (t) { var B = dB[t.id]; if (B) { B.merkez = null; B.elle = false; B.kay = 0; } }); }
  function defterKontrolYenile() { dugYenile(); }
  function defterTema() { BOLUMLER.forEach(function (t) { var B = dB[t.id]; if (B) { B.isiAn = ''; B.sonHtml = ''; } }); dAltIcerik = ''; dOzetT = 0; dIstek(true); }

  /* ---------- çizim döngüsü ---------- */
  function dIstek(hemen) {
    if (dCizBekle || !dKok || typeof document === 'undefined') return;
    dCizBekle = true;
    var raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : function (f) { return setTimeout(f, 16); };
    var cal = function () { raf(function () { dCizBekle = false; dSonCiz = perf(); try { defterCiz(); } catch (e) { hataYaz('defter', e); } if (perf() < dAnimBitis) dIstek(true); }); };
    var bekle = hemen ? 0 : Math.max(0, 180 - (perf() - dSonCiz));
    if (bekle > 0) setTimeout(cal, bekle); else cal();
  }
  function tuvalHazir(B) {
    var w = Math.min(3000, B.tuv.clientWidth), h = Math.min(3000, B.tuv.clientHeight), dpr = Math.min(3, W.devicePixelRatio || 1);
    if (!(w > 60) || !(h > 50)) return null;
    if (B.c.width !== Math.round(w * dpr) || B.c.height !== Math.round(h * dpr)) { B.c.width = Math.round(w * dpr); B.c.height = Math.round(h * dpr); B.c.style.width = w + 'px'; B.c.style.height = h + 'px'; }
    var g = B.g;
    if (typeof g.reset === 'function') g.reset();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = T.zemin; g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    return { g: g, w: w, h: h };
  }
  function defterCiz() {
    if (!dKok) return;
    var mid = dFiyat();
    defterBaslik(mid);
    BOLUMLER.forEach(function (t) {
      var B = dB[t.id]; if (!B || !acikMi(t.id)) return;
      if (t.kendi) { if (simdi() - (B.htmlT || 0) > 700) { B.htmlT = simdi(); try { t.kendi(B); } catch (e) { hataYaz(t.id, e); } } return; } // kendi DOM'unu yöneten bölüm (yazı kutuları kaybolmasın)
      if (t.html) { if (simdi() - (B.htmlT || 0) > 900 || !B.sonHtml) { B.htmlT = simdi(); var h = t.id === 'piyasa' ? piyasaHtml(mid) : t.id === 'haber' ? haberHtml() : t.id === 'masa' ? masaHtml() : bildirimHtml(); if (h !== B.sonHtml) { B.ic.innerHTML = h; B.sonHtml = h; } } return; }
      var K = tuvalHazir(B); if (!K) return;
      if (!(mid > 0) || (t.mer && !anaBorsalar().some(borsaCanli))) { K.g.fillStyle = T.soluk; K.g.font = '600 12px ' + T.font; K.g.textAlign = 'center'; K.g.fillText('Borsalara bağlanıyor…', K.w / 2, K.h / 2 - 8); K.g.font = '500 10px ' + T.font; K.g.fillText(navigator && navigator.onLine === false ? 'İnternet bağlantısı yok' : 'genelde 2–5 saniye', K.w / 2, K.h / 2 + 10); K.g.textAlign = 'left'; return; }
      ({ defter: cizDefter, dom: cizDom, isi: cizIsi, islem: cizIslem })[t.id](B, K.g, K.w, K.h, mid);
    });
  }
  function yaz2(g, s, x, y, renk, hiza) { g.fillStyle = renk; g.textAlign = hiza || 'left'; g.fillText(s, x, y); }
  function dengeAl(mid) {
    if (!dtDenge || simdi() - dtDengeT > 1000) {
      var gen = profil(mid * 0.98, mid * 1.02, niceStep(mid * 0.0005), false, borsaAcik);
      dtDenge = [0.005, 0.01, 0.02].map(function (z) { var sb = 0, sa = 0; for (var q = 0; q < gen.n; q++) { var pp = gen.base + (q + 0.5) * gen.step; if (Math.abs(pp - mid) / mid <= z) { sb += gen.bid[q]; sa += gen.ask[q]; } } return { z: z, b: sb, a: sa }; });
      dtDengeT = simdi();
    }
    return dtDenge;
  }
  /** Pano başlığı + bölüm başlıklarındaki canlı özetler */
  function defterBaslik(mid) {
    if (!dBas || simdi() - dOzetT < 300) return;
    dOzetT = simdi();
    var koy = function (e, s) { if (e && e.textContent !== s) e.textContent = s; };
    koy(dBas.sem, SEM.ad);
    var o = sonB.OKX, yon = o && o.onceki ? (o.p >= o.onceki ? 1 : -1) : 0;
    koy(dBas.fy, mid > 0 ? fmtPx(mid) : '—'); if (dBas.fy) dBas.fy.style.color = yon > 0 ? 'var(--l-b)' : yon < 0 ? 'var(--l-r)' : 'var(--l-t)';
    var ei = enIyi('okxF');
    koy(dBas.mk, ei && mid > 0 ? 'makas ' + (ei.a - ei.b).toFixed(ondalik(mid)) : '');
    if (dBas.mk && ei && mid > 0) dBas.mk.title = 'OKX en iyi alış ' + fmtPx(ei.b) + ' · en iyi satış ' + fmtPx(ei.a) + ' · makas ' + ((ei.a - ei.b) / mid * 1e4).toFixed(2) + ' bp';
    var ana = anaBorsalar().filter(borsaAcik), can = ana.filter(borsaCanli).length;
    if (dBas.kan) { var s = dBas.kan.children && dBas.kan.children[1]; koy(s, can + '/' + ana.length); dBas.kan.className = 'kan' + (can === 0 ? ' yok' : can < ana.length - 2 ? ' gec' : ''); }
    var oz = {}, renk = function (v) { return v >= 0 ? 'var(--l-b)' : 'var(--l-r)'; };
    if (mid > 0) {
      var dn = dengeAl(mid)[1], or = dn.b + dn.a > 0 ? dn.b / (dn.b + dn.a) : null;
      if (or !== null) oz.defter = '±%1 alıcı <b style="color:' + renk(or - 0.5) + '">%' + Math.round(or * 100) + '</b>';
      if (gun.profil) oz.dom = 'POC <b style="color:var(--l-a)">' + fmtPx(gun.profil.poc).replace(/\.0+$/, '') + '</b>';
      var enb = null; for (var id in takoz) if (!enb || takoz[id].v > enb.v) enb = takoz[id];
      if (enb) oz.isi = (enb.yon > 0 ? 'alış ' : 'satış ') + fmtPx(enb.p).replace(/\.0+$/, '') + ' <b style="color:' + renk(enb.yon) + '">' + usd(enb.v) + '</b>';
      var a5 = akisNet(5), n5 = a5.al - a5.sat; oz.islem = '5 dk net <b style="color:' + renk(n5) + '">' + (n5 >= 0 ? '+' : '') + usd(n5) + '</b>';
      var fr = piyasa.fonO || piyasa.fonB; if (fr) oz.piyasa = 'fonlama <b style="color:' + renk(fr.r) + '">' + yuzdeYaz(fr.r * 100, 4) + '</b>';
    }
    if (anlatim.length) oz.bildirim = saat(anlatim[anlatim.length - 1].t).slice(0, 5);
    if (haberler.length) oz.haber = saat(haberler[0].t).slice(0, 5) + ' · ' + haberler.length + ' haber';
    BOLUMLER.forEach(function (t) { var B = dB[t.id], h = oz[t.id] || ''; if (B && B.ozSon !== h) { B.oz.innerHTML = h; B.ozSon = h; } });
  }

  /* ---------- merdiven yardımcıları ---------- */
  function merdiven(B, h, ust, alt, mid, rowH) {
    var step = adim(B.id), R = clamp(Math.floor((h - ust - alt) / rowH), 4, 260), km = Math.floor(mid / step + 1e-7);
    if (B.merkez !== null && Math.abs(B.merkez - mid) / mid > 0.2) { B.merkez = null; B.elle = false; }
    var kc = B.merkez === null ? km : Math.floor(B.merkez / step + 1e-7);
    if (!B.elle && (B.step !== step || Math.abs(km - kc) > 0.25 * R)) kc = km;
    B.step = step; B.satirH = rowH;
    if (!B.elle) B.merkez = (kc + 0.5) * step;
    var ustK = kc + Math.floor(R / 2), altK = ustK - R + 1;
    return { step: step, R: R, rowH: rowH, ust: ust, ustK: ustK, altK: altK, km: km, dec: ondalikAdim(step), y: function (p) { return ust + (ustK + 1 - p / step) * rowH; }, satir: function (yy) { var i = Math.floor((yy - ust) / rowH); return i >= 0 && i < R ? ustK - i : null; } };
  }
  /** Görünen satırları VE (birikimli toplam için) orta fiyata kadar olan satırları kapsayan profil; k0 = ilk satır */
  function profilAl(B, M) {
    var lo = M.altK, hi = M.ustK;
    if (M.km < lo && lo - M.km < 500) lo = M.km; if (M.km > hi && M.km - hi < 500) hi = M.km;
    var an = M.step + ':' + lo + ':' + hi;
    if (B.pr && B.prAn === an && simdi() - B.prT < 160) return B.pr;
    var pr = profil(lo * M.step + M.step * 0.01, (hi + 1) * M.step - M.step * 0.01, M.step, false, borsaAcik);
    pr.k0 = lo; pr.hi = hi; pr.an = pr.canli.join('|');
    B.pr = pr; B.prAn = an; B.prT = simdi();
    var t = simdi(), sonK = B.gec.length ? B.gec[B.gec.length - 1] : null;
    if (!sonK || t - sonK.t >= 450) { B.gec.push({ t: t, step: M.step, pr: pr }); while (B.gec.length && B.gec[0].t < t - 45000) B.gec.shift(); }
    return pr;
  }
  function prDeg(pr, dizi, k) { var r = k - pr.k0; return r >= 0 && r < pr.n ? dizi[r] : 0; }
  /** Çekilen / eklenen: pencere başındaki defterle fark + bu sürede gerçekleşen işlemler geri eklenir */
  function ceHesap(B, M, pr) {
    if (B.ceT && simdi() - B.ceT < 300 && B.ce && B.ce.altK === M.altK && B.ce.step === M.step && B.ce.R === M.R) return B.ce;
    var sn = ui.psSn || 10, t = simdi(), eski = null;
    for (var i = B.gec.length - 1; i >= 0; i--) { var g0 = B.gec[i]; if (g0.step !== M.step || g0.pr.an !== pr.an) break; if (t - g0.t >= sn * 1000) { eski = g0; break; } }
    var o = { altK: M.altK, step: M.step, R: M.R, b: new Float64Array(M.R), a: new Float64Array(M.R), hazir: !!eski };
    if (eski) {
      var is = hacimTopla(hacSn, Math.floor(eski.t / 1000), M.altK, M.R, grupK(B.id), borsaAcik);
      for (var r = 0; r < M.R; r++) {
        var k = M.altK + r, r0 = k - eski.pr.k0; if (r0 < 0 || r0 >= eski.pr.n) continue;
        var b1 = prDeg(pr, pr.bid, k), a1 = prDeg(pr, pr.ask, k), b0 = eski.pr.bid[r0], a0 = eski.pr.ask[r0];
        if (!(a0 > b0 && b1 > a1)) o.b[r] = b1 - b0 + is.sat[r]; // satır taraf değiştirdiyse gösterilmez
        if (!(b0 > a0 && a1 > b1)) o.a[r] = a1 - a0 + is.al[r];
      }
    }
    B.ce = o; B.ceT = simdi();
    return o;
  }
  /** Duruş: satırdaki emir son 15 dakikanın ne kadarında (bugünkü boyunun en az %60'ı kadar) bekledi */
  function durusHesap(B, M) {
    if (B.durT && simdi() - B.durT < 2000 && B.dur && B.dur.altK === M.altK && B.dur.step === M.step && B.dur.R === M.R) return B.dur;
    var o = { altK: M.altK, step: M.step, R: M.R, v: null };
    if (isi && isi.sonKol - isi.kol0 >= 30) { // en az 5 dakika birikmeden gösterilmez
      var S = isi.satir, kolon = [];
      for (var kk = Math.max(isi.kol0, isi.sonKol - 90); kk <= isi.sonKol; kk++) { var cc = ((kk % ISI_KOL) + ISI_KOL) % ISI_KOL; if (isi.say[cc]) kolon.push(cc); }
      if (kolon.length >= 30) {
        o.dk = Math.round(kolon.length / 6);
        o.v = new Float32Array(M.R);
        for (var r = 0; r < M.R; r++) {
          var f0 = Math.floor(((M.altK + r) * M.step - isi.taban) / isi.kova + 1e-6), f1 = Math.max(f0, Math.ceil(((M.altK + r + 1) * M.step - isi.taban) / isi.kova - 1e-6) - 1);
          if (f0 < 0 || f1 >= S) continue;
          var deg = kolon.map(function (c) { var s = 0; for (var f = f0; f <= f1; f++) s += isi.veri[c * S + f]; return s / isi.say[c]; });
          var son = deg[deg.length - 1], n = 0; if (!(son > 0)) continue;
          for (var q = 0; q < deg.length; q++) if (deg[q] >= 0.6 * son) n++;
          o.v[r] = n / deg.length;
        }
      }
    }
    B.dur = o; B.durT = simdi();
    return o;
  }
  function ozetDegerler(dizi) { var a = []; for (var i = 0; i < dizi.length; i++) if (dizi[i] > 0) a.push(dizi[i]); a.sort(function (x, y) { return x - y; }); return { med: a.length ? a[a.length >> 1] : 0, p98: a.length ? a[Math.min(a.length - 1, Math.floor(a.length * 0.98))] : 1, enb: a.length ? a[a.length - 1] : 1 }; }
  function buyukEsik(oz) { return ui.duvarEsik > 0 ? esikUsd(ui.duvarEsik) : Math.max(3 * oz.med, esikUsd(3e5)); }
  /** Orta fiyattan k satırına birikimli toplam, ortalama dolum ve kayma */
  function birikim(pr, M, mid, k) {
    var ask = k > M.km || (k === M.km && (k + 0.5) * M.step >= mid), d = ask ? pr.ask : pr.bid, top = 0, adet = 0, yon = ask ? 1 : -1;
    if (M.km < pr.k0 || M.km > pr.hi) return null;
    for (var q = M.km; ask ? q <= k : q >= k; q += yon) { var v = prDeg(pr, d, q), p = (q + 0.5) * M.step; top += v; adet += v / p; }
    var ort = adet > 0 ? top / adet : mid;
    return { ask: ask, top: top, ort: ort, bp: Math.max(0, (ask ? ort / mid - 1 : 1 - ort / mid) * 1e4) };
  }
  function satirIp(B, M, pr, mid, k, ek) {
    var p0 = k * M.step, p1 = p0 + M.step, orta = (p0 + p1) / 2, b = prDeg(pr, pr.bid, k), a = prDeg(pr, pr.ask, k), bk = birikim(pr, M, mid, k), h = '';
    h += '<div class="bs">' + fmtPx(p0) + ' – ' + fmtPx(p1) + '</div>';
    h += ipSatir('Fiyata uzaklık', (orta >= mid ? '+' : '−') + '%' + (Math.abs(orta / mid - 1) * 100).toFixed(2) + ' · ' + fmtPx(Math.abs(orta - mid)) + ' $');
    var kir = function (F, top) {
      var l = []; for (var fk in F) { var r = k - pr.k0, v = F[fk][r] || 0; if (v > 0) l.push([feeds[fk].ad.replace(' derin', ''), v]); }
      var m = {}; l.forEach(function (x) { m[x[0]] = (m[x[0]] || 0) + x[1]; });
      return Object.keys(m).sort(function (x, y) { return m[y] - m[x]; }).slice(0, 4).map(function (n) { return ipSatir('· ' + n, usd(m[n])); }).join('');
    };
    if (b > 0) h += '<div class="cz"></div>' + ipSatir('Bekleyen ALIŞ', '<b style="color:var(--l-b)">' + usd(b) + '</b>') + kir(pr.bF, b);
    if (a > 0) h += '<div class="cz"></div>' + ipSatir('Bekleyen SATIŞ', '<b style="color:var(--l-r)">' + usd(a) + '</b>') + kir(pr.aF, a);
    if (bk && bk.top > 0) h += '<div class="cz"></div>' + ipSatir('Fiyattan buraya toplam', usd(bk.top)) + ipSatir(usd(bk.top) + ' piyasa ' + (bk.ask ? 'ALIŞI' : 'SATIŞI') + ' ort.', fmtPx(bk.ort)) + ipSatir('Kayma', bk.bp.toFixed(1) + ' bp');
    return h + (ek || '');
  }
  function durusYazi(v, dk) { return v === null || v === undefined ? '' : ipSatir('Duruş (son ' + (dk || 15) + ' dk)', '%' + Math.round(v * 100) + (v >= 0.6 ? ' · kalıcı' : v >= 0.25 ? ' · değişken' : ' · yeni / oynak')); }
  function fiyatCizgi(g, M, w, mid, x0, pw) {
    var ym = M.y(mid); if (ym < M.ust || ym > M.ust + M.R * M.rowH) return;
    g.fillStyle = T.amber; g.fillRect(0, Math.round(ym) - 0.5, w, 1);
    var s = mid.toFixed(Math.max(M.dec, ondalik(mid) > 1 ? ondalik(mid) : 1)); g.font = '700 10px ' + T.mono;
    var tw = Math.max(pw - 2, g.measureText(s).width + 8), tx = clamp(x0 + pw / 2 - tw / 2, 0, w - tw);
    g.fillStyle = T.amber; kutu(g, tx, ym - 7.5, tw, 15, 3); g.fill();
    yaz2(g, s, tx + tw / 2, ym + 0.5, T.acik ? '#FFFFFF' : '#1A1200', 'center');
  }

  /* ---------- EMİR DEFTERİ: birikimli derinlik + Δ + boyut + toplam ---------- */
  function cizDefter(B, g, w, h, mid) {
    var SA = SATIR[ui.yogun] || SATIR.normal, ustB = 60, altB = 18, M = merdiven(B, h, ustB, altB, mid, SA.h), pr = profilAl(B, M), ce = ceHesap(B, M, pr), dur = ui.kol.durus === false ? { v: null } : durusHesap(B, M);
    // üst blok: ±%0,5 / %1 / %2 alıcı payı
    dengeAl(mid).forEach(function (d, i) {
      var or = d.b + d.a > 0 ? d.b / (d.b + d.a) : 0.5, y = 9 + i * 12, x1 = 42, bw = Math.max(30, w - 42 - 112);
      g.font = '600 9.5px ' + T.mono; yaz2(g, '±' + (d.z * 100).toFixed(1).replace('.0', '') + '%', 8, y, T.soluk);
      g.fillStyle = rgba(T.bull, 0.75); g.fillRect(x1, y - 3, bw * or, 6); g.fillStyle = rgba(T.bear, 0.75); g.fillRect(x1 + bw * or, y - 3, bw * (1 - or), 6);
      g.fillStyle = T.zemin; g.fillRect(x1 + bw / 2 - 0.5, y - 4, 1, 8);
      yaz2(g, usd(d.b), w - 66, y, T.bull, 'right'); yaz2(g, usd(d.a), w - 30, y, T.bear, 'right');
      g.font = '700 9.5px ' + T.mono; yaz2(g, Math.round(or * 100) + '%', w - 6, y, or >= 0.5 ? T.bull : T.bear, 'right');
    });
    var bw2 = w >= 300 ? 58 : 0, bw1 = 52, bwd = w >= 240 ? 50 : 0, sx = 5, pw = 58, x0 = sx + pw, xd = w - bw2 - bw1 - bwd, barW = xd - 6, hy = ustB - 8;
    g.fillStyle = T.panel; g.fillRect(0, ustB - 16, w, 16); g.fillStyle = T.cizgi2; g.fillRect(0, ustB - 1, w, 1); g.fillRect(0, ustB - 17, w, 1);
    g.font = '700 9px ' + T.font; yaz2(g, 'FİYAT', x0 - 6, hy, T.soluk, 'right'); yaz2(g, 'BİRİKİMLİ DERİNLİK', x0 + 4, hy, T.soluk);
    if (bwd) yaz2(g, 'Ç/E', xd + bwd - 5, hy, T.soluk, 'right'); yaz2(g, 'BOYUT', xd + bwd + bw1 - 5, hy, T.soluk, 'right'); if (bw2) yaz2(g, 'TOPLAM', w - 5, hy, T.soluk, 'right');
    // satır verisi
    var topA = new Float64Array(M.R), topB = new Float64Array(M.R), icerde = M.km >= pr.k0 && M.km <= pr.hi, s = 0, i, k;
    var basA = icerde ? M.km : M.altK, basB = icerde ? M.km : M.ustK;
    for (k = basA; k <= M.ustK; k++) { s += prDeg(pr, pr.ask, k); if (k >= M.altK) topA[k - M.altK] = s; }
    for (s = 0, k = basB; k >= M.altK; k--) { s += prDeg(pr, pr.bid, k); if (k <= M.ustK) topB[k - M.altK] = s; }
    var tum = []; for (k = M.altK; k <= M.ustK; k++) tum.push(Math.max(prDeg(pr, pr.bid, k), prDeg(pr, pr.ask, k)));
    var oz = ozetDegerler(tum), esik = buyukEsik(oz), enT = Math.max(topA[M.R - 1], topB[0], 1), ceEn = 1;
    for (i = 0; i < M.R; i++) ceEn = Math.max(ceEn, Math.abs(ce.b[i]), Math.abs(ce.a[i]));
    g.save(); g.beginPath(); g.rect(0, ustB, w, M.R * M.rowH); g.clip();
    // birikimli alan (basamaklı)
    [[topA, T.bear, 1], [topB, T.bull, -1]].forEach(function (z) {
      var d = z[0]; g.fillStyle = rgba(z[1], T.acik ? 0.13 : 0.12);
      for (var r = 0; r < M.R; r++) if (d[r] > 0) g.fillRect(0, ustB + (M.R - 1 - r) * M.rowH, (d[r] / enT) * barW, M.rowH);
      g.strokeStyle = rgba(z[1], 0.75); g.lineWidth = 1; g.beginPath(); var bas = true;
      for (var i2 = 0; i2 < M.R; i2++) { var r2 = M.R - 1 - i2; if (!(d[r2] > 0)) { bas = true; continue; } var xx = Math.round((d[r2] / enT) * barW) + 0.5, yy = ustB + i2 * M.rowH; if (bas) { g.moveTo(xx, yy); bas = false; } else g.lineTo(xx, yy); g.lineTo(xx, yy + M.rowH); }
      g.stroke();
    });
    var fk = B.fare ? M.satir(B.fare.y) : null, sk = B.sec == null ? null : B.sec, skY = null; B.sonM = M; B.sonUst = ustB;
    for (i = 0; i < M.R; i++) {
      k = M.ustK - i; var r = k - M.altK, y0 = ustB + i * M.rowH, yc = y0 + M.rowH / 2 + 0.5, b = prDeg(pr, pr.bid, k), a = prDeg(pr, pr.ask, k), ust2 = k > M.km || (k === M.km && a >= b), v = ust2 ? a : b, v2 = ust2 ? b : a, c = ust2 ? T.bear : T.bull, buyuk2 = v >= esik && v > 0;
      var len = v > 0 ? Math.max(1, Math.pow(Math.min(1, v / oz.enb), 0.75) * (barW - x0 + 30)) : 0;
      g.fillStyle = rgba(c, buyuk2 ? 0.85 : T.acik ? 0.34 : 0.4); if (len) g.fillRect(x0, y0 + 2, Math.min(len, xd - x0 - 4), M.rowH - 4);
      if (v2 > 0) { g.fillStyle = rgba(ust2 ? T.bull : T.bear, 0.5); g.fillRect(x0, y0 + M.rowH - 3, Math.min(Math.max(1, Math.pow(v2 / oz.enb, 0.75) * (barW - x0)), xd - x0 - 4), 2); }
      if (buyuk2) { g.fillStyle = rgba(T.amber, T.acik ? 0.16 : 0.12); g.fillRect(xd, y0, w - xd, M.rowH); }
      if (fk === k) { g.fillStyle = notr(0.1); g.fillRect(0, y0, w, M.rowH); }
      if (sk === k) { g.fillStyle = rgba(T.vurgu, T.acik ? 0.13 : 0.17); g.fillRect(0, y0, w, M.rowH); g.fillStyle = T.vurgu; g.fillRect(0, y0, 2, M.rowH); skY = y0; }
      if (dur.v && v > oz.med * 0.5) { var dv = dur.v[r]; g.fillStyle = dv >= 0.6 ? T.mint : dv >= 0.25 ? T.amber : notr(0.3); g.fillRect(1, y0 + 2, 3, M.rowH - 4); }
      var yuv = k % 5 === 0;
      g.font = (yuv || buyuk2 ? '700 ' : '400 ') + SA.f + 'px ' + T.mono; yaz2(g, (k * M.step).toFixed(M.dec), x0 - 6, yc, buyuk2 ? T.amber : yuv ? T.text : T.ikincil, 'right');
      g.font = (buyuk2 ? '700 ' : '400 ') + SA.f + 'px ' + T.mono;
      if (v > 0) yaz2(g, mik(v, (k + 0.5) * M.step), xd + bwd + bw1 - 5, yc, buyuk2 ? T.amber : T.text, 'right');
      if (bw2) { var tp = ust2 ? topA[r] : topB[r]; if (tp > 0) { g.font = '400 ' + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, mik(tp, (k + 0.5) * M.step), w - 5, yc, T.soluk, 'right'); } }
      if (bwd && ce.hazir) { var dl = ust2 ? ce.a[r] : ce.b[r]; if (Math.abs(dl) >= Math.max(1000, oz.med * 0.08)) { g.font = '400 ' + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, artili(dl, (k + 0.5) * M.step), xd + bwd - 5, yc, dl > 0 ? T.mavi : T.turuncu, 'right'); } }
      if (buyuk2) { var ki = ust2 ? pr.askK[k - pr.k0] : pr.bidK[k - pr.k0]; if (ki >= 0 && len > 20) { g.font = '700 8.5px ' + T.mono; yaz2(g, feeds[FEED_SIRA[ki]].kisa, x0 + 4, yc, T.ters); } }
    }
    g.restore();
    g.fillStyle = T.cizgi2; g.fillRect(xd - 1, ustB, 1, M.R * M.rowH);
    fiyatCizgi(g, M, w, mid, 0, x0);
    kapsamTara(g, M, pr, x0, xd - x0);
    if (bwd && !ce.hazir) { g.font = '500 9px ' + T.font; yaz2(g, ui.psSn + 'sn…', xd + bwd - 5, ustB + 8, T.soluk, 'right'); }
    altBilgi(g, w, h, M, pr, icerde ? 'Σ alış ' + usd(topB[0]) + ' · satış ' + usd(topA[M.R - 1]) : '');
    kartYaz(B, skY !== null ? satirIp(B, M, pr, mid, sk, ipSatirCe(ce, sk - M.altK) + (dur.v ? durusYazi(dur.v[sk - M.altK], dur.dk) : '')) : null, skY, M.rowH);
    if (B.fare) {
      if (fk !== null) ipGizle();
      else if (B.fare.y < ustB) ipGoster(B.fare.y < ustB - 16 ? '<div class="bs">Alıcı payı</div>Fiyatın ±%0,5 / ±%1 / ±%2 çevresinde bekleyen toplam alış ve satış emri. Yüzde = alışın payı.' : defterKolIp(B.fare.x, x0, xd, bwd, bw1), B.fare.cx, B.fare.cy);
      else ipGizle();
    }
  }
  function ipSatirCe(ce, r) { if (!ce.hazir || r < 0 || r >= ce.R) return ''; var d = Math.abs(ce.b[r]) > Math.abs(ce.a[r]) ? ce.b[r] : ce.a[r]; return Math.abs(d) < 1000 ? '' : '<div class="cz"></div>' + ipSatir(d > 0 ? 'Eklenen emir (' + ui.psSn + ' sn)' : 'Çekilen emir (' + ui.psSn + ' sn)', '<b style="color:' + (d > 0 ? 'var(--l-mv)' : 'var(--l-a)') + '">' + (d > 0 ? '+' : '') + usd(d) + '</b>'); }
  function defterKolIp(x, x0, xd, bwd, bw1) {
    if (x < x0) return '<div class="bs">Fiyat</div>Soldaki ince şerit = duruş: yeşil emir son 15 dakikanın çoğunda bekledi, sarı zaman zaman, gri yeni ya da oynak.';
    if (x < xd) return '<div class="bs">Birikimli derinlik</div>Açık renkli basamak = fiyattan o satıra kadar toplam bekleyen emir. Koyu çubuk = o satırdaki emir. Sarı = büyük emir; harf en büyük payın borsası.';
    if (x < xd + bwd) return '<div class="bs">Ç/E · çekilen / eklenen</div>Son ' + ui.psSn + ' saniyede o satıra eklenen (mavi +) ya da geri çekilen (turuncu −) emir. Gerçekleşen işlemler düşülür.';
    return x < xd + bwd + bw1 ? '<div class="bs">Boyut</div>O satırda bekleyen emir.' : '<div class="bs">Toplam</div>Fiyattan o satıra kadar birikmiş emir: piyasa emriyle fiyatı oraya götürmek için gereken miktar.';
  }
  function kapsamTara(g, M, pr, x, w) {
    var lo = Infinity, hi = -Infinity; pr.kapsam.forEach(function (z) { if (z.lo < lo) lo = z.lo; if (z.hi > hi) hi = z.hi; });
    var yA = M.ust, yU = M.ust + M.R * M.rowH;
    if (isFinite(hi) && M.y(hi) > yA) tara(g, x, yA, w, Math.min(yU, M.y(hi)) - yA);
    if (isFinite(lo) && M.y(lo) < yU) tara(g, x, Math.max(yA, M.y(lo)), w, yU - Math.max(yA, M.y(lo)));
  }
  function altBilgi(g, w, h, M, pr, ek) {
    g.fillStyle = T.panel; g.fillRect(0, h - 16, w, 16); g.fillStyle = T.cizgi2; g.fillRect(0, h - 17, w, 1);
    g.font = '600 9px ' + T.mono;
    var kisa = adimYazi(Math.round(M.step / SEM.birim)) + '$/satır', uzun = kisa + ' · ' + (M.R * M.step).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + '$ aralık', ekW = ek ? g.measureText(ek).width + 14 : 0;
    var sol = g.measureText(uzun).width + 10 + ekW <= w ? uzun : kisa;
    yaz2(g, sol, 8, h - 8, T.soluk);
    if (ek && g.measureText(sol).width + 10 + ekW <= w) yaz2(g, ek, w - 6, h - 8, T.ikincil, 'right');
  }

  /* ---------- DOM: Δ · HACİM · seviye · ALIŞ · Ç/E · FİYAT · Ç/E · SATIŞ · SATIM · ALIM ---------- */
  var DOM_KOL = [
    { id: 'delta', ad: 'Δ', o: 0.9, m: 35, g: 'delta', ip: 'Δ · alıcı − satıcı', me: 'O fiyatta gerçekleşen piyasa alımı eksi piyasa satımı (seçili dönemde). Artı = alıcı baskın.' },
    { id: 'hacim', ad: 'HACİM', o: 1.2, m: 42, g: 'hacim', ip: 'Hacim', me: 'O fiyatta gerçekleşen toplam işlem. Çubuğun rengi alım / satım payı. En yüksek satır POC.' },
    { id: 'etk', ad: '', o: 0, m: 30, g: 'etk', ip: 'Seviyeler', me: 'POC = günün en çok işlem gören fiyatı · VAH / VAL = hacmin %70\'inin geçtiği aralığın üstü / altı · VWAP = hacim ağırlıklı ortalama · ö = önceki gün · TEPE / DİP = günün ucu.' },
    { id: 'alis', ad: 'ALIŞ', o: 1.2, m: 40, ip: 'Bekleyen alış', me: 'O satırda bekleyen limit alış emirleri (seçili borsaların toplamı). Koyu = büyük emir.' },
    { id: 'cea', ad: 'Ç/E', o: 0.9, m: 35, g: 'ce', ip: 'Ç/E · alış tarafı', me: 'Mavi + = alışa yeni emir eklendi. Turuncu − = alış emri geri çekildi. Gerçekleşen işlemler düşülür.' },
    { id: 'fiyat', ad: 'FİYAT', o: 0.5, m: 52, ip: 'Fiyat', me: 'Satırın alt fiyatı. Soldaki ince şerit = duruş (yeşil: 15 dakikadır bekleyen emir).' },
    { id: 'ces', ad: 'Ç/E', o: 0.9, m: 35, g: 'ce', ip: 'Ç/E · satış tarafı', me: 'Mavi + = satışa yeni emir eklendi. Turuncu − = satış emri geri çekildi.' },
    { id: 'satis', ad: 'SATIŞ', o: 1.2, m: 40, ip: 'Bekleyen satış', me: 'O satırda bekleyen limit satış emirleri.' },
    { id: 'satim', ad: 'SATIM', o: 0.9, m: 35, g: 'iz', ip: 'Son piyasa satımları', me: 'Son dakikada bu fiyattan piyasa emriyle SATILAN miktar (pencere ayarlardan).' },
    { id: 'alim', ad: 'ALIM', o: 0.9, m: 35, g: 'iz', ip: 'Son piyasa alımları', me: 'Son dakikada bu fiyattan piyasa emriyle ALINAN miktar.' }
  ];
  function domKolonlar(w) {
    var L = DOM_KOL.filter(function (k) { return !k.g || ui.kol[k.g] !== false; });
    ['etk', 'delta', 'iz', 'hacim', 'ce'].forEach(function (g) { var t = L.reduce(function (s, k) { return s + k.m; }, 0); if (t > w) L = L.filter(function (k) { return k.g !== g; }); });
    var tm = 0, to = 0, x = 0; L.forEach(function (k) { tm += k.m; to += k.o; });
    var ek = Math.max(0, w - tm);
    return L.map(function (k) { var kw = k.m + (to > 0 ? ek * k.o / to : 0), r = { id: k.id, ad: k.ad, x: x, w: kw, ip: k.ip, me: k.me }; x += kw; return r; });
  }
  function seviyeler() {
    var L = [], P = gun.profil, O = gun.once;
    if (P) L.push(['POC', P.poc, T.amber], ['VAH', P.vah, T.mavi], ['VAL', P.val, T.mavi], ['VWAP', P.vwap, T.violet], ['TEPE', P.hi, T.ikincil], ['DİP', P.lo, T.ikincil]);
    if (O) L.push(['öPOC', O.poc, T.soluk], ['öVAH', O.vah, T.soluk], ['öVAL', O.val, T.soluk]);
    return L;
  }
  function domHacim(B, M) {
    if (B.hcT && simdi() - B.hcT < 500 && B.hc && B.hc.altK === M.altK && B.hc.step === M.step && B.hc.R === M.R && B.hc.d === ui.donem) return B.hc;
    var o, kat = grupK('dom');
    if (ui.donem === 'gun') {
      o = { al: new Float64Array(M.R), sat: new Float64Array(M.R) };
      if (gun.profil) gun.profil.kova.forEach(function (d, kv) { var r = Math.floor(kv / kat) - M.altK; if (r >= 0 && r < M.R) { o.al[r] += d[0]; o.sat[r] += d[1]; } });
    } else { var dk = ui.donem === 'canli' ? 100000 : +ui.donem; o = hacimTopla(hacDk, Math.floor(simdi() / 60000) - dk + 1, M.altK, M.R, kat, borsaAcik); }
    o.altK = M.altK; o.step = M.step; o.R = M.R; o.d = ui.donem;
    B.hc = o; B.hcT = simdi();
    return o;
  }
  function cizDom(B, g, w, h, mid) {
    var SA = SATIR[ui.yogun] || SATIR.normal, ustB = 18, altB = 33, M = merdiven(B, h, ustB, altB, mid, SA.h), pr = profilAl(B, M), ce = ceHesap(B, M, pr), hc = domHacim(B, M), dur = ui.kol.durus === false ? { v: null } : durusHesap(B, M);
    var iz = hacimTopla(hacSn, Math.floor(simdi() / 1000) - (ui.izSn || 60), M.altK, M.R, grupK('dom'), borsaAcik), kol = domKolonlar(w), KX = {}; kol.forEach(function (c) { KX[c.id] = c; });
    var i, k, r, tum = [], hcEn = 1, dEn = 1, ceEn = 1, izEn = 1, tB = 0, tA = 0, tD = 0, tH = 0, tS = 0, tAl = 0, tCa = 0, tCs = 0;
    for (r = 0; r < M.R; r++) {
      k = M.altK + r; var bb = prDeg(pr, pr.bid, k), aa = prDeg(pr, pr.ask, k); if (bb > 0) tum.push(bb); if (aa > 0) tum.push(aa); tB += bb; tA += aa;
      var hv = hc.al[r] + hc.sat[r], dv0 = hc.al[r] - hc.sat[r]; hcEn = Math.max(hcEn, hv); dEn = Math.max(dEn, Math.abs(dv0)); tH += hv; tD += dv0;
      ceEn = Math.max(ceEn, Math.abs(ce.b[r]), Math.abs(ce.a[r])); izEn = Math.max(izEn, iz.al[r], iz.sat[r]); tS += iz.sat[r]; tAl += iz.al[r]; tCa += ce.b[r]; tCs += ce.a[r];
    }
    var oz = ozetDegerler(tum), esik = buyukEsik(oz), sv = {}, fk = B.fare ? M.satir(B.fare.y) : null, su = perf(), sk = B.sec == null ? null : B.sec, skY = null; B.sonM = M; B.sonUst = ustB;
    seviyeler().forEach(function (s) { var kk = Math.floor(s[1] / M.step + 1e-7); if (!sv[kk]) sv[kk] = s; });
    var pocK = gun.profil ? Math.floor(gun.profil.poc / M.step + 1e-7) : null, vahK = gun.profil ? gun.profil.vah / M.step : 0, valK = gun.profil ? gun.profil.val / M.step : 0;
    // başlık
    g.fillStyle = T.panel; g.fillRect(0, 0, w, ustB); g.fillStyle = T.cizgi2; g.fillRect(0, ustB - 1, w, 1);
    g.font = '700 9px ' + T.font;
    kol.forEach(function (c) { var sag = c.id === 'alis' || c.id === 'cea' || c.id === 'delta' || c.id === 'hacim'; if (c.id === 'fiyat') yaz2(g, c.ad, c.x + c.w / 2, ustB / 2, T.ikincil, 'center'); else if (sag) yaz2(g, c.ad, c.x + c.w - 4, ustB / 2, T.soluk, 'right'); else yaz2(g, c.ad, c.x + 4, ustB / 2, T.soluk); });
    g.save(); g.beginPath(); g.rect(0, ustB, w, M.R * M.rowH); g.clip();
    // fiyat kolonu zemini
    g.fillStyle = T.panel; g.fillRect(KX.fiyat.x, ustB, KX.fiyat.w, M.R * M.rowH);
    if (KX.hacim && gun.profil && ui.donem === 'gun') { var yv1 = clamp(M.y(gun.profil.vah), ustB, ustB + M.R * M.rowH), yv2 = clamp(M.y(gun.profil.val), ustB, ustB + M.R * M.rowH); g.fillStyle = rgba(T.mavi, 0.05); g.fillRect(KX.hacim.x, yv1, KX.hacim.w, yv2 - yv1); }
    for (i = 0; i < M.R; i++) {
      k = M.ustK - i; r = k - M.altK;
      var y0 = ustB + i * M.rowH, yc = y0 + M.rowH / 2 + 0.5, pm = (k + 0.5) * M.step, b = prDeg(pr, pr.bid, k), a = prDeg(pr, pr.ask, k), yuv = k % 5 === 0, poc = k === pocK;
      if (yuv) { g.fillStyle = T.cizgi2; g.fillRect(0, y0 + M.rowH - 0.5, w, 0.5); }
      if (fk === k) { g.fillStyle = notr(0.1); g.fillRect(0, y0, w, M.rowH); }
      if (sk === k) { g.fillStyle = rgba(T.vurgu, T.acik ? 0.13 : 0.17); g.fillRect(0, y0, w, M.rowH); g.fillStyle = T.vurgu; g.fillRect(0, y0, 2, M.rowH); skY = y0; }
      var c = KX.delta, v;
      if (c) { v = hc.al[r] - hc.sat[r]; if (Math.abs(v) > 0) { g.fillStyle = rgba(v > 0 ? T.bull : T.bear, 0.06 + 0.3 * Math.abs(v) / dEn); g.fillRect(c.x + 1, y0 + 1, c.w - 2, M.rowH - 2); g.font = '400 ' + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, mik(v, pm), c.x + c.w - 4, yc, v > 0 ? T.bull : T.bear, 'right'); } }
      c = KX.hacim;
      if (c) {
        v = hc.al[r] + hc.sat[r];
        if (v > 0) { var L = Math.max(1, (v / hcEn) * (c.w - 2)), La = L * hc.al[r] / v; g.fillStyle = rgba(T.bull, poc ? 0.75 : 0.4); g.fillRect(c.x + 1, y0 + 1, La, M.rowH - 2); g.fillStyle = rgba(T.bear, poc ? 0.75 : 0.4); g.fillRect(c.x + 1 + La, y0 + 1, L - La, M.rowH - 2); g.font = (poc ? '700 ' : '400 ') + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, mik(v, pm), c.x + c.w - 4, yc, T.text, 'right'); }
      }
      c = KX.etk;
      if (c && sv[k]) { g.font = '800 ' + (sv[k][0].length > 3 ? 8 : 8.5) + 'px ' + T.font; yaz2(g, sv[k][0], c.x + c.w / 2, yc, sv[k][2], 'center'); }
      else if (!c && sv[k] && KX.fiyat) { g.fillStyle = sv[k][2]; g.fillRect(KX.fiyat.x + KX.fiyat.w - 3, y0 + 2, 2, M.rowH - 4); }
      [['alis', b, T.bull, true], ['satis', a, T.bear, false]].forEach(function (z) {
        var cc = KX[z[0]]; if (!cc || !(z[1] > 0)) return;
        var buy = z[1] >= esik, len = Math.max(1, Math.pow(Math.min(1, z[1] / Math.max(1, oz.p98)), 0.75) * (cc.w - 2));
        g.fillStyle = rgba(z[2], buy ? 0.82 : T.acik ? 0.26 : 0.3); g.fillRect(z[3] ? cc.x + cc.w - 1 - len : cc.x + 1, y0 + 1, len, M.rowH - 2);
        if (buy) { g.fillStyle = T.amber; g.fillRect(z[3] ? cc.x + cc.w - 2 : cc.x, y0 + 1, 2, M.rowH - 2); }
        g.font = (buy ? '700 ' : '400 ') + SA.f + 'px ' + T.mono; yaz2(g, mik(z[1], pm), z[3] ? cc.x + cc.w - 5 : cc.x + 5, yc, buy && len > cc.w * 0.6 ? T.ters : T.text, z[3] ? 'right' : 'left');
      });
      if (ce.hazir) [['cea', ce.b[r], true, k <= M.km], ['ces', ce.a[r], false, k >= M.km]].forEach(function (z) {
        var cc = KX[z[0]]; if (!cc || !z[3] || Math.abs(z[1]) < Math.max(1000, oz.med * 0.06)) return;
        var u = Math.abs(z[1]) / ceEn; if (u > 0.12) { g.fillStyle = rgba(z[1] > 0 ? T.mavi : T.turuncu, 0.08 + 0.42 * u); g.fillRect(cc.x + 1, y0 + 1, cc.w - 2, M.rowH - 2); }
        g.font = '400 ' + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, mik(z[1], pm), z[2] ? cc.x + cc.w - 4 : cc.x + 4, yc, u > 0.6 ? T.text : z[1] > 0 ? T.mavi : T.turuncu, z[2] ? 'right' : 'left');
      });
      c = KX.fiyat;
      g.font = (yuv ? '700 ' : '400 ') + SA.f + 'px ' + T.mono; yaz2(g, (k * M.step).toFixed(M.dec), c.x + c.w / 2, yc, poc ? T.amber : yuv ? T.text : k > M.km ? rgba(T.bear, 0.9) : rgba(T.bull, 0.9), 'center');
      if (dur.v && Math.max(a, b) > oz.med * 0.5) { var dv = dur.v[r]; g.fillStyle = dv >= 0.6 ? T.mint : dv >= 0.25 ? T.amber : notr(0.3); g.fillRect(c.x + 1, y0 + 2, 3, M.rowH - 4); }
      [['satim', iz.sat[r], T.bear, 1], ['alim', iz.al[r], T.bull, 0]].forEach(function (z) {
        var cc = KX[z[0]]; if (!cc || !(z[1] > 0)) return;
        var yas = 1e9; for (var q = 0; q < grupK('dom'); q++) { var tt = sonIslem.get((k * grupK('dom') + q) * 2 + z[3]); if (tt !== undefined) yas = Math.min(yas, su - tt); }
        var yeni = yas < 900 ? 1 - yas / 900 : 0;
        g.fillStyle = rgba(z[2], Math.min(0.9, 0.1 + 0.38 * Math.sqrt(z[1] / izEn) + 0.35 * yeni)); g.fillRect(cc.x + 1, y0 + 1, cc.w - 2, M.rowH - 2);
        g.font = (yeni > 0.2 ? '700 ' : '400 ') + (SA.f - 0.5) + 'px ' + T.mono; yaz2(g, mik(z[1], pm), cc.x + 4, yc, T.text);
      });
    }
    g.restore();
    g.fillStyle = T.cizgi2; kol.forEach(function (cc, ii) { if (ii) g.fillRect(Math.round(cc.x) - 0.5, 0, 1, ustB + M.R * M.rowH + 16); });
    fiyatCizgi(g, M, w, mid, KX.fiyat.x, KX.fiyat.w);
    kapsamTara(g, M, pr, KX.alis.x, KX.satis.x + KX.satis.w - KX.alis.x);
    // toplam satırı
    var yT = h - 33; g.fillStyle = T.panel2; g.fillRect(0, yT, w, 16); g.font = '700 9.5px ' + T.mono;
    var tSat = { delta: [tD, tD >= 0 ? T.bull : T.bear], hacim: [tH, T.text], alis: [tB, T.bull], cea: [ce.hazir ? tCa : 0, tCa >= 0 ? T.mavi : T.turuncu], ces: [ce.hazir ? tCs : 0, tCs >= 0 ? T.mavi : T.turuncu], satis: [tA, T.bear], satim: [tS, T.bear], alim: [tAl, T.bull] };
    kol.forEach(function (cc) { var z = tSat[cc.id]; if (cc.id === 'fiyat') { yaz2(g, 'TOPLAM', cc.x + cc.w / 2, yT + 8, T.soluk, 'center'); return; } if (!z) return; var sol = cc.id === 'ces' || cc.id === 'satis' || cc.id === 'satim' || cc.id === 'alim'; yaz2(g, mik(z[0], mid), sol ? cc.x + 4 : cc.x + cc.w - 4, yT + 8, z[1], sol ? 'left' : 'right'); });
    var dkB = hacIlk ? Math.floor((simdi() - hacIlk) / 60000) : 0, ek = ui.donem === 'gun' ? (gun.profil ? 'hacim: gün · Binance' : gun.hata ? 'gün verisi yok' : 'gün verisi geliyor…') : 'hacim: ' + Math.min(dkB, ui.donem === 'canli' ? dkB : +ui.donem) + ' dk birikti';
    altBilgi(g, w, h, M, pr, ek);
    if (skY !== null) {
        var fr = sk - M.altK, e2 = ''; if (hc.al[fr] + hc.sat[fr] > 0) e2 += '<div class="cz"></div>' + ipSatir('Alınan / satılan', '<b style="color:var(--l-b)">' + usd(hc.al[fr]) + '</b> / <b style="color:var(--l-r)">' + usd(hc.sat[fr]) + '</b>') + ipSatir('Δ', artili(hc.al[fr] - hc.sat[fr], mid));
        if (iz.al[fr] + iz.sat[fr] > 0) e2 += ipSatir('Son ' + (ui.izSn >= 60 ? ui.izSn / 60 + ' dk' : ui.izSn + ' sn'), usd(iz.al[fr]) + ' al · ' + usd(iz.sat[fr]) + ' sat');
        if (sv[sk]) e2 += ipSatir('Seviye', sv[sk][0] + ' ' + fmtPx(sv[sk][1]));
        kartYaz(B, satirIp(B, M, pr, mid, sk, e2 + ipSatirCe(ce, fr) + (dur.v ? durusYazi(dur.v[fr], dur.dk) : '')), skY, M.rowH);
    } else kartYaz(B, null);
    if (B.fare) {
      if (fk !== null) ipGizle();
      else if (B.fare.y < ustB) { var hk = kol.find(function (cc) { return B.fare.x >= cc.x && B.fare.x < cc.x + cc.w; }); if (hk) ipGoster('<div class="bs">' + kac(hk.ip) + '</div>' + kac(hk.me), B.fare.cx, B.fare.cy); }
      else ipGizle();
    }
  }

  /* ---------- ISI HARİTASI: zaman × fiyat ---------- */
  function cizIsi(B, g, w, h, mid) {
    var ustB = 20, altB = 18, pw = 54, dw = w >= 260 ? Math.min(90, Math.round(w * 0.17)) : 0, hw = w - pw - dw, rowH = 10, M = merdiven(B, h, ustB, altB, mid, rowH), pr = profilAl(B, M), pH = M.R * rowH;
    var kol = clamp((+ui.isiDk || 30) * 6, 30, ISI_KOL);
    g.fillStyle = T.acik ? '#F3F6FB' : '#060912'; g.fillRect(0, ustB, hw, pH);
    if (isi && isi.sonKol >= 0) {
      var an = [M.altK, M.step, M.R, kol, isi.sonKol, isi.kol0, isi.taban, ui.isiKon, T.mod, ui.palet].join(':');
      if (B.isiAn !== an || simdi() - (B.isiT || 0) > 2500) { isiResim(B, M, kol); B.isiAn = an; B.isiT = simdi(); }
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(isiKanvas, 0, ustB, hw, pH);
      g.save(); g.beginPath(); g.rect(0, ustB, hw, pH); g.clip();
      var ilk = isi.sonKol - kol + 1, tBas = ilk * ISI_SN * 1000, xT = function (t) { return ((t - tBas) / (kol * ISI_SN * 1000)) * hw; };
      // POC / VWAP / VAH / VAL
      seviyeler().slice(0, 4).forEach(function (s) { var yy = M.y(s[1]); if (yy < ustB || yy > ustB + pH) return; g.strokeStyle = rgba(s[2].charAt(0) === '#' ? s[2] : T.amber, 0.5); g.setLineDash([2, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(0, yy); g.lineTo(hw, yy); g.stroke(); g.setLineDash([]); g.font = '700 8.5px ' + T.font; yaz2(g, s[0], 4, yy - 6, s[2]); });
      g.strokeStyle = T.acik ? '#10192B' : '#FFFFFF'; g.lineWidth = 1.4; g.beginPath(); var bas = true;
      for (var c = 0; c < kol; c++) { var kk = ilk + c; if (kk < isi.kol0) continue; var om = isi.orta[((kk % ISI_KOL) + ISI_KOL) % ISI_KOL]; if (!(om > 0)) continue; var xx = (c + 0.5) * hw / kol, yy2 = M.y(om); if (bas) { g.moveTo(xx, yy2); bas = false; } else g.lineTo(xx, yy2); }
      g.stroke();
      if (ui.balon) buyuk.forEach(function (b) { if (b.t < tBas) return; var r2 = clamp(Math.sqrt(b.usd / (1e6 * Math.max(0.05, SEM.olcek))) * 3, 1.6, 9); g.fillStyle = rgba(b.side > 0 ? T.bull : T.bear, 0.75); g.strokeStyle = zem(0.9); g.lineWidth = 1; g.beginPath(); g.arc(xT(b.t), M.y(b.px), r2, 0, Math.PI * 2); g.fill(); g.stroke(); });
      g.restore();
      // zaman ekseni
      g.font = '600 9px ' + T.mono; var adet = hw > 300 ? 5 : 4;
      for (var q = 0; q < adet; q++) { var tx = tBas + (kol * ISI_SN * 1000) * q / (adet - 1), dx = hw * q / (adet - 1); yaz2(g, q === adet - 1 ? 'şimdi' : saat(tx).slice(0, 5), q === 0 ? 3 : q === adet - 1 ? hw - 3 : dx, h - 8, T.soluk, q === 0 ? 'left' : q === adet - 1 ? 'right' : 'center'); }
      var bir = Math.round((isi.sonKol - Math.max(isi.kol0, ilk) + 1) / 6);
      // üst: renk skalası
      g.font = '600 9px ' + T.mono; yaz2(g, bir < ui.isiDk ? bir + '/' + ui.isiDk + ' dk birikti' : 'son ' + ui.isiDk + ' dk', 6, 10, T.soluk);
      var lx = Math.max(110, hw - 130); for (var u = 0; u < 60; u++) { var li = Math.round(u / 59 * 255) * 4; g.fillStyle = 'rgba(' + ISI_LUT[li] + ',' + ISI_LUT[li + 1] + ',' + ISI_LUT[li + 2] + ',' + (ISI_LUT[li + 3] / 255).toFixed(2) + ')'; g.fillRect(lx + u, 6, 1.5, 8); }
      yaz2(g, '0', lx - 4, 10, T.soluk, 'right'); yaz2(g, usd(B.isiRef || 0) + '$', lx + 64, 10, T.soluk);
    } else { g.font = '600 11px ' + T.font; yaz2(g, 'ısı birikiyor… (ilk görüntü ~20 sn)', 12, ustB + 18, T.soluk); }
    // fiyat ekseni + anlık derinlik
    g.fillStyle = T.panel; g.fillRect(hw, ustB, pw, pH); g.fillStyle = T.cizgi; g.fillRect(hw, ustB, 1, pH); if (dw) g.fillRect(hw + pw, ustB, 1, pH);
    var tum = []; for (var k1 = M.altK; k1 <= M.ustK; k1++) tum.push(Math.max(prDeg(pr, pr.bid, k1), prDeg(pr, pr.ask, k1)));
    var oz = ozetDegerler(tum), esik = buyukEsik(oz), her = [1, 2, 5, 10, 20, 50].find(function (n) { return n * rowH >= 26; }) || 5, fk = B.fare ? M.satir(B.fare.y) : null, sk = B.sec == null ? null : B.sec; B.sonM = M; B.sonUst = ustB;
    for (var i = 0; i < M.R; i++) {
      var k = M.ustK - i, y0 = ustB + i * rowH, b = prDeg(pr, pr.bid, k), a = prDeg(pr, pr.ask, k), v = Math.max(a, b);
      if (k % her === 0) { g.font = '600 10px ' + T.mono; yaz2(g, (k * M.step).toFixed(M.dec), hw + pw - 5, y0 + rowH, T.ikincil, 'right'); }
      if (dw && v > 0) { var by = v >= esik; g.fillStyle = rgba(a > b ? T.bear : T.bull, by ? 0.9 : 0.4); g.fillRect(hw + pw + 1, y0 + 1, Math.max(1, Math.pow(Math.min(1, v / oz.p98), 0.75) * (dw - 3)), rowH - 2); }
    }
    if (dw) { g.font = '700 8.5px ' + T.mono; tum.map(function (v, ii) { return [v, M.altK + ii]; }).filter(function (x) { return x[0] >= esik; }).sort(function (x, y) { return y[0] - x[0]; }).slice(0, 6).forEach(function (x) { yaz2(g, usd(x[0]), w - 4, M.y((x[1] + 0.5) * M.step) + 0.5, T.text, 'right'); }); }
    fiyatCizgi(g, M, w, mid, hw, pw);
    g.fillStyle = T.cizgi2; g.fillRect(0, ustB - 1, w, 1); g.fillRect(0, ustB + pH, w, 1);
    if (B.fare && fk !== null) { var fx = B.fare.x, fy = B.fare.y; g.strokeStyle = notr(0.5); g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(0, fy); g.lineTo(w, fy); if (fx < hw) { g.moveTo(fx, ustB); g.lineTo(fx, ustB + pH); } g.stroke(); g.setLineDash([]); }
    var skY = sk !== null && sk <= M.ustK && sk > M.ustK - M.R ? ustB + (M.ustK - sk) * rowH : null;
    if (skY !== null) {
      g.fillStyle = rgba(T.vurgu, 0.18); g.fillRect(0, skY, w, rowH); g.fillStyle = T.vurgu; g.fillRect(0, skY, 2, rowH);
      var sx = B.secX, ek = ''; if (sx < hw && isi && B.isiVals && B.isiKol === kol) { var cF = clamp(Math.floor(sx / hw * kol), 0, kol - 1), rF = clamp(M.ustK - sk, 0, M.R - 1), dg = B.isiVals[rF * kol + cF]; ek = '<div class="cz"></div>' + ipSatir(saat((isi.sonKol - kol + 1 + cF) * ISI_SN * 1000) + ' anında bekleyen', dg > 0 ? usd(dg) : '—'); }
      kartYaz(B, satirIp(B, M, pr, mid, sk, ek), skY, rowH);
    } else kartYaz(B, null);
    if (B.fare) ipGizle();
  }
  function isiResim(B, M, kol) {
    var R = M.R, step = M.step, S = isi.satir, vals = new Float32Array(kol * R), tum = [];
    if (!isiKanvas) isiKanvas = document.createElement('canvas');
    if (isiKanvas.width !== kol || isiKanvas.height !== R) { isiKanvas.width = kol; isiKanvas.height = R; }
    var ic = isiKanvas.getContext('2d'), img = ic.createImageData(kol, R), d = img.data;
    for (var c = 0; c < kol; c++) {
      var k2 = isi.sonKol - kol + 1 + c; if (k2 < isi.kol0 || k2 > isi.sonKol) continue;
      var cc = ((k2 % ISI_KOL) + ISI_KOL) % ISI_KOL, n = isi.say[cc]; if (!n) continue;
      for (var i = 0; i < R; i++) {
        var alt = (M.ustK - i) * step, f0 = Math.floor((alt - isi.taban) / isi.kova + 1e-6), f1 = Math.max(f0, Math.ceil((alt + step - isi.taban) / isi.kova - 1e-6) - 1);
        if (f1 < 0 || f0 >= S) continue;
        var s = 0; for (var f = Math.max(0, f0); f <= Math.min(S - 1, f1); f++) s += isi.veri[cc * S + f];
        if (step < isi.kova) s *= step / isi.kova;
        s /= n; vals[i * kol + c] = s; if (s > 0) tum.push(s);
      }
    }
    tum.sort(function (a, b) { return a - b; });
    var ref = tum.length ? tum[Math.floor(tum.length * 0.985)] : 1, us = ui.isiKon || 0.55;
    for (var q = 0; q < vals.length; q++) { var v = vals[q]; if (!(v > 0)) { d[q * 4 + 3] = 0; continue; } var li = Math.round(Math.min(1, Math.pow(v / ref, us)) * 255) * 4; d[q * 4] = ISI_LUT[li]; d[q * 4 + 1] = ISI_LUT[li + 1]; d[q * 4 + 2] = ISI_LUT[li + 2]; d[q * 4 + 3] = ISI_LUT[li + 3]; }
    ic.putImageData(img, 0, 0);
    B.isiVals = vals; B.isiKol = kol; B.isiRef = ref;
  }

  /* ---------- İŞLEMLER: akış özeti + CVD + işlem bandı ---------- */
  function cizIslem(B, g, w, h, mid) {
    var y = 10;
    [1, 5, 15].forEach(function (dk) {
      var a = akisNet(dk), t = a.al + a.sat, or = t > 0 ? a.al / t : 0.5, net = a.al - a.sat, x1 = 40, bw = Math.max(40, w - 40 - 150);
      g.font = '600 9.5px ' + T.mono; yaz2(g, dk + ' dk', 8, y, T.soluk);
      g.fillStyle = rgba(T.bull, 0.75); g.fillRect(x1, y - 3, bw * or, 6); g.fillStyle = rgba(T.bear, 0.75); g.fillRect(x1 + bw * or, y - 3, bw * (1 - or), 6);
      yaz2(g, usd(a.al), w - 96, y, T.bull, 'right'); yaz2(g, usd(a.sat), w - 56, y, T.bear, 'right');
      g.font = '700 10px ' + T.mono; yaz2(g, (net >= 0 ? '+' : '') + usd(net), w - 6, y, net >= 0 ? T.bull : T.bear, 'right');
      y += 13;
    });
    // CVD (gün, Binance) + fiyat
    var ch = 44, cy = y - 2, cv = gun.cvd || [];
    g.fillStyle = T.panel; g.fillRect(0, cy, w, ch); g.fillStyle = T.cizgi2; g.fillRect(0, cy, w, 1); g.fillRect(0, cy + ch, w, 1);
    if (cv.length > 2) {
      var son = cv.slice(-240), mn = Infinity, mx = -Infinity, pn = Infinity, px = -Infinity;
      son.forEach(function (s) { mn = Math.min(mn, s.v); mx = Math.max(mx, s.v); pn = Math.min(pn, s.p); px = Math.max(px, s.p); });
      var X = function (i) { return (i / (son.length - 1)) * (w - 70) + 2; }, cizgi = function (al, lo, hi, renk, kal) { g.strokeStyle = renk; g.lineWidth = kal; g.beginPath(); son.forEach(function (s, i) { var yy = cy + ch - 5 - ((al(s) - lo) / Math.max(1e-9, hi - lo)) * (ch - 10); if (i) g.lineTo(X(i), yy); else g.moveTo(X(i), yy); }); g.stroke(); };
      cizgi(function (s) { return s.p; }, pn, px, notr(0.75), 1);
      var sonV = son[son.length - 1].v, cf = sonV - son[0].v; cizgi(function (s) { return s.v; }, mn, mx, cf >= 0 ? T.bull : T.bear, 1.5);
      g.font = '700 9px ' + T.font; yaz2(g, 'CVD', w - 6, cy + 11, T.soluk, 'right'); g.font = '700 10px ' + T.mono; yaz2(g, (sonV >= 0 ? '+' : '') + usd(sonV), w - 6, cy + 23, sonV >= 0 ? T.bull : T.bear, 'right'); g.font = '500 8.5px ' + T.font; yaz2(g, 'bugün · Binance', w - 6, cy + 35, T.soluk, 'right');
    } else { g.font = '500 10px ' + T.font; yaz2(g, gun.hata ? 'CVD verisi alınamadı' : 'CVD yükleniyor…', 10, cy + ch / 2, T.soluk); }
    // bant
    var by = cy + ch + 1, rowH = SATIR[ui.yogun] ? SATIR[ui.yogun].h + 1 : 17, f = SATIR[ui.yogun] ? SATIR[ui.yogun].f : 10.5;
    g.fillStyle = T.panel; g.fillRect(0, by, w, 16); g.font = '700 9px ' + T.font;
    var dar = w < 300, xF = dar ? Math.max(112, w * 0.46) : w * 0.44, xM = dar ? Math.max(xF + 58, w * 0.72) : w * 0.68;
    yaz2(g, 'SAAT', 8, by + 8, T.soluk); yaz2(g, 'FİYAT', xF, by + 8, T.soluk, 'right'); yaz2(g, 'BOYUT', xM, by + 8, T.soluk, 'right'); yaz2(g, 'BORSA', w - 8, by + 8, T.soluk, 'right');
    by += 17;
    var min = esikUsd(ui.bantMin || 10000), yon = ui.bantYon, L = [];
    var lk = yon === 'hepsi' || yon === 'lik' ? liks.filter(function (x) { return x.usd >= Math.min(min, esikUsd(10000)); }).map(function (x) { return { t: x.t, venue: 'LİKİDASYON', side: x.side, usd: x.usd, px: x.px, lik: true }; }) : [];
    if (yon !== 'lik') for (var i = bant.length - 1; i >= 0 && L.length < 400; i--) { var b = bant[i]; if (b.usd < min || (yon === 'al' && b.side < 0) || (yon === 'sat' && b.side > 0)) continue; var bf = BORSA_FEED[b.venue]; if (bf && !borsaAcik(bf)) continue; L.push(b); }
    L = L.concat(lk).sort(function (x, z) { return z.t - x.t; });
    var n = Math.floor((h - by - 2) / rowH), kay = clamp(B.kay || 0, 0, Math.max(0, L.length - n)); B.kay = kay;
    if (!L.length) { g.font = '500 10.5px ' + T.font; yaz2(g, yon === 'lik' ? 'Bu oturumda likidasyon görülmedi (OKX).' : usd(min) + '$ üstü işlem bekleniyor…', 10, by + 14, T.soluk); }
    var buyukE = esikUsd(500000);
    for (var q = 0; q < n && q + kay < L.length; q++) {
      var x = L[q + kay], yy = by + q * rowH, yc = yy + rowH / 2 + 0.5, c = x.side > 0 ? T.bull : T.bear, u = clamp(Math.sqrt(x.usd / (buyukE * 4)), 0, 1);
      g.fillStyle = rgba(x.lik ? T.amber : c, x.lik ? 0.2 : 0.04 + 0.34 * u); g.fillRect(0, yy, w, rowH - 1);
      g.fillStyle = x.lik ? T.amber : c; g.fillRect(0, yy, 2 + 2 * u, rowH - 1);
      g.font = '400 ' + (f - 0.5) + 'px ' + T.mono; yaz2(g, dar ? saat(x.t).slice(3) : saat(x.t), 8, yc, T.soluk);
      g.font = (x.usd >= buyukE ? '700 ' : '400 ') + f + 'px ' + T.mono; yaz2(g, fmtPx(x.px), xF, yc, c, 'right'); yaz2(g, (x.side > 0 ? '▲ ' : '▼ ') + mik(x.usd, x.px), xM, yc, x.usd >= buyukE ? T.text : T.ikincil, 'right');
      g.font = '400 ' + (f - 0.5) + 'px ' + T.font; yaz2(g, dar ? (x.lik ? 'LİK' : feeds[BORSA_FEED[x.venue]] ? feeds[BORSA_FEED[x.venue]].kisa : x.venue) : x.venue, w - 8, yc, x.lik ? T.amber : T.soluk, 'right');
    }
    if (B.fare && B.fare.y > cy && B.fare.y < cy + ch) ipGoster('<div class="bs">CVD · birikimli alım − satım</div>Bugün (00:00 UTC) Binance\'te piyasa emriyle alınan eksi satılan. Renkli çizgi CVD, gri çizgi fiyat (son 4 saat). Fiyat çıkarken CVD düşüyorsa yükseliş limit alıcıyla taşınıyordur.', B.fare.cx, B.fare.cy);
    else if (B.fare) ipGizle();
  }

  /* ---------- PİYASA: fonlama, baz, OI, 24 saat, seviyeler, kayma tablosu ---------- */
  function piyasaHtml(mid) {
    var P = piyasa, h = '', kart = function (a, d, k, c, ip) { return '<div title="' + kac(ip || '') + '"><div class="pa">' + a + '</div><div class="pd"' + (c ? ' style="color:' + c + '"' : '') + '>' + d + '</div><div class="pk">' + (k || '&nbsp;') + '</div></div>'; };
    var yon = function (v) { return v >= 0 ? 'var(--l-b)' : 'var(--l-r)'; }, yz = function (v, d) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d === undefined ? 2 : d) + '%'; };
    var kalan = function (t) { var s = Math.max(0, Math.round((t - simdi()) / 1000)); return Math.floor(s / 3600) + 's ' + ('0' + Math.floor(s % 3600 / 60)).slice(-2) + 'dk'; };
    h += '<div class="pz">';
    if (P.tk) { var dg = (P.tk.son / P.tk.ac - 1) * 100; h += kart('24 saat', yz(dg), 'hacim ' + usd(P.tk.hacim) + '$ · OKX', yon(dg)); }
    if (P.fonO) h += kart('Fonlama · OKX', yuzdeYaz(P.fonO.r * 100, 4), kalan(P.fonO.t) + ' kaldı · yılda ' + yuzdeYaz(P.fonO.r * 3 * 365 * 100, 1), yon(P.fonO.r), 'Artı: uzun (long) taraf kısa tarafa öder. Yıllık: 8 saatte bir varsayımıyla.');
    if (P.fonB) h += kart('Fonlama · Binance', yuzdeYaz(P.fonB.r * 100, 4), kalan(P.fonB.t) + ' kaldı', yon(P.fonB.r));
    if (P.fonB) { var bz = (P.fonB.isaret / P.fonB.endeks - 1) * 1e4; h += kart('Vadeli − spot (baz)', (bz >= 0 ? '+' : '') + bz.toFixed(1) + ' bp', 'işaret ' + fmtPx(P.fonB.isaret), yon(bz), 'Vadeli fiyat spot endeksin üstünde mi (artı) altında mı (eksi)?'); }
    var o15 = oiDegisim(900), o1 = oiDegisim(3600), o24 = oiDegisim(86000); if (o15 !== null) { var so = oiGecmis[oiGecmis.length - 1].oi; h += kart('Açık pozisyon · Binance', usd(so * (mid || 0)) + '$', '15dk ' + yz(o15) + ' · 1s ' + (o1 === null ? '-' : yz(o1)) + (o24 === null ? '' : ' · 24s ' + yz(o24, 1)), '', 'Artıyorsa yeni kaldıraçlı pozisyon giriyor, azalıyorsa kapanıyor.'); }
    if (P.kalabalik) h += kart('Uzun hesap payı', '%' + (P.kalabalik * 100).toFixed(1), P.buyukler ? 'büyüklerin pozisyonu %' + (P.buyukler * 100).toFixed(1) : '', '', 'Binance: hesapların yüzde kaçı uzun (long). Alttaki: en büyük hesapların pozisyon payı.');
    h += '</div>';
    if (P.tk && P.tk.hi > P.tk.lo) { var u = clamp((mid - P.tk.lo) / (P.tk.hi - P.tk.lo), 0, 1); h += '<h4>24 SAAT ARALIĞI</h4><div class="ara-cub" style="background:linear-gradient(90deg,color-mix(in srgb,var(--l-r) 55%,transparent),color-mix(in srgb,var(--l-b) 55%,transparent))"><i style="left:' + (u * 100).toFixed(1) + '%"></i></div><div style="display:flex;justify-content:space-between;font:600 10px ' + kac(T.mono).replace(/&quot;/g, "'") + '"><span>' + fmtPx(P.tk.lo) + '</span><span style="color:var(--l-t)">%' + Math.round(u * 100) + '</span><span>' + fmtPx(P.tk.hi) + '</span></div>'; }
    var sv = seviyeler(); if (sv.length && mid > 0) { h += '<h4>GÜN SEVİYELERİ (00:00 UTC · BINANCE)</h4><table class="kt"><tr><th>Seviye</th><th>Fiyat</th><th>Uzaklık</th></tr>' + sv.slice().sort(function (a, b) { return b[1] - a[1]; }).map(function (s) { var d = (s[1] / mid - 1) * 100; return '<tr><td>' + kac(s[0].replace('ö', 'önceki ')) + '</td><td>' + fmtPx(s[1]) + '</td><td style="color:' + yon(d) + '">' + yz(d) + '</td></tr>'; }).join('') + '</table>'; }
    h += mikroHtml(mid);
    var uc = +ui.ucret || 0, mk2 = function (o) { return !o ? '—' : o.yetersiz ? 'yetersiz' : o.bp.toFixed(2); };
    h += '<h4>PİYASA EMRİ MALİYETİ (bp, şu anki defter)</h4><table class="kt"><tr><th>Büyüklük</th><th>OKX al</th><th>OKX sat</th><th>Binance al</th><th>Gir+çık OKX</th></tr>' + [1000, 10000, 50000, 125000, 500000].map(function (m) {
      var a = kayma('okxF', m, true), s = kayma('okxF', m, false), b = kayma('binance', m, true), t = a && s && !a.yetersiz && !s.yetersiz ? a.bp + s.bp + 2 * uc : null;
      return '<tr><td>' + usd(m) + '$</td><td>' + mk2(a) + '</td><td>' + mk2(s) + '</td><td>' + mk2(b) + '</td><td style="color:var(--l-t)">' + (t === null ? '—' : t.toFixed(1) + ' bp · ' + (m * t / 1e4).toFixed(m < 10000 ? 2 : 0) + '$') + '</td></tr>';
    }).join('') + '</table><div class="ac">1 bp = %0,01. Kayma = orta fiyata göre ödenen fark. Gir+çık = iki kayma + iki kez ' + uc + ' bp ücret (Ayarlar\'dan değişir).</div>';
    return h;
  }
  function haberHtml() {
    haberler.slice(0, 12).forEach(function (x) { cevirSirali(x); });
    if (!haberler.length) return '<div class="ac">Haberler bekleniyor…</div>';
    return '<div class="hl">' + haberler.slice(0, 60).map(function (x) { return '<div class="h' + (ONEMLI.test(x.baslik) ? ' onm' : '') + '"><span class="hz">' + saat(x.t).slice(0, 5) + '</span><span class="hb">' + kac(x.tr || x.baslik) + '</span><span class="hk">' + kac(x.kaynak) + '</span></div>'; }).join('') + '</div>';
  }
  function bildirimHtml() {
    if (!anlatim.length) return '<div class="ac">Henüz bildirim yok. Yapı, bölge ve likidite bildirimleri, o indikatör grafikteyse gelir; büyük işlem, duvar ve likidasyon bildirimleri her zaman.</div>';
    return '<div class="hl">' + anlatim.slice().reverse().map(function (x) { return '<div class="h"><span class="hz">' + saat(x.t).slice(0, 5) + '</span><span class="hb" style="border-left:2px solid ' + kac(x.renk) + ';padding-left:7px">' + kac(x.metin) + '</span></div>'; }).join('') + '</div>';
  }
  /** Alt şerit: yalnız yeni önemli haber gelince açılır (22 sn), tıklanınca HABERLER bölümü açılır */
  function defterAltYenile() {
    if (!dAlt) return;
    var su = simdi();
    if (haberAktif && su > haberBitis) haberAktif = null;
    if (!haberAktif && haberKuyruk.length) { haberAktif = haberKuyruk.shift(); haberBitis = su + 22000; cevirSirali(haberAktif); dAltIcerik = ''; }
    if (!haberAktif) { if (dAlt.className !== 'dt-alt') { dAlt.className = 'dt-alt'; dAltIcerik = ''; } return; }
    var h = haberAktif, metin = h.tr || h.baslik, an = h.t + metin;
    if (dAltIcerik === an) return;
    dAltIcerik = an;
    dAlt.className = 'dt-alt var';
    dAlt.innerHTML = '<div class="hs"><span class="roz">HABER</span><span class="hm">' + kac(metin) + ' <span style="color:var(--l-s)">· ' + kac(h.kaynak) + '</span></span></div><div class="sr" style="--s:' + Math.max(1, (haberBitis - su) / 1000).toFixed(1) + 's"></div>';
  }
