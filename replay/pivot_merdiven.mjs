// PİVOT MERDİVENİ — bar yapısı trend kuralının pivotlu hâli (ön kayıt: docs/ON_KAYIT_PIVOT.md).
// Kullanım: node --max-old-space-size=4096 replay/pivot_merdiven.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Dönüş: { st: Int8Array (+1/−1/0), basamak: Float64Array (o anki pivot dip/tepe), uyari: Uint8Array } */
export function pivotMerdiven(b, { k = 3, M = 1, tampon = 0 } = {}) {
  const n = b.length, st = new Int8Array(n), basamak = new Float64Array(n).fill(NaN), uyari = new Uint8Array(n), A = new Float64Array(n);
  { let a = NaN; for (let i = 0; i < n; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(14, i + 1); A[i] = a; } }
  let PL = null, PH = null, tepeSonra = -Infinity, dipSonra = Infinity, s = 0, W = null;
  for (let i = 0; i < n; i++) {
    const x = b[i], p = i - k;
    if (p >= k) {
      let ph = true, pl = true;
      for (let j = p - k; j <= p + k; j++) { if (j === p) continue; if (b[j].h >= b[p].h) ph = false; if (b[j].l <= b[p].l) pl = false; }
      if (ph) { PH = b[p].h; dipSonra = Infinity; for (let j = p; j < i; j++) dipSonra = Math.min(dipSonra, b[j].l); }
      if (pl) { PL = b[p].l; tepeSonra = -Infinity; for (let j = p; j < i; j++) tepeSonra = Math.max(tepeSonra, b[j].h); }
    }
    tepeSonra = Math.max(tepeSonra, x.h); dipSonra = Math.min(dipSonra, x.l);
    if (s === 0) { if (PH !== null && x.c > PH) s = 1; else if (PL !== null && x.c < PL) s = -1; }
    else if (s === 1) {
      if (W) { if (x.c > W.geri) W = null; else if (x.c < W.teyit - tampon * A[i]) { s = -1; W = null; } }
      else if (PL !== null && x.c < PL) { let lo = Infinity; for (let j = Math.max(0, i - M + 1); j <= i; j++) lo = Math.min(lo, b[j].l); W = { geri: tepeSonra, teyit: lo }; }
    } else {
      if (W) { if (x.c < W.geri) W = null; else if (x.c > W.teyit + tampon * A[i]) { s = 1; W = null; } }
      else if (PH !== null && x.c > PH) { let hi = -Infinity; for (let j = Math.max(0, i - M + 1); j <= i; j++) hi = Math.max(hi, b[j].h); W = { geri: dipSonra, teyit: hi }; }
    }
    st[i] = s; basamak[i] = s === 1 ? PL : s === -1 ? PH : NaN; uyari[i] = W ? 1 : 0;
  }
  return { st, basamak, uyari };
}
export const TUREV = [
  ['K2 pivot 2', { k: 2, M: 1, tampon: 0 }],
  ['K3 pivot 3', { k: 3, M: 1, tampon: 0 }],
  ['K5 pivot 5', { k: 5, M: 1, tampon: 0 }],
  ['K3+ pivot 3, M3, tampon 0,5 ATR', { k: 3, M: 3, tampon: 0.5 }]
];

if (process.argv[1] && process.argv[1].endsWith('pivot_merdiven.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [5, 15, 60, 240, 1440], dev = {}, sin = {}, sonuc = { gelistirme: {}, sinav: {} };
  for (const [ad] of TUREV) { dev[ad] = {}; sin[ad] = {}; for (const dk of TF) dev[ad][dk] = yeniBirikim(dk, G0, G1); for (const dk of [60, 240, 1440]) sin[ad][dk] = yeniBirikim(dk, A0, G0); }
  let kontrol = null;
  for (const S of DOKUZ) {
    const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
    for (const dk of TF) {
      const b = mumlar(D, dk);
      for (const [ad, o] of TUREV) katla(dev[ad][dk], incele(b, G0, G1, pivotMerdiven(b, o).st));
      if (S === 'BTCUSDT' && dk === 60) kontrol = { bars: b.slice(-600).map((x) => [x.t, x.o, x.h, x.l, x.c]), st: Array.from(pivotMerdiven(b.slice(-600), TUREV[1][1]).st) };
    }
    for (const dk of [60, 240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 100) for (const [ad, o] of TUREV) katla(sin[ad][dk], incele(b, A0, G0, pivotMerdiven(b, o).st)); }
    console.error(S, 'bitti');
  }
  writeFileSync(join(KOK, 'data', 'results', 'pivot-kontrol.json'), JSON.stringify(kontrol));
  for (const [ad] of TUREV) {
    console.log(`\n######## ${ad} ########\n=== GELİŞTİRME 2023-11..2026-10 ===`);
    sonuc.gelistirme[ad] = {}; for (const dk of TF) sonuc.gelistirme[ad][dk] = raporla(dev[ad][dk], false);
    console.log('=== KESİN SINAV 2020-01..2023-10 ===');
    sonuc.sinav[ad] = {}; for (const dk of [60, 240, 1440]) sonuc.sinav[ad][dk] = raporla(sin[ad][dk], true);
  }
  writeFileSync(join(KOK, 'data', 'results', 'pivot-merdiven-latest.json'), JSON.stringify(sonuc, null, 1));
}
