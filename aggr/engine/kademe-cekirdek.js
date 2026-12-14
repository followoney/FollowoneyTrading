  /* =========================== KADEME ÇEKİRDEĞİ (v51): saf matematik, motor durumuna dokunmaz, testle sınanır ===========================
   * Dört soru, dört primitif:
   *  1) Bu kademe gerçekten büyük mü?        → sağlam z (medyan / MAD, log ölçek): tek bir dev duvar ortalamayı bozamaz.
   *  2) Duruyor mu, göstermelik mi?          → ömür + varlık oranı (son penceredeki örneklerin kaçında ≥ tepenin %50'si).
   *  3) Gidince ne oldu?                     → düşüş olayı: tepeden ≤ %35'e 8 sn içinde iniş. O fiyatta işlem düşüşün ≥ %50'si ise YENİLDİ
   *                                            (piyasa yedi), < %20'si ise ÇEKİLDİ (emir sahibi geri aldı: piyasa yapıcı / spoof). Arası belirsiz.
   *  4) Bu fiyat geçmişte iş gördü mü?        → son 200 mumda temas testi: dokunuş sonrası 12 mum içinde 1 ATR geri itilirse TUTTU,
   *                                            0,5 ATR öbür yanda kapanırsa KIRILDI. Beta(1+tuttu, 1+kırıldı) ortalaması ve Wilson alt sınırı.
   * Güç (0–100) = büyüklük × kalıcılık × geçmiş: hepsi [0,1]'e sıkıştırılmış, geometrik ortalama — biri sıfırsa güç de düşer. */
  function kdMedyan(a) { if (!a.length) return 0; var s = Array.prototype.slice.call(a).sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  /** sağlam z: (x − medyan) / (1,4826 × MAD). Değerler log'lanarak verilir (defter büyüklükleri log-normale yakın). */
  function KdZ(degerler) {
    this.m = kdMedyan(degerler);
    var sap = degerler.map(function (x) { return Math.abs(x - this.m); }, this);
    this.s = Math.max(1.4826 * kdMedyan(sap), 1e-9); this.n = degerler.length;
  }
  KdZ.prototype.z = function (x) { return this.n < 6 ? 0 : (x - this.m) / this.s; };

  /** Beta-binom özeti: ortalama ve Wilson %90 alt sınırı (küçük örnekte iyimserliği törpüler) */
  function kdOran(evet, hayir) {
    var n = evet + hayir, ort = (1 + evet) / (2 + n);
    if (!n) return { ort: ort, alt: 0, n: 0 };
    var p = evet / n, z = 1.645, d = 1 + z * z / n, mer = (p + z * z / (2 * n)) / d, yar = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return { ort: ort, alt: Math.max(0, mer - yar), n: n };
  }

  /** ATR (Wilder) son mumda; mum yoksa 0 */
  function kdAtr(B, n) {
    n = n || 14; if (B.length < 2) return B.length ? B[0].h - B[0].l : 0;
    var a = 0, k = 0;
    for (var i = 1; i < B.length; i++) { var tr = Math.max(B[i].h - B[i].l, Math.abs(B[i].h - B[i - 1].c), Math.abs(B[i].l - B[i - 1].c)); if (k < n) { a += tr; k++; if (k === n) a /= n; } else a = (a * (n - 1) + tr) / n; }
    return k < n ? a / Math.max(1, k) : a;
  }

  /** 4) temas testi: p fiyatı son N mumda kaç kez sınandı, kaç kez tuttu / kırıldı.
   *  Yaklaşma yönü temastan önceki kapanıştan: üstten gelen için p destek, alttan gelen için direnç.
   *  Bir temas bitmeden (fiyat p'den 0,5 ATR uzaklaşmadan) yenisi sayılmaz. */
  function kdTemas(B, p, ops) {
    ops = ops || {}; var N = ops.n || 200, M = ops.ileri || 12, atr = ops.atr || kdAtr(B), tol = 0.1 * atr, o = { tuttu: 0, kirildi: 0, belirsiz: 0, liste: [], atr: atr };
    if (!(atr > 0) || !(p > 0)) { o.oran = kdOran(0, 0); return o; }
    var i0 = Math.max(1, B.length - N), serbest = true;
    for (var i = i0; i < B.length; i++) {
      var b = B[i], deger = b.l <= p + tol && b.h >= p - tol;
      if (!serbest) { if (Math.min(Math.abs(b.l - p), Math.abs(b.h - p)) > 0.5 * atr && !deger) serbest = true; continue; }
      if (!deger) continue;
      var yon = B[i - 1].c >= p ? 1 : -1, sonuc = 'belirsiz'; // yon 1: üstten geldi (destek testi)
      for (var j = i; j < Math.min(B.length, i + 1 + M); j++) {
        var q = B[j];
        if ((p - q.c) * yon >= 0.5 * atr) { sonuc = 'kirildi'; break; }
        if ((yon > 0 ? q.h - p : p - q.l) >= 1 * atr && (q.c - p) * yon > 0) { sonuc = 'tuttu'; break; }
      }
      if (sonuc === 'belirsiz' && i + M >= B.length) sonuc = 'suruyor';
      o.liste.push({ i: i, t: b.t, yon: yon, sonuc: sonuc });
      if (sonuc === 'tuttu') o.tuttu++; else if (sonuc === 'kirildi') o.kirildi++; else if (sonuc === 'belirsiz') o.belirsiz++;
      serbest = false;
    }
    o.oran = kdOran(o.tuttu, o.kirildi);
    return o;
  }

  /** son N mumun hacim profili: her mumun hacmi [l, h] aralığına eşit yayılır. HVN = yerel tepe ve ≥ 1,5 × medyan. */
  function kdHacimProfili(B, adim, N, hacimF) {
    N = N || 200; var i0 = Math.max(0, B.length - N), lo = Infinity, hi = -Infinity;
    for (var i = i0; i < B.length; i++) { lo = Math.min(lo, B[i].l); hi = Math.max(hi, B[i].h); }
    if (!(adim > 0) || !isFinite(lo)) return null;
    var r0 = Math.floor(lo / adim), n = Math.floor(hi / adim) - r0 + 1; if (n > 4000) return null;
    var v = new Float64Array(n);
    for (i = i0; i < B.length; i++) {
      var b = B[i], h = hacimF ? hacimF(b) : (b.v || 0); if (!(h > 0)) continue;
      var a = Math.floor(b.l / adim) - r0, z = Math.floor(b.h / adim) - r0, pay = h / (z - a + 1);
      for (var k = a; k <= z; k++) v[k] += pay;
    }
    var poc = 0; for (k = 1; k < n; k++) if (v[k] > v[poc]) poc = k;
    var med = kdMedyan(Array.prototype.filter.call(v, function (x) { return x > 0; })), hvn = [];
    for (k = 1; k < n - 1; k++) if (v[k] >= v[k - 1] && v[k] >= v[k + 1] && v[k] >= 1.5 * med) hvn.push(k);
    return { r0: r0, n: n, adim: adim, v: v, poc: poc, hvn: hvn, med: med, ust: function (p) { var q = Math.floor(p / adim) - r0; return q >= 0 && q < n ? v[q] / Math.max(1e-9, v[poc]) : 0; } };
  }

  /** 2–3) bir kademe kaydının olay izleyicisi. r: AkKademe kaydı. Her örnekte çağrılır.
   *  vurulan(t0, t1): o fiyatta [t0, t1] arasında gerçekleşen işlem (USD). Döner: null | {tur: 'cekildi'|'yenildi'|'belirsiz', usd, t} */
  function kdIzle(r, v, t, vurulan) {
    if (!(r.tepe > 0) || v >= r.tepe) { r.tepe = v; r.tepeT = t; }
    r.ornek = (r.ornek || 0) + 1; if (v >= 0.5 * r.tepe) r.var = (r.var || 0) + 1;
    if (r.tepe > 0 && v <= 0.35 * r.tepe && t - r.tepeT <= 8000) {
      var dusus = r.tepe - v, yenen = vurulan ? vurulan(r.tepeT - 1000, t) : 0, pay = yenen / Math.max(1, dusus);
      var o = { tur: pay >= 0.5 ? 'yenildi' : pay < 0.2 ? 'cekildi' : 'belirsiz', usd: dusus, t: t, pay: pay };
      r.tepe = v; r.tepeT = t; r.ornek = 1; r.var = 1; return o;
    }
    if (t - r.tepeT > 8000) { r.tepe = Math.max(v, r.tepe * 0.98); if (v >= r.tepe * 0.98) r.tepeT = t; } // tepe yavaşça güncel kalır
    return null;
  }
  /** varlık oranı: kaydın tepesinin yarısında durduğu örneklerin payı */
  function kdVarlik(r) { return r && r.ornek ? (r.var || 0) / r.ornek : 0; }

  /** güç 0–100: büyüklük (z), kalıcılık (ömür + varlık), geçmiş (tutma alt sınırı, hacim düğümü). Geometrik ortalama. */
  function kdGuc(z, omurMs, varlik, tutmaAlt, hvnPay) {
    var b = 1 / (1 + Math.exp(-(z - 1.5) * 1.6)), k = Math.min(1, omurMs / 300000) * 0.6 + 0.4 * Math.max(0, Math.min(1, varlik)), g = 0.35 + 0.45 * (tutmaAlt || 0) + 0.2 * Math.min(1, hvnPay || 0);
    return Math.round(100 * Math.pow(Math.max(1e-6, b) * Math.max(1e-6, k) * g, 1 / 3));
  }
