import { GR, hazirla, islemler } from '../iz/iz_sina.mjs';
import { SUZ } from './alsat_sina.mjs';
const v4 = (o, k) => { let a = o.C[0], d = 0; const r = new Int8Array(o.n); for (let i = 1; i < o.n; i++) { const kt = k * o.yz[i] * o.C[i]; if (o.C[i] > a + kt) { a = o.C[i]; d = 1; } else if (o.C[i] < a - kt) { a = o.C[i]; d = -1; } r[i] = d; } return r; };
const Y = {}, YN = { 1: [], '-1': [] }; let enK = 0; const ornek = {};
for (const g of ['GEL 1s', 'A', 'B']) { for (const f of GR[g]) { const o = hazirla(f), L = islemler(o, SUZ.itki(o, v4(o, 5))); if (!ornek.k) { ornek.k = Object.keys(L[0]); console.log(ornek.k, JSON.stringify(L[0])); } let k = 0; for (const x of L) { const y = new Date(x.t * 1000).getUTCFullYear(); if (g !== 'B') (Y[y] = Y[y] || []).push(x); (YN[x.y ?? x.yon] = YN[x.y ?? x.yon] || []).push(x.a); if (x.a <= 0) { k++; enK = Math.max(enK, k); } else k = 0; } } }
const or = (v) => v.reduce((a, b) => a + b, 0) / v.length;
for (const y in Y) console.log(y, Y[y].length, 'ATR', or(Y[y].map((x) => x.a)).toFixed(2), 'bp', Y[y][0].bp !== undefined ? or(Y[y].map((x) => x.bp)).toFixed(0) : '', 'kaz %' + (100 * Y[y].filter((x) => x.a > 0).length / Y[y].length).toFixed(0));
for (const y in YN) if (YN[y].length) console.log('yön', y, YN[y].length, or(YN[y]).toFixed(2)); console.log('en uzun kayıp', enK);
