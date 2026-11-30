/* MTF KURULUM çekirdeği — kullanıcının scalp stratejisi (grafikteki ve geçmiş testteki AYNI kod).
 *  1) Hazırlık: POI zaman diliminde (1H / 4H) trend YUKARIYKEN fiyat delinmemiş bir BOĞA OB'ye iner (değer, altında
 *     kapanmaz). Düşüş trendinde tersi (yalnız SHORT, ayı OB). Trendin tersine işlem YOK.
 *  2) Tetik: hazırlıktan sonraki 36 mum (5m) içinde 5m CHoCH (choch:'son' = son alçalan tepe kapanışla kırılır).
 *     5m geri çekilmenin dibi POI'ye değmiş olmalı.
 *  3) Giriş: limit — CHoCH bacağının %61,8'i (ya da %50 / %70,5 / 5m OB). 36 mum içinde dolmazsa ya da önce hedefe
 *     gidilirse iptal. 4) Stop: bacak dibi − 0,1 ATR(5m); risk ≥ 20 bp.
 *  5) Hedef / yönetim (v.hedef):
 *     '2R' | '3R' sabit hedef; 'izleyen' = +nR görülünce stop +(n−1)R'ye (1R → başa-baş), hedef 3R;
 *     'kismi' = +1R'de yarısı kapanır, stop başa-başa, kalan yarı 2,5R'de; 'engel' = 15m/30m ilk engel (RR ≥ 1,5).
 *     Stop taşıma mum kapanışında yapılır, sonraki mumdan geçerli; boşlukla geçilen stop açılıştan dolar.
 *  6) En fazla 96 mum; dolum mumunda yalnız stop sayılır; aynı mumda stop ve hedef → stop (temkinli); aynı anda tek işlem.
 *  'tp12' (kullanıcının düzeltilmiş kuralı): TP1 = girişin ötesindeki ilk 5m likidite (süpürülmemiş salınım ucu ya da
 *     bacak ucu), en az 1R → yarısı kapanır, stop başa-başa; TP2 = TP1'in ötesindeki ilk v.tp2Tf ('15m' | '1H') arz/talep
 *     bölgesi (ters OB ya da FVG'nin yakın kenarı), en az 2R; yoksa işlem yok. Fiyat dolmadan TP1'e giderse emir iptal.
 *  v.tetik: 'CHoCH' (varsayılan) | 'CHoCH+BOS'.  v.tutma: en fazla mum (varsayılan 96).
 *  v.minRiskBp: en küçük risk (bp, varsayılan 20) — maliyet riskin büyük payını yemesin.
 *  v.filtre(bilgi) false dönerse kurulum atlanır (OI, ucuz/pahalı bölge, seans, taze POI, zaman dilimi uyumu …).
 * T = { b5, b15, b30, poi: [{bars, sec, ad}] } — mumlar {t (UTC sn, açılış), o,h,l,c}, yalnız KAPANMIŞ mumlar.
 * R her zaman GİRİŞTEKİ risk birimiyle ölçülür (stop sonradan taşınsa da).
 */
  var MTF_BP = { limit: 2, piyasa: 6, hedef: 2, stop: 6 };
  function MTFAkim(bars, sec, o) { this.bars = bars; this.sec = sec; this.y = new Yapi(o || { k: 2 }); this.j = 0; }
  MTFAkim.prototype.ilerle = function (T) { while (this.j < this.bars.length && this.bars[this.j].t + this.sec <= T) { this.y.step(this.bars[this.j]); this.j++; } return this.y; };
  function mtfIlkEngel(yon, giris, yler) {
    var en = null;
    yler.forEach(function (y) {
      var ad = [];
      y.fvgs.forEach(function (f) { if (f.yon === -yon) ad.push(yon > 0 ? f.alt : f.ust); });
      y.obs.forEach(function (o) { if (o.yon === -yon) ad.push(yon > 0 ? o.alt : o.ust); });
      var lk = y.likidite();
      (yon > 0 ? lk.bsl : lk.ssl).forEach(function (s) { ad.push(s.p); });
      ad.forEach(function (p) { if ((yon > 0 ? p > giris : p < giris) && (en === null || (yon > 0 ? p < en : p > en))) en = p; });
    });
    return en;
  }
  function mtfKurulum(T, v) {
    v = v || {};
    var poiTur = v.poiTur || 'OB', girisT = v.giris || '0.618', hedefT = v.hedef || '2R';
    var b5 = T.b5, poiA = T.poi.map(function (p) { return { a: new MTFAkim(p.bars, p.sec), ad: p.ad }; });
    var a15 = new MTFAkim(T.b15 || [], 900), a30 = new MTFAkim(T.b30 || [], 1800);
    var y5 = new Yapi({ k: 2, choch: v.choch || 'son' });
    var islemler = [], kurulumlar = [], emir = null, poz = null, hazir = { 1: null, '-1': null };
    // parça parça kapanış (kısmi kâr); R giriş riskine göre
    var parca = function (cikis, bp, oran) {
      var uz = poz.yon > 0, brut = uz ? cikis - poz.giris : poz.giris - cikis;
      poz.Rb += oran * (brut - (bp / 1e4) * poz.giris) / poz.risk;
      poz.kalan -= oran;
    };
    var bitir = function (tur, b, cikis) {
      var R = poz.Rb - ((poz.girisBp / 1e4) * poz.giris) / poz.risk;
      islemler.push({ tetikT: poz.tetikT, t: poz.t, yon: poz.yon, giris: poz.giris, stop: poz.stop0, hedef: poz.hedef, cikis: cikis, cikisT: b.t, tur: tur, poi: poz.poi,
        R: R, rr: Math.abs(poz.hedef - poz.giris) / poz.risk, riskBp: (poz.risk / poz.giris) * 1e4, kismi: poz.kismiOldu || false, tp1: poz.tp1 });
      poz.kur.durum = tur; poz = null;
    };
    // Stop taşıma mum KAPANIŞINDA yapılır, bir sonraki mumdan geçerlidir (aynı mumda sıra bilinmez).
    // Stop boşlukla geçilirse açılış fiyatından dolar (taşınmış stoplarda önemli).
    var yonet = function (b, i) {
      var uz = poz.yon > 0, durdu = uz ? b.l <= poz.stop : b.h >= poz.stop, hedefte = uz ? b.h >= poz.hedef : b.l <= poz.hedef;
      var birR = poz.tp1 !== undefined ? poz.tp1 : poz.giris + poz.yon * poz.risk, birdeR = uz ? b.h >= birR : b.l <= birR;
      if (durdu) {
        var sf = uz ? Math.min(poz.stop, b.o) : Math.max(poz.stop, b.o);
        parca(sf, MTF_BP.stop, poz.kalan);
        bitir(poz.basabas ? (poz.kismiOldu ? 'kismi+basabas' : (poz.adim > 1 ? 'izleyen' : 'basabas')) : 'stop', b, sf); return;
      }
      if (i <= poz.i) return; // dolum mumunda yalnız stop
      var kismiK = hedefT === 'kismi' || hedefT === 'tp12';
      if (kismiK && !poz.kismiOldu && birdeR) { parca(birR, MTF_BP.hedef, 0.5); poz.kismiOldu = true; }
      if (hedefte) { parca(poz.hedef, MTF_BP.hedef, poz.kalan); bitir(poz.kismiOldu ? 'kismi+hedef' : 'hedef', b, poz.hedef); return; }
      if (kismiK && poz.kismiOldu && !poz.basabas) { poz.stop = poz.giris; poz.basabas = true; }
      if (hedefT === 'izleyen') { // +nR görülünce stop +(n−1)R'ye (1R → başa-baş, 2R → +1R)
        var n = Math.floor((uz ? b.h - poz.giris : poz.giris - b.l) / poz.risk);
        if (n >= 1 && n > poz.adim) { poz.adim = n; poz.stop = poz.giris + poz.yon * (n - 1) * poz.risk; poz.basabas = true; }
      }
      if (i - poz.i >= (v.tutma || 96)) { parca(b.c, MTF_BP.stop, poz.kalan); bitir('zaman', b, b.c); }
    };
    for (var i = 0; i < b5.length; i++) {
      var b = b5[i], kap = b.t + 300;
      if (poz) yonet(b, i);
      else if (emir) {
        var uz2 = emir.yon > 0;
        if (i > emir.bitis) { emir.kur.durum = 'iptal'; emir = null; }
        else if (uz2 ? b.l <= emir.giris : b.h >= emir.giris) {
          poz = { yon: emir.yon, giris: emir.giris, stop: emir.stop, stop0: emir.stop, hedef: emir.hedef, risk: Math.abs(emir.giris - emir.stop), i: i, t: b.t, tetikT: emir.tetikT, girisBp: MTF_BP.limit, poi: emir.poi, kur: emir.kur, kalan: 1, Rb: 0, basabas: false, kismiOldu: false, adim: 0, tp1: emir.tp1 };
          emir.kur.durum = 'doldu'; emir.kur.dolumT = b.t; emir = null;
          if (uz2 ? b.l <= poz.stop : b.h >= poz.stop) { parca(poz.stop, MTF_BP.stop, 1); bitir('stop', b, poz && poz.stop); }
        } else if (uz2 ? b.h >= (emir.tp1 !== undefined ? emir.tp1 : emir.hedef) : b.l <= (emir.tp1 !== undefined ? emir.tp1 : emir.hedef)) { emir.kur.durum = 'kacti'; emir = null; }
      }
      var yP = poiA.map(function (p) { return { y: p.a.ilerle(kap), ad: p.ad }; });
      var y15 = a15.ilerle(kap), y30 = a30.ilerle(kap);
      y5.step(b);
      // 1) hazırlık (POI'ye değme; her OB'nin kaçıncı kez test edildiği sayılır)
      [1, -1].forEach(function (yon) {
        yP.forEach(function (p) {
          if (p.y.trend !== yon) return;
          var zl = p.y.obs.filter(function (o) { return o.yon === yon; });
          if (poiTur === 'OB+FVG') zl = zl.concat(p.y.fvgs.filter(function (f) { return f.yon === yon; }));
          zl.forEach(function (z) {
            var degdi = yon > 0 ? b.l <= z.ust && b.c >= z.alt : b.h >= z.alt && b.c <= z.ust;
            if (!degdi) return;
            if (z._sonDokunus === undefined || i - z._sonDokunus > 1) z._dokunus = (z._dokunus || 0) + 1;
            z._sonDokunus = i;
            hazir[yon] = { ust: z.ust, alt: z.alt, bitis: i + 36, ad: p.ad, y: p.y, dokunus: z._dokunus };
          });
        });
      });
      // 2) tetik
      var k = y5.sonKirilim;
      if (!(k && k.i === i && (k.tag === 'CHoCH' || (v.tetik === 'CHoCH+BOS' && k.tag === 'BOS'))) || emir || poz) continue;
      var yon = k.yon, h = hazir[yon];
      if (!h || i > h.bitis || h.y.trend !== yon) continue;
      var kor = y5.korunan;
      if (!kor || (yon > 0 ? kor.p > h.ust : kor.p < h.alt)) continue;
      var ara = y5.aralik(); if (!ara) continue;
      var uc = yon > 0 ? ara.ust : ara.alt, bacak = Math.abs(uc - kor.p), giris;
      if (girisT === 'OB') { var ob = y5.obs.find(function (o) { return o.yon === yon; }); if (!ob) continue; giris = yon > 0 ? ob.ust : ob.alt; }
      else giris = uc - yon * (girisT === '0.705' ? 0.705 : girisT === '0.5' ? 0.5 : 0.618) * bacak;
      var stop = kor.p - yon * 0.1 * y5.atr, risk = Math.abs(giris - stop);
      if (!(risk > 0) || (risk / giris) * 1e4 < (v.minRiskBp || 20) || (yon > 0 ? giris >= b.c : giris <= b.c)) continue;
      var hedef, tp1, kat = hedefT === '3R' || hedefT === 'izleyen' ? 3 : hedefT === 'kismi' ? 2.5 : 2;
      if (hedefT === 'engel') { hedef = mtfIlkEngel(yon, giris, [y15, y30]); if (hedef === null || Math.abs(hedef - giris) / risk < 1.5) continue; }
      else if (hedefT === 'tp12') {
        // TP1: ilk 5m likidite (bacak ucu ya da süpürülmemiş salınım ucu), en az 1R
        var adaylar = [uc]; (yon > 0 ? y5.likidite().bsl : y5.likidite().ssl).forEach(function (sv) { adaylar.push(sv.p); });
        tp1 = null;
        adaylar.forEach(function (p) { if ((p - giris) * yon >= risk && (tp1 === null || (p - tp1) * yon < 0)) tp1 = p; });
        if (tp1 === null) continue;
        // TP2: TP1'in ötesindeki ilk üst zaman dilimi arz (LONG) / talep (SHORT) bölgesi, en az 2R
        var yT = v.tp2Tf === '1H' ? (yP.filter(function (p) { return p.ad === '1H'; })[0] || {}).y : y15;
        if (!yT) continue;
        hedef = null;
        yT.obs.concat(yT.fvgs).forEach(function (z) { if (z.yon !== -yon) return; var p = yon > 0 ? z.alt : z.ust; if ((p - tp1) * yon > 0 && (p - giris) * yon >= 2 * risk && (hedef === null || (p - hedef) * yon < 0)) hedef = p; });
        if (hedef === null) continue;
        kat = Math.abs(hedef - giris) / risk;
      }
      else hedef = giris + yon * kat * risk;
      if (v.filtre) {
        var trendler = {}; yP.forEach(function (p) { trendler[p.ad] = p.y.trend; });
        var ar = h.y.aralik();
        if (v.filtre({ yon: yon, i: i, t: b.t, kap: kap, fiyat: b.c, giris: giris, stop: stop, poi: { ad: h.ad, ust: h.ust, alt: h.alt, dokunus: h.dokunus }, trendler: trendler, eq: ar ? ar.eq : null, icTrend5: y5.trend }) === false) continue;
      }
      var kur = { tetikT: b.t, yon: yon, giris: giris, stop: stop, hedef: hedef, tp1: tp1, kat: kat, yonetim: hedefT, tetik: k.tag, poi: { ust: h.ust, alt: h.alt, ad: h.ad, dokunus: h.dokunus }, bacak: { dip: kor.p, uc: uc }, durum: 'bekliyor', engel: mtfIlkEngel(yon, giris, [y15, y30]) };
      kurulumlar.push(kur);
      emir = { yon: yon, giris: giris, stop: stop, hedef: hedef, tp1: tp1, bitis: i + 36, tetikT: b.t, poi: kur.poi, kur: kur };
      hazir[yon] = null;
    }
    var hz = [hazir[1], hazir[-1]].filter(function (x) { return x && x.bitis >= b5.length - 1; }).map(function (x) { return { ust: x.ust, alt: x.alt, ad: x.ad, yon: x === hazir[1] ? 1 : -1 }; });
    return { islemler: islemler, kurulumlar: kurulumlar, emir: emir, poz: poz, hazir: hz, y5: y5 };
  }
