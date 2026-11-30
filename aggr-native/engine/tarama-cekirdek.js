  /* =========================== TARAMA ÇEKİRDEĞİ: ölçüler, bağımsız stratejiler, işlem yürütme, gözlemci nöron =========================== */
  // Saf hesap: ekran ve ağ yok. Mum = {t, o, h, l, c, v (USD), tb (piyasa emriyle alınan USD)}, 1 saatlik, hepsi kapanmış.
  // Her strateji kendi kuralıdır; Followoney Al-Sat'a ya da birbirine dayanmaz. Geleceğe bakmaz: i. mumun kapanışında bilinenler.
  function trTop(l, a, b, f) { var t = 0; for (var i = a; i <= b; i++) t += f(l[i]); return t; }
  function trEnb(l, a, b) { var u = -Infinity; for (var i = Math.max(0, a); i <= b; i++) if (l[i].h > u) u = l[i].h; return u; }
  function trEnk(l, a, b) { var u = Infinity; for (var i = Math.max(0, a); i <= b; i++) if (l[i].l < u) u = l[i].l; return u; }
  /** ağırlıklı hareketli ortalama: n mum, son mum en ağır */
  function trWma(l, i, n) { var t = 0, w = 0; for (var k = 0; k < n; k++) { var b = l[i - k]; if (!b) break; t += b.c * (n - k); w += n - k; } return t / w; }
  function trAkis(v, tb) { return v > 0 ? (2 * tb - v) / v : 0; }
  /** son mumun (i) bütün ölçüleri; yetersiz geçmişte null */
  function trOlc(l, i) {
    if (i === undefined) i = l.length - 1;
    if (i < 282) return null;
    var b = l[i], a = 0, k, pc, tr;
    for (k = 0; k <= i; k++) { pc = k ? l[k - 1].c : l[0].o; tr = (Math.max(l[k].h, pc) - Math.min(l[k].l, pc)) / l[k].c; a += (tr - a) / Math.min(k + 1, 48); if (k === 0) a = tr; }
    var M = { i: i, t: b.t, c: b.c, o: b.o, h: b.h, l: b.l, v: b.v, atr: a };
    M.vo7 = trTop(l, i - 168, i - 1, function (x) { return x.v; }) / 168; // son kapanan 7 gün (bu mum hariç)
    M.gun = trTop(l, i - 167, i, function (x) { return x.v; }) / 7;
    M.kat = M.vo7 > 0 ? b.v / M.vo7 : 0;
    M.akis = trAkis(b.v, b.tb); M.alici = 2 * b.tb - b.v;
    M.yer = (b.c - b.l) / ((b.h - b.l) || 1);
    M.h7 = trEnb(l, i - 168, i - 1); M.l7 = trEnk(l, i - 168, i - 1);
    M.h2 = trEnb(l, i - 48, i - 1); M.l2 = trEnk(l, i - 48, i - 1);
    M.h3 = trEnb(l, i - 72, i - 1); M.l3 = trEnk(l, i - 72, i - 1);
    M.akis72 = trAkis(trTop(l, i - 72, i - 1, function (x) { return x.v; }), trTop(l, i - 72, i - 1, function (x) { return x.tb; }));
    M.en72 = (M.h3 - M.l3) / b.c / a;
    var vw = function (e) { var p = 0, q = 0; for (var z = e - 23; z <= e; z++) { p += l[z].c * l[z].v; q += l[z].v; } return p / (q || 1); };
    M.vw = vw(i); M.vwO = vw(i - 1); M.cO = l[i - 1].c;
    M.dus = trEnk(l, i - 23, i) / trEnb(l, i - 47, i) - 1;
    M.bant = Infinity; M.bu = 0; M.ba = 0;
    return M;
  }
  /** #356 bandı pahalı olduğundan yalnız gerektiğinde: [üst, alt] ve son 24 mumun en dar hâli */
  function trBant(l, M) {
    if (M.bu) return M;
    var i = M.i, P = [55, 89, 144, 233], bir = function (e) { var u = -Infinity, d = Infinity; P.forEach(function (n) { var w = trWma(l, e, n); if (w > u) u = w; if (w < d) d = w; }); return [u, d]; };
    var s = bir(i); M.bu = s[0]; M.ba = s[1];
    for (var k = i - 24; k <= i - 1; k++) { var x = bir(k), g = (x[0] - x[1]) / l[k].c; if (g < M.bant) M.bant = g; }
    return M;
  }
  function trK(ad, deger, hedef, tamam, oran) { return { ad: ad, d: deger, h: hedef, ok: !!tamam, o: tamam ? 1 : Math.max(0, Math.min(0.99, isFinite(oran) ? oran : 0)) }; }
  function trYuz(x, d) { return (x < 0 ? '−' : '') + '%' + Math.abs(x * 100).toFixed(d === undefined ? 0 : d); }
  // cikis 'h2': hedef 2R, en çok 168 saat (7 gün). BTC koşulları: M.b24 = BTC'nin son 24 saati, M.bt = BTC 50 günlük ortalamasının üstünde mi (±1)
  var TR_GUN = 2.5e7;
  var TR_STRATEJI = [
    { id: 'sikisma', ad: 'Sıkışma Kırılımı', kisa: 'SK', cikis: 'h2', yonler: [-1], bant: true, ne: 'Dört ağırlıklı ortalama iç içe girdi (uufuk #356), fiyat bandın ve 2 günlük aralığın altına baskın satışla indi.',
      kosul: function (M, y) { var u = y > 0 ? M.h2 : M.l2, bd = y > 0 ? M.bu : M.ba, bo = M.bant / M.atr; return [trK('Ortalamalar sıkıştı (≤ 1,5 ATR)', bo, 1.5, bo <= 1.5, 1.5 / bo), trK(y > 0 ? '48 saat zirvesi ve bandın üstü' : '48 saat dibi ve bandın altı', M.c, u, y > 0 ? M.c > bd && M.c > u : M.c < bd && M.c < u, 1 - Math.abs(u / M.c - 1) / (4 * M.atr)), trK('Hacim 7 gün ort. 2 katı', M.kat, 2, M.kat > 2, M.kat / 2), trK(y > 0 ? 'Net alıcı > %12' : 'Net satıcı > %12', M.akis * y, 0.12, M.akis * y > 0.12, M.akis * y / 0.12), trK('BTC ters yönde değil', M.b24 * y, -0.01, M.b24 * y >= -0.01, 0.5)]; } },
    { id: 'toplama', ad: 'Toplama Kırılımı', kisa: 'TK', cikis: 'h2', yonler: [1], ne: '3 gündür dar aralıkta net alıcı vardı (biri topluyordu), aralık yukarı kırıldı ve BTC yükseliş tarafında.',
      kosul: function (M) { return [trK('72 saat net alıcı ≥ %2', M.akis72, 0.02, M.akis72 >= 0.02, M.akis72 / 0.02), trK('72 saat dar aralık', M.en72, 14, M.en72 <= 14, 14 / M.en72), trK('72 saat zirvesi üstünde kapanış', M.c, M.h3, M.c > M.h3, 1 - (M.h3 / M.c - 1) / (4 * M.atr)), trK('Hacim 1,5 katı', M.kat, 1.5, M.kat > 1.5, M.kat / 1.5), trK('Alıcı > satıcı', M.akis, 0, M.alici > 0, 0.5), trK('BTC 50 gün ort. üstünde', M.bt, 1, M.bt > 0, 0.3)]; } },
    { id: 'dagitim', ad: 'Dağıtım Kırılımı', kisa: 'DK', cikis: 'h2', yonler: [-1], ne: '3 gündür dar aralıkta net satıcı vardı (biri boşaltıyordu), aralık aşağı kırıldı.',
      kosul: function (M) { return [trK('72 saat net satıcı ≥ %6', -M.akis72, 0.06, M.akis72 <= -0.06, -M.akis72 / 0.06), trK('72 saat dar aralık', M.en72, 14, M.en72 <= 14, 14 / M.en72), trK('72 saat dibi altında kapanış', M.c, M.l3, M.c < M.l3, 1 - (M.c / M.l3 - 1) / (4 * M.atr)), trK('Hacim 1,5 katı', M.kat, 1.5, M.kat > 1.5, M.kat / 1.5), trK('Satıcı > alıcı', -M.akis, 0, M.alici < 0, 0.5)]; } }
  ];
  // Sınavda kalanlar (aynı ölçüyle denendi, sinyal vermez): [ad, sonuç]
  var TR_KALAN = [
    ['Sıkışma Kırılımı (AL)', 'SAT tarafı her dönemde artı, AL tarafı −0,09 / −0,05 / +0,06R. Bu yüzden yalnız SAT.'],
    ['Followoney kırılımına akış süzgeci', "Geliştirmede +0,30R, görülmemiş coinlerde −0,05R, 2020–22'de −0,08R. Kurala konmadı."],
    ['Alıcı Patlaması', "7 gün zirvesi + 4 kat hacim + baskın alıcı. Kurulurken +0,48R, görülmemiş 2023–24'te −0,18R."],
    ['Sessiz Patlama', "Sakin coinde 4 kat hacimle zirve kırılımı. Kurulurken +0,32R, görülmemiş 2023–24'te −0,08R."],
    ['Çöküş Tepkisi', '%20 düşüş sonrası ortalama maliyeti geri alma. İki sınavda da +0,02R: ücretten sonra hiç.'],
    ['Pompa söndürme (SAT)', '%30 yükseliş sonrası ilk zayıflıkta SAT. −0,21R: pompaya karşı durmak kaybettirdi.'],
    ['BTC öncülüğü', 'BTC koştu, coin henüz koşmadı. +0,03R ve −0,04R: yazı-tura.'],
    ['Emilim, fitil, akış tükenişi', 'Güçlü akışa karşı dönüş beklemek. Hepsi −0,05 … −0,15R.'],
    ['uufuk #405 yön sayacı', 'Birikimli sayaç ortalamasını keserse. +0,01R.']
  ];
  function trStrateji(id) { return TR_STRATEJI.filter(function (s) { return s.id === id; })[0]; }
  /** son kapanmış mumda tetiklenenler: [{s, yon, p, stop, r}] */
  function trTara(l, izinli, B) {
    var M = trOlc(l); if (!M || !(M.kat > 1.5)) return []; trBtc(M, B);
    var C = [];
    TR_STRATEJI.forEach(function (s) {
      if (izinli && !izinli(s.id)) return;
      if (s.bant) { if (!(M.kat > 2) || !(M.c > M.h2 || M.c < M.l2)) return; trBant(l, M); }
      s.yonler.forEach(function (y) { if (s.kosul(M, y).every(function (k) { return k.ok; })) C.push(trKur(s, y, M)); });
    });
    return C;
  }
  /** BTC bağlamı: B = {b24, bt}; bilinmiyorsa koşul geçmez */
  function trBtc(M, B) { M.b24 = B && isFinite(B.b24) ? B.b24 : NaN; M.bt = B && B.bt ? B.bt : 0; return M; }
  /** ★: toplamada net alıcı ≥ %3 (doz arttıkça sonuç iyileşti) */
  function trYildiz(id, M) { return id === 'toplama' && M.akis72 >= 0.03; }
  function trKur(s, y, M) { var r = 3 * M.atr; if (!(r >= 0.003 && r <= 0.4)) r = NaN; return { s: s.id, yon: y, yildiz: trYildiz(s.id, M), p: M.c, stop: M.c * (1 - y * r), r: r, t: M.t, M: M }; }
  /** kurulmaya en yakın hâl: {s, yon, kosul, tamam, oran}; oran = koşulların ortalama yakınlığı */
  function trYakin(l, M, izinli, B) {
    M = M || trOlc(l); if (!M) return null; trBtc(M, B);
    var en = null;
    TR_STRATEJI.forEach(function (s) {
      if (izinli && !izinli(s.id)) return;
      if (s.bant) trBant(l, M);
      s.yonler.forEach(function (y) { var k = s.kosul(M, y), t = 0, o = 0; k.forEach(function (x) { if (x.ok) t++; o += x.o; }); var q = { s: s.id, yon: y, kosul: k, tamam: t, n: k.length, oran: o / k.length }; if (!en || q.oran > en.oran) en = q; });
    });
    return en;
  }
  /** açık işlemi bir mum ilerletir. P: {yon, p, stop, r, cikis, yari, son: mum sayısı, dipler:[…]}; biterse {R, neden, p} döner */
  function trIlerlet(P, b) {
    var y = P.yon;
    P.n = (P.n || 0) + 1;
    if (y > 0 ? b.l <= P.stop : b.h >= P.stop) { var px = y > 0 ? Math.min(b.o, P.stop) : Math.max(b.o, P.stop); return trBitir(P, px, 'stop'); }
    if (P.cikis === 'iz') {
      var h = P.p * (1 + y * P.r);
      if (!P.yari && (y > 0 ? b.h >= h : b.l <= h)) { P.yari = h; P.stop = P.p; }
      (P.uc || (P.uc = [])).push(y > 0 ? b.l : b.h); if (P.uc.length > 48) P.uc.shift();
      if (P.yari && P.n >= 12) { var u = P.uc.concat(P.n < 48 ? [P.ilkUc] : []).reduce(function (a, x) { return y > 0 ? Math.min(a, x) : Math.max(a, x); }, y > 0 ? Infinity : -Infinity); if ((b.c - u) * y > 0) P.stop = y > 0 ? Math.max(P.stop, u) : Math.min(P.stop, u); }
    } else if (P.cikis === 'h2') {
      var hd = P.p * (1 + y * 2 * P.r);
      if (y > 0 ? b.h >= hd : b.l <= hd) return trBitir(P, hd, 'hedef 2R');
      if (P.n >= 168) return trBitir(P, b.c, '7 gün doldu');
    } else if (P.n >= 24) return trBitir(P, b.c, '24 saat doldu');
    return null;
  }
  function trBitir(P, px, neden) { var g = (px / P.p - 1) * P.yon / P.r; if (P.yari) g = (g + 1) / 2; return { R: g, p: px, neden: P.yari && neden === 'stop' ? 'iz süren stop' : neden }; }
  /** açık işlemin şu anki R değeri */
  function trR(P, fiyat) { var g = (fiyat / P.p - 1) * P.yon / P.r; return P.yari ? (g + 1) / 2 : g; }

  /* ---------- gözlemci nöron (sızdıran topla-ateşle): bütün piyasa, ucuz toplu fiyatlardan ---------- */
  // V ← V·e^(−Δt/τ) + Σ ağırlık·max(0, uyaran − eşik). V ≥ 1 olunca "ateşler": coin aday olur, V sıfırlanır, 10 dk dinlenir.
  var NR_TAU = 240, NR_DINLEN = 600;
  function Noron(ad) { this.ad = ad; this.V = 0; this.t = 0; this.p = 0; this.q = 0; this.x = []; this.ates = 0; this.say = 0; this.neden = ''; this.sg = 0; }
  /** d: {t (sn), p, q (24s USD hacim), h, l, oi (USD, isteğe bağlı)} → ateşlediyse true */
  Noron.prototype.gor = function (d) {
    if (!(d.p > 0)) return false;
    var dt = this.t ? d.t - this.t : 0;
    if (dt <= 0 && this.t) return false;
    if (!this.t || dt > 300) { this.t = d.t; this.p = d.p; this.q = d.q; this.oi = d.oi; this.x = [[d.t, d.p, d.q, d.oi]]; return false; }
    var x = this.x; x.push([d.t, d.p, d.q, d.oi]); while (x.length > 2 && x[0][0] < d.t - 960) x.shift();
    var once = function (sn) { for (var k = x.length - 1; k >= 0; k--) if (x[k][0] <= d.t - sn) return x[k]; return x[0]; };
    var gecti = Math.max(1, d.t - x[0][0]), b5 = once(300), b1 = once(60), s5 = Math.max(1, d.t - b5[0]), s1 = Math.max(1, d.t - b1[0]);
    var gunlukOyn = d.h > d.l ? (d.h - d.l) / d.p / 1.67 : 0.03, sg = Math.max(0.0006, gunlukOyn); // gün içi aralıktan oynaklık (Parkinson: aralık ≈ 1,67σ)
    var z5 = Math.abs(Math.log(d.p / b5[1])) / (sg * Math.sqrt(s5 / 86400)), z1 = Math.abs(Math.log(d.p / b1[1])) / (sg * Math.sqrt(s1 / 86400));
    var hk = d.q > 0 ? Math.max(0, d.q - b5[2]) / (d.q * s5 / 86400) + 1 : 1; // 24 saatlik kayan toplamın artışı: şimdiki hız / ortalama hız
    var yer = d.h > d.l ? (d.p - d.l) / (d.h - d.l) : 0.5, uc = Math.max(yer, 1 - yer);
    var oi = d.oi > 0 && once(900)[3] > 0 ? Math.abs(d.oi / once(900)[3] - 1) : 0;
    var U = [['hacim', 0.16 * Math.max(0, Math.log(hk) / Math.LN2 - 1)], ['fiyat', 0.13 * Math.max(0, z5 - 2)], ['ivme', 0.06 * Math.max(0, z1 - 2.5)], ['uç', uc > 0.97 && hk > 2 ? 0.1 : 0], ['OI', 8 * Math.max(0, oi - 0.01)]];
    var top = 0, en = U[0]; U.forEach(function (u) { top += u[1]; if (u[1] > en[1]) en = u; });
    this.V = this.V * Math.exp(-dt / NR_TAU) + Math.min(0.6, top) * Math.min(1, dt / 15);
    this.hk = hk; this.z5 = z5; this.yer = yer; this.d5 = Math.log(d.p / b5[1]); this.t = d.t; this.p = d.p; this.q = d.q; this.gecti = gecti;
    if (this.V >= 1 && d.t - this.ates > NR_DINLEN && gecti >= 120) { this.ates = d.t; this.say++; this.V = 0; this.neden = en[0]; return true; }
    if (this.V > 1) this.V = 1;
    return false;
  };
