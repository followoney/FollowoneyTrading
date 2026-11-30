// KULLANICININ "BAR YAPISI" TREND KURALI — ön kayıt: docs/ON_KAYIT_BARTREND.md
//   Yükseliş: kapanış ≥ önceki mumun dibi → sürer. Kapanış < önceki dip → uyarı (R = son 3 mumun en yüksek tepesi, L = uyarı mumunun dibi);
//   kapanış > R → iptal; önce kapanış < L → düşüşe dönüş. Düşüş: aynası.
// Ölçüm: dönüş sonrası sürüklenme (ATR), kuralla sürekli pozisyon (her zaman içeride / long-nakit), kıyas 20 mum ortalaması ve al-tut.
// Geliştirme 2023-11..2026-10 (5m, 15m, 1H, 4H, 1D); kesin sınav 2020-01..2023-10 (1H, 4H, 1D; data/history/arsiv).
// Kullanım: node --max-old-space-size=4096 replay/bar_trend.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
export const dizin = (S) => (S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S));
const MAL = 6e-4, H = [1, 3, 12, 48];
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

export function barTrend(b) {
  const n = b.length, st = new Int8Array(n); let s = 0, W = null;
  for (let i = 3; i < n; i++) {
    const x = b[i], p = b[i - 1];
    const hi3 = Math.max(b[i - 3].h, b[i - 2].h, b[i - 1].h), lo3 = Math.min(b[i - 3].l, b[i - 2].l, b[i - 1].l);
    if (s === 0) { if (x.c > hi3) s = 1; else if (x.c < lo3) s = -1; }
    else if (s === 1) {
      if (W) { if (x.c > W.R) W = null; else if (x.c < W.L) { s = -1; W = null; } }
      else if (x.c < p.l) W = { R: hi3, L: x.l };
    } else {
      if (W) { if (x.c < W.S) W = null; else if (x.c > W.U) { s = 1; W = null; } }
      else if (x.c > p.h) W = { S: lo3, U: x.h };
    }
    st[i] = s;
  }
  return st;
}
function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }

/** bir sembol + zaman dilimi: bar başına getiri dizileri ve dönüş sonrası sürüklenme */
export function incele(b, bas, son, st0) {
  const st = st0 || barTrend(b), A = atrDizi(b), n = b.length;
  const sma = new Float64Array(n); { let s = 0; for (let i = 0; i < n; i++) { s += b[i].c; if (i >= 20) s -= b[i - 20].c; sma[i] = i >= 19 ? s / 20 : NaN; } }
  const poz = { her: (i) => st[i], longNakit: (i) => Math.max(0, st[i]), ort20: (i) => (isNaN(sma[i]) ? 0 : b[i].c > sma[i] ? 1 : -1), altut: () => 1 };
  const pnl = {}; for (const k in poz) pnl[k] = new Map();
  const surukle = H.map(() => []); let donus = 0, uzunluk = [], basI = -1;
  for (let i = 2; i < n; i++) {
    const t = b[i].t; if (t < bas || t >= son) continue;
    const r = b[i].c / b[i - 1].c - 1;
    for (const k in poz) { const p1 = poz[k](i - 1), p2 = poz[k](i - 2); pnl[k].set(t, p1 * r - MAL * Math.abs(p1 - p2)); }
    if (st[i] !== st[i - 1] && st[i - 1] !== 0) {
      donus++; if (basI >= 0) uzunluk.push(i - basI); basI = i;
      H.forEach((h, k) => { if (i + h < n && A[i] > 0) surukle[k].push((st[i] * (b[i + h].c - b[i].c)) / A[i]); });
    }
  }
  let maliyet = 0, m = 0; for (let i = 0; i < n; i++) if (b[i].t >= bas && b[i].t < son && A[i] > 0) { maliyet += (12e-4 * b[i].c) / A[i]; m++; }
  return { pnl, surukle, donus, uzunluk, maliyet: maliyet / Math.max(1, m), yil: (Math.min(son, b[n - 1].t) - Math.max(bas, b[0].t)) / 86400 / 365 };
}
function olcu(seri, dk) {
  const v = [...seri].sort((a, b) => a[0] - b[0]).map((x) => x[1]); if (v.length < 30) return null;
  const lg = v.map((x) => Math.log1p(Math.max(-0.99, x))), top = lg.reduce((s, x) => s + x, 0), yilBar = (365 * 1440) / dk;
  const ort = v.reduce((s, x) => s + x, 0) / v.length, sd = Math.sqrt(v.reduce((s, x) => s + (x - ort) ** 2, 0) / (v.length - 1));
  let eq = 0, tepe = 0, dd = 0; for (const x of lg) { eq += x; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  return { yillik: Math.exp(top / (v.length / yilBar)) - 1, sharpe: (ort / (sd || 1)) * Math.sqrt(yilBar), dd: 1 - Math.exp(-dd), top };
}
function portfoy(haritalar) { // eşit ağırlık: aynı zamandaki getirilerin ortalaması
  const top = new Map(); for (const M of haritalar) for (const [t, x] of M) { const e = top.get(t) || [0, 0]; e[0] += x; e[1]++; top.set(t, e); }
  return new Map([...top].map(([t, [s, c]]) => [t, s / c]));
}
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a), sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)); return m / (sd / Math.sqrt(n)); };
const f = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const yz = (x) => (isFinite(x) ? (x >= 0 ? '+' : '') + (100 * x).toFixed(0) + '%' : '-');

export function rapor(baslik, sonuclar, dk, karar) {
  const L = Object.values(sonuclar);
  const sur = H.map((_, k) => L.flatMap((r) => r.surukle[k]));
  const donusYil = ort(L.map((r) => r.donus / r.yil)), uz = ort(L.flatMap((r) => r.uzunluk));
  console.log(`${baslik} ${tfAd(dk)}: coin başına yılda ${donusYil.toFixed(0)} dönüş, ortalama trend ${uz.toFixed(1)} mum | dönüş sonrası sürüklenme (ATR) ` + H.map((h, k) => `h${h} ${f(ort(sur[k]))}`).join(' ') + ` (t h12 ${f(tst(sur[2]), 1)}) | ücret ${ort(L.map((r) => r.maliyet)).toFixed(2)} ATR`);
  const out = {};
  for (const k of ['her', 'longNakit', 'ort20', 'altut']) {
    const p = olcu(portfoy(L.map((r) => r.pnl[k])), dk), arti = L.filter((r) => { const o = olcu(r.pnl[k], dk); return o && o.top > 0; }).length;
    out[k] = { ...p, arti };
    const ad = { her: 'kural (her zaman içeride)', longNakit: 'kural (long/nakit)', ort20: 'kıyas: 20 mum ortalaması', altut: 'al-tut' }[k];
    if (p) console.log(`     ${ad.padEnd(26)} yıllık ${yz(p.yillik).padStart(6)} · Sharpe ${f(p.sharpe)} · düşüş %${(100 * p.dd).toFixed(0)} · artı coin ${arti}/${L.length}`);
  }
  if (karar) { const tut = out.her.sharpe > 0.5 && out.her.sharpe > out.ort20.sharpe && out.her.arti >= 5; console.log(`     KARAR: ${tut ? 'TUTTU' : 'tutmadı'}`); out.karar = tut; }
  return out;
}

export function arsivBar(S, dk) {
  const tur = dk >= 1440 ? 'spot_1d' : 'um_1h', yol = join(KOK, 'data', 'history', 'arsiv', tur, S + '.csv');
  if (!existsSync(yol)) return null;
  const g = new Map(), adim = dk * 60;
  for (const l of readFileSync(yol, 'utf8').split('\n').slice(1)) {
    if (!l) continue; const [t, o, h, lo, c] = l.split(',').map(Number); const k = t - (t % adim);
    const x = g.get(k); if (!x) g.set(k, { t: k, o, h, l: lo, c, n: 1, son: t }); else { x.h = Math.max(x.h, h); x.l = Math.min(x.l, lo); if (t > x.son) { x.son = t; x.c = c; } x.n++; }
  }
  const gerek = dk >= 1440 ? 1 : dk / 60;
  return [...g.values()].filter((x) => x.n === gerek).sort((a, b) => a.t - b.t);
}

if (process.argv[1] && process.argv[1].endsWith('bar_trend.mjs')) {
  const sonuc = { gelistirme: {}, sinav: {} };
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const dev = {}; let kontrol = null;
  for (const S of DOKUZ) {
    const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
    for (const dk of [5, 15, 60, 240, 1440]) {
      const b = mumlar(D, dk); (dev[dk] = dev[dk] || {})[S] = incele(b, G0, G1);
      if (S === 'BTCUSDT' && dk === 60) kontrol = { bars: b.slice(-500).map((x) => [x.t, x.o, x.h, x.l, x.c]), st: Array.from(barTrend(b).slice(-500)) };
    }
  }
  writeFileSync(join(KOK, 'data', 'results', 'bar-trend-kontrol.json'), JSON.stringify(kontrol));
  console.log('=== GELİŞTİRME 2023-11..2026-10 ===');
  for (const dk of [5, 15, 60, 240, 1440]) sonuc.gelistirme[dk] = rapor('', dev[dk], dk, false);
  console.log('\n=== KESİN SINAV 2020-01..2023-10 (hiç bakılmadı) ===');
  for (const dk of [60, 240, 1440]) {
    const s = {}; for (const S of DOKUZ) { const b = arsivBar(S, dk); if (b && b.length > 100) s[S] = incele(b, A0, G0); }
    sonuc.sinav[dk] = rapor('', s, dk, true);
  }
  writeFileSync(join(KOK, 'data', 'results', 'bar-trend-latest.json'), JSON.stringify(sonuc, null, 1));
}
