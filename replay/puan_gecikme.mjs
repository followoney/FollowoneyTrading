// TREND PUANI — gecikme ve yatay piyasa ölçümü (ön kayıt: docs/ON_KAYIT_PUAN.md, EK).
// Gerçek dönüş noktaları yalnız ÖLÇÜM için geriye bakarak (3 × ATR zigzag). Türevler: V0 eşik 3 · V1 eşik 2 · V2 eşik 3 + ER süzgeci ·
// V3 eşik 2 + ER süzgeci; ayrıca "erken uyarı" (trend içindeki ilk uyarı mumu).
// Kullanım: node --max-old-space-size=4096 replay/puan_gecikme.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { trendPuani, YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const TUREV = [['V0 eşik 3 (şimdiki)', { esik: 3 }], ['V1 eşik 2', { esik: 2 }], ['V2 eşik 3 + yatay süzgeci', { esik: 3, erMin: 0.3 }], ['V3 eşik 2 + yatay süzgeci', { esik: 2, erMin: 0.3 }]];

function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }
/** geriye bakarak dönüş noktaları: [{i, yon}] — yon = bu noktadan sonraki bacağın yönü */
function zigzag(b, kat = 3) {
  const A = atrDizi(b), out = []; let yon = 0, uc = 0;
  for (let i = 1; i < b.length; i++) {
    if (yon >= 0) { if (b[i].h >= b[uc].h || yon === 0 && b[i].h > b[uc].h) { if (yon === 0) yon = 1; uc = i; } else if (b[uc].h - b[i].l >= kat * A[uc]) { out.push({ i: uc, yon: -1 }); yon = -1; uc = i; } }
    else { if (b[i].l <= b[uc].l) uc = i; else if (b[i].h - b[uc].l >= kat * A[uc]) { out.push({ i: uc, yon: 1 }); yon = 1; uc = i; } }
  }
  return out;
}
const yeniOlcu = () => ({ gecikme: [], once: 0, kacti: 0, bacak: 0, donus: 0, sahte: 0, mum: 0, eu: { gecikme: [], kacti: 0, bacak: 0, olay: 0, tuttu: 0 } });
function olc(b, r, Z, O) {
  const st = r.st, n = b.length;
  // dönüşler ve sahte (8 mum içinde geri dönen)
  const donusler = []; for (let i = 1; i < n; i++) if (st[i] !== st[i - 1] && st[i - 1] !== 0) donusler.push(i);
  O.donus += donusler.length; O.mum += n;
  for (let k = 0; k < donusler.length; k++) if (k + 1 < donusler.length && donusler[k + 1] - donusler[k] <= 8) O.sahte++;
  // erken uyarı olayları: trend içinde uyarının başladığı mum (yön = trendin tersi)
  const eu = []; for (let i = 1; i < n; i++) if (r.uyari[i] && !r.uyari[i - 1] && st[i]) eu.push({ i, yon: -st[i] });
  O.eu.olay += eu.length;
  for (const e of eu) { for (let j = e.i; j <= Math.min(n - 1, e.i + 3); j++) if (st[j] === e.yon) { O.eu.tuttu++; break; } }
  // bacak başına gecikme
  for (let k = 0; k + 1 < Z.length; k++) {
    const t = Z[k].i, son = Z[k + 1].i, y = Z[k].yon; if (son - t < 6) continue;
    O.bacak++; O.eu.bacak++;
    if (st[t] === y) O.once++;
    else { let j = t; while (j < son && st[j] !== y) j++; if (j < son) O.gecikme.push(j - t); else O.kacti++; }
    let e = eu.find((x) => x.i >= t && x.i < son && x.yon === y); if (e) O.eu.gecikme.push(e.i - t); else O.eu.kacti++;
  }
}
const medyan = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const yz = (x) => (isFinite(x) ? (100 * x).toFixed(0) + '%' : '-');

const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
const isler = [[30, 'dev'], [60, 'dev'], [240, 'arsiv']], sonuc = {};
const acc = {}, olcu = {};
for (const [dk] of isler) { acc[dk] = {}; olcu[dk] = {}; for (const [ad] of TUREV) { acc[dk][ad] = yeniBirikim(dk, dk === 240 ? A0 : G0, G1); olcu[dk][ad] = yeniOlcu(); } }
function isle(b, dk, bas, son) {
  const Z = zigzag(b);
  for (const [ad, o] of TUREV) { const r = trendPuani(b, o); katla(acc[dk][ad], incele(b, bas, son, r.st)); olc(b, r, Z, olcu[dk][ad]); }
}
for (const S of DOKUZ) {
  const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
  for (const dk of [30, 60]) isle(mumlar(D, dk), dk, G0, G1);
  console.error(S, 'bitti');
}
for (const S of [...DOKUZ, ...YENI10]) { const b = arsivBar(S, 240); if (b && b.length > 300) isle(b, 240, A0, G1); }
for (const [dk] of isler) {
  const tf = dk >= 60 ? dk / 60 + 'H' : dk + 'm';
  console.log(`\n================ ${tf} ${dk === 240 ? '(19 coin, 2020–2026)' : '(9 coin, 2023-11..2026-10)'} ================`);
  console.log('türev                         | 200 mumda sinyal | gecikme medyan / ortalama (mum) | dönüşten önce zaten | kaçırılan | sahte (8 mumda geri) | her zaman içeride / long-nakit Sharpe');
  sonuc[tf] = {};
  for (const [ad] of TUREV) {
    const O = olcu[dk][ad];
    process.stdout.write = process.stdout.write; // (rapor satırlarını sustur)
    const log = console.log; console.log = () => {}; const p = raporla(acc[dk][ad], false); console.log = log;
    sonuc[tf][ad] = { sinyal200: (200 * O.donus) / O.mum, gecikmeMedyan: medyan(O.gecikme), gecikmeOrt: ort(O.gecikme), once: O.once / O.bacak, kacti: O.kacti / O.bacak, sahte: O.sahte / O.donus, sharpeHer: p.her.sharpe, sharpeLN: p.longNakit.sharpe, altut: p.altut.sharpe };
    const s = sonuc[tf][ad];
    console.log(`${ad.padEnd(30)}| ${s.sinyal200.toFixed(1).padStart(6)}           | ${String(s.gecikmeMedyan).padStart(3)} / ${s.gecikmeOrt.toFixed(1).padStart(5)}                   | ${yz(s.once).padStart(5)}              | ${yz(s.kacti).padStart(5)}     | ${yz(s.sahte).padStart(5)}                | ${s.sharpeHer.toFixed(2)} / ${s.sharpeLN.toFixed(2)} (al-tut ${s.altut.toFixed(2)})`);
  }
  const E = olcu[dk][TUREV[0][0]].eu;
  console.log(`ERKEN UYARI (ilk uyarı mumu)   | gerçek dönüşten sonra gecikme medyan ${medyan(E.gecikme)} / ortalama ${ort(E.gecikme).toFixed(1)} mum · kaçırılan ${yz(E.kacti / E.bacak)} · 3 mum içinde dönüşe varan ${yz(E.tuttu / E.olay)}`);
}
writeFileSync(join(KOK, 'data', 'results', 'puan-gecikme-latest.json'), JSON.stringify(sonuc, null, 1));
