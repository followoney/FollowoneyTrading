  /* =========================== İZ SÜREN STOP (MOST) — GRAFİK =========================== */
  // Takip varken çizgi düz ve parlak, fiyatla arası hafif dolgulu; beklerken noktalı ve soluk. Giriş ▲▼, çıkış ○ ve sonucu.
  // Bütün işaretler kapanmış mumda oluşur ve silinmez. Kâğıt takiptir: emir gönderilmez.
  function izAtr(S) { return S.tur !== 'yuzde'; }
  function izYuzde(S) { return S.tur === 'yuzde'; }
  var IZ_GST = {
    ad: 'İz Süren Stop · MOST', kisa: 'İz süren stop', grup: 'kendi',
    not: 'Fiyatın arkasından gelen, geri gevşemeyen stop. Yatayda susar: takip ancak fiyat aralıktan çıkınca başlar. Sınavı geçti; kazanan işlem %38–45',
    ayar: [
      A_bas('Stop'),
      A_sec('tur', 'Genişlik türü', 'atr', [['atr', 'ATR · her grafiğe uyar'], ['yuzde', 'Yüzde · özgün MOST']]),
      A_eger(izAtr, A_sec('k', 'Genişlik', 5, [[3, 'Dar · 3 ATR'], [5, 'Dengeli · 5 ATR'], [8, 'Geniş · 8 ATR']])),
      A_eger(izYuzde, A_sayi('yuzde', 'Stop yüzdesi', 2, 0.05, 30, 0.05)),
      A_eger(izYuzde, A_sayi('n', 'Ortalama (mum)', 3, 1, 200)),
      A_sec('onay', 'Takip ne zaman başlasın', 'itki', [['itki', 'Aralıktan çıkınca'], ['duz', 'Her dönüşte (özgün)']]),
      A_bas('Görünüm'),
      A_evet('dolgu', 'Fiyatla stop arasını boya', true),
      A_evet('islem', 'Giriş ve çıkış işaretleri', true),
      A_sayi('adet', 'Son kaç takip', 3, 1, 40),
      A_evet('bekle', 'Beklerken de çizgiyi göster', true, 'Noktalı ve soluk'),
      A_renk('cYuk', 'Yükselen', 'bull'), A_renk('cAsg', 'Düşen', 'bear'),
      A_bas('Panel'),
      A_sec('panel', 'Panel', 'ozet', [['yok', 'Kapalı'], ['ozet', 'Özet'], ['tam', 'Ayrıntılı']]),
      A_evet('anlatim', 'Cümleyle anlat', true),
      A_sec('yer', 'Konum', 'sagust', [['sagust', 'Sağ üst'], ['sagalt', 'Sağ alt'], ['solust', 'Sol üst'], ['solalt', 'Sol alt']]),
      A_bas('Bildirim'),
      A_evet('alGir', 'Takip başlayınca', true),
      A_evet('alCik', 'Stop kırılınca', true),
      A_evet('alYakin', 'Fiyat stopa yaklaşınca', true),
      A_evet('alDon', 'Her yön dönüşünde', false)
    ],
    surum: function () { var e = derin[SEM.pazar + ':' + tf]; return e ? e.ver + (e.hata ? 'h' : '') : 'y'; },
    hesap: function (S, I) { return izDurum(S, I || {}); },
    poz: function (D) { return D.z ? { B: D.e.l, p: D.z.tak, not: 'Takip açıkken pozisyonda, yatayda (takip yok) dışarıda.' } : null; },
    ciz: function (C, S, I, D) { izCiz(C, S, D); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      var z = D.z, r = fyRenk(D.S, z.d);
      return [[z.p > 0 ? 'takip ▲' : z.p < 0 ? 'takip ▼' : 'bekle', z.p ? r : T.ikincil], [fmtPx(z.s), z.p ? r : T.ikincil]];
    },
    uyar: function () { var e = derin[SEM.pazar + ':' + tf]; return e && e.hazir && e.l.length < 400 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function izAyar(S) { return { tur: S.tur, k: +S.k, yuzde: +S.yuzde, n: S.tur === 'yuzde' ? S.n : +S.k >= 8 ? 10 : 3, onay: S.onay }; }
  function izDurum(S, I) {
    var e = derinMum(tf), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir) return D;
    var r = gstRun[I.id] || (gstRun[I.id] = {}), ck = izAyar(S), an0 = e.pazar + ':' + e.sn, an = an0 + ':' + (e.l.length ? e.l[0].t : 0) + JSON.stringify(ck);
    if (r.zAn !== an || r.z.N > e.l.length) { r.zAn = an; r.z = new IzStop(ck); }
    if (r.zKay !== an0) { r.zKay = an0; r.alT = e.l.length ? e.l[e.l.length - 1].t : 0; }
    var once = r.z.N;
    while (r.z.N < e.l.length) r.z.ekle(e.l[r.z.N]);
    D.z = r.z;
    if (r.z.N > once && I.id && !I.gizli) izBildir(r, e, S, r.z);
    var sonT = e.l.length ? e.l[e.l.length - 1].t : 0, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.fiyat = b ? b.c : e.l.length ? e.l[e.l.length - 1].c : NaN;
    // canlı yaklaşma: fiyat stopa 0,5 ATR'den yakınsa (mum başına bir kez)
    if (I.id && !I.gizli && S.alYakin && r.z.p && b && Math.abs(D.fiyat / r.z.s - 1) < 0.5 * r.z.fy.a && (D.fiyat - r.z.s) * r.z.p > 0) anlat('izY' + an0 + ':' + sonT + r.z.p, 'İz süren stop · ' + zdYaz(e.sn) + ' · fiyat stopa yakın: ' + fmtPx(r.z.s), T.amber, 1, 600000);
    return D;
  }
  function izBildir(r, e, S, z) {
    z.olaylar.forEach(function (o) {
      var m = e.l[o.i]; if (!m || m.t <= r.alT) return;
      var bas = 'İz süren stop · ' + zdYaz(e.sn) + ' · ', an = 'iz' + o.tip + e.base + e.sn + ':' + m.t + o.yon, rk = fyRenk(S, o.yon), ok = o.yon > 0 ? '▲' : '▼';
      if (o.tip === 'gir' && S.alGir) anlat(an, bas + ok + ' takip başladı · kapanış ' + fmtPx(o.p) + ' · stop ' + fmtPx(o.stop) + ' · ' + riskOzet(o.p, o.stop), rk, 1.5);
      if (o.tip === 'cik' && S.alCik) anlat(an, bas + 'stop kırıldı · kapanış ' + fmtPx(o.p) + ' · takip sonucu ' + (o.bp >= 0 ? '+' : '−') + Math.abs(o.bp / 100).toFixed(2) + '% (ücret sonrası)', T.amber, 1.5);
      if (o.tip === 'gir') { efekt('glitch', { t: m.t + tzOff, p: o.p, ad: 'TAKİP ' + ok, renk: rk, boy: 17, dy: -o.yon * 30 }); efekt('isin', { p: o.stop, renk: rk }); konus(an, (o.yon > 0 ? 'Yukarı' : 'Aşağı') + ' takip başladı, stop ' + fmtPx(o.stop) + '.', rk, 2); }
      if (o.tip === 'cik') { efekt('kirik', { t: m.t + tzOff, p: z.stop[Math.max(0, o.i - 1)], renk: rk, ad: 'STOP KIRILDI' }); konus(an, 'Stop kırıldı, takip bitti. Sonuç ' + (o.bp >= 0 ? 'artı' : 'eksi') + ' yüzde ' + Math.abs(o.bp / 100).toFixed(2) + '.', T.amber, 2); }
      if (o.tip === 'donus' && S.alDon) anlat(an, bas + ok + ' stop yön değiştirdi', rk, 1);
    });
    if (e.l.length) r.alT = e.l[e.l.length - 1].t;
  }
  function izTik() { ui.gst.forEach(function (I) { if (I.tur === 'iz' && !I.gizli) { derinMum(tf); gstVeri(I, gstAyar(I)); } }); }
  /** sağ sütun etiketi: panelin arkasına düşerse panelin soluna geçer */
  function sagEtiket(C, p, metin, renk, boy) {
    var yy = C.y(p); if (!sonlu(yy) || yy < 4 || yy > C.yAlt - 4) return;
    yy = yer(C, yy - 8); var xs = C.xr - 4;
    (C.paneller || []).forEach(function (q) { if (q.x > C.xr / 2 && yy > q.y - 8 && yy < q.y + q.h + 8) xs = Math.min(xs, q.x - 8); });
    etiket(C.g, xs, yy, metin, renk, 'right', boy || 9, 0.82);
  }
  function izCiz(C, S, D) {
    if (!D || !D.hazir || !bars.length) return;
    var g = C.g, z = D.z, l = D.e.l, E = derinEksen(C, l), xi = E.xi, n = E.n, cY = fyRenk(S, 1), cA = fyRenk(S, -1), ipu = [], dolu = [];
    var a = Math.max(1, E.sol), b = Math.min(n - 1, E.sag), i, q;
    // 1) stop çizgisi: aynı yön ve takip durumundaki parçalar
    var parca = function (i0, i1) {
      var yon = z.yon[i0], tk = z.tak[i0] !== 0, rk = yon > 0 ? cY : cA, p = [];
      if (!tk && (!S.bekle || i1 < n - 1)) return; // beklerken yalnız şu anki stop
      for (var k = i0; k <= i1; k++) { var x = xi(k), y = C.y(z.stop[k]); if (sonlu(x, y)) p.push([x, y, k]); }
      if (!p.length) return;
      if (i1 === n - 1) p.push([xi(n) + 6, p[p.length - 1][1], n]);
      if (p.length < 2) p.push([p[0][0] + C.spacing * 0.6, p[0][1], p[0][2]]);
      if (tk && S.dolgu) {
        g.beginPath(); p.forEach(function (w, m) { if (m) g.lineTo(w[0], w[1]); else g.moveTo(w[0], w[1]); });
        for (var m = p.length - 1; m >= 0; m--) { var kk = Math.min(p[m][2], n - 1), yc = C.y(p[m][2] >= n ? D.fiyat : l[kk].c); if (sonlu(yc)) g.lineTo(p[m][0], yc); }
        g.closePath(); g.fillStyle = rgba(rk, T.acik ? 0.045 : 0.06); g.fill();
      }
      g.lineJoin = 'round'; g.strokeStyle = rgba(rk, tk ? 1 : 0.6); g.lineWidth = tk ? 2 : 1.3; g.setLineDash(tk ? [] : [2, 4]);
      if (tk) { g.shadowColor = rk; g.shadowBlur = par(6); }
      g.beginPath(); p.forEach(function (w, m) { if (m) g.lineTo(w[0], w[1]); else g.moveTo(w[0], w[1]); }); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
      if (tk && i1 === n - 1 && C.ortam) C.ortam.push({ tip: 'akis', pts: p.map(function (w) { return [w[0], w[1]]; }), renk: rk });
    };
    for (i = a, q = a; i <= b; i++) if (i === b || z.yon[i + 1] !== z.yon[i] || (z.tak[i + 1] !== 0) !== (z.tak[i] !== 0)) { parca(q, i); q = i + 1; }
    // 2) girişler, çıkışlar
    if (S.islem) {
      var isl = z.islemler.slice(-S.adet), son = z.acik ? isl.concat([{ yon: z.acik.yon, gi: z.acik.gi, gp: z.acik.gp, acik: true }]) : isl;
      son.forEach(function (t) {
        var x1 = xi(t.gi), y1 = C.y(t.gp), rk = t.yon > 0 ? cY : cA;
        if (!t.acik && t.ci < E.sol) return; if (t.gi > E.sag) return;
        if (!t.acik) {
          var x2 = xi(t.ci), y2 = C.y(t.cp), rs = t.bp > 0 ? T.mint : T.soluk;
          if (sonlu(x1, y1, x2, y2)) {
            g.beginPath(); g.arc(x2, y2, 3, 0, Math.PI * 2); g.fillStyle = T.zemin; g.fill(); g.strokeStyle = rs; g.lineWidth = 1.5; g.stroke();
            var ye = bosYer(dolu, x2, y2 + (t.yon > 0 ? 13 : -13), t.yon > 0 ? 1 : -1, 42, 11), sn = (t.bp >= 0 ? '+' : '−') + Math.abs(t.bp / 100).toFixed(Math.abs(t.bp) >= 1000 ? 1 : 2) + '%';
            etiket(g, x2, ye, sn, t.bp > 0 ? T.mint : T.ikincil, 'center', 8.5, 0.75);
            ipu.push({ x: x2, y: y2, r: 12, renk: rk, metin: 'Stop kırıldı, takip bitti\nGiriş ' + fmtPx(t.gp) + ' → çıkış ' + fmtPx(t.cp) + ' · ' + (t.ci - t.gi) + ' mum\nSonuç ' + sn + ' (ücret sonrası ' + (t.net >= 0 ? '+' : '−') + Math.abs(t.net).toFixed(1) + ' ATR)' });
          }
        }
        if (!sonlu(x1, y1) || x1 < -8) return;
        var m0 = l[t.gi], yg = C.y(t.yon > 0 ? m0.l : m0.h) + (t.yon > 0 ? 12 : -12); if (!sonlu(yg)) return;
        yg = bosYer(dolu, x1, yg, t.yon > 0 ? 1 : -1, 14, 12);
        g.fillStyle = rk; g.shadowColor = rk; g.shadowBlur = par(8); g.beginPath(); g.moveTo(x1, yg - t.yon * 5); g.lineTo(x1 - 5.5, yg + t.yon * 4.5); g.lineTo(x1 + 5.5, yg + t.yon * 4.5); g.closePath(); g.fill(); g.shadowBlur = 0;
        ipu.push({ x: x1, y: yg, r: 12, renk: rk, metin: (t.yon > 0 ? '▲ Yukarı' : '▼ Aşağı') + ' takip başladı\nKapanış ' + fmtPx(t.gp) + '. Stop aynı yöndeydi' + (S.onay === 'itki' ? ' ve fiyat aralığın dışına çıktı.' : '.') + (t.acik ? '\nTakip sürüyor.' : '') });
      });
    }
    if (panelVar(S, D.I)) C.panelIs.push(function () { izPanel(C, S, D, cY, cA); });
    C.etiketIs.push(function () { sagEtiket(C, z.s, (z.p ? 'stop ' : 'stop (bekliyor) ') + fmtPx(z.s), z.p ? (z.d > 0 ? cY : cA) : T.ikincil, 9); });
    C.ipu = C.ipu.concat(ipu);
  }
  function izCumle(z, fiyat, onay) {
    var yuk = z.d > 0;
    if (z.p) {
      var a = z.acik, kilit = (z.s / a.gp - 1) * a.yon * 100;
      return (a.yon > 0 ? 'Yukarı' : 'Aşağı') + ' takip sürüyor. Kapanış ortalaması ' + fmtPx(z.s) + (yuk ? ' altına inerse' : ' üstüne çıkarsa') + ' takip biter.' + (kilit > 0.05 ? ' Stop girişin ilerisinde: %' + kilit.toFixed(2) + ' korunuyor.' : '');
    }
    if (onay === 'duz') return 'Takip yok.';
    return 'Bekliyor: stop ' + (yuk ? 'yukarı' : 'aşağı') + ' yönde ama fiyat henüz aralığın ' + (yuk ? 'üstüne çıkmadı' : 'altına inmedi') + '. Yataydaki dönüşler yanıltır.';
  }
  function izPanel(C, S, D, cY, cA) {
    var z = D.z, l = [], rk = z.p > 0 ? cY : z.p < 0 ? cA : T.ikincil, yz = function (v, d) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d === undefined ? 2 : d) + '%'; };
    l.push(['Stop', fmtPx(z.s) + ' · ' + yz((z.s / D.fiyat - 1) * 100), z.p ? rk : T.text]);
    if (z.acik) {
      var kar = (D.fiyat / z.acik.gp - 1) * z.acik.yon * 100, kl = (z.s / z.acik.gp - 1) * z.acik.yon * 100;
      l.push(['Giriş', fmtPx(z.acik.gp) + ' · ' + (z.N - z.acik.gi) + ' mum', T.text]);
      l.push(['Şu an', yz(kar), kar >= 0 ? T.mint : T.amber]);
      l.push([kl >= 0 ? 'Korunan' : 'Stopa kadar risk', yz(kl), kl >= 0 ? T.mint : T.ikincil]);
    } else l.push(['Aralık durumu', z.fy.durum > 0 ? 'itki ▲' : z.fy.durum < 0 ? 'itki ▼' : 'aralık içinde', z.fy.durum > 0 ? cY : z.fy.durum < 0 ? cA : T.text]);
    var bo = z.acik ? boyutYazi(z.acik.gp, z.acik.stop) : ''; if (S.panel === 'tam' && bo) l.push(['Kâğıt ' + bo.split(' ')[0], bo.split(' ').slice(1).join(' ').split(' · ')[0], T.text]);
    var K = z.karne();
    l.push(['', '', '', 'cizgi']);
    l.push(['Bu grafikte', K.n < 10 ? 'veri az (' + K.n + ' takip)' : K.n + ' takip · %' + (100 * K.kaz).toFixed(0) + ' kazandı', T.text]);
    if (S.panel === 'tam' && K.n >= 10) { l.push(['Ortalama sonuç', yz(K.bp / 100) + ' · ' + (K.net >= 0 ? '+' : '−') + Math.abs(K.net).toFixed(2) + ' ATR', K.net > 0 ? T.mint : T.amber]); l.push(['Güvenilirlik', isFinite(K.t) ? 't=' + K.t.toFixed(1) + (Math.abs(K.t) < 1.96 ? ' · şanstan farksız' : K.t > 0 ? ' · şans üstü' : ' · şans altı') : '–', K.t > 1.96 ? T.mint : T.ikincil]); }
    panelCiz(C, S.yer, S.panel === 'tam' ? 236 : 222, 'İz Süren Stop', z.p > 0 ? 'TAKİP ▲' : z.p < 0 ? 'TAKİP ▼' : 'BEKLE', rk, l, S.anlatim ? izCumle(z, D.fiyat, S.onay) : '', D.I);
  }
