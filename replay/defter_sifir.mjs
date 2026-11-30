// KOMİSYONSUZ OLSAYDI? — defter_strateji.mjs ile AYNI model (ilk yarıda kurulur, ikinci yarıda sınanır). 2026-11-23, betimleyici.
// Sorular: (1) ücret sıfırken 5000 $ hesap, 1x / 3x / 5x / 10x / 25x kaldıraçla günde ne kazanılır, en büyük düşüş ne, hesap
// eriyor mu (bakiye 1000 $'ın altına inerse "battı")? (2) Sinyalden 1 dk GEÇ girilirse (gerçek dünyada veri + emir gecikmesi)
// avantaj kalıyor mu? (3) Sıfır ücrete rağmen kalan maliyet: büyük emirde kayma ~1 bp → ayrıca yazılır.
// Kullanım: node --max-old-space-size=6144 replay/defter_sifir.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const D = veri3({ dir: AKIS }), N = D.N, C = D.c;
const dep = {}; for (const k of ['b1', 'a1', 'b2', 'a2', 'b5', 'a5']) dep[k] = new Float64Array(N).fill(NaN);
for (const f of readdirSync(join(AKIS, 'derinlik')).filter((x) => x.endsWith('.jsonl')).sort()) for (const l of readFileSync(join(AKIS, 'derinlik', f), 'utf8').split('\n')) {
  if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } const i = Math.round((r.t - D.t0) / 60); if (i < 0 || i >= N) continue; for (const k in dep) if (r[k] > 0) dep[k][i] = r[k];
}
const nan = () => new Float64Array(N).fill(NaN), F = {};
const denge = (b, a) => { const o = nan(); for (let i = 0; i < N; i++) if (b[i] > 0 && a[i] > 0) o[i] = (b[i] - a[i]) / (b[i] + a[i]); return o; };
F.D1 = denge(dep.b1, dep.a1); F.D2 = denge(dep.b2, dep.a2); F.D5 = denge(dep.b5, dep.a5);
F.D1g = nan(); { let s = 0, m = 0; for (let i = 0; i < N; i++) { const x = F.D1[i]; if (isFinite(x)) { s += x; m++; } if (i >= 1440) { const y = F.D1[i - 1440]; if (isFinite(y)) { s -= y; m--; } } if (isFinite(x) && m > 720) F.D1g[i] = x - s / m; } }
F.D1d = nan(); for (let i = 15; i < N; i++) F.D1d[i] = F.D1[i] - F.D1[i - 15];
const akis = (w) => { const o = nan(); let sq = 0, sd = 0; for (let i = 0; i < N; i++) { sq += D.q[i]; sd += 2 * D.tb[i] - D.q[i]; if (i >= w) { sq -= D.q[i - w]; sd -= 2 * D.tb[i - w] - D.q[i - w]; } if (i >= w && sq > 0) o[i] = sd / sq; } return o; };
F.A1 = akis(1); F.A5 = akis(5); F.A15 = akis(15);
for (const w of [1, 5, 15, 60]) { const o = (F['M' + w] = nan()); for (let i = w; i < N; i++) o[i] = (C[i] / C[i - w] - 1) * 1e4; }
F.OI15 = nan(); for (let i = 15; i < N; i++) if (D.oi[i] > 0 && D.oi[i - 15] > 0) F.OI15[i] = (D.oi[i] / D.oi[i - 15] - 1) * 1e4;
F.V15 = nan(); for (let i = 15; i < N; i++) { let s = 0; for (let k = i - 14; k <= i; k++) s += Math.abs(C[k] / C[k - 1] - 1); F.V15[i] = s * 1e4; }
const AD = Object.keys(F), P = AD.length;
const ORTA = Date.UTC(2025, 4, 22) / 1000, egitim = (i) => D.t0 + i * 60 < ORTA;
const tamam = (i) => { for (const a of AD) if (!isFinite(F[a][i])) return false; return C[i] > 0; };
function coz(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[n] / r[i]);
}
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const sonuc = {};
const gunSinav = (N - (ORTA - D.t0) / 60) / 1440;
for (const h of [1, 5, 15, 60]) {
  const mu = new Float64Array(P), sd = new Float64Array(P); let n = 0;
  for (let i = 60; i + h < N; i++) if (egitim(i) && tamam(i)) { n++; AD.forEach((a, k) => { mu[k] += F[a][i]; sd[k] += F[a][i] ** 2; }); }
  for (let k = 0; k < P; k++) { mu[k] /= n; sd[k] = Math.sqrt(sd[k] / n - mu[k] ** 2) || 1; }
  let ys = 0, ys2 = 0, ny = 0; for (let i = 60; i + h < N; i++) if (egitim(i) && tamam(i)) { const y = (C[i + h] / C[i] - 1) * 1e4; ys += y; ys2 += y * y; ny++; }
  const ysd = Math.sqrt(ys2 / ny - (ys / ny) ** 2), kirp = 5 * ysd;
  const XtX = Array.from({ length: P + 1 }, () => new Float64Array(P + 1)), Xty = new Float64Array(P + 1), x = new Float64Array(P + 1);
  for (let i = 60; i + h < N; i++) {
    if (!egitim(i) || !tamam(i)) continue; x[0] = 1; for (let k = 0; k < P; k++) x[k + 1] = (F[AD[k]][i] - mu[k]) / sd[k];
    const y = Math.max(-kirp, Math.min(kirp, (C[i + h] / C[i] - 1) * 1e4));
    for (let a = 0; a <= P; a++) { Xty[a] += x[a] * y; for (let b = 0; b <= P; b++) XtX[a][b] += x[a] * x[b]; }
  }
  for (let a = 1; a <= P; a++) XtX[a][a] += n * 0.01;
  const beta = coz(XtX.map((r) => Array.from(r)), Array.from(Xty));
  const tahmin = (i) => { let s = beta[0]; for (let k = 0; k < P; k++) s += beta[k + 1] * (F[AD[k]][i] - mu[k]) / sd[k]; return s; };
  const egT = []; for (let i = 60; i + h < N; i += Math.max(1, Math.floor(h / 2))) if (egitim(i) && tamam(i)) egT.push(tahmin(i));
  const sirali = Float64Array.from(egT).sort(), q = (p) => sirali[Math.floor(p * (sirali.length - 1))];
  console.log(`\n=== ${h} dk tut ===`);
  console.log('uç dilim | işlem/gün | brüt bp: zamanında / 1 dk geç | 1 bp kayma ile | kaldıraç → günde ort. $ · en büyük düşüş $ · durum (5000 $ hesap, ücret 0)');
  sonuc[h] = {};
  for (const uc of [0.1, 0.01, 0.001]) {
    const ust = q(1 - uc), alt = q(uc), b0 = [], b1 = [];
    for (let i = 60; i + h + 1 < N; i++) {
      if (egitim(i) || !tamam(i)) continue; const t = tahmin(i), y = t >= ust ? 1 : t <= alt ? -1 : 0; if (!y) continue;
      b0.push(y * (C[i + h] / C[i] - 1) * 1e4); b1.push(y * (C[i + 1 + h] / C[i + 1] - 1) * 1e4); i += h - 1;
    }
    const kal = [1, 3, 5, 10, 25].map((L) => {
      const poz = 5000 * L; let eq = 5000, tepe = 5000, dd = 0, batti = false;
      for (const r of b0) { eq += (r / 1e4) * poz; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); if (eq < 1000) batti = true; }
      return `${L}x ${((ort(b0) / 1e4) * poz * b0.length / gunSinav).toFixed(0)} $ · ${dd.toFixed(0)} $${batti ? ' · BATTI' : ''}`;
    });
    const s = (sonuc[h][uc] = { islemGun: b0.length / gunSinav, brut0: ort(b0), t0: tst(b0), brut1: ort(b1), t1: tst(b1), kayma1: ort(b0) - 1 });
    console.log(`%${(100 * uc).toString().padEnd(6)} | ${s.islemGun.toFixed(1).padStart(8)}  | ${s.brut0.toFixed(2).padStart(5)} (t ${s.t0.toFixed(1)}) / ${s.brut1.toFixed(2).padStart(5)} (t ${s.t1.toFixed(1)}) | ${s.kayma1.toFixed(2).padStart(5)} bp       | ${kal.join(' | ')}`);
  }
}
writeFileSync(join(KOK, 'data', 'results', 'defter-sifir-latest.json'), JSON.stringify(sonuc, null, 1));
