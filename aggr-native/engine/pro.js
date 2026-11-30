  /* =========================== UYANAN ALPHA PRO: saatlik tarama, sinyaller, görünüm =========================== */
  // Veri: radar katmanının indirdiği bütün vadeliler (rd.coin). Her saat kapanışında, Ateşleme hesabından sonra:
  //  1) piyasa bağlamı (pompa başlangıçları: şablondaki geçmiş + yeniler; dipte kontrat payı; BTC), 2) ilk geçiş: adaylar (puanı üst %1'e
  //  giren) için fonlama istenir, 3) ikinci geçiş: puan, PRO-A (üst %0,1) ve PRO-B (üst %0,5) sinyalleri — aynı kontratta sınıf başına 7 gün
  //  soğuma (mühürlü ileri defterdeki kural). Hesap sayfayı dondurmasın diye her adımda en çok PR_PARCA kontrat işlenir. Emir yok.
  var PR_SOG = 7 * 86400, PR_PARCA = 25, PR_SINIF = [['PRO-A', '0.999'], ['PRO-B', '0.995']];
  var pr = { hesapKap: 0, asama: null, islenen: 0, liste: [], dipteN: 0, durum: '' };
  var prSin = [];
  try { var prK0 = W.localStorage && W.localStorage.getItem('lie.pro'); if (prK0) { var prO = JSON.parse(prK0) || {}; prSin = Array.isArray(prO.s) ? prO.s : []; pr.islenen = +prO.i || 0; } } catch (e) { prSin = []; }
  function prKaydet() { try { W.localStorage.setItem('lie.pro', JSON.stringify({ s: prSin.slice(-300), i: pr.islenen })); } catch (e) { /* */ } }
  function prBirles(x, y) { var o = {}, k; for (k in x) o[k] = x[k]; for (k in y) o[k] = y[k]; return o; }
  /** sinyalin gidişatı ve 14 günlük sonucu: ×2, düşen bıçak (+%50'den önce −%30), E işlemi (+%100 / −%30 / 14 gün, maliyet %0,3) */
  function prSonuc(D, i) {
    var g = D.c[i], son = Math.min(D.say - 1, i + 336), tepe = -Infinity, dip = Infinity, E = null, dd = 0, ddK = false;
    for (var k = i + 1; k <= son; k++) {
      tepe = Math.max(tepe, D.h[k]); dip = Math.min(dip, D.l[k]);
      if (E === null) { if (D.l[k] <= 0.7 * g) E = Math.min(D.o[k], 0.7 * g) / g - 1 - 0.003; else if (D.h[k] >= 2 * g) E = 1 - 0.003; }
      if (!ddK) { if (D.l[k] <= 0.7 * g) { dd = 1; ddK = true; } else if (D.h[k] >= 1.5 * g) ddK = true; }
    }
    var bitti = i + 336 <= D.say - 1;
    return { saat: son - i, simdi: D.c[son] / g, tepe: isFinite(tepe) ? tepe / g : NaN, dip: isFinite(dip) ? dip / g : NaN, bitti: bitti, y: bitti ? (tepe >= 2 * g ? 1 : 0) : NaN, dd: bitti ? dd : NaN, E: bitti ? (E === null ? D.c[son] / g - 1 - 0.003 : E) : NaN };
  }
  function proHesap(kap, gecikti) {
    var Q = pr.asama, k, C;
    if (!Q || Q.kap !== kap) {
      var K = []; for (var s in rd.coin) { C = rd.coin[s]; if (!C.meta || !C.meta.etiket || C.ham.length < 480) continue; K.push({ m: { s: C.s, bas: C.meta.bas, etiket: C.meta.etiket }, D: rdD(C), C: C }); }
      Q = pr.asama = { kap: kap, K: K, B: prBaglam(K), ilk: Math.max(kap - 3600 - 7 * 86400, pr.islenen ? pr.islenen + 3600 : 0), sira: 0, gecis: 1, aday: {}, liste: [], dipte: 0, son: 0, yeni: [] };
    }
    var bitis = Math.min(Q.K.length, Q.sira + PR_PARCA);
    if (Q.gecis === 1) {
      for (; Q.sira < bitis; Q.sira++) {
        k = Q.K[Q.sira]; if (k.D.say < 800) continue; var ctx = prHazirla(k.D), en = 0;
        prSatirlar(k.m, k.D, Q.B, rd.fon[k.m.s] || null, function (i, x) { var yz = prIzler(k.m, k.D, ctx, Q.B.POMPA, i); if (!yz) return; var p = prPuan(prBirles(x, yz)); if (p > en) en = p; }, function (t) { return t >= Q.ilk; });
        if (en >= PR_MODEL.esik['0.99'].up) { Q.aday[k.m.s] = 1; rdFonAl(k.m.s, kap); }
      }
      pr.durum = 'ilk geçiş'; if (Q.sira < Q.K.length) return;
      Q.gecis = 2; Q.sira = 0; return;
    }
    if (rd.fonBek > 0 && !gecikti) { pr.durum = 'fonlama'; return; }
    for (; Q.sira < bitis; Q.sira++) {
      k = Q.K[Q.sira]; if (k.D.say < 800) continue; var D = k.D, ctx2 = prHazirla(D), m = k.m; C = k.C; Q.son = Math.max(Q.son, D.t[D.say - 1]);
      prSatirlar(m, D, Q.B, rd.fon[m.s] || null, function (i, x) {
        var yz = prIzler(m, D, ctx2, Q.B.POMPA, i); if (!yz) return; var X = prBirles(x, yz), p = prPuan(X);
        PR_SINIF.forEach(function (sk) {
          if (p < PR_MODEL.esik[sk[1]].up) return;
          var once = prSin.filter(function (S) { return S.s === m.s && S.k === sk[0]; }).reduce(function (a, S) { return Math.max(a, S.t); }, -Infinity);
          if (D.t[i] - once < PR_SOG) return;
          var S = { id: m.s + sk[0] + D.t[i], s: m.s, base: C.base, pz: C.pz, k: sk[0], t: D.t[i], c: D.c[i], p: +p.toFixed(4), tepe90: X.tepe90, vz72: X.vz72, alpha: X.alpha, canli: simdi() / 1000 - (D.t[i] + 3600) < 4200 };
          prSin.push(S); Q.yeni.push(S);
        });
        if (i === D.say - 1 && D.t[i] + 3600 >= kap) { Q.dipte++; if (p >= PR_MODEL.esik['0.95'].up) { var R = prPuan(X, true); Q.liste.push({ s: m.s, base: C.base, pz: C.pz, p: p, k: prSinif(p), c: D.c[i], tepe90: X.tepe90, vz72: X.vz72, r7g: X.r7g, alpha: X.alpha, katki: R.katki }); } }
      }, function (t) { return t >= Q.ilk; });
    }
    pr.durum = 'ikinci geçiş'; if (Q.sira < Q.K.length) return;
    // bitti: sıralama, gidişat, kayıt, duyuru
    prSin.sort(function (a, b) { return a.t - b.t; }); if (prSin.length > 300) prSin.splice(0, prSin.length - 300);
    prSin.forEach(function (S) { if (S.bitti) return; var C2 = rd.coin[S.s]; if (!C2 || !C2.ham.length) { if (simdi() / 1000 - S.t > 16 * 86400) { S.bitti = true; S.veriYok = true; } return; } var D2 = rdD(C2), i2 = rdBul(D2.t, S.t); if (i2 < 0) return; S.g = prSonuc(D2, i2); if (S.g.bitti) S.bitti = true; });
    pr.islenen = Math.max(pr.islenen, Q.son); pr.hesapKap = kap; pr.dipteN = Q.dipte; pr.liste = Q.liste.sort(function (a, b) { return b.p - a.p; }).slice(0, 15); pr.durum = 'hazır';
    prKaydet(); Q.yeni.filter(function (S) { return S.canli; }).forEach(prDuyur); pr.asama = null;
  }
  var PR_AD = { tepe90: 'zirveden uzaklık', hkAlpha: 'Alpha bulaşması', hkSek: 'sektör bulaşması', hkTum: 'piyasa bulaşması', dar7g: '7 günlük aralık', llik: 'sığ likidite', lyas: 'genç kontrat', vz72: 'hacim uyanışı', nz72: 'işlem uyanışı', cusum: 'birikimli uyanış', cusum24: 'birikimli uyanış', fonMin7g: 'fonlama', fon: 'fonlama', fon7g: 'fonlama', btcTepe30: 'BTC gücü', r30: '30 günlük düşüş', r7g: '7 günlük düşüş', sik: 'sıkışma', alpha: 'Alpha', meme: 'Meme', dip30: 'dibe yakınlık', tabanSaat: 'dipte süre', oncekiPompa: 'geçmiş pompalar', sonPompaGun: 'son pompa', oyn: 'oynaklık', buy72: 'alıcı payı', buy7g: 'alıcı payı', lv3g: 'hacim', lv7g: 'hacim', lv1g: 'hacim', ln3g: 'işlem sayısı', lsz3g: 'işlem büyüklüğü', hacimEgim: 'hacim eğilimi', piyasaDip: 'piyasa dipte', piyasaIsi: 'piyasa ısısı', alphaIsi: 'Alpha ısısı', sektorIsi: 'sektör ısısı', btc72: 'BTC 3 gün', yukDip: 'yükselen dip', r24: '24 saat', r72: '3 gün' };
  function prNeden(K) { var a = []; for (var k in K) a.push([k, K[k]]); a.sort(function (x, y) { return y[1] - x[1]; }); var gor = {}, o = []; a.forEach(function (x) { var ad = PR_AD[x[0]] || x[0]; if (x[1] > 0.15 && !gor[ad] && o.length < 3) { gor[ad] = 1; o.push(ad); } }); return o; }
  function prDuyur(S) {
    if (S.k !== 'PRO-A') return;
    var metin = 'Uyanan Alpha PRO · giriş ' + masaPx(S.c) + ' · zirvesinin %' + (100 * S.tepe90).toFixed(0) + '\'inde · al-sat önerisi değil';
    anlat('pr' + S.id, 'PRO · ' + S.base + ' · ' + metin, T.mint || T.vurgu, 1);
    if (ui.masa.bil) uyariVer({ anahtar: 'pr' + S.id, baslik: S.base + ' · UYANAN ALPHA PRO', metin: metin, renk: T.mint || T.vurgu, onem: 2, tikla: function () { msGit(S.pz); } });
  }
  /* ---------- görünüm ---------- */
  function prListeHtml() {
    if (!pr.hesapKap) return '<div class="ac">PRO, bütün vadeli piyasanın geçmişi indikten sonra ilk hesabını yapar' + (pr.asama ? ' (' + (pr.asama.gecis === 1 ? 'ilk' : 'ikinci') + ' geçiş ' + Math.min(pr.asama.sira, pr.asama.K.length) + '/' + pr.asama.K.length + ')' : '') + '. Yalnız dipte bekleyen, henüz koşmamış coinlere bakar.</div>';
    var e = PR_MODEL.esik, alt = e['0.95'].up, ust = e['0.999'].up, h = '';
    if (!pr.liste.length) h += '<div class="ac">Şu an PRO puanı yüksek (üst %5) dipte bekleyen coin yok.</div>';
    pr.liste.forEach(function (x) {
      var w = Math.max(4, Math.min(100, (Math.log(x.p) - Math.log(alt)) / (Math.log(ust) - Math.log(alt)) * 100));
      h += '<button class="rd-s" data-pz="' + kac(x.pz) + '" title="Grafiğe git"><b>' + kac(x.base) + '</b><i class="pl ' + (x.k ? 'g' + x.k.toLowerCase() : 'p0') + '" title="' + (x.k ? 'PRO-' + x.k : 'üst %5') + '">' + (x.k || '·') + '</i><span class="br g"><i style="width:' + w.toFixed(0) + '%"></i></span><em class="ek">%' + (100 * x.tepe90).toFixed(0) + '</em>' +
        '<small>neden: ' + kac(prNeden(x.katki).join(' · ') || '—') + ' · hacim z ' + (isFinite(x.vz72) ? x.vz72.toFixed(1) : '-') + (x.alpha && prNeden(x.katki).indexOf('Alpha') < 0 ? ' · Alpha' : '') + '</small></button>';
    });
    return h + '<div class="ac">Çubuk: PRO puanı (A üst %0,1 · B üst %0,5 · C üst %1 · · üst %5). Sağdaki sayı: fiyat 90 günlük zirvesinin yüzde kaçında. Dipte bekleyen ' + pr.dipteN + ' kontrat arasından. Mühürlü ikinci bakışta PRO-A sinyallerinin %13,6\'sı 14 günde ×2 oldu, %21\'i önce −%30 düştü.</div>';
  }
  function prSinyalHtml() {
    var A = prSin.filter(function (S) { return !S.bitti; }).slice().reverse(), B2 = prSin.filter(function (S) { return S.bitti && !S.veriYok; }).slice(-10).reverse(), h = '<h4>UYANAN ALPHA PRO</h4>';
    if (!A.length) h += '<div class="ac">Açık PRO sinyali yok. PRO-A geldiğinde zil çalar; kart 14 gün izlenir.</div>';
    A.slice(0, 12).forEach(function (S) {
      var g = S.g || {};
      h += '<div class="sk rd-k pro"><button class="sg" data-pz="' + kac(S.pz) + '" title="Grafiğe git"><b>' + kac(S.base) + '</b><i class="pl g' + S.k.slice(4).toLowerCase() + '">' + S.k + '</i><span>' + (S.canli ? 'canlı' : 'sayfa açılmadan önce') + '</span><em>' + msGun(S.t + 3600) + '</em></button>' +
        '<div class="sv"><span>giriş <b>' + masaPx(S.c) + '</b></span><span>şimdi <b>' + rdYuz(g.simdi - 1) + '</b></span><span>tepe <b>' + rdYuz(g.tepe - 1) + '</b></span><span>dip <b>' + rdYuz(g.dip - 1) + '</b></span></div>' +
        '<div class="sb"><span>' + (isFinite(g.saat) ? '14 günün ' + g.saat + '. saati' : 'yeni') + ' · zirvesinin %' + (100 * S.tepe90).toFixed(0) + '\'inde</span></div></div>';
    });
    if (B2.length) h += '<div class="hl">' + B2.map(function (S) { var g = S.g || {}; return '<button class="h" data-pz="' + kac(S.pz) + '"><span class="hz">' + msGun(S.t + 3600) + '</span><span class="hb">' + kac(S.base) + ' ' + S.k + ' · tepe ' + rdYuz(g.tepe - 1) + ' · işlem ' + rdYuz(g.E, 1) + '</span><span class="hk" style="color:' + (g.y ? 'var(--l-m)' : g.dd ? 'var(--l-a)' : 'var(--l-s)') + '">' + (g.y ? '×2 oldu' : g.dd ? 'bıçak' : 'olmadı') + '</span></button>'; }).join('') + '</div>';
    return h;
  }
  var PR_MUHUR = Date.parse('2026-11-30T18:00:00Z') / 1000;
  function prKarneHtml() {
    var h = '<h4>UYANAN ALPHA PRO · MÜHÜRLÜ SINAMALAR</h4><div class="rd-t"><span></span><span>sinyal</span><span>14 günde ×2</span><span>işlem ort.</span>';
    [['Doğrulama · Oca–May 2026', 93, '%15,1', '+%1,3'], ['İkinci bakış · Haz–Kas 2026', 184, '%13,6', '+%7,2 (t 2,0)'], ['K1 kuralı · aynı dönem', 163, '%16,0', '+%0,7']].forEach(function (x) { h += '<b>' + x[0] + '</b><span>' + x[1] + '</span><em>' + x[2] + '</em><span>' + x[3] + '</span>'; });
    var S = prSin.filter(function (x) { return x.t >= PR_MUHUR && x.bitti && !x.veriYok; }), n = S.length;
    h += '</div><div class="ac">PRO-A ikinci bakışta düşen bıçak oranını %35\'ten %21\'e indirdi. Kâr, bu dönem daha önce kullanıldığı için ileriye kayıtla doğrulanacak: mühürlü defter bilgisayarda (npm run pro:surekli). Bu sayfanın kaydı: ' + n + ' sonuçlanan sinyal' + (n ? ', ×2 olan %' + (100 * S.filter(function (x) { return x.g && x.g.y; }).length / n).toFixed(0) + ', işlem ort. ' + rdYuz(S.reduce(function (a, x) { return a + (x.g ? x.g.E : 0); }, 0) / n, 1) : '') + '.</div>';
    return h;
  }
