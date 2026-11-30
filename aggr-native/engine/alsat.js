  /* =========================== FOLLOWONEY AL-SAT — GRAFİK =========================== */
  // Grafikte: AL / SAT hapı, açık sinyalde risk ve hedef kutusu, yürüyen stop, yarı kâr işareti, sonuç (R). Beklerken tetik çizgisi.
  // Geçmiş sinyaller sonuçlarıyla durur, silinmez. Kâğıt üzerindedir.
  var AS_NEDEN = { donus: 'Dönüş: geri çekilme bitti (iç CHoCH)', devam: 'Devam: iç yapı aynı yönde kırıldı (iç BOS)' };
  var AS_ELENEN = { engel: 'Dilimlerden biri ters yönde itkideydi.', ruzgar: 'Kendi dilimi ve 1 saat birlikte itkide değildi.', yer: 'Fiyat bacağın yarısından fazlasını geri vermişti.', akinti: '28 günlük akıntı ters yöndeydi (Wyckoff: pusula).', akis: "Sinyal mumunda net piyasa alıcısı %5'in altındaydı: kırılımı alıcı itmiyordu.", yildiz: '10 dakikanın altında yıldız şart; ikinci geçiş ya da derin nefes yoktu.' };
  // sinyalin nedenleri: kitaptaki fikir, ölçülen hâliyle
  function asKitap(t) { return ['Wyckoff · 28 günlük akıntı aynı yönde' + (isFinite(t.mom) ? ' (%' + Math.abs((Math.exp(t.mom) - 1) * 100).toFixed(0) + ')' : '') + ' ✓', 'Livermore · kendi dilim ve 1 saat itkide ✓', (t.ikinci ? 'Gann · ikinci geçiş ★' : 'Gann · ikinci geçiş yok'), (t.nefes ? 'Derin nefes ★' : 'Nefes normal'), isFinite(t.ak) ? 'Akış · sinyal mumu yönünde %' + (t.ak * 100).toFixed(0) + (t.yon > 0 ? ' ✓' : '') : 'Akış verisi yok'].join('\n'); }
  var ALSAT_GST = {
    ad: 'Followoney Al-Sat', kisa: 'Al-Sat', grup: 'kendi',
    not: 'Price action sinyali, yalnız Followoney yapısından: büyük akıntı + iki dilim itkisi + iç kırılım. Giriş, stop ve hedef çizer, nedenini ve kaynağını anlatır, sonucunu yazar',
    ayar: [
      A_bas('Sinyal'),
      A_evet('suzgec', 'Sahte sinyal süzgeci', true, 'Kapatınca her iç kırılım sinyal olur; 5 dk ölçümünde zarar etti'),
      A_evet('akis', 'AL için akış onayı (net alıcı ≥ %5)', true, 'Akış grafikteki borsanın, o vermiyorsa Binance\'in mum verisinden; hiçbiri yoksa şart aranmaz'),
      A_sec('cikis', 'Yarıdan sonra', 'ana', [['ana', 'Sabırlı · ana dibi izler (önerilen)'], ['ic', 'Dengeli · iç dibi izler, erken çıkar']]),
      A_bas('Görünüm'),
      A_evet('kutu', 'Risk ve hedef kutusu', true),
      A_evet('izler', 'Yürüyen stop çizgisi', true),
      A_evet('hazir', 'Beklerken tetik çizgisi', true, 'Hangi kapanış AL ya da SAT yapar'),
      A_sayi('adet', 'Son kaç sinyal', 6, 1, 60),
      A_evet('elenen', 'Elenen sahte sinyaller', false, 'Soluk ×, üstüne gelince nedeni'),
      A_renk('cYuk', 'Al', 'bull'), A_renk('cAsg', 'Sat', 'bear'),
      A_bas('Tablo'),
      A_sec('panel', 'Tablo', 'ozet', [['yok', 'Kapalı'], ['ozet', 'Özet'], ['tam', 'Ayrıntılı']]),
      A_evet('anlatim', 'Cümleyle anlat', true),
      A_sec('yer', 'Konum', 'sagust', [['sagust', 'Sağ üst'], ['sagalt', 'Sağ alt'], ['solust', 'Sol üst'], ['solalt', 'Sol alt']]),
      A_bas('Bildirim'),
      A_evet('alGir', 'AL / SAT gelince', true),
      A_evet('alYari', 'Yarı kâr ve stop girişte', true),
      A_evet('alCik', 'Sinyal bitince', true)
    ],
    surum: function () { var e = derin[SEM.pazar + ':' + tf]; return e ? e.ver + (e.hata ? 'h' : '') : 'y'; },
    hesap: function (S, I) { return asDurum(S, I || {}); },
    ciz: function (C, S, I, D) { asCiz(C, S, D); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      var P = D.z.p; return [[P ? (P.yon > 0 ? 'AL ▲' : 'SAT ▼') : 'sinyal yok', P ? fyRenk(D.S, P.yon) : T.ikincil]];
    },
    uyar: function () { if (tf < 300 || tf > 14400) return 'bu dilim sınanmadı; sınanan 5 dk – 4 saat'; if (tf < 600) return 'bu dilimde yalnız ★ sinyaller verilir'; var e = derin[SEM.pazar + ':' + tf]; return e && e.hazir && e.l.length < 900 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function asR(v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + 'R'; }
  function asDurum(S, I) {
    var e = derinMum(tf), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir) return D;
    if (!e.akisHazir) { D.hazir = false; D.hata = e.hata; return D; } // akış verisi yerine oturmadan sinyal hesaplanmaz
    var e1 = tf < 3600 ? derinMum(3600, true) : null, e4 = tf < 3600 ? derinMum(14400, true) : null, eg = tf < 86400 ? derinMum(86400, true) : null;
    // 3000 mumdan azıyla sinyaller sonradan kayabiliyor: uzun geçmiş gelene kadar (birkaç saniye) beklenir
    if ((e1 && (!e1.hazir || !e4.hazir)) || (eg && !eg.hazir) || (!e.tam && e.l.length < 3000)) { D.hazir = false; D.hata = (e1 && (e1.hata || e4.hata)) || (eg && eg.hata) || e.hata; return D; }
    var r = gstRun[I.id] || (gstRun[I.id] = {}), ck = { sn: e.sn, suzgec: !!S.suzgec, cikis: S.cikis || 'ana', akis: S.akis === false ? 0 : 0.05 }, an0 = e.pazar + ':' + e.sn, an = an0 + ':' + (e.l.length ? e.l[0].t : 0) + JSON.stringify(ck);
    if (r.gAn !== an || r.g.N > e.l.length) { r.gAn = an; r.g = new FyAlSat({ sn: ck.sn, suzgec: ck.suzgec, cikis: ck.cikis, akis: ck.akis, on: { h1: e1 ? e1.l : null, h4: e4 ? e4.l : null, g1: eg ? eg.l : null } }); }
    if (r.gKay !== an0) { r.gKay = an0; r.alT = e.l.length ? e.l[e.l.length - 1].t : 0; }
    var once = r.g.N; while (r.g.N < e.l.length) r.g.ekle(e.l[r.g.N]);
    D.z = r.g;
    if (r.g.N > once && I.id && !I.gizli) asBildir(r, e, S, r.g);
    var sonT = e.l.length ? e.l[e.l.length - 1].t : 0, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.fiyat = b ? b.c : e.l.length ? e.l[e.l.length - 1].c : NaN;
    return D;
  }
  function asBildir(r, e, S, z) {
    z.olaylar.forEach(function (o) {
      var m = e.l[o.i]; if (!m || m.t <= r.alT) return;
      var bas = 'Al-Sat · ' + zdYaz(e.sn) + ' · ', an = 'as' + o.tip + e.base + e.sn + ':' + m.t + o.yon, rk = fyRenk(S, o.yon), ad = o.yon > 0 ? 'AL' : 'SAT';
      if (o.tip === 'gir') {
        if (S.alGir) anlat(an, bas + (o.yon > 0 ? '▲ ' : '▼ ') + ad + (o.yildiz ? ' ★' : '') + ' · kapanış ' + fmtPx(o.p) + ' · stop ' + fmtPx(o.stop) + ' · 1R ' + fmtPx(o.hedef) + ' · ' + riskOzet(o.p, o.stop), rk, 2);
        efekt('sinyal', { t: m.t + tzOff, p: o.p, yon: o.yon, renk: rk, ad: ad + (o.yon > 0 ? ' ▲' : ' ▼') });
        konus(an, (o.yon > 0 ? 'Al' : 'Sat') + (o.yildiz ? ' sinyali, yıldızlı' : ' sinyali') + ', kapanış ' + fmtPx(o.p) + '. Stop ' + fmtPx(o.stop) + ', ilk hedef ' + fmtPx(o.hedef) + '. ' + (z.p && z.p.ikinci ? 'Gann: ikinci geçiş daha sağlamdır.' : 'Akıntı ve iki dilim aynı yönde.'), rk, 2);
      }
      if (o.tip === 'yari') {
        if (S.alYari) anlat(an, bas + ad + ' 1R hedefi gördü ' + fmtPx(o.p) + ' · yarısı alındı, stop girişe çekildi', T.mint, 1.5);
        efekt('kivilcim', { t: m.t + tzOff, p: o.p, yon: o.yon, renk: T.mint }); efekt('glitch', { t: m.t + tzOff, p: o.p, ad: '½ 1R', renk: T.mint, boy: 17, dy: -o.yon * 22 });
        konus(an, 'Birinci hedef geldi. Yarısı alındı, stop girişe çekildi.', T.mint, 2);
      }
      if (o.tip === 'cik') {
        var rs = o.R > 0 ? T.mint : T.amber;
        if (S.alCik) anlat(an, bas + ad + ' bitti ' + fmtPx(o.p) + ' · sonuç ' + asR(o.R) + ' (ücret sonrası)', rs, 1.5);
        if (o.sonuc === 'stop') efekt('kirik', { t: m.t + tzOff, p: o.p, renk: rk, ad: 'STOP ' + asR(o.R) }); else efekt('glitch', { t: m.t + tzOff, p: o.p, ad: asR(o.R), renk: rs, boy: 19, dy: -o.yon * 24 });
        konus(an, (o.yon > 0 ? 'Al' : 'Sat') + ' sinyali bitti. Sonuç ' + asR(o.R) + '.', rs, 2);
      }
    });
    if (e.l.length) r.alT = e.l[e.l.length - 1].t;
  }
  function asTik() { ui.gst.forEach(function (I) { if (I.tur === 'alsat' && !I.gizli) { derinMum(tf); gstVeri(I, gstAyar(I)); } }); }
  // beklerken: hangi yönde bütün koşullar tamam ve yalnız tetik eksik
  function asHazir(z) { var c = z.fy.C[z.N - 1], o = []; if (z.p || !(z.N > z.S.bas)) return o; [1, -1].forEach(function (y) { var K = z.kosul(y, c), t = z.tetik(y); if (!isFinite(t)) return; K.yer = z.geri(y, t) < z.S.geri; if (!z.S.suzgec || z.tamam(K)) o.push({ yon: y, p: t, K: K }); }); return o; }
  function asCiz(C, S, D) {
    if (!D || !D.hazir || !bars.length) return;
    var g = C.g, z = D.z, l = D.e.l, E = derinEksen(C, l), xi = E.xi, n = E.n, cY = fyRenk(S, 1), cA = fyRenk(S, -1), ipu = [], dolu = [], P = z.p, xs = xi(n - 1);
    if (S.elenen) z.elenen.slice(-S.adet * 4).forEach(function (t) { if (t.i < E.sol || t.i > E.sag) return; var m = l[t.i], x = xi(t.i), y = C.y(t.yon > 0 ? m.l : m.h) + (t.yon > 0 ? 11 : -11); if (!sonlu(x, y)) return; etiket(g, x, y, '×', rgba(T.neutral, 0.75), 'center', 10, 0); ipu.push({ x: x, y: y, renk: T.ikincil, metin: 'Elenen ' + (t.yon > 0 ? 'al' : 'sat') + '\n' + (AS_ELENEN[t.neden] || '') }); });
    // geçmiş sinyaller
    z.islemler.slice(-S.adet).forEach(function (t) {
      if (t.ci < E.sol || t.gi > E.sag) return;
      var rk = t.yon > 0 ? cY : cA, rs = t.R > 0 ? T.mint : T.amber, x1 = xi(t.gi), x2 = xi(t.ci), y2 = C.y(t.cp), y1 = C.y(t.gp); if (!sonlu(x1, x2, y1, y2)) return;
      if (x1 > -40) { g.strokeStyle = rgba(rs, 0.55); g.lineWidth = 1.2; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); }
      if (t.yariI >= 0) asYari(g, xi(t.yariI), C.y(t.hedef));
      g.beginPath(); g.arc(x2, y2, 3, 0, Math.PI * 2); g.fillStyle = T.zemin; g.fill(); g.strokeStyle = rs; g.lineWidth = 1.6; g.stroke();
      asHap(C, S, l, xi, t, rk, dolu, ipu, false);
      var ye = bosYer(dolu, x2, y2 + (t.R > 0 === t.yon > 0 ? -15 : 15), t.R > 0 === t.yon > 0 ? -1 : 1, 40, 13); etiket(g, x2, ye, asR(t.R), rs, 'center', 9.5, 0.8);
      ipu.push({ x: x2, y: y2, r: 13, renk: rs, metin: (t.yon > 0 ? 'AL' : 'SAT') + ' bitti · ' + (t.sonuc === 'stop' ? 'stop' : 'yarısı 1R\'de alındı, kalanı stopta çıktı') + '\nGiriş ' + fmtPx(t.gp) + ' → çıkış ' + fmtPx(t.cp) + ' · ' + (t.ci - t.gi) + ' mum\nSonuç ' + asR(t.R) + ' · ' + (t.bp >= 0 ? '+' : '−') + Math.abs(t.bp / 100).toFixed(2) + '% (ücret sonrası)' });
    });
    // açık sinyal
    if (P) {
      var rk = P.yon > 0 ? cY : cA, x0 = Math.max(0, xi(P.gi)), xe = Math.min(C.xr - 6, xs + 46), yg = C.y(P.gp), yk = C.y(P.ilk), yh = C.y(P.hedef), yst = C.y(P.stop);
      if (sonlu(x0, xe, yg, yk, yh, yst) && xe > x0) {
        var xk = P.yari ? Math.max(x0, Math.min(xe, xi(P.yariI))) : xe;
        if (S.kutu && xk > x0) {
          if (!P.yari) { g.fillStyle = rgba(T.amber, T.acik ? 0.1 : 0.09); g.fillRect(x0, Math.min(yg, yk), xe - x0, Math.abs(yk - yg)); }
          g.fillStyle = rgba(T.mint, (T.acik ? 0.1 : 0.09) * (P.yari ? 0.6 : 1)); g.fillRect(x0, Math.min(yg, yh), xk - x0, Math.abs(yh - yg));
          g.strokeStyle = rgba(T.mint, 0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yh); g.lineTo(xk, yh); g.stroke();
        }
        g.strokeStyle = rgba(rk, P.yari ? 0.4 : 0.9); g.lineWidth = P.yari ? 1 : 1.4; g.setLineDash(P.yari ? [2, 5] : []); g.beginPath(); g.moveTo(x0, yg); g.lineTo(xe, yg); g.stroke(); g.setLineDash([]);
        if (S.izler) { g.strokeStyle = P.yari ? T.mint : T.amber; g.lineWidth = 1.8; g.shadowColor = g.strokeStyle; g.shadowBlur = par(6); g.beginPath(); var yo = NaN; P.stoplar.forEach(function (w) { var xx = Math.max(0, xi(w[0])), yy = C.y(w[1]); if (!sonlu(xx, yy)) return; if (isFinite(yo)) g.lineTo(xx, yo); else g.moveTo(xx, yy); g.lineTo(xx, yy); yo = yy; }); if (isFinite(yo)) g.lineTo(xe, yo); g.stroke(); g.shadowBlur = 0; }
        if (P.yari) asYari(g, xi(P.yariI), yh);
      }
      asHap(C, S, l, xi, P, rk, dolu, ipu, true);
      C.etiketIs.push(function () { sagEtiket(C, P.gp, (P.yon > 0 ? 'al ' : 'sat ') + fmtPx(P.gp), rk, 9); if (P.stop !== P.gp) sagEtiket(C, P.stop, 'stop ' + fmtPx(P.stop), P.yari ? T.mint : T.amber, 9); if (!P.yari) sagEtiket(C, P.hedef, '1R ' + fmtPx(P.hedef), T.mint, 9); });
    } else if (S.hazir) asHazir(z).forEach(function (h) {
      var rk = h.yon > 0 ? cY : cA, y = C.y(h.p), u = h.yon > 0 ? z.fy.ic.ust : z.fy.ic.alt, x1 = Math.max(0, u ? xi(u.i) : 0); if (!isFinite(y)) return;
      g.strokeStyle = rgba(rk, 0.75); g.lineWidth = 1.2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(x1, y); g.lineTo(Math.min(C.xr - 6, xs + 46), y); g.stroke(); g.setLineDash([]);
      C.etiketIs.push(function () { sagEtiket(C, h.p, (h.yon > 0 ? 'AL tetiği ' : 'SAT tetiği ') + fmtPx(h.p), rk, 9); });
      ipu.push({ x: x1 + 8, y: y, r: 12, renk: rk, metin: (h.yon > 0 ? 'AL' : 'SAT') + ' hazırlığı\nKoşullar tamam. Bu fiyatın ' + (h.yon > 0 ? 'üstünde' : 'altında') + ' kapanış sinyal olur.' });
    });
    if (panelVar(S, D.I)) C.panelIs.push(function () { asPanel(C, S, D, cY, cA); });
    C.ipu = C.ipu.concat(ipu);
  }
  function asYari(g, x, y) { if (!sonlu(x, y)) return; g.fillStyle = T.mint; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.closePath(); g.fill(); }
  function asHap(C, S, l, xi, t, rk, dolu, ipu, acik) {
    var g = C.g, m = l[t.gi], x1 = xi(t.gi), yb = m ? C.y(t.yon > 0 ? m.l : m.h) : NaN; if (!sonlu(x1, yb) || x1 < 0) return;
    var yh = bosYer(dolu, x1, yb + t.yon * 18, t.yon, t.yildiz ? 46 : 34, 17); g.strokeStyle = rgba(rk, 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(x1, yb + t.yon * 3); g.lineTo(x1, yh - t.yon * 8); g.stroke();
    g.shadowColor = rk; g.shadowBlur = par(acik ? 12 : 4); hap(g, x1, yh, (t.yon > 0 ? 'AL' : 'SAT') + (t.yildiz ? ' ★' : ''), rk, true, 9.5); g.shadowBlur = 0;
    ipu.push({ x: x1, y: yh, r: 18, renk: rk, metin: (t.yon > 0 ? '▲ AL' : '▼ SAT') + ' · kapanış ' + fmtPx(t.gp) + '\n' + (AS_NEDEN[t.neden] || '') + '\n' + asKitap(t) + '\nİlk stop ' + fmtPx(t.ilk) + ' · 1R hedef ' + fmtPx(t.hedef) });
  }
  function asCumle(z, c) {
    var P = z.p; if (P) return (P.yon > 0 ? 'Al' : 'Sat') + ' sinyali sürüyor. ' + (P.yari ? 'Yarısı alındı, kalan ' + (P.stop === P.gp ? 'girişte' : fmtPx(P.stop) + ' ile') + ' korunuyor.' : 'Stop ' + fmtPx(P.stop) + ', ilk hedef ' + fmtPx(P.hedef) + '.');
    var H = asHazir(z); if (H.length) return 'Hazırlık: ' + H.map(function (h) { return fmtPx(h.p) + (h.yon > 0 ? ' üstünde kapanış al' : ' altında kapanış sat'); }).join(', ') + ' sinyali olur.';
    if (!z.S.suzgec) return 'İç yapının kırılması bekleniyor.';
    var y = z.mom(1) > 0 ? 1 : -1, k = z.kosul(y, c), yn = y > 0 ? 'yukarı' : 'aşağı';
    if (!isFinite(z.mom(1))) return '28 günlük geçmiş yok, akıntı bilinmiyor. Sinyal aranmaz.';
    if (!k.ruzgar) return 'Akıntı ' + yn + ' ama ' + (z.sn < 3600 ? 'kendi dilimi ve 1 saat birlikte itkide değil.' : 'fiyat aralıkta, itki yok.') + ' Sinyal aranmaz.';
    if (k.engel) return 'Akıntı ' + yn + ', itki var; ama bir dilim ters yönde. Sinyal aranmaz.';
    if (!k.yer) return 'Akıntı ve itki ' + yn + '. Geri çekilme derin, bekleniyor.';
    if (z.yildizSart && !k.yildiz) return 'Akıntı ve itki ' + yn + '. Bu dilimde yıldız gerekir, henüz yok.';
    return 'Akıntı ve itki ' + yn + '. Yeni bir iç ' + (y > 0 ? 'tepenin' : 'dibin') + ' kırılması bekleniyor.';
  }
  function asPanel(C, S, D, cY, cA) {
    var z = D.z, P = z.p, K = z.karne(), H = z.ham, l = [], rk = P ? (P.yon > 0 ? cY : cA) : T.ikincil, yz = function (n, k, r) { return n ? n + ' · %' + (100 * k).toFixed(0) + ' · ort. ' + (r >= 0 ? '+' : '−') + Math.abs(r).toFixed(2) + 'R' : 'sinyal yok'; };
    if (P) { l.push(['Neden', (P.neden === 'donus' ? 'dönüş' : 'devam') + (P.ikinci ? ' · ikinci geçiş ★' : '') + (P.nefes ? ' · derin nefes ★' : ''), T.text]); var R = (D.fiyat / P.gp - 1) * P.yon / P.r; if (P.yari) R = (R + (P.hedef / P.gp - 1) * P.yon / P.r) / 2; l.push(['Giriş', fmtPx(P.gp) + ' · ' + (z.N - P.gi) + ' mum', T.text]); l.push(['Stop', fmtPx(P.stop), P.yari ? T.mint : T.amber]); if (!P.yari) l.push(['1R hedef', fmtPx(P.hedef), T.mint]); l.push(['Şu an', asR(R) + (P.yari ? ' · yarısı cepte' : ''), R >= 0 ? T.mint : T.amber]); }
    else { var c = D.fiyat, mm = z.mom(1), yn = mm > 0 ? 1 : -1, k = z.kosul(yn, c), ok = function (v) { return v ? T.mint : T.ikincil; }; l.push(['Akıntı · 28 gün', isFinite(mm) ? (mm > 0 ? '▲ ' : '▼ ') + '%' + Math.abs((Math.exp(mm) - 1) * 100).toFixed(0) : 'bilinmiyor', isFinite(mm) ? (mm > 0 ? cY : cA) : T.ikincil]); l.push(['İtki · kendi + 1 saat', k.ruzgar ? 'var ✓' : 'yok', ok(k.ruzgar)]); l.push(['Ters dilim', k.engel ? 'var ✗' : 'yok ✓', ok(!k.engel)]); l.push(['Geri çekilme', '%' + (100 * clamp(k.geri, 0, 9)).toFixed(0) + (k.yer ? ' ✓' : ' · derin ✗'), ok(k.yer)]); l.push(['Yıldız', k.ikinci ? 'ikinci geçiş ★' : k.nefes ? 'derin nefes ★' : 'yok', ok(k.yildiz)]); }
    var k1 = z.katman(1), sr = [{ ad: zdYaz(z.sn), v: k1.d }, { ad: zdYaz(z.sn * z.S.kat), v: k1.hd }]; if (z.sn < 3600) { if (z.sn * z.S.kat !== 3600) sr.push({ ad: '1s', v: k1.h1 }); sr.push({ ad: '4s', v: k1.h4 }); }
    l.push(['', sr.map(function (x) { return { ad: x.ad, yapi: x.v, durum: x.v }; }), [cY, cA], 'serit']);
    l.push(['', '', '', 'cizgi']);
    l.push([S.suzgec ? 'Süzgeçli' : 'Sinyaller', yz(K.n, K.kaz, K.R), K.n && K.R > 0 ? T.mint : T.text]);
    if (S.suzgec) l.push(['Süzgeçsiz olsaydı', yz(H.n, H.n ? H.kaz / H.n : 0, H.n ? H.R / H.n : 0), T.ikincil]);
    if (S.panel === 'tam') { l.push(['Güvenilirlik', K.n < 10 ? 'veri az' : 't=' + K.t.toFixed(1) + (Math.abs(K.t) < 1.96 ? ' · şanstan farksız' : K.t > 0 ? ' · şans üstü' : ' · şans altı'), T.ikincil]); l.push(['Toplam (bu grafik)', asR(z.egri[z.egri.length - 1]), z.egri[z.egri.length - 1] >= 0 ? T.mint : T.amber]); }
    if (z.egri.length > 2) l.push(['', z.egri, [T.mint, T.amber], 'egri']);
    panelCiz(C, S.yer, 250, 'Al-Sat', P ? (P.yon > 0 ? 'AL ▲' : 'SAT ▼') : asHazir(z).length ? 'HAZIRLIK' : 'BEKLE', rk, l, S.anlatim ? asCumle(z, D.fiyat) : '', D.I);
  }
