  /* =========================== AĞAÇORMAN AL-SAT — ÇEKİRDEK =========================== */
  // Kaynak fikir: uufuk, yüzdeli renko ("fikir bana aittir", 2017). Saf hesap, yalnız KAPANMIŞ mum, geleceğe bakmaz.
  //  Basamak: kapanış son basamaktan bir kutu uzaklaşınca basamak o kapanışa taşınır. Kutu = k × ATR(100), her grafiğe kendisi uyar.
  //  (Özgün renko, basamağı tam kutu kadar kaydırır; o zaman sonuç ilk muma bağlı kalıyor ve sayfa yenilenince sinyallerin %5-10'u
  //   kayıyordu. Basamağı kapanışa taşıyınca farklı başlangıçlar ilk büyük harekette birleşiyor: 3000 mum sonra fark %0.)
  //  Sinyal: basamak yön değiştirir VE fiyat Followoney aralığından aynı yönde çıkmışsa AL / SAT. Basamak ters dönünce biter.
  //  Onaylanmayan dönüşler sinyal sayılmaz (elenen).
  //  (Ön kayıtlı sınav, seçimde bakılmamış 11 coin serisi 1s, 10 bp ücret sonrası: +0,82 ATR/işlem t=2,3 5/6 coin ve +3,09 ATR t=4,3 5/5.
  //   Süzgeçsiz hâli +0,16 ve +1,59. Kazanan %38 ve %46. Özgün renkonun sınavı: +1,38 ve +2,87. 15 dakikada etki küçük.)
  var AGAC_VARS = { tur: 'atr', k: 5, yuzde: 1, onay: 'itki', ana: 5, maliyet: 10 };
  function Agacorman(ayar) {
    var S = this.S = {}; for (var q in AGAC_VARS) S[q] = ayar && ayar[q] !== undefined ? ayar[q] : AGAC_VARS[q];
    this.fy = new Followoney({ ana: S.ana, ic: Math.max(1, S.ana * 0.4) });
    this.N = 0; this.C = []; this.bas = []; this.yon = []; this.tak = []; this.a = NaN; this.d = 0; this.p = 0;
    this.acik = null; this.islemler = []; this.elenen = []; this.olaylar = []; this.k = { n: 0, kaz: 0, t: 0, t2: 0, bp: 0 };
    this.egri = [0]; this.ham = { n: 0, kaz: 0, bp: 0, yon: 0, gp: NaN }; this.bekleyen = null;
  }
  Agacorman.prototype.olay = IzStop.prototype.olay;
  Agacorman.prototype.karne = IzStop.prototype.karne;
  Agacorman.prototype.kapat = function (i, c) { IzStop.prototype.kapat.call(this, i, c); var t = this.islemler[this.islemler.length - 1]; this.egri.push(this.egri[this.egri.length - 1] + t.bp); if (this.egri.length > 400) this.egri.shift(); };
  Agacorman.prototype.ekle = function (b) {
    var i = this.N, S = this.S, c = b.c, y = 0, d0 = this.d, H = this.ham;
    this.fy.ekle(b); this.C[i] = c; this.N++;
    if (!i) this.a = c;
    else { var kt = this.kutu() * c; if (c > this.a + kt) { this.a = c; y = 1; } else if (c < this.a - kt) { this.a = c; y = -1; } }
    if (y) this.d = y;
    this.bas[i] = this.a; this.yon[i] = this.d;
    var dondu = this.d !== d0 && this.d !== 0;
    if (dondu) { // süzgeçsiz hâlin karnesi (kıyas için) ve elenen dönüşler
      if (H.yon && i > S.ana * 12) { var bp = (c / H.gp - 1) * H.yon * 1e4 - S.maliyet; H.n++; H.bp += bp; if (bp > 0) H.kaz++; }
      H.yon = this.d; H.gp = c;
      if (this.bekleyen) { this.elenen.push(this.bekleyen); if (this.elenen.length > 120) this.elenen.shift(); }
      this.bekleyen = { i: i, yon: this.d, p: c };
      this.olay('donus', i, { yon: this.d });
    }
    if (this.p && this.d !== this.p) this.kapat(i, c);
    var onay = S.onay === 'duz' ? this.d : this.fy.durum === this.d ? this.d : 0;
    if (!this.p && onay && i >= this.fy.S.bas) { this.p = this.d; this.bekleyen = null; this.acik = { yon: this.d, gi: i, gp: c, atr: this.fy.a, stop: this.sev() }; this.olay('gir', i, { yon: this.d, p: c, stop: this.sev() }); }
    this.tak[i] = this.p;
  };
  Agacorman.prototype.kutu = function () { return this.S.tur === 'yuzde' ? this.S.yuzde / 100 : this.S.k * this.fy.a; };
  /** yönün döneceği kapanış seviyesi: c = basamak ∓ kutu × c denkleminin çözümü */
  Agacorman.prototype.sev = function () { var q = this.kutu(); return this.d > 0 ? this.a / (1 + q) : q < 1 ? this.a / (1 - q) : Infinity; };
