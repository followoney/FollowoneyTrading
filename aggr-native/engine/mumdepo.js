  /* =========================== MUM DEPOSU: bütün mum geçmişinin tek kapısı =========================== */
  // Grafik, göstergeler, oynatma ve ön yükleme mumlarını yalnız buradan ister. Depo bir aralığı borsanın herkese açık
  // kaynağından indirir ve deliklerini denetler: eksik mum bir kez daha istenir; borsada o aralıkta gerçekten işlem yoksa
  // önceki kapanışla düz mum konur ve "dolgu" diye işaretlenir (hacim 0). Kapanmış mumlar bellekte ve tarayıcının
  // IndexedDB'sinde ('lie-mum') bloklar hâlinde saklanır; aynı aralık ikinci kez istenince ağa çıkılmaz, yalnız eksik
  // parçalar indirilir. Depo sayfaya ve aggr'a bağlı değildir: ileride bağımsız web ya da mobil sürüm aynı depoyu kullanır.
  // Ağ istekleri tek sıradan geçer: önce ekrandaki grafik (0), sonra göstergeler ve oynatma (1), en son ön yükleme (2).
  var MD_BLOK = 1000, MD_ENB_BELLEK = 600000, MD_ENB_DB = 1500;
  var md = { bel: new Map(), ucus: {}, dbAc: null, kirli: new Set(), yazZ: 0, yazSay: 0, onGor: {}, onSira: 0,
    say: { indirme: 0, istek: 0, onbellek: 0, delik: 0, yama: 0, dolgu: 0, aggrYama: 0, hata: 0 } };

  /* ---------- ağ sırası: aynı sunucuya en çok 4 eşzamanlı istek, öncelik sırasıyla ---------- */
  var agKuyruk = [], agAktif = {}, agNo = 0, AG_ESZ = 4;
  function agHost(u) { var m = /^https?:\/\/([^\/]+)/.exec(String(u || '')); return m ? m[1] : ''; }
  function agMesgul() { for (var h in agAktif) if (agAktif[h] > 0) return true; return false; }
  function agSira(host, oncelik, is) {
    return new Promise(function (ok, red) { agKuyruk.push({ h: host, o: oncelik || 0, n: ++agNo, is: is, ok: ok, red: red }); agIsle(); });
  }
  function agIsle() {
    if (agKuyruk.length > 1) agKuyruk.sort(function (a, b) { return a.o - b.o || a.n - b.n; });
    for (var i = 0; i < agKuyruk.length; i++) {
      var x = agKuyruk[i];
      if (x.o >= 2 && agMesgul()) break; // ön yükleme yalnız ağ boştayken, tek tek
      if ((agAktif[x.h] || 0) >= AG_ESZ) continue;
      agKuyruk.splice(i--, 1); agAktif[x.h] = (agAktif[x.h] || 0) + 1; md.say.istek++;
      (function (x) {
        var bit = function () { agAktif[x.h]--; agIsle(); }, p;
        try { p = Promise.resolve(x.is()); } catch (e) { p = Promise.reject(e); }
        p.then(function (v) { bit(); x.ok(v); }, function (e) { bit(); x.red(e); });
      })(x);
    }
  }

  /* ---------- bloklar ve kapsam ---------- */
  // Blok: aynı piyasa + dilimin hizalı 1000 mumluk dilimi. kap: blok içinde DOĞRULANMIŞ (indirilmiş, delikleri denetlenmiş)
  // aralıklar [x, y). Kapsanan aralıkta mumu olmayan yer, borsanın o piyasayı henüz listelemediği zamandır.
  function mdOnbellekli(sn) { return sn >= 60 && (86400 % sn === 0 || sn % 86400 === 0); }
  function mdNo(sn, t) { return Math.floor(t / (sn * MD_BLOK)); }
  function mdGiris(pazar, sn) {
    var an = pazar + '|' + sn, E = md.bel.get(an);
    if (!E) { E = { an: an, pazar: pazar, sn: sn, blok: new Map(), kul: 0, sayi: 0 }; md.bel.set(an, E); }
    E.kul = simdi(); return E;
  }
  function mdBlok(E, no) {
    var B = E.blok.get(no);
    if (!B) { B = { E: E, no: no, a: no * E.sn * MD_BLOK, b: (no + 1) * E.sn * MD_BLOK, l: [], kap: [], db: false }; E.blok.set(no, B); }
    return B;
  }
  function mdKapEkle(k, x, y) {
    if (!(y > x)) return k;
    var l = k.concat([[x, y]]).sort(function (p, q) { return p[0] - q[0]; }), o = [l[0].slice()];
    for (var i = 1; i < l.length; i++) { var s = o[o.length - 1]; if (l[i][0] <= s[1]) { if (l[i][1] > s[1]) s[1] = l[i][1]; } else o.push(l[i].slice()); }
    return o;
  }
  function mdAralikEkle(o, x, y) { var s = o[o.length - 1]; if (s && s[1] >= x) { if (y > s[1]) s[1] = y; } else o.push([x, y]); }
  function mdKapsar(B, x, y) { if (!(y > x)) return true; if (!B) return false; for (var i = 0; i < B.kap.length; i++) if (B.kap[i][0] <= x && B.kap[i][1] >= y) return true; return false; }
  /** [a, b) içinde kapsanmayan aralıklar */
  function mdBosluk(B, a, b) {
    var o = [], x = a;
    (B ? B.kap : []).forEach(function (k) { if (k[1] <= x || k[0] >= b) return; if (k[0] > x) o.push([x, k[0]]); if (k[1] > x) x = k[1]; });
    if (x < b) o.push([x, b]);
    return o;
  }
  /** indirilecek parçalar: istenen aralığa dokunan her bloğun kapsanmayan BÜTÜN boşluğu (aynı anda gelen iki istek aynı
   *  parçayı ister, ikincisi birincinin indirmesini bekler; kaydırınca komşu mumlar hazırdır) */
  function mdParcalar(E, bas, ust, H) {
    var sn = E.sn, o = [];
    for (var n = mdNo(sn, bas), n1 = mdNo(sn, ust - 1); n <= n1; n++) {
      var B = E.blok.get(n), a = n * sn * MD_BLOK, b = Math.min((n + 1) * sn * MD_BLOK, H), ia = Math.max(bas, a), ib = Math.min(ust, b);
      if (mdKapsar(B, ia, ib)) continue;
      mdBosluk(B, a, b).forEach(function (k) { if (k[1] > ia && k[0] < ib) o.push(k); });
    }
    return o;
  }
  function mdTopla(E, bas, ust) {
    var sn = E.sn, l = [];
    for (var n = mdNo(sn, bas), n1 = mdNo(sn, ust - 1); n <= n1; n++) {
      var B = E.blok.get(n); if (!B) continue;
      for (var i = 0; i < B.l.length; i++) { var m = B.l[i]; if (m.t >= bas && m.t < ust) l.push(m); }
    }
    return l;
  }
  /** t anındaki mum (kapsanıyorsa); kapsanıyor ama mum yoksa null, kapsanmıyorsa undefined */
  function mdMum(E, t) {
    var B = E.blok.get(mdNo(E.sn, t));
    if (!mdKapsar(B, t, t + 1)) return undefined;
    var lo = 0, hi = B.l.length; while (lo < hi) { var m = (lo + hi) >> 1; if (B.l[m].t < t) lo = m + 1; else hi = m; }
    return B.l[lo] && B.l[lo].t === t ? B.l[lo] : null;
  }
  function mdIlkT(E) { var t = Infinity; E.blok.forEach(function (B) { if (B.l.length && B.l[0].t < t) t = B.l[0].t; }); return t; }
  function mdTekil(l, x, y) {
    var h = new Map(); l.forEach(function (m) { if (m && m.t >= x && m.t < y && m.h > 0 && m.l > 0) h.set(m.t, m); });
    return Array.from(h.values()).sort(function (p, q) { return p.t - q.t; });
  }
  function mdYaz(E, l, x, y) {
    if (!(y > x)) return;
    var sn = E.sn, g = new Map();
    l.forEach(function (m) { var n = mdNo(sn, m.t), a = g.get(n); if (!a) g.set(n, a = []); a.push(m); });
    for (var n = mdNo(sn, x), n1 = mdNo(sn, y - 1); n <= n1; n++) {
      var B = mdBlok(E, n), yeni = g.get(n);
      if (yeni && yeni.length) { var h = new Map(); B.l.forEach(function (m) { h.set(m.t, m); }); yeni.forEach(function (m) { h.set(m.t, m); }); B.l = Array.from(h.values()).sort(function (p, q) { return p.t - q.t; }); }
      B.kap = mdKapEkle(B.kap, Math.max(x, B.a), Math.min(y, B.b));
      md.kirli.add(B);
    }
    var s = 0; E.blok.forEach(function (B) { s += B.l.length; }); E.sayi = s;
    mdKaydetPlanla(); mdBuda();
  }

  /* ---------- indirme, delik denetimi, dolgu ---------- */
  function mdDolgu(onceki, t) { var d = { t: t, o: onceki.c, h: onceki.c, l: onceki.c, c: onceki.c, v: 0, d: 1 }; if (onceki.tb !== undefined) d.tb = 0; md.say.dolgu++; return d; }
  /** gelen mumların arasındaki eksik yerler (önceki mum depoda varsa baştaki boşluk da) */
  function mdDelikler(E, l, x) {
    var sn = E.sn, o = [], on = mdMum(E, zdTaban(sn, x - 1)), bek = on ? x : null;
    for (var i = 0; i < l.length; i++) { if (bek !== null && l[i].t > bek) o.push([bek, l[i].t]); bek = zdSonraki(sn, l[i].t); }
    return o;
  }
  function mdIndir(E, x, y, oncelik, deneme) {
    var sn = E.sn, an = E.an + '|' + x + '|' + y;
    if (md.ucus[an]) return md.ucus[an];
    var sayfa = function (a, b) { return Math.ceil((b - a) / sn / 300) + 2; };
    var p = mumlar(E.pazar, sn, x, y, sayfa(x, y), deneme === undefined ? 3 : deneme, oncelik).then(function (l) {
      l = mdTekil(l, x, y);
      var del = mdDelikler(E, l, x);
      if (!del.length) return l;
      md.say.delik += del.length;
      return Promise.all(del.slice(0, 8).map(function (d) { return mumlar(E.pazar, sn, d[0], d[1], sayfa(d[0], d[1]), Math.min(1, deneme === undefined ? 1 : deneme), oncelik).then(null, function () { return []; }); }))
        .then(function (ek) { var n0 = l.length; l = mdTekil(l.concat([].concat.apply([], ek)), x, y); md.say.yama += l.length - n0; return l; });
    }).then(function (l) {
      var o = [], on = mdMum(E, zdTaban(sn, x - 1)), kapBas = on || (l.length && l[0].t === x) ? x : l.length ? l[0].t : x, kapSon;
      var bek = on ? x : null, onceki = on;
      for (var i = 0; i < l.length; i++) {
        for (var g = 0; onceki && bek !== null && bek < l[i].t && g < 20000; g++) { o.push(mdDolgu(onceki, bek)); bek = zdSonraki(sn, bek); }
        o.push(l[i]); onceki = l[i]; bek = zdSonraki(sn, l[i].t);
      }
      if (!l.length) kapSon = mdIlkT(E) >= y ? y : x; // listelenmeden önceki zaman: boş ama doğrulanmış
      else {
        kapSon = zdSonraki(sn, l[l.length - 1].t);
        var sonra = y < Infinity ? mdMum(E, y) : undefined; // sondaki boşluk: ardından depoda mum varsa iç deliktir, doldurulur
        if (sonra && kapSon < y) { for (var g2 = 0; kapSon < y && g2 < 20000; g2++) { o.push(mdDolgu(onceki, kapSon)); kapSon = zdSonraki(sn, kapSon); } }
      }
      mdYaz(E, o, kapBas, kapSon);
      md.say.indirme++;
      return o;
    }, function (e) { md.say.hata++; md.hata = String(e && e.message || e); throw e; });
    md.ucus[an] = p;
    var sil = function () { delete md.ucus[an]; }; p.then(sil, sil);
    return p;
  }
  /** [bas, son) aralığının "sn" saniyelik mumları, deliksiz. Kapanmamış son mum depoya girmez, her istekte tazelenir. */
  function mdAl(pazar, sn, bas, son, o) {
    o = o || {}; var on = o.oncelik || 0;
    if (!mdOnbellekli(sn)) return mumlar(pazar, sn, bas, son, o.sayfa || 60, o.deneme, on);
    var E = mdGiris(pazar, sn), H = zdTaban(sn, simdi() / 1000);
    bas = zdTaban(sn, bas);
    var ust = Math.min(son, H);
    var is = ust > bas ? mdDbYukle(E, mdNo(sn, bas), mdNo(sn, ust - 1)).then(function () {
      return Promise.all(mdParcalar(E, bas, ust, H).map(function (r) { return mdIndir(E, r[0], r[1], on, o.deneme); }));
    }) : Promise.resolve();
    return is.then(function () {
      var l = mdTopla(E, bas, ust);
      if (son <= H) return l;
      return mumlar(pazar, sn, H, son, 2, 1, on).then(function (k) { return l.concat(k.filter(function (x) { return x.t >= H && x.t < son; })); }, function () { return l; });
    });
  }

  /* ---------- tarayıcıda saklama (IndexedDB 'lie-mum' / 'blok') ---------- */
  function mdDbAc() {
    if (md.dbAc) return md.dbAc;
    md.dbAc = new Promise(function (ok) {
      var idb = typeof indexedDB !== 'undefined' ? indexedDB : null; if (!idb || typeof IDBKeyRange === 'undefined') { ok(null); return; }
      var q; try { q = idb.open('lie-mum', 1); } catch (e) { ok(null); return; }
      q.onupgradeneeded = function () { var db = q.result; if (!db.objectStoreNames.contains('blok')) db.createObjectStore('blok').createIndex('kul', 'kul'); };
      q.onsuccess = function () { ok(q.result); };
      q.onerror = function () { ok(null); }; q.onblocked = function () { ok(null); };
    });
    return md.dbAc;
  }
  function mdPaket(B) {
    var n = B.l.length, a = new Float64Array(n * 7), d = [];
    for (var i = 0; i < n; i++) { var m = B.l[i], k = i * 7; a[k] = m.t; a[k + 1] = m.o; a[k + 2] = m.h; a[k + 3] = m.l; a[k + 4] = m.c; a[k + 5] = m.v || 0; a[k + 6] = m.tb === undefined ? NaN : m.tb; if (m.d) d.push(i); }
    return { an: B.E.an, no: B.no, sn: B.E.sn, l: a, d: d, kap: B.kap, kul: Date.now() };
  }
  function mdAcPaket(r) {
    var a = r.l, l = [];
    for (var k = 0; k + 6 < a.length; k += 7) { var m = { t: a[k], o: a[k + 1], h: a[k + 2], l: a[k + 3], c: a[k + 4], v: a[k + 5] }; if (a[k + 6] === a[k + 6]) m.tb = a[k + 6]; l.push(m); }
    (r.d || []).forEach(function (i) { if (l[i]) l[i].d = 1; });
    return l;
  }
  function mdDbYukle(E, n0, n1) {
    var gerek = false;
    for (var n = n0; n <= n1; n++) { var B0 = E.blok.get(n); if (!B0 || !B0.db) { gerek = true; break; } }
    if (!gerek) return Promise.resolve();
    var isaretle = function () { for (var n = n0; n <= n1; n++) mdBlok(E, n).db = true; };
    return mdDbAc().then(function (db) {
      if (!db) { isaretle(); return; }
      return new Promise(function (ok) {
        var q; try { q = db.transaction('blok').objectStore('blok').getAll(IDBKeyRange.bound([E.an, n0], [E.an, n1])); } catch (e) { isaretle(); ok(); return; }
        q.onsuccess = function () {
          (q.result || []).forEach(function (r) {
            var B = mdBlok(E, r.no); if (B.db) return;
            var eski = mdAcPaket(r), h = new Map();
            eski.forEach(function (m) { h.set(m.t, m); }); B.l.forEach(function (m) { h.set(m.t, m); }); // bu oturumda indirilen önde
            B.l = Array.from(h.values()).sort(function (p, q2) { return p.t - q2.t; });
            (r.kap || []).forEach(function (k) { B.kap = mdKapEkle(B.kap, k[0], k[1]); });
            md.say.onbellek += eski.length;
          });
          var s = 0; E.blok.forEach(function (B) { s += B.l.length; }); E.sayi = s;
          isaretle(); ok();
        };
        q.onerror = function () { isaretle(); ok(); };
      });
    });
  }
  function mdKaydetPlanla() { if (!md.yazZ) md.yazZ = setTimeout(mdKaydet, 1500); }
  function mdKaydet() {
    md.yazZ = 0; if (!md.kirli.size) return;
    var L = Array.from(md.kirli); md.kirli.clear();
    mdDbAc().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction('blok', 'readwrite'), s = tx.objectStore('blok');
        L.forEach(function (B) { if (B.kap.length) s.put(mdPaket(B), [B.E.an, B.no]); });
        tx.oncomplete = function () { md.yazSay += L.length; if (md.yazSay >= 150) { md.yazSay = 0; mdDbBuda(db); } };
      } catch (e) { /* depo dolu ya da kapalı: bellek yeter */ }
    });
  }
  /** en eski yazılan blokları siler (tarayıcı deposu ~85 MB'ı geçmesin) */
  function mdDbBuda(db) {
    try {
      var s = db.transaction('blok', 'readwrite').objectStore('blok'), q = s.count();
      q.onsuccess = function () {
        var fazla = q.result - Math.floor(MD_ENB_DB * 0.8); if (q.result <= MD_ENB_DB) return;
        var c = s.index('kul').openCursor(); c.onsuccess = function () { var k = c.result; if (!k || fazla-- <= 0) return; k.delete(); k.continue(); };
      };
    } catch (e) { /* */ }
  }
  /** bellek sınırı: en uzun süre kullanılmayan piyasalar bellekten çıkar (tarayıcı deposunda kalır) */
  function mdBuda() {
    var top = 0; md.bel.forEach(function (E) { top += E.sayi; }); if (top <= MD_ENB_BELLEK) return;
    var L = Array.from(md.bel.values()).sort(function (a, b) { return a.kul - b.kul; });
    for (var i = 0; i < L.length - 2 && top > MD_ENB_BELLEK * 0.8; i++) {
      var kirli = false; L[i].blok.forEach(function (B) { if (md.kirli.has(B)) kirli = true; }); if (kirli) continue;
      top -= L[i].sayi; md.bel.delete(L[i].an);
    }
  }

  /* ---------- ön yükleme: takip listesindeki sembollerin geçmişi ağ boştayken hazırlanır ---------- */
  function mdOnYukle() {
    if (!calisiyor || semDegisiyor || rp.on) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (agKuyruk.length || agMesgul()) return;
    var sn = ch && +ch.timeframe > 0 ? +ch.timeframe : tf, L = tkSemboller();
    if (!mdOnbellekli(sn) || !L.length) return;
    for (var k = 0; k < L.length; k++) {
      var b = L[(md.onSira + k) % L.length], o = semHedef(b); if (!o || o.pazar === SEM.pazar) continue;
      var an = o.pazar + '|' + sn; if (md.onGor[an] && simdi() - md.onGor[an] < 600000) continue;
      md.onGor[an] = simdi(); md.onSira = (md.onSira + k + 1) % L.length;
      var H = zdTaban(sn, simdi() / 1000);
      mdAl(o.pazar, sn, H - DERIN_ILK * sn, H, { oncelik: 2 }).catch(function () { /* ön yükleme: sessiz */ });
      return;
    }
  }
  function mdOzet() {
    var mum = 0, piyasa = 0; md.bel.forEach(function (E) { mum += E.sayi; piyasa++; });
    return { mum: mum, piyasa: piyasa, indirme: md.say.indirme, istek: md.say.istek, onbellek: md.say.onbellek, delik: md.say.delik, yama: md.say.yama, dolgu: md.say.dolgu, aggrYama: md.say.aggrYama, hata: md.say.hata, sonHata: md.hata || '', kuyruk: agKuyruk.length };
  }
