import { hazirla, kos2, STR2, CIK2, panel } from './pz2.mjs'; import { yaz, oku } from './pz.mjs';
const T1 = Date.parse('2024-07-01') / 1000, f = (s, i) => s.t0 + i * 3600 >= T1, V = hazirla('gel'); console.log(V.length);
const at = (s, P, i, y, k) => s.c[i] * (1 - y * k * P.atr[i]);
const dene = (ad, fn, cik = ['B ½1R+iz48', 'E 24s']) => { STR2.__x = fn; for (const c of cik) yaz(ad + ' · ' + c, kos2(V, '__x', c, f)); };
const top = (x, a, b) => { let t = 0; for (let q = a; q <= b; q++) t += x[q]; return t; };
const kMax = (x, a, b) => { let u = -Infinity; for (let q = a; q <= b; q++) u = Math.max(u, x[q]); return u; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
const btc = oku('BTCUSDT', '1h');
// S6 sessiz toplama: 72 saatlik net alıcı oranı yüksek, aralık dar, sonra kırılım
for (const e of [0.02, 0.04, 0.06]) dene('toplama ' + e, (s, P, i) => { if (i < 800) return null; const D = P.dg[i - 1] * 1, r = top(P.d, i - 72, i - 1) / top(s.v, i - 72, i - 1); if (r < e) return null; const h = kMax(s.h, i - 72, i - 1), l = kMin(s.l, i - 72, i - 1); if ((h - l) / s.c[i] > 14 * P.atr[i]) return null; return s.c[i] > h && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] > 0 ? { y: 1, stop: at(s, P, i, 1, 3) } : null; });
for (const e of [0.02, 0.04, 0.06]) dene('dağıtım SAT ' + e, (s, P, i) => { if (i < 800) return null; const r = top(P.d, i - 72, i - 1) / top(s.v, i - 72, i - 1); if (r > -e) return null; const h = kMax(s.h, i - 72, i - 1), l = kMin(s.l, i - 72, i - 1); if ((h - l) / s.c[i] > 14 * P.atr[i]) return null; return s.c[i] < l && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] < 0 ? { y: -1, stop: at(s, P, i, -1, 3) } : null; });
// uyumsuzluk: 72s net SATICI ama fiyat yeni zirve (emilmiş satış)
dene('satıcı emildi: 72s akış<-.03 ama zirve', (s, P, i) => { const r = top(P.d, i - 72, i - 1) / top(s.v, i - 72, i - 1); return r < -0.03 && s.c[i] > P.h7[i - 1] && s.v[i] > 2 * P.vo[i - 1] && P.d[i] > 0.05 * s.v[i] ? { y: 1, stop: at(s, P, i, 1, 3) } : null; });
dene('alıcı emildi SAT', (s, P, i) => { const r = top(P.d, i - 72, i - 1) / top(s.v, i - 72, i - 1); return r > 0.03 && s.c[i] < P.l7[i - 1] && s.v[i] > 2 * P.vo[i - 1] && P.d[i] < -0.05 * s.v[i] ? { y: -1, stop: at(s, P, i, -1, 3) } : null; });
// S9 BTC öncü: BTC 1s ≥ %1.2, coin henüz hareket etmedi
for (const yn of [1, -1]) dene('BTC öncü ' + yn, (s, P, i) => { const q = i + Math.round((s.t0 - btc.t0) / 3600); if (q < 1 || q >= btc.n) return null; const rb = Math.log(btc.c[q] / btc.c[q - 1]) * yn; return rb > 0.012 && P.r[i] * yn < 0.3 * rb && P.r[i] * yn > -0.2 * rb && P.gun[i] > 2e7 ? { y: yn, stop: at(s, P, i, yn, 3) } : null; }, ['E 24s', 'D 1R']);
// sessiz + patlama ailesi: doz
for (const a of [0.006, 0.009, 0.012, 0.015, 0.02, 0.03]) dene('sessiz atr<' + a, (s, P, i) => s.c[i] > P.h7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && P.atr[i] < a && P.d[i] > 0 && (s.c[i] - s.l[i]) / (s.h[i] - s.l[i] || 1) >= 0.7 ? { y: 1, stop: at(s, P, i, 1, 3) } : null);
for (const a of [0.009, 0.015]) dene('sessiz SAT atr<' + a, (s, P, i) => s.c[i] < P.l7[i - 1] && s.v[i] > 4 * P.vo[i - 1] && P.atr[i] < a && P.d[i] < 0 && (s.c[i] - s.l[i]) / (s.h[i] - s.l[i] || 1) <= 0.3 ? { y: -1, stop: at(s, P, i, -1, 3) } : null);
// SAT: yükseliş yorgunluğu — 7g +%40 sonrası ilk 24s dip kırılımı
dene('tepe dönüşü SAT', (s, P, i) => P.h7[i] / P.l7[i] > 1.5 && s.c[i] < kMin(s.l, i - 24, i - 1) && 1 - s.c[i] / P.h7[i] < 0.2 && P.d[i] < -0.05 * s.v[i] ? { y: -1, stop: at(s, P, i, -1, 3) } : null);
// SAT: ölü kedi — 48s −%20, sonra 24s VWAP altına geri dönüş satıcı akışıyla
dene('ölü kedi SAT', (s, P, i) => P.l2[i] / P.h7[i] < 0.75 && s.c[i] < P.vw[i] && s.c[i - 1] >= P.vw[i - 1] && P.d[i] < -0.05 * s.v[i] && kMax(s.h, i - 24, i) < P.h7[i] * 0.9 ? { y: -1, stop: at(s, P, i, -1, 3) } : null);
// düşüş trendinde tepki satışı
dene('ayı tepki SAT', (s, P, i) => s.c[i] < P.m200[i] && kMax(s.h, i - 24, i) > P.m200[i] * 0.985 && s.c[i] < kMin(s.l, i - 12, i - 1) && P.d[i] < -0.08 * s.v[i] && P.bt[i] < 0 ? { y: -1, stop: at(s, P, i, -1, 3) } : null);
dene('rast SAT', (s, P, i) => ((i * 2654435761 + s.n * 97) >>> 0) % 400 === 0 ? { y: -1, stop: at(s, P, i, -1, 3) } : null);
// çöküş + akış doz
for (const a of [0, 0.05, 0.1, 0.15]) dene('cok20 akış>' + a, (s, P, i) => { const k = STR2.cok20(s, P, i); return k && P.d[i] > a * s.v[i] ? k : null; }, ['E 24s', 'A 2R']);
