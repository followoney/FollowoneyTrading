// "BİR MUM ÖNCE" TETİK ATOMLARI — ön kayıt: docs/ON_KAYIT_PUAN.md (EK 3).
// R0 1,1 (kapanış < önceki dip) · R1 + derin kapanış (önceki mumun 0,705–1 bölgesi) · R2 + kırmızı kapanış (< önceki kapanış) ·
// R3 + ret mumu (yeni tepe ama kendi aralığının alt üçte birinde kapanış). Düşüşte aynası.
// Kullanım: node --max-old-space-size=4096 replay/erken_tetik.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** atom: 'standart' | 'derin' | 'kapanis' | 'ret' */
export function erkenTetik(b, atom = 'standart') {
  const n = b.length, st = new Int8Array(n); let s = 0;
  for (let i = 2; i < n; i++) {
    const x = b[i], p = b[i - 1], R = p.h - p.l, r = x.h - x.l;
    if (s === 0) { if (x.c > p.h) s = 1; else if (x.c < p.l) s = -1; st[i] = s; continue; }
    if (s === 1) {
      let don = x.c < p.l;
      if (atom === 'derin') don = don || (R > 0 && (p.h - x.c) / R >= 0.705);
      if (atom === 'kapanis') don = don || x.c < p.c;
      if (atom === 'ret') don = don || (x.h > p.h && r > 0 && (x.c - x.l) / r < 1 / 3);
      if (don) s = -1;
    } else {
      let don = x.c > p.h;
      if (atom === 'derin') don = don || (R > 0 && (x.c - p.l) / R >= 0.705);
      if (atom === 'kapanis') don = don || x.c > p.c;
      if (atom === 'ret') don = don || (x.l < p.l && r > 0 && (x.h - x.c) / r < 1 / 3);
      if (don) s = 1;
    }
    st[i] = s;
  }
  return st;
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
const yeniOlcu = () => ({ gecikme: [], kacti: 0, bacak: 0, donus: 0, sahte: 0, mum: 0, r0: 0, once1: 0, daha: 0 });
function olc(b, st, st0, Z, O) {
  const n = b.length, d = []; for (let i = 1; i < n; i++) if (st[i] !== st[i - 1] && st[i - 1] !== 0) d.push(i);
  O.donus += d.length; O.mum += n;
  for (let k = 0; k + 1 < d.length; k++) if (d[k + 1] - d[k] <= 8) O.sahte++;
  for (let k = 0; k + 1 < Z.length; k++) {
    const t = Z[k].i, son = Z[k + 1].i, y = Z[k].yon; if (son - t < 6) continue;
    O.bacak++; let j = t; while (j < son && st[j] !== y) j++; if (j < son) O.gecikme.push(j - t); else O.kacti++;
  }
  // öncülük: R0'ın her dönüşünde aday bir mum önce aynı yöne dönmüş müydü?
  for (let i = 3; i < n; i++) if (st0[i] !== st0[i - 1] && st0[i - 1] !== 0) {
    O.r0++; const y = st0[i];
    if (st[i - 1] === y && st[i - 2] !== y) O.once1++;
    else if (st[i - 1] === y) O.daha++;
  }
}
const medyan = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const yz = (x) => (isFinite(x) ? (100 * x).toFixed(0) + '%' : '-');

if (process.argv[1] && process.argv[1].endsWith('erken_tetik.mjs')) {
  const TUREV = [['R0 1,1 (standart)', 'standart'], ['R1 + derin kapanış (eşik 0,5)', 'derin'], ['R2 + kırmızı kapanış', 'kapanis'], ['R3 + ret mumu (fitil)', 'ret']];
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [30, 60, 240, 1440], acc = {}, olcu = {};
  for (const dk of TF) { acc[dk] = {}; olcu[dk] = {}; for (const [ad] of TUREV) { acc[dk][ad] = yeniBirikim(dk, dk >= 240 ? A0 : G0, G1); olcu[dk][ad] = yeniOlcu(); } }
  const isle = (b, dk, bas) => { const Z = zigzag(b), st0 = erkenTetik(b, 'standart'); for (const [ad, atom] of TUREV) { const st = atom === 'standart' ? st0 : erkenTetik(b, atom); katla(acc[dk][ad], incele(b, bas, G1, st)); olc(b, st, st0, Z, olcu[dk][ad]); } };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of [30, 60]) isle(mumlar(D, dk), dk, G0); console.error(S, 'bitti'); }
  for (const S of [...DOKUZ, ...YENI10]) for (const dk of [240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 300) isle(b, dk, A0); }
  const sonuc = {};
  for (const dk of TF) {
    const tf = dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm';
    console.log(`\n================ ${tf} ================`);
    console.log('atom                              | 1,1 sinyalinden 1 mum önce | 200 mumda sinyal | gerçek dönüşe gecikme medyan | kaçırılan | sahte | her zaman içeride / long-nakit Sharpe');
    sonuc[tf] = {};
    for (const [ad] of TUREV) {
      const O = olcu[dk][ad], log = console.log; console.log = () => {}; const p = raporla(acc[dk][ad], false); console.log = log;
      const s = (sonuc[tf][ad] = { once1: O.once1 / O.r0, daha: O.daha / O.r0, sinyal200: (200 * O.donus) / O.mum, gMed: medyan(O.gecikme), kacti: O.kacti / O.bacak, sahte: O.sahte / Math.max(1, O.donus), her: p.her.sharpe, ln: p.longNakit.sharpe, altut: p.altut.sharpe });
      console.log(`${ad.padEnd(34)}| ${yz(s.once1).padStart(5)} (daha önce ${yz(s.daha)})      | ${s.sinyal200.toFixed(1).padStart(6)}           | ${String(s.gMed).padStart(3)}                          | ${yz(s.kacti).padStart(5)}     | ${yz(s.sahte).padStart(4)} | ${s.her.toFixed(2)} / ${s.ln.toFixed(2)} (al-tut ${s.altut.toFixed(2)})`);
    }
  }
  writeFileSync(join(KOK, 'data', 'results', 'erken-tetik-latest.json'), JSON.stringify(sonuc, null, 1));
}
