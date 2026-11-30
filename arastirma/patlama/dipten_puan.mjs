// DİPTEN PATLAMA PUANI — dipten.mjs örneğiyle (yalnız geliştirme dönemi) ağırlıklı lojistik formül.
// Öğrenme: ≤ 2025-12-31 · doğrulama: 2026-01-01 → 2026-05-25 (sınav dönemi kapalı). Negatifler %5 örneklendiği için ağırlık 20.
// Doğrulamada puan dilimleri: 14 günde ×2 olasılığı (saat düzeyinde), 7 günde ×1,5, önce ne kadar düştü, kaç kat çıktı.
// Ağırlıklar veri/patlama/dipten_model.json'a yazılır. Kullanım: node arastirma/patlama/dipten_puan.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, GELISTIRME_SON } from '../../tarama/ortak.mjs';
const { OZ, ORN } = JSON.parse(readFileSync(join(KOK, 'dipten_ornek.json'), 'utf8'));
const k = (a, b) => (x) => (isFinite(x) ? Math.min(b, Math.max(a, x)) : 0), lg = (x) => Math.log(Math.max(1e-6, x)), lp = (x) => Math.log1p(Math.max(0, x || 0));
// izlerin dönüşümü (aşırı uçlar kırpılır, sayılar log)
export const DON = {
  lv1g: k(-3, 4), lv3g: k(-3, 4), lv7g: k(-3, 4), ln3g: k(-3, 4), lsz3g: k(-2, 2), buy72: k(0.3, 0.7), buy7g: k(0.35, 0.65), dar7g: (x) => k(-4, 1)(lg(x)), sik: k(0, 1.5),
  tabanSaat: lp, yukDip: k(-0.3, 0.5), tepe90: k(0, 1), dip30: k(1, 1.3), r24: k(-0.4, 0.4), r72: k(-0.5, 0.2), r7g: k(-0.7, 0.5), r30: k(-0.9, 1), oyn: (x) => k(-2, 2)(lg(x)),
  fon: (x) => k(-30, 30)(1e4 * x), fon7g: (x) => k(-30, 30)(1e4 * x), fonMin7g: (x) => k(-100, 30)(1e4 * x), alpha: k(0, 1), meme: k(0, 1), lyas: k(0, 9), llik: k(8, 24),
  oncekiPompa: lp, sonPompaGun: (x) => k(0, 1)(x / 365), sektorIsi: lp, alphaIsi: lp, piyasaIsi: lp, piyasaDip: k(0, 1), btc72: k(-0.2, 0.2), btcTepe30: k(0.5, 1), hacimEgim: k(-0.3, 0.3),
};
const P = OZ.length, OGR = Date.parse('2026-01-01T00:00:00Z') / 1000;
const X = ORN.map((r) => Float64Array.from(OZ, (ad, q) => DON[ad](r.x[q])));
const ogr = [], dog = []; ORN.forEach((r, j) => { if (r.t < OGR) ogr.push(j); else if (r.t <= GELISTIRME_SON) dog.push(j); });
const mu = new Float64Array(P), sd = new Float64Array(P); let W0 = 0;
for (const j of ogr) { W0 += ORN[j].w; for (let q = 0; q < P; q++) mu[q] += ORN[j].w * X[j][q]; } for (let q = 0; q < P; q++) mu[q] /= W0;
for (const j of ogr) for (let q = 0; q < P; q++) sd[q] += ORN[j].w * (X[j][q] - mu[q]) ** 2; for (let q = 0; q < P; q++) sd[q] = Math.sqrt(sd[q] / W0) || 1;
const Z = X.map((x) => { const v = new Float64Array(P + 1); v[0] = 1; for (let q = 0; q < P; q++) v[q + 1] = (x[q] - mu[q]) / sd[q]; return v; });
function coz(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
function lojistik(idx, lam) {
  const w = new Float64Array(P + 1), Wt = idx.reduce((s, j) => s + ORN[j].w, 0), olc = idx.length / Wt; // ağırlıklar ortalama 1'e ölçeklenir
  for (let it = 0; it < 15; it++) {
    const Hs = Array.from({ length: P + 1 }, () => new Float64Array(P + 1)), g = new Float64Array(P + 1);
    for (const j of idx) { const v = Z[j], a = ORN[j].w * olc; let s = 0; for (let q = 0; q <= P; q++) s += w[q] * v[q]; const p = 1 / (1 + Math.exp(-s)), qq = a * p * (1 - p); for (let x = 0; x <= P; x++) { g[x] += a * (ORN[j].y - p) * v[x]; for (let y = x; y <= P; y++) Hs[x][y] += qq * v[x] * v[y]; } }
    for (let x = 0; x <= P; x++) { for (let y = 0; y < x; y++) Hs[x][y] = Hs[y][x]; if (x) { Hs[x][x] += lam; g[x] -= lam * w[x]; } }
    const d = coz(Hs, g); let m = 0; for (let q = 0; q <= P; q++) { w[q] += d[q]; m = Math.max(m, Math.abs(d[q])); } if (m < 1e-7) break;
  }
  return w;
}
const puan = (w, j) => { let s = 0; for (let q = 0; q <= P; q++) s += w[q] * Z[j][q]; return s; };
const yuzdelik = (w, idx, q) => { const A = idx.map((j) => [puan(w, j), ORN[j].w]).sort((a, b) => a[0] - b[0]), T = A.reduce((s, x) => s + x[1], 0); let acc = 0; for (const [p, ww] of A) { acc += ww; if (acc >= q * T) return p; } return A[A.length - 1][0]; };
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const rapor = (ad, w) => {
  const S = [`\n${ad} · doğrulama 2026-01 → 2026-05 (saat düzeyinde, ağırlıklı)`], taban = dog.reduce((s, j) => s + ORN[j].y, 0) / dog.reduce((s, j) => s + ORN[j].w, 0);
  S.push(`taban: 14 günde ×2 %${(100 * taban).toFixed(2)}`, 'dilim       saat   ×2 (14g)   kat    ×1,5 (7g)  önce düşüş (md)  tepe (md, ×2 olanlar)  kontrat');
  for (const q of [0.8, 0.9, 0.95, 0.98, 0.99, 0.995, 0.999]) {
    const e = yuzdelik(w, ogr, q), sec = dog.filter((j) => puan(w, j) >= e), Wt = sec.reduce((s, j) => s + ORN[j].w, 0); if (!sec.length) continue;
    const p2 = sec.reduce((s, j) => s + ORN[j].y, 0) / Wt, p7 = sec.reduce((s, j) => s + ORN[j].w * ORN[j].y7, 0) / Wt;
    S.push(`üst %${(100 * (1 - q)).toFixed(1).padStart(4)}  ${String(Math.round(Wt)).padStart(6)}   %${(100 * p2).toFixed(1).padStart(5)}   ${(p2 / taban).toFixed(1).padStart(4)}×   %${(100 * p7).toFixed(1).padStart(5)}      ${(100 * (md(sec.map((j) => ORN[j].dus)) - 1)).toFixed(0).padStart(4)}%            ×${md(sec.filter((j) => ORN[j].y).map((j) => ORN[j].kat)).toFixed(2)}             ${new Set(sec.map((j) => ORN[j].s)).size}`);
  }
  S.push('ağırlıklar: ' + OZ.map((ad, q) => [ad, w[q + 1]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([a, v]) => `${a} ${v >= 0 ? '+' : ''}${v.toFixed(2)}`).join(' · '));
  return S.join('\n');
};
const w = lojistik(ogr, 5), R = rapor('DİPTEN PUAN (lojistik, 34 iz, λ=5)', w);
const esik = Object.fromEntries([0.8, 0.9, 0.95, 0.98, 0.99, 0.995, 0.999].map((q) => [q, yuzdelik(w, ogr, q)]));
writeFileSync(join(KOK, 'dipten_model.json'), JSON.stringify({ AD: OZ, mu: [...mu], sd: [...sd], w: [...w], esik, ogrSon: OGR }));
writeFileSync(join(KOK, 'dipten_puan.txt'), R + '\n'); console.log(R);
