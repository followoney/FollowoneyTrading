  /* =========================== KADEME PROFİLİ: birleşik defter fiyatın hizasında, grafiğin sağ kenarında =========================== */
  // İlke: mumlar korunur. Kademe profili mumların bittiği yerin sağındaki boş gelecek alanında, ince ve yarı saydam çizgilerdir;
  // fare üstünde gezerken hiçbir rakam yazılmaz. Bir kademeye TIKLANINCA o fiyattan sola, mumlara doğru ince bir ışın uzanır ve
  // yanında küçük bir kart açılır (tutar, yaş, gerçekleşen hacim, emilim). Kart: İğnele (kalıcı ışın, sembol başına saklanır),
  // Yaklaşınca haber ver, Kapat. Boşa tıklanınca iğnelenmemiş seçim kapanır. Çubuklar üstel yumuşatılır: titremez, süzülür.
  // Sağdaki ince şerit o fiyatta gerçekleşen hacimdir (son ~10 dk, sönümlü); en koyu çentik POC.
  // v47: KALICI TABAN. Defter, grafiğin zaman diliminden ve görünen aralıktan bağımsız, sabit ince kovalarla (fiyatın ~%0,005'i)
  // fiyatın ±%6'sında sürekli izlenir. Zaman dilimi ya da yakınlaştırma değişince yalnız ekran satırı (birkaç taban kovanın toplamı)
  // değişir; kademelerin yaşı, yumuşatması ve iğneler korunur. Kademe sönmez: duran emir durdukça görünür.
  var kd = { taban: 0, ref: 0, adim: 0, m: 1, iz: new AkKademe(60000), ayak: null, kisa: null, t: 0, cizT: 0, hazir: false, fare: null, bolge: null, satir: null, sec: null, kart: null, kartT: 0, alarmT: {}, animZ: 0, izK: new AkKademe(60000), tabanK: 0, tK: 0, kaba: false, olay: [], medB: 0, medT: 0, gecmis: null, gecmisT: 0, kalib: null, kalibN: -1, profil: null, profilN: -1, temas: null, islB: new Map(), tOnce: 0, bb: 0, ba: 0, ofiO: null, ofi10: 0, mikro: null, nic: [0, 1, 2, 3, 4].map(function () { return new KdNicelik(1024); }), reg: new KdRegresyon(600), regO: null, regT: 0, ofiSn: 0, evO: new Map(), sonOlay: {} };
  function kdSifirla() { kd.taban = 0; kd.tabanK = 0; kd.adim = 0; kd.iz = new AkKademe(60000); kd.izK = new AkKademe(60000); kd.ayak = kd.kisa = null; kd.hazir = false; kd.satir = null; kd.olay = []; kd.gecmis = null; kd.kalib = null; kd.kalibN = -1; kd.profil = null; kd.profilN = -1; kd.temas = null; kd.evO = new Map(); kd.sonOlay = {}; kd.nic = [0, 1, 2, 3, 4].map(function () { return new KdNicelik(1024); }); kd.reg = new KdRegresyon(600); kd.regO = null; kd.ofiO = null; kd.ofi10 = 0; kd.ofiSn = 0; kd.mikro = null; kdSecKapat(); }
  /** her işlem (bütün borsalar) ayak izine: 10 dk yarı ömür (profil) ve 20 sn yarı ömür (emilim için anlık çarpma) */
  var KD_OLAY_BORSA = { OKX: 'okxF', Bybit: 'bybit', Binance: 'binance' }; // olay ayrıştırma yalnız 100 ms tam derinlikli WebSocket defterlerinde: defter ve işlem aynı kaynaktan (v53: Binance @depth@100ms eklendi; Hyperliquid yalnız ~20 kova verir, pencereden çıkan kova sahte iptal olurdu)
  function kdIslem(px, usdv, yon, ts, venue) {
    if (!(px > 0) || !(usdv > 0)) return;
    if (!kd.ayak || px < kd.ayak.ref * 0.7 || px > kd.ayak.ref * 1.3) { var a = niceStep(px * 0.00005); kd.ayak = new AkAyak(a, 600000); kd.ayak.ref = px; kd.kisa = new AkAyak(a, 20000); }
    kd.ayak.ekle(px, usdv, yon, ts); kd.kisa.ekle(px, usdv, yon, ts);
    if (kd.taban > 0 && KD_OLAY_BORSA[venue]) { var an = Math.floor(px / kd.taban + 1e-9) * 2 + (yon > 0 ? 1 : 0); kd.islB.set(an, (kd.islB.get(an) || 0) + usdv); } // örnekler arası o kovada gerçekleşen (alış satışı vurur, satış alışı)
  }
  function kdPinler() { var P = ui.kdPin || (ui.kdPin = {}); return P[SEM.base] || (P[SEM.base] = []); }
  /** taban defteri: en çok 200 ms'de bir, fiyatın ±%6'sı, sabit kova. Ekran satırı = m taban kova. */
  function kdVeri(C, S) {
    var mid = sonFiyat.p > 0 ? sonFiyat.p : C.fiyat, su = perf(), t = simdi();
    if (!(mid > 0)) return;
    if (!kd.taban || mid < kd.ref * 0.7 || mid > kd.ref * 1.3) { kd.taban = Math.max(niceStep(mid * 0.00005), 1 / (SEM.tick || 1e8)); kd.ref = mid; kd.iz = new AkKademe(60000); kd.t = 0; }
    var satirPx = Math.max(6, +S.satir || 8), hedef = (C.pHi - C.pLo) / Math.max(24, C.plotH / satirPx); // uyarlanır kova: satır yüksekliği yakınlaştırmada da ~8 px
    // v49: geniş görünüm (ör. günlük) için ikinci, kaba iz: fiyatın ±%30'u, kova ≈ %0,2. İnce taban yakın görünümde kalır.
    if (!kd.tabanK || mid < kd.refK * 0.8 || mid > kd.refK * 1.2) { kd.tabanK = niceStep(mid * 0.002); kd.refK = mid; kd.izK = new AkKademe(60000); kd.tK = 0; }
    var ns = niceStep(hedef); kd.kaba = ns >= kd.tabanK * 1.5;
    kd.m = Math.max(1, Math.round(hedef / (kd.kaba ? kd.tabanK : kd.taban))); kd.adim = kd.m * (kd.kaba ? kd.tabanK : kd.taban);
    if (su - kd.tK > 1000) {
      kd.tK = su; var pk = profil(mid * 0.7, mid * 1.3, kd.tabanK, S.kaynak === 'hizli'), j0 = Math.round(pk.base / kd.tabanK);
      for (var rk = 0; rk < pk.n; rk++) { if (pk.bid[rk] > 0 || kd.izK.k.has((j0 + rk) * 2)) kd.izK.yaz((j0 + rk) * 2, pk.bid[rk], t); if (pk.ask[rk] > 0 || kd.izK.k.has((j0 + rk) * 2 + 1)) kd.izK.yaz((j0 + rk) * 2 + 1, pk.ask[rk], t); }
      if (kd.kaba) kd.hazir = kd.hazir || pk.canli.length > 0;
    }
    if (kd.hazir && su - kd.t < 200) return;
    var pr = profil(mid * 0.94, mid * 1.06, kd.taban, S.kaynak === 'hizli');
    kd.t = su; kd.hazir = pr.canli.length > 0; kd.kaynak = pr.canli.length;
    if (!kd.hazir) return;
    var i0 = Math.round(pr.base / kd.taban);
    // v52 OLAY AYRIŞTIRMA: her kovanın değişimi = eklenen − çekilen − emilen. O kovada örnekler arası işlem (kd.islB) bilindiği için
    // düşüşün işlemle açıklanmayan kısmı ÇEKİLEN (iptal), işlemden fazlası geri dolduysa YENİLENEN (iceberg / kotasyon). Kapsam dışı
    // (bir borsanın defter derinliği bitiyor) düşüş çekilme sayılmaz. Medyanın yarısından küçük çekilmeler gürültüdür (bot titreşimi).
    var I = kd.islB; kd.islB = new Map();
    var dts = kd.tOnce ? Math.min(5, (t - kd.tOnce) / 1000) : 0.2, f1 = Math.exp(-dts / 1.0), f60 = Math.exp(-dts / 60); kd.tOnce = t;
    if (su - kd.medT > 2000) { kd.medT = su; var ornek = []; kd.iz.k.forEach(function (x) { if (x.ham > 0 && ornek.length < 3000) ornek.push(x.ham); }); kd.medB = kdMedyan(ornek); }
    // v52 KALİBRE OLAY AYRIŞTIRMA. Canlı ölçüm (OKX BTC, 100 ms defter): kademe düzeyinde dakikada ~17 bin iptal, iptal/işlem ≈ 50–70,
    // ≥ 250K$'lık iptal dakikada ~60–80 — iptal piyasanın olağan hâli. Bu yüzden:
    //  (1) ayrıştırma yalnız taze WebSocket defterlerinde (OKX + Bybit, ≤ 1,5 sn) ve yalnız aynı borsaların işlemleriyle yapılır (REST yaşı 3–15 sn: sahte olay üretir);
    //  (2) bir çekilme ancak kendi UZAKLIK SINIFINDAKİ çekilmelerin %99,9'unu aşarsa ve kademe medyanının 3 katıysa hayalet iz bırakır
    //      (ölçüm: %99 eşiği dakikada ~150 olay = ekran gürültüsü; %99,9 ≈ 17/dk). %99 üstü olanlar yalnız fare kartında sayılır;
    //  (3) aynı kovada 10 sn soğuma.
    var evK = []; for (var fk in KD_OLAY_BORSA) { var fe = feeds[KD_OLAY_BORSA[fk]]; if (fe && fe.book.ok && fe.wsT && t - fe.wsT < 1500 && pr.bF[KD_OLAY_BORSA[fk]]) evK.push(KD_OLAY_BORSA[fk]); }
    var gurultu = 3 * (kd.medB || 0);
    for (var r = 0; r < pr.n; r++) for (var yn = 0; yn < 2; yn++) {
      var v0 = yn ? pr.ask[r] : pr.bid[r], an = (i0 + r) * 2 + yn, rc = kd.iz.k.get(an);
      if (!(v0 > 0) && !rc) continue;
      rc = kd.iz.yaz(an, v0, t); if (!rc) continue;
      var ev = 0; for (var e2 = 0; e2 < evK.length; e2++) ev += (yn ? pr.aF[evK[e2]] : pr.bF[evK[e2]])[r] || 0;
      var once = kd.evO.has(an) ? kd.evO.get(an) : ev; kd.evO.set(an, ev);
      var isl = evK.length ? I.get(an) || 0 : 0, pp = (i0 + r + 0.5) * kd.taban, A = kdAyir(once, ev, isl), bp = Math.abs(pp - mid) / mid * 1e4, sn = kdUzakSinif(bp);
      if (A.cek > 0) kd.nic[sn].ekle(A.cek);
      var q99 = kd.nic[sn].q(0.99, su), q999 = kd.nic[sn].q(0.999, su), onemli = A.cek >= q999 && A.cek >= gurultu && !(t - (kd.sonOlay[an] || 0) < 10000);
      if (onemli) kd.sonOlay[an] = t;
      rc.cek = (rc.cek || 0) * f1 + (onemli ? A.cek : 0); rc.cT = t;
      rc.cek60 = (rc.cek60 || 0) * f60 + A.cek; rc.em60 = (rc.em60 || 0) * f60 + A.em; rc.yen60 = (rc.yen60 || 0) * f60 + A.yen; rc.ekl60 = (rc.ekl60 || 0) * f60 + A.ekl;
      rc.onem60 = (rc.onem60 || 0) * f60 + (onemli ? 1 : 0);
      rc.dikkat60 = (rc.dikkat60 || 0) * f60 + (A.cek >= q99 && A.cek >= gurultu ? 1 : 0); // %99 üstü: yalnız kartta sayılır
      if (onemli && Math.abs(pp - mid) <= 3 * Math.max(kd.adim, kd.taban)) { rc.sok = t; kdTakozHaber(pp, yn, A.cek, t); }
    }
    if (kd.evO.size > 20000) kd.evO.clear();
    // mikro yapı TEK kaynaktan (grafiğin borsası OKX; yoksa Bybit): birleşik defterin 'en iyi' fiyatı eşzamansız kaynaklardan yapay çapraz olabilir
    var tk = null, tkAd = ''; [['okxF', 'OKX'], ['bybit', 'Bybit']].some(function (x) { var fe = feeds[x[0]]; if (fe && fe.book.ok && fe.wsT && t - fe.wsT < 1500) { tk = kdTepe(fe.book, SEM.tick); tkAd = x[1]; } return !!tk; });
    if (tk) {
      var cur = { pb: tk.pb, qb: tk.qb, pa: tk.pa, qa: tk.qa }, ofi = kd.ofiO && kd.ofiKay === tkAd ? kdOfi(kd.ofiO, cur) : 0; kd.ofiO = cur; kd.ofiKay = tkAd; kd.bb = tk.pb; kd.ba = tk.pa;
      kd.ofi10 = kd.ofi10 * Math.exp(-dts / 10) + ofi; kd.ofiSn += ofi;
      var orta = (tk.pb + tk.pa) / 2;
      // canlı β: her 1 sn'de (Δorta, OFI_1sn) çifti üstel unutmalı EKK'ya (τ ≈ 10 dk) — R² ekranda güvenilirlik olarak
      if (!kd.regO) { kd.regO = orta; kd.regT = t; } else if (t - kd.regT >= 1000) { kd.reg.ekle(kd.ofiSn / 1e6, orta - kd.regO); kd.ofiSn = 0; kd.regO = orta; kd.regT = t; }
      var yay = Math.max(tk.pa - tk.pb, 1 / (SEM.tick || 1e8)), D = 0; for (var q = 0; q < 5; q++) D += ((tk.al[q] || [0, 0])[1] + (tk.sa[q] || [0, 0])[1]) / 10;
      kd.mikro = { kaynak: tkAd, ofi10: kd.ofi10, etki: kd.reg.beta() * kd.ofi10 / 1e6, r2: kd.reg.r2(), regN: kd.reg.n, D: D, denge: kdDenge(tk.al, tk.sa, yay), worta: kdAgirlikliOrta(tk.pb, tk.qb, tk.pa, tk.qa), yay: yay, bb: tk.pb, ba: tk.pa };
    }
    if (kd.iz.k.size > 12000) { var a0 = i0 * 2, a1 = (i0 + pr.n) * 2; kd.iz.k.forEach(function (x, k) { if ((k < a0 || k >= a1 || x.ham <= 0) && x.v < 1) kd.iz.k.delete(k); }); }
    var adim = kd.adim, r0 = Math.floor(C.pLo / adim) - 1, r1 = Math.ceil(C.pHi / adim) + 1, n = r1 - r0 + 1;
    var S2 = { r0: r0, n: n, adim: adim, al: new Float64Array(n), sat: new Float64Array(n), kAl: new Float64Array(n), kSat: new Float64Array(n), poc: -1 };
    if (kd.ayak) {
      // v55: tek geçişte kovalama — her ince işlem kovası bir kez okunup satırına eklenir (O(kova)). Eskiden her satır için ayrı
      // aralık taraması yapılıyordu; uzaklaştırınca ya da geçmişe kaydırınca satır × kova kadar iş çıkıp kareyi 100 ms+ donduruyordu.
      var en = 0, topla = function (A, hA, hS) { var ad = A.adim; A.k.forEach(function (r, i) { var q = Math.floor(i * ad / adim + 1e-9) - r0; if (q < 0 || q >= n) return; A.son(r, t); hA[q] += r.al; hS[q] += r.sat; }); };
      topla(kd.ayak, S2.al, S2.sat); topla(kd.kisa, S2.kAl, S2.kSat);
      for (var q = 0; q < n; q++) if (S2.al[q] + S2.sat[q] > en) { en = S2.al[q] + S2.sat[q]; S2.poc = q; }
      if (Math.random() < 0.02) { kd.ayak.buda(t, en * 1e-4); kd.kisa.buda(t, en * 1e-4); }
    }
    kd.satir = S2;
    var fy = sonFiyat.p;
    if (fy > 0) kdPinler().forEach(function (P) {
      if (!P.alarm) return; var yakin = Math.abs(fy - P.p) / P.p < 0.001, an = P.p.toFixed(8);
      if (yakin && !kd.alarmT[an]) { kd.alarmT[an] = 1; alarm('kademe', 'Kademeye geldi ' + fmtPx(P.p), (P.yon ? 'satış' : 'alış') + ' kademesi · şimdi ' + usd(kdTutar(P.p, P.yon)), P.yon ? T.bear : T.bull); }
      else if (!yakin && Math.abs(fy - P.p) / P.p > 0.003) delete kd.alarmT[an];
    });
  }
  /** ekran satırı r'nin (yon: 0 alış, 1 satış) toplamı: m taban kovadan; yaş = en büyük üyenin yaşı */
  function kdSatir(r, yon) {
    var o = { v: 0, ham: 0, yavas: 0, ilk: 0, en: 0 }, b0 = r * kd.m, iz = kd.kaba ? kd.izK : kd.iz;
    for (var b = b0; b < b0 + kd.m; b++) { var x = iz.k.get(b * 2 + yon); if (!x) continue; o.v += x.v; o.ham += x.ham; o.yavas += x.yavas; if (x.v > o.en) { o.en = x.v; o.ilk = x.ilk; } }
    return o;
  }
  function kdTutar(p, yon) { return kd.adim ? kdSatir(Math.floor(p / kd.adim), yon).v : 0; }
  function kdRec(p, yon) { if (!kd.adim) return null; var o = kdSatir(Math.floor(p / kd.adim), yon); return o.v > 0 ? o : null; }
  /** v53 KADEME ÇİZİMİ — ince, okunur, süzülmüş. Her satır bir fiyat kovası (~8 px); her çubuk şu süzgeçlerden geçer:
   *  1) kalıcılık: 0,5 sn'den genç kademe çizilmez (HFT titreşimi); güven = yerinde kalma süresi → saydamlık (soluk = yeni, parlak = oturmuş)
   *  2) ölçek: log-yüzdelik (kdLogBoy) — medyan kademe ≈ %25, görünen %99'luk ≈ %85; medyanın yarısından küçükler yalnız kökte nokta
   *  3) zaman: her kova ekranda τ = Yumuşatma ile gerçeğe yaklaşır (kare başına sıçrama yok)
   *  Çizgiler (2 px; duvar 3 px): yeşil = bekleyen alış, kırmızı = bekleyen satış. Uçtaki işaretler:
   *  turuncu kesik uzantı = ÇEKİLDİ (sıra dışı iptal, %99,9 üstü, işlemsiz), turuncu halka = fiyata yakın çekilme (0,6 sn)
   *  camgöbeği nokta = YENİLENİYOR (vuruldukça geri dolan: iceberg / kotasyon), beyaz nokta = DUVAR (büyük ve ≥ 30 sn yerinde)
   *  Sol ince şerit = İŞLEM DELTASI: o fiyatta son ~20 sn agresif alıcı (sağa, yeşil) ile agresif satıcının (sola, kırmızı) çarpışması.
   *  Üstte ince çubuk: ±10 kademe ağırlıklı defter dengesi. Fare sütundayken renklerin anlamı, satırdayken ölçüler cam kartta. */
  function kademeCiz(C, S) {
    kdVeri(C, S);
    var g = C.g, G = +S.gen || 110, x2 = C.xr - 2, sol = S.yasla === 'sol', x1 = x2 - G;
    var su = perf(), dt = kd.cizT ? Math.min(250, su - kd.cizT) : 16, tau = +S.yum, hareket = false, olayVar = false, t = simdi(), adim = kd.adim, m = kd.m;
    kd.cizT = su; kd.bolge = { x1: x1, x2: x2, yTop: C.yTop, yAlt: C.yAlt };
    if (!kd.hazir || !adim) return;
    var cAl = renkCoz(S.renkAl || '*bull'), cSat = renkCoz(S.renkSat || '*bear'), mid = sonFiyat.p || C.fiyat, cCek = T.amber, cYen = '#5FD4F4';
    var r0 = Math.floor(C.pLo / adim), r1 = Math.ceil(C.pHi / adim), L = [], vs = [], lg = [], iz = kd.kaba ? kd.izK : kd.iz;
    for (var r = r0; r <= r1; r++) for (var yon = 0; yon < 2; yon++) {
      var b0 = r * m, o = { v: 0, ham: 0, ilk: 0, r: null, cek: 0, cek60: 0, em60: 0, yen60: 0, ekl60: 0, sok: 0, onem60: 0, dik60: 0 }, en = 0;
      for (var b = b0; b < b0 + m; b++) {
        var x = iz.k.get(b * 2 + yon); if (!x) continue; if (iz.kay(x, dt, tau)) hareket = true;
        o.v += x.v; o.ham += x.ham; if (x.v > en) { en = x.v; o.ilk = x.ilk; o.r = x; }
        if (x.cek) o.cek += x.cek * Math.exp(-(t - (x.cT || t)) / 1000);
        o.cek60 += x.cek60 || 0; o.em60 += x.em60 || 0; o.yen60 += x.yen60 || 0; o.ekl60 += x.ekl60 || 0; o.onem60 += x.onem60 || 0; o.dik60 += x.dikkat60 || 0; if (x.sok > o.sok) o.sok = x.sok;
      }
      if (o.v > 1 || o.cek > 1) { L.push([r, yon, o]); if (o.v > 1) { vs.push(o.v); lg.push(Math.log(o.v)); } }
    }
    vs.sort(function (a, b2) { return a - b2; });
    var med = vs.length ? vs[vs.length >> 1] : 1, q99 = vs.length ? vs[Math.min(vs.length - 1, Math.floor(vs.length * 0.99))] : 1, Z = new KdZ(lg);
    kdKalibre(); // hacim profili yalnız fare kartı açılınca hesaplanır (kdIpucu) — yakınlaştırırken her karede yeniden kurulmaz
    var satY = function (r) { var a = C.y((r + 1) * adim), b2 = C.y(r * adim); return [Math.min(a, b2), Math.abs(b2 - a)]; };
    var DW = 14, xD1 = sol ? x2 - DW : x1, xDm = xD1 + DW / 2; // işlem deltası şeridi: sütunun grafik tarafında
    var kok = sol ? x1 : x2, yonX = sol ? 1 : -1, dW = G - DW - 6; // kök kenarı, büyüme yönü, çubuk alanı
    var rbb = kd.bb > 0 ? Math.floor(kd.bb / adim) : null, rba = kd.ba > 0 ? Math.floor(kd.ba / adim) : null;
    g.save(); g.setLineDash([]);
    // işlem deltası şeridi: orta çizgi + satır başına ±yarım şerit
    var S2 = kd.satir;
    if (S2 && S2.adim === adim) {
      var dmax = 0, D = []; for (var q = 0; q < S2.n; q++) { var dd = kdDelta(S2.kAl[q], S2.kSat[q]); D.push(dd); if (Math.abs(dd.net) > dmax) dmax = Math.abs(dd.net); }
      if (dmax > 0) D.forEach(function (dd, q) {
        if (!dd.top) return; var yy = satY(S2.r0 + q); if (yy[0] + yy[1] < C.yTop + 12 || yy[0] > C.yAlt) return;
        var w = (DW / 2 - 1) * Math.sqrt(Math.abs(dd.net) / dmax); g.fillStyle = notr(0.25); g.fillRect(Math.round(xDm) - 0.5, yy[0] + yy[1] / 2 - 1, 1, 2); if (w < 0.6) return;
        g.fillStyle = rgba(dd.net >= 0 ? cAl : cSat, 0.35 + 0.6 * Math.abs(dd.d)); g.fillRect(dd.net >= 0 ? xDm + 0.5 : xDm - 0.5 - w, yy[0] + yy[1] / 2 - 1, w, 2);
      });
    }
    var fr = kd.fare && kd.fare.x >= x1 - 4 && kd.fare.x <= x2 + 2 ? Math.floor(C.api.coordinateToPrice(kd.fare.y) / adim) : null, frRec = null, balina = [];
    L.forEach(function (q) {
      var r = q[0], y2 = q[1], o = q[2], yy = satY(r); if (yy[0] + yy[1] < C.yTop + 12 || yy[0] > C.yAlt) return;
      var yc = Math.round(yy[0] + yy[1] / 2), c = y2 ? cSat : cAl, yas = t - o.ilk, z = o.v > 1 ? Z.z(Math.log(o.v)) : -9, enIyi = (y2 && r === rba) || (!y2 && r === rbb);
      var ak = kdAktor({ v: o.v, z: z, omur: yas, onem60: o.onem60, cek60: o.cek60, em60: o.em60, yen60: o.yen60, ekl60: o.ekl60, yakin: Math.abs((r + 0.5) * adim - mid) <= 3 * adim, enIyi: enIyi, yon: y2 });
      if (fr === r) { frRec = frRec || {}; frRec[y2] = { o: o, z: z, ak: ak, yas: yas }; }
      var guv = enIyi ? 1 : kdGuven(yas), ucX = kok;
      if (o.v > 1 && guv > 0) {
        if (o.v < med * 0.5 && !enIyi) { g.fillStyle = rgba(c, 0.18 + 0.3 * guv); g.fillRect(kok + (sol ? 0 : -2), yc - 0.5, 2, 1); } // küçük kademe: yalnız kökte nokta
        else {
          var duvar = ak === 'balina' && (!o.r || kdVarlik(o.r) >= 0.6), len = Math.max(3, dW * kdLogBoy(o.v, med, q99)), h = duvar ? 3 : 2;
          ucX = kok + yonX * len; g.fillStyle = rgba(c, 0.25 + 0.7 * guv); g.fillRect(Math.min(kok, ucX), yc - h / 2, len, h);
          if (S.emilim && o.em60 > 1) { var ep = Math.min(0.7, o.em60 / (o.em60 + o.v)); g.fillStyle = rgba(c, 1); g.fillRect(Math.min(kok, kok + yonX * len * ep), yc + h / 2, len * ep, 1); } // emilen pay: alt kenarda parlak çizgi
          if (enIyi && S.mm !== false) { g.fillStyle = rgba(c, 1); g.fillRect(sol ? kok : kok - 1, yc - 3, 1, 6); } // en iyi alış / satış: kökte çentik (piyasa yapıcının kıskacı)
          if (duvar) { g.beginPath(); g.arc(ucX, yc, 2.6, 0, 6.2832); g.fillStyle = T.acik ? '#1A2333' : '#F4F7FF'; g.fill(); balina.push([o.v, yc, ucX, c, yas, (r + 0.5) * adim, y2, z, o]); }
          else if (ak === 'iceberg' || o.yen60 > 0.25 * o.v) { g.beginPath(); g.arc(ucX, yc, 2.2, 0, 6.2832); g.fillStyle = cYen; g.fill(); }
        }
      }
      // çekilen: uçtan dışarı turuncu kesik uzantı, τ = 1 sn söner
      if (S.olay !== false && o.cek > 1) {
        var gl = Math.max(6, 0.6 * dW * kdLogBoy(o.cek, med, q99)), al = Math.min(0.95, 0.3 + o.cek / Math.max(1, o.v + o.cek));
        g.strokeStyle = rgba(cCek, al); g.lineWidth = 1.5; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(ucX, yc + 0.5); g.lineTo(ucX + yonX * gl, yc + 0.5); g.stroke(); g.setLineDash([]);
        if (o.cek > o.v * 0.05) olayVar = true;
      }
      var sy = t - o.sok; if (o.sok && sy < 600) { var sa = 1 - sy / 600; g.strokeStyle = rgba(cCek, sa); g.lineWidth = 1.5; g.beginPath(); g.arc(ucX, yc, 3 + 5 * (1 - sa), 0, 6.2832); g.stroke(); olayVar = true; }
    });
    balina.sort(function (a, b2) { return b2[0] - a[0]; }); kdGecmisYaz(balina, t);
    // üstte ince denge çubuğu (yazısız): ±10 kademe ağırlıklı (B − A)/(B + A)
    var M2 = kd.mikro;
    if (M2) { var pa = (M2.denge + 1) / 2, yg = C.yTop + 5; g.fillStyle = rgba(cAl, 0.85); g.fillRect(x1, yg, G * pa, 2); g.fillStyle = rgba(cSat, 0.85); g.fillRect(x1 + G * pa, yg, G * (1 - pa), 2); g.fillStyle = T.text; g.fillRect(Math.round(x1 + G * 0.5) - 0.5, yg - 2, 1, 6); }
    if (fr !== null) { var yh = satY(fr); g.fillStyle = notr(0.08); g.fillRect(x1 - 4, yh[0], G + 6, Math.max(1, yh[1])); }
    kd.cAl = cAl; kd.cSat = cSat;
    kdPinler().forEach(function (P) { kdIsin(C, P, true, x1); });
    if (kd.sec && !kdPinli(kd.sec.p)) kdIsin(C, kd.sec, false, x1);
    g.restore();
    kdIpucu(C, fr, frRec, x1);
    if (kd.kart && su - kd.kartT > 250) kdKartYaz();
    if (kd.temas && kd.sec) kdTemasCiz(C);
    if (hareket) kdAnim(150); else if (olayVar) kdAnim(60); // v53: yumuşatma karesi 6–7 kare/sn (göz farkı yok, işlemci yükü üçte bir az)
  }
  /** fare kartı: satırın ölçüleri ya da üst çizginin mikro yapı özeti */
  var AKTOR_AD = { balina: 'Balina duvarı', iceberg: 'Iceberg (gizli, yenileniyor)', takoz: 'Takoz / spoof (çekip koyuyor)', mm: 'Piyasa yapıcı kotasyonu', alici: 'Alıcı birikimi', satici: 'Satıcı birikimi' };
  function kdIpucu(C, fr, frRec, x1) {
    var f = kd.fare, ust = f && f.y <= C.yTop + 14 && f.x >= x1 - 4, icinde = f && f.x >= x1 - 4 && f.x <= kd.bolge.x2 + 2 && f.y > C.yTop + 14 && f.y < C.yAlt;
    if (!f || (!ust && !icinde)) { if (kd.ip) { kd.ip.remove(); kd.ip = null; } return; }
    var host = cizimKatman && cizimKatman.parentNode; if (!host) return;
    if (!kd.ip) { kd.ip = el('div', 'lie-cam lie-kdk lie-kdip'); host.appendChild(kd.ip); }
    var sat = function (a, b, c) { return '<div class="kv"><span>' + a + '</span><b' + (c ? ' style="color:' + c + '"' : '') + '>' + b + '</b></div>'; }, h = '';
    if (ust && kd.mikro) {
      var M = kd.mikro, bp = mid0() > 0 ? M.etki / mid0() * 1e4 : 0;
      h = '<div class="kb"><b>Defter dengesi</b><em>' + M.kaynak + ' · 100 ms</em></div>' + sat('Dengesizlik (10 kademe, ağırlıklı)', (M.denge >= 0 ? 'alış +' : 'satış ') + Math.round(M.denge * 100) + '%', M.denge >= 0 ? 'var(--l-b)' : 'var(--l-r)') +
        sat('Akış dengesizliği OFI · 10 sn', (M.ofi10 >= 0 ? '+' : '−') + usd(Math.abs(M.ofi10))) + sat('OFI ile açıklanan kayma', (bp >= 0 ? '+' : '') + bp.toFixed(1) + ' bp') + sat('Açıklama gücü (R², canlı)', M.regN > 60 ? '%' + Math.round(M.r2 * 100) : 'ölçülüyor') +
        sat('Ağırlıklı orta', fmtPx(M.worta)) + sat('Yayılım', fmtPx(M.yay)) + '<div class="ke">Dengesizlik yalnız ~1 sn ilerisi için bilgi taşır (ilk canlı ölçüm, OKX BTC: 1 sn sonrası yön isabeti ~%70, 5 sn\'de zayıf). OFI fiyatı öngörmez, eşzamanlı baskıyı ölçer.</div>';
    } else if (!frRec) {
      var an = function (sw, a, b) { return '<div class="kv"><span><i class="kd-sw" style="' + sw + '"></i>' + a + '</span><b style="font-weight:500;color:var(--l-s)">' + b + '</b></div>'; };
      h = '<div class="kb"><b>Renklerin anlamı</b><em>satıra gel: ölçüler</em></div>' +
        an('background:var(--l-b);height:2px', 'Bekleyen alış', 'yeşil çizgi') + an('background:var(--l-r);height:2px', 'Bekleyen satış', 'kırmızı çizgi') +
        an('background:var(--l-t);height:2px;opacity:.35', 'Soluk = yeni', 'parlak = oturmuş') + an('background:var(--l-t);height:6px;width:6px;border-radius:50%', 'Duvar', '≥ 30 sn, büyük') +
        an('background:#5FD4F4;height:5px;width:5px;border-radius:50%', 'Yenileniyor', 'iceberg') + an('border-top:2px dashed ' + T.amber + ';height:0', 'Çekildi', 'işlemsiz iptal') +
        an('background:linear-gradient(90deg,var(--l-r) 50%,var(--l-b) 50%);height:2px', 'Sol şerit', 'işlem deltası') +
        '<div class="ke">Çubuk boyu logaritmik: medyan kademe ~¼, en büyükler tam boy. 0,5 sn\'den kısa duran emir çizilmez. Sol şerit: o fiyatta son ~20 sn\'de agresif alıcı (sağa) ile satıcının (sola) farkı.</div>';
    } else {
      [1, 0].forEach(function (y2) {
        var e = frRec[y2]; if (!e) return; var o = e.o;
        h += '<div class="kb"><i style="background:' + (y2 ? 'var(--l-r)' : 'var(--l-b)') + '"></i><b>' + (y2 ? 'Satış' : 'Alış') + ' · ' + fmtPx((fr + 0.5) * kd.adim) + '</b><em>' + AKTOR_AD[e.ak] + '</em></div>' +
          sat('Aktif (bekleyen)', usd(o.v)) + sat('Çekilen · 1 dk', o.cek60 > 1 ? usd(o.cek60) : '—') + (o.dik60 >= 0.5 ? sat('Büyük çekilme (%99 üstü)', Math.round(o.dik60) + (o.onem60 >= 0.5 ? ' · sıra dışı ' + Math.round(o.onem60) : ''), o.onem60 >= 0.5 ? T.amber : null) : '') + sat('Emilen · 1 dk', o.em60 > 1 ? usd(o.em60) : '—') +
          (o.yen60 > 1 ? sat('Yenilenen · 1 dk', usd(o.yen60)) : '') + sat('Büyüklük', (e.z >= 0 ? '+' : '') + e.z.toFixed(1) + 'σ') + sat('Duruyor', e.yas >= 60000 ? Math.floor(e.yas / 60000) + ' dk' : Math.round(e.yas / 1000) + ' sn');
      });
    }
    if (kd.ip.__h !== h) { kd.ip.__h = h; kd.ip.innerHTML = h; }
    var w = 214; kd.ip.style.width = w + 'px'; kd.ip.style.left = Math.max(8, x1 - w - 14) + 'px'; kd.ip.style.top = clamp(f.y - 30, C.yTop + 6, Math.max(C.yTop + 6, C.yAlt - kd.ip.offsetHeight - 6)) + 'px';
  }
  function mid0() { return sonFiyat.p || 0; }
  /** kademe kendi hızında çizer: yumuşatma sürerken 15 kare/sn, yalnız sönen işaret varsa 2,5 kare/sn; durgunken hiç */
  function kdAnim(ms) { if (kd.animZ) return; kd.animZ = setTimeout(function () { kd.animZ = 0; kdYenile(); }, ms); }
  function kdYenile() { (typeof requestAnimationFrame === "function" ? requestAnimationFrame : setTimeout)(kdKatmanCiz); }
  /** fiyata 3 kademe yakın büyük çekilme: kayan yazıya bir satır (aynı fiyat 90 sn'de bir) */
  function kdTakozHaber(p, yon, usdv, t) {
    var k = (yon ? 's' : 'a') + Math.round(p / Math.max(kd.adim, kd.taban)); kd.tkz = kd.tkz || {}; if (kd.tkz[k] && t - kd.tkz[k] < 90000) return; kd.tkz[k] = t;
    if (usdv < esikUsd(400000)) return;
    akisEkle({ metin: SEM.base + ' · takoz çekildi: ' + (yon ? 'satış ' : 'alış ') + usd(usdv) + ' @ ' + fmtPx(p) + ' (fiyata çok yakın, eşleşmeden geri alındı)', renk: T.amber, tur: 'gosterge', sem: SEM.base, onem: 1 });
  }
  /** son 200 mumun hacim profili (ekran satırı adımında), yeni mumda yenilenir */
  function kdProfilHazirla(adim) {
    var key = bars.length + ':' + adim + ':' + (bars.length ? bars[bars.length - 1].t : 0);
    if (kd.profilN === key) return; kd.profilN = key;
    kd.profil = bars.length > 20 ? kdHacimProfili(bars, adim, 200, mumHacim) : null;
  }
  /** balina geçmişi: sembol başına, ekranda görülen balina duvarları (fiyat, yön, ilk, son). Kalibrasyonun ham verisi. Tarayıcıda saklanır. */
  function kdGecmisYukle() {
    if (kd.gecmis && kd.gecmis.sem === SEM.base) return kd.gecmis;
    var l = []; try { l = JSON.parse(localStorage.getItem('lie.kdGecmis.' + SEM.base) || '[]'); } catch (e) { l = []; }
    kd.gecmis = { sem: SEM.base, l: Array.isArray(l) ? l : [] }; kd.kalibN = -1; return kd.gecmis;
  }
  function kdGecmisYaz(balina, t) {
    var G = kdGecmisYukle(), deg = false;
    balina.slice(0, 4).forEach(function (b) {
      var p = b[5], v = G.l.filter(function (x) { return x.y === b[6] && Math.abs(x.p - p) / p < 0.0015; })[0];
      if (v) { if (t - v.son > 1000) { v.son = t; v.tepe = Math.max(v.tepe, b[0]); deg = true; } } else { G.l.push({ p: p, y: b[6], ilk: t - b[4], son: t, tepe: b[0] }); deg = true; }
    });
    if (G.l.length > 150) G.l.splice(0, G.l.length - 150);
    if (deg && t - kd.gecmisT > 30000) { kd.gecmisT = t; try { localStorage.setItem('lie.kdGecmis.' + SEM.base, JSON.stringify(G.l)); } catch (e) { /* kota */ } }
  }
  /** kalibrasyon: geçmişteki her balina duvarı, göründüğü andan sonraki mumlarda (son 200) sınandı mı, tuttu mu? Yön başına Beta özeti. */
  function kdKalibre() {
    var G = kdGecmisYukle(), key = bars.length + ':' + (bars.length ? bars[bars.length - 1].t : 0) + ':' + G.l.length;
    if (kd.kalibN === key || bars.length < 30) return; kd.kalibN = key;
    var atr = kdAtr(bars), say = [[0, 0], [0, 0]], i0 = Math.max(0, bars.length - 200);
    G.l.forEach(function (w) {
      var j = i0; while (j < bars.length && bars[j].t < w.ilk + tzOff) j++; if (j >= bars.length - 1) return;
      var T2 = kdTemas(bars.slice(Math.max(0, j - 1)), w.p, { n: 200, atr: atr });
      var ilkT = T2.liste.filter(function (x) { return x.sonuc === 'tuttu' || x.sonuc === 'kirildi'; })[0]; // duvarın ilk sınavı
      if (ilkT) say[w.y][ilkT.sonuc === 'tuttu' ? 0 : 1]++;
    });
    kd.kalib = { al: kdOran(say[0][0], say[0][1]), sat: kdOran(say[1][0], say[1][1]) };
  }
  /** seçili kademenin son 200 mumdaki temasları grafikte: ● tuttu, × kırıldı, ○ sürüyor */
  function kdTemasCiz(C) {
    var g = C.g, T2 = kd.temas, c = kd.sec.yon ? (kd.cSat || T.bear) : (kd.cAl || T.bull), y = C.y(kd.sec.p); if (!sonlu(y)) return;
    T2.liste.forEach(function (o) {
      var x = C.x(o.t); if (!sonlu(x) || x < 0 || x > C.xr) return;
      g.strokeStyle = o.sonuc === 'kirildi' ? T.amber : c; g.fillStyle = c; g.lineWidth = 1.4;
      if (o.sonuc === 'tuttu') { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
      else if (o.sonuc === 'kirildi') { g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke(); }
      else { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke(); }
    });
  }
  /** yalnız kademe tuvali: son grafik bağlamıyla (C) yeniden çizer. Grafik kayınca ana çizim zaten bunu da çağırır. */
  function kdKatmanCiz() {
    var C = kd.sonC, I = kd.sonI; if (!C || !I || !kdCtx || gizliMi() || !aktifMi()) return;
    var g = kdCtx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, kdTuval.width, kdTuval.height); g.setTransform(kd.dpr || 1, 0, 0, kd.dpr || 1, 0, 0);
    var C2 = Object.create(C); C2.g = g;
    katman(g, 'Kademe', function () { gstCiz(C2, I); });
  }
  function kdPinli(p) { return kdPinler().some(function (P) { return Math.abs(P.p - p) < 1e-9 * Math.max(1, p); }); }
  function kdIsin(C, P, pinli, x1) {
    var g = C.g, y = C.y(P.p); if (!sonlu(y) || y < C.yTop || y > C.yAlt) return;
    var c = P.yon ? (kd.cSat || T.bear) : (kd.cAl || T.bull), v = kdTutar(P.p, P.yon), yc = Math.round(y) + 0.5;
    var gr = g.createLinearGradient(0, 0, x1 - 6, 0); var ust = pinli && kd.fareP === P; gr.addColorStop(0, rgba(c, ust ? 0.35 : 0.08)); gr.addColorStop(0.35, rgba(c, pinli ? 0.75 : 0.55)); gr.addColorStop(1, rgba(c, 1));
    g.strokeStyle = gr; g.lineWidth = ust ? 2 : 1.2; g.setLineDash(pinli ? [] : [3, 3]); g.beginPath(); g.moveTo(0, yc); g.lineTo(x1 - 6, yc); g.stroke(); g.setLineDash([]);
    g.fillStyle = c; g.beginPath(); g.arc(x1 - 6, yc, pinli ? 2.5 : 2, 0, Math.PI * 2); g.fill();
    if (pinli) { g.font = '500 9px ' + T.font; g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillStyle = c; g.fillText(fmtPx(P.p) + (v > 1 ? ' · ' + usd(v) : '') + (ust ? '  · tıkla: iğneyi kaldır' : ''), x1 - 12, yc - 2); }
  }
  /** grafiğe tıklama: kademe sütunundaysa seç (kart açılır) ve true döner; değilse açık seçimi kapatır */
  function kdTikla(k) {
    var B = kd.bolge, C = sonC;
    if (!B || !C || !kd.adim || !ui.gst.some(function (I) { return I.tur === 'kademe' && !I.gizli; })) return false;
    var Pn = kdPinYakin(k); if (Pn && kd.pinD > 2.5 && vurus(k.x, k.y)) Pn = null; // tam ışının üstü iğnenin, biraz uzağı çizimin
    if (Pn) { ui.kdPin[SEM.base] = kdPinler().filter(function (x) { return x !== Pn; }); kd.fareP = null; uiKaydet(); if (kd.sec && Math.abs(kd.sec.p - Pn.p) < 1e-9 * Math.max(1, Pn.p)) kdSecKapat(); anlat('kdpin' + simdi(), 'İğne kaldırıldı · ' + fmtPx(Pn.p), T.soluk, 1, 4000); kdYenile(); return true; }
    if (k.x >= B.x1 - 4 && k.x <= B.x2 + 2 && k.y >= B.yTop && k.y <= B.yAlt) {
      var p = C.api.coordinateToPrice(k.y); if (!isFinite(p)) return false;
      var r = Math.floor(p / kd.adim), pc = (r + 0.5) * kd.adim, b = kdSatir(r, 0), a = kdSatir(r, 1);
      var yon = a.v > b.v ? 1 : b.v > 1 ? 0 : pc > (sonFiyat.p || 0) ? 1 : 0;
      kd.sec = { p: pc, yon: yon, t: simdi() }; kd.temas = kdTemas(bars, pc, { n: 200 }); kdKartAc(); kdYenile(); return true;
    }
    if (kd.sec) { kdSecKapat(); kdYenile(); }
    return false;
  }
  /** iğneli ışına yakın tıklama / gezinme: 5 px içindeki iğne */
  function kdPinYakin(k) {
    var C = sonC, B = kd.bolge; if (!C || !B || k.x >= B.x1 - 4) return null;
    var en = null, d0 = 5; kdPinler().forEach(function (P) { var y = C.y(P.p); if (sonlu(y) && Math.abs(y - k.y) <= d0) { d0 = Math.abs(y - k.y); en = P; } });
    kd.pinD = d0; return en;
  }
  function kdSecKapat() { kd.sec = null; kd.temas = null; if (kd.kart) { var e = kd.kart; kd.kart = null; e.classList.add('kapan'); setTimeout(function () { e.remove(); }, 160); } }
  function kdKartAc() {
    var host = cizimKatman && cizimKatman.parentNode; if (!host) return;
    if (!kd.kart) { kd.kart = el('div', 'lie-cam lie-kdk'); kd.kart.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); }); host.appendChild(kd.kart); }
    kdKartYaz();
  }
  function kdKartYaz() {
    var K = kd.kart, P = kd.sec, C = sonC, B = kd.bolge; if (!K || !P || !C || !B) return;
    kd.kartT = perf();
    var rec = kdRec(P.p, P.yon), kar = kdRec(P.p, 1 - P.yon), H = kd.satir, q = H ? Math.floor(P.p / kd.adim) - H.r0 : -1, al = q >= 0 && H && q < H.n ? H.al[q] : 0, sat = q >= 0 && H && q < H.n ? H.sat[q] : 0;
    var pin = kdPinli(P.p), Pk = kdPinler().filter(function (x) { return Math.abs(x.p - P.p) < 1e-9 * Math.max(1, P.p); })[0], yas = rec ? Math.round((simdi() - rec.ilk) / 1000) : 0;
    var vur = q >= 0 && H && q < H.n ? (P.yon ? H.kAl[q] : H.kSat[q]) : 0, em = rec && vur > 0 ? akEmilim(vur, rec.yavas, rec.ham) : 0;
    var c = P.yon ? 'var(--l-r)' : 'var(--l-b)', uz = sonFiyat.p > 0 ? (P.p / sonFiyat.p - 1) * 100 : 0;
    var satir = function (a, b) { return '<div class="kv"><span>' + a + '</span><b>' + b + '</b></div>'; };
    K.innerHTML = '<div class="kb"><i style="background:' + c + '"></i><b>' + fmtPx(P.p) + '</b><em>' + (uz >= 0 ? '+' : '') + uz.toFixed(2) + '%</em></div>' +
      satir(P.yon ? 'Satış kademesi' : 'Alış kademesi', rec ? usd(rec.v) : '—') + (kar && kar.v > 1 ? satir('Karşı taraf', usd(kar.v)) : '') +
      satir('Duruyor', yas >= 60 ? Math.floor(yas / 60) + ' dk ' + (yas % 60) + ' sn' : yas + ' sn') + satir('Gerçekleşen (10 dk)', usd(al) + ' / ' + usd(sat)) +
      (em >= 3 ? '<div class="ke" style="color:' + c + '">Emilim: çarpan hacim ' + em.toFixed(1) + '× ama kademe erimiyor</div>' : '') +
      (function () {
        var T2 = kd.temas; if (!T2) return '';
        kdProfilHazirla(kd.adim); var O = T2.oran, PR = kd.profil, hv = PR ? PR.ust(P.p) : 0, Zl = [], vr = rec && rec.r ? kdVarlik(rec.r) : 0;
        kd.iz.k.forEach(function (x) { if (x.ham > 0 && Zl.length < 2000) Zl.push(Math.log(x.ham)); });
        var gc = rec ? kdGuc(new KdZ(Zl).z(Math.log(Math.max(1, rec.v / Math.max(1, kd.m)))), yas * 1000, vr || 1, O.alt, hv) : 0;
        return satir('Son 200 mum', (T2.tuttu + T2.kirildi + T2.belirsiz) + ' temas · ' + T2.tuttu + ' tuttu · ' + T2.kirildi + ' kırıldı') +
          (O.n ? satir('Tutma olasılığı', '%' + Math.round(O.ort * 100) + ' (en az %' + Math.round(O.alt * 100) + ')') : '') +
          satir('Hacim düğümü', hv >= 0.6 ? 'güçlü' : hv >= 0.3 ? 'orta' : 'zayıf') + (rec ? satir('Güç', gc + ' / 100') : '');
      })() +
      '<div class="kd"><button data-k="pin" class="' + (pin ? 'ac' : '') + '">' + (pin ? 'İğneli' : 'İğnele') + '</button><button data-k="alarm" class="' + (Pk && Pk.alarm ? 'ac' : '') + '"' + (pin ? '' : ' disabled') + '>Haber ver</button><button data-k="kapat">Kapat</button></div>';
    var y = C.y(P.p), w = 200, x = Math.max(8, B.x1 - w - 14), top = clamp((sonlu(y) ? y : 0) - 40, C.yTop + 6, Math.max(C.yTop + 6, C.yAlt - 150));
    K.style.left = x + 'px'; K.style.top = top + 'px'; K.style.width = w + 'px';
    K.querySelectorAll('button').forEach(function (b) { b.onclick = function () {
      var k = b.getAttribute('data-k'), L = kdPinler();
      if (k === 'pin') { if (pin) ui.kdPin[SEM.base] = L.filter(function (x) { return Math.abs(x.p - P.p) >= 1e-9 * Math.max(1, P.p); }); else L.push({ p: P.p, yon: P.yon, t: simdi(), alarm: false }); uiKaydet(); }
      else if (k === 'alarm' && Pk) { Pk.alarm = !Pk.alarm; uiKaydet(); }
      else if (k === 'kapat') { kdSecKapat(); kdYenile(); return; }
      kdKartYaz(); kdYenile();
    }; });
  }
