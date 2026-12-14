// ===================== EVRİM · Tierra + Avida katmanı (saf hesap, DOM yok) =====================
// Hücreler aynen kalır (hucre.js: reseptör, iyon kanalı, kalsiyum, mitokondri, çekirdek, sinaps). Bu katman onları bir
// POPÜLASYON yapar ve doğal seçilime sokar:
//  TIERRA  → sınırlı yer (en çok N hücre), enerji ekonomisi, bölünme (çocuk = ebeveynin fizyolojisinin kopyası + mutasyonlu
//            genom), ölüm (enerji biterse), biçici (yer dolunca en az enerjili ölür), göçmen (popülasyon çok küçülürse).
//  AVIDA   → enerji DOĞRULANABİLİR GÖREVLERDEN gelir. Her hücre genomundaki tek görevi tahmin eder; sonuç defterin kendisinden
//            kesin ölçülür. Ödül = tabana göre bilgi kazancı (bit): log2(p_gerçekleşen / taban_gerçekleşen). Taban, o görevin
//            o ana kadarki görülme oranıdır; yazı-tura ya da taban kadar bilen hücre 0 kazanır, maliyeti öder, sönümlenir.
// Görevler (hepsi 20 BTC ötelemeden sonra, hücrenin kendi hacim ufku H içinde ölçülür; öteleme uzlaşı gecikmesi yapaylığını atar):
//   yön       fiyat yükselir mi                                    (önceki ölçümler: bu ufukta neredeyse gürültü)
//   oynaklık  |Δfiyat| hücrenin geçmiş medyanının üstünde mi        (oynaklık kümelenir: öğrenilebilir olması beklenir)
//   hız       sonraki H BTC işlem geçmiş medyandan kısa sürede mi   (etkinlik kümelenir)
//   çekilme   alıcı alanındaki etkin derinlik %20'den çok azalır mı
// Geleceğe bakış yok: tahmin t anında kaydedilir; etiket ancak hacim pencere sonuna ulaşınca, o ana kadarki veriyle hesaplanır;
// medyanlar ve taban oranı etiketten SONRA güncellenir.
var EVRIM = (function () {
  'use strict';
  var GOREVLER = [
    { kod: 'yon', ad: 'yön', aciklama: 'öteleme sonrası H BTC içinde fiyat yükselir mi' },
    { kod: 'oyn', ad: 'oynaklık', aciklama: '|Δfiyat| geçmiş medyanının üstünde mi' },
    { kod: 'hiz', ad: 'hız', aciklama: 'sonraki H BTC işlem medyandan kısa sürede mi gelir' },
    { kod: 'cek', ad: 'çekilme', aciklama: 'alıcı alanındaki ham derinlik %20+ azalır mı' },
    { kod: 'hedef', ad: 'likidite hedefi', aciklama: 'fiyat önce üstteki mi alttaki en büyük likiditeye mi gider' }
  ];
  var OZ_AD = ['sabit', 'V yön', '|V|', 'etkinlik log(G/Ḡ)', 'Ca', 'emilim A', 'ROS', 'hasar', 'hayalet doluluğu', 'fiyat tepkisi λ·F̄'];
  // maliyet önceden konmuş kuralla: becerisiz (0 bit), ufku 50 BTC olan hücre olağan hızda (~800 BTC/dk → 9 600 tahmin/saat,
  // ağırlık 5/50) ~45 dakikada ölür: 1 / (0,1 · 9 600 · 0,75) ≈ 0,0015 bit/tahmin. İlk sürümde 0,02 idi: gerçek veride ulaşılabilen
  // becerinin (≤ 0,01 bit) üstünde kaldığı için herkes ölüyor, popülasyon göçmen tabanında eğitimsiz hücrelerle dönüyordu.
  // dolar ekonomisi (ekonomi: 'dolar', gorevler: ['hedef']): başlangıç $1 000, bölünme $2 000; yaşam bedeli becerisiz hücreyi
  // olağan hızda ~45 dakikada fakirleştirir (uyku eşiği %30); seçici mutasyon $50, onarım $20.
  var EKONOMI_DOLAR = { ekonomi: 'dolar', gorevler: ['hedef'], baslangic: 1000, dogum: 2000, yasamDolar: 1.7, secimBedeli: 50, onarimBedeli: 20 };
  var VARSAYILAN = { N: 64, enAz: 16, baslangic: 1, dogum: 2, maliyet: 0.0015, kadans: 5, oteleme: 20, mutasyon: 0.15, gorevDegis: 0.05, enAzPuan: 20, kip: 'evrim' };
  var GEN_SUREKLI = ['hill', 'tauM', 'tauCa', 'kappa', 'H', 'eta', 'duyar'];

  function kirp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sig(z) { return 1 / (1 + Math.exp(-kirp(z, -30, 30))); }
  /** tohumlu rastgele (xorshift32): aynı tohum → aynı evrim */
  function Rastgele(tohum) { var x = (tohum >>> 0) || 1; var r = function () { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; r.normal = function () { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()); }; return r; }

  function Populasyon(HUCRE, ayar) {
    var a = Object.assign({}, VARSAYILAN, ayar || {});
    a.enAz = Math.min(a.enAz, a.N); // enAz > N olursa biçici ve göçmen her çerçevede birbirini döndürür (hiçbir hücre yaşayamaz)
    var o = HUCRE.Organizma(), rnd = Rastgele(a.tohum || 7);
    var P = { H: HUCRE, a: a, org: o, rnd: rnd, sonrakiV: 0, nesilEn: 0, sayac: { dogum: 0, olum: 0, bicilen: 0, gocmen: 0, puan: 0 }, kayitlar: [], gercek: bosIstatistik(), secim: bosIstatistik(), olay: [] };
    o.noron = [];
    for (var i = 0; i < a.N; i++) o.noron.push(yeniHucre(P, rastgeleGenom(P, HUCRE), null));
    return P;
  }
  function bosIstatistik() { var s = {}; GOREVLER.forEach(function (g) { s[g.kod] = { n: 0, bit: 0 }; }); return s; }

  function rastgeleGenom(P, HUCRE) {
    var r = P.rnd, b0 = Math.floor(r() * 20), gen = { b0: b0, b1: Math.min(40, b0 + 1 + Math.floor(r() * 15)), kitap: r() > 0.1, akis: r() > 0.1 };
    if (!gen.kitap && !gen.akis) gen.akis = true;
    var S = { hill: [1, 3], tauM: [0.5, 8], tauCa: [5, 120], kappa: [0.2, 3], H: [5, 400], eta: [0.005, 0.08], duyar: [0.05, 0.6] };
    for (var k in S) gen[k] = Math.exp(Math.log(S[k][0]) + r() * (Math.log(S[k][1]) - Math.log(S[k][0])));
    gen.H = Math.min(gen.H, 200);
    var izin = P.a.gorevler || ['yon', 'oyn', 'hiz', 'cek']; gen.gorev = izin[Math.floor(r() * izin.length)];
    return gen;
  }
  /** mutasyon: sürekli genler log-normal (σ), alıcı alan ±1 bp kayar, bayraklar nadiren döner, görev %5 olasılıkla değişir */
  function mutasyon(P, g, sigmaKat) {
    var r = P.rnd, y = Object.assign({}, g), s = P.a.mutasyon * (sigmaKat || 1), S = { hill: [1, 3], tauM: [0.5, 8], tauCa: [5, 120], kappa: [0.2, 3], H: [5, 200], eta: [0.005, 0.08], duyar: [0.05, 0.6] };
    GEN_SUREKLI.forEach(function (k) { y[k] = kirp(y[k] * Math.exp(s * r.normal()), S[k][0], S[k][1]); });
    if (r() < 0.3) y.b0 = kirp(y.b0 + (r() < 0.5 ? -1 : 1), 0, 39);
    if (r() < 0.3) y.b1 = kirp(y.b1 + (r() < 0.5 ? -1 : 1), 1, 40);
    if (y.b1 <= y.b0) y.b1 = Math.min(40, y.b0 + 1);
    if (r() < 0.03) y.kitap = !y.kitap; if (r() < 0.03) y.akis = !y.akis; if (!y.kitap && !y.akis) y.akis = true;
    var izin = P.a.gorevler || ['yon', 'oyn', 'hiz', 'cek']; if (r() < P.a.gorevDegis) y.gorev = izin[Math.floor(r() * izin.length)];
    return y;
  }

  var kimlik = 0;
  /** yeni hücre: ebeveyn varsa onun fizyolojisinin kopyası (hücre bölünmesi), yoksa taze hücre */
  function yeniHucre(P, gen, ebeveyn) {
    var n;
    if (ebeveyn) {
      n = JSON.parse(JSON.stringify(ebeveyn, function (k, v) { return k === 'ev' ? undefined : v; }));
      n.g = Object.assign(n.g, gen); n.bek = []; n._sonrakiV = 0; n.karne = { n: 0, top: 0, ew: 0 };
    } else n = P.H.Noron('h', gen);
    n.g.gorev = gen.gorev;
    var e = ebeveyn ? ebeveyn.ev : null;
    n.ev = {
      id: ++kimlik, nesil: e ? e.nesil + 1 : 0, ebeveyn: e ? e.id : null, dogumV: P.org.V, enerji: P.a.baslangic, gorev: gen.gorev,
      // aynı görevde çocuk ebeveynin öğrendiğini (sırt istatistikleri) kalıtır; görev değiştiyse sıfırdan öğrenir
      w: e && e.gorev === gen.gorev ? e.w.slice() : [], // boyut ilk tahminde özellik vektöründen (v2: 10, v3: 22)
      A: e && e.gorev === gen.gorev && e.A ? e.A.map(function (s) { return s.slice(); }) : null,
      bv: e && e.gorev === gen.gorev && e.bv ? e.bv.slice() : null,
      bek: [], puan: 0, bit: 0, bitGercek: 0, sonBit: 0, p: 0.5, kf: e && e.gorev === gen.gorev && e.kf ? JSON.parse(JSON.stringify(e.kf)) : null, // Bayesçi okuma (kalıtılır)
      bk: e && e.gorev === gen.gorev && e.bk ? JSON.parse(JSON.stringify(e.bk)) : null, // bahis kovaları (kalıtılır) st: e && e.st ? JSON.parse(JSON.stringify(e.st)) : null, // kalıtılan ağırlıklar kalıtılan ölçekle anlamlı
      taban: e && e.gorev === gen.gorev ? e.taban : 0.5, med: e && e.gorev === gen.gorev ? e.med : null, medN: e && e.gorev === gen.gorev ? e.medN : 0
    };
    n.ad = GOREVLER.find(function (x) { return x.kod === gen.gorev; }).ad + ' #' + n.ev.id;
    P.nesilEn = Math.max(P.nesilEn, n.ev.nesil);
    return n;
  }

  function ozellik(n) {
    var me = n.mekano, m = n.mito;
    return [1, n.V, Math.abs(n.V), Math.tanh(Math.log((n.G + 1e-3) / (n.Gort + 1e-3))), kirp(n.Ca / 5, -1, 1), me.A, Math.min(1, m.ROS / 2), m.hasar, n.R[10].o, Math.tanh(me.lambda * me.Fort)];
  }
  /** özellikleri hücrenin kendi geçmişine göre standartlaştır (üstel ortalama/varyans; yalnız geçmiş, etiket kullanmaz).
   *  Ölçeksiz özellikte lojistik öğrenme binlerce adımda yakınsıyordu; standart özellikte yüzlerce adımda. */
  function standart(e, f) {
    var s = e.st || (e.st = { m: f.map(function () { return 0; }), v: f.map(function () { return 1; }), n: 0 }), a = Math.max(0.005, 1 / (s.n + 2)), z = [1];
    for (var k = 1; k < f.length; k++) {
      var d = f[k] - s.m[k];
      z.push(kirp(d / Math.sqrt(s.v[k] + 1e-6), -4, 4));
      s.m[k] += a * d; s.v[k] += a * (d * d - s.v[k]);
    }
    s.n++;
    return z;
  }
  /* ---------- Bayesçi okuma: genişletilmiş Kalman süzgeçli lojistik regresyon + MacKay ılımlaştırması ---------- */
  function lojit(p) { p = kirp(p, 1e-4, 1 - 1e-4); return Math.log(p / (1 - p)); }
  // girdi: [logit(taban), sabit, duyular…]. Tabanın katsayısı öğrenilir (başlangıç 1): hücre sürekliliğe ne kadar güveneceğini
  // kendisi öğrenir. Sabit katsayıyla taban rejim değişiminde hücreyi yanıltıyordu (sentetik sınamada ECE ≈ 0,09).
  function girdi(f, taban) { return [lojit(taban)].concat(f); }
  function kfKur(e, d) { if (!e.kf || e.kf.w.length !== d) { var P = []; for (var i = 0; i < d; i++) { var s = new Array(d).fill(0); s[i] = 1; P.push(s); } var w = new Array(d).fill(0); w[0] = 1; e.kf = { w: w, P: P, sifirla: (e.kf && e.kf.sifirla) || 0 }; } return e.kf; }
  function bayesTahmin(e, f0) {
    var f = girdi(f0, e.taban), K = kfKur(e, f.length), m = 0, v = 0, i, j;
    for (i = 0; i < f.length; i++) { m += K.w[i] * f[i]; var Pf = 0; for (j = 0; j < f.length; j++) Pf += K.P[i][j] * f[j]; v += f[i] * Pf; }
    var p = 1 / (1 + Math.exp(-kirp(m / Math.sqrt(1 + Math.PI * Math.max(0, v) / 8), -30, 30)));
    e.w = K.w; // görev sinapsları (ekranda)
    return kirp(p, 0.01, 0.99);
  }
  /** gecikmeli etiketle tek adım: P ← P/γ (unutma = ağırlıkların rastgele yürüyüşü), Sherman–Morrison ile s·f fᵀ eklenir, w ← w + w_a·(y − p)·P f */
  function bayesGuncelle(e, f0, y, taban, wa, gamma) {
    var f = girdi(f0, taban), K = kfKur(e, f.length), d = f.length, i, j, m = 0;
    for (i = 0; i < d; i++) m += K.w[i] * f[i];
    var p = 1 / (1 + Math.exp(-kirp(m, -30, 30))), s = Math.max(1e-6, p * (1 - p)) * wa;
    for (i = 0; i < d; i++) for (j = 0; j < d; j++) K.P[i][j] /= gamma;
    var Pf = new Array(d).fill(0), fPf = 0;
    for (i = 0; i < d; i++) { for (j = 0; j < d; j++) Pf[i] += K.P[i][j] * f[j]; fPf += f[i] * Pf[i]; }
    var bol = 1 + s * fPf;
    for (i = 0; i < d; i++) for (j = 0; j < d; j++) K.P[i][j] -= s * Pf[i] * Pf[j] / bol;
    for (i = 0; i < d; i++) K.w[i] = kirp(K.w[i] + wa * (y - p) * Pf[i] / bol, -10, 10);
    // sağlık: sayısal bozulma ya da P'nin patlaması → süzgeci sıfırla (sayılır)
    var bozuk = false; for (i = 0; i < d && !bozuk; i++) { if (!isFinite(K.w[i]) || !isFinite(K.P[i][i]) || K.P[i][i] > 1e4 || K.P[i][i] < 0) bozuk = true; }
    if (bozuk) { var n0 = K.sifirla + 1; e.kf = null; kfKur(e, d); e.kf.sifirla = n0; }
  }

  /* ---------- likidite hedefi ve dolar ekonomisi ---------- */
  /** hedefler: alış ve satış tarafında 2–39 bp arasındaki en büyük ham derinlik kutusu; ödül tabanı o likiditenin dolar değeri */
  function hedefKur(o, b) {
    var kA = -1, kB = -1, qA = 0, qB = 0, mid = Math.exp(o.lm / 1e4);
    for (var k = 5; k < Math.min(40, o.doku.a.length); k++) { if (o.doku.a[k].q > qA) { qA = o.doku.a[k].q; kA = k; } if (o.doku.b[k].q > qB) { qB = o.doku.b[k].q; kB = k; } }
    if (kA < 0 || kB < 0) { b.gecersiz = true; return; }
    b.lmBas = o.lm; b.hA = o.lm + kA + 0.5; b.hB = o.lm - (kB + 0.5); b.LA = qA * mid; b.LB = qB * mid; b.kA = kA; b.kB = kB;
  }
  /** yaşam bedeli ($/tahmin): bağımsız gözlem payıyla tartılır; kalabalık arttıkça pahalanır (N/Nhedef)²; uyuyan %2 öder */
  function yasamBedeli(P, e, H) {
    var w = P.a.kadans / Math.max(P.a.kadans, H), kal = Math.pow(P.org.noron.length / P.a.N, 2);
    return P.a.yasamDolar * w * kal * (e.uyku ? 0.02 : 1);
  }
  function kemoAdim(g, d) { g.b0 = kirp(g.b0 + d.alan, 0, 39); g.b1 = kirp(g.b1 + d.alan, 1, 40); if (g.b1 <= g.b0) g.b1 = Math.min(40, g.b0 + 1); g.H = kirp(g.H * (1 + 0.1 * d.H), 5, 200); }
  /** bahis: |p − 0,5| ≥ 0,05 ise seçilen tarafın likiditesinin %0,001'i kadar kazan/kaybet (bağımsız gözlem payıyla) */
  function ekonomiPuanla(P, n, b, y, w) {
    var e = n.ev, a = P.a, secim = b.p > 0.5 ? 1 : 0, aday = b.bk ? b.bk.aday : Math.abs(b.p - 0.5) >= 0.05, L = secim ? (b.LA || 0) : (b.LB || 0);
    if (aday && b.bk) bahisOgren(P, b.bk.k, y === secim ? 1 : -1, w); // kova istatistiği: girilmeyen bahisler de gölge olarak öğrenilir
    var bahis = aday && (!b.bk || b.bk.karar);
    var kar = bahis ? (y === secim ? 1 : -1) * 1e-5 * L * w : 0, karSecim = kar;
    if (a.kip === 'takas' && bahis) { // adil şans kontrolü: aynı anda puanlanan başka bir bahsin kârı
      var hv = P.karHavuz || (P.karHavuz = { d: new Array(200), n: 0, i: 0 });
      karSecim = hv.n ? hv.d[Math.floor(P.rnd() * hv.n)] : 0; hv.d[hv.i] = kar; hv.i = (hv.i + 1) % 200; hv.n = Math.min(200, hv.n + 1);
    }
    P.kar = P.kar || { toplam: 0, bahis: 0, isabet: 0 }; if (bahis && !e.uyku) { P.kar.bahis++; if (y === secim) P.kar.isabet++; }
    e.kar = (e.kar || 0) + (e.uyku ? 0 : kar); e.bahis = (e.bahis || 0) + (bahis && !e.uyku ? 1 : 0);
    if (e.uyku) { // kriptobiyoz: bahis yok, gözlem ve öğrenme sürer; gölge kâr iyileşince uyanır
      e.golge = 0.95 * (e.golge || 0) + 0.05 * kar; e.golgeN = (e.golgeN || 0) + 1;
      if (e.golgeN >= 30 && e.golge > 0) { e.uyku = false; P.sayac.uyanma = (P.sayac.uyanma || 0) + 1; }
      return;
    }
    e.enerji += karSecim; P.kar.toplam += kar;
    if (e.enerji < 0.3 * a.baslangic && e.enerji > 0) { e.uyku = true; e.golge = 0; e.golgeN = 0; P.sayac.uyku = (P.sayac.uyku || 0) + 1; }
    // kemotaksis (E. coli koş–yuvarlan): her 50 bahiste kâr düştüyse yeni rastgele yön, arttıysa aynı yönde bir adım daha
    var km = e.kemo || (e.kemo = { d: { alan: 0, H: 0 }, onceki: null, kar: 0, say: 0 });
    if (bahis) { km.kar += kar; km.say++; }
    if (km.say >= 50) {
      if (km.onceki === null || km.kar < km.onceki) km.d = { alan: P.rnd() < 0.5 ? -1 : 1, H: P.rnd() < 0.5 ? -1 : 1 };
      kemoAdim(n.g, km.d); km.onceki = km.kar; km.kar = 0; km.say = 0; P.sayac.kemo = (P.sayac.kemo || 0) + 1;
    }
    // Deinococcus onarımı: çocuk ilk 40 bahiste zarardaysa ve kârlı bir ebeveynden geldiyse genom ebeveyninkine döner
    if (e.yedek && e.bahis >= 40) {
      if (e.kar < 0 && e.ebeveynKarli) { Object.assign(n.g, e.yedek); e.enerji -= a.onarimBedeli; P.sayac.onarim = (P.sayac.onarim || 0) + 1; }
      e.yedek = null;
    }
  }


  /* ---------- kalibreli bahis: hücre yalnız kendi geçmişinin beklenen kârı pozitif gösterdiği kovada bahse girer ----------
   * kova = (bahis büyük duvar tarafına mı) × (güven |p − 0,5|: <0,1 · <0,2 · ≥0,2). Her kovada kazan/kaybet oranı r = ±1 üstel ağırlıklı
   * (≈ 200 bağımsız gözlem bellek). Bahis: n_etkin ≥ 20 ve ort − sd/√n_etkin > 0. Ödül simetrik (±%0,001·L) olduğundan beklenen kâr
   * işareti kazanma olasılığının 0,5'ten büyüklüğüyle aynı. Neden: tahminler bilgi taşıyordu (+0,15 bit) ama büyük duvar tarafındaki
   * aşırı emin yanılgılar kârı siliyordu. */
  // ÇOĞUNLUK ALGILAMASI (quorum sensing): kovalar popülasyonun ortak hafızası. Hücre başına 45 dk'da yalnız ~2 bağımsız
  // bahis sonucu birikiyordu (eşik 20); koloni birlikte ~180 görüyor. Her hücre kendi bahsini seçer, kâr bilgisini koloni paylaşır.
  function bahisKarari(P, p, LA, LB) {
    var secim = p > 0.5 ? 1 : 0, aday = Math.abs(p - 0.5) >= 0.05;
    var buyuk = (secim ? LA : LB) >= (secim ? LB : LA) ? 1 : 0, g = Math.abs(p - 0.5), k = buyuk * 3 + (g < 0.1 ? 0 : g < 0.2 ? 1 : 2);
    var K = (P.bk || [])[k], karar = false;
    if (aday && K && K.n >= 20) { var m = K.s / K.n, v = Math.max(1e-9, K.s2 / K.n - m * m); karar = m - Math.sqrt(v / K.n) > 0; }
    return { aday: aday, k: k, karar: karar };
  }
  function bahisOgren(P, k, r, w) {
    var B = P.bk || (P.bk = [0, 1, 2, 3, 4, 5].map(function () { return { n: 0, s: 0, s2: 0 }; })), K = B[k], g = Math.pow(0.995, w);
    K.n = g * K.n + w; K.s = g * K.s + w * r; K.s2 = g * K.s2 + w * r * r;
  }

  var LAMBDA = 10; // sırt önceli: ~10 bağımsız gözlem ağırlığında "etki yok" varsayımı
  function sirtGuncelle(e, f, r, w, gamma) {
    var d = f.length - 1, i, j;
    if (!e.A) { e.A = []; for (i = 0; i < d; i++) e.A.push(new Array(d).fill(0)); e.bv = new Array(d).fill(0); }
    for (i = 0; i < d; i++) { e.bv[i] = gamma * e.bv[i] + w * f[i + 1] * r; for (j = 0; j < d; j++) e.A[i][j] = gamma * e.A[i][j] + w * f[i + 1] * f[j + 1]; }
    e.yy = gamma * (e.yy || 0) + w * r * r; // organel katkısı (grup çıkarma) için açıklanacak toplam
    // (A + λI) β = b  — Gauss eliminasyonu (simetrik pozitif tanımlı)
    var M = e.A.map(function (s, i2) { var x = s.slice(); x[i2] += LAMBDA; x.push(e.bv[i2]); return x; });
    for (var c = 0; c < d; c++) for (i = c + 1; i < d; i++) { var k = M[i][c] / M[c][c]; for (j = c; j <= d; j++) M[i][j] -= k * M[c][j]; }
    var beta = new Array(d);
    for (i = d - 1; i >= 0; i--) { var s2 = M[i][d]; for (j = i + 1; j < d; j++) s2 -= M[i][j] * beta[j]; beta[i] = s2 / M[i][i]; }
    e.wSirt = [0].concat(beta.map(function (x) { return kirp(x, -0.5, 0.5); })); // doğrusal (sırt) okuma: organel katkısı ve ham tahmin için
  }
  // çekilme görevinin etiketi HAM derinlikten (defterin kendisi): hücrenin kendi "gerçeklik" yorumundan bağımsız, böylece v2 ve v3
  // aynı soruyu cevaplar (önceki sürüm v2'nin gerçeklik ağırlıklı derinliğini kullanıyordu)
  function derinlik(n, doku) { var g = n.g, b1 = g.kitap ? g.b1 : 5, b0 = g.kitap ? g.b0 : 0, s = 0; for (var k = b0; k < b1 && k < doku.b.length; k++) s += doku.b[k].q + doku.a[k].q; return s; }

  /** etiket: pencere [başlangıç, bitiş] ölçümünden; null = tanımsız (puanlanmaz) */
  function etiket(n, b) {
    var e = n.ev, d;
    if (e.gorev === 'yon') { d = b.lm1 - b.lm0; return d > 0 ? 1 : d < 0 ? 0 : null; }
    if (e.gorev === 'oyn') return medyanSina(e, Math.abs(b.lm1 - b.lm0), false);
    if (e.gorev === 'hiz') return medyanSina(e, b.t1 - b.t0, true);
    if (e.gorev === 'cek') return b.d0 > 1e-6 ? (b.d1 < 0.8 * b.d0 ? 1 : 0) : null;
    if (e.gorev === 'hedef') return b.yHedef === undefined ? null : b.yHedef;
    return null;
  }
  /** hücrenin kendi geçmiş medyanına göre (etiketten SONRA güncellenir). İlk 50 ölçüm ısınma: eşik onların tam medyanı.
   *  Sonra eşik gözlem başına %0,2 kayar (≈ 1 000 gözlemde, yani saatler ölçeğinde uyum). Hızlı uyan eşik görevi
   *  "son birkaç saniyeden oynak mı" sorusuna çevirir; o soru tanımı gereği öğrenilemez (sentetik sınamada bulundu). */
  function medyanSina(e, x, kucukMu) {
    if (!isFinite(x)) return null;
    if (e.medN < 50) { (e.isinma = e.isinma || []).push(x); e.medN++; if (e.medN === 50) { var s = e.isinma.slice().sort(function (p, q) { return p - q; }); e.med = s[25]; e.isinma = null; } return null; }
    var y = kucukMu ? (x < e.med ? 1 : 0) : (x > e.med ? 1 : 0);
    e.med += 0.002 * Math.max(Math.abs(e.med), 1e-3) * (x > e.med ? 1 : x < e.med ? -1 : 0);
    e.medN++;
    return y;
  }

  /** bir servis çerçevesi: hücreler (aynı hucre.js) + evrim. Dönen: bu çerçevedeki doğum/ölüm olayları */
  function cerceve(P, c) {
    var H = P.H, o = P.org, a = P.a, olay = [];
    // akış kesintisi (servis 5 sn'den uzun sustu): aradaki hareket tek adıma yığılır; bekleyen tahminler puanlanmadan silinir
    if (P.sonT && c.t - P.sonT > (a.kesintiMs || 5000)) { o.noron.forEach(function (n) { n.ev.bek = []; }); P.sayac.kesinti = (P.sayac.kesinti || 0) + 1; olay.push({ tur: 'kesinti' }); }
    P.sonT = c.t;
    H.cerceve(o, c);
    if (!isFinite(o.lm)) return olay;
    var V = o.V, t = c.t, i, n, e;
    // 1) bekleyen tahminler: pencere başı ve sonu
    for (i = 0; i < o.noron.length; i++) {
      n = o.noron[i]; e = n.ev;
      for (var j = 0; j < e.bek.length; j++) {
        var b = e.bek[j];
        if (b.hA !== undefined || b.gecersiz) { // likidite hedefi: ilk dokunuş (öteleme sonrası); süre dolarsa etiket yok
          if (b.gecersiz) b.bitti = true;
          else if (V < b.v0) { if (o.lm >= b.hA || o.lm <= b.hB) b.bitti = true; } // öteleme içinde dokundu: puanlanmaz
          else if (o.lm >= b.hA || o.lm <= b.hB) { b.yHedef = o.lm >= b.hA ? 1 : 0; b.lm0 = b.lmBas; b.lm1 = o.lm; b.t1 = t; b.vSon = V; b.bitti = true; puanla(P, n, b); }
          else if (V >= b.v1) b.bitti = true;
          continue;
        }
        if (b.lm0 === undefined && V >= b.v0) { b.lm0 = o.lm; b.t0 = t; b.d0 = derinlik(n, o.doku); b.vBas = V; }
        if (b.lm0 !== undefined && V >= b.v1) { b.lm1 = o.lm; b.t1 = t; b.d1 = derinlik(n, o.doku); b.vSon = V; b.bitti = true; puanla(P, n, b); }
      }
      e.bek = e.bek.filter(function (x) { return !x.bitti; });
    }
    // 2) yeni tahminler: her kadans BTC'de her hücre bir tahmin
    if (V >= P.sonrakiV) {
      P.sonrakiV = V + a.kadans;
      for (i = 0; i < o.noron.length; i++) {
        n = o.noron[i]; e = n.ev;
        var fh = P.H.ozellik ? P.H.ozellik(n, o) : ozellik(n), hd = null;
        // hedef duyuları: hücre bahse girdiği duvarları görür (büyüklük oranı, uzaklık dengesi) — en az direnç yolu
        if (e.gorev === 'hedef') { hd = {}; hedefKur(o, hd); fh = fh.concat(hd.gecersiz ? [0, 0] : [Math.log((hd.LA + 1) / (hd.LB + 1)), (hd.kA - hd.kB) / (hd.kA + hd.kB)]); }
        var f = standart(e, fh), z = 0;
        var ws = e.wSirt && e.wSirt.length === f.length ? e.wSirt : null;
        if (ws) for (var k = 1; k < f.length; k++) z += ws[k] * f[k];
        // BAYESÇİ OKUMA: lojistik nöron, ağırlıklar genişletilmiş Kalman süzgeciyle (Laplace yaklaşımı) öğrenilir;
        // tahmin MacKay ılımlaştırmasıyla belirsizliği hesaba katar: p = σ(m / √(1 + π·v/8)), m = logit(taban) + w·f, v = fᵀPf.
        // Neden: hücre v3'ün sağlık denetçisi ECE ≈ 0,12–0,13 buldu; doğrusal olasılık okuması rejim değişiminde 0,02 sınırına
        // yığılıyordu ve tek bir Platt düzeltmesi bunu çözmedi (sentetik sınamada ECE 0,06 → 0,10). Emin olmayan hücre 0,5'e yaklaşır.
        e.pHam = kirp(e.taban + z, 0.02, 0.98);
        e.pBayes = bayesTahmin(e, f); e.p = e.pBayes; // not: son katman histogram kalibrasyonu denendi, rejim değişiminde ECE'yi kötüleştirdi (0,067→0,079/0,095), kaldırıldı
        var yb = { olusV: V, olusT: t, v0: V + a.oteleme, v1: V + a.oteleme + n.g.H, H: n.g.H, p: e.p, pHam: e.pHam, pBayes: e.pBayes, f: f, ham: P.H.ogren ? fh : undefined, taban: e.taban };
        if (e.gorev === 'hedef') { Object.assign(yb, hd); if (a.ekonomi === 'dolar' && !hd.gecersiz) yb.bk = bahisKarari(P, e.p, hd.LA, hd.LB); yb.v1 = yb.v0 + (a.hedefUfuk || 2000); } // hedefe dokunana dek (en çok 2 000 BTC)
        if (a.ekonomi === 'dolar') e.enerji -= yasamBedeli(P, e, e.gorev === 'hedef' ? 100 : yb.H); // hedefte sabit ağırlık: ufuk geniyle bedel kandırılamaz // yaşam bedeli zamanla ödenir (süresi dolan tahmin de bedava değil)
        if (e.bek.length < 120) e.bek.push(yb);
      }
    }
    // 3) seçilim (Tierra): ölüm, bölünme, biçici, göçmen
    if (a.kip !== 'secilimsiz') {
      for (i = o.noron.length - 1; i >= 0; i--) if (o.noron[i].ev.enerji <= 0) { olay.push({ tur: 'olum', id: o.noron[i].ev.id, gorev: o.noron[i].ev.gorev }); o.noron.splice(i, 1); P.sayac.olum++; }
      var bolunen = o.noron.filter(function (x) { return x.ev.enerji >= a.dogum && x.ev.puan >= a.enAzPuan; });
      bolunen.forEach(function (eb) {
        eb.ev.enerji /= 2;
        // zengin ebeveyn harcar (dolar ekonomisi): seçici mutasyon (σ yarı) + kemotaksis yönünde bir adım; bedeli ebeveynden
        var zengin = a.ekonomi === 'dolar' && eb.ev.enerji >= a.secimBedeli * 2;
        if (zengin) eb.ev.enerji -= a.secimBedeli;
        var gc = mutasyon(P, Object.assign({}, eb.g, { gorev: eb.ev.gorev }), zengin ? 0.5 : 1);
        if (zengin && eb.ev.kemo) kemoAdim(gc, eb.ev.kemo.d);
        var cocuk = yeniHucre(P, gc, eb); cocuk.ev.enerji = eb.ev.enerji;
        if (a.ekonomi === 'dolar') { cocuk.ev.yedek = Object.assign({}, eb.g); cocuk.ev.ebeveynKarli = (eb.ev.kar || 0) > 0; } // Deinococcus: genom yedeği
        o.noron.push(cocuk); P.sayac.dogum++; olay.push({ tur: 'dogum', id: cocuk.ev.id, ebeveyn: eb.ev.id, gorev: cocuk.ev.gorev, nesil: cocuk.ev.nesil });
      });
      while (o.noron.length > a.N) { var en = 0; for (i = 1; i < o.noron.length; i++) if (o.noron[i].ev.enerji < o.noron[en].ev.enerji) en = i; olay.push({ tur: 'bicilen', id: o.noron[en].ev.id, gorev: o.noron[en].ev.gorev }); o.noron.splice(en, 1); P.sayac.bicilen++; }
      while (o.noron.length < a.enAz) { o.noron.push(yeniHucre(P, rastgeleGenom(P, H), null)); P.sayac.gocmen++; olay.push({ tur: 'gocmen' }); }
    }
    return olay;
  }

  /** puanlama (Avida): bilgi kazancı bit; öğrenme gerçek etiketle; seçilim ödülü kipine göre gerçek ya da karıştırılmış etiketle */
  function puanla(P, n, b) {
    var e = n.ev, y = etiket(n, b);
    if (y === null) return;
    var py = y ? b.p : 1 - b.p, ty = kirp(y ? b.taban : 1 - b.taban, 0.02, 0.98), bit = Math.log(py / ty) / Math.LN2;
    // gerçek beceri (her kipte aynı ölçü)
    e.bitGercek += bit; P.gercek[e.gorev].n++; P.gercek[e.gorev].bit += bit;
    P.kayitlar.push([P.org.V, e.gorev, bit, b.H]); if (P.kayitlar.length > (P.a.kayitEn || 400000)) P.kayitlar.splice(0, P.kayitlar.length >> 1);
    if (P.a.iz) { P.iz = P.iz || []; if (P.iz.length < 5000) P.iz.push(b); }
    // seçilim ödülü, kipe göre:
    //   evrim    hücrenin kendi gerçek ödülü
    //   karisik  etiket tabana göre rastgele çekilir (yanlı kontrol: beklenen ödül KL kadar negatif, popülasyon hep çöker)
    //   takas    popülasyonun son 2 000 gerçek ödülünden rastgele biri (ADİL şans kontrolü: ödül dağılımı ve ortalaması aynı,
    //            ama hücrenin kendi becerisinden tamamen kopuk; seçilim yalnız şansla işler)
    var bitS;
    if (P.a.kip === 'takas') {
      // yakın havuz (son 200 puanlanan tahmin, kendisi eklenmeden önce): aynı "piyasa havasını" taşır, bireysel beceriyi taşımaz
      var hv = P.havuz || (P.havuz = { d: new Array(200), n: 0, i: 0 });
      var ort = 0; for (var q = 0; q < hv.n; q++) ort += hv.d[q]; b.havuzOrt = hv.n ? ort / hv.n : bit;
      bitS = hv.n ? hv.d[Math.floor(P.rnd() * hv.n)] : 0;
      hv.d[hv.i] = bit; hv.i = (hv.i + 1) % hv.d.length; hv.n = Math.min(hv.d.length, hv.n + 1);
    } else {
      var ys = P.a.kip === 'karisik' ? (P.rnd() < b.taban ? 1 : 0) : y, ps = ys ? b.p : 1 - b.p, ts = kirp(ys ? b.taban : 1 - b.taban, 0.02, 0.98);
      bitS = Math.log(ps / ts) / Math.LN2;
    }
    // tahminler kadansla verilir ama pencereleri H BTC: üst üste binen tahminler aynı sonucu paylaşır. Ödül ve maliyet,
    // bağımsız gözlem payıyla (kadans / H) tartılır; uzun ufuklu hücre tek bir şanslı hareketten 40 kez ödül alamaz.
    b.bitGercek = bit; b.bitSecim = bitS; b.y = y; // iz ve testler için
    // hedef görevinde bağımsızlık ağırlığı gerçekleşen pencereden (ufuk geni bu görevde etiketi belirlemez)
    var agirlik = P.a.kadans / Math.max(P.a.kadans, b.hA !== undefined ? b.vSon - b.olusV : b.H);
    if (P.a.ekonomi === 'dolar') ekonomiPuanla(P, n, b, y, agirlik); else e.enerji += agirlik * (bitS - P.a.maliyet);
    e.bit += bitS; e.sonBit = bitS; e.puan++; P.sayac.puan++;
    P.secim[e.gorev].n++; P.secim[e.gorev].bit += bitS;
    // öğrenme (görev sinapsları): unutmalı sırt regresyonu, hedef = y − taban (tahmin anındaki). Az kanıtla katsayılar ~0 kalır
    // (tahmin ≈ taban, kayıp yok); kanıt biriktikçe büyür. Sentetik sınamada SGD ya gürültüyü ezberledi (rastgele yönde −0,07 bit)
    // ya da sinyali kaçırdı; sırt ikisini birden çözer. Unutma hızı genomdaki η'dan: bellek ≈ 1/(0,05·η) bağımsız gözlem.
    sirtGuncelle(e, b.f, y - b.taban, agirlik, 1 - Math.min(0.5, 0.05 * n.g.eta * agirlik));
    bayesGuncelle(e, b.f, y, b.taban, agirlik, 1 - Math.min(0.5, 0.05 * n.g.eta * agirlik));
    // taban oranı etiketten SONRA güncellenir
    e.taban += 0.02 * (y - e.taban);
    if (P.H.ogren) P.H.ogren(n, { f: b.ham, p: b.p }, y); // hücre türüne özgü yerel öğrenme (v3: dendritler, sağlık)
  }

  function ozet(P) {
    var o = P.org, say = {}, enerji = {}, bit = {};
    GOREVLER.forEach(function (g) { say[g.kod] = 0; enerji[g.kod] = 0; });
    o.noron.forEach(function (n) { say[n.ev.gorev]++; enerji[n.ev.gorev] += n.ev.enerji; });
    GOREVLER.forEach(function (g) { var s = P.gercek[g.kod]; bit[g.kod] = s.n ? s.bit / s.n : null; });
    return { N: o.noron.length, say: say, enerji: enerji, gercekBit: bit, nesilEn: P.nesilEn, sayac: Object.assign({}, P.sayac) };
  }

  /** kaydedilmiş popülasyonu geri yükle (servis yeniden başlarken): fizyoloji, genom, öğrenilenler korunur; bekleyen tahminler
   *  silinir (aradaki kesintiyi kapsarlar), kimlik sayacı kaldığı yerden sürer */
  function geriYukle(P, durum) {
    P.org.noron = durum.noron.map(function (n) { n.ev.bek = []; return n; });
    P.org.doku = durum.doku || P.org.doku; P.org.V = durum.V || 0; P.org.lm = NaN; P.org.sonT = 0;
    P.sayac = Object.assign(P.sayac, durum.sayac || {}); P.nesilEn = durum.nesilEn || 0; P.gercek = durum.gercek || P.gercek; P.secim = durum.secim || P.secim;
    P.sonrakiV = P.org.V; P.sonT = 0;
    kimlik = Math.max(kimlik, durum.kimlik || 0, Math.max.apply(null, P.org.noron.map(function (n) { return n.ev.id; }).concat([0])));
  }
  function durumAl(P) { return { surum: 1, kaydedildi: Date.now(), noron: P.org.noron, doku: P.org.doku, V: P.org.V, sayac: P.sayac, nesilEn: P.nesilEn, gercek: P.gercek, secim: P.secim, kimlik: kimlik }; }

  return { EKONOMI_DOLAR: EKONOMI_DOLAR, GOREVLER: GOREVLER, OZ_AD: OZ_AD, VARSAYILAN: VARSAYILAN, Rastgele: Rastgele, Populasyon: Populasyon, cerceve: cerceve, ozet: ozet, mutasyon: mutasyon, rastgeleGenom: rastgeleGenom, etiket: etiket, ozellik: ozellik, derinlik: derinlik, geriYukle: geriYukle, durumAl: durumAl };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = EVRIM;
