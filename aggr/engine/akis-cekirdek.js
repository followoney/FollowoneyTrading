  /* =========================== AKIŞ ÇEKİRDEĞİ: order flow primitifleri (saf hesap; ağ ve ekran yok) =========================== */
  // Hepsi O(1) güncellenir ve birleştirilebilir (monoid: boş öğe + birleşme). Kademe profili (engine/kademe.js) bunlarla kurulur;
  // testler/akis.test.mjs her birini bağımsız, basit hesapla karşılaştırır.

  /** Neumaier toplayıcısı: büyük birikime küçük işlemler eklenirken kayan nokta kaybı olmaz (CVD, hacim). */
  function AkTop() { this.s = 0; this.c = 0; }
  AkTop.prototype.ekle = function (x) { var t = this.s + x; this.c += Math.abs(this.s) >= Math.abs(x) ? (this.s - t) + x : (x - t) + this.s; this.s = t; return this; };
  AkTop.prototype.deger = function () { return this.s + this.c; };
  AkTop.prototype.birlestir = function (o) { return this.ekle(o.s).ekle(o.c); };

  /** Zaman sabitli üstel ortalama: düzensiz aralıklı örneklerde α = 1 − e^(−Δt/τ); τ sürede değişimin %63'ü yansır. */
  function AkUstel(tau) { this.tau = tau; this.v = NaN; this.t = 0; }
  AkUstel.prototype.ekle = function (x, t) {
    if (!isFinite(this.v)) { this.v = x; this.t = t; return x; }
    var a = this.tau > 0 ? 1 - Math.exp(-Math.max(0, t - this.t) / this.tau) : 1;
    this.v += a * (x - this.v); this.t = t; return this.v;
  };

  /** Welford akan ortalama / sapma; Chan formülüyle iki özet birleşir. z(x): x kaç sapma uzakta. */
  function AkOrt() { this.n = 0; this.m = 0; this.M2 = 0; }
  AkOrt.prototype.ekle = function (x) { this.n++; var d = x - this.m; this.m += d / this.n; this.M2 += d * (x - this.m); return this; };
  AkOrt.prototype.sapma = function () { return this.n > 1 ? Math.sqrt(this.M2 / (this.n - 1)) : 0; };
  AkOrt.prototype.z = function (x) { var s = this.sapma(); return s > 0 ? (x - this.m) / s : 0; };
  AkOrt.prototype.birlestir = function (o) {
    if (!o.n) return this; if (!this.n) { this.n = o.n; this.m = o.m; this.M2 = o.M2; return this; }
    var n = this.n + o.n, d = o.m - this.m; this.M2 += o.M2 + d * d * this.n * o.n / n; this.m += d * o.n / n; this.n = n; return this;
  };

  /** Zaman penceresi toplamı: son "ms" içindeki değerler; ekleme ve okuma O(1) amortize (akış hızı, son N saniyenin hacmi). */
  function AkPencere(ms) { this.ms = ms; this.t = []; this.x = []; this.b = 0; this.top = new AkTop(); }
  AkPencere.prototype.ekle = function (x, t) { this.t.push(t); this.x.push(x); this.top.ekle(x); this.temizle(t); return this; };
  AkPencere.prototype.temizle = function (t) {
    while (this.b < this.t.length && this.t[this.b] <= t - this.ms) { this.top.ekle(-this.x[this.b]); this.b++; }
    if (this.b > 1024 && this.b * 2 > this.t.length) { this.t = this.t.slice(this.b); this.x = this.x.slice(this.b); this.b = 0; }
  };
  AkPencere.prototype.toplam = function (t) { if (t !== undefined) this.temizle(t); return this.b >= this.t.length ? 0 : this.top.deger(); };

  /** Sönümlü ayak izi (hacim profili): her işlem fiyat kovasına alış / satış USD olarak; yarı ömür H ms ile söner.
   *  Kova mutlak indeksle adlanır (floor(fiyat / adım)): iki ayak izi kova kova toplanabilir. Sönüm tembel: yalnız dokunulan kova güncellenir. */
  function AkAyak(adim, yariOmur) { this.adim = adim; this.lam = Math.LN2 / yariOmur; this.k = new Map(); }
  AkAyak.prototype.ekle = function (p, usdv, yon, t) {
    var i = Math.floor(p / this.adim + 1e-9), r = this.k.get(i);
    if (!r) { r = { al: 0, sat: 0, t: t }; this.k.set(i, r); } else this.son(r, t);
    if (yon > 0) r.al += usdv; else r.sat += usdv; return this;
  };
  AkAyak.prototype.son = function (r, t) { if (t > r.t) { var f = Math.exp(-this.lam * (t - r.t)); r.al *= f; r.sat *= f; r.t = t; } };
  /** [lo, hi) fiyat aralığının t anındaki sönümlü alış / satış toplamı */
  AkAyak.prototype.aralik = function (lo, hi, t) {
    var a = Math.floor(lo / this.adim + 1e-9), b = Math.ceil(hi / this.adim - 1e-9), al = 0, sat = 0;
    if (b - a > this.k.size) { var s = this; this.k.forEach(function (r, i) { if (i >= a && i < b) { s.son(r, t); al += r.al; sat += r.sat; } }); }
    else for (var i = a; i < b; i++) { var r = this.k.get(i); if (r) { this.son(r, t); al += r.al; sat += r.sat; } }
    return { al: al, sat: sat };
  };
  /** önemsizleşen kovaları at (toplam etkinin binde birinden küçük) */
  AkAyak.prototype.buda = function (t, esik) { var s = this; this.k.forEach(function (r, i) { s.son(r, t); if (r.al + r.sat < esik) s.k.delete(i); }); };

  /** Kademe izi: her kovanın ekranda gösterilen değeri (üstel yumuşatma), yavaş tabanı (60 sn) ve yaşı (kesintisiz durma süresi).
   *  Yaş, kademe kendi 60 sn tabanının %40'ının altına düşünce sıfırlanır: uzun duran = gerçek duvar, yeni beliren = sahte olabilir. */
  function AkKademe(tabanMs) { this.taban = tabanMs || 60000; this.k = new Map(); }
  AkKademe.prototype.yaz = function (anahtar, v, t) {
    var r = this.k.get(anahtar);
    if (!r) { if (!(v > 0)) return null; r = { v: v, ham: v, yavas: v, ilk: t, t: t }; this.k.set(anahtar, r); return r; }
    r.yavas += (1 - Math.exp(-Math.max(0, t - r.t) / this.taban)) * (v - r.yavas);
    if (v < 0.4 * r.yavas || !(v > 0)) r.ilk = t;
    r.ham = v; r.t = t; return r;
  };
  /** ekran karesi: gösterilen değer gerçeğe τ ms'de yaklaşır; hâlâ yaklaşıyorsa true */
  AkKademe.prototype.kay = function (r, dt, tau) { var a = tau > 0 ? 1 - Math.exp(-dt / tau) : 1; r.v += a * (r.ham - r.v); if (Math.abs(r.ham - r.v) <= 0.03 * r.ham + 1) { r.v = r.ham; return false; } return true; }; // %3'e gelince yerine oturur: çizim durur

  /** Emilim oranı: kademeye çarpan agresif hacim ÷ kademenin erimesi. Hacim büyük, kademe erimiyorsa (oran ≥ 3) pasif taraf emiyor. */
  function akEmilim(vurulan, taban, simdiki) { var erime = Math.max(0, taban - simdiki); return vurulan / Math.max(erime, 0.05 * taban, 1); }

  /** yüzdelik (küçük diziler için; kopyalayıp sıralar) */
  function akYuzdelik(l, q) { if (!l.length) return 0; var s = Array.prototype.slice.call(l).sort(function (a, b) { return a - b; }); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
