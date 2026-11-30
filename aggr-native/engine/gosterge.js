  /* =========================== İNDİKATÖRLER =========================== */
  // Grafiğe hiçbir şey yapışık değildir: her katman bir indikatördür. Eklenir, gizlenir, ayarlanır, silinir, favorilenir.
  // ui.gst = [{id, tur, ayar:{}, gizli}] — grafikteki örnekler. Yeni indikatör eklemek: GST'ye bir kayıt (hesap + seri ya da ciz).
  //   hesap(S) → {ad: dizi}  bars ile aynı uzunlukta;  seri: [{k, renk, kal}] çizgileri;  ciz(C, S, I, D) özel çizim;
  //   alt: true → fiyatın altında ayrı bölme (sabit: [lo, hi], cizgi: [seviye…], once(C, P, D, S)).
  // Hesaplar yalnız o ana kadarki mumları kullanır (geleceğe bakmaz); son mum kapanana kadar değeri canlı değişir.
  var GST_GRUP = [['kendi', 'Benim indikatörlerim'], ['lie', 'Akıllı para (LIE)'], ['akis', 'Defter ve akış (LIE)'], ['temel', 'Temel']];
  var KAYNAK = [['c', 'Kapanış'], ['o', 'Açılış'], ['h', 'Yüksek'], ['l', 'Düşük'], ['hl2', '(Y+D)/2'], ['hlc3', '(Y+D+K)/3']];
  var KALIN = [[1, 'İnce'], [1.5, 'Normal'], [2.2, 'Kalın'], [3, 'Çok kalın']];
  function A_evet(k, ad, v, ip) { return { k: k, ad: ad, tip: 'evet', v: v, ip: ip }; }
  function A_sayi(k, ad, v, min, max, adim) { return { k: k, ad: ad, tip: 'sayi', v: v, min: min, max: max, adim: adim || 1 }; }
  function A_sec(k, ad, v, liste) { return { k: k, ad: ad, tip: 'secim', v: v, liste: liste }; }
  function A_renk(k, ad, v) { return { k: k, ad: ad, tip: 'renk', v: v }; }
  var A_KAL = A_sec('kal', 'Kalınlık', 1.5, KALIN), A_KAY = A_sec('kaynak', 'Kaynak', 'c', KAYNAK);

  /* ---------- hesap yardımcıları (Pine ile aynı tanımlar) ---------- */
  function dizi(n) { return new Float64Array(n).fill(NaN); }
  function kaynakDizi(k) {
    var n = bars.length, d = dizi(n);
    for (var i = 0; i < n; i++) { var b = bars[i]; d[i] = k === 'hl2' ? (b.h + b.l) / 2 : k === 'hlc3' ? (b.h + b.l + b.c) / 3 : b[k || 'c']; }
    return d;
  }
  function yumusat(d, n, katsayi) { // ta.rma: ilk değer basit ortalama
    var o = dizi(d.length), s = 0, say = 0, e = NaN;
    for (var i = 0; i < d.length; i++) {
      if (!isFinite(d[i])) continue;
      if (say < n) { s += d[i]; say++; if (say === n) { e = s / n; o[i] = e; } }
      else { e = d[i] * katsayi + e * (1 - katsayi); o[i] = e; }
    }
    return o;
  }
  function emaD(d, n) { // ta.ema: ilk kaynak değeriyle başlar
    var o = dizi(d.length), k = 2 / (n + 1), e = NaN;
    for (var i = 0; i < d.length; i++) { if (!isFinite(d[i])) continue; e = isFinite(e) ? d[i] * k + e * (1 - k) : d[i]; o[i] = e; }
    return o;
  }
  function rmaD(d, n) { return yumusat(d, n, 1 / n); }
  function smaD(d, n) {
    var o = dizi(d.length), s = 0, q = [];
    for (var i = 0; i < d.length; i++) { if (!isFinite(d[i])) continue; q.push(d[i]); s += d[i]; if (q.length > n) s -= q.shift(); if (q.length === n) o[i] = s / n; }
    return o;
  }
  function sapmaD(d, n) {
    var o = dizi(d.length), q = [], s = 0, s2 = 0;
    for (var i = 0; i < d.length; i++) { if (!isFinite(d[i])) continue; var v = d[i]; q.push(v); s += v; s2 += v * v; if (q.length > n) { var z = q.shift(); s -= z; s2 -= z * z; } if (q.length === n) o[i] = Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n))); }
    return o;
  }
  function atrD(n) {
    var tr = dizi(bars.length);
    for (var i = 0; i < bars.length; i++) { var b = bars[i], p = i ? bars[i - 1].c : b.c; tr[i] = Math.max(b.h - b.l, Math.abs(b.h - p), Math.abs(b.l - p)); }
    return rmaD(tr, n);
  }
  function rsiD(d, n) {
    var a = dizi(d.length), b = dizi(d.length), o = dizi(d.length);
    for (var i = 1; i < d.length; i++) { var f = d[i] - d[i - 1]; a[i] = Math.max(0, f); b[i] = Math.max(0, -f); }
    a = rmaD(a, n); b = rmaD(b, n);
    for (var k = 0; k < d.length; k++) if (isFinite(a[k])) o[k] = b[k] === 0 ? 100 : 100 - 100 / (1 + a[k] / b[k]);
    return o;
  }
  function donemNo(t, tur) { var g = Math.floor(t / 86400); if (tur === 'hafta') return Math.floor((g + 3) / 7); if (tur === 'ay') { var d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); } return g; }
  function mumHacim(b) { return (b.va || 0) + (b.vt || 0); }
  function hacimTahmini() { return !!gecmisTahmin[SEM.pazar + ':' + tf]; }

  var GST = {
    /* ---- kullanıcının kendi indikatörleri ---- */
    fy: FY_GST,
    iz: IZ_GST,
    alsat: ALSAT_GST,
    oto: OTO_GST,
    tcizgi: TC_GST,
    /* ---- akıllı para ---- */
    bolge: { ad: 'Arz / Talep Bölgeleri · OB + FVG', kisa: 'Bölgeler', grup: 'lie', not: 'Emir blokları ve boşluklar; fiyat yaklaşınca sağdan açılır, uzaklaşınca kapanır', ayar: [A_evet('ob', 'Emir bloğu (OB)', true), A_evet('fvg', 'Boşluk (FVG)', true), A_evet('mtf', 'Üst zaman dilimlerini de göster', true), A_evet('uyari', 'Yaklaşınca bildirim', true)], ciz: function (C, S) { bolgeCiz(C, S); } },
    likidite: { ad: 'Likidite · BSL / SSL / EQH / EQL', kisa: 'Likidite', grup: 'lie', not: 'Stopların biriktiği eşit tepe ve dipler; süpürülen yerler', ayar: [A_evet('mtf', 'Üst zaman dilimlerini de göster', true), A_evet('supurme', 'Süpürme işaretleri (✕)', true), A_evet('uyari', 'Yaklaşınca bildirim', true)], ciz: function (C, S) { likiditeCiz(C, S); } },
    seviye: { ad: 'Önceki Gün / Hafta / Ay', kisa: 'Önceki dönem', grup: 'lie', not: 'PDH PDL · PWH PWL · PMH PML: önceki dönemin tepe ve dipleri', ayar: [A_evet('gun', 'Gün', true), A_evet('hafta', 'Hafta', true), A_evet('ay', 'Ay', false), A_evet('uyari', 'Aşılınca bildirim', true)], ciz: function (C, S) { seviyeCiz(C, S); } },
    trend: { ad: 'Trend Özeti · çoklu zaman dilimi', kisa: 'Trend özeti', grup: 'lie', not: 'Sağ üstte küçük tablo: bu ve üst dilimlerin ana ve iç trendi', ayar: [], ciz: function (C) { trendTablo(C); } },
    kurulum: { ad: 'OB + 5d CHoCH Kurulumu', kisa: 'Kurulum', grup: 'lie', not: 'Üst dilim OB → 5 dk CHoCH → %61,8 limit → 2R. 3 yıllık test: kanıt yok', ayar: [A_evet('gecmis', 'Geçmiş işlemler', true), A_evet('uyari', 'Kurulumda bildirim', true)], ciz: function (C, S) { kurulumCiz(C, S); } },
    ote: { ad: '4 Saatlik OTE', kisa: 'OTE 4s', grup: 'lie', not: '%70,5 geri çekilme girişi. 15 coin serisi: +0,08R/işlem, zayıf kanıt', ayar: [A_evet('gecmis', 'Geçmiş işlemler', true), A_evet('uyari', 'Kurulumda bildirim', true)], ciz: function (C, S) { oteCiz(C, S); } },
    /* ---- defter ve akış ---- */
    duvar: { ad: 'Emir Duvarları', kisa: 'Duvarlar', grup: 'akis', not: 'Defterdeki en büyük bekleyen emirler sağ kenarda; tutan ve çekilen duvarlar', ayar: [A_sayi('adet', 'Her yönde kaç duvar', 3, 1, 8), A_evet('cekilen', 'Çekilen duvarları göster', true)], ciz: function (C, S) { takozCiz(C, S); } },
    gunprofil: { ad: 'Gün Seviyeleri · POC VAH VAL VWAP', kisa: 'Gün seviyeleri', grup: 'akis', not: 'Bugünün en çok işlem gören fiyatı, değer alanı ve ortalaması (Binance)', ayar: [A_evet('onceki', 'Önceki günün seviyeleri', false)], ciz: function (C, S) { gunSeviyeCiz(C, S); } },
    buyukislem: { ad: 'Büyük İşlemler', kisa: 'Büyük işlem', grup: 'akis', not: 'Pano açıkken görülen büyük piyasa emirleri ve likidasyonlar, balon olarak', ayar: [A_sec('esik', 'En küçük', 500000, [[100000, '100K$'], [300000, '300K$'], [500000, '500K$'], [1000000, '1M$'], [3000000, '3M$']]), A_evet('lik', 'Likidasyonlar (OKX)', true)], ciz: function (C, S) { buyukIslemCiz(C, S); } },
    hacim: { ad: 'Hacim', kisa: 'Hacim', grup: 'akis', not: 'Mum hacmi; istersen alış / satış ayrımıyla', ayar: [A_sec('tur', 'Görünüm', 'yon', [['yon', 'Mum yönüne göre'], ['ayrim', 'Alış / satış ayrımı']]), A_sayi('boy', 'Yükseklik (%)', 18, 5, 50), A_evet('ort', 'Ortalama (20)', true)], hesap: function () { var n = bars.length, v = dizi(n); for (var i = 0; i < n; i++) v[i] = mumHacim(bars[i]); return { v: v, ort: smaD(v, 20) }; }, ciz: function (C, S, I, D) { hacimCiz(C, S, D); }, deger: function (D, i) { var b = bars[i]; return b ? [[usd(mumHacim(b)), b.c >= b.o ? T.bull : T.bear]] : []; } },
    cvd: { ad: 'CVD · birikimli alım − satım', kisa: 'CVD', grup: 'akis', alt: true, not: 'Piyasa emriyle alınan eksi satılan (grafikteki piyasa)', ayar: [A_sec('sifir', 'Sıfırlama', 'gun', [['gun', 'Her gün'], ['hafta', 'Her hafta'], ['yok', 'Sıfırlama yok']]), A_renk('renk', 'Renk', 'mavi'), A_KAL], hesap: function (S) { var n = bars.length, o = dizi(n), s = 0, d0 = null; for (var i = 0; i < n; i++) { var dn = S.sifir === 'yok' ? 0 : donemNo(bars[i].ts || bars[i].t, S.sifir); if (dn !== d0) { s = 0; d0 = dn; } s += (bars[i].va || 0) - (bars[i].vt || 0); o[i] = s; } return { c: o }; }, seri: [{ k: 'c', renk: 'renk', kal: 'kal' }], bicim: usd, cizgi: [0], uyar: function () { return hacimTahmini() ? 'geçmişte alış/satış ayrımı yok; yalnız canlı mumlar güvenilir' : ''; } },
    /* ---- temel ---- */
    ema: { ad: 'EMA · üstel ortalama', kisa: 'EMA', grup: 'temel', coklu: true, sonraki: { n: [20, 50, 200, 9, 100], renk: ['mavi', 'turuncu', 'violet', 'mint', 'amber'] }, not: 'Son fiyatlara daha çok ağırlık veren ortalama', baslik: function (S) { return 'EMA ' + S.n; }, ayar: [A_sayi('n', 'Uzunluk', 20, 1, 1000), A_KAY, A_renk('renk', 'Renk', 'mavi'), A_KAL], hesap: function (S) { return { c: emaD(kaynakDizi(S.kaynak), S.n) }; }, seri: [{ k: 'c', renk: 'renk', kal: 'kal' }] },
    sma: { ad: 'SMA · basit ortalama', kisa: 'SMA', grup: 'temel', coklu: true, sonraki: { n: [20, 50, 200, 100], renk: ['turuncu', 'mavi', 'violet', 'mint'] }, not: 'Son N kapanışın düz ortalaması', baslik: function (S) { return 'SMA ' + S.n; }, ayar: [A_sayi('n', 'Uzunluk', 20, 1, 1000), A_KAY, A_renk('renk', 'Renk', 'turuncu'), A_KAL], hesap: function (S) { return { c: smaD(kaynakDizi(S.kaynak), S.n) }; }, seri: [{ k: 'c', renk: 'renk', kal: 'kal' }] },
    vwap: { ad: 'VWAP · hacim ağırlıklı ortalama', kisa: 'VWAP', grup: 'temel', not: 'Gün / hafta / ay başından beri ortalama işlem fiyatı, ±1 ve ±2 sapma', baslik: function (S) { return 'VWAP ' + { gun: 'gün', hafta: 'hafta', ay: 'ay' }[S.donem]; }, ayar: [A_sec('donem', 'Başlangıç', 'gun', [['gun', 'Gün (00:00 UTC)'], ['hafta', 'Hafta'], ['ay', 'Ay']]), A_sec('bant', 'Sapma bandı', 0, [[0, 'Yok'], [1, '±1'], [2, '±1 ve ±2']]), A_renk('renk', 'Renk', 'amber'), A_KAL], hesap: vwapHesap, seri: [{ k: 'u2', renk: 'renk', kal: 1, sil: 0.35 }, { k: 'u1', renk: 'renk', kal: 1, sil: 0.5 }, { k: 'c', renk: 'renk', kal: 'kal' }, { k: 'a1', renk: 'renk', kal: 1, sil: 0.5 }, { k: 'a2', renk: 'renk', kal: 1, sil: 0.35 }] },
    bb: { ad: 'Bollinger Bantları', kisa: 'BB', grup: 'temel', not: 'Ortalama ± sapma; bant dışı = gerilmiş fiyat', baslik: function (S) { return 'BB ' + S.n + ' ' + S.k; }, ayar: [A_sayi('n', 'Uzunluk', 20, 2, 500), A_sayi('k', 'Sapma', 2, 0.5, 5, 0.1), A_KAY, A_renk('renk', 'Renk', 'mavi')], hesap: function (S) { var d = kaynakDizi(S.kaynak), o = smaD(d, S.n), s = sapmaD(d, S.n), u = dizi(d.length), a = dizi(d.length); for (var i = 0; i < d.length; i++) { u[i] = o[i] + S.k * s[i]; a[i] = o[i] - S.k * s[i]; } return { c: o, u: u, a: a }; }, seri: [{ k: 'u', renk: 'renk', kal: 1 }, { k: 'c', renk: 'renk', kal: 1, sil: 0.55 }, { k: 'a', renk: 'renk', kal: 1 }], bant: ['u', 'a'] },
    st: { ad: 'Supertrend', kisa: 'Supertrend', grup: 'temel', not: 'ATR\'ye göre iz süren trend çizgisi', baslik: function (S) { return 'Supertrend ' + S.n + ' ' + S.k; }, ayar: [A_sayi('n', 'ATR uzunluğu', 10, 1, 200), A_sayi('k', 'Çarpan', 3, 0.5, 10, 0.1), A_KAL], hesap: stHesap, seri: [{ k: 'y', renk: '*bull', kal: 'kal' }, { k: 'd', renk: '*bear', kal: 'kal' }] },
    rsi: { ad: 'RSI · göreli güç', kisa: 'RSI', grup: 'temel', alt: true, not: '70 üstü aşırı alım, 30 altı aşırı satım', baslik: function (S) { return 'RSI ' + S.n; }, ayar: [A_sayi('n', 'Uzunluk', 14, 2, 200), A_KAY, A_sayi('ort', 'Ortalama (0 = yok)', 14, 0, 200), A_renk('renk', 'Renk', 'violet'), A_KAL], hesap: function (S) { var r = rsiD(kaynakDizi(S.kaynak), S.n); return { c: r, o: S.ort > 0 ? smaD(r, S.ort) : dizi(r.length) }; }, seri: [{ k: 'o', renk: '*amber', kal: 1 }, { k: 'c', renk: 'renk', kal: 'kal' }], sabit: [0, 100], cizgi: [30, 50, 70], bantSabit: [30, 70], bicim: function (v) { return v.toFixed(1); } },
    macd: { ad: 'MACD', kisa: 'MACD', grup: 'temel', alt: true, not: 'Hızlı ve yavaş ortalama farkı, sinyal ve histogram', baslik: function (S) { return 'MACD ' + S.h + ' ' + S.y + ' ' + S.s; }, ayar: [A_sayi('h', 'Hızlı', 12, 1, 200), A_sayi('y', 'Yavaş', 26, 2, 400), A_sayi('s', 'Sinyal', 9, 1, 100), A_KAY], hesap: function (S) { var d = kaynakDizi(S.kaynak), a = emaD(d, S.h), b = emaD(d, S.y), m = dizi(d.length), hs = dizi(d.length); for (var i = 0; i < d.length; i++) m[i] = a[i] - b[i]; var sg = emaD(m, S.s); for (var k = 0; k < d.length; k++) hs[k] = m[k] - sg[k]; return { h: hs, m: m, s: sg }; }, seri: [{ k: 'm', renk: '*mavi', kal: 1.4 }, { k: 's', renk: '*turuncu', kal: 1.4 }], histo: 'h', cizgi: [0], bicim: function (v) { return fmtPx(v); } }
  };
  function vwapHesap(S) {
    var n = bars.length, o = { c: dizi(n), u1: dizi(n), a1: dizi(n), u2: dizi(n), a2: dizi(n) }, sv = 0, sp = 0, sp2 = 0, d0 = null, bant = +S.bant;
    for (var i = 0; i < n; i++) {
      var b = bars[i], dn = donemNo(b.ts || b.t, S.donem), v = mumHacim(b), p = (b.h + b.l + b.c) / 3;
      if (dn !== d0) { sv = sp = sp2 = 0; d0 = dn; }
      if (v > 0) { sv += v; sp += v * p; sp2 += v * p * p; }
      if (!(sv > 0)) continue;
      var m = sp / sv, s = Math.sqrt(Math.max(0, sp2 / sv - m * m)); o.c[i] = m;
      if (bant >= 1) { o.u1[i] = m + s; o.a1[i] = m - s; }
      if (bant >= 2) { o.u2[i] = m + 2 * s; o.a2[i] = m - 2 * s; }
    }
    return o;
  }
  function stHesap(S) {
    var n = bars.length, at = atrD(S.n), y = dizi(n), d = dizi(n), ub = NaN, ab = NaN, yon = 1;
    for (var i = 0; i < n; i++) {
      var b = bars[i], m = (b.h + b.l) / 2; if (!isFinite(at[i])) continue;
      var u0 = m + S.k * at[i], a0 = m - S.k * at[i], pc = i ? bars[i - 1].c : b.c;
      var u1 = !isFinite(ub) || u0 < ub || pc > ub ? u0 : ub, a1 = !isFinite(ab) || a0 > ab || pc < ab ? a0 : ab;
      if (isFinite(ub)) yon = yon > 0 ? (b.c < a1 ? -1 : 1) : (b.c > u1 ? 1 : -1);
      ub = u1; ab = a1;
      if (yon > 0) y[i] = a1; else d[i] = u1;
    }
    return { y: y, d: d };
  }

  /* ---------- grafikteki örnekler ---------- */
  var gstRun = {};
  // eski "Piyasa Yapısı" yerini Followoney'e, Ağaçorman yerini Followoney Al-Sat'a bıraktı: grafikte ya da favoride varsa çevrilir
  if (Array.isArray(ui.gst)) ui.gst.forEach(function (I) { if (I && I.tur === 'yapi') { I.tur = 'fy'; I.ayar = {}; } if (I && I.tur === 'agac') { I.tur = 'alsat'; I.ayar = {}; } });
  if (Array.isArray(ui.favGst)) { ui.favGst = ui.favGst.map(function (k) { return k === 'yapi' ? 'fy' : k === 'agac' ? 'alsat' : k; }).filter(function (k, i, l) { return l.indexOf(k) === i; }); }
  ui.gst = Array.isArray(ui.gst) ? ui.gst.filter(function (I) { return I && GST[I.tur]; }) : [];
  if (!Array.isArray(ui.favGst)) ui.favGst = ['fy', 'bolge', 'likidite', 'duvar', 'hacim', 'ema', 'vwap'];
  // kullanıcının istediği yeni indikatör bir kez favorilerin başına konur (sonra çıkarırsa geri gelmez)
  if (!ui.yeniGst || typeof ui.yeniGst !== 'object') ui.yeniGst = {};
  if (!ui.silGst || typeof ui.silGst !== 'object') ui.silGst = {};
  ['tcizgi', 'oto', 'iz', 'alsat', 'fy'].forEach(function (k) { if (ui.yeniGst[k]) return; ui.yeniGst[k] = 1; ui.favGst = [k].concat(ui.favGst.filter(function (z) { return z !== k; })); });
  function gstAyar(I) { var o = {}; GST[I.tur].ayar.forEach(function (a) { if (a.k) o[a.k] = I.ayar && I.ayar[a.k] !== undefined ? I.ayar[a.k] : a.v; }); return o; }
  function gstVar(tur) { return ui.gst.some(function (I) { return I.tur === tur; }); }
  /** uyarılar: indikatör grafikteyse ve "bildirim" açıksa */
  function gstUyari(tur) { return ui.gst.some(function (I) { return I.tur === tur && !I.gizli && gstAyar(I).uyari !== false; }); }
  function gstBaslik(I) { var g = GST[I.tur]; return g.baslik ? g.baslik(gstAyar(I)) : g.kisa; }
  function gstEkle(tur) {
    var g = GST[tur]; if (!g) return null;
    if (!g.coklu && gstVar(tur)) return null;
    if (g.alt && altListe().length >= 4) { anlat('altDolu' + simdi(), 'En fazla 4 alt bölme açılabilir', T.amber, 1, 0); return null; }
    var I = { id: 'g' + simdi() + Math.floor(Math.random() * 1e4), tur: tur, ayar: {}, gizli: false }, kac0 = ui.gst.filter(function (x) { return x.tur === tur; }).length;
    if (g.sonraki) for (var k in g.sonraki) I.ayar[k] = g.sonraki[k][kac0 % g.sonraki[k].length];
    ui.gst.push(I); gstDegisti(); ipucuIlk(tur);
    return I;
  }
  function gstSil(id) { ui.gst = ui.gst.filter(function (I) { return I.id !== id; }); delete gstRun[id]; gstDegisti(); }
  function gstTurSil(tur) { ui.gst = ui.gst.filter(function (I) { return I.tur !== tur; }); gstDegisti(); }
  function gstGizle(id) { var I = ui.gst.find(function (x) { return x.id === id; }); if (I) { I.gizli = !I.gizli; gstDegisti(); } }
  /** listeden silme: indikatör pencereden, favorilerden ve grafikten kalkar; "Silinenler" bölümünden geri getirilir */
  function gstKatalog() { return Object.keys(GST).filter(function (k) { return !ui.silGst[k]; }); }
  function gstListedenSil(tur) { if (!GST[tur]) return; ui.silGst[tur] = 1; ui.favGst = ui.favGst.filter(function (k) { return k !== tur; }); ui.gst = ui.gst.filter(function (I) { return I.tur !== tur; }); gstDegisti(); }
  function gstGeriGetir(tur) { delete ui.silGst[tur]; gstDegisti(); }
  function gstFav(tur) { var i = ui.favGst.indexOf(tur); if (i >= 0) ui.favGst.splice(i, 1); else ui.favGst.push(tur); uiKaydet(); kabukYenile(); }
  function gstDegisti() { uiKaydet(); lejAn = ''; bolgeGor = {}; kabukYenile(); istek(true); }
  function altListe() { return ui.gst.filter(function (I) { return GST[I.tur].alt && !I.gizli; }); }
  function gstVeri(I, S) {
    var g = GST[I.tur]; if (!g.hesap) return null;
    var b = bars[bars.length - 1], an = !b ? '' : bars.length + ':' + bars[0].t + ':' + b.t + ':' + b.c + ':' + b.h + ':' + b.l + ':' + (b.va || 0) + ':' + (b.vt || 0) + (g.surum ? g.surum() : '') + JSON.stringify(S), r = gstRun[I.id] || (gstRun[I.id] = {});
    if (r.an !== an) { r.an = an; r.D = g.hesap(S, I); }
    return r.D;
  }
  function renkCoz(v, S) {
    if (typeof v !== 'string') return T.mavi;
    if (v.charAt(0) === '*') return T[v.slice(1)] || T.mavi;
    if (S && S[v] !== undefined) v = S[v];
    return v.charAt(0) === '#' ? v : T[v] || T.mavi;
  }

  /* ---------- çizim ---------- */
  function seriCiz(C, d, renk, kal, sil, yf) {
    var g = C.g, acik = false;
    g.strokeStyle = renk; g.lineWidth = kal; g.globalAlpha = sil || 1; g.setLineDash([]); g.lineJoin = 'round';
    g.beginPath();
    for (var i = Math.max(0, C.i0 - 1); i <= Math.min(d.length - 1, C.i1 + 1); i++) {
      var v = d[i], yy = isFinite(v) ? yf(v) : NaN;
      if (!isFinite(yy)) { acik = false; continue; }
      if (acik) g.lineTo(C.x(bars[i].t), yy); else { g.moveTo(C.x(bars[i].t), yy); acik = true; }
    }
    g.stroke(); g.globalAlpha = 1;
  }
  function bantDoldur(C, u, a, renk, yf) {
    var g = C.g, ilk = true, geri = [];
    g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, 0.06); g.beginPath();
    for (var i = Math.max(0, C.i0 - 1); i <= Math.min(u.length - 1, C.i1 + 1); i++) { var y1 = yf(u[i]), y2 = yf(a[i]); if (!isFinite(y1) || !isFinite(y2)) continue; var xx = C.x(bars[i].t); if (ilk) { g.moveTo(xx, y1); ilk = false; } else g.lineTo(xx, y1); geri.push([xx, y2]); }
    for (var k = geri.length - 1; k >= 0; k--) g.lineTo(geri[k][0], geri[k][1]);
    if (!ilk) { g.closePath(); g.fill(); }
  }
  function gstCiz(C, I) {
    var G = GST[I.tur], S = gstAyar(I), D = gstVeri(I, S);
    if (G.bant && D) bantDoldur(C, D[G.bant[0]], D[G.bant[1]], renkCoz('renk', S), C.y);
    if (G.seri && D) G.seri.forEach(function (s) { seriCiz(C, D[s.k], renkCoz(s.renk, S), typeof s.kal === 'string' ? S[s.kal] : s.kal, s.sil, C.y); });
    if (G.ciz) G.ciz(C, S, I, D);
  }
  /** alt bölme (RSI, MACD, CVD…): opak zemin, kendi ölçeği, kendi ekseni */
  function altCiz(C, I, P) {
    var G = GST[I.tur], S = gstAyar(I), D = gstVeri(I, S), g = C.g, lo = Infinity, hi = -Infinity;
    g.fillStyle = T.zemin; g.fillRect(0, P.y0, C.hostW, P.y1 - P.y0);
    g.fillStyle = T.cizgi; g.fillRect(0, P.y0, C.hostW, 1); g.fillStyle = T.cizgi2; g.fillRect(C.paneW, P.y0, 1, P.y1 - P.y0);
    var top = P.y0 + 6, alt = P.y1 - 6;
    if (G.sabit) { lo = G.sabit[0]; hi = G.sabit[1]; }
    else if (D) {
      var ds = (G.seri || []).map(function (s) { return D[s.k]; }); if (G.histo) ds.push(D[G.histo]);
      ds.forEach(function (d) { for (var i = Math.max(0, C.i0); i <= Math.min(d.length - 1, C.i1); i++) if (isFinite(d[i])) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; } });
      (G.histo ? [0] : []).forEach(function (z) { lo = Math.min(lo, z); hi = Math.max(hi, z); });
    }
    if (!(hi > lo)) { if (isFinite(lo)) { hi = lo + Math.max(1e-9, Math.abs(lo) * 0.01); lo -= hi - lo; } else { lo = 0; hi = 1; } }
    P.lo = lo; P.hi = hi; P.bicim = G.bicim || fmtPx;
    P.y = function (v) { return isFinite(v) ? alt - (v - lo) / (hi - lo) * (alt - top) : NaN; };
    P.v = function (yy) { return lo + (alt - yy) / (alt - top) * (hi - lo); };
    g.save(); g.beginPath(); g.rect(0, P.y0 + 1, C.paneW, P.y1 - P.y0 - 1); g.clip();
    if (G.bantSabit) { g.fillStyle = rgba(renkCoz('renk', S).charAt(0) === '#' ? renkCoz('renk', S) : T.violet, 0.06); var b1 = P.y(G.bantSabit[1]), b0 = P.y(G.bantSabit[0]); g.fillRect(0, b1, C.paneW, b0 - b1); }
    (G.cizgi || []).forEach(function (z) { if (z < lo || z > hi) return; g.strokeStyle = notr(0.35); g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, P.y(z)); g.lineTo(C.paneW, P.y(z)); g.stroke(); g.setLineDash([]); });
    if (G.histo && D) { var h = D[G.histo], w = Math.max(1, C.spacing * 0.7), y0 = P.y(0); for (var i = Math.max(1, C.i0); i <= Math.min(h.length - 1, C.i1); i++) { if (!isFinite(h[i])) continue; var yy = P.y(h[i]), art = h[i] >= h[i - 1]; g.fillStyle = rgba(h[i] >= 0 ? T.bull : T.bear, art === (h[i] >= 0) ? 0.85 : 0.4); g.fillRect(C.x(bars[i].t) - w / 2, Math.min(y0, yy), w, Math.max(1, Math.abs(yy - y0))); } }
    if (D) (G.seri || []).forEach(function (s) { seriCiz(C, D[s.k], renkCoz(s.renk, S), typeof s.kal === 'string' ? S[s.kal] : s.kal, s.sil, P.y); });
    g.restore();
    // eksen
    g.font = '500 10.5px ' + T.font; g.textBaseline = 'middle'; g.textAlign = 'left';
    var et = G.cizgi && G.sabit ? G.cizgi : [lo + (hi - lo) * 0.15, lo + (hi - lo) * 0.5, lo + (hi - lo) * 0.85];
    et.forEach(function (z) { g.fillStyle = T.ikincil; g.fillText(P.bicim(z), C.paneW + 6, P.y(z)); });
    if (D && G.seri) { // son değer etiketi
      var sn = G.seri[G.seri.length - 1], dz = D[sn.k], v = dz[dz.length - 1]; if (G.histo) { sn = G.seri[0]; v = D[sn.k][D[sn.k].length - 1]; }
      if (isFinite(v)) { var ye = clamp(P.y(v), P.y0 + 9, P.y1 - 9), rk = renkCoz(sn.renk, S); g.fillStyle = rk; g.fillRect(C.paneW + 1, ye - 8, C.hostW - C.paneW - 1, 16); g.fillStyle = T.ters; g.font = '700 10.5px ' + T.font; g.fillText(P.bicim(v), C.paneW + 6, ye + 0.5); }
    }
  }
  function hacimCiz(C, S, D) {
    var g = C.g, h = (C.yAlt) * S.boy / 100, enb = 0, i;
    for (i = C.i0; i <= C.i1; i++) if (D.v[i] > enb) enb = D.v[i];
    if (!(enb > 0)) return;
    var w = Math.max(1, C.spacing * 0.76), yf = function (v) { return C.yAlt - v / enb * h; };
    for (i = C.i0; i <= C.i1; i++) {
      var b = bars[i], v = D.v[i]; if (!b || !(v > 0)) continue;
      var xx = C.x(b.t) - w / 2, ht = v / enb * h;
      if (S.tur === 'ayrim' && !hacimTahmini()) { var al = (b.va || 0) / enb * h; g.fillStyle = rgba(T.bull, 0.42); g.fillRect(xx, C.yAlt - al, w, al); g.fillStyle = rgba(T.bear, 0.42); g.fillRect(xx, C.yAlt - ht, w, ht - al); }
      else { g.fillStyle = rgba(b.c >= b.o ? T.bull : T.bear, 0.34); g.fillRect(xx, C.yAlt - ht, w, ht); }
    }
    if (S.ort) seriCiz(C, D.ort, T.amber, 1, 0.9, yf);
  }
  function gunSeviyeCiz(C, S) {
    seviyeler().forEach(function (s) {
      var onc = s[0].charAt(0) === 'ö'; if (onc && !S.onceki) return;
      if (s[1] < C.pLo || s[1] > C.pHi) return;
      var yy = C.y(s[1]); if (!sonlu(yy)) return;
      var g = C.g, rk = s[2].charAt(0) === '#' ? s[2] : T.amber;
      g.strokeStyle = rk; g.globalAlpha = onc ? 0.4 : 0.7; g.lineWidth = s[0] === 'POC' ? 1.4 : 1; g.setLineDash(s[0] === 'POC' ? [] : [5, 4]);
      g.beginPath(); g.moveTo(0, yy); g.lineTo(C.xr, yy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      sagYaz(C, yy - 7, s[0] + ' ' + fmtPx(s[1]), rk, 8.5, 0.7);
    });
  }
  function buyukIslemCiz(C, S) {
    var g = C.g, es = esikUsd(+S.esik);
    var bal = function (t, p, u, renk, kare) {
      var xx = C.x(zdTaban(tf, t / 1000) + tzOff), yy = C.y(p); if (!sonlu(xx, yy) || xx < 0 || xx > C.xr) return;
      var r = clamp(Math.sqrt(u / es) * 4, 4, 18);
      g.fillStyle = rgba(renk, 0.22); g.strokeStyle = rgba(renk, 0.9); g.lineWidth = 1.2; g.beginPath();
      if (kare) g.rect(xx - r * 0.8, yy - r * 0.8, r * 1.6, r * 1.6); else g.arc(xx, yy, r, 0, Math.PI * 2);
      g.fill(); g.stroke();
      if (u >= es * 4) etiket(g, xx, yy, usd(u), T.text, 'center', 8, 0);
    };
    buyuk.forEach(function (b) { if (b.usd >= es) bal(b.t, b.px, b.usd, b.side > 0 ? T.bull : T.bear); });
    if (S.lik) liks.forEach(function (l) { if (l.usd >= es * 0.3) bal(l.t, l.px, l.usd, T.amber, true); });
  }
  function trendTablo(C) {
    var g = C.g, l = [[zdYaz(tf), yapi.trend, icYapi.trend]];
    mtfSecim(tf, 'otomatik').forEach(function (key) { var m = mtf[key]; if (m && m.sec > tf) l.push([zdYaz(m.sec), m.bolge ? m.bolge.trend : 0, m.bolge ? m.bolge.icTrend : 0]); });
    var w = 118, sh = 17, yr = panelYer(C, 'sagust', w, l.length * sh + 22), x = yr.x, y = yr.y;
    kutu(g, x, y, w, l.length * sh + 22, 5); g.fillStyle = zem(0.88); g.fill(); g.strokeStyle = T.cizgi; g.lineWidth = 1; g.stroke();
    g.font = '700 9px ' + T.font; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = T.soluk;
    g.fillText('DİLİM', x + 9, y + 11); g.fillText('ANA', x + 54, y + 11); g.fillText('İÇ', x + 92, y + 11);
    l.forEach(function (r, i) {
      var yy = y + 22 + i * sh + sh / 2 - 2; g.font = '600 10.5px ' + T.font; g.fillStyle = T.text; g.fillText(r[0], x + 9, yy);
      [[r[1], 54], [r[2], 92]].forEach(function (z) { g.fillStyle = z[0] > 0 ? T.bull : z[0] < 0 ? T.bear : T.soluk; g.fillText(z[0] > 0 ? '▲' : z[0] < 0 ? '▼' : '–', x + z[1], yy); });
    });
  }

  /* ---------- lejant: sol üstte sembol + indikatör satırları (üstüne gelince göz, ayar, sil) ---------- */
  var lej = null, lejAn = '', lejSat = {}, altEl = {}, fareT = null, fareP = null, altBolge = [];
  function lejKur(host) {
    lej = el('div', 'lie-lej'); lej.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    host.appendChild(lej); lejAn = ''; altEl = {};
  }
  function gstTablolu(tur) { return GST[tur].ayar.some(function (a) { return a.k === 'panel'; }); }
  function lejSatir(I) {
    var r = el('div', 'lr' + (I.gizli ? ' gizli' : '')), ad = el('span', 'ad', kac(gstBaslik(I))), dg = el('span', 'dg'), bt = el('span', 'bt'), tut = el('span', 'tut', svg('<path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01"/>'));
    tut.title = 'Sürükle: sırala (ya da adına basılı tut)'; tut.addEventListener('pointerdown', function (ev) { if (ev.button === 0) lejSurukle(r, I, ev); });
    ad.addEventListener('pointerdown', function (ev) { if (ev.button !== 0) return; var x0 = ev.clientX, y0 = ev.clientY, zam = setTimeout(function () { birak(); lejSurukle(r, I, ev); }, 320), kay = function (e2) { if (Math.abs(e2.clientX - x0) + Math.abs(e2.clientY - y0) > 6) birak(); }, birak = function () { clearTimeout(zam); W.removeEventListener('pointermove', kay, true); W.removeEventListener('pointerup', birak, true); }; W.addEventListener('pointermove', kay, true); W.addEventListener('pointerup', birak, true); });
    var dug = function (ik, baslik, fn, sinif) { var b = el('button', sinif || '', svg(ik)); b.title = baslik; b.onclick = function (ev) { ev.stopPropagation(); fn(b); }; bt.appendChild(b); };
    dug(IKON.carpi, 'Grafikten sil', function () { gstSil(I.id); });
    if (GST[I.tur].ayar.length) dug(IK.ayar, 'Ayarlar', function () { gstAyarAc(I); });
    dug(I.gizli ? IKON.gozKapali : IKON.goz, I.gizli ? 'Göster' : 'Gizle', function () { gstGizle(I.id); });
    if (gstTablolu(I.tur) && !I.gizli) { var tg = !panelVar(gstAyar(I), I); dug(IKON.tablo, tg ? 'Tabloyu göster' : 'Tabloyu gizle', function () { panelDegis(I, tg ? 'acik' : 'gizli'); }, tg ? 'kal soluk' : ''); }
    if (IPUCU[I.tur]) dug(IKON.lamba, 'İpucu: nedir, nasıl kullanılır', function () { ipucuAc(I.tur); });
    ad.title = GST[I.tur].ad + (GST[I.tur].ayar.length ? ' — çift tık: ayarlar' : '');
    ad.addEventListener('dblclick', function () { if (GST[I.tur].ayar.length) gstAyarAc(I); });
    r.appendChild(tut); r.appendChild(ad); r.appendChild(dg); r.appendChild(bt);
    lejSat[I.id] = dg;
    return r;
  }
  /** gösterge satırını sürükle: bırakınca sıra değişir (çizim sırası da: listede üstteki önce çizilir) */
  function lejSurukle(r, I, e) {
    if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation();
    var sat = [].slice.call(lej.children).filter(function (x) { return x.classList && x.classList.contains('lr'); }), bas = sat.indexOf(r); if (bas < 0 || sat.length < 2) return;
    var orta = sat.map(function (x) { var q = x.getBoundingClientRect(); return q.top + q.height / 2; }), y0 = e.clientY, hedef = bas, digerleri = sat.filter(function (x) { return x !== r; });
    r.classList.add('surukle'); document.body.style.cursor = 'grabbing';
    var har = function (e2) {
      r.style.transform = 'translateY(' + Math.round(e2.clientY - y0) + 'px)';
      hedef = 0; for (var i = 0; i < sat.length; i++) if (i !== bas && e2.clientY > orta[i]) hedef++;
      digerleri.forEach(function (x, i) { x.classList.toggle('yerUst', i === hedef && hedef !== bas); x.classList.toggle('yerAlt', hedef === digerleri.length && i === digerleri.length - 1 && hedef !== bas); });
    };
    var bir = function () {
      W.removeEventListener('pointermove', har, true); W.removeEventListener('pointerup', bir, true); document.body.style.cursor = '';
      r.style.transform = ''; r.classList.remove('surukle'); digerleri.forEach(function (x) { x.classList.remove('yerUst', 'yerAlt'); });
      if (hedef !== bas) gstSirala(I.id, hedef);
    };
    W.addEventListener('pointermove', har, true); W.addEventListener('pointerup', bir, true);
  }
  function gstSirala(id, yeni) {
    var ust = ui.gst.filter(function (I) { return !GST[I.tur].alt || I.gizli; }), I = ust.filter(function (x) { return x.id === id; })[0]; if (!I) return;
    ust.splice(ust.indexOf(I), 1); ust.splice(clamp(yeni, 0, ust.length), 0, I);
    var q = 0; ui.gst = ui.gst.map(function (x) { return !GST[x.tur].alt || x.gizli ? ust[q++] : x; });
    gstDegisti();
  }
  function lejYenile(C) {
    if (!lej) return;
    var ust = ui.gst.filter(function (I) { return !GST[I.tur].alt || I.gizli; }), an = JSON.stringify(ui.gst) + ui.lejKapali + ui.panelGizli + SEM.pazar;
    if (an !== lejAn) {
      lejAn = an; lej.innerHTML = ''; lejSat = {};
      for (var k in altEl) altEl[k].remove(); altEl = {};
      var s0 = el('div', 'l0'); s0.innerHTML = '<b></b><span class="nk"></span><span class="ohlc"></span>'; lej.appendChild(s0);
      if (ust.length) {
        if (!ui.lejKapali) ust.forEach(function (I) { lej.appendChild(lejSatir(I)); });
        var kat = el('button', 'kat', svg(ui.lejKapali ? IKON.asagi : IKON.yukari) + (ui.lejKapali ? '<span>' + ust.length + '</span>' : '')); kat.title = ui.lejKapali ? 'İndikatör adlarını göster' : 'İndikatör adlarını gizle';
        kat.onclick = function () { ui.lejKapali = !ui.lejKapali; uiKaydet(); istek(true); };
        var kr = el('div', 'kats'); kr.appendChild(kat);
        if (ust.some(function (I) { return gstTablolu(I.tur) && !I.gizli; })) { var tb = el('button', 'kat' + (ui.panelGizli ? ' kapali' : ''), svg(IKON.tablo)); tb.title = ui.panelGizli ? 'Bütün tabloları göster' : 'Bütün tabloları gizle'; tb.onclick = function () { ui.panelGizli = !ui.panelGizli; if (!ui.panelGizli) ui.gst.forEach(function (I) { if (I.pn === 'gizli') I.pn = 'kucuk'; }); gstDegisti(); }; kr.appendChild(tb); }
        lej.appendChild(kr);
      }
      altListe().forEach(function (I) {
        var b = el('div', 'lie-altbas lie-lej'); b.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); b.appendChild(lejSatir(I)); lej.parentNode.appendChild(b); altEl[I.id] = b;
        var t = el('div', 'lie-alt-tut'); t.title = 'Sürükle: bölme yüksekliği'; lej.parentNode.appendChild(t); altEl[I.id + 't'] = t; altTutOlay(t, I);
      });
    }
    altBolge.forEach(function (P) { var b = altEl[P.I.id], t = altEl[P.I.id + 't']; if (b) b.style.top = Math.round(P.y0 + 4) + 'px'; if (t) { t.style.top = Math.round(P.y0 - 3) + 'px'; t.style.width = C.hostW + 'px'; } });
    // değerler
    var idx = bars.length - 1;
    if (fareT !== null) { var lo = 0, hi = bars.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (bars[mid].t <= fareT) lo = mid; else hi = mid - 1; } if (bars.length) idx = lo; }
    var b0 = bars[idx], s = lej.children && lej.children[0];
    if (b0 && s && s.children && s.children.length) {
      var onceki = idx > 0 ? bars[idx - 1].c : b0.o, fark = b0.c - onceki, rk = b0.c >= b0.o ? 'var(--l-b)' : 'var(--l-r)';
      var VK = mumKaynagi(SEM.pazar); s.children[0].textContent = SEM.ad + ' · ' + zdYaz(tf) + ' · ' + borsaAdi(SEM.borsa) + (VK && VK.vekil && VK.borsa ? ' (geçmiş ' + borsaAdi(VK.borsa) + ')' : '');
      s.children[1].className = 'nk' + (simdi() - sonCagri < 15000 ? ' ok' : '');
      s.children[2].innerHTML = [['A', b0.o], ['Y', b0.h], ['D', b0.l], ['K', b0.c]].map(function (z) { return '<i>' + z[0] + '</i><em style="color:' + rk + '">' + fmtPx(z[1]) + '</em>'; }).join('') + '<em style="color:' + (fark >= 0 ? 'var(--l-b)' : 'var(--l-r)') + '">' + (fark >= 0 ? '+' : '−') + fmtPx(Math.abs(fark)) + ' (' + (fark >= 0 ? '+' : '−') + (onceki > 0 ? Math.abs(fark / onceki * 100) : 0).toFixed(2) + '%)</em>';
    }
    ui.gst.forEach(function (I) {
      var d = lejSat[I.id]; if (!d || I.gizli) return;
      var G = GST[I.tur], S = gstAyar(I), D = G.hesap ? gstVeri(I, S) : null, p = [];
      if (G.deger && D) p = G.deger(D, idx);
      else if (D && G.seri) G.seri.forEach(function (q) { var v = D[q.k][idx]; if (isFinite(v)) p.push([(G.bicim || fmtPx)(v), renkCoz(q.renk, S)]); });
      var h = p.map(function (z) { return '<em style="color:' + z[1] + '">' + kac(z[0]) + '</em>'; }).join(''), uy = G.uyar ? G.uyar() : '';
      if (uy) h += '<em class="uy" title="' + kac(uy) + '">⚠ ' + kac(uy) + '</em>';
      if (d.__h !== h) { d.__h = h; d.innerHTML = h; }
    });
  }
  function altTutOlay(t, I) {
    t.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var y0 = ev.clientY, p0 = I.pay || 0.19, H = (sonC && sonC.paneH) || 600;
      var har = function (e2) { I.pay = clamp(p0 + (y0 - e2.clientY) / H, 0.08, 0.45); istek(true); };
      var bir = function () { W.removeEventListener('pointermove', har, true); W.removeEventListener('pointerup', bir, true); uiKaydet(); };
      W.addEventListener('pointermove', har, true); W.addEventListener('pointerup', bir, true);
    });
  }

  /* ---------- indikatör penceresi ---------- */
  function gstPencere(basKat) {
    modalAc('lie-gp', function (e, kapat) {
      var kat = basKat || (ui.favGst.length ? 'fav' : 'hepsi'), q = '';
      e.innerHTML = '<div class="mb"><b>İndikatörler</b><button class="kp">' + svg(IKON.carpi) + '</button></div><div class="ma">' + svg(IKON.ara) + '<input placeholder="İndikatör ara: CHoCH, EMA, hacim…" spellcheck="false"></div><div class="mg"><div class="mk"></div><div class="ml"></div></div><div class="ms"><span>' + svg(IKON.lamba) + 'Yeni indikatör eklenince ipucunu göster</span><button class="anah' + (ui.ipucu.kapali ? '' : ' acik') + '" role="switch"><i></i></button></div>';
      var inp = e.querySelector('input'), mk0 = e.querySelector('.mk'), ml = e.querySelector('.ml');
      e.querySelector('.kp').onclick = kapat;
      var ipA = e.querySelector('.ms .anah'); if (ipA) ipA.onclick = function () { ui.ipucu.kapali = !ui.ipucu.kapali; uiKaydet(); ipA.classList.toggle('acik', !ui.ipucu.kapali); };
      var yaz = function () {
        mk0.innerHTML = '';
        [['fav', '★ Favoriler', ui.favGst.length], ['ekli', 'Grafikte', ui.gst.length], null].concat([['hepsi', 'Hepsi', gstKatalog().length]], GST_GRUP.map(function (g) { return [g[0], g[1], gstKatalog().filter(function (k) { return GST[k].grup === g[0]; }).length]; }), Object.keys(ui.silGst).length ? [null, ['silinen', 'Silinenler', Object.keys(ui.silGst).length]] : []).forEach(function (k) {
          if (!k) { mk0.appendChild(el('div', 'cz')); return; }
          var b = el('button', k[0] === kat && !q ? 'secili' : '', '<span>' + kac(k[1]) + '</span><i>' + k[2] + '</i>'); b.onclick = function () { kat = k[0]; q = ''; inp.value = ''; yaz(); }; mk0.appendChild(b);
        });
        ml.innerHTML = '';
        if (kat === 'ekli' && !q) {
          if (!ui.gst.length) ml.appendChild(el('div', 'bos', 'Grafikte indikatör yok. Soldan bir grup seç, satıra tıkla.'));
          else { var hk = el('button', 'hk', svg(IKON.sil) + '<span>Hepsini grafikten sil</span>'); hk.onclick = function () { ui.gst = []; gstDegisti(); yaz(); }; ml.appendChild(hk); }
          ui.gst.forEach(function (I) {
            var r = el('div', 'gs ekli'); r.innerHTML = '<span class="tk">✓</span><span class="gm"><b>' + kac(gstBaslik(I)) + '</b><i>' + kac(GST[I.tur].ad) + '</i></span><span class="gb"></span>';
            var gb = r.querySelector('.gb'), dug = function (ik, bs, fn) { var b = el('button', '', svg(ik)); b.title = bs; b.onclick = function (ev) { ev.stopPropagation(); fn(); yaz(); }; gb.appendChild(b); };
            if (IPUCU[I.tur]) dug(IKON.lamba, 'İpucu', function () { kapat(); ipucuAc(I.tur); });
            dug(I.gizli ? IKON.gozKapali : IKON.goz, I.gizli ? 'Göster' : 'Gizle', function () { gstGizle(I.id); });
            if (GST[I.tur].ayar.length) dug(IK.ayar, 'Ayarlar', function () { kapat(); gstAyarAc(I); });
            dug(IKON.sil, 'Grafikten sil', function () { gstSil(I.id); });
            ml.appendChild(r);
          });
          return;
        }
        var sade = function (s) { return String(s).toLocaleLowerCase('tr'); };
        if (kat === 'silinen' && !q) {
          Object.keys(ui.silGst).filter(function (k) { return GST[k]; }).forEach(function (k) {
            var r = el('div', 'gs'); r.innerHTML = '<span class="gm"><b>' + kac(GST[k].ad) + '</b><i>' + kac(GST[k].not) + '</i></span>'; var gb = el('button', 'geri', 'Geri getir'); gb.onclick = function (ev) { ev.stopPropagation(); gstGeriGetir(k); if (!Object.keys(ui.silGst).length) kat = 'hepsi'; yaz(); }; r.appendChild(gb); ml.appendChild(r);
          });
          return;
        }
        var l = gstKatalog().filter(function (k) { var g = GST[k]; return q ? sade(g.ad + ' ' + g.kisa + ' ' + g.not).indexOf(sade(q)) >= 0 : kat === 'hepsi' ? true : kat === 'fav' ? ui.favGst.indexOf(k) >= 0 : g.grup === kat; });
        if (kat === 'fav' && !q) l.sort(function (a, b) { return ui.favGst.indexOf(a) - ui.favGst.indexOf(b); });
        if (!l.length) ml.appendChild(el('div', 'bos', q ? 'Bulunamadı: ' + kac(q) : 'Favori yok. Bir indikatörün yanındaki yıldıza bas.'));
        l.forEach(function (k) {
          var g = GST[k], n = ui.gst.filter(function (I) { return I.tur === k; }).length, fv = ui.favGst.indexOf(k) >= 0;
          var r = el('div', 'gs' + (n ? ' ekli' : '')); r.setAttribute('role', 'button');
          r.innerHTML = '<button class="yl' + (fv ? ' var' : '') + '" title="' + (fv ? 'Favorilerden çıkar' : 'Favorilere ekle') + '">' + svg(fv ? IKON.yildizDolu : IKON.yildiz) + '</button><span class="gm"><b>' + kac(g.ad) + '</b><i>' + kac(g.not) + '</i></span>' + (IPUCU[k] ? '<button class="lm" title="İpucu: nedir, nasıl kullanılır">' + svg(IKON.lamba) + '</button>' : '') + '<button class="lm cp" title="Listeden sil">' + svg(IKON.sil) + '</button><span class="gd">' + (n ? (g.coklu ? n + ' ekli · +1' : '✓ grafikte') : 'ekle') + '</span>';
          r.querySelector('.yl').onclick = function (ev) { ev.stopPropagation(); gstFav(k); yaz(); };
          if (IPUCU[k]) r.querySelector('.lm').onclick = function (ev) { ev.stopPropagation(); kapat(); ipucuAc(k); };
          r.querySelector('.cp').onclick = function (ev) { ev.stopPropagation(); gstListedenSil(k); yaz(); };
          r.onclick = function () { if (n && !g.coklu) gstTurSil(k); else gstEkle(k); yaz(); };
          ml.appendChild(r);
        });
      };
      inp.addEventListener('input', function () { q = inp.value.trim(); yaz(); });
      inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Escape') kapat(); if (ev.key === 'Enter') { var r = ml.querySelector('.gs'); if (r) r.click(); } });
      yaz(); setTimeout(function () { inp.focus(); }, 30);
    });
  }
  function gstAyarAc(I) {
    modalAc('lie-ga', function (e, kapat) {
      var G = GST[I.tur], yaz = function () {
        var S = gstAyar(I), kay0 = e.querySelector && e.querySelector('.gf') ? e.querySelector('.gf').scrollTop : 0; e.innerHTML = '';
        var b = el('div', 'mb', '<b>' + kac(gstBaslik(I)) + '</b><button class="kp">' + svg(IKON.carpi) + '</button>'); e.appendChild(b); b.querySelector('.kp').onclick = kapat;
        e.appendChild(el('div', 'gn', kac(G.not)));
        var f = el('div', 'gf');
        var koy = function (k, v, cizme) { I.ayar = I.ayar || {}; I.ayar[k] = v; gstDegisti(); if (!cizme) yaz(); };
        G.ayar.forEach(function (a) {
          if (a.kosul && !a.kosul(S)) return;
          if (a.tip === 'bas') { f.appendChild(el('div', 'gbas', kac(a.ad))); return; }
          var r = el('label', 'gr'); r.appendChild(el('span', '', kac(a.ad) + (a.ip ? '<i>' + kac(a.ip) + '</i>' : '')));
          if (a.tip === 'evet') { var c = el('button', 'anah' + (S[a.k] ? ' acik' : ''), '<i></i>'); c.setAttribute('role', 'switch'); c.setAttribute('aria-checked', S[a.k] ? 'true' : 'false'); c.onclick = function (ev) { ev.preventDefault(); koy(a.k, !S[a.k]); }; r.appendChild(c); }
          else if (a.tip === 'sayi') { var n = el('input', 'sy'); n.value = S[a.k]; n.setAttribute('inputmode', 'decimal'); n.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); if (ev.key === 'Enter') kapat(); if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); var y = clamp(+(gstAyar(I)[a.k] + (ev.key === 'ArrowUp' ? a.adim : -a.adim)).toFixed(4), a.min, a.max); n.value = y; koy(a.k, y, true); } }); n.addEventListener('input', function () { var v = parseFloat(String(n.value).replace(',', '.')); var ok = isFinite(v) && v >= a.min && v <= a.max; n.classList.toggle('hata', !ok); if (ok) koy(a.k, a.adim >= 1 ? Math.round(v) : v, true); }); r.appendChild(n); }
          else if (a.tip === 'secim') { var d = el('button', 'sc', kac((a.liste.find(function (x) { return x[0] === S[a.k]; }) || a.liste[0])[1]) + '<em>▾</em>'); d.onclick = function (ev) { ev.preventDefault(); secMenu(d, a.ad, a.liste, S[a.k], function (v) { koy(a.k, v); }); }; r.appendChild(d); }
          else if (a.tip === 'renk') { var k = el('span', 'renkler'); ['mavi', 'bull', 'bear', 'mint', 'amber', 'turuncu', 'violet'].concat(['#8A94A8']).forEach(function (rk) { var x = el('button', S[a.k] === rk ? 'secili' : '', '<i style="background:' + renkCoz(rk) + '"></i>'); x.onclick = function (ev) { ev.preventDefault(); koy(a.k, rk); }; k.appendChild(x); }); r.appendChild(k); }
          f.appendChild(r);
        });
        e.appendChild(f); f.scrollTop = kay0;
        var alt = el('div', 'mz'), sf = el('button', '', 'Varsayılana dön'), tm = el('button', 'ana', 'Tamam');
        sf.onclick = function () { I.ayar = {}; gstDegisti(); yaz(); }; tm.onclick = kapat; alt.appendChild(sf); alt.appendChild(tm); e.appendChild(alt);
      };
      yaz();
    }, true);
  }
