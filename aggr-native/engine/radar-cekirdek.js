  /* =========================== PATLAMA RADARI ÇEKİRDEĞİ: v2 puan formülü (saf hesap) =========================== */
  // Kaynak: replay/patlama/ortak.mjs (hesapla), puan_oz.mjs (izler), on_kayit_v2.json (dondurulmuş model). Ağ ve ekran yok.
  // Görülmemiş altı ayda (2026-06 → 2026-11) en üst %1 → 7 günde ×2 olan %29 (taban %1,5). Kâr kanıtlanmadı.
  // tests/radar.test.mjs bu dosyanın, sınanan Node koduyla aynı veride aynı puanı verdiğini denetler.
  // D = { t, o, h, l, c, v (USD), n (işlem sayısı), a (alıcı USD), say } — 1 saatlik, kapanmış mumlar.
  var RD_MODEL = {"AD":["lv1","lv3","lv24","ln1","lsz","r1","r3","r24","r72","buy3","buy24","lses","tepe90","ldip","ldar","lyas","llik","alpha","meme","btc24","luyku","r7g","isiO","fon","fon7g","fonMin7g"],"mu":[1.563415826421204,1.687865883041353,1.4660345921066162,1.3685133952801045,0.19471316086895954,0.0006726162027738396,0.003637179644691934,0.04307765610085523,0.10271677841716072,0.48902879930246057,0.4912526737921768,0.4959077920467504,0.5305981071544574,0.49350865451095294,-1.3135849348513824,5.010992122969236,15.635399478269706,0.44618150991186417,0.12779407771435142,-0.0012142395413650097,3.5863153772315273,0.1732968114839592,1.256894926114129,-1.5565681927138229,-1.3093443084073293,-15.408987429922206],"sd":[1.1338366765445262,1.0040557871304538,1.1867342579569276,1.0052667634445216,0.37125616239892045,0.03496597220566556,0.06145388538089758,0.16795254866598222,0.2927161827933858,0.03598104307612809,0.019221930296343802,0.9686515690089857,0.23635199811089966,0.45004704102302684,0.7074578281353658,0.5861177278555822,1.2653746299148563,0.4970951318647131,0.33386037712755684,0.025188647525149894,1.4090673735472328,0.41355573808722107,0.6618782031835001,9.327536937579463,6.542873890627096,29.99468294279444],"w1":[-3.3032611250658834,-0.05324810146794546,0.17602078740525615,-0.2731840467619334,0.15059881616779944,0.08356111444704276,0.01577138351550067,0.023332931580597283,0.030396069979698855,0.004065560735118544,0.013917869717095794,0.07191186883475342,-0.12048078523482122,-0.023183818085960598,0.2155415876799468,0.4970296701657978,-0.04229681090759727,-0.08669209770989945,0.29976349349542786,0.11090683583484935,0.018301111497279404,0.09391458921599878,0.10569700940187184,-0.09674757086038402,0.08484874344343728,0.07516478799374372,-0.16410449120866846],"w2":[0.002548943773923705,-0.004909538923803767,-0.0006995355752695076,-0.005379404968696231,0.007792214593347639,-0.003042995951440168,-0.0002809365629532718,-0.0011072772823672824,-0.0031724873583334405,-0.0016457388240842343,-0.00005195343891603312,0.007223674874367827,-0.0029429894280333267,-0.0022050712537688786,0.020440901148510462,0.001791571870174691,-0.0019169956321548264,-0.01845014661302927,0.011953039519201113,0.008426722233920119,0.001351806699931682,0.0005808649045151689,-0.000552251325277138,0.0015095909511263048,0.0035454012301771314,-0.0008492578429921035,0.006295708446115307],"esik1":{"0.5":-3.3836166420580915,"0.8":-2.6189972738419054,"0.9":-2.1773410750312383,"0.95":-1.778236294927536,"0.98":-1.3010827380351613,"0.99":-0.9795082635490491,"0.995":-0.6862858655781174},"esik2":{"0.5":0.0021875254229347537,"0.8":0.028432295066978832,"0.9":0.04018002359997194,"0.95":0.05043408209427639,"0.98":0.06263518689923976,"0.99":0.07385523271487669,"0.995":0.0853994339261842}};
  var RD_GUN = 86400, RD_SAAT = 3600;
  function rdGecmisUc(x, w, buyuk) { var n = x.length, r = new Float64Array(n), q = new Int32Array(n), a = 0, b = 0; for (var i = 0; i < n; i++) { while (b > a && (buyuk ? x[q[b - 1]] <= x[i] : x[q[b - 1]] >= x[i])) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = x[q[a]]; } return r; }
  function rdMedyan(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; }
  /** fonlama: F = [[t(sn), oran], …] zamana göre sıralı. Saat i'nin KAPANIŞINDA bilinen son ödeme, son 24 saat ve 7 günün ortalaması, 7 günün en düşüğü */
  function rdFon(F, t, N) {
    if (!F || !F.length) return null;
    var son = new Float64Array(N).fill(NaN), o24 = new Float64Array(N).fill(NaN), o7 = new Float64Array(N).fill(NaN), min7 = new Float64Array(N).fill(NaN), j = -1;
    for (var i = 0; i < N; i++) {
      var kap = t[i] + 3600; while (j + 1 < F.length && F[j + 1][0] <= kap) j++;
      if (j < 0) continue; son[i] = F[j][1];
      var s24 = 0, n24 = 0, s7 = 0, n7 = 0, mn = Infinity;
      for (var q = j; q >= 0 && F[q][0] > kap - 7 * 86400; q--) { s7 += F[q][1]; n7++; mn = Math.min(mn, F[q][1]); if (F[q][0] > kap - 86400) { s24 += F[q][1]; n24++; } }
      o24[i] = n24 ? s24 / n24 : son[i]; o7[i] = n7 ? s7 / n7 : son[i]; min7[i] = isFinite(mn) ? mn : son[i];
    }
    return { son: son, o24: o24, o7: o7, min7: min7 };
  }
  function rdIsiAl(say, t) { var s = 0; for (var k = 0; k < 24; k++) s += say.get(t - k * 3600) || 0; return s; }
  /** saat başı izler (yalnız geçmiş veri). meta = { bas (listelenme, sn), alpha, meme }, btc = Map(t → BTC 24s getiri),
   *  isi = { say: Map(t → ateş sayısı), oran: Map(t → göreli ısı) } ya da null, F = fonlama dizisi ya da null, bas = ilk istenen sıra */
  function rdHesapla(D, meta, btc, isi, F, bas) {
    var t = D.t, h = D.h, l = D.l, c = D.c, v = D.v, ns = D.n, a = D.a, N = D.say, FN = rdFon(F, t, N), i, g, k;
    var gun = new Int32Array(N), g0 = Math.floor(t[0] / RD_GUN), GV = [], GN = [];
    for (i = 0; i < N; i++) { g = Math.floor(t[i] / RD_GUN) - g0; gun[i] = g; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + ns[i]; }
    var G = GV.length, mV30 = new Float64Array(G).fill(NaN), mN30 = new Float64Array(G).fill(NaN), mV7 = new Float64Array(G).fill(NaN);
    for (g = 30; g < G; g++) { var pv = [], pn = []; for (k = g - 30; k < g; k++) { pv.push(GV[k] || 0); pn.push(GN[k] || 0); } mV30[g] = rdMedyan(pv); mN30[g] = rdMedyan(pn); mV7[g] = rdMedyan(pv.slice(-7)); }
    var yuk90 = rdGecmisUc(h, 2160, true), dus30 = rdGecmisUc(l, 720, false), yuk72 = rdGecmisUc(h, 72, true), dus72 = rdGecmisUc(l, 72, false);
    var vkA = new Float64Array(N); for (i = 0; i < N; i++) { var d0 = mV30[gun[i]] / 24; vkA[i] = d0 > 0 ? v[i] / d0 : 0; }
    var uykuM = rdGecmisUc(vkA, 165, true), O = [];
    for (i = Math.max(75, bas || 0); i < N; i++) {
      g = gun[i]; var dV = mV30[g] / 24, dN = mN30[g] / 24;
      if (!(dV > 0) || !(dN > 0) || !(v[i] >= 0) || c[i - 24] <= 0) continue;
      var s3 = v[i] + v[i - 1] + v[i - 2], s24 = 0, a24 = 0; for (k = i - 23; k <= i; k++) { s24 += v[k]; a24 += a[k]; }
      O.push({
        i: i, t: t[i], c: c[i],
        vk1: v[i] / dV, vk3: s3 / (3 * dV), vk24: s24 / (24 * dV), nk1: ns[i] / dN,
        sz: ns[i] > 0 ? (v[i] / ns[i]) / (mV30[g] / mN30[g]) : NaN,
        r1: c[i] / c[i - 1] - 1, r3: c[i] / c[i - 3] - 1, r24: c[i] / c[i - 24] - 1, r72: c[i] / c[i - 72] - 1,
        buy3: s3 > 0 ? (a[i] + a[i - 1] + a[i - 2]) / s3 : 0.5, buy24: s24 > 0 ? a24 / s24 : 0.5,
        sessiz: mV7[g] / mV30[g], tepe90: c[i] / yuk90[i], dip30: c[i] / dus30[i],
        dar72: (yuk72[i - 3] - dus72[i - 3]) / c[i - 3], uyku: i >= 172 ? uykuM[i - 4] : NaN, r7g: i >= 172 ? c[i - 3] / c[i - 171] - 1 : NaN, yas: (t[i] - meta.bas) / RD_GUN, likit: mV30[g],
        alpha: meta.alpha ? 1 : 0, meme: meta.meme ? 1 : 0, btc24: btc ? (btc.has(t[i]) ? btc.get(t[i]) : 0) : 0,
        isi24: isi ? rdIsiAl(isi.say, t[i]) : NaN, isiO: isi && isi.oran ? (isi.oran.has(t[i]) ? isi.oran.get(t[i]) : NaN) : NaN,
        fon: FN ? FN.son[i] : NaN, fon24: FN ? FN.o24[i] : NaN, fon7g: FN ? FN.o7[i] : NaN, fonMin7g: FN ? FN.min7[i] : NaN
      });
    }
    return O;
  }
  // izler (puan_oz.mjs ile aynı dönüşümler)
  function rdKirp(x, a, b) { return isFinite(x) ? Math.min(b, Math.max(a, x)) : 0; }
  function rdLg(x) { return Math.log(Math.max(1e-3, x || 1e-3)); }
  var RD_OZ = {
    lv1: function (x) { return rdLg(x.vk1); }, lv3: function (x) { return rdLg(x.vk3); }, lv24: function (x) { return rdLg(x.vk24); }, ln1: function (x) { return rdLg(x.nk1); }, lsz: function (x) { return rdKirp(rdLg(x.sz), -2, 2); },
    r1: function (x) { return rdKirp(x.r1, -0.5, 0.5); }, r3: function (x) { return rdKirp(x.r3, -0.5, 0.5); }, r24: function (x) { return rdKirp(x.r24, -0.8, 1); }, r72: function (x) { return rdKirp(x.r72, -0.9, 2); },
    buy3: function (x) { return rdKirp(x.buy3, 0.2, 0.8); }, buy24: function (x) { return rdKirp(x.buy24, 0.3, 0.7); }, lses: function (x) { return rdKirp(rdLg(x.sessiz), -3, 3); }, tepe90: function (x) { return rdKirp(x.tepe90, 0, 1); },
    ldip: function (x) { return rdKirp(rdLg(x.dip30), 0, 3); }, ldar: function (x) { return rdKirp(rdLg(x.dar72), -5, 1); }, lyas: function (x) { return Math.log(1 + Math.max(0, x.yas)); }, llik: function (x) { return rdLg(x.likit); },
    alpha: function (x) { return x.alpha; }, meme: function (x) { return x.meme; }, btc24: function (x) { return rdKirp(x.btc24, -0.2, 0.2); }, luyku: function (x) { return rdKirp(rdLg(x.uyku + 0.1), -3, 6); }, r7g: function (x) { return rdKirp(x.r7g, -0.9, 2); }, isiO: function (x) { return rdKirp(x.isiO, 0, 5); },
    fon: function (x) { return rdKirp(1e4 * x.fon, -50, 50); }, fon7g: function (x) { return rdKirp(1e4 * x.fon7g, -50, 50); }, fonMin7g: function (x) { return rdKirp(1e4 * x.fonMin7g, -100, 50); }
  };
  /** puan: w = RD_MODEL.w1 (7 günde ×2 olasılığı, lojistik) ya da w2 (getiri, doğrusal) */
  function rdPuan(x, w) { var M = RD_MODEL, s = (w || M.w1)[0]; for (var k = 0; k < M.AD.length; k++) s += (w || M.w1)[k + 1] * ((RD_OZ[M.AD[k]](x) - M.mu[k]) / M.sd[k]); return s; }
  /** hazırlık katmanı ve evren (sınavdakiyle aynı) */
  function rdHazirlik(x) { return x.alpha === 1 || x.yas < 250; }
  function rdEvren(x) { return rdHazirlik(x) && x.vk3 >= 2; }
  function rdSinif(p) { var e = RD_MODEL.esik1; return p >= e['0.995'] ? 'P4' : p >= e['0.99'] ? 'P3' : p >= e['0.95'] ? 'P2' : p >= e['0.8'] ? 'P1' : ''; }
  /** piyasa ısısı: hazırlık katmanında ateşlenen (vk3 ≥ 5, r3 %2–15) kontrat sayısı, saat başı. say: Map, satirlar: rdHesapla çıktısı (ısısız) */
  function rdIsiEkle(say, satirlar) { satirlar.forEach(function (x) { if (rdHazirlik(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15) say.set(x.t, (say.get(x.t) || 0) + 1); }); return say; }
  /** göreli ısı: son 24 saatin ateş sayısı ÷ önceki 720 saatin (en az 240) medyanı */
  function rdIsiOran(say) {
    var ts = Array.from(say.keys()).sort(function (a, b) { return a - b; }), O = new Map(), gecmis = []; if (!ts.length) return O;
    for (var t = ts[0]; t <= ts[ts.length - 1] + 86400; t += 3600) { var v = rdIsiAl(say, t); if (gecmis.length >= 240) { var m = rdMedyan(gecmis.slice(-720)); O.set(t, m > 0 ? v / m : NaN); } gecmis.push(v); }
    return O;
  }
  /** sinyalin gidişatı: i. mumun kapanışında alınsaydı. 168 mum dolunca kesin sonuç: y168 (en yüksek ÷ giriş), D işlemi
   *  (+%50 hedef / −%33 stop / 7 gün, maliyet %0,3; aynı mumda ikisi → stop), yön yarışı (önce ×1,5 mi ÷1,5 mi) */
  function rdSonuc(D, i) {
    var g = D.c[i], son = Math.min(D.say - 1, i + 168), tepe = -Infinity, dip = Infinity, Dx = null, yr = 0, k;
    for (k = i + 1; k <= son; k++) {
      tepe = Math.max(tepe, D.h[k]); dip = Math.min(dip, D.l[k]);
      if (Dx === null) { if (D.l[k] <= g / 1.5) Dx = Math.min(D.o[k], g / 1.5) / g - 1 - 0.003; else if (D.h[k] >= g * 1.5) Dx = 0.5 - 0.003; }
      if (!yr) { var u = D.h[k] >= g * 1.5, d = D.l[k] <= g / 1.5; yr = u && d ? 2 : u ? 1 : d ? -1 : 0; }
    }
    var bitti = i + 168 <= D.say - 1;
    return { saat: son - i, simdi: D.c[son] / g, tepe: isFinite(tepe) ? tepe / g : NaN, dip: isFinite(dip) ? dip / g : NaN, bitti: bitti, y168: bitti ? tepe / g : NaN, Dx: bitti ? (Dx === null ? D.c[son] / g - 1 - 0.003 : Dx) : NaN, yr: bitti ? (yr === 2 ? 0 : yr) : NaN };
  }
