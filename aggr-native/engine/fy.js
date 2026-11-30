  /* =========================== FOLLOWONEY — PİYASA YAPISI · GRAFİK =========================== */
  // Motor derin geçmişten çalışır (kapanmış resmî mumlar); grafikte az mum yüklü olsa da aynı yapı çıkar. Canlı mum yalnız görünüm içindir.
  // Tasarım: az öğe, simetrik yerleşim. Solda iskelet ve olaylar, sağdaki boş alanda tek sütun hâlinde seviyeler, köşede öğretmen paneli.
  var FY_GST = {
    ad: 'Followoney · Piyasa Yapısı', kisa: 'Followoney', grup: 'kendi',
    not: 'Eşiksiz yapı merdiveni: fitil tabanlı tepe-dip, BOS / CHoCH, iç yapı; ATR yok, boyu grafiğe göre kendisi seçer. Yeniden çizmez',
    ayar: [
      A_bas('Yapı'),
      A_sec('boy', 'Yapı boyu', 'oto', [['oto', 'Otomatik · grafiğe göre'], ['1', 'İnce · 1. basamak'], ['2', 'Orta · 2. basamak'], ['3', 'Geniş · 3. basamak'], ['4', 'Çok geniş · 4. basamak']]),
      A_sec('kirilim', 'Kırılım', 'kapanis', [['kapanis', 'Kapanış · SMC (önerilen)'], ['fitil', 'Fitil · en erken']], 'SMC: kırılım için gövde kapanmalı; fitil geçip dönerse süpürmedir'),
      A_evet('ana', 'BOS / CHoCH kırılımları', true),
      A_evet('ic', 'İç yapı kırılımları', true, 'Bir alt basamak: en küçük yapı değişimi'),
      A_sec('kapsam', 'Gösterilen yapı', 'ekran', [['ekran', 'Ekrandaki bütün yapı'], ['son', 'Yalnız son kırılımlar']]),
      A_sayi('adet', 'Son kaç kırılım (yalnız son seçiliyse)', 3, 1, 30),
      A_evet('supYapi', 'Süpürmeler (×)', true, 'Fitil seviyeyi geçti, kapanış geri döndü: likidite alındı'),
      A_evet('adlar', 'Tepe-dip adları (HH, HL, LH, LL)', true, 'Yalnız son dört uç'),
      A_evet('aralik', 'Aralık kapıları', true, 'Fiyat arasındayken yön bilgisi yok'),
      A_evet('seviye', 'Bozulma seviyesi', true),
      A_evet('tuzak', 'Tuzak işareti', true, 'Son iki sahte çıkış'),
      A_bas('Bölgeler (OB · FVG · talep / arz)'),
      A_evet('bolge', 'Talep ve arz bölgeleri', true, 'OB, boşluk ve birleşikleri'),
      A_sayi('bolgeAdet', 'Her yanda kaç bölge', 2, 1, 6),
      A_evet('fvg', 'Tek başına boşluklar (FVG)', true),
      A_evet('mtfBolge', 'Üst dilim bölgeleri', true),
      A_evet('blok', 'Defterdeki alıcı / satıcı blokları', true, 'Dolu blok parlar, boş blok kesik çizilir'),
      A_bas('İstersen ekle'),
      A_evet('zigzag', 'Zigzag çizgileri', false),
      A_evet('devam', 'Devam seviyesi', false),
      A_evet('dolgu', 'Aralığı boya', false),
      A_evet('cetvel', 'Pahalı / ucuz cetveli', false),
      A_evet('serit', 'Durum şeridi', false, 'Altta: renkli = itki, boş = aralık'),
      A_evet('likidite', 'Likidite (EQH / EQL)', false),
      A_evet('supurme', 'Süpürme işaretleri', false),
      A_bas('Öğretmen paneli'),
      A_sec('panel', 'Panel', 'ozet', [['yok', 'Kapalı'], ['ozet', 'Özet'], ['tam', 'Ayrıntılı']]),
      A_evet('anlatim', 'Cümleyle anlat', true),
      A_evet('akis', 'Canlı akışı göster', true, 'Alıcı / satıcı, açık pozisyon, öndeki duvar'),
      A_sec('yer', 'Konum', 'sagust', [['sagust', 'Sağ üst'], ['sagalt', 'Sağ alt'], ['solust', 'Sol üst'], ['solalt', 'Sol alt']]),
      A_bas('Bildirim'),
      A_evet('alAna', 'BOS ve CHoCH', true),
      A_evet('alItki', 'Aralıktan çıkış', true),
      A_evet('alTuz', 'Tuzak (geri dönüş)', true),
      A_evet('alBolge', 'Bölgeye yaklaşınca', true),
      A_evet('alSup', 'Likidite süpürme', false),
      A_bas('Renk'),
      A_renk('cYuk', 'Yükselen', 'bull'), A_renk('cAsg', 'Düşen', 'bear')
    ],
    surum: function () { var e = derin[SEM.pazar + ':' + tf + ':yil'] || derin[SEM.pazar + ':' + tf]; return e ? e.ver + (e.hata ? 'h' : '') : 'y'; },
    hesap: function (S, I) { return fyDurum(S, I || {}); },
    ciz: function (C, S, I, D) { fyCiz(C, S, D, I); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      var f = D.f, r = fyRenk(D.S, f.durum || f.ana.yapi), l = [[f.durum > 0 ? 'itki ▲' : f.durum < 0 ? 'itki ▼' : 'aralık', f.durum ? r : T.ikincil]];
      if (f.ana.yapi) l.push([f.ana.yapi > 0 ? 'yapı ▲' : 'yapı ▼', fyRenk(D.S, f.ana.yapi)]);
      return l;
    },
    uyar: function () { var e = derin[SEM.pazar + ':' + tf + ':yil'] || derin[SEM.pazar + ':' + tf]; return e && e.hazir && e.l.length < 400 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function fyRenk(S, y) { var r = y > 0 ? renkCoz('cYuk', S) : y < 0 ? renkCoz('cAsg', S) : T.ikincil; return r.charAt(0) === '#' ? r : T.mavi; }
  /** derin geçmişi izleyen motor: yalnız yeni kapanan mumlar işlenir */
  function fyMotor(kap, e, ayar) {
    var an = e.pazar + ':' + e.sn + ':' + (e.l.length ? e.l[0].t : 0) + (e.akisHazir ? 'a' : '') + JSON.stringify(ayar);
    if (kap.an !== an || kap.f.N > e.l.length) { kap.an = an; kap.f = new Followoney(ayar); }
    var once = kap.f.N;
    while (kap.f.N < e.l.length) kap.f.ekle(e.l[kap.f.N]);
    return kap.f.N > once;
  }
  var fyUstler = {}, FY_MERDIVEN = [60, 300, 900, 3600, 14400, 86400, 604800], fySecim = {};
  // Yapı basamakları: 'oto' = grafiğin kendi salınımından. Ölçüm (5 coin × 1d–1g, 30 seri): 1. basamağın ortanca bacağı 7 mum
  // (6–10), 2. basamağın 29 mum (18–46); her dilimde aynı. İç yapı ≈ 7, ana yapı ≈ 29 mumluk bacağa en yakın basamak.
  function fySeviye(e, boy) {
    if (boy !== 'oto' && +boy >= 1) return { ana: +boy, ic: +boy - 1 };
    var an = e.pazar + ':' + e.sn, s = fySecim[an], l = e.l;
    if (s && l.length >= s.n && l.length <= s.n * 1.25) return s;
    var m = new Merdiven({ choch: 'son' }); for (var i = 0; i < l.length; i++) m.ekle(l[i]);
    var oz = m.ozet(), sec = function (hedef, en) { var b = -1, bd = Infinity; oz.forEach(function (z) { if (z.n < en || !(z.uc >= 8) || !isFinite(z.bacak)) return; var d = Math.abs(Math.log(z.bacak / hedef)); if (d < bd) { bd = d; b = z.n; } }); return b; };
    var ic = sec(7, 1); if (ic < 0) ic = 1;
    var ana = sec(29, ic + 1); if (ana < 0) ana = ic + 1;
    return (fySecim[an] = { ana: ana, ic: ic, n: l.length });
  }
  function fyAyar(S, e) { var v = fySeviye(e, S.boy === undefined ? 'oto' : String(S.boy)); return { motor: 'merdiven', kirilim: S.kirilim === 'fitil' ? 'fitil' : 'kapanis', anaB: v.ana, icB: v.ic }; }
  function fyUstTf() { return FY_MERDIVEN.filter(function (s) { return s > tf; }).slice(0, 3); }
  /** üst zaman dilimlerinin yapısı: o dilimin grafiğini açınca göreceğinle AYNI motor, yalnız kapanmış mum */
  function fyUst(sn, S) {
    var e = derinMum(sn, true); if (!e.hazir) return null;
    var an = e.pazar + ':' + sn, k = fyUstler[an] || (fyUstler[an] = {});
    fyMotor(k, e, fyAyar(S, e));
    return { sn: sn, yapi: k.f.ana.yapi, durum: k.f.durum };
  }
  function fyDurum(S, I) {
    var e = derinMum(tf, false, true), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir) return D;
    var r = gstRun[I.id] || (gstRun[I.id] = {}), an0 = e.pazar + ':' + e.sn;
    if (r.fKay !== an0) { r.fKay = an0; r.alT = e.l.length ? e.l[e.l.length - 1].t : 0; }
    r.fy = r.fy || {};
    var yeni = fyMotor(r.fy, e, fyAyar(S, e));
    D.f = r.fy.f;
    if (yeni && I.id && !I.gizli) fyBildir(r, e, S, D.f);
    var sonT = e.l.length ? e.l[e.l.length - 1].t : 0, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.canli = b; D.fiyat = b ? b.c : e.l.length ? e.l[e.l.length - 1].c : NaN;
    if (panelVar(S, I) || S.mtfBolge) D.ust = fyUstTf().map(function (s) { return fyUst(s, S) || { sn: s, yapi: null }; });
    return D;
  }
  function fyBildir(r, e, S, f) {
    var kap = +r.alT;
    f.olaylar.forEach(function (o) {
      var m = e.l[o.i]; if (!m || m.t <= kap) return;
      var bas = 'Followoney · ' + zdYaz(e.sn) + ' · ', an = 'fy' + o.tip + e.base + e.sn + ':' + m.t + (o.yon || ''), rk = fyRenk(S, o.yon), ok = o.yon > 0 ? '▲' : '▼';
      if ((o.tip === 'bos' || o.tip === 'choch') && S.alAna) anlat(an, bas + ok + ' ' + (o.tip === 'bos' ? 'BOS' : 'CHoCH') + ' ' + fmtPx(o.sev) + (o.itis ? ' · itişli' : '') + (isFinite(o.rvol) ? ' · hacim ×' + o.rvol.toFixed(1) : '') + (isFinite(o.ak) ? ' · akış %' + (o.ak * 100).toFixed(0) : '') + (o.tip === 'choch' ? ' · yapı döndü' : ' · yapı sürüyor'), rk, 1.5);
      if (o.tip === 'bos' || o.tip === 'choch') { efekt('kirilim', { t: m.t + tzOff, t1: (e.l[o.sevI] || m).t + tzOff, p: o.sev, yon: o.yon, renk: rk, ad: (o.tip === 'bos' ? 'BOS ' : 'CHoCH ') + ok }); konus(an, (o.tip === 'choch' ? 'Yapı ' + (o.yon > 0 ? 'yukarı' : 'aşağı') + ' döndü, CHoCH ' : 'Yapı ' + (o.yon > 0 ? 'yukarı' : 'aşağı') + ' sürüyor, BOS ') + fmtPx(o.sev) + '.' + (o.itis ? ' Kırılım itişli: büyük gövde, yüksek hacim.' : ''), rk, 2); }
      if (o.tip === 'itki') { efekt('isin', { p: o.sev, renk: rk }); konus(an, 'Fiyat aralığın ' + (o.yon > 0 ? 'üstünde' : 'altında') + ' kapandı. İlk beş mumda beşte biri geri döner, acele etme.', rk, 2); }
      if (o.tip === 'tuzak') { efekt('glitch', { t: m.t + tzOff, p: o.yon > 0 ? m.h : m.l, ad: 'TUZAK', renk: T.amber, boy: 18, dy: o.yon > 0 ? -22 : 22 }); konus(an, 'Tuzak. Çıkış geri döndü, fiyat yeniden aralıkta.', T.amber, 2); }
      if (o.tip === 'itki' && S.alItki) anlat(an, bas + ok + ' aralıktan çıkış · kapanış ' + fmtPx(m.c), rk, 1.5);
      if (o.tip === 'tuzak' && S.alTuz) anlat(an, bas + 'tuzak: çıkış ' + FY_VARS.tuzak + ' mum içinde geri döndü', T.amber, 1.5);
      if (o.tip === 'supurme' && S.alSup) anlat(an, bas + (o.yon > 0 ? 'üstteki' : 'alttaki') + ' likidite süpürüldü · ' + fmtPx(o.f), T.amber, 1);
    });
    if (e.l.length) r.alT = e.l[e.l.length - 1].t;
  }
  function fyTik() { ui.gst.forEach(function (I) { if (I.tur === 'fy' && !I.gizli) { derinMum(tf, false, true); var S = gstAyar(I), D = gstVeri(I, S); try { fyBolgeIzle(D, S, I); } catch (e) { hataYaz('bölge', e); } fySelam(D, S); } }); }

  /* ---------- ortak çizim yardımcıları ---------- */
  /** derin geçmiş dizini → ekran: {xi, bul, sol, sag} */
  function derinEksen(C, l) {
    var n = l.length, sonT = n ? l[n - 1].t : 0;
    var xi = function (i) { return i < n ? C.x(l[Math.max(0, i)].t + tzOff) : C.x(sonT + (i - n + 1) * tf + tzOff); };
    var bul = function (t) { var a = 0, b = n; while (a < b) { var m = (a + b) >> 1; if (l[m].t < t) a = m + 1; else b = m; } return a; };
    var sb = bars[Math.min(C.i1, bars.length - 1)].ts;
    return { xi: xi, bul: bul, n: n, sol: Math.max(bul(bars[Math.max(0, C.i0)].ts) - 1, bul(bars[0].ts)), sag: bul(sb) + Math.ceil(Math.max(0, C.xr - C.x(sb + tzOff)) / C.spacing) + 2 };
  }
  /** ortasında yazı olan küçük hap; dolu = zemin renkli */
  function hap(g, x, y, metin, renk, dolu, boy, nokta) {
    boy = boy || 9; g.font = '700 ' + boy + 'px ' + T.font;
    var w = g.measureText(metin).width + 12 + (nokta ? 8 : 0), h = boy + 7;
    kutu(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = dolu ? renk : zem(0.92); g.fill();
    kutu(g, x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1, h / 2 - 0.5); g.strokeStyle = rgba(renk, dolu ? 1 : 0.7); g.lineWidth = 1; g.stroke();
    g.fillStyle = dolu ? T.ters : renk; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(metin, x - w / 2 + 6, y + 0.5);
    if (nokta) { g.beginPath(); g.arc(x + w / 2 - 8, y, 2.2, 0, Math.PI * 2); g.fillStyle = dolu ? T.ters : renk; g.fill(); }
    return w;
  }
  /** köşeli küçük yapı etiketi (BOS / CHoCH): dolu = kapanış da geçti, çerçeve = yalnız fitil geçti */
  function kareEt(g, x, y, metin, renk, dolu, boy) {
    boy = boy || 8; g.font = '700 ' + boy + 'px ' + T.font;
    var w = Math.round(g.measureText(metin).width + 7), h = boy + 5, x0 = Math.round(x - w / 2) + 0.5, y0 = Math.round(y - h / 2) + 0.5;
    g.fillStyle = dolu ? rgba(renk, 0.92) : zem(0.9); g.fillRect(x0, y0, w, h);
    g.strokeStyle = rgba(renk, dolu ? 1 : 0.85); g.lineWidth = 1; g.strokeRect(x0, y0, w, h);
    g.fillStyle = dolu ? T.ters : renk; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(metin, x0 + w / 2, y0 + h / 2 + 0.5);
    return w;
  }
  function sarmala(g, metin, w) {
    var l = [], s = '';
    String(metin).split(' ').forEach(function (k) { var d = s ? s + ' ' + k : k; if (g.measureText(d).width > w && s) { l.push(s); s = k; } else s = d; });
    if (s) l.push(s);
    return l;
  }
  /** fareye yakın olan ilk ipucunu gösterir: [{x, y, r, metin, renk}] */
  function ipuCiz(C, l) {
    if (!fareP) return;
    var en = null, ed = 1e9;
    l.forEach(function (z) { var d = Math.hypot(fareP.x - z.x, fareP.y - z.y); if (d < (z.r || 11) && d < ed) { ed = d; en = z; } });
    if (!en) return;
    var g = C.g; g.font = '500 10.5px ' + T.font;
    var sat = []; String(en.metin).split('\n').forEach(function (p) { sat = sat.concat(sarmala(g, p, 230)); });
    var w = Math.max.apply(null, sat.map(function (s) { return g.measureText(s).width; })) + 18, h = sat.length * 15 + 12;
    var x = clamp(en.x - w / 2, 6, Math.max(6, C.xr - w - 6)), y = en.y - h - 14 > C.yTop + 4 ? en.y - h - 14 : en.y + 14;
    g.shadowColor = 'rgba(0,0,0,' + (T.acik ? 0.18 : 0.5) + ')'; g.shadowBlur = 12; kutu(g, x, y, w, h, 6); g.fillStyle = T.panel2; g.fill(); g.shadowBlur = 0;
    kutu(g, x + 0.5, y + 0.5, w - 1, h - 1, 6); g.strokeStyle = en.renk || T.cizgi; g.lineWidth = 1; g.stroke();
    g.textAlign = 'left'; g.textBaseline = 'middle'; sat.forEach(function (s, i) { g.fillStyle = i ? T.ikincil : T.text; g.fillText(s, x + 9, y + 6 + i * 15 + 8); });
  }
  /** köşe paneli: başlık + satırlar + (isteğe bağlı) cümle. satır = [sol, sağ, renk, tür]; tür: 'cubuk' (0–100), 'serit' (zaman dilimleri), 'cizgi' */
  // Tablo üç hâlde durur: tek satır (varsayılan), açık, gizli. Başlığa bas = aç / küçült, × = gizle. Geri getirmek: indikatör adının
  // yanındaki tablo simgesi. Hepsini birden: sol üstteki tablo düğmesi (ui.panelGizli).
  var panelEl = {}, panelKare = 0;
  function panelVar(S, I) { return !ui.panelGizli && S.panel !== 'yok' && !(I && I.pn === 'gizli'); }
  function panelDegis(I, hal) { I.pn = hal; if (hal !== 'gizli') { if (gstAyar(I).panel === 'yok') { I.ayar = I.ayar || {}; I.ayar.panel = 'ozet'; } ui.panelGizli = false; } gstDegisti(); }
  /** tablo başlığının üstündeki tıklanabilir alan (aç / küçült ve gizle) */
  function panelDugme(I, x, y, w, h, kucuk) {
    if (!lej || !lej.parentNode || !I || !I.id) return;
    var e = panelEl[I.id];
    if (!e || e.parentNode !== lej.parentNode) {
      e = panelEl[I.id] = el('div', 'lie-ph'); e.__b = el('button', 'ac'); e.__x = el('button', 'kp', svg(IKON.carpi)); e.__x.title = 'Tabloyu gizle';
      e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
      e.__b.onclick = function (ev) { ev.stopPropagation(); var J = ui.gst.find(function (z) { return z.id === I.id; }); if (J) panelDegis(J, J.pn === 'acik' ? 'kucuk' : 'acik'); };
      e.__x.onclick = function (ev) { ev.stopPropagation(); var J = ui.gst.find(function (z) { return z.id === I.id; }); if (!J) return; panelDegis(J, 'gizli'); if (!ui.panelIp) { ui.panelIp = 1; uiKaydet(); anlat('panelGizli', 'Tablo gizlendi. Geri getirmek için indikatör adının yanındaki tablo simgesine bas.', T.text, 1, 0); } };
      e.appendChild(e.__b); e.appendChild(e.__x); lej.parentNode.appendChild(e);
    }
    e.__kare = panelKare; e.__b.title = kucuk ? 'Tabloyu aç' : 'Tabloyu küçült';
    var an = Math.round(x) + ',' + Math.round(y) + ',' + Math.round(w) + ',' + Math.round(h); if (e.__an !== an) { e.__an = an; e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px'; e.style.width = Math.round(w) + 'px'; e.style.height = Math.round(h) + 'px'; }
  }
  /** bu karede çizilmeyen tabloların düğmeleri kalkar */
  function panelTemizle() { for (var k in panelEl) if (panelEl[k].__kare !== panelKare) { panelEl[k].remove(); delete panelEl[k]; } panelKare++; }
  function panelCiz(C, yer, w, baslik, durum, renk, satirlar, metin, I) {
    var g = C.g, sh = 17, bh = 26, ml = [], kucuk = !I || I.pn !== 'acik';
    if (kucuk) { satirlar = []; metin = ''; bh = 22; g.font = '600 10.5px ' + T.font; w = g.measureText(baslik).width + g.measureText(durum).width + 62; }
    if (metin) { g.font = '500 10.5px ' + T.font; ml = sarmala(g, metin, w - 24); }
    var h = bh + satirlar.reduce(function (a, s) { return a + (s[3] === 'serit' ? 34 : s[3] === 'egri' ? 40 : s[3] === 'cizgi' ? 7 : sh); }, 0) + (ml.length ? ml.length * 14.5 + 11 : 0) + (kucuk ? 0 : 5), p = panelYer(C, yer, w, h), yy = p.y + bh;
    kutu(g, p.x, p.y, w, h, 6); g.fillStyle = zem(kucuk ? 0.78 : 0.94); g.fill();
    g.save(); kutu(g, p.x, p.y, w, h, 7); g.clip(); g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.neutral, 0.9); g.fillRect(p.x, p.y, 2.5, h); g.restore();
    kutu(g, p.x + 0.5, p.y + 0.5, w - 1, h - 1, 6); g.strokeStyle = kucuk ? T.cizgi2 : T.cizgi; g.lineWidth = 1; g.stroke();
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = (kucuk ? '600 10.5px ' : '700 11px ') + T.font; g.fillStyle = kucuk ? T.ikincil : T.text; g.fillText(baslik, p.x + 10, p.y + bh / 2 + 0.5);
    g.textAlign = 'right'; g.fillStyle = renk; g.fillText(durum, p.x + w - 39, p.y + bh / 2 + 0.5);
    var oy = p.y + bh / 2, ox = p.x + w - 29; g.strokeStyle = T.soluk; g.lineWidth = 1.3; g.beginPath(); g.moveTo(ox - 3.5, oy + (kucuk ? -1.5 : 1.5)); g.lineTo(ox, oy + (kucuk ? 2 : -2)); g.lineTo(ox + 3.5, oy + (kucuk ? -1.5 : 1.5)); g.stroke();
    panelDugme(I, p.x, p.y, w, bh, kucuk);
    satirlar.forEach(function (s) {
      if (s[3] === 'cizgi') { g.fillStyle = T.cizgi2; g.fillRect(p.x + 12, yy + 3, w - 23, 1); yy += 7; return; }
      if (s[3] === 'egri') { // sinyallerin birikimli sonucu
        var V = s[1], mn = Math.min.apply(null, V), mxx = Math.max.apply(null, V), ew = w - 23, eh = 30, ex = function (i) { return p.x + 12 + ew * i / (V.length - 1); }, ey = function (v) { return yy + 5 + eh - (v - mn) / Math.max(1e-9, mxx - mn) * eh; }, rs = V[V.length - 1] >= 0 ? s[2][0] : s[2][1];
        g.strokeStyle = notr(0.3); g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(p.x + 12, ey(0)); g.lineTo(p.x + 12 + ew, ey(0)); g.stroke(); g.setLineDash([]);
        g.strokeStyle = rs; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); V.forEach(function (v, i) { if (i) g.lineTo(ex(i), ey(v)); else g.moveTo(ex(i), ey(v)); }); g.stroke();
        yy += 40; return;
      }
      if (s[3] === 'serit') {
        var n = s[1].length, gw = (w - 23 - (n - 1) * 5) / n;
        s[1].forEach(function (z, i) {
          var x0 = p.x + 12 + i * (gw + 5), rk = z.yapi > 0 ? s[2][0] : z.yapi < 0 ? s[2][1] : T.soluk, dolu = z.durum && z.durum === z.yapi;
          kutu(g, x0, yy + 2, gw, 28, 5); g.fillStyle = z.yapi ? rgba(rk, dolu ? 0.2 : 0.07) : notr(0.07); g.fill();
          g.textAlign = 'center'; g.font = '600 9px ' + T.font; g.fillStyle = T.ikincil; g.fillText(z.ad, x0 + gw / 2, yy + 10);
          g.font = '700 10px ' + T.font; g.fillStyle = z.yapi === null ? T.soluk : dolu ? rk : z.yapi ? rgba(rk, 0.75) : T.soluk; g.fillText(z.yapi === null ? '…' : z.yapi > 0 ? '▲' : z.yapi < 0 ? '▼' : '–', x0 + gw / 2, yy + 22);
        });
        yy += 34; return;
      }
      var my = yy + sh / 2 - 1;
      g.font = '500 10.5px ' + T.font; g.textAlign = 'left'; g.fillStyle = T.ikincil; g.fillText(s[0], p.x + 12, my);
      g.font = '600 10.5px ' + T.font; g.textAlign = 'right';
      if (s[3] === 'cubuk') {
        var v = s[1], bx = p.x + w - 11 - 46 - 64;
        g.fillStyle = T.text; g.fillText(!isFinite(v) ? '–' : v < 0 ? 'altında' : v > 100 ? 'üstünde' : '%' + v.toFixed(0), p.x + w - 11, my);
        g.fillStyle = notr(0.22); kutu(g, bx, my - 3, 64, 6, 3); g.fill();
        if (isFinite(v)) { g.fillStyle = s[2]; g.beginPath(); g.arc(bx + 64 * clamp(v, 0, 100) / 100, my, 4, 0, Math.PI * 2); g.fill(); }
      } else { g.fillStyle = s[2]; g.fillText(s[1], p.x + w - 11, my); }
      yy += sh;
    });
    if (ml.length) {
      g.fillStyle = T.cizgi2; g.fillRect(p.x + 12, yy + 2, w - 23, 1);
      g.font = '500 10.5px ' + T.font; g.textAlign = 'left'; g.fillStyle = T.text;
      ml.forEach(function (m, i) { g.fillText(m, p.x + 12, yy + 14 + i * 14.5); });
    }
    (C.paneller = C.paneller || []).push({ x: p.x, y: p.y, w: w, h: h });
    return p;
  }

  /** işaretler üst üste binmesin: aynı yerdeyse uzağa (yon yönünde) kayar */
  function bosYer(l, x, y, yon, gen, boy) {
    for (var k = 0; k < 6; k++) { var yy = y + yon * k * (boy + 3); if (!l.some(function (z) { return Math.abs(z[0] - x) < (gen + z[2]) / 2 && Math.abs(z[1] - yy) < (boy + z[3]) / 2; })) { l.push([x, yy, gen, boy]); return yy; } }
    return y;
  }
  /* ---------- çizim ---------- */
  var fyDogum = {};
  function fyYas(C, an, yeni) { if (!fyDogum[an]) fyDogum[an] = yeni ? C.su : C.su - 1e6; var e = clamp((C.su - fyDogum[an]) / 420, 0, 1); if (e < 1) C.hizli = true; return yumusak(e); }
  function fyCiz(C, S, D, I) {
    if (!D || !D.hazir || !bars.length) return;
    var g = C.g, f = D.f, l = D.e.l, E = derinEksen(C, l), xi = E.xi, n = E.n, ipu = [], dolu = [], sonI = n, atr = f.atr || 0, cY = fyRenk(S, 1), cA = fyRenk(S, -1);
    var gor = function (a, b) { return b >= E.sol && a <= E.sag; };
    var A = f.aralik, sv = f.seviyeler(), kutuSag = Math.min(C.xr - 8, xi(sonI) + 16), canliX = xi(sonI);
    var sagEt = []; // sağ sütun: {p, m, r}
    var sagEkle = function (p, m, r, guc) { var v = sagEt.find(function (z) { return Math.abs(z.p - p) <= 0.06 * atr; }); if (v) { if (v.m.indexOf(m) < 0) v.m += ' · ' + m; if (guc > v.g) { v.r = r; v.g = guc; } } else sagEt.push({ p: p, m: m, r: r, g: guc, b: / (OB|FVG)/.test(m) }); };

    // 1) aralık: yalnız iki ince kapı çizgisi (dolgu istenirse)
    if (S.aralik && A) {
      var x0 = Math.max(-4, xi(Math.max(A.ustI, A.altI))), yU = C.y(A.ust), yA = C.y(A.alt), ic = f.durum === 0;
      if (sonlu(x0, yU, yA) && kutuSag > x0) {
        if (S.dolgu) { var gr = g.createLinearGradient(0, yU, 0, yA), al = ic ? 0.075 : 0.035; gr.addColorStop(0, rgba(cA, al)); gr.addColorStop(0.42, rgba(cA, 0)); gr.addColorStop(0.58, rgba(cY, 0)); gr.addColorStop(1, rgba(cY, al)); g.fillStyle = gr; g.fillRect(x0, yU, kutuSag - x0, yA - yU); }
        [[yU, cA, f.durum > 0, A.ustI], [yA, cY, f.durum < 0, A.altI]].forEach(function (z) {
          var xs0 = Math.max(-4, xi(z[3])); if (!sonlu(xs0)) return;
          g.strokeStyle = rgba(z[1], ic ? 0.6 : 0.3); g.lineWidth = 1; g.setLineDash(z[2] ? [2, 4] : []);
          g.beginPath(); g.moveTo(xs0, z[0]); g.lineTo(kutuSag, z[0]); g.stroke(); g.setLineDash([]);
        });
      }
      sagEkle(A.ust, f.durum > 0 ? 'tavan' : '▲ kapı', cA, 1); sagEkle(A.alt, f.durum < 0 ? 'taban' : '▼ kapı', cY, 1);
    }
    // 2) bölgeler: yeri yapıdan, sağlığı canlı defterden
    var bl = S.bolge ? fyBolgeler(D, S) : []; D.bolgeler = bl;
    if (bl.length) { fyDefterOku(bl, D); bl.forEach(function (z) { z.d = fyDef[D.e.pazar + z.id] || z.d; z.hal = fyHal(z.d); }); fyBolgeCiz(C, S, D, E, kutuSag, ipu, bl, sagEkle); }
    // 3) likidite: her yanda en yakın
    if (S.likidite) [1, -1].forEach(function (yan) {
      f.likit.filter(function (w) { return w.yon === yan && (w.ana || w.adet > 1) && (yan > 0 ? w.f > D.fiyat : w.f < D.fiyat); }).sort(function (a, b) { return Math.abs(a.f - D.fiyat) - Math.abs(b.f - D.fiyat); }).slice(0, S.bolgeAdet).forEach(function (w) {
        var yy = C.y(w.f), xs = Math.max(0, xi(w.i)); if (!sonlu(yy, xs) || yy < 0 || yy > C.yAlt) return;
        g.strokeStyle = notr(0.6); g.lineWidth = 1; g.setLineDash([1, 4]); g.beginPath(); g.moveTo(xs, yy); g.lineTo(kutuSag, yy); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.arc(xs, yy, 2, 0, Math.PI * 2); g.fillStyle = notr(0.8); g.fill();
        sagEkle(w.f, w.adet > 1 ? (yan > 0 ? 'EQH ×' : 'EQL ×') + w.adet : 'likidite', T.ikincil, 0);
      });
    });
    // 4) zigzag (istenirse) ve son dört ucun adı
    var u = f.ana.uclar, bas = 0, q, a, b, x1, y3; while (bas < u.length - 1 && u[bas + 1].fi < E.sol) bas++;
    if (S.zigzag) {
      g.lineJoin = 'round'; g.lineWidth = 1;
      for (q = Math.max(0, bas - 1); q < u.length; q++) {
        a = u[q]; b = u[q + 1]; x1 = xi(a.fi); y3 = C.y(a.f); var son = !b;
        if (!b) { b = f.ana.yon > 0 ? { f: f.ana.tepeF, fi: f.ana.tepeFI, tur: 1 } : { f: f.ana.dipF, fi: f.ana.dipFI, tur: -1 }; if (b.fi <= a.fi) break; }
        if (a.fi > E.sag) break;
        var x2 = xi(b.fi), y4 = C.y(b.f); if (!sonlu(x1, y3, x2, y4)) continue;
        g.strokeStyle = rgba(y4 < y3 ? cY : cA, 0.4); g.setLineDash(son ? [4, 4] : []); g.beginPath(); g.moveTo(x1, y3); g.lineTo(x2, y4); g.stroke(); g.setLineDash([]);
      }
    }
    if (S.adlar) {
      for (q = S.kapsam === 'son' ? Math.max(0, bas, u.length - 4) : Math.max(0, bas - 1); q < u.length; q++) {
        a = u[q]; x1 = xi(a.fi); y3 = C.y(a.f); if (a.fi > E.sag || !sonlu(x1, y3) || x1 < 0) continue;
        var rk3 = a.ad === 'HH' || a.ad === 'HL' ? cY : a.ad === 'LL' || a.ad === 'LH' ? cA : T.ikincil;
        etiket(g, x1, y3 + (a.tur > 0 ? -8 : 8), a.ad, rgba(rk3, 0.75), 'center', 7.5, 0); // ucun hemen üstünde / altında, kaymaz
        ipu.push({ x: x1, y: y3, r: 9, renk: rk3, metin: ({ HH: 'HH · daha yüksek tepe', HL: 'HL · daha yüksek dip', LH: 'LH · daha alçak tepe', LL: 'LL · daha alçak dip', H: 'Tepe', L: 'Dip' })[a.ad] + '\n' + fmtPx(a.f) + ' · ' + (a.onay - a.fi) + ' mum sonra onaylandı, bir daha değişmez' });
      }
    }
    // 5) kırılımlar
    // ince çizgi (CHoCH düz, BOS kesik, iç yapı noktalı), köşeli küçük etiket: dolu = kapanış da geçti, çerçeve = yalnız fitil
    var kirCiz = function (k, ana) {
      if (!gor(k.sevI, k.i)) return;
      var xa = xi(k.sevI), xb = xi(k.i), yy = C.y(k.sev); if (!sonlu(xa, xb, yy)) return;
      var rk = fyRenk(S, k.yon), e = ana ? fyYas(C, D.e.pazar + D.e.sn + ':' + k.i, k.i >= n - 2) : 1, xs = Math.max(0, xa), xo = xs + (xb - xs) * e;
      yy = Math.round(yy) + 0.5;
      g.strokeStyle = rgba(rk, ana ? (k.choch ? 0.95 : 0.7) : 0.5); g.lineWidth = 1; g.setLineDash(ana ? (k.choch ? [] : [4, 3]) : [1, 2]);
      g.beginPath(); g.moveTo(xs, yy); g.lineTo(xo, yy); g.stroke(); g.setLineDash([]);
      // etiket HER ZAMAN çizginin ortasında (kaymaz); çizgi kısaysa tek harf: C / B
      var ad = k.choch ? 'CHoCH' : 'BOS', gen = xb - xs, boy = ana ? 7.5 : 6.5, gw = ana ? (k.choch ? 34 : 24) : (k.choch ? 30 : 21), kisa = gen < gw + 8;
      var mx = (xs + xb) / 2, my = yy, yazi = kisa ? ad.charAt(0) : ad; dolu.push([mx, my, kisa ? 10 : gw, boy + 6]);
      g.globalAlpha = e * (ana ? 1 : 0.85); kareEt(g, mx, my, yazi, rk, ana && k.kapanis !== false, kisa ? boy - 0.5 : boy); g.globalAlpha = 1;
      ipu.push({ x: mx, y: my, r: 16, renk: rk, metin: (ana ? '' : 'İç yapı · ') + ad + (k.choch ? ' · yapı yön değiştirdi' : ' · yapı aynı yönde sürdü') + '\nSeviye ' + fmtPx(k.sev) + (k.kapanis === false ? ', yalnız FİTİLLE geçildi (kapanış geri döndü)' : ', fitil ve kapanış geçti') + (isFinite(k.rvol) ? ' · hacim ×' + k.rvol.toFixed(1) : '') + (isFinite(k.ak) ? ' · mumun net akışı kırılım yönünde %' + (k.ak * 100).toFixed(0) : '') });
    };
    // ekrandaki bütün yapı (1 yıllık geçmişte de); çok sıkışık grafikte iç yapı çizilmez
    var secK = function (L) { if (S.kapsam === 'son') return L.slice(-S.adet); var o = []; for (var q2 = L.length - 1; q2 >= 0; q2--) { var k2 = L[q2]; if (k2.i < E.sol - 1) break; if (k2.sevI <= E.sag) o.push(k2); } return o.reverse(); };
    if (S.ic && (S.kapsam === 'son' || C.spacing >= 0.8)) secK(f.ic.kirilimlar).forEach(function (k) { if (S.ana && f.ana.kirilimlar.some(function (q) { return q.i === k.i && q.yon === k.yon; })) return; kirCiz(k, false); });
    if (S.ana) secK(f.ana.kirilimlar).forEach(function (k) { kirCiz(k, true); });
    // süpürmeler: fitil yapı seviyesini geçti, kapanış dönmedi → × (likidite alındı)
    if (S.supYapi !== false && f.ana.B) secK(f.ana.B.supurmeler).forEach(function (s0) {
      if (!gor(s0.sevI, s0.i)) return; var xs = Math.max(0, xi(s0.sevI)), xb = xi(s0.i), yy = Math.round(C.y(s0.sev)) + 0.5, yu = C.y(s0.uc); if (!sonlu(xs, xb, yy, yu)) return;
      g.strokeStyle = rgba(T.amber, 0.55); g.lineWidth = 1; g.setLineDash([1, 2]); g.beginPath(); g.moveTo(xs, yy); g.lineTo(xb, yy); g.stroke(); g.setLineDash([]);
      etiket(g, xb, yu + (s0.yon > 0 ? -6 : 6), '×', rgba(T.amber, 0.95), 'center', 9, 0);
      ipu.push({ x: xb, y: yu, r: 9, renk: T.amber, metin: 'Süpürme · ' + (s0.choch ? 'yapıyı bozacak seviye' : 'devam seviyesi') + ' ' + fmtPx(s0.sev) + '\nFitil ' + fmtPx(s0.uc) + ' geçti, kapanış geri döndü: kırılım değil, likidite alındı.' + (s0.choch ? ' Korunan seviye yeni uca taşındı.' : '') });
    });
    // 6) süpürme ve tuzak
    {
      if (S.supurme) f.supurmeler.slice(-6).forEach(function (z) { if (!gor(z.i, z.i)) return; var x = xi(z.i), y = C.y(z.p); if (!sonlu(x, y)) return; y = bosYer(dolu, x, y + (z.yon > 0 ? -8 : 8), z.yon > 0 ? -1 : 1, 12, 11); etiket(g, x, y, '×', T.amber, 'center', 11, 0); ipu.push({ x: x, y: y, renk: T.amber, metin: 'Likidite süpürüldü\nFitil ' + fmtPx(z.f) + ' seviyesini aştı, kapanış geri döndü. Buradaki stoplar alındı.\nÖlçümde hemen ters işlem açmak kaybettirdi; bilgi olarak oku.' }); });
      if (S.tuzak) f.tuzaklar.slice(-2).forEach(function (z) { if (!gor(z.i, z.i)) return; var x = xi(z.i), y = C.y(z.p); if (!sonlu(x, y)) return; y = bosYer(dolu, x, y + (z.yon > 0 ? -13 : 13), z.yon > 0 ? -1 : 1, 36, 15); hap(g, x, y, 'tuzak', T.amber, false, 8); ipu.push({ x: x, y: y, r: 18, renk: T.amber, metin: 'Tuzak (sahte çıkış)\nFiyat aralıktan çıktı ama ' + FY_VARS.tuzak + ' mum içinde geri döndü. Aralık sürüyor.' }); });
    }
    // 7) canlı seviyeler
    if (S.seviye && sv.yapi) [[sv.ust, 1], [sv.alt, -1]].forEach(function (z) {
      var q0 = z[0]; if (!q0) return;
      var yy = C.y(q0.p), xs = xi(q0.i); if (!sonlu(yy)) return;
      var devam = z[1] === sv.yapi; if (devam && !S.devam) return;
      var rk = fyRenk(S, z[1]), yakin = atr > 0 && Math.abs(D.fiyat - q0.p) < 0.35 * atr, nab = 1;
      if (yakin) { nab = 0.65 + 0.35 * Math.sin(C.su / 260); C.hizli = true; }
      if (isFinite(xs) && yy > 0 && yy < C.yAlt) { g.strokeStyle = rgba(rk, (devam ? 0.5 : 0.85) * nab); g.lineWidth = devam ? 1 : 1.5; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(Math.max(0, xs), yy); g.lineTo(C.xr, yy); g.stroke(); g.setLineDash([]); }
      sagEkle(q0.p, devam ? 'devam' : 'bozulma', rk, 2);
    });
    // 8) cetvel: aralığın pahalı / ucuz yarısı
    if (S.cetvel && A) {
      var yu = C.y(A.ust), ya = C.y(A.alt), cx = Math.min(C.xr - 6, kutuSag + 5);
      if (sonlu(yu, ya) && ya - yu > 30) {
        var g2 = g.createLinearGradient(0, yu, 0, ya); g2.addColorStop(0, rgba(cA, 0.75)); g2.addColorStop(0.5, notr(0.2)); g2.addColorStop(1, rgba(cY, 0.75));
        kutu(g, cx, yu, 4, ya - yu, 2); g.fillStyle = g2; g.fill();
        var yf = clamp(C.y(D.fiyat), yu, ya); g.beginPath(); g.arc(cx + 2, yf, 4, 0, Math.PI * 2); g.fillStyle = T.zemin; g.fill(); g.strokeStyle = T.text; g.lineWidth = 1.5; g.stroke();
        ipu.push({ x: cx + 2, y: yf, r: 12, renk: T.text, metin: 'Aralıktaki yer: %' + (100 * (D.fiyat - A.alt) / (A.ust - A.alt)).toFixed(0) + '\n0 = taban (ucuz), 100 = tavan (pahalı). Ölçümde "ucuz yarıda al" tek başına işe yaramadı.' });
      }
    }
    // durum şeridi: hangi mumlarda fiyat aralığın dışındaydı
    if (S.serit) {
      var sy = C.yAlt - 4, gen0 = Math.max(1, C.spacing);
      for (var si = Math.max(0, E.sol); si < Math.min(n, E.sag); si++) { var dd = f.durumlar[si]; if (!dd) continue; var sx = xi(si); if (isFinite(sx)) { g.fillStyle = rgba(dd > 0 ? cY : cA, 0.75); g.fillRect(sx - gen0 / 2, sy, gen0 + 0.5, 3); } }
      ipu.push({ x: canliX, y: sy, r: 10, renk: T.text, metin: 'Durum şeridi\nRenkli bölüm: fiyat aralığın dışında (itki). Boş bölüm: aralık içinde, yön bilgisi yok.' });
    }
    if (panelVar(S, D.I)) C.panelIs.push(function () { fyPanel(C, S, D, cY, cA); });
    // 9) sağ sütun yazıları (panelin arkasına düşen etiket panelin soluna alınır)
    C.etiketIs.push(function () {
    sagEt.sort(function (a, b) { return b.p - a.p; }).forEach(function (z) { var yy = C.y(z.p); if (!(sonlu(yy) && yy > 4 && yy < C.yAlt - 4)) return; yy = yer(C, yy - (z.g ? 8 : 7)); var xs = C.xr - 4; (C.paneller || []).forEach(function (p) { if (p.x > C.xr / 2 && yy > p.y - 8 && yy < p.y + p.h + 8) xs = Math.min(xs, p.x - 8); }); etiket(g, xs, yy, z.m + (z.b && z.m.indexOf('kapı') < 0 && z.m.indexOf('bozulma') < 0 ? '' : ' ' + fmtPx(z.p)), z.r, 'right', z.g ? 9 : 8, 0.82); });
    });
    C.ipu = C.ipu.concat(ipu);
  }
  /** öğretmen cümlesi: ne oluyor, neye bakılmalı. Tavsiye değil, durumun anlatımıdır */
  function fyBolgeCumle(l, atr) {
    var z = (l || []).filter(function (q) { return q.ic || q.uzak < 1.5 * atr; }).sort(function (a, b) { return a.uzak - b.uzak; })[0]; if (!z) return '';
    return ' ' + (z.ic ? 'Fiyat ' + (z.yon > 0 ? 'talep' : 'arz') + ' bölgesinin içinde' : (z.yon > 0 ? 'Altta talep' : 'Üstte arz') + ' bölgesi var') + ' (' + fmtPx(z.alt) + ' – ' + fmtPx(z.ust) + ')' + (z.hal === 'dolu' ? ', dolu: ' + fyDefterMetin(z) + '.' : z.hal === 'bos' ? ', içi boş.' : '.');
  }
  /** grafik açılınca / coin ya da dilim değişince kısa selam: durumu bir cümleyle söyler */
  var fySelamAn = '';
  function fySelam(D, S) {
    if (!D || !D.hazir || !D.f || !D.f.aralik) return; var an = D.e.pazar + ':' + D.e.sn; if (fySelamAn === an || simdi() - (D.e.ilkT || 0) < 2500) return; fySelamAn = an; delete konSon['selam' + an];
    konus('selam' + an, D.e.base + ', ' + zdUzun(D.e.sn) + '. ' + fyCumle(D.f, D.fiyat, D.f.N) + fyBolgeCumle(fyBolgeler(D, S), D.f.atr), D.f.durum ? fyRenk(S, D.f.durum) : T.vurgu, 1);
  }
  function fyCumle(f, fiyat, n) {
    var A = f.aralik, y = f.ana.yapi, sv = f.seviyeler();
    if (!A) return 'Yapı için henüz yeterli tepe ve dip yok.';
    var yer = 100 * (fiyat - A.alt) / (A.ust - A.alt), m, sonTuzak = f.tuzaklar.length ? f.tuzaklar[f.tuzaklar.length - 1] : null;
    if (f.durum === 0) {
      m = sonTuzak && n - sonTuzak.i <= 10 ? 'Son çıkış tuzak oldu, fiyat yeniden aralıkta.' : 'Fiyat aralığın içinde' + (yer >= 0 && yer <= 100 ? ' (%' + yer.toFixed(0) + ')' : '') + '.';
      return m + ' Burada yön bilgisi yok. ' + fmtPx(A.ust) + ' üstünde ya da ' + fmtPx(A.alt) + ' altında kapanışı bekle.';
    }
    var yuk = f.durum > 0, boz = yuk ? sv.alt : sv.ust;
    m = n - f.durumI <= 5 ? 'Yeni çıkış: kapanış aralığın ' + (yuk ? 'üstünde' : 'altında') + '. İlk 5 mumda beşte biri geri döner.' : 'Fiyat aralığın ' + (yuk ? 'üstünde' : 'altında') + ', ' + (n - f.durumI) + ' mumdur.';
    if (f.ic.yapi === -f.durum) m += ' İç yapı ters: düzeltme olabilir.';
    if (boz) m += f.m && f.m.o.kirilim !== 'kapanis' ? ' Yapı ' + fmtPx(boz.p) + (yuk ? ' altına' : ' üstüne') + ' fitil değince döner.' : ' Yapı ' + fmtPx(boz.p) + (yuk ? ' altında' : ' üstünde') + ' kapanışla bozulur.';
    return m;
  }
  /** canlı defter ve işlem akışı (bütün borsalar) */
  function fyAkis(f, fiyat, cY, cA) {
    var l = [], ak = akisNet(5), top = ak.al + ak.sat;
    if (top > 0) { var o = 100 * ak.al / top; l.push(['Akış · 5 dk', (o >= 50 ? 'alıcı %' : 'satıcı %') + (o >= 50 ? o : 100 - o).toFixed(0) + ' · ' + usd(top), o > 55 ? cY : o < 45 ? cA : T.text]); }
    var oi = oiDegisim(900); if (oi !== null && isFinite(oi)) l.push(['Açık poz. · 15 dk', (oi >= 0 ? '+' : '−') + Math.abs(oi).toFixed(2) + '%', Math.abs(oi) < 0.15 ? T.text : T.amber]);
    var en = null; for (var id in takoz) { var w = takoz[id]; if (w.yon < 0 ? w.p > fiyat : w.p < fiyat) if (!en || Math.abs(w.p - fiyat) < Math.abs(en.p - fiyat)) en = w; }
    if (en) l.push(['Yakın duvar', (en.yon > 0 ? 'alış ' : 'satış ') + usd(en.v) + ' · ' + fmtPx(en.p), en.yon > 0 ? cY : cA]);
    return l;
  }
  function fyPanel(C, S, D, cY, cA) {
    var f = D.f, A = f.aralik, tam = S.panel === 'tam', sv = f.seviyeler(), l = [], yon = function (y) { return y > 0 ? '▲ yükselen' : y < 0 ? '▼ düşen' : '–'; }, rk = f.durum > 0 ? cY : f.durum < 0 ? cA : T.ikincil;
    var uzak = function (p) { var d = 100 * (p / D.fiyat - 1); return fmtPx(p) + ' · ' + (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2) + '%'; };
    l.push(['Ana yapı', yon(f.ana.yapi), fyRenk(S, f.ana.yapi)]);
    l.push(['İç yapı', yon(f.ic.yapi), fyRenk(S, f.ic.yapi)]);
    if (A) l.push(['Aralıktaki yer', 100 * (D.fiyat - A.alt) / (A.ust - A.alt), rk === T.ikincil ? T.mavi : rk, 'cubuk']);
    var boz = sv.yapi > 0 ? sv.alt : sv.yapi < 0 ? sv.ust : null, dev = sv.yapi > 0 ? sv.ust : sv.yapi < 0 ? sv.alt : null;
    if (boz) l.push(['Bozulma', uzak(boz.p), T.text]);
    [[-1, 'Arz'], [1, 'Talep']].forEach(function (q) { var z = (D.bolgeler || []).filter(function (w) { return w.yon === q[0]; })[0]; if (z) l.push([q[1] + ' · ' + fyTurAd(z) + (z.kaynak ? ' ' + z.kaynak : ''), fmtPx(q[0] > 0 ? z.ust : z.alt) + (z.d && z.d.oran !== null ? ' · ×' + z.d.oran.toFixed(1) : ''), z.hal === 'dolu' ? fyRenk(S, q[0]) : T.text]); });
    if (tam && dev) l.push(['Devam', uzak(dev.p), T.text]);
    if (D.ust && D.ust.length) l.push(['', [{ ad: zdYaz(tf), yapi: f.ana.yapi, durum: f.durum }].concat(D.ust.map(function (z) { return { ad: zdYaz(z.sn), yapi: z.yapi, durum: z.durum }; })), [cY, cA], 'serit']);
    if (S.akis) { var ak = fyAkis(f, D.fiyat, cY, cA); if (!tam) ak = ak.slice(0, 1); if (ak.length) { l.push(['', '', '', 'cizgi']); l = l.concat(ak); } }
    if (tam) {
      var bk = ['dolu', 'normal', 'bos'].map(function (h) { var k = ui.bolgeKarne[h]; return k && k.n ? (h === 'bos' ? 'boş' : h) + ' ' + k.k + '/' + k.n : ''; }).filter(Boolean).join(' · ');
      l.push(['Canlı bölge karnesi', bk || 'henüz dokunuş yok', T.text]);
      var o = f.akisOzet(), K = f.karne, ks = function (k) { var q = otoKarne(k.k, k.n); return [q[0].replace('şanstan farksız', 'yazı-tura').replace('şansın üstünde', 'şans üstü').replace('şansın altında', 'şans altı'), q[1]]; };
      l.push(['', '', '', 'cizgi']);
      l.push(['Karne · aralık dışı', isFinite(o.t) ? (o.ort >= 0 ? '+' : '−') + Math.abs(o.ort * 100).toFixed(1) + '% ATR/mum · t=' + o.t.toFixed(1) : 'veri az', o.t > 1.96 ? cY : o.t < -1.96 ? cA : T.ikincil]);
      [['Karne · BOS', K.bos], ['Karne · CHoCH', K.choch], ['Karne · itişli kırılım', K.icItis], ['Karne · OB dokunuş', K.ob], ['Karne · süpürme tersi', K.supurme]].forEach(function (z) { var q = ks(z[1]); l.push([z[0], q[0], q[1]]); });
      l.push(['Aralık çıkışı · tuzak', f.tuzakSay.cikis + ' · ' + f.tuzakSay.tuzak, T.text]);
    }
    panelCiz(C, S.yer, tam ? 252 : 222, 'Followoney', f.durum > 0 ? 'İTKİ ▲' : f.durum < 0 ? 'İTKİ ▼' : 'ARALIK', rk, l, S.anlatim ? fyCumle(f, D.fiyat, f.N) + fyBolgeCumle(D.bolgeler, f.atr) : '', D.I);
  }
