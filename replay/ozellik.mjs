// ÖĞRENEN AJANIN "GÖZLERİ" — her 5m mumun KAPANIŞINDA, yalnız geçmiş veriden özellik vektörü.
// Aynı kod grafikte de çalışacak şekilde düz JavaScript (ES5 uyumlu döngüler). Price action kuralı içermez;
// yalnız fiyat, hacim ve agresif alış-satış (emir akışı) ölçüleri + isteğe bağlı LIE Yapı trendleri.
//   Fraktal getiri z-skorları : 5m, 15m, 1s, 4s, 1g, 4g pencerelerinde log getiri / (oynaklık × √n)
//   Aralıkta konum           : son 1s / 4s / 1g / 4g tepe-dip aralığında fiyatın yeri (−0,5 dip … +0,5 tepe) — ucuz/pahalı
//   Likidite uzaklığı        : 4s / 1g / 4g tepesine ve dibine uzaklık (oynaklık birimi) — stopların biriktiği uçlar
//   Oynaklık rejimi          : kısa / günlük ve günlük / haftalık oynaklık oranı (log)
//   Hacim                    : son mum ve son 1 saat hacmi / günlük ortalama (log)
//   Emir akışı (delta)       : (agresif alış − agresif satış) / hacim; 5m, 15m, 1s, 4s, 1g
//   Mum şekli                : gövde / boy, üst fitil, alt fitil
//   Zaman                    : günün saati (sin, cos), hafta sonu
//   Yapı (isteğe bağlı)      : LIE Yapı trendi 15m / 1H / 4H ve 1H / 4H aralığında EQ'ya göre konum
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const { Yapi } = motoruYukle();
export const TEMEL_ADLAR = [
  'z1', 'z3', 'z12', 'z48', 'z288', 'z1152',
  'kon12', 'kon48', 'kon288', 'kon1152',
  'tepe48', 'dip48', 'tepe288', 'dip288', 'tepe1152', 'dip1152',
  'ovKisa', 'ovUzun', 'hac1', 'hac12',
  'd1', 'd3', 'd12', 'd48', 'd288',
  'govde', 'ustFitil', 'altFitil',
  'saatSin', 'saatCos', 'haftaSonu'
];
export const YAPI_ADLAR = ['tr15', 'tr60', 'tr240', 'eq60', 'eq240'];

const kirp = (x, a) => (x > a ? a : x < -a ? -a : x);
/** b5: [{t,o,h,l,c,q,delta}] → { X: Float32Array(N×F), F, adlar, gecerli: Uint8Array } */
export function ozellikler(b5, { yapi = true } = {}) {
  const N = b5.length, adlar = TEMEL_ADLAR.concat(yapi ? YAPI_ADLAR : []), F = adlar.length;
  const X = new Float32Array(N * F), gecerli = new Uint8Array(N);
  const lc = new Float64Array(N); for (let i = 0; i < N; i++) lc[i] = Math.log(b5[i].c);
  // EWMA varyans (yarı ömür: 12, 288, 2016 mum)
  const a12 = 1 - Math.pow(0.5, 1 / 12), a288 = 1 - Math.pow(0.5, 1 / 288), a2016 = 1 - Math.pow(0.5, 1 / 2016);
  let v12 = 0, v288 = 0, v2016 = 0, qOrt = 0;
  // kayan tepe/dip (tekdüze kuyruk) pencereler
  const P = [12, 48, 288, 1152];
  const kHi = P.map(() => []), kLo = P.map(() => []);
  // kümülatif hacim ve delta
  const cq = new Float64Array(N + 1), cd = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) { cq[i + 1] = cq[i] + b5[i].q; cd[i + 1] = cd[i] + b5[i].delta; }
  // yapı akımları
  let Y = null;
  if (yapi) {
    const topla = (dk) => { const n = dk / 5, out = []; for (let i = 0; i + n <= N; i += n) { let h = -Infinity, l = Infinity; for (let j = i; j < i + n; j++) { if (b5[j].h > h) h = b5[j].h; if (b5[j].l < l) l = b5[j].l; } out.push({ t: b5[i].t, o: b5[i].o, h, l, c: b5[i + n - 1].c }); } return out; };
    // 5m dizisi UTC'ye hizalı başlamalı (15m/1H/4H sınırları)
    Y = [15, 60, 240].map((dk) => ({ bars: topla(dk), sec: dk * 60, y: new Yapi({ k: 2 }), j: 0 }));
  }
  for (let i = 0; i < N; i++) {
    const b = b5[i];
    if (i > 0) {
      const r = lc[i] - lc[i - 1];
      v12 += a12 * (r * r - v12); v288 += a288 * (r * r - v288); v2016 += a2016 * (r * r - v2016);
    } else { v12 = v288 = v2016 = 1e-6; }
    qOrt = i ? qOrt + a288 * (b.q - qOrt) : b.q;
    for (let k = 0; k < P.length; k++) {
      const hi = kHi[k], lo = kLo[k];
      while (hi.length && b5[hi[hi.length - 1]].h <= b.h) hi.pop(); hi.push(i); if (hi[0] <= i - P[k]) hi.shift();
      while (lo.length && b5[lo[lo.length - 1]].l >= b.l) lo.pop(); lo.push(i); if (lo[0] <= i - P[k]) lo.shift();
    }
    if (Y) for (const a of Y) while (a.j < a.bars.length && a.bars[a.j].t + a.sec <= b.t + 300) { a.y.step(a.bars[a.j]); a.j++; }
    if (i < 1152 + 2) continue; // ısınma (4 gün)
    const sig = Math.sqrt(v288) || 1e-4, o = i * F;
    let f = 0;
    for (const n of [1, 3, 12, 48, 288, 1152]) X[o + f++] = kirp((lc[i] - lc[i - n]) / (sig * Math.sqrt(n)), 5);
    for (let k = 0; k < P.length; k++) { const H = b5[kHi[k][0]].h, L = b5[kLo[k][0]].l; X[o + f++] = H > L ? (b.c - L) / (H - L) - 0.5 : 0; }
    for (const k of [1, 2, 3]) { const H = b5[kHi[k][0]].h, L = b5[kLo[k][0]].l, s = sig * Math.sqrt(P[k]); X[o + f++] = kirp(Math.log(H / b.c) / s, 5); X[o + f++] = kirp(Math.log(b.c / L) / s, 5); }
    X[o + f++] = kirp(0.5 * Math.log(v12 / v288), 3); X[o + f++] = kirp(0.5 * Math.log(v288 / v2016), 3);
    X[o + f++] = kirp(Math.log((b.q + 1) / (qOrt + 1)), 4); X[o + f++] = kirp(Math.log(((cq[i + 1] - cq[i - 11]) / 12 + 1) / (qOrt + 1)), 4);
    for (const n of [1, 3, 12, 48, 288]) { const q = cq[i + 1] - cq[i + 1 - n]; X[o + f++] = q > 0 ? (cd[i + 1] - cd[i + 1 - n]) / q : 0; }
    const boy = b.h - b.l;
    X[o + f++] = boy > 0 ? (b.c - b.o) / boy : 0; X[o + f++] = boy > 0 ? (b.h - Math.max(b.o, b.c)) / boy : 0; X[o + f++] = boy > 0 ? (Math.min(b.o, b.c) - b.l) / boy : 0;
    const d = new Date((b.t + 300) * 1000), sa = (d.getUTCHours() + d.getUTCMinutes() / 60) / 24 * 2 * Math.PI;
    X[o + f++] = Math.sin(sa); X[o + f++] = Math.cos(sa); X[o + f++] = d.getUTCDay() === 0 || d.getUTCDay() === 6 ? 1 : 0;
    if (Y) {
      for (const a of Y) X[o + f++] = a.y.trend;
      for (const a of [Y[1], Y[2]]) { const ar = a.y.aralik(); X[o + f++] = ar && ar.ust > ar.alt ? kirp((b.c - ar.eq) / (ar.ust - ar.alt), 2) : 0; }
    }
    gecerli[i] = 1;
  }
  return { X, F, adlar, gecerli };
}
