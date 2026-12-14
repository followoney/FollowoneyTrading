  /* =========================== ÇİZİM AYAR PENCERESİ (v53) =========================== */
  // TradingView düzeni: Stil · Koordinatlar · Görünürlük sekmeleri; altta Şablon · İptal · Tamam.
  // Pencere çizimin kendisi üstünde çalışır: her değişiklik grafikte anında görünür; İptal açılıştaki hâline döndürür.

  // Görünürlük: zaman dilimi grupları [anahtar, ad, en az, en çok]. c.gor[anahtar] = [açık 1/0, alt, üst]; yoksa her yerde görünür.
  var CZ_GOR = [['sn', 'Saniye', 1, 59], ['dk', 'Dakika', 1, 59], ['sa', 'Saat', 1, 24], ['gun', 'Gün', 1, 366], ['hf', 'Haftalar', 1, 52], ['ay', 'Aylar', 1, 12]];
  function czTfGrup(s) {
    return s < 60 ? ['sn', s] : s < 3600 ? ['dk', s / 60] : s < 86400 ? ['sa', s / 3600] : s < 604800 ? ['gun', s / 86400] : s < 2419200 ? ['hf', s / 604800] : ['ay', Math.max(1, Math.round(s / 2592000))];
  }
  function czGorunur(c) {
    var G = c && c.gor; if (!G) return true;
    var b = czTfGrup(tf || 60), r = G[b[0]]; if (!r) return true;
    return !!r[0] && b[1] >= r[1] - 1e-9 && b[1] <= r[2] + 1e-9;
  }
  // Fibonacci seviye renkleri (TradingView'deki gibi her seviyenin kendi rengi seçilebilir; boşsa çizim rengi)
  var FIB_RENK_VARS = { 0: '#8A94A8', 0.236: '#C8566B', 0.382: '#E2B36A', 0.5: '#58B79C', 0.618: '#2E8C72', 0.705: '#5DA9E9', 0.786: '#3B65B5', 1: '#8A94A8', 1.272: '#6B58C2', 1.618: '#C8566B', 2.618: '#DE7A87', 3.618: '#A89BEF', 4.236: '#DE7A87', '-0.272': '#E2B36A', '-0.618': '#C8566B' };

  /** tarih kutusu: yerel saat 'YYYY-MM-DDTHH:MM' ↔ UTC saniye */
  function czTarihYaz(tUtc) { var d = new Date(tUtc * 1000), z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function czTarihOku(s) { var t = Date.parse(s); return isFinite(t) ? Math.round(t / 1000) : null; }

  function czAyarAc(c, sekme0) {
    if (!c || typeof document === 'undefined') return;
    var yedek = czKopya(c), sekme = sekme0 || 'stil', ad = ARAC[c.tip] ? ARAC[c.tip].ad : c.tip, oynadi = false;
    var uygula = function (f) { if (!oynadi) { cizimYedek(); oynadi = true; } f(c); czHatirla(c); cizimKaydet(); istek(true); };
    var geriAl = function () { Object.keys(c).forEach(function (k) { delete c[k]; }); Object.keys(yedek).forEach(function (k) { c[k] = czKopya(yedek[k]); }); cizimKaydet(); istek(true); };
    modalAc('lie-cza', function (e, kapat) {
      var iptal = function () { if (oynadi) geriAl(); kapat(); cizimCubuk(); };
      e.__iptal = iptal;
      yaz(e, kapat, iptal);
    }, true);
    function yaz(e, kapat, iptal) {
      kapat = kapat || modalKapat; iptal = iptal || e.__iptal;
      var kay = e.querySelector && e.querySelector('.cf') ? e.querySelector('.cf').scrollTop : 0; e.innerHTML = '';
      var bas = el('div', 'mb', '<b>' + kac(ad) + '</b><button class="kp" title="Kapat (Esc)">' + svg(IKON.carpi) + '</button>'); bas.querySelector('.kp').onclick = iptal; e.appendChild(bas);
      var sk = el('div', 'cs'); [['stil', 'Stil'], ['koor', 'Koordinatlar'], ['gor', 'Görünürlük']].forEach(function (x) { var b = el('button', sekme === x[0] ? 'ac' : '', kac(x[1])); b.onclick = function () { sekme = x[0]; yaz(e, kapat, iptal); }; sk.appendChild(b); });
      e.appendChild(sk);
      var f = el('div', 'cf');
      if (sekme === 'stil') czStilSekme(f, c, uygula, function () { yaz(e, kapat, iptal); });
      else if (sekme === 'koor') czKoorSekme(f, c, uygula);
      else czGorSekme(f, c, uygula, function () { yaz(e, kapat, iptal); });
      e.appendChild(f); f.scrollTop = kay;
      var alt = el('div', 'ca'), sb = el('button', 'sb', 'Şablon <em>▾</em>'), ip = el('button', '', 'İptal'), tm = el('button', 'ana', 'Tamam');
      sb.onclick = function () { popAc(sb, function (pe, yenile) { czSablonMenu(pe, yenile, c, function (fn, kalsin) { uygula(fn); if (!kalsin) yaz(e, kapat, iptal); }); }, 'yukari'); };
      ip.onclick = iptal; tm.onclick = function () { kapat(); cizimCubuk(); };
      alt.appendChild(sb); alt.appendChild(el('span', 'bo')); alt.appendChild(ip); alt.appendChild(tm); e.appendChild(alt);
    }
  }

  /* ---------- form parçaları ---------- */
  function czSatir(f, ad, ici, sinif) { var r = el('div', 'cr' + (sinif ? ' ' + sinif : '')); r.appendChild(el('span', 'cl', kac(ad))); var k = el('div', 'cc'); (Array.isArray(ici) ? ici : [ici]).forEach(function (x) { if (x) k.appendChild(x); }); r.appendChild(k); f.appendChild(r); return r; }
  function czOnay(acik, fn, baslik) { var b = el('button', 'ck' + (acik ? ' on' : ''), '<i></i>'); b.setAttribute('role', 'checkbox'); b.setAttribute('aria-checked', acik ? 'true' : 'false'); if (baslik) b.title = baslik; b.onclick = function (ev) { ev.preventDefault(); fn(!acik); }; return b; }
  function czSayi(v, adim, min, max, fn, gen) {
    var k = el('span', 'cn'), inp = el('input'), eksi = el('button', 'st', '−'), arti = el('button', 'st', '+');
    inp.value = isFinite(v) ? String(v) : ''; inp.setAttribute('inputmode', 'decimal'); if (gen) inp.style.width = gen + 'px';
    var ok = function (x) { var n = parseFloat(String(x).replace(',', '.')); return isFinite(n) ? clamp(n, min, max) : null; };
    var yaz = function (n) { n = +n.toFixed(6); inp.value = String(n); inp.classList.remove('hata'); fn(n); };
    var adimla = function (yon) { var n = ok(inp.value); if (n === null) n = isFinite(v) ? v : min; yaz(clamp(n + yon * adim, min, max)); };
    inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') inp.blur(); if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); adimla(ev.key === 'ArrowUp' ? 1 : -1); } });
    inp.addEventListener('change', function () { var n = ok(inp.value); if (n === null) { inp.classList.add('hata'); return; } yaz(n); });
    eksi.onclick = function (ev) { ev.preventDefault(); adimla(-1); }; arti.onclick = function (ev) { ev.preventDefault(); adimla(1); };
    k.appendChild(eksi); k.appendChild(inp); k.appendChild(arti); return k;
  }
  function czRenk(renk, fn, bos) {
    var b = el('button', 'cw', '<i style="background:' + (renk ? renkCoz(renk) : 'transparent') + '"></i>'); b.title = 'Renk';
    b.onclick = function (ev) {
      ev.preventDefault();
      popAc(b, function (pe) {
        pBas(pe, 'RENK');
        var k = el('div', 'renkler'); (bos ? [null] : []).concat(RENKLER).forEach(function (r) { var x = el('button', r === renk ? 'secili' : '', r ? '<i style="background:' + r + '"></i>' : '<i class="yok"></i>'); x.title = r || 'Çizim rengi'; x.onclick = function () { fn(r); popKapat(); }; k.appendChild(x); }); pe.appendChild(k);
        var o = el('div', 'sbk'), inp = el('input'); inp.type = 'color'; inp.value = /^#[0-9a-f]{6}$/i.test(renk || '') ? renk : '#5DA9E9'; inp.oninput = function () { fn(inp.value); }; o.appendChild(el('span', 'nt', 'Özel')); o.appendChild(inp); pe.appendChild(o);
      });
    };
    return b;
  }
  function czSec(liste, v, fn) { var s = el('select', 'cv'); liste.forEach(function (x) { var o = el('option', '', kac(x[1])); o.value = String(x[0]); if (String(x[0]) === String(v)) o.selected = true; s.appendChild(o); }); s.onchange = function () { var x = liste.find(function (q) { return String(q[0]) === s.value; }); fn(x ? x[0] : s.value); }; s.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); }); return s; }
  function czKaydir(v, min, max, fn) { var s = el('input', 'cy'); s.type = 'range'; s.min = min; s.max = max; s.step = (max - min) / 100; s.value = v; s.oninput = function () { fn(+s.value); }; return s; }

  /* ---------- Stil ---------- */
  function czStilSekme(f, c, uygula, yenile) {
    var u = function (fn) { uygula(fn); yenile(); }, uS = function (fn) { uygula(fn); };
    var KAL = [[1, '1 px'], [1.5, '1,5 px'], [2, '2 px'], [3, '3 px'], [4, '4 px']], STIL = [[0, 'Düz'], [1, 'Kesikli'], [2, 'Noktalı']];
    if (c.tip === 'fib') return czFibStil(f, c, u, uS, KAL, STIL);
    if (c.tip !== 'uzun' && c.tip !== 'kisa') czSatir(f, c.tip === 'metin' ? 'Metin rengi' : 'Çizgi', [czRenk(c.renk || cizimRenk(c), function (r) { u(function (z) { z.renk = r; }); }), c.tip !== 'metin' ? czSec(KAL, c.kal || 1, function (v) { u(function (z) { z.kal = +v; }); }) : null, c.tip !== 'metin' ? czSec(STIL, c.stil || 0, function (v) { u(function (z) { z.stil = +v; }); }) : null]);
    czSatir(f, 'Saydamlık', czKaydir(c.saydam > 0 ? c.saydam : 1, 0.1, 1, function (v) { uS(function (z) { z.saydam = v; }); }));
    if (c.tip === 'kutu' || c.tip === 'kanal' || c.tip === 'regresyon' || c.tip === 'duzTD' || c.tip === 'dirgen') czSatir(f, 'Arkaplan', [czOnay((c.dolgu === undefined ? 1 : c.dolgu) > 0, function (a) { u(function (z) { z.dolgu = a ? 0.1 : 0; }); }), czKaydir(c.dolgu >= 0 ? c.dolgu : 0.1, 0, 0.4, function (v) { uS(function (z) { z.dolgu = v; }); })]);
    if (c.tip === 'regresyon') czSatir(f, 'Sağa uzat', czOnay(!!c.sag, function (a) { u(function (z) { z.sag = a; }); }));
    if (c.tip === 'trend' || c.tip === 'kanal' || c.tip === 'kutu') czSatir(f, 'Uzat', czSec([['yok', 'Uzatma yok'], ['sol', 'Sola'], ['sag', 'Sağa'], ['iki', 'İki yana']], (c.sol && c.sag ? 'iki' : c.sol ? 'sol' : c.sag ? 'sag' : 'yok'), function (v) { u(function (z) { z.sol = v === 'sol' || v === 'iki'; z.sag = v === 'sag' || v === 'iki'; }); }));
    if (c.tip === 'kutu' || c.tip === 'kanal') czSatir(f, 'Orta çizgi', czOnay(c.tip === 'kanal' ? c.orta !== false : !!c.orta, function (a) { u(function (z) { z.orta = a; }); }));
    if (c.tip === 'trend') czSatir(f, 'Fiyat ve yüzde etiketi', czOnay(!!c.etiket, function (a) { u(function (z) { z.etiket = a; }); }));
    if (c.tip === 'yatay' || c.tip === 'isin' || c.tip === 'kesisim' || c.tip === 'avwap' || c.tip === 'fibUzat') czSatir(f, 'Fiyat etiketi', czOnay(c.fiyat !== false, function (a) { u(function (z) { z.fiyat = a ? undefined : false; }); }));
    if (c.tip !== 'uzun' && c.tip !== 'kisa') {
      var ip = el('input', 'ct'); ip.value = c.m || ''; ip.placeholder = c.tip === 'metin' ? 'Metin' : 'Ad (isteğe bağlı)'; ip.maxLength = 120;
      ip.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') ip.blur(); });
      ip.oninput = function () { uS(function (z) { var m = ip.value.trim(); if (m) z.m = m; else delete z.m; }); };
      czSatir(f, c.tip === 'metin' ? 'Metin' : 'Ad', ip, 'gen');
      czSatir(f, 'Yazı boyutu', czSec([[10, '10'], [11, '11'], [12, '12'], [13, '13'], [14, '14'], [16, '16'], [20, '20'], [26, '26']], c.yazi || (c.tip === 'metin' ? 13 : 12), function (v) { u(function (z) { z.yazi = +v; }); }));
    }
    if (c.tip === 'uzun' || c.tip === 'kisa') pNot(f, 'Giriş, hedef, stop ve kâr alma planı için grafikteki kutunun Bilgi / Ayarlar kartını kullan. Koordinatlar sekmesinden fiyatları elle yazabilirsin.');
  }
  function czFibStil(f, c, u, uS, KAL, STIL) {
    var renk = c.renk || cizimRenk(c);
    czSatir(f, 'Trend çizgisi', [czOnay(!!c.trendCiz, function (a) { u(function (z) { z.trendCiz = a; }); }), czRenk(c.trendRenk || renk, function (r) { u(function (z) { z.trendRenk = r; }); }), czSec(STIL, c.trendStil === undefined ? 1 : c.trendStil, function (v) { u(function (z) { z.trendStil = +v; }); })]);
    czSatir(f, 'Kademe çizgileri', [czSec(KAL, c.kal || 1, function (v) { u(function (z) { z.kal = +v; }); }), czSec([[-1, 'Otomatik'], [0, 'Düz'], [1, 'Kesikli'], [2, 'Noktalı']], c.stil === undefined ? -1 : c.stil, function (v) { u(function (z) { if (+v < 0) delete z.stil; else z.stil = +v; }); })]);
    czSatir(f, 'Uzat', czSec([['yok', 'Uzatma yok'], ['sol', 'Sola'], ['sag', 'Sağa'], ['iki', 'İki yana']], (c.sol && c.sag !== false ? 'iki' : c.sol ? 'sol' : c.sag !== false ? 'sag' : 'yok'), function (v) { u(function (z) { z.sol = v === 'sol' || v === 'iki'; z.sag = v === 'sag' || v === 'iki'; }); }));
    // seviyeler: iki sütun, her satır = aç/kapat + değer + renk (TradingView ızgarası)
    var L = czKopya(c.sev || FIB_VARS), yazL = function (kalsin) { (kalsin ? uS : u)(function (z) { z.sev = L.slice().sort(function (a, b) { return a[0] - b[0]; }); }); };
    var g = el('div', 'cfg');
    L.forEach(function (x, i) {
      var h = el('div', 'cfh' + (x[1] ? '' : ' kapali'));
      h.appendChild(czOnay(!!x[1], function (a) { x[1] = a ? 1 : 0; yazL(); }));
      h.appendChild(czSayi(+x[0], 0.001, -10, 10, function (v) { x[0] = v; yazL(true); }, 58));
      h.appendChild(czRenk(x[2] || null, function (r) { if (r) x[2] = r; else x.length = 2; yazL(); }, true));
      var sl = el('button', 'fx', '×'); sl.title = 'Seviyeyi kaldır'; sl.onclick = function (ev) { ev.preventDefault(); L.splice(i, 1); yazL(); }; h.appendChild(sl);
      g.appendChild(h);
    });
    f.appendChild(g);
    var sd = el('div', 'cdz'), ek = el('button', '', '+ Seviye ekle'), tv = el('button', '', 'TradingView renkleri'), sf = el('button', '', 'Varsayılan seviyeler');
    ek.onclick = function () { L.push([L.length ? +(L[L.length - 1][0] + 0.5).toFixed(3) : 0.5, 1]); yazL(); };
    tv.onclick = function () { L.forEach(function (x) { var r = FIB_RENK_VARS[String(+x[0])]; if (r) x[2] = r; }); yazL(); };
    sf.onclick = function () { u(function (z) { delete z.sev; }); };
    sd.appendChild(ek); sd.appendChild(tv); sd.appendChild(sf); f.appendChild(sd);
    czSatir(f, 'Tek renk kullan', [czOnay(!!c.tekRenk, function (a) { u(function (z) { if (a) z.tekRenk = z.renk || renk; else delete z.tekRenk; }); }), c.tekRenk ? czRenk(c.tekRenk, function (r) { u(function (z) { z.tekRenk = r; }); }) : null]);
    czSatir(f, 'Arkaplan', [czOnay(!!c.arka, function (a) { u(function (z) { z.arka = a; }); }), czKaydir(c.arkaS > 0 ? c.arkaS : 0.08, 0.02, 0.4, function (v) { uS(function (z) { z.arkaS = v; z.arka = true; }); })]);
    czSatir(f, 'Karşıt (yönü çevir)', czOnay(!!c.karsit, function (a) { u(function (z) { z.karsit = a; }); }));
    czSatir(f, 'Fiyatlar', czOnay(c.fiyat !== false, function (a) { u(function (z) { z.fiyat = a ? undefined : false; }); }));
    czSatir(f, 'Kademeler', [czOnay(c.kademeYaz !== false, function (a) { u(function (z) { z.kademeYaz = a ? (z.kademeYaz === false ? 'deger' : z.kademeYaz) : false; }); }), czSec([['deger', 'Değerler'], ['yuzde', 'Yüzdeler']], c.kademeYaz === 'yuzde' ? 'yuzde' : 'deger', function (v) { u(function (z) { z.kademeYaz = v; }); })]);
    czSatir(f, 'Etiketler', [czSec([['sol', 'Sol'], ['sag', 'Sağ']], c.etkX || 'sol', function (v) { u(function (z) { z.etkX = v; }); }), czSec([['ust', 'Üst'], ['orta', 'Orta'], ['alt', 'Alt']], c.etkY || 'ust', function (v) { u(function (z) { z.etkY = v; }); })]);
    czSatir(f, 'Yazı boyutu', czSec([[9, '9'], [10, '10'], [11, '11'], [12, '12'], [14, '14'], [16, '16']], c.fyazi || 9, function (v) { u(function (z) { z.fyazi = +v; }); }));
    czSatir(f, 'Log ölçeğine göre seviyeler', czOnay(!!c.log, function (a) { u(function (z) { z.log = a; }); }));
    czSatir(f, 'Saydamlık', czKaydir(c.saydam > 0 ? c.saydam : 1, 0.1, 1, function (v) { uS(function (z) { z.saydam = v; }); }));
  }

  /* ---------- Koordinatlar ---------- */
  function czKoorSekme(f, c, uygula) {
    var nokta = [['a', c.tip === 'uzun' || c.tip === 'kisa' ? 'Giriş' : '#1'], ['b', c.tip === 'uzun' || c.tip === 'kisa' ? 'Hedef' : '#2'], ['c', '#3']];
    nokta.forEach(function (q) {
      var P = c[q[0]]; if (!P) return;
      var fiy = czSayi(+P.p, Math.max(SEM.tick ? 1 / SEM.tick : 0.01, Math.abs(P.p) * 0.0005), -1e12, 1e12, function (v) { uygula(function (z) { z[q[0]].p = v; }); }, 96);
      var tr = el('input', 'cd'); tr.type = 'datetime-local'; tr.value = czTarihYaz(P.t);
      tr.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); });
      tr.onchange = function () { var t = czTarihOku(tr.value); if (t !== null) uygula(function (z) { z[q[0]].t = t; }); };
      czSatir(f, q[1], [fiy, tr], 'gen');
    });
    if (c.st !== undefined) czSatir(f, 'Stop (fiyat)', czSayi(+c.st, Math.max(SEM.tick ? 1 / SEM.tick : 0.01, Math.abs(c.st) * 0.0005), -1e12, 1e12, function (v) { uygula(function (z) { z.st = v; }); }, 96));
    pNot(f, 'Her nokta: fiyat ve zaman. Zaman bilgisayarının saat diliminde. Mıknatıs açıksa sürüklerken mum ucuna yapışır; burada yazdığın değer olduğu gibi kalır.');
  }

  /* ---------- Görünürlük ---------- */
  function czGorSekme(f, c, uygula, yenile) {
    var G = c.gor ? czKopya(c.gor) : {}, yazG = function (kalsin) { uygula(function (z) { var bos = CZ_GOR.every(function (q) { var r = G[q[0]]; return !r || (r[0] && r[1] <= q[2] && r[2] >= q[3]); }); if (bos) delete z.gor; else z.gor = czKopya(G); }); if (!kalsin) yenile(); };
    CZ_GOR.forEach(function (q) {
      var r = G[q[0]] || [1, q[2], q[3]];
      czSatir(f, q[1], [czOnay(!!r[0], function (a) { r[0] = a ? 1 : 0; G[q[0]] = r; yazG(); }), czSayi(r[1], 1, q[2], q[3], function (v) { r[1] = Math.min(v, r[2]); G[q[0]] = r; yazG(true); }, 44), el('span', 'ara', '–'), czSayi(r[2], 1, q[2], q[3], function (v) { r[2] = Math.max(v, r[1]); G[q[0]] = r; yazG(true); }, 44)], r[0] ? '' : 'kapali');
    });
    var b = czTfGrup(tf || 60);
    pNot(f, 'Çizim yalnız işaretli zaman dilimlerinde, verilen aralıkta görünür. Şu anki grafik: ' + (CZ_GOR.find(function (q) { return q[0] === b[0]; }) || ['', ''])[1].toLocaleLowerCase('tr') + ' ' + (+b[1].toFixed(2)) + (czGorunur(c) ? ' · görünüyor' : ' · gizli'));
  }
