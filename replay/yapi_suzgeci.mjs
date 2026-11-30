// YAPI SÜZGECİ — hızlı Trend Puanı (eşik 1, pencere 1) sinyallerini piyasa yapısıyla (HL / LH, CHoCH) ayıklar.
// Ön kayıt: docs/ON_KAYIT_PUAN.md (EK 2). Kullanım: node --max-old-space-size=4096 replay/yapi_suzgeci.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { trendPuani, YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Dönüş: { st (gösterilen durum), hizli (hızlı durum), ara (süzülen hızlı sinyal mumları) } */
export function yapiSuzgeci(b, { k = 2, esik = 1, pencere = 1 } = {}) {
  const n = b.length, f = trendPuani(b, { esik, pencere }).st, st = new Int8Array(n), ara = new Uint8Array(n);
  let o = 0, refLow = NaN, refHigh = NaN, extHigh = -Infinity, extLow = Infinity, donusI = -1;
  for (let i = 0; i < n; i++) {
    const x = b[i];
    extHigh = Math.max(extHigh, x.h); extLow = Math.min(extLow, x.l);
    const p = i - k;
    if (p >= k && p > donusI) {
      let ph = true, pl = true;
      for (let j = p - k; j <= p + k; j++) { if (j === p) continue; if (b[j].h >= b[p].h) ph = false; if (b[j].l <= b[p].l) pl = false; }
      if (pl && o === 1) refLow = b[p].l;   // yükselişte en son yükselen dip (HL)
      if (ph && o === -1) refHigh = b[p].h; // düşüşte en son alçalan tepe (LH)
    }
    if (o === 0) {
      if (f[i] !== 0) { o = f[i]; donusI = i; let lo = Infinity, hi = -Infinity; for (let j = Math.max(0, i - 9); j <= i; j++) { lo = Math.min(lo, b[j].l); hi = Math.max(hi, b[j].h); } refLow = lo; refHigh = hi; extHigh = x.h; extLow = x.l; }
    } else if (o === 1) {
      if (f[i] === -1 && x.c < refLow) { o = -1; refHigh = extHigh; refLow = NaN; donusI = i; extHigh = x.h; extLow = x.l; }
      else if (f[i] !== f[i - 1] && f[i - 1] !== 0) ara[i] = 1;
    } else {
      if (f[i] === 1 && x.c > refHigh) { o = 1; refLow = extLow; refHigh = NaN; donusI = i; extHigh = x.h; extLow = x.l; }
      else if (f[i] !== f[i - 1] && f[i - 1] !== 0) ara[i] = 1;
    }
    st[i] = o;
  }
  return { st, hizli: f, ara };
}

function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }
function zigzag(b, kat = 3) {
  const A = atrDizi(b), out = []; let yon = 0, uc = 0;
  for (let i = 1; i < b.length; i++) {
    if (yon >= 0) { if (b[i].h >= b[uc].h) { if (yon === 0) yon = 1; uc = i; } else if (b[uc].h - b[i].l >= kat * A[uc]) { out.push({ i: uc, yon: -1 }); yon = -1; uc = i; } }
    else { if (b[i].l <= b[uc].l) uc = i; else if (b[i].h - b[uc].l >= kat * A[uc]) { out.push({ i: uc, yon: 1 }); yon = 1; uc = i; } }
  }
  return out;
}
const yeniOlcu = () => ({ gecikme: [], once: 0, kacti: 0, bacak: 0, donus: 0, sahte: 0, mum: 0 });
function olc(b, st, Z, O) {
  const n = b.length, d = []; for (let i = 1; i < n; i++) if (st[i] !== st[i - 1] && st[i - 1] !== 0) d.push(i);
  O.donus += d.length; O.mum += n;
  for (let k = 0; k + 1 < d.length; k++) if (d[k + 1] - d[k] <= 8) O.sahte++;
  for (let k = 0; k + 1 < Z.length; k++) {
    const t = Z[k].i, son = Z[k + 1].i, y = Z[k].yon; if (son - t < 6) continue;
    O.bacak++;
    if (st[t] === y) O.once++; else { let j = t; while (j < son && st[j] !== y) j++; if (j < son) O.gecikme.push(j - t); else O.kacti++; }
  }
}
const medyan = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const yz = (x) => (isFinite(x) ? (100 * x).toFixed(0) + '%' : '-');

if (process.argv[1] && process.argv[1].endsWith('yapi_suzgeci.mjs')) {
  const TUREV = [['Hızlı 1,1 (süzgeçsiz)', (b) => trendPuani(b, { esik: 1, pencere: 1 }).st], ['Önceki varsayılan (3, 4)', (b) => trendPuani(b, { esik: 3, pencere: 4 }).st],
    ['Hızlı 1,1 + yapı süzgeci k2', (b) => yapiSuzgeci(b, { k: 2 }).st], ['Hızlı 1,1 + yapı süzgeci k3', (b) => yapiSuzgeci(b, { k: 3 }).st], ['Hızlı 1,1 + yapı süzgeci k5', (b) => yapiSuzgeci(b, { k: 5 }).st]];
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [30, 60, 240, 1440], acc = {}, olcu = {};
  for (const dk of TF) { acc[dk] = {}; olcu[dk] = {}; for (const [ad] of TUREV) { acc[dk][ad] = yeniBirikim(dk, dk >= 240 ? A0 : G0, G1); olcu[dk][ad] = yeniOlcu(); } }
  const isle = (b, dk, bas) => { const Z = zigzag(b); for (const [ad, fn] of TUREV) { const st = fn(b); katla(acc[dk][ad], incele(b, bas, G1, st)); olc(b, st, Z, olcu[dk][ad]); } };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of [30, 60]) isle(mumlar(D, dk), dk, G0); console.error(S, 'bitti'); }
  for (const S of [...DOKUZ, ...YENI10]) for (const dk of [240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 300) isle(b, dk, A0); }
  const sonuc = {};
  for (const dk of TF) {
    const tf = dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm';
    console.log(`\n================ ${tf} ${dk >= 240 ? '(19 coin, 2020–2026)' : '(9 coin, 2023-11..2026-10)'} ================`);
    console.log('türev                          | 200 mumda sinyal | gecikme medyan / ort. | kaçırılan | sahte (8 mumda geri) | her zaman içeride / long-nakit Sharpe');
    sonuc[tf] = {};
    for (const [ad] of TUREV) {
      const O = olcu[dk][ad], log = console.log; console.log = () => {}; const p = raporla(acc[dk][ad], false); console.log = log;
      const s = (sonuc[tf][ad] = { sinyal200: (200 * O.donus) / O.mum, gMed: medyan(O.gecikme), gOrt: ort(O.gecikme), kacti: O.kacti / O.bacak, sahte: O.sahte / Math.max(1, O.donus), her: p.her.sharpe, ln: p.longNakit.sharpe, altut: p.altut.sharpe, yillikLN: p.longNakit.yillik, ddLN: p.longNakit.dd });
      console.log(`${ad.padEnd(31)}| ${s.sinyal200.toFixed(1).padStart(6)}           | ${String(s.gMed).padStart(3)} / ${s.gOrt.toFixed(1).padStart(5)}        | ${yz(s.kacti).padStart(5)}     | ${yz(s.sahte).padStart(5)}                | ${s.her.toFixed(2)} / ${s.ln.toFixed(2)} (yıllık ${(100 * s.yillikLN).toFixed(0)}%, düşüş %${(100 * s.ddLN).toFixed(0)}; al-tut ${s.altut.toFixed(2)})`);
    }
  }
  writeFileSync(join(KOK, 'data', 'results', 'yapi-suzgeci-latest.json'), JSON.stringify(sonuc, null, 1));
}
