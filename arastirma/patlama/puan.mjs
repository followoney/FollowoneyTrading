// PUAN FORMÜLÜ (çok değişkenli): bütün izler tek bir puana ağırlıklandırılır. Yalnız GELİŞTİRME dönemi kullanılır:
// öğrenme ≤ 2025-12-31, doğrulama 2026-01-01 → 2026-05-25 (sınav dönemi kapalı kalır).
// Evren: hazırlık katmanı (Alpha ya da 250 günden genç) VE son 3 saatte hacim ≥ 2× (bir şey oluyor) saatleri.
// Model 1: lojistik — 7 günde ×2 olasılığı. Model 2: doğrusal — D işleminin (+%50 / −%33 / 7 gün) getirisi (kırpılmış).
// Doğrulamada puana göre dilimler: isabet, D ortalaması (haftaya öbekli t), yön yarışı. Ağırlıklar veri/patlama/puan_model.json'a yazılır.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { liste, oku, hesapla, btcHarita, isiHazirla, islemD, yaris, GELISTIRME_SON, KOK } from '../../tarama/ortak.mjs';
const TAM = process.argv.includes('--tam'), FONSUZ = process.argv.includes('--fonsuz');
const OGR_SON = TAM ? GELISTIRME_SON + 1 : Date.parse('2026-01-01T00:00:00Z') / 1000;
import { OZ } from '../../tarama/puan_oz.mjs';
const AD = Object.keys(OZ).filter((k) => !(FONSUZ && k.startsWith('fon'))), P = AD.length;
const BTC = btcHarita(), ISI = isiHazirla(), L = liste();
const X = [], Y = [], Dg = [], T = [], S = [], YR = [];
for (const m of L) {
  const D = oku(m.s); if (!D) continue;
  for (const x of hesapla(D, m, BTC, ISI)) {
    if (x.t > GELISTIRME_SON || !isFinite(x.y168) || !(x.alpha === 1 || x.yas < 250) || !(x.vk3 >= 2)) continue;
    X.push(Float64Array.from(AD, (k) => OZ[k](x))); Y.push(x.y168 >= 2 ? 1 : 0); Dg.push(islemD(D, x.i)); T.push(x.t); S.push(m.s); YR.push(yaris(D, x.i));
  }
}
const N = X.length, ogr = [], dog = []; for (let j = 0; j < N; j++) (T[j] < OGR_SON ? ogr : dog).push(j);
if (TAM) for (let j = 0; j < N; j++) if (T[j] >= Date.parse('2026-01-01T00:00:00Z') / 1000) dog.push(j);
console.log(`satır ${N} · öğrenme ${ogr.length} · doğrulama ${dog.length} · özellik ${P}`);
// ölçekleme (yalnız öğrenmeden)
const mu = new Float64Array(P), sd = new Float64Array(P);
for (const j of ogr) for (let k = 0; k < P; k++) mu[k] += X[j][k] / ogr.length;
for (const j of ogr) for (let k = 0; k < P; k++) sd[k] += (X[j][k] - mu[k]) ** 2 / ogr.length;
for (let k = 0; k < P; k++) sd[k] = Math.sqrt(sd[k]) || 1;
const z = (j) => { const v = new Float64Array(P + 1); v[0] = 1; for (let k = 0; k < P; k++) v[k + 1] = (X[j][k] - mu[k]) / sd[k]; return v; };
const Z = new Array(N); for (let j = 0; j < N; j++) Z[j] = z(j);
// Newton (IRLS) ile L2 cezalı lojistik ve ridge doğrusal
function coz(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
function lojistik(idx, lam = 5) {
  let w = new Float64Array(P + 1);
  for (let it = 0; it < 12; it++) {
    const H = Array.from({ length: P + 1 }, () => new Float64Array(P + 1)), g = new Float64Array(P + 1);
    for (const j of idx) { const v = Z[j]; let s = 0; for (let k = 0; k <= P; k++) s += w[k] * v[k]; const p = 1 / (1 + Math.exp(-s)), q = p * (1 - p); for (let a = 0; a <= P; a++) { g[a] += (Y[j] - p) * v[a]; for (let c = a; c <= P; c++) H[a][c] += q * v[a] * v[c]; } }
    for (let a = 0; a <= P; a++) { for (let c = 0; c < a; c++) H[a][c] = H[c][a]; if (a) { H[a][a] += lam; g[a] -= lam * w[a]; } }
    const d = coz(H, g); let m = 0; for (let k = 0; k <= P; k++) { w[k] += d[k]; m = Math.max(m, Math.abs(d[k])); } if (m < 1e-6) break;
  }
  return w;
}
function ridge(idx, hedef, lam = 50) {
  const A = Array.from({ length: P + 1 }, () => new Float64Array(P + 1)), b = new Float64Array(P + 1);
  for (const j of idx) { const v = Z[j], y = hedef[j]; for (let a = 0; a <= P; a++) { b[a] += v[a] * y; for (let c = a; c <= P; c++) A[a][c] += v[a] * v[c]; } }
  for (let a = 0; a <= P; a++) { for (let c = 0; c < a; c++) A[a][c] = A[c][a]; if (a) A[a][a] += lam; }
  return coz(A, b);
}
const DgK = Dg.map((x) => Math.max(-0.4, Math.min(0.5, x)));
const w1 = lojistik(ogr), w2 = ridge(ogr, DgK);
const puan = (w, j) => { let s = 0; for (let k = 0; k <= P; k++) s += w[k] * Z[j][k]; return s; };
// doğrulama: puan dilimleri; sinyaller aynı kontratta 72 saat soğumalı (en yüksek puanlı dilimler için anlamlı)
const tst = (a) => { const n = a.length, m = a.reduce((s, x) => s + x, 0) / n; if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
function esikler(w) { const og = ogr.map((j) => puan(w, j)).sort((a, b) => a - b); return Object.fromEntries([0.5, 0.8, 0.9, 0.95, 0.98, 0.99, 0.995].map((q) => [q, og[Math.floor(q * (og.length - 1))]])); }
function rapor(ad, w) {
  const out = [`\n${ad} · doğrulama (2026-01 → 2026-05) · puan eşiği (öğrenmedeki yüzdelik) → soğumalı sinyaller`];
  const og = ogr.map((j) => puan(w, j)).sort((a, b) => a - b), esik = (q) => og[Math.floor(q * (og.length - 1))];
  out.push('dilim        sinyal  coin  isabet%  yön7g%   D ort%  haftaT   D kaz%');
  for (const q of [0, 0.5, 0.8, 0.9, 0.95, 0.98, 0.99, 0.995]) {
    const e = esik(q), sec = dog.filter((j) => puan(w, j) >= e).sort((a, b) => (S[a] < S[b] ? -1 : S[a] > S[b] ? 1 : T[a] - T[b]));
    const sin = []; let sonS = '', sonT = -Infinity; for (const j of sec) { if (S[j] !== sonS) { sonS = S[j]; sonT = -Infinity; } if (T[j] - sonT >= 72 * 3600) { sin.push(j); sonT = T[j]; } }
    if (!sin.length) continue;
    const Wk = new Map(); for (const j of sin) { const k = Math.floor(T[j] / 604800), g = Wk.get(k) || [0, 0]; g[0] += Dg[j]; g[1]++; Wk.set(k, g); }
    const yu = sin.filter((j) => YR[j] === 1).length, ya = sin.filter((j) => YR[j] === -1).length;
    out.push(`üst %${(100 * (1 - q)).toFixed(1).padStart(5)}  ${String(sin.length).padStart(6)} ${String(new Set(sin.map((j) => S[j])).size).padStart(5)} ${(100 * sin.filter((j) => Y[j]).length / sin.length).toFixed(2).padStart(8)} ${(100 * yu / (yu + ya)).toFixed(1).padStart(7)} ${(100 * sin.reduce((s, j) => s + Dg[j], 0) / sin.length).toFixed(2).padStart(8)} ${tst([...Wk.values()].map((g) => g[0] / g[1])).toFixed(2).padStart(7)} ${(100 * sin.filter((j) => Dg[j] > 0).length / sin.length).toFixed(0).padStart(7)}`);
  }
  out.push('ağırlıklar (ölçekli, büyükten küçüğe): ' + AD.map((k, i) => [k, w[i + 1]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v.toFixed(3)}`).join(' · '));
  return out.join('\n');
}
const R = rapor('MODEL 1 (lojistik, ×2 olasılığı)', w1) + '\n' + rapor('MODEL 2 (doğrusal, D getirisi)', w2);
const ek = (TAM ? '_tam' : '') + (FONSUZ ? '_fonsuz' : '');
writeFileSync(join(KOK, 'puan' + ek + '.txt'), R + '\n');
writeFileSync(join(KOK, 'puan_model' + ek + '.json'), JSON.stringify({ AD, mu: [...mu], sd: [...sd], w1: [...w1], w2: [...w2], ogrSon: OGR_SON, esik1: esikler(w1), esik2: esikler(w2) }));
console.log(R);
