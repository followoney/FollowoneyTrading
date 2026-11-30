// ikinci tur: bağımsız stratejiler + panel (bütün coinler arası sıra) + uufuk #356, #405
import { oku, semboller, ozel, sim, yaz, maliyet, kayMax, kayMin, kayOrt, m, ozet } from './pz.mjs';
const SP = process.argv[2], MOD = process.argv[3] || 'gel', SEC = (process.argv[4] || '').split(',').filter(Boolean), TF = '1h';
const btc = oku('BTCUSDT', TF), G = 24, T1 = Date.parse('2024-07-01') / 1000;
const btcG = new Float64Array(btc.n), btcO = kayOrt(btc.c, 24 * 50); for (let i = G; i < btc.n; i++) btcG[i] = Math.log(btc.c[i] / btc.c[i - G]);
const kay = (s) => Math.round((s.t0 - btc.t0) / 3600);
const wma = (x, n) => { const o = new Float64Array(x.length); let t = 0, w = 0; const b = n * (n + 1) / 2; for (let i = 0; i < x.length; i++) { if (i < n) { t += x[i]; w += x[i] * (i + 1); o[i] = w / ((i + 1) * (i + 2) / 2); } else { w += n * x[i] - t; t += x[i] - x[i - n]; o[i] = w / b; } } return o; };
const kMax = (x, a, b) => { let u = -Infinity; for (let q = a; q <= b; q++) u = Math.max(u, x[q]); return u; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
export function ekOzel(s, P) {
  const n = s.n, pv = new Float64Array(n); for (let i = 0; i < n; i++) pv[i] = s.c[i] * s.v[i];
  const o = (x, k) => kayOrt(x, k); const a = o(pv, G), b = o(s.v, G); P.vw = a.map((x, i) => x / (b[i] || 1)); // 24s VWAP
  P.vo30 = o(s.v, 30 * G); P.v1 = o(s.v, 3); P.vg = o(s.v, G); P.dg = o(P.d, G);
  const w = [55, 89, 144, 233].map((k) => wma(s.c, k)); P.ma = new Float64Array(n); P.mu = new Float64Array(n); P.mi = new Float64Array(n); for (let i = 0; i < n; i++) { const u = Math.max(w[0][i], w[1][i], w[2][i], w[3][i]), l = Math.min(w[0][i], w[1][i], w[2][i], w[3][i]); P.mu[i] = u; P.mi[i] = l; P.ma[i] = (u - l) / s.c[i]; }
  const m30 = o(s.c, 30), cu = new Float64Array(n); for (let i = 1; i < n; i++) cu[i] = cu[i - 1] + (s.c[i] > m30[i] ? 1 : -1); P.cu = cu; P.cm = o(cu, 30); P.m200 = o(s.c, 200);
  const k = kay(s); P.b24 = new Float64Array(n); P.bt = new Int8Array(n); for (let i = 0; i < n; i++) { const q = i + k; if (q >= 0 && q < btc.n) { P.b24[i] = btcG[q]; P.bt[i] = btc.c[q] > btcO[q] ? 1 : -1; } }
  return P;
}
const kapYer = (s, i) => (s.c[i] - s.l[i]) / (s.h[i] - s.l[i] || 1);
const atrStop = (s, P, i, y, k) => s.c[i] * (1 - y * k * P.atr[i]);
export const STR2 = {
  // A) patlama ailesi (yalnız AL)
  pat4: (s, P, i) => s.c[i] > P.h7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && kapYer(s, i) >= 0.7 && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  pat8: (s, P, i) => s.c[i] > P.h7[i - 1] && s.v[i] > 8 * P.vo[i - 1] && kapYer(s, i) >= 0.7 && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  pat4b: (s, P, i) => P.bt[i] > 0 && STR2.pat4(s, P, i),
  pat4a: (s, P, i) => P.bt[i] < 0 && STR2.pat4(s, P, i),
  pat4z30: (s, P, i) => s.c[i] > P.h30[i - 1] && STR2.pat4(s, P, i),
  pat4ilk: (s, P, i) => { if (!STR2.pat4(s, P, i)) return null; for (let q = i - 1; q > i - 48; q--) if (s.v[q] > 3 * P.vo[q - 1] && s.c[q] > s.o[q]) return null; return { y: 1, stop: atrStop(s, P, i, 1, 3) }; },
  pat4dar: (s, P, i) => { if (P.genis[i - 1] > P.gen30[i - 1] * 1.6) return null; return STR2.pat4(s, P, i); },
  pat4akis: (s, P, i) => P.d[i] > 0.15 * s.v[i] && STR2.pat4(s, P, i),
  patSat: (s, P, i) => s.c[i] < P.l7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && kapYer(s, i) <= 0.3 && P.d[i] < 0 ? { y: -1, stop: atrStop(s, P, i, -1, 3) } : null,
  // B) çöküş tepkisi
  cok20: (s, P, i) => { if (P.l1[i] / P.h2[i] - 1 > -0.2) return null; return s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  cok15: (s, P, i) => { if (P.l1[i] / P.h2[i] - 1 > -0.15) return null; return s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  cok30: (s, P, i) => { if (P.l1[i] / P.h2[i] - 1 > -0.3) return null; return s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  cok20dip: (s, P, i) => { if (P.l1[i] / P.h2[i] - 1 > -0.2) return null; return s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 ? { y: 1, stop: P.l1[i] * 0.998 } : null; },
  cokBtc: (s, P, i) => P.b24[i] < -0.03 && STR2.cok15(s, P, i),
  cokKendi: (s, P, i) => P.b24[i] > -0.02 && STR2.cok15(s, P, i),
  // C) pompa: sönmeyi değil ilk nefesi al
  pomAl: (s, P, i) => { if (P.h1[i] / P.l2[i] - 1 < 0.3) return null; return s.c[i] < P.vw[i] && s.c[i - 1] >= P.vw[i - 1] ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  pomDon: (s, P, i) => { if (P.h2[i] / kMin(s.l, Math.max(0, i - 96), i) - 1 < 0.3) return null; return s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  pomDonZ: (s, P, i) => { const z = P.h7[i]; if (z / P.l7[i] - 1 < 0.4) return null; const ger = 1 - s.c[i] / z; return ger > 0.08 && ger < 0.25 && s.c[i] > kMax(s.h, i - 12, i - 1) && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  // D) uufuk #356: dört ağırlıklı ortalama (55, 89, 144, 233) sıkışması → kırılım
  u356: (s, P, i) => { if (kMin(P.ma, i - 24, i - 1) > 0.8 * P.atr[i] * 1 && kMin(P.ma, i - 24, i - 1) > 0.012) return null; const y = s.c[i] > P.mu[i] && s.c[i] > P.h2[i - 1] ? 1 : s.c[i] < P.mi[i] && s.c[i] < P.l2[i - 1] ? -1 : 0; return y && s.v[i] > 2 * P.vo[i - 1] ? { y, stop: atrStop(s, P, i, y, 3) } : null; },
  // E) uufuk #405: birikimli yön sayacı, ortalamasını keserse
  u405: (s, P, i) => { const a = P.cu[i] - P.cm[i], b = P.cu[i - 1] - P.cm[i - 1], y = a > 0 && b <= 0 ? 1 : a < 0 && b >= 0 ? -1 : 0; return y && (s.c[i] - P.m200[i]) * y > 0 ? { y, stop: atrStop(s, P, i, y, 4) } : null; },
  // F) Panel: bütün piyasada 7 günlük getiri sırasında ilk %5 ve 24 saatlik hacim artışı ilk %10; 12 saatlik tepe kırılımı
  panel: (s, P, i) => P.s7[i] >= 0.95 && P.sv[i] >= 0.9 && s.c[i] > kMax(s.h, i - 12, i - 1) && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  panelG: (s, P, i) => P.s1[i] >= 0.97 && P.sv[i] >= 0.9 && s.c[i] > kMax(s.h, i - 6, i - 1) && P.d[i] > 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  panelZ: (s, P, i) => P.s7[i] <= 0.05 && P.sv[i] >= 0.9 && s.c[i] < kMin(s.l, i - 12, i - 1) && P.d[i] < 0 ? { y: -1, stop: atrStop(s, P, i, -1, 3) } : null,
  panelD: (s, P, i) => P.s7[i] <= 0.03 && s.c[i] > P.vw[i] && s.c[i - 1] <= P.vw[i - 1] && P.d[i] > 0 && s.v[i] > P.vo[i - 1] ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  // G) BTC kanıyor, coin düşmüyor (gerçek göreli güç): BTC 24s ≤ −%3, coin ≥ 0 ve alıcı akışı
  kalkan: (s, P, i) => { const r = Math.log(s.c[i] / s.c[i - G]); return P.b24[i] <= -0.03 && r >= 0.02 && P.dg[i] > 0 && s.c[i] > kMax(s.h, i - 6, i - 1) ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null; },
  // H) Amihud/sessizlik: 24 saat hacim 30 günün %40'ı altında, fiyat dar, sonra alıcı mumu
  sessiz: (s, P, i) => P.vg[i - 1] < 0.4 * P.vo30[i - 1] && s.v[i] > 3 * P.vo[i - 1] && P.d[i] > 0.2 * s.v[i] && s.c[i] > P.h2[i - 1] ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
  // I) kapitülasyon mumu: tek saatte −5 sigma düşüş + hacim 8×, sonraki saat yeşil
  kapit: (s, P, i) => { const z = P.r[i - 1] / P.rs[i - 2]; return z < -5 && s.v[i - 1] > 6 * P.vo[i - 2] && s.c[i] > s.o[i] && P.d[i] > 0 ? { y: 1, stop: Math.min(s.l[i - 1], s.l[i]) * (1 - 0.2 * P.atr[i]) } : null; },
  // rastgele kontrol: aynı süzgeç, rastgele saat
  rast: (s, P, i) => ((i * 2654435761 + s.n * 97) >>> 0) % 400 === 0 ? { y: 1, stop: atrStop(s, P, i, 1, 3) } : null,
};
export const CIK2 = { 'A 2R': { hedef: 2, azami: 168 }, 'B ½1R+iz48': { yari: 1, iz: 48 }, 'C iz72': { iz: 72 }, 'D 1R': { hedef: 1, azami: 72 }, 'F 3R': { hedef: 3, azami: 336 }, 'E 24s': { azami: 24 } };
export function panel(V) { // saat × coin: 7g, 24s getiri ve hacim artışı yüzdelik sırası
  let T0 = Infinity, Tn = 0; for (const c of V) { T0 = Math.min(T0, c.s.t0); Tn = Math.max(Tn, c.s.t0 + c.s.n * 3600); } const N = Math.round((Tn - T0) / 3600);
  for (const c of V) for (const k of ['s7', 's1', 'sv']) c.P[k] = new Float32Array(c.s.n).fill(0.5);
  const d = [];
  for (let t = 0; t < N; t++) { const L = [[], [], []]; for (const c of V) { const i = t - Math.round((c.s.t0 - T0) / 3600); if (i < 31 * G || i >= c.s.n || c.P.gun[i] < 5e6) continue; L[0].push([Math.log(c.s.c[i] / c.s.c[i - 7 * G]), c, i]); L[1].push([Math.log(c.s.c[i] / c.s.c[i - G]), c, i]); L[2].push([c.P.vg[i] / c.P.vo30[i], c, i]); } if (L[0].length < 15) continue; ['s7', 's1', 'sv'].forEach((k, q) => { L[q].sort((a, b) => a[0] - b[0]); L[q].forEach((x, r) => { x[1].P[k][x[2]] = (r + 0.5) / L[q].length; }); }); }
}
export function kos2(V, ad, cik, f, minGun = 1e7) { const R = [], fn = STR2[ad]; for (const { s, P } of V) { let bos = -1; for (let i = 31 * G; i < s.n - 1; i++) { if (i <= bos || P.gun[i] < minGun || !(s.v[i] > 0)) continue; const k = fn(s, P, i); if (!k || !f(s, i)) continue; const z = sim(s, P, i, k.y, k.stop, CIK2[cik]); if (!z || z.rb < 0.003 || z.rb > 0.4) continue; const g = z.g - maliyet(P.gun[i]); R.push({ R: g / z.rb, g, rb: z.rb, t: s.t0 + (i + 1) * 3600, y: k.y, c: s.sem, sure: z.j - i }); bos = z.j; } } return R; }
export function hazirla(mod) { const hep = semboller(TF).filter((x) => !/^(USDC|FDUSD|BTCDOM|DEFI|BUSD|TUSD|USDE|XAUT|PAXG)/.test(x)).sort(); const L = mod === 'gel' ? hep.filter((x) => kodCift(x)) : mod === 'b' ? hep.filter((x) => !kodCift(x)) : hep; return L.map((x) => { const s = oku(x, TF); if (!s || s.n < 60 * G) return null; return { s, P: ekOzel(s, ozel(s)) }; }).filter(Boolean); }
/** coin adı özetinin son biti: liste büyüdükçe değişmez */
export const kodCift = (x) => { let h = 5381; for (const c of x) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h % 2 === 0; };
if (process.argv[1].endsWith('pz2.mjs')) {
  const V = hazirla(MOD); console.log(MOD, 'coin', V.length); panel(V);
  const f = MOD === 'eski' ? (s, i) => s.t0 + i * 3600 < T1 : (s, i) => s.t0 + i * 3600 >= T1;
  for (const ad of SEC.length ? SEC : Object.keys(STR2)) for (const c of SEC.length ? Object.keys(CIK2) : ['A 2R', 'B ½1R+iz48', 'C iz72', 'E 24s']) yaz(ad + ' · ' + c, kos2(V, ad, c, f));
}
