// ===================== HÜCRE · atom düzeyi anatomi (saf hesap, DOM yok) =====================
// İki hücre türü, ikisi de yalnız ölçülen defter olaylarıyla yaşar (birleşik defter servisi çerçevesi, 250 ms):
//  KADEME HÜCRESİ: birleşik defterde bir bp kutusu (alış/satış × 0..39 bp). Derinlik, tutunma, devir hızı, gerçeklik,
//                  tüketim, yenilenme ve bağışıklık etiketi. Emir defterindeki "doku".
//  NÖRON HÜCRESİ : bir alıcı alanı (bp bandı) okuyan asistan. Organelleri:
//    zar reseptörleri  → 12 ligand (defter olayı), Hill bağlanması o = L̂ⁿ/(Kⁿ+L̂ⁿ), duyarsızlaşma ρ (Tsodyks–Markram)
//    iyon kanalları    → g_yukarı, g_aşağı, g_şant (gürültü + denge), g_sızıntı; zar potansiyeli
//                        τ dV/dt = g↑(1−V) + g↓(−1−V) − (gş+gL)V  ⇒  V* = (g↑−g↓)/(g↑+g↓+gş+gL)  (bölücü normalizasyon)
//    mekanoreseptör    → fiyat tepkisi: λ = cov(ΔP, F)/var(F) (Kyle), emilim A = 1 − ΔP·sgn F / |λF|
//    kalsiyum (Ca²⁺)   → süreklilik: dCa/dt = −Ca/τ + κ·V·G
//    mitokondri        → ATP (enerji), ROS (sürpriz + gürültü), hasar; hasar güveni 0,5'e doğru büzer (kalibrasyon)
//    çekirdek          → gen düzenleme ağı: gürültü/trend/açlık transkripsiyon faktörleri reseptör ifadesini ayarlar
//    sinapslar         → okuma ağırlıkları, üç etkenli öğrenme (iz × hata × dopamin kapısı); sonuç HACİM ufkunda gelir
//    akson             → durum: YUKARI · AŞAĞI · DENGE · SAKİN · EMİLİM · BELİRSİZ (histerezisli) + p(yukarı)
// İptal hiçbir zaman işlem sayılmaz: saldırgan akış yalnız gerçekleşen işlemlerden, dolum yalnız işlemle eşlenen azalmadan gelir.
var HUCRE = (function () {
  'use strict';
  var D = 40;
  // ablasyon anahtarları: her organel tek tek kapatılabilir (varsayılan hepsi açık); arastirma/orderflow/ablasyon.mjs kullanır
  var AYAR = { gerceklik: true, duyarsizlasma: true, sant: true, mekano: true, kalsiyum: true, mitokondri: true, gen: true, ogrenme: true };
  function kirp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function sig(z) { return 1 / (1 + Math.exp(-kirp(z, -30, 30))); }
  function sayi(x) { return isFinite(x) ? x : 0; }
  /** gürbüz ölçek: yavaş üstel |x| ortalaması */
  function Olcek(tau) { return { m: 0, n: 0, tau: tau || 120 }; }
  function olc(o, x, dt) { x = Math.abs(sayi(x)); if (!o.n) o.m = x; else o.m += (1 - Math.exp(-dt / o.tau)) * (x - o.m); o.n++; return o.m; }

  /* ===================== KADEME HÜCRESİ ===================== */
  function Kademe(yan, k) { return { tur: 'kademe', yan: yan, k: k, q: 0, qOnce: 0, qEtkin: 0, tutunma: 0.5, devir: 0, gerceklik: 1, tuketim: 0, yenilenme: 0, etiket: false, son: { ekle: 0, iptal: 0, dolum: 0, hayalet: 0, yenile: 0 }, ew: { ekle: 0, iptal: 0, dolum: 0, hayalet: 0, yenile: 0 } }; }
  /** ev: bu çerçevedeki olay miktarları (BTC); dt saniye */
  function kademeGuncelle(c, q, ev, dt) {
    var a = 1 - Math.exp(-dt / 10), t;
    q = Math.max(0, sayi(q));
    for (t in c.son) { c.son[t] = Math.max(0, sayi(ev[t])); c.ew[t] += a * (c.son[t] / dt - c.ew[t]); }
    if (c.qOnce > 1e-9) c.tutunma += a * (kirp(1 - (c.son.iptal + c.son.dolum) / c.qOnce, 0, 1) - c.tutunma);
    c.devir += a * ((c.son.ekle + c.son.iptal) / Math.max(q, 1e-3) / dt - c.devir);
    if (c.son.iptal > 1e-9) c.gerceklik += a * (kirp(1 - c.son.hayalet / c.son.iptal, 0, 1) - c.gerceklik);
    c.tuketim = c.ew.dolum; c.yenilenme = c.ew.yenile;
    // bağışıklık etiketi (opsonin): sürekli titreyen ve hızla dönen likidite "şüpheli"; derinliği nöronlara indirimli gider
    c.etiket = c.gerceklik < 0.35 && c.devir > 2;
    c.qOnce = q; c.q = q; c.qEtkin = AYAR.gerceklik ? q * (0.3 + 0.7 * c.gerceklik) : q;
    return c;
  }

  /* ===================== NÖRON HÜCRESİ ===================== */
  var RESEPTOR = [
    { ad: 'alış saldırısı', kanal: 'up', aciklama: 'gerçekleşen alış işlemi hacmi (saldırgan taraf)' },
    { ad: 'satış saldırısı', kanal: 'dn', aciklama: 'gerçekleşen satış işlemi hacmi' },
    { ad: 'satış kademesi tüketimi', kanal: 'up', aciklama: 'alanındaki satış kademelerinde dolum' },
    { ad: 'alış kademesi tüketimi', kanal: 'dn', aciklama: 'alanındaki alış kademelerinde dolum' },
    { ad: 'alış duvarı', kanal: 'up', aciklama: 'gerçeklik ağırlıklı alış derinliği' },
    { ad: 'satış duvarı', kanal: 'dn', aciklama: 'gerçeklik ağırlıklı satış derinliği' },
    { ad: 'satıcı geri çekilmesi', kanal: 'up', aciklama: 'satış tarafında hayalet olmayan iptal' },
    { ad: 'alıcı geri çekilmesi', kanal: 'dn', aciklama: 'alış tarafında hayalet olmayan iptal' },
    { ad: 'alış yenilenmesi', kanal: 'up', aciklama: 'alış tarafında gizli likidite (dolduğu halde azalmayan)' },
    { ad: 'satış yenilenmesi', kanal: 'dn', aciklama: 'satış tarafında gizli likidite' },
    { ad: 'hayalet gürültüsü', kanal: 'sh', aciklama: 'iki tarafta hızlı ekle-çek (güvenilmez likidite)' },
    { ad: 'tasfiye', kanal: 'pm', aciklama: 'zorunlu kapanış: kısa tasfiyesi yukarı, uzun tasfiyesi aşağı' }
  ];
  var DURUMLAR = ['YUKARI', 'AŞAĞI', 'DENGE', 'SAKİN', 'EMİLİM', 'BELİRSİZ'];
  var GEN_SINIR = { hill: [1, 3], tauM: [0.5, 8], tauCa: [5, 120], kappa: [0.2, 3], H: [5, 400], eta: [0.005, 0.08], duyar: [0.05, 0.6] };

  function Noron(ad, genom) {
    var g = Object.assign({ b0: 0, b1: 10, hill: 1.6, tauM: 1.5, tauCa: 30, kappa: 1, H: 50, eta: 0.03, duyar: 0.25, kitap: true, akis: true }, genom || {});
    for (var k in GEN_SINIR) if (g[k] !== undefined) g[k] = kirp(g[k], GEN_SINIR[k][0], GEN_SINIR[k][1]);
    var R = RESEPTOR.map(function (r) { return { ligand: 0, lHat: 0, o: 0, rho: 1, a: 0, ifade: 1, olcek: Olcek(180) }; });
    return {
      tur: 'noron', ad: ad, g: g, R: R,
      kanal: { up: 0, dn: 0, sh: 0, L: 0.05 }, V: 0, G: 0, Gort: 0, Ca: 0,
      mekano: { lambda: 0, vF: 1e-6, cPF: 0, A: 0, F: 0, dP: 0, Fort: 0 },
      mito: { ATP: 1, ROS: 0, hasar: 0, uretim: 0, tuketim: 0 },
      cekirdek: { TF: { gurultu: 0, trend: 0, aclik: 0 }, ifade: { guvenDolum: 0.5, derinlik: 0.5, kalsiyum: 0.5, reseptorYogunluk: 1 } },
      sinaps: { w: [0, 1.2, 0.6, 0.4, 0] }, // okuma: [sabit, V, Ca, emilim·yön, gerçeklik dengesizliği]
      p: 0.5, durum: 'SAKİN', durumV: 0, olasilik: {}, bek: [], karne: { n: 0, top: 0, ew: 0 }, dopamin: 0, iz: [], gecmis: []
    };
  }

  /** ligandlar: alıcı alanındaki kademe hücrelerinden ve işlemlerden (iptal hiçbir zaman işlem sayılmaz) */
  function ligandlar(n, doku, akis) {
    var g = n.g, L = new Array(12).fill(0), k, B, A;
    if (g.akis) { L[0] = akis.al; L[1] = akis.sat; }
    if (g.kitap) for (k = g.b0; k < g.b1 && k < D; k++) {
      B = doku.b[k]; A = doku.a[k];
      L[2] += A.son.dolum; L[3] += B.son.dolum;
      L[4] += B.qEtkin; L[5] += A.qEtkin;
      L[6] += Math.max(0, A.son.iptal - A.son.hayalet); L[7] += Math.max(0, B.son.iptal - B.son.hayalet);
      L[8] += B.son.yenile; L[9] += A.son.yenile;
      L[10] += B.son.hayalet + A.son.hayalet;
    }
    L[11] = akis.tasfiye;
    return L;
  }

  /** bir adım: doku = {b:[Kademe], a:[Kademe]}, akis = {al, sat, tasfiye (işaretli), dP (bp), dV (BTC)}, lm = log orta ×1e4 */
  function noronAdim(n, doku, akis, lm, V, dt) {
    var g = n.g, L = ligandlar(n, doku, akis), i, r, c = n.cekirdek, m = n.mito;
    // --- zar reseptörleri: Hill bağlanması + duyarsızlaşma (kullanılan reseptör içeri alınır, yavaş geri döner)
    for (i = 0; i < 12; i++) {
      r = n.R[i]; r.ligand = sayi(L[i]);
      var s = olc(r.olcek, r.ligand, dt) + 1e-9, lh = Math.abs(r.ligand) / s;
      r.lHat = lh; r.o = Math.pow(lh, g.hill) / (1 + Math.pow(lh, g.hill));
      r.rho = AYAR.duyarsizlasma ? kirp(r.rho + dt * ((1 - r.rho) / 10 - g.duyar * r.o * r.rho), 0.05, c.ifade.reseptorYogunluk) : 1;
      // gen ifadesi: gürültülü ortamda dolum reseptörleri güçlenir, gösterilen derinlik reseptörleri zayıflar
      r.ifade = i === 2 || i === 3 ? 0.5 + c.ifade.guvenDolum : i === 4 || i === 5 ? 0.5 + c.ifade.derinlik : 1;
      r.a = r.rho * r.o * r.ifade;
    }
    // --- iyon kanalları ve zar potansiyeli (bölücü normalizasyon)
    // fazik (olay) ve tonik (stok: derinlik duvarları) uyaran ayrı: etkinlik G yalnız olaylardan, yön her ikisinden
    var up = 0, dn = 0, upF = 0, dnF = 0;
    for (i = 0; i < 12; i++) { r = n.R[i]; var kn = RESEPTOR[i].kanal, tonik = i === 4 || i === 5; if (kn === 'up') { up += r.a; if (!tonik) upF += r.a; } else if (kn === 'dn') { dn += r.a; if (!tonik) dnF += r.a; } }
    if (akis.tasfiye > 0) { up += n.R[11].a; upF += n.R[11].a; } else if (akis.tasfiye < 0) { dn += n.R[11].a; dnF += n.R[11].a; }
    var sh = AYAR.sant ? 1.5 * n.R[10].a + 0.8 * Math.min(upF, dnF) : 0;
    n.kanal.up = up; n.kanal.dn = dn; n.kanal.sh = sh;
    var Gt = up + dn + sh + n.kanal.L, Vs = (up - dn) / Gt;
    n.V = kirp(Vs + (n.V - Vs) * Math.exp(-dt * Gt / g.tauM), -1, 1);
    n.G = upF + dnF; n.Gort += (1 - Math.exp(-dt / 120)) * (n.G - n.Gort);
    // --- mekanoreseptör: fiyat tepkisi (Kyle λ) ve emilim
    var me = n.mekano, F = akis.al - akis.sat, a = 1 - Math.exp(-dt / 60);
    me.F = F; me.dP = akis.dP;
    me.vF += a * (F * F - me.vF); me.cPF += a * (akis.dP * F - me.cPF); me.lambda = Math.max(0, me.cPF / (me.vF + 1e-9));
    me.Fort += a * (Math.abs(F) - me.Fort);
    if (!AYAR.mekano) { me.A = 0; me.lambda = 0; }
    else if (Math.abs(F) > 1.5 * me.Fort && me.lambda > 0) {
      var beklenen = me.lambda * Math.abs(F), gercek = akis.dP * Math.sign(F);
      me.A += (1 - Math.exp(-dt / 4)) * (kirp(1 - gercek / (beklenen + 1e-9), 0, 1) - me.A);
    } else me.A *= Math.exp(-dt / 8);
    // --- kalsiyum: süreklilik (yönlü sürüşün yavaş integrali)
    n.Ca = AYAR.kalsiyum ? kirp(n.Ca + dt * (-n.Ca / g.tauCa + g.kappa * c.ifade.kalsiyum * n.V * Math.min(2, n.G)), -5, 5) : 0;
    // --- okuma (sinapslar) ve hasar büzmesi
    var phi = [1, n.V, n.Ca / 5, me.A * Math.sign(F || 0) * -1, guvenDengesi(doku, g)];
    var z = 0; for (i = 0; i < 5; i++) z += n.sinaps.w[i] * phi[i];
    n.p = kirp(0.5 + (sig(z) - 0.5) * (1 - m.hasar), 0.02, 0.98);
    // --- tahmin kaydı ve hacim ufkunda sonuç (yalnız geçmiş → sızıntı yok)
    if (V >= (n._sonrakiV || 0)) { n.bek.push({ vh: V + g.H, lm: lm, p: n.p, phi: phi.slice() }); n._sonrakiV = V + g.H / 4; if (n.bek.length > 40) n.bek.shift(); }
    var surpriz = 0;
    while (n.bek.length && n.bek[0].vh <= V) {
      var b = n.bek.shift(), dl = lm - b.lm; if (!isFinite(dl) || dl === 0) continue;
      var y = dl > 0 ? 1 : 0, py = y ? b.p : 1 - b.p, odul = Math.log(py / 0.5), rpe = odul - n.karne.ew;
      n.karne.n++; n.karne.top += odul; n.karne.ew += 0.03 * (odul - n.karne.ew);
      n.dopamin = rpe;
      var kapi = kirp(0.5 + Math.abs(rpe), 0.5, 2);
      if (AYAR.ogrenme) for (i = 0; i < 5; i++) n.sinaps.w[i] = kirp(n.sinaps.w[i] * (1 - g.eta * 0.01) + g.eta * kapi * (y - b.p) * b.phi[i], -4, 4);
      // sürpriz: yalnız yazı-turadan kötü tahminin log kaybı (−ödül > 0); sürekli yanılan hücre hasar görür, ara sıra yanılan görmez
      m.ATP += 0.5 * odul; surpriz += Math.max(0, -odul);
    }
    // --- mitokondri: üretim − tüketim; ROS = sürpriz + gürültü maruziyeti; hasar onarımı ATP harcar
    m.uretim = 0.02; m.tuketim = 0.004 * n.R.reduce(function (s, x) { return s + x.rho; }, 0) + 0.006 * n.G;
    m.ATP = kirp(m.ATP + dt * (m.uretim - m.tuketim), 0, 2);
    // ROS: olağan düzeyin ÜSTÜNDEKİ hayalet maruziyeti (reseptör doluluğu olağanda ~0,5) + tahmin sürprizi
    m.ROS = Math.max(0, m.ROS * Math.exp(-dt / 20) + surpriz * 0.1 + dt * 0.1 * Math.max(0, n.R[10].o - 0.5));
    var onarim = Math.min(m.hasar, dt * 0.01 * m.ATP);
    m.hasar = kirp(m.hasar + dt * 0.02 * Math.max(0, m.ROS - 0.3) - onarim, 0, 1); m.ATP = Math.max(0, m.ATP - onarim * 0.5);
    if (!AYAR.mitokondri) { m.ROS = 0; m.hasar = 0; }
    // --- çekirdek: transkripsiyon faktörleri → gen ifadesi (yavaş)
    var ag = AYAR.gen ? 1 - Math.exp(-dt / 60) : 0;
    c.TF.gurultu += ag * (kirp(m.ROS + n.R[10].a, 0, 1) - c.TF.gurultu);
    c.TF.trend += ag * (kirp(Math.abs(n.Ca) / 3, 0, 1) - c.TF.trend);
    c.TF.aclik += ag * (kirp(1 - m.ATP / 0.5, 0, 1) - c.TF.aclik);
    c.ifade.guvenDolum += ag * (sig(4 * c.TF.gurultu - 1) - c.ifade.guvenDolum);
    c.ifade.derinlik += ag * (sig(1 - 4 * c.TF.gurultu) - c.ifade.derinlik);
    c.ifade.kalsiyum += ag * (sig(3 * c.TF.trend - 0.5) - c.ifade.kalsiyum);
    c.ifade.reseptorYogunluk += ag * (1 - 0.5 * c.TF.aclik - c.ifade.reseptorYogunluk);
    // --- akson: durum (histerezis: değişim için koşul en az 2 sn sürmeli)
    var hedef = durumBelirle(n);
    if (hedef !== n.durum) { if (n._aday !== hedef) { n._aday = hedef; n._adayT = 0; } n._adayT += dt; if (n._adayT >= 2) { n.durum = hedef; n._adayT = 0; } } else { n._aday = null; n._adayT = 0; }
    n.gecmis.push(n.V); if (n.gecmis.length > 240) n.gecmis.shift();
    return n;
  }
  function guvenDengesi(doku, g) { var b = 0, a = 0; for (var k = g.b0; k < g.b1 && k < D; k++) { b += doku.b[k].qEtkin; a += doku.a[k].qEtkin; } return b + a > 0 ? (b - a) / (b + a) : 0; }
  function durumBelirle(n) {
    var Grel = n.G / (n.Gort + 1e-9);
    if (n.mito.hasar > 0.6) return 'BELİRSİZ';
    if (Grel < 0.45) return 'SAKİN';
    if (n.mekano.A > 0.6 && Math.abs(n.mekano.F) > n.mekano.Fort) return 'EMİLİM';
    if (Math.abs(n.V) < 0.12) return 'DENGE';
    return n.V > 0 ? 'YUKARI' : 'AŞAĞI';
  }

  /* ===================== ORGANİZMA: doku + nöron topluluğu ===================== */
  var NORON_GENOM = [
    ['Dokunuş', { b0: 0, b1: 2, H: 10, tauM: 0.8, tauCa: 15 }], ['Yakın', { b0: 0, b1: 5, H: 20 }], ['Orta', { b0: 2, b1: 10, H: 50 }],
    ['Derin', { b0: 10, b1: 40, H: 200, tauM: 4, tauCa: 90 }], ['Akış', { b0: 0, b1: 0, kitap: false, H: 20 }],
    ['Duvar', { b0: 0, b1: 20, akis: false, H: 50 }], ['Emilim', { b0: 0, b1: 5, H: 50, kappa: 0.5 }], ['Bağışıklık', { b0: 0, b1: 10, H: 20, duyar: 0.5 }]
  ];
  function Organizma() {
    var doku = { b: [], a: [] };
    for (var k = 0; k < D; k++) { doku.b.push(Kademe('b', k)); doku.a.push(Kademe('a', k)); }
    return { doku: doku, noron: NORON_GENOM.map(function (x) { return Noron(x[0], x[1]); }), V: 0, lm: NaN, sonT: 0 };
  }
  /** servis çerçevesini uygula: c = {t, mid, D, H:{b,a}, olay:{ekle,iptal,dolum,hayalet,yenile}:{b,a}, islem:[[t,id,p,q,liq]]} */
  function cerceve(o, c) {
    var dt = o.sonT ? kirp((c.t - o.sonT) / 1000, 0.05, 2) : 0.25, k, t;
    o.sonT = c.t;
    var n = Math.min(D, c.D);
    for (k = 0; k < n; k++) for (var y = 0; y < 2; y++) {
      var s = y ? 'a' : 'b', ev = {};
      for (t in c.olay) ev[t] = c.olay[t][s][k];
      kademeGuncelle(o.doku[s][k], c.H[s][k], ev, dt);
    }
    var akis = { al: 0, sat: 0, tasfiye: 0, dP: 0 };
    for (var i = 0; i < c.islem.length; i++) { var x = c.islem[i]; if (x[4]) akis.tasfiye += x[3]; else if (x[3] > 0) akis.al += x[3]; else akis.sat -= x[3]; }
    o.V += akis.al + akis.sat;
    var lm = c.mid > 0 ? Math.log(c.mid) * 1e4 : o.lm;
    akis.dP = isFinite(o.lm) && isFinite(lm) ? lm - o.lm : 0; o.lm = lm;
    for (var j = 0; j < o.noron.length; j++) noronAdim(o.noron[j], o.doku, akis, lm, o.V, dt);
    return akis;
  }
  /** organizma görüşü: karnesi pozitif nöronların ağırlıklı oyu (karnesizler küçük ağırlıkla) */
  function gorus(o) {
    var say = {}, top = 0, pz = 0, pw = 0;
    o.noron.forEach(function (n) { var w = 0.2 + Math.max(0, n.karne.ew) * 50; say[n.durum] = (say[n.durum] || 0) + w; top += w; pz += w * n.p; pw += w; });
    var en = null; for (var d in say) if (!en || say[d] > say[en]) en = d;
    return { durum: en, pay: en ? say[en] / top : 0, p: pw ? pz / pw : 0.5 };
  }
  return { D: D, ayar: AYAR, RESEPTOR: RESEPTOR, DURUMLAR: DURUMLAR, NORON_GENOM: NORON_GENOM, Kademe: Kademe, kademeGuncelle: kademeGuncelle, Noron: Noron, noronAdim: noronAdim, Organizma: Organizma, cerceve: cerceve, gorus: gorus, durumBelirle: durumBelirle };
})();
