// Followoney Al-Sat: motor, kuralın BAĞIMSIZ yazılmış hâliyle (önce bütün mumlar, sonra ileri doğru benzetim) işlem işlem aynı mı;
// geleceğe bakıyor mu; sayfa yenilenince (başlangıç kayınca) sinyal değişiyor mu; süzgeç doğru eliyor mu; tetik çizgisi doğru mu; cümle doğru mu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle(), { FyAlSat, Followoney } = L;
function rast(t) { let z = t; return () => (z = (z * 48271) % 2147483647) / 2147483647; }
function seri(n, tohum, p0 = 100, sn = 300) {
  const r = rast(tohum), o = []; let lp = Math.log(p0), hiz = 0, kal = 0, yatay = false, orta = lp;
  for (let i = 0; i < n; i++) {
    if (kal-- <= 0) { kal = 20 + Math.floor(r() * 70); yatay = r() < 0.3; hiz = (r() - 0.5) * 0.0025; orta = lp; }
    const a = Math.exp(lp); lp += (yatay ? (orta - lp) * 0.04 : hiz) + (r() + r() - 1) * 0.003;
    const c = Math.exp(lp), u = Math.max(a, c), d = Math.min(a, c), aa = a * (1 + (r() < 0.05 ? (r() - 0.5) * 0.002 : 0)); // ara sıra boşluklu açılış
    o.push({ t: 1700000100 - (1700000100 % sn) + i * sn, o: aa, h: Math.max(u, aa) * (1 + r() * 0.0005), l: Math.min(d, aa) * (1 - r() * 0.0005), c, v: 500 + r() * 1500 });
  }
  return o;
}
const ayna = (l) => l.map((b) => ({ ...b, o: 1e4 / b.o, h: 1e4 / b.l, l: 1e4 / b.h, c: 1e4 / b.c }));
const yk = (a, b, ad) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), ad + ': ' + a + ' ≠ ' + b);
const gunluk = (m, tohum, n = 45) => { const r = rast(tohum + 1), D0 = Math.floor(m[0].t / 86400), o = []; let c = m[0].o; for (let k = 1; k <= n; k++) { c *= Math.exp((r() - 0.5) * 0.06); o.unshift({ t: (D0 - k) * 86400, c }); } return o; };
/* ---------- bağımsız karşılık ---------- */
function referans(m, sn, suzgec = true, g1 = [], cikis = 'ana') {
  const f = new Followoney({ ana: 5, ic: 2 }), h = new Followoney({ ana: 5, ic: 2 }), n = m.length, icA = [], icU = [], anA = [], anU = [], ad = [], tuz = [];
  const gunKap = new Map(g1.map((x) => [x.t / 86400, x.c])), sonKap = new Map(); m.forEach((b) => sonKap.set(Math.floor(b.t / 86400), b.c)); const kapan = (D, bugun) => (D < bugun && sonKap.has(D) ? sonKap.get(D) : gunKap.get(D));
  const ust = []; m.forEach((b, i) => { const g = Math.floor(b.t / (4 * sn)); if (!ust.length || ust[ust.length - 1].g !== g) ust.push({ g, i0: i, t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }); else { const u = ust[ust.length - 1]; u.h = Math.max(u.h, b.h); u.l = Math.min(u.l, b.l); u.c = b.c; u.v += b.v; } });
  const hd = new Array(n); let q = 0; m.forEach((b, i) => { while (q + 1 < ust.length && ust[q + 1].i0 <= i) { h.ekle(ust[q]); q++; } hd[i] = h.durum; });
  // 1 saat ve 4 saat: yalnız tabanın baştan sona gördüğü ve bu mumun kapanışına kadar kapanmış üst mumlar
  const katman = (ks) => { if (sn >= 3600) return null; const g = new Map(); m.forEach((b) => { const t = Math.floor(b.t / ks) * ks; if (!g.has(t)) g.set(t, []); g.get(t).push(b); }); const L2 = [...g.entries()].filter(([t]) => t >= m[0].t).sort((a, b) => a[0] - b[0]), z = new Followoney({ ana: 5, ic: 2 }), o = []; let p = 0; m.forEach((b, i) => { while (p < L2.length && L2[p][0] + ks <= b.t + sn) { const x = L2[p][1]; z.ekle({ t: L2[p][0], o: x[0].o, h: Math.max(...x.map((q) => q.h)), l: Math.min(...x.map((q) => q.l)), c: x[x.length - 1].c, v: x.reduce((a, q) => a + q.v, 0) }); p++; } o[i] = z.durum; }); return o; };
  const s1 = katman(3600), s4 = katman(14400);
  m.forEach((b, i) => {
    f.ekle(b);
    icA[i] = f.ic.alt ? f.ic.alt.f : NaN; icU[i] = f.ic.ust ? f.ic.ust.f : NaN; anA[i] = f.ana.alt ? f.ana.alt.f : NaN; anU[i] = f.ana.ust ? f.ana.ust.f : NaN; f.olaylar.filter((o) => o.i === i && o.tip === 'tuzak').forEach((o) => tuz.push({ i, yon: o.yon }));
    const e = f.olaylar.find((o) => o.i === i && o.tip === 'ic'); if (!e || i < 400) return;
    const y = e.yon, A = f.ana, te = A.yon > 0 ? A.tepe : A.ust ? A.ust.p : NaN, di = A.yon < 0 ? A.dip : A.alt ? A.alt.p : NaN, dr = te - di > 0 ? (y > 0 ? te - b.c : b.c - di) / (te - di) : 0.5;
    const stop = (y > 0 ? icA[i] : icU[i]) - y * 0.1 * f.atr, risk = (b.c - stop) * y; if (!(risk > 0) || !(risk / f.atr < 6)) return;
    const K = { d: f.durum, hd: hd[i], h1: s1 ? s1[i] : f.durum, h4: s4 ? s4[i] : hd[i] }, devam = K.h1 === y && K.d === y, D = Math.floor(b.t / 86400), mom = Math.log(kapan(D - 1, D) / kapan(D - 28, D)) * y, ikinci = tuz.some((t) => t.yon === y && i - t.i < 400), gc = f.ic.uclar.map((u, q, L2) => [u, L2[q - 1]]).filter(([u, p]) => p && u.tur === -y).map(([u, p]) => Math.abs(Math.log(u.p / p.p))).slice(-4).reverse(), nefes = gc.length >= 3 && gc[0] > 1.3 * gc.slice(1).reduce((p, v) => p + v, 0) / (gc.length - 1), yildiz = ikinci || nefes, engel = Object.values(K).some((v) => v === -y);
    ad.push({ i, y, c: b.c, stop, r: risk / b.c, tamam: devam && !engel && dr < 0.5 && mom > 0 && (sn >= 600 || yildiz), devam, choch: e.choch, engel, dr, mom, yildiz, ikinci, nefes });
  });
  const benzet = (liste) => {
    const R = []; let bos = -1;
    for (const s of liste) {
      if (s.i <= bos) continue;
      let st = s.stop, yari = -1, j = s.i + 1, cik = null; const h1 = s.c + s.y * Math.abs(s.c - s.stop);
      for (; j < n; j++) { const b = m[j]; if (s.y > 0 ? b.l <= st : b.h >= st) { cik = s.y > 0 ? Math.min(b.o, st) : Math.max(b.o, st); break; } if (yari < 0 && (s.y > 0 ? b.h >= h1 : b.l <= h1)) { yari = j; st = s.c; } const iz = cikis === 'ana' ? (s.y > 0 ? anA[j] : anU[j]) : (s.y > 0 ? icA[j] : icU[j]); if (yari >= 0 && iz > 0 && (cikis === 'ic' || (b.c - iz) * s.y > 0)) st = s.y > 0 ? Math.max(st, iz) : Math.min(st, iz); }
      if (cik === null) { R.acik = { ...s, st, yari }; break; }
      const p = yari >= 0 ? (h1 + cik) / 2 : cik, g = (p / s.c - 1) * s.y; R.push({ yon: s.y, gi: s.i, ci: j, cp: cik, R: (g - 0.001) / s.r, yari, choch: s.choch, yildiz: (s.ikinci ? 1 : 0) + (s.nefes ? 1 : 0) }); bos = j;
    }
    return R;
  };
  return { R: benzet(ad.filter((s) => !suzgec || s.tamam)), H: benzet(ad), ad };
}
function karsilastir(m, sn, cikis = 'ana', tohum = 1) {
  const g1 = gunluk(m, tohum), X = referans(m, sn, true, g1, cikis), z = new FyAlSat({ sn, cikis, on: { g1 } }), hep = [], asil = z.kapat; z.kapat = function (r, i) { hep.push(r); asil.call(this, r, i); }; m.forEach((b) => z.ekle(b));
  assert.equal(hep.length, X.R.length); X.R.forEach((t, q) => { const r = hep[q]; assert.deepEqual([r.yon, r.gi, r.ci, r.yariI, r.neden, r.yildiz], [t.yon, t.gi, t.ci, t.yari, t.choch ? 'donus' : 'devam', t.yildiz], 'işlem ' + q); yk(r.cp, t.cp, 'çıkış'); yk(r.R, t.R, 'R'); });
  assert.equal(!!z.p, !!X.R.acik); if (z.p) { assert.equal(z.p.gi, X.R.acik.i); yk(z.p.stop, X.R.acik.st, 'açık stop'); assert.equal(z.p.yariI, X.R.acik.yari); }
  assert.equal(z.ham.n, X.H.length, 'süzgeçsiz sayı'); yk(z.ham.R, X.H.reduce((a, t) => a + t.R, 0), 'süzgeçsiz R');
  const K = z.karne(); if (X.R.length > 1) { const N = X.R.map((t) => t.R), o = N.reduce((a, b) => a + b, 0) / N.length; yk(K.R, o, 'ort R'); yk(K.kaz, N.filter((v) => v > 0).length / N.length, 'kazanan'); yk(z.egri[z.egri.length - 1], N.reduce((a, b) => a + b, 0), 'eğri'); const sd = Math.sqrt(N.reduce((a, v) => a + (v - o) ** 2, 0) / N.length); yk(K.t, o / sd * Math.sqrt(N.length), 't'); }
  return { n: X.R.length, al: X.R.filter((t) => t.yon > 0).length, yari: X.R.filter((t) => t.yari >= 0).length, bos: X.R.filter((t) => !t.choch).length, ham: X.H.length, engel: X.ad.filter((s) => s.engel).length, derin: X.ad.filter((s) => s.devam && !s.engel && s.dr >= 0.5).length, akinti: X.ad.filter((s) => s.devam && !s.engel && s.dr < 0.5 && !(s.mom > 0)).length, yl: X.R.filter((t) => t.yildiz).length, ysz: sn < 600 ? X.ad.filter((s) => s.devam && !s.engel && s.dr < 0.5 && s.mom > 0 && !s.yildiz).length : 0 };
}
test('motor: giriş, stop, yarı kâr, çıkış, sonuç ve karne her işlemde bağımsız karşılıkla aynı', () => {
  const t = {}, dene = (m, sn, c, th) => { const k2 = karsilastir(m, sn, c, th); for (const k in k2) t[k] = (t[k] || 0) + k2[k]; };
  dene(seri(12000, 7), 300, 'ana', 1); dene(ayna(seri(12000, 7)), 300, 'ic', 2); dene(seri(9000, 19, 60000, 900), 900, 'ana', 3); dene(seri(9000, 31), 300, 'ic', 4); dene(ayna(seri(9000, 101, 100, 600)), 600, 'ana', 5); dene(seri(6000, 88, 100, 3600), 3600, 'ana', 6); dene(seri(6000, 12, 100, 1800), 1800, 'ic', 7); dene(seri(14000, 144), 300, 'ana', 8); dene(ayna(seri(12000, 222, 100, 600)), 600, 'ana', 9); dene(seri(10000, 333, 100, 900), 900, 'ic', 10); dene(seri(10000, 404, 100, 900), 900, 'ana', 11); dene(ayna(seri(10000, 505, 100, 1800)), 1800, 'ana', 12);
  assert.ok(t.n > 25 && t.al > 8 && t.n - t.al > 8 && t.yari > 12 && t.bos > 10 && t.n - t.bos > 5 && t.ham > t.n && t.engel > 20 && t.akinti > 10 && t.yl > 5 && t.ysz > 3, JSON.stringify(t));
});
test('yeniden çizmez: yarıda kesilen hesapla tam hesap aynı işlemleri verir', () => {
  const m = seri(9000, 61, 100, 900), on = { g1: gunluk(m, 5) }, tam = new FyAlSat({ sn: 900, on }); m.forEach((b) => tam.ekle(b)); assert.ok(tam.islemler.length > 2, 'işlem ' + tam.islemler.length);
  for (const N of [2500, 4333, 7100]) { const z = new FyAlSat({ sn: 900, on }); m.slice(0, N).forEach((b) => z.ekle(b)); z.islemler.forEach((t) => assert.deepEqual(tam.islemler.find((x) => x.gi === t.gi), t)); if (z.p) { const x = tam.islemler.find((q) => q.gi === z.p.gi) || tam.p; assert.equal(x.gp, z.p.gp); assert.equal(x.ilk, z.p.ilk); } }
});
test('yenilenince kaymaz: geçmiş farklı bir mumdan başlasa da son 900 mumun sinyalleri aynıdır', () => {
  let gir = 0;
  for (const tohum of [3, 7, 17, 31, 77, 101, 255, 901, 1203, 1501]) { const m = seri(6000, tohum, 100, 900), ustM = (ks) => { const o = []; m.forEach((b) => { const t = b.t - b.t % ks, k = o[o.length - 1]; if (!k || k.t !== t) o.push({ ...b, t }); else { k.h = Math.max(k.h, b.h); k.l = Math.min(k.l, b.l); k.c = b.c; k.v += b.v; } }); return o; }, gg = gunluk(m, tohum).concat(ustM(86400)), on = { h1: ustM(3600), h4: ustM(14400) }, yap = (b) => { const z = new FyAlSat({ sn: 900, on: { h1: on.h1, h4: on.h4, g1: gg.filter((x) => x.t + 86400 <= m[b].t) } }), h = []; m.slice(b).forEach((x, i) => { z.ekle(x); h[i + b] = z.p ? z.p.yon * (z.p.gi + b) : 0; }); return h.slice(-900); }, a = yap(0); assert.deepEqual(yap(137), a, tohum + ''); assert.deepEqual(yap(702), a, tohum + ''); a.forEach((v, i) => { if (i && v && v !== a[i - 1]) gir++; }); }
  assert.ok(gir >= 3, 'giriş görüldü ' + gir);
});
test('üst dilim yalnız kapanmış mumu kullanır: süren üst mum ne yaparsa yapsın karar değişmez', () => {
  const m = seri(4000, 23), a = new FyAlSat({ sn: 300 }), b = new FyAlSat({ sn: 300 }); let N = 3990; while (m[N].t % 1200) N--;
  m.slice(0, N + 2).forEach((x) => { a.ekle(x); b.ekle(x); }); const x = { ...m[N + 2], h: m[N + 2].h * 1.5, c: m[N + 2].c * 1.4 }; a.ustEkle(m[N + 2]); b.ustEkle(x); assert.equal(a.ust.N, b.ust.N); assert.equal(a.ust.durum, b.ust.durum); assert.deepEqual(a.ust.C, b.ust.C);
});
test('üst katmanlar: taban öncesi resmî mumlar verilince, tabanı baştan görmüş motorla aynı duruma gelir; gelecek mum beslenmez', () => {
  const m = seri(9000, 52), ustM = (ks) => { const o = []; m.forEach((b) => { const t = b.t - b.t % ks, k = o[o.length - 1]; if (!k || k.t !== t) o.push({ ...b, t }); else { k.h = Math.max(k.h, b.h); k.l = Math.min(k.l, b.l); k.c = b.c; k.v += b.v; } }); return o; }, on = { h1: ustM(3600).slice(1), h4: ustM(14400).slice(1) };
  const tam = new FyAlSat({ sn: 300 }), H = []; m.forEach((b, i) => { tam.ekle(b); H[i] = [tam.h1.N, tam.h1.durum, tam.h4.durum, tam.h1.C[tam.h1.N - 1]]; });
  const b0 = 4001, z = new FyAlSat({ sn: 300, on }); let n = 0; for (let i = b0; i < m.length; i++) { z.ekle(m[i]); const x = H[i]; if (i > b0) assert.equal(z.h1.C[z.h1.N - 1], x[3], 'son kapanan 1s mumu ' + i); assert.equal(z.h1.durum, x[1], '1s ' + i); assert.equal(z.h4.durum, x[2], '4s ' + i); n++; }
  assert.ok(n > 4000);
});
test('tetik: hazırlık çizgisinin ötesinde kapanan mum sinyali açar, berisinde kapanan açmaz', () => {
  let n = 0, yok = 0;
  for (const tohum of [7, 31, 64, 12]) {
    const m = seri(5000, tohum, 100, 900), on = { g1: gunluk(m, tohum) }, z = new FyAlSat({ sn: 900, on }); let son = -99;
    for (let i = 0; i < m.length; i++) {
      const H = i > 500 && i - son > 60 ? L.asHazir(z) : [];
      if (H.length) {
        son = i; const h = H[0];
        for (const e of [1, -1]) {
          const k = new FyAlSat({ sn: 900, on }); m.slice(0, i).forEach((b) => k.ekle(b)); const c = h.p * (1 + h.yon * e * 1e-5), o = m[i - 1].c; k.ekle({ t: m[i].t, o, h: Math.max(o, c), l: Math.min(o, c), c, v: 900 });
          if (e < 0) { assert.equal(k.p, null, 'berisi'); yok++; } else if (k.p) { assert.equal(k.p.yon, h.yon); n++; } else { const el = k.elenen[k.elenen.length - 1], r = (c - k.stopYeri(h.yon)) * h.yon / k.fy.atr; assert.ok((el && el.i === i) || r >= 6 || r <= 0, 'açılmadıysa nedeni var'); }
        }
      }
      z.ekle(m[i]);
    }
  }
  assert.ok(n >= 5 && yok >= 5, n + '/' + yok);
});
test('süzgeç kapalıyken her iç kırılım sinyaldir; açıkken elenenlerin nedeni yazılır', () => {
  const m = seri(12000, 41), g1 = gunluk(m, 41), a = new FyAlSat({ sn: 300, suzgec: false, on: { g1 } }), b = new FyAlSat({ sn: 300, on: { g1 } }), R = referans(m, 300, false, g1); m.forEach((x) => { a.ekle(x); b.ekle(x); });
  assert.equal(a.k.n, R.R.length); assert.equal(a.k.n, b.ham.n); yk(a.k.R, b.ham.R, 'süzgeçsiz = ham'); assert.ok(b.k.n < a.k.n * 0.8);
  const g = {}; [[12000, 41, 300], [12000, 7, 300], [9000, 19, 900], [12000, 144, 300], [12000, 77, 300]].forEach(([n, th, sn]) => { const mm = seri(n, th, 100, sn), z = new FyAlSat({ sn, on: { g1: gunluk(mm, th) } }); mm.forEach((x) => z.ekle(x)); z.elenen.forEach((e) => { if (e.neden !== 'yer') g[e.neden] = 1; }); }); assert.deepEqual(Object.keys(g).sort(), ['akinti', 'engel', 'ruzgar', 'yildiz']);
});
test('cümle: sürerken, hazırlıkta ve beklerken doğru söyler, kazanç vaat etmez', () => {
  const gor = {};
  for (const th of [7, 31, 12]) {
    const m = seri(7000, th, 100, 900), z = new FyAlSat({ sn: 900, on: { g1: gunluk(m, th) } });
    m.forEach((b, i) => {
      z.ekle(b); if (i < 500) return; const s = L.asCumle(z, b.c); assert.doesNotMatch(s, /kesin|garanti|kazan/i); const y = z.mom(1) > 0 ? 1 : -1, k = z.kosul(y, b.c);
      if (z.p) { assert.match(s, z.p.yon > 0 ? /^Al sinyali/ : /^Sat sinyali/); if (z.p.yari) { gor.yari = 1; assert.match(s, /Yarısı alındı/); } else { gor.ilk = 1; assert.match(s, /Stop .* ilk hedef/); } }
      else if (L.asHazir(z).length) { gor.hazir = 1; const h = L.asHazir(z)[0]; assert.match(s, h.yon > 0 ? /^Hazırlık: .*üstünde kapanış al/ : /^Hazırlık: .*altında kapanış sat/); assert.equal(h.yon, y, 'hazırlık akıntı yönünde'); }
      else { assert.match(s, y > 0 ? /yukarı/ : /aşağı/); if (!k.ruzgar) { gor.ruzgar = 1; assert.match(s, /birlikte itkide değil/); } else if (k.engel) { gor.engel = 1; assert.match(s, /ters yönde/); } else if (!k.yer) { gor.yer = 1; assert.match(s, /derin/); } else gor.bekle = 1; }
    });
  }
  for (const k of ['hazir', 'ilk', 'ruzgar', 'yari', 'bekle']) assert.ok(gor[k], k + ' ' + JSON.stringify(gor));
  const bos = new FyAlSat({ sn: 900 }); seri(700, 3, 100, 900).forEach((b) => bos.ekle(b)); if (!bos.p) assert.match(L.asCumle(bos, 100), /28 günlük geçmiş yok/);
});
test('engel ve rüzgâr: dört katmanın her biri ayrı ayrı sayılır', () => {
  const z = new FyAlSat({ sn: 300 }); seri(700, 3).forEach((b) => z.ekle(b)); const kur = (a, b, c, d2) => { z.fy.durum = a; z.ust.durum = b; z.h1.durum = c; z.h4.durum = d2; };
  for (const y of [1, -1]) {
    for (const [k, bek] of [[[1, 1, 1, 1], [true, false]], [[1, 0, 1, 0], [true, false]], [[0, 1, 1, 0], [false, false]], [[0, 0, 1, 1], [false, false]], [[0, 0, 1, 0], [false, false]], [[1, 1, 0, 1], [false, false]], [[0, 0, 0, 0], [false, false]], [[-1, 1, 1, 1], [false, true]], [[1, -1, 1, 1], [true, true]], [[1, 1, 1, -1], [true, true]], [[1, 1, -1, 1], [false, true]]]) { kur(...k.map((v) => v * y)); const K = z.kosul(y, z.fy.C[z.N - 1]); assert.deepEqual([K.ruzgar, K.engel], bek, y + ' ' + k); }
  }
  const w = new FyAlSat({ sn: 3600 }); seri(700, 3, 100, 3600).forEach((b) => w.ekle(b)); w.fy.durum = 1; w.ust.durum = 0; let K = w.kosul(1, w.fy.C[w.N - 1]); assert.deepEqual([K.ruzgar, K.engel], [true, false], '1 saatte kendi itkisi yeter'); w.ust.durum = -1; K = w.kosul(1, w.fy.C[w.N - 1]); assert.deepEqual([K.ruzgar, K.engel], [true, true]); w.fy.durum = 0; w.ust.durum = 1; assert.equal(w.kosul(1, w.fy.C[w.N - 1]).ruzgar, false);
});
test('engel, akıntı ve yıldız kapıları tek tek kapatır; açılınca aynı mumlarda sinyal gelir', () => {
  const m = seri(6000, 7, 100, 900), g1 = gunluk(m, 7), yap = (sn, kur) => { const z = new FyAlSat({ sn, on: { g1 } }); z.katman = () => ({ d: 1, hd: 0, h1: 1, h4: 0 }); z.mom = () => 0.1; z.ikinci = () => true; z.nefes = () => 1; kur(z); m.forEach((b) => z.ekle(b)); return z; };
  const acik = yap(900, () => {}); assert.ok(acik.k.n > 5, 'açıkken ' + acik.k.n);
  const engel = yap(900, (z) => { z.katman = () => ({ d: 1, hd: -1, h1: 1, h4: 0 }); }); assert.equal(engel.k.n + (engel.p ? 1 : 0), 0); assert.ok(engel.elenen.length > 5 && engel.elenen.every((e) => e.neden === 'engel'));
  const ak = yap(900, (z) => { z.mom = () => -0.1; }); assert.equal(ak.k.n + (ak.p ? 1 : 0), 0); assert.ok(ak.elenen.some((e) => e.neden === 'akinti'));
  const dr = yap(900, (z) => { z.geri = () => 0.7; }); assert.equal(dr.k.n + (dr.p ? 1 : 0), 0); assert.ok(dr.elenen.some((e) => e.neden === 'yer')); const dr2 = yap(900, (z) => { z.geri = () => 0.49; }); assert.ok(dr2.k.n > 5);
  const nan = yap(900, (z) => { z.mom = () => NaN; }); assert.equal(nan.k.n + (nan.p ? 1 : 0), 0, 'geçmiş yoksa sinyal yok');
  const yld = yap(300, (z) => { z.ikinci = () => false; z.nefes = () => 1; }); assert.equal(yld.k.n + (yld.p ? 1 : 0), 0); assert.ok(yld.elenen.some((e) => e.neden === 'yildiz'));
  const nf = yap(300, (z) => { z.ikinci = () => false; z.nefes = () => 1.31; }); assert.ok(nf.k.n > 5); const iki = yap(300, (z) => { z.nefes = () => NaN; }); assert.ok(iki.k.n > 5); const on10 = yap(600, (z) => { z.ikinci = () => false; z.nefes = () => 1; }); assert.ok(on10.k.n > 5, '10 dakikada yıldız şart değil');
});
test('akıntı: dünün kapanışı / 28 gün önceki kapanış; taban günleri resmî günlüğün yerine geçer, bugünün kapanışı kullanılmaz', () => {
  const m = seri(4000, 9, 100, 1800), g1 = gunluk(m, 9), z = new FyAlSat({ sn: 1800, on: { g1 } }), kap = new Map(g1.map((x) => [x.t / 86400, x.c])); let n = 0, son = null, gun = null;
  m.forEach((b) => { const D = Math.floor(b.t / 86400); if (gun !== null && D !== gun) kap.set(gun, son); gun = D; son = b.c; z.ekle(b); const a = kap.get(D - 1), c = kap.get(D - 28); if (a && c) { yk(z.mom(1), Math.log(a / c), 'mom'); yk(z.mom(-1), -Math.log(a / c), 'mom ters'); n++; } else assert.ok(Number.isNaN(z.mom(1))); }); assert.ok(n > 3500, n + '');
});
test('derin nefes oranı ve yürüyen stop: az geçmişte hüküm yok; sabırlı stop ancak fiyatın doğru yanındaki ana dibe taşınır', () => {
  const z = new FyAlSat({ sn: 900 }), u = (...p) => p.map((v, i) => ({ tur: i % 2 ? -1 : 1, p: v, i })); seri(700, 3, 100, 900).forEach((b) => z.ekle(b));
  z.fy.ic.uclar = u(100, 98, 104, 101); assert.ok(Number.isNaN(z.nefes(1)), 'iki geri çekilme yetmez');
  z.fy.ic.uclar = u(100, 98, 104, 102, 108, 100); yk(z.nefes(1), Math.log(108 / 100) / ((Math.log(100 / 98) + Math.log(104 / 102)) / 2), 'oran');
  z.fy.ic.uclar = u(90, 80, 100, 98, 104, 102, 108, 100); yk(z.nefes(1), Math.log(108 / 100) / ((Math.log(90 / 80) + Math.log(100 / 98) + Math.log(104 / 102)) / 3), 'son üç'); z.fy.ic.uclar = u(70, 10, 90, 80, 100, 98, 104, 102, 108, 100); yk(z.nefes(1), Math.log(108 / 100) / ((Math.log(90 / 80) + Math.log(100 / 98) + Math.log(104 / 102)) / 3), 'yalnız son üç');
  const P = () => ({ yon: 1, gi: 1, gp: 100, ilk: 95, stop: 100, r: 0.05, hedef: 105, yari: true, yariI: 5, stoplar: [[1, 95]] }); let p = P(); z.fy.ana.alt = { f: 107 }; z.ilerlet(p, { o: 106, h: 107, l: 105.5, c: 106 }, 9); assert.equal(p.stop, 100, 'fiyatın üstündeki dip stop olmaz'); z.fy.ana.alt = { f: 104 }; z.ilerlet(p, { o: 106, h: 107, l: 105.5, c: 106 }, 10); assert.equal(p.stop, 104); z.fy.ana.alt = { f: 102 }; z.ilerlet(p, { o: 106, h: 107, l: 105.5, c: 106 }, 11); assert.equal(p.stop, 104, 'stop geri gevşemez');
});
test('akış onayı: AL yalnız net alıcı ≥ %5 iken; SAT etkilenmez; akış verisi yoksa kural eskisi gibi; kapatılabilir', () => {
  const l = []; for (const toh of [3, 5, 8, 13, 21]) { const z = new FyAlSat({ sn: 3600, akis: 0 }); seri(6000, toh, 100, 3600).forEach((b) => z.ekle(b)); if (z.islemler.filter((t) => t.yon > 0).length > 1) l.push(toh); }
  assert.ok(l.length, 'AL üreten tohum yok'); let satGoruldu = 0;
  for (const toh of l) {
    const dene = (ak, akis) => { const z = new FyAlSat(akis === undefined ? { sn: 3600 } : { sn: 3600, akis }); seri(6000, toh, 100, 3600).forEach((b) => z.ekle(ak === undefined ? b : { ...b, ak })); return z; }, oz = (z) => z.islemler.map((t) => [t.yon, t.gi, t.ci, t.R]);
    const k6 = dene(undefined); assert.deepEqual(oz(dene(0.2)), oz(k6), 'akış güçlü = eski kural'); assert.deepEqual(oz(dene(0.01, 0)), oz(k6), 'kapalıyken fark yok'); assert.deepEqual(oz(dene(0.05)), oz(k6), 'tam eşik yeter');
    const z = dene(0.0499); assert.equal(z.islemler.filter((t) => t.yon > 0).length, 0); assert.ok(z.elenen.some((e) => e.neden === 'akis')); const sat = k6.islemler.filter((t) => t.yon < 0).length; if (sat) { satGoruldu++; assert.ok(z.islemler.filter((t) => t.yon < 0).length >= sat, 'SAT akış şartı aramaz'); } assert.ok(z.islemler.every((t) => Math.abs(t.ak + 0.0499) < 1e-9));
  }
  assert.ok(satGoruldu > 0, 'SAT üreten tohum yok');
});
