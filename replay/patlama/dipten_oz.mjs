// DİPTEN PATLAMA — ortak hesap: evren (dipte bekleyen saatler), 34 iz (yalnız geçmiş), etiketler (yalnız gelecek), puan.
// Keşif (dipten.mjs), puan (dipten_puan.mjs), sınav (dipten_sinav.mjs) ve ileri kayıt aynı kodu kullanır.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, ALAN, fonDizi } from './ortak.mjs';

export const GUN = 86400;
export const OZ = ['lv1g', 'lv3g', 'lv7g', 'ln3g', 'lsz3g', 'buy72', 'buy7g', 'dar7g', 'sik', 'tabanSaat', 'yukDip', 'tepe90', 'dip30', 'r24', 'r72', 'r7g', 'r30', 'oyn', 'fon', 'fon7g', 'fonMin7g', 'alpha', 'meme', 'lyas', 'llik', 'oncekiPompa', 'sonPompaGun', 'sektorIsi', 'alphaIsi', 'piyasaIsi', 'piyasaDip', 'btc72', 'btcTepe30', 'hacimEgim'];
export const okuHam = (s) => { const f = join(KOK, `${s}_1h.bin`); if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); if (n < 24 * 20) return null; const F = new Float64Array(b.buffer, b.byteOffset, n * ALAN), D = { say: n }; ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a'].forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * ALAN + q]; D[k] = x; }); return D; };
export function uc(x, w, buyuk, ileri) { const n = x.length, r = new Float64Array(n).fill(NaN), q = new Int32Array(n); let a = 0, b = 0; if (!ileri) { for (let i = 0; i < n; i++) { while (b > a && (buyuk ? x[q[b - 1]] <= x[i] : x[q[b - 1]] >= x[i])) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = x[q[a]]; } return r; } for (let i = n - 1; i >= 0; i--) { const j = i + 1; if (j < n) { while (b > a && (buyuk ? x[q[b - 1]] <= x[j] : x[q[b - 1]] >= x[j])) b--; q[b++] = j; } while (b > a && q[a] > i + w) a++; if (i + w < n && b > a) r[i] = x[q[a]]; } return r; }
function argMin(x, w) { const n = x.length, r = new Int32Array(n), q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { while (b > a && x[q[b - 1]] >= x[i]) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = q[a]; } return r; }
const kum = (x) => { const r = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) r[i + 1] = r[i] + x[i]; return r; };
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const SEKTOR = (m) => m.etiket.filter((e) => e !== 'Crypto' && e !== 'Alpha');

/** piyasa bağlamı: pompa başlangıçları (fiyat 14 günlük dibinin ilk kez 2 katı), saat başı "dipte" kontrat payı, BTC durumu */
export function diptenBaglam(L) {
  const POMPA = [], DIPTE = new Map(), KONT = new Map(), BTC = okuHam('BTCUSDT');
  for (const m of L) {
    const D = okuHam(m.s); if (!D) continue; const { c, l } = D, N = D.say, d14 = uc(l, 336, false), d30 = uc(l, 720, false); let ici = false;
    for (let i = 336; i < N; i++) {
      const p = c[i] >= 2 * d14[i]; if (p && !ici) POMPA.push({ s: m.s, t: D.t[i], sek: SEKTOR(m), alpha: m.etiket.includes('Alpha') }); ici = p ? true : c[i] < 1.5 * d14[i] ? false : ici;
      if (i >= 720) { const k = D.t[i]; KONT.set(k, (KONT.get(k) || 0) + 1); if (c[i] <= 1.05 * d30[i]) DIPTE.set(k, (DIPTE.get(k) || 0) + 1); }
    }
  }
  POMPA.sort((a, b) => a.t - b.t);
  const btcT = new Map(); if (BTC) { const yk = uc(BTC.h, 720, true); for (let i = 72; i < BTC.say; i++) btcT.set(BTC.t[i], [BTC.c[i] / BTC.c[i - 72] - 1, BTC.c[i] / yk[i]]); }
  const pompaSay = (t, w, f) => { let a = 0, b = POMPA.length - 1; while (a <= b) { const q = (a + b) >> 1; if (POMPA[q].t <= t) a = q + 1; else b = q - 1; } let n = 0; for (let k = b; k >= 0 && POMPA[k].t > t - w; k--) if (f(POMPA[k])) n++; return n; };
  return { POMPA, DIPTE, KONT, btcT, pompaSay };
}

/** bir kontratın evren saatleri. cb(i, x, e): x = izler (OZ adlarıyla), e = etiketler { y (14g ×2), y7 (7g ×1,5), dus, kat } (gelecek yetmezse NaN).
 *  secim(t) → false ise o saat atlanır (hesap yapılmaz). */
export function diptenSatirlar(m, D, B, cb, secim) {
  const { t, h, l, c, v, n, a } = D, N = D.say;
  const FN = fonDizi(m.s, t, N), Kv = kum(v), Kn = kum(n), Ka = kum(a), sv = (i, w) => Kv[i + 1] - Kv[i + 1 - w], sn = (i, w) => Kn[i + 1] - Kn[i + 1 - w], sa = (i, w) => Ka[i + 1] - Ka[i + 1 - w];
  const d30 = uc(l, 720, false), y90 = uc(h, 2160, true), y7 = uc(h, 168, true), d7 = uc(l, 168, false), y30 = uc(h, 720, true), am = argMin(l, 720), d72 = uc(l, 72, false), d240 = uc(l, 240, false);
  const i14 = uc(h, 336, true, true), i7 = uc(h, 168, true, true), dI14 = uc(l, 336, false, true);
  const lr = new Float64Array(N); for (let i = 1; i < N; i++) lr[i] = Math.log(c[i] / c[i - 1]); const K2 = kum(lr.map((x) => x * x));
  const g0 = Math.floor(t[0] / GUN), GV = [], GN = []; for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / GUN) - g0; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + n[i]; }
  const mV = [], mN = [], egim = []; for (let g = 30; g < GV.length; g++) { const pv = [], pn = []; for (let k = g - 30; k < g; k++) { pv.push(GV[k] || 0); pn.push(GN[k] || 0); } mV[g] = medyan(pv); mN[g] = medyan(pn); let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = 0; k < 14; k++) { const y = Math.log(1 + (GV[g - 14 + k] || 0)); sx += k; sy += y; sxy += k * y; sxx += k * k; } egim[g] = (14 * sxy - sx * sy) / (14 * sxx - sx * sx); }
  const sektor = SEKTOR(m), alpha = m.etiket.includes('Alpha') ? 1 : 0, kendi = B.POMPA.filter((p) => p.s === m.s).map((p) => p.t);
  for (let i = 720; i < N; i++) {
    const yas = (t[i] - m.bas) / GUN, g = Math.floor(t[i] / GUN) - g0, dV = mV[g] / 24, dN = mN[g] / 24;
    if (yas < 14 || !(dV > 0) || !(dN > 0) || !(c[i] <= 1.25 * d30[i]) || !(c[i] / c[i - 72] - 1 <= 0.15)) continue;
    if (secim && !secim(t[i], i)) continue;
    let oc = 0; while (oc < kendi.length && kendi[oc] < t[i]) oc++; const bt = B.btcT.get(t[i]) || [0, 1];
    const x = {
      lv1g: Math.log(sv(i, 24) / 24 / dV), lv3g: Math.log(sv(i, 72) / 72 / dV), lv7g: Math.log(sv(i, 168) / 168 / dV), ln3g: Math.log(sn(i, 72) / 72 / dN),
      lsz3g: Math.log((sv(i, 72) / Math.max(1, sn(i, 72))) / (mV[g] / mN[g])), buy72: sa(i, 72) / sv(i, 72), buy7g: sa(i, 168) / sv(i, 168),
      dar7g: (y7[i] - d7[i]) / c[i], sik: (y7[i] - d7[i]) / Math.max(1e-12, y30[i] - d30[i]), tabanSaat: i - am[i], yukDip: d72[i] / d240[i] - 1,
      tepe90: c[i] / y90[i], dip30: c[i] / d30[i], r24: c[i] / c[i - 24] - 1, r72: c[i] / c[i - 72] - 1, r7g: c[i] / c[i - 168] - 1, r30: c[i] / c[i - 720] - 1,
      oyn: Math.sqrt((K2[i + 1] - K2[i - 71]) / 72) / Math.sqrt((K2[i + 1] - K2[i - 719]) / 720),
      fon: FN ? FN.son[i] : NaN, fon7g: FN ? FN.o7[i] : NaN, fonMin7g: FN ? FN.min7[i] : NaN,
      alpha, meme: m.etiket.includes('Meme') ? 1 : 0, lyas: Math.log(1 + yas), llik: Math.log(Math.max(1, mV[g])),
      oncekiPompa: oc, sonPompaGun: oc ? Math.min(365, (t[i] - kendi[oc - 1]) / GUN) : 365,
      sektorIsi: sektor.length ? Math.max(...sektor.map((s) => B.pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s && p.sek.includes(s)))) : 0,
      alphaIsi: B.pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s && p.alpha), piyasaIsi: B.pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s),
      piyasaDip: (B.DIPTE.get(t[i]) || 0) / Math.max(1, B.KONT.get(t[i]) || 1), btc72: bt[0], btcTepe30: bt[1], hacimEgim: egim[g],
      // tetik için (modelde yok): son 3 saatin hacim katı ve getirisi, 30 günlük dibe uzaklık
      vk3: sv(i, 3) / (3 * dV), r3: c[i] / c[i - 3] - 1, buy3: sa(i, 3) / Math.max(1e-9, sv(i, 3)),
    };
    const tamam = isFinite(i14[i]);
    cb(i, x, { y: tamam ? (i14[i] >= 2 * c[i] ? 1 : 0) : NaN, y7: isFinite(i7[i]) ? (i7[i] >= 1.5 * c[i] ? 1 : 0) : NaN, dus: dI14[i] / c[i], kat: i14[i] / c[i] });
  }
}

// izlerin dönüşümü (aşırı uçlar kırpılır, sayılar log) ve puan
const k = (a, b) => (x) => (isFinite(x) ? Math.min(b, Math.max(a, x)) : 0), lg = (x) => Math.log(Math.max(1e-6, x)), lp = (x) => Math.log1p(Math.max(0, x || 0));
export const DON = {
  lv1g: k(-3, 4), lv3g: k(-3, 4), lv7g: k(-3, 4), ln3g: k(-3, 4), lsz3g: k(-2, 2), buy72: k(0.3, 0.7), buy7g: k(0.35, 0.65), dar7g: (x) => k(-4, 1)(lg(x)), sik: k(0, 1.5),
  tabanSaat: lp, yukDip: k(-0.3, 0.5), tepe90: k(0, 1), dip30: k(1, 1.3), r24: k(-0.4, 0.4), r72: k(-0.5, 0.2), r7g: k(-0.7, 0.5), r30: k(-0.9, 1), oyn: (x) => k(-2, 2)(lg(x)),
  fon: (x) => k(-30, 30)(1e4 * x), fon7g: (x) => k(-30, 30)(1e4 * x), fonMin7g: (x) => k(-100, 30)(1e4 * x), alpha: k(0, 1), meme: k(0, 1), lyas: k(0, 9), llik: k(8, 24),
  oncekiPompa: lp, sonPompaGun: (x) => k(0, 1)(x / 365), sektorIsi: lp, alphaIsi: lp, piyasaIsi: lp, piyasaDip: k(0, 1), btc72: k(-0.2, 0.2), btcTepe30: k(0.5, 1), hacimEgim: k(-0.3, 0.3),
};
/** dondurulmuş model ile puan: M = { AD, mu, sd, w } */
export function diptenPuan(M, x) { let s = M.w[0]; for (let q = 0; q < M.AD.length; q++) s += M.w[q + 1] * ((DON[M.AD[q]](x[M.AD[q]]) - M.mu[q]) / M.sd[q]); return s; }
/** dipten işlem (E): kapanıştan giriş, +%100 hedef / −%30 stop / 14 gün; aynı mumda ikisi → stop; maliyet %0,3 */
export function islemE(D, i) {
  const g = D.c[i], hed = 2 * g, stp = 0.7 * g;
  for (let q = i + 1; q <= i + 336 && q < D.say; q++) { if (D.l[q] <= stp) return Math.min(D.o[q], stp) / g - 1 - 0.003; if (D.h[q] >= hed) return 1 - 0.003; }
  return D.c[Math.min(i + 336, D.say - 1)] / g - 1 - 0.003;
}
