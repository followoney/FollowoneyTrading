// ===================== İLKELLER · hücre v3'ün atomları (saf hesap, DOM yok) =====================
// Her ilkel, yayımlanmış bir matematiksel modelin küçük, sınanmış uygulamasıdır. Testler: testler/ilkeller.test.mjs
//   HawkesIz      kendini uyaran olay yoğunluğu (Bacry, Mastromatteo, Muzy 2015; Large 2007): iki zaman ölçekli üstel iz,
//                 patlama = log(hızlı oran / yavaş oran), endojenlik n̂ = 1 − √(ort/var) (Hardiman, Bercot, Bouchaud 2013)
//   Duzeltme      kinetik düzeltme (Hopfield 1974): likidite N aşamalı doğrulamadan geçer; hızlı iptal edilen (hayalet)
//                 likidite son aşamaya ~ (m/(m+k))^N olasılıkla ulaşır; her aşama enerji harcar
//   FFL           tutarlı ileri beslemeli döngü, VE kapılı (Mangan, Zaslaver, Alon 2003): işarete duyarlı gecikme,
//                 kısa darbeleri süzer, kalıcı sinyali geçirir, kapanışı hemen iletir
//   Anahtar       çift kuyulu iki durumlu bellek (CaMKII anahtarı modeli; Lisman 1985 — biyolojide tartışmalı, burada bellek ilkeli)
//   gk            sıfırıncı derece aşırı duyarlılık (Goldbeter, Koshland 1981): kinaz/fosfataz döngüsünün kararlı durum oranı
//   ikiliSuzgec   iki durumlu saklı Markov zincirinin log-olasılık oranı süzgeci (Deneve 2004/2008; Wald SPRT)
//   Dendrit       iki katmanlı dendritik alt birimler (Poirazi, Brannon, Mel 2003) + dendritik tahmin hatası öğrenmesi
//                 (Urbanczik, Senn 2014)
//   Sinaps        üç etkenli kural + uygunluk izi (Gerstner ve ark. 2018) + etiketleme ve yakalama ile pekiştirme (Clopath 2008)
//   Homeostaz     içsel kazanç (hedef etkinlik) + BCM kayan eşik
//   Sirt          unutmalı sırt regresyonu + organel grubu katkısı (grubu çıkarınca açıklanan varyansın düşüşü)
//   Saglik        sonluluk, kalibrasyon (ECE), Page–Hinkley sapma denetimi
var ILKEL = (function () {
  'use strict';
  function kirp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sig(z) { return 1 / (1 + Math.exp(-kirp(z, -40, 40))); }
  function sonlu(x) { return typeof x === 'number' && isFinite(x); }

  /* ---------- Hawkes izi ---------- */
  function HawkesIz(o) { o = o || {}; return { tf: o.tf || 2, ts: o.ts || 60, hizli: 0, yavas: 0, kova: o.kova || 10, kovaT: 0, kovaN: 0, ort: 0, var: 0, k: 0, ewa: o.ewa || 0.02 }; }
  /** miktar: olayın ağırlığı (BTC), sayi: olay sayısı; dt saniye */
  function hawkesGuncelle(h, miktar, sayi, dt) {
    h.hizli = h.hizli * Math.exp(-dt / h.tf) + miktar; h.yavas = h.yavas * Math.exp(-dt / h.ts) + miktar;
    h.kovaN += sayi; h.kovaT += dt;
    while (h.kovaT >= h.kova) { // kova kapandı: sayımın ortalama ve varyansı (üstel ağırlıklı)
      var x = h.kovaN, a = h.k < 1 / h.ewa ? 1 / (h.k + 1) : h.ewa;
      var d = x - h.ort; h.ort += a * d; h.var = (1 - a) * (h.var + a * d * d); h.k++;
      h.kovaN = 0; h.kovaT -= h.kova;
    }
    return h;
  }
  /** patlama: kısa ölçekli oranın uzun ölçekliye log oranı (0 = olağan, > 0 = kümelenme) */
  function patlama(h) { return Math.log((h.hizli / h.tf + 1e-6) / (h.yavas / h.ts + 1e-6)); }
  /** endojenlik: Poisson'da sayım varyansı = ortalama → 0; Hawkes'te var/ort → 1/(1−n)² (uzun pencere sınırı) */
  function endojenlik(h) { if (h.k < 20 || h.ort <= 0) return null; return kirp(1 - Math.sqrt(h.ort / Math.max(h.var, 1e-12)), 0, 0.99); }

  /* ---------- kinetik düzeltme ---------- */
  function Duzeltme(N, m) { var a = []; for (var i = 0; i <= N; i++) a.push(0); return { N: N, m: m, asama: a, enerji: 0 }; }
  /** ekle: yeni likidite (aşama 0); iptal: en yeni aşamalardan düşer (hızlı geri çekilen yeni emirdir);
   *  dolum: en eski (son aşama) likiditeden düşer (zaman önceliği); ilerleme: her aşamadan 1 − e^{−m·dt} pay bir sonrakine */
  function duzeltmeGuncelle(d, ekle, iptal, dolum, dt) {
    var a = d.asama, i, kalan;
    // sıra: önce iptal ve dolum (adımdan önce var olan emirlere aittir), sonra yeni ekleme
    kalan = Math.max(0, iptal); for (i = 0; i <= d.N && kalan > 0; i++) { var c = Math.min(a[i], kalan); a[i] -= c; kalan -= c; }
    kalan = Math.max(0, dolum); for (i = d.N; i >= 0 && kalan > 0; i--) { var f = Math.min(a[i], kalan); a[i] -= f; kalan -= f; }
    a[0] += Math.max(0, ekle);
    var p = 1 - Math.exp(-d.m * dt);
    for (i = d.N - 1; i >= 0; i--) { var gec = a[i] * p; a[i] -= gec; a[i + 1] += gec; d.enerji += gec; } // her geçiş ATP harcar
    return d;
  }
  function dogrulanmis(d) { return d.asama[d.N]; }
  function toplam(d) { return d.asama.reduce(function (s, x) { return s + x; }, 0); }

  /* ---------- tutarlı ileri beslemeli döngü (C1-FFL, VE kapısı) ---------- */
  function FFL(tauY, K, egim) { return { tauY: tauY, K: K === undefined ? 0.5 : K, egim: egim || 0.05, Y: 0, Z: 0 }; }
  function fflGuncelle(f, X, dt) { f.Y += (1 - Math.exp(-dt / f.tauY)) * (X - f.Y); f.Z = X * sig((f.Y - f.K) / f.egim); return f.Z; }

  /* ---------- iki durumlu anahtar: dz/dt = −k·z(z−a)(z−1) + g·u ---------- */
  function Anahtar(o) { o = o || {}; return { z: 0, k: o.k || 4, a: o.a || 0.5, g: o.g || 1 }; }
  function anahtarGuncelle(s, u, dt) {
    var adim = Math.max(1, Math.ceil(dt / 0.05)), h = dt / adim;
    for (var i = 0; i < adim; i++) s.z = kirp(s.z + h * (-s.k * s.z * (s.z - s.a) * (s.z - 1) + s.g * u), -0.2, 1.2);
    return s.z;
  }

  /* ---------- Goldbeter–Koshland fonksiyonu ---------- */
  /** u: kinaz hızı, v: fosfataz hızı, J, K: Michaelis sabitlerinin toplam substrata oranı. Dönen: değiştirilmiş substrat payı */
  function gk(u, v, J, K) {
    var B = v - u + v * J + u * K, D = B * B - 4 * (v - u) * u * K;
    if (Math.abs(v - u) < 1e-12) return u * K / (u * K + v * J) || 0.5; // sınır durumu
    return 2 * u * K / (B + Math.sqrt(Math.max(0, D)));
  }

  /* ---------- iki durumlu saklı Markov zinciri süzgeci (log-olasılık oranı) ---------- */
  /** L: önceki log-odds; q: adım başına durum değişim olasılığı; llr: bu adımın gözlem log-olabilirlik oranı */
  function ikiliSuzgec(L, q, llr) {
    var e = Math.exp(kirp(L, -40, 40)), Lt = Math.log(((1 - q) * e + q) / (q * e + (1 - q)));
    return kirp(Lt + llr, -40, 40);
  }

  /* ---------- iki katmanlı dendrit ---------- */
  /** dallar: her dal girdi indekslerinin listesi; çıktı soma log-odds katkısı */
  function Dendrit(dallar, tohum) {
    var r = tohum || 1, rnd = function () { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296 - 0.5; };
    return { dallar: dallar, w: dallar.map(function (d) { return d.map(function () { return rnd() * 0.5; }); }), b: dallar.map(function () { return 0; }), v: dallar.map(function () { return rnd() * 0.5; }), c: 0, a: dallar.map(function () { return 0.5; }) };
  }
  function dendritIleri(D, x) {
    var z = D.c;
    for (var k = 0; k < D.dallar.length; k++) {
      var s = D.b[k], d = D.dallar[k];
      for (var j = 0; j < d.length; j++) s += D.w[k][j] * x[d[j]];
      D.a[k] = sig(s); z += D.v[k] * D.a[k];
    }
    return z;
  }
  /** dendritik tahmin hatası öğrenmesi: hata = y − p (soma), dal ağırlıkları yerel türevle (Urbanczik–Senn biçimi) */
  function dendritOgren(D, x, y, p, eta) {
    var h = y - p;
    for (var k = 0; k < D.dallar.length; k++) {
      var g = h * D.v[k] * D.a[k] * (1 - D.a[k]), d = D.dallar[k];
      for (var j = 0; j < d.length; j++) D.w[k][j] = kirp(D.w[k][j] + eta * g * x[d[j]], -8, 8);
      D.b[k] = kirp(D.b[k] + eta * g, -8, 8);
      D.v[k] = kirp(D.v[k] + eta * h * D.a[k], -8, 8);
    }
    D.c = kirp(D.c + eta * h, -8, 8);
  }

  /* ---------- sinaps: üç etkenli kural + etiketleme ve yakalama ---------- */
  function Sinaps(o) { o = o || {}; return { hizli: 0, kalici: 0, iz: 0, etiket: false, tauIz: o.tauIz || 5, tauHizli: o.tauHizli || 120, tauKalici: o.tauKalici || 86400, esikEtiket: o.esikEtiket || 0.3, esikProtein: o.esikProtein || 0.5, kappa: o.kappa || 0.1 }; }
  /** pre·post: Hebbçi eşleşme (uygunluk izini kurar); M: üçüncü etken (ödül/sürpriz); P: protein (genel yenilik/önem) */
  function sinapsGuncelle(s, prePost, M, P, eta, dt) {
    s.iz = s.iz * Math.exp(-dt / s.tauIz) + prePost;
    s.hizli = s.hizli * Math.exp(-dt / s.tauHizli) + eta * s.iz * M;
    s.etiket = Math.abs(s.hizli) > s.esikEtiket;
    if (s.etiket && P > s.esikProtein) { var t = s.kappa * s.hizli * dt; s.kalici += t; s.hizli -= t; } // yakalama: hızlı iz kalıcıya akar
    s.kalici *= Math.exp(-dt / s.tauKalici);
    return s.hizli + s.kalici;
  }

  /* ---------- homeostaz ---------- */
  function Homeostaz(hedef, tau) { return { hedef: hedef, tau: tau || 60, kazanc: 1, ort: hedef, bcm: hedef * hedef }; }
  function homeostazGuncelle(h, etkinlik, dt) {
    var a = 1 - Math.exp(-dt / h.tau);
    h.ort += a * (etkinlik - h.ort); h.bcm += a * (etkinlik * etkinlik - h.bcm);
    h.kazanc = kirp(h.kazanc * Math.exp(a * (h.hedef - h.ort) / Math.max(h.hedef, 1e-6)), 0.01, 100);
    return h.kazanc;
  }

  /* ---------- unutmalı sırt regresyonu + grup katkısı ---------- */
  function Sirt(d, lambda) { var A = []; for (var i = 0; i < d; i++) A.push(new Array(d).fill(0)); return { d: d, lambda: lambda || 10, A: A, b: new Array(d).fill(0), yy: 0, n: 0, beta: new Array(d).fill(0) }; }
  function coz(A, b, lam, idx) {
    var d = idx.length, M = idx.map(function (i) { var s = idx.map(function (j) { return A[i][j]; }); s[idx.indexOf(i)] += lam; s.push(b[i]); return s; });
    for (var c = 0; c < d; c++) for (var r = c + 1; r < d; r++) { var k = M[r][c] / M[c][c]; for (var j = c; j <= d; j++) M[r][j] -= k * M[c][j]; }
    var x = new Array(d);
    for (var i2 = d - 1; i2 >= 0; i2--) { var s2 = M[i2][d]; for (var j2 = i2 + 1; j2 < d; j2++) s2 -= M[i2][j2] * x[j2]; x[i2] = s2 / M[i2][i2]; }
    return x;
  }
  function sirtGuncelle(S, x, y, w, gamma) {
    w = w === undefined ? 1 : w; gamma = gamma === undefined ? 1 : gamma;
    for (var i = 0; i < S.d; i++) { S.b[i] = gamma * S.b[i] + w * x[i] * y; for (var j = 0; j < S.d; j++) S.A[i][j] = gamma * S.A[i][j] + w * x[i] * x[j]; }
    S.yy = gamma * S.yy + w * y * y; S.n = gamma * S.n + w;
    var tum = []; for (var k = 0; k < S.d; k++) tum.push(k);
    S.beta = coz(S.A, S.b, S.lambda, tum);
    return S.beta;
  }
  function sirtTahmin(S, x) { var z = 0; for (var i = 0; i < S.d; i++) z += S.beta[i] * x[i]; return z; }
  /** grupların katkısı: açıklanan kare toplamı (bᵀβ) tüm özelliklerle ve grup çıkarılınca; fark / toplam y² */
  function grupKatkisi(S, gruplar) {
    var tum = []; for (var k = 0; k < S.d; k++) tum.push(k);
    var acik = function (idx) { if (!idx.length) return 0; var beta = coz(S.A, S.b, S.lambda, idx); return idx.reduce(function (s, i, j) { return s + S.b[i] * beta[j]; }, 0); };
    var tam = acik(tum), o = {};
    for (var g in gruplar) { var kalan = tum.filter(function (i) { return gruplar[g].indexOf(i) < 0; }); o[g] = S.yy > 0 ? (tam - acik(kalan)) / S.yy : 0; }
    return o;
  }

  /* ---------- sağlık ---------- */
  function Saglik() { return { sonsuz: 0, kova: new Array(10).fill(0).map(function () { return { n: 0, p: 0, y: 0 }; }), ph: { ort: 0, kare: 0, m: 0, M: 0, k: 0, alarm: false }, alarmSay: 0 }; }
  /** her tahmin sonucu: p tahmin, y 0/1 gerçek, kayip = −log p_y */
  function saglikGuncelle(H, p, y, kayip) {
    if (!sonlu(p) || !sonlu(kayip)) { H.sonsuz++; return H; }
    var b = H.kova[Math.min(9, Math.floor(p * 10))], a = 0.01; b.n = Math.min(1 / a, b.n + 1); var aa = Math.max(a, 1 / b.n);
    b.p += aa * (p - b.p); b.y += aa * (y - b.y);
    // Page–Hinkley: kayıp ortalamasında yukarı yönlü kalıcı kayma. Kayıp kendi standart sapmasıyla ölçeklenir (δ = 0,1σ hoşgörü,
    // λ = 30σ eşik): durgunda yanlış alarm olasılığı ~e^{−2δλ} = e^{−6} yenilenme başına; 1σ kaymayı ~35 adımda yakalar.
    // İlk 100 ölçüm ısınma. (Ölçeksiz sürüm durgun gürültüde yanlış alarm veriyordu; ilkel testinde bulundu.)
    var P = H.ph; P.k++; var w = 1 / Math.min(P.k, 500), d0 = kayip - P.ort;
    P.ort += w * d0; P.kare += w * (d0 * d0 - P.kare);
    var sd = Math.sqrt(Math.max(P.kare, 1e-9)), z = (kayip - P.ort) / sd;
    if (P.k > 100) { P.m += z - 0.1; P.M = Math.min(P.M, P.m); }
    if (P.k > 100 && P.m - P.M > 30) { P.alarm = true; H.alarmSay++; P.m = 0; P.M = 0; } else P.alarm = false;
    return H;
  }
  /** beklenen kalibrasyon hatası: kovaların |ort p − ort y| ağırlıklı ortalaması */
  function ece(H) { var n = 0, s = 0; H.kova.forEach(function (b) { if (b.n > 0) { n += b.n; s += b.n * Math.abs(b.p - b.y); } }); return n ? s / n : null; }

  return { kirp: kirp, sig: sig, sonlu: sonlu, HawkesIz: HawkesIz, hawkesGuncelle: hawkesGuncelle, patlama: patlama, endojenlik: endojenlik,
    Duzeltme: Duzeltme, duzeltmeGuncelle: duzeltmeGuncelle, dogrulanmis: dogrulanmis, toplam: toplam, FFL: FFL, fflGuncelle: fflGuncelle,
    Anahtar: Anahtar, anahtarGuncelle: anahtarGuncelle, gk: gk, ikiliSuzgec: ikiliSuzgec, Dendrit: Dendrit, dendritIleri: dendritIleri, dendritOgren: dendritOgren,
    Sinaps: Sinaps, sinapsGuncelle: sinapsGuncelle, Homeostaz: Homeostaz, homeostazGuncelle: homeostazGuncelle,
    Sirt: Sirt, sirtGuncelle: sirtGuncelle, sirtTahmin: sirtTahmin, grupKatkisi: grupKatkisi, Saglik: Saglik, saglikGuncelle: saglikGuncelle, ece: ece };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = ILKEL;
