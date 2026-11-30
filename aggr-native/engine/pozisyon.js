  /* =========================== POZİSYON TAKİBİ: girilen açık pozisyonu izler, engeli ve tehlikeyi söyler (emir GÖNDERMEZ) =========================== */
  // Kullanıcı giriş, miktar, stop ve hedefleri yazar. Motor; yapı, akış, emilim, defter duvarı, açık pozisyon, fonlama ve BTC'yi bir arada
  // okur ve kural tabanlı seçenekler gösterir: bekle · stopu taşı · kısmi kâr · hedge · kademeli azalt. Panik yok: hüküm ancak koşul
  // birkaç ölçüm boyunca sürerse değişir, yapı yalnız KAPANAN mumla bozulur. Yatırım tavsiyesi değildir; karar kullanıcınındır.
  if (!ui.pozlar || typeof ui.pozlar !== 'object') ui.pozlar = {};
  var pzDurum = {}, pzT = 0, pzEl = null, pzHtml = '', pzEt = {}, pzSur = null, PZ_UCRET = 5;
  function pozAl() { return ui.pozlar[SEM.pazar] || null; }
  function pozFiyat() { return anaFiyat.p > 0 && simdi() - anaFiyat.t < 30000 ? anaFiyat.p : sonFiyatAl(); }
  /** pozisyonun hesabı: net kâr (ücret dahil), R, stop/hedef uzaklıkları */
  function pozHesap(P, p) {
    var y = P.yon, brut = (p - P.giris) * P.adet * y, uc = (P.giris + p) * P.adet * PZ_UCRET / 1e4, h = 0;
    if (P.hedge && P.hedge.adet > 0) { h = (P.hedge.giris - p) * P.hedge.adet * y; uc += (P.hedge.giris + p) * P.hedge.adet * PZ_UCRET / 1e4; }
    var r0 = P.stop0 > 0 ? Math.abs(P.giris - P.stop0) : NaN, o = { brut: brut, hedge: h, ucret: uc, net: brut + h - uc + (P.alinan || 0), R: isFinite(r0) && r0 > 0 ? (p - P.giris) * y / r0 : NaN, yuz: (p / P.giris - 1) * y, buyukluk: P.adet * p };
    o.riskUsd = P.stop > 0 ? Math.max(0, (P.giris - P.stop) * y) * P.adet : NaN;
    o.stopUz = P.stop > 0 ? (p - P.stop) * y / p : NaN;
    o.teminat = P.kal > 0 ? P.giris * P.adet / P.kal : NaN; o.roe = o.teminat > 0 ? o.net / o.teminat : NaN;
    o.tasfiye = P.kal > 1 ? P.giris * (1 - y * (1 / P.kal - 0.005)) : NaN; // yalıtılmış teminat için kaba hesap (%0,5 bakım)
    o.tp = (P.tp || []).filter(function (t) { return t > 0; }).map(function (t) { return { p: t, uz: (t - p) * y / p, usd: (t - P.giris) * y * P.adet, oldu: (p - t) * y >= 0 }; });
    return o;
  }
  /** pozisyonun okuması: saf hesap. B: {p, atr, yapi:{durum, ic, icStop}, ust:{durum}, mikro, duvarOn, duvarArka, oi15, dp15, fon, btc, tfAd} */
  function pozOku(P, H, B) {
    var y = P.yon, s = [], ekle = function (ad, e, m, ag) { s.push({ ad: ad, e: e, m: m, ag: ag || 1 }); };
    if (B.yapi) {
      ekle('Yapı ' + B.tfAd, B.yapi.durum * y > 0 ? 1 : B.yapi.durum * y < 0 ? -1 : B.yapi.ana * y < 0 ? -0.5 : 0, B.yapi.durum * y > 0 ? 'fiyat aralığın senin yönünde dışında (itki)' : B.yapi.durum * y < 0 ? 'fiyat aralığın TERS yönde dışında' : 'fiyat aralık içinde, yön ' + (B.yapi.ana * y > 0 ? 'senden yana' : B.yapi.ana * y < 0 ? 'sana karşı' : 'belirsiz'), 2);
      if (B.yapi.ic * y < 0) ekle('İç yapı', -0.5, 'iç yapı ters döndü (ilk uyarı, tek başına çıkış değil)');
    }
    if (B.ust) ekle('Yapı ' + B.ust.ad, B.ust.durum * y > 0 ? 1 : B.ust.durum * y < 0 ? -1 : 0, B.ust.durum * y > 0 ? 'üst dilim senden yana' : B.ust.durum * y < 0 ? 'üst dilim sana karşı' : 'üst dilim kararsız', 2);
    if (B.mikro) {
      var m = B.mikro, z = m.z * y; ekle('Akış 5 dk', clamp(z / 2, -1, 1), (m.net5 >= 0 ? '+' : '−') + Math.abs(m.net5).toFixed(1) + 'M$ net ' + (m.net5 >= 0 ? 'alım' : 'satım'));
      if (m.emilim) ekle('Emilim', m.emilim * y, m.emilim * y > 0 ? (y > 0 ? 'satışlar emiliyor, altta sabırlı alıcı var' : 'alımlar emiliyor, üstte sabırlı satıcı var') : (y > 0 ? 'alımlar emiliyor, üstte sabırlı SATICI var' : 'satışlar emiliyor, altta sabırlı ALICI var'), 1.5);
      if (m.ince) ekle('Defter', 0, 'defter inceldi: küçük emirler fiyatı fazla oynatıyor');
    }
    if (B.duvarOn) ekle('Önde duvar', -1, usd(B.duvarOn.v) + '$ ' + (y > 0 ? 'satış' : 'alış') + ' ' + fmtPx(B.duvarOn.p) + (B.duvarOn.tuttu ? ', ' + B.duvarOn.tuttu + ' kez tuttu' : ''), B.duvarOn.tuttu ? 1.5 : 0.7);
    if (B.duvarArka) ekle('Arkada duvar', 1, usd(B.duvarArka.v) + '$ ' + (y > 0 ? 'alış' : 'satış') + ' ' + fmtPx(B.duvarArka.p) + ' seni kolluyor', B.duvarArka.tuttu ? 1 : 0.5);
    if (isFinite(B.oi15) && isFinite(B.dp15) && Math.abs(B.oi15) > 0.3 && Math.abs(B.dp15) > 0.15) { var ayni = B.dp15 * y > 0; ekle('Açık pozisyon', ayni ? (B.oi15 > 0 ? 0.5 : -0.3) : (B.oi15 > 0 ? -0.5 : 0.2), ayni ? (B.oi15 > 0 ? 'yeni para senin yönünde giriyor' : 'hareket kapanan ters pozisyonlardan, yakıtı azalabilir') : (B.oi15 > 0 ? 'sana karşı yeni pozisyon açılıyor' : 'senin yönündekiler kapatıyor, taze satıcı yok')); }
    if (isFinite(B.fon) && Math.abs(B.fon) > 0.0005) ekle('Fonlama', B.fon * y > 0 ? -0.4 : 0.4, B.fon * y > 0 ? 'kalabalık senin tarafında, ücret ödüyorsun' : 'karşı taraf sana ödüyor');
    if (isFinite(B.btc) && Math.abs(B.btc) > 0.006) ekle('BTC (4 saat)', clamp(B.btc * y / 0.02, -1, 1), 'BTC ' + (B.btc > 0 ? '+' : '−') + '%' + Math.abs(B.btc * 100).toFixed(1));
    var top = 0, ag = 0; s.forEach(function (x) { top += x.e * x.ag; ag += x.ag; });
    var puan = ag ? top / ag : 0;
    var engel = !!B.duvarOn && B.duvarOn.uzAtr < 0.6 && (B.duvarOn.tuttu >= 2 || (B.mikro && B.mikro.emilim * y < 0) || B.duvarOn.bekle > 300000);
    var bozuk = !!B.yapi && B.yapi.durum * y < 0 && (!B.ust || B.ust.durum * y < 0 || (B.ust.durum === 0 && B.ust.ana * y < 0));
    var gecti = P.stop > 0 && B.p > 0 && (B.p - P.stop) * y <= 0;
    if (H.R < -0.6 && puan > 0.2 && !bozuk) puan = 0; // derin ekside iyi görünen okuma "sağlam" sayılmaz
    var durum = gecti ? 'stop' : bozuk ? 'bozuk' : engel ? 'engel' : puan < -0.25 ? 'yipra' : puan > 0.2 ? 'saglam' : 'bekle';
    return { s: s, puan: puan, durum: durum, engel: engel, bozuk: bozuk };
  }
  var PZ_AD = { stop: 'STOP GEÇİLDİ', saglam: 'TEZ SAĞLAM', bekle: 'BEKLE · KARARSIZ', yipra: 'TEZ YIPRANIYOR', engel: 'ENGELDE', bozuk: 'TEZ BOZULDU' };
  /** seçenekler: kural + sebep + rakam. Her biri {ad, m, is: {tip, …}} */
  function pozSecenek(P, H, O, B) {
    var y = P.yon, L = [], p = B.p, yapiStop = B.yapi && B.yapi.icStop > 0 && (p - B.yapi.icStop) * y > 0 ? B.yapi.icStop : NaN, anaStop = B.yapi && B.yapi.anaStop > 0 && (p - B.yapi.anaStop) * y > 0 ? B.yapi.anaStop : NaN;
    var uygunStop = isFinite(anaStop) ? anaStop : yapiStop, gel = adimYuvarla;
    if (O.durum === 'stop') return [{ ad: 'Plan: pozisyon burada biterdi', m: 'Fiyat ' + fmtPx(p) + ', stopun ' + fmtPx(P.stop) + ' geçildi; kayıp ≈ ' + kasaUsd((P.stop - P.giris) * y * P.adet) + '. Borsadaki stopun çalıştıysa takibi bitir.', is: { tip: 'bitir' } }, { ad: 'Stop çalışmadıysa', m: 'Yazdığın kural buydu. Stopu uzağa taşımak, küçük kaybı büyütmenin en sık görülen yoludur; yeniden girmek için yeni bir kurulum beklenir.', is: null }];
    if (!(P.stop > 0)) { if (isFinite(uygunStop)) L.push({ ad: 'Stopunu yaz: ' + fmtPx(uygunStop), m: 'Stopu olmayan pozisyon yönetilemez. Yapının koruduğu yer bu: son ' + (uygunStop === anaStop ? 'ana' : 'iç') + (y > 0 ? ' dibin altı' : ' tepenin üstü') + '. Orada kayıp ≈ ' + kasaUsd((uygunStop - P.giris) * y * P.adet) + '.', is: { tip: 'stop', p: gel(uygunStop) } }); else L.push({ ad: 'Stopunu yaz', m: 'Stopu olmayan pozisyon yönetilemez.', is: null }); }
    if (P.kal > 1 && P.stop > 0 && isFinite(H.tasfiye) && (P.stop - H.tasfiye) * y < 0) L.push({ ad: 'Stopun tasfiye fiyatının ötesinde', m: 'Kaldıraç ' + P.kal + '×: tasfiye ≈ ' + fmtPx(H.tasfiye) + '. Stop çalışmadan tasfiye olabilirsin; kaldıracı ya da miktarı düşürmek, ya da stopu içeri almak gerekir.', is: null });
    if (O.durum === 'engel' && B.duvarOn) {
      var w = B.duvarOn, dest = isFinite(yapiStop) ? yapiStop : P.stop > 0 && (p - P.stop) * y > 0 ? P.stop : B.duvarArka ? B.duvarArka.p : NaN, rr = isFinite(H.R) && P.stop0 > 0 ? Math.abs(P.giris - P.stop0) : NaN;
      var rSimdi = H.R, rDes = isFinite(dest) && rr > 0 ? (dest - P.giris) * y / rr : NaN, geri = rSimdi - rDes, oran = isFinite(geri) && geri > 0.5 ? clamp(1 - 0.5 / geri, 0.25, 0.6) : 0.33;
      var hedMal = (P.adet * oran * p) * 2 * (PZ_UCRET + 1) / 1e4;
      if (H.R >= 0.8 && !P.kismi) L.push({ ad: 'Duvarda kısmi kâr: yarısı', m: usd(w.v) + '$ ' + (y > 0 ? 'satıcı' : 'alıcı') + ' bloğu ' + fmtPx(w.p) + ' kırılamıyor, ' + msR(H.R) + ' kârdasın. Yarısını alıp kalanın stopunu girişe çekmek, taramada sınanan çıkış kuralıdır.', is: { tip: 'kismi', oran: 0.5 } });
      if (!P.hedge && !(geri < 0.4)) L.push({ ad: 'Hedge: pozisyonun %' + Math.round(oran * 100) + '\'i kadar ters (' + pozMik(P.adet * oran) + ' ' + SEM.base + ')', m: (isFinite(geri) ? 'Fiyat ' + fmtPx(dest) + (y > 0 ? ' desteğine' : ' direncine') + ' dönerse hedge\'siz ' + geri.toFixed(2) + 'R, hedge\'le ' + (geri * (1 - oran)).toFixed(2) + 'R geri verilir. ' : '') + 'İptal kuralı: ' + fmtPx(w.p * (1 + y * 0.15 * B.atr / p)) + (y > 0 ? ' üstünde' : ' altında') + ' ' + B.tfAd + ' kapanışı ya da duvarın çekilmesi. Gir+çık maliyeti ≈ $' + hedMal.toFixed(2) + '.', is: { tip: 'hedge', adet: P.adet * oran } });
      if (isFinite(yapiStop) && P.stop > 0 && (yapiStop - P.stop) * y > 0) L.push({ ad: 'Stopu yapıya taşı: ' + fmtPx(yapiStop), m: 'Son iç ' + (y > 0 ? 'dibin altı' : 'tepenin üstü') + '. Duvar kırılırsa pozisyon sürer, kırılmazsa kâr korunur.', is: { tip: 'stop', p: gel(yapiStop) } });
      L.push({ ad: 'Hiçbir şey yapma', m: 'Stopun ' + (P.stop > 0 ? fmtPx(P.stop) : 'yok') + '; engel kırılırsa en hızlı hareket burada gelir.', is: null });
    } else if (O.durum === 'bozuk') {
      var c = B.mikro ? mikroCikis(H.buyukluk, B.mikro.sig * Math.sqrt(6), Math.max(0.05, B.mikro.lam), 0.02) : null;
      if (P.stop > 0) L.push({ ad: 'Planına sadık kal: stop ' + fmtPx(P.stop), m: B.tfAd + ' ve üst dilim ters. Ortada panik satış değil, yazılı stop çalışsın; stopu UZAĞA taşımak yasak.', is: null });
      if (isFinite(yapiStop) && P.stop > 0 && (yapiStop - P.stop) * y > 0) L.push({ ad: 'Stopu daralt: ' + fmtPx(yapiStop), m: 'Yapının son savunma noktası; kırılırsa tez kalmaz.', is: { tip: 'stop', p: gel(yapiStop) } });
      if (c && H.buyukluk > 2000) L.push({ ad: 'Azaltacaksan kademeli: ' + c.dilim + ' parça, ' + (c.sure < 1 ? Math.round(c.sure * 60) + ' sn' : c.sure.toFixed(1) + ' dk'), m: 'Almgren–Chriss: risk yarı ömrü ' + (c.yari < 1 ? Math.round(c.yari * 60) + ' sn' : c.yari.toFixed(1) + ' dk') + '. Tek piyasa emri ≈ ' + c.tek.toFixed(1) + ' bp, bölünmüş ≈ ' + c.etki.toFixed(1) + ' bp etki.', is: { tip: 'kismi', oran: 0.5 } });
    } else {
      if (H.R >= 1 && !P.kismi) L.push({ ad: '1R\'ye geldin: yarısını al, stopu girişe çek', m: 'Taramada sınanan çıkış: yarısı 1R, kalan iz süren stop.', is: { tip: 'kismi', oran: 0.5 } });
      if (P.kismi && isFinite(anaStop) && P.stop > 0 && (anaStop - P.stop) * y > 0) L.push({ ad: 'İz süren stop: ' + fmtPx(anaStop), m: 'Son ana ' + (y > 0 ? 'dibin altı' : 'tepenin üstü') + '; trend sürdükçe taşınır.', is: { tip: 'stop', p: gel(anaStop) } });
      if (P.hedge && O.durum === 'saglam') L.push({ ad: 'Hedge\'i kapat', m: 'Engel kalktı, tez yeniden sağlam.', is: { tip: 'hedgeKapat' } });
      L.push({ ad: O.durum === 'saglam' ? 'Bekle: tez çalışıyor' : 'Bekle: stopun seni koruyor', m: P.stop > 0 ? 'Stop ' + fmtPx(P.stop) + (isFinite(H.stopUz) ? ' (' + trYuz(H.stopUz, 2) + ' uzakta)' : '') + '. Arada görülen fitiller karar değildir; hüküm ' + B.tfAd + ' kapanışında değişir.' : 'Önce stopunu yaz.', is: null });
    }
    return L.slice(0, 4);
  }
  function pozMik(x) { return x >= 100 ? x.toFixed(1) : x >= 1 ? x.toFixed(3) : x.toPrecision(3); }
  /** canlı girdileri topla */
  function pozGirdi(P) {
    var p = pozFiyat(), B = { p: p, tfAd: zdYaz(P.tf || tf) }, sn = P.tf || tf;
    var yap = function (s) { var e = derinMum(s, true); if (!e || !e.hazir) return null; var an = 'pz' + e.pazar + ':' + s, k = fyUstler[an] || (fyUstler[an] = {}); fyMotor(k, e, {}); return k.f; };
    var f = sn >= 60 ? yap(sn) : yap(60);
    if (f && f.atr > 0) {
      B.atr = f.atr; var y = P.yon, ic = y > 0 ? f.ic.alt : f.ic.ust, an2 = y > 0 ? f.ana.alt : f.ana.ust;
      B.yapi = { durum: f.durum, ana: f.ana.yapi, ic: f.ic.yapi, icStop: ic ? ic.f - y * 0.15 * f.atr : NaN, anaStop: an2 ? an2.f - y * 0.15 * f.atr : NaN };
    } else B.atr = p * 0.004;
    var us = sn < 900 ? 900 : sn < 3600 ? 3600 : sn < 14400 ? 14400 : 86400, fu = us > sn ? yap(us) : null;
    if (fu) B.ust = { durum: fu.durum, ana: fu.ana.yapi, ad: zdYaz(us) };
    B.mikro = mikroOzet();
    var on = null, ar = null, y2 = P.yon;
    for (var id in takoz) { var w = takoz[id], d = (w.p - p) * y2; if (simdi() - w.ilk < 20000) continue; if (w.yon === -y2 && d > -0.1 * B.atr && d < 2.5 * B.atr && (!on || d < on.d)) on = { p: w.p, v: w.v, tuttu: w.tuttu, d: d, uzAtr: d / B.atr }; if (w.yon === y2 && d < 0.1 * B.atr && d > -2.5 * B.atr && (!ar || d > ar.d)) ar = { p: w.p, v: w.v, tuttu: w.tuttu, d: d }; }
    var D = pzDurum[SEM.pazar] || (pzDurum[SEM.pazar] = {});
    if (on && on.uzAtr < 0.6) { if (!D.engelP || Math.abs(D.engelP - on.p) > 0.5 * B.atr) { D.engelP = on.p; D.engelT = simdi(); } on.bekle = simdi() - D.engelT; } else { D.engelP = 0; }
    B.duvarOn = on; B.duvarArka = ar;
    var o15 = oiDegisim(900); B.oi15 = o15 === null ? NaN : o15;
    var b15 = bars.length ? bars[Math.max(0, bars.length - 1 - Math.round(900 / Math.max(1, tf)))] : null; B.dp15 = b15 && b15.c > 0 ? (p / b15.c - 1) * 100 : NaN;
    B.fon = piyasa.fonO ? piyasa.fonO.r : piyasa.fonB ? piyasa.fonB.r : NaN;
    if (SEM.base !== 'BTC') { var c = msCoin.BTC; if (c && c.l && c.l.length > 5 && c.son) B.btc = Math.log(c.son.p / c.l[c.l.length - 4].c); }
    return B;
  }
  /** 3 saniyede bir: hesap, hüküm (3 ölçüm sürerse değişir), uyarılar */
  function pozTik() {
    if (rp.on) return; // gerçek pozisyon oynatma fiyatıyla değerlendirilmez
    for (var pz in ui.pozlar) { var Q = ui.pozlar[pz], q = pz === SEM.pazar ? pozFiyat() : alarmSon[pz] || (msCoin[Q.base] && msCoin[Q.base].pz === pz && msCoin[Q.base].son ? msCoin[Q.base].son.p : NaN); if (q > 0 && !(pz === SEM.pazar && semDegisiyor)) pozOlay(pz, Q, q); }
    if (simdi() - pzT < 3000 || semDegisiyor) return; pzT = simdi();
    var P = pozAl(); if (!P) { pozPanel(null); return; }
    var p = pozFiyat(); if (!(p > 0)) return;
    var H = pozHesap(P, p), B = pozGirdi(P), O = pozOku(P, H, B), D = pzDurum[SEM.pazar];
    if (O.durum === D.aday) D.say = (D.say || 0) + 1; else { D.aday = O.durum; D.say = 1; }
    if (O.durum === 'stop' || D.hukum === 'stop') { D.hukum = O.durum; D.say = 0; } // stop fiyatı kesindir, beklenmez
    if (!D.hukum || simdi() - (D.ilkT = D.ilkT || simdi()) < 20000) { D.hukum = O.durum; D.say = 0; }
    if (D.aday !== D.hukum && D.say >= (O.durum === 'engel' ? 8 : 4)) {
      var once = D.hukum; D.hukum = D.aday; D.hukumT = simdi();
      var ayniDuvar = D.hukum === 'engel' && D.uyP > 0 && B.duvarOn && Math.abs(D.uyP - B.duvarOn.p) < B.atr;
      // aynı duvar için bir kez; yeni duvar en erken 15, tez bozulması en erken 30 dakikada bir: sürekli çalan zil panik yaptırır
      if ((D.hukum === 'engel' && B.duvarOn && !ayniDuvar && simdi() - (D.uyT || 0) > 900000) || (D.hukum === 'bozuk' && simdi() - (D.uyB || 0) > 1800000)) { if (D.hukum === 'engel') { D.uyT = simdi(); D.uyP = B.duvarOn.p; } else D.uyB = simdi(); var sc = pozSecenek(P, H, { durum: D.hukum }, B); uyariVer({ anahtar: 'pz' + SEM.pazar + D.hukumT, baslik: 'POZİSYON · ' + SEM.ad + ' ' + PZ_AD[D.hukum], metin: (D.hukum === 'engel' ? (P.yon > 0 ? 'Satıcı' : 'Alıcı') + ' bloğu ' + (B.duvarOn ? fmtPx(B.duvarOn.p) : '') + ' kırılamıyor. ' : 'Yapı ters döndü. ') + (sc[0] ? sc[0].ad : ''), renk: T.amber, onem: 1, sn: 60 }); }
      anlat('pzh' + D.hukumT, 'Pozisyon · ' + SEM.ad + ' ' + PZ_AD[once] + ' → ' + PZ_AD[D.hukum], T.amber, 1);
    }
    O.durum = D.hukum; D.H = H; D.B = B; D.O = O; D.L = pozSecenek(P, H, O, B);
    pozPanel(P);
  }
  /** stop / hedef / tasfiye yaklaşma olayları (her fiyat için, her sembolde) */
  function pozOlay(pz, P, p) {
    var y = P.yon, b = P.bil || (P.bil = {}), ad = P.ad || pz, kay = false;
    var ver = function (an, baslik, metin, renk, onem) { if (b[an]) return; b[an] = simdi(); kay = true; uyariVer({ anahtar: 'pz' + pz + an + b[an], baslik: baslik, metin: metin, renk: renk, onem: onem, tikla: function () { semDegistir(pz, true); } }); anlat('pzo' + pz + an + b[an], baslik + ' · ' + metin, renk, 1); };
    if (P.stop > 0) {
      var top = Math.abs(P.giris - (P.stop0 || P.stop)) || 1, uz = (p - P.stop) * y;
      if (uz <= 0) ver('stop', 'STOP · ' + ad, 'Fiyat ' + masaPx(p) + ', stopun ' + masaPx(P.stop) + ' geçildi. Planın buydu.', T.bear, 2);
      else if (uz < 0.2 * top && (P.stop - P.giris) * y < 0) ver('yakin', 'STOPA YAKLAŞTI · ' + ad, 'Stopa ' + trYuz(uz / p, 2) + ' kaldı. Stopu uzağa taşıma.', T.amber, 1);
      else if (uz > 0.5 * top && b.yakin) { delete b.yakin; kay = true; }
    }
    (P.tp || []).forEach(function (t, i) { if (t > 0 && (p - t) * y >= 0) ver('tp' + i, 'HEDEF ' + (i + 1) + ' · ' + ad, masaPx(t) + ' görüldü.', T.mint, 2); });
    var r = P.stop0 > 0 ? (p - P.giris) * y / Math.abs(P.giris - P.stop0) : NaN;
    if (r >= 1) ver('1r', '1R KÂR · ' + ad, 'Kâr, göze aldığın riske eşitlendi. Yarısını alıp stopu girişe çekmek sınanan kuraldır.', T.mint, 1);
    if (kay) uiKaydet();
  }
  function pozUygula(is) {
    var P = pozAl(); if (!P || !is) return; var p = pozFiyat();
    if (is.tip === 'stop') { if ((p - is.p) * P.yon <= 0) return; if (!(P.stop0 > 0)) P.stop0 = is.p; P.stop = is.p; delete (P.bil || {}).yakin; delete (P.bil || {}).stop; }
    if (is.tip === 'kismi') { var a = P.adet * is.oran; P.alinan = (P.alinan || 0) + (p - P.giris) * a * P.yon - (p + P.giris) * a * PZ_UCRET / 1e4; P.adet -= a; P.kismi = true; if ((p - P.giris) * P.yon > 0 && (!(P.stop > 0) || (P.giris - P.stop) * P.yon > 0)) P.stop = P.giris; }
    if (is.tip === 'bitir') { pozSil(); return; }
    if (is.tip === 'hedge') P.hedge = { adet: is.adet, giris: p, t: simdi() };
    if (is.tip === 'hedgeKapat' && P.hedge) { P.alinan = (P.alinan || 0) + (P.hedge.giris - p) * P.hedge.adet * P.yon - (P.hedge.giris + p) * P.hedge.adet * PZ_UCRET / 1e4; P.hedge = null; }
    uiKaydet(); pzT = 0; pozTik(); istek(true); kabukYenile();
  }
  function pozSil() { delete ui.pozlar[SEM.pazar]; delete pzDurum[SEM.pazar]; uiKaydet(); pozPanel(null); istek(true); kabukYenile(); }

  /* ---------- giriş formu (üst çubuk, sağ) ---------- */
  function pozPenceresi(anchor, duzen) {
    var P = pozAl(), o = P ? JSON.parse(JSON.stringify(P)) : { yon: 1, giris: NaN, adet: NaN, kal: 1, stop: NaN, tp: [NaN, NaN, NaN] }, birim = 'coin', mik0 = P ? P.adet : NaN;
    popAc(anchor, function (e, yenile) {
      e.classList.add('pz-pop');
      pBas(e, (P ? 'POZİSYONU DÜZENLE' : 'AÇIK POZİSYONUNU GİR') + ' · ' + SEM.ad + ' · ' + borsaAdi(SEM.borsa));
      pSeg(e, [['1', '▲ LONG (al)'], ['-1', '▼ SHORT (sat)']], String(o.yon), function (v) { o.yon = +v; yenile(); });
      var ozet = el('div', 'pn ornek'), giris = {}, gir = function (ad, an, deger, fn, ip) { var l = el('label', 'gir'), i = el('input'); l.appendChild(el('span', '', ad)); i.value = isFinite(deger) && deger > 0 ? deger : ''; i.placeholder = ip || ''; i.setAttribute('inputmode', 'decimal'); i.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); }); i.addEventListener('input', function () { fn(sayiOku(i.value)); yaz(); }); l.appendChild(i); e.appendChild(l); giris[an] = i; };
      var adet = function () { return birim === 'coin' ? mik0 : birim === 'usd' ? mik0 / o.giris : mik0 * (SEM.ctVal || NaN); };
      var yaz = function () { o.adet = adet(); var y = o.yon, h = []; if (o.giris > 0 && o.adet > 0) { h.push('büyüklük $' + usd(o.giris * o.adet)); if (o.kal > 1) h.push('teminat $' + usd(o.giris * o.adet / o.kal)); if (o.stop > 0) h.push((o.giris - o.stop) * y > 0 ? 'stopta kayıp ≈ ' + kasaUsd(-Math.abs(o.giris - o.stop) * o.adet) + (+ui.hesap > 0 ? ' (hesabın %' + (Math.abs(o.giris - o.stop) * o.adet / ui.hesap * 100).toFixed(1) + '\'i)' : '') : 'stop girişin kârlı tarafında'); if (o.kal > 1) h.push('tasfiye ≈ ' + fmtPx(o.giris * (1 - y * (1 / o.kal - 0.005)))); } ozet.textContent = h.join(' · ') || 'Giriş fiyatı ve miktarı yaz.'; };
      gir('Giriş fiyatı', 'giris', o.giris, function (v) { o.giris = v; }, String(adimYuvarla(pozFiyat() || 0)));
      pSeg(e, [['coin', kac(SEM.base)], ['usd', 'USDT'], ['kont', 'Kontrat']], birim, function (v) { var a = o.adet; birim = v; if (a > 0) mik0 = v === 'coin' ? a : v === 'usd' ? +(a * o.giris).toFixed(2) : SEM.ctVal ? +(a / SEM.ctVal).toFixed(2) : NaN; yenile(); });
      gir('Miktar (lot)', 'adet', mik0, function (v) { mik0 = v; });
      gir('Kaldıraç', 'kal', o.kal, function (v) { o.kal = v > 0 ? v : 1; }, '1');
      gir('Stop', 'stop', o.stop, function (v) { o.stop = v; });
      [0, 1, 2].forEach(function (k) { gir('Hedef ' + (k + 1), 'tp' + k, (o.tp || [])[k], function (v) { o.tp[k] = v; }); });
      e.appendChild(ozet); yaz();
      pCiz(e);
      pDug(e, { ad: P ? 'Kaydet' : 'Takibi başlat', im: false, acikKal: true, fn: function () {
        o.adet = adet(); if (!(o.giris > 0) || !(o.adet > 0)) { ozet.textContent = 'Giriş fiyatı ve miktar zorunlu.'; return; }
        o.tp = (o.tp || []).map(function (x) { return x > 0 ? x : 0; }); o.stop = o.stop > 0 ? o.stop : 0;
        if (!P || P.yon !== o.yon || P.giris !== o.giris) { o.stop0 = (o.giris - o.stop) * o.yon > 0 ? o.stop : 0; o.t = simdi(); o.bil = {}; } else { if (!(P.stop0 > 0) && (o.giris - o.stop) * o.yon > 0) o.stop0 = o.stop; o.bil = {}; }
        // şu anki fiyatta zaten geçilmiş hedefler için hemen zil çalma
        var p = pozFiyat(); o.tp.forEach(function (t, i) { if (t > 0 && (p - t) * o.yon >= 0) o.bil['tp' + i] = 1; }); if (o.stop0 > 0 && (p - o.giris) * o.yon / Math.abs(o.giris - o.stop0) >= 1) o.bil['1r'] = 1;
        o.base = SEM.base; o.ad = SEM.ad; o.tf = o.tf || tf; ui.pozlar[SEM.pazar] = o; uiKaydet(); popKapat(); pzT = 0; delete pzDurum[SEM.pazar]; pozTik(); istek(true); kabukYenile();
        try { if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission(); } catch (x) { /* */ }
      } });
      if (P) { var sor = false, b = pDug(e, { ad: 'Takibi bitir (pozisyonu listeden sil)', im: false, acikKal: true, fn: function () { if (!sor) { sor = true; b.innerHTML = '<span>Emin misin? Bir daha bas</span>'; return; } popKapat(); pozSil(); } }); }
      pCiz(e); pDug(e, { ad: 'Hesap ve işlem başı risk %', im: false, acikKal: true, fn: function () { popKapat(); setTimeout(function () { riskPaneli(anchor); }, 30); } });
      pNot(e, 'Bu bir takip aracıdır: borsaya emir göndermez, hesabına bağlanmaz. Kural tabanlı bilgi verir; yatırım tavsiyesi değildir.');
    });
  }

  /* ---------- grafikte: çizgiler + panel ---------- */
  function pozCiz(C) {
    var P = pozAl(), gor = {};
    if (P) {
      var p = pozFiyat(), H = pozHesap(P, p), g = C.g, y = P.yon;
      var cizgi = function (an, px, renk, metin, kalin, sur) {
        var yy = C.y(px); if (!sonlu(yy) || yy < 4 || yy > C.yAlt - 4) return;
        gor[an] = 1; g.strokeStyle = rgba(renk, 0.85); g.lineWidth = kalin; g.setLineDash(sur ? [6, 4] : []); g.beginPath(); g.moveTo(0, Math.round(yy) + 0.5); g.lineTo(C.paneW, Math.round(yy) + 0.5); g.stroke(); g.setLineDash([]);
        var e = pzEt[an];
        if (!e || !e.isConnected) {
          e = pzEt[an] = el('div', 'lie-pe'); hostEl.appendChild(e);
          if (sur) {
            e.title = 'Sürükle, taşı';
            e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); ev.preventDefault(); pzSur = an; try { e.setPointerCapture(ev.pointerId); } catch (x) { /* */ } });
            e.addEventListener('pointermove', function (ev) { if (pzSur !== an) return; var Q = pozAl(), pa = priceApi(), r = hostEl.getBoundingClientRect(), v = pa ? pa.apis[0].coordinateToPrice(ev.clientY - r.top) : NaN; if (!Q || !(v > 0)) return; v = adimYuvarla(v); if (an === 'stop') { Q.stop = v; if (!(Q.stop0 > 0) && (Q.giris - v) * Q.yon > 0) Q.stop0 = v; delete (Q.bil || {}).yakin; delete (Q.bil || {}).stop; } else { Q.tp[+an.slice(2)] = v; delete (Q.bil || {})[an]; } istek(true); });
            e.addEventListener('pointerup', function (ev) { ev.stopPropagation(); pzSur = null; uiKaydet(); pzT = 0; pozTik(); });
          } else e.addEventListener('click', function () { pozPenceresi(kb ? kb.risk : e); });
        }
        e.className = 'lie-pe' + (sur ? ' sur' : ''); e.style.setProperty('--r', renk); e.style.top = Math.round(yy - 10) + 'px'; e.style.left = (pzEl && pzEl.isConnected ? 326 : 10) + 'px';
        if (e.textContent !== metin) e.textContent = metin;
      };
      cizgi('giris', P.giris, H.net >= 0 ? T.mint : T.amber, (y > 0 ? '▲ LONG ' : '▼ SHORT ') + pozMik(P.adet) + ' · ' + kasaUsd(H.net) + (isFinite(H.R) ? ' · ' + msR(H.R) : ''), 1.5, false);
      if (P.stop > 0) cizgi('stop', P.stop, T.bear, 'STOP ' + fmtPx(P.stop) + ' · ' + kasaUsd((P.stop - P.giris) * y * P.adet), 1.2, true);
      (P.tp || []).forEach(function (t, i) { if (t > 0) cizgi('tp' + i, t, T.mint, 'HEDEF ' + (i + 1) + ' ' + fmtPx(t) + ' · ' + kasaUsd((t - P.giris) * y * P.adet), 1.2, true); });
      if (P.kal > 1 && isFinite(H.tasfiye)) cizgi('tasfiye', H.tasfiye, T.amber, 'TASFİYE ≈ ' + fmtPx(H.tasfiye), 1, false);
      // giriş ile fiyat arası hafif boyama
      var y0 = C.y(P.giris), y1 = C.y(p); if (sonlu(y0, y1) && bars.length) { var x0 = C.x(Math.max(bars[0].t, P.t / 1000 + tzOff)); if (!sonlu(x0)) x0 = C.x(bars[Math.max(0, bars.length - 20)].t); g.fillStyle = rgba(H.net >= 0 ? T.mint : T.bear, 0.06); g.fillRect(Math.max(0, x0), Math.min(y0, y1), C.xr - Math.max(0, x0), Math.abs(y1 - y0)); }
    }
    for (var k in pzEt) if (!gor[k]) { pzEt[k].remove(); delete pzEt[k]; }
  }
  function pozPanel(P) {
    if (!hostEl) return;
    if (!P) { if (pzEl) { pzEl.remove(); pzEl = null; pzHtml = ''; } return; }
    if (!pzEl || !pzEl.isConnected) { pzEl = el('div', 'lie-pz'); hostEl.appendChild(pzEl); pzHtml = ''; ['pointerdown', 'wheel', 'dblclick'].forEach(function (a) { pzEl.addEventListener(a, function (ev) { ev.stopPropagation(); }); }); pzEl.addEventListener('click', pozTikla); }
    var D = pzDurum[SEM.pazar] || {}, H = D.H, O = D.O, B = D.B; if (!H || !O) return;
    var renk = { saglam: 'var(--l-m)', bekle: 'var(--l-s)', stop: 'var(--l-r)', yipra: 'var(--l-a)', engel: 'var(--l-a)', bozuk: 'var(--l-r)' }[O.durum], kap = !!ui.pozKapali;
    var h = '<div class="p0"><b style="color:' + (P.yon > 0 ? 'var(--l-b)' : 'var(--l-r)') + '">' + (P.yon > 0 ? '▲ LONG' : '▼ SHORT') + '</b><span>' + pozMik(P.adet) + ' ' + kac(SEM.base) + (P.kal > 1 ? ' · ' + P.kal + '×' : '') + '</span><u style="color:' + (H.net >= 0 ? 'var(--l-m)' : 'var(--l-a)') + '">' + kasaUsd(H.net) + (isFinite(H.R) ? ' <i>' + msR(H.R) + '</i>' : '') + '</u><button data-pz2="kat" title="' + (kap ? 'Aç' : 'Küçült') + '">' + svg(kap ? IKON.asagi : IKON.yukari) + '</button></div>';
    h += '<div class="p1" style="--r:' + renk + '"><i></i><b>' + PZ_AD[O.durum] + '</b>' + (isFinite(H.roe) && P.kal > 1 ? '<em>teminata göre ' + (H.roe >= 0 ? '+' : '−') + '%' + Math.abs(H.roe * 100).toFixed(1) + '</em>' : '') + '</div>';
    if (!kap) {
      if (P.stop > 0) { var hd = H.tp.filter(function (t) { return !t.oldu; })[0], st = P.stop, ust = hd ? hd.p : P.giris + P.yon * Math.abs(P.giris - (P.stop0 || P.stop)) * 2, u = clamp((B.p - st) / ((ust - st) || 1), 0, 1), ug = clamp((P.giris - st) / ((ust - st) || 1), 0, 1); h += '<div class="p2"><s style="left:' + (ug * 100).toFixed(1) + '%"></s><i style="left:' + (u * 100).toFixed(1) + '%"></i></div><div class="p3"><span>stop ' + fmtPx(st) + '</span><span>' + (hd ? 'hedef ' + fmtPx(ust) : '2R ' + fmtPx(ust)) + '</span></div>'; }
      h += '<div class="p4">' + O.s.slice().sort(function (a, b) { return Math.abs(b.e * b.ag) - Math.abs(a.e * a.ag); }).slice(0, 5).map(function (x) { return '<div><i class="' + (x.e > 0.15 ? 'a' : x.e < -0.15 ? 'e' : '') + '"></i><b>' + kac(x.ad) + '</b><span>' + kac(x.m) + '</span></div>'; }).join('') + '</div>';
      h += '<div class="p5">' + (D.L || []).map(function (l, i) { return '<div><b>' + kac(l.ad) + '</b><span>' + kac(l.m) + '</span>' + (l.is ? '<button data-pz2="' + i + '">' + ({ stop: 'Stopu taşıdım', kismi: 'Yaptım, işle', hedge: 'Hedge açtım', hedgeKapat: 'Hedge kapattım', bitir: 'Çalıştı, takibi bitir' }[l.is.tip] || 'İşle') + '</button>' : '') + '</div>'; }).join('') + '</div>';
      if (P.hedge) h += '<div class="p6">Hedge açık: ' + pozMik(P.hedge.adet) + ' ' + kac(SEM.base) + ' @ ' + fmtPx(P.hedge.giris) + ' · ' + kasaUsd(H.hedge) + ' <button data-pz2="hk">Hedge kapattım</button></div>';
      h += '<div class="p7"><button data-pz2="duz">Düzenle</button><span>Kural tabanlı bilgi, tavsiye değil. Emir gönderilmez.</span></div>';
    }
    if (h !== pzHtml) { pzHtml = h; pzEl.innerHTML = h; }
  }
  function pozTikla(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-pz2]') : null; if (!b) return; var a = b.getAttribute('data-pz2'), D = pzDurum[SEM.pazar] || {};
    if (a === 'kat') { ui.pozKapali = !ui.pozKapali; uiKaydet(); pozPanel(pozAl()); }
    else if (a === 'duz') pozPenceresi(b);
    else if (a === 'hk') pozUygula({ tip: 'hedgeKapat' });
    else if (D.L && D.L[+a]) pozUygula(D.L[+a].is);
  }
  function pozKaldir() { if (pzEl) { pzEl.remove(); pzEl = null; pzHtml = ''; } for (var k in pzEt) pzEt[k].remove(); pzEt = {}; }
