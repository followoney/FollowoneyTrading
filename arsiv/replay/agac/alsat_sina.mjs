// uufuk al-sat sistemleri: ham hâli ve sahte sinyal süzgeçleriyle (GELİŞTİRME: BTC ETH SOL XRP 1s + 15d)
import { GR, hazirla, ozet, yaz } from '../iz/iz_sina.mjs';
const ema = (x, n) => { const k = 2 / (n + 1); let e = NaN; return x.map((v) => { if (!isFinite(v)) return e; e = isFinite(e) ? v * k + e * (1 - k) : v; return e; }); };
const wil = (x, n) => { let e = NaN, s = 0, c = 0; return x.map((v) => { if (!isFinite(v)) return NaN; if (c < n) { s += v; c++; e = s / c; return c === n ? e : NaN; } e = (e * (n - 1) + v) / n; return e; }); };
const sma = (x, n) => { let s = 0; return x.map((v, i) => { s += v; if (i >= n) s -= x[i - n]; return i >= n - 1 ? s / n : NaN; }); };
const kay = (x, n, f) => { const o = new Array(x.length).fill(NaN), q = []; for (let i = 0; i < x.length; i++) { while (q.length && f(x[i], x[q[q.length - 1]])) q.pop(); q.push(i); if (q[0] <= i - n) q.shift(); if (i >= n - 1) o[i] = x[q[0]]; } return o; };
const hhv = (x, n) => kay(x, n, (a, b) => a >= b), llv = (x, n) => kay(x, n, (a, b) => a <= b);
const rsi = (c, n) => { const u = c.map((v, i) => (i ? Math.max(0, v - c[i - 1]) : NaN)), d = c.map((v, i) => (i ? Math.max(0, c[i - 1] - v) : NaN)), a = wil(u, n), b = wil(d, n); return a.map((v, i) => (b[i] === 0 ? 100 : 100 - 100 / (1 + v / b[i]))); };
const std = (x, n) => { let s = 0, s2 = 0; return x.map((v, i) => { s += v; s2 += v * v; if (i >= n) { s -= x[i - n]; s2 -= x[i - n] ** 2; } return i >= n - 1 ? Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)) : NaN; }); };
const durumdan = (n, fn) => { const r = new Int8Array(n); let d = 0; for (let i = 0; i < n; i++) { const y = fn(i, d); if (y) d = y; r[i] = d; } return r; };
export const SIS = {
  // #85 / #489 Swing: kapanış önceki N tepenin üstü al, N dibin altı sat
  swing: (o, n) => { const r = hhv(o.H, n), s = llv(o.L, n); return durumdan(o.n, (i) => (i < n ? 0 : o.C[i] > r[i - 1] ? 1 : o.C[i] < s[i - 1] ? -1 : 0)); },
  // #489 kaplumbağa: 25 kırılım, 10 stop (stopta nakit)
  kaplumbaga: (o, n, m) => { const r = hhv(o.H, n), s = llv(o.L, n), r2 = hhv(o.H, m), s2 = llv(o.L, m), q = new Int8Array(o.n); let d = 0; for (let i = n; i < o.n; i++) { const c = o.C[i]; if (d > 0 && c < s2[i - 1]) d = 0; if (d < 0 && c > r2[i - 1]) d = 0; if (c > r[i - 1]) d = 1; else if (c < s[i - 1]) d = -1; q[i] = d; } return q; },
  // #64: kapanış 1, 11, 16, 21 mum önceki tepelerin en yükseğini geçerse al (seyrek kanal)
  seyrek: (o, k = 1) => { const d = (i, q) => i - Math.round(q * k) - 1; return durumdan(o.n, (i) => { if (i < 22 * k + 2) return 0; const a = [0, 10, 15, 20].map((q) => d(i, q)); return o.C[i] > Math.max(...a.map((q) => o.H[q])) ? 1 : o.C[i] < Math.min(...a.map((q) => o.L[q])) ? -1 : 0; }); },
  // Zigzagson: uçtan k × ATR% dönünce (kapanış)
  zigzagson: (o, k) => { const r = new Int8Array(o.n); let d = 0, hi = o.C[0], lo = o.C[0]; for (let i = 1; i < o.n; i++) { const c = o.C[i], e = Math.min(0.6, Math.max(1e-4, k * o.yz[i])); if (d >= 0 && c > hi) hi = c; if (d <= 0 && c < lo) lo = c; if (d >= 0 && c <= hi * Math.exp(-e)) { d = -1; lo = c; } else if (d <= 0 && c >= lo * Math.exp(e)) { d = 1; hi = c; } r[i] = d; } return r; },
  // QQE (#520): RSI üzerine MOST
  qqe: (o, n, m, f) => { const R = ema(ema(rsi(o.C, n), 2), m), R0 = ema(rsi(o.C, n), 2), tr = R0.map((v, i) => (i ? Math.abs(v - R0[i - 1]) : NaN)), a = wil(wil(tr, n), n); let s = NaN; return durumdan(o.n, (i, d) => { const x = R[i], b = a[i] * f; if (!isFinite(b) || !isFinite(x)) return 0; const p = s; if (!isFinite(p)) { s = x - b; return 1; } const up = x + b, dn = x - b; if (up < p) s = up; else if (x > p && R[i - 1] < p) s = dn; else if (dn > p) s = dn; else if (x < p && R[i - 1] > p) s = up; return x > s ? 1 : -1; }); },
  // WaveTrend (#530)
  wt: (o, n1, n2) => { const ap = o.C.map((c, i) => (o.H[i] + o.L[i] + c) / 3), e = ema(ap, n1), d = ema(ap.map((v, i) => Math.abs(v - e[i])), n1), w = ema(ap.map((v, i) => (d[i] > 0 ? (v - e[i]) / (0.015 * d[i]) : 0)), n2), w2 = sma(w, 4); return durumdan(o.n, (i) => (w[i] > w2[i] ? 1 : w[i] < w2[i] ? -1 : 0)); },
  // #301 dört göstergenin oyu: ≥2 al, ≤−2 sat
  oylama: (o) => { const a = ema(o.C, 9), b = ema(o.C, 18), r = rsi(o.C, 14), e1 = ema(o.C, 12), e2 = ema(o.C, 26), m = e1.map((v, i) => v - e2[i]), t = ema(m, 9), hh = hhv(o.H, 5), ll = llv(o.L, 5), k = o.C.map((c, i) => (hh[i] > ll[i] ? 100 * (c - ll[i]) / (hh[i] - ll[i]) : 50)), kd = sma(k, 3), dd = sma(kd, 3); return durumdan(o.n, (i) => { const s = (a[i] > b[i] ? 1 : -1) + (r[i] > 50 ? 1 : -1) + (t[i] < m[i] && m[i] > 0 ? 1 : -1) + (dd[i] < kd[i] && kd[i] > 20 ? 1 : -1); return s >= 2 ? 1 : s <= -2 ? -1 : 0; }); },
  // #205: MA13/50 ve sıkışma dışı (2 sapma > 1,5 ATR)
  sikisma: (o) => { const a = sma(o.C, 13), b = sma(o.C, 50), s = std(o.C, 20), tr = o.C.map((c, i) => (i ? Math.max(o.H[i], o.C[i - 1]) - Math.min(o.L[i], o.C[i - 1]) : o.H[i] - o.L[i])), t = sma(tr, 20); const r = new Int8Array(o.n); for (let i = 50; i < o.n; i++) r[i] = 2 * s[i] > 1.5 * t[i] ? (a[i] > b[i] ? 1 : -1) : r[i - 1] && (a[i] > b[i] ? 1 : -1) === r[i - 1] ? r[i - 1] : 0; return r; },
  ma: (o, n, m) => { const a = sma(o.C, n), b = sma(o.C, m); return durumdan(o.n, (i) => (a[i] > b[i] ? 1 : a[i] < b[i] ? -1 : 0)); },
  // AĞAÇORMAN (#443): yüzde renko; burada kutu = k × ATR% (her grafiğe uyar)
  agac: (o, k) => { let a = o.C[0], d = 0; const r = new Int8Array(o.n); for (let i = 1; i < o.n; i++) { const kt = k * o.yz[i] * o.C[i]; let y = 0; while (o.C[i] > a + kt) { a += kt; y = 1; } while (o.C[i] < a - kt) { a -= kt; y = -1; } if (y) d = y; r[i] = d; } return r; },
  // ARSI kırılımı (#416)
  arsi: (o, n, m) => { const R = rsi(o.C, n); let a = NaN; const A = o.C.map((c, i) => { const s = isFinite(R[i]) ? Math.abs(R[i] / 100 - 0.5) * 2 : NaN; a = isFinite(s) ? (isFinite(a) ? a + s * (c - a) : c) : a; return isFinite(a) ? a : c; }), h = hhv(A, m), l = llv(A, m); return durumdan(o.n, (i) => (i < m + n ? 0 : A[i] > h[i - 1] ? 1 : A[i] < l[i - 1] ? -1 : 0)); },
  // Ichimoku bulutu (#129)
  bulut: (o) => { const m = (n) => { const h = hhv(o.H, n), l = llv(o.L, n); return h.map((v, i) => (v + l[i]) / 2); }, s = m(26), t = m(9), b = m(52); return durumdan(o.n, (i) => { if (i < 80) return 0; const a1 = (s[i - 25] + t[i - 25]) / 2, a2 = b[i - 25], u = Math.max(a1, a2), l = Math.min(a1, a2); return o.C[i] > u ? 1 : o.C[i] < l ? -1 : 0; }); },
  // SuperTrend Td13 (#175)
  st13: (o, f) => { const up = o.C.map((c, i) => (o.H[i] + o.L[i]) / 2 + f * o.atr[i]), dn = o.C.map((c, i) => (o.H[i] + o.L[i]) / 2 - f * o.atr[i]), lu = llv(up, 13), hd = hhv(dn, 13); return durumdan(o.n, (i) => (i < 14 ? 0 : o.C[i] > lu[i] && o.C[i - 1] <= lu[i - 1] ? 1 : o.C[i] < hd[i] && o.C[i - 1] >= hd[i - 1] ? -1 : 0)); }
};
export const SUZ = {
  ham: (o, d) => d,
  yapi: (o, d) => d.map((x, i) => (x === o.yapi[i] ? x : 0)),
  itki: (o, d) => { const r = new Int8Array(o.n); let p = 0; for (let i = 1; i < o.n; i++) { if (p && d[i] !== p) p = 0; if (!p && d[i] && o.d[i] === d[i]) p = d[i]; r[i] = p; } return r; }
};
export const LISTE = [['swing 25', (o) => SIS.swing(o, 25)], ['swing 50', (o) => SIS.swing(o, 50)], ['swing 100', (o) => SIS.swing(o, 100)], ['kaplumbağa 25/10', (o) => SIS.kaplumbaga(o, 25, 10)], ['kaplumbağa 55/20', (o) => SIS.kaplumbaga(o, 55, 20)], ['seyrek #64', (o) => SIS.seyrek(o, 1)], ['seyrek ×3', (o) => SIS.seyrek(o, 3)], ['zigzagson 3', (o) => SIS.zigzagson(o, 3)], ['zigzagson 5', (o) => SIS.zigzagson(o, 5)], ['zigzagson 8', (o) => SIS.zigzagson(o, 8)], ['qqe 14 5', (o) => SIS.qqe(o, 14, 5, 2.618)], ['qqe 30 14', (o) => SIS.qqe(o, 30, 14, 4.236)], ['wavetrend 10 21', (o) => SIS.wt(o, 10, 21)], ['oylama #301', (o) => SIS.oylama(o)], ['sıkışma #205', (o) => SIS.sikisma(o)], ['ma 13/50', (o) => SIS.ma(o, 13, 50)], ['ağaçorman 3', (o) => SIS.agac(o, 3)], ['ağaçorman 5', (o) => SIS.agac(o, 5)], ['arsi 301/33', (o) => SIS.arsi(o, 301, 33)], ['arsi 14/33', (o) => SIS.arsi(o, 14, 33)], ['bulut #129', (o) => SIS.bulut(o)], ['st13 f3', (o) => SIS.st13(o, 3)]];
if (process.argv[1].endsWith('alsat_sina.mjs')) for (const g of ['GEL 1s', 'GEL 15d']) { const veri = GR[g].map(hazirla); console.log('== ' + g); for (const [ad, fn] of LISTE) { const on = new Map(veri.map((o) => [o, fn(o)])); for (const s in SUZ) yaz(ad + ' · ' + s, ozet(veri, (o) => SUZ[s](o, on.get(o)))); } }
