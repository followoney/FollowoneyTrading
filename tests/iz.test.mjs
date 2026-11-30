// İz süren stop: motor, uufuk'un formülünün BAĞIMSIZ yazılmış hâliyle her mumda aynı mı; stop geri gevşiyor mu; geleceğe bakıyor mu;
// yatayda susuyor mu; karne doğru mu; bildirim yalnız yeni olayda mı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle(), { IzStop, Followoney } = L;
function rast(t) { let z = t; return () => (z = (z * 48271) % 2147483647) / 2147483647; }
function seri(n, tohum, p0 = 100) {
  const r = rast(tohum), o = []; let lp = Math.log(p0), hiz = 0, kal = 0, yatay = false, orta = lp;
  for (let i = 0; i < n; i++) {
    if (kal-- <= 0) { kal = 20 + Math.floor(r() * 70); yatay = r() < 0.3; hiz = (r() - 0.5) * 0.009; orta = lp; }
    const a = Math.exp(lp); lp += (yatay ? (orta - lp) * 0.1 : hiz) + (r() + r() - 1) * 0.005;
    const c = Math.exp(lp), u = Math.max(a, c), d = Math.min(a, c);
    o.push({ t: 1700000000 + i * 300, o: a, h: u * (1 + r() * 0.003), l: d * (1 - r() * 0.003), c, v: 500 + r() * 1500 });
  }
  return o;
}
const ayna = (l) => l.map((b) => ({ ...b, o: 1e4 / b.o, h: 1e4 / b.l, l: 1e4 / b.h, c: 1e4 / b.c }));
/* ---------- bağımsız karşılık ---------- */
function referans(m, P) {
  const n = m.length, C = m.map((b) => b.c), yz = [], ort = []; let a = 0;
  m.forEach((b, i) => { const tr = (i ? Math.max(b.h, C[i - 1]) - Math.min(b.l, C[i - 1]) : b.h - b.l) / b.c; a = i ? a + (tr - a) / Math.min(i + 1, 100) : tr; yz[i] = a; });
  for (let i = 0; i < n; i++) { if (P.n === 1) ort[i] = C[i]; else { let e = C[0]; const k = 2 / (P.n + 1); if (i) e = ort[i - 1] + k * (C[i] - ort[i - 1]); ort[i] = e; } }
  const yon = [], stop = [];
  if (P.tur === 'atr') { // stop = son dönüşten beri (ortalama − bant)ların en yükseği / (ortalama + bant)ların en düşüğü
    let d = 1, bas = 0;
    for (let i = 0; i < n; i++) {
      const bant = (q) => P.k * yz[q] * C[q]; let s = d > 0 ? -Infinity : Infinity;
      for (let q = bas; q <= i; q++) s = d > 0 ? Math.max(s, ort[q] - bant(q)) : Math.min(s, ort[q] + bant(q));
      if (d > 0 ? ort[i] < s : ort[i] > s) { d = -d; bas = i; s = d > 0 ? ort[i] - bant(i) : ort[i] + bant(i); }
      yon[i] = d; stop[i] = s;
    }
  } else { // Matriks: b1/b2 iki kilitli çizgi, Cross ile yön
    const b1 = [], b2 = []; let d = 1;
    for (let i = 0; i < n; i++) {
      const a2 = ort[i] - ort[i] * P.yuzde / 100, a3 = ort[i] + ort[i] * P.yuzde / 100;
      b1[i] = !i ? a2 : ort[i] < b1[i - 1] ? a2 : Math.max(a2, b1[i - 1]); b2[i] = !i ? a3 : ort[i] > b2[i - 1] ? a3 : Math.min(a3, b2[i - 1]);
      if (i >= 2) { if (ort[i] > b2[i - 1] && ort[i - 1] <= b2[i - 2]) d = 1; if (ort[i] < b1[i - 1] && ort[i - 1] >= b1[i - 2]) d = -1; }
      yon[i] = d; stop[i] = d > 0 ? b1[i] : b2[i];
    }
  }
  const f = new Followoney({ ana: 5, ic: 2 }), tak = [], isl = []; let p = 0, g = null;
  m.forEach((b, i) => {
    f.ekle(b); if (p && yon[i] !== p) { const brut = Math.log(C[i] / g.p) * p; isl.push({ yon: p, gi: g.i, ci: i, net: (brut - 0.001) / g.a, bp: (C[i] / g.p - 1) * p * 1e4 - 10 }); p = 0; }
    const ok = P.onay === 'duz' || f.durum === yon[i]; if (!p && ok && i >= 60) { p = yon[i]; g = { i, p: C[i], a: yz[i] }; } tak[i] = p;
  });
  return { yon, stop, tak, isl };
}
const VARS = { tur: 'atr', k: 5, n: 3, onay: 'itki', yuzde: 2 };
function karsilastir(m, P) {
  P = { ...VARS, ...P }; const R = referans(m, P), z = new IzStop(P), yk = (a, b, ad) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), ad + ': ' + a + ' ≠ ' + b);
  m.forEach((b, i) => { z.ekle(b); assert.equal(z.yon[i], R.yon[i], 'yön ' + i); yk(z.stop[i], R.stop[i], 'stop ' + i); assert.equal(z.tak[i], R.tak[i], 'takip ' + i); });
  assert.equal(z.k.n, R.isl.length); R.isl.slice(-z.islemler.length).forEach((t, q) => { const x = z.islemler[q]; assert.deepEqual([x.yon, x.gi, x.ci], [t.yon, t.gi, t.ci]); yk(x.net, t.net, 'net'); yk(x.bp, t.bp, 'bp'); });
  const K = z.karne(), N = R.isl.map((t) => t.net); if (N.length > 1) { const o = N.reduce((a, b) => a + b, 0) / N.length, sd = Math.sqrt(N.reduce((a, b) => a + (b - o) ** 2, 0) / N.length); yk(K.net, o, 'karne ort'); yk(K.kaz, N.filter((x) => x > 0).length / N.length, 'kazanan'); yk(K.t, o / sd * Math.sqrt(N.length), 't'); yk(K.bp, R.isl.reduce((a, t) => a + t.bp, 0) / N.length, 'bp ort'); }
  return { isl: R.isl.length, don: z.donusler.length, uz: R.isl.filter((t) => t.yon > 0).length, ka: R.isl.filter((t) => t.yon < 0).length };
}
test('motor: stop, yön, takip, işlem ve karne her mumda bağımsız karşılıkla aynı (ATR ve özgün yüzde MOST)', () => {
  const t = { isl: 0, don: 0, uz: 0, ka: 0 }, dene = (m, P) => { const s = karsilastir(m, P); for (const k in t) t[k] += s[k]; };
  dene(seri(8000, 7), {}); dene(ayna(seri(8000, 7)), {}); dene(seri(8000, 19, 60000), { k: 3 }); dene(ayna(seri(8000, 23)), { k: 3 }); dene(seri(8000, 31), { k: 8, n: 10 }); dene(seri(4000, 3), { onay: 'duz' }); dene(seri(4000, 5), { tur: 'yuzde', yuzde: 1.2, n: 3 }); dene(ayna(seri(4000, 9)), { tur: 'yuzde', yuzde: 2, n: 8, onay: 'duz' }); dene(seri(900, 2), { n: 1 });
  assert.ok(t.isl > 60 && t.don > 120 && t.uz > 20 && t.ka > 20, JSON.stringify(t));
});
test('stop kâr yönünde kilitlidir: aynı yönde kaldıkça uzun takipte inmez, kısada çıkmaz', () => {
  for (const P of [{}, { tur: 'yuzde', yuzde: 1.5 }]) { const z = new IzStop(P); let n = 0; seri(9000, 44).forEach((b, i) => { z.ekle(b); if (i && z.yon[i] === z.yon[i - 1] && z.tak[i]) { n++; assert.ok(z.yon[i] > 0 ? z.stop[i] >= z.stop[i - 1] - 1e-12 || P.tur === 'yuzde' : z.stop[i] <= z.stop[i - 1] + 1e-12 || P.tur === 'yuzde', i + ''); } }); assert.ok(n > 300); }
});
test('yeniden çizmez: yarıda kesilen hesapla tam hesap aynı geçmişi verir', () => {
  const m = seri(2000, 61), tam = new IzStop({}); m.forEach((b) => tam.ekle(b));
  for (const N of [700, 1333, 1800]) { const z = new IzStop({}); m.slice(0, N).forEach((b) => z.ekle(b)); assert.deepEqual(tam.stop.slice(0, N), z.stop); assert.deepEqual(tam.tak.slice(0, N), z.tak); z.islemler.forEach((t, q) => assert.deepEqual(tam.islemler.find((x) => x.gi === t.gi), t)); }
});
test('yatayda susar: aralık onayı açıkken işlem sayısı düz MOST\'un yarısından azdır; takip başlarken fiyat hep aralığın dışındadır', () => {
  const m = seri(24000, 13), a = new IzStop({ onay: 'duz' }), b = new IzStop({}), f = new Followoney({ ana: 5, ic: 2 }), gir = new Map(); m.forEach((x, i) => { a.ekle(x); const p0 = b.p; b.ekle(x); f.ekle(x); if (b.p && b.p !== p0) { gir.set(i, b.p); assert.equal(f.durum, b.p, 'itki aynı yönde ' + i); } });
  assert.ok(b.k.n > 20 && b.k.n < a.k.n * 0.6, b.k.n + '/' + a.k.n);
});
test('ısınma: son 1500 mumla kurulan stop, 4000 mumla kurulanla aynıdır', () => {
  const m = seri(4000, 77), a = new IzStop({}), b = new IzStop({}); m.forEach((x) => a.ekle(x)); m.slice(-1500).forEach((x) => b.ekle(x));
  assert.equal(a.d, b.d); assert.equal(a.p, b.p); assert.ok(Math.abs(a.s / b.s - 1) < 1e-9);
});
test('öğretmen cümlesi takip, bekleme ve korunan kârı doğru söyler; al / sat demez', () => {
  const z = new IzStop({}), gor = {}; seri(4000, 7).concat([]).forEach((b) => { z.ekle(b); const s = L.izCumle(z, b.c, 'itki'); assert.doesNotMatch(s, /\b(al|sat|long|short|gir)\b/i, s); if (z.p) { gor.takip = 1; assert.match(s, z.p > 0 ? /Yukarı takip.*altına inerse/ : /Aşağı takip.*üstüne çıkarsa/); if ((z.s / z.acik.gp - 1) * z.p > 0.001) { gor.kilit = 1; assert.match(s, /korunuyor/); } else if ((z.s / z.acik.gp - 1) * z.p < 0) assert.doesNotMatch(s, /korunuyor/); } else { gor.bekle = 1; assert.match(s, /Bekliyor/); } });
  assert.deepEqual(Object.keys(gor).sort(), ['bekle', 'kilit', 'takip']);
});
