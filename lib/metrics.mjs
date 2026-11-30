// Değerlendirme ölçütleri.
import { clip, rng, quantileSorted, mean } from './util.mjs';

export function brier(ps, ys) {
  let s = 0;
  for (let i = 0; i < ps.length; i++) s += (ps[i] - ys[i]) ** 2;
  return s / ps.length;
}

export function logloss(ps, ys) {
  let s = 0;
  for (let i = 0; i < ps.length; i++) {
    const p = clip(ps[i], 1e-6, 1 - 1e-6);
    s -= ys[i] ? Math.log(p) : Math.log(1 - p);
  }
  return s / ps.length;
}

/** Güvenilirlik eğrisi + Beklenen Kalibrasyon Hatası (ECE), eşit genişlikte 10 kutu */
export function reliability(ps, ys, bins = 10) {
  const b = Array.from({ length: bins }, () => ({ n: 0, p: 0, y: 0 }));
  for (let i = 0; i < ps.length; i++) {
    const k = Math.min(bins - 1, Math.floor(ps[i] * bins));
    b[k].n++; b[k].p += ps[i]; b[k].y += ys[i];
  }
  let ece = 0;
  const curve = [];
  for (const x of b) {
    if (!x.n) continue;
    const pm = x.p / x.n, ym = x.y / x.n;
    ece += (x.n / ps.length) * Math.abs(pm - ym);
    curve.push({ p: pm, y: ym, n: x.n });
  }
  return { ece, curve };
}

export function accuracy(ps, ys) {
  let ok = 0, tp = 0, tn = 0, pos = 0, neg = 0;
  for (let i = 0; i < ps.length; i++) {
    const pred = ps[i] > 0.5 ? 1 : 0;
    if (pred === ys[i]) ok++;
    if (ys[i]) { pos++; if (pred) tp++; } else { neg++; if (!pred) tn++; }
  }
  return { accuracy: ok / ps.length, balanced: 0.5 * ((pos ? tp / pos : 0) + (neg ? tn / neg : 0)) };
}

/** Kuantil kaybı (pinball) */
export function pinball(qPred, y, q) {
  const d = y - qPred;
  return Math.max(q * d, (q - 1) * d);
}

export function equityStats(pnls) {
  let eq = 0, peak = 0, maxDD = 0;
  const curve = [];
  for (const x of pnls) {
    eq += x;
    curve.push(eq);
    if (eq > peak) peak = eq;
    if (peak - eq > maxDD) maxDD = peak - eq;
  }
  const sorted = [...pnls].sort((a, b) => a - b);
  const k = Math.max(1, Math.floor(sorted.length * 0.05));
  const cvar5 = sorted.length ? mean(sorted.slice(0, k)) : null;
  return { total: eq, n: pnls.length, mean: pnls.length ? eq / pnls.length : null, maxDD, cvar5, curve };
}

/**
 * Blok bootstrap: gün blokları (bağımsız gün varsayımı) ile istatistiğin güven aralığı.
 * @param {Array<Array<any>>} blocks gün başına kayıt listesi
 * @param {(rows:any[])=>number} stat
 */
export function blockBootstrap(blocks, stat, { reps = 1000, seed = 7, alpha = 0.05 } = {}) {
  const r = rng(seed);
  const vals = [];
  for (let k = 0; k < reps; k++) {
    const rows = [];
    for (let i = 0; i < blocks.length; i++) rows.push(...blocks[Math.floor(r() * blocks.length)]);
    const v = stat(rows);
    if (Number.isFinite(v)) vals.push(v);
  }
  vals.sort((a, b) => a - b);
  return { lo: quantileSorted(vals, alpha / 2), hi: quantileSorted(vals, 1 - alpha / 2), reps: vals.length };
}
