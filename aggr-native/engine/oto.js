  /* =========================== OTOTREND PRO — GRAFİK =========================== */
  // Hesap derin geçmiş üzerinde yapılır (OKX'in resmî kapanmış mumları): grafikte az mum yüklü olsa da, sayfa yenilense de aynı
  // kanal çıkar. Canlı mum yalnız görünüm içindir; kilit, kırılım, tuzak yalnız mum kapanışında oluşur.
  function A_bas(ad, kosul) { return { tip: 'bas', ad: ad, kosul: kosul }; }
  function A_eger(kosul, a) { a.kosul = kosul; return a; }
  function otoAkilli(S) { return S.motor === 'akilli'; }
  function otoYeni(S) { return S.motor !== 'ozgun'; }
  function otoEski(S) { return S.motor === 'ozgun'; }
  var OTO_GST = {
    ad: 'OtoTrend Pro · kilitli trend kanalı', kisa: 'OtoTrend', grup: 'kendi',
    not: 'Kanalı kendisi bulur, sınavı geçince kilitler, sonra oynatmaz. Kesikli = geçmişe uydurulan, düz = kilitten sonrası. Test: kırılım yönü yazı-turaya yakın; harita olarak kullan',
    ayar: [
      A_bas('Motor'),
      A_sec('motor', 'Motor', 'akilli', [['akilli', 'Akıllı · kilitli'], ['canli', 'Canlı · her mum'], ['ozgun', 'Özgün · Matriks']]),
      A_eger(otoYeni, A_sec('olcek', 'Ölçek', 'log', [['log', 'Logaritmik'], ['lin', 'Doğrusal']])),
      A_eger(otoYeni, A_sayi('lMin', 'En kısa kanal (mum)', 40, 30, 400)),
      A_eger(otoYeni, A_sayi('lMax', 'En uzun kanal (mum)', 400, 40, 500)),
      A_eger(otoYeni, A_sayi('n', 'Sınama payı (mum)', 5, 0, 30)),
      A_eger(otoAkilli, A_sayi('guven', 'Güven eşiği %', 90, 50, 99)),
      A_bas('Sınırlar ve kırılım', otoYeni),
      A_eger(otoYeni, A_sayi('uc', 'Uç payı %', 2.5, 0, 10, 0.5)),
      A_eger(otoAkilli, A_sayi('dok', 'Her sınırda en az dokunuş', 2, 1, 5)),
      A_eger(otoAkilli, A_sayi('buf', 'Kırılım payı (% genişlik)', 10, 0, 50)),
      A_eger(otoAkilli, A_sayi('tuzak', 'Tuzak süresi (mum)', 5, 0, 30)),
      A_eger(otoAkilli, A_sayi('omur', 'En uzun ömür (× boy)', 1, 0.25, 5, 0.25)),
      A_bas('Özgün motor', otoEski),
      A_eger(otoEski, A_sayi('ozPe', 'Periyot', 144, 3, 1000)),
      A_eger(otoEski, A_sayi('ozN', 'Gecikme (n)', 5, 0, 100)),
      A_eger(otoEski, A_evet('hiza', 'Hizayı düzelt', true, 'Kapalı: Matriks ile birebir')),
      A_bas('Görünüm'),
      A_renk('cYuk', 'Yükselen kanal', 'bull'), A_renk('cAsg', 'Düşen kanal', 'bear'), A_renk('cYat', 'Yatay kanal', '#8A94A8'),
      A_sayi('proj', 'İleri uzatma (mum)', 12, 0, 200),
      A_eger(otoAkilli, A_sayi('hayalet', 'Geçmiş kanal sayısı', 0, 0, 10)),
      A_eger(otoAkilli, A_evet('aday', 'Kilitli kanal yokken adayı göster', false, 'Noktalı ve soluk; değişebilir, sinyal üretmez')),
      A_eger(otoAkilli, A_evet('isaret', 'Kırılım ve tuzak işaretleri', true)),
      A_evet('bilgi', 'Kanal etiketi', true),
      A_bas('Panel'),
      A_sec('panel', 'Panel', 'ozet', [['yok', 'Kapalı'], ['ozet', 'Özet'], ['tam', 'Ayrıntılı']]),
      A_sec('yer', 'Konum', 'sagust', [['sagust', 'Sağ üst'], ['sagalt', 'Sağ alt'], ['solust', 'Sol üst'], ['solalt', 'Sol alt']]),
      A_sec('htf', 'Üst zaman dilimi', 'oto', [['oto', 'Otomatik'], ['15m', '15 dakika'], ['1H', '1 saat'], ['2H', '2 saat'], ['4H', '4 saat'], ['1D', 'Günlük'], ['1W', 'Haftalık'], ['1M', 'Aylık']]),
      A_bas('Bildirim', otoAkilli),
      A_eger(otoAkilli, A_evet('alKil', 'Kanal kilitlenince', true)),
      A_eger(otoAkilli, A_evet('alKir', 'Kırılımda', true)),
      A_eger(otoAkilli, A_evet('alTuz', 'Tuzakta', true)),
      A_eger(otoAkilli, A_evet('alDok', 'Sınıra dokununca', false))
    ],
    surum: function () { var e = derin[SEM.pazar + ':' + tf]; return e ? e.ver + (e.hata ? 'h' : '') : 'y'; },
    hesap: function (S, I) { return otoDurum(S, I || {}); },
    ciz: function (C, S, I, D) { otoCiz(C, S, D); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      var k = D.g.kanal; if (!k || (D.g.tur === 'aday' && !D.S.aday)) return [['kilitli kanal yok', T.ikincil]];
      var l = [[otoAd(D) + (isFinite(k.guven) ? ' %' + k.guven.toFixed(0) : ''), otoRenk(k, D.S)]];
      l.push(['Ü ' + fmtPx(D.o.px(otoOrta(k, D.g.i) + k.u)), T.ikincil]); l.push(['A ' + fmtPx(D.o.px(otoOrta(k, D.g.i) + k.d)), T.ikincil]);
      return l;
    },
    uyar: function () { var e = derin[SEM.pazar + ':' + tf]; return e && e.hazir && e.l.length < 600 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function otoAd(D) { var t = D.g.tur, k = D.g.kanal; return t === 'ozgun' ? 'özgün' : t === 'canli' ? 'canlı' : t === 'aday' ? 'aday' : k.kirYon > 0 ? '▲ kırılım' : k.kirYon < 0 ? '▼ kırılım' : 'kilitli'; }
  function otoRenk(k, S) { var r = renkCoz(Math.abs(k.r) < 0.5 ? 'cYat' : k.b > 0 ? 'cYuk' : 'cAsg', S); return r.charAt(0) === '#' ? r : T.mavi; }
  function otoHtf(S) { return S.htf && S.htf !== 'oto' ? S.htf : tf < 900 ? '1H' : tf < 14400 ? '4H' : tf < 86400 ? '1D' : tf < 604800 ? '1W' : '1M'; }
  function otoTfler() {
    var l = [];
    ui.gst.forEach(function (I) { if (I.tur !== 'oto' || I.gizli) return; var S = gstAyar(I); if (!panelVar(S, I)) return; l.push(otoHtf(S)); if (tf < 86400) l.push('1D'); });
    return l;
  }
  /** motoru güncelle: kapanan mumları işle, canlı mumun görünümünü al */
  function otoDurum(S, I) {
    var e = derinMum(tf), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir) return D;
    var r = gstRun[I.id] || (gstRun[I.id] = {}), ck = {}, k;
    for (k in OTO_VARS) ck[k] = S[k];
    var an = e.pazar + ':' + e.sn + ':' + (e.l.length ? e.l[0].t : 0) + JSON.stringify(ck), an0 = e.pazar + ':' + e.sn;
    if (r.oAn !== an || r.o.N > e.l.length) { r.oAn = an; r.o = new OtoTrend(ck); }
    if (r.oKay !== an0) { r.oKay = an0; r.alT = e.l.length ? e.l[e.l.length - 1].t : 0; }
    var once = r.o.N;
    while (r.o.N < e.l.length) r.o.ekle(e.l[r.o.N]);
    if (r.o.N > once && I.id && !I.gizli) otoBildir(r, e, S);
    var sonT = e.l.length ? e.l[e.l.length - 1].t : 0, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.o = r.o; D.g = r.o.gorunum(b); D.canli = b;
    D.mut = otoMutabakat(e.l.slice(-201).map(function (x) { return x.c; }).concat(b ? [b.c] : []));
    return D;
  }
  function otoBildir(r, e, S) {
    r.o.olaylar.forEach(function (o) {
      var m = e.l[o.i]; if (!m || m.t <= r.alT) return;
      var bas = 'OtoTrend · ' + zdYaz(e.sn) + ' · ', an = 'oto' + o.tip + e.base + e.sn + ':' + m.t + (o.yon || '');
      if (o.tip === 'kilit' && S.alKil) anlat(an, bas + 'kanal kilitlendi · ' + o.boy + ' mum · güven %' + o.guven.toFixed(0), o.yon > 0 ? T.bull : T.bear, 1);
      if (o.tip === 'kirilim' && S.alKir) anlat(an, bas + (o.yon > 0 ? '▲ yukarı' : '▼ aşağı') + ' kırılım · kapanış ' + fmtPx(m.c) + ' · ölçülü hedef ' + fmtPx(o.hedef), o.yon > 0 ? T.bull : T.bear, 1.5);
      if (o.tip === 'tuzak' && S.alTuz) anlat(an, bas + 'tuzak: fiyat kanala geri döndü', T.amber, 1.5);
      if (o.tip === 'dokunus' && S.alDok) anlat(an, bas + (o.yon > 0 ? 'üst' : 'alt') + ' sınıra dokundu · ' + fmtPx(o.yon > 0 ? m.h : m.l), o.yon > 0 ? T.bear : T.bull, 1);
    });
    if (e.l.length) r.alT = e.l[e.l.length - 1].t;
  }
  /** arka planda da çalışsın: kapanan mumlar bildirim üretir */
  function otoTik() { ui.gst.forEach(function (I) { if (I.tur === 'oto' && !I.gizli) { derinMum(tf); gstVeri(I, gstAyar(I)); } }); }

  function otoCiz(C, S, D) {
    if (!D || !D.hazir || !bars.length) return;
    var g = C.g, l = D.e.l, o = D.o;
    var E = derinEksen(C, l), xi = E.xi, sol = E.sol, sag = E.sag;
    var adim = Math.max(1, Math.ceil(5 / Math.max(0.5, C.spacing)));
    var yol = function (k, a, b, kay) { // [a, b] aralığının görünen kısmı
      a = Math.max(a, sol); b = Math.min(b, sag);
      var p = [];
      if (!(b > a)) return p;
      for (var i = a; i < b; i += adim) p.push([xi(i), C.y(o.px(otoOrta(k, i) + kay))]);
      p.push([xi(b), C.y(o.px(otoOrta(k, b) + kay))]);
      return p.filter(function (z) { return sonlu(z[0], z[1]); });
    };
    var cizgi = function (k, a, b, kay, renk, alfa, dash, kal) {
      var p = yol(k, a, b, kay); if (p.length < 2) return;
      g.strokeStyle = rgba(renk, alfa); g.lineWidth = kal; g.setLineDash(dash); g.lineJoin = 'round'; g.beginPath();
      p.forEach(function (z, q) { if (q) g.lineTo(z[0], z[1]); else g.moveTo(z[0], z[1]); });
      g.stroke(); g.setLineDash([]);
    };
    var dolgu = function (k, a, b, renk, alfa) {
      var p = yol(k, a, b, k.u), t = yol(k, a, b, k.d); if (p.length < 2 || t.length < 2) return;
      g.fillStyle = rgba(renk, alfa); g.beginPath();
      p.forEach(function (z, q) { if (q) g.lineTo(z[0], z[1]); else g.moveTo(z[0], z[1]); });
      for (var q = t.length - 1; q >= 0; q--) g.lineTo(t[q][0], t[q][1]);
      g.closePath(); g.fill();
    };
    if (o.akilli && S.hayalet > 0) o.hayaletler.slice(-S.hayalet).forEach(function (h) {
      var k = h.k, r = otoRenk(k, S);
      [k.u, k.d].forEach(function (kay) { cizgi(k, k.bas, k.kilit, kay, r, 0.35, [5, 4], 1); cizgi(k, k.kilit, h.bitis, kay, r, 0.45, [], 1); });
    });
    var G = D.g, k = G.kanal, goster = k && (G.tur !== 'aday' || S.aday), bu = G.i, r = k ? otoRenk(k, S) : T.ikincil;
    if (goster) {
      if (G.tur === 'kilitli' || G.tur === 'ozgun') {
        dolgu(k, k.bas, k.kilit, r, 0.05); dolgu(k, k.kilit, bu + S.proj, r, 0.10);
        [k.u, k.d].forEach(function (kay) { cizgi(k, k.bas, k.kilit, kay, r, 0.65, [6, 4], 1); cizgi(k, k.kilit, bu, kay, r, 1, [], 2); cizgi(k, bu, bu + S.proj, kay, r, 0.55, [1, 4], 1.2); });
      } else {
        dolgu(k, k.bas, bu + S.proj, r, 0.04);
        [k.u, k.d].forEach(function (kay) { cizgi(k, k.bas, bu + S.proj, kay, r, 0.75, [2, 4], 1.5); });
        cizgi(k, k.bas, bu + S.proj, (k.u + k.d) / 2, r, 0.4, [1, 4], 1);
      }
      if (S.bilgi) {
        var xe = xi(bu + S.proj), ye = C.y(o.px(otoOrta(k, bu + S.proj) + (k.u + k.d) / 2));
        if (sonlu(xe, ye) && xe > 0 && xi(bu) <= C.xr) { // son mum ekranda değilse etiket mumların üstüne binmesin
          var m = otoAd(D) + (isFinite(k.guven) ? ' · %' + k.guven.toFixed(0) : '') + ' · ' + k.boy + ' mum';
          g.font = '600 9px ' + T.font;
          (function (mx, my, mt) { C.etiketIs.push(function () { etiket(g, mx, yer(C, my), mt, r, 'left', 9, 0.85); }); })(Math.min(xe + 4, C.xr - g.measureText(m).width - 12), ye, m);
        }
      }
    }
    if (S.isaret && o.akilli) {
      o.isaretler.slice(-4).forEach(function (z) {
        if (z.i < sol || z.i > sag) return;
        var xx = xi(z.i), yy = C.y(z.p); if (!sonlu(xx, yy)) return;
        yy += z.ust ? -9 : 9;
        var rk = z.tip === 'tuzak' ? T.amber : renkCoz(z.tip === 'yukari' ? 'cYuk' : 'cAsg', S);
        etiket(g, xx, yy, z.tip === 'tuzak' ? '✕' : z.tip === 'yukari' ? '▲' : '▼', rk, 'center', 11, 0);
        C.ipu.push({ x: xx, y: yy, r: 12, renk: rk, metin: z.tip === 'tuzak' ? 'Tuzak: kapanış kanala geri döndü' : 'Kırılım, kapanışla onaylı' + String.fromCharCode(10) + 'Kanal ' + z.boy + ' mum, güven %' + z.guven.toFixed(0) + ' · ölçülü hedef ' + fmtPx(z.hedef) });
      });
    }
    if (panelVar(S, D.I)) C.panelIs.push(function () { otoPanel(C, S, D); });
  }
  /** köşe panelleri üst üste binmesin */
  function panelYer(C, yer, w, h) {
    C.kose = C.kose || {};
    var sag = yer.indexOf('sag') === 0, ust = /ust$/.test(yer), bos = C.kose[yer] || (yer === 'solust' && lej ? (lej.offsetTop || 0) + (lej.offsetHeight || 0) + 4 : 10);
    C.kose[yer] = bos + h + 8;
    return { x: sag ? C.xr - w - 10 : 10, y: ust ? bos : C.yAlt - bos - h };
  }
  function otoOk(m) { return isFinite(m) ? (m > 0.2 ? '▲ ' : m < -0.2 ? '▼ ' : '◆ ') + (m >= 0 ? '+' : '−') + Math.abs(m).toFixed(2) : 'veri yok'; }
  function otoOkRenk(m) { return m > 0.2 ? T.bull : m < -0.2 ? T.bear : T.ikincil; }
  function otoUstYon(key) {
    var m = mtf[key]; if (!m || !m.sonKapali) return NaN;
    if (m.otoAn !== m.sonKapali) { m.otoAn = m.sonKapali; m.otoYon = otoMutabakat(m.mumlar.filter(function (x) { return x.kapali; }).map(function (x) { return x.c; })); }
    return m.otoYon;
  }
  function otoKarne(k, n) {
    if (n < 20) return ['veri az (n=' + n + ')', T.ikincil];
    var w = otoWilson(k, n);
    return ['%' + (100 * k / n).toFixed(0) + ' (n=' + n + ') ' + (w[0] > 0.5 ? 'şansın üstünde' : w[1] < 0.5 ? 'şansın altında' : 'şanstan farksız'), w[0] > 0.5 ? T.bull : w[1] < 0.5 ? T.bear : T.ikincil];
  }
  function otoPanel(C, S, D) {
    var G = D.g, k = G.kanal && (G.tur !== 'aday' || S.aday) ? G.kanal : null, o = D.o, tam = S.panel === 'tam', l = [], r = k ? otoRenk(k, S) : T.ikincil;
    var fiyat = D.canli ? D.canli.c : bars[bars.length - 1].c, isaretli = function (v, d) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d); };
    if (k) {
      var gen = k.u - k.d, gn = o.log ? 100 * (Math.exp(gen) - 1) : 100 * gen / fiyat, eg = o.log ? 100 * (Math.exp(k.b) - 1) : 100 * k.b / fiyat;
      if (isFinite(k.guven)) l.push(['Kanal güveni', '%' + k.guven.toFixed(0), k.guven >= S.guven ? r : T.ikincil]);
      l.push(['Kanaldaki yer', gen > 0 ? 100 * (o.f(fiyat) - otoOrta(k, G.i) - k.d) / gen : NaN, r, 'cubuk']);
      l.push(['Genişlik · eğim', '%' + gn.toFixed(2) + ' · ' + isaretli(eg, 3) + '%/mum', T.text]);
      if (G.tur === 'kilitli' && k.kirYon) l.push(['Ölçülü hedef', fmtPx(o.px(otoOrta(k, k.kirBar) + (k.kirYon > 0 ? k.u : k.d) + k.kirYon * gen)), r]);
      if (tam && G.tur !== 'ozgun') l.push(['Dokunuş (üst/alt)', k.icU + '/' + k.icA + (G.tur === 'kilitli' ? ' → ' + k.disU + '/' + k.disA : ''), T.text]);
      if (tam && G.tur === 'aday') l.push(['Neden kilitli değil', k.guven < S.guven ? 'güven %' + S.guven + ' altında' : k.icU < S.dok || k.icA < S.dok ? 'dokunuş az' : !G.gecti ? 'son mumlar kanal dışında' : 'kapanış bekleniyor', T.ikincil]);
    }
    var htf = otoHtf(S), hs = (LADDER.find(function (x) { return x[0] === htf; }) || [0, 0])[1], gunVar = tf < 86400;
    l.push(['Yön · bu grafik', otoOk(D.mut), otoOkRenk(D.mut)]);
    if (hs > tf && !(gunVar && htf === '1D')) l.push(['Yön · ' + (hs === 86400 ? 'günlük' : hs === 604800 ? 'haftalık' : hs === 2592000 ? 'aylık' : zdUzun(hs)), otoOk(otoUstYon(htf)), otoOkRenk(otoUstYon(htf))]);
    if (gunVar) l.push(['Yön · günlük', otoOk(otoUstYon('1D')), otoOkRenk(otoUstYon('1D'))]);
    if (tam && o.akilli) {
      var a = otoKarne(o.say.dK, o.say.dN), b = otoKarne(o.say.kK, o.say.kN);
      l.push(['Sınırdan dönüş', a[0], a[1]]); l.push(['Kırılım devamı', b[0], b[1]]);
      l.push(['Kanal · kırılım · tuzak', o.say.kanal + ' · ' + o.say.kirilim + ' · ' + o.say.tuzak, T.text]);
    }
    panelCiz(C, S.yer, tam ? 268 : 222, 'OtoTrend Pro', !k ? 'KANAL YOK' : G.tur === 'ozgun' ? 'ÖZGÜN' : G.tur === 'canli' ? 'CANLI' : G.tur === 'aday' ? 'ADAY' : k.kirYon ? 'KIRILIM' : 'KİLİTLİ', r, l, '', D.I);
  }
