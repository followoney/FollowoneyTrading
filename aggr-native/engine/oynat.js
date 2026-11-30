  /* =========================== GEÇMİŞİ OYNATMA (replay) =========================== */
  // Grafik seçilen ana kesilir: o andan sonrası gizlenir, canlı işlemler durur. Sonraki mumlar daha küçük dilimin mumlarından
  // (örn. 1 saatlikte 5 dakikalık) yapay işlemlere çevrilip aggr'ın kendi akışına verilir: grafik, göstergeler, trend çizgileri,
  // çizimler ve kâğıt işlemler canlıdaymış gibi çalışır. Göstergeler yalnız oynatma saatine kadar kapanmış mumları görür
  // (geleceğe bakmaz). Oynatma sırasında zaman dilimi değişebilir: günlükte kes, 5 dakikalığa in, oradan oynat.
  // Emir defteri, haberler ve alarmlar canlı veridir; oynatmada kullanılmaz.
  var rp = { gecmisSon: {}, hedefT: 0, degT: 0, on: false, sec: false, t0: 0, t: 0, pazar: '', oynuyor: false, hiz: 1, alt: [], altSon: 0, altYuk: false, biriken: 0, zam: 0, sonTik: 0, canliDerin: null, tf: 0, mesaj: '', el: null };
  var RP_HIZ = [0.5, 1, 2, 5, 10, 30, 100];
  function rpBazDilim(sn) { return sn < 60 ? sn : sn <= 900 ? 60 : sn <= 3600 ? 300 : sn <= 14400 ? 900 : sn <= 86400 ? 3600 : 14400; }
  function rpSaat() { return rp.on ? rp.t * 1000 : simdi(); }
  /** oynatmanın şimdiki fiyatı: son oynatılan işlem, yoksa grafikteki son mumun kapanışı (canlı fiyat değil) */
  function rpFiyat() { return rp.fiyat > 0 ? rp.fiyat : bars.length ? bars[bars.length - 1].c : NaN; }
  /** grafiğin GERÇEK zaman dilimi: motorun tf'si mum geldikçe güncellenir; dilim değişip mum gelmeyince eski kalırdı (5 dk donması) */
  function rpDilim() { return ch && +ch.timeframe > 0 ? +ch.timeframe : tf; }
  // Oynatmada grafiğin geçmiş isteği: oynatma saatinden sonrası verilmez (oluşan mum küçük dilimden kurulur). Pencere tamamen
  // gelecekteyse (zaman dilimi değişince aggr bugünü ister) pencere oynatma saatinde biter: boş cevap aggr'da "geçmiş bitti"
  // sayılıp grafik bir daha yüklenmezdi.
  function rpGecmis(pz, sn, bas, son) {
    var ufuk = zdTaban(sn, rp.t);
    if (son > ufuk) { if (bas >= ufuk) bas = ufuk - Math.max(300, Math.round((son - bas) / sn)) * sn; son = ufuk; }
    return gecmisYanit(pz, sn, bas, son).then(function (r) { rp.gecmisSon[sn] = perf(); return r; });
  }
  /** oynatırken zaman dilimi değişti: oynatma saati yeni dilimin mum başına çekilir, aradaki kısım küçük mumlarla hızla yeniden kurulur */
  function rpDilimDegisti(yeni) {
    var eski = rp.t; rp.t = zdTaban(yeni, rp.t); rp.tf = yeni; rp.alt = []; rp.altSon = 0; rp.biriken = 0; rp.base = 0; rp.degT = perf();
    rp.hedefT = eski > rp.t ? eski : 0;
  }
  function rpTarih(t) { var d = new Date(t * 1000), iki = function (x) { return (x < 10 ? '0' : '') + x; }; return iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes()); }
  /** oynatmada göstergelerin derin geçmişi: yalnız oynatma saatine kadar KAPANMIŞ mumlar */
  function rpDerin(sn) {
    var an = SEM.pazar + ':' + sn, e = derin[an];
    if (!e) e = derin[an] = { base: SEM.base, pazar: SEM.pazar, sn: sn, tum: [], l: [], hazir: false, tam: true, yuk: false, hata: '', ver: 0, kul: 0, sonT: 0, bitti: false };
    var su = simdi() / 1000;
    if (!e.yuk && (!e.hazir || (!e.bitti && e.sonT < rp.t + 300 * sn))) {
      e.yuk = true;
      var bas = e.hazir ? e.sonT + sn : rp.t0 - 3000 * sn, son = Math.min(zdTaban(sn, su), (e.hazir ? e.sonT : rp.t0) + 2000 * sn);
      mdAl(e.pazar, sn, bas, son, { oncelik: 1 }).then(function (l) {
        l = l.filter(function (x) { return x.t >= bas && x.t + sn <= su; });
        if (!e.hazir) e.tum = l; else e.tum = e.tum.concat(l.filter(function (x) { return x.t > e.sonT; }));
        e.sonT = e.tum.length ? e.tum[e.tum.length - 1].t : e.sonT; e.hazir = true; e.hata = ''; if (son >= zdTaban(sn, su) - sn) e.bitti = true;
      }, function (x) { e.hata = String(x && x.message || x); e.hazir = true; }).then(function () { e.yuk = false; istek(true); });
    }
    if (e.hazir) { var lo = 0, hi = e.tum.length; while (lo < hi) { var m = (lo + hi) >> 1; if (e.tum[m].t + sn <= rp.t) lo = m + 1; else hi = m; } if (e.l.length !== lo) { e.l = e.tum.slice(0, lo); e.ver++; } }
    return e;
  }
  /** grafiği oynatma saatine göre yeniden yükle (aggr kendi geçmiş isteğini yapar; araya giren yanıt saati aşmaz) */
  function rpGrafikYukle() {
    if (!ch || typeof ch.clear !== 'function') return;
    var d = rpDilim();
    try { ch.clear(); ch.fetch({ from: rp.t - 600 * d, to: rp.t - 1 }); } catch (e) { hataYaz('oynatma yükleme', e); }
    rp.tf = d; rp.alt = []; rp.altSon = 0; rp.biriken = 0; rp.hedefT = 0; rp.fiyat = 0;
  }
  function rpBasla(t0) {
    if (!ch) return;
    var yeni = !rp.on;
    var d0 = rpDilim(); t0 = zdTaban(d0, Math.min(t0, simdi() / 1000 - d0));
    if (yeni) { rp.canliDerin = derin; derin = {}; gecmisKur(); kgH(); ui.kagit.canliHesap = ui.kagit.hesap; if (!kg.hesaplar.rp) kg.hesaplar.rp = kgYeniHesap('Oynatma hesabı', 10000); ui.kagit.hesap = 'rp'; kgSonT = {}; kgKaydet(); uiKaydet(); } // oynatma ayrı kâğıt hesapta: canlı pozisyonlar geçmiş fiyatla değerlendirilmez
    else derin = {};
    rp.basT = simdi(); rp.gecmisSon = {}; rp.on = true; rp.sec = false; rp.t0 = rp.t = t0; rp.pazar = SEM.pazar; rp.oynuyor = false; rp.mesaj = '';
    gecmisBildir(SEM.pazar, d0);
    rpGrafikYukle();
    if (!rp.zam) rp.zam = setInterval(rpTik, 60);
    kartlariKapat(); rpCubuk(); istek(true);
  }
  function rpBitir() {
    if (!rp.on && !rp.sec) return;
    var acikti = rp.on;
    if (acikti) rp.cikis = simdi(); rp.on = false; rp.sec = false; rp.oynuyor = false; clearInterval(rp.zam); rp.zam = 0; rp.alt = [];
    if (acikti) { if (ui.kagit.hesap === 'rp') { ui.kagit.hesap = ui.kagit.canliHesap && kg.hesaplar[ui.kagit.canliHesap] ? ui.kagit.canliHesap : Object.keys(kg.hesaplar).filter(function (k) { return k !== 'rp'; })[0] || 'rp'; kgSonT = {}; uiKaydet(); kgPanelYenile(true); } derin = rp.canliDerin || {}; rp.canliDerin = null; try { ch.clear(); ch.fetch(); } catch (e) { hataYaz('oynatma bitiş', e); } }
    rpSecimKaldir(); rpCubuk(); istek(true);
  }
  /** küçük dilim mumları: oynatma saatinden ileriye, gerektikçe yüklenir */
  function rpAltYukle() {
    var b = rpBazDilim(rp.tf || rpDilim()), su = simdi() / 1000;
    if (rp.base !== b) { rp.base = b; rp.alt = []; rp.altSon = 0; }
    if (rp.altYuk || rp.alt.length > 200) return;
    var bas = Math.max(rp.t, rp.altSon), son = Math.min(zdTaban(b, su), bas + 1500 * b); if (son <= bas) return;
    rp.altYuk = true;
    mdAl(rp.pazar, b, bas, son, { oncelik: 1 }).then(function (l) { l.forEach(function (x) { if (x.t >= rp.t && x.t > rp.altSon - b && x.t + b <= su && (!rp.alt.length || x.t > rp.alt[rp.alt.length - 1].t)) rp.alt.push(x); }); rp.altSon = son; }, function (x) { rp.mesaj = 'Küçük dilim mumları alınamadı: ' + String(x && x.message || x).slice(0, 60); })
      .then(function () { rp.altYuk = false; });
  }
  function rpIslem(m) {
    var p = rp.pazar.split(':'), ex = p[0], pair = p.slice(1).join(':'), b = rp.base, t0 = m.t * 1000, v = m.v > 0 ? m.v : 1;
    var al = m.tb !== undefined ? m.tb : v * (m.c >= m.o ? 0.6 : 0.4), sat = Math.max(0, v - al), yol = m.c >= m.o ? [m.o, m.l, m.h, m.c] : [m.o, m.h, m.l, m.c], an = [0.02, 0.33, 0.66, 0.97];
    return yol.map(function (px, i) { var al2 = i === 0 ? m.c >= m.o : px >= yol[i - 1]; return { exchange: ex, pair: pair, timestamp: t0 + Math.round(an[i] * b * 1000), price: px, size: Math.max(1e-9, (al2 ? al : sat) / 2), side: al2 ? 'buy' : 'sell', __rp: true }; });
  }
  /** n küçük mumu akıt (yoksa yüklenmesini bekle) */
  function rpAkit(n, hedefT) {
    var l = [], say = 0;
    while (rp.alt.length && say < n) { var m = rp.alt[0]; if (hedefT && m.t + rp.base > hedefT) break; rp.alt.shift(); l = l.concat(rpIslem(m)); rp.t = m.t + rp.base; say++; }
    if (l.length && ch && ch.queueTrades) { try { ch.queueTrades(l); } catch (e) { hataYaz('oynatma akışı', e); } }
    if (rp.alt.length < 120) rpAltYukle();
    if (!rp.alt.length && !rp.altYuk && rp.altSon >= zdTaban(rp.base || 60, simdi() / 1000) - (rp.base || 60)) { rp.oynuyor = false; rp.mesaj = 'Bugüne ulaşıldı'; }
    return say;
  }
  function rpTik() {
    if (!rp.on) return;
    var d = rpDilim();
    if (rp.tf && d !== rp.tf) { rpDilimDegisti(d); rpCubuk(); return; } // zaman dilimi değişti: aynı saatten yeni dilimde (aggr geçmişi kendisi ister)
    var su = perf(), dt = rp.sonTik ? Math.min(0.5, (su - rp.sonTik) / 1000) : 0; rp.sonTik = su;
    if (!rp.base) rpAltYukle();
    if (rp.hedefT) { // yarım mumu yeniden kur: önce grafiğin geçmişi gelsin
      if (rp.gecmisSon[d] > rp.degT - 1500 || su - rp.degT > 4000) {
        if (rp.alt.length) rpAkit(1e6, rp.hedefT); else if (!rp.altYuk) rpAltYukle();
        if (rp.t + (rp.base || 60) > rp.hedefT || (!rp.alt.length && !rp.altYuk && rp.altSon >= rp.hedefT) || su - rp.degT > 20000) rp.hedefT = 0;
      }
      rpCubukYenile(); return;
    }
    if (rp.oynuyor) { rp.biriken += dt * rp.hiz * (d / (rp.base || d)); var n = Math.floor(rp.biriken); if (n > 0) { rp.biriken -= n; rpAkit(Math.min(n, 400)); } }
    else if (rp.alt.length < 60) rpAltYukle();
    rpCubukYenile();
  }
  function rpIleri() { var d = rpDilim(), hedef = zdTaban(d, rp.t) + d; if (rp.t >= hedef) hedef += d; rp.oynuyor = false; rpAkit(1e6, hedef); rpCubukYenile(); }
  function rpGeri() { var d = rpDilim(); rp.oynuyor = false; rpBasla(zdTaban(d, rp.t) - d); }

  /* ---------- kesme noktası seçimi: dikey çizgi fareyi izler, tıkla: buradan oynat ---------- */
  var rpHost = null, rpSecTik = null;
  function rpSecimBasla() {
    if (!cizimKatman || !cizimKatman.parentNode) return;
    rp.sec = true; rpHost = cizimKatman.parentNode; aracSec('imlec');
    rpSecTik = function (e) {
      if (!rp.sec || e.button !== 0 || (e.target && e.target.closest && e.target.closest('.lie-rp,.lie-lej,.lie-cz'))) return;
      var r = rpHost.getBoundingClientRect(), x = e.clientX - r.left, C0 = sonC; if (!C0 || x > C0.paneW) return;
      e.stopPropagation(); e.preventDefault();
      var t = xToT(x); if (t === null) return;
      rpSecimKaldir(); rpBasla(t + rpDilim());
    };
    rpHost.addEventListener('pointerdown', rpSecTik, true); rpHost.classList.add('lie-rp-sec');
    rpCubuk(); istek(true);
  }
  function rpSecimKaldir() { if (rpHost && rpSecTik) rpHost.removeEventListener('pointerdown', rpSecTik, true); if (rpHost) rpHost.classList.remove('lie-rp-sec'); rpSecTik = null; rp.sec = false; }
  /** grafik katmanı: seçimde mavi çizgi ve sağı soluk; oynatmada sol üstte saat */
  function rpCiz(C) {
    if (!rp.sec && !rp.on) return;
    var g = C.g;
    if (rp.sec && fareP && fareP.x <= C.paneW) {
      var x = fareP.x, t = xToT(x);
      g.fillStyle = zem(T.acik ? 0.55 : 0.5); g.fillRect(x, 0, C.paneW - x, C.yAlt);
      g.strokeStyle = T.mavi; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, C.yAlt); g.stroke();
      if (t !== null) { var m = 'Buradan oynat: ' + rpTarih(t + rpDilim()); g.font = '600 11px ' + T.font; var w = g.measureText(m).width + 16; g.fillStyle = T.mavi; kutu(g, Math.min(Math.max(4, x - w / 2), C.paneW - w - 4), C.yAlt - 26, w, 20, 6); g.fill(); g.fillStyle = '#FFFFFF'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(m, Math.min(Math.max(4, x - w / 2), C.paneW - w - 4) + 8, C.yAlt - 16); }
      C.hizli = true;
    }
  }
  /* ---------- oynatma çubuğu ---------- */
  function rpCubuk() {
    var host = cizimKatman && cizimKatman.parentNode;
    if (!rp.sec && !rp.on) { if (rp.el) { rp.el.remove(); rp.el = null; } return; }
    if (!host) return;
    if (!rp.el || !rp.el.isConnected) { rp.el = el('div', 'lie-rp'); host.appendChild(rp.el); rp.el.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); }
    var b = rp.el; b.innerHTML = '';
    var dug = function (sinif, html, baslik, fn) { var x = el('button', sinif, html); x.title = baslik; x.onclick = function (ev) { ev.stopPropagation(); fn(x); }; b.appendChild(x); return x; };
    b.appendChild(el('span', 'rp-rozet', rp.on ? 'OYNATMA' : 'KESME NOKTASI SEÇ'));
    if (rp.sec && !rp.on) { b.appendChild(el('span', 'rp-not', 'Grafikte bir muma tıkla: o mumdan sonrası gizlenir')); dug('rp-x', svg(IKON.carpi), 'Vazgeç (Esc)', rpBitir); return; }
    rp.saatEl = el('span', 'rp-saat', ''); b.appendChild(rp.saatEl);
    dug('', svg('<path d="M3 3v10"/><path d="M7.5 3.5L3.8 8l3.7 4.5"/><path d="M13 3.5L9.3 8l3.7 4.5"/>'), 'Yeni kesme noktası seç', function () { rp.oynuyor = false; rpSecimBasla(); });
    dug('', svg('<path d="M11.5 3.5L6 8l5.5 4.5z"/><path d="M4 3.5v9"/>'), 'Bir mum geri (yeniden yükler)', rpGeri);
    rp.oynaEl = dug('rp-oyn', '', 'Oynat / duraklat (Shift+Boşluk)', function () { rp.oynuyor = !rp.oynuyor; rp.mesaj = ''; rp.sonTik = 0; rpCubukYenile(); });
    dug('', svg('<path d="M4.5 3.5L10 8l-5.5 4.5z"/><path d="M12 3.5v9"/>'), 'Bir mum ileri (Shift+→)', rpIleri);
    rp.hizEl = dug('rp-hiz', '', 'Hız: saniyede kaç mum', function (x) { popAc(x, function (e) { pBas(e, 'HIZ · SANİYEDE MUM'); RP_HIZ.forEach(function (h) { pDug(e, { ad: (h < 1 ? '½' : h) + ' mum / sn', secili: rp.hiz === h, fn: function () { rp.hiz = h; rpCubukYenile(); } }); }); pNot(e, 'Her mum, daha küçük dilimin mumlarıyla adım adım oluşur (' + zdYaz(rp.base || rpBazDilim(rpDilim())) + ' adım).'); }); });
    dug('', svg('<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3"/>'), 'Tarihe git', function (x) {
      popAc(x, function (e) { pBas(e, 'TARİHE GİT'); var inp = el('input'); inp.type = 'datetime-local'; inp.className = 'rp-tarih'; inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') git.click(); }); e.appendChild(inp); var git = el('button', '', 'Bu tarihten oynat'); git.onclick = function () { var t = Date.parse(inp.value); if (isFinite(t)) { popKapat(); rpBasla(Math.floor(t / 1000)); } }; e.appendChild(git); pNot(e, 'Yerel saatle. Mum o saatte kesilir.'); });
    });
    dug('rp-x', svg(IKON.carpi), 'Oynatmayı bitir, canlıya dön (Esc)', rpBitir);
    rpCubukYenile();
  }
  function rpCubukYenile() {
    if (!rp.el || !rp.on) return;
    var s = rpTarih(rp.t) + ' · ' + zdYaz(rpDilim()) + (rp.mesaj ? ' · ' + rp.mesaj : rp.alt.length || !rp.altYuk ? '' : ' · yükleniyor…');
    if (rp.saatEl && rp.saatEl.textContent !== s) rp.saatEl.textContent = s;
    var o = svg(rp.oynuyor ? '<path d="M5 3.5v9M11 3.5v9"/>' : '<path d="M5 3.2l8 4.8-8 4.8z"/>');
    if (rp.oynaEl && rp.oynaEl.__h !== o) { rp.oynaEl.__h = o; rp.oynaEl.innerHTML = o; rp.oynaEl.className = 'rp-oyn' + (rp.oynuyor ? ' acik' : ''); }
    var h = (rp.hiz < 1 ? '½' : rp.hiz) + '×'; if (rp.hizEl && rp.hizEl.textContent !== h) rp.hizEl.textContent = h;
  }
  function rpTus(e) {
    if (!rp.on && !rp.sec) return false;
    if (e.key === 'Escape') { rpBitir(); return true; }
    if (rp.on && e.shiftKey && e.key === 'ArrowRight') { rpIleri(); return true; }
    if (rp.on && e.shiftKey && (e.key === ' ' || e.code === 'Space')) { rp.oynuyor = !rp.oynuyor; rp.sonTik = 0; rpCubukYenile(); return true; }
    return false;
  }
