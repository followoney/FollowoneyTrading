import { motoruYukle } from 'file:///C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/birlestir.mjs';
import { oku, ozel, sim, kayMax, kayMin, kayOrt } from './pz.mjs'; import { ekOzel } from './pz2.mjs';
const SP = process.argv[2]; const L = motoruYukle(), TR = L.tarama;
const B = oku('BTCUSDT', '1h'), bo = kayOrt(B.c, 1200), top = (x, a, b) => { let t = 0; for (let q = a; q <= b; q++) t += x[q]; return t; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
let es = 0, fark = 0, cik = 0, cf = 0; const say = {};
for (const sem of ['SOLUSDT', 'DOGEUSDT', 'XRPUSDT', 'SUIUSDT', 'WIFUSDT', 'ENAUSDT', 'TIAUSDT', 'ARBUSDT', 'LINKUSDT', 'AVAXUSDT']) {
  const s = oku(sem, '1h'); if (!s) continue; const P = ekOzel(s, ozel(s)); P.h3 = kayMax(s.h, 72); P.l3 = kayMin(s.l, 72); const kay = Math.round((s.t0 - B.t0) / 3600), l = []; for (let i = 0; i < s.n; i++) l.push({ t: s.t0 + i * 3600, o: s.o[i], h: s.h[i], l: s.l[i], c: s.c[i], v: s.v[i], tb: s.tb[i] });
  for (let i = s.n - 9000; i < s.n; i++) { if (i < 800) continue; const q = i + kay, b24 = Math.log(B.c[q] / B.c[q - 24]), bt = B.c[q] > bo[q] ? 1 : -1; if (P.gun[i] < 2.5e7) continue;
    const bek = []; { const y = s.c[i] > P.mu[i] && s.c[i] > P.h2[i - 1] ? 1 : s.c[i] < P.mi[i] && s.c[i] < P.l2[i - 1] ? -1 : 0; if (y && s.v[i] > 2 * P.vo[i - 1] && P.d[i] * y > 0.12 * s.v[i] && b24 * y >= -0.01 && kMin(P.ma, i - 24, i - 1) <= 1.5 * P.atr[i]) bek.push('sikisma' + y); }
    { const h = P.h3[i - 1], a = P.l3[i - 1], en = (h - a) / s.c[i] <= 14 * P.atr[i], r = top(P.d, i - 72, i - 1) / top(s.v, i - 72, i - 1); if (s.c[i] < a && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] < 0 && en && r <= -0.06) bek.push('dagitim-1'); if (s.c[i] > h && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] > 0 && en && bt > 0 && r >= 0.03) bek.push('toplama1'); }
    if (!(s.v[i] > 1.4 * P.vo[i - 1])) continue; // hız: motor da 1,5 altını eler
    const w = l.slice(i - 419, i + 1), g = TR.tara(w, null, { b24, bt }), gel = g.map((x) => x.s + x.yon);
    bek.sort(); gel.sort(); if (bek.join() === gel.join()) { es++; bek.forEach((x) => say[x] = (say[x] || 0) + 1); } else { fark++; if (fark < 8) console.log(sem, i, bek.join(), '|', gel.join(), P.atr[i], g[0] && g[0].M.atr); }
    for (const x of g) { const A = sim(s, P, i, x.yon, x.stop, { hedef: 2, azami: 168 }); if (!A) continue; const T = { yon: x.yon, p: x.p, stop: x.stop, r: x.r, cikis: 'h2' }; let z = null, j = i; while (!z && ++j < s.n) z = TR.ilerlet(T, l[j]); if (!z) continue; cik++; const R = A.g / A.rb; if (Math.abs(R - z.R) > 1e-6 || A.j !== j) { cf++; if (cf < 4) console.log('çıkış', sem, i, R, z.R, A.j, j); } } } }
console.log('aynı', es, 'fark', fark, 'çıkış', cik, 'çıkış farkı', cf, JSON.stringify(say)); L.durdur && L.durdur();
