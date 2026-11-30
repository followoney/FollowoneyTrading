  /* =========================== OTOTREND PRO — ÇEKİRDEK =========================== */
  // pine/ototrend_pro.pine ile AYNI kurallar (kaynak fikir: uufuk, Matriks "OtoTrend"). Saf hesap: DOM ve ağ yok.
  //  Akıllı: 14 boyu her kapanışta O(1) dener, kanal testini (artık varyans / rastgele yürüyüş) geçen ve son n mumu içinde tutan kanalı
  //          KİLİTLER; kilitten sonra çizgi oynamaz. Olaylar yalnız mum kapanışında üretilir.
  //  Canlı:  her mumda en iyi kanal yeniden çizilir (bakmak için). Özgün: Matriks formülü.
  var OTO_Q = 4;
  var OTO_ZT = [-2.44, -2.307, -2.107, -1.92, -1.793, -1.688, -1.506, -1.346, -1.193, -0.866, -0.354];
  var OTO_PT = [0.01, 0.02, 0.05, 0.10, 0.15, 0.20, 0.30, 0.40, 0.50, 0.70, 0.90];
  var OTO_VARS = { motor: 'akilli', olcek: 'log', lMin: 40, lMax: 400, n: 5, guven: 90, uc: 2.5, dok: 2, buf: 10, tuzak: 5, omur: 1, ozPe: 144, ozN: 5, hiza: true, hayalet: 2 };
  function otoMerdiven(a, b, m) {
    var s = [], oran = Math.pow(b / a, 1 / (m - 1));
    for (var i = 0; i < m; i++) { var L = Math.round(a * Math.pow(oran, i)); if (!s.length || s[s.length - 1] < L) s.push(L); }
    return s;
  }
  function otoMu(L) { return -0.16138 + 6.6804 / L + 29.2655 / (L * L); }
  function otoSd(L) { return 0.56097 - 9.7924 / L + 38.8070 / (L * L); }
  /** "merdivendeki en küçük z" → güven %: rastgele yürüyen fiyatta bu kadar derli toplu kanalın görülmeme payı */
  function otoGuven(z) {
    if (!isFinite(z)) return NaN;
    var n = OTO_ZT.length, p = 0.95;
    if (z <= OTO_ZT[0]) p = Math.max(0.002, 0.01 * Math.exp((z - OTO_ZT[0]) * 5));
    else if (z < OTO_ZT[n - 1]) {
      var i = 1; while (i < n - 1 && OTO_ZT[i] <= z) i++;
      p = OTO_PT[i - 1] + (z - OTO_ZT[i - 1]) / (OTO_ZT[i] - OTO_ZT[i - 1]) * (OTO_PT[i] - OTO_PT[i - 1]);
    }
    return 100 * (1 - p);
  }
  function otoYuzdelik(d, p) { // Pine array.percentile_linear_interpolation
    var s = Float64Array.from(d).sort(), k = p * s.length / 100 - 0.5;
    if (k <= 0) return s[0];
    if (k >= s.length - 1) return s[s.length - 1];
    var i = Math.floor(k);
    return s[i] + (k - i) * (s[i + 1] - s[i]);
  }
  /** Yön mutabakatı: 20–200 mum arası 8 regresyonun işaretli korelasyon ortalaması (−1 … +1); en az 4 boy gerekir */
  var OTO_YON = otoMerdiven(20, 200, 8);
  function otoMutabakat(kapanis) {
    var N = kapanis.length, top = 0, adet = 0;
    OTO_YON.forEach(function (L) {
      if (N - 1 < L) return;
      var y0 = Math.log(kapanis[N - L]), Sy = 0, Sxy = 0, Syy = 0;
      for (var x = 0; x < L; x++) { var y = Math.log(kapanis[N - L + x]) - y0; Sy += y; Sxy += x * y; Syy += y * y; }
      var sst = Syy - Sy * Sy / L, sxx = L * (L * L - 1) / 12, cov = Sxy - (L - 1) / 2 * Sy;
      if (sst > 1e-18) { top += cov / Math.sqrt(sxx * sst); adet++; }
    });
    return adet >= 4 ? top / adet : NaN;
  }
  /** Wilson %95 aralığı */
  function otoWilson(k, n0) {
    var z = 1.96, n = Math.max(n0, 1), p = k / n, pay = p + z * z / (2 * n), yar = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)), bol = 1 + z * z / n;
    return [(pay - yar) / bol, (pay + yar) / bol];
  }

  function OtoTrend(ayar) {
    var S = this.S = {}; for (var k in OTO_VARS) S[k] = ayar && ayar[k] !== undefined ? ayar[k] : OTO_VARS[k];
    this.ozgun = S.motor === 'ozgun'; this.akilli = S.motor === 'akilli'; this.log = S.olcek === 'log' && !this.ozgun;
    this.lad = otoMerdiven(Math.max(5, Math.min(S.lMin, S.lMax - 10)), S.lMax, 14);
    this.N = 0; // kapanmış mum sayısı
    this.H = []; this.L = []; this.C = []; this.yh = []; this.yl = []; this.yc = []; // ham ve dönüştürülmüş fiyat
    this.v = []; this.c1 = []; this.c2 = []; this.c3 = []; this.e1 = []; this.e2 = []; // önek toplamları
    this.tr = []; // her mumun taraması: [z, boy, eğim, son değer, korelasyon]
    this.k = null; this.hayaletler = []; this.isaretler = []; this.yarislar = []; this.olaylar = [];
    this.say = { kanal: 0, kirilim: 0, tuzak: 0, dN: 0, dK: 0, kN: 0, kK: 0 };
  }
  OtoTrend.prototype.f = function (p) { return this.log ? Math.log(Math.max(p, 1e-12)) : p; };
  OtoTrend.prototype.px = function (y) { return this.log ? Math.exp(y) : y; };
  /** i. mumu yazar (canlı mum aynı yere tekrar tekrar yazılabilir; kapanınca üstüne kesin değer yazılır) */
  OtoTrend.prototype.yaz = function (i, b) {
    this.H[i] = b.h; this.L[i] = b.l; this.C[i] = b.c;
    var y = this.f(b.c); this.yh[i] = this.f(b.h); this.yl[i] = this.f(b.l); this.yc[i] = y;
    if (i === 0) this.y00 = y;
    var v = y - this.y00, d = i >= OTO_Q ? v - this.v[i - OTO_Q] : 0, g = i ? i - 1 : -1;
    this.v[i] = v;
    this.c1[i] = (g < 0 ? 0 : this.c1[g]) + v; this.c2[i] = (g < 0 ? 0 : this.c2[g]) + i * v; this.c3[i] = (g < 0 ? 0 : this.c3[g]) + v * v;
    this.e1[i] = (g < 0 ? 0 : this.e1[g]) + d; this.e2[i] = (g < 0 ? 0 : this.e2[g]) + d * d;
  };
  /** bütün boyları önek toplamlarıyla tarar; en küçük z'li kanal */
  OtoTrend.prototype.tara = function (i) {
    var bz = NaN, bL = 0, bb = NaN, ba = NaN, br = NaN;
    for (var q = 0; q < this.lad.length; q++) {
      var L = this.lad[q]; if (i < L + OTO_Q) continue;
      var Sy = this.c1[i] - this.c1[i - L], Sxy = this.c2[i] - this.c2[i - L] - (i - L + 1) * Sy, Syy = this.c3[i] - this.c3[i - L];
      var xm = (L - 1) / 2, sxx = L * (L * L - 1) / 12, b = (Sxy - xm * Sy) / sxx, sst = Syy - Sy * Sy / L, sse = sst - b * b * sxx;
      var m = L - OTO_Q, D1 = (this.e1[i] - this.e1[i - m]) / m, D2 = (this.e2[i] - this.e2[i - m]) / m, s2 = (D2 - D1 * D1) / OTO_Q;
      if (!(s2 > 1e-16) || !(sse > 1e-16)) continue;
      var z = (Math.log(sse / L / (s2 * L / 15)) - otoMu(L)) / otoSd(L);
      if (!(z >= bz)) { bz = z; bL = L; bb = b; ba = this.y00 + Sy / L + b * xm; br = (b > 0 ? 1 : b < 0 ? -1 : 0) * Math.sqrt(Math.max(1 - sse / sst, 0)); }
    }
    return [bz, bL, bb, ba, br];
  };
  /** i. mum için aday: n mum önce biten en iyi kanal */
  OtoTrend.prototype.aday = function (i) {
    var t = this.tr[i - this.S.n]; if (!t || !(t[1] > 0)) return null;
    return { guven: otoGuven(t[0]), boy: t[1], b: t[2], a: t[3], r: t[4] };
  };
  /** seçilen pencerede sınırlar (uç payı düşülmüş fitiller), dokunuşlar; son n mumun sınanması */
  OtoTrend.prototype.kur = function (i, A) {
    var S = this.S, L = A.boy, n = S.n, ru = new Float64Array(L), rd = new Float64Array(L), q, ln;
    for (q = 0; q < L; q++) { var j = i - n - L + 1 + q; ln = A.a + A.b * (j - (i - n)); ru[q] = this.yh[j] - ln; rd[q] = this.yl[j] - ln; }
    var U, D;
    if (S.uc > 0) { U = otoYuzdelik(ru, 100 - S.uc); D = otoYuzdelik(rd, S.uc); }
    else { U = -Infinity; D = Infinity; for (q = 0; q < L; q++) { if (ru[q] > U) U = ru[q]; if (rd[q] < D) D = rd[q]; } }
    var G = U - D, tU = 0, tA = 0, kU = true, kA = true;
    for (q = 0; q < L; q++) {
      if (ru[q] >= U - 0.12 * G) { if (kU) { tU++; kU = false; } } else if (ru[q] < U - 0.40 * G) kU = true;
      if (rd[q] <= D + 0.12 * G) { if (kA) { tA++; kA = false; } } else if (rd[q] > D + 0.40 * G) kA = true;
    }
    var gecti = G > 0;
    for (q = 0; gecti && q < n; q++) { ln = A.a + A.b * (n - q); var yk = this.yc[i - q]; if (yk > ln + U + S.buf / 100 * G || yk < ln + D - S.buf / 100 * G) gecti = false; }
    return { U: U, D: D, tU: tU, tA: tA, gecti: gecti };
  };
  OtoTrend.prototype.kanal = function (i, A, R) {
    return { bas: i - this.S.n - A.boy + 1, son: i - this.S.n, kilit: i, boy: A.boy, a: A.a, b: A.b, u: R.U, d: R.D, guven: A.guven, r: A.r, icU: R.tU, icA: R.tA, disU: 0, disA: 0, kurU: true, kurA: true, kirYon: 0, kirBar: 0 };
  };
  function otoOrta(k, i) { return k.a + k.b * (i - k.son); }
  OtoTrend.prototype.olay = function (tip, i, ek) { var o = { tip: tip, i: i }; for (var k in ek) o[k] = ek[k]; this.olaylar.push(o); if (this.olaylar.length > 60) this.olaylar.shift(); };
  OtoTrend.prototype.birak = function (k, bitis) {
    if (bitis - k.kilit >= 10) { this.hayaletler.push({ k: k, bitis: bitis }); while (this.hayaletler.length > 12) this.hayaletler.shift(); }
    this.k = null;
  };
  OtoTrend.prototype.isaret = function (i, p, tip, ust, k, hedef) { this.isaretler.push({ i: i, p: p, tip: tip, ust: ust, boy: k.boy, guven: k.guven, hedef: hedef }); if (this.isaretler.length > 24) this.isaretler.shift(); };
  /** kapanmış mum */
  OtoTrend.prototype.ekle = function (b) {
    var i = this.N; this.yaz(i, b); this.tr[i] = this.ozgun ? null : this.tara(i); this.N++;
    if (!this.akilli) return;
    var S = this.S, yC = this.yc[i], yH = this.yh[i], yL = this.yl[i], s = this.say, k = this.k, bitti = false;
    // açık yarışlar: olay kapanışından iki yana eşit uzaklık, şans payı tam %50; aynı mumda ikisi de olursa sayılmaz
    for (var q = this.yarislar.length - 1; q >= 0; q--) {
      var w = this.yarislar[q], yuk = yH - w.ref >= w.hedef, asg = w.ref - yL >= w.hedef;
      if (yuk && asg) this.yarislar.splice(q, 1);
      else if (yuk || asg) {
        var kz = (yuk && w.yon > 0) || (asg && w.yon < 0) ? 1 : 0;
        if (w.donus) { s.dN++; s.dK += kz; } else { s.kN++; s.kK += kz; }
        this.yarislar.splice(q, 1);
      } else if (i >= w.bitis) this.yarislar.splice(q, 1);
    }
    if (k) {
      var G = k.u - k.d, u = otoOrta(k, i) + k.u, d = otoOrta(k, i) + k.d, pay = S.buf / 100 * G;
      if (k.kirYon !== 0) {
        var ic = k.kirYon > 0 ? yC < u : yC > d;
        if (ic && i - k.kirBar <= S.tuzak) {
          s.tuzak++; this.isaret(i, k.kirYon > 0 ? b.h : b.l, 'tuzak', k.kirYon > 0, k);
          this.olay('tuzak', i, { yon: k.kirYon, boy: k.boy });
          k.kirYon = 0; k.kurU = false; k.kurA = false;
        } else if (i - k.kirBar >= S.tuzak) { this.birak(k, k.kirBar); bitti = true; }
      } else if (yC > u + pay || yC < d - pay) {
        var yon = yC > u + pay ? 1 : -1, hd = this.px((yon > 0 ? u : d) + yon * G);
        s.kirilim++; k.kirYon = yon; k.kirBar = i;
        this.yarislar.push({ ref: yC, hedef: 0.25 * G, yon: yon, bitis: i + 4 * k.boy, donus: false });
        this.isaret(i, yon > 0 ? b.l : b.h, yon > 0 ? 'yukari' : 'asagi', yon < 0, k, hd);
        this.olay('kirilim', i, { yon: yon, boy: k.boy, guven: k.guven, hedef: hd });
      } else {
        if (yH >= u && k.kurU) { k.disU++; k.kurU = false; this.yarislar.push({ ref: yC, hedef: 0.25 * G, yon: -1, bitis: i + 4 * k.boy, donus: true }); this.olay('dokunus', i, { yon: 1, boy: k.boy }); }
        if (yL <= d && k.kurA) { k.disA++; k.kurA = false; this.yarislar.push({ ref: yC, hedef: 0.25 * G, yon: 1, bitis: i + 4 * k.boy, donus: true }); this.olay('dokunus', i, { yon: -1, boy: k.boy }); }
        if (yC < u - 0.4 * G) k.kurU = true;
        if (yC > d + 0.4 * G) k.kurA = true;
        if (i - k.kilit >= Math.floor(S.omur * k.boy)) { this.birak(k, i); bitti = true; }
      }
    }
    if (!this.k && !bitti) {
      var A = this.aday(i);
      if (A && A.guven >= S.guven) {
        var R = this.kur(i, A);
        if (R.gecti && R.tU >= S.dok && R.tA >= S.dok) { this.k = this.kanal(i, A, R); s.kanal++; this.olay('kilit', i, { boy: A.boy, guven: A.guven, yon: A.b > 0 ? 1 : -1 }); }
      }
    }
  };
  /** canlı (kapanmamış) mum yazılır; durum değişmez. b yoksa son kapanmış mum esas alınır. Ekranda gösterilecek kanal döner. */
  OtoTrend.prototype.gorunum = function (b) {
    var i = this.N;
    if (b) { this.yaz(i, b); this.tr[i] = !this.ozgun && this.S.n === 0 ? this.tara(i) : null; } else i--;
    var o = { i: i, kanal: null, tur: 'yok', gecti: true };
    if (i < 0) return o;
    if (this.ozgun) { var z = this.ozgunKanal(i); if (z) { o.kanal = z; o.tur = 'ozgun'; } return o; }
    if (this.k) { o.kanal = this.k; o.tur = 'kilitli'; return o; }
    var A = this.aday(i);
    if (A) { var R = this.kur(i, A); o.kanal = this.kanal(i, A, R); o.gecti = R.gecti; o.tur = this.akilli ? 'aday' : 'canli'; }
    return o;
  };
  /** uufuk formülü: LinearReg + LinRegSlope, kapanış, asimetrik uç sınırlar */
  OtoTrend.prototype.ozgunKanal = function (i) {
    var P = this.S.ozPe, n = this.S.ozN, C = this.C, sx = 0, sy = 0, sxy = 0, sx2 = 0, q;
    if (!(i > P + 2 * n + 2)) return null;
    for (q = 0; q < P; q++) { var yv = C[i - (n + P - 1 - q)]; sx += q; sy += yv; sxy += q * yv; sx2 += q * q; }
    var eg = (P * sxy - sx * sy) / (P * sx2 - sx * sx), zz = (sy - eg * sx) / P + eg * (P - 1), mU = -1e30, mA = -1e30;
    for (q = this.S.hiza ? n : 0; q <= n + P - 1; q++) {
      var f = this.S.hiza ? C[i - q] - (zz + eg * (n - q)) : C[i - q - n] - (zz + eg * (n - q));
      if (f > mU) mU = f; if (-f > mA) mA = -f;
    }
    return { bas: i - n - P + 1, son: i - n, kilit: i, boy: P, a: zz, b: eg, u: Math.max(mU, 0), d: -Math.max(mA, 0), guven: NaN, r: eg > 0 ? 1 : eg < 0 ? -1 : 0, icU: 0, icA: 0, disU: 0, disA: 0, kirYon: 0, kirBar: 0 };
  };
