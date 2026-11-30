// Strateji 2 (25X, stopsuz, %1 hedef) yalnız pusu sinyali yönünde. Ön kayıt: replay/strateji2/onkayit_strateji2_pusu.txt
import { ozel, sim, kayMax, kayMin, kayOrt } from './pz.mjs'; import { ekOzel } from './pz2.mjs';
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const SP = process.argv[2], G = 24, GUN = 2.5e7;
function okuK(kl, sem) { const f = SP + '/' + kl + '/' + sem + '.bin'; if (!existsSync(f)) return null; const b = readFileSync(f), t0 = b.readDoubleLE(0), a = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length)), n = a.length / 6; const k = (q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = a[i * 6 + q]; return x; }; const s = { sem, t0, n, sn: 3600, o: k(0), h: k(1), l: k(2), c: k(3), v: k(4), tb: k(5) }; for (let i = 1; i < n; i++) if (!(s.c[i] > 0)) { s.o[i] = s.h[i] = s.l[i] = s.c[i] = s.c[i - 1]; s.v[i] = 0; s.tb[i] = 0; } return s; }
const top = (x, a, b) => { let t = 0; for (let q = a; q <= b; q++) t += x[q]; return t; }, kMin = (x, a, b) => { let u = Infinity; for (let q = a; q <= b; q++) u = Math.min(u, x[q]); return u; };
const at = (s, P, i, y) => s.c[i] * (1 - y * 3 * P.atr[i]);
const F = {
  sikisma: (s, P, i) => (s.c[i] < P.mi[i] && s.c[i] < P.l2[i - 1]) && s.v[i] > 2 * P.vo[i - 1] && -P.d[i] > 0.12 * s.v[i] && P.b24[i] <= 0.01 && kMin(P.ma, i - 24, i - 1) <= 1.5 * P.atr[i] ? -1 : 0,
  toplama: (s, P, i) => { const h = P.h3[i - 1]; return s.c[i] > h && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] > 0 && P.bt[i] > 0 && (h - P.l3[i - 1]) / s.c[i] <= 14 * P.atr[i] && top(P.d, i - 72, i - 1) >= 0.02 * top(s.v, i - 72, i - 1) ? 1 : 0; },
  dagitim: (s, P, i) => { const h = P.h3[i - 1], l = P.l3[i - 1]; return s.c[i] < l && s.v[i] > 1.5 * P.vo[i - 1] && P.d[i] < 0 && (h - l) / s.c[i] <= 14 * P.atr[i] && top(P.d, i - 72, i - 1) <= -0.06 * top(s.v, i - 72, i - 1) ? -1 : 0; }
};
const LEV = 25, MMR = 0.005, FIN = 0.0005, FTP = 0.0002, FSL = 0.0005, SLIP = 0.0002, F8 = 0.0001;
/** yarış: h,l dizileri, giriş c, yön y, i'den sonraki mumlar; adim = mum başına saat. tp hedef, st stop yüzdesi (null = tasfiye) */
export function yaris(h, l, c, i, y, tp, st, adim, enCok) {
  const liq = c * (1 - y * (1 / LEV - MMR)), dur = st ? c * (1 - y * st) : liq, hd = c * (1 + y * tp), son = Math.min(h.length - 1, i + enCok);
  for (let j = i + 1; j <= son; j++) {
    const sure = (j - i) * adim, fon = LEV * F8 * sure / 8;
    if (y > 0 ? l[j] <= dur : h[j] >= dur) return { k: 0, pnl: st ? -LEV * st - LEV * (FIN + FSL + SLIP) - fon : -1 - LEV * FIN, j, sure };
    if (y > 0 ? h[j] >= hd : l[j] <= hd) return { k: 1, pnl: LEV * tp - LEV * (FIN + FTP) - fon, j, sure };
  }
  return null; // sonuç yok (veri bitti ya da süre doldu): sayılmaz
}
const ENC = 720; // 30 gün
function hazirla(kl, bas, son) {
  const B = okuK(kl, 'BTCUSDT'), bo = kayOrt(B.c, 1200);
  return readdirSync(SP + '/' + kl).filter((f) => f.endsWith('.bin') && !/^(USDC|FDUSD|BTCDOM|DEFI|BUSD|TUSD|USDE|XAUT|PAXG)/.test(f)).map((f) => { const s = okuK(kl, f.slice(0, -4)); if (!s || s.n < 60 * G) return null; const P = ekOzel(s, ozel(s)); P.h3 = kayMax(s.h, 72); P.l3 = kayMin(s.l, 72); const k = Math.round((s.t0 - B.t0) / 3600); for (let i = 0; i < s.n; i++) { const q = i + k; P.b24[i] = q >= 24 && q < B.n ? Math.log(B.c[q] / B.c[q - 24]) : 0; P.bt[i] = q >= 1200 && q < B.n ? (B.c[q] > bo[q] ? 1 : -1) : 0; } return { s, P, bas, son }; }).filter(Boolean);
}
function sinyaller(V) {
  const L = [];
  for (const { s, P, bas, son } of V) for (let i = 31 * G; i < s.n - 1; i++) { const t = s.t0 + i * 3600; if (t < bas || t >= son || P.gun[i] < GUN || !(s.v[i] > 0)) continue; for (const ad in F) { const y = F[ad](s, P, i); if (!y) continue; const z = sim(s, P, i, y, at(s, P, i, y), { hedef: 2, azami: 168 }); L.push({ ad, y, i, s, t: t + 3600, pj: z ? z.j : i + 168 }); } }
  return L;
}
function ozet(R) { if (!R.length) return null; const x = R.map((r) => r.pnl), m = x.reduce((a, b) => a + b, 0) / x.length, g = new Map(); for (const r of R) { const k = Math.floor(r.t / 604800); g.set(k, (g.get(k) || 0) + r.pnl - m); } let v = 0; for (const q of g.values()) v += q * q; return { n: R.length, isb: 100 * R.filter((r) => r.k === 1).length / R.length, m, t: m / (Math.sqrt(v) / R.length), sure: R.reduce((a, r) => a + r.sure, 0) / R.length }; }
const yaz = (ad, R) => { const z = ozet(R); console.log('  ' + ad.padEnd(36), z ? `${String(z.n).padStart(6)}  isabet %${z.isb.toFixed(1)}  işlem başı ${(z.m >= 0 ? '+' : '') + z.m.toFixed(4)} USDT  t ${z.t.toFixed(2).padStart(6)}  ort. süre ${z.sure.toFixed(1)} sa` : '0'); return z; };
/** bir sinyal listesinden Strateji 2 işlemleri: coin başına aynı anda tek işlem */
function isle(L, yonF, tp, st, tekrar) {
  const R = [], acik = new Map();
  for (const x of L.slice().sort((a, b) => a.t - b.t)) {
    const s = x.s, an = s.sem; if ((acik.get(an) || -1) >= x.i) continue;
    let i = x.i, y = yonF(x);
    for (let n = 0; n < (tekrar ? 50 : 1); n++) { const z = yaris(s.h, s.l, s.c[i], i, y, tp, st, 1, ENC); if (!z) break; R.push({ ...z, t: s.t0 + (i + 1) * 3600, c: an, ad: x.ad, y, i }); acik.set(an, z.j); if (!tekrar || z.k === 0 || z.j >= x.pj) break; i = z.j; }
  }
  return R;
}
function taban(V) { const R = []; let tohum = 12345; const r = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647; for (const { s, P, bas, son } of V) { let i = 31 * G + Math.floor(r() * 24); while (i < s.n - 1) { const t = s.t0 + i * 3600; if (t >= bas && t < son && P.gun[i] >= GUN) { const y = r() < 0.5 ? 1 : -1, z = yaris(s.h, s.l, s.c[i], i, y, 0.01, null, 1, ENC); if (z) { R.push({ ...z, t: t + 3600, c: s.sem }); i = Math.max(i + 24, z.j + 1); continue; } } i += 24; } } return R; }
const sonuc = {};
for (const [ad, kl, bas, son] of [['A 2020-02..2022-12', 'bn201h', '2020-02-01', '2023-01-01'], ['B 2023-01..2026-11', 'bn1h', '2023-01-01', '2026-12-01']]) {
  const V = hazirla(kl, Date.parse(bas) / 1000, Date.parse(son) / 1000), L = sinyaller(V); console.log('\n== Dönem ' + ad + ' · coin ' + V.length + ' · pusu sinyali ' + L.length);
  const kim = (x) => x.y;
  sonuc[ad] = { a: yaz('V-a %1 hedef + tasfiye (ASIL)', isle(L, kim, 0.01, null)) };
  for (const s of Object.keys(F)) yaz('   yalnız ' + s, isle(L.filter((x) => x.ad === s), kim, 0.01, null));
  yaz('V-b %2 hedef + tasfiye', isle(L, kim, 0.02, null));
  yaz('V-c %1 hedef + %3,4 stop', isle(L, kim, 0.01, 0.034));
  yaz('V-d yeniden giriş (pusu açıkken)', isle(L, kim, 0.01, null, true));
  yaz('AYNA (aynı saat, ters yön)', isle(L, (x) => -x.y, 0.01, null));
  yaz('TABAN (rastgele saat ve yön)', taban(V));
  if (ad.startsWith('B')) writeFileSync(SP + '/lev25_isler.json', JSON.stringify(isle(L, kim, 0.01, null).map((r) => ({ c: r.c, t: r.t, y: r.y, k: r.k, ad: r.ad }))));
}
// 5 dk kontrolü: aynı işlemler 10 coinde 5 dakikalık mumla
const I = JSON.parse(readFileSync(SP + '/lev25_isler.json', 'utf8')), ON = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'BNB', 'ADA', 'LINK', 'AVAX', 'LTC'], dk5 = {};
let n = 0, ayni = 0, saatK = 0, dkK = 0;
for (const x of I) { const b = x.c.replace(/USDT$/, ''); if (!ON.includes(b)) continue; const s = dk5[b] || (dk5[b] = okuK('bn5m', b + 'USDT')); if (!s) continue; const i = Math.round((x.t - s.t0) / 300) - 1; if (i < 0 || i >= s.n - 2) continue; const z = yaris(s.h, s.l, s.c[i], i, x.y, 0.01, null, 1 / 12, ENC * 12); if (!z) continue; n++; if (z.k === x.k) ayni++; saatK += x.k; dkK += z.k; }
console.log('\n5 dk kontrolü (10 coin, Dönem B):', n, 'işlem · aynı sonuç', ayni, '· saatlik kötümser isabet %' + (100 * saatK / n).toFixed(1), '· 5 dk isabet %' + (100 * dkK / n).toFixed(1));
