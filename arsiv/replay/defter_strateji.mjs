// DEFTER + AKIŞ VURKAÇ STRATEJİSİ — en iyi hâli komisyonu geçebilir mi? ÖN KAYIT (2026-11-23, sonuç görülmeden; ayrı md yok).
// Kullanıcı: "defter dengesi ve geri dönüş etkisi düzenliyse 5000 $ × 25 kaldıraçla vurkaç yapalım, daha da iyileştir."
// Veri: BTCUSDT vadeli 1 dk, 2023-11..2026-10 (defter_tahmin.mjs ile aynı). 1. yarı (2025-05-21'e kadar) EĞİTİM, 2. yarı SINAV.
// Model: tüm özelliklerin doğrusal birleşimi (ridge), eğitim yarısında h dk sonraki getiriyi tahmin edecek şekilde kurulur:
//   D1, D2, D5 (defter dengesi ±%1/2/5), D1g (göreli), D1d (15 dk değişim), A1, A5, A15 (agresif akış), M1, M5, M15, M60 (fiyat
//   değişimi), OI15 (açık pozisyon), V15 (son 15 dk oynaklığı). Hedef getiri ±5 sapmada kırpılır.
// İşlem (sınav yarısı): tahmin, eğitimdeki tahminlerin en uç %10 / %1 / %0,1'inde ise o yönde gir, h dk tut, sonra çık; işlemler
//   örtüşmez. Giriş / çıkış dakika kapanışında. h = 1, 5, 15, 60.
// Maliyet senaryoları (gidiş-dönüş): piyasa emri 12 bp (5 + 5 ücret + 2 kayma) · limit emir 4 bp (2 + 2, HER ZAMAN dolduğu varsayılır —
//   iyimser) · sıfır ücret (yalnız brüt kenarı görmek için).
// KARAR: "para kazandırır" = sınavda bir (h, uç) seçeneği limit emir senaryosunda bile ort. net > 0 VE t > 2;
//        "gerçekçi" = piyasa emri senaryosunda da > 0 ve t > 2. Seçenek sayısı (4 h × 3 uç = 12) not edilir.
// EK (ilk sonuçtan sonra eklendi; karar yukarıdaki gibi kalır): "limit emir her zaman dolar" varsayımı gerçekçi değil. Gerçekçi
//   limit: giriş emri sinyal kapanış fiyatına konur, yalnız sonraki 1 dk içinde fiyat o seviyeye değerse dolar (dolmazsa iptal);
//   çıkış h dk sonra aynı şekilde limitle denenir, 1 dk'da dolmazsa piyasa emri (6 bp). Ayrıca 5000 $ × 25 kaldıraç (125.000 $
//   pozisyon) ile işlem başı dolar sonucu, sapması ve en büyük düşüş yazılır.
// Kullanım: node --max-old-space-size=6144 replay/defter_strateji.mjs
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

function coz(A, b) { // Gauss eleme
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r[n] / r[i]);
}
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const sonuc = {};
const gunSinav = (N - (ORTA - D.t0) / 60) / 1440;
for (const h of [1, 5, 15, 60]) {
  // standartlaştırma (eğitim)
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
  for (let a = 1; a <= P; a++) XtX[a][a] += n * 0.01; // ridge
  const beta = coz(XtX.map((r) => Array.from(r)), Array.from(Xty));
  const tahmin = (i) => { let s = beta[0]; for (let k = 0; k < P; k++) s += beta[k + 1] * (F[AD[k]][i] - mu[k]) / sd[k]; return s; };
  const egT = []; for (let i = 60; i + h < N; i += Math.max(1, Math.floor(h / 2))) if (egitim(i) && tamam(i)) egT.push(tahmin(i));
  const sirali = Float64Array.from(egT).sort(), q = (p) => sirali[Math.floor(p * (sirali.length - 1))];
  console.log(`\n=== ${h} dk tut === model ağırlıkları (büyükten küçüğe): ` + AD.map((a, k) => [a, beta[k + 1]]).sort((u, v) => Math.abs(v[1]) - Math.abs(u[1])).slice(0, 6).map(([a, w]) => `${a} ${w >= 0 ? '+' : ''}${w.toFixed(2)}`).join(' · '));
  console.log('uç dilim | işlem/gün | kazanan | brüt bp/işlem (t)  | limit 4 bp net (t) | piyasa 12 bp net (t) | başa baş ücret');
  sonuc[h] = {};
  for (const uc of [0.1, 0.01, 0.001]) {
    const ust = q(1 - uc), alt = q(uc), brut = [];
    for (let i = 60; i + h < N; i++) {
      if (egitim(i) || !tamam(i)) continue; const t = tahmin(i), y = t >= ust ? 1 : t <= alt ? -1 : 0; if (!y) continue;
      brut.push(y * (C[i + h] / C[i] - 1) * 1e4); i += h - 1; // örtüşmesin
    }
    const L = brut.map((r) => r - 4), M = brut.map((r) => r - 12);
    const s = (sonuc[h][uc] = { islemGun: brut.length / gunSinav, kazanan: brut.filter((r) => r > 0).length / Math.max(1, brut.length), brut: ort(brut), tb: tst(brut), limit: ort(L), tL: tst(L), piyasa: ort(M), tM: tst(M), n: brut.length });
    console.log(`%${(100 * uc).toString().padEnd(6)} | ${s.islemGun.toFixed(1).padStart(8)}  | ${(100 * s.kazanan).toFixed(0).padStart(3)}%    | ${s.brut.toFixed(2).padStart(6)} (${s.tb.toFixed(1).padStart(5)})    | ${s.limit.toFixed(2).padStart(6)} (${s.tL.toFixed(1).padStart(5)})    | ${s.piyasa.toFixed(2).padStart(6)} (${s.tM.toFixed(1).padStart(6)})     | ${s.brut.toFixed(2)} bp${s.limit > 0 && s.tL > 2 ? '  ← LİMİTTE KÂR' : ''}${s.piyasa > 0 && s.tM > 2 ? '  ← GERÇEKÇİ KÂR' : ''}`);
    // EK: gerçekçi limit dolumu + 125.000 $ pozisyon
    if (uc > 0.05) continue;
    const net = []; let sinyal = 0, doldu = 0, cikisLimit = 0;
    for (let i = 60; i + h + 2 < N; i++) {
      if (egitim(i) || !tamam(i)) continue; const t = tahmin(i), y = t >= ust ? 1 : t <= alt ? -1 : 0; if (!y) continue;
      sinyal++; const gir = C[i], j = i + 1;
      if (!(y > 0 ? D.l[j] <= gir : D.h[j] >= gir)) { i += 1; continue; } // dolmadı → iptal
      doldu++; const k = j + h, hedefFiyat = C[k];
      let cik, ucret;
      if (y > 0 ? D.h[k + 1] >= hedefFiyat : D.l[k + 1] <= hedefFiyat) { cik = hedefFiyat; ucret = 4; cikisLimit++; } else { cik = C[k + 1]; ucret = 2 + 6; }
      net.push(y * (cik / gir - 1) * 1e4 - ucret); i = k + 1;
    }
    const dolar = net.map((b) => (b / 1e4) * 125000); let eq = 0, tepe = 0, dd = 0; for (const d of dolar) { eq += d; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
    const sdD = Math.sqrt(ort(dolar.map((d) => d * d)) - ort(dolar) ** 2);
    Object.assign(s, { gercekLimit: ort(net), tGL: tst(net), dolmaOrani: doldu / Math.max(1, sinyal), cikisLimit: cikisLimit / Math.max(1, doldu), dolarIslem: ort(dolar), dolarSd: sdD, dolarGun: (ort(dolar) * net.length) / gunSinav, maxDusus: dd, toplam: eq });
    console.log(`         gerçekçi limit: emirlerin %${(100 * s.dolmaOrani).toFixed(0)}'i doldu, çıkışların %${(100 * s.cikisLimit).toFixed(0)}'i limitle · net ${s.gercekLimit.toFixed(2)} bp (t ${s.tGL.toFixed(1)}) · 125.000 $ pozisyonla işlem başı ${s.dolarIslem.toFixed(0)} $ (±${s.dolarSd.toFixed(0)} $), günde ${s.dolarGun.toFixed(0)} $, 18 ayda toplam ${s.toplam.toFixed(0)} $, en büyük düşüş ${s.maxDusus.toFixed(0)} $`);
  }
}
writeFileSync(join(KOK, 'data', 'results', 'defter-strateji-latest.json'), JSON.stringify(sonuc, null, 1));
