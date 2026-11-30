  /* =========================== MİKRO YAPI: fiyat etkisi (Kyle λ), emilim, bilgi payı, kademeli çıkış, müzayede haritası =========================== */
  // Kaynaklar: Kyle (1985) ΔP = λ·akış · Glosten–Milgrom (1985) makas = bilgi + sipariş maliyeti · Hasbrouck (1991) etkinin kalıcı kısmı ·
  // Bouchaud vd. (karekök etki yasası, akış işaretinin uzun hafızası) · Almgren–Chriss (2000) kademeli çıkış · CBOT Market Profile.
  // Veri: bütün borsaların gerçekleşen işlemleri 10 saniyelik kovalarda; fiyat yalnız grafikteki piyasadan.
  var MK_SN = 10, mkK = [], mkSonT = 0;
  function mikroEkle(side, usdv, ts) {
    var k = Math.floor(ts / 1000 / MK_SN), s = mkK[mkK.length - 1];
    if (!s || k > s.k) { if (mkK.length > 400) mkK.shift(); s = { k: k, net: 0, top: 0, p: 0 }; mkK.push(s); }
    else if (k < s.k) { for (var q = mkK.length - 2; q >= 0 && mkK[q].k >= k; q--) if (mkK[q].k === k) { s = mkK[q]; break; } if (s.k !== k) return; }
    s.net += side * usdv; s.top += usdv;
  }
  function mikroFiyat(p) { var s = mkK[mkK.length - 1]; if (s && p > 0) s.p = p; }
  function mikroSifirla() { mkK = []; }
  /** son dk dakikadaki kovalar: fiyatı bilinen ardışık çiftler [Δbp, net M$, toplam M$] */
  function mikroCift(dk, L, kSimdi) {
    L = L || mkK; var k1 = kSimdi === undefined ? Math.floor(simdi() / 1000 / MK_SN) : kSimdi, o = [];
    for (var i = 1; i < L.length; i++) { if (L[i].k <= k1 - dk * 60 / MK_SN) continue; var a = L[i - 1], b = L[i]; if (a.p > 0 && b.p > 0 && b.k === a.k + 1) o.push([Math.log(b.p / a.p) * 1e4, b.net / 1e6, b.top / 1e6]); }
    return o;
  }
  /** en küçük kareler: y = λx. λ (bp / M$), t, R² */
  function mikroEgim(C) {
    var n = C.length, sx = 0, sy = 0, i; if (n < 20) return null;
    for (i = 0; i < n; i++) { sx += C[i][1]; sy += C[i][0]; } sx /= n; sy /= n;
    var xx = 0, xy = 0, yy = 0; for (i = 0; i < n; i++) { var x = C[i][1] - sx, y = C[i][0] - sy; xx += x * x; xy += x * y; yy += y * y; }
    if (!(xx > 0) || !(yy > 0)) return null;
    var l = xy / xx, ht = yy - l * xy, se = Math.sqrt(Math.max(1e-12, ht / (n - 2) / xx));
    return { l: l, t: l / se, r2: xy * xy / (xx * yy), n: n, sdx: Math.sqrt(xx / n), sdy: Math.sqrt(yy / n) };
  }
  /** birinci derece ardışık bağıntı: akış işaretinin hafızası (uzun hafıza → büyük emir parçalanıyor) */
  function mikroHafiza(C) { var n = C.length; if (n < 30) return NaN; var a = 0, b = 0; for (var i = 0; i < n; i++) { var s = C[i][1] > 0 ? 1 : C[i][1] < 0 ? -1 : 0; b += s * s; if (i) a += s * (C[i - 1][1] > 0 ? 1 : C[i - 1][1] < 0 ? -1 : 0); } return b > 0 ? a / b : NaN; }
  /** özet: λ, etki, emilim (son 5 dk), likidite rejimi */
  function mikroOzet(L, kSimdi) {
    var C30 = mikroCift(30, L, kSimdi), C5 = mikroCift(5, L, kSimdi), E = mikroEgim(C30); if (!E || C5.length < 8) return null;
    var net5 = 0, dp5 = 0, top5 = 0; C5.forEach(function (c) { net5 += c[1]; dp5 += c[0]; top5 += c[2]; });
    var bek = E.l * net5, z = E.sdx > 0 ? net5 / (E.sdx * Math.sqrt(C5.length)) : 0, oran = Math.abs(bek) > 0.3 ? dp5 / bek : NaN;
    var em = 0; // +1: satışı emen pasif alıcı, −1: alımı emen pasif satıcı
    if (E.t > 2 && Math.abs(z) > 1.2 && isFinite(oran) && oran < 0.25) em = z < 0 ? 1 : -1;
    // son 5 dk λ / son 30 dk λ: >1,6 → defter inceldi
    var E5 = mikroEgim(mikroCift(8, L, kSimdi));
    return { lam: E.l, t: E.t, r2: E.r2, net5: net5, dp5: dp5, bek: bek, oran: oran, z: z, emilim: em, hafiza: mikroHafiza(C30), ince: E5 && E.l > 0 && E5.l / E.l > 1.6, sig: E.sdy, hac: top5 * 12 };
  }
  /** karekök etki yasası: Q M$'lık emrin beklenen etkisi (bp) ≈ σ_gün × √(Q / günlük hacim) */
  function mikroEtki(Qusd, sigGunBp, gunHacUsd) { return Qusd > 0 && gunHacUsd > 0 ? sigGunBp * Math.sqrt(Qusd / gunHacUsd) : NaN; }
  /** Almgren–Chriss: yarı ömür (dk) ve dilim sayısı. λr = riskten kaçınma (USD⁻¹); η = geçici etki bp/(M$/dk) */
  function mikroCikis(Qusd, sigDkBp, etaBp, kacinma) {
    if (!(Qusd > 0) || !(sigDkBp > 0) || !(etaBp > 0)) return null;
    // κ² = λσ²/η: σ bp/√dk, η bp per (M$/dk), Q M$
    var Q = Qusd / 1e6, kap = Math.sqrt((kacinma || 0.02) * sigDkBp * sigDkBp / etaBp), T = Math.max(0.25, Math.min(60, 1.5 / kap)), hizli = etaBp * Q / T;
    return { yari: Math.LN2 / kap, sure: T, dilim: Math.max(2, Math.min(12, Math.ceil(hizli / 1.5) + 1)), etki: hizli, tek: etaBp * Q / 0.1 };
  }

  /* ---------- müzayede haritası (Market Profile, 24 saatlik kripto gününe uyarlanmış) ---------- */
  // Gün = 00:00 UTC. 30 dakikalık "harfler" (TPO), açılış aralığı = ilk 60 dk, değer alanı = %70 hacim. Dünkü değere göre konum ve
  // "kabul" (dışarıda art arda iki 30 dk kapanışı) ile "ret" ayrımı. Harita; tek başına sinyal olarak SINANMADI.
  function muzayede(bugun, dunP, profil0, fiyat) {
    if (!bugun || bugun.length < 60 || !profil0) return null;
    var bas = bugun[0].t, har = {}, ib = { h: -Infinity, l: Infinity }, hi = -Infinity, lo = Infinity, al = 0, q = 0;
    bugun.forEach(function (x) {
      var b = Math.floor((x.t - bas) / 18e5), g = har[b] || (har[b] = { h: -Infinity, l: Infinity, c: 0, al: 0, q: 0 });
      g.h = Math.max(g.h, x.h); g.l = Math.min(g.l, x.l); g.c = x.c; g.al += x.al; g.q += x.q;
      if (x.t - bas < 36e5) { ib.h = Math.max(ib.h, x.h); ib.l = Math.min(ib.l, x.l); }
      hi = Math.max(hi, x.h); lo = Math.min(lo, x.l); al += x.al; q += x.q;
    });
    var B = Object.keys(har).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return har[k]; });
    var ibB = ib.h - ib.l, uy = (hi - ib.h) / ibB, ay = (ib.l - lo) / ibB, tur, acik;
    if (uy < 0.1 && ay < 0.1) { tur = 'Dengeli gün'; acik = 'fiyat açılış aralığının dışına çıkmadı'; }
    else if (uy > 0.1 && ay > 0.1) { tur = 'Nötr gün'; acik = 'iki yana da taştı, kimse kazanmadı'; }
    else { var t = Math.max(uy, ay), y = uy > ay ? 'yukarı' : 'aşağı'; if (t > 1.5) { tur = 'Trend günü ' + (uy > ay ? '▲' : '▼'); acik = 'açılış aralığının ' + t.toFixed(1) + ' katı ' + y + ' taştı'; } else { tur = 'Taşmalı gün ' + (uy > ay ? '▲' : '▼'); acik = 'açılış aralığının dışına ' + y + ' taştı'; } }
    // kuyruk: en uçta yalnız tek harfin gördüğü bölge (hızlı ret)
    var ust2 = -Infinity, alt2 = Infinity; B.slice().sort(function (a, b) { return b.h - a.h; }).slice(1, 2).forEach(function (x) { ust2 = x.h; }); B.slice().sort(function (a, b) { return a.l - b.l; }).slice(1, 2).forEach(function (x) { alt2 = x.l; });
    var son2 = B.slice(-3, -1), yer = null;
    if (dunP) {
      var dis = fiyat > dunP.vah ? 1 : fiyat < dunP.val ? -1 : 0, kabul = dis !== 0 && son2.length === 2 && son2.every(function (x) { return dis > 0 ? x.c > dunP.vah : x.c < dunP.val; });
      var ak = son2.reduce(function (a, x) { return a + 2 * x.al - x.q; }, 0);
      yer = { dis: dis, kabul: kabul, akis: ak, tip: dis === 0 ? 'değer içinde' : (ak * dis > 0 ? 'girişken' : 'tepkisel') + ' ' + (dis > 0 ? 'alıcı bölgesi' : 'satıcı bölgesi') };
    }
    var goc = dunP ? (profil0.val > dunP.vah ? 2 : profil0.vah < dunP.val ? -2 : profil0.poc > dunP.poc && profil0.vah > dunP.vah ? 1 : profil0.poc < dunP.poc && profil0.val < dunP.val ? -1 : 0) : 0;
    return { tur: tur, acik: acik, ibH: ib.h, ibL: ib.l, kuyU: hi - ust2, kuyA: alt2 - lo, hi: hi, lo: lo, yer: yer, goc: goc, harf: B.length, aralik: (hi - lo) };
  }
  function mikroKart(a, d, k, y, ip) { return '<div title="' + kac(ip || '') + '"><div class="pa">' + kac(a) + '</div><div class="pd"' + (y ? ' style="color:var(--l-' + (y > 0 ? 'b' : 'r') + ')"' : '') + '>' + kac(d) + '</div><div class="pk">' + (kac(k) || '&nbsp;') + '</div></div>'; }
  function mikroHtml(mid) {
    var kart = mikroKart;
    var M = mikroOzet(), h = '<h4>FİYAT ETKİSİ · EMİLİM (' + canliBorsa() + ' borsanın işlemleri)</h4>';
    if (!M) h += '<div class="ac">Ölçüm için ~6 dakika canlı işlem birikmeli.</div>';
    else {
      h += '<div class="pz">' + kart('1 M$ net alım fiyatı', (M.lam >= 0 ? '+' : '−') + Math.abs(M.lam).toFixed(2) + ' bp', 'oynatıyor (Kyle λ, 30 dk) · t ' + M.t.toFixed(1) + (M.ince ? ' · defter inceldi' : ''), M.ince ? -1 : 0, 'λ büyükse defter incedir: küçük emir bile fiyatı oynatır') +
        kart('Son 5 dk net akış', (M.net5 >= 0 ? '+' : '−') + Math.abs(M.net5).toFixed(1) + 'M$', 'beklenen ' + (M.bek >= 0 ? '+' : '−') + Math.abs(M.bek).toFixed(1) + ' bp · olan ' + (M.dp5 >= 0 ? '+' : '−') + Math.abs(M.dp5).toFixed(1) + ' bp', M.net5 > 0 ? 1 : -1, '') +
        kart('Emilim', M.emilim > 0 ? 'ALICI emiyor' : M.emilim < 0 ? 'SATICI emiyor' : 'yok', M.emilim ? 'akış güçlü ama fiyat gitmiyor' : 'fiyat akışla uyumlu', M.emilim, 'Güçlü piyasa emri fiyatı oynatamıyorsa karşıda sabırlı biri vardır') +
        kart('Akışın hafızası', isFinite(M.hafiza) ? M.hafiza.toFixed(2) : '-', M.hafiza > 0.25 ? 'büyük emir parçalanıyor' : 'dağınık', 0, 'Alım alımı, satım satımı izliyorsa bir büyük emir parça parça giriyor olabilir') + '</div>';
    }
    var bu = gun.mum.filter(function (x) { return x.t >= gun.bas; }), Z = muzayede(bu, gun.once, gun.profil, mid);
    if (Z) {
      var P = gun.profil, D = gun.once;
      h += '<h4>MÜZAYEDE HARİTASI (Market Profile, gün 00:00 UTC)</h4><div class="pz">' + kart('Gün tipi', Z.tur, Z.acik, 0, 'Açılış aralığı = günün ilk 60 dakikası') +
        kart('Dünkü değere göre', Z.yer ? (Z.yer.dis > 0 ? 'üstünde' : Z.yer.dis < 0 ? 'altında' : 'içinde') : '-', Z.yer ? (Z.yer.dis ? (Z.yer.kabul ? 'kabul edildi (iki 30 dk kapanış)' : 'henüz kabul yok') + ' · ' + Z.yer.tip : 'değer içinde gidip gelme beklenir') : 'dün yok', Z.yer ? Z.yer.dis : 0, '') +
        kart('Değer göçü', Z.goc === 2 ? 'tamamen yukarı' : Z.goc === -2 ? 'tamamen aşağı' : Z.goc > 0 ? 'yukarı' : Z.goc < 0 ? 'aşağı' : 'yatay', D ? 'dün ' + fmtPx(D.val) + ' – ' + fmtPx(D.vah) : '', Z.goc, '') +
        kart('Açılış aralığı', fmtPx(Z.ibL) + ' – ' + fmtPx(Z.ibH), 'bugün POC ' + fmtPx(P.poc) + ' · VAL ' + fmtPx(P.val) + ' · VAH ' + fmtPx(P.vah), 0, '') + '</div><div class="ac">Harita; tek başına sinyal olarak sınanmadı.</div>';
    }
    return h;
  }
