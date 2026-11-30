  /* =========================== AĞAÇORMAN AL-SAT — GRAFİK =========================== */
  // Grafikte: basamak çizgisi, AL / SAT hapı, çıkışta sonuç. Geçmiş sinyaller sonuçlarıyla durur, silinmez. Kâğıt üzerindedir.
  function agAtr(S) { return S.tur !== 'yuzde'; }
  function agYuzde(S) { return S.tur === 'yuzde'; }
  var AGAC_GST = {
    ad: 'Ağaçorman · Al-Sat', kisa: 'Ağaçorman', grup: 'kendi',
    not: 'uufuk\'un renkosu + yatay süzgeci. AL / SAT yerlerini ve sonuçlarını grafikte gösterir, bu grafikteki karnesini tutar. Sınavı geçti; kazanan %38–46',
    ayar: [
      A_bas('Sinyal'),
      A_sec('tur', 'Kutu türü', 'atr', [['atr', 'ATR · her grafiğe uyar'], ['yuzde', 'Yüzde']]),
      A_eger(agAtr, A_sec('k', 'Kutu boyu', 5, [[3, 'Küçük · sık sinyal'], [5, 'Dengeli'], [8, 'Büyük · az sinyal']])),
      A_eger(agYuzde, A_sayi('yuzde', 'Kutu yüzdesi', 1, 0.05, 20, 0.05)),
      A_sec('onay', 'Sahte sinyal süzgeci', 'itki', [['itki', 'Açık (önerilen)'], ['duz', 'Kapalı (özgün)']]),
      A_bas('Görünüm'),
      A_evet('merdiven', 'Basamak çizgisi', true),
      A_evet('sinyal', 'AL / SAT ve sonuçlar', true),
      A_sayi('adet', 'Son kaç sinyal', 6, 1, 60),
      A_evet('elenen', 'Elenen sahte sinyaller', false, 'Süzgecin yakaladıkları, soluk ×'),
      A_renk('cYuk', 'Al', 'bull'), A_renk('cAsg', 'Sat', 'bear'),
      A_bas('Tablo'),
      A_sec('panel', 'Tablo', 'ozet', [['yok', 'Kapalı'], ['ozet', 'Özet'], ['tam', 'Ayrıntılı']]),
      A_evet('anlatim', 'Cümleyle anlat', true),
      A_sec('yer', 'Konum', 'sagust', [['sagust', 'Sağ üst'], ['sagalt', 'Sağ alt'], ['solust', 'Sol üst'], ['solalt', 'Sol alt']]),
      A_bas('Bildirim'),
      A_evet('alGir', 'AL / SAT gelince', true),
      A_evet('alCik', 'Sinyal bitince', true)
    ],
    surum: function () { var e = derin[SEM.base + ':' + tf]; return e ? e.ver + (e.hata ? 'h' : '') : 'y'; },
    hesap: function (S, I) { return agDurum(S, I || {}); },
    ciz: function (C, S, I, D) { agCiz(C, S, D); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      var z = D.z; return [[z.p > 0 ? 'AL ▲' : z.p < 0 ? 'SAT ▼' : 'sinyal yok', z.p ? fyRenk(D.S, z.p) : T.ikincil]];
    },
    uyar: function () { var e = derin[SEM.base + ':' + tf]; return e && e.hazir && e.l.length < 400 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function agDurum(S, I) {
    var e = derinMum(tf), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir) return D;
    var r = gstRun[I.id] || (gstRun[I.id] = {}), ck = { tur: S.tur, k: +S.k, yuzde: +S.yuzde, onay: S.onay }, an0 = e.base + ':' + e.sn, an = an0 + ':' + (e.l.length ? e.l[0].t : 0) + JSON.stringify(ck);
    if (r.gAn !== an || r.g.N > e.l.length) { r.gAn = an; r.g = new Agacorman(ck); }
    if (r.gKay !== an0) { r.gKay = an0; r.alT = e.l.length ? e.l[e.l.length - 1].t : 0; }
    var once = r.g.N; while (r.g.N < e.l.length) r.g.ekle(e.l[r.g.N]);
    D.z = r.g;
    if (r.g.N > once && I.id && !I.gizli) agBildir(r, e, S, r.g);
    var sonT = e.l.length ? e.l[e.l.length - 1].t : 0, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.fiyat = b ? b.c : e.l.length ? e.l[e.l.length - 1].c : NaN;
    return D;
  }
  function agBildir(r, e, S, z) {
    z.olaylar.forEach(function (o) {
      var m = e.l[o.i]; if (!m || m.t <= r.alT) return;
      var bas = 'Ağaçorman · ' + zdYaz(e.sn) + ' · ', an = 'ag' + o.tip + e.base + e.sn + ':' + m.t + o.yon, rk = fyRenk(S, o.yon);
      if (o.tip === 'gir') {
        if (S.alGir) anlat(an, bas + (o.yon > 0 ? '▲ AL' : '▼ SAT') + ' · kapanış ' + fmtPx(o.p) + ' · ters dönüş ' + fmtPx(o.stop) + ' · ' + riskOzet(o.p, o.stop), rk, 2);
        efekt('sinyal', { t: m.t + tzOff, p: o.p, yon: o.yon, renk: rk, ad: o.yon > 0 ? 'AL ▲' : 'SAT ▼' });
        konus(an, (o.yon > 0 ? 'Al' : 'Sat') + ' sinyali oluştu, kapanış ' + fmtPx(o.p) + '. ' + fmtPx(o.stop) + (o.yon > 0 ? ' altında' : ' üstünde') + ' kapanış bunu bitirir.', rk, 2);
      }
      if (o.tip === 'cik') {
        var sn = (o.bp >= 0 ? '+' : '−') + Math.abs(o.bp / 100).toFixed(2) + '%';
        if (S.alCik) anlat(an, bas + (o.yon > 0 ? 'AL' : 'SAT') + ' bitti · kapanış ' + fmtPx(o.p) + ' · sonuç ' + sn + ' (ücret sonrası)', o.bp > 0 ? T.mint : T.amber, 1.5);
        efekt('glitch', { t: m.t + tzOff, p: o.p, ad: sn, renk: o.bp > 0 ? T.mint : T.amber, boy: 18, dy: -24 });
        konus(an, (o.yon > 0 ? 'Al' : 'Sat') + ' sinyali bitti. Sonuç ' + sn + '.', o.bp > 0 ? T.mint : T.amber, 2);
      }
    });
    if (e.l.length) r.alT = e.l[e.l.length - 1].t;
  }
  function agTik() { ui.gst.forEach(function (I) { if (I.tur === 'agac' && !I.gizli) { derinMum(tf); gstVeri(I, gstAyar(I)); } }); }
  function agCiz(C, S, D) {
    if (!D || !D.hazir || !bars.length) return;
    var g = C.g, z = D.z, l = D.e.l, E = derinEksen(C, l), xi = E.xi, n = E.n, cY = fyRenk(S, 1), cA = fyRenk(S, -1), ipu = [], dolu = [], a = Math.max(1, E.sol), b = Math.min(n - 1, E.sag), i;
    // basamak çizgisi: sinyal varken parlak, yokken soluk
    if (S.merdiven && b > a) {
      var q0 = a;
      for (i = a; i <= b; i++) if (i === b || z.yon[i + 1] !== z.yon[i] || (z.tak[i + 1] !== 0) !== (z.tak[i] !== 0)) {
        var tk = z.tak[q0] !== 0, rk = z.yon[q0] > 0 ? cY : z.yon[q0] < 0 ? cA : T.ikincil, P = [], yo = NaN;
        for (var k = q0; k <= i + (i < n - 1 ? 1 : 0); k++) { var x = xi(k), y = C.y(z.bas[k]); if (!sonlu(x, y)) continue; if (isFinite(yo) && Math.abs(y - yo) > 0.01) P.push([x, yo]); P.push([x, y]); yo = y; }
        if (i === n - 1 && P.length) P.push([xi(n) + 6, P[P.length - 1][1]]);
        if (P.length > 1) { g.strokeStyle = rgba(rk, tk ? 0.95 : 0.32); g.lineWidth = tk ? 1.8 : 1; g.lineJoin = 'round'; if (tk) { g.shadowColor = rk; g.shadowBlur = par(5); } g.beginPath(); P.forEach(function (w, m) { if (m) g.lineTo(w[0], w[1]); else g.moveTo(w[0], w[1]); }); g.stroke(); g.shadowBlur = 0; }
        q0 = i + 1;
      }
    }
    if (S.elenen) z.elenen.slice(-S.adet * 2).forEach(function (t) { if (t.i < E.sol || t.i > E.sag) return; var m = l[t.i], x = xi(t.i), y = C.y(t.yon > 0 ? m.l : m.h) + (t.yon > 0 ? 11 : -11); if (!sonlu(x, y)) return; etiket(g, x, y, '×', rgba(T.neutral, 0.75), 'center', 10, 0); ipu.push({ x: x, y: y, renk: T.ikincil, metin: 'Elenen dönüş\nBasamak ' + (t.yon > 0 ? 'yukarı' : 'aşağı') + ' döndü ama fiyat aralıktan çıkmadan geri döndü. Süzgeç sinyal saymadı.' }); });
    if (S.sinyal) {
      var liste = z.islemler.slice(-S.adet); if (z.acik) liste = liste.concat([{ yon: z.acik.yon, gi: z.acik.gi, gp: z.acik.gp, acik: true }]);
      liste.forEach(function (t) {
        var rk = t.yon > 0 ? cY : cA;
        if (!t.acik && t.ci >= E.sol && t.ci <= E.sag) {
          var x2 = xi(t.ci), y2 = C.y(t.cp), sn = (t.bp >= 0 ? '+' : '−') + Math.abs(t.bp / 100).toFixed(Math.abs(t.bp) >= 1000 ? 1 : 2) + '%', rs = t.bp > 0 ? T.mint : T.amber;
          if (sonlu(x2, y2)) { var ye = bosYer(dolu, x2, y2 + (t.yon > 0 ? -16 : 16), t.yon > 0 ? -1 : 1, 46, 13); g.beginPath(); g.arc(x2, y2, 3, 0, Math.PI * 2); g.fillStyle = T.zemin; g.fill(); g.strokeStyle = rs; g.lineWidth = 1.6; g.stroke(); etiket(g, x2, ye, sn, rs, 'center', 9, 0.8); ipu.push({ x: x2, y: y2, r: 13, renk: rs, metin: (t.yon > 0 ? 'AL' : 'SAT') + ' bitti: basamak ters döndü\nGiriş ' + fmtPx(t.gp) + ' → çıkış ' + fmtPx(t.cp) + ' · ' + (t.ci - t.gi) + ' mum\nSonuç ' + sn + ' (ücret sonrası ' + (t.net >= 0 ? '+' : '−') + Math.abs(t.net).toFixed(1) + ' ATR)' }); }
        }
        if (t.gi < E.sol || t.gi > E.sag) return;
        var m = l[t.gi], x1 = xi(t.gi), yb = C.y(t.yon > 0 ? m.l : m.h); if (!sonlu(x1, yb)) return;
        var yh = bosYer(dolu, x1, yb + t.yon * 18, t.yon, 34, 17); g.strokeStyle = rgba(rk, 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(x1, yb + t.yon * 3); g.lineTo(x1, yh - t.yon * 8); g.stroke();
        g.shadowColor = rk; g.shadowBlur = par(t.acik ? 12 : 4); hap(g, x1, yh, t.yon > 0 ? 'AL' : 'SAT', rk, true, 9.5); g.shadowBlur = 0;
        ipu.push({ x: x1, y: yh, r: 18, renk: rk, metin: (t.yon > 0 ? '▲ AL' : '▼ SAT') + ' · kapanış ' + fmtPx(t.gp) + '\nBasamak döndü' + (S.onay === 'itki' ? ' ve fiyat aralıktan aynı yönde çıktı.' : '.') + (t.acik ? '\nSinyal sürüyor, ters dönüş ' + fmtPx(z.sev()) : '') });
      });
      if (z.acik) { var sv = z.sev(), ys = C.y(sv), rkk = z.p > 0 ? cY : cA; if (isFinite(ys)) { g.strokeStyle = rgba(rkk, 0.5); g.setLineDash([2, 5]); g.lineWidth = 1; g.beginPath(); g.moveTo(Math.max(0, xi(z.acik.gi)), ys); g.lineTo(C.xr, ys); g.stroke(); g.setLineDash([]); } C.etiketIs.push(function () { sagEtiket(C, sv, 'ters dönüş ' + fmtPx(sv), rkk, 9); }); }
    }
    if (panelVar(S, D.I)) C.panelIs.push(function () { agPanel(C, S, D, cY, cA); });
    C.ipu = C.ipu.concat(ipu);
  }
  function agCumle(z, onay) {
    if (z.p) return (z.p > 0 ? 'Al' : 'Sat') + ' sinyali sürüyor. ' + fmtPx(z.sev()) + (z.p > 0 ? ' altında' : ' üstünde') + ' kapanış bunu bitirir.';
    if (!z.d) return 'Henüz basamak oluşmadı.';
    return onay === 'duz' ? 'Sinyal yok.' : 'Basamak ' + (z.d > 0 ? 'yukarı' : 'aşağı') + ' ama fiyat aralıktan çıkmadı. Sahte olabilir, sinyal verilmedi.';
  }
  function agPanel(C, S, D, cY, cA) {
    var z = D.z, K = z.karne(), H = z.ham, l = [], rk = z.p > 0 ? cY : z.p < 0 ? cA : T.ikincil, yz = function (v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + '%'; };
    if (z.acik) { var kar = (D.fiyat / z.acik.gp - 1) * z.acik.yon * 100; l.push(['Giriş', fmtPx(z.acik.gp) + ' · ' + (z.N - z.acik.gi) + ' mum', T.text]); l.push(['Şu an', yz(kar), kar >= 0 ? T.mint : T.amber]); l.push(['Ters dönüş', fmtPx(z.sev()), T.text]); }
    else l.push(['Basamak', z.d > 0 ? '▲ yukarı' : z.d < 0 ? '▼ aşağı' : '–', z.d > 0 ? cY : z.d < 0 ? cA : T.text]);
    l.push(['', '', '', 'cizgi']);
    l.push(['Süzgeçli', K.n ? K.n + ' sinyal · %' + (100 * K.kaz).toFixed(0) + ' · ort. ' + yz(K.bp / 100) : 'sinyal yok', K.n && K.bp > 0 ? T.mint : T.text]);
    if (S.onay === 'itki') l.push(['Süzgeçsiz olsaydı', H.n ? H.n + ' sinyal · %' + (100 * H.kaz / H.n).toFixed(0) + ' · ort. ' + yz(H.bp / H.n / 100) : '–', T.ikincil]);
    if (S.panel === 'tam') { l.push(['Güvenilirlik', K.n < 10 ? 'veri az' : 't=' + K.t.toFixed(1) + (Math.abs(K.t) < 1.96 ? ' · şanstan farksız' : K.t > 0 ? ' · şans üstü' : ' · şans altı'), T.ikincil]); l.push(['Toplam (bu grafik)', yz(z.egri[z.egri.length - 1] / 100), z.egri[z.egri.length - 1] >= 0 ? T.mint : T.amber]); }
    if (z.egri.length > 2) l.push(['', z.egri, [T.mint, T.amber], 'egri']);
    panelCiz(C, S.yer, 244, 'Ağaçorman', z.p > 0 ? 'AL ▲' : z.p < 0 ? 'SAT ▼' : 'BEKLE', rk, l, S.anlatim ? agCumle(z, S.onay) : '', D.I);
  }
