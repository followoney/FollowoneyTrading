// BAR YAPISI OTT — ön kayıt: docs/ON_KAYIT_OTT.md. OTT (Anıl Özekşi) yumuşatmasının bar düzeyindeki HH/HL – LH/LL yapısına uygulanması.
// T1 OTT orijinal · T2 Bar Yapısı OTT · T3 Bar Yapısı OTT bant×2 · T4 ham bar yapısı (yumuşatmasız).
// Kullanım: node --max-old-space-size=4096 replay/ott_yapi.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
export const yuzde = (dk) => 1.4 * Math.sqrt(dk / 1440);

/** OTT; kaynak 'kapanis' (orijinal CMO) ya da 'yapi' (bar yapısı CMO). Dönüş: {poz: Int8Array (+1/−1), VAR, OTT} */
export function ott(b, { kaynak = 'kapanis', uzunluk = 2, yuzdeP = 1.4 } = {}) {
  const n = b.length, a = 2 / (uzunluk + 1), p = yuzdeP / 100;
  const yu = new Float64Array(n), as = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    if (kaynak === 'kapanis') { const d = b[i].c - b[i - 1].c; if (d > 0) yu[i] = d; else as[i] = -d; }
    else { const dh = b[i].h - b[i - 1].h, dl = b[i].l - b[i - 1].l; if (dh > 0 && dl > 0) yu[i] = dh + dl; else if (dh < 0 && dl < 0) as[i] = -(dh + dl); }
  }
  const VAR = new Float64Array(n), OTT = new Float64Array(n), poz = new Int8Array(n);
  let U = 0, D = 0, v = b[0].c, ls = NaN, ss = NaN, dir = 1;
  for (let i = 0; i < n; i++) {
    U += yu[i]; D += as[i]; if (i >= 9) { U -= yu[i - 9]; D -= as[i - 9]; }
    const cmo = U + D > 0 ? (U - D) / (U + D) : 0, k = a * Math.abs(cmo);
    v = i === 0 ? b[0].c : k * b[i].c + (1 - k) * v; VAR[i] = v;
    const fark = v * p, lsOnce = isNaN(ls) ? v - fark : ls, ssOnce = isNaN(ss) ? v + fark : ss;
    ls = v > lsOnce ? Math.max(v - fark, lsOnce) : v - fark;
    ss = v < ssOnce ? Math.min(v + fark, ssOnce) : v + fark;
    dir = dir === -1 && v > ssOnce ? 1 : dir === 1 && v < lsOnce ? -1 : dir;
    const MT = dir === 1 ? ls : ss;
    OTT[i] = v > MT ? (MT * (200 + yuzdeP)) / 200 : (MT * (200 - yuzdeP)) / 200;
    poz[i] = i < 10 ? 0 : v > OTT[i] ? 1 : -1;
  }
  return { poz, VAR, OTT };
}
/** ham bar yapısı: HH+HL → +1, LH+LL → −1, yatay (iç/dış/karışık) → değişmez */
export function hamYapi(b) {
  const st = new Int8Array(b.length); let s = 0;
  for (let i = 1; i < b.length; i++) {
    const dh = b[i].h - b[i - 1].h, dl = b[i].l - b[i - 1].l;
    if (dh > 0 && dl > 0) s = 1; else if (dh < 0 && dl < 0) s = -1;
    st[i] = s;
  }
  return st;
}
export const TUREV = [
  ['T1 OTT orijinal', (b, dk) => ott(b, { kaynak: 'kapanis', yuzdeP: yuzde(dk) }).poz],
  ['T2 Bar Yapısı OTT', (b, dk) => ott(b, { kaynak: 'yapi', yuzdeP: yuzde(dk) }).poz],
  ['T3 Bar Yapısı OTT bant×2', (b, dk) => ott(b, { kaynak: 'yapi', yuzdeP: 2 * yuzde(dk) }).poz],
  ['T4 Ham bar yapısı', (b) => hamYapi(b)]
];

// ---- yalın biriktirici: coin başına getirileri hemen ortak zaman ızgarasına katlar (bellek dostu) ----
const STR = ['her', 'longNakit', 'ort20', 'altut'];
const ADLAR = { her: 'kural (her zaman içeride)', longNakit: 'kural (long/nakit)', ort20: 'kıyas: 20 mum ortalaması', altut: 'al-tut' };
export function yeniBirikim(dk, bas, son) { const n = Math.ceil((son - bas) / (dk * 60)) + 1, o = { n, dk, bas, top: {}, say: {}, coin: {}, sur: [[], [], [], []], donusYil: [], uz: [], mal: [] }; for (const k of STR) { o.top[k] = new Float64Array(n); o.say[k] = new Uint8Array(n); o.coin[k] = []; } return o; }
function olcuDizi(v, dk) {
  if (v.length < 30) return null;
  const yilBar = (365 * 1440) / dk; let top = 0, s = 0, s2 = 0, eq = 0, tepe = 0, dd = 0;
  for (const x of v) { const lg = Math.log1p(Math.max(-0.99, x)); top += lg; s += x; s2 += x * x; eq += lg; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  const m = s / v.length, sd = Math.sqrt(Math.max(0, s2 / v.length - m * m));
  return { yillik: Math.exp(top / (v.length / yilBar)) - 1, sharpe: (m / (sd || 1)) * Math.sqrt(yilBar), dd: 1 - Math.exp(-dd), top };
}
export function katla(acc, r) {
  for (const k of STR) {
    const v = [];
    for (const [t, x] of r.pnl[k]) { const j = Math.round((t - acc.bas) / (acc.dk * 60)); if (j >= 0 && j < acc.n) { acc.top[k][j] += x; acc.say[k][j]++; } v.push([t, x]); }
    v.sort((a, b) => a[0] - b[0]); const o = olcuDizi(v.map((x) => x[1]), acc.dk); acc.coin[k].push(o ? o.top : NaN);
  }
  r.surukle.forEach((a, k) => { for (const x of a) acc.sur[k].push(x); });
  acc.donusYil.push(r.donus / r.yil); if (r.uzunluk.length) acc.uz.push(r.uzunluk.reduce((s, x) => s + x, 0) / r.uzunluk.length); acc.mal.push(r.maliyet);
}
const ortS = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const tS = (a) => { const n = a.length; if (n < 3) return NaN; const m = ortS(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const fS = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const yzS = (x) => (isFinite(x) ? (x >= 0 ? '+' : '') + (100 * x).toFixed(0) + '%' : '-');
const tfAd2 = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');
export function raporla(acc, karar) {
  console.log(` ${tfAd2(acc.dk)}: coin başına yılda ${ortS(acc.donusYil).toFixed(0)} dönüş, ortalama trend ${ortS(acc.uz).toFixed(1)} mum | dönüş sonrası sürüklenme (ATR) ` + [1, 3, 12, 48].map((h, k) => `h${h} ${fS(ortS(acc.sur[k]))}`).join(' ') + ` (t h12 ${fS(tS(acc.sur[2]), 1)}) | ücret ${ortS(acc.mal).toFixed(2)} ATR`);
  const out = {};
  for (const k of STR) {
    const v = []; for (let j = 0; j < acc.n; j++) if (acc.say[k][j]) v.push(acc.top[k][j] / acc.say[k][j]);
    const p = olcuDizi(v, acc.dk), arti = acc.coin[k].filter((x) => x > 0).length; out[k] = { ...p, arti };
    if (p) console.log(`     ${ADLAR[k].padEnd(26)} yıllık ${yzS(p.yillik).padStart(6)} · Sharpe ${fS(p.sharpe)} · düşüş %${(100 * p.dd).toFixed(0)} · artı coin ${arti}/${acc.coin[k].length}`);
  }
  if (karar) { const tut = out.her.sharpe > 0.5 && out.her.sharpe > out.ort20.sharpe && out.her.arti >= 5; console.log(`     KARAR: ${tut ? 'TUTTU' : 'tutmadı'}`); out.karar = tut; }
  return out;
}

if (process.argv[1] && process.argv[1].endsWith('ott_yapi.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [5, 15, 60, 240, 1440], sonuc = { gelistirme: {}, sinav: {} }, dev = {}, sin = {};
  for (const [ad] of TUREV) { dev[ad] = {}; sin[ad] = {}; for (const dk of TF) dev[ad][dk] = yeniBirikim(dk, G0, G1); for (const dk of [60, 240, 1440]) sin[ad][dk] = yeniBirikim(dk, A0, G0); }
  for (const S of DOKUZ) {
    const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
    for (const dk of TF) { const b = mumlar(D, dk); for (const [ad, fn] of TUREV) katla(dev[ad][dk], incele(b, G0, G1, fn(b, dk))); }
    for (const dk of [60, 240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 100) for (const [ad, fn] of TUREV) katla(sin[ad][dk], incele(b, A0, G0, fn(b, dk))); }
    console.error(S, 'bitti');
  }
  for (const [ad] of TUREV) {
    console.log(`\n######## ${ad} ########\n=== GELİŞTİRME 2023-11..2026-10 ===`);
    sonuc.gelistirme[ad] = {}; for (const dk of TF) sonuc.gelistirme[ad][dk] = raporla(dev[ad][dk], false);
    console.log('=== KESİN SINAV 2020-01..2023-10 ===');
    sonuc.sinav[ad] = {}; for (const dk of [60, 240, 1440]) sonuc.sinav[ad][dk] = raporla(sin[ad][dk], true);
  }
  writeFileSync(join(KOK, 'data', 'results', 'ott-yapi-latest.json'), JSON.stringify(sonuc, null, 1));
}
