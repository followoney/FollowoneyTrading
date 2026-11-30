  /* =========================== FOLLOWONEY AL-SAT — ÇEKİRDEK (price action) =========================== */
  // Yalnız Followoney'in kendi olaylarından sinyal. Saf hesap, yalnız KAPANMIŞ mum, geleceğe bakmaz.
  //  Tetik : iç yapı kırılır (iç CHoCH ya da iç BOS), kapanışta.
  //  Rüzgâr: kendi dilimi VE 1 saat aynı yönde itkide; 4 katı ve 4 saat ters değil (dilim ≥ 1 saat ise 1 saat = kendisi, 4 saat = 4 katı).
  //  Akıntı: 28 günlük getiri aynı yönde (Wyckoff'un "uzun eğilim pusulası", akademide zaman serisi momentumu).
  //  Yer   : fiyat son ana bacağın yarısından fazlasını geri vermemiş (derin "ucuz" yerler ölçümde kaybettirdi).
  //  Akış  : AL'da sinyal mumunun net piyasa alıcısı ≥ %5 (akış verisi yoksa şart aranmaz). Ön kayıtlı sınav, 15 dk 15 coin 2021–26: AL −0,00 → +0,05R,
  //          toplam +0,09 → +0,11R (küçük ama artı); 1 saatte üç grupta AL −0,08→+0,02, +0,16→+0,35, +0,24→+0,55. SAT'ta fark yok, aranmaz.
  //  Stop  : son iç dip / tepenin fitili ötesi. Çıkış: yarısı 1R'de alınır, stop girişe çekilir; kalan ana dibi / tepeyi izler ("Sabırlı"; Livermore: büyük para oturmakta) ya da iç dibi ("Dengeli").
  //  Yıldız: "ikinci geçiş" (Gann: son 400 mumda aynı yönde bir tuzak yaşandıysa yeni çıkış daha sağlam) ya da "derin nefes" (bu geri
  //          çekilme önceki üçün ortalamasından 1,3 kat büyük). 10 dakikanın altında yıldızsız sinyal verilmez.
  //  (Önceden yazılı sınavlar; net R/işlem, 10 bp ücret sonrası, hafta kümeli t. BTC ETH SOL 2020–26, Dengeli / Sabırlı: 5 dk ★ +0,16 / +0,25
  //   · 10 dk +0,13 / +0,28 · 15 dk +0,17 / +0,27 · 30 dk +0,30 / +0,42 · 45 dk +0,30 / +0,41 · 1 saat +0,25 / +0,47 · 2 saat +0,31 / +0,57
  //   · 4 saat +0,22 / +0,49; t 1,8–4,1; kazanan %56–61. 14 başka coin: hepsi artı, +0,05…+0,19. 1 saat A 6 coin 2021–26 +0,18, B 5 coin
  //   2017–20 +0,23. 5 dakikada yıldızsız −0,00. Tutmayanlar: zaman stopu, anormal tepki çıkışı, dünkü POC'un yeri, oynaklık sıkışması,
  //   likidite süpürmesi, limitle geri çekilme beklemek.)
  //  Aynı mumda hem stop hem hedef görülürse STOP sayılır. Tek pozisyon. Sonuçlar 10 bp gidiş-dönüş ücret sonrası.
  var ALSAT_VARS = { ana: 5, ic: 2, kat: 4, geri: 0.5, tampon: 0.1, maxR: 6, hedef: 1, bas: 400, maliyet: 10, suzgec: true, cikis: 'ana', ikinci: 400, derin: 1.3, akis: 0.05 };
  function FyAlSat(ayar) {
    var S = this.S = {}; for (var q in ALSAT_VARS) S[q] = ayar && ayar[q] !== undefined ? ayar[q] : ALSAT_VARS[q];
    this.fy = new Followoney({ ana: S.ana, ic: S.ic }); this.ust = new Followoney({ ana: S.ana, ic: S.ic }); this.hb = null; this.sn = ayar && ayar.sn ? ayar.sn : 60;
    // 1 saat ve 4 saat: tabandan toplanır (yalnız kapanan mum). Tabandan önceki geçmiş için resmî mumlar "on" ile verilir.
    var t = this; this.kat2 = this.sn < 3600 ? [['h1', 3600], ['h4', 14400]].map(function (k) { return { ad: k[0], sn: k[1], fy: new Followoney({ ana: S.ana, ic: S.ic }), on: (ayar && ayar.on && ayar.on[k[0]] || []).slice(), m: null, t1: NaN }; }) : [];
    this.kat2.forEach(function (K) { t[K.ad] = K.fy; });
    this.iz = S.cikis; this.yildizSart = this.sn < 600;
    this.gk = {}; this.gun = null; this.gunC = NaN; (ayar && ayar.on && ayar.on.g1 || []).forEach(function (x) { t.gk[Math.floor(x.t / 86400)] = x.c; });
    this.N = 0; this.p = null; this.kapI = -1; this.islemler = []; this.olaylar = []; this.elenen = [];
    this.k = { n: 0, kaz: 0, R: 0, R2: 0, bp: 0 }; this.egri = [0]; this.ham = { p: null, kapI: -1, n: 0, kaz: 0, R: 0 };
  }
  FyAlSat.prototype.olay = IzStop.prototype.olay;
  /** üst dilim: yalnız kapanmış üst mumlar */
  FyAlSat.prototype.ustEkle = function (b) {
    var sn = this.sn * this.S.kat, t = b.t - b.t % sn, h = this.hb;
    if (!h || h.t !== t) { if (h) this.ust.ekle(h); this.hb = { t: t, o: b.o, h: b.h, l: b.l, c: b.c, v: +b.v || 0 }; }
    else { h.h = Math.max(h.h, b.h); h.l = Math.min(h.l, b.l); h.c = b.c; h.v += +b.v || 0; }
  };
  FyAlSat.prototype.kat2Ekle = function (K, b) {
    var son = b.t + this.sn, t = b.t - b.t % K.sn;
    if (!(K.t1 > 0)) { K.t1 = b.t === t ? t : t + K.sn; var t1 = K.t1; K.on = K.on.filter(function (x) { return x.t < t1; }); } // tabanın tam gördüğü ilk üst mum
    while (K.on.length && K.on[0].t + K.sn <= son) K.fy.ekle(K.on.shift());
    if (t < K.t1) return;
    if (K.m && K.m.t !== t) { K.fy.ekle(K.m); K.m = null; }
    if (!K.m) K.m = { t: t, o: b.o, h: b.h, l: b.l, c: b.c, v: +b.v || 0 };
    else { K.m.h = Math.max(K.m.h, b.h); K.m.l = Math.min(K.m.l, b.l); K.m.c = b.c; K.m.v += +b.v || 0; }
    if (son >= t + K.sn) { K.fy.ekle(K.m); K.m = null; }
  };
  /** 28 günlük akıntı: dünün kapanışı / 28 gün önceki kapanış (UTC), y yönünde. Geçmiş yoksa NaN */
  FyAlSat.prototype.mom = function (y) { var a = this.gk[this.gun - 1], b = this.gk[this.gun - 28]; return a > 0 && b > 0 ? Math.log(a / b) * y : NaN; };
  /** Gann: aynı yönde daha önce başarısız bir çıkış yaşandı mı */
  FyAlSat.prototype.ikinci = function (y) { var i = this.N - 1, n = this.S.ikinci; return this.fy.tuzaklar.some(function (t) { return t.yon === y && i - t.i < n; }); };
  /** bu iç geri çekilme öncekilerin ortalamasının kaç katı */
  FyAlSat.prototype.nefes = function (y) { var U = this.fy.ic.uclar, g = []; for (var q = U.length - 1; q > 0 && g.length < 4; q--) if (U[q].tur === -y) g.push(Math.abs(Math.log(U[q].p / U[q - 1].p))); if (g.length < 3) return NaN; var t = 0; for (q = 1; q < g.length; q++) t += g[q]; return g[0] / (t / (g.length - 1)); };
  /** y yönünde dört katmanın itkisi: 1 aynı, 0 yok, −1 ters */
  FyAlSat.prototype.katman = function (y) { var a = this.fy.durum * y, b = this.ust.durum * y, B = this.sn < 3600; return { d: a, hd: b, h1: B ? this.h1.durum * y : a, h4: B ? this.h4.durum * y : b }; };
  /** son ana bacağın ne kadarı geri verildi: 0 = uçta, 1 = başında */
  FyAlSat.prototype.geri = function (y, c) {
    var z = this.fy.ana, te = z.yon > 0 ? z.tepe : z.ust ? z.ust.p : NaN, di = z.yon < 0 ? z.dip : z.alt ? z.alt.p : NaN, b = te - di;
    return b > 0 ? (y > 0 ? (te - c) / b : (c - di) / b) : 0.5;
  };
  /** koşulların hepsi tamam mı (tetik hariç) */
  FyAlSat.prototype.tamam = function (K) { return K.ruzgar && !K.engel && K.yer && K.akinti && K.akis !== false && (!this.yildizSart || K.yildiz > 0); };
  FyAlSat.prototype.stopYeri = function (y) { var z = this.fy.ic, u = y > 0 ? z.alt : z.ust; return u ? u.f - y * this.S.tampon * this.fy.atr : NaN; };
  /** y yönünde koşullar: hangileri tamam (tetik hariç) */
  FyAlSat.prototype.kosul = function (y, c, ak) {
    var k = this.katman(y), dv = k.h1 > 0 && k.d > 0, g = this.geri(y, c), mm = this.mom(y), ik = this.ikinci(y), nf = this.nefes(y) > this.S.derin;
    return { ruzgar: dv, engel: k.d < 0 || k.hd < 0 || k.h1 < 0 || k.h4 < 0, geri: g, yer: g < this.S.geri, kat: k, mom: mm, akinti: mm > 0, ikinci: ik, nefes: nf, yildiz: (ik ? 1 : 0) + (nf ? 1 : 0), ak: ak * y, akis: !(y > 0 && this.S.akis > 0 && ak < this.S.akis) };
  };
  /** tetik fiyatı: hangi kapanış iç yapıyı y yönünde kırar */
  FyAlSat.prototype.tetik = function (y) { var z = this.fy.ic, u = y > 0 ? z.ust : z.alt; return u && !u.kirik ? u.p : NaN; };
  // açık pozisyonu bir mum ilerlet; kapandıysa sonucu döndür
  FyAlSat.prototype.ilerlet = function (P, b, i) {
    var y = P.yon;
    if (y > 0 ? b.l <= P.stop : b.h >= P.stop) {
      var c = y > 0 ? Math.min(b.o, P.stop) : Math.max(b.o, P.stop), o = P.yari ? (P.hedef + c) / 2 : c, g = (o / P.gp - 1) * y;
      return { yon: y, gi: P.gi, gp: P.gp, ilk: P.ilk, hedef: P.hedef, yariI: P.yariI, ci: i, cp: c, R: (g - this.S.maliyet / 1e4) / P.r, bp: g * 1e4 - this.S.maliyet, neden: P.neden, yildiz: P.yildiz, ikinci: P.ikinci, nefes: P.nefes, ak: P.ak, stoplar: P.stoplar, sonuc: P.yari ? 'iz' : 'stop' };
    }
    if (!P.yari && (y > 0 ? b.h >= P.hedef : b.l <= P.hedef)) { P.yari = true; P.yariI = i; P.stop = P.gp; }
    var z = this.fy[this.iz], u = y > 0 ? z.alt : z.ust;
    if (P.yari && u && (this.iz === 'ic' || (b.c - u.f) * y > 0)) P.stop = y > 0 ? Math.max(P.stop, u.f) : Math.min(P.stop, u.f);
    var L = P.stoplar; if (L[L.length - 1][1] !== P.stop) L.push([i, P.stop]);
    return null;
  };
  FyAlSat.prototype.ac = function (y, i, c, neden) {
    var st = this.stopYeri(y), r = (c - st) * y; if (!(r > 0) || !(r / this.fy.atr < this.S.maxR)) return null;
    return { yon: y, gi: i, gp: c, ilk: st, stop: st, r: r / c, hedef: c + y * this.S.hedef * r, yari: false, yariI: -1, neden: neden, stoplar: [[i, st]] };
  };
  FyAlSat.prototype.ekle = function (b) {
    var i = this.N, S = this.S, f = this.fy, c = b.c, q;
    var gn = Math.floor(b.t / 86400); if (this.gun !== null && gn !== this.gun) this.gk[this.gun] = this.gunC; this.gun = gn; this.gunC = c;
    this.ustEkle(b); for (q = 0; q < this.kat2.length; q++) this.kat2Ekle(this.kat2[q], b);
    f.ekle(b); this.N++;
    if (i < S.bas || !(f.atr > 0)) return;
    var H = this.ham, r;
    if (H.p) { r = this.ilerlet(H.p, b, i); if (r) { H.n++; H.R += r.R; if (r.R > 0) H.kaz++; H.p = null; H.kapI = i; } }
    if (this.p) { var y0 = this.p.yari; r = this.ilerlet(this.p, b, i); if (r) this.kapat(r, i); else if (this.p.yari && !y0) this.olay('yari', i, { yon: this.p.yon, p: this.p.hedef, stop: this.p.stop }); }
    var ol = f.olaylar, t = null; for (q = ol.length - 1; q >= 0 && ol[q].i === i; q--) if (ol[q].tip === 'ic') t = ol[q];
    if (!t) return;
    var y = t.yon, K = this.kosul(y, c, b.ak === undefined || b.ak === null ? NaN : +b.ak), tamam = !S.suzgec || this.tamam(K);
    if (!H.p && i > H.kapI) H.p = this.ac(y, i, c, '');
    if (!tamam) { this.elenen.push({ i: i, yon: y, p: c, neden: K.engel ? 'engel' : !K.ruzgar ? 'ruzgar' : !K.yer ? 'yer' : !K.akinti ? 'akinti' : K.akis === false ? 'akis' : 'yildiz' }); if (this.elenen.length > 120) this.elenen.shift(); return; }
    if (this.p || i <= this.kapI) return;
    this.p = this.ac(y, i, c, t.choch ? 'donus' : 'devam');
    if (this.p) { this.p.yildiz = K.yildiz; this.p.ikinci = K.ikinci; this.p.nefes = K.nefes; this.p.mom = K.mom; this.p.ak = K.ak; this.olay('gir', i, { yon: y, p: c, stop: this.p.stop, hedef: this.p.hedef, neden: this.p.neden, yildiz: K.yildiz }); }
  };
  FyAlSat.prototype.kapat = function (r, i) {
    var K = this.k; this.p = null; this.kapI = i; this.islemler.push(r); if (this.islemler.length > 400) this.islemler.shift();
    K.n++; K.R += r.R; K.R2 += r.R * r.R; K.bp += r.bp; if (r.R > 0) K.kaz++;
    this.egri.push(this.egri[this.egri.length - 1] + r.R); if (this.egri.length > 400) this.egri.shift();
    this.olay('cik', i, { yon: r.yon, p: r.cp, R: r.R, bp: r.bp, sonuc: r.sonuc });
  };
  FyAlSat.prototype.karne = function () { var K = this.k, n = K.n; if (!n) return { n: 0, kaz: 0, R: 0, bp: 0, t: 0 }; var m = K.R / n, v = K.R2 / n - m * m; return { n: n, kaz: K.kaz / n, R: m, bp: K.bp / n, t: v > 0 ? m / Math.sqrt(v) * Math.sqrt(n) : 0 }; };
