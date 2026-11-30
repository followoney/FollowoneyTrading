  /* =========================== İZ SÜREN STOP (MOST) — ÇEKİRDEK =========================== */
  // Kaynak fikir: uufuk'un MOST ve ATR iz süren stop formülleri. Saf hesap, yalnız KAPANMIŞ mum, geleceğe bakmaz.
  //  Stop: üstel ortalamanın k × ATR(100) uzağında; yalnız kâr yönünde ilerler. Ortalama stopu geçince yön döner.
  //  Giriş onayı: yön dönüşü tek başına yetmez; fiyat Followoney aralığının dışına AYNI yönde çıkınca takip başlar, stop kırılınca biter.
  //  (Ön kayıtlı sınav, stop seçiminde bakılmamış 11 coin serisi 1s, ücret sonrası: +1,02 ATR/işlem t=3,2 6/6 coin ve +2,98 ATR t=4,5 5/5;
  //   düz MOST'un yarısından az işlem. 15 dakikada etki küçük. Kazanan işlem %38–45; kazanç birkaç uzun hareketten gelir.)
  var IZ_VARS = { tur: 'atr', k: 5, yuzde: 2, n: 3, onay: 'itki', ana: 5, maliyet: 10 };
  function IzStop(ayar) {
    var S = this.S = {}; for (var q in IZ_VARS) S[q] = ayar && ayar[q] !== undefined ? ayar[q] : IZ_VARS[q];
    this.fy = new Followoney({ ana: S.ana, ic: Math.max(1, S.ana * 0.4) });
    this.N = 0; this.C = []; this.stop = []; this.yon = []; this.tak = []; // her mumun kapanışındaki stop, yön, takip (+1 / −1 / 0)
    this.e = NaN; this.d = 1; this.s = NaN; this.p = 0; this.b1 = this.b2 = this.p1 = this.p2 = NaN;
    this.acik = null; this.islemler = []; this.donusler = []; this.olaylar = [];
    this.k = { n: 0, kaz: 0, t: 0, t2: 0, bp: 0 };
  }
  IzStop.prototype.olay = function (tip, i, ek) { var o = { tip: tip, i: i }; for (var q in ek) o[q] = ek[q]; this.olaylar.push(o); if (this.olaylar.length > 60) this.olaylar.shift(); };
  IzStop.prototype.ekle = function (b) {
    var i = this.N, S = this.S, c = b.c, d0 = this.d;
    this.fy.ekle(b); this.C[i] = c; this.N++;
    var once = this.e, k = 2 / (S.n + 1);
    this.e = i && S.n > 1 ? c * k + this.e * (1 - k) : c;
    var m = this.e;
    if (S.tur === 'yuzde') { // uufuk MOST birebir: iki ayrı kilitli çizgi
      var a2 = m * (1 - S.yuzde / 100), a3 = m * (1 + S.yuzde / 100);
      if (!i) { this.b1 = a2; this.b2 = a3; this.p1 = this.p2 = NaN; }
      else {
        if (m > this.b2 && once <= this.p2) this.d = 1;
        if (m < this.b1 && once >= this.p1) this.d = -1;
        this.p1 = this.b1; this.p2 = this.b2;
        this.b1 = m < this.p1 ? a2 : a2 > this.p1 ? a2 : this.p1;
        this.b2 = m > this.p2 ? a3 : a3 < this.p2 ? a3 : this.p2;
      }
      this.s = this.d > 0 ? this.b1 : this.b2;
    } else { // ATR genişliği: her grafikte aynı anlam
      var g = S.k * this.fy.a * c;
      if (this.d > 0) { this.s = this.s > 0 ? Math.max(this.s, m - g) : m - g; if (m < this.s) { this.d = -1; this.s = m + g; } }
      else { this.s = Math.min(this.s, m + g); if (m > this.s) { this.d = 1; this.s = m - g; } }
    }
    this.stop[i] = this.s; this.yon[i] = this.d;
    if (this.d !== d0) { this.donusler.push({ i: i, yon: this.d }); if (this.donusler.length > 120) this.donusler.shift(); this.olay('donus', i, { yon: this.d }); }
    // takip: stop yönü dönünce biter; onay varsa başlar
    if (this.p && this.d !== this.p) this.kapat(i, c);
    var onay = S.onay === 'duz' ? this.d : this.fy.durum === this.d ? this.d : 0;
    if (!this.p && onay && i >= this.fy.S.bas) { this.p = this.d; this.acik = { yon: this.d, gi: i, gp: c, atr: this.fy.a, stop: this.s }; this.olay('gir', i, { yon: this.d, p: c, stop: this.s }); }
    this.tak[i] = this.p;
  };
  IzStop.prototype.kapat = function (i, c) {
    var a = this.acik, brut = Math.log(c / a.gp) * a.yon, net = (brut - this.S.maliyet / 1e4) / a.atr, bp = (c / a.gp - 1) * a.yon * 1e4 - this.S.maliyet, K = this.k;
    K.n++; K.t += net; K.t2 += net * net; K.bp += bp; if (net > 0) K.kaz++;
    this.islemler.push({ yon: a.yon, gi: a.gi, gp: a.gp, ci: i, cp: c, net: net, bp: bp }); if (this.islemler.length > 120) this.islemler.shift();
    this.olay('cik', i, { yon: a.yon, p: c, gp: a.gp, bp: bp, net: net });
    this.p = 0; this.acik = null;
  };
  /** bu grafikteki karne: işlem sayısı, kazanan payı, ortalama net (ATR ve bp), t değeri */
  IzStop.prototype.karne = function () { var K = this.k, m = K.t / K.n, v = K.t2 / K.n - m * m; return { n: K.n, kaz: K.n ? K.kaz / K.n : NaN, net: m, bp: K.bp / K.n, t: K.n > 1 && v > 0 ? m / Math.sqrt(v) * Math.sqrt(K.n) : NaN }; };
