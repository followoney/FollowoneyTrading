import { hazirla, kos2, STR2, CIK2 } from './pz2.mjs'; import { yaz, ozet, kayMax, kayMin, m, kume } from './pz.mjs'; import { S } from './pz_sinav.mjs';
const T1 = Date.parse('2024-07-01') / 1000, V = hazirla('hep'), f = (s, i) => s.t0 + i * 3600 >= T1; for (const c of V) { c.P.h3 = kayMax(c.s.h, 72); c.P.l3 = kayMin(c.s.l, 72); }
console.log(V.length); const mom = (s, i) => { const k = i - 672; return k >= 0 && s.c[k] > 0 ? Math.log(s.c[i] / s.c[k]) : NaN; };
Object.assign(CIK2, { 'C iz72': { iz: 72 }, 'G iz48': { iz: 48 }, 'H 1.5R': { hedef: 1.5, azami: 240 }, 'J ½1R+iz96': { yari: 1, iz: 96 }, 'K ½1.5R+iz48': { yari: 1.5, iz: 48 } });
const at = (s, P, i, y, k) => s.c[i] * (1 - y * k * P.atr[i]);
// 1) çıkışlar
for (const k of ['sikisma', 'dagitim', 'toplama']) for (const c of ['A 2R', 'B ½1R+iz48', 'C iz72', 'D 1R', 'F 3R', 'E 24s', 'J ½1R+iz96', 'K ½1.5R+iz48']) { STR2.__x = S[k][1]; yaz(k + ' ' + c, kos2(V, '__x', c, f)); }
// 2) stop genişliği
for (const k of ['sikisma', 'dagitim', 'toplama']) for (const w of [2, 4, 5]) { STR2.__x = (s, P, i) => { const q = S[k][1](s, P, i); return q ? { y: q.y, stop: at(s, P, i, q.y, w) } : null; }; yaz(k + ' stop ' + w + 'ATR', kos2(V, '__x', 'B ½1R+iz48', f)); }
// 3) süzgeçler
const suz = { 'mom28 aynı': (s, P, i, y) => mom(s, i) * y > 0, 'mom28 ters': (s, P, i, y) => mom(s, i) * y < 0, 'BTC trend aynı': (s, P, i, y) => P.bt[i] * y > 0, 'BTC trend ters': (s, P, i, y) => P.bt[i] * y < 0, 'BTC24s aynı': (s, P, i, y) => P.b24[i] * y > 0.01, 'BTC24s düz': (s, P, i, y) => Math.abs(P.b24[i]) <= 0.01, 'BTC24s ters': (s, P, i, y) => P.b24[i] * y < -0.01, 'akış>.2': (s, P, i, y) => P.d[i] * y > 0.2 * s.v[i], 'akış .1-.2': (s, P, i, y) => P.d[i] * y <= 0.2 * s.v[i], 'v>4': (s, P, i) => s.v[i] > 4 * P.vo[i - 1], 'v<=4': (s, P, i) => s.v[i] <= 4 * P.vo[i - 1], 'gün>50M': (s, P, i) => P.gun[i] > 5e7, 'gün 10-25M': (s, P, i) => P.gun[i] < 2.5e7, 'mumATR>2': (s, P, i) => P.tr[i] > 2 * P.atr[i], 'mumATR<1.2': (s, P, i) => P.tr[i] < 1.2 * P.atr[i] };
for (const k of ['sikisma', 'dagitim', 'toplama']) for (const z of Object.keys(suz)) { STR2.__x = (s, P, i) => { const q = S[k][1](s, P, i); return q && suz[z](s, P, i, q.y) ? q : null; }; yaz(k + ' | ' + z, kos2(V, '__x', 'B ½1R+iz48', f)); }
