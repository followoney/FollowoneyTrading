// KULLANICININ DÜZELTİLMİŞ KURALI (ön kayıt: docs/ON_KAYIT_OGRENME.md §B) — 9 sembol × 3 yıl, maliyet sonrası.
//   1H / 4H trend yönündeki OB ya da FVG'ye değme → 5m CHoCH ya da BOS → bacak fibosu %61,8 / %70,5 limit →
//   stop bacak dibi − 0,1 ATR → TP1 ilk 5m likidite (≥ 1R, yarısı, stop başa-baş) → TP2 ilk 15m / 1H arz-talep (≥ 2R).
//   En fazla 288 mum (1 gün). Kilitli semboller (XRP, DOGE, BNB, ADA, LINK, AVAX) ayrı raporlanır.
// Kullanım: node --max-old-space-size=4096 replay/kural_tp12.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { mtfKurulum } = motoruYukle();
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const GEL = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
const VAR = [];
for (const giris of ['0.618', '0.705']) for (const tp2Tf of ['15m', '1H']) VAR.push({ ad: `${giris} TP2 ${tp2Tf}`, giris, tp2Tf });
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const hepsi = {};
for (const S of [...GEL, ...KILIT]) {
  const D = veri3({ bas: Y[0], son: Y[3], dir: S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S) });
  const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
  const P1 = { bars: T.b60, sec: 3600, ad: '1H' }, P4 = { bars: T.b240, sec: 14400, ad: '4H' };
  console.log(`\n${S}${KILIT.includes(S) ? '  (KİLİTLİ)' : ''}`);
  for (const v of VAR) {
    const tr = mtfKurulum({ b5: T.b5, b15: T.b15, b30: T.b30, poi: [P1, P4] }, { choch: 'son', poiTur: 'OB+FVG', tetik: 'CHoCH+BOS', giris: v.giris, hedef: 'tp12', tp2Tf: v.tp2Tf, tutma: 288 }).islemler;
    const s = istat(tr), yy = [0, 1, 2].map((k) => istat(tr.filter((x) => x.t >= Y[k] && x.t < Y[k + 1])));
    const turler = {}; for (const x of tr) turler[x.tur] = (turler[x.tur] || 0) + 1;
    (hepsi[v.ad] = hepsi[v.ad] || {})[S] = tr.map((x) => ({ t: x.t, tetikT: x.tetikT, yon: x.yon, R: x.R, rr: x.rr, riskBp: x.riskBp, tur: x.tur, poi: x.poi && x.poi.ad }));
    console.log(`  ${v.ad.padEnd(14)} n ${String(s.n).padStart(4)} ortR ${f(s.ort)} t ${f(s.t, 2)} isabet ${(100 * s.isabet || 0).toFixed(0)}% ortRR ${(tr.reduce((q, x) => q + x.rr, 0) / Math.max(1, tr.length)).toFixed(1)} | yıllar ${yy.map((q) => f(q.ort) + '(' + q.n + ')').join(' ')} | ${JSON.stringify(turler)}`);
  }
}
console.log('\nÖZET (ortalama R / işlem, maliyet sonrası):');
for (const v of VAR) {
  const g = istat(GEL.flatMap((S) => hepsi[v.ad][S])), k = istat(KILIT.flatMap((S) => hepsi[v.ad][S]));
  const kPoz = KILIT.filter((S) => istat(hepsi[v.ad][S]).ort > 0).length;
  console.log(`  ${v.ad.padEnd(14)} geliştirme (BTC+ETH+SOL) ${f(g.ort)} (n ${g.n}, t ${f(g.t, 2)}) | KİLİTLİ 6 ${f(k.ort)} (n ${k.n}, t ${f(k.t, 2)}, artı sembol ${kPoz}/6)`);
}
writeFileSync(join(KOK, 'data', 'results', 'kural-tp12-islemler.json'), JSON.stringify(hepsi));
