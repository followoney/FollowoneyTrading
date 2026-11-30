// Bütün piyasa: Binance USDT vadeli, 1s mum + alıcı hacmi. Bağımsız stratejiler. Geleceğe bakmaz; giriş kapanışta.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const SP = process.argv[2];
export function oku(sem, tf = '1h') { const f = SP + '/bn' + tf + '/' + sem + '.bin'; if (!existsSync(f)) return null; const b = readFileSync(f), t0 = b.readDoubleLE(0), a = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length)), n = a.length / 6, sn = { '5m': 300, '15m': 900, '1h': 3600 }[tf]; const k = (q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = a[i * 6 + q]; return x; }; const s = { sem, t0, n, sn, o: k(0), h: k(1), l: k(2), c: k(3), v: k(4), tb: k(5) }; for (let i = 1; i < n; i++) if (!(s.c[i] > 0)) { s.o[i] = s.h[i] = s.l[i] = s.c[i] = s.c[i - 1]; s.v[i] = 0; s.tb[i] = 0; } return s; }
export const semboller = (tf = '1h') => readdirSync(SP + '/bn' + tf).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4));
// kayan yardımcılar
export const kayMax = (x, n) => { const q = [], o = new Float64Array(x.length); for (let i = 0; i < x.length; i++) { while (q.length && x[q[q.length - 1]] <= x[i]) q.pop(); q.push(i); if (q[0] <= i - n) q.shift(); o[i] = x[q[0]]; } return o; };
export const kayMin = (x, n) => { const y = kayMax(x.map((v) => -v), n); return y.map((v) => -v); };
export const kayOrt = (x, n) => { const o = new Float64Array(x.length); let t = 0; for (let i = 0; i < x.length; i++) { t += x[i]; if (i >= n) t -= x[i - n]; o[i] = t / Math.min(i + 1, n); } return o; };
export const kayStd = (x, n) => { const o = new Float64Array(x.length); let t = 0, t2 = 0; for (let i = 0; i < x.length; i++) { t += x[i]; t2 += x[i] * x[i]; if (i >= n) { t -= x[i - n]; t2 -= x[i - n] * x[i - n]; } const m = Math.min(i + 1, n), a = t / m; o[i] = Math.sqrt(Math.max(0, t2 / m - a * a)); } return o; };
/** özellikler: hepsi i. mum kapanışında bilinir */
export function ozel(s) {
  const n = s.n, tr = new Float64Array(n), d = new Float64Array(n), r = new Float64Array(n); for (let i = 0; i < n; i++) { const pc = i ? s.c[i - 1] : s.o[i]; tr[i] = (Math.max(s.h[i], pc) - Math.min(s.l[i], pc)) / s.c[i]; d[i] = 2 * s.tb[i] - s.v[i]; r[i] = i ? Math.log(s.c[i] / pc) : 0; }
  const g = Math.round(86400 / s.sn), P = { atr: new Float64Array(n), tr, d, r, g }; let a = tr[0]; for (let i = 0; i < n; i++) { a += (tr[i] - a) / Math.min(i + 1, 48); P.atr[i] = a; }
  P.vo = kayOrt(s.v, 7 * g); P.ds = kayStd(d, 7 * g); P.rs = kayStd(r, 7 * g); P.h1 = kayMax(s.h, g); P.l1 = kayMin(s.l, g); P.h2 = kayMax(s.h, 2 * g); P.l2 = kayMin(s.l, 2 * g); P.h7 = kayMax(s.h, 7 * g); P.l7 = kayMin(s.l, 7 * g); P.h30 = kayMax(s.h, 30 * g); P.l30 = kayMin(s.l, 30 * g);
  P.genis = new Float64Array(n); for (let i = 0; i < n; i++) P.genis[i] = (P.h2[i] - P.l2[i]) / s.c[i]; // 2 günlük aralık genişliği
  P.gen30 = kayMin(P.genis, 30 * g); P.gun = P.vo.map((x) => x * g); // günlük dolar hacmi
  return P;
}
/** çıkış benzetimi. P: {stopATR|stop fiyat, hedef R (yarı), iz: 'don' (n mum en düşük) | 'yok', azami mum} → net R */
export function sim(s, P, i, y, stop, C) {
  const c = s.c[i], r = (c - stop) * y; if (!(r > 0)) return null; const rb = r / c; let st = stop, yari = C.yari ? 0 : -1, top = 0; const h1 = c + y * r * (C.yari || 1), hs = C.hedef ? c + y * r * C.hedef : NaN; let son = Math.min(s.n - 1, i + (C.azami || 100000));
  for (let j = i + 1; j <= son; j++) {
    if (y > 0 ? s.l[j] <= st : s.h[j] >= st) { const p = y > 0 ? Math.min(s.o[j], st) : Math.max(s.o[j], st), o = yari > 0 ? (top + p) / 2 : p; return { j, g: (o / c - 1) * y, rb }; }
    if (C.hedef && (y > 0 ? s.h[j] >= hs : s.l[j] <= hs)) { const o = yari > 0 ? (top + hs) / 2 : hs; return { j, g: (o / c - 1) * y, rb }; }
    if (yari === 0 && (y > 0 ? s.h[j] >= h1 : s.l[j] <= h1)) { yari = 1; top = h1; if (C.be !== 0) st = c; }
    if (C.iz && (yari !== 0)) { const a = j - C.iz + 1; let u = y > 0 ? Infinity : -Infinity; for (let q = Math.max(i, a); q <= j; q++) u = y > 0 ? Math.min(u, s.l[q]) : Math.max(u, s.h[q]); if (j - i >= C.iz / 4 && (s.c[j] - u) * y > 0) st = y > 0 ? Math.max(st, u) : Math.min(st, u); }
    if (C.avize && yari !== 0) { if (P.__u === undefined || P.__i !== i) { P.__i = i; P.__u = c; } P.__u = y > 0 ? Math.max(P.__u, s.h[j]) : Math.min(P.__u, s.l[j]); const u = P.__u * (1 - y * C.avize * P.atr[j]); st = y > 0 ? Math.max(st, u) : Math.min(st, u); }
  }
  const p = s.c[son], o = yari > 0 ? (top + p) / 2 : p; return { j: son, g: (o / c - 1) * y, rb };
}
export const m = (a) => { let t = 0; for (const x of a) t += x; return t / (a.length || 1); };
/** hafta kümeli t */
export function kume(R) { const mm = m(R.map((r) => r.R)), g = new Map(); for (const r of R) { const k = Math.floor(r.t / 604800); g.set(k, (g.get(k) || 0) + r.R - mm); } let v = 0; for (const x of g.values()) v += x * x; return mm / (Math.sqrt(v) / R.length); }
export const maliyet = (gun) => (gun > 5e7 ? 0.0012 : gun > 1.5e7 ? 0.0016 : 0.0024);
export function ozet(R) { if (!R.length) return null; const x = R.map((r) => r.R); return { n: R.length, kaz: 100 * x.filter((v) => v > 0).length / x.length, R: m(x), bp: 1e4 * m(R.map((r) => r.g)), t: kume(R), rb: 1e4 * m(R.map((r) => r.rb)) }; }
export const yaz = (ad, R) => { const z = ozet(R); if (!z || z.n < 20) return console.log('  ' + ad.padEnd(40), R.length); const y = (a, b) => { const q = R.filter((r) => r.t >= Date.parse(a) / 1000 && r.t < Date.parse(b) / 1000); return q.length > 9 ? m(q.map((r) => r.R)).toFixed(2) : '-'; }; console.log('  ' + ad.padEnd(40), String(z.n).padStart(6), '%' + z.kaz.toFixed(0), 'net', z.R.toFixed(3).padStart(6) + 'R', 't', z.t.toFixed(1).padStart(5), z.bp.toFixed(0).padStart(4) + 'bp', 'risk ' + z.rb.toFixed(0), '| 23 ' + y('2023-01-01', '2024-01-01'), '24 ' + y('2024-01-01', '2025-01-01'), '25 ' + y('2025-01-01', '2026-01-01'), '26 ' + y('2026-01-01', '2027-01-01')); };
