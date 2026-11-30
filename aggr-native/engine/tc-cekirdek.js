  /* =========================== FOLLOWONEY TREND ÇİZGİLERİ — ÇEKİRDEK =========================== */
  // Kendi motorumuz (başka bir göstergenin kodu kullanılmadı). Saf hesap: DOM ve ağ yok, yalnız KAPANMIŞ mum, geleceğe bakmaz.
  // Geometri: her fitil ucu düzlemde bir noktadır (mum sırası, fiyat). Hiçbir fitilin delmediği ve iki uca değen doğru, bu
  //  noktaların üstüne gerilmiş lastik bandın (dışbükey zarf) düz bir parçasıdır; dürüst trend çizgisi yalnız budur.
  //  Çizgi, pencerenin en büyük tepesinden (dibinden) banda çizilen TEĞETTİR: tepeden sonraki fitillere göre en yatık eğim.
  //  Teğet kurulunca kilitlenir, bir daha oynamaz. Kırılım = KAPANIŞIN çizginin ötesine pay kadar geçmesi; o anda teğet döner,
  //  aynı tepeden daha yatık yeni teğet aranır (yelpaze ilkesi).
  //  İki ölçek: ana pencere W ve kısa pencere W/4. "Düşeni Kıranlar" şartları: iki uç arası ≥ W/20 mum, başlangıç ≥ W/4 mum önce.
  //  Dokunuş: fitilin çizgiye pay kadar yaklaştığı AYRI salınımlar (arada fiyat çizgiden ayril × ATR uzaklaşmış olmalı).
  var TC_VARS = { pencere: 200, kisa: true, tol: 0.15, minDok: 3, ayril: 0.5, aralik: 3, uzak: 12, onay: 3 };
  function TcCizgi(ayar) {
    var S = this.S = {}; for (var k in TC_VARS) S[k] = ayar && ayar[k] !== undefined ? ayar[k] : TC_VARS[k];
    S.pencere = Math.max(40, Math.round(+S.pencere) || 200);
    this.N = 0; this.T = []; this.H = []; this.L = []; this.C = []; this.A = []; this.atr = NaN;
    this.olcekler = [{ ad: 'ana', W: S.pencere }]; if (S.kisa) this.olcekler.push({ ad: 'kisa', W: Math.max(30, Math.round(S.pencere / 4)) });
    this.aktif = {}; this.kas = {}; this.bitti = {}; this.kiriklar = []; this.olaylar = []; this.tum = {}; this.hN = -1; this.son = null;
  }
  /** çizginin i. mumdaki fiyatı (i gelecekte de olabilir) */
  function tcFiyat(z, i) { return z.a.p + z.m * (i - z.a.i); }
  TcCizgi.prototype.ekle = function (b) {
    var i = this.N, pc = i ? this.C[i - 1] : b.c, tr = Math.max(b.h, pc) - Math.min(b.l, pc);
    this.T.push(b.t); this.H.push(b.h); this.L.push(b.l); this.C.push(b.c);
    this.atr = i < 100 ? (i ? (this.atr * i + tr) / (i + 1) : tr) : this.atr + (tr - this.atr) * 2 / 101; // ATR: ilk 100 mum ortalama, sonra EMA 100
    this.A.push(Math.max(this.atr, Math.abs(b.c) * 1e-5)); this.N++;
    this.olaylar = []; this.adim();
  };
  /** tur +1: tepelerden üstten çizgi (direnç), −1: diplerden alttan çizgi (destek). o: ölçek {ad, W}. Teğet ya da null */
  TcCizgi.prototype.kur = function (tur, o, n) {
    var S = this.S, P = tur > 0 ? this.H : this.L, W = o.W, bas = Math.max(0, n - W + 1), kk = S.onay;
    var minYas = Math.max(10, Math.round(W / 4)), minLen = Math.max(5, Math.round(W / 20)), j;
    if (n - bas < minYas + kk) return null;
    // önbellek (sonuç baştan aramayla aynı): pencerenin en büyük tepesi (en derin dibi, eşitlikte ilki) ve o tepeden teğet
    var ks = this.kas[tur + ':' + o.ad] || (this.kas[tur + ':' + o.ad] = { a: -1, gor: -1, up: -1, en: -Infinity, b: -1 });
    if (ks.a < bas) { ks.a = bas; for (j = bas + 1; j <= n; j++) if (tur > 0 ? P[j] > P[ks.a] : P[j] < P[ks.a]) ks.a = j; ks.up = ks.a; ks.en = -Infinity; ks.b = -1; }
    else for (j = ks.gor + 1; j <= n; j++) if (tur > 0 ? P[j] > P[ks.a] : P[j] < P[ks.a]) { ks.a = j; ks.up = j; ks.en = -Infinity; ks.b = -1; }
    ks.gor = n;
    var a = ks.a;
    if (n - a < minYas) return null;
    for (j = ks.up + 1; j <= n - kk; j++) { var e = tur * (P[j] - P[a]) / (j - a); if (e >= ks.en) { ks.en = e; ks.b = j; } } // teğet: en yatık eğim; eşitlikte en uzak uç
    if (n - kk > ks.up) ks.up = n - kk;
    var en = ks.en, b = ks.b;
    if (b < 0 || b - a < minLen) return null;
    var z = { tur: tur, a: { i: a, p: P[a] }, b: { i: b, p: P[b] }, m: tur * en, dogum: n, kir: -1, kirP: NaN, kilit: -1, olcek: o.ad, W: W, dok: [], _ayr: true, _sonD: -1e9 };
    z.id = tur + ':' + this.T[a] + ':' + this.T[b];
    if (this.bitti[z.id]) return null; // kırılan ya da kaldırılan çizgi aynen geri gelmez (doğumu kaymasın)
    for (var k in this.aktif) if (this.aktif[k].id === z.id) return null; // öbür ölçek aynı çizgiyi zaten çiziyor
    for (j = n - kk + 1; j <= n; j++) { var c = tcFiyat(z, j), tl = S.tol * this.A[j]; if (tur > 0 ? this.H[j] > c + tl : this.L[j] < c - tl) return null; } // son mumlar çizgiye yaslanıyor: bekle
    for (j = a; j <= n; j++) this.dokun(z, j);
    return z;
  };
  /** j. mum dokunuş mu: fitil pay kadar yakın ve önceki dokunuştan sonra fiyat çizgiden ayrılmış */
  TcCizgi.prototype.dokun = function (z, j) {
    var S = this.S, c = tcFiyat(z, j), tl = S.tol * this.A[j], u = z.tur > 0 ? this.H[j] : this.L[j];
    if (z.tur > 0 ? u >= c - tl : u <= c + tl) { if (z._ayr && j - z._sonD >= S.aralik) { z.dok.push(j); z._sonD = j; z._ayr = false; if (z.kilit < 0 && z.dok.length >= S.minDok) z.kilit = j; } else if (j === z.b.i && z.dok.length) { if (z.dok.length === 1 && z.dok[0] === z.a.i) z.dok.push(j); else z.dok[z.dok.length - 1] = j; z._sonD = j; z._ayr = false; } } // iki uç her zaman dokunuştur
    else if (z.tur > 0 ? u < c - S.ayril * this.A[j] : u > c + S.ayril * this.A[j]) z._ayr = true;
  };
  /** her kapanan mumda: kırılım, dokunuş, emeklilik, yeni teğet */
  TcCizgi.prototype.adim = function () {
    var n = this.N - 1, S = this.S, self = this;
    [1, -1].forEach(function (tur) {
      self.olcekler.forEach(function (o) {
        var k = tur + ':' + o.ad, z = self.aktif[k], y;
        if (z) {
          var c = tcFiyat(z, n), tl = S.tol * self.A[n];
          if (tur > 0 ? self.C[n] > c + tl : self.C[n] < c - tl) { // kapanışla kırıldı
            z.kir = n; z.kirP = self.C[n]; self.kiriklar.push(z); self.bitti[z.id] = 1; delete self.aktif[k];
            self.olaylar.push({ tip: 'kirilim', i: n, id: z.id, tur: tur, p: self.C[n], z: z });
            return; // yeni teğet en erken sonraki mumda
          }
          self.dokun(z, n);
          var uz = Math.abs(self.C[n] - c) / self.A[n];
          if (o.ad === 'kisa' && uz > S.uzak / 2) { z.bitis = n; self.bitti[z.id] = 1; delete self.aktif[k]; return; } // kısa vadeli çizgi fiyattan kopunca anlamını yitirir
          if (uz > S.uzak) { y = self.kur(tur, o, n); if (y) { z.bitis = n; self.bitti[z.id] = 1; self.aktif[k] = y; } } // ana çizgi: daha yakın teğet varsa eskisi emekli
          return;
        }
        y = self.kur(tur, o, n); if (y) self.aktif[k] = y;
      });
    });
    if (this.kiriklar.length > 80) this.kiriklar.splice(0, this.kiriklar.length - 80);
  };
  /** görünüm: aktif çizgiler (üstten önce, ana önce) ve kırılanlar (yeniden eskiye). Yalnız yeni mum gelince yeniden kurulur */
  TcCizgi.prototype.hesap = function () {
    if (this.hN === this.N) return this.son;
    var aktif = [], tum = {}, sira = function (z) { return (z.tur > 0 ? 0 : 2) + (z.olcek === 'ana' ? 0 : 1); };
    for (var k in this.aktif) { var z = this.aktif[k]; z.skor = z.dok.length + (z.olcek === 'ana' ? 0.5 : 0); aktif.push(z); }
    aktif.sort(function (x, y) { return sira(x) - sira(y); });
    var kirik = this.kiriklar.slice().reverse();
    kirik.concat(aktif).forEach(function (z) { tum[z.id] = z; });
    this.tum = tum; this.hN = this.N;
    this.son = { N: this.N, aktif: aktif, aday: [], kirik: kirik, sayi: aktif.length };
    return this.son;
  };
  /** görünecekler: her yönde en çok "adet" aktif çizgi, son "gecmis" mumda kırılanlardan her yönde en yenisi */
  function tcSecim(h, adet, gecmis, N) {
    var o = { aktif: [], kirik: [] };
    [1, -1].forEach(function (tur) {
      o.aktif = o.aktif.concat(h.aktif.filter(function (z) { return z.tur === tur; }).slice(0, adet));
      if (gecmis > 0) o.kirik = o.kirik.concat(h.kirik.filter(function (z) { return z.tur === tur && z.kir >= N - gecmis; }).slice(0, 1));
    });
    return o;
  }
