import { GR, hazirla, ozet, yaz } from '../iz/iz_sina.mjs';
import { SUZ } from './alsat_sina.mjs';
const FN = {
  asil: (o, k) => { let a = o.C[0], d = 0; const r = new Int8Array(o.n); for (let i = 1; i < o.n; i++) { const kt = k * o.yz[i] * o.C[i]; let y = 0; while (o.C[i] > a + kt) { a += kt; y = 1; } while (o.C[i] < a - kt) { a -= kt; y = -1; } if (y) d = y; r[i] = d; } return r; },
  v1: (o, k) => { let a = o.C[0], d = 0; const r = new Int8Array(o.n); for (let i = 1; i < o.n; i++) { const kt = k * o.yz[i] * o.C[i]; let y = 0; while (o.C[i] > a + kt) { a += kt; y = 1; } while (o.C[i] < a - kt) { a -= kt; y = -1; } if (y && y !== d) a = o.C[i]; if (y) d = y; r[i] = d; } return r; },
  v4: (o, k) => { let a = o.C[0], d = 0; const r = new Int8Array(o.n); for (let i = 1; i < o.n; i++) { const kt = k * o.yz[i] * o.C[i]; if (o.C[i] > a + kt) { a = o.C[i]; d = 1; } else if (o.C[i] < a - kt) { a = o.C[i]; d = -1; } r[i] = d; } return r; } };
for (const g of process.argv[3].split(',')) { const veri = GR[g].map(hazirla); console.log('== ' + g); for (const [ad, fn] of Object.entries(FN)) for (const k of [4, 5, 6]) { if (ad === 'asil' && k !== 5) continue; const on = new Map(veri.map((o) => [o, fn(o, k)])); for (const s of k === 5 ? ['ham', 'itki'] : ['itki']) yaz(ad + ' k' + k + ' · ' + s, ozet(veri, (o) => SUZ[s](o, on.get(o)))); } }
