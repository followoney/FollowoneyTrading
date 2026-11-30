/* YAPI çekirdeği — LIE'nin kendi piyasa yapısı motoru.
 *
 * Neden: sabit mum sayan salınım yöntemleri tepeyi/dibi hep aynı gecikmeyle kesinleştirir ve hareketin büyüklüğüne bakmaz.
 *
 * Kurallar (yalnız KAPANMIŞ mumlar, geleceğe bakmaz):
 *  - Salınım: ATR eşikli zigzag. Yükselen bacağın tepesi, fiyat o tepeden k×ATR geri çekilince kesinleşir
 *    (dip için tersi). ATR = Wilder ATR(atrN), ilk atrN mumda ortalama gerçek aralık.
 *  - Kırılım KAPANIŞLA:
 *      yükseliş trendinde: son kırılımdan sonra oluşan en yüksek kesin tepe aşılırsa BOS (devam);
 *                          KORUNAN DİP kırılırsa CHoCH (dönüş).
 *      düşüş trendinde tersi. Trend yokken ilk kırılım BOS sayılır.
 *  - Korunan dip (güçlü dip): her yukarı kırılımda, kırılan seviyenin mumundan kırılım mumuna kadar olan en düşük dip
 *    (kırılımı yapan hareketin kökü). Korunan tepe tersi.
 *  - Emir bloğu: kırılımı yapan hareketin kök mumu (korunan dip/tepe mumu). Kapanış bloğun ötesine geçerse geçersiz.
 *  - FVG: üç mumluk boşluk (en az fvgMin×ATR). Fiyat boşluğu doldurdukça daralır, tamamen dolunca silinir.
 *  - Likidite: süpürülmemiş kesin tepe (BSL) / dip (SSL). Fitil geçince "alındı" (süpürme olayı).
 */
  function Yapi(o) { this.o = Object.assign({ k: 2, atrN: 50, eqEsik: 0.15, fvgMin: 0.3, choch: 'guclu' }, o || {}); this.reset(); }
  Yapi.prototype.reset = function () {
    this.i = -1; this.atr = null; this.trTop = 0; this.pc = null;
    this.H = []; this.L = []; this.O = []; this.C = []; this.T = [];
    this.yon = 0; this.uc = null; this.ucH = null; this.ucL = null;
    this.tepeler = []; this.dipler = []; this.sira = 0;
    this.trend = 0; this.korunan = null; this.sonKirilim = null; this.kirilimlar = []; this.olaylar = [];
    this.obs = []; this.fvgs = [];
    this.trendAt = new Map();
  };
  /** [a..b] aralığında en yüksek tepe (yuksek) ya da en düşük dip */
  Yapi.prototype.uclar = function (a, b, yuksek) {
    var j = a;
    for (var k = a + 1; k <= b; k++) if (yuksek ? this.H[k] > this.H[j] : this.L[k] < this.L[j]) j = k;
    return { p: yuksek ? this.H[j] : this.L[j], t: this.T[j], i: j };
  };
  Yapi.prototype.salinim = function (tur, n, i) {
    var liste = tur > 0 ? this.tepeler : this.dipler;
    var onceki = liste.length ? liste[liste.length - 1] : null;
    var s = {
      tur: tur, p: n.p, t: n.t, i: n.i, onayT: this.T[i], onayI: i, sira: this.sira++,
      tag: onceki ? (tur > 0 ? (n.p > onceki.p ? 'HH' : 'LH') : (n.p < onceki.p ? 'LL' : 'HL')) : (tur > 0 ? 'H' : 'L'),
      kirildi: false, alindi: false, alindiT: null, eq: null
    };
    for (var k = liste.length - 1; k >= Math.max(0, liste.length - 8); k--) {
      var q = liste[k];
      if (!q.alindi && Math.abs(q.p - s.p) <= this.o.eqEsik * this.atr) { s.eq = { p: q.p, t: q.t }; break; }
    }
    liste.push(s);
    if (liste.length > 120) liste.shift();
    this.olaylar.push({ tip: 'salinim', tur: tur, s: s, t: this.T[i] });
  };
  /** Kapanmış bir mumu işler: b = {t, o, h, l, c} */
  Yapi.prototype.step = function (b) {
    var i = ++this.i, h = b.h, l = b.l, c = b.c, t = b.t, k;
    this.H.push(h); this.L.push(l); this.O.push(b.o); this.C.push(c); this.T.push(t);
    var tr = this.pc === null ? h - l : Math.max(h - l, Math.abs(h - this.pc), Math.abs(l - this.pc));
    this.pc = c;
    var N = this.o.atrN;
    if (i < N) { this.trTop += tr; this.atr = this.trTop / (i + 1); } else this.atr = (this.atr * (N - 1) + tr) / N;
    var esik = this.o.k * this.atr;

    // 1) zigzag salınımları
    if (this.yon === 0) {
      if (!this.ucH) { this.ucH = { p: h, t: t, i: i }; this.ucL = { p: l, t: t, i: i }; }
      else {
        if (h > this.ucH.p) this.ucH = { p: h, t: t, i: i };
        if (l < this.ucL.p) this.ucL = { p: l, t: t, i: i };
        if (i >= 3 && this.ucH.p - this.ucL.p >= esik) {
          if (this.ucH.i < this.ucL.i) { this.salinim(1, this.ucH, i); this.yon = -1; this.uc = this.ucL; }
          else { this.salinim(-1, this.ucL, i); this.yon = 1; this.uc = this.ucH; }
        }
      }
    } else if (this.yon > 0) {
      // köken: bu yükselen bacağı başlatan kesin dip. Fiyat kökenin altına inerse tepe eşik beklemeden kesinleşir
      // (ATR bacak sırasında büyüse bile tepe/dip sırası bozulmaz).
      var kd = this.dipler.length ? this.dipler[this.dipler.length - 1] : null;
      if (h > this.uc.p) {
        this.uc = { p: h, t: t, i: i };
        if (kd && l < kd.p) { this.salinim(1, this.uc, i); this.yon = -1; this.uc = { p: l, t: t, i: i }; } // dış mum
      } else if (this.uc.p - l >= esik || (kd && l < kd.p)) { var tp = this.uc; this.salinim(1, tp, i); this.yon = -1; this.uc = this.uclar(tp.i + 1, i, false); }
    } else {
      var kt = this.tepeler.length ? this.tepeler[this.tepeler.length - 1] : null;
      if (l < this.uc.p) {
        this.uc = { p: l, t: t, i: i };
        if (kt && h > kt.p) { this.salinim(-1, this.uc, i); this.yon = 1; this.uc = { p: h, t: t, i: i }; } // dış mum
      } else if (h - this.uc.p >= esik || (kt && h > kt.p)) { var dp = this.uc; this.salinim(-1, dp, i); this.yon = 1; this.uc = this.uclar(dp.i + 1, i, true); }
    }

    // 2) likidite süpürmeleri (fitil kesin salınımın ötesine geçti)
    for (k = this.tepeler.length - 1; k >= 0; k--) {
      var tq = this.tepeler[k];
      if (!tq.alindi && tq.onayI < i && h > tq.p) { tq.alindi = true; tq.alindiT = t; this.olaylar.push({ tip: 'supurme', tur: 1, p: tq.p, t: t, s: tq }); }
    }
    for (k = this.dipler.length - 1; k >= 0; k--) {
      var dq = this.dipler[k];
      if (!dq.alindi && dq.onayI < i && l < dq.p) { dq.alindi = true; dq.alindiT = t; this.olaylar.push({ tip: 'supurme', tur: -1, p: dq.p, t: t, s: dq }); }
    }

    // 3) yapı kırılımları (kapanışla)
    var yukari = this.kirilimSeviyesi(1), asagi = this.kirilimSeviyesi(-1);
    if (yukari && c > yukari.p) this.kir(1, yukari, i);
    else if (asagi && c < asagi.p) this.kir(-1, asagi, i);

    // 4) emir blokları ve FVG bakımı
    this.obs = this.obs.filter(function (ob) {
      if (ob.yon > 0 ? c < ob.alt : c > ob.ust) return false;
      if (ob.yon > 0 ? l <= ob.ust : h >= ob.alt) { if (ob.i < i && !ob.dokundu) ob.dokundu = t; }
      return true;
    });
    this.fvgs = this.fvgs.filter(function (f) {
      if (f.i >= i) return true;
      if (f.yon > 0) { if (l <= f.alt) return false; if (l < f.ust) f.ust = l; }
      else { if (h >= f.ust) return false; if (h > f.alt) f.alt = h; }
      return true;
    });
    if (i >= 2) {
      var g1 = l - this.H[i - 2], g2 = this.L[i - 2] - h, min = this.o.fvgMin * this.atr;
      if (g1 > 0 && g1 >= min && this.C[i - 1] > this.H[i - 2]) this.fvgs.unshift({ yon: 1, ust: l, alt: this.H[i - 2], t: this.T[i - 1], i: i });
      if (g2 > 0 && g2 >= min && this.C[i - 1] < this.L[i - 2]) this.fvgs.unshift({ yon: -1, ust: this.L[i - 2], alt: h, t: this.T[i - 1], i: i });
    }
    if (this.obs.length > 12) this.obs.length = 12;
    if (this.fvgs.length > 16) this.fvgs.length = 16;
    if (this.kirilimlar.length > 300) this.kirilimlar.splice(0, this.kirilimlar.length - 300);
    if (this.olaylar.length > 400) this.olaylar.splice(0, this.olaylar.length - 400);
    this.trendAt.set(t, this.trend);
    if (this.trendAt.size > 6000) this.trendAt.delete(this.trendAt.keys().next().value);
  };
  /** Kapanışla kırılması beklenen seviye: yon +1 yukarı, -1 aşağı */
  Yapi.prototype.kirilimSeviyesi = function (yon) {
    var liste = yon > 0 ? this.tepeler : this.dipler;
    if (this.trend === -yon) {
      // CHoCH seviyesi: 'son' = karşı yöndeki en son kesin salınım (düşüşte son alçalan tepe);
      //                 'guclu' = son kırılımı yapan hareketin kökü (güçlü tepe/dip; daha geç döner)
      if (this.o.choch === 'son') {
        for (var q = liste.length - 1; q >= 0; q--) if (!liste[q].kirildi) return liste[q];
      }
      return this.korunan && this.korunan.yon === -yon ? this.korunan : null;
    }
    var sk = this.sonKirilim, en = null;
    for (var k = liste.length - 1; k >= 0; k--) {
      var s = liste[k];
      if (s.kirildi) continue;
      if (this.trend === yon) {
        // devam (BOS): son kırılımdan SONRA oluşan salınımların en uç olanı
        if (sk && s.i < sk.i) break;
        if (!en || (yon > 0 ? s.p > en.p : s.p < en.p)) en = s;
      } else { en = s; break; } // trend yok: en son kesin salınım
    }
    return en;
  };
  Yapi.prototype.kir = function (yon, ref, i) {
    var tag = this.trend === -yon ? 'CHoCH' : 'BOS';
    var koken = this.uclar(Math.max(0, Math.min(ref.i, i)), i, yon < 0);
    this.korunan = { p: koken.p, t: koken.t, i: koken.i, yon: yon };
    this.trend = yon;
    this.sonKirilim = { yon: yon, tag: tag, p: ref.p, t1: ref.t, t2: this.T[i], i: i, kapanis: this.C[i] };
    this.kirilimlar.push(this.sonKirilim);
    var c = this.C[i], liste = yon > 0 ? this.tepeler : this.dipler;
    for (var k = 0; k < liste.length; k++) if (yon > 0 ? liste[k].p < c : liste[k].p > c) liste[k].kirildi = true;
    this.obs.unshift({ yon: yon, ust: this.H[koken.i], alt: this.L[koken.i], t: koken.t, i: koken.i, kirilimT: this.T[i], tag: tag, dokundu: null });
    this.olaylar.push({ tip: 'kirilim', k: this.sonKirilim, t: this.T[i] });
  };
  /** Güncel işlem aralığı: korunan seviye ile bacağın ucu; eq = %50 (üstü pahalı, altı ucuz bölge) */
  Yapi.prototype.aralik = function () {
    if (!this.korunan || this.i < 0) return null;
    var u = this.uclar(this.korunan.i, this.i, this.trend > 0);
    var ust = this.trend > 0 ? u.p : this.korunan.p, alt = this.trend > 0 ? this.korunan.p : u.p;
    return { ust: ust, alt: alt, eq: (ust + alt) / 2, uc: u, trend: this.trend };
  };
  /** Süpürülmemiş likidite: {bsl: [tepeler], ssl: [dipler]} (yeniden eskiye) */
  Yapi.prototype.likidite = function () {
    var f = function (s) { return !s.alindi; };
    return { bsl: this.tepeler.filter(f).reverse(), ssl: this.dipler.filter(f).reverse() };
  };
