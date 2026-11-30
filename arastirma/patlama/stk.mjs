// ŞOK → TABAN → KIRILIM (ŞTK) — günlük mumlarda mekanizmaya dayalı tarama ve sınaması.
// Mekanizma: (1) büyük bir katılımcı bir gün olağandışı hacimle girer (ilgi şoku); (2) fiyat şok dibinin altına inmez, hacim söner,
// aralık daralır (satış arzı tükenir: taban); (3) hacimli ve iyi kapanışlı kırılım (talep arzı aşar). Bütün koşullar YALNIZ o günün
// kapanışına kadar bilinenlerle hesaplanır; giriş ERTESİ GÜNÜN AÇILIŞI. Sonuçlar maliyet ve kayma düşülerek ölçülür.
// Evren: vadeli kontratlar (veri/patlama, listeden çıkanlar dahil) ve Binance Alpha coinleri (veri/alpha, kapananlar dahil). Günlük mum = UTC günü.
// Dönemler: geliştirme ≤ 2025-12-31 · doğrulama 2026-01-01 → 2026-05-31 · sınav 2026-06-01 → sonuç penceresinin dolduğu son gün.
// Kullanım: node arastirma/patlama/stk.mjs [gelistirme|dogrulama|sinav]   (sinav: on_kayit_stk.json mühürlü parametrelerle)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KOK, ALAN, liste } from '../../tarama/ortak.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), KIP = process.argv[2] || 'gelistirme', GUN = 86400;
const DON = { gelistirme: [0, Date.parse('2026-01-01') / 1000 - 1], dogrulama: [Date.parse('2026-01-01') / 1000, Date.parse('2026-06-01') / 1000 - 1], sinav: [Date.parse('2026-06-01') / 1000, Infinity] };
// varsayılan parametreler (geliştirmede seçilir, sınavdan önce on_kayit_stk.json'a mühürlenir)
let P = { sokKat: 8, sokAralik: 0.15, pencere: 60, sonukGun: 10, sonukKat: 2, sikisma: 0.25, uzama: 1.6, kirilimGun: 20, tetikKat: 3, kapanisYer: 0.7, likidite: 1e6, r5Ust: 0.6 };
let iz = '-';
if (KIP === 'sinav') { const ham = readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_stk.json'), 'utf8'); iz = createHash('sha256').update(ham).digest('hex').slice(0, 16); P = JSON.parse(ham).parametre; }
const MALIYET = { vadeli: 0.001 + 0.002, alpha: 0.002 + 0.008 }; // gidiş-dönüş ücret + tahmini kayma (Alpha zincir üstü havuzlar sığ)

/** saatlik ikili dosyadan günlük mumlar [t, o, h, l, c, v(USD), n] */
function gunluk(f, alan) {
  if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / (alan * 8)); if (n < 24 * 70) return null;
  const F = new Float64Array(b.buffer, b.byteOffset, n * alan), G = []; let g = null;
  for (let i = 0; i < n; i++) { const t = F[i * alan], d = Math.floor(t / GUN) * GUN, o = F[i * alan + 1], h = F[i * alan + 2], l = F[i * alan + 3], c = F[i * alan + 4], v = F[i * alan + 5], k = F[i * alan + 6];
    if (!g || g[0] !== d) { if (g) G.push(g); g = [d, o, h, l, c, v, k]; } else { g[2] = Math.max(g[2], h); g[3] = Math.min(g[3], l); g[4] = c; g[5] += v; g[6] += k; } }
  if (g) G.push(g); G.pop(); // son (yarım) gün atılır
  return G;
}
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

/** bir coinin günlük serisinde ŞTK durumları ve karşılaştırma tarayıcıları. dis: bir koşulu kapatmak için (eleme testi) */
function tara(G, dis = {}) {
  const N = G.length, Vn = new Float64Array(N).fill(NaN), out = [];
  for (let i = 30; i < N; i++) Vn[i] = medyan(G.slice(i - 30, i).map((x) => x[5]));
  const sok = []; // şok günleri
  for (let i = 31; i < N; i++) {
    const [t, o, h, l, c, v] = G[i], vn = Vn[i]; if (!(vn > 0)) continue;
    if (v >= P.sokKat * vn && (h - l) / G[i - 1][4] >= P.sokAralik) sok.push(i);
    // ŞTK hazırlık
    const s = sok.filter((j) => j < i && i - j <= P.pencere).pop(); let haz = false, kir = false, sokDip = NaN;
    if (s !== undefined || dis.sok) {
      const j0 = s !== undefined ? s : Math.max(1, i - P.pencere); sokDip = Infinity; for (let k = Math.max(0, j0 - 5); k <= j0; k++) sokDip = Math.min(sokDip, G[k][3]);
      let enDus = Infinity; for (let k = j0 + 1; k <= i; k++) enDus = Math.min(enDus, G[k][3]);
      let sv = 0, hh = -Infinity, ll = Infinity; for (let k = i - P.sonukGun + 1; k <= i; k++) { sv += G[k][5]; hh = Math.max(hh, G[k][2]); ll = Math.min(ll, G[k][3]); }
      const korunuyor = dis.dip || enDus >= sokDip, sonuk = dis.sonuk || sv / P.sonukGun <= P.sonukKat * vn, sikis = dis.sikisma || (hh - ll) / c <= P.sikisma, uzamamis = dis.uzama || c <= P.uzama * sokDip;
      haz = korunuyor && sonuk && sikis && uzamamis && i - j0 > P.sonukGun;
    }
    // tetik: önceki günün hazırlık durumu + bugünkü kırılım
    let hh20 = -Infinity; for (let k = i - P.kirilimGun; k < i; k++) hh20 = Math.max(hh20, G[k][2]);
    const kalite = h > l ? (c - l) / (h - l) : 0, tetik = c > hh20 && v >= P.tetikKat * vn && (dis.kalite || kalite >= P.kapanisYer);
    const risk = vn >= P.likidite && (dis.r5 || G[i - 6] && G[i - 1][4] / G[i - 6][4] - 1 <= P.r5Ust);
    out.push({ i, t, haz, tetik, risk, vn, kalite, c, r7: c / G[i - 7][4] - 1, sokDip });
  }
  // ŞTK sinyali: dün hazırlıkta olan coin bugün tetiklenir ve risk filtresinden geçer
  const H = new Map(out.map((x) => [x.i, x]));
  for (const x of out) { const d = H.get(x.i - 1); x.stk = !!(d && d.haz && x.tetik && x.risk); x.basitKir = x.tetik && x.risk; }
  return out;
}
/** giriş: sinyal gününden SONRAKİ günün açılışı. Sonuçlar: 1/3/7/14/30 gün sonraki kapanış getirisi (maliyetli), en yüksek/en düşük, ×2/×5 */
function sonuc(G, i, mal) {
  const g = i + 1; if (g >= G.length) return null; const p = G[g][1], R = { giris: p };
  for (const d of [1, 3, 7, 14, 30]) { const k = g + d - 1; R['g' + d] = k < G.length ? G[k][4] / p - 1 - mal : NaN; }
  let tp = 0, dp = Infinity; for (let k = g; k < Math.min(G.length, g + 30); k++) { tp = Math.max(tp, G[k][2]); dp = Math.min(dp, G[k][3]); if (k === g + 6) { R.mfe7 = tp / p - 1; R.mae7 = dp / p - 1; } }
  R.mfe30 = tp / p - 1; R.mae30 = dp / p - 1; R.tam = g + 29 < G.length; R.x2 = tp >= 2 * p; R.x5 = tp >= 5 * p;
  const cik = (kural) => { let tepe = p; for (let k = g; k < Math.min(G.length - 1, g + 60); k++) { const c = G[k][4]; tepe = Math.max(tepe, c); let ll = Infinity; for (let q = Math.max(0, k - 10); q < k; q++) ll = Math.min(ll, G[q][3]); if (kural === 1 ? c < ll && k > g : c <= 0.7 * tepe) return G[k + 1][1] / p - 1 - mal; } const k = Math.min(G.length - 1, g + 60); return G[k][4] / p - 1 - mal; };
  R.c1 = cik(1); R.c2 = cik(2); return R;
}
// evren
const SERI = [];
for (const m of liste()) { const G = gunluk(join(KOK, `${m.s}_1h.bin`), ALAN); if (G) SERI.push({ s: m.s, tur: 'vadeli', G }); }
const AL = existsSync(join(KOK, '..', 'alpha', 'liste.json')) ? JSON.parse(readFileSync(join(KOK, '..', 'alpha', 'liste.json'), 'utf8')) : [];
const VAD = new Set(liste().map((m) => m.s.replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase()));
for (const a of AL) { if (VAD.has(String(a.s).toUpperCase())) continue; const G = gunluk(join(KOK, '..', 'alpha', `${a.id}_1h.bin`), 8); if (G) SERI.push({ s: a.s + '(α)', tur: 'alpha', G }); }
const [B, S] = DON[KIP];
const YAPI = { 'ŞTK (A+B+C)': (x) => x.stk, 'Temel: hacimli 20 gün kırılımı (B+C)': (x) => x.basitKir, 'Temel: 7 gün momentum ≥ +%30': (x) => x.r7 >= 0.3 && x.risk, 'Hazırlık listesinde (A, tetiksiz)': (x) => x.haz && x.risk };
function olc(dis = {}) {
  const R = {}; for (const k in YAPI) R[k] = []; const taban = [];
  for (const { s, tur, G } of SERI) {
    const X = tara(G, dis), son = {};
    for (const x of X) {
      if (x.t < B || x.t > S) continue; const r0 = sonuc(G, x.i, MALIYET[tur]); if (!r0 || !r0.tam) continue;
      if (x.risk && x.t % (7 * GUN) === 0) taban.push({ s, tur, t: x.t, ...r0 });
      for (const k in YAPI) { if (!YAPI[k](x)) continue; const sog = k.startsWith('Hazırlık') ? 30 : 10; if (son[k] !== undefined && x.i - son[k] < sog) continue; son[k] = x.i; R[k].push({ s, tur, t: x.t, ...r0 }); }
    }
  }
  return { R, taban };
}
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), md = (a) => medyan(a.filter(isFinite));
const tst = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (A, k) => { const G = new Map(); for (const x of A) { const w = Math.floor(x.t / 604800), g = G.get(w) || [0, 0]; g[0] += x[k]; g[1]++; G.set(w, g); } return tst([...G.values()].map((g) => g[0] / g[1])); };
const satir = (ad, A) => { const n = A.length; if (!n) return `${ad.padEnd(44)}      0`; return `${ad.padEnd(44)} ${String(n).padStart(6)} ${String(new Set(A.map((x) => x.s)).size).padStart(5)}  ${['g1', 'g3', 'g7', 'g30'].map((k) => (100 * md(A.map((x) => x[k]))).toFixed(1).padStart(6) + '%').join('')}  ${(100 * ort(A.map((x) => x.g7))).toFixed(1).padStart(6)}% t${haftaT(A, 'g7').toFixed(1).padStart(5)}  %${(100 * A.filter((x) => x.mfe7 >= 0.5).length / n).toFixed(0).padStart(3)} %${(100 * A.filter((x) => x.x2).length / n).toFixed(0).padStart(3)} %${(100 * A.filter((x) => x.x5).length / n).toFixed(1).padStart(4)}  ${(100 * md(A.map((x) => x.mae7))).toFixed(0).padStart(4)}%  %${(100 * A.filter((x) => x.g7 <= 0).length / n).toFixed(0).padStart(3)}  │ Ç1 ${(100 * ort(A.map((x) => x.c1))).toFixed(1).padStart(6)}% t${haftaT(A, 'c1').toFixed(1).padStart(5)} │ Ç2 ${(100 * ort(A.map((x) => x.c2))).toFixed(1).padStart(6)}% t${haftaT(A, 'c2').toFixed(1).padStart(5)}`; };
const BASLIK = 'tarayıcı                                     sinyal  coin   1g md   3g md   7g md  30g md   7g ort  haftaT  7g≥+50 30g×2 30g×5  7g MAE md  7g zarar │ Ç1: 10g dip altı çıkış (ort, t) │ Ç2: tepeden −%30 çıkış';
const T = [`ŞTK SINAMASI · ${KIP}${iz !== '-' ? ' (mühür ' + iz + ')' : ''} · ${new Date(B * 1000).toISOString().slice(0, 10)} → ${S === Infinity ? 'son' : new Date(S * 1000).toISOString().slice(0, 10)} · ${SERI.filter((x) => x.tur === 'vadeli').length} vadeli + ${SERI.filter((x) => x.tur === 'alpha').length} Alpha coini`,
  'Giriş ertesi günün açılışı; getiriler maliyet ve kayma düşülmüş (vadeli %0,3, Alpha %1). md = ortanca, MAE = giriş sonrası en derin düşüş.', ''];
const TUM = olc();
for (const tur of ['vadeli', 'alpha', 'hepsi']) {
  const { R, taban } = TUM; const f = (A) => (tur === 'hepsi' ? A : A.filter((x) => x.tur === tur));
  T.push(`== ${tur.toUpperCase()}`, BASLIK, satir('Rastgele gün (haftada bir, likit coinler)', f(taban))); for (const k in YAPI) T.push(satir(k, f(R[k]))); T.push('');
}
T.push('== ELEME (ablation): ŞTK\'dan bir koşul çıkarılınca (hepsi)', BASLIK);
T.push(satir('tam ŞTK', TUM.R['ŞTK (A+B+C)']));
for (const [ad, d] of [ ['şok şartı yok', { sok: 1 }], ['dip korunuyor şartı yok', { dip: 1 }], ['sönük hacim şartı yok', { sonuk: 1 }], ['sıkışma şartı yok', { sikisma: 1 }], ['uzamamış şartı yok', { uzama: 1 }], ['kapanış kalitesi yok', { kalite: 1 }], ['5 gün aşırı yükseliş filtresi yok', { r5: 1 }]]) T.push(satir(ad, olc(d).R['ŞTK (A+B+C)']));
// EVAA kontrolü
const EV = SERI.find((x) => x.s === 'EVAAUSDT'); if (EV) { const X = tara(EV.G); T.push('', 'EVAA (vadeli) ŞTK durumları, 2026-09-15 → 2026-11-01:'); for (const x of X.filter((x) => x.t >= Date.parse('2026-09-15') / 1000 && x.t <= Date.parse('2026-11-01') / 1000 && (x.haz || x.tetik || x.stk))) T.push(`  ${new Date(x.t * 1000).toISOString().slice(0, 10)} kapanış ${x.c.toPrecision(4)} ${x.haz ? 'HAZIRLIK ' : ''}${x.tetik ? 'tetik ' : ''}${x.stk ? '→ ŞTK SİNYALİ' : ''}`); }
writeFileSync(join(KOK, `stk_${KIP}.txt`), T.join('\n') + '\n'); console.log(T.join('\n'));
