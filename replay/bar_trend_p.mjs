// BAR YAPISI TREND — pürüzsüzleştirme türevleri (ön kayıt: docs/ON_KAYIT_BARTREND.md, EK). Pine: aggr-native/pine/bar_yapisi_trend.pine
// N = geri alma seviyesi için son N mumun tepesi/dibi; M = dönüş teyidi için son M mumun dibi/tepesi; tampon = ATR katı.
// Kullanım: node --max-old-space-size=4096 replay/bar_trend_p.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { barTrend, incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

export function barTrendP(b, { N = 3, M = 1, tampon = 0 } = {}) {
  const n = b.length, st = new Int8Array(n), A = new Float64Array(n);
  { let a = NaN; for (let i = 0; i < n; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(14, i + 1); A[i] = a; } }
  let s = 0, W = null;
  for (let i = Math.max(N, M); i < n; i++) {
    const x = b[i], p = b[i - 1];
    let hiN = -Infinity, loN = Infinity; for (let k = i - N; k < i; k++) { hiN = Math.max(hiN, b[k].h); loN = Math.min(loN, b[k].l); }
    if (s === 0) { if (x.c > hiN) s = 1; else if (x.c < loN) s = -1; }
    else if (s === 1) {
      if (W) { if (x.c > W.geri) W = null; else if (x.c < W.teyit - tampon * A[i]) { s = -1; W = null; } }
      else if (x.c < p.l) { let loM = Infinity; for (let k = i - M + 1; k <= i; k++) loM = Math.min(loM, b[k].l); W = { geri: hiN, teyit: loM }; }
    } else {
      if (W) { if (x.c < W.geri) W = null; else if (x.c > W.teyit + tampon * A[i]) { s = 1; W = null; } }
      else if (x.c > p.h) { let hiM = -Infinity; for (let k = i - M + 1; k <= i; k++) hiM = Math.max(hiM, b[k].h); W = { geri: loN, teyit: hiM }; }
    }
    st[i] = s;
  }
  return st;
}
const TUREV = [
  ['P0 kullanıcının kuralı (N3 M1)', { N: 3, M: 1, tampon: 0 }],
  ['P1 N3 M3', { N: 3, M: 3, tampon: 0 }],
  ['P2 N3 M5', { N: 3, M: 5, tampon: 0 }],
  ['P3 N3 M3 tampon 0,5 ATR', { N: 3, M: 3, tampon: 0.5 }]
];

if (process.argv[1] && process.argv[1].endsWith('bar_trend_p.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [5, 15, 60, 240, 1440], dev = {}, sin = {}, sonuc = { gelistirme: {}, sinav: {} };
  for (const [ad] of TUREV) { dev[ad] = {}; sin[ad] = {}; for (const dk of TF) dev[ad][dk] = yeniBirikim(dk, G0, G1); for (const dk of [60, 240, 1440]) sin[ad][dk] = yeniBirikim(dk, A0, G0); }
  let denetim = null;
  for (const S of DOKUZ) {
    const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
    for (const dk of TF) {
      const b = mumlar(D, dk);
      if (S === 'BTCUSDT' && dk === 60) { const a = barTrend(b), c = barTrendP(b, TUREV[0][1]); let e = 0; for (let i = 0; i < a.length; i++) if (a[i] === c[i]) e++; denetim = e / a.length; }
      for (const [ad, o] of TUREV) katla(dev[ad][dk], incele(b, G0, G1, barTrendP(b, o)));
    }
    for (const dk of [60, 240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 100) for (const [ad, o] of TUREV) katla(sin[ad][dk], incele(b, A0, G0, barTrendP(b, o))); }
    console.error(S, 'bitti');
  }
  console.log(`Denetim: P0 = §15 kuralı (BTC 1H): %${(100 * denetim).toFixed(2)} aynı`);
  for (const [ad] of TUREV) {
    console.log(`\n######## ${ad} ########\n=== GELİŞTİRME 2023-11..2026-10 ===`);
    sonuc.gelistirme[ad] = {}; for (const dk of TF) sonuc.gelistirme[ad][dk] = raporla(dev[ad][dk], false);
    console.log('=== KESİN SINAV 2020-01..2023-10 ===');
    sonuc.sinav[ad] = {}; for (const dk of [60, 240, 1440]) sonuc.sinav[ad][dk] = raporla(sin[ad][dk], true);
  }
  writeFileSync(join(KOK, 'data', 'results', 'bar-trend-p-latest.json'), JSON.stringify(sonuc, null, 1));
}
