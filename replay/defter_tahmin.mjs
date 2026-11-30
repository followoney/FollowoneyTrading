// DEFTER DENGESİZLİĞİ FİYATI ÖNCEDEN HABER VERİR Mİ? ÖN KAYIT (2026-11-23, sonuç görülmeden yazıldı; ayrı md yok).
// Veri: Binance BTCUSDT vadeli, 2023-11-22..2026-11-20, dakikalık. Defter = bookDepth (fiyatın ±%1 / ±%2 / ±%5 içindeki toplam
// alış ve satış emirleri, USD; dakikanın son görüntüsü → dakika KAPANIŞINDA bilinir). Akış = agresif alış − satış (taker).
// Özellikler (dakika i kapanışında bilinen):
//   D1 / D2 / D5  defter dengesi (alış − satış) / (alış + satış), ±%1 / ±%2 / ±%5
//   D1g           göreli denge: D1 − son 1 günün ortalaması
//   D1d           denge değişimi: D1 − 15 dk önceki D1
//   A5 / A15      akış dengesi: son 5 / 15 dk (agresif alış − satış) / hacim
//   OI15          açık pozisyon 15 dk değişimi (%)
//   M15           kıyas: son 15 dk fiyat değişimi (defter yalnızca geçmiş fiyatı mı yansıtıyor?)
//   BİRLEŞİK      z(D1g) + z(A5) (ön kayıtlı tek birleşim)
// Hedef: i kapanışından h = 1, 5, 15, 60, 240 dk sonraki getiri (bp). Örnekler örtüşmesin diye h adımla alınır.
// Dönemler: 1. yarı 2023-11-22..2025-05-21 (eşikler burada), 2. yarı 2025-05-22..2026-11-20 (sınav).
// Ölçüler: korelasyon (IC) ve t; 1. yarının %10 / %90 eşikleri ile 2. yarıda: üst %10'da long, alt %10'da short, h dk tut.
// KARAR: "haber verir" = aynı h'de iki yarıda da aynı işaretli IC ve |t| > 3.
//        "para kazandırır" = 2. yarıda üst/alt %10 işlemi piyasa emriyle (gidiş-dönüş 12 bp) ort. net > 0 ve t > 2.
//        Bilgi: limit emirle (4 bp, dolma garantisi yok) aynı hesap.
// Kullanım: node --max-old-space-size=6144 replay/defter_tahmin.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const D = veri3({ dir: AKIS }), N = D.N;
const dep = {}; for (const k of ['b1', 'a1', 'b2', 'a2', 'b5', 'a5']) dep[k] = new Float64Array(N).fill(NaN);
const dDir = join(AKIS, 'derinlik');
for (const f of readdirSync(dDir).filter((x) => x.endsWith('.jsonl')).sort()) for (const l of readFileSync(join(dDir, f), 'utf8').split('\n')) {
  if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; }
  const i = Math.round((r.t - D.t0) / 60); if (i < 0 || i >= N) continue; for (const k in dep) if (r[k] > 0) dep[k][i] = r[k];
}
const F = {}, nan = () => new Float64Array(N).fill(NaN);
const denge = (b, a) => { const o = nan(); for (let i = 0; i < N; i++) if (b[i] > 0 && a[i] > 0) o[i] = (b[i] - a[i]) / (b[i] + a[i]); return o; };
F.D1 = denge(dep.b1, dep.a1); F.D2 = denge(dep.b2, dep.a2); F.D5 = denge(dep.b5, dep.a5);
F.D1g = nan(); { let s = 0, m = 0; for (let i = 0; i < N; i++) { const x = F.D1[i]; if (isFinite(x)) { s += x; m++; } if (i >= 1440) { const y = F.D1[i - 1440]; if (isFinite(y)) { s -= y; m--; } } if (isFinite(x) && m > 720) F.D1g[i] = x - s / m; } }
F.D1d = nan(); for (let i = 15; i < N; i++) F.D1d[i] = F.D1[i] - F.D1[i - 15];
const akis = (w) => { const o = nan(); let sq = 0, sd = 0; for (let i = 0; i < N; i++) { sq += D.q[i]; sd += 2 * D.tb[i] - D.q[i]; if (i >= w) { sq -= D.q[i - w]; sd -= 2 * D.tb[i - w] - D.q[i - w]; } if (i >= w && sq > 0) o[i] = sd / sq; } return o; };
F.A5 = akis(5); F.A15 = akis(15);
F.OI15 = nan(); for (let i = 15; i < N; i++) if (D.oi[i] > 0 && D.oi[i - 15] > 0) F.OI15[i] = D.oi[i] / D.oi[i - 15] - 1;
F.M15 = nan(); for (let i = 15; i < N; i++) F.M15[i] = D.c[i] / D.c[i - 15] - 1;

const ORTA = Date.UTC(2025, 4, 22) / 1000, H = [1, 5, 15, 60, 240];
const yari = (i) => (D.t0 + i * 60 < ORTA ? 0 : 1);
// BİRLEŞİK: 1. yarının ort / sapması ile z
const zst = (x) => { let s = 0, s2 = 0, n = 0; for (let i = 0; i < N; i++) if (yari(i) === 0 && isFinite(x[i])) { s += x[i]; s2 += x[i] * x[i]; n++; } const m = s / n; return [m, Math.sqrt(s2 / n - m * m)]; };
{ const [m1, s1] = zst(F.D1g), [m2, s2] = zst(F.A5); F['BİRLEŞİK'] = nan(); for (let i = 0; i < N; i++) if (isFinite(F.D1g[i]) && isFinite(F.A5[i])) F['BİRLEŞİK'][i] = (F.D1g[i] - m1) / s1 + (F.A5[i] - m2) / s2; }

const yuzde = (a, p) => { const s = Float64Array.from(a).sort(); return s[Math.floor(p * (s.length - 1))]; };
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const sonuc = {};
console.log(`Veri: ${new Date(D.t0 * 1000).toISOString().slice(0, 10)} .. ${new Date((D.t0 + N * 60) * 1000).toISOString().slice(0, 10)}, ${N} dakika; defter dolu dakika %${(100 * F.D1.filter(isFinite).length / N).toFixed(0)}`);
for (const h of H) {
  console.log(`\n=== ${h} dk sonrası ===`);
  console.log('özellik    | IC 1. yarı (t)     | IC 2. yarı (t)     | 2. yarı: üst %10 long / alt %10 short ort. brüt bp | piyasa emri net bp (t) | limit net bp | işlem/gün');
  sonuc[h] = {};
  for (const ad in F) {
    const x = F[ad], ic = [], es = [[], []];
    for (const yy of [0, 1]) { const X = [], Y = []; for (let i = 15; i + h < N; i += h) { if (yari(i) !== yy || !isFinite(x[i]) || !(D.c[i] > 0)) continue; const r = (D.c[i + h] / D.c[i] - 1) * 1e4; X.push(x[i]); Y.push(r); if (yy === 0) es[0].push(x[i]); }
      const mx = ort(X), my = ort(Y); let sxy = 0, sxx = 0, syy = 0; for (let k = 0; k < X.length; k++) { sxy += (X[k] - mx) * (Y[k] - my); sxx += (X[k] - mx) ** 2; syy += (Y[k] - my) ** 2; } const r = sxy / Math.sqrt(sxx * syy); ic.push([r, r * Math.sqrt(X.length - 2) / Math.sqrt(1 - r * r)]); }
    const alt = yuzde(es[0], 0.1), ust = yuzde(es[0], 0.9), brut = [], netP = [], netL = []; let gun = 0;
    for (let i = 15; i + h < N; i += h) { if (yari(i) !== 1 || !isFinite(x[i])) continue; const y = x[i] >= ust ? 1 : x[i] <= alt ? -1 : 0; if (!y) continue; const r = y * (D.c[i + h] / D.c[i] - 1) * 1e4; brut.push(r); netP.push(r - 12); netL.push(r - 4); }
    gun = (N - (ORTA - D.t0) / 60) / 1440;
    const s = (sonuc[h][ad] = { ic1: ic[0][0], t1: ic[0][1], ic2: ic[1][0], t2: ic[1][1], brut: ort(brut), netP: ort(netP), tP: tst(netP), netL: ort(netL), islemGun: brut.length / gun, haber: Math.sign(ic[0][0]) === Math.sign(ic[1][0]) && Math.abs(ic[0][1]) > 3 && Math.abs(ic[1][1]) > 3, para: ort(netP) > 0 && tst(netP) > 2 });
    console.log(`${ad.padEnd(11)}| ${s.ic1.toFixed(3).padStart(6)} (${s.t1.toFixed(1).padStart(5)})   | ${s.ic2.toFixed(3).padStart(6)} (${s.t2.toFixed(1).padStart(5)})   | ${s.brut.toFixed(2).padStart(6)}                                         | ${s.netP.toFixed(2).padStart(6)} (${s.tP.toFixed(1).padStart(5)})        | ${s.netL.toFixed(2).padStart(6)}       | ${s.islemGun.toFixed(1)}${s.haber ? '  ← HABER VERİR' : ''}${s.para ? '  ← PARA' : ''}`);
  }
}
writeFileSync(join(KOK, 'data', 'results', 'defter-tahmin-latest.json'), JSON.stringify(sonuc, null, 1));
