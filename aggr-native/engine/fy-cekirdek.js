  /* =========================== FOLLOWONEY — PİYASA YAPISI ÇEKİRDEĞİ =========================== */
  // Kendi motorumuz (başka bir göstergenin kodu kullanılmadı). Saf hesap: DOM ve ağ yok, yalnız KAPANMIŞ mum, geleceğe bakmaz.
  //  Followoney indikatörü (motor: 'merdiven'): uçlar ve kırılımlar eşiksiz YAPI MERDİVENİ'nden (merdiven.js): fitil tabanlı,
  //    ATR'siz, basamakları grafiğin kendi salınımından seçilir. Aşağıdaki eski kural Al-Sat ve İz içindir:
  //  Uç: fiyat uçtan k × ATR(100) dönünce uç KAPANIŞTA onaylanır, bir daha değişmez (yönlü değişim / zigzagson ailesi).
  //  Yapı: kapanış son onaylı tepeyi geçerse yukarı, son onaylı dibi geçerse aşağı. Aynı yönse BOS, yön değiştiyse CHoCH.
  //  Aralık: son iki onaylı ana tepe ve dibin kapanış sınırları. Kapanış üstündeyse İTKİ ▲, altındaysa İTKİ ▼, içine 1 ATR dönünce ARALIK.
  //    (Ön kayıtlı sınav, 11 görülmemiş coin serisi 1s: yön bilgisi yalnız aralık DIŞINDA var, t=3,7 ve 4,4; içinde t=−0,4 ve 1,4.)
  //  İtiş: kırılım mumunun gövdesi ≥ 1,8 ATR ve hacmi ≥ 2 × ortalama (3 ATR yarışı %54,0; itişsiz %52,0).
  //  OB, FVG, likidite, süpürme: haritadır; ölçümde yazı-tura çıktılar.
  var FY_VARS = { ana: 5, ic: 2, bas: 60, govde: 1.8, hacim: 2, tuzak: 5, donus: 1 };
  var FY_KARNE = ['bos', 'choch', 'icItis', 'icDuz', 'ob', 'fvg', 'supurme'];
  function FyOlcek(kat) {
    this.kat = kat; this.yon = 0; this.yapi = 0; this.esik = 0; this.basla = false;
    this.tepe = this.dip = NaN; this.tepeI = this.dipI = 0; this.tepeF = this.dipF = NaN; this.tepeFI = this.dipFI = 0; this.tk = this.dk = null;
    this.ust = null; this.alt = null; // son onaylı uçlar: {p, i, f, fi, kok, kirik}
    this.uclar = []; this.kirilimlar = [];
  }
  function Followoney(ayar) {
    var S = this.S = {}; for (var k in FY_VARS) S[k] = ayar && ayar[k] !== undefined ? ayar[k] : FY_VARS[k];
    this.N = 0; this.T = []; this.O = []; this.H = []; this.L = []; this.C = []; this.V = []; this.AK = [];
    this.a = NaN; this.trT = 0; this.atr = NaN; this.atrler = []; this.hac = 0;
    // motor: 'merdiven' = eşiksiz yapı merdiveni (Followoney indikatörü); yoksa eski k × ATR yönlü değişim (Al-Sat, İz: ölçümleri buna dayanır)
    this.m = ayar && ayar.motor === 'merdiven' ? new Merdiven({ kirilim: ayar.kirilim === 'kapanis' ? 'kapanis' : 'fitil', choch: 'son' }) : null;
    if (this.m) { this.ana = this.gorunum(+ayar.anaB || 2); this.ic = this.gorunum(ayar.icB === undefined ? 1 : +ayar.icB); this.mA = this.mI = { uc: 0, kir: 0 }; }
    else { this.ana = new FyOlcek(S.ana); this.ic = new FyOlcek(S.ic); }
    this.sonDus = -1; this.sonYuk = -1; // son ters renkli mumlar (OB kökü)
    this.aralik = null; this.durum = 0; this.durumI = 0; this.durumlar = []; this.gecisler = [];
    this.bolgeler = []; this.likit = []; this.supurmeler = []; this.tuzaklar = []; this.yarislar = []; this.olaylar = [];
    this.karne = {}; var t = this; FY_KARNE.forEach(function (q) { t.karne[q] = { n: 0, k: 0 }; });
    this.akis = { n: 0, blok: 0, blokT: 0, top: 0, top2: 0, adet: 0, ham: 0 }; this.akisIc = { n: 0, ham: 0 };
    this.tuzakSay = { cikis: 0, tuzak: 0 };
  }
  /** merdivenin bir basamağına bakan, eski ölçek nesnesiyle aynı alanları taşıyan pencere */
  Followoney.prototype.gorunum = function (n) {
    var B = this.m.b[Math.max(0, Math.min(this.m.b.length - 1, n))];
    return { B: B, n: B.n, uclar: B.uclar, kirilimlar: B.kirilimlar, ust: null, alt: null, yapi: 0, yon: 0, esik: 0, tepe: NaN, dip: NaN, tepeI: 0, dipI: 0, tepeF: NaN, dipF: NaN, tepeFI: 0, dipFI: 0 };
  };
  /** uç mumunun kökündeki son ters mum (en çok 10 mum geride): yon > 0 yükseliş bloğu (düşen mum) */
  Followoney.prototype.kokAt = function (yon, j0) {
    for (var j = j0; j >= 0 && j >= j0 - 10; j--) if (yon > 0 ? this.C[j] < this.O[j] : this.C[j] > this.O[j]) return { u: this.H[j], a: this.L[j], i: j };
    return { u: this.H[j0], a: this.L[j0], i: j0 };
  };
  /** bu mumda merdivenin o basamağında doğan uç ve kırılımlar → eski ölçek olayı {uc, kir, k} */
  Followoney.prototype.mOku = function (z, i) {
    var o = { uc: 0, kir: 0 }, ol = this.mOlay, B = z.B, q;
    for (q = 0; q < ol.uclar.length; q++) {
      var u = ol.uclar[q]; if (u.n !== B.n) continue;
      u.f = u.p; u.fi = u.i; u.kok = this.kokAt(-u.tur, u.i);
      if (u.tur > 0) z.ust = u; else z.alt = u; o.uc = -u.tur;
    }
    for (q = 0; q < ol.kirilimlar.length; q++) {
      var k = ol.kirilimlar[q]; if (k.n !== B.n) continue;
      var ho = this.hacOrt(i), rv = ho > 0 ? this.V[i] / ho : NaN, g = (this.C[i] - this.O[i]) * k.yon / this.atr;
      k.govde = g; k.rvol = rv; k.ak = this.AK[i] === undefined ? NaN : this.AK[i] * k.yon; k.itis = g >= this.S.govde && rv >= this.S.hacim;
      o.kir = k.yon; o.k = k;
    }
    z.yapi = B.trend; z.yon = B.yon;
    var son = B.uclar[B.uclar.length - 1], e = son ? this.m.uc(son.i, i, z.yon > 0, true, true) : null; // gelişen bacağın ucu (mum içi sırayla)
    if (e) { if (z.yon > 0) { z.tepe = z.tepeF = e.p; z.tepeI = z.tepeFI = e.i; } else { z.dip = z.dipF = e.p; z.dipI = z.dipFI = e.i; } }
    return o;
  };
  Followoney.prototype.olay = function (tip, i, ek) { var o = { tip: tip, i: i }; for (var k in ek) o[k] = ek[k]; this.olaylar.push(o); if (this.olaylar.length > 80) this.olaylar.shift(); };
  Followoney.prototype.yaris = function (tur, yon, i) { if (isFinite(this.atr)) this.yarislar.push({ ref: this.C[i], h: this.atr, yon: yon, bitis: i + 200, tur: tur }); };
  Followoney.prototype.kok = function (yon, i) { // uç mumunun kökündeki son ters mum (en çok 10 mum geride)
    var j = yon > 0 ? this.sonDus : this.sonYuk;
    if (j < 0 || i - j > 10) j = i;
    return { u: this.H[j], a: this.L[j], i: j };
  };
  Followoney.prototype.olcek = function (z, i) {
    var c = this.C[i], h = this.H[i], l = this.L[i], e = z.esik = clamp(z.kat * this.a, 0.0001, 0.6), o = { uc: 0, kir: 0 };
    if (!z.basla) {
      z.basla = true; z.tepe = z.dip = c; z.tepeI = z.dipI = i;
      z.tepeF = h; z.tepeFI = i; z.tk = this.kok(-1, i); z.dipF = l; z.dipFI = i; z.dk = this.kok(1, i);
      return o;
    }
    // fitil takibi: yeni karşı uç KAPANIŞTAN başlar (o mumun fitili uçtan önce de oluşmuş olabilir), sonraki mumların fitilleriyle ilerler
    var tf = this, tepeFitil = function () { z.tepeF = c; z.tepeFI = i; z.tk = tf.kok(-1, i); }, dipFitil = function () { z.dipF = c; z.dipFI = i; z.dk = tf.kok(1, i); };
    if (h > z.tepeF) { z.tepeF = h; z.tepeFI = i; z.tk = tf.kok(-1, i); }
    if (l < z.dipF) { z.dipF = l; z.dipFI = i; z.dk = tf.kok(1, i); }
    if (z.yon >= 0 && c > z.tepe) { z.tepe = c; z.tepeI = i; dipFitil(); }
    if (z.yon <= 0 && c < z.dip) { z.dip = c; z.dipI = i; tepeFitil(); }
    if (z.yon >= 0 && c <= z.tepe * Math.exp(-e)) {
      z.yon = -1; o.uc = -1;
      z.ust = { tur: 1, p: z.tepe, i: z.tepeI, f: z.tepeF, fi: z.tepeFI, kok: z.tk, kirik: false, onay: i, ad: this.ucAd(z, 1, z.tepe) };
      z.uclar.push(z.ust); z.dip = c; z.dipI = i; tepeFitil();
    } else if (z.yon <= 0 && c >= z.dip * Math.exp(e)) {
      z.yon = 1; o.uc = 1;
      z.alt = { tur: -1, p: z.dip, i: z.dipI, f: z.dipF, fi: z.dipFI, kok: z.dk, kirik: false, onay: i, ad: this.ucAd(z, -1, z.dip) };
      z.uclar.push(z.alt); z.tepe = c; z.tepeI = i; dipFitil();
    }
    if (z.uclar.length > 240) z.uclar.splice(0, 60);
    var s = null;
    if (z.ust && !z.ust.kirik && c > z.ust.p) { s = z.ust; o.kir = 1; } else if (z.alt && !z.alt.kirik && c < z.alt.p) { s = z.alt; o.kir = -1; }
    if (s) {
      s.kirik = true;
      var g = (c - this.O[i]) * o.kir / this.atr, ho = this.hacOrt(i), rv = ho > 0 ? this.V[i] / ho : NaN;
      o.k = { yon: o.kir, choch: z.yapi === -o.kir, sev: s.p, sevI: s.i, i: i, govde: g, rvol: rv, ak: this.AK[i] === undefined ? NaN : this.AK[i] * o.kir, itis: g >= this.S.govde && rv >= this.S.hacim };
      z.yapi = o.kir; z.kirilimlar.push(o.k);
      if (z.kirilimlar.length > 160) z.kirilimlar.splice(0, 40);
    }
    return o;
  };
  Followoney.prototype.ucAd = function (z, tur, p) {
    for (var q = z.uclar.length - 1; q >= 0; q--) if (z.uclar[q].tur === tur) return tur > 0 ? (p > z.uclar[q].p ? 'HH' : 'LH') : (p > z.uclar[q].p ? 'HL' : 'LL');
    return tur > 0 ? 'H' : 'L';
  };
  Followoney.prototype.hacOrt = function (i) { // önceki 20 mumun ortalama hacmi (bu mum hariç)
    if (i < 20) return NaN;
    var t = 0; for (var q = i - 20; q < i; q++) t += this.V[q];
    return t / 20;
  };
  /** son iki onaylı ana tepe ve dip: kapanış sınırları */
  Followoney.prototype.aralikBul = function () {
    var u = [], a = [], L = this.ana.uclar;
    for (var q = L.length - 1; q >= 0 && (u.length < 2 || a.length < 2); q--) { if (L[q].tur > 0) { if (u.length < 2) u.push(L[q]); } else if (a.length < 2) a.push(L[q]); }
    if (u.length < 2 || a.length < 2) return null;
    var us = u[0].p >= u[1].p ? u[0] : u[1], al = a[0].p <= a[1].p ? a[0] : a[1];
    return us.p > al.p ? { ust: us.p, alt: al.p, ustI: us.i, altI: al.i, bas: Math.min(us.i, al.i), ilk: Math.min(u[1].i, a[1].i) } : null;
  };
  /** kapanmış mum {t,o,h,l,c,v} */
  Followoney.prototype.ekle = function (b) {
    var i = this.N, S = this.S, t = this, q, w, c = b.c, h = b.h, l = b.l, pc = i ? this.C[i - 1] : NaN;
    this.T[i] = b.t; this.O[i] = b.o; this.H[i] = h; this.L[i] = l; this.C[i] = c; this.V[i] = +b.v || 0; this.AK[i] = b.ak; this.N++;
    var tr = i ? Math.max(h, pc) - Math.min(l, pc) : h - l, onceAtr = this.atr;
    this.a = i ? this.a + (tr / c - this.a) / Math.min(i + 1, 100) : tr / c;
    if (i < 14) { this.trT += tr; if (i === 13) this.atr = this.trT / 14; } else this.atr = (this.atr * 13 + tr) / 14;
    this.atrler[i] = this.atr;
    if (c < b.o) this.sonDus = i;
    if (c > b.o) this.sonYuk = i;
    this.durumlar[i] = this.durum;
    if (this.m) { this.mOlay = this.m.ekle(b); this.mA = this.mOku(this.ana, i); this.mI = this.mOku(this.ic, i); }
    if (i < S.bas) return;

    // durumun kendi karnesi: önceki mumun kapanışındaki durumla bu mumun getirisi (ATR birimi)
    if (i > S.bas && isFinite(onceAtr) && this.aralik) {
      var g = (c - pc) / onceAtr;
      if (this.durum !== 0) {
        var A = this.akis, r = g * this.durum; A.n++; A.ham += r; A.blokT += r;
        if (++A.blok === 24) { A.top += A.blokT; A.top2 += A.blokT * A.blokT; A.adet++; A.blok = 0; A.blokT = 0; }
      } else if (this.ana.yapi) { this.akisIc.n++; this.akisIc.ham += g * this.ana.yapi; }
    }
    // açık yarışlar: kapanıştan iki yana 1 ATR; şans %50
    for (q = this.yarislar.length - 1; q >= 0; q--) {
      w = this.yarislar[q]; var yk = h - w.ref >= w.h, as = w.ref - l >= w.h;
      if (yk && as) this.yarislar.splice(q, 1);
      else if (yk || as) { var K = this.karne[w.tur]; K.n++; if ((yk && w.yon > 0) || (as && w.yon < 0)) K.k++; this.yarislar.splice(q, 1); } else if (i >= w.bitis) this.yarislar.splice(q, 1);
    }
    // bölgeler: dokunuş, dolum, bozulma
    for (q = this.bolgeler.length - 1; q >= 0; q--) {
      w = this.bolgeler[q];
      if (!w.dok && (w.yon > 0 ? l <= w.ust : h >= w.alt)) { w.dok = i; this.yaris(w.tur, w.yon, i); this.olay('dokunus', i, { yon: w.yon, tur: w.tur }); }
      var bitti = i - w.dogum > 1500;
      if (w.tur === 'ob') bitti = bitti || (w.yon > 0 ? c < w.alt : c > w.ust);
      else { if (w.yon > 0) w.cu = Math.min(w.cu, l); else w.ca = Math.max(w.ca, h); bitti = bitti || w.cu <= w.ca; }
      if (bitti) this.bolgeler.splice(q, 1);
    }
    // likidite: aşıldı mı, süpürüldü mü
    for (q = this.likit.length - 1; q >= 0; q--) {
      w = this.likit[q];
      if (!(w.yon > 0 ? h > w.f : l < w.f)) continue;
      if (w.yon > 0 ? c < w.f : c > w.f) {
        this.yaris('supurme', -w.yon, i);
        if (w.ana || w.adet > 1) { this.supurmeler.push({ i: i, yon: w.yon, f: w.f, adet: w.adet, p: w.yon > 0 ? h : l }); if (this.supurmeler.length > 40) this.supurmeler.shift(); this.olay('supurme', i, { yon: w.yon, f: w.f, adet: w.adet }); }
      }
      this.likit.splice(q, 1);
    }
    // motor
    var A1 = this.m ? this.mA : this.olcek(this.ana, i), A2 = this.m ? this.mI : this.olcek(this.ic, i);
    if (A1.k) { this.yaris(A1.k.choch ? 'choch' : 'bos', A1.kir, i); this.obEkle(this.ana, A1.kir, true, i); this.olay(A1.k.choch ? 'choch' : 'bos', i, { yon: A1.kir, sev: A1.k.sev, sevI: A1.k.sevI, itis: A1.k.itis, rvol: A1.k.rvol, ak: A1.k.ak, govde: A1.k.govde }); }
    if (A2.k) { this.yaris(A2.k.itis ? 'icItis' : 'icDuz', A2.kir, i); this.obEkle(this.ic, A2.kir, false, i); this.olay('ic', i, { yon: A2.kir, sev: A2.k.sev, itis: A2.k.itis, choch: A2.k.choch }); }
    if (A2.uc) this.likitEkle(A2.uc < 0 ? this.ic.ust : this.ic.alt, false);
    if (A1.uc) this.likitEkle(A1.uc < 0 ? this.ana.ust : this.ana.alt, true);
    // FVG: üç mum, ortadaki güçlü, boşluk en az 0,25 ATR
    if (i > 2 && isFinite(this.atr)) {
      var gv = this.C[i - 1] - this.O[i - 1], bo = l - this.H[i - 2], bo2 = this.L[i - 2] - h;
      if (bo > 0.25 * this.atr && gv > 0.5 * this.atr) this.bolgeler.push({ tur: 'fvg', yon: 1, ust: l, alt: this.H[i - 2], cu: l, ca: this.H[i - 2], i: i - 1, dogum: i, ana: false, dok: 0 });
      if (bo2 > 0.25 * this.atr && -gv > 0.5 * this.atr) this.bolgeler.push({ tur: 'fvg', yon: -1, ust: this.L[i - 2], alt: h, cu: this.L[i - 2], ca: h, i: i - 1, dogum: i, ana: false, dok: 0 });
    }
    while (this.bolgeler.length > 120) this.bolgeler.shift();
    // aralık ve durum
    this.aralik = this.aralikBul();
    var d = this.durumBul(c);
    if (d !== this.durum) {
      if (d === 0 && i - this.durumI <= S.tuzak && this.durum !== 0) {
        this.tuzakSay.tuzak++; this.tuzaklar.push({ i: i, yon: this.durum, p: this.durum > 0 ? h : l }); if (this.tuzaklar.length > 40) this.tuzaklar.shift();
        this.olay('tuzak', i, { yon: this.durum });
      }
      if (d !== 0) { this.tuzakSay.cikis++; this.olay('itki', i, { yon: d, sev: d > 0 ? this.aralik.ust : this.aralik.alt }); }
      this.gecisler.push({ i: i, d: d }); if (this.gecisler.length > 200) this.gecisler.splice(0, 60);
      this.durum = d; this.durumI = i;
    }
    this.durumlar[i] = d;
  };
  /** çıkış hemen sayılır; aralığa dönüş 1 ATR içeride kapanış ister (5 mumda geri dönen sahte çıkış %56 → %22, taşıdığı bilgi aynı) */
  Followoney.prototype.durumBul = function (c) {
    var A = this.aralik, m = this.S.donus * this.atr; if (!A) return 0;
    if (c > A.ust) return 1;
    if (c < A.alt) return -1;
    if (this.durum > 0 && c >= A.ust - m) return 1;
    if (this.durum < 0 && c <= A.alt + m) return -1;
    return 0;
  };
  Followoney.prototype.obEkle = function (z, yon, ana, i) {
    var s = yon > 0 ? z.alt : z.ust, k = s && s.kok; if (!k) return;
    for (var q = 0; q < this.bolgeler.length; q++) { var w = this.bolgeler[q]; if (w.tur === 'ob' && w.yon === yon && w.i === k.i) { w.ana = w.ana || ana; return; } }
    this.bolgeler.push({ tur: 'ob', yon: yon, ust: k.u, alt: k.a, cu: k.u, ca: k.a, i: k.i, dogum: i, ana: ana, dok: 0 });
  };
  Followoney.prototype.likitEkle = function (s, ana) {
    for (var q = 0; q < this.likit.length; q++) {
      var w = this.likit[q]; if (w.yon !== s.tur) continue;
      if (w.uc === s.fi) { w.ana = w.ana || ana; return; }
      if (!ana && Math.abs(w.f - s.f) <= 0.15 * (this.atr || 0)) { w.adet++; w.f = s.tur > 0 ? Math.max(w.f, s.f) : Math.min(w.f, s.f); w.uc = s.fi; return; }
    }
    this.likit.push({ yon: s.tur, f: s.f, i: s.fi, uc: s.fi, adet: 1, ana: ana }); if (this.likit.length > 80) this.likit.shift();
  };
  /** canlı seviyeler: kapanış hangi fiyatı geçerse yapı sürer / bozulur */
  Followoney.prototype.seviyeler = function () {
    if (this.m) return this.m.seviyeler(this.ana.n);
    var z = this.ana;
    var u = z.ust && !z.ust.kirik ? { p: z.ust.p, i: z.ust.i } : z.yon > 0 ? { p: z.tepe, i: z.tepeI, gelisen: true } : null;
    var a = z.alt && !z.alt.kirik ? { p: z.alt.p, i: z.alt.i } : z.yon < 0 ? { p: z.dip, i: z.dipI, gelisen: true } : null;
    return { ust: u, alt: a, yapi: z.yapi };
  };
  /** iki yana uzaklıktan gelen pay: fiyat şansa yürüse önce hangi seviye görülürdü */
  function fyOnce(c, u, a) { return u > a && c < u && c > a ? Math.log(c / a) / Math.log(u / a) : NaN; }
  /** durum karnesi: mum başına ortalama yönlü getiri (ATR) ve t değeri (24 mumluk bloklar) */
  Followoney.prototype.akisOzet = function () {
    var A = this.akis, n = A.adet; if (n < 8) return { ort: A.n ? A.ham / A.n : NaN, t: NaN, n: A.n, ic: this.akisIc.n ? this.akisIc.ham / this.akisIc.n : NaN };
    var m = A.top / n, v = A.top2 / n - m * m;
    return { ort: A.ham / A.n, t: v > 0 ? m / Math.sqrt(v) * Math.sqrt(n) : NaN, n: A.n, ic: this.akisIc.n ? this.akisIc.ham / this.akisIc.n : NaN };
  };
