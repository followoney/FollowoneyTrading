// ön kayıtlı sınav: S1..S6, geliştirme (gel) / sınav 1 (b) / sınav 2 (eski)
import { hazirla, kos2, STR2, CIK2, ekOzel } from './pz2.mjs'; import { yaz, ozet, m } from './pz.mjs';
const SP = process.argv[2], T1 = Date.parse('2024-07-01') / 1000;
const at = (s, P, i, y) => s.c[i] * (1 - y * 3 * P.atr[i]);
const top = (x, a, b) => { let t = 0; for (let q = a; q <= b; q++) t += x[q]; return t; }, kMax = (x, a, b) => { let u = -Infinity; for (let q = a; q <= b; q++) u = Math.max(u, x[q]); return u; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
export const S = {
  alici: ['B ½1R+iz48', (s, P, i) => s.c[i] > P.h7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && P.d[i] > 0.15 * s.v[i] ? { y: 1, stop: at(s, P, i, 1) } : null],
  sessiz: ['B ½1R+iz48', (s, P, i) => P.atr[i] < 0.012 && s.c[i] > P.h7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && (s.c[i] - s.l[i]) / (s.h[i] - s.l[i] || 1) >= 0.7 && P.d[i] > 0 ? { y: 1, stop: at(s, P, i, 1) } : null],
  toplama: ['B ½1R+iz48', (s, P, i) => { const h = P.h3[i - 1], l = P.l3[i - 1]; if (!(s.c[i] > h && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] > 0) || (h - l) / s.c[i] > 14 * P.atr[i]) return null; return top(P.d, i - 72, i - 1) >= 0.03 * top(s.v, i - 72, i - 1) ? { y: 1, stop: at(s, P, i, 1) } : null; }],
  cokus: ['E 24s', (s, P, i) => P.l1[i] / P.h2[i] - 1 <= -0.2 && s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0.1 * s.v[i] ? { y: 1, stop: at(s, P, i, 1) } : null],
  sikisma: ['B ½1R+iz48', (s, P, i) => { const y = s.c[i] > P.mu[i] && s.c[i] > P.h2[i - 1] ? 1 : s.c[i] < P.mi[i] && s.c[i] < P.l2[i - 1] ? -1 : 0; if (!y || !(s.v[i] > 2 * P.vo[i - 1]) || !(P.d[i] * y > 0.1 * s.v[i])) return null; return kMin(P.ma, i - 24, i - 1) <= Math.max(0.8 * P.atr[i], 0.012) ? { y, stop: at(s, P, i, y) } : null; }],
  dagitim: ['B ½1R+iz48', (s, P, i) => { const h = P.h3[i - 1], l = P.l3[i - 1]; if (!(s.c[i] < l && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] < 0) || (h - l) / s.c[i] > 14 * P.atr[i]) return null; return top(P.d, i - 72, i - 1) <= -0.06 * top(s.v, i - 72, i - 1) ? { y: -1, stop: at(s, P, i, -1) } : null; }],
  'kontrol AL': ['B ½1R+iz48', (s, P, i) => ((i * 2654435761 + s.n * 97) >>> 0) % 300 === 0 ? { y: 1, stop: at(s, P, i, 1) } : null],
  'kontrol SAT': ['B ½1R+iz48', (s, P, i) => ((i * 2654435761 + s.n * 97) >>> 0) % 300 === 7 ? { y: -1, stop: at(s, P, i, -1) } : null],
};
if (process.argv[1].endsWith('pz_sinav.mjs')) {
  const { kayMax, kayMin } = await import('./pz.mjs'); const sonuc = {};
  for (const mod of (process.argv[3] || 'gel').split(',')) {
    const V = hazirla(mod); for (const c of V) { c.P.h3 = kayMax(c.s.h, 72); c.P.l3 = kayMin(c.s.l, 72); }
    console.log('== ' + mod, 'coin', V.length); const f = mod === 'eski' ? (s, i) => s.t0 + i * 3600 < T1 : (s, i) => s.t0 + i * 3600 >= T1;
    for (const k of Object.keys(S)) { STR2.__x = S[k][1]; const R = kos2(V, '__x', S[k][0], f); yaz(k, R); if (k === 'sikisma') { yaz(k + ' AL', R.filter((r) => r.y > 0)); yaz(k + ' SAT', R.filter((r) => r.y < 0)); } const z = ozet(R); sonuc[mod + ':' + k] = z && [z.n, Math.round(z.kaz), +z.R.toFixed(3), +z.t.toFixed(2)]; }
  }
  if (process.argv[4]) (await import('node:fs')).writeFileSync(SP + '/' + process.argv[4], JSON.stringify(sonuc, null, 1));
}
