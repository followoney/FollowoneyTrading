// UYANAN ALPHA PRO — iki olasılık modeli ve beklenen değer sıralaması.
// P↑ = P(14 günde ×2), P↓ = P(+%50'den önce −%30). Her ana iz parçalı doğrusal (öğrenme çeyreklerinde menteşe) girer; ağırlıklı L2 lojistik.
// Beklenen değer (E işlemi: +%100 hedef / −%30 stop): BD = P↑ × 1,00 − P↓ × 0,30 − 0,003 (kaba; ara sonuçlar yok sayılır).
// Öğrenme: ≤ 2025-12-17 · doğrulama: 2026-01-01 → 2026-05-17 (etiketler sınav dönemine taşmasın diye 14 gün boşluk).
// Kullanım: node arastirma/patlama/pro_model.mjs  → veri/patlama/pro_model.json ve pro_model.txt
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from '../../tarama/ortak.mjs';
import { DON } from '../../tarama/dipten_oz.mjs';
const { AD, ORN } = JSON.parse(readFileSync(join(KOK, 'pro_ornek.json'), 'utf8'));
const OGR = Date.parse('2025-12-17') / 1000, DB = Date.parse('2026-01-01') / 1000, DS = Date.parse('2026-05-17') / 1000;
const k = (a, b) => (x) => (isFinite(x) ? Math.min(b, Math.max(a, x)) : 0), lp = (x) => Math.log1p(Math.max(0, x || 0));
const DON2 = { ...DON, vz72: k(-3, 6), nz72: k(-3, 6), cusum: lp, cusum24: lp, hkSek: lp, hkAlpha: lp, hkTum: lp };
const MENTESE = ['tepe90', 'dar7g', 'llik', 'lyas', 'vz72', 'nz72', 'cusum24', 'hkSek', 'hkAlpha', 'r30', 'r7g', 'sik', 'btcTepe30', 'fonMin7g', 'dip30', 'tabanSaat'];
const ogr = ORN.filter((r) => r.t <= OGR), dog = ORN.filter((r) => r.t >= DB && r.t <= DS);
const ham = (r) => AD.map((a, q) => DON2[a](r.x[q]));
const yuzde = (A, q) => { const s = A.slice().sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))]; };
// tasarım: her iz doğrusal + seçili izler için 3 menteşe (öğrenme çeyrekleri)
const KN = {}; for (const a of MENTESE) { const q = AD.indexOf(a), v = ogr.map((r) => DON2[a](r.x[q])); KN[a] = [0.25, 0.5, 0.75].map((p) => yuzde(v, p)); }
const SUT = [...AD.map((a) => ({ a, tip: 'd' })), ...MENTESE.flatMap((a) => KN[a].map((kn, j) => ({ a, tip: 'm', kn, j })))];
const tasarim = (r) => { const h = ham(r); return SUT.map((s) => { const x = h[AD.indexOf(s.a)]; return s.tip === 'd' ? x : Math.max(0, x - s.kn); }); };
const P = SUT.length, Xo = ogr.map(tasarim), Xd = dog.map(tasarim);
const mu = new Float64Array(P), sd = new Float64Array(P); let W = 0; ogr.forEach((r, j) => { W += r.w; for (let q = 0; q < P; q++) mu[q] += r.w * Xo[j][q]; }); for (let q = 0; q < P; q++) mu[q] /= W;
ogr.forEach((r, j) => { for (let q = 0; q < P; q++) sd[q] += r.w * (Xo[j][q] - mu[q]) ** 2; }); for (let q = 0; q < P; q++) sd[q] = Math.sqrt(sd[q] / W) || 1;
const Z = (X) => X.map((x) => { const v = new Float64Array(P + 1); v[0] = 1; for (let q = 0; q < P; q++) v[q + 1] = (x[q] - mu[q]) / sd[q]; return v; });
const Zo = Z(Xo), Zd = Z(Xd);
function coz(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } } const x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c]; x[i] = s / A[i][i]; } return x; }
function lojistik(hedef, lam) {
  const w = new Float64Array(P + 1), Wt = ogr.reduce((s, r) => s + r.w, 0), olc = ogr.length / Wt;
  for (let it = 0; it < 14; it++) {
    const Hs = Array.from({ length: P + 1 }, () => new Float64Array(P + 1)), g = new Float64Array(P + 1);
    ogr.forEach((r, j) => { const v = Zo[j], a = r.w * olc, y = hedef(r); let s = 0; for (let q = 0; q <= P; q++) s += w[q] * v[q]; const p = 1 / (1 + Math.exp(-s)), qq = a * p * (1 - p); for (let x = 0; x <= P; x++) { const vx = v[x]; if (!vx) continue; g[x] += a * (y - p) * vx; const qv = qq * vx; for (let y2 = x; y2 <= P; y2++) Hs[x][y2] += qv * v[y2]; } });
    for (let x = 0; x <= P; x++) { for (let y = 0; y < x; y++) Hs[x][y] = Hs[y][x]; if (x) { Hs[x][x] += lam; g[x] -= lam * w[x]; } }
    const d = coz(Hs, g); let m = 0; for (let q = 0; q <= P; q++) { w[q] += d[q]; m = Math.max(m, Math.abs(d[q])); } if (m < 1e-6) break;
  }
  return w;
}
// ağırlıklı örnekte olasılık: negatifler 1/ORNEK ağırlıklı öğrenildiği için çıktı doğrudan gerçek olasılık ölçeğindedir
const tahmin = (w, v) => { let s = 0; for (let q = 0; q <= P; q++) s += w[q] * v[q]; return 1 / (1 + Math.exp(-s)); };
const wUp = lojistik((r) => r.y, 8), wDd = lojistik((r) => r.dd, 8);
const pd = dog.map((r, j) => ({ r, up: tahmin(wUp, Zd[j]), dd: tahmin(wDd, Zd[j]) })); pd.forEach((x) => { x.bd = x.up * 1.0 - x.dd * 0.3 - 0.003; });
const po = ogr.map((r, j) => ({ r, up: tahmin(wUp, Zo[j]), dd: tahmin(wDd, Zo[j]) })); po.forEach((x) => { x.bd = x.up * 1.0 - x.dd * 0.3 - 0.003; });
const wq = (A, f, q) => { const s = A.map((x) => [f(x), x.r.w]).sort((a, b) => a[0] - b[0]), T = s.reduce((t, x) => t + x[1], 0); let acc = 0; for (const [v, ww] of s) { acc += ww; if (acc >= q * T) return v; } return s[s.length - 1][0]; };
const ozet = (ad, A) => { const Wt = A.reduce((s, x) => s + x.r.w, 0); if (!Wt) return `${ad.padEnd(40)}    –`; const y = A.reduce((s, x) => s + x.r.y, 0) / Wt, dd = A.reduce((s, x) => s + x.r.w * x.r.dd, 0) / Wt, E = A.reduce((s, x) => s + x.r.w * x.r.E, 0) / Wt, tb = dog.reduce((s, r) => s + r.y, 0) / dog.reduce((s, r) => s + r.w, 0); return `${ad.padEnd(40)} ${String(Math.round(Wt)).padStart(7)}  %${(100 * y).toFixed(1).padStart(5)} ${(y / tb).toFixed(1).padStart(5)}×   %${(100 * dd).toFixed(1).padStart(5)}   ${(100 * E).toFixed(1).padStart(6)}%   ${new Set(A.map((x) => x.r.s)).size}`; };
const K1 = (r) => { const q = (a) => r.x[AD.indexOf(a)]; return q('alpha') === 1 && q('tepe90') <= 0.25 && q('lv3g') >= Math.log(1.5); };
const T = [`UYANAN ALPHA PRO · ${P} sütun (${AD.length} iz + ${MENTESE.length}×3 menteşe) · öğrenme ${ogr.length} · doğrulama ${dog.length} satır (saat düzeyinde, ağırlıklı)`,
  `taban (doğrulama): 14g ×2 %${(100 * dog.reduce((s, r) => s + r.y, 0) / dog.reduce((s, r) => s + r.w, 0)).toFixed(2)} · düşen bıçak %${(100 * dog.reduce((s, r) => s + r.w * r.dd, 0) / dog.reduce((s, r) => s + r.w, 0)).toFixed(1)} · E ort %${(100 * dog.reduce((s, r) => s + r.w * r.E, 0) / dog.reduce((s, r) => s + r.w, 0)).toFixed(1)}`, '',
  'seçim (doğrulama)                         saat     ×2      kat    düşen bıçak   E ort    coin'];
T.push(ozet('K1 Uyanan Alpha (kural)', pd.filter((x) => K1(x.r))));
for (const q of [0.99, 0.995, 0.999]) { const eU = wq(po, (x) => x.up, q), eB = wq(po, (x) => x.bd, q); T.push(ozet(`P↑ üst %${(100 * (1 - q)).toFixed(1)}`, pd.filter((x) => x.up >= eU)), ozet(`BD (P↑ − 0,3·P↓) üst %${(100 * (1 - q)).toFixed(1)}`, pd.filter((x) => x.bd >= eB))); }
T.push(ozet('K1 ∩ BD üst %5', pd.filter((x) => K1(x.r) && x.bd >= wq(po, (y) => y.bd, 0.95))), ozet('K1 ∩ P↓ alt yarı', pd.filter((x) => K1(x.r) && x.dd <= wq(po, (y) => y.dd, 0.5))));
// kalibrasyon: P↑ ondalıkları (doğrulama) tahmin vs gerçek
T.push('', 'Kalibrasyon (doğrulama, P↑ dilimleri): tahmin ortalaması → gerçekleşen');
const sir = pd.slice().sort((a, b) => a.up - b.up), Wt = sir.reduce((s, x) => s + x.r.w, 0); let acc = 0, dil = []; const D10 = Array.from({ length: 10 }, () => ({ w: 0, p: 0, y: 0 }));
for (const x of sir) { acc += x.r.w; const d = Math.min(9, Math.floor((acc - x.r.w / 2) / Wt * 10)); D10[d].w += x.r.w; D10[d].p += x.r.w * x.up; D10[d].y += x.r.y; }
T.push(D10.map((d, i) => `${i + 1}: %${(100 * d.p / d.w).toFixed(1)}→%${(100 * d.y / d.w).toFixed(1)}`).join('  '));
// en etkili sütunlar
const etk = SUT.map((s, q) => [s.tip === 'd' ? s.a : `${s.a}>${+s.kn.toPrecision(3)}`, wUp[q + 1], wDd[q + 1]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 14);
T.push('', 'P↑ en büyük ağırlıklar (P↓ ağırlığıyla): ' + etk.map(([a, u, d]) => `${a} ${u >= 0 ? '+' : ''}${u.toFixed(2)}/${d >= 0 ? '+' : ''}${d.toFixed(2)}`).join(' · '));
writeFileSync(join(KOK, 'pro_model.json'), JSON.stringify({ AD, MENTESE, KN, SUT, mu: [...mu], sd: [...sd], wUp: [...wUp], wDd: [...wDd], esik: Object.fromEntries([0.95, 0.99, 0.995, 0.999].map((q) => [q, { up: wq(po, (x) => x.up, q), bd: wq(po, (x) => x.bd, q) }])), OGR, DB, DS }));
writeFileSync(join(KOK, 'pro_model.txt'), T.join('\n') + '\n'); console.log(T.join('\n'));
