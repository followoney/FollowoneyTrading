  /* =========================== FOLLOWONEY TREND ÇİZGİLERİ — GRAFİK =========================== */
  // Yalnız çizgiler (tablo yok). Hesap derin geçmişin son 4000 kapanmış mumunda yapılır; çizgi kilitlenince oynamaz.
  // Görünüm: ince ve pürüzsüz çizgi, arkasında mumlardan ayıran ince zemin şeridi. Tepeden doğuma kadar (geçmişe uydurulan
  //  kısım) çizgi soluktan parlağa açılır; doğumdan sonrası tam renk; ileri uzatma sönen noktalar. Kısa vadeli çizgi daha ince.
  // Kırılım: kırılan yerden sonra çizgi kayan neon kesiklerle sürer (kırmızı-mavi kayma). Canlı mum çizginin ötesindeyse
  //  uzatma sarı titrer: "kırılıyor?", kapanış gelmeden sayılmaz.
  var TC_GST = {
    ad: 'Trend Çizgileri · teğet, fitilden', kisa: 'Trend çizgileri', grup: 'kendi',
    not: 'Fitil uçlarının üstüne gerilen lastik banda pencerenin en büyük tepesinden ve en derin dibinden teğet çizer. Çizgi kilitlenir, oynamaz. Kırılım yalnız kapanışla. Çizgiye tıkla: alarm kur',
    ayar: [
      A_bas('Çizgiler'),
      A_sayi('pencere', 'Pencere (mum)', 200, 50, 1000, 10),
      A_evet('kisa', 'Kısa vadeli çizgiler (pencere ÷ 4)', true),
      A_sayi('minDok', 'Sağlıklı için en az dokunuş', 3, 2, 6),
      A_sayi('tol', 'Dokunuş ve kırılım payı (× ATR)', 0.15, 0.05, 0.5, 0.05),
      A_bas('Görünüm'),
      A_renk('cYuk', 'Alttan çizgi · destek', 'bull'), A_renk('cAsg', 'Üstten çizgi · direnç', 'bear'),
      A_sayi('proj', 'İleri uzatma (mum)', 20, 0, 200),
      A_sayi('gecmis', 'Kırılan çizgiyi göster (mum)', 40, 0, 500),
      A_evet('hareket', 'Kırılan çizgide kayan neon kesikler', true),
      A_evet('nokta', 'Dokunuş noktaları', true),
      A_evet('bilgi', 'Çizgi etiketi', true),
      A_bas('Bildirim'),
      A_evet('alKir', 'Çizgi kırılınca bildir', true),
      A_evet('zilHep', 'Her kırılımda zil çal', false, 'Kapalı: zil yalnız alarm kurduğun çizgide çalar')
    ],
    surum: function () { var e = derin[SEM.pazar + ':' + tf]; return (e ? e.ver + (e.hata ? 'h' : '') : 'y') + ':' + tcAlarmSurum; },
    hesap: function (S, I) { return tcDurum(S, I || {}); },
    ciz: function (C, S, I, D) { tcCiz(C, S, I, D); },
    deger: function (D) {
      if (!D || !D.hazir) return [[D && D.hata ? 'geçmiş alınamadı' : 'geçmiş yükleniyor…', T.ikincil]];
      if (!D.h) return [['hesaplanıyor…', T.ikincil]];
      var l = [], N = D.c.N, f = D.fiyat, ust = null, alt = null;
      D.sec.aktif.forEach(function (z) { var p = tcFiyat(z, N - 1); if (z.tur > 0 && (!ust || p < ust)) ust = p; if (z.tur < 0 && (!alt || p > alt)) alt = p; });
      if (ust) l.push(['▼ ' + fmtPx(ust), tcRenk(1, D.S)]);
      if (alt) l.push(['▲ ' + fmtPx(alt), tcRenk(-1, D.S)]);
      if (!l.length) l.push(['çizgi yok', T.ikincil]);
      return l;
    },
    uyar: function () { var e = derin[SEM.pazar + ':' + tf]; return e && e.hazir && e.l.length < 300 && e.tam ? 'geçmiş kısa: ' + e.l.length + ' mum' : ''; }
  };
  function tcRenk(tur, S) { var r = renkCoz(tur > 0 ? 'cAsg' : 'cYuk', S); return r.charAt(0) === '#' ? r : T.mavi; }
  if (!Array.isArray(ui.tcAlarm)) ui.tcAlarm = [];
  var tcAlarmSurum = 0, tcVurusL = [], TC_BAS = 4000;
  function tcBul(l, t) { var a = 0, b = l.length; while (a < b) { var m = (a + b) >> 1; if (l[m].t < t) a = m + 1; else b = m; } return a < l.length && l[a].t === t ? a : -1; }
  /** motoru güncelle: kapanan mumları işle; canlı mumla "kırılıyor" durumunu bul */
  function tcDurum(S, I) {
    var e = derinMum(tf), D = { hazir: e.hazir, hata: e.hata, S: S, e: e, I: I };
    if (!e.hazir || !e.l.length) return D;
    var r = gstRun[I.id] || (gstRun[I.id] = {}), ck = {}, k;
    for (k in TC_VARS) if (S[k] !== undefined) ck[k] = S[k];
    var an = e.pazar + ':' + e.sn + JSON.stringify(ck), an0 = e.pazar + ':' + e.sn;
    var ofs = r.c && r.tAn === an ? tcBul(e.l, r.t0) : -1; // geçmiş geriye doğru uzasa da başlangıç mumu aynı kalır
    if (ofs < 0 || e.l.length - ofs < r.c.N) { r.tAn = an; ofs = Math.max(0, e.l.length - TC_BAS); r.t0 = e.l[ofs].t; r.c = new TcCizgi(ck); }
    if (r.tKay !== an0) { r.tKay = an0; r.alT = e.l[e.l.length - 1].t; }
    var c = r.c, hedef = e.l.length - ofs, yeni = hedef - c.N;
    if (yeni > 0 && yeni <= 5 && c.hN === c.N) { // canlı akış: her kapanan mumda olaylar
      while (c.N < hedef) { c.ekle(e.l[ofs + c.N]); c.hesap(); if (I.id && !I.gizli) tcBildir(r, e, S, c, ofs); }
    } else while (c.N < hedef) c.ekle(e.l[ofs + c.N]);
    var h = c.hesap(), N = c.N, l = e.l.slice(ofs);
    D.c = c; D.h = h; D.l = l; D.sec = tcSecim(h, 2, S.gecmis, N);
    var sonT = l[N - 1].t, b = null;
    for (var q = bars.length - 1; q >= 0 && bars[q].ts > sonT; q--) b = bars[q];
    if (b && bars[bars.length - 1].ts - sonT > 3 * tf) b = bars[bars.length - 1];
    D.canli = b; D.fiyat = b ? b.c : l[N - 1].c;
    // alarm kurulu çizgiler emekli olsa da çizilir
    D.alarmli = [];
    ui.tcAlarm.forEach(function (a) {
      if (!a.acik || a.pz !== e.pazar || a.sn !== e.sn) return;
      var z = c.tum[a.zid];
      if (!z) { var lo = 0, hi = l.length; while (lo < hi) { var md = (lo + hi) >> 1; if (l[md].t < a.t1) lo = md + 1; else hi = md; } z = { id: a.zid, tur: a.tur, a: { i: lo, p: a.p1 }, b: { i: lo, p: a.p1 }, m: a.eg, dogum: lo, dok: [], kilit: lo, kir: -1, olcek: 'ana' }; }
      if (z.kir < 0 && !D.sec.aktif.some(function (w) { return w.id === z.id; })) D.alarmli.push(z);
    });
    // canlı mum çizginin ötesinde mi (kapanış henüz yok)
    D.kiriliyor = {};
    if (b) {
      var iC = N - 1 + Math.max(1, Math.round((b.ts - sonT) / tf)), tl = c.S.tol * c.A[N - 1];
      D.sec.aktif.concat(D.alarmli).forEach(function (z) { var p = tcFiyat(z, iC); if (z.tur > 0 ? b.c > p + tl : b.c < p - tl) D.kiriliyor[z.id] = { i: iC, p: p }; });
    }
    return D;
  }
  /** aktif bir çizgi kapanışla kırıldı */
  function tcBildir(r, e, S, c, ofs) {
    c.olaylar.forEach(function (o) {
      var m = e.l[ofs + o.i]; if (!m || m.t <= r.alT) return;
      var yuk = o.tur > 0, rk = yuk ? T.bull : T.bear, an = 'tc' + e.base + e.sn + ':' + o.id;
      var metin = 'Trend · ' + zdYaz(e.sn) + ' · ' + (yuk ? '▲ üstten çizgi (direnç) yukarı' : '▼ alttan çizgi (destek) aşağı') + ' kırıldı · ' + o.z.dok.length + ' dokunuş · kapanış ' + fmtPx(m.c);
      if (S.alKir) { anlat(an, metin, rk, S.zilHep ? 2 : 1.5); konus(an, (yuk ? 'Üstteki trend çizgisi yukarı' : 'Alttaki trend çizgisi aşağı') + ' kırıldı. Mum çizginin ötesinde kapandı.', rk, 1.5); }
      if (S.zilHep) zilCal(1.5);
      var l0 = e.l[ofs + o.z.a.i];
      tcEfekt(m, o.z, l0 ? l0.t : m.t, tcFiyat(o.z, o.i), rk);
    });
    r.alT = e.l[e.l.length - 1].t;
  }
  /** kırılım efekti: çizgi boyunca ışık taraması, kırılan yerde renk kayması, nişangâh, kıvılcım ve kısa yazı */
  function tcEfekt(m, z, t1, pK, rk) {
    efekt('tcKir', { t1: t1 + tzOff, p1: z.a.p, t: m.t + tzOff, p: pK, eg: z.m, yon: z.tur, renk: rk, ad: z.tur > 0 ? 'KIRILIM ▲' : 'KIRILIM ▼' });
  }

  /** küçük zil simgesi: alarm kurulu çizgi */
  function tcZil(g, x, y, renk) {
    g.save(); g.translate(x, y); g.fillStyle = renk; g.beginPath(); g.moveTo(-3.2, 1.8); g.quadraticCurveTo(-3.2, -3.8, 0, -4); g.quadraticCurveTo(3.2, -3.8, 3.2, 1.8); g.closePath(); g.fill();
    g.fillRect(-4.2, 1.8, 8.4, 1.1); g.beginPath(); g.arc(0, 3.9, 1.1, 0, Math.PI * 2); g.fill(); g.restore();
  }
  function tcCiz(C, S, I, D) {
    if (!D || !D.hazir || !D.h || !bars.length) return;
    var g = C.g, c = D.c, N = c.N, E = derinEksen(C, D.l), xi = E.xi, sol = E.sol, sag = E.sag, H = c.H, L = c.L, isik = !!T.isik;
    var hareket = S.hareket && efAcik(), son = N - 1, uc = son + S.proj, ilk = !tcVurusL.cizim || tcVurusL.cizim !== C.su, YD = String.fromCharCode(10);
    if (ilk) { tcVurusL = []; tcVurusL.cizim = C.su; }
    var nokta = function (z, i) { var x = xi(i), y = C.y(tcFiyat(z, i)); return sonlu(x, y) ? [x, y] : null; };
    var parca = function (z, a, b) { a = Math.max(a, sol); b = Math.min(b, sag + 2); if (!(b > a)) return null; var p = nokta(z, a), q = nokta(z, b); return p && q ? [p, q] : null; }; // çizgi fiyatta doğru: iki uç yeter
    var zemin = function (s, kal) { if (!s) return; g.strokeStyle = zem(T.acik ? 0.6 : 0.42); g.lineWidth = kal; g.lineCap = 'round'; g.beginPath(); g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); g.stroke(); };
    var cek = function (s, stil, kal, dash) { if (!s) return; g.strokeStyle = stil; g.lineWidth = kal; g.setLineDash(dash || []); g.lineCap = 'round'; g.beginPath(); g.moveTo(s[0][0], s[0][1]); g.lineTo(s[1][0], s[1][1]); g.stroke(); g.setLineDash([]); };
    var acil = function (s, renk, a0, a1) { if (!s) return renk; var gr = g.createLinearGradient(s[0][0], s[0][1], s[1][0] + 0.01, s[1][1]); gr.addColorStop(0, rgba(renk, a0)); gr.addColorStop(1, rgba(renk, a1)); return gr; };
    var yakin = function (l) { // fare çizginin üstünde mi: en yakın nokta
      if (!fareP) return null; var en = null, ed = 7;
      l.forEach(function (s) { if (!s) return; var x1 = s[0][0], y1 = s[0][1], dx = s[1][0] - x1, dy = s[1][1] - y1, d2 = dx * dx + dy * dy, u = d2 > 0 ? clamp(((fareP.x - x1) * dx + (fareP.y - y1) * dy) / d2, 0, 1) : 0, px = x1 + u * dx, py = y1 + u * dy, d = Math.hypot(fareP.x - px, fareP.y - py); if (d < ed) { ed = d; en = [px, py]; } });
      return en;
    };
    var yuzde = function (p) { var f = D.fiyat; return (p >= f ? '+' : '−') + Math.abs(100 * (p - f) / f).toFixed(2) + '%'; };
    var ad = function (z) { return (z.tur > 0 ? 'Üstten çizgi · direnç' : 'Alttan çizgi · destek') + (z.olcek === 'kisa' ? ' · kısa vade' : ''); };
    var dugum = function (z, j, renk, uc) { if (j < sol || j > sag) return; var x = xi(j), y = C.y(z.tur > 0 ? H[j] : L[j]); if (!sonlu(x, y)) return; g.beginPath(); g.arc(x, y, uc ? 2.3 : 1.9, 0, Math.PI * 2); g.fillStyle = uc ? renk : zem(0.95); g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(renk, 0.95); g.stroke(); };
    var gor = {};
    // 1) kırılan çizgiler: kırılıma kadar soluk ince, sonrası kayan neon kesikler (eskiyince durgun kesik)
    D.sec.kirik.forEach(function (z) {
      if (gor[z.id]) return; gor[z.id] = 1;
      var r = tcRenk(z.tur, S), kir = z.kir, yas = son - kir, taze = yas <= 30, sol0 = parca(z, z.a.i, kir), ileri = parca(z, kir, Math.min(uc, son + 6, kir + 12)), rk = z.tur > 0 ? T.bull : T.bear;
      cek(sol0, acil(sol0, r, 0.06, taze ? 0.45 : 0.25), 1);
      if (ileri) {
        if (taze && hareket && C.ortam) C.ortam.push({ tip: 'yuruyen', pts: ileri, renk: r, alfa: 0.85 * (1 - yas / 40), kal: 1.1, hep: true, hizli: true, hiz: 18, krom: true, desen: [5, 6] });
        else cek(ileri, acil(ileri, r, taze ? 0.6 : 0.3, 0), 1, [3, 5]); // kırılan çizginin devamı kısa ve sönerek biter
      }
      if (kir >= sol && kir <= sag) {
        var x = xi(kir), y = C.y(tcFiyat(z, kir));
        if (sonlu(x, y)) {
          g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.strokeStyle = rgba(rk, taze ? 0.95 : 0.5); g.lineWidth = 1; g.strokeRect(-2.6, -2.6, 5.2, 5.2); g.restore(); // kırılım noktası: küçük eşkenar dörtgen
          var yy = y + (z.tur > 0 ? -9 : 9); etiket(g, x, yy, z.tur > 0 ? '▲' : '▼', rgba(rk, taze ? 1 : 0.5), 'center', 8, 0);
          C.ipu.push({ x: x, y: y, r: 10, renk: rk, metin: (z.tur > 0 ? '▲ Üstten çizgi (direnç) yukarı kırıldı' : '▼ Alttan çizgi (destek) aşağı kırıldı') + YD + 'Kapanış ' + fmtPx(z.kirP) + ' · çizgi ' + fmtPx(tcFiyat(z, kir)) + ' · ' + z.dok.length + ' dokunuş' + YD + yas + ' mum önce · kesikler çizginin kırılımdan sonraki yeri' });
        }
      }
      var yk = yakin([ileri, sol0]);
      if (yk) C.ipu.push({ x: yk[0], y: yk[1], r: 9, renk: r, metin: ad(z) + ' · KIRILDI' + YD + z.dok.length + ' dokunuş · ' + yas + ' mum önce kapanışla kırıldı' + YD + 'Şimdi ' + fmtPx(tcFiyat(z, son)) + ' (' + yuzde(tcFiyat(z, son)) + ')' });
    });
    // 2) aktif çizgiler ve alarm kurulu çizgiler
    D.sec.aktif.concat(D.alarmli).forEach(function (z) {
      if (gor[z.id]) return; gor[z.id] = 1;
      var r = tcRenk(z.tur, S), kisa = z.olcek === 'kisa', saglam = z.kilit >= 0, kr = D.kiriliyor[z.id], al = tcAlarmBul(z.id);
      var dog = Math.max(z.b.i, Math.min(z.dogum, son)), s1 = parca(z, z.a.i, dog), s2 = parca(z, dog, son), s3 = parca(z, son, uc);
      var kal = kisa ? 0.9 : saglam ? 1.3 : 1.1, alfa = (kisa ? 0.55 : 1) * (saglam ? 1 : 0.75);
      zemin(s2, kal + 2);
      cek(s1, acil(s1, r, 0.22 * alfa, 0.7 * alfa), kal); // tepeden doğuma: okunur ama soluk (geçmişe uydurulan kısım)
      if (isik && saglam && !kisa) { g.shadowColor = r; g.shadowBlur = 4; }
      cek(s2, rgba(r, 0.95 * alfa), kal);
      g.shadowBlur = 0;
      if (kr) { // canlı mum çizginin ötesinde: kapanış bekleniyor
        if (hareket && C.ortam && s3) { var xn = xi(kr.i), yn = C.y(kr.p); C.ortam.push({ tip: 'yuruyen', pts: s3, renk: T.amber, alfa: 0.95, kal: 1.3, hep: true, hizli: true, hiz: 34, titre: true, desen: [4, 4], nabiz: sonlu(xn, yn) ? [xn, yn] : null }); }
        else cek(s3, rgba(T.amber, 0.9), 1.3, [4, 4]);
      } else cek(s3, acil(s3, r, 0.6 * alfa, 0), kal, [1, 3]);
      if (S.nokta) { z.dok.forEach(function (j) { var u2 = j === z.a.i || j === z.b.i; if (u2 || !kisa) dugum(z, j, kisa ? rgba(r, 0.7) : r, u2); }); }
      var yk = yakin([s1, s2, s3]);
      tcVurusL.push({ pts: [s1, s2, s3].filter(Boolean), z: z, D: D, I: I });
      if (yk) {
        var pn = tcFiyat(z, son), sat = [ad(z) + (saglam ? ' · sağlıklı' : ' · henüz ' + z.dok.length + ' dokunuş'), z.dok.length + ' dokunuş · ' + (son - z.a.i) + ' mum · fitil uçlarına teğet', 'Şimdi ' + fmtPx(pn) + ' (' + yuzde(pn) + ')'];
        sat.push(kr ? 'KIRILIYOR? Canlı mum çizginin ötesinde; kapanış gelmeden sayılmaz' : 'Kırılım: kapanış çizginin ' + (z.tur > 0 ? 'üstüne' : 'altına') + ' geçerse');
        sat.push(al ? 'Alarm kurulu · değiştirmek için tıkla' : 'Tıkla: kırılınca alarm kur');
        C.ipu.push({ x: yk[0], y: yk[1], r: 9, renk: kr ? T.amber : r, metin: sat.join(YD) });
      }
      if ((S.bilgi && !kisa || kr || al) && s3) {
        var xe = Math.min(kr ? xi(kr.i) + 10 : s3[1][0], C.xr - 4), ye = kr ? C.y(kr.p) : s3[1][1];
        if (sonlu(xe, ye) && xe > 0 && xi(son) <= C.xr) {
          var m = kr ? 'kırılıyor?' : z.dok.length + ' dokunuş', mr = kr ? T.amber : rgba(r, 0.9);
          g.font = '600 8.5px ' + T.font;
          (function (mx, my, mt, rr, zil) { C.etiketIs.push(function () { var yy = yer(C, my); etiket(g, mx, yy, mt, rr, 'left', 8.5, 0.8); if (zil) tcZil(g, mx + g.measureText(mt).width + 15, yy, rr); }); })(Math.min(xe + 4, C.xr - g.measureText(m).width - (al ? 26 : 12)), ye + (kr ? (z.tur > 0 ? -12 : 12) : 0), m, mr, !!al);
        }
      }
    });
  }
  /** imleç bir çizginin üstünde mi (tıklama ve el işareti için) */
  function tcVurus(x, y) {
    var en = null, ed = 6;
    if (!sonC || tcVurusL.cizim !== sonC.su) return null; // gösterge bu karede çizilmedi (kaldırıldı ya da gizli)
    tcVurusL.forEach(function (v) {
      v.pts.forEach(function (s) {
        var x1 = s[0][0], y1 = s[0][1], dx = s[1][0] - x1, dy = s[1][1] - y1, d2 = dx * dx + dy * dy, u = d2 > 0 ? clamp(((x - x1) * dx + (y - y1) * dy) / d2, 0, 1) : 0;
        var d = Math.hypot(x - x1 - u * dx, y - y1 - u * dy); if (d < ed) { ed = d; en = v; }
      });
    });
    return en;
  }
  /** imleç kipinde çizgiye tıklandı: sürükleme değilse (grafik kaydırma serbest) alarm penceresi */
  function tcTikla(k, e) {
    var v = tcVurus(k.x, k.y); if (!v) return false;
    var x0 = e.clientX, y0 = e.clientY;
    var birak = function (e2) { W.removeEventListener('pointerup', birak, true); if (Math.hypot(e2.clientX - x0, e2.clientY - y0) <= 5) tcAlarmAc(v, e2.clientX, e2.clientY); };
    W.addEventListener('pointerup', birak, true);
    return true;
  }

  /* ---------- alarm: çizgi kırılınca (kapanışla) bir kez; istenirse dokununca ---------- */
  function tcAlarmBul(zid) { var pz = SEM.pazar; return ui.tcAlarm.filter(function (a) { return a.acik && a.zid === zid && a.pz === pz && a.sn === tf; })[0]; }
  function tcAlarmSil(id) { ui.tcAlarm = ui.tcAlarm.filter(function (a) { return a.id !== id; }); tcAlarmSurum++; uiKaydet(); istek(true); }
  function tcAlarmDegis(z, D, alan) {
    var a = tcAlarmBul(z.id), c = D.c, l = D.l, N = c.N;
    if (!a) {
      a = { id: 'tc' + Math.floor(simdi()).toString(36) + Math.floor(Math.random() * 1e4), zid: z.id, pz: D.e.pazar, ad: D.e.base, sn: D.e.sn, tur: z.tur, t1: l[z.a.i].t, p1: z.a.p, eg: z.m, tolP: c.S.tol * c.A[N - 1], kir: false, dok: false, acik: true, sonT: l[N - 1].t, olus: simdi() };
      ui.tcAlarm.push(a);
    }
    a[alan] = !a[alan];
    if (!a.kir && !a.dok) ui.tcAlarm = ui.tcAlarm.filter(function (x) { return x !== a; });
    tcAlarmSurum++; uiKaydet(); istek(true);
  }
  function tcAlarmAc(v, x, y) {
    var z = v.z, D = v.D, capa = el('span', '');
    capa.style.cssText = 'position:fixed;left:' + x + 'px;top:' + y + 'px;width:1px;height:1px'; document.body.appendChild(capa);
    popAc(capa, function (e, yenile) {
      var a = tcAlarmBul(z.id), N = D.c.N, p = tcFiyat(z, N - 1), f = D.fiyat;
      pBas(e, (z.tur > 0 ? 'ÜSTTEN ÇİZGİ · DİRENÇ' : 'ALTTAN ÇİZGİ · DESTEK') + ' · ' + zdYaz(D.e.sn));
      pNot(e, (z.dok.length ? z.dok.length + ' dokunuş · ' : '') + (N - 1 - z.a.i) + ' mum · çizgi şimdi ' + fmtPx(p) + ' (' + (p >= f ? '+' : '−') + Math.abs(100 * (p - f) / f).toFixed(2) + '%)');
      pDug(e, { ad: 'Kırılınca alarm', not: 'mum kapanışıyla, bir kez', secili: !!(a && a.kir), acikKal: true, fn: function () { tcAlarmDegis(z, D, 'kir'); yenile(); } });
      pDug(e, { ad: 'Dokununca da', not: 'fitil çizgiye değince', secili: !!(a && a.dok), acikKal: true, fn: function () { tcAlarmDegis(z, D, 'dok'); yenile(); } });
      if (a) { pCiz(e); pDug(e, { ad: 'Alarmı sil', im: false, fn: function () { tcAlarmSil(a.id); } }); }
      pNot(e, 'Kırılım yalnız mum KAPANIŞI çizginin ötesine geçince sayılır; fitil taşması sayılmaz. Başka coine geçsen de çalışır; sayfa açık kalmalı.');
    });
    setTimeout(function () { var i = setInterval(function () { if (!popAcik || popAcik.anchor !== capa) { clearInterval(i); capa.remove(); } }, 300); }, 300);
  }
  /** kapanmış mumlar: alarmın çizgisi (zamana göre) kırıldı mı, dokunuldu mu */
  function tcAlarmBak(a, l) {
    var degisti = false;
    for (var q = 0; q < l.length && a.acik; q++) {
      var m = l[q]; if (!(m.t > a.sonT)) continue;
      a.sonT = m.t; degisti = true;
      var p = a.p1 + a.eg * (m.t - a.t1) / a.sn;
      if (a.tur > 0 ? m.c > p + a.tolP : m.c < p - a.tolP) { a.acik = false; if (a.kir) tcAlarmCal(a, 'kir', m, p); else anlat('tcA' + a.id, 'Trend · ' + a.ad + ' · dokunuş alarmının çizgisi kırıldı, alarm kapandı', T.ikincil, 1); break; }
      if (a.dok && (a.tur > 0 ? m.h >= p - a.tolP : m.l <= p + a.tolP) && m.t - (a.dokT || 0) >= 4 * a.sn) { a.dokT = m.t; tcAlarmCal(a, 'dok', m, p); }
    }
    if (degisti) { if (!a.acik) { ui.tcAlarm = ui.tcAlarm.filter(function (x) { return x !== a; }); tcAlarmSurum++; } uiKaydet(); }
  }
  function tcAlarmCal(a, tip, m, p) {
    var yuk = a.tur > 0, rk = tip === 'kir' ? (yuk ? T.bull : T.bear) : T.amber, bas = a.ad + ' ' + zdYaz(a.sn), px = masaPx(m.c);
    var metin = tip === 'kir' ? (yuk ? '▲ Üstten çizgi (direnç) yukarı kırıldı' : '▼ Alttan çizgi (destek) aşağı kırıldı') + ' · kapanış ' + px + ' · çizgi ' + masaPx(p)
      : (yuk ? 'Fitil üstten çizgiye (dirence) değdi' : 'Fitil alttan çizgiye (desteğe) değdi') + ' · çizgi ' + masaPx(p);
    anlat('tcA' + a.id + tip + m.t, 'Trend alarmı · ' + bas + ' · ' + metin, rk, 1, 1000);
    uyariVer({ anahtar: 'tc' + a.id + tip + m.t, baslik: (tip === 'kir' ? 'TREND KIRILDI · ' : 'TREND ÇİZGİSİNE DOKUNDU · ') + bas, metin: metin, renk: rk, onem: tip === 'kir' ? 2 : 1, tikla: function () { if (a.pz !== SEM.pazar) semDegistir(a.pz, true); } });
    if (a.pz === SEM.pazar && a.sn === tf) { if (tip === 'kir') efekt('tcKir', { t1: a.t1 + tzOff, p1: a.p1, t: m.t + tzOff, p: p, eg: a.eg, yon: a.tur, renk: rk, ad: yuk ? 'KIRILIM ▲' : 'KIRILIM ▼' }); else efekt('sok', { t: m.t + tzOff, p: p, renk: rk, r: 36 }); }
    istek(true);
  }
  /** arka plan: grafikteki dilimde derin geçmişten; başka coin ya da dilimde son mumlardan (alarm başına 30 sn'de bir) */
  var tcAlarmSira = 0;
  function tcAlarmTik() {
    if (!ui.tcAlarm.length || rp.on) return;
    var su = simdi(), dis = [];
    ui.tcAlarm.slice().forEach(function (a) {
      if (!a.acik) return;
      if (a.pz === SEM.pazar && a.sn === tf && !semDegisiyor) { var e = derin[SEM.pazar + ':' + tf]; if (e && e.hazir) { tcAlarmBak(a, e.l.slice(-50)); return; } }
      if (su - (a.dene || 0) >= 30000) dis.push(a);
    });
    for (var k = 0; k < Math.min(4, dis.length); k++) (function (a) {
      a.dene = su;
      var son = zdTaban(a.sn, su / 1000);
      mumlar(a.pz, a.sn, son - 6 * a.sn, son, 1).then(function (l) { l = l.filter(function (x) { return x.t < son && x.t + a.sn <= simdi() / 1000 - 3; }).sort(function (x, y) { return x.t - y.t; }); if (l.length) tcAlarmBak(a, l); }).catch(function () { /* */ });
    })(dis[(tcAlarmSira + k) % dis.length]);
    tcAlarmSira = (tcAlarmSira + 4) % Math.max(1, dis.length);
  }
  /** arka planda da çalışsın: kapanan mumlar bildirim üretir */
  function tcTik() { ui.gst.forEach(function (I) { if (I.tur === 'tcizgi' && !I.gizli) { derinMum(tf); gstVeri(I, gstAyar(I)); } }); }
