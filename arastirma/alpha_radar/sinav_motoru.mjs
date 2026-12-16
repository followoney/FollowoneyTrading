// ALPHA RADAR — ortak sınav motoru: satır dosyalarını okur; dönemler, ayrılmış coinler, sinyal (aynı coinde 7 gün soğuma), ölçüler,
// taban ve boş (null) modeller, AUC, dilim isabeti, lojistik hazırlığı. Bütün kurallar AYNI evren, etiket ve soğumayla ölçülür.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CK, T0, OGR_SON, DOG_BAS, DOG_SON, IKI_BAS, IKI_SON, TAZE_BAS } from './ozellik.mjs';
import { ureteç, lojistik } from './ogren.mjs';
export const SOG = 7 * 24; // saat
const th = (t) => (t - T0) / 3600;
export const DONEM = { ogr: [-Infinity, th(OGR_SON)], dog: [th(DOG_BAS), th(DOG_SON)], iki: [th(IKI_BAS), th(IKI_SON)], taze: [th(TAZE_BAS), Infinity], sonra: [th(DOG_BAS), Infinity] };
export function yukle(parca) {
  const J = JSON.parse(readFileSync(join(CK, `satir_${parca}.json`), 'utf8')), b = readFileSync(join(CK, `satir_${parca}.f32`)), K = J.kolon.length, n = J.n, F = new Float32Array(b.buffer, b.byteOffset, n * K), kol = {};
  J.kolon.forEach((ad, q) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = F[i * K + q]; kol[ad] = x; });
  const ayri = new Uint8Array(n); for (let i = 0; i < n; i++) ayri[i] = J.coinler[kol.coin[i]].ayri ? 1 : 0;
  return { parca, n, kol, coinler: J.coinler, ayri };
}
/** maske: dönem adı + ayrılmış mı (0: geliştirme coinleri, 1: ayrılmış, null: hepsi) + ek süzgeç */
export function maske(S, donem, ayri = 0, ek) { const [a, b] = DONEM[donem], m = new Uint8Array(S.n), t = S.kol.t; for (let i = 0; i < S.n; i++) m[i] = t[i] >= a && t[i] <= b && (ayri === null || S.ayri[i] === ayri) && (!ek || ek(i)) ? 1 : 0; return m; }
export const say = (m) => { let s = 0; for (let i = 0; i < m.length; i++) s += m[i]; return s; };
export function taban(S, m) { let n = 0, y = 0, y7 = 0, dd = 0, yk = 0; for (let i = 0; i < S.n; i++) if (m[i]) { n++; y += S.kol.y[i]; y7 += S.kol.y7[i]; dd += S.kol.dd[i]; yk += S.kol.yk[i]; } return { n, y: y / n, y7: y7 / n, dd: dd / n, yk: yk / n }; }
/** sinyaller: maske içinde kosul(i) doğru olan saatler, aynı coinde SOG saat soğumayla (satırlar coin içinde zaman sıralıdır).
 *  Soğuma maskeden bağımsız sayılır (dönem başından hemen önceki sinyal de soğutur). */
export function sinyaller(S, kosul, m) { const O = [], t = S.kol.t, c = S.kol.coin; let oc = -1, son = -Infinity; for (let i = 0; i < S.n; i++) { if (c[i] !== oc) { oc = c[i]; son = -Infinity; } if (!kosul(i) || t[i] - son < SOG) continue; son = t[i]; if (m[i]) O.push(i); } return O; }
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
export const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
/** haftaya öbekli t: aynı haftadaki sinyaller tek gözlem (projedeki haftaT) */
export function haftaT(S, I, alan = 'E') { const G = new Map(); for (const i of I) { const w = Math.floor(S.kol.t[i] / 168), g = G.get(w) || [0, 0]; g[0] += S.kol[alan][i]; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); }
/** sinyal listesinin karnesi; tb = taban(S, maske) */
export function olc(S, I, tb) {
  const k = S.kol, n = I.length; if (!n) return { n: 0 }; const f = (a) => I.reduce((s, i) => s + k[a][i], 0) / n, hafta = new Set(I.map((i) => Math.floor(k.t[i] / 168))).size;
  return { n, coin: new Set(I.map((i) => k.coin[i])).size, hafta, y: f('y'), kat: f('y') / tb.y, y7: f('y7'), yk: f('yk'), dd: f('dd'), E: f('E'), Et: haftaT(S, I), E1: f('E1'), E1t: haftaT(S, I, 'E1'), ates: md(I.filter((i) => k.y[i] === 1).map((i) => k.ates[i])), dus: md(I.map((i) => k.dus[i])), tepe: md(I.map((i) => k.kat[i])), eksik: f('eksik') };
}
export const satirYaz = (ad, o) => (o.n ? `${ad.padEnd(34)} ${String(o.n).padStart(5)} ${String(o.coin).padStart(4)} ${String(o.hafta).padStart(4)}  %${(100 * o.y).toFixed(1).padStart(5)} ${o.kat.toFixed(2).padStart(5)}×  %${(100 * o.y7).toFixed(1).padStart(5)}  %${(100 * o.yk).toFixed(1).padStart(5)}  %${(100 * o.dd).toFixed(0).padStart(3)}  ${(100 * o.E).toFixed(1).padStart(6)}% ${isFinite(o.Et) ? o.Et.toFixed(2).padStart(6) : '     -'}  ${(100 * o.E1).toFixed(1).padStart(6)}%  ${String(o.ates).padStart(5)}  ${(100 * (o.dus - 1)).toFixed(0).padStart(4)}%` : `${ad.padEnd(34)}     0`);
export const BASLIK = 'kural                              sinyal coin hafta  ×2(14g)   kat   ×1,5(7g) kap×2  bıçak   E ort  haftaT  E(+1s)  ateş md  düşüş md';
/** AUC (maske içinde; puanı NaN olan satır atlanır). Mann–Whitney, bağlar ortalama sırayla. */
export function auc(S, puan, m, alan = 'y') { const A = []; for (let i = 0; i < S.n; i++) if (m[i] && isFinite(puan[i])) A.push([puan[i], S.kol[alan][i]]); A.sort((a, b) => a[0] - b[0]); let rp = 0, np = 0, i = 0; while (i < A.length) { let j = i; while (j < A.length && A[j][0] === A[i][0]) j++; const r = (i + j + 1) / 2; for (let q = i; q < j; q++) if (A[q][1] === 1) { rp += r; np++; } i = j; } const nn = A.length - np; return np && nn ? (rp - (np * (np + 1)) / 2) / (np * nn) : NaN; }
/** maske içindeki puanların q yüzdeliği (eşik) */
export function yuzdelik(puan, m, q) { const A = []; for (let i = 0; i < puan.length; i++) if (m[i] && isFinite(puan[i])) A.push(puan[i]); A.sort((a, b) => a - b); return A.length ? A[Math.min(A.length - 1, Math.floor(q * A.length))] : NaN; }
/** satır düzeyinde dilim isabeti: maske içinde puan ≥ eşik olan saatlerin ×2 oranı */
export function dilim(S, puan, m, esik) { let n = 0, y = 0; for (let i = 0; i < S.n; i++) if (m[i] && puan[i] >= esik) { n++; y += S.kol.y[i]; } return { n, y: n ? y / n : NaN }; }

/** BOŞ MODELLER — her biri `tekrar` kez rastgele sinyal kümesi üretir ve ×2 oranlarının dağılımını verir; p = P(boş ≥ gözlenen).
 *  ayniSaat : her sinyal için AYNI saatte evrendeki rastgele başka bir coin (piyasa zamanlamasını sabitler, coin seçimini sınar)
 *  ayniCoin : her sinyal için AYNI coinin maskedeki rastgele bir saati (coin seçimini sabitler, zamanlamayı sınar)
 *  kesit    : aynı dönemde, aynı likidite × oynaklık üçte birliğinden rastgele saat
 *  haftaKar : etiketler aynı hafta içinde karıştırılır (haftalık taban korunur) */
export function bosModeller(S, I, m, tekrar = 300, tohum = 99) {
  const r = ureteç(tohum), k = S.kol, goz = ort(I.map((i) => k.y[i])), saat = new Map(), coin = new Map(), hafta = new Map(), kes = new Map(), L = [], O = [];
  for (let i = 0; i < S.n; i++) if (m[i]) { L.push(k.llik[i]); O.push(k.oyn[i]); }
  const uc = (A) => { const s = A.filter(isFinite).sort((a, b) => a - b); return [s[Math.floor(s.length / 3)], s[Math.floor((2 * s.length) / 3)]]; }, [l1, l2] = uc(L), [o1, o2] = uc(O), kb = (i) => (k.llik[i] < l1 ? 0 : k.llik[i] < l2 ? 1 : 2) * 3 + (k.oyn[i] < o1 ? 0 : k.oyn[i] < o2 ? 1 : 2);
  const ekle = (M, a, i) => { let x = M.get(a); if (!x) M.set(a, (x = [])); x.push(i); };
  for (let i = 0; i < S.n; i++) if (m[i]) { ekle(saat, k.t[i], i); ekle(coin, k.coin[i], i); ekle(hafta, Math.floor(k.t[i] / 168), i); ekle(kes, kb(i), i); }
  const cek = (A) => A[Math.floor(r() * A.length)], sonuc = {};
  for (const [ad, f] of [['ayniSaat', (i) => cek(saat.get(k.t[i]))], ['ayniCoin', (i) => cek(coin.get(k.coin[i]))], ['kesit', (i) => cek(kes.get(kb(i)))], ['haftaKar', (i) => cek(hafta.get(Math.floor(k.t[i] / 168)))]]) {
    const D = []; for (let q = 0; q < tekrar; q++) { let y = 0; for (const i of I) y += k.y[f(i)]; D.push(y / I.length); } D.sort((a, b) => a - b);
    sonuc[ad] = { ort: ort(D), u95: D[Math.floor(0.95 * tekrar)], p: D.filter((x) => x >= goz).length / tekrar };
  }
  return { goz, ...sonuc };
}

/** iz dönüşümü: öğrenme maskesindeki %0,5–%99,5 yüzdeliklerine kırpılır, ortalama / sapma ile ölçeklenir; NaN → 0 (ortalama) */
export function olcekOgren(S, AD, m) { const O = {}; for (const a of AD) { const x = []; for (let i = 0; i < S.n; i++) if (m[i] && isFinite(S.kol[a][i])) x.push(S.kol[a][i]); x.sort((p, q) => p - q); if (x.length < 50) { O[a] = { alt: 0, ust: 0, mu: 0, sd: 1, bos: true }; continue; } const alt = x[Math.floor(0.005 * x.length)], ust = x[Math.floor(0.995 * x.length)]; let mu = 0, v = 0; for (const y of x) mu += Math.min(ust, Math.max(alt, y)); mu /= x.length; for (const y of x) v += (Math.min(ust, Math.max(alt, y)) - mu) ** 2; O[a] = { alt, ust, mu, sd: Math.sqrt(v / x.length) || 1 }; } return O; }
export const donustur = (o, v) => (o.bos || !isFinite(v) ? 0 : (Math.min(o.ust, Math.max(o.alt, v)) - o.mu) / o.sd);
/** L2 lojistik model: öğrenme maskesinde bütün pozitifler + negatiflerin `oran` payı (ağırlık 1/oran). Dönüş: { AD, olcek, w } */
export function modelOgren(S, AD, m, lam = 5, oran = 0.1, tohum = 5, hedef = 'y') {
  const r = ureteç(tohum), olcek = olcekOgren(S, AD, m), X = [], y = [], w = [];
  for (let i = 0; i < S.n; i++) { if (!m[i]) continue; const p = S.kol[hedef][i] === 1; if (!p && r() >= oran) continue; X.push(AD.map((a) => donustur(olcek[a], S.kol[a][i]))); y.push(p ? 1 : 0); w.push(p ? 1 : 1 / oran); }
  return { AD, olcek, w: lojistik(X, y, w, lam), lam, n: X.length, poz: y.filter(Boolean).length };
}
export function modelPuan(S, M) { const p = new Float32Array(S.n), C = M.AD.map((a) => S.kol[a]), O = M.AD.map((a) => M.olcek[a]); for (let i = 0; i < S.n; i++) { let s = M.w[0]; for (let q = 0; q < C.length; q++) s += M.w[q + 1] * donustur(O[q], C[q][i]); p[i] = s; } return p; }
/** Benjamini–Hochberg: p dizisi → q eşiğinde reddedilenlerin dizinleri */
export function bh(p, q = 0.1) { const s = p.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); let k = -1; s.forEach(([v], j) => { if (v <= ((j + 1) / s.length) * q) k = j; }); return s.slice(0, k + 1).map((x) => x[1]); }
