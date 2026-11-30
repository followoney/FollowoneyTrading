// İz süren stop aileleri: hangi ŞEKİL daha iyi taşıyor? (GELİŞTİRME: BTC ETH SOL XRP, 1s + 15d). Sınav grupları A ve B burada yok.
import { npy, Followoney } from './fy_py.mjs';
import { readdirSync } from 'node:fs';
export const D = process.argv[2] + '/uufuk/3 Arastirma testleri/';
export const GR = { 'GEL 1s': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_1h'), 'GEL 15d': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_15m'), A: readdirSync(D).filter((f) => f.startsWith('y_')).map((f) => f.slice(0, -4)), B: readdirSync(D).filter((f) => f.startsWith('eski_')).map((f) => f.slice(0, -4)) };
export function hazirla(f) {
  const l = npy(D + f + '.npy'), n = l.length, o = { l, n, C: l.map((b) => b.c), H: l.map((b) => b.h), L: l.map((b) => b.l), atr: [], yz: [], d: new Int8Array(n), yapi: new Int8Array(n) }, fy = new Followoney({ bas: 200 });
  let a = NaN, t = 0, y = 0; l.forEach((b, i) => { const tr = i ? Math.max(b.h, l[i - 1].c) - Math.min(b.l, l[i - 1].c) : b.h - b.l; if (i < 14) { t += tr; a = t / (i + 1); } else a = (a * 13 + tr) / 14; y = i ? y + (tr / b.c - y) / Math.min(i + 1, 100) : tr / b.c; o.atr[i] = a; o.yz[i] = y; fy.ekle(b); o.d[i] = fy.durum; o.yapi[i] = fy.ana.yapi; });
  return o;
}
const ema = (x, n) => { if (n <= 1) return x; const k = 2 / (n + 1); let e = x[0]; return x.map((v) => (e = v * k + e * (1 - k))); };
/** bütün aileler: kapanmış mumla stop çizgisi; yön kapanış (ya da yumuşak fiyat) stopu geçince döner. döndürür {d: yön, s: stop} */
export const AILE = {
  // MOST (uufuk #483): yüzde bant + üstel ortalama; burada bant yüzde yerine k × ATR100% (her grafikte aynı anlam)
  most: (o, k, n) => ratchet(o, ema(o.C, n), (i) => k * o.yz[i] * o.C[i], ema(o.C, n)),
  // özgün MOST: sabit yüzde
  mostY: (o, k, n) => ratchet(o, ema(o.C, n), (i) => k / 100 * o.C[i], ema(o.C, n)),
  // ATR iz süren (uufuk #34, #450): kapanış ± k ATR14
  atriz: (o, k) => ratchet(o, o.C, (i) => k * o.atr[i], o.C),
  // SuperTrend (uufuk #175): (Y+D)/2 ± k ATR
  super: (o, k) => ratchet(o, o.C.map((c, i) => (o.H[i] + o.L[i]) / 2), (i) => k * o.atr[i], o.C),
  // Volatility Stop: bacağın en uç kapanışı ∓ k ATR100% (zigzag dönüşü). stop geri gevşeyebilir mi: hayır (tek yönlü)
  vstop: (o, k, _n, gevsek) => { let d = 1, u = o.C[0], s = NaN; const dd = new Int8Array(o.n), ss = []; for (let i = 0; i < o.n; i++) { const c = o.C[i], b = k * o.yz[i]; if (d > 0) { u = Math.max(u, c); let y = u * Math.exp(-b); s = gevsek || !(s > 0) ? y : Math.max(s, y); if (c < s) { d = -1; u = c; s = c * Math.exp(b); } } else { u = Math.min(u, c); let y = u * Math.exp(b); s = gevsek || !(s > 0) ? y : Math.min(s, y); if (c > s) { d = 1; u = c; s = c * Math.exp(-b); } } dd[i] = d; ss[i] = s; } return { d: dd, s: ss }; },
  // Chandelier (uufuk #246): en uç FİTİL ∓ k ATR
  avize: (o, k) => { let d = 1, u = o.H[0], s = NaN; const dd = new Int8Array(o.n), ss = []; for (let i = 0; i < o.n; i++) { const c = o.C[i], b = k * o.atr[i]; if (d > 0) { u = Math.max(u, o.H[i]); s = s > 0 ? Math.max(s, u - b) : u - b; if (c < s) { d = -1; u = o.L[i]; s = u + b; } } else { u = Math.min(u, o.L[i]); s = Math.min(s, u + b); if (c > s) { d = 1; u = o.H[i]; s = u - b; } } dd[i] = d; ss[i] = s; } return { d: dd, s: ss }; },
  // Volatilite hızlanan: bacak kâra geçtikçe bant daralır (k → k/2), uufuk #428 PSAR fikri
  hizli: (o, k) => { let d = 1, u = o.C[0], s = NaN, g = o.C[0]; const dd = new Int8Array(o.n), ss = []; for (let i = 0; i < o.n; i++) { const c = o.C[i], kar = Math.max(0, Math.log(u / g) * d / o.yz[i]), b = Math.max(k * 0.5, k - 0.08 * kar) * o.yz[i]; if (d > 0) { u = Math.max(u, c); const y = u * Math.exp(-b); s = s > 0 ? Math.max(s, y) : y; if (c < s) { d = -1; u = c; g = c; s = c * Math.exp(k * o.yz[i]); } } else { u = Math.min(u, c); const y = u * Math.exp(b); s = Math.min(s, y); if (c > s) { d = 1; u = c; g = c; s = c * Math.exp(-k * o.yz[i]); } } dd[i] = d; ss[i] = s; } return { d: dd, s: ss }; }
};
function ratchet(o, merkez, bant, fiyat) {
  let d = 1, s = NaN; const dd = new Int8Array(o.n), ss = [];
  for (let i = 0; i < o.n; i++) { const m = merkez[i], b = bant(i), f = fiyat[i]; if (d > 0) { s = s > 0 ? Math.max(s, m - b) : m - b; if (f < s) { d = -1; s = m + b; } } else { s = Math.min(s, m + b); if (f > s) { d = 1; s = m - b; } } dd[i] = d; ss[i] = s; }
  return { d: dd, s: ss };
}
/** yön dizisinden işlemler (0 = nakit). kapanışta gir/çık, yan başına 5 bp */
export function islemler(o, yon, bas = 300) {
  const r = []; let y = 0, gi = 0;
  for (let i = bas; i < o.n; i++) { if (yon[i] === y) continue; if (y) r.push({ a: (Math.log(o.C[i] / o.C[gi]) * y - 0.001) / o.yz[gi], bp: (o.C[i] / o.C[gi] - 1) * y * 1e4 - 10, sure: i - gi, y, t: o.l[gi].t }); y = yon[i]; gi = i; }
  return r;
}
export function ozet(veri, yonFn) {
  const R = [], coin = []; let bar = 0; const pz = new Map();
  for (const o of veri) { const yn = yonFn(o), r = islemler(o, yn); R.push(...r); bar += o.n - 300; coin.push(r.reduce((a, x) => a + x.a, 0) / (r.length || 1)); for (let i = 301; i < o.n; i++) { const p = Math.max(0, yn[i - 1]), p0 = Math.max(0, yn[i - 2] || 0), g = p * (o.C[i] / o.C[i - 1] - 1) - 0.0005 * Math.abs(p - p0), k = o.l[i].t; const v = pz.get(k) || [0, 0]; v[0] += g; v[1]++; pz.set(k, v); } }
  const A = R.map((x) => x.a), m = A.reduce((a, b) => a + b, 0) / A.length, sd = Math.sqrt(A.reduce((a, b) => a + (b - m) ** 2, 0) / A.length), bp = R.reduce((a, x) => a + x.bp, 0) / R.length;
  const p = [...pz.values()].map((v) => v[0] / v[1]), pm = p.reduce((a, b) => a + b, 0) / p.length, ps = Math.sqrt(p.reduce((a, b) => a + (b - pm) ** 2, 0) / p.length), yil = veri[0].l[2].t - veri[0].l[1].t; let e = 0, t = 0, dd = 0; for (const x of p) { e += Math.log1p(Math.max(x, -0.99)); t = Math.max(t, e); dd = Math.max(dd, t - e); }
  const s = R.map((x) => x.sure).sort((a, b) => a - b);
  return { n: R.length, sik: 1000 * R.length / bar, m, t: m / sd * Math.sqrt(A.length), bp, kaz: 100 * A.filter((x) => x > 0).length / A.length, coin: coin.filter((x) => x > 0).length + '/' + coin.length, S: pm / ps * Math.sqrt(31536000 / yil), dd: 100 * (1 - Math.exp(-dd)), sure: s[s.length >> 1], top: 1000 * m * R.length / bar };
}
export const yaz = (ad, z) => console.log(`  ${ad.padEnd(26)} ${String(z.n).padStart(5)} işlem · 1000 mumda ${z.sik.toFixed(1).padStart(5)} | net ${z.m.toFixed(2).padStart(6)} ATR t=${z.t.toFixed(1).padStart(5)} · ${z.bp.toFixed(0).padStart(4)} bp | kazanan %${z.kaz.toFixed(0)} | artı ${z.coin} | al/nakit S ${z.S.toFixed(2)} düşüş %${z.dd.toFixed(0)} | ort. süre ${z.sure} | 1000 mumda toplam ${z.top.toFixed(1)}`);
if (process.argv[3] === 'gelistir' && process.argv[1].endsWith('iz_sina.mjs')) {
  for (const g of ['GEL 1s', 'GEL 15d']) {
    const veri = GR[g].map(hazirla); console.log('== ' + g);
    yaz('Followoney itki (kıyas)', ozet(veri, (o) => o.d)); yaz('Followoney yapı (kıyas)', ozet(veri, (o) => o.yapi));
    for (const [ad, ks, ns] of [['mostY', [1, 2, 3, 5], [3]], ['most', [2, 3, 5, 8], [1, 3, 10]], ['atriz', [3, 5, 8], [0]], ['super', [2, 3, 5, 8], [0]], ['vstop', [3, 5, 8, 10], [0]], ['avize', [3, 5, 8], [0]], ['hizli', [5, 8], [0]]]) for (const k of ks) for (const n of ns) yaz(ad + ' k' + k + (n ? ' n' + n : ''), ozet(veri, (o) => AILE[ad](o, k, n).d));
    for (const k of [5, 8]) yaz('vstop gevşek k' + k, ozet(veri, (o) => AILE.vstop(o, k, 0, true).d));
  }
}
