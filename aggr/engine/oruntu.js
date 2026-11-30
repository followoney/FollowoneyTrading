  /* =========================== ÖRÜNTÜ MAKİNESİ =========================== */
  // Her model AYRI bir adım dizisidir (Wyckoff: SC → AR → ST → Spring → SOS → LPS; SMC: CHoCH → itki FVG → geri çekilme).
  // Modeller birbirine yapıştırılmaz: her birinin kendi eşleşmeleri ve kendi karnesi vardır. Makine her kapanmış mumda
  // modelleri sırayla çalıştırır; model açık eşleşmelerini kendisi ilerletir, son adım gelince kurulum (giriş / stop / hedef)
  // verir; makine emri izler (limit dolumu, stop, hedef, süre, masraf) ve sonucu o modelin karnesine yazar.
  // Aynı çekirdek geçmiş sınavda (arastirma/oruntu/sina.mjs) ve canlı grafikte birebir aynı çalışır. Saf hesap: DOM ve ağ yok,
  // yalnız kapanmış mum; yapı uçları Yapı Merdiveni'nden (SMC kuralı: kırılım kapanışla, fitil geçip dönerse süpürme).
  function OruntuMakinesi(o) {
    o = o || {};
    this.m = new Merdiven({ kirilim: 'kapanis', choch: 'son' });
    this.N = 0; this.T = []; this.O = []; this.H = []; this.L = []; this.C = []; this.V = []; this.A = []; this.DL = [];
    // masraf (fiyata oran): limit giriş ve hedef maker, stop taker + kayma, süre dolunca piyasadan çıkış taker + kayma
    this.masraf = o.masraf || { giris: 0.0002, hedef: 0.0002, stop: 0.0007, piyasa: 0.0007 };
    var sec = o.secenek || {};
    this.modeller = (o.modeller || ORUNTU_MODELLER).map(function (M) { return { M: M, s: Object.assign({}, M.secenek, sec[M.kod] || {}), D: { acik: [] }, kurulum: 0, iptal: 0, R: [], net: [] }; });
    this.emirler = []; this.sonuclar = []; this.olaylar = []; this.kurulumlar = [];
  }
  /** göreli büyüklük: A[j] / ortanca(A[j−100 .. j−1]) — ölçeksiz, geleceğe bakmaz */
  OruntuMakinesi.prototype.goreli = function (A, j) {
    var s = A.slice(Math.max(0, j - 100), j).sort(function (a, b) { return a - b; });
    return s.length ? A[j] / s[Math.floor(s.length / 2)] : NaN;
  };
  OruntuMakinesi.prototype.relHacim = function (j) { return this.goreli(this.V, j); };
  /** j. mumun akış payı, önceki 100 mumun ortalaması ve sapmasına göre z (ölçeksiz; en az 20 geçerli mum yoksa NaN) */
  OruntuMakinesi.prototype.akisZ = function (j) {
    var x = this.DL[j]; if (!isFinite(x)) return NaN;
    var s = 0, q = 0, n = 0; for (var k = Math.max(0, j - 100); k < j; k++) { var y = this.DL[k]; if (isFinite(y)) { s += y; q += y * y; n++; } }
    if (n < 20) return NaN; var m = s / n, v = q / n - m * m; return v > 0 ? (x - m) / Math.sqrt(v) : NaN;
  };
  OruntuMakinesi.prototype.relBoy = function (j) { var R = []; for (var k = Math.max(0, j - 100); k <= j; k++) R.push(this.H[k] - this.L[k]); return this.goreli(R, R.length - 1); };
  /** kapanmış mum {t, o, h, l, c, v}. ek.ust: üst dilim yapısının yönü (+1 / −1 / 0); sınav ve canlı aynı yerden verir */
  OruntuMakinesi.prototype.ekle = function (b, ek) {
    var i = this.N++, t = this;
    this.T[i] = b.t; this.O[i] = b.o; this.H[i] = b.h; this.L[i] = b.l; this.C[i] = b.c; this.V[i] = +b.v || 0;
    // agresif alıcı hacmi (b.a, hacimle aynı birimde) varsa akış payı δ = (2·alıcı − toplam) / toplam ∈ [−1, 1]
    this.A[i] = b.a !== undefined && b.a !== null ? +b.a : NaN; this.DL[i] = this.V[i] > 0 && this.A[i] >= 0 ? (2 * this.A[i] - this.V[i]) / this.V[i] : NaN;
    // göreli ATR (tarama çekirdeğiyle aynı özyineleme): tr = gerçek aralık / kapanış, a += (tr − a) / min(k + 1, 48)
    var pc = i ? this.C[i - 1] : b.o, tr = (Math.max(b.h, pc) - Math.min(b.l, pc)) / b.c;
    this.atr = i ? this.atr + (tr - this.atr) / Math.min(i + 1, 48) : tr; (this.ATR = this.ATR || [])[i] = this.atr;
    var ol = this.m.ekle(b);
    this.emirIlerle(i, b);
    this.modeller.forEach(function (S) {
      var ctx = {
        i: i, b: b, ol: ol, mak: t, ust: ek && ek.ust !== undefined ? ek.ust : null, dilim: ek && ek.dilim, btc: ek && ek.btc,
        tuz: ek && ek.tuz || 0,
        // bu modelin açık emri sayısı; bu mumda kapanan işlem de sayılır (çıkış mumunda yeniden girilmez)
        acik: function () { var n = 0, q; for (q = 0; q < t.emirler.length; q++) if (t.emirler[q].S === S) n++; for (q = t.sonuclar.length - 1; q >= 0 && t.sonuclar[q].kap === i; q--) if (t.sonuclar[q].model === S.M.kod) n++; return n; },
        adim: function (es, a) { es.adim = a; (es.iz = es.iz || []).push(i); t.olaylar.push({ i: i, t: b.t, model: S.M.kod, adim: a, ad: S.M.adimlar[a], yon: es.d, n: es.n }); },
        iptal: function (es, neden) { S.iptal++; if (neden) t.olaylar.push({ i: i, t: b.t, model: S.M.kod, adim: -1, ad: neden, yon: es.d, n: es.n, es: es }); },
        kur: function (es, k) { S.kurulum++; t.emirAc(S, es, k, i); }
      };
      S.M.bar(S.D, ctx, S.s);
    });
    return ol;
  };
  OruntuMakinesi.prototype.emirAc = function (S, es, k, i) {
    var e = { S: S, model: S.M.kod, yon: k.yon, giris: k.giris, stop: k.stop, hedef: k.hedef, omur: i + (k.omur || 150), sure: k.sure || 500, kur: i, dolu: false, piyasa: k.giris === null, es: es };
    if (e.piyasa) { e.giris = this.C[i]; e.dolu = true; e.dolI = i; }
    e.risk = Math.abs(e.giris - e.stop); e.rr = Math.abs(e.hedef - e.giris) / e.risk;
    if (!(e.risk > 0) || (e.yon > 0 ? e.stop >= e.giris || e.hedef <= e.giris : e.stop <= e.giris || e.hedef >= e.giris)) return;
    this.kurulumlar.push({ model: e.model, i: i, t: this.T[i], yon: e.yon, n: es.n, giris: e.giris, stop: e.stop, hedef: e.hedef, rr: e.rr, ek: es.ek });
    this.emirler.push(e);
  };
  /** emirler. Dolmadan önce: stopa değdiyse (giriş de değmiştir) dolar; hedefe değdiyse kaçmıştır (aynı mumda giriş + hedef
   *  belirsizdir → işlem sayılmaz); ömür dolarsa iptal; girişe değerse dolar. Doluyken: stop önce (aynı mumda stop + hedef →
   *  zarar), hedef dolum mumundan sonra, süre dolunca kapanıştan çıkış. Hepsi temkinli taraf. */
  OruntuMakinesi.prototype.emirIlerle = function (i, b) {
    var t = this;
    this.emirler = this.emirler.filter(function (e) {
      if (i <= e.kur) return true;
      var y = e.yon, stp = y > 0 ? b.l <= e.stop : b.h >= e.stop, hdf = y > 0 ? b.h >= e.hedef : b.l <= e.hedef, R = null;
      if (!e.dolu) {
        if (stp) { e.dolu = true; e.dolI = i; }
        else if (hdf || i > e.omur) return false;
        else if (y > 0 ? b.l <= e.giris : b.h >= e.giris) { e.dolu = true; e.dolI = i; }
        else return true;
      }
      if (stp) R = -1; else if (hdf && i > e.dolI) R = e.rr; else if (i - e.dolI >= e.sure) R = (b.c - e.giris) * y / e.risk;
      if (R === null) return true;
      var M = t.masraf, mas = ((e.piyasa ? M.piyasa : M.giris) + (R === -1 ? M.stop : R === e.rr ? M.hedef : M.piyasa)) * e.giris / e.risk;
      var son = { model: e.model, yon: y, n: e.es.n, t: t.T[e.kur], giris: e.giris, stop: e.stop, hedef: e.hedef, rr: e.rr, risk: e.risk, kur: e.kur, dolI: e.dolI, kap: i, R: R, net: R - mas, iz: e.es.iz, ek: e.es.ek };
      e.S.R.push(R); e.S.net.push(son.net); t.sonuclar.push(son);
      return false;
    });
  };
  /** model karneleri: kurulum, iptal, açık, kapanan işlem; ortalama R (brüt ve masraf sonrası), t, kazanma oranı */
  function orOzet(A) { var n = A.length; if (!n) return { n: 0 }; var m = A.reduce(function (a, b) { return a + b; }, 0) / n, v = n > 1 ? A.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (n - 1) : 0; return { n: n, ort: m, t: v > 0 ? m / Math.sqrt(v) * Math.sqrt(n) : NaN, kaz: A.filter(function (x) { return x > 0; }).length / n }; }
  OruntuMakinesi.prototype.karne = function () {
    return this.modeller.map(function (S) { return { kod: S.M.kod, ad: S.M.ad, kurulum: S.kurulum, iptal: S.iptal, acik: S.D.acik.length, brut: orOzet(S.R), net: orOzet(S.net) }; });
  };
  /** ekranda gösterim için: her modelin açık eşleşmeleri ve kaçıncı adımda oldukları ("Wyckoff birikim 4/6") */
  OruntuMakinesi.prototype.durum = function () {
    return this.modeller.map(function (S) { return { kod: S.M.kod, ad: S.M.ad, adimlar: S.M.adimlar, acik: S.D.acik.map(function (es) { return { yon: es.d, n: es.n, adim: es.adim, ad: S.M.adimlar[es.adim], iz: es.iz }; }) }; });
  };

  /* ---------- modeller (her biri kendi adımlarını, kendi sırasıyla yürütür) ---------- */
  var ORUNTU_MODELLER = [
    {
      kod: 'smcFVG', ad: 'SMC · CHoCH → itki FVG → geri çekilme', adimlar: ['CHoCH', 'İtki FVG', 'Geri çekilme (CE)'],
      // CHoCH (kapanışla) anında: bacak kökü O = CHoCH'un doğurduğu üst uç; bacaktaki son itki FVG'sinin ortasına (CE) limit;
      // stop O; hedef bir üst basamaktaki son karşı uç (dış likidite), RR ≥ 2. Seçenek: üst dilim yönü şartı, en az stop mesafesi.
      secenek: { basamak: [1, 2], bias: true, minStop: 0.004, minRR: 2 },
      bar: function (D, ctx, s) {
        var mak = ctx.mak, U = ctx.ol.uclar, H = mak.H, L = mak.L;
        ctx.ol.kirilimlar.forEach(function (k) {
          if (!k.choch || s.basamak.indexOf(k.n) < 0) return;
          var d = k.yon, O = null; for (var q = 0; q < U.length; q++) if (U[q].n === k.n + 1 && U[q].onay === ctx.i) { O = U[q]; break; }
          if (!O) return;
          if (s.bias && ctx.ust !== null && ctx.ust !== d) return;
          var B1 = mak.m.b[k.n + 1], hedef = null;
          for (q = B1.uclar.length - 1; q >= 0; q--) { var u = B1.uclar[q]; if (u.tur === d && u.i < O.i) { hedef = u.p; break; } }
          if (hedef === null) return;
          var ce = null; for (var j = O.i + 2; j <= ctx.i; j++) if (d > 0 ? L[j] > H[j - 2] : H[j] < L[j - 2]) ce = ((d > 0 ? H[j - 2] : L[j - 2]) + (d > 0 ? L[j] : H[j])) / 2;
          if (ce === null) return;
          var risk = Math.abs(ce - O.p); if (!(risk > 0) || (d > 0 ? ce <= O.p : ce >= O.p) || risk / ce < s.minStop || (hedef - ce) * d / risk < s.minRR) return;
          ctx.kur({ d: d, n: k.n, adim: 2, iz: [O.i, ctx.i] }, { yon: d, giris: ce, stop: O.p, hedef: hedef, omur: 150, sure: 500 });
        });
      }
    },
    {
      kod: 'wyckoff', ad: 'Wyckoff · birikim / dağıtım', adimlar: ['SC', 'AR', 'ST', 'Spring', 'SOS', 'LPS'],
      // Birikim (d = +1); dağıtım (d = −1) tam ayna. SC: basamakta LL dip + doruk ([i−2, i] içinde göreli hacim ≥ 2, o mumda
      // göreli boy ≥ 1,5). AR: sonraki ters uç (aralık üstü; h = üst − alt). ST: sonraki dip [alt − 0,1h, alt + 0,35h].
      // Spring: fitil min(SC, ST) altına iner, kapanış en geç 3 mumda geri döner. SOS: 150 mum içinde kapanış aralık üstünde,
      // spring dibi kırılmadan. LPS: aralık üstüne limit, stop spring dibi, hedef üst + 2h. Spring'siz kırılım = kontrol (işlem yok).
      secenek: { basamak: [1, 2], ustRR: 2, omur: 150, sure: 500, giris: 'lps' },
      bar: function wyckoffBar(D, ctx, s) {
        var b = ctx.b, i = ctx.i, mak = ctx.mak;
        D.acik = D.acik.filter(function (A) {
          var d = A.d, ust = A.ust, alt = A.alt, h = A.h;
          if (A.adim === 1 || A.adim === 2) { // aralık yaşıyor: spring'siz kırılım (kontrol) ya da çöküş
            if (d > 0 ? b.c > ust : b.c < ust) { ctx.iptal(A, 'kontrol'); return false; }
            if (d > 0 ? b.c < alt - 0.5 * h : b.c > alt + 0.5 * h) { ctx.iptal(A); return false; }
            if (A.adim === 2) { var dip = d > 0 ? Math.min(alt, A.st) : Math.max(alt, A.st); if (d > 0 ? b.l < dip : b.h > dip) { ctx.adim(A, 3); A.sb = i; A.sDip = d > 0 ? b.l : b.h; A.sRef = dip; A.geri = false; } }
          }
          if (A.adim === 3 && !A.geri) {
            A.sDip = d > 0 ? Math.min(A.sDip, b.l) : Math.max(A.sDip, b.h);
            if (d > 0 ? b.c >= A.sRef : b.c <= A.sRef) A.geri = true;
            else if (i - A.sb >= 3) { ctx.iptal(A); return false; }
          } else if (A.adim === 3) {
            if (d > 0 ? b.l < A.sDip : b.h > A.sDip) { ctx.iptal(A); return false; }
            if (d > 0 ? b.c > ust : b.c < ust) {
              ctx.adim(A, 4); A.ek = { hacimliSOS: mak.relHacim(i) >= 1.5, h: h, alt: alt };
              ctx.kur(A, { yon: d, giris: s.giris === 'sos' ? null : ust, stop: A.sDip, hedef: ust + d * s.ustRR * h, omur: s.omur, sure: s.sure });
              return false;
            }
            if (i - A.sb > 150) { ctx.iptal(A); return false; }
          }
          if (i - A.sc > 600) { ctx.iptal(A); return false; }
          return true;
        });
        ctx.ol.uclar.forEach(function (u) {
          if (s.basamak.indexOf(u.n) < 0) return;
          D.acik.forEach(function (A) {
            if (A.n !== u.n) return;
            if (A.adim === 0 && u.tur === A.d) { A.ust = u.p; A.h = Math.abs(u.p - A.alt); ctx.adim(A, 1); } // AR
            else if (A.adim === 1 && u.tur === -A.d) { var r = (u.p - A.alt) * A.d / A.h; if (r >= -0.1 && r <= 0.35) { A.st = u.p; ctx.adim(A, 2); } } // ST
          });
          if (!((u.tur < 0 && u.ad === 'LL') || (u.tur > 0 && u.ad === 'HH'))) return;
          var d = u.tur < 0 ? 1 : -1, A0 = null;
          for (var q = 0; q < D.acik.length; q++) if (D.acik[q].d === d && D.acik[q].n === u.n) A0 = D.acik[q];
          if (A0 && A0.adim >= 2) return; // şema ilerlemiş: yeni doruk sıfırlamaz (spring çoğu zaman hacimli yeni diptir)
          var en = -1, ev = 0; for (var j = Math.max(1, u.i - 2); j <= u.i; j++) { var rv = mak.relHacim(j); if (rv > ev) { ev = rv; en = j; } }
          if (!(ev >= 2) || !(mak.relBoy(en) >= 1.5)) return;
          if (A0) D.acik.splice(D.acik.indexOf(A0), 1);
          var Y = { d: d, n: u.n, sc: u.i, alt: u.p, iz: [] }; ctx.adim(Y, 0); D.acik.push(Y); // SC
        });
      }
    }
  ];
  // Not (2026-11-29): "SOS kapanışında piyasadan giriş, hedef üst + 1h" çeşidi (secenek giris: 'sos', ustRR: 1) iç örnekte
  // %60 kazandı ama ortanca RR 0,70 → masraf sonrası −0,086R; ön kayıtlı kapıyı (iç örnek > 0) geçemedi, modellere eklenmedi.

  // LİKİDİTE AVI + EMİLİM (data tarafı; ön kayıt 2026-11-30, sonuçtan önce): basamak 1–2'de süpürme (fitil seviyeyi geçer,
  // kapanış geri döner). Emilim = süpürme mumunda ÇABA var (göreli hacim ≥ 1,5) ve agresif akış süpürme yönüne alışılmışın
  // en az 1 sapma ötesinde (z·yön ≥ 1), ama SONUÇ yok (kapanış geri döndü): o satışı/alışı pasif emirler yuttu (Wyckoff çaba–sonuç).
  // İşlem süpürmenin tersine, mum kapanışında piyasadan; stop fitil ucu; hedef 2R; süre 500 mum; stop ≥ fiyatın %0,4'ü.
  // Aynı mumda aynı yönde birden çok basamak süpürülürse tek işlem (en üst basamak). Kontrol: aynı süpürmelerin emilimsizleri.
  function supurmeModeli(kod, ad, emilim) {
    return {
      kod: kod, ad: ad, adimlar: ['Süpürme', emilim ? 'Emilim (çaba var, sonuç yok)' : 'Emilim yok', 'Giriş'],
      secenek: { basamak: [1, 2], relHacim: 1.5, z: 1, rr: 2, minStop: 0.004, sure: 500 },
      bar: function (D, ctx, s) {
        var mak = ctx.mak, i = ctx.i, c = ctx.b.c, sec = {};
        ctx.ol.supurmeler.forEach(function (sp) {
          if (s.basamak.indexOf(sp.n) < 0 || sp.i !== i) return;
          if (!sec[sp.yon] || sp.n > sec[sp.yon].n) sec[sp.yon] = sp;
        });
        [1, -1].forEach(function (d) {
          var sp = sec[d]; if (!sp) return;
          var y = -d, rv = mak.relHacim(i), z = mak.akisZ(i);
          if (!isFinite(z) || !isFinite(rv)) return; // akış verisi yoksa ne model ne kontrol
          if ((rv >= s.relHacim && z * d >= s.z) !== emilim) return;
          var risk = Math.abs(c - sp.uc); if (!(risk > 0) || risk / c < s.minStop) return;
          ctx.kur({ d: y, n: sp.n, adim: 2, iz: [i], ek: { z: z, rv: rv, choch: sp.choch } }, { yon: y, giris: null, stop: sp.uc, hedef: c + y * s.rr * risk, sure: s.sure });
        });
      }
    };
  }
  ORUNTU_MODELLER.push(supurmeModeli('supurmeEmilim', 'Likidite avı + emilim (data tarafı)', true), supurmeModeli('supurmeKontrol', 'Likidite avı · emilimsiz (kontrol)', false));

  // KALICI AKIŞ (yavaş data tarafı): tarama sınavından geçen iki kural, yalnız 1 saatlik mumda (ön kayıt 2, 2026-11-25;
  // 2020–22 sınavı geçti). TOPLAMA AL: 72 saat net agresif alıcı ≥ %3, 72 saat aralığı ≤ 14 ATR, kapanış 72 saat tepesinin
  // üstünde, hacim 7 gün ortalamasının > 1,5 katı, o mumda alıcı > satıcı, BTC 1200 saatlik ortalamasının üstünde.
  // DAĞITIM SAT: 72 saat net satıcı ≥ %6, aynı aralık şartı, kapanış 72 saat dibinin altında, hacim > 1,5 kat, satıcı > alıcı.
  // Ortak: günlük hacim (7 gün ort.) ≥ 25 M$; kapanışta piyasadan giriş, stop 3 ATR (%0,3–%40), hedef 2R, en çok 168 saat;
  // bir modelde aynı anda tek işlem. Kontrol: aynı süzgeç ve işlem kuralıyla sözde rastgele saatlerde giriş (AL ve SAT ayrı).
  function akisOlc(mak, i) {
    if (i < 282) return null;
    var V = mak.V, A = mak.A, H = mak.H, L = mak.L, sv = 0, sa = 0, g = 0, v7 = 0, h3 = -Infinity, l3 = Infinity, k;
    for (k = i - 72; k <= i - 1; k++) { sv += V[k]; sa += A[k]; if (H[k] > h3) h3 = H[k]; if (L[k] < l3) l3 = L[k]; }
    for (k = i - 168; k <= i - 1; k++) v7 += V[k];
    for (k = i - 167; k <= i; k++) g += V[k];
    var c = mak.C[i], atr = mak.ATR[i], vo7 = v7 / 168;
    return { c: c, atr: atr, gun: g / 7, kat: vo7 > 0 ? V[i] / vo7 : 0, akis72: sv > 0 ? (2 * sa - sv) / sv : 0, h3: h3, l3: l3, en72: (h3 - l3) / c / atr, alici: 2 * A[i] - V[i] };
  }
  function akisModeli(kod, ad, kural) {
    return {
      kod: kod, ad: ad, adimlar: ['72 saat akış', 'Aralık kırılımı', 'Giriş'],
      secenek: { dilim: 3600, gun: 2.5e7, kat: 1.5, en72: 14, stopATR: 3, rr: 2, sure: 168 },
      bar: function (D, ctx, s) {
        if (ctx.dilim !== s.dilim || ctx.acik()) return;
        var M = akisOlc(ctx.mak, ctx.i); if (!M || !(M.gun >= s.gun) || !(ctx.mak.V[ctx.i] > 0) || !isFinite(M.akis72)) return;
        var y = kural(M, ctx, s); if (!y) return;
        var r = s.stopATR * M.atr; if (!(r >= 0.003 && r <= 0.4)) return;
        ctx.kur({ d: y, n: 0, adim: 2, iz: [ctx.i], ek: { akis72: M.akis72, kat: M.kat, en72: M.en72 } }, { yon: y, giris: null, stop: M.c * (1 - y * r), hedef: M.c * (1 + y * s.rr * r), sure: s.sure });
      }
    };
  }
  var akisRastgele = function (ctx, kalan) { return ((Math.round(ctx.b.t / 3600) * 2654435761 + ctx.tuz * 97) >>> 0) % 300 === kalan; };
  ORUNTU_MODELLER.push(
    akisModeli('akisToplama', 'Kalıcı akış · toplama kırılımı (AL)', function (M, ctx, s) { return M.akis72 >= 0.03 && M.en72 <= s.en72 && M.c > M.h3 && M.kat > s.kat && M.alici > 0 && ctx.btc && ctx.btc.bt > 0 ? 1 : 0; }),
    akisModeli('akisDagitim', 'Kalıcı akış · dağıtım kırılımı (SAT)', function (M, ctx, s) { return M.akis72 <= -0.06 && M.en72 <= s.en72 && M.c < M.l3 && M.kat > s.kat && M.alici < 0 ? -1 : 0; }),
    akisModeli('akisRastgeleAL', 'Kalıcı akış · kontrol: rastgele AL', function (M, ctx) { return akisRastgele(ctx, 0) ? 1 : 0; }),
    akisModeli('akisRastgeleSAT', 'Kalıcı akış · kontrol: rastgele SAT', function (M, ctx) { return akisRastgele(ctx, 7) ? -1 : 0; }));
