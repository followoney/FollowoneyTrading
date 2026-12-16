// ALPHA RADAR — öğrenme araçları (yalnız öğrenme dönemi ve ayrılmamış coinlerle çağrılır): HMM (Baum–Welch), k-ortalamalar, L2 lojistik.
// Rastgelelik sabit tohumlu üreteçten gelir: aynı veriyle aynı sonuç.
import { hmmOlab } from '../../tarama/radar_primitif.mjs';
export function ureteç(tohum) { let s = tohum >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** köşegen Gauss HMM, Baum–Welch (ölçekli ileri–geri). diziler = [[gözlem | null, …], …]; K durum. Durumlar mu[.][0]'a (hacim sapması) göre
 *  küçükten büyüğe sıralanır: 0 = en sessiz … K−1 = en hacimli. */
export function hmmEgit(diziler, K = 5, tur = 25) {
  const hepsi = []; for (const S of diziler) for (const o of S) if (o) hepsi.push(o); const d = hepsi[0].length;
  const s0 = hepsi.map((o) => o[0]).sort((a, b) => a - b), M = { pi: new Array(K).fill(1 / K), A: [], mu: [], sd: [] };
  const gs = []; for (let q = 0; q < d; q++) { let m = 0, v = 0; for (const o of hepsi) m += o[q]; m /= hepsi.length; for (const o of hepsi) v += (o[q] - m) ** 2; gs.push([m, Math.sqrt(v / hepsi.length)]); }
  for (let k = 0; k < K; k++) { M.A.push(Array.from({ length: K }, (_, j) => (j === k ? 0.9 : 0.1 / (K - 1)))); M.mu.push(gs.map(([m], q) => (q === 0 ? s0[Math.floor(((k + 0.5) / K) * s0.length)] : m))); M.sd.push(gs.map(([, s]) => Math.max(0.05, s))); }
  for (let it = 0; it < tur; it++) {
    const pi = new Array(K).fill(0), An = Array.from({ length: K }, () => new Array(K).fill(0)), w = new Array(K).fill(0), sm = Array.from({ length: K }, () => new Array(d).fill(0)), sq = Array.from({ length: K }, () => new Array(d).fill(0));
    for (const S of diziler) {
      const T = S.length; if (T < 2) continue; const B = S.map((o) => (o ? hmmOlab(M, o) : new Array(K).fill(1))), al = new Array(T), be = new Array(T), c = new Array(T);
      let a = M.pi.map((p, k) => p * B[0][k]), top = a.reduce((x, y) => x + y, 0) || 1e-300; al[0] = a.map((x) => x / top); c[0] = top;
      for (let t = 1; t < T; t++) { a = new Array(K).fill(0); for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) a[j] += al[t - 1][i] * M.A[i][j]; for (let j = 0; j < K; j++) a[j] *= B[t][j]; top = a.reduce((x, y) => x + y, 0) || 1e-300; al[t] = a.map((x) => x / top); c[t] = top; }
      be[T - 1] = new Array(K).fill(1);
      for (let t = T - 2; t >= 0; t--) { const b = new Array(K).fill(0); for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) b[i] += M.A[i][j] * B[t + 1][j] * be[t + 1][j]; be[t] = b.map((x) => x / c[t + 1]); }
      for (let t = 0; t < T; t++) {
        const g = al[t].map((x, k) => x * be[t][k]), gt = g.reduce((x, y) => x + y, 0) || 1e-300; for (let k = 0; k < K; k++) g[k] /= gt;
        if (t === 0) for (let k = 0; k < K; k++) pi[k] += g[k];
        if (S[t]) for (let k = 0; k < K; k++) { w[k] += g[k]; for (let q = 0; q < d; q++) { sm[k][q] += g[k] * S[t][q]; sq[k][q] += g[k] * S[t][q] * S[t][q]; } }
        if (t < T - 1) for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) An[i][j] += (al[t][i] * M.A[i][j] * B[t + 1][j] * be[t + 1][j]) / c[t + 1];
      }
    }
    const pt = pi.reduce((x, y) => x + y, 0); M.pi = pi.map((x) => Math.max(1e-6, x / pt));
    for (let i = 0; i < K; i++) { const s = An[i].reduce((x, y) => x + y, 0) || 1; M.A[i] = An[i].map((x) => Math.max(1e-6, x / s)); const s2 = M.A[i].reduce((x, y) => x + y, 0); M.A[i] = M.A[i].map((x) => x / s2); }
    for (let k = 0; k < K; k++) if (w[k] > 1) for (let q = 0; q < d; q++) { M.mu[k][q] = sm[k][q] / w[k]; M.sd[k][q] = Math.max(0.05, Math.sqrt(Math.max(0, sq[k][q] / w[k] - M.mu[k][q] ** 2))); }
  }
  const sira = M.mu.map((m, k) => [m[0], k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { pi: sira.map((k) => M.pi[k]), A: sira.map((i) => sira.map((j) => M.A[i][j])), mu: sira.map((k) => M.mu[k]), sd: sira.map((k) => M.sd[k]) };
}
/** k-ortalamalar (kosinüs yakınlığı; vektörler birim normluya yakın). Dönüş: merkezler */
export function kOrtalama(X, k, tohum = 7, tur = 30) {
  const r = ureteç(tohum), d = X[0].length; let C = []; const sec = new Set(); while (C.length < k) { const j = Math.floor(r() * X.length); if (!sec.has(j)) { sec.add(j); C.push(Float32Array.from(X[j])); } }
  for (let it = 0; it < tur; it++) {
    const T = Array.from({ length: k }, () => new Float64Array(d)), n = new Array(k).fill(0);
    for (const x of X) { let en = 0, eb = -Infinity; for (let j = 0; j < k; j++) { let s = 0; for (let q = 0; q < d; q++) s += x[q] * C[j][q]; if (s > eb) { eb = s; en = j; } } n[en]++; for (let q = 0; q < d; q++) T[en][q] += x[q]; }
    C = T.map((t, j) => (n[j] ? Float32Array.from(t, (v) => v / n[j]) : C[j]));
  }
  return C;
}
/** şablonu kanal başına ortalama 0 / norm 1 yapar (gunPencere ile aynı ölçek; ncc doğrudan korelasyon olur) */
export function sablonNorm(S, kanal = 3) { const uz = S.length / kanal, O = new Float32Array(S.length); for (let q = 0; q < kanal; q++) { let m = 0; for (let k = 0; k < uz; k++) m += S[q * uz + k]; m /= uz; let nr = 0; for (let k = 0; k < uz; k++) nr += (S[q * uz + k] - m) ** 2; nr = Math.sqrt(nr); for (let k = 0; k < uz; k++) O[q * uz + k] = nr > 1e-9 ? (S[q * uz + k] - m) / nr : 0; } return O; }

/** ağırlıklı L2 lojistik (Newton). X = satır dizisi (standartlaştırılmış), y 0/1, w ağırlık. Dönüş: [b0, b1…] */
export function lojistik(X, y, w, lam = 5, tur = 25) {
  const n = X.length, d = X[0].length, b = new Float64Array(d + 1); let wy = 0, ws = 0; for (let i = 0; i < n; i++) { wy += w[i] * y[i]; ws += w[i]; } b[0] = Math.log(wy / (ws - wy));
  for (let it = 0; it < tur; it++) {
    const g = new Float64Array(d + 1), H = Array.from({ length: d + 1 }, () => new Float64Array(d + 1));
    for (let i = 0; i < n; i++) { const x = X[i]; let s = b[0]; for (let q = 0; q < d; q++) s += b[q + 1] * x[q]; const p = 1 / (1 + Math.exp(-s)), e = w[i] * (p - y[i]), h = w[i] * Math.max(1e-6, p * (1 - p)); g[0] += e; H[0][0] += h; for (let q = 0; q < d; q++) { g[q + 1] += e * x[q]; H[0][q + 1] += h * x[q]; const hx = h * x[q]; for (let r = q; r < d; r++) H[q + 1][r + 1] += hx * x[r]; } }
    for (let q = 1; q <= d; q++) { g[q] += lam * b[q]; H[q][q] += lam; H[q][0] = H[0][q]; for (let r = q + 1; r <= d; r++) H[r][q] = H[q][r]; }
    const dx = coz(H, g); let buyuk = 0; for (let q = 0; q <= d; q++) { b[q] -= dx[q]; buyuk = Math.max(buyuk, Math.abs(dx[q])); } if (buyuk < 1e-6) break;
  }
  return Array.from(b);
}
function coz(A, b) { // Gauss eleme (kısmi pivot)
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; const v = M[i][i] || 1e-12; for (let r = i + 1; r < n; r++) { const f = M[r][i] / v; if (f) for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } }
  const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c]; x[i] = s / (M[i][i] || 1e-12); } return x;
}
