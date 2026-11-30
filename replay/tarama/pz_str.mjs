// bağımsız strateji adayları — geliştirme: yarı coinler (çift sıra), 2024-07 sonrası. Sınav: diğer coinler + 2023-01..2024-06.
import { oku, semboller, ozel, sim, yaz, maliyet, kayMax, kayMin, m } from './pz.mjs';
const SP = process.argv[2], TF = process.argv[3] || '1h', MOD = process.argv[4] || 'gel';
export const CIK = { 'A 2R': { hedef: 2, azami: 168 }, 'B ½1R+iz48': { yari: 1, iz: 48 }, 'C iz72 parçasız': { iz: 72 }, 'D avize6': { avize: 6 }, 'E 24s': { azami: 24 } };
const btc = oku('BTCUSDT', TF); const G = Math.round(86400 / btc.sn);
export function btcEk(s) { const kay = Math.round((s.t0 - btc.t0) / s.sn), b = new Float64Array(s.n); for (let i = 0; i < s.n; i++) { const q = i + kay; b[i] = q >= G && q < btc.n ? Math.log(btc.c[q] / btc.c[q - G]) : 0; } return b; }
// her strateji: (s, P, i, b24) → {y, stop} ya da null
export const STR = {
  // 1 hacim patlamasıyla 7 günlük zirve
  patlama: (s, P, i) => { const v = s.v[i] / P.vo[i - 1], y = s.c[i] > P.h7[i - 1] ? 1 : s.c[i] < P.l7[i - 1] ? -1 : 0; if (!y || v < 4) return null; const kp = (s.c[i] - s.l[i]) / (s.h[i] - s.l[i] || 1); if (y > 0 ? kp < 0.7 : kp > 0.3) return null; if (P.d[i] * y <= 0) return null; return { y, stop: s.c[i] * (1 - y * 3 * P.atr[i]) }; },
  patlama48: (s, P, i) => { const v = s.v[i] / P.vo[i - 1], y = s.c[i] > P.h2[i - 1] ? 1 : s.c[i] < P.l2[i - 1] ? -1 : 0; if (!y || v < 4) return null; if (P.d[i] * y <= 0) return null; return { y, stop: s.c[i] * (1 - y * 3 * P.atr[i]) }; },
  // 2 sıkışma → kırılım
  sikisma: (s, P, i) => { if (P.genis[i - 1] > P.gen30[i - 1] * 1.25) return null; const v = s.v[i] / P.vo[i - 1], y = s.c[i] > P.h2[i - 1] ? 1 : s.c[i] < P.l2[i - 1] ? -1 : 0; if (!y || v < 1.5) return null; return { y, stop: y > 0 ? Math.max(P.l2[i - 1], s.c[i] * (1 - 4 * P.atr[i])) : Math.min(P.h2[i - 1], s.c[i] * (1 + 4 * P.atr[i])) }; },
  // 3 akış tükenişi: akışın ittiği büyük mumdan dönüş
  tukenis: (s, P, i) => { const z = P.r[i - 1] / P.rs[i - 2], dz = P.d[i - 1] / P.ds[i - 2]; if (Math.abs(z) < 3.5 || Math.abs(dz) < 2 || z * dz < 0) return null; const y = -Math.sign(z); if ((s.c[i] - s.o[i]) * y <= 0) return null; const u = y > 0 ? Math.min(s.l[i], s.l[i - 1]) : Math.max(s.h[i], s.h[i - 1]); return { y, stop: u * (1 - y * 0.2 * P.atr[i]) }; },
  // 4 emilim: güçlü satış akışı ama fiyat düşmüyor (dipte)
  emilim: (s, P, i) => { const dz = P.d[i] / P.ds[i - 1]; if (Math.abs(dz) < 3) return null; const y = -Math.sign(dz), hr = P.r[i] * y / P.atr[i]; if (hr < -0.15) return null; const yer = (s.c[i] - P.l2[i]) / (P.h2[i] - P.l2[i] || 1); if (y > 0 ? yer > 0.35 : yer < 0.65) return null; return { y, stop: (y > 0 ? Math.min(P.l1[i], s.c[i] * (1 - 2 * P.atr[i])) : Math.max(P.h1[i], s.c[i] * (1 + 2 * P.atr[i]))) }; },
  // 5 göreli güç: BTC eksideyken 7g zirve
  goreli: (s, P, i, b) => { const y = s.c[i] > P.h7[i - 1] && b[i] < -0.005 ? 1 : s.c[i] < P.l7[i - 1] && b[i] > 0.005 ? -1 : 0; if (!y || s.v[i] < 1.5 * P.vo[i - 1]) return null; return { y, stop: s.c[i] * (1 - y * 3 * P.atr[i]) }; },
  // 6 Livermore: 30 günlük yeni zirve (10 gündür ilk)
  zirve30: (s, P, i) => { const y = s.c[i] > P.h30[i - 1] ? 1 : s.c[i] < P.l30[i - 1] ? -1 : 0; if (!y) return null; for (let q = i - 1; q > i - 10 * P.g; q--) if (y > 0 ? s.c[q] > P.h30[q - 1] : s.c[q] < P.l30[q - 1]) return null; return { y, stop: s.c[i] * (1 - y * 4 * P.atr[i]) }; },
  // 7 pompa sönmesi: 24 saatte +%30, sonra 24s ortalamasının altı + satış akışı → kısa
  pompa: (s, P, i) => { const g = P.g, pump = P.h1[i] / P.l2[i] - 1; if (pump < 0.3) return null; let pv = 0, vv = 0; for (let q = i - g + 1; q <= i; q++) { pv += s.c[q] * s.v[q]; vv += s.v[q]; } const vw = pv / vv; if (!(s.c[i] < vw && s.c[i - 1] >= vw) || P.d[i] >= 0) return null; return { y: -1, stop: s.c[i] * (1 + 3 * P.atr[i]) }; },
  // 8 çöküş tepkisi: 24 saatte −%20, sonra 24s ortalamasının üstü + alış akışı → uzun
  cokus: (s, P, i) => { const g = P.g, d = P.l1[i] / P.h2[i] - 1; if (d > -0.2) return null; let pv = 0, vv = 0; for (let q = i - g + 1; q <= i; q++) { pv += s.c[q] * s.v[q]; vv += s.v[q]; } const vw = pv / vv; if (!(s.c[i] > vw && s.c[i - 1] <= vw) || P.d[i] <= 0) return null; return { y: 1, stop: s.c[i] * (1 - 3 * P.atr[i]) }; },
  // 9 fitil: 7g uç fitille aşıldı, içeride kapandı, hacimli
  fitil: (s, P, i) => { const v = s.v[i] / P.vo[i - 1], y = s.h[i] > P.h7[i - 1] && s.c[i] < P.h7[i - 1] ? -1 : s.l[i] < P.l7[i - 1] && s.c[i] > P.l7[i - 1] ? 1 : 0; if (!y || v < 3) return null; const u = y > 0 ? s.l[i] : s.h[i], fit = Math.abs(u - s.c[i]) / (s.h[i] - s.l[i] || 1); if (fit < 0.6) return null; return { y, stop: u * (1 - y * 0.2 * P.atr[i]) }; },
  // 10 akış birikimi: 24 saatlik net alıcı akışı aşırı, fiyat henüz kırmamış → akış yönü
  birikim: (s, P, i) => { const g = P.g; let D = 0, V = 0; for (let q = i - g + 1; q <= i; q++) { D += P.d[q]; V += s.v[q]; } const x = D / V; if (Math.abs(x) < 0.06) return null; const y = Math.sign(x), yer = (s.c[i] - P.l2[i]) / (P.h2[i] - P.l2[i] || 1); if (y > 0 ? yer < 0.8 : yer > 0.2) return null; let D0 = 0, V0 = 0; for (let q = i - g; q < i; q++) { D0 += P.d[q]; V0 += s.v[q]; } if (Math.abs(D0 / V0) >= 0.06) return null; return { y, stop: s.c[i] * (1 - y * 3 * P.atr[i]) }; },
  // 11 momentum 7g en güçlü + geri çekilme bitti (24s dibinden dönüş)
  guclu: (s, P, i) => { const g = P.g; if (i < 8 * g) return null; const r7 = Math.log(s.c[i] / s.c[i - 7 * g]), y = r7 > 0.25 ? 1 : r7 < -0.2 ? -1 : 0; if (!y) return null; const h3 = y > 0 ? kMax(s.h, i - 12, i - 1) : kMin(s.l, i - 12, i - 1), geri = y > 0 ? s.c[i - 1] < P.h2[i - 1] * (1 - 4 * P.atr[i]) : s.c[i - 1] > P.l2[i - 1] * (1 + 4 * P.atr[i]); if (!geri || (y > 0 ? s.c[i] <= h3 : s.c[i] >= h3)) return null; return { y, stop: y > 0 ? Math.min(P.l1[i], s.c[i] * (1 - 2 * P.atr[i])) : Math.max(P.h1[i], s.c[i] * (1 + 2 * P.atr[i])) }; },
};
const kMax = (x, a, b) => { let u = -Infinity; for (let q = a; q <= b; q++) u = Math.max(u, x[q]); return u; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
export function kos(coins, ad, cik, f, minGun = 1e7) { const R = []; for (const c of coins) { const { s, P, b } = c; let bos = -1; const bas = 31 * P.g; for (let i = bas; i < s.n - 1; i++) { if (i <= bos || P.gun[i] < minGun || !(s.v[i] > 0)) continue; const k = STR[ad](s, P, i, b); if (!k || !f(k, s, P, i, b)) continue; const z = sim(s, P, i, k.y, k.stop, CIK[cik]); if (!z) continue; if (z.rb < 0.003 || z.rb > 0.35) continue; const g = z.g - maliyet(P.gun[i]); R.push({ R: g / z.rb, g, rb: z.rb, t: s.t0 + (i + 1) * s.sn, y: k.y, c: s.sem, sure: z.j - i }); bos = z.j; } } return R; }
export const yukle = (l) => l.map((x) => { const s = oku(x, TF); if (!s || s.n < 60 * G) return null; return { s, P: ozel(s), b: btcEk(s) }; }).filter(Boolean);
if (process.argv[1].endsWith('pz_str.mjs')) {
  const hep = semboller(TF).filter((x) => !/^(USDC|FDUSD|BTCDOM|DEFI|BUSD|TUSD)/.test(x)).sort(), A = hep.filter((_, i) => i % 2 === 0), B = hep.filter((_, i) => i % 2 === 1), T1 = Date.parse('2024-07-01') / 1000;
  const L = MOD === 'gel' ? A : MOD === 'b' ? B : hep, V = yukle(L), fl = MOD === 'eski' ? (k, s, P, i) => s.t0 + i * s.sn < T1 : (k, s, P, i) => s.t0 + i * s.sn >= T1; console.log(TF, MOD, 'coin', V.length);
  for (const ad of Object.keys(STR)) for (const c of Object.keys(CIK)) { const R = kos(V, ad, c, fl); yaz(ad + ' · ' + c, R); if (c === 'B ½1R+iz48') { yaz(ad + ' · AL', R.filter((r) => r.y > 0)); yaz(ad + ' · SAT', R.filter((r) => r.y < 0)); } }
}
