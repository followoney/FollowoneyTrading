// SETUP KALİTE SKORU — filtreleri tek tek kesmek yerine, her setup sinyaline veriden öğrenilmiş bir skor.
// Neden: kesişen filtreler örneği 15–20 işleme düşürüyor; tek bir doğrusal skor tüm sinyalleri (5m+15m+1H, dört tetik)
// birlikte kullanır, istatistik gücü artar.
// Model: R (maliyet sonrası) = w · x ; x = [sabit, htf, ind, oi, imb, dlt, seans, tetik (SR/SC/AB; RT taban), TF (5m/15m; 1H taban)].
//   Ridge (λ = 5) en küçük kareler, YALNIZ eğitim döneminde (ilk 8 ay) kurulur.
// Sınama: son 4 ay. Sinyaller skora göre üçe bölünür (eşikler EĞİTİMDEN), en üst üçte birin ortalama R'si raporlanır.
// İşlem simülasyonu: limit giriş (tetik bacağının %50'si, 8 mum), hedef 2R, stop süpürme ucunun 0,1 ATR ötesi, maliyetler fabrika ile aynı.
// Kullanım: node replay/setup_skoru.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dakikaVerisi, cubuklar, sinyaller, sonuc, htfDurum } from './setup_fabrikasi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const OZ = ['sabit', 'htf', 'ind', 'oi', 'imb', 'dlt', 'seans', 'SR', 'SC', 'AB', 'tf5', 'tf15'];

function coz(A, b) { // Gauss eleme
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function ozet(R) {
  const n = R.length; if (!n) return { n: 0 };
  const o = R.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(R.reduce((s, x) => s + (x - o) ** 2, 0) / Math.max(1, n - 1));
  return { n, ort: o, t: sd > 0 ? o / (sd / Math.sqrt(n)) : NaN, isabet: R.filter((x) => x > 0).length / n };
}

function main() {
  const D = dakikaVerisi();
  const tBas = D.t0, tSon = D.t0 + D.N * 60, egitimSon = tBas + (tSon - tBas) * (8 / 12);
  const satir = [];
  for (const [dk, htfDk] of [[5, 60], [15, 240], [60, 240]]) {
    const bars = cubuklar(D, dk), sin = sinyaller(bars, htfDurum(D, htfDk));
    for (const s of sin) {
      const r = sonuc(bars, s, '2R', 'limit');
      if (!r) continue;
      const x = [1, +s.f.htf, +s.f.ind, +s.f.oi, +s.f.imb, +s.f.dlt, +s.f.seans, +(s.tetik === 'SR'), +(s.tetik === 'SC'), +(s.tetik === 'AB'), +(dk === 5), +(dk === 15)];
      satir.push({ t: s.t, dk, tetik: s.tetik, yon: s.yon, x, R: r.R });
    }
  }
  const eg = satir.filter((r) => r.t < egitimSon), sn = satir.filter((r) => r.t >= egitimSon);
  const p = OZ.length, A = Array.from({ length: p }, () => new Array(p).fill(0)), b = new Array(p).fill(0);
  for (const r of eg) for (let i = 0; i < p; i++) { b[i] += r.x[i] * r.R; for (let j = 0; j < p; j++) A[i][j] += r.x[i] * r.x[j]; }
  for (let i = 1; i < p; i++) A[i][i] += 5; // ridge (sabite uygulanmaz)
  const w = coz(A, b);
  const skor = (r) => r.x.reduce((s, v, i) => s + v * w[i], 0);
  const egS = eg.map(skor).sort((a, c) => a - c);
  const e1 = egS[Math.floor(egS.length / 3)], e2 = egS[Math.floor((2 * egS.length) / 3)];
  const f = (x, d = 3) => (x === undefined || !isFinite(x) ? '  -  ' : (x >= 0 ? '+' : '') + x.toFixed(d));
  console.log(`Sinyal: eğitim ${eg.length}, sınama ${sn.length} (limit giriş, 2R hedef, maliyet sonrası R)\n`);
  console.log('Öğrenilen ağırlıklar (R birimi; + = setup kalitesini artırır):');
  OZ.forEach((k, i) => console.log(`  ${k.padEnd(6)} ${f(w[i])}`));
  const rapor = (ad, rows) => {
    const sc = rows.map((r) => ({ r, s: skor(r) }));
    const ust = ozet(sc.filter((z) => z.s >= e2).map((z) => z.r.R)), orta = ozet(sc.filter((z) => z.s >= e1 && z.s < e2).map((z) => z.r.R)), alt = ozet(sc.filter((z) => z.s < e1).map((z) => z.r.R)), tum = ozet(rows.map((r) => r.R));
    console.log(`\n${ad}:  tümü n=${tum.n} ortR ${f(tum.ort)} (t ${f(tum.t, 2)})`);
    console.log(`  üst 1/3  n=${String(ust.n).padStart(4)}  ortR ${f(ust.ort)}  t ${f(ust.t, 2)}  isabet %${(100 * ust.isabet).toFixed(0)}`);
    console.log(`  orta 1/3 n=${String(orta.n).padStart(4)}  ortR ${f(orta.ort)}  t ${f(orta.t, 2)}`);
    console.log(`  alt 1/3  n=${String(alt.n).padStart(4)}  ortR ${f(alt.ort)}  t ${f(alt.t, 2)}`);
    return { tum, ust, orta, alt };
  };
  const E = rapor('EĞİTİM (modelin kurulduğu dönem — iyimser)', eg);
  const S = rapor('SINAMA (görülmemiş son 4 ay)', sn);
  writeFileSync(join(KOK, 'data', 'results', 'setup-skoru-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), ozellikler: OZ, agirlik: w, esik: [e1, e2], egitim: E, sinama: S }, null, 2));
}
main();
