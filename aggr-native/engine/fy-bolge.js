  /* =========================== FOLLOWONEY — BÖLGELER (OB · FVG · talep / arz) =========================== */
  // Bölge YERİ yapıdan gelir (kırılımı doğuran kök mum, fiyat boşluğu, üst dilim bölgeleri; çakışanlar birleşir).
  // Bölgenin SAĞLIĞI canlı defterden gelir: içinde bekleyen alıcı / satıcı normalin kaç katı, içinde duvar var mı.
  //   Ölçü: bölgede bekleyen emir ÷ karşı tarafta AYNI uzaklıkta bekleyen emir. (Fiyata yakın defter hep kalındır; bu ölçü uzaklıktan
  //   etkilenmez.) dolu: ≥ 1,5 kat, ya da ≥ 0,8 kat ve emrin en az dörtte biri tek duvarda → parlak kenar · boş: < 0,65 → kesik, taralı · arası normal
  // Geçmiş defter verisi olmadığından "dolu blok tutar" iddiası SINANMADI; bu yüzden canlı dokunuşların karnesi tutulur (ui.bolgeKarne).
  var fyDef = {}, fyDefT = 0, fyIz = {}, FY_DOLU = 1.5, FY_BOS = 0.65, fyPr = null;
  // BÖLGE DOKUNUŞ KAYDI (ileriye dönük sınav): her girişte defterin fotoğrafı (bölgedeki bekleyen emir, karşı tarafla oranı, en büyük
  // duvar, bölgenin ARKASINDAKİ emir = stopun duracağı alan) ve sonucu (tuttu / kırıldı, en iyi ve en kötü gidiş, süre) tarayıcıda saklanır.
  // Soru: girişte bekleyen emir çoksa bölge daha sık mı tutuyor, arkasında blok olan stop daha mı az patlıyor? (IndexedDB 'lie-bolge')
  var bkDb = null, bkAcilis = null, bkSay = 0, bkTut = 0;
  function bkAc() {
    if (bkDb) return Promise.resolve(bkDb); if (bkAcilis) return bkAcilis;
    bkAcilis = new Promise(function (ok) { try { var q = W.indexedDB.open('lie-bolge', 1); q.onupgradeneeded = function () { if (!q.result.objectStoreNames.contains('dokunus')) q.result.createObjectStore('dokunus', { autoIncrement: true }); }; q.onsuccess = function () { bkDb = q.result; var c = bkDb.transaction('dokunus').objectStore('dokunus').count(); c.onsuccess = function () { bkSay = c.result; }; ok(bkDb); }; q.onerror = function () { ok(null); }; } catch (e) { ok(null); } });
    return bkAcilis;
  }
  function bolgeKaydet(r) { bkSay++; if (r.sonuc > 0) bkTut++; bkAc().then(function (db) { if (!db) return; try { db.transaction('dokunus', 'readwrite').objectStore('dokunus').add(r); } catch (e) { /* */ } }); }
  function bolgeDisaAktar() { bkAc().then(function (db) { if (!db) return; var q = db.transaction('dokunus').objectStore('dokunus').getAll(); q.onsuccess = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ kaynak: 'Followoney bölge dokunuşları', kayit: q.result })], { type: 'application/json' })); a.download = 'followoney-bolge-dokunuslari.json'; a.click(); }; }); }
  /** bölge girişinde defter fotoğrafı: içerideki ve bölgenin ARKASINDAKİ (aynı genişlikte, stop alanı) bekleyen emir */
  function bolgeFoto(z, p, atr, D) {
    var d = z.d || {}, pr = fyPr, H = z.ust - z.alt, arka = 0, onu = 0, y = z.yon > 0;
    if (pr) { var dz = y ? pr.bid : pr.ask, a0 = y ? z.alt - H : z.ust, a1 = y ? z.alt : z.ust + H; for (var r = 0; r < pr.n; r++) { var px = pr.base + (r + 0.5) * pr.step; if (px >= a0 && px < a1) arka += dz[r]; if (px >= z.alt && px <= z.ust) onu += dz[r]; } }
    return { t: simdi(), pz: D.e.pazar, sn: D.e.sn, yon: z.yon, alt: z.alt, ust: z.ust, tur: fyTurAd(z), htf: z.htf || '', kaynak: z.kaynak || '', ana: !!z.ana, p: p, atr: atr, hal: z.hal || 'yok', oran: d.oran === undefined ? null : d.oran, top: d.top || 0, duvar: d.duvar ? d.duvar.v : 0, duvarP: d.duvar ? d.duvar.p : null, ic: onu, arka: arka, mfe: 0, mae: 0, sonuc: 0, sure: 0 };
  }
  if (!ui.bolgeKarne || typeof ui.bolgeKarne !== 'object') ui.bolgeKarne = {};
  function fyKarne(h) { return ui.bolgeKarne[h] || (ui.bolgeKarne[h] = { n: 0, k: 0 }); }
  function fyOrtak(a, b) { var o = Math.min(a.ust, b.ust) - Math.max(a.alt, b.alt); return o <= 0 ? 0 : o / Math.max(1e-12, Math.min(a.ust - a.alt, b.ust - b.alt)); }
  /** tek motorun bölgeleri: FVG'ler komşu OB'ye katılır, üst üste OB'ler birleşir */
  function fyBolgeTek(f, l, fiyat, kaynak) {
    var atr = f.atr, ob = [], fv = [];
    if (!(atr > 0)) return [];
    f.bolgeler.forEach(function (w) {
      var ust = w.tur === 'fvg' ? w.cu : w.ust, alt = w.tur === 'fvg' ? w.ca : w.alt;
      if (!(ust > alt) || (w.yon > 0 ? fiyat < alt : fiyat > ust)) return;
      var z = { yon: w.yon, ust: ust, alt: alt, t: l[w.i] ? l[w.i].t : 0, i: w.i, ob: w.tur === 'ob', fvg: w.tur === 'fvg', ana: w.ana, dok: !!w.dok, kaynak: kaynak, htf: '', kat: 1 };
      (z.ob ? ob : fv).push(z);
    });
    ob.sort(function (a, b) { return b.i - a.i; });
    var out = [];
    ob.forEach(function (z) { // üst üste OB: yenisi kalır, birleşik hâli 2 ATR'yi aşmıyorsa genişler
      var v = out.find(function (q) { return q.yon === z.yon && fyOrtak(q, z) > 0.4; });
      if (!v) { out.push(z); return; }
      var u = Math.max(v.ust, z.ust), a = Math.min(v.alt, z.alt); v.kat++; v.ana = v.ana || z.ana; v.dok = v.dok && z.dok;
      if (u - a <= 2 * atr) { v.ust = u; v.alt = a; }
    });
    fv.forEach(function (z) {
      var v = out.find(function (q) { return q.yon === z.yon && q.ob && (fyOrtak(q, z) > 0 || Math.min(Math.abs(z.alt - q.ust), Math.abs(q.alt - z.ust)) < 0.35 * atr); });
      if (v) { v.fvg = true; return; }
      if (z.ust - z.alt >= 0.35 * atr) out.push(z);
    });
    return out;
  }
  /** gösterilecek bölgeler: her yanda en yakın "adet" tane; üst dilimle çakışan işaretlenir */
  function fyBolgeler(D, S) {
    var f = D.f, fiyat = D.fiyat, atr = f.atr; if (!(atr > 0) || !(fiyat > 0)) return [];
    var l = fyBolgeTek(f, D.e.l, fiyat, '').filter(function (z) { return (z.ob || S.fvg) && (z.yon > 0 ? fiyat - z.ust : z.alt - fiyat) < 12 * atr; });
    if (S.mtfBolge) (D.ust || []).slice(0, 2).forEach(function (u) {
      var k = fyUstler[D.e.pazar + ':' + u.sn], e2 = derin[D.e.pazar + ':' + u.sn]; if (!k || !k.f || !e2 || !e2.hazir) return;
      fyBolgeTek(k.f, e2.l, fiyat, zdYaz(u.sn)).filter(function (z) { return z.ob && (z.ana || z.fvg) && (z.yon > 0 ? fiyat - z.ust : z.alt - fiyat) < 14 * atr && z.ust - z.alt < 9 * atr; }).forEach(function (z) {
        var v = l.find(function (q) { return q.yon === z.yon && !q.kaynak && fyOrtak(q, z) > 0.3; });
        if (v) { if (v.htf.indexOf(z.kaynak) < 0) v.htf += (v.htf ? '+' : '') + z.kaynak; } else l.push(z);
      });
    });
    var n = S.bolgeAdet || 2, out = [];
    [1, -1].forEach(function (y) {
      var L = l.filter(function (z) { return z.yon === y; }).sort(function (a, b) { return y > 0 ? b.ust - a.ust : a.alt - b.alt; });
      out = out.concat(L.slice(0, n));
    });
    out.forEach(function (z) { z.id = z.yon + ':' + z.t + ':' + (z.ob ? 'o' : 'f') + z.kaynak; z.uzak = z.yon > 0 ? Math.max(0, fiyat - z.ust) : Math.max(0, z.alt - fiyat); z.ic = fiyat <= z.ust && fiyat >= z.alt; z.d = fyDef[D.e.pazar + z.id] || null; z.hal = fyHal(z.d); });
    return out;
  }
  function fyHal(d) { return !d || d.oran === null ? 'yok' : d.oran >= FY_DOLU || fyDuvarli(d) ? 'dolu' : d.oran < FY_BOS ? 'bos' : 'normal'; }
  function fyDuvarli(d) { return !!d.duvar && d.oran >= 0.8 && d.duvar.v >= 0.25 * d.top; }
  // canlı defterden bölge içi: toplam, karşı tarafta aynı uzaklıktaki emirlere göre kaç kat, en büyük duvar, dağılım (6 satır).
  // Saf hesap: pr = profil(...) çıktısı. Fiyat bölgenin içindeyse yalnız fiyatın doğru tarafı sayılır.
  function fyDefterHesap(z, pr, fiyat, duvarlar) {
    var y = z.yon > 0, dz = y ? pr.bid : pr.ask, kz = y ? pr.ask : pr.bid, lo = y ? z.alt : Math.max(z.alt, fiyat), hi = y ? Math.min(z.ust, fiyat) : z.ust, H = z.ust - z.alt, sat = [0, 0, 0, 0, 0, 0], top = 0, ayna = 0, dv = null;
    if (!(hi > lo)) return { oran: null, top: 0, sat: sat, duvar: null };
    var a1 = 2 * fiyat - hi, a2 = 2 * fiyat - lo, n1 = 0, d1 = 0, n2 = 0, d2 = 0;
    for (var r = 0; r < pr.n; r++) {
      var p = pr.base + (r + 0.5) * pr.step;
      if (p >= lo && p <= hi) { n1++; if (dz[r] > 0) d1++; top += dz[r]; sat[clamp(Math.floor((p - z.alt) / H * 6), 0, 5)] += dz[r]; }
      if (p >= a1 && p <= a2) { n2++; if (kz[r] > 0) d2++; ayna += kz[r]; }
    }
    (duvarlar || []).forEach(function (w) { if (w.yon === z.yon && w.p >= lo - pr.step && w.p <= hi + pr.step && (!dv || w.v > dv.v)) dv = w; });
    // defter bu fiyatları sık görmüyorsa (iki yanda da satırların en az %60'ı dolu değilse) hüküm yok: uzaktaki tek tük emir yanıltır
    var H2 = (hi - lo) / pr.step; if (!n1 || !n2 || d1 < 0.6 * Math.max(n1, H2 - 1) || d2 < 0.6 * Math.max(n2, H2 - 1)) return { oran: null, top: 0, sat: sat, duvar: null };
    return { oran: ayna > 0 ? Math.min(9.9, top / ayna) : null, top: top, sat: sat, duvar: dv };
  }
  function fyDefterOku(l, D) {
    if (simdi() - fyDefT < 1200 || !l.length) return; fyDefT = simdi();
    var fiyat = D.fiyat, M = 0; l.forEach(function (z) { var H = z.ust - z.alt; M = Math.max(M, Math.abs(z.ust - fiyat) + H, Math.abs(z.alt - fiyat) + H); });
    M = Math.min(M, fiyat * 0.06); if (!(M > 0)) return;
    var step = Math.max(M / 420, D.f.atr / 24), pr; try { pr = profil(fiyat - M, fiyat + M, step, false); } catch (e) { hataYaz('bölge defteri', e); return; }
    fyPr = pr;
    if (!pr.canli.length) return;
    var dv = []; for (var id in takoz) dv.push(takoz[id]);
    l.forEach(function (z) { var y = fyDefterHesap(z, pr, fiyat, dv), e = fyDef[D.e.pazar + z.id]; if (e && e.oran !== null && y.oran !== null) y.oran = 0.6 * e.oran + 0.4 * y.oran; fyDef[D.e.pazar + z.id] = y; }); // yumuşatma: dolu / boş yanıp sönmesin
    var k = Object.keys(fyDef); if (k.length > 400) k.slice(0, 200).forEach(function (q) { delete fyDef[q]; });
  }
  function fyTurAd(z) { return (z.ob ? 'OB' : '') + (z.ob && z.fvg ? '+' : '') + (z.fvg ? 'FVG' : ''); }
  function fyDefterMetin(z) { var d = z.d; if (!d || d.oran === null) return ''; return (z.yon > 0 ? 'alıcı ' : 'satıcı ') + usd(d.top) + ' ×' + d.oran.toFixed(1); }
  /** her saniye (arka planda da): yaklaşma, giriş, tutma, kırılma; efekt, konuşma, bildirim ve canlı karne */
  function fyBolgeIzle(D, S, I) {
    if (!D || !D.hazir || !S.bolge) return;
    var p = sonFiyat.t > 0 && sonFiyat.p > 0 ? sonFiyat.p : D.fiyat, atr = D.f.atr, l = fyBolgeler(D, S); if (!(p > 0) || !(atr > 0)) return;
    fyDefterOku(l, D);
    var son = D.e.l.length ? D.e.l[D.e.l.length - 1].t + D.e.sn + tzOff : 0, ad0 = D.e.pazar + D.e.sn;
    l.forEach(function (z) {
      var an = ad0 + z.id, s = fyIz[an] || (fyIz[an] = { hal: 'yeni', z: z, t: simdi() }), kenar = z.yon > 0 ? z.ust : z.alt, uzak = z.yon > 0 ? p - z.ust : z.alt - p, rk = fyRenk(S, z.yon), ad = z.yon > 0 ? 'Talep' : 'Arz', dm = fyDefterMetin(z), aralik = fmtPx(z.alt) + ' – ' + fmtPx(z.ust);
      s.z = z; s.gor = simdi();
      if (s.hal === 'yeni') { s.hal = uzak < 0 ? 'icinde' : uzak < 0.6 * atr ? 'yakin' : 'uzak'; return; }
      if (s.hal === 'uzak' && uzak < 0.6 * atr && uzak >= 0) {
        s.hal = 'yakin'; efekt('hud', { t: z.t + tzOff, ust: z.ust, alt: z.alt, renk: rk });
        konus('by' + an, 'Fiyat ' + ad.toLowerCase() + ' bölgesine yaklaşıyor: ' + aralik + '.' + (z.hal === 'dolu' ? ' İçeride ' + usd(z.d.top) + (z.yon > 0 ? ' alıcı' : ' satıcı') + ' bekliyor, ' + (z.d.oran >= FY_DOLU ? 'karşı tarafın ' + z.d.oran.toFixed(1) + ' katı.' : 'içinde ' + usd(z.d.duvar.v) + ' duvar var.') : z.hal === 'bos' ? ' Ama içi boş görünüyor.' : ''), rk, 1);
        if (S.alBolge) anlat('by' + an, 'Followoney · ' + ad + ' bölgesine yaklaşıyor ' + aralik + (dm ? ' · ' + dm : ''), rk, 1, 600000);
      } else if ((s.hal === 'yakin' || s.hal === 'uzak') && uzak < 0) {
        s.hal = 'icinde'; s.giris = { ref: kenar, atr: atr, durum: z.hal, kayit: bolgeFoto(z, p, atr, D) };
        efekt('kivilcim', { t: son, p: kenar, yon: z.yon, renk: rk }); efekt('sok', { t: son, p: kenar, renk: rk, r: 40 });
        konus('bg' + an, ad + ' bölgesine girdi.' + (z.hal === 'dolu' ? ' Dolu blok: ' + dm + '.' : z.hal === 'bos' ? ' Blok boş, dikkat.' : ''), rk, 1.5);
      } else if (s.hal === 'yakin' && uzak > 1.2 * atr) s.hal = 'uzak';
      if (s.giris) fyCoz(s, p, rk, ad, aralik, son, z, an);
      else if (s.hal === 'icinde' && uzak > 0.6 * atr) s.hal = 'yakin';
    });
    // listeden düşen (kırılan ya da uzaklaşan) bölgelerin açık girişleri de sonuçlanır
    for (var k in fyIz) { var s2 = fyIz[k]; if (k.indexOf(ad0) !== 0) { if (simdi() - (s2.gor || s2.t) > 7200000) delete fyIz[k]; continue; } if (s2.giris && simdi() - s2.gor > 1500) fyCoz(s2, p, fyRenk(S, s2.z.yon), s2.z.yon > 0 ? 'Talep' : 'Arz', fmtPx(s2.z.alt) + ' – ' + fmtPx(s2.z.ust), son, s2.z, k); }
  }
  /** giriş kenarından 1 ATR geri giderse tuttu, 1 ATR içeri giderse kırıldı (şans %50) */
  function fyCoz(s, p, rk, ad, aralik, son, z, an) {
    var g = s.giris, yol = (p - g.ref) * z.yon, R = g.kayit;
    if (R) { var a = yol / g.atr; if (a > R.mfe) R.mfe = a; if (a < R.mae) R.mae = a; }
    if (Math.abs(yol) < g.atr) return;
    var tuttu = yol > 0, K = fyKarne(g.durum); K.n++; if (tuttu) K.k++; uiKaydet(); s.giris = null; s.hal = tuttu ? 'uzak' : 'bitti';
    if (R) { R.sonuc = tuttu ? 1 : -1; R.sure = simdi() - R.t; bolgeKaydet(R); }
    if (tuttu) { efekt('sok', { t: son, p: g.ref, renk: T.mint, r: 60 }); konus('bt' + an, ad + ' bölgesi tuttu, ' + aralik + '.', T.mint, 1.5); }
    else { efekt('kirik', { t: son, p: z.yon > 0 ? z.alt : z.ust, renk: rk, ad: ad.toUpperCase() + ' KIRILDI' }); konus('bk' + an, ad + ' bölgesi kırıldı, ' + aralik + '.', T.amber, 1.5); }
  }
  function fyBolgeCiz(C, S, D, E, kutuSag, ipu, l, sagEkle) {
    var g = C.g, atr = D.f.atr;
    l.slice().sort(function (a, b) { return b.uzak - a.uzak; }).forEach(function (z) {
      var y1 = C.y(z.ust), y2 = C.y(z.alt), xs = Math.max(0, C.x(z.t + tzOff)), xe = Math.min(C.xr - 6, kutuSag + 56); if (!sonlu(y1, y2, xs) || xe - xs < 6 || y2 < 0 || y1 > C.yAlt) return;
      var rk = fyRenk(S, z.yon), hh = Math.max(3, y2 - y1), dolu = z.hal === 'dolu', bos = z.hal === 'bos', yk = z.yon > 0 ? y1 : y2, yu = z.yon > 0 ? y2 : y1, al = dolu ? 0.15 : bos ? 0.035 : 0.08;
      var gr = g.createLinearGradient(xs, 0, xe, 0); gr.addColorStop(0, rgba(rk, al * 0.15)); gr.addColorStop(1, rgba(rk, al)); g.fillStyle = gr; g.fillRect(xs, y1, xe - xs, hh);
      if (bos) tara(g, xs, y1, xe - xs, hh);
      // fiyata bakan kenar
      g.strokeStyle = rgba(rk, dolu ? 0.85 : bos ? 0.35 : 0.55); g.lineWidth = dolu ? 1.3 : 1; g.setLineDash(bos ? [4, 4] : []); if (dolu) { g.shadowColor = rk; g.shadowBlur = par(9); }
      g.beginPath(); g.moveTo(xs, yk); g.lineTo(xe, yk); g.stroke(); g.shadowBlur = 0; g.setLineDash([]);
      g.strokeStyle = rgba(rk, 0.14); g.lineWidth = 1; g.beginPath(); g.moveTo(xs, yu); g.lineTo(xe, yu); g.stroke();
      g.fillStyle = rgba(rk, 0.5); g.fillRect(xs, y1, 1.5, hh);
      // içerideki bekleyen emirler (defter): sağ kenarda yatay çubuklar
      var cub = 0;
      if (S.blok && z.d && z.d.oran !== null && hh >= 15) {
        var mx = Math.max.apply(null, z.d.sat), sh = hh / 6; cub = 56;
        if (mx > 0) for (var q = 0; q < 6; q++) { var v = z.d.sat[q], w = cub * v / mx; if (!(v > 0)) continue; var yb = y2 - (q + 1) * sh; g.fillStyle = rgba(rk, 0.18 + 0.4 * v / mx); g.fillRect(xe - w, yb + sh * 0.14, w, Math.max(1.5, sh * 0.72)); }
      }
      var m1 = (z.yon > 0 ? 'TALEP ' : 'ARZ ') + fyTurAd(z) + (z.kaynak || z.htf ? ' ' + (z.kaynak || z.htf) : ''), m2 = S.blok && z.d && z.d.oran !== null ? (z.d.oran < FY_DOLU && fyDuvarli(z.d) ? 'duvar ' + usd(z.d.duvar.v) : usd(z.d.top) + ' ×' + z.d.oran.toFixed(1)) : '';
      sagEkle(z.yon > 0 ? z.ust : z.alt, m1 + (m2 ? ' · ' + m2 : ''), dolu ? rk : rgba(rk, 0.8), 1);
      var K = ['dolu', 'normal', 'bos'].map(function (h) { var k = ui.bolgeKarne[h]; return k && k.n ? (h === 'bos' ? 'boş' : h) + ' ' + k.k + '/' + k.n : ''; }).filter(Boolean).join(' · ');
      ipu.push({ x: xe - 90, y: (y1 + y2) / 2, r: Math.max(16, Math.min(60, hh / 2 + 8)), renk: rk, metin: (z.yon > 0 ? 'Talep bölgesi' : 'Arz bölgesi') + ' · ' + fyTurAd(z) + (z.kaynak ? ' (' + z.kaynak + ' grafiğinden)' : '') + '\n' + fmtPx(z.alt) + ' – ' + fmtPx(z.ust) + (z.dok ? ' · daha önce denendi' : ' · taze') + (z.htf ? ' · ' + z.htf + ' bölgesiyle çakışık' : '') + '\n' + (z.hal === 'yok' ? 'Defter bu fiyatı görmüyor.' : z.hal === 'dolu' ? 'Dolu blok: ' + fyDefterMetin(z) + (z.d.duvar ? ', duvar ' + usd(z.d.duvar.v) + ' ' + fmtPx(z.d.duvar.p) : '') : z.hal === 'bos' ? 'Boş blok: ' + fyDefterMetin(z) : 'Normal: ' + fyDefterMetin(z)) + (z.d && z.d.oran !== null ? '\n× = karşı tarafta aynı uzaklıktaki emre göre kaç kat' : '') + '\nCanlı karne (tutan / dokunan): ' + (K || 'henüz dokunuş yok') });
    });
  }
