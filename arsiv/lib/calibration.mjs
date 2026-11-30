// Olasılık kalibrasyonu: yalnız DOĞRULAMA verisinde öğrenilir, testte dondurulur.
import { clip } from './util.mjs';

const logit = (p) => Math.log(clip(p, 1e-6, 1 - 1e-6) / (1 - clip(p, 1e-6, 1 - 1e-6)));
const sig = (x) => 1 / (1 + Math.exp(-x));

/** Platt: p' = sigmoid(a * logit(p) + b), Newton-Raphson */
export function fitPlatt(ps, ys) {
  let a = 1, b = 0;
  for (let it = 0; it < 50; it++) {
    let ga = 0, gb = 0, haa = 0, hab = 0, hbb = 0;
    for (let i = 0; i < ps.length; i++) {
      const x = logit(ps[i]);
      const q = sig(a * x + b);
      const e = q - ys[i];
      ga += e * x; gb += e;
      const w = q * (1 - q);
      haa += w * x * x; hab += w * x; hbb += w;
    }
    haa += 1e-6; hbb += 1e-6;
    const det = haa * hbb - hab * hab;
    if (Math.abs(det) < 1e-12) break;
    const da = (hbb * ga - hab * gb) / det;
    const db = (haa * gb - hab * ga) / det;
    a -= da; b -= db;
    if (Math.abs(da) + Math.abs(db) < 1e-9) break;
  }
  return { type: 'platt', a, b };
}

/** İzotonik regresyon (PAV), artan */
export function fitIsotonic(ps, ys) {
  const idx = ps.map((p, i) => i).sort((i, j) => ps[i] - ps[j]);
  const blocks = [];
  for (const i of idx) {
    blocks.push({ lo: ps[i], hi: ps[i], sum: ys[i], n: 1 });
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1], a = blocks[blocks.length - 2];
      if (a.sum / a.n <= b.sum / b.n) break;
      blocks.splice(blocks.length - 2, 2, { lo: a.lo, hi: b.hi, sum: a.sum + b.sum, n: a.n + b.n });
    }
  }
  return { type: 'isotonic', x: blocks.map((b) => (b.lo + b.hi) / 2), y: blocks.map((b) => clip(b.sum / b.n, 0.001, 0.999)) };
}

export function applyCalibration(cal, p) {
  if (!cal || cal.type === 'none') return p;
  if (cal.type === 'platt') return sig(cal.a * logit(p) + cal.b);
  const { x, y } = cal;
  if (p <= x[0]) return y[0];
  if (p >= x[x.length - 1]) return y[y.length - 1];
  let lo = 0, hi = x.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (x[m] <= p) lo = m; else hi = m;
  }
  const t = (p - x[lo]) / (x[hi] - x[lo] || 1);
  return y[lo] + t * (y[hi] - y[lo]);
}
