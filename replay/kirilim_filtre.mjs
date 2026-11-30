// KIRILIM SİNYALİ + SİNYAL AZALTAN FİLTRELER — ön kayıt: docs/ON_KAYIT_FILTRE.md
// Temel: kapanış > önceki tepe → LONG adayı, < önceki dip → SHORT adayı. Yön yalnız filtreden geçen adayla değişir.
// Kullanım: node --max-old-space-size=4096 replay/kirilim_filtre.mjs [filtre+filtre ...]   (ör. guclu+uc)
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

export function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }

export const FILTRE_ADI = { guclu: 'F1 güçlü kapanış', net: 'F2 net kırılım', hacim: 'F3 hacim', uc: 'F4 üç mum kırılımı', er: 'F5 yatay kilidi (ER)', donus: 'F6 dönüş noktası', onay: 'F7 onay mumu', buyuk: 'F8 büyük resim (50)' };

/** filtreler: dizi (VE ile birleşir). Dönüş: {st, aday} — st yön (+1/−1/0), aday ham kırılım (+1/−1/0, filtre öncesi) */
export function kirilim(b, filtreler = []) {
  const n = b.length, st = new Int8Array(n), aday = new Int8Array(n), A = atrDizi(b), F = new Set(filtreler);
  const gecer = (i, y) => {
    const x = b[i], p = b[i - 1];
    if (F.has('guclu')) { const r = x.h - x.l; if (!(r > 0 && (y > 0 ? (x.c - x.l) / r : (x.h - x.c) / r) >= 2 / 3)) return false; }
    if (F.has('net')) { if (!((y > 0 ? x.c - p.h : p.l - x.c) >= 0.25 * A[i - 1])) return false; }
    if (F.has('hacim')) { if (i < 20) return false; let s = 0; for (let k = i - 20; k < i; k++) s += b[k].q; if (!(x.q > s / 20)) return false; }
    if (F.has('uc')) { if (i < 3) return false; if (y > 0 ? !(x.c > Math.max(b[i - 1].h, b[i - 2].h, b[i - 3].h)) : !(x.c < Math.min(b[i - 1].l, b[i - 2].l, b[i - 3].l))) return false; }
    if (F.has('er')) { if (i < 14) return false; let yol = 0; for (let k = i - 13; k <= i; k++) yol += Math.abs(b[k].c - b[k - 1].c); if (!(yol > 0 && Math.abs(x.c - b[i - 14].c) / yol >= 0.3)) return false; }
    if (F.has('donus')) {
      if (i < 20) return false;
      if (y < 0) { let m5 = -Infinity, m20 = -Infinity, d20 = Infinity; for (let k = i - 19; k <= i; k++) { m20 = Math.max(m20, b[k].h); if (k >= i - 4) m5 = Math.max(m5, b[k].h); } for (let k = i - 20; k < i; k++) d20 = Math.min(d20, b[k].l); if (!(m5 >= m20 || x.c < d20)) return false; }
      else { let m5 = Infinity, m20 = Infinity, t20 = -Infinity; for (let k = i - 19; k <= i; k++) { m20 = Math.min(m20, b[k].l); if (k >= i - 4) m5 = Math.min(m5, b[k].l); } for (let k = i - 20; k < i; k++) t20 = Math.max(t20, b[k].h); if (!(m5 <= m20 || x.c > t20)) return false; }
    }
    if (F.has('buyuk')) { if (i < 49) return false; let hh = -Infinity, ll = Infinity; for (let k = i - 49; k <= i; k++) { hh = Math.max(hh, b[k].h); ll = Math.min(ll, b[k].l); } const orta = (hh + ll) / 2; if (y > 0 ? !(x.c > orta) : !(x.c < orta)) return false; }
    return true;
  };
  let s = 0, bek = null;
  for (let i = 1; i < n; i++) {
    const x = b[i], p = b[i - 1], y = x.c > p.h ? 1 : x.c < p.l ? -1 : 0;
    aday[i] = y;
    let yon = 0;
    if (F.has('onay')) {
      if (bek && (bek.y > 0 ? x.c > bek.v : x.c < bek.v)) yon = bek.y;
      bek = y && gecer(i, y) ? { y, v: y > 0 ? p.h : p.l } : null;
    } else if (y && gecer(i, y)) yon = y;
    if (yon) s = yon;
    st[i] = s;
  }
  return { st, aday };
}

function zigzag(b, A, kat = 3) {
  const out = []; let yon = 0, uc = 0;
  for (let i = 1; i < b.length; i++) {
    if (yon >= 0) { if (b[i].h >= b[uc].h) { if (yon === 0) yon = 1; uc = i; } else if (b[uc].h - b[i].l >= kat * A[uc]) { out.push({ i: uc, yon: -1 }); yon = -1; uc = i; } }
    else { if (b[i].l <= b[uc].l) uc = i; else if (b[i].h - b[uc].l >= kat * A[uc]) { out.push({ i: uc, yon: 1 }); yon = 1; uc = i; } }
  }
  return out;
}
const yeniOlcu = () => ({ gecikme: [], kayip: [], kacti: 0, bacak: 0, donus: 0, dogru: 0, sahte: 0, mum: 0 });
function olc(b, st, Z, O, bas, son) {
  const n = b.length, d = [];
  for (let i = 1; i < n; i++) if (b[i].t >= bas && b[i].t < son && st[i] !== st[i - 1] && st[i - 1] !== 0) d.push(i);
  let m = 0; for (let i = 0; i < n; i++) if (b[i].t >= bas && b[i].t < son) m++;
  O.donus += d.length; O.mum += m;
  for (let k = 0; k + 1 < d.length; k++) if (d[k + 1] - d[k] <= 8) O.sahte++;
  const yakalayan = new Set();
  for (let k = 0; k + 1 < Z.length; k++) {
    const t = Z[k].i, e = Z[k + 1].i, y = Z[k].yon;
    if (e - t < 6 || b[t].t < bas || b[t].t >= son) continue;
    O.bacak++; let j = t; while (j < e && st[j] !== y) j++;
    if (j >= e) { O.kacti++; continue; }
    O.gecikme.push(j - t);
    let f = j; while (f > 0 && !(st[f] !== st[f - 1] && st[f - 1] !== 0)) f--; // j'yi yakalayan (son) ok
    if (st[f] === y && f > 0) yakalayan.add(f); else f = j;
    const P = y < 0 ? b[t].h : b[t].l, E = y < 0 ? b[e].l : b[e].h, boy = Math.abs(E - P);
    if (boy > 0) O.kayip.push((y < 0 ? P - b[f].c : b[f].c - P) / boy);
  }
  for (const f of yakalayan) if (b[f].t >= bas && b[f].t < son) O.dogru++;
}
const medyan = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
function ozet(O, acc) {
  const log = console.log; console.log = () => {}; const p = raporla(acc, false); console.log = log;
  return { sinyal200: (200 * O.donus) / O.mum, dogru: O.dogru / Math.max(1, O.donus), kacan: O.kacti / Math.max(1, O.bacak), gecikme: medyan(O.gecikme), kayip: medyan(O.kayip), sahte: O.sahte / Math.max(1, O.donus), her: p.her.sharpe, ln: p.longNakit.sharpe, altut: p.altut.sharpe, herYil: p.her.yillik, bacak: O.bacak };
}

/** arşiv: hacim (q) dahil */
export function arsivBarQ(S, dk) {
  const tur = dk >= 1440 ? 'spot_1d' : 'um_1h', yol = join(KOK, 'data', 'history', 'arsiv', tur, S + '.csv');
  if (!existsSync(yol)) return null;
  const g = new Map(), adim = dk * 60;
  for (const l of readFileSync(yol, 'utf8').split('\n').slice(1)) {
    if (!l) continue; const [t, o, h, lo, c, q] = l.split(',').map(Number); const k = t - (t % adim);
    const x = g.get(k); if (!x) g.set(k, { t: k, o, h, l: lo, c, q, n: 1, son: t }); else { x.h = Math.max(x.h, h); x.l = Math.min(x.l, lo); x.q += q; if (t > x.son) { x.son = t; x.c = c; } x.n++; }
  }
  const gerek = dk >= 1440 ? 1 : dk / 60;
  return [...g.values()].filter((x) => x.n === gerek).sort((a, b) => a.t - b.t);
}

const yz = (x) => (isFinite(x) ? (100 * x).toFixed(0) + '%' : '-');
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

if (process.argv[1] && process.argv[1].endsWith('kirilim_filtre.mjs')) {
  const ek = process.argv.slice(2);
  const TUREV = ek.length ? [['F0 temel', []], ...ek.map((s) => [s.split('+').map((k) => FILTRE_ADI[k]).join(' + '), s.split('+')])] : [['F0 temel', []], ...Object.entries(FILTRE_ADI).map(([k, ad]) => [ad, [k]])];
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const DEV = [30, 60, 240, 1440], SIN = [60, 240, 1440];
  const yap = (TF, bas, son) => { const o = {}; for (const dk of TF) { o[dk] = {}; for (const [ad] of TUREV) o[dk][ad] = { acc: yeniBirikim(dk, bas, son), O: yeniOlcu() }; } return o; };
  const dev = yap(DEV, G0, G1), sin = yap(SIN, A0, G1);
  const isle = (hedef, b, dk, bas, son) => { const Z = zigzag(b, atrDizi(b)); for (const [ad, fl] of TUREV) { const { st } = kirilim(b, fl); katla(hedef[dk][ad].acc, incele(b, bas, son, st)); olc(b, st, Z, hedef[dk][ad].O, bas, son); } };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of DEV) isle(dev, mumlar(D, dk), dk, G0, G1); console.error(S, 'geliştirme bitti'); }
  for (const S of DOKUZ) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G0); }
  for (const S of YENI10) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G1); }
  console.error('sınav bitti');
  const sonuc = { gelistirme: {}, sinav: {} };
  const yaz = (baslik, hedef, TF, kap) => {
    console.log(`\n######## ${baslik} ########`);
    for (const dk of TF) {
      console.log(`\n=== ${tfAd(dk)} ===`);
      console.log('filtre                         | 200 mumda ok | doğru ok payı | kaçan hareket | gecikme | kaçırılan pay | sahte | Sharpe her / long-nakit (al-tut)');
      kap[tfAd(dk)] = {};
      for (const [ad] of TUREV) {
        const s = (kap[tfAd(dk)][ad] = ozet(hedef[dk][ad].O, hedef[dk][ad].acc));
        console.log(`${ad.padEnd(31)}| ${s.sinyal200.toFixed(1).padStart(6)}       | ${yz(s.dogru).padStart(5)}         | ${yz(s.kacan).padStart(5)}         | ${String(s.gecikme).padStart(3)}     | ${yz(s.kayip).padStart(5)}         | ${yz(s.sahte).padStart(4)}  | ${s.her.toFixed(2)} / ${s.ln.toFixed(2)} (${s.altut.toFixed(2)})`);
      }
    }
  };
  yaz('GELİŞTİRME 9 coin 2023-11..2026-10', dev, DEV, sonuc.gelistirme);
  yaz('SINAV 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10', sin, SIN, sonuc.sinav);
  writeFileSync(join(KOK, 'data', 'results', ek.length ? 'kirilim-filtre-birlesim.json' : 'kirilim-filtre-latest.json'), JSON.stringify(sonuc, null, 1));
}
