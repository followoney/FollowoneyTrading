// Uzman modeller + rejim geçişli Bayes karışımı.
// r = 1e4 * ln(C[t+1]/C[t])  (baz puan). Her uzman: Student-t(nu, mu_i(t), s_i(t)).
// Önsel:   prior_i(t) = sum_j T[j,i] * post_j(t-1),  T[j,i] = (1-h)*1[j=i] + h*pi_i
// Sonsal:  post_i(t) ∝ prior_i(t) * p_i(r_t | F_{t-1})^eta      (yalnız r_t OLGUNLAŞINCA)
// Bu, Kelly/log-skordan esinlenen Bayesçi uzman güncellemesidir; Kelly ile yön olasılığı üretmez.
import { logsumexp, studentLogPdf, studentCdf, median, madScale, clip } from './util.mjs';

/* ---------------- Ridge regresyon (kapalı form, küçük boyut) ---------------- */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let k = c; k <= n; k++) M[c][k] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row) => row[n]);
}

/** X: satırlar (özellik vektörü), y: hedef. Sabit terim cezalandırılmaz. */
export function ridgeFit(X, y, lambda) {
  const p = X.length ? X[0].length : 0;
  const d = p + 1;
  const A = Array.from({ length: d }, () => new Array(d).fill(0));
  const b = new Array(d).fill(0);
  for (let i = 0; i < X.length; i++) {
    const x = [1, ...X[i]];
    for (let a = 0; a < d; a++) {
      b[a] += x[a] * y[i];
      for (let c = 0; c < d; c++) A[a][c] += x[a] * x[c];
    }
  }
  for (let a = 1; a < d; a++) A[a][a] += lambda * X.length;
  const w = solve(A, b);
  return { intercept: w[0], coef: w.slice(1) };
}

/* ---------------- Özellik standardizasyonu (yalnız eğitim verisinden) ---------------- */
export function fitScaler(X) {
  const p = X.length ? X[0].length : 0;
  const med = [], sc = [];
  for (let j = 0; j < p; j++) {
    const col = X.map((r) => r[j]).filter((v) => Number.isFinite(v));
    med.push(median(col));
    sc.push(madScale(col) || 1);
  }
  return { med, sc };
}
export function applyScaler(s, x) {
  return x.map((v, j) => (Number.isFinite(v) ? clip((v - s.med[j]) / s.sc[j], -5, 5) : 0));
}

/* ---------------- Uzman ---------------- */
export class Expert {
  /**
   * @param {string} name
   * @param {(row:object)=>number[]|null} featureFn  null -> özellik eksik (uzman o barda tahmin vermez)
   */
  constructor(name, featureFn) {
    this.name = name;
    this.featureFn = featureFn;
    this.fitted = false;
  }

  /** rows: {feat: object, y: number, vol: number}; vol nedensel volatilite (bp) */
  fit(rows, { lambda = 1, nu = 5 } = {}) {
    const X = [], y = [], v = [];
    for (const r of rows) {
      const f = this.featureFn(r);
      if (!f || !Number.isFinite(r.y) || !(r.vol > 0)) continue;
      X.push(f); y.push(r.y); v.push(r.vol);
    }
    this.n = X.length;
    if (this.n < 50) { this.fitted = false; this.reason = 'INSUFFICIENT_SAMPLE'; return this; }
    this.scaler = fitScaler(X);
    const Z = X.map((x) => applyScaler(this.scaler, x));
    // hedef ve özellikler volatiliteye bölünerek (heteroskedastisite) ağırlıklandırılır
    const Zs = Z.map((z, i) => z);
    const ys = y.map((yy, i) => yy / v[i]);
    this.model = Z[0].length ? ridgeFit(Zs, ys, lambda) : { intercept: median(ys), coef: [] };
    const resid = ys.map((yy, i) => yy - this.#lin(Z[i]));
    this.c = madScale(resid) || 1;   // ölçek çarpanı: s_i(t) = c * vol_t
    this.nu = nu;
    this.lambda = lambda;
    this.fitted = true;
    return this;
  }

  #lin(z) {
    let m = this.model.intercept;
    for (let j = 0; j < z.length; j++) m += this.model.coef[j] * z[j];
    return m;
  }

  /** @returns {{mu:number, s:number, nu:number}|null} */
  predict(row) {
    if (!this.fitted || !(row.vol > 0)) return null;
    const f = this.featureFn(row);
    if (!f) return null;
    const z = applyScaler(this.scaler, f);
    return { mu: this.#lin(z) * row.vol, s: this.c * row.vol, nu: this.nu };
  }

  toJSON() {
    return { name: this.name, fitted: this.fitted, n: this.n, nu: this.nu, lambda: this.lambda, c: this.c, model: this.model, scaler: this.scaler, reason: this.reason };
  }
}

/* ---------------- Karışım dağılımı yardımcıları ---------------- */
export function mixtureCdf(comps, x) {
  let p = 0;
  for (const c of comps) p += c.w * studentCdf(x, c.mu, c.s, c.nu);
  return p;
}
export function mixtureQuantile(comps, q) {
  let lo = Infinity, hi = -Infinity;
  for (const c of comps) {
    lo = Math.min(lo, c.mu - 60 * c.s);
    hi = Math.max(hi, c.mu + 60 * c.s);
  }
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (mixtureCdf(comps, mid) < q) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Tahmin özetini üretir.
 * @param {Array<{w:number,mu:number,s:number,nu:number,name?:string}>} comps
 * @param {{flatBp?:number, costBp?:number}} o
 */
export function summarize(comps, { flatBp = 0.5, costBp = 0, quantiles = true } = {}) {
  const W = comps.reduce((a, c) => a + c.w, 0);
  const cs = comps.map((c) => ({ ...c, w: c.w / W }));
  const F0 = mixtureCdf(cs, 0);
  const Fp = mixtureCdf(cs, flatBp);
  const Fm = mixtureCdf(cs, -flatBp);
  const mean = cs.reduce((a, c) => a + c.w * c.mu, 0);
  // uzman anlaşmazlığı: ortalamaların ağırlıklı std'si / tipik ölçek
  const sBar = cs.reduce((a, c) => a + c.w * c.s, 0);
  const varMu = cs.reduce((a, c) => a + c.w * (c.mu - mean) ** 2, 0);
  return {
    p_up: 1 - F0,                      // P(r > 0)
    p_down: F0,                        // P(r < 0)
    p_up_flat: 1 - Fp,                 // P(r > +flat)
    p_flat: Fp - Fm,                   // P(|r| <= flat)
    p_down_flat: Fm,                   // P(r < -flat)   (üçü toplam 1)
    expected_bp: mean,
    q05_bp: quantiles ? mixtureQuantile(cs, 0.05) : null,
    q50_bp: quantiles ? mixtureQuantile(cs, 0.5) : null,
    q95_bp: quantiles ? mixtureQuantile(cs, 0.95) : null,
    p_long_net_positive: 1 - mixtureCdf(cs, costBp),
    p_short_net_positive: mixtureCdf(cs, -costBp),
    model_uncertainty: Math.sqrt(varMu) / (sBar || 1),
    weights: Object.fromEntries(cs.map((c) => [c.name ?? '?', c.w]))
  };
}

/* ---------------- Rejim geçişli Bayes karışımı ---------------- */
export class RegimeMixture {
  /**
   * @param {string[]} names
   * @param {{h:number, eta:number, pi?:number[]}} o
   */
  constructor(names, { h = 0.01, eta = 1, pi } = {}) {
    this.names = names;
    this.h = h;
    this.eta = eta;
    const k = names.length;
    this.pi = pi ?? new Array(k).fill(1 / k);
    this.logPost = this.pi.map(Math.log); // başlangıç: önsel = pi
  }

  /** Sonraki adım için önsel (log): log( sum_j T[j,i] post_j ) */
  logPrior() {
    const post = normalizeLog(this.logPost).map(Math.exp);
    return post.map((pi_i, i) => Math.log((1 - this.h) * post[i] + this.h * this.pi[i] * 1 + 1e-300) );
  }

  prior() {
    return normalizeLog(this.logPrior()).map(Math.exp);
  }

  /**
   * Gerçekleşen r_t ile güncelle. logLik[i] = log p_i(r_t | F_{t-1}); null -> uzman o barda tahmin vermedi
   * (önseli değişmeden taşınır: log-olabilirlik = karışımın ortalaması kullanılır, cezasız/ödülsüz).
   */
  update(logLik) {
    const lp = this.logPrior();
    const ok = logLik.map((x) => x !== null && Number.isFinite(x));
    // Tahmin vermeyen uzmana, tahmin verenlerin karışım yoğunluğu atanır: ağırlığı göreli olarak
    // ne ödüllendirilir ne cezalandırılır (eksik veri = sıfır bilgi, sıfır likidite değil).
    const vLp = lp.filter((_, i) => ok[i]);
    const vLl = logLik.filter((_, i) => ok[i]);
    const fill = vLp.length ? logsumexp(vLp.map((p, j) => p + vLl[j])) - logsumexp(vLp) : 0;
    const raw = lp.map((p, i) => p + this.eta * (ok[i] ? logLik[i] : fill));
    this.logPost = normalizeLog(raw);
    return this.logPost.map(Math.exp);
  }
}

export function normalizeLog(arr) {
  const z = logsumexp(arr);
  return arr.map((x) => x - z);
}

/** Bir uzmanın gerçekleşen değere log-olabilirliği */
export function expertLogLik(pred, r) {
  return pred ? studentLogPdf(r, pred.mu, pred.s, pred.nu) : null;
}
