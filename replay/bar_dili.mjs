// BAR DİLİ ATLASI — ön kayıt: docs/ON_KAYIT_BAR_DILI.md (betimleyici).
// Kullanım: node --max-old-space-size=4096 replay/bar_dili.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { arsivBar, DOKUZ, dizin } from './bar_trend.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const ZON_AD = ['A tepesinin üstü', '0 – 0,382', '0,382 – 0,5', '0,5 – 0,618', '0,618 – 0,705', '0,705 – 0,786', '0,786 – 1', 'A dibinin altı'];
const zon = (d) => (d < 0 ? 0 : d < 0.382 ? 1 : d < 0.5 ? 2 : d < 0.618 ? 3 : d < 0.705 ? 4 : d < 0.786 ? 5 : d < 1 ? 6 : 7);
const FIT_AD = ['fitil < 0,5', 'fitil 0,5 – 0,786 (altın / OTE)', 'fitil 0,786 – 1', 'fitil A dibini süpürdü'];
const KAP_AD = ['kapanış A tepesi üstü', 'kapanış 0 – 0,5', 'kapanış 0,5 – 1', 'kapanış A dibi altı'];
const K_AD = ['K1 C < B dibi (düşüş başladı)', 'K2 C < B kapanışı (düşüş geliyor)', 'K3 C B kapanışı–tepesi (devam)', 'K4 C > B tepesi (güçlü devam)'];

function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }
const yeni = () => ({ n: 0, up: 0, s1: 0, s3: 0, s12: 0, q12: 0 });
function ekle(o, up, f1, f3, f12) { o.n++; o.up += up; o.s1 += f1; o.s3 += f3; o.s12 += f12; o.q12 += f12 * f12; }

function atlas(b, bas, son, T) {
  const A = atrDizi(b), n = b.length; let maliyet = 0, m = 0;
  for (let t = 7; t + 14 < n; t++) {
    if (b[t].t < bas || b[t].t >= son) continue;
    const a = b[t - 1], B = b[t], C = b[t + 1], R = a.h - a.l, at = A[t], at1 = A[t + 1];
    if (!(R > 0) || !(at > 0) || !(at1 > 0)) continue;
    const y = a.c > b[t - 6].c ? 1 : a.c < b[t - 6].c ? -1 : 0; if (!y) continue;
    maliyet += (12e-4 * B.c) / at; m++;
    const derin = (x) => (y > 0 ? (a.h - x) / R : (x - a.l) / R);
    const f = (h) => (y * (b[t + h].c - B.c)) / at, up = y * (C.c - B.c) > 0 ? 1 : 0;
    ekle(T.tum, up, f(1), f(3), f(12));
    const zc = zon(derin(B.c)); ekle(T.zon[zc], up, f(1), f(3), f(12));
    const df = derin(y > 0 ? B.l : B.h), fg = df < 0.5 ? 0 : df < 0.786 ? 1 : df < 1 ? 2 : 3;
    const dc = derin(B.c), kg = dc < 0 ? 0 : dc < 0.5 ? 1 : dc < 1 ? 2 : 3;
    ekle(T.fitil[fg][kg], up, f(1), f(3), f(12));
    // üç mum: C'nin B'ye göre grubu ve C sonrası sonuç
    const uyari = y > 0 ? B.c < a.l : B.c > a.h;
    let k; if (y > 0) k = C.c < B.l ? 0 : C.c < B.c ? 1 : C.c <= B.h ? 2 : 3; else k = C.c > B.h ? 0 : C.c > B.c ? 1 : C.c >= B.l ? 2 : 3;
    const p1 = y > 0 ? C.h > a.h : C.l < a.l;
    const g = (h) => (y * (b[t + 1 + h].c - C.c)) / at1, up2 = y * (b[t + 2].c - C.c) > 0 ? 1 : 0;
    const grup = uyari ? T.uyari : T.normal;
    ekle(grup[k], up2, g(1), g(3), g(12)); ekle(grup[4 + k + (p1 ? 4 : 0)], up2, g(1), g(3), g(12));
  }
  T.maliyet += maliyet; T.m += m;
}
const yeniTablo = () => ({ tum: yeni(), zon: ZON_AD.map(yeni), fitil: FIT_AD.map(() => KAP_AD.map(yeni)), uyari: Array.from({ length: 12 }, yeni), normal: Array.from({ length: 12 }, yeni), maliyet: 0, m: 0 });
const ozet = (o) => ({ n: o.n, pUp: o.up / o.n, f1: o.s1 / o.n, f3: o.s3 / o.n, f12: o.s12 / o.n, t12: (o.s12 / o.n) / Math.sqrt(Math.max(1e-12, (o.q12 / o.n - (o.s12 / o.n) ** 2) / Math.max(1, o.n - 1))) });
const yz = (x) => (isFinite(x) ? (100 * x).toFixed(1) + '%' : '-');
const fx = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
const satir = (ad, o, top) => { const s = ozet(o); return `   ${ad.padEnd(36)} pay ${yz(s.n / top).padStart(6)} | sonraki mum trend yönünde ${yz(s.pUp).padStart(6)} | getiri 1 / 3 / 12 mum ${fx(s.f1)} / ${fx(s.f3)} / ${fx(s.f12)} ATR (t ${fx(s.t12, 1)})`; };

const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
const TF = [5, 15, 60, 240, 1440], dev = {}, sin = {};
for (const dk of TF) dev[dk] = yeniTablo(); for (const dk of [60, 240, 1440]) sin[dk] = yeniTablo();
for (const S of DOKUZ) {
  const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
  for (const dk of TF) atlas(mumlar(D, dk), G0, G1, dev[dk]);
  for (const dk of [60, 240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 100) atlas(b, A0, G0, sin[dk]); }
  console.error(S, 'bitti');
}
const cikti = {};
for (const [donem, tablo, tfs] of [['GELİŞTİRME 2023-11..2026-10', dev, TF], ['TUTARLILIK 2020-01..2023-10', sin, [60, 240, 1440]]]) {
  console.log(`\n################ ${donem} ################`);
  cikti[donem] = {};
  for (const dk of tfs) {
    const T = tablo[dk], top = T.tum.n, tf = dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm';
    cikti[donem][tf] = { tum: ozet(T.tum), zon: T.zon.map(ozet), fitil: T.fitil.map((r) => r.map(ozet)), uyari: T.uyari.map(ozet), normal: T.normal.map(ozet), maliyetATR: T.maliyet / T.m };
    console.log(`\n=== ${tf} === (${top} mum; ücret ≈ ${(T.maliyet / T.m).toFixed(2)} ATR)`);
    console.log(satir('TÜM MUMLAR (kıyas)', T.tum, top));
    console.log(' 1) B kapanışının A içindeki derinliği (tepe 0, dip 1):');
    T.zon.forEach((o, z) => console.log(satir(ZON_AD[z], o, top)));
    console.log(' 2) B fitili (karşı uç) × B kapanışı:');
    T.fitil.forEach((r, i) => r.forEach((o, j) => { if (o.n > 100) console.log(satir(`${FIT_AD[i]} · ${KAP_AD[j]}`, o, top)); }));
    console.log(' 3) Üç mum — B uyarı verdiyse (A dibinin altında kapandı), C sonrası:');
    const ut = T.uyari.slice(0, 4).reduce((s, o) => s + o.n, 0);
    for (let k = 0; k < 4; k++) { console.log(satir(K_AD[k], T.uyari[k], ut)); console.log(satir(`   + puan: C tepesi > A tepesi`, T.uyari[8 + k], ut)); }
    console.log('    (kıyas) B uyarı VERMEDİYSE C sonrası:');
    const nt = T.normal.slice(0, 4).reduce((s, o) => s + o.n, 0);
    for (let k = 0; k < 4; k++) console.log(satir(K_AD[k], T.normal[k], nt));
  }
}
writeFileSync(join(KOK, 'data', 'results', 'bar-dili-latest.json'), JSON.stringify(cikti, null, 1));
