  /* =========================== YAPI MERDİVENİ: eşiksiz, ölçeksiz piyasa yapısı =========================== */
  // Saf hesap: DOM, ağ, ATR, yüzde, mum sayısı YOK. Yalnız fiyatların SIRASI kullanılır; fiyatlar hangi artan dönüşümden
  // geçirilirse geçirilsin (×2, +1000, log) birebir aynı yapı çıkar. Yalnız kapanmış mum, geleceğe bakmaz, geçmişi değiştirmez.
  //
  // Mumun içindeki yol: yükselen mum A → D → T → K (önce dip), düşen mum A → T → D → K (önce tepe); doji'de açılışa yakın uç önce.
  // Bütün tepe ve dipler FİTİLDİR.
  //
  // 0. basamak (tek mum salınımı): her mum bir öncekiyle karşılaştırılır. Önceki mumun tepesini aşan mum yükselişi, dibini
  //   kıran mum düşüşü sürdürür; yön dönünce biten bacağın en uç fitili 0. basamak ucu olur. (Klasik Gann içteki mumu atlar;
  //   o zaman tek büyük mum sonraki saatlerin küçük yapısını yutuyordu: 5 dk BTC'de 24 mum hiç uç çıkmadı. Burada atlanmaz.)
  // n. basamağın yapısı (n. uçlar üzerinde):
  //   yükselişte: son kırılımdan sonra oluşan en yüksek tepe aşılırsa BOS; korunan dip = kırılan tepeden kırılıma kadarki
  //               en düşük fitil (kırılımı yapan hareketin kökü). Korunan dip kırılırsa CHoCH: yapı döner.
  //   düşüşte tersi. Yön yokken son ucun ilk kırılımı yönü başlatır.
  //   SMC kuralı (kapanış kipi, Followoney varsayılanı): kırılım için KAPANIŞ seviyenin ötesinde olmalı; fitil geçip kapanış
  //   dönerse SÜPÜRME (likidite alımı) olur, yapı değişmez. Fitil kipinde her fitil geçişi kırılımdır (en erken, süpürme yok).
  // (n+1). basamağın uçları: n. basamaktaki her CHoCH, biten bacağın en uç fitilini (n+1). uç yapar; CHoCH'tan sonra korunan
  //   seviye bu uçtur. Büyük yapı küçük yapının yön değiştirdiği yerlerden kendiliğinden doğar (fraktal merdiven): eşik yok.
  function Merdiven(o) {
    this.o = { kirilim: 'fitil', azami: 6, choch: 'guclu' };
    if (o) for (var k in o) if (o[k] !== undefined) this.o[k] = o[k];
    this.N = 0; this.T = []; this.O = []; this.H = []; this.L = []; this.C = []; this.D = []; // D: mum içinde dip tepeden önce mi
    this.g = { yon: 0, rH: NaN, rL: NaN, hi: 0, lo: 0 };
    this.b = [];
    for (var n = 0; n < this.o.azami; n++) this.b.push({ n: n, uclar: [], kirilimlar: [], supurmeler: [], sSay: 0, trend: 0, korunan: null, sonKir: -1, yay: null, bas: -1, yon: 0, sonH: null, sonL: null, uSay: 0, kSay: 0 });
  }
  /** [a, i) aralığının en uç fitili; dahil ise i. mumun o yandaki fitili de (mum içinde o uç daha önce görüldüyse).
   *  kural: a bir ucun mumuysa, a'nın öbür fitili yalnız o mumda uçtan SONRA oluştuysa sayılır (mum içi sıra). */
  Merdiven.prototype.uc = function (a, i, yuksek, dahil, kural) {
    var A = yuksek ? this.H : this.L, j = -1, son = dahil ? i : i - 1;
    for (var k = Math.max(0, a); k <= son; k++) { if (kural && k === a && (yuksek ? !this.D[a] : this.D[a])) continue; if (j < 0 || (yuksek ? A[k] > A[j] : A[k] < A[j])) j = k; }
    return j < 0 ? null : { p: A[j], i: j };
  };
  /** yeni bacağın şimdiye kadarki ucu: a mumundaki uçtan (dip ya da tepe) bu dokunuşa kadar, mum içindeki sırayla görülen
   *  en uç fitil. a mumunun öbür fitili ancak o mumda uçtan SONRA oluştuysa sayılır; i (şimdiki dokunuş) her zaman sayılır. */
  Merdiven.prototype.bacakUcu = function (a, i, yuksek) {
    var A = yuksek ? this.H : this.L, j = i;
    for (var k = a; k < i; k++) { if (k === a && (yuksek ? !this.D[a] : this.D[a])) continue; if (yuksek ? A[k] > A[j] : A[k] < A[j]) j = k; }
    return j;
  };
  /** 0. basamak: d = +1 tepe dokunuşu, -1 dip dokunuşu (önceki dış mumun aralığını aşıyorsa) */
  Merdiven.prototype.salinim = function (i, d, cikti) {
    var g = this.g;
    if (d > 0) {
      if (!(this.H[i] > g.rH)) return;
      if (g.yon > 0) { if (this.H[i] > this.H[g.hi]) g.hi = i; return; }
      if (g.yon < 0) cikti.push({ tur: -1, p: this.L[g.lo], i: g.lo, onay: i, n: 0 });
      g.hi = g.yon < 0 ? this.bacakUcu(g.lo, i, true) : i; g.yon = 1;
    } else {
      if (!(this.L[i] < g.rL)) return;
      if (g.yon < 0) { if (this.L[i] < this.L[g.lo]) g.lo = i; return; }
      if (g.yon > 0) cikti.push({ tur: 1, p: this.H[g.hi], i: g.hi, onay: i, n: 0 });
      g.lo = g.yon > 0 ? this.bacakUcu(g.hi, i, false) : i; g.yon = -1;
    }
  };
  Merdiven.prototype.ucEkle = function (B, u) {
    var once = u.tur > 0 ? B.sonH : B.sonL;
    u.ad = once ? (u.tur > 0 ? (u.p > once.p ? 'HH' : 'LH') : (u.p < once.p ? 'LL' : 'HL')) : (u.tur > 0 ? 'H' : 'L');
    u.kirik = false; u.no = B.uSay++;
    B.uclar.push(u); if (u.tur > 0) B.sonH = u; else B.sonL = u;
    if (B.bas < 0) B.bas = u.i;
    B.yon = -u.tur;
    if (B.uclar.length > 12000) B.uclar.splice(0, 2000); // 1 yıllık geçmişte eski yapı da çizilebilsin
  };
  /** yöndeki BOS seviyesi: son kırılımdan sonra oluşmuş, kırılmamış, en uç kesin uç */
  Merdiven.prototype.bosSeviye = function (B, d, i) {
    var en = null;
    for (var k = B.uclar.length - 1; k >= 0; k--) {
      var u = B.uclar[k]; if (u.i < B.sonKir) break;
      if (u.tur !== d || u.kirik || u.onay >= i) continue;
      if (!en || (d > 0 ? u.p > en.p : u.p < en.p)) en = u;
    }
    return en;
  };
  /** d yönünde x fiyatının geçtiği yapı seviyesi: {hedef, choch, ilk}; geçmiyorsa null (yan etkisiz) */
  Merdiven.prototype.hedefBul = function (B, i, d, x) {
    var hedef = null, choch = false, ilk = B.trend === 0;
    if (ilk) { var s = d > 0 ? B.sonH : B.sonL; if (s && !s.kirik && s.onay < i && (d > 0 ? x > s.p : x < s.p)) hedef = s; }
    else if (B.trend === d) { hedef = this.bosSeviye(B, d, i); if (hedef && !(d > 0 ? x > hedef.p : x < hedef.p)) hedef = null; }
    else {
      var kor = B.korunan;
      if (this.o.choch === 'son') { var z = d > 0 ? B.sonH : B.sonL; if (z && !z.kirik && z.onay < i && (!kor || (d > 0 ? z.p < kor.p : z.p > kor.p))) kor = z; } // Dow: en son ters uç (korunandan yakınsa)
      if (kor && (d > 0 ? x > kor.p : x < kor.p)) { hedef = kor; choch = true; }
    }
    return hedef ? { hedef: hedef, choch: choch, ilk: ilk } : null;
  };
  /** SÜPÜRME (yalnız kapanış kipinde): fitil seviyeyi geçti, kapanış geçmedi. Kırılım değildir, likidite alımıdır; yapı ve
   *  seviye değişmez. (Süpürmede seviyeyi fitil ucuna taşımak seviyeyi fiyata kovalatıyor, trendlerde CHoCH'u kaçırıyordu.) */
  Merdiven.prototype.supur = function (B, i, d) {
    var x = d > 0 ? this.H[i] : this.L[i], c = this.C[i], h = this.hedefBul(B, i, d, x);
    if (!h || h.hedef.supuruldu || (d > 0 ? c > h.hedef.p : c < h.hedef.p)) return null; // aynı seviye bir kez işaretlenir
    var e = { n: B.n, yon: d, tip: 'supurme', choch: h.choch, sev: h.hedef.p, sevI: h.hedef.i, i: i, uc: x, no: B.sSay++ };
    h.hedef.supuruldu = true; // seviye YERİNDE kalır: sonra kapanış geçerse kırılımdır (SMC)
    B.supurmeler.push(e); if (B.supurmeler.length > 12000) B.supurmeler.splice(0, 2000);
    return e;
  };
  /** n. basamakta bir dokunuş: d yönünde x fiyatı (fitil ya da kapanış). (n+1). uç doğarsa döndürür */
  Merdiven.prototype.dokun = function (B, i, d, x, dahil) {
    var hb = this.hedefBul(B, i, d, x); if (!hb) return null;
    var hedef = hb.hedef, choch = hb.choch, ilk = hb.ilk;
    if (!hedef) return null;
    var yay = null;
    if (choch || ilk) {
      // biten bacağın en uç fitili bir üst basamağın ucu olur (yön yokken: başlangıç ucu)
      var e = this.uc(choch && B.yay ? B.yay.i : 0, i, d < 0, dahil, !!(choch && B.yay)); // ilk yön: verinin başından beri en uç fitil
      if (e) { yay = { tur: -d, p: e.p, i: e.i, onay: i, n: B.n + 1 }; B.yay = yay; }
    }
    if (choch) B.korunan = yay ? { p: yay.p, i: yay.i, tur: -d } : B.korunan;
    else { var r = this.uc(hedef.i, i, d < 0, dahil, true); B.korunan = r ? { p: r.p, i: r.i, tur: -d } : null; }
    var kay = { n: B.n, yon: d, choch: choch, ilk: ilk, sev: hedef.p, sevI: hedef.i, i: i, kapanis: d > 0 ? this.C[i] > hedef.p : this.C[i] < hedef.p, no: B.kSay++ };
    B.trend = d; B.sonKir = i; B.kirilimlar.push(kay);
    if (B.kirilimlar.length > 12000) B.kirilimlar.splice(0, 2000);
    for (var k = B.uclar.length - 1; k >= 0 && k >= B.uclar.length - 80; k--) { var u = B.uclar[k]; if (u.tur === d && !u.kirik && (d > 0 ? u.p < x : u.p > x)) u.kirik = true; }
    return yay;
  };
  /** kapanmış mum {t, o, h, l, c}. Bu mumda doğan uçları ve kırılımları basamak basamak döndürür */
  Merdiven.prototype.ekle = function (b) {
    var i = this.N++, g = this.g;
    this.T[i] = b.t; this.O[i] = b.o; this.H[i] = b.h; this.L[i] = b.l; this.C[i] = b.c;
    var dipOnce = b.c > b.o ? true : b.c < b.o ? false : (b.o - b.l) <= (b.h - b.o), yol = dipOnce ? [-1, 1] : [1, -1];
    this.D[i] = dipOnce;
    var gelen = [], olay = { uclar: [], kirilimlar: [], supurmeler: [] };
    if (i === 0) { g.rH = b.h; g.rL = b.l; g.hi = g.lo = 0; return olay; }
    this.salinim(i, yol[0], gelen); this.salinim(i, yol[1], gelen); g.rH = b.h; g.rL = b.l; // her mum bir öncekiyle: içteki mum da yeni ölçüttür
    var kap = this.o.kirilim === 'kapanis';
    for (var n = 0; n < this.b.length; n++) {
      var B = this.b[n], yeni = [];
      for (var q = 0; q < gelen.length; q++) { this.ucEkle(B, gelen[q]); olay.uclar.push(gelen[q]); }
      var kirSay = B.kirilimlar.length;
      if (kap) {
        var s1 = this.supur(B, i, 1), s2 = this.supur(B, i, -1); if (s1) olay.supurmeler.push(s1); if (s2) olay.supurmeler.push(s2);
        var y0 = this.dokun(B, i, 1, b.c, true) || this.dokun(B, i, -1, b.c, true); if (y0) yeni.push(y0);
      }
      else for (q = 0; q < 2; q++) {
        var d = yol[q], y = this.dokun(B, i, d, d > 0 ? b.h : b.l, q === 1); // ikinci dokunuşta mumun öbür ucu görülmüştür
        if (y) yeni.push(y);
      }
      for (q = kirSay; q < B.kirilimlar.length; q++) olay.kirilimlar.push(B.kirilimlar[q]);
      gelen = yeni;
    }
    return olay;
  };
  /** n. basamağın canlı seviyeleri: yön yönünde BOS seviyesi (devam), tersinde CHoCH seviyesi (bozulma) */
  Merdiven.prototype.seviyeler = function (n) {
    var B = this.b[n], d = B.trend, f = function (u) { return u ? { p: u.p, i: u.i } : null; };
    if (!d) return { ust: B.sonH && !B.sonH.kirik ? f(B.sonH) : null, alt: B.sonL && !B.sonL.kirik ? f(B.sonL) : null, yapi: 0 };
    var kor = B.korunan, z = d > 0 ? B.sonL : B.sonH;
    if (this.o.choch === 'son' && z && !z.kirik && (!kor || (d > 0 ? z.p > kor.p : z.p < kor.p))) kor = z;
    var dv = f(this.bosSeviye(B, d, this.N)), bz = f(kor);
    return d > 0 ? { ust: dv, alt: bz, yapi: d } : { ust: bz, alt: dv, yapi: d };
  };
  /** basamak özeti: uç sayısı, ortanca bacak boyu (mum) ve ortanca onay gecikmesi (mum), son "son" mum içinde */
  Merdiven.prototype.ozet = function (son) {
    var bas = son ? this.N - son : 0, t = this;
    var orta = function (l) { if (!l.length) return NaN; l.sort(function (a, b) { return a - b; }); return l[Math.floor(l.length / 2)]; };
    return this.b.map(function (B) {
      var u = B.uclar.filter(function (x) { return x.i >= bas; }), bacak = [], gec = [];
      for (var k = 1; k < u.length; k++) bacak.push(u[k].i - u[k - 1].i);
      u.forEach(function (x) { gec.push(x.onay - x.i); });
      return { n: B.n, uc: u.length, bacak: orta(bacak), gecikme: orta(gec), kirilim: B.kirilimlar.filter(function (k) { return k.i >= bas; }).length, trend: B.trend, N: t.N };
    });
  };
