// Ortak sayısal yardımcılar. Dış bağımlılık yok.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';

export const EPS = 1e-12;

export function clip(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

export function logsumexp(arr) {
  let m = -Infinity;
  for (const x of arr) if (x > m) m = x;
  if (m === -Infinity) return -Infinity;
  let s = 0;
  for (const x of arr) s += Math.exp(x - m);
  return m + Math.log(s);
}

export function mean(a) {
  if (!a.length) return NaN;
  let s = 0;
  for (const x of a) s += x;
  return s / a.length;
}

export function std(a) {
  if (a.length < 2) return NaN;
  const m = mean(a);
  let s = 0;
  for (const x of a) s += (x - m) * (x - m);
  return Math.sqrt(s / (a.length - 1));
}

export function median(a) {
  if (!a.length) return NaN;
  const b = Float64Array.from(a).sort();
  const n = b.length;
  return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
}

// Ölçek: MAD * 1.4826 (normal dağılımda std'ye eşit)
export function madScale(a) {
  const m = median(a);
  return 1.4826 * median(a.map((x) => Math.abs(x - m)));
}

export function quantileSorted(sorted, q) {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// Lanczos log-gamma
export function lgamma(z) {
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

// Düzenlenmiş eksik beta fonksiyonu I_x(a,b) (Numerical Recipes, sürekli kesir)
function betacf(a, b, x) {
  const MAXIT = 300, FPMIN = 1e-300, EP = 3e-14;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EP) break;
  }
  return h;
}
export function betainc(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

// Student-t (konum mu, ölçek s, serbestlik nu)
export function studentLogPdf(x, mu, s, nu) {
  const z = (x - mu) / s;
  return lgamma((nu + 1) / 2) - lgamma(nu / 2) - 0.5 * Math.log(nu * Math.PI) - Math.log(s)
    - ((nu + 1) / 2) * Math.log1p((z * z) / nu);
}
export function studentCdf(x, mu, s, nu) {
  const t = (x - mu) / s;
  const ib = betainc(nu / (nu + t * t), nu / 2, 0.5);
  return t >= 0 ? 1 - 0.5 * ib : 0.5 * ib;
}

// Normal dağılım
export function normCdf(x) {
  // Abramowitz-Stegun 7.1.26 yerine erf için yüksek doğruluklu yaklaşım
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
    * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

export function sha256File(path) {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256');
    createReadStream(path).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });
}

export function sha256(str) {
  return createHash('sha256').update(str).digest('hex');
}

// Deterministik rastgele sayı üreteci (mulberry32) — bootstrap ve kontroller için
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Ondalık metni tam sayı birime çevirir: ("60377.40", 1) -> 603774 . Kayan nokta hatası yok.
export function decToInt(str, decimals) {
  const s = String(str).trim();
  const neg = s[0] === '-';
  const body = neg ? s.slice(1) : s;
  const [ip, fp = ''] = body.split('.');
  if (fp.length > decimals && /[1-9]/.test(fp.slice(decimals))) {
    throw new Error(`fiyat ${s} tick hassasiyetinden (${decimals} ondalık) ince`);
  }
  const frac = (fp + '0'.repeat(decimals)).slice(0, decimals);
  const v = Number(ip || '0') * 10 ** decimals + Number(frac || '0');
  return neg ? -v : v;
}
