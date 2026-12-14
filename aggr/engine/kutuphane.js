  /* =========================== JSON İNDİKATÖR MOTORU + KÜTÜPHANE (uufuk dizini, seçkin, kullanıcı betikleri) =========================== */
  // Bir indikatör bir JSON tanımıdır; formülü MetaStock / Matriks dilindedir (engine/formul-cekirdek.js). Şema:
  //   { "ad", "kisa", "tur": "fiyat" | "osilator", "aciklama", "lehce": "metastock" | "matriks",
  //     "girdiler": [{ "k": "n", "ad": "Uzunluk", "v": 5, "min": 2, "max": 100, "adim": 1, "yuzde": false }],
  //     "formul": "m := Mov((H+L)/2, n, S); …",
  //     "cizgiler": [{ "f": "ifade ya da değişken" | "i": çıktıNo, "ad", "renk", "kal", "tip": "cizgi|alan|histogram|nokta|basamak", "yonRenk": true }],
  //     "mum": { "o": "…", "h": "…", "l": "…", "c": "…" },                 osilatör bölmesinde mum (Belkhayate)
  //     "seviyeler": [0, { "v": 4, "renk": "bear", "ad": "aşırı alım" }],  "bolgeler": [{ "alt": 4, "ust": 8, "renk": "bear" }],
  //     "sinyaller": [{ "f": "Cross(x, -4)" | "i": çıktıNo, "yon": 1 | -1 | 0, "metin": "AL" }], "olcek": { "min", "max" } }
  // Kütüphane indikatörleri GST'ye ancak grafiğe eklenince ya da listelenince yazılır (katalog yalın kalır, sistemdekilerle çakışmaz).
  // Yüzde eşikli girdiler (zigzag %, MOST %, stop %) isteğe bağlı olarak grafiğin ortanca mum boyuna göre ölçeklenir:
  //   etkin = değer × (son 500 mumun ortanca (Y−D)/K yüzdesi ÷ %1). Ölçüm: sinyal sıklığının 15d / 1s / 4s / 1G arası değişim
  //   katsayısı 0,67 → 0,24 (aggr/kutuphane/UUFUK_RAPORU.md).
  var UUFUK_KUT = /*__UUFUK_JSON__*/[];
  var SECKIN_KUT = /*__SECKIN_JSON__*/[];
  var JG_RENK = ['mavi', 'bear', 'amber', 'violet', 'mint', 'turuncu', 'bull', 'soluk'];
  var jgDerlenmis = {}, jgSpek = {};
  if (!Array.isArray(ui.jsonGst)) ui.jsonGst = [];

  /** tanım metnini (JSON ya da çıplak formül) spek nesnesine çevirir; hata varsa {hata} */
  function jgOku(metin) {
    var s = String(metin || '').trim(); if (!s) return { hata: 'Boş' };
    if (s.charAt(0) === '{') { try { var o = JSON.parse(s); if (!o || typeof o !== 'object') return { hata: 'JSON bir nesne olmalı' }; if (!o.formul && !o.formula) return { hata: '"formul" alanı yok' }; if (!o.formul) o.formul = o.formula; return o; } catch (e) { var m = /position (\d+)/.exec(e.message), sat = m ? (s.slice(0, +m[1]).match(/\n/g) || []).length + 1 : 0; return { hata: 'JSON hatası' + (sat ? ' (satır ' + sat + ')' : '') + ': ' + e.message, satir: sat }; } }
    return { ad: 'Yeni formül', formul: s, lehce: 'matriks', ham: true };
  }
  /** spek → derlenmiş yapı (önbellekli). Çıktı sırası: formülün kendi çıktıları, sonra çizgi / sinyal / mum ifadeleri */
  function jgDerle(spek) {
    var anahtar = JSON.stringify([spek.formul, spek.girdiler, spek.cizgiler, spek.sinyaller, spek.mum, spek.lehce]);
    if (jgDerlenmis[anahtar]) return jgDerlenmis[anahtar];
    var lehce = spek.lehce || 'metastock', on = '', ekler = [];
    (spek.girdiler || []).forEach(function (g) { if (g.k && /^[A-Za-z_]\w*$/.test(g.k)) on += g.k + ':=Input("' + String(g.ad || g.k).replace(/"/g, "'") + '",' + (isFinite(g.min) ? g.min : 0) + ',' + (isFinite(g.max) ? g.max : 1e6) + ',' + (isFinite(g.v) ? g.v : 1) + ');\n'; });
    var r = { hata: null };
    try {
      var temel = spek.ham ? FORMUL.onar(spek.formul, { lehce: lehce }) : { P: FORMUL.derle(on + spek.formul, { lehce: lehce }), kod: on + spek.formul, notlar: [] };
      if (!temel.P) throw new Error((temel.notlar || []).slice(-1)[0] || temel.hata || 'derlenemedi');
      var n0 = temel.P.ciktilar.filter(function (c) { return !c.ortuk; }).length, kod = temel.kod;
      var ek = function (f, ne) { if (f === undefined || f === null || f === '') return -1; if (typeof f === 'number') return f; ekler.push({ ne: ne, f: f }); kod += '\n' + f + ';'; return n0 + ekler.length - 1; };
      var cz = (spek.cizgiler || []).map(function (c, j) { return Object.assign({}, c, { i: c.i !== undefined ? c.i : ek(c.f, 'çizgi ' + (j + 1)), ri: c.renkF ? ek(c.renkF, 'renk ' + (j + 1)) : -1 }); });
      var sn = (spek.sinyaller || []).map(function (c, j) { return Object.assign({}, c, { i: c.i !== undefined ? c.i : ek(c.f, 'sinyal ' + (j + 1)) }); });
      var mm = spek.mum ? { o: ek(spek.mum.o, 'mum açılış'), h: ek(spek.mum.h, 'mum yüksek'), l: ek(spek.mum.l, 'mum düşük'), c: ek(spek.mum.c, 'mum kapanış') } : null;
      var P = ekler.length ? FORMUL.derle(kod, { lehce: lehce }) : temel.P;
      if (!cz.length && !sn.length && !mm) P.ciktilar.forEach(function (c, j) { if (c.sabit === null) cz.push({ i: j, ad: c.ad || null }); });
      var sev = (spek.seviyeler || []).map(function (v) { return typeof v === 'number' ? { v: v } : v; });
      if (!spek.seviyeler) P.ciktilar.forEach(function (c) { if (c.sabit !== null) sev.push({ v: c.sabit }); (c.seviye || []).forEach(function (v) { sev.push({ v: v }); }); });
      r = { P: P, cizgiler: cz, sinyaller: sn, mum: mm, seviyeler: sev, notlar: temel.notlar || [], kod: kod, hata: null };
    } catch (e) { r = { hata: e.message, poz: e.poz }; }
    jgDerlenmis[anahtar] = r;
    return r;
  }
  /** grafiğin ortanca mum boyu (%): yüzde eşiklerinin zaman dilimine uyarlanması */
  function jgMumBoyu() { var a = []; for (var i = Math.max(0, bars.length - 500); i < bars.length; i++) { var b = bars[i]; if (b.c > 0) a.push((b.h - b.l) / b.c * 100); } a.sort(function (x, y) { return x - y; }); return a.length ? a[a.length >> 1] : 1; }

  /* ---------- spek → GST kaydı ---------- */
  function jgSurum(spek, S) { var l = spek.surumler; if (!l || !l.length) return spek; var no = +S.surum; var s = l.filter(function (x) { return x.no === no; })[0] || l[0]; return Object.assign({}, spek, { formul: s.kod, girdiler: undefined, kanal: s.kanal, tur: spek.tur, ileri: s.ileri, _g: s.girdiler }); }
  /** uufuk kaydını spek'e çevir (çıktılar numarayla) */
  function jgUufukSpek(k) {
    return { ad: k.ad, kisa: k.ad.length > 18 ? k.ad.slice(0, 17) + '…' : k.ad, tur: k.tur, lehce: 'matriks', formul: k.kod, kanal: k.kanal, seviyeler: (k.seviye || []).map(function (v) { return { v: v }; }), _g: k.girdiler, surumler: k.surumler, ileri: k.ileri, saat: k.saat,
      aciklama: 'uufuk dizini No ' + k.no + ' · ' + k.kat + (k.kaynak && k.kaynak.d ? ' · ' + k.kaynak.d : '') + (k.esler && k.esler.length ? ' · aynı çıktı: No ' + k.esler.join(', ') : '') + (k.ileri ? ' · geleceğe bakar: son mumlar yeniden çizilir' : '') + (k.saat ? ' · saat işlevli: gün içi dilimlerde anlamlı' : ''), kaynak: 'uufuk No ' + k.no, kat: k.kat, no: k.no };
  }
  function jgKanalSpek(spek) { // kütüphane "kanal" listesini çizgi / sinyal listelerine dağıtır
    if (!spek.kanal) return spek;
    var cz = [], sn = [], j = 0;
    spek.kanal.forEach(function (c) { if (c.tip === 'sinyal') sn.push({ i: c.i, yon: c.yon, metin: c.yon > 0 ? 'AL' : c.yon < 0 ? 'SAT' : (c.ad ? String(c.ad).toUpperCase().slice(0, 8) : '●') }); else cz.push({ i: c.i, ad: c.ad || null, renk: JG_RENK[j++ % JG_RENK.length] }); });
    return Object.assign({}, spek, { cizgiler: cz, sinyaller: sn });
  }
  /** girdi listesi (derleme sırasıyla) ve ayar anahtarları. Sürümlü ailede her sürümün girdisi ayrı anahtardır (g_<no>_<k>). */
  function jgGirdiListe(spek0, no) {
    if (spek0.surumler && spek0.surumler.length) { var s = spek0.surumler.filter(function (x) { return x.no === +no; })[0] || spek0.surumler[0]; return (s.girdiler || []).map(function (g) { return { k: 'g_' + s.no + '_' + g.k, g: g, no: s.no }; }); }
    if (spek0._g) return spek0._g.map(function (g) { return { k: 'g_' + g.k, g: g }; });
    var Dd = jgDerle(spek0), dek = spek0.girdiler || [];
    if (Dd.hata) return dek.map(function (g) { return { k: 'g_' + g.k, g: g }; });
    return Dd.P.girdiler.map(function (g, j) { return j < dek.length ? { k: 'g_' + dek[j].k, g: Object.assign({}, g, dek[j]) } : { k: 'g_i' + j, g: g }; });
  }
  function jgAyarlar(spek) {
    var a = [], liste = [];
    if (spek.surumler && spek.surumler.length > 1) a.push(A_sec('surum', 'Sürüm', spek.surumler[0].no, spek.surumler.map(function (s) { return [s.no, 'No ' + s.no + (s.tarih ? ' · ' + s.tarih.slice(0, 4) : '') + (s.tur === 'osilator' ? ' · osilatör' : '')]; })));
    if (spek.surumler && spek.surumler.length) spek.surumler.forEach(function (s) { jgGirdiListe(spek, s.no).forEach(function (x) { liste.push(x); }); });
    else liste = jgGirdiListe(spek);
    var yz = false;
    liste.forEach(function (x) {
      var g = x.g, v = +g.v, tam = Math.round(v) === v, it = g.tip === 'evet' ? A_evet(x.k, g.ad || g.k, !!v) : A_sayi(x.k, g.ad || g.k, v, isFinite(g.min) ? +g.min : 0, isFinite(g.max) ? +g.max : 1e6, g.adim || (tam ? 1 : Math.abs(v) < 1 ? 0.01 : 0.1));
      if (x.no !== undefined && spek.surumler.length > 1) { var no = x.no; it.kosul = function (S) { return +S.surum === no; }; }
      if (g.yuzde) yz = true; a.push(it);
    });
    if (yz) a.push(A_evet('olcek', 'Yüzde eşiklerini zaman dilimine uyarla', true, 'Eşik × (grafiğin ortanca mum boyu ÷ %1): 1 dakikalıkta küçülür, günlükte büyür.'));
    a.push(A_evet('isaret', 'AL / SAT etiketleri', true), A_evet('yumusak', 'Pürüzsüz çizgi', true), A_KAL);
    return a;
  }
  function jgGirdiDeger(P, spek0, S) {
    var L = jgGirdiListe(spek0, S.surum), o = {}, olc = S.olcek ? jgMumBoyu() : 1;
    P.girdiler.forEach(function (g, j) { var x = L[j], v = x && S[x.k] !== undefined && S[x.k] !== '' ? (S[x.k] === true ? 1 : S[x.k] === false ? 0 : +S[x.k]) : g.v, yz = (x && x.g.yuzde) || g.yuzde; o[g.k] = yz && S.olcek ? v * olc : v; });
    return o;
  }
  /** GST kaydı üretir (aynı anahtar için bir kez) */
  function jgGst(anahtar, spek0, grup) {
    var ayar = jgAyarlar(spek0);
    return {
      ad: spek0.ad, kisa: spek0.kisa || spek0.ad, grup: grup, alt: spek0.tur === 'osilator', json: true, not: spek0.aciklama || (spek0.kaynak || ''), kaynak: spek0.kaynak, kat: spek0.kat,
      baslik: function (S) { var dg = jgGirdiListe(spek0, S.surum).filter(function (x) { return !x.g.opt && x.g.tip !== 'evet'; }).slice(0, 3).map(function (x) { var v = S[x.k]; return v === undefined ? x.g.v : v; }); return (spek0.kisa || spek0.ad) + (dg.length ? ' ' + dg.join(' ') : ''); },
      ayar: ayar,
      hesap: function (S) {
        var spek = jgKanalSpek(jgSurum(spek0, S)), Dd = jgDerle(spek);
        if (Dd.hata) return { hata: Dd.hata };
        var R; try { R = Dd.P.hesapla(bars, jgGirdiDeger(Dd.P, spek0, S)); } catch (e) { return { hata: e.message }; }
        var al = function (i) { return i >= 0 && R.ciktilar[i] ? R.ciktilar[i].d : null; };
        return {
          tur: spek.tur, ileri: !!R.ileri,
          cizgi: Dd.cizgiler.map(function (c, j) { return { d: al(c.i), ad: c.ad || ('Çizgi ' + (j + 1)), renk: c.renk || JG_RENK[j % JG_RENK.length], kal: c.kal, tip: c.tip || 'cizgi', yonRenk: c.yonRenk, renkD: c.ri >= 0 ? al(c.ri) : null, sil: c.sil }; }).filter(function (c) { return c.d; }),
          sinyal: Dd.sinyaller.map(function (c) { return { d: al(c.i), yon: c.yon || 0, metin: c.metin || (c.yon > 0 ? 'AL' : c.yon < 0 ? 'SAT' : '●'), renk: c.renk }; }).filter(function (c) { return c.d; }),
          mum: Dd.mum ? { o: al(Dd.mum.o), h: al(Dd.mum.h), l: al(Dd.mum.l), c: al(Dd.mum.c) } : null,
          seviye: Dd.seviyeler, bolge: spek.bolgeler || [], olcek: spek.olcek || null
        };
      },
      ciz: function (C, S, I, D) { if (D && !D.hata) jgCizFiyat(C, S, D); },
      altAralik: function (D, i0, i1) { return jgAralik(D, i0, i1); },
      altCiz: function (C, P, S, D) { if (D && !D.hata) jgCizAlt(C, P, S, D); },
      sonDeger: function (D) { if (!D || D.hata) return null; var c = D.cizgi[0] || null; if (D.mum && D.mum.c) return { v: D.mum.c[D.mum.c.length - 1], renk: T.text }; return c ? { v: c.d[c.d.length - 1], renk: renkCoz(c.renk) } : null; },
      deger: function (D, idx) { if (!D || D.hata) return D && D.hata ? [['⚠ ' + D.hata, T.bear]] : []; var p = []; if (D.mum && D.mum.c && isFinite(D.mum.c[idx])) p.push([jgSayi(D.mum.c[idx]), T.text]); D.cizgi.forEach(function (c) { var v = c.d[idx]; if (isFinite(v)) p.push([D.tur === 'fiyat' ? fmtPx(v) : jgSayi(v), renkCoz(c.renk)]); }); return p; },
      uyar: function () { return spek0.ileri ? 'son mumlar yeniden çizilir' : spek0.saat && tf >= 86400 ? 'saat işlevli: günlük ve üstünde anlamsız' : ''; },
      bicim: jgSayi
    };
  }
  function jgSayi(v) { var a = Math.abs(v); return !isFinite(v) ? '—' : a >= 1000 ? v.toFixed(0) : a >= 100 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toFixed(3); }

  /** Anahtarı GST'ye yazar (gerekirse). Anahtar: s_<id> seçkin, u<no> uufuk, j_<id> kullanıcı */
  function jgKaydet(anahtar) {
    if (GST[anahtar]) return true;
    var sp = null, grup = '';
    if (/^u\d+$/.test(anahtar)) { var k = UUFUK_KUT.filter(function (x) { return x.id === anahtar; })[0]; if (k) { sp = jgUufukSpek(k); grup = 'uufuk'; } }
    else if (/^s_/.test(anahtar)) { var s = SECKIN_KUT.filter(function (x) { return 's_' + x.id === anahtar; })[0]; if (s) { sp = Object.assign({ kaynak: 'Seçkin' }, s); grup = 'seckin'; } }
    else if (/^j_/.test(anahtar)) { var j = ui.jsonGst.filter(function (x) { return 'j_' + x.id === anahtar; })[0]; if (j) { sp = jgOku(j.metin); if (sp.hata) sp = { ad: j.ad || 'Hatalı betik', formul: '0', hataMetin: sp.hata }; sp.kaynak = 'Komut dosyam'; grup = 'json'; } }
    if (!sp) return false;
    jgSpek[anahtar] = sp; GST[anahtar] = jgGst(anahtar, sp, grup);
    return true;
  }
  /** gosterge.js açılışta çağırır: grafikteki ve favorideki kütüphane indikatörleri kaydedilir */
  function jgAcilis() {
    ui.gst.forEach(function (I) { if (I && I.tur && /^(u\d+|s_|j_)/.test(I.tur)) jgKaydet(I.tur); });
    (ui.favGst || []).forEach(function (k) { if (/^(u\d+|s_|j_)/.test(k)) jgKaydet(k); });
    ui.gst = ui.gst.filter(function (I) { return !I || !ui.silGst[I.tur]; });
  }
  /** pencere için düz liste: [{k, ad, kaynak, tur, sinyal, kat, grup}] */
  /** Çöp kutusu: indikatör listeden, favorilerden ve grafikten kalkar; kalıcıdır (tarayıcıda saklanır). Silinenler'den geri gelir. */
  function kutSil(k) { if (/^j_/.test(k)) { jeSil(k.slice(2)); return; } ui.silGst[k] = 1; ui.favGst = ui.favGst.filter(function (z) { return z !== k; }); ui.gst = ui.gst.filter(function (I) { return I.tur !== k; }); if (GST[k] && GST[k].json) delete GST[k]; gstDegisti(); }
  function kutGeri(k) { delete ui.silGst[k]; gstDegisti(); }
  function jgListe(silinenDahil) {
    var l = [];
    SECKIN_KUT.forEach(function (s) { l.push({ k: 's_' + s.id, ad: s.ad, kaynak: s.yazar || 'Seçkin', tur: s.tur === 'osilator' ? 'osilator' : 'fiyat', sinyal: !!(s.sinyaller && s.sinyaller.length), kat: s.kat || 'Seçkin', grup: 'seckin', not: s.aciklama }); });
    UUFUK_KUT.forEach(function (k) { l.push({ k: k.id, ad: k.ad, kaynak: 'uufuk · No ' + k.no, tur: k.tur, sinyal: k.kanal.some(function (c) { return c.tip === 'sinyal'; }), kat: k.kat, grup: 'uufuk', no: k.no, not: (k.kaynak && k.kaynak.aciklama) || '', ileri: k.ileri }); });
    if (!silinenDahil) l = l.filter(function (x) { return !ui.silGst[x.k]; });
    ui.jsonGst.forEach(function (j) { var sp = jgOku(j.metin); l.push({ k: 'j_' + j.id, ad: sp.ad || j.ad || 'Betik', kaynak: 'Komut dosyam', tur: sp.tur === 'osilator' ? 'osilator' : 'fiyat', sinyal: !!(sp.sinyaller && sp.sinyaller.length), kat: 'Komut dosyalarım', grup: 'json', not: sp.aciklama || '' }); });
    return l;
  }

  /* ---------- çizim: pürüzsüz eğri (monoton kübik), alan, histogram, etiket ---------- */
  // Fritsch–Carlson monoton kübik Hermite: noktalardan geçer, aşırı salınım (overshoot) yapmaz → tepe / dip yalan söylemez.
  function egriYol(g, P) {
    var n = P.length; if (n < 2) { if (n === 1) { g.moveTo(P[0][0], P[0][1]); g.lineTo(P[0][0] + 0.1, P[0][1]); } return; }
    var dx = [], m = [], t = [];
    for (var i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0]; m[i] = dx[i] ? (P[i + 1][1] - P[i][1]) / dx[i] : 0; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (var k = 1; k < n - 1; k++) t[k] = m[k - 1] * m[k] <= 0 ? 0 : (m[k - 1] + m[k]) / 2;
    for (var q = 0; q < n - 1; q++) { if (m[q] === 0) { t[q] = 0; t[q + 1] = 0; continue; } var a = t[q] / m[q], b = t[q + 1] / m[q], s = a * a + b * b; if (s > 9) { var u = 3 / Math.sqrt(s); t[q] = u * a * m[q]; t[q + 1] = u * b * m[q]; } }
    g.moveTo(P[0][0], P[0][1]);
    for (var r = 0; r < n - 1; r++) { var h = dx[r] / 3; g.bezierCurveTo(P[r][0] + h, P[r][1] + t[r] * h, P[r + 1][0] - h, P[r + 1][1] - t[r + 1] * h, P[r + 1][0], P[r + 1][1]); }
  }
  /** görünen aralıktaki sürekli parçalar: [[x, y, i], …] */
  function jgParcalar(C, d, yf) {
    var l = [], p = [];
    for (var i = Math.max(0, C.i0 - 1); i <= Math.min(d.length - 1, C.i1 + 1); i++) { var v = d[i], yy = isFinite(v) ? yf(v) : NaN; if (!isFinite(yy) || !bars[i]) { if (p.length) l.push(p); p = []; continue; } p.push([C.x(bars[i].t), yy, i]); }
    if (p.length) l.push(p); return l;
  }
  function jgCizgi(C, c, S, yf, y0) {
    var g = C.g, rk = renkCoz(c.renk, S), kal = c.kal || (+S.kal || 1.5), yum = S.yumusak !== false && C.spacing > 1.2;
    jgParcalar(C, c.d, yf).forEach(function (P) {
      if (c.tip === 'histogram') { var w = Math.max(1, C.spacing * 0.62); P.forEach(function (p, j) { var v = c.d[p[2]], v1 = c.d[p[2] - 1], art = !isFinite(v1) || v >= v1; g.fillStyle = rgba(v >= 0 ? T.bull : T.bear, art === (v >= 0) ? 0.78 : 0.38); var z = y0 !== undefined ? y0 : yf(0); g.fillRect(p[0] - w / 2, Math.min(z, p[1]), w, Math.max(1, Math.abs(z - p[1]))); }); return; }
      if (c.tip === 'nokta') { g.fillStyle = rk; P.forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], Math.max(1.4, Math.min(3, C.spacing * 0.22)), 0, Math.PI * 2); g.fill(); }); return; }
      // alan dolgusu (osilatörde sıfıra, istenirse başka bir seviyeye) — yumuşak geçişli
      if (c.tip === 'alan' && P.length > 1) {
        var taban = y0 !== undefined ? y0 : yf(0), ust = Math.min.apply(null, P.map(function (p) { return p[1]; })), gr = g.createLinearGradient(0, ust, 0, taban);
        gr.addColorStop(0, rgba(rk.charAt(0) === '#' ? rk : T.mavi, 0.28)); gr.addColorStop(1, rgba(rk.charAt(0) === '#' ? rk : T.mavi, 0.02));
        g.beginPath(); if (yum) egriYol(g, P); else { g.moveTo(P[0][0], P[0][1]); P.forEach(function (p) { g.lineTo(p[0], p[1]); }); }
        g.lineTo(P[P.length - 1][0], taban); g.lineTo(P[0][0], taban); g.closePath(); g.fillStyle = gr; g.fill();
      }
      g.lineWidth = kal; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash([]);
      if ((c.yonRenk || c.renkD) && P.length > 1) { // eğime (ya da renk ifadesinin işaretine) göre: yukarı mavi, aşağı pembe
        for (var j = 1; j < P.length; j++) { var rz = c.renkD ? c.renkD[P[j][2]] : NaN; g.strokeStyle = c.renkD ? (rz > 0 ? T.bull : T.bear) : P[j][1] <= P[j - 1][1] ? T.bull : T.bear; g.beginPath(); g.moveTo(P[j - 1][0], P[j - 1][1]); if (yum) { var h = (P[j][0] - P[j - 1][0]) / 2; g.bezierCurveTo(P[j - 1][0] + h, P[j - 1][1], P[j][0] - h, P[j][1], P[j][0], P[j][1]); } else g.lineTo(P[j][0], P[j][1]); g.stroke(); }
        return;
      }
      g.strokeStyle = rk; if (c.sil) g.globalAlpha = c.sil;
      if (c.tip === 'basamak') { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (var q = 1; q < P.length; q++) { g.lineTo(P[q][0], P[q - 1][1]); g.lineTo(P[q][0], P[q][1]); } g.stroke(); return; }
      g.save(); if (!T.acik) { g.shadowColor = rgba(rk.charAt(0) === '#' ? rk : T.mavi, 0.45); g.shadowBlur = 6; }
      g.beginPath(); if (yum) egriYol(g, P); else { g.moveTo(P[0][0], P[0][1]); for (var z = 1; z < P.length; z++) g.lineTo(P[z][0], P[z][1]); } g.stroke(); g.restore(); g.globalAlpha = 1;
    });
  }
  /** "Bar üstü uzanan etiket": mumun ucundan çıkan ince sap + yuvarlak hap + mumu gösteren ok. Üst üste binerse sap uzar. */
  function barEtiket(C, i, yon, metin, renk, yer) {
    var b = bars[i]; if (!b) return;
    var g = C.g, xx = C.x(b.t), asagi = yon >= 0, uc = C.y(asagi ? b.l : b.h); if (!sonlu(xx, uc) || xx < -40 || xx > C.xr + 40) return;
    g.font = '700 10px ' + T.font;
    var w = Math.ceil(g.measureText(metin).width) + 12, h = 17, sap = 16 + Math.min(10, C.spacing), yy;
    for (var dene = 0; dene < 4; dene++) {
      yy = asagi ? uc + 4 + sap : uc - 4 - sap - h;
      var kutuR = { x: xx - w / 2, y: yy, w: w, h: h }, cakis = yer.some(function (z) { return kutuR.x < z.x + z.w + 2 && z.x < kutuR.x + kutuR.w + 2 && kutuR.y < z.y + z.h + 2 && z.y < kutuR.y + kutuR.h + 2; });
      if (!cakis) break; sap += h + 4;
    }
    yer.push({ x: xx - w / 2, y: yy, w: w, h: h });
    var rk = renk || (yon > 0 ? T.bull : yon < 0 ? T.bear : T.amber);
    g.strokeStyle = rgba(rk.charAt(0) === '#' ? rk : T.amber, 0.75); g.lineWidth = 1; g.setLineDash([]);
    g.beginPath(); g.moveTo(xx, asagi ? uc + 3 : uc - 3); g.lineTo(xx, asagi ? yy : yy + h); g.stroke();
    g.fillStyle = rk; g.beginPath(); // mumu gösteren küçük ok
    if (asagi) { g.moveTo(xx, uc + 2); g.lineTo(xx - 3.5, uc + 7); g.lineTo(xx + 3.5, uc + 7); } else { g.moveTo(xx, uc - 2); g.lineTo(xx - 3.5, uc - 7); g.lineTo(xx + 3.5, uc - 7); }
    g.closePath(); g.fill();
    g.save(); if (!T.acik) { g.shadowColor = rgba(rk.charAt(0) === '#' ? rk : T.amber, 0.55); g.shadowBlur = 8; }
    kutu(g, xx - w / 2, yy, w, h, h / 2); g.fill(); g.restore();
    g.fillStyle = T.ters || '#05070D'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(metin, xx, yy + h / 2 + 0.5); g.textAlign = 'left';
  }
  function jgEtiketler(C, S, D, fiyatta, P) {
    if (!S.isaret || !D.sinyal.length) return;
    var yer = C.__etiketYer || (C.__etiketYer = []);
    D.sinyal.forEach(function (s) {
      for (var i = Math.max(1, C.i0); i <= Math.min(s.d.length - 1, C.i1); i++) {
        var v = s.d[i]; if (!v || !isFinite(v)) continue;
        var prev = s.d[i - 1]; if (prev && isFinite(prev) && Math.sign(prev) === Math.sign(v) && s.yon === 0) continue; // sürekli doğru koşulda yalnız ilk mum
        var yon = s.yon || (v < 0 ? -1 : 1);
        if (fiyatta) barEtiket(C, i, yon, s.metin, s.renk && renkCoz(s.renk), yer);
        else { var xx = C.x(bars[i].t), yy = yon > 0 ? P.y1 - 9 : P.y0 + 9; if (!sonlu(xx)) continue; C.g.fillStyle = yon > 0 ? T.bull : T.bear; C.g.beginPath(); if (yon > 0) { C.g.moveTo(xx, yy - 6); C.g.lineTo(xx - 4, yy); C.g.lineTo(xx + 4, yy); } else { C.g.moveTo(xx, yy + 6); C.g.lineTo(xx - 4, yy); C.g.lineTo(xx + 4, yy); } C.g.closePath(); C.g.fill(); }
      }
    });
  }
  function jgCizFiyat(C, S, D) {
    D.cizgi.forEach(function (c) { jgCizgi(C, c, S, C.y); });
    jgEtiketler(C, S, D, true);
    if (D.ileri && C.i1 >= bars.length - 1) { var g = C.g; g.font = '600 9px ' + T.font; g.fillStyle = T.amber; }
  }
  /** osilatör bölmesinin ölçeği: çizgiler, mumlar ve (görünür aralığa yakın) seviyeler */
  function jgAralik(D, i0, i1) {
    if (!D || D.hata) return null;
    if (D.olcek && isFinite(D.olcek.min) && isFinite(D.olcek.max)) return [D.olcek.min, D.olcek.max];
    var lo = Infinity, hi = -Infinity, al = function (d) { if (!d) return; for (var i = Math.max(0, i0); i <= Math.min(d.length - 1, i1); i++) { var v = d[i]; if (isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } } };
    D.cizgi.forEach(function (c) { al(c.d); if (c.tip === 'histogram') { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } });
    if (D.mum) { al(D.mum.h); al(D.mum.l); }
    if (!(hi > lo)) { if (isFinite(lo)) { hi = lo + 1; lo -= 1; } else return null; }
    var pay = hi - lo; D.seviye.forEach(function (s) { if (s.v >= lo - pay * 0.35 && s.v <= hi + pay * 0.35) { lo = Math.min(lo, s.v); hi = Math.max(hi, s.v); } });
    (D.bolge || []).forEach(function (z) { [z.alt, z.ust].forEach(function (v) { if (v >= lo - pay * 0.35 && v <= hi + pay * 0.35) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    var m = (hi - lo) * 0.06; return [lo - m, hi + m];
  }
  function jgCizAlt(C, P, S, D) {
    var g = C.g;
    // bölgeler: kenardan içe sönen yumuşak geçiş
    (D.bolge || []).forEach(function (z) {
      var a = P.y(z.ust), b = P.y(z.alt); if (!isFinite(a) || !isFinite(b)) return; var rk = renkCoz(z.renk || 'amber', S), r0 = rk.charAt(0) === '#' ? rk : T.amber, dis = Math.abs(z.ust) >= Math.abs(z.alt);
      var gr = g.createLinearGradient(0, dis ? a : b, 0, dis ? b : a); gr.addColorStop(0, rgba(r0, 0.20)); gr.addColorStop(1, rgba(r0, 0.03));
      g.fillStyle = gr; g.fillRect(0, Math.min(a, b), C.paneW, Math.abs(b - a));
    });
    D.seviye.forEach(function (s) { var yy = P.y(s.v); if (!isFinite(yy) || yy < P.y0 || yy > P.y1) return; g.strokeStyle = s.renk ? rgba(renkCoz(s.renk, S), 0.55) : notr(s.v === 0 ? 0.45 : 0.28); g.lineWidth = 1; g.setLineDash(s.v === 0 ? [] : [3, 4]); g.beginPath(); g.moveTo(0, yy); g.lineTo(C.paneW, yy); g.stroke(); g.setLineDash([]); });
    var y0 = P.y(0); if (!isFinite(y0) || y0 < P.y0 || y0 > P.y1) y0 = P.y1;
    if (D.mum && D.mum.c) { // osilatör mumları
      var w = Math.max(1, C.spacing * 0.68);
      for (var i = Math.max(0, C.i0); i <= Math.min(D.mum.c.length - 1, C.i1); i++) {
        var o = D.mum.o[i], h = D.mum.h[i], l = D.mum.l[i], c = D.mum.c[i]; if (!sonlu(o, h, l, c) || !bars[i]) continue;
        var xx = C.x(bars[i].t), yo = P.y(o), yc = P.y(c), rk = c >= o ? T.bull : T.bear;
        g.strokeStyle = rgba(rk, 0.85); g.lineWidth = 1; g.beginPath(); g.moveTo(Math.round(xx) + 0.5, P.y(h)); g.lineTo(Math.round(xx) + 0.5, P.y(l)); g.stroke();
        g.fillStyle = rgba(rk, 0.88); g.fillRect(xx - w / 2, Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo)));
      }
    }
    D.cizgi.forEach(function (c) { jgCizgi(C, c, S, P.y, c.tip === 'alan' || c.tip === 'histogram' ? y0 : undefined); });
    jgEtiketler(C, S, D, false, P);
  }
