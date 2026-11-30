  /* =========================== SOHBET ODALARI (temel) =========================== */
  // Trader grubu için: kullanıcı adı + kimlik (UID) ve kısa arkadaş kodu, arkadaşlar, odalar, davet kodu, mesajlar.
  // Odadakiler işlemlerini paylaşır; "grafikte göster" açıksa paylaşılan işlemler (giriş, stop, hedef) ortak grafikte çizilir.
  // Taşıyıcı: sunucu adresi girilmediyse yalnız bu tarayıcının sekmeleri arasında (BroadcastChannel; deneme ve tek kişi).
  // Sunucu adresi girilince WebSocket (aggr/sunucu/sohbet-sunucu.mjs). DİKKAT: bu temel sürümde gerçek kimlik doğrulama yok;
  // davet kodunu bilen odaya girer. İnternete açmadan önce TLS (wss) ve hesap doğrulaması eklenmeli.
  if (!ui.sohbet || typeof ui.sohbet !== 'object') ui.sohbet = {};
  (function () { var S = ui.sohbet; if (!Array.isArray(S.arkadas)) S.arkadas = []; if (!S.odalar || typeof S.odalar !== 'object') S.odalar = {}; if (S.grafik === undefined) S.grafik = true; if (typeof S.sunucu !== 'string') S.sunucu = ''; })();
  var SH_RENK = ['#3B65B5', '#2E8C72', '#C8566B', '#B5621E', '#6B58C2', '#2C8FA6', '#A66C12', '#8A4FA3'];
  var shMesaj = {}, shKanal = null, shWs = null, shDurum = 'kapali', shYeniden = 0, shZam = 0, shGor = {};
  try { shMesaj = JSON.parse(W.localStorage.getItem('lie.sohbet.m') || '{}') || {}; } catch (e) { shMesaj = {}; }
  function shKaydet() { try { W.localStorage.setItem('lie.sohbet.m', JSON.stringify(shMesaj)); } catch (e) { /* */ } }
  function shRastgele(n) { var a = new Uint8Array(n), s = '', k = 'abcdefghijkmnpqrstuvwxyz23456789'; try { W.crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); } for (var j = 0; j < n; j++) s += k[a[j] % k.length]; return s; }
  function shKod(uid) { var u = uid.replace(/^u_/, '').toUpperCase(); return 'LIE-' + u.slice(0, 4) + '-' + u.slice(4, 8); }
  function shRenk(uid) { var h = 0; for (var i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0; return SH_RENK[h % SH_RENK.length]; }
  function shBen() { return ui.sohbet.kimlik || null; }
  function shKimlikKur(ad) { var uid = 'u_' + shRastgele(20); ui.sohbet.kimlik = { uid: uid, kod: shKod(uid), ad: String(ad).trim().slice(0, 24) || 'trader', renk: shRenk(uid), olus: simdi() }; uiKaydet(); shBaglan(true); }
  /** davet kodu: oda kimliği + davet anahtarı + oda adı (paylaşılabilir tek satır) */
  function shDavetKodu(o) { var ad = ''; try { ad = btoa(unescape(encodeURIComponent(o.ad))).replace(/=+$/, ''); } catch (e) { /* */ } return 'LIE-ODA:' + o.id + ':' + o.davet + ':' + ad; }
  function shDavetCoz(s) { var m = String(s).trim().match(/^LIE-ODA:(r_[a-z0-9]+):([a-z0-9]+):?([A-Za-z0-9+/]*)$/); if (!m) return null; var ad = 'Oda'; try { if (m[3]) ad = decodeURIComponent(escape(atob(m[3]))); } catch (e) { /* */ } return { id: m[1], davet: m[2], ad: ad }; }
  // ---- taşıyıcı
  function shBaglan(zorla) {
    var ben = shBen(); if (!ben) return;
    if (zorla) { try { if (shWs) shWs.close(); } catch (e) { /* */ } shWs = null; }
    if (!shKanal && typeof BroadcastChannel !== 'undefined') { try { shKanal = new BroadcastChannel('lie-sohbet'); shKanal.onmessage = function (ev) { shAl(ev.data, 'yerel'); }; if (shKanal.unref) shKanal.unref(); } catch (e) { shKanal = null; } }
    var url = ui.sohbet.sunucu;
    if (!url) { shDurum = shKanal ? 'yerel' : 'kapali'; return; }
    if (shWs && (shWs.readyState === 0 || shWs.readyState === 1)) return;
    try { shWs = new WebSocket(url); } catch (e) { shDurum = 'hata'; return; }
    shDurum = 'baglaniyor';
    shWs.onopen = function () { shDurum = 'bagli'; shYeniden = 0; shWsGonder({ tur: 'merhaba', uid: ben.uid, kod: ben.kod, ad: ben.ad }); for (var id in ui.sohbet.odalar) { var o = ui.sohbet.odalar[id]; shWsGonder({ tur: 'katil', oda: o.id, davet: o.davet, odaAd: o.ad, son: shSonT(o.id) }); } };
    shWs.onmessage = function (ev) { var o = null; try { o = JSON.parse(ev.data); } catch (e) { return; } shAl(o, 'sunucu'); };
    shWs.onclose = function () { shDurum = 'kopuk'; shWs = null; clearTimeout(shZam); shZam = setTimeout(function () { shBaglan(); }, Math.min(30000, 1500 * Math.pow(2, shYeniden++))); };
    shWs.onerror = function () { shDurum = 'hata'; };
  }
  function shWsGonder(o) { if (shWs && shWs.readyState === 1) { try { shWs.send(JSON.stringify(o)); return true; } catch (e) { /* */ } } return false; }
  function shSonT(oda) { var l = shMesaj[oda]; return l && l.length ? l[l.length - 1].t : 0; }
  function shYay(o) { if (shKanal) { try { shKanal.postMessage(o); } catch (e) { /* */ } } if (!shWsGonder(o)) shAl(o, 'ben'); }
  /** gelen her şey (kendi gönderdiğimiz de) buradan geçer */
  function shAl(o, kaynak) {
    if (!o || typeof o !== 'object') return;
    var S = ui.sohbet, ben = shBen();
    if (o.tur === 'mesaj' && o.m && o.m.oda && S.odalar[o.m.oda]) { shMesajEkle(o.m); if (kaynak !== 'ben' && ben && o.m.uid !== ben.uid && !(acikMi('sohbet') && S.aktif === o.m.oda)) { var od = S.odalar[o.m.oda]; od.okunmamis = (od.okunmamis || 0) + 1; uiKaydet(); if (o.m.tip === 'islem') anlat('sh' + o.m.id, (o.m.ad || '?') + ' · ' + od.ad + ': ' + o.m.metin, T.vurgu, 1); } }
    else if (o.tur === 'gecmis' && Array.isArray(o.l)) o.l.forEach(shMesajEkle);
    else if (o.tur === 'oda' && S.odalar[o.oda]) { S.odalar[o.oda].durum = { konu: o.konu, kurallar: o.kurallar, yavas: o.yavas, duyuru: o.duyuru, sabit: o.sabit, roller: o.roller || {}, sustur: o.sustur || {} }; uiKaydet(); }
    else if (o.tur === 'uyeler' && S.odalar[o.oda] && Array.isArray(o.l)) { var U = {}; o.l.forEach(function (x) { U[x.uid] = { ad: x.ad, rol: x.rol, cevrimici: x.cevrimici, renk: shRenk(x.uid) }; }); S.odalar[o.oda].uyeler = U; uiKaydet(); }
    else if (o.tur === 'silindi' && shMesaj[o.oda]) { shMesaj[o.oda] = shMesaj[o.oda].filter(function (x) { return x.id !== o.id; }); shKaydet(); }
    else if (o.tur === 'atildi' && S.odalar[o.oda]) { var ad0 = S.odalar[o.oda].ad; delete S.odalar[o.oda]; if (S.aktif === o.oda) S.aktif = null; uiKaydet(); anlat('sha' + simdi(), ad0 + ': ' + (o.m || 'odadan çıkarıldın'), T.amber, 1.5, 0); }
    else if (o.tur === 'hata' && o.oda && S.odalar[o.oda]) shNot(o.oda, String(o.m || 'hata'));
    else if (o.tur === 'uye' && o.oda && S.odalar[o.oda]) { var u = S.odalar[o.oda].uyeler || (S.odalar[o.oda].uyeler = {}); u[o.uid] = { ad: o.ad, renk: shRenk(o.uid), rol: o.rol || (u[o.uid] && u[o.uid].rol) || 'uye', cevrimici: o.cevrimici !== false }; uiKaydet(); }
    else if (o.tur === 'katil' && o.oda && S.odalar[o.oda] && o.uid && kaynak === 'yerel') { var u2 = S.odalar[o.oda].uyeler || (S.odalar[o.oda].uyeler = {}); u2[o.uid] = { ad: o.ad, renk: shRenk(o.uid) }; }
    else if (o.tur === 'bulundu' && o.uid) { var a = S.arkadas.filter(function (x) { return x.kod === o.kod; })[0]; if (a) { a.uid = o.uid; a.ad = o.ad; uiKaydet(); } }
    else if (o.tur === 'hata') anlat('shh' + simdi(), 'Sohbet sunucusu: ' + String(o.m || 'hata').slice(0, 120), T.amber, 1, 0);
    shSurum++; if (acikMi('sohbet')) dIstek(true); istek(true);
  }
  var shSurum = 0;
  function shMesajEkle(m) {
    if (!m || !m.id || !m.oda || shGor[m.id]) return;
    var l = shMesaj[m.oda] || (shMesaj[m.oda] = []); if (l.some(function (x) { return x.id === m.id; })) { shGor[m.id] = 1; return; }
    shGor[m.id] = 1; l.push(m); l.sort(function (a, b) { return a.t - b.t; }); if (l.length > 400) l.splice(0, l.length - 400);
    if (m.tip === 'islemKapat') l.forEach(function (x) { if (x.id === m.ref) x.kapandi = m.t; });
    shKaydet();
  }
  function shMesajGonder(oda, tip, metin, ek) {
    var ben = shBen(); if (!ben || !oda) return;
    var m = { id: 'm_' + shRastgele(12), oda: oda, uid: ben.uid, ad: ben.ad, t: simdi(), tip: tip, metin: String(metin).slice(0, 1000) };
    if (ek) for (var k in ek) m[k] = ek[k];
    shYay({ tur: 'mesaj', m: m });
  }
  /** yalnız bu ekranda görünen not (sunucu hatası, yardım) */
  function shNot(oda, metin) { var l = shMesaj[oda] || (shMesaj[oda] = []); l.push({ id: 'n_' + shRastgele(8), oda: oda, uid: '', ad: '', t: simdi(), tip: 'not', metin: String(metin).slice(0, 600) }); if (l.length > 400) l.splice(0, l.length - 400); shSurum++; dIstek(true); }
  function shRol(o, uid) { var d = o && o.durum, r = d && d.roller && d.roller[uid]; return r || (o && o.sahip === uid ? 'kurucu' : 'uye'); }
  function shYonet(oda, eylem, hedef, deger) { if (!shWsGonder({ tur: 'yonet', oda: oda, eylem: eylem, hedef: hedef, deger: deger })) shNot(oda, 'Bu işlem sohbet sunucusu gerektirir (⚙ → sunucu adresi).'); }
  var SH_YARDIM = ['/me eylem — eylem mesajı (* Ad kahve alıyor)', '/msg ad mesaj — özel mesaj (yalnız ikiniz görür)', '/nick yeniAd — takma adını değiştir', '/join LIE-ODA:… — davet koduyla odaya katıl', '/part — odadan ayrıl', '/who — üyeler', '/clear — bu ekrandaki mesajları temizle', 'Yönetici: /topic konu · /kurallar metin · /kick ad · /ban ad · /unban ad · /mute ad [dk] · /unmute ad · /slow sn · /duyuru aç|kapa', 'Kurucu: /op ad · /deop ad'];
  /** mIRC tarzı komutlar */
  function shKomut(oda, metin) {
    var p = metin.slice(1).split(' '), k = (p.shift() || '').toLowerCase(), arg = p.join(' ').trim(), ilk = p[0] || '', kalan = p.slice(1).join(' ').trim();
    if (k === 'me') { if (arg) shMesajGonder(oda, 'eylem', arg); }
    else if (k === 'msg' || k === 'ozel' || k === 'query') { if (ilk && kalan) shMesajGonder(oda, 'ozel', kalan, { hedef: ilk }); else shNot(oda, 'Kullanım: /msg ad mesaj'); }
    else if (k === 'nick') { if (!arg) return shNot(oda, 'Kullanım: /nick yeniAd'); var ben = shBen(); ben.ad = arg.slice(0, 24); uiKaydet(); if (!shWsGonder({ tur: 'nick', ad: ben.ad })) shNot(oda, 'Adın artık ' + ben.ad); }
    else if (k === 'join') { if (!shOdayaKatil(arg)) shNot(oda, 'Davet kodu tanınmadı'); }
    else if (k === 'part' || k === 'leave') shAyril(oda);
    else if (k === 'who' || k === 'names') { shWsGonder({ tur: 'kim', oda: oda }); var U = (ui.sohbet.odalar[oda] || {}).uyeler || {}; shNot(oda, 'Üyeler: ' + Object.keys(U).map(function (u) { var x = U[u]; return (x.rol === 'kurucu' ? '★' : x.rol === 'yonetici' ? '@' : '') + x.ad + (x.cevrimici === false ? ' (çevrimdışı)' : ''); }).join(', ')); }
    else if (k === 'clear') { shMesaj[oda] = []; shKaydet(); shSurum++; }
    else if (k === 'topic' || k === 'konu') shYonet(oda, 'konu', null, arg);
    else if (k === 'kurallar' || k === 'rules') shYonet(oda, 'kurallar', null, arg);
    else if (k === 'kick') shYonet(oda, 'at', ilk);
    else if (k === 'ban') shYonet(oda, 'yasakla', ilk);
    else if (k === 'unban') shYonet(oda, 'yasakKaldir', ilk);
    else if (k === 'mute') shYonet(oda, 'sustur', ilk, +kalan || 10);
    else if (k === 'unmute') shYonet(oda, 'susturKaldir', ilk);
    else if (k === 'op') shYonet(oda, 'yetkiVer', ilk);
    else if (k === 'deop') shYonet(oda, 'yetkiAl', ilk);
    else if (k === 'slow') shYonet(oda, 'yavas', null, +arg || 0);
    else if (k === 'duyuru' || k === 'mod') shYonet(oda, 'duyuru', null, !/^(kapa|off|0|hay)/i.test(arg));
    else if (k === 'help' || k === 'yardim') shNot(oda, 'Komutlar: ' + SH_YARDIM.join(' · '));
    else shNot(oda, 'Bilinmeyen komut: /' + k + ' (/help)');
    shSurum++; dIstek(true);
  }
  function shAyril(oda) { var S = ui.sohbet; shWsGonder({ tur: 'ayril', oda: oda }); delete S.odalar[oda]; delete shMesaj[oda]; shKaydet(); if (S.aktif === oda) S.aktif = null; uiKaydet(); dIstek(true); }
  function shUyeMenu(anchor, o, uid) {
    var ben = shBen(), x = (o.uyeler || {})[uid] || {}, benRol = shRol(o, ben.uid), onun = shRol(o, uid), yetkili = (benRol === 'kurucu' || benRol === 'yonetici') && uid !== ben.uid && !(onun === 'kurucu' || (onun === 'yonetici' && benRol !== 'kurucu'));
    popAc(anchor, function (e) {
      pBas(e, (x.ad || '?') + ' · ' + ({ kurucu: 'kurucu', yonetici: 'yönetici' }[onun] || 'üye'));
      if (uid !== ben.uid) pDug(e, { ad: 'Özel mesaj', im: false, fn: function () { var inp = document.querySelector('.lie-defter .sk-oda .mg'); if (inp) { inp.value = '/msg ' + x.ad + ' '; inp.focus(); } } });
      if (yetkili) {
        pDug(e, { ad: '10 dk sustur', im: false, fn: function () { shYonet(o.id, 'sustur', uid, 10); } });
        pDug(e, { ad: 'Susturmayı kaldır', im: false, fn: function () { shYonet(o.id, 'susturKaldir', uid); } });
        pDug(e, { ad: 'Odadan at', im: false, fn: function () { shYonet(o.id, 'at', uid); } });
        pDug(e, { ad: 'Yasakla', im: false, fn: function () { if (confirm(x.ad + ' bu odadan yasaklansın mı?')) shYonet(o.id, 'yasakla', uid); } });
        if (benRol === 'kurucu') pDug(e, { ad: onun === 'yonetici' ? 'Yöneticiliği al' : 'Yönetici yap', im: false, fn: function () { shYonet(o.id, onun === 'yonetici' ? 'yetkiAl' : 'yetkiVer', uid); } });
      }
    });
  }
  function shOdaMenu(anchor, o) {
    var ben = shBen(), r = shRol(o, ben.uid), yon = r === 'kurucu' || r === 'yonetici', d = o.durum || {};
    popAc(anchor, function (e) {
      pBas(e, o.ad);
      pDug(e, { ad: 'Davet kodunu kopyala', im: false, fn: function () { try { navigator.clipboard.writeText(shDavetKodu(o)); } catch (x) { /* */ } } });
      if (d.kurallar) pDug(e, { ad: 'Kuralları göster', im: false, fn: function () { o.kuralGordu = false; uiKaydet(); dIstek(true); } });
      if (yon) {
        pCiz(e); pBas(e, 'YÖNETİM');
        pDug(e, { ad: 'Konuyu değiştir', not: d.konu ? d.konu.slice(0, 24) : '', im: false, fn: function () { var v = prompt('Oda konusu', d.konu || ''); if (v !== null) shYonet(o.id, 'konu', null, v); } });
        pDug(e, { ad: 'Kuralları düzenle', im: false, fn: function () { var v = prompt('Oda kuralları (yeni katılanlar görür)', d.kurallar || ''); if (v !== null) shYonet(o.id, 'kurallar', null, v); } });
        pDug(e, { ad: 'Yavaş mod', not: d.yavas ? d.yavas + ' sn' : 'kapalı', im: false, fn: function () { var v = prompt('Üyeler kaç saniyede bir yazabilsin? (0 = kapalı)', String(d.yavas || 0)); if (v !== null) shYonet(o.id, 'yavas', null, +v || 0); } });
        pDug(e, { ad: d.duyuru ? 'Herkes yazabilsin' : 'Duyuru odası yap', not: 'yalnız yöneticiler yazar', im: false, fn: function () { shYonet(o.id, 'duyuru', null, !d.duyuru); } });
        if (r === 'kurucu') pDug(e, { ad: 'Davet kodunu yenile', not: 'eski kod çalışmaz', im: false, fn: function () { var yeni = shRastgele(16); o.davet = yeni; uiKaydet(); shYonet(o.id, 'davetYenile', null, yeni); } });
      }
      pCiz(e);
      pDug(e, { ad: 'Odadan ayrıl', im: false, fn: function () { if (confirm(o.ad + ' odasından ayrılınsın mı?')) shAyril(o.id); } });
    });
  }
  function shOdaAc(ad) { var o = { id: 'r_' + shRastgele(10), ad: String(ad).trim().slice(0, 40) || 'Oda', davet: shRastgele(16), sahip: shBen().uid, olus: simdi(), uyeler: {} }; o.uyeler[shBen().uid] = { ad: shBen().ad, renk: shBen().renk }; ui.sohbet.odalar[o.id] = o; ui.sohbet.aktif = o.id; uiKaydet(); shWsGonder({ tur: 'katil', oda: o.id, davet: o.davet, odaAd: o.ad, son: 0 }); shYay({ tur: 'katil', oda: o.id, uid: shBen().uid, ad: shBen().ad }); return o; }
  function shOdayaKatil(kod) {
    var d = shDavetCoz(kod); if (!d) return false;
    var S = ui.sohbet; if (!S.odalar[d.id]) S.odalar[d.id] = { id: d.id, ad: d.ad, davet: d.davet, sahip: '', olus: simdi(), uyeler: {} };
    S.aktif = d.id; uiKaydet(); shWsGonder({ tur: 'katil', oda: d.id, davet: d.davet, odaAd: d.ad, son: shSonT(d.id) }); shYay({ tur: 'katil', oda: d.id, uid: shBen().uid, ad: shBen().ad });
    shMesajGonder(d.id, 'sistem', shBen().ad + ' odaya katıldı'); return true;
  }
  /** işlemimi paylaş: açık pozisyon varsa ondan, yoksa seçili long/short çizimden */
  function shIslemPaylas(oda) {
    var P = pozAl(), c = seciliCizim ? cizimBul(seciliCizim) : null, is = null;
    if (P && P.giris > 0) is = { yon: P.yon, giris: P.giris, stop: P.stop > 0 ? P.stop : null, hedef: P.tp && P.tp[0] > 0 ? P.tp[0] : null };
    else if (c && (c.tip === 'uzun' || c.tip === 'kisa')) is = { yon: c.tip === 'uzun' ? 1 : -1, giris: c.a.p, stop: c.st, hedef: c.b.p };
    if (!is) return 'Paylaşılacak işlem yok: önce "Pozisyon" ile pozisyonunu gir ya da long/short aracıyla çiz.';
    is.sem = SEM.base; is.pazar = SEM.pazar; is.zd = tf;
    var r = is.stop && is.hedef ? Math.abs(is.hedef - is.giris) / Math.abs(is.giris - is.stop) : null;
    shMesajGonder(oda, 'islem', (is.yon > 0 ? 'LONG ' : 'SHORT ') + SEM.ad + ' · giriş ' + fmtPx(is.giris) + (is.stop ? ' · stop ' + fmtPx(is.stop) : '') + (is.hedef ? ' · hedef ' + fmtPx(is.hedef) : '') + (r ? ' · R/Ö ' + r.toFixed(2) : ''), { islem: is });
    return '';
  }
  function shIslemKapat(m) { shMesajGonder(m.oda, 'islemKapat', 'işlemini kapattı: ' + m.metin, { ref: m.id }); }
  function sohbetTik() { if (shBen() && (!shKanal || (ui.sohbet.sunucu && !shWs))) shBaglan(); }

  /* ---------- grafik: odada paylaşılan açık işlemler (bu sembolde) ---------- */
  function sohbetCiz(C) {
    var S = ui.sohbet; if (!S.grafik || !S.aktif || !S.odalar[S.aktif]) return;
    var l = (shMesaj[S.aktif] || []).filter(function (m) { return m.tip === 'islem' && m.islem && m.islem.sem === SEM.base && !m.kapandi && simdi() - m.t < 7 * 86400000; }).slice(-6);
    if (!l.length) return;
    var g = C.g, x0 = C.x(Math.floor(l[0].t / 1000) + tzOff);
    l.forEach(function (m, q) {
      var is = m.islem, rk = shRenk(m.uid), x = C.x(Math.floor(m.t / 1000) + tzOff); if (!sonlu(x)) x = 0; x = Math.max(0, Math.min(x, C.xr - 120));
      var cz = function (p, renk, dash, al) { var y = C.y(p); if (!sonlu(y)) return null; g.strokeStyle = rgba(renk, al); g.lineWidth = 1; g.setLineDash(dash); g.beginPath(); g.moveTo(x, y); g.lineTo(C.xr, y); g.stroke(); g.setLineDash([]); return y; };
      var yg = cz(is.giris, rk, [], 0.9); if (is.stop) cz(is.stop, T.bear, [4, 4], 0.7); if (is.hedef) cz(is.hedef, T.bull, [4, 4], 0.7);
      if (yg === null) return;
      var ad = (m.ad || '?') + ' · ' + (is.yon > 0 ? 'LONG' : 'SHORT') + ' ' + fmtPx(is.giris);
      g.beginPath(); g.arc(x + 9, yg, 7, 0, Math.PI * 2); g.fillStyle = rk; g.fill(); g.fillStyle = '#FFFFFF'; g.font = '600 8.5px ' + T.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((m.ad || '?').charAt(0).toUpperCase(), x + 9, yg + 0.5);
      etiket(g, x + 19, yg, ad, rk, 'left', 9, 0.85);
      C.ipu.push({ x: x + 9, y: yg, r: 9, renk: rk, metin: (m.ad || '?') + ' paylaştı · ' + new Date(m.t).toLocaleString('tr-TR').slice(0, 16) + String.fromCharCode(10) + m.metin });
    });
    void x0;
  }

  /* ---------- panel ---------- */
  function sohbetCizPanel(B) {
    var S = ui.sohbet, ben = shBen();
    if (!B.sk || !B.sk.isConnected) { B.ic.innerHTML = ''; B.sk = el('div', 'sk'); B.ic.appendChild(B.sk); B.skAn = ''; }
    var an = (ben ? ben.uid : '-') + '|' + (S.aktif || '') + '|' + (S.sekme || 'oda') + '|' + shDurum + '|' + Object.keys(S.odalar).length + '|' + S.arkadas.length + '|' + S.grafik + '|' + (S.ayar ? 1 : 0);
    if (B.skAn !== an) { B.skAn = an; sohbetIskelet(B); }
    sohbetGuncelle(B);
  }
  function shGir(e) { e.addEventListener('keydown', function (ev) { ev.stopPropagation(); }); return e; }
  function sohbetIskelet(B) {
    var S = ui.sohbet, ben = shBen(), k = B.sk; k.innerHTML = '';
    if (!ben) {
      k.innerHTML = '<div class="sk-kar"><b>Sohbet odaları</b><p>Trader grubunla oda aç, sohbet et, işlemlerini paylaş. Odadakilerin paylaştığı işlemler ortak grafikte görünür.</p><input class="ad" maxlength="24" placeholder="Kullanıcı adın"><button class="bas">Başla</button><p class="nt">Sana kalıcı bir kimlik (UID) ve arkadaşlarına vereceğin kısa bir kod verilir.</p></div>';
      var inp = shGir(k.querySelector('.ad')); k.querySelector('.bas').onclick = function () { if (inp.value.trim()) { shKimlikKur(inp.value); B.skAn = ''; dIstek(true); } };
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') k.querySelector('.bas').click(); });
      return;
    }
    var durumAd = { yerel: 'Yalnız bu tarayıcı', bagli: 'Sunucuya bağlı', baglaniyor: 'Bağlanıyor…', kopuk: 'Bağlantı koptu', hata: 'Sunucuya ulaşılamadı', kapali: 'Kapalı' }[shDurum] || shDurum;
    var ust = el('div', 'sk-ust', '<i class="av" style="background:' + ben.renk + '">' + kac(ben.ad.charAt(0).toUpperCase()) + '</i><div class="kim"><b>' + kac(ben.ad) + '</b><button class="kod" title="Kodu kopyala: arkadaşın seni bununla ekler">' + kac(ben.kod) + '</button></div><span class="dur ' + shDurum + '">' + kac(durumAd) + '</span><button class="ayr" title="Sunucu ayarı">' + svg(IK.ayar) + '</button>');
    k.appendChild(ust);
    ust.querySelector('.kod').onclick = function (ev) { try { navigator.clipboard.writeText(ben.kod); ev.target.textContent = 'Kopyalandı'; setTimeout(function () { ev.target.textContent = ben.kod; }, 1200); } catch (e) { /* */ } };
    ust.querySelector('.ayr').onclick = function () { S.ayar = !S.ayar; dIstek(true); };
    if (S.ayar) {
      var ay = el('div', 'sk-ayar', '<label>Sohbet sunucusu<input class="sv" placeholder="ws://127.0.0.1:8787 ya da wss://…"></label><div class="sat"><button class="kay">Kaydet ve bağlan</button><button class="yer">Yalnız bu tarayıcı</button></div><p class="nt">Sunucu: aggr/sunucu/sohbet-sunucu.mjs. Arkadaşlarınla internetten konuşmak için sunucunun herkese açık ve wss (TLS) olması gerekir. Bu temel sürümde hesap doğrulaması yok; davet kodunu bilen odaya girer.</p>');
      k.appendChild(ay); var sv = shGir(ay.querySelector('.sv')); sv.value = S.sunucu;
      ay.querySelector('.kay').onclick = function () { S.sunucu = sv.value.trim(); S.ayar = false; uiKaydet(); shBaglan(true); dIstek(true); };
      ay.querySelector('.yer').onclick = function () { S.sunucu = ''; S.ayar = false; uiKaydet(); shBaglan(true); dIstek(true); };
    }
    var sek = el('div', 'sk-sek', '<button data-s="oda">Odalar</button><button data-s="ark">Arkadaşlar</button>'); k.appendChild(sek);
    [].forEach.call(sek.children, function (b) { b.className = b.getAttribute('data-s') === (S.sekme || 'oda') ? 'secili' : ''; b.onclick = function () { S.sekme = b.getAttribute('data-s'); uiKaydet(); dIstek(true); }; });
    if ((S.sekme || 'oda') === 'ark') {
      var ak = el('div', 'sk-ark', '<div class="sat"><input class="kd" placeholder="Arkadaş kodu (LIE-XXXX-XXXX)"><button class="ekl">Ekle</button></div><div class="lst"></div>'); k.appendChild(ak);
      var kd = shGir(ak.querySelector('.kd'));
      ak.querySelector('.ekl').onclick = function () { var v = kd.value.trim().toUpperCase(); if (!/^LIE-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(v) || v === ben.kod || S.arkadas.some(function (x) { return x.kod === v; })) return; S.arkadas.push({ kod: v, ad: '', uid: '', eklendi: simdi() }); uiKaydet(); shWsGonder({ tur: 'bul', kod: v }); kd.value = ''; B.skAn = ''; dIstek(true); };
      return;
    }
    if (S.aktif && S.odalar[S.aktif]) {
      var o = S.odalar[S.aktif]; o.okunmamis = 0;
      var gec = Object.keys(S.odalar).length > 1 ? '<div class="cip">' + Object.keys(S.odalar).map(function (id) { var x = S.odalar[id]; return '<button data-oda="' + kac(id) + '" class="' + (id === o.id ? 'sec' : '') + '">' + kac(x.ad) + (x.okunmamis && id !== o.id ? '<em>' + x.okunmamis + '</em>' : '') + '</button>'; }).join('') + '</div>' : '';
      var od = el('div', 'sk-oda', gec + '<div class="ob"><button class="geri" title="Bütün odalar">' + svg(IKON.geri) + '</button><div class="obt"><b>' + kac(o.ad) + '</b><span class="kn"></span></div><button class="uyb"></button><button class="men" title="Oda menüsü">' + svg('<circle cx="3.5" cy="8" r=".9"/><circle cx="8" cy="8" r=".9"/><circle cx="12.5" cy="8" r=".9"/>') + '</button></div><div class="sbt"></div><div class="krl"></div><div class="ms"></div><div class="yz"><button class="gr ' + (S.grafik ? 'secili' : '') + '" title="Odada paylaşılan işlemleri grafikte göster">Grafikte</button><button class="ip">İşlemimi paylaş</button></div><div class="gir"><input class="mg" maxlength="1000" placeholder="Mesaj yaz…"><button class="gn">Gönder</button></div>');
      k.appendChild(od);
      od.querySelector('.geri').onclick = function () { S.aktif = null; uiKaydet(); dIstek(true); };
      od.querySelector('.men').onclick = function (ev) { shOdaMenu(ev.currentTarget, o); };
      od.querySelector('.uyb').onclick = function (ev) { var U = o.uyeler || {}; popAc(ev.currentTarget, function (e) { pBas(e, 'ÜYELER · ' + Object.keys(U).length); Object.keys(U).sort(function (a, b) { var R = { kurucu: 0, yonetici: 1, uye: 2 }; return (R[U[a].rol] || 2) - (R[U[b].rol] || 2) || String(U[a].ad).localeCompare(U[b].ad); }).forEach(function (uid) { var x = U[uid]; pDug(e, { ad: x.ad, not: ({ kurucu: 'kurucu', yonetici: 'yönetici' }[x.rol] || '') + (x.cevrimici === false ? ' · çevrimdışı' : ''), im: false, on: '<i class="nokta' + (x.cevrimici === false ? '' : ' ok') + '"></i>', acikKal: true, fn: function () { popKapat(); setTimeout(function () { shUyeMenu(od.querySelector('.uyb'), o, uid); }, 0); } }); }); pNot(e, 'Bir üyeye tıkla: özel mesaj, yönetim'); }); };
      var cip = od.querySelector('.cip'); if (cip) cip.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-oda]'); if (!b) return; S.aktif = b.getAttribute('data-oda'); uiKaydet(); dIstek(true); });
      od.querySelector('.krl').addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('.tm')) { o.kuralGordu = true; uiKaydet(); B.skMs = ''; dIstek(true); } });
      od.querySelector('.gr').onclick = function () { S.grafik = !S.grafik; uiKaydet(); istek(true); dIstek(true); };
      od.querySelector('.ip').onclick = function () { var h = shIslemPaylas(o.id); if (h) anlat('shp' + simdi(), h, T.amber, 1, 0); };
      var mg = shGir(od.querySelector('.mg')), gn = od.querySelector('.gn');
      gn.onclick = function () { var v = mg.value.trim(); if (!v) return; if (v.charAt(0) === '/') shKomut(o.id, v); else shMesajGonder(o.id, 'metin', v); mg.value = ''; };
      mg.placeholder = 'Mesaj yaz… (komutlar: /help)';
      mg.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') gn.click(); });
      od.querySelector('.ms').addEventListener('click', function (ev) { var ya = ev.target.closest && ev.target.closest('[data-yon]'); if (ya) { shYonet(o.id, ya.getAttribute('data-yon'), null, ya.getAttribute('data-id')); return; } var ad2 = ev.target.closest && ev.target.closest('[data-uid]'); if (ad2 && ad2.getAttribute('data-uid')) { shUyeMenu(ad2, o, ad2.getAttribute('data-uid')); return; } var b = ev.target.closest && ev.target.closest('.kp'); if (!b) return; var m = (shMesaj[o.id] || []).filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (m) shIslemKapat(m); });
      B.skMs = ''; return;
    }
    var ol = el('div', 'sk-odalar', '<div class="lst"></div><div class="sat"><input class="ya" maxlength="40" placeholder="Yeni oda adı"><button class="ac">Oda aç</button></div><div class="sat"><input class="dk" placeholder="Davet koduyla katıl (LIE-ODA:…)"><button class="kt">Katıl</button></div>');
    k.appendChild(ol);
    var ya = shGir(ol.querySelector('.ya')), dk = shGir(ol.querySelector('.dk'));
    ol.querySelector('.ac').onclick = function () { if (!ya.value.trim()) return; shOdaAc(ya.value); dIstek(true); };
    ol.querySelector('.kt').onclick = function () { if (!shOdayaKatil(dk.value)) { dk.value = ''; dk.placeholder = 'Kod tanınmadı'; return; } dIstek(true); };
    ol.querySelector('.lst').addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-oda]'); if (!b) return; S.aktif = b.getAttribute('data-oda'); uiKaydet(); dIstek(true); });
    B.skOl = '';
  }
  function sohbetGuncelle(B) {
    var S = ui.sohbet, k = B.sk, ben = shBen(); if (!ben) return;
    if ((S.sekme || 'oda') === 'ark') {
      var la = k.querySelector('.sk-ark .lst'); if (!la) return;
      var ha = S.arkadas.length ? S.arkadas.map(function (a) { return '<div class="ar"><i class="av" style="background:' + (a.uid ? shRenk(a.uid) : 'var(--l-s)') + '">' + kac((a.ad || '?').charAt(0).toUpperCase()) + '</i><div><b>' + kac(a.ad || 'Henüz görülmedi') + '</b><em>' + kac(a.kod) + '</em></div></div>'; }).join('') : '<p class="nt">Arkadaşının kodunu ekle. Odaya davet etmek için oda içindeki "Davet kodu"nu ona gönder.</p>';
      if (la.__h !== ha) { la.__h = ha; la.innerHTML = ha; }
      return;
    }
    if (S.aktif && S.odalar[S.aktif]) {
      var o = S.odalar[S.aktif], ms = k.querySelector('.ms'), uy = k.querySelector('.ob .uy'); if (!ms) return;
      var uyeler = Object.keys(o.uyeler || {}), d = o.durum || {}, cv = uyeler.filter(function (u) { return o.uyeler[u].cevrimici !== false; }).length, uyb = k.querySelector('.sk-oda .uyb'), kn = k.querySelector('.sk-oda .kn'), sbt = k.querySelector('.sk-oda .sbt'), krl = k.querySelector('.sk-oda .krl'), benRol = shRol(o, ben.uid), yon = benRol === 'kurucu' || benRol === 'yonetici';
      if (uyb) { var ut = uyeler.length + ' üye' + (cv && cv < uyeler.length ? ' · ' + cv + ' çevrimiçi' : ''); if (uyb.textContent !== ut) uyb.textContent = ut; }
      if (kn) { var kt = (d.konu || '') + (d.duyuru ? ' · duyuru odası' : '') + (d.yavas ? ' · yavaş mod ' + d.yavas + ' sn' : ''); if (kn.textContent !== kt) kn.textContent = kt; }
      var sm = d.sabit && (shMesaj[o.id] || []).filter(function (x) { return x.id === d.sabit; })[0], sh2 = sm ? '<div class="sb">' + svg('<path d="M6 2.5h4l-.6 4 2.1 2.2H4.5l2.1-2.2zM8 8.7v4.8"/>') + '<span><b>' + kac(sm.ad) + ':</b> ' + kac(sm.metin) + '</span>' + (yon ? '<button data-yon="sabitKaldir" data-id="">×</button>' : '') + '</div>' : ''; if (sbt && sbt.__h !== sh2) { sbt.__h = sh2; sbt.innerHTML = sh2; }
      var kh = d.kurallar && !o.kuralGordu ? '<div class="kr"><b>Oda kuralları</b><p>' + kac(d.kurallar).replace(/\n/g, '<br>') + '</p><button class="tm">Okudum</button></div>' : ''; if (krl && krl.__h !== kh) { krl.__h = kh; krl.innerHTML = kh; }
      var l = shMesaj[o.id] || [], an = shSurum + ':' + l.length + ':' + yon;
      if (B.skMs === an) return; B.skMs = an;
      var asagida = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 40;
      ms.innerHTML = l.length ? l.slice(-150).map(function (m) {
        var benim = m.uid === ben.uid, rk = shRenk(m.uid), zaman = new Date(m.t).toLocaleTimeString('tr-TR').slice(0, 5);
        if (m.tip === 'sistem' || m.tip === 'islemKapat') return '<div class="mm sis">' + kac((m.tip === 'islemKapat' ? (m.ad || '?') + ' ' : '') + m.metin) + ' · ' + zaman + '</div>';
        if (m.tip === 'not') return '<div class="mm sis not">' + kac(m.metin) + '</div>';
        if (m.tip === 'eylem') return '<div class="mm sis ey" style="color:' + rk + '">* ' + kac(m.ad || '?') + ' ' + kac(m.metin) + ' · ' + zaman + '</div>';
        var yd = yon && m.uid && m.tip !== 'ozel' ? '<span class="yd"><button data-yon="sabitle" data-id="' + kac(m.id) + '">Sabitle</button><button data-yon="sil" data-id="' + kac(m.id) + '">Sil</button></span>' : '';
        if (m.tip === 'ozel') return '<div class="mm oz' + (benim ? ' ben' : '') + '"><div class="mb">' + svg('<rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/>') + '<b>' + kac(m.ad || '?') + ' → ' + kac(m.hedefAd || m.hedef || '?') + '</b><span>özel · ' + zaman + '</span></div><p>' + kac(m.metin) + '</p></div>';
        var rl = shRol(o, m.uid), rozet = rl === 'kurucu' ? '<u>kurucu</u>' : rl === 'yonetici' ? '<u>yönetici</u>' : '';
        return '<div class="mm' + (benim ? ' ben' : '') + (m.tip === 'islem' ? ' is' + (m.islem && m.islem.yon > 0 ? ' al' : ' sat') : '') + (m.id === d.sabit ? ' sabit' : '') + '">' + yd + '<div class="mb"><i style="background:' + rk + '"></i><b data-uid="' + kac(m.uid) + '" style="color:' + rk + '">' + kac(m.ad || '?') + '</b>' + rozet + '<span>' + zaman + '</span></div><p>' + kac(m.metin) + '</p>' + (m.tip === 'islem' && benim && !m.kapandi ? '<button class="kp" data-id="' + kac(m.id) + '">İşlemi kapattım</button>' : '') + (m.kapandi ? '<em>kapandı</em>' : '') + '</div>';
      }).join('') : '<p class="nt">Henüz mesaj yok. Davet kodunu kopyalayıp arkadaşlarına gönder.</p>';
      if (asagida) ms.scrollTop = ms.scrollHeight;
      return;
    }
    var lst = k.querySelector('.sk-odalar .lst'); if (!lst) return;
    var ids = Object.keys(S.odalar), h = ids.length ? ids.map(function (id) { var o = S.odalar[id], l = shMesaj[id] || [], son = l[l.length - 1]; return '<button class="od" data-oda="' + kac(id) + '"><b>' + kac(o.ad) + (o.okunmamis ? '<em>' + o.okunmamis + '</em>' : '') + '</b>' + (o.durum && o.durum.konu ? '<span class="kn">' + kac(o.durum.konu) + '</span>' : '') + '<span>' + (son ? kac((son.ad || '') + ': ' + son.metin).slice(0, 80) : 'boş oda') + '</span></button>'; }).join('') : '<p class="nt">Henüz oda yok. Bir oda aç ya da arkadaşının gönderdiği davet koduyla katıl.</p>';
    if (lst.__h !== h) { lst.__h = h; lst.innerHTML = h; }
  }
