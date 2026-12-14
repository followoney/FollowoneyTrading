  /* =========================== KÂĞIT İŞLEM · HESAP YÖNETİCİSİ =========================== */
  // Gerçek emir yok, API anahtarı yok: yalnız bu tarayıcıda tutulan deneme hesapları. Fiyat: grafikteki sembolde canlı (oynatmada
  // oynatma) fiyatı, diğer sembollerde piyasa taramasının son fiyatı. Sembol başına tek net pozisyon (aynı yön ekler, ters yön
  // azaltır / çevirir). Piyasa emri anında (alıcı ücreti), limit fiyata gelince (yapıcı ücreti), stop tetiklenince piyasa olarak
  // dolar. Stop / hedef / tasfiye kontrolü her tikte o aralıktaki en yüksek ve en düşük fiyatla yapılır (fitil kaçmaz).
  if (!ui.kagit || typeof ui.kagit !== 'object') ui.kagit = {};
  (function () { var K = ui.kagit; if (!K.hesap) K.hesap = 'h1'; if (!(K.h > 120)) K.h = 290; if (!K.sekme) K.sekme = 'poz'; if (!(K.kaldirac > 0)) K.kaldirac = 10; if (!(K.tutar > 0)) K.tutar = 1000; if (!K.ucret) K.ucret = { piyasa: 0.05, limit: 0.02 }; })();
  var kg = null, kgCizgiL = [], kgSonT = {}, kgEl = null;
  function kgYeniHesap(ad, bakiye) { return { ad: ad, bakiye0: bakiye, bakiye: bakiye, poz: {}, emir: [], islem: [], egri: [{ t: rpSaat(), b: bakiye }], gunluk: [], olus: rpSaat() }; }
  function kgYukle() { try { kg = JSON.parse(W.localStorage.getItem('lie.kagit.v1') || 'null'); } catch (e) { kg = null; } if (!kg || !kg.hesaplar) kg = { hesaplar: { h1: kgYeniHesap('Kâğıt hesap', 10000) } }; if (!kg.hesaplar[ui.kagit.hesap]) ui.kagit.hesap = Object.keys(kg.hesaplar)[0]; }
  function kgKaydet() { if (!aktifMi()) return; try { W.localStorage.setItem('lie.kagit.v1', JSON.stringify(kg)); } catch (e) { /* */ } }
  function kgH() { if (!kg) kgYukle(); return kg.hesaplar[ui.kagit.hesap]; }
  function kgFiyat(pz) { if (pz === SEM.pazar) { var p = rp.on ? rpFiyat() : dFiyat(); return p > 0 ? p : NaN; } var o = pazarOku(pz), q = o ? msFiyat(o.base) : NaN; return q > 0 ? q : NaN; } // oynatmada canlı fiyat değil, oynatmanın fiyatı
  function kgGunluk(H, m, tur) { H.gunluk.unshift({ t: rpSaat(), m: m, tur: tur || 'bilgi' }); if (H.gunluk.length > 300) H.gunluk.length = 300; }
  function kgAd(pz) { var o = pazarOku(pz); return o ? (o.base + (o.borsa ? '' : '')) : pz; }
  function kgPara(x) { var a = Math.abs(x); return (x < 0 ? '−' : x > 0 ? '+' : '') + a.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
  function kgUsd(x) { return Math.abs(x).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
  function kgOzet(H) {
    var gz = 0, tem = 0, n = 0;
    for (var pz in H.poz) { var P = H.poz[pz], p = kgFiyat(pz); n++; tem += P.giris * P.adet / P.kaldirac; if (p > 0) gz += (p - P.giris) * P.adet * P.yon; }
    var gc = H.bakiye - H.bakiye0, sermaye = H.bakiye + gz;
    return { gerceklesmemis: gz, gerceklesen: gc, sermaye: sermaye, teminat: tem, serbest: sermaye - tem, pozSay: n };
  }
  /** dolum: aynı yön ekler, ters yön azaltır / kapatır / çevirir. rol: alıcı (piyasa) ya da yapıcı (limit) ücreti */
  function kgDoldur(H, pz, yon, adet, fiyat, rol, neden, ek) {
    if (!(adet > 0) || !(fiyat > 0)) return false;
    var P = H.poz[pz], ucret = fiyat * adet * (rol === 'yapici' ? ui.kagit.ucret.limit : ui.kagit.ucret.piyasa) / 100, kal = (ek && ek.kaldirac) || (P && P.kaldirac) || ui.kagit.kaldirac, t = rpSaat();
    if (!P || P.yon === yon) {
      var O = kgOzet(H), gerek = fiyat * adet / kal; if (neden !== 'kapat' && gerek > O.serbest + 1e-9) { kgGunluk(H, 'Teminat yetmedi: ' + kgAd(pz) + ' için ' + kgUsd(gerek) + ' gerekiyor, serbest ' + kgUsd(O.serbest), 'hata'); return false; }
      if (!P) P = H.poz[pz] = { pazar: pz, sem: kgAd(pz), yon: yon, adet: 0, giris: 0, kaldirac: kal, sl: null, tp: null, t: t, ucret: 0 };
      P.giris = (P.giris * P.adet + fiyat * adet) / (P.adet + adet); P.adet += adet; P.ucret += ucret; H.bakiye -= ucret;
      if (ek && ek.sl > 0) P.sl = ek.sl; if (ek && ek.tp > 0) P.tp = ek.tp;
      kgGunluk(H, (yon > 0 ? 'AL ' : 'SAT ') + kgAd(pz) + ' ' + adet.toPrecision(5) + ' @ ' + fmtPx0(fiyat) + ' · ' + neden, yon > 0 ? 'al' : 'sat');
    } else {
      var kap = Math.min(adet, P.adet), pnl = (fiyat - P.giris) * kap * P.yon, payU = P.ucret * kap / P.adet;
      H.bakiye += pnl - ucret;
      H.islem.unshift({ pazar: pz, sem: P.sem, yon: P.yon, adet: kap, giris: P.giris, cikis: fiyat, pnl: pnl, ucret: payU + ucret, net: pnl - payU - ucret, t0: P.t, t1: t, neden: neden, kaldirac: P.kaldirac });
      if (H.islem.length > 1000) H.islem.length = 1000;
      P.adet -= kap; P.ucret -= payU;
      kgGunluk(H, (P.yon > 0 ? 'Long ' : 'Short ') + P.sem + ' kapandı ' + kap.toPrecision(5) + ' @ ' + fmtPx0(fiyat) + ' · ' + neden + ' · ' + kgPara(pnl - payU - ucret) + ' USDT', pnl >= 0 ? 'al' : 'sat');
      if (P.adet <= 1e-12) delete H.poz[pz];
      H.egri.push({ t: t, b: H.bakiye }); if (H.egri.length > 2000) H.egri.shift();
      if (adet - kap > 1e-12) return kgDoldur(H, pz, yon, adet - kap, fiyat, rol, neden, ek);
    }
    kgKaydet(); istek(true); return true;
  }
  /** yeni emir: piyasa hemen dolar; limit / stop bekler */
  function kgEmir(o) {
    var H = kgH(), pz = o.pazar || SEM.pazar, p = kgFiyat(pz);
    if (!(p > 0)) { kgGunluk(H, 'Fiyat yok: emir verilemedi', 'hata'); return null; }
    var adet = o.adet > 0 ? o.adet : (o.tutar > 0 ? o.tutar / (o.fiyat > 0 ? o.fiyat : p) : 0); if (!(adet > 0)) return null;
    if (o.tip === 'piyasa' || !o.tip) {
      var fd = o.dolum > 0 ? o.dolum : p, ok = kgDoldur(H, pz, o.yon, adet, fd, 'alici', 'piyasa emri', o); kgEmirKaydet(H, { tip: 'piyasa', yon: o.yon, pazar: pz, fiyat: fd, adet: adet, durum: ok ? 'doldu' : 'reddedildi' });
      if (ok) kgTost((o.yon > 0 ? 'Alış' : 'Satış') + ' emri doldu', kgAd(pz) + ' · ' + (+adet.toPrecision(5)) + ' @ ' + fmtPx(fd) + ' · piyasa', o.yon > 0 ? T.bull : T.bear); else kgTost('Emir verilemedi', H.gunluk[0] ? H.gunluk[0].m : '', T.bear);
      return ok;
    }
    var E = { id: 'e' + Math.floor(rpSaat()).toString(36) + Math.floor(Math.random() * 1e4), pazar: pz, sem: kgAd(pz), yon: o.yon, tip: o.tip, fiyat: o.fiyat, adet: adet, kaldirac: o.kaldirac || ui.kagit.kaldirac, sl: o.sl || null, tp: o.tp || null, t: rpSaat(), durum: 'bekliyor' };
    H.emir.push(E); kgGunluk(H, (E.yon > 0 ? 'AL ' : 'SAT ') + E.tip.toUpperCase() + ' ' + E.sem + ' ' + adet.toPrecision(5) + ' @ ' + fmtPx0(E.fiyat) + ' verildi', 'bilgi');
    kgTost((E.tip === 'limit' ? 'Limit' : 'Stop') + ' ' + (E.yon > 0 ? 'alış' : 'satış') + ' emri verildi', E.sem + ' · ' + fmtPx(E.fiyat) + ' fiyatından ' + (+adet.toPrecision(5)) + ' ' + (E.yon > 0 ? 'al' : 'sat'), T.mavi);
    kgKaydet(); istek(true); return E;
  }
  function kgEmirKaydet(H, E) { (H.emirGecmis || (H.emirGecmis = [])).unshift(Object.assign({ t: rpSaat() }, E)); if (H.emirGecmis.length > 500) H.emirGecmis.length = 500; kgKaydet(); }
  function kgIptal(id) { var H = kgH(), E = H.emir.filter(function (x) { return x.id === id; })[0]; if (!E) return; H.emir = H.emir.filter(function (x) { return x !== E; }); E.durum = 'iptal'; kgEmirKaydet(H, E); kgGunluk(H, E.sem + ' ' + E.tip + ' emri iptal', 'bilgi'); kgTost('Emir iptal edildi', E.sem + ' · ' + (E.tip === 'limit' ? 'limit ' : 'stop ') + (E.yon > 0 ? 'al' : 'sat') + ' @ ' + fmtPx(E.fiyat), T.ikincil); kgKaydet(); istek(true); }
  function kgKapat(pz, neden) {
    var H = kgH(), P = H.poz[pz], p = kgFiyat(pz); if (!P || !(p > 0)) return; var sem = P.sem;
    if (kgDoldur(H, pz, -P.yon, P.adet, p, 'alici', neden || 'elle kapatıldı')) { var x = H.islem[0]; kgTost('Pozisyon kapatıldı', sem + ' · ' + fmtPx(p) + (x ? ' · ' + kgPara(x.net) + ' USDT' : ''), x && x.net >= 0 ? T.bull : T.bear); }
  }
  // grafikteki sembolün her işleminde: bekleyen emir ve pozisyon kendi en yüksek / en düşük fiyatını biriktirir. Yalnız verildikten /
  // açıldıktan sonra görülen fiyatlar sayılır: aynı mumun emirden önceki fitili dolum ya da stop yaptırmaz.
  function kgIz(p) {
    if (!(p > 0) || !kg) return; var H = kgH(), pz = SEM.pazar, f = function (o) { if (!(o.izH >= p)) o.izH = p; if (!(o.izL <= p)) o.izL = p; };
    for (var i = 0; i < H.emir.length; i++) if (H.emir[i].pazar === pz) f(H.emir[i]);
    if (H.poz[pz]) f(H.poz[pz]);
  }
  /** her tik: o emrin / pozisyonun son tikten beri gördüğü uç fiyatlar (diğer sembollerde yalnız son fiyat) */
  function kgAralik(o) {
    var p = kgFiyat(o.pazar); if (!(p > 0)) return null;
    var hi = o.izH > p ? o.izH : p, lo = o.izL > 0 && o.izL < p ? o.izL : p; o.izH = o.izL = null;
    return { p: p, hi: hi, lo: lo };
  }
  function kagitTik() {
    if ((rp.on && !(rp.fiyatT > rp.basT)) || (!rp.on && rp.cikis && !(rp.canliT > rp.cikis))) { if (kg) { var H0 = kgH(); H0.emir.forEach(function (o) { o.izH = o.izL = null; }); for (var z in H0.poz) H0.poz[z].izH = H0.poz[z].izL = null; } kgPanelYenile(); return; } // fiyat kaynağı değişti: doğru fiyat gelmeden değerlendirme yok, biriken uçlar atılır
    if (!kg) kgYukle(); var H = kgH(), deg = false;
    H.emir.slice().forEach(function (E) {
      var A = kgAralik(E); if (!A) return;
      var dol = null;
      if (E.tip === 'limit') { if (E.yon > 0 ? A.lo <= E.fiyat : A.hi >= E.fiyat) dol = E.fiyat; }
      else if (E.tip === 'stop') { if (E.yon > 0 ? A.hi >= E.fiyat : A.lo <= E.fiyat) dol = E.fiyat; }
      if (dol === null) return;
      H.emir = H.emir.filter(function (x) { return x !== E; }); E.durum = 'doldu';
      if (kgDoldur(H, E.pazar, E.yon, E.adet, dol, E.tip === 'limit' ? 'yapici' : 'alici', E.tip + ' emri doldu', E)) { kgEmirKaydet(H, E); kgTost((E.tip === 'limit' ? 'Limit' : 'Stop') + ' emri doldu', E.sem + ' · ' + (+E.adet.toPrecision(5)) + ' @ ' + fmtPx(dol), E.yon > 0 ? T.bull : T.bear); }
      else kgTost('Emir dolmadı', E.sem + ': teminat yetmedi', T.bear);
      zilCal(1); deg = true;
    });
    for (var pz in H.poz) {
      var P = H.poz[pz], A = kgAralik(P); if (!A) continue;
      var kotu = P.yon > 0 ? A.lo : A.hi, iyi = P.yon > 0 ? A.hi : A.lo, tasf = P.giris * (1 - P.yon * (1 / P.kaldirac - 0.005));
      if (P.yon > 0 ? kotu <= tasf : kotu >= tasf) { kgDoldur(H, pz, -P.yon, P.adet, tasf, 'alici', 'TASFİYE'); anlat('kgT' + pz + rpSaat(), 'Kâğıt hesap: ' + P.sem + ' tasfiye oldu', T.bear, 2); kgTost('Tasfiye', P.sem + ' · ' + fmtPx(tasf), T.bear); deg = true; continue; }
      if (P.sl > 0 && (P.yon > 0 ? kotu <= P.sl : kotu >= P.sl)) { kgDoldur(H, pz, -P.yon, P.adet, P.sl, 'alici', 'stop'); anlat('kgS' + pz + rpSaat(), 'Kâğıt hesap: ' + P.sem + ' stop oldu', T.bear, 1.5); kgTost('Zararı durdur çalıştı', P.sem + ' · ' + fmtPx(P.sl) + (H.islem[0] ? ' · ' + kgPara(H.islem[0].net) + ' USDT' : ''), T.turuncu); deg = true; continue; }
      if (P.tp > 0 && (P.yon > 0 ? iyi >= P.tp : iyi <= P.tp)) { kgDoldur(H, pz, -P.yon, P.adet, P.tp, 'yapici', 'hedef'); anlat('kgH' + pz + rpSaat(), 'Kâğıt hesap: ' + P.sem + ' hedefe ulaştı', T.bull, 1.5); kgTost('Kâr al çalıştı', P.sem + ' · ' + fmtPx(P.tp) + (H.islem[0] ? ' · ' + kgPara(H.islem[0].net) + ' USDT' : ''), T.bull); deg = true; }
    }
    if (deg) kgKaydet();
    kgPanelYenile();
  }
  function kgAnaliz(H) {
    var L = H.islem, n = L.length, kaz = L.filter(function (x) { return x.net > 0; }), kay = L.filter(function (x) { return x.net <= 0; });
    var top = function (l) { return l.reduce(function (s, x) { return s + x.net; }, 0); }, tk = top(kaz), tz = -top(kay), en = 0, tepe = H.bakiye0, dd = 0;
    H.egri.forEach(function (e) { if (e.b > tepe) tepe = e.b; if (tepe - e.b > dd) dd = tepe - e.b; });
    return { n: n, oran: n ? 100 * kaz.length / n : 0, net: top(L), pf: tz > 0 ? tk / tz : null, ortK: kaz.length ? tk / kaz.length : 0, ortZ: kay.length ? -tz / kay.length : 0, dd: dd, ddY: tepe > 0 ? 100 * dd / tepe : 0, ucret: L.reduce(function (s, x) { return s + x.ucret; }, 0), en: L.reduce(function (m, x) { return Math.max(m, x.net); }, -Infinity), enK: L.reduce(function (m, x) { return Math.min(m, x.net); }, Infinity), _: en };
  }

  /* ---------- grafik: TradingView tarzı haplar ---------- */
  // Fiyat ekseninde renkli fiyat etiketi; grafiğin sağ kenarında hap (⠿ miktar │ bilgi) ve solunda ⊖ (kapat / iptal / kaldır).
  // Pozisyonda ve bekleyen emirde fare yakındayken (ya da seçiliyken) KA (kâr al) ve ZD (zararı durdur) etiketleri çıkar:
  // sürükle-bırak = hedef / stop, tek tık = hazır uzaklık. Çizgiler ince; hedef / stop ile giriş arası çok hafif gölgeli.
  var kgSec = null, kgSurukle = null, kgEksenL = [], kgYerM = null;
  /** hapların satırları çizimden önce ayrılır (yakın fiyatlar alt alta, 20 px arayla); diğer sağ etiketler bu satırlardan kaçar */
  function kagitYer(C) {
    kgYerM = new Map(); if (!kg) kgYukle(); var H = kgH(), P = H.poz[SEM.pazar], L = [];
    var ekle = function (fy, ref, tip) { var y = C.y(fy); if (sonlu(y)) L.push({ y: y, ref: ref, tip: tip }); };
    if (P && kgFiyat(SEM.pazar) > 0) { ekle(P.giris, P, 'poz'); if (P.tp > 0) ekle(P.tp, P, 'tp'); if (P.sl > 0) ekle(P.sl, P, 'sl'); }
    H.emir.forEach(function (E) { if (E.pazar !== SEM.pazar) return; ekle(E.fiyat, E, 'emir'); if (E.tp > 0) ekle(E.tp, E, 'tp'); if (E.sl > 0) ekle(E.sl, E, 'sl'); });
    var son = -Infinity; L.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { var ye = Math.max(o.y, son + 20); son = ye; C.yerler.push(ye - 5, ye + 5); if (!kgYerM.has(o.ref)) kgYerM.set(o.ref, {}); kgYerM.get(o.ref)[o.tip] = ye; });
  }
  /** fiyat eksenindeki renkli etiketler: grafik bölmesinin kırpması kalktıktan sonra çizilir */
  function kagitEksen(C) {
    var g = C.g, son = -Infinity; g.font = '500 10px ' + T.mono; g.textAlign = 'left'; g.textBaseline = 'middle';
    kgEksenL.concat(C.eksenEk || []).sort(function (a, b) { return a.y - b.y; }).forEach(function (e) { // yakın fiyatlar üst üste binmesin: alt alta dizilir
      if (e.y < 8 || e.y > C.yAlt - 8) return; var y = Math.max(e.y, son + 17); son = y;
      kutu(g, C.paneW + 1, y - 8, C.hostW - C.paneW - 2, 16, 8); g.fillStyle = e.renk; g.fill(); g.fillStyle = e.yazi || '#FFFFFF'; g.fillText(e.fs, C.paneW + 6, y + 0.5);
    });
  }
  function kagitCiz(C) {
    if (!kg) kgYukle(); var H = kgH(), g = C.g, P = H.poz[SEM.pazar], p = kgFiyat(SEM.pazar); kgCizgiL = []; kgEksenL = [];
    var eksen = C.hostW - C.paneW > 30, sag = C.xr - 8;
    var golge = function (y1, y2, renk, a) { if (!sonlu(y1, y2)) return; g.fillStyle = rgba(renk, a); g.fillRect(0, Math.min(y1, y2), C.xr, Math.abs(y2 - y1)); };
    var surukleniyor = function (R, tip) { return !!(kgSurukle && kgSurukle.ref === R && kgSurukle.tip === tip); };
    var hap = function (fy, renk, kesik, miktar, bilgi, ref, tip, vurgu) {
      var y = C.y(fy); if (!sonlu(y)) return null;
      g.font = '500 9.5px ' + T.mono; var fs = fmtPx(fy);
      if (eksen) kgEksenL.push({ y: y, renk: renk, fs: fs });
      g.font = '600 9.5px ' + T.font; var metin = miktar + '   ' + bilgi, mw = g.measureText(miktar).width, pw = g.measureText(metin).width + 26, px = sag - pw, yy = kgYerM && kgYerM.get(ref), ye = yy && yy[tip] !== undefined ? yy[tip] : y, cx = px - 11;
      if (!eksen) { g.font = '500 9.5px ' + T.mono; var tw = g.measureText(fs).width + 10; px -= tw + 4; cx = px - 11; kutu(g, sag - tw, y - 8, tw, 16, 4); g.fillStyle = renk; g.fill(); g.fillStyle = '#FFFFFF'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(fs, sag - tw + 5, y + 0.5); g.font = '600 9.5px ' + T.font; }
      g.strokeStyle = rgba(renk, kesik ? 0.6 : 0.85); g.lineWidth = vurgu ? 1.25 : 0.75; g.setLineDash(kesik ? [3, 4] : []); g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(C.xr, y + 0.5); g.stroke(); g.setLineDash([]);
      if (Math.abs(ye - y) > 1) { g.strokeStyle = rgba(renk, 0.5); g.lineWidth = 0.75; g.beginPath(); g.moveTo(px + pw / 2, y); g.lineTo(px + pw / 2, ye); g.stroke(); }
      kutu(g, px, ye - 9, pw, 18, 5); g.fillStyle = zem(0.97); g.fill(); g.lineWidth = vurgu ? 1.3 : 1; g.strokeStyle = rgba(renk, 0.95); g.stroke();
      g.fillStyle = rgba(renk, 0.65); for (var k = 0; k < 3; k++) for (var m = 0; m < 2; m++) { g.beginPath(); g.arc(px + 7 + m * 3, ye - 3 + k * 3, 0.85, 0, Math.PI * 2); g.fill(); } // ⠿ tutamak
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = T.text; g.fillText(miktar, px + 16, ye + 0.5);
      g.strokeStyle = rgba(renk, 0.35); g.lineWidth = 1; g.beginPath(); g.moveTo(px + 16 + mw + 5.5, ye - 5); g.lineTo(px + 16 + mw + 5.5, ye + 5); g.stroke();
      g.fillStyle = renk; g.fillText(bilgi, px + 16 + mw + 11, ye + 0.5);
      g.beginPath(); g.arc(cx, ye, 7, 0, Math.PI * 2); g.fillStyle = zem(0.97); g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(renk, 0.9); g.stroke(); g.beginPath(); g.moveTo(cx - 3.2, ye); g.lineTo(cx + 3.2, ye); g.strokeStyle = renk; g.lineWidth = 1.3; g.stroke(); // ⊖
      var q = { y: y, ye: ye, px: px, pw: pw, ref: ref, tip: tip };
      kgCizgiL.push({ rol: 'kapat', x0: cx - 9, x1: cx + 9, y0: ye - 9, y1: ye + 9, ref: ref, tip: tip }, { rol: 'tut', x0: px, x1: px + pw, y0: ye - 9, y1: ye + 9, ref: ref, tip: tip }, { rol: 'cizgi', x0: 0, x1: cx - 10, y0: y - 4, y1: y + 4, ref: ref, tip: tip });
      return q;
    };
    var etiketKZ = function (q, ad, renk, yukari, rol) { // KA / ZD: kesikli çerçeveli küçük etiket, sürüklenir
      var w = 26, x = q.px + 4, y = q.ye + (yukari ? -21 : 21);
      g.setLineDash([2, 2]); kutu(g, x, y - 7, w, 14, 4); g.fillStyle = zem(0.94); g.fill(); g.lineWidth = 1; g.strokeStyle = rgba(renk, 0.85); g.stroke(); g.setLineDash([]);
      g.font = '600 8.5px ' + T.font; g.fillStyle = renk; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ad, x + w / 2, y + 0.5);
      kgCizgiL.push({ rol: rol, x0: x - 2, x1: x + w + 2, y0: y - 8, y1: y + 8, ref: q.ref, tip: q.tip });
    };
    var yakin = function (q) { return !!(fareP && fareP.x >= q.px - 30 && fareP.x <= C.xr && Math.abs(fareP.y - q.ye) < 34); };
    var parantez = function (R, giris, yon, adet, soluk) { // hedef / stop hapları; gölge YALNIZ sürüklerken (kurulum bitince boya kalmaz)
      var a = soluk ? 0.04 : 0.06, yg = C.y(giris), m = (+adet.toPrecision(4)).toString(), tasin = surukleniyor(R, 'fiyat');
      if (R.tp > 0) { if (tasin || surukleniyor(R, 'tp')) golge(yg, C.y(R.tp), T.bull, a); hap(R.tp, T.bull, true, m, kgPara((R.tp - giris) * adet * yon) + ' USD', R, 'tp', surukleniyor(R, 'tp')); }
      if (R.sl > 0) { if (tasin || surukleniyor(R, 'sl')) golge(yg, C.y(R.sl), T.turuncu, a + 0.01); hap(R.sl, T.turuncu, true, m, kgPara((R.sl - giris) * adet * yon) + ' USD', R, 'sl', surukleniyor(R, 'sl')); }
    };
    if (P && p > 0) {
      var gz = (p - P.giris) * P.adet * P.yon, rk = gz >= 0 ? T.bull : T.bear;
      parantez(P, P.giris, P.yon, P.adet);
      var qp = hap(P.giris, rk, false, (+P.adet.toPrecision(4)).toString(), (P.yon > 0 ? 'Long ' : 'Short ') + kgPara(gz) + ' USD', P, 'poz', kgSec === P.pazar);
      if (qp && (kgSec === P.pazar || yakin(qp) || (kgSurukle && kgSurukle.ref === P))) { if (!(P.tp > 0) || surukleniyor(P, 'tp')) etiketKZ(qp, 'KA', T.bull, P.yon > 0, 'ka'); if (!(P.sl > 0) || surukleniyor(P, 'sl')) etiketKZ(qp, 'ZD', T.turuncu, P.yon < 0, 'zd'); }
    }
    H.emir.forEach(function (E) {
      if (E.pazar !== SEM.pazar) return;
      parantez(E, E.fiyat, E.yon, E.adet, true);
      var qe = hap(E.fiyat, T.mavi, true, (+E.adet.toPrecision(4)).toString(), (E.tip === 'limit' ? 'Limit ' : 'Stop ') + (E.yon > 0 ? 'al' : 'sat'), E, 'emir', kgSec === E.id || surukleniyor(E, 'fiyat'));
      if (qe && (kgSec === E.id || yakin(qe) || (kgSurukle && kgSurukle.ref === E))) { if (!(E.tp > 0) || surukleniyor(E, 'tp')) etiketKZ(qe, 'KA', T.bull, E.yon > 0, 'ka'); if (!(E.sl > 0) || surukleniyor(E, 'sl')) etiketKZ(qe, 'ZD', T.turuncu, E.yon < 0, 'zd'); }
    });
  }
  function kgVurus(k) {
    var oncelik = { kapat: 4, ka: 3, zd: 3, tut: 2, cizgi: 1 }, en = null;
    kgCizgiL.forEach(function (q) { if (k.x >= q.x0 && k.x <= q.x1 && k.y >= q.y0 && k.y <= q.y1 && (!en || oncelik[q.rol] >= oncelik[en.rol])) en = q; });
    return en;
  }
  /** imleç kipinde: ⊖ kapatır / iptal eder / kaldırır; hap ya da çizgi sürüklenir (bırakınca güncellenir); KA / ZD sürükle = hedef / stop, tıkla = hazır uzaklık; tıkla = seç */
  function kagitTikla(k, e) {
    var v = kgVurus(k), H = kgH();
    if (!v) { if (kgSec) { kgSec = null; istek(true); } return false; }
    e.stopPropagation(); e.preventDefault();
    var R = v.ref, pz = R.pazar, adSL = function (t) { return t === 'sl' ? 'Zararı durdur' : 'Kâr al'; };
    if (v.rol === 'kapat') {
      if (v.tip === 'poz') kgKapat(pz, 'grafikten kapatıldı');
      else if (v.tip === 'emir') kgIptal(R.id);
      else { R[v.tip] = null; kgGunluk(H, adSL(v.tip) + ' kaldırıldı · ' + kgAd(pz), 'bilgi'); kgTost(adSL(v.tip) + ' kaldırıldı', kgAd(pz), T.ikincil); kgKaydet(); }
      kgPanelYenile(true); istek(true); return true;
    }
    var host = cizimKatman.parentNode, r0 = host.getBoundingClientRect(), y0 = e.clientY, oynadi = false, giris = R.giris > 0 ? R.giris : R.fiyat, yon = R.yon, eskiSl = R.sl, eskiTp = R.tp;
    var hedefTip = v.rol === 'ka' ? 'tp' : v.rol === 'zd' ? 'sl' : v.tip === 'tp' || v.tip === 'sl' ? v.tip : v.tip === 'emir' ? 'fiyat' : null;
    kgSurukle = { ref: R, tip: hedefTip };
    var dogru = function (tip, fy) { var s = tip === 'tp' ? 1 : -1, en = giris * 0.0005; return (fy - giris) * yon * s > en ? fy : giris + yon * s * en; }; // hedef girişin kâr, stop zarar yanında kalır
    var har = function (e2) {
      var C = sonC; if (!C) return; if (!oynadi && Math.abs(e2.clientY - y0) < 3) return; oynadi = true;
      var fy = C.api.coordinateToPrice(e2.clientY - r0.top); if (!(fy > 0)) return;
      if (hedefTip === 'fiyat') { var d = fy - R.fiyat; R.fiyat = fy; giris = fy; if (R.tp > 0) R.tp += d; if (R.sl > 0) R.sl += d; } // emir sürüklenince parantezleri de birlikte taşınır
      else if (hedefTip) R[hedefTip] = dogru(hedefTip, fy);
      else { var kar = (fy - giris) * yon > 0; kgSurukle.tip = kar ? 'tp' : 'sl'; if (kar) { R.tp = fy; R.sl = eskiSl; } else { R.sl = fy; R.tp = eskiTp; } } // pozisyon çizgisini kâra çek: hedef, zarara çek: stop
      istek(true);
    };
    var bir = function () {
      W.removeEventListener('pointermove', har, true); W.removeEventListener('pointerup', bir, true);
      var tip = kgSurukle && kgSurukle.tip; kgSurukle = null;
      if (!oynadi) {
        if (v.rol === 'ka' || v.rol === 'zd') R[tip] = giris * (1 + yon * (tip === 'tp' ? 0.01 : -0.005)); // tek tık: kâr %1, zarar %0,5 uzakta; sonra sürüklenir
        else { var id = R.id || pz; kgSec = kgSec === id ? null : id; istek(true); return; }
      }
      if (!tip) { istek(true); return; }
      var ad = tip === 'fiyat' ? 'Emir fiyatı' : adSL(tip), deger = tip === 'fiyat' ? R.fiyat : R[tip], usd = tip === 'fiyat' ? null : (deger - giris) * R.adet * yon;
      kgGunluk(H, ad + ' ' + fmtPx0(deger) + (tip === 'fiyat' ? ' olarak değişti' : ' kondu') + ' · ' + kgAd(pz), 'bilgi');
      kgTost(ad + (tip === 'fiyat' ? ' taşındı' : ' kondu'), kgAd(pz) + ' · ' + fmtPx(deger) + (usd !== null ? ' · ' + kgPara(usd) + ' USD' : ''), tip === 'sl' ? T.turuncu : tip === 'tp' ? T.bull : T.mavi);
      kgKaydet(); kgPanelYenile(true); istek(true);
    };
    W.addEventListener('pointermove', har, true); W.addEventListener('pointerup', bir, true);
    return true;
  }
  /** imleç biçimi için: ⊖ üstünde 'kapat', sürüklenebilir yerde öbür roller, boşta '' */
  function kagitUstunde(k) { var v = kgVurus(k); return v ? v.rol : ''; }
  /** sol altta kısa emir bildirimi: renkli şerit, başlık, ayrıntı; 5 sn sonra kaybolur, × ile hemen kapanır */
  var kgTostEl = null;
  function kgTost(baslik, alt, renk) {
    var host = cizimKatman && cizimKatman.parentNode; if (!host || typeof document === 'undefined') return;
    if (!kgTostEl || !kgTostEl.isConnected) { kgTostEl = el('div', 'lie-kgt'); host.appendChild(kgTostEl); }
    var k = el('div', 'kgt', '<i style="background:' + (renk || T.mavi) + '"></i><div><b>' + kac(baslik) + '</b><span>' + kac(alt || '') + '</span></div><button title="Kapat">' + svg(IKON.carpi) + '</button>');
    k.querySelector('button').onclick = function () { k.remove(); };
    kgTostEl.appendChild(k); while (kgTostEl.children.length > 3) kgTostEl.firstChild.remove();
    setTimeout(function () { k.className = 'kgt cik'; setTimeout(function () { k.remove(); }, 300); }, 5000);
  }

  /* ---------- alttan açılan panel ---------- */
  function kgYerlesim() {
    // v49: kapalıyken alt çubuk hiç yer kaplamaz (grafik ve sağ panel ekranın altına kadar iner); sağ alttaki "Kâğıt" hapı paneli yukarı açar
    var K = ui.kagit, h = K.acik ? Math.round(clamp(K.h, 160, (W.innerHeight || 800) * 0.75)) : 0;
    // v50: alt şerit (araçlar · Kâğıt · Menü) zaman ekseninin ALTINDA kendi satırında durur; grafik ve sağ panel onun üstünde biter
    var kg = K.acik ? h + BOSLUK : 0; document.documentElement.style.setProperty('--lkg', kg + 'px'); document.documentElement.style.setProperty('--lalt', (kg + SERIT_H + BOSLUK) + 'px');
    if (kgEl) { kgEl.style.height = h + 'px'; kgEl.className = 'lie-hesap' + (K.acik ? ' acik' : ' kapali') + (K.buyuk ? ' buyuk' : ''); }
    if (kb && kb.kgHap) kb.kgHap.classList.toggle('ac', !!K.acik);
    boyutla();
  }
  function kagitKur() {
    if (!kg) kgYukle();
    if (kgEl && kgEl.isConnected) return;
    kgEl = el('div', 'lie-hesap'); document.body.appendChild(kgEl);
    kgEl.innerHTML = '<div class="hs-tut"></div><div class="hs-bas"><button class="hs-ac" title="Paneli aç / kapat"></button><b>Hesap Yöneticisi</b><button class="hs-hsp"></button><div class="hs-oz"></div><span class="bos"></span><button class="hs-emir">+ Emir</button><button class="hs-buy" title="Büyüt / küçült"></button></div><div class="hs-gov"><div class="hs-sol"><div class="hs-sek"></div><div class="hs-ic"></div></div></div>';
    var q = function (s) { return kgEl.querySelector(s); };
    q('.hs-ac').onclick = function () { ui.kagit.acik = !ui.kagit.acik; uiKaydet(); kgYerlesim(); kgPanelYenile(true); };
    q('.hs-bas b').onclick = q('.hs-ac').onclick;
    q('.hs-buy').onclick = function () { ui.kagit.buyuk = !ui.kagit.buyuk; if (ui.kagit.buyuk) { ui.kagit.acik = true; ui.kagit.hEski = ui.kagit.h; ui.kagit.h = (W.innerHeight || 800) * 0.75; } else ui.kagit.h = ui.kagit.hEski || 290; uiKaydet(); kgYerlesim(); kgPanelYenile(true); };
    q('.hs-emir').onclick = function () { emirAc(true); }; // emir bileti sağdaki İşlem panelinde
    q('.hs-hsp').onclick = function (ev) { kgHesapMenu(ev.currentTarget); };
    var tut = q('.hs-tut'); tut.addEventListener('pointerdown', function (ev) { ev.preventDefault(); var y0 = ev.clientY, h0 = ui.kagit.h; ui.kagit.acik = true; var har = function (e2) { ui.kagit.h = h0 + (y0 - e2.clientY); kgYerlesim(); }, bir = function () { W.removeEventListener('pointermove', har, true); W.removeEventListener('pointerup', bir, true); uiKaydet(); }; W.addEventListener('pointermove', har, true); W.addEventListener('pointerup', bir, true); });
    kgEl.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
    kgYerlesim(); kgPanelYenile(true);
  }
  /** sağ alttaki Kâğıt hapı: hesap adı yerine özet; açık pozisyon varsa gerçekleşmemiş K/Z renkli */
  function kgHapYaz(H, O) {
    var b = kb && kb.kgHap; if (!b) return;
    var n = Object.keys(H.poz).length, g = O.gerceklesmemis, h = '<i class="' + (n ? (g >= 0 ? 'b' : 'r') : '') + '"></i><span>Kâğıt</span><b>' + kgUsd(O.sermaye) + '</b>' + (n ? '<em class="' + (g >= 0 ? 'b' : 'r') + '">' + kgPara(g) + '</em>' : '') + svg(ui.kagit.acik ? IKON.asagi : IKON.yukari);
    if (b.__h !== h) { b.__h = h; b.innerHTML = h; b.title = 'Kâğıt işlem · Hesap Yöneticisi (' + H.ad + '): pozisyonlar, emirler, geçmiş'; }
  }
  var SERIT_H = 40; // alt şerit yüksekliği
  function kagitKaldir() { if (kgEl) kgEl.remove(); kgEl = null; document.documentElement.style.setProperty('--lkg', '0px'); document.documentElement.style.setProperty('--lalt', (SERIT_H + BOSLUK) + 'px'); }
  function kgHesapMenu(anchor) {
    popAc(anchor, function (e, yenile) {
      pBas(e, 'KÂĞIT HESAPLAR');
      Object.keys(kg.hesaplar).forEach(function (id) { var H = kg.hesaplar[id]; pDug(e, { ad: H.ad, not: kgUsd(kgOzet(H).sermaye) + ' USDT', secili: ui.kagit.hesap === id, fn: function () { ui.kagit.hesap = id; uiKaydet(); kgPanelYenile(true); istek(true); } }); });
      pCiz(e);
      pDug(e, { ad: 'Yeni hesap aç (10.000 USDT)', im: false, fn: function () { var id = 'h' + Math.floor(simdi()).toString(36); kg.hesaplar[id] = kgYeniHesap('Kâğıt hesap ' + (Object.keys(kg.hesaplar).length + 1), 10000); ui.kagit.hesap = id; kgKaydet(); uiKaydet(); kgPanelYenile(true); } });
      pDug(e, { ad: 'Bu hesabı sıfırla', not: 'pozisyon, emir, geçmiş silinir', im: false, fn: function () { var H = kgH(); if (!confirm('"' + H.ad + '" sıfırlansın mı? Pozisyonlar, emirler ve geçmiş silinir.')) return; kg.hesaplar[ui.kagit.hesap] = kgYeniHesap(H.ad, H.bakiye0); kgKaydet(); kgPanelYenile(true); istek(true); } });
      pDug(e, { ad: 'Adını değiştir', im: false, fn: function () { var H = kgH(), a = prompt('Hesap adı', H.ad); if (a && a.trim()) { H.ad = a.trim().slice(0, 30); kgKaydet(); kgPanelYenile(true); } } });
      pNot(e, 'Kâğıt hesaplar yalnız bu tarayıcıda. Gerçek emir gönderilmez.');
    });
  }
  var kgPanelT = 0;
  function kgPanelYenile(hemen) {
    if (!kgEl) return; if (!hemen && simdi() - kgPanelT < 700) return; kgPanelT = simdi();
    var H = kgH(), O = kgOzet(H), K = ui.kagit, q = function (s) { return kgEl.querySelector(s); };
    q('.hs-ac').innerHTML = svg(K.acik ? IKON.asagi : IKON.yukari); q('.hs-buy').innerHTML = svg(IK.tam);
    var hh = svg('<rect x="2" y="4" width="12" height="9" rx="2"/><path d="M2 7h12"/>') + '<span>' + kac(H.ad) + '</span><em>' + kgUsd(O.sermaye) + ' USDT</em>' + svg(IKON.asagi); if (q('.hs-hsp').__h !== hh) { q('.hs-hsp').__h = hh; q('.hs-hsp').innerHTML = hh; }
    var oz = [['Gerçekleşmemiş K/Z', kgPara(O.gerceklesmemis), O.gerceklesmemis], ['Gerçekleşen K/Z', kgPara(O.gerceklesen), O.gerceklesen], ['Sermaye', kgUsd(O.sermaye)], ['Teminat', kgUsd(O.teminat)], ['Serbest', kgUsd(O.serbest)]].map(function (x) { return '<span><i>' + x[0] + '</i><b class="' + (x[2] > 0 ? 'b' : x[2] < 0 ? 'r' : '') + '">' + x[1] + '</b></span>'; }).join('') + (rp.on ? '<span class="rpz">OYNATMA</span>' : '');
    if (q('.hs-oz').__h !== oz) { q('.hs-oz').__h = oz; q('.hs-oz').innerHTML = oz; }
    kgHapYaz(H, O);
    if (!K.acik) return;
    var SEK = [['poz', 'Pozisyonlar', Object.keys(H.poz).length], ['emir', 'Emirler', H.emir.length], ['islem', 'İşlem geçmişi'], ['egri', 'Bakiye'], ['gunluk', 'Günlük'], ['analiz', 'Analiz']];
    var sh = SEK.map(function (x) { return '<button data-s="' + x[0] + '" class="' + (K.sekme === x[0] ? 'secili' : '') + '">' + x[1] + (x[2] ? ' <em>' + x[2] + '</em>' : '') + '</button>'; }).join('');
    var sk = q('.hs-sek'); if (sk.__h !== sh) { sk.__h = sh; sk.innerHTML = sh; [].forEach.call(sk.children, function (b) { b.onclick = function () { K.sekme = b.getAttribute('data-s'); uiKaydet(); kgPanelYenile(true); }; }); }
    var h = '', tz = function (t) { return new Date(t).toLocaleString('tr-TR').slice(0, 16); };
    if (K.sekme === 'poz') {
      var l = Object.keys(H.poz); h = l.length ? '<table class="hs-t"><tr><th>Sembol</th><th>Yön</th><th>Miktar</th><th>Giriş</th><th>Son</th><th>K/Z</th><th>Stop</th><th>Hedef</th><th>Kaldıraç</th><th></th></tr>' + l.map(function (pz) { var P = H.poz[pz], p = kgFiyat(pz), gz = p > 0 ? (p - P.giris) * P.adet * P.yon : NaN; return '<tr><td><a data-git="' + kac(pz) + '">' + kac(P.sem) + '</a></td><td class="' + (P.yon > 0 ? 'b' : 'r') + '">' + (P.yon > 0 ? 'Long' : 'Short') + '</td><td>' + P.adet.toPrecision(5) + '</td><td>' + fmtPx0(P.giris) + '</td><td>' + (p > 0 ? fmtPx0(p) : '—') + '</td><td class="' + (gz >= 0 ? 'b' : 'r') + '">' + (isFinite(gz) ? kgPara(gz) : '—') + '</td><td>' + (P.sl ? fmtPx0(P.sl) : '—') + '</td><td>' + (P.tp ? fmtPx0(P.tp) : '—') + '</td><td>' + P.kaldirac + '×</td><td><button data-kapat="' + kac(pz) + '">Kapat</button></td></tr>'; }).join('') + '</table>' : '<p class="hs-bos">Açık pozisyon yok. Sağdaki İşlem panelinden emir ver (üstteki İşlem düğmesi). Pozisyon grafikte hap olarak görünür: KA / ZD etiketlerini sürükleyerek kâr al ve zararı durdur koy, ⊖ ile kapat.</p>';
    } else if (K.sekme === 'emir') {
      h = H.emir.length ? '<table class="hs-t"><tr><th>Sembol</th><th>Yön</th><th>Tür</th><th>Fiyat</th><th>Miktar</th><th>Stop</th><th>Hedef</th><th>Zaman</th><th></th></tr>' + H.emir.map(function (E) { return '<tr><td>' + kac(E.sem) + '</td><td class="' + (E.yon > 0 ? 'b' : 'r') + '">' + (E.yon > 0 ? 'Al' : 'Sat') + '</td><td>' + (E.tip === 'limit' ? 'Limit' : 'Stop') + '</td><td>' + fmtPx0(E.fiyat) + '</td><td>' + E.adet.toPrecision(5) + '</td><td>' + (E.sl ? fmtPx0(E.sl) : '—') + '</td><td>' + (E.tp ? fmtPx0(E.tp) : '—') + '</td><td>' + tz(E.t) + '</td><td><button data-iptal="' + kac(E.id) + '">İptal</button></td></tr>'; }).join('') + '</table>' : '<p class="hs-bos">Bekleyen emir yok.</p>';
    } else if (K.sekme === 'islem') {
      h = H.islem.length ? '<table class="hs-t"><tr><th>Sembol</th><th>Yön</th><th>Miktar</th><th>Giriş</th><th>Çıkış</th><th>Net K/Z</th><th>Ücret</th><th>Neden</th><th>Açılış</th><th>Kapanış</th></tr>' + H.islem.slice(0, 200).map(function (x) { return '<tr><td>' + kac(x.sem) + '</td><td class="' + (x.yon > 0 ? 'b' : 'r') + '">' + (x.yon > 0 ? 'Long' : 'Short') + '</td><td>' + x.adet.toPrecision(5) + '</td><td>' + fmtPx0(x.giris) + '</td><td>' + fmtPx0(x.cikis) + '</td><td class="' + (x.net >= 0 ? 'b' : 'r') + '">' + kgPara(x.net) + '</td><td>' + kgUsd(x.ucret) + '</td><td>' + kac(x.neden) + '</td><td>' + tz(x.t0) + '</td><td>' + tz(x.t1) + '</td></tr>'; }).join('') + '</table>' : '<p class="hs-bos">Henüz kapanmış işlem yok.</p>';
    } else if (K.sekme === 'egri') {
      var E2 = H.egri, mn = Math.min.apply(null, E2.map(function (e) { return e.b; })), mx = Math.max.apply(null, E2.map(function (e) { return e.b; })), w = 600, hh2 = 110, yol = E2.map(function (e, i) { return (E2.length > 1 ? i / (E2.length - 1) * w : 0).toFixed(1) + ',' + (mx > mn ? hh2 - (e.b - mn) / (mx - mn) * hh2 : hh2 / 2).toFixed(1); }).join(' ');
      h = '<div class="hs-egri"><svg viewBox="0 -6 ' + w + ' ' + (hh2 + 12) + '" preserveAspectRatio="none"><polyline points="' + yol + '"/></svg><p>Başlangıç ' + kgUsd(H.bakiye0) + ' · şimdi ' + kgUsd(H.bakiye) + ' USDT · ' + E2.length + ' nokta (yalnız kapanan işlemler)</p></div>';
    } else if (K.sekme === 'gunluk') {
      h = H.gunluk.length ? '<div class="hs-gl">' + H.gunluk.slice(0, 200).map(function (x) { return '<div class="' + x.tur + '"><time>' + tz(x.t) + '</time><span>' + kac(x.m) + '</span></div>'; }).join('') + '</div>' : '<p class="hs-bos">Günlük boş.</p>';
    } else {
      var A = kgAnaliz(H), kar = function (a, b, c) { return '<div class="hs-k"><i>' + a + '</i><b class="' + (c || '') + '">' + b + '</b></div>'; };
      h = '<div class="hs-ana">' + kar('İşlem', A.n) + kar('Kazanan oranı', A.n ? A.oran.toFixed(1) + '%' : '—') + kar('Net K/Z', kgPara(A.net) + ' USDT', A.net >= 0 ? 'b' : 'r') + kar('Kâr faktörü', A.pf === null ? '—' : A.pf.toFixed(2)) + kar('Ort. kazanç', kgPara(A.ortK)) + kar('Ort. kayıp', kgPara(A.ortZ)) + kar('En büyük düşüş', kgUsd(A.dd) + ' (' + A.ddY.toFixed(1) + '%)', A.dd > 0 ? 'r' : '') + kar('Ödenen ücret', kgUsd(A.ucret)) + kar('En iyi işlem', A.n ? kgPara(A.en) : '—') + kar('En kötü işlem', A.n ? kgPara(A.enK) : '—') + '</div><p class="hs-bos">Kâğıt hesabın kendi sonuçları; gelecekteki kazancın kanıtı değildir.</p>';
    }
    var ic = q('.hs-ic'); if (ic.__h !== h) { ic.__h = h; ic.innerHTML = h; }
    ic.onclick = function (ev) { var b = ev.target.closest ? ev.target.closest('button,a') : null; if (!b) return; if (b.getAttribute('data-kapat')) kgKapat(b.getAttribute('data-kapat')); else if (b.getAttribute('data-iptal')) kgIptal(b.getAttribute('data-iptal')); else if (b.getAttribute('data-git')) semDegistir(b.getAttribute('data-git'), true); kgPanelYenile(true); };
  }
  /* ---------- sağ panel: emir bileti (sağdaki simgeyle ya da üstteki İşlem düğmesiyle açılır) ---------- */
  // Sat (en iyi alış) / Al (en iyi satış) kartları ve makas, Piyasa / Limit / Stop, fiyat adımlayıcı, miktar (USDT ya da coin)
  // ve kullanılabilir teminatın yüzdesi, kaldıraç, parantezler (kâr al / zararı durdur: fiyat, yüzde ya da USD), özet, uyarılar
  // ve büyük gönder düğmesi. Kâğıt işlem: gerçek emir gönderilmez.
  function emirAc(degistir) { if (acikMi('emir')) { if (degistir) bolumAc('emir'); return; } if (dTam) tamEkran(true); bolumAc('emir'); }
  function epDec(p) { return SEM.dec !== undefined && SEM.dec !== null ? SEM.dec : ondalik(p); }
  function epKitap(p) { // grafikteki sembolün en iyi alış / satış fiyatı; oynatmada ya da defter yoksa son fiyat
    if (rp.on || !(p > 0)) return null;
    var l = ['okxF', 'binance', 'bybit', 'hl'];
    for (var i = 0; i < l.length; i++) { var q = enIyi(l[i]); if (q && q.a > q.b && Math.abs((q.a + q.b) / 2 / p - 1) < 0.004) return q; }
    return null;
  }
  function epHesap(B) {
    var K = ui.kagit, r = B.ep, H = kgH(), O = kgOzet(H), p = kgFiyat(SEM.pazar), kt = epKitap(p), yon = K.yon || 1, tip = K.tip || 'piyasa';
    var ask = kt ? kt.a : p, bid = kt ? kt.b : p, fy = sayiOku(r.querySelector('.fy').value), giris = tip === 'piyasa' ? (yon > 0 ? ask : bid) : (fy > 0 ? fy : NaN);
    var kal = clamp(Math.round(K.kaldirac || 10), 1, 125), adet = K.birim === 'coin' ? (K.adet > 0 ? K.adet : 0) : (giris > 0 && K.tutar > 0 ? K.tutar / giris : 0), tutar = giris > 0 ? adet * giris : 0;
    var ucY = (tip === 'limit' ? K.ucret.limit : K.ucret.piyasa) / 100, maxN = Math.max(0, O.serbest) * kal / (1 + kal * ucY);
    var par = function (x) {
      var A = B.epPar[x], s = x === 'tp' ? 1 : -1; if (!(x === 'tp' ? K.tpAcik : K.slAcik) || !(A.v > 0) || !(giris > 0)) return null;
      var v = A.mod === 'yuzde' ? giris * (1 + s * yon * A.v / 100) : A.mod === 'usd' ? (adet > 0 ? giris + s * yon * A.v / adet : NaN) : A.v; return v > 0 ? v : null;
    };
    var tp = par('tp'), sl = par('sl'), P = H.poz[SEM.pazar], yeni = P && P.yon !== yon ? Math.max(0, adet - P.adet) : adet;
    return { K: K, H: H, O: O, P: P, p: p, kt: kt, yon: yon, tip: tip, ask: ask, bid: bid, fy: fy, giris: giris, kal: kal, adet: adet, tutar: tutar, ucY: ucY, ucret: tutar * ucY, teminat: tutar / kal, gerek: giris > 0 ? yeni * giris / kal : 0, maxN: maxN, tp: tp, sl: sl, tasf: giris * (1 - yon * (1 / kal - 0.005)), odul: tp ? (tp - giris) * adet * yon : null, risk: sl ? (giris - sl) * adet * yon : null, dec: epDec(p > 0 ? p : giris) };
  }
  function epUyari(D) {
    var u = [];
    if (!(D.p > 0)) u.push(['h', 'Fiyat bekleniyor']);
    if (D.tip !== 'piyasa' && !(D.fy > 0)) u.push(['h', 'Emir fiyatını gir']);
    if (D.tip === 'limit' && D.fy > 0 && D.p > 0 && (D.yon > 0 ? D.fy >= D.ask : D.fy <= D.bid)) u.push(['u', 'Limit fiyatı piyasanın ' + (D.yon > 0 ? 'üstünde' : 'altında') + ': hemen dolar']);
    if (D.tip === 'stop' && D.fy > 0 && D.p > 0 && (D.yon > 0 ? D.fy <= D.p : D.fy >= D.p)) u.push(['u', 'Stop fiyatı piyasanın ' + (D.yon > 0 ? 'altında' : 'üstünde') + ': hemen tetiklenir']);
    if (!(D.adet > 0)) u.push(['h', 'Miktarı gir']);
    else if (D.gerek > D.O.serbest + 1e-9) u.push(['h', 'Teminat yetmiyor: ' + kgUsd(D.gerek) + ' gerekli, kullanılabilir ' + kgUsd(Math.max(0, D.O.serbest))]);
    if (D.tp && (D.tp - D.giris) * D.yon <= 0) u.push(['h', 'Kâr al girişin yanlış tarafında']);
    if (D.sl && (D.giris - D.sl) * D.yon <= 0) u.push(['h', 'Zararı durdur girişin yanlış tarafında']);
    if (D.sl && isFinite(D.tasf) && (D.sl - D.tasf) * D.yon <= 0) u.push(['u', 'Zararı durdur tasfiye fiyatının ötesinde: önce tasfiye olur']);
    return u;
  }
  /** parantez değerini başka bir birime çevirir (fiyat · yüzde · USD); fiyat aynı kalır */
  function epCevir(B, D, mod) {
    ['tp', 'sl'].forEach(function (x) {
      var A = B.epPar[x], s = x === 'tp' ? 1 : -1; if (!(D.giris > 0)) { A.mod = mod; A.v = mod === 'yuzde' ? (x === 'tp' ? 2 : 1) : 0; return; }
      var f = A.mod === 'yuzde' ? D.giris * (1 + s * D.yon * A.v / 100) : A.mod === 'usd' ? (D.adet > 0 ? D.giris + s * D.yon * A.v / D.adet : NaN) : A.v;
      if (!(f > 0)) f = D.giris * (1 + s * D.yon * (x === 'tp' ? 0.02 : 0.01));
      A.mod = mod; A.v = mod === 'yuzde' ? Math.abs(f / D.giris - 1) * 100 : mod === 'usd' ? Math.abs(f - D.giris) * D.adet : f;
    });
  }
  function emirPanelCiz(B) {
    var K = ui.kagit; if (!kg) kgYukle();
    if (!K.birim) K.birim = 'usdt'; if (!K.parMod) K.parMod = 'yuzde';
    if (!B.epPar) B.epPar = { tp: { mod: K.parMod, v: K.parMod === 'yuzde' ? 2 : 0 }, sl: { mod: K.parMod, v: K.parMod === 'yuzde' ? 1 : 0 } }; // fiyat / USD biriminde ilk değer, parantez açılınca girişten hesaplanır
    if (!B.ep || !B.ep.isConnected) {
      B.ic.innerHTML = ''; B.ep = el('div', 'ep'); B.ic.appendChild(B.ep);
      var giris = function (s, ek) { return '<div class="ep-gir' + (ek ? ' ' + ek : '') + '"><input class="' + s + '" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="ep-bk ' + s + 'b"></span></div>'; };
      B.ep.innerHTML =
        '<div class="ep-ust"><i class="ep-logo"></i><div class="ep-sem"><b></b><em></em></div><button class="ep-hsp" title="Kâğıt hesabı seç"></button></div>' +
        '<div class="ep-poz"></div>' +
        '<div class="ep-ba"><button class="ep-k sat" data-y="-1"><span>Sat</span><b></b></button><button class="ep-k al" data-y="1"><span>Al</span><b></b></button><i class="ep-spr" title="Makas: en iyi satış − en iyi alış"></i></div>' +
        '<div class="ep-seg ep-tip"><button data-t="piyasa">Piyasa</button><button data-t="limit">Limit</button><button data-t="stop">Stop</button></div>' +
        '<div class="ep-al ep-fyk"><div class="ep-et"><span class="fyad">Fiyat</span><em class="fyn"></em></div><div class="ep-gir ep-adim"><button class="ep-ek" data-d="-1" title="Bir adım aşağı">−</button><input class="fy" inputmode="decimal" autocomplete="off" spellcheck="false"><button class="ep-ek" data-d="1" title="Bir adım yukarı">+</button></div></div>' +
        '<div class="ep-al"><div class="ep-et"><span>Miktar</span><div class="ep-mini ep-bir"><button data-b="usdt">USDT</button><button data-b="coin"></button></div></div>' + giris('mk') +
          '<div class="ep-kay"><input type="range" class="ep-r yz" min="0" max="100" step="1"><div class="ep-cip yzc"><button data-p="10">10%</button><button data-p="25">25%</button><button data-p="50">50%</button><button data-p="75">75%</button><button data-p="100">Maks</button></div></div><div class="ep-alt mkn"></div></div>' +
        '<div class="ep-al"><div class="ep-et"><span>Kaldıraç</span><b class="kln"></b></div><div class="ep-kay"><input type="range" class="ep-r kl" min="1" max="125" step="1"><div class="ep-cip klc"><button data-k="1">1×</button><button data-k="5">5×</button><button data-k="10">10×</button><button data-k="25">25×</button><button data-k="50">50×</button><button data-k="100">100×</button></div></div></div>' +
        '<div class="ep-al ep-par"><div class="ep-et"><span>Parantezler</span><div class="ep-mini ep-pm"><button data-m="fiyat">Fiyat</button><button data-m="yuzde">%</button><button data-m="usd">USD</button></div></div>' +
          '<div class="ep-pr tp"><label class="ep-sw"><input type="checkbox" class="tpa"><i></i><span>Kâr al</span></label>' + giris('tpg', 'kucuk') + '<em class="tpn"></em></div>' +
          '<div class="ep-pr sl"><label class="ep-sw"><input type="checkbox" class="sla"><i></i><span>Zararı durdur</span></label>' + giris('slg', 'kucuk') + '<em class="sln"></em></div>' +
          '<div class="ep-ro"></div></div>' +
        '<div class="ep-oz"></div><div class="ep-uy"></div>' +
        '<button class="ep-gon"><b></b><span></span></button>' +
        '<p class="ep-not">Kâğıt işlem: hesaplar yalnız bu tarayıcıda, gerçek emir gönderilmez. Piyasa emri alışta en iyi satış, satışta en iyi alış fiyatından dolar.</p>';
      var r = B.ep, q = function (s) { return r.querySelector(s); }, hepsi = function (s, f) { [].forEach.call(r.querySelectorAll(s), f); }, yenile = function () { uiKaydet(); epGuncelle(B); };
      hepsi('.ep-k', function (b) { b.onclick = function () {
        var yy = +b.getAttribute('data-y'); if (yy === (K.yon || 1)) return; var D = epHesap(B);
        if (D.giris > 0) ['tp', 'sl'].forEach(function (x) { var A = B.epPar[x]; if (A.mod === 'fiyat' && A.v > 0) A.v = D.giris * 2 - A.v; }); // yön değişince fiyat parantezleri girişin öbür yanına aynalanır
        K.yon = yy; yenile();
      }; });
      hepsi('.ep-tip button', function (b) { b.onclick = function () {
        K.tip = b.getAttribute('data-t'); var D = epHesap(B), f = q('.fy');
        if (K.tip !== 'piyasa' && D.p > 0) { var v = K.tip === 'limit' ? (D.yon > 0 ? D.bid : D.ask) : D.p * (1 + D.yon * 0.005); f.value = v.toFixed(D.dec); }
        yenile();
      }; });
      hepsi('.ep-ek', function (b) { b.onclick = function () { var D = epHesap(B), f = q('.fy'), v = sayiOku(f.value), a = Math.pow(10, -D.dec); if (!(v > 0)) v = D.p; if (!(v > 0)) return; f.value = Math.max(a, v + +b.getAttribute('data-d') * a).toFixed(D.dec); epGuncelle(B); }; });
      hepsi('.ep-bir button', function (b) { b.onclick = function () {
        var y = b.getAttribute('data-b'); if (y === K.birim) return; var D = epHesap(B);
        if (y === 'coin') K.adet = D.adet > 0 ? +D.adet.toPrecision(6) : 0; else K.tutar = D.tutar > 0 ? Math.round(D.tutar * 100) / 100 : K.tutar;
        K.birim = y; q('.mk').value = ''; yenile();
      }; });
      var oranYaz = function (pc) { var D = epHesap(B); if (!(D.maxN > 0) || !(D.giris > 0)) return; var n = D.maxN * pc / 100; if (K.birim === 'coin') K.adet = +(n / D.giris).toPrecision(6); else K.tutar = Math.floor(n * 100) / 100; q('.mk').value = ''; yenile(); };
      q('.yz').addEventListener('input', function () { oranYaz(+q('.yz').value); });
      hepsi('.yzc button', function (b) { b.onclick = function () { oranYaz(+b.getAttribute('data-p')); }; });
      q('.kl').addEventListener('input', function () { K.kaldirac = +q('.kl').value; yenile(); });
      hepsi('.klc button', function (b) { b.onclick = function () { K.kaldirac = +b.getAttribute('data-k'); yenile(); }; });
      hepsi('.ep-pm button', function (b) { b.onclick = function () { var m = b.getAttribute('data-m'); if (m === K.parMod) return; epCevir(B, epHesap(B), m); K.parMod = m; q('.tpg').value = ''; q('.slg').value = ''; yenile(); }; });
      ['tp', 'sl'].forEach(function (x) {
        var cb = q('.' + x + 'a'); cb.onchange = function () {
          K[x + 'Acik'] = cb.checked; var A = B.epPar[x];
          if (cb.checked && !(A.v > 0)) { var D = epHesap(B), f = D.giris * (1 + (x === 'tp' ? 1 : -1) * D.yon * (x === 'tp' ? 0.02 : 0.01)); A.mod = K.parMod; A.v = K.parMod === 'yuzde' ? (x === 'tp' ? 2 : 1) : !(D.giris > 0) ? 0 : K.parMod === 'usd' ? Math.abs(f - D.giris) * D.adet : f; } // açılınca hazır değer: kâr %2, zarar %1
          yenile();
        };
        q('.' + x + 'g').addEventListener('input', function () { var v = sayiOku(q('.' + x + 'g').value); B.epPar[x].mod = K.parMod; B.epPar[x].v = v > 0 ? v : 0; epGuncelle(B); });
      });
      q('.mk').addEventListener('input', function () { var v = sayiOku(q('.mk').value); if (K.birim === 'coin') K.adet = v > 0 ? v : 0; else K.tutar = v > 0 ? v : 0; uiKaydet(); epGuncelle(B); });
      q('.fy').addEventListener('input', function () { epGuncelle(B); });
      q('.ep-hsp').onclick = function (ev) { kgHesapMenu(ev.currentTarget); };
      q('.ep-poz').onclick = function (ev) { var b = ev.target.closest ? ev.target.closest('button') : null; if (!b) return; if (b.hasAttribute('data-kapat')) kgKapat(SEM.pazar); else if (b.hasAttribute('data-iptal')) kgH().emir.filter(function (E) { return E.pazar === SEM.pazar; }).forEach(function (E) { kgIptal(E.id); }); kgPanelYenile(true); epGuncelle(B); };
      q('.ep-gon').onclick = function () {
        var D = epHesap(B), u = epUyari(D);
        if (u.some(function (x) { return x[0] === 'h'; })) { var g = q('.ep-uy'); g.className = 'ep-uy titre'; setTimeout(function () { g.className = 'ep-uy'; }, 400); return; }
        var o = { yon: D.yon, tip: D.tip, fiyat: D.tip === 'piyasa' ? null : D.fy, adet: D.adet, kaldirac: D.kal, sl: D.sl || null, tp: D.tp || null, dolum: D.tip === 'piyasa' && D.kt ? (D.yon > 0 ? D.ask : D.bid) : null };
        if (kgEmir(o)) { var gb = q('.ep-gon'); gb.classList.add('ok'); setTimeout(function () { gb.classList.remove('ok'); }, 700); }
        kgPanelYenile(true); epGuncelle(B);
      };
      r.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); q('.ep-gon').click(); } ev.stopPropagation(); });
    }
    epGuncelle(B);
  }
  function epGuncelle(B) {
    var r = B.ep; if (!r) return;
    var D = epHesap(B), K = D.K, q = function (s) { return r.querySelector(s); }, odak = document.activeElement, fyI = q('.fy');
    if (D.tip !== 'piyasa' && !fyI.value && fyI !== odak && D.p > 0 && !B.epFyDolu) { B.epFyDolu = true; fyI.value = (D.tip === 'limit' ? (D.yon > 0 ? D.bid : D.ask) : D.p * (1 + D.yon * 0.005)).toFixed(D.dec); D = epHesap(B); } // açılışta Limit / Stop seçiliyse fiyat kutusu güncel fiyatla dolar
    var htm = function (s, h) { var e = q(s); if (e && e.__h !== h) { e.__h = h; e.innerHTML = h; } }, yaz = function (s, v) { var e = q(s); if (e && e !== odak && e.value !== v) e.value = v; }, sinif = function (e, c) { if (e && e.className !== c) e.className = c; };
    var lg = q('.ep-logo'); htm('.ep-logo', kac(SEM.base.charAt(0))); lg.style.background = tkLogoRenk(SEM.base);
    htm('.ep-sem b', kac(SEM.ad)); htm('.ep-sem em', kac(borsaAdi(SEM.borsa)) + ' · kâğıt işlem' + (rp.on ? ' · <u>oynatma</u>' : ''));
    htm('.ep-hsp', '<span>' + kac(D.H.ad) + '</span><b>' + kgUsd(D.O.sermaye) + '</b>' + svg(IKON.asagi));
    // açık pozisyon ve bekleyen emirler (bu sembol)
    var pz = '', P = D.P, ne = D.H.emir.filter(function (E) { return E.pazar === SEM.pazar; }).length;
    if (P && D.p > 0) { var gz = (D.p - P.giris) * P.adet * P.yon; pz += '<div class="ep-pz"><span class="yn ' + (P.yon > 0 ? 'b' : 'r') + '">' + (P.yon > 0 ? 'LONG' : 'SHORT') + '</span><span class="ep-bl"><b>' + P.adet.toPrecision(4) + ' ' + kac(SEM.base) + '</b><em>giriş ' + fmtPx(P.giris) + ' · ' + P.kaldirac + '×</em></span><strong class="' + (gz >= 0 ? 'b' : 'r') + '">' + kgPara(gz) + '</strong><button data-kapat title="Piyasa fiyatından kapat">Kapat</button></div>'; }
    if (ne) pz += '<div class="ep-pe"><span>' + ne + ' bekleyen emir</span><button data-iptal>Tümünü iptal</button></div>';
    htm('.ep-poz', pz);
    // alış / satış kartları
    htm('.ep-k.sat b', D.bid > 0 ? fmtPx(D.bid) : '—'); htm('.ep-k.al b', D.ask > 0 ? fmtPx(D.ask) : '—');
    htm('.ep-spr', D.kt ? (D.ask - D.bid).toFixed(D.dec) : rp.on ? 'oynatma' : 'son fiyat');
    sinif(q('.ep-k.sat'), 'ep-k sat' + (D.yon < 0 ? ' secili' : '')); sinif(q('.ep-k.al'), 'ep-k al' + (D.yon > 0 ? ' secili' : ''));
    [].forEach.call(r.querySelectorAll('.ep-tip button'), function (b) { sinif(b, b.getAttribute('data-t') === D.tip ? 'secili' : ''); });
    // fiyat
    var fk = q('.ep-fyk'); fk.style.display = D.tip === 'piyasa' ? 'none' : '';
    htm('.fyad', D.tip === 'stop' ? 'Tetik fiyatı' : 'Limit fiyatı');
    htm('.fyn', D.fy > 0 && D.p > 0 ? 'son fiyattan ' + (D.fy >= D.p ? '+' : '−') + Math.abs((D.fy / D.p - 1) * 100).toFixed(2) + '%' : '');
    // miktar
    [].forEach.call(r.querySelectorAll('.ep-bir button'), function (b) { var y = b.getAttribute('data-b'); if (y === 'coin' && b.textContent !== SEM.base) b.textContent = SEM.base; sinif(b, y === K.birim ? 'secili' : ''); });
    yaz('.mk', K.birim === 'coin' ? (K.adet > 0 ? String(+(+K.adet).toPrecision(6)) : '') : (K.tutar > 0 ? String(Math.round(K.tutar * 100) / 100) : ''));
    htm('.mkb', K.birim === 'coin' ? kac(SEM.base) : 'USDT');
    htm('.mkn', D.adet > 0 && D.giris > 0 ? (K.birim === 'coin' ? '≈ ' + kgUsd(D.tutar) + ' USDT işlem değeri' : '≈ ' + (+D.adet.toPrecision(5)) + ' ' + kac(SEM.base)) + ' · teminat ' + kgUsd(D.teminat) : D.giris > 0 ? '' : 'fiyat bekleniyor');
    var pc = D.maxN > 0 ? clamp(D.tutar / D.maxN * 100, 0, 100) : 0, yzr = q('.yz'); yaz('.yz', String(Math.round(pc))); yzr.style.setProperty('--v', pc.toFixed(1) + '%');
    [].forEach.call(r.querySelectorAll('.yzc button'), function (b) { sinif(b, Math.abs(+b.getAttribute('data-p') - pc) < 0.6 ? 'secili' : ''); });
    // kaldıraç
    htm('.kln', D.kal + '×'); yaz('.kl', String(D.kal)); q('.kl').style.setProperty('--v', ((D.kal - 1) / 124 * 100).toFixed(1) + '%');
    [].forEach.call(r.querySelectorAll('.klc button'), function (b) { sinif(b, +b.getAttribute('data-k') === D.kal ? 'secili' : ''); });
    // parantezler
    [].forEach.call(r.querySelectorAll('.ep-pm button'), function (b) { sinif(b, b.getAttribute('data-m') === K.parMod ? 'secili' : ''); });
    ['tp', 'sl'].forEach(function (x) {
      var ac = !!K[x + 'Acik'], A = B.epPar[x], f = D[x], cb = q('.' + x + 'a');
      if (cb.checked !== ac) cb.checked = ac; sinif(q('.ep-pr.' + x), 'ep-pr ' + x + (ac ? ' acik' : ''));
      yaz('.' + x + 'g', A.v > 0 ? (A.mod === 'fiyat' ? A.v.toFixed(D.dec) : String(Math.round(A.v * 100) / 100)) : '');
      htm('.' + x + 'gb', A.mod === 'yuzde' ? '%' : A.mod === 'usd' ? 'USD' : '');
      var usd = f && D.adet > 0 ? (f - D.giris) * D.adet * D.yon : null, yz = f && D.giris > 0 ? (f / D.giris - 1) * 100 * D.yon : null;
      htm('.' + x + 'n', !ac || !f ? '' : A.mod === 'fiyat' ? kgPara(usd) + ' USD · ' + (yz >= 0 ? '+' : '−') + Math.abs(yz).toFixed(2) + '%' : fmtPx(f) + (A.mod === 'yuzde' ? ' · ' + kgPara(usd) + ' USD' : ' · ' + (yz >= 0 ? '+' : '−') + Math.abs(yz).toFixed(2) + '%'));
    });
    htm('.ep-ro', D.risk > 0 && D.odul > 0 ? '<span>Risk <b class="r">' + kgUsd(D.risk) + '</b></span><span>Ödül <b class="b">' + kgUsd(D.odul) + '</b></span><span>R / Ö <b>' + (D.odul / D.risk).toFixed(2) + '</b></span>' : '');
    // özet
    var sat = function (a, b, c) { return '<div><span>' + a + '</span><b' + (c ? ' class="' + c + '"' : '') + '>' + b + '</b></div>'; };
    htm('.ep-oz', sat('İşlem değeri', D.tutar > 0 ? kgUsd(D.tutar) + ' USDT' : '—') + sat('Teminat', D.tutar > 0 ? kgUsd(D.teminat) + ' USDT' : '—') + sat('Tahmini ücret', D.tutar > 0 ? kgUsd(D.ucret) + ' USDT <em>' + (D.tip === 'limit' ? 'yapıcı' : 'alıcı') + ' %' + (D.ucY * 100).toFixed(2) + '</em>' : '—') + sat('Tahmini tasfiye', D.giris > 0 && !(D.P && D.P.yon === D.yon) ? fmtPx(D.tasf) : D.P && D.P.yon === D.yon ? 'pozisyona eklenir' : '—', 'a') + sat('Kullanılabilir marjin', kgUsd(Math.max(0, D.O.serbest)) + ' USDT'));
    // uyarılar ve gönder
    var u = epUyari(D), hata = u.some(function (x) { return x[0] === 'h'; });
    htm('.ep-uy', u.filter(function (x) { return x[1] !== 'Fiyat bekleniyor' || !(D.p > 0); }).map(function (x) { return '<p class="' + x[0] + '">' + kac(x[1]) + '</p>'; }).join(''));
    var gb = q('.ep-gon'), tipAd = D.tip === 'piyasa' ? 'Piyasa' : D.tip === 'limit' ? 'Limit' : 'Stop';
    htm('.ep-gon b', (D.yon > 0 ? 'Al' : 'Sat') + (D.adet > 0 ? ' ' + (+D.adet.toPrecision(4)) + ' ' + kac(SEM.base) : '') + (D.tip === 'piyasa' ? ' · Piyasa' : D.fy > 0 ? ' @ ' + fmtPx(D.fy) + ' · ' + tipAd : ' · ' + tipAd));
    htm('.ep-gon span', D.tutar > 0 ? kgUsd(D.tutar) + ' USDT · ' + D.kal + '× · teminat ' + kgUsd(D.teminat) + (D.tp || D.sl ? ' · ' + (D.tp ? 'KA ' : '') + (D.sl ? 'ZD' : '') : '') : 'miktar gir');
    var gc = 'ep-gon ' + (D.yon > 0 ? 'al' : 'sat') + (hata ? ' kapali' : '') + (gb.classList.contains('ok') ? ' ok' : ''); if (gb.className !== gc) gb.className = gc;
  }
