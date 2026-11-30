// DİPTEN PATLAMA KEŞFİ — yalnız GELİŞTİRME dönemi (≤ 2026-05-25). Soru: coin DİPTE ve henüz kıpırdamamışken, sonraki 14 günde
// ikiye katlanacak olanı olmayandan ayıran iz var mı? Bütün izler YALNIZ geçmiş veriyle (saatin kapanışında bilinenler) hesaplanır.
// Evren (dipte bekleyen): kontrat ≥ 14 günlük, fiyat 30 günlük dibin en çok %25 üstünde, son 72 saatte en çok +%15.
// Etiket: 14 gün içinde en yüksek ≥ 2 × kapanış (y14). Ayrıca 7 günde ×1,5 (y7).
// Hikâye bulaşması: aynı Binance sektöründe (Alpha ve genel 'Crypto' hariç), Alpha'da ve bütün piyasada son 7 günde POMPALANAN
// (fiyatı 14 günlük dibinin 2 katına ilk kez çıkan) kontrat sayısı — tamamen geçmişten bilinir.
// Çıktı: veri/patlama/dipten.txt (ondalık dilim kaldıraçları) ve dipten_ornek.json (model için örnek).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, ALAN, liste, fonDizi, GELISTIRME_SON } from '../../tarama/ortak.mjs';

const H = 3600, GUN = 86400, ORNEK = 0.05;
const okuHam = (s) => { const f = join(KOK, `${s}_1h.bin`); if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); if (n < 24 * 20) return null; const F = new Float64Array(b.buffer, b.byteOffset, n * ALAN), D = { say: n }; ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a'].forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * ALAN + q]; D[k] = x; }); return D; };
function uc(x, w, buyuk, ileri) { const n = x.length, r = new Float64Array(n).fill(NaN), q = new Int32Array(n); let a = 0, b = 0; if (!ileri) { for (let i = 0; i < n; i++) { while (b > a && (buyuk ? x[q[b - 1]] <= x[i] : x[q[b - 1]] >= x[i])) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = x[q[a]]; } return r; } for (let i = n - 1; i >= 0; i--) { const j = i + 1; if (j < n) { while (b > a && (buyuk ? x[q[b - 1]] <= x[j] : x[q[b - 1]] >= x[j])) b--; q[b++] = j; } while (b > a && q[a] > i + w) a++; if (i + w < n && b > a) r[i] = x[q[a]]; } return r; }
function argMin(x, w) { const n = x.length, r = new Int32Array(n), q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { while (b > a && x[q[b - 1]] >= x[i]) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = q[a]; } return r; }
const kum = (x) => { const r = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) r[i + 1] = r[i] + x[i]; return r; };
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const SEKTOR = (m) => m.etiket.filter((e) => e !== 'Crypto' && e !== 'Alpha');

// 1. GEÇİŞ: her kontratın pompa başlangıçları (fiyat 14 günlük dibinin ilk kez 2 katı) ve "dipte" saatleri (piyasa çapında dip payı)
const L = liste(), POMPA = [], DIPTE = new Map(), KONT = new Map(), BTC = okuHam('BTCUSDT');
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const { c, l } = D, N = D.say, d14 = uc(l, 336, false), d30 = uc(l, 720, false); let ici = false;
  for (let i = 336; i < N; i++) {
    const p = c[i] >= 2 * d14[i]; if (p && !ici) POMPA.push({ s: m.s, t: D.t[i], sek: SEKTOR(m), alpha: m.etiket.includes('Alpha') }); ici = p ? true : c[i] < 1.5 * d14[i] ? false : ici;
    if (i >= 720) { const k = D.t[i], g = KONT.get(k) || 0; KONT.set(k, g + 1); if (c[i] <= 1.05 * d30[i]) DIPTE.set(k, (DIPTE.get(k) || 0) + 1); }
  }
}
POMPA.sort((a, b) => a.t - b.t);
const pompaSay = (t, w, f) => { let a = 0, b = POMPA.length - 1; while (a <= b) { const q = (a + b) >> 1; if (POMPA[q].t <= t) a = q + 1; else b = q - 1; } let n = 0; for (let k = b; k >= 0 && POMPA[k].t > t - w; k--) if (f(POMPA[k])) n++; return n; };
const hash = (s, t) => { let x = (t / 3600) * 2654435761 ^ (s.length * 97); for (let k = 0; k < s.length; k++) x = Math.imul(x ^ s.charCodeAt(k), 16777619); return ((x >>> 0) % 10000) / 10000; };
console.log('pompa başlangıcı', POMPA.length);
const btcT = new Map(); if (BTC) { const yk = uc(BTC.h, 720, true); for (let i = 72; i < BTC.say; i++) btcT.set(BTC.t[i], [BTC.c[i] / BTC.c[i - 72] - 1, BTC.c[i] / yk[i]]); }

// 2. GEÇİŞ: evrendeki saatler, izler ve etiketler
const OZ = ['lv1g', 'lv3g', 'lv7g', 'ln3g', 'lsz3g', 'buy72', 'buy7g', 'dar7g', 'sik', 'tabanSaat', 'yukDip', 'tepe90', 'dip30', 'r24', 'r72', 'r7g', 'r30', 'oyn', 'fon', 'fon7g', 'fonMin7g', 'alpha', 'meme', 'lyas', 'llik', 'oncekiPompa', 'sonPompaGun', 'sektorIsi', 'alphaIsi', 'piyasaIsi', 'piyasaDip', 'btc72', 'btcTepe30', 'hacimEgim'];
const ORN = [], tum = { n: 0, y: 0, y7: 0 };
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const { t, h, l, c, v, n, a } = D, N = D.say;
  const FN = fonDizi(m.s, t, N), Kv = kum(v), Kn = kum(n), Ka = kum(a), sv = (i, w) => Kv[i + 1] - Kv[i + 1 - w], sn = (i, w) => Kn[i + 1] - Kn[i + 1 - w], sa = (i, w) => Ka[i + 1] - Ka[i + 1 - w];
  const d30 = uc(l, 720, false), y90 = uc(h, 2160, true), y7 = uc(h, 168, true), d7 = uc(l, 168, false), y30 = uc(h, 720, true), am = argMin(l, 720), d72 = uc(l, 72, false), d240 = uc(l, 240, false);
  const i14 = uc(h, 336, true, true), i7 = uc(h, 168, true, true), dI14 = uc(l, 336, false, true);
  const lr = new Float64Array(N); for (let i = 1; i < N; i++) lr[i] = Math.log(c[i] / c[i - 1]); const K2 = kum(lr.map((x) => x * x));
  // günlük hacim (önceki 30 TAM günün medyanı) ve 14 günlük günlük-hacim eğimi
  const g0 = Math.floor(t[0] / GUN), GV = [], GN = []; for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / GUN) - g0; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + n[i]; }
  const mV = [], mN = [], egim = []; for (let g = 30; g < GV.length; g++) { const pv = [], pn = []; for (let k = g - 30; k < g; k++) { pv.push(GV[k] || 0); pn.push(GN[k] || 0); } mV[g] = medyan(pv); mN[g] = medyan(pn); let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = 0; k < 14; k++) { const y = Math.log(1 + (GV[g - 14 + k] || 0)); sx += k; sy += y; sxy += k * y; sxx += k * k; } egim[g] = (14 * sxy - sx * sy) / (14 * sxx - sx * sx); }
  const sektor = SEKTOR(m), alpha = m.etiket.includes('Alpha') ? 1 : 0, kendi = POMPA.filter((p) => p.s === m.s).map((p) => p.t);
  for (let i = 720; i < N; i++) {
    const yas = (t[i] - m.bas) / GUN, g = Math.floor(t[i] / GUN) - g0, dV = mV[g] / 24, dN = mN[g] / 24;
    if (yas < 14 || !(dV > 0) || !(dN > 0) || !(c[i] <= 1.25 * d30[i]) || !(c[i] / c[i - 72] - 1 <= 0.15) || !isFinite(i14[i])) continue;
    const y = i14[i] >= 2 * c[i] ? 1 : 0, y7v = i7[i] >= 1.5 * c[i] ? 1 : 0; tum.n++; tum.y += y; tum.y7 += y7v;
    if (!y && hash(m.s, t[i]) >= ORNEK) continue;
    let oc = 0; while (oc < kendi.length && kendi[oc] < t[i]) oc++; const onceki = kendi.slice(0, oc), bt = btcT.get(t[i]) || [0, 1];
    const x = {
      lv1g: Math.log(sv(i, 24) / 24 / dV), lv3g: Math.log(sv(i, 72) / 72 / dV), lv7g: Math.log(sv(i, 168) / 168 / dV), ln3g: Math.log(sn(i, 72) / 72 / dN),
      lsz3g: Math.log((sv(i, 72) / Math.max(1, sn(i, 72))) / (mV[g] / mN[g])), buy72: sa(i, 72) / sv(i, 72), buy7g: sa(i, 168) / sv(i, 168),
      dar7g: (y7[i] - d7[i]) / c[i], sik: (y7[i] - d7[i]) / Math.max(1e-12, y30[i] - d30[i]), tabanSaat: i - am[i], yukDip: d72[i] / d240[i] - 1,
      tepe90: c[i] / y90[i], dip30: c[i] / d30[i], r24: c[i] / c[i - 24] - 1, r72: c[i] / c[i - 72] - 1, r7g: c[i] / c[i - 168] - 1, r30: c[i] / c[i - 720] - 1,
      oyn: Math.sqrt((K2[i + 1] - K2[i - 71]) / 72) / Math.sqrt((K2[i + 1] - K2[i - 719]) / 720),
      fon: FN ? FN.son[i] : NaN, fon7g: FN ? FN.o7[i] : NaN, fonMin7g: FN ? FN.min7[i] : NaN,
      alpha, meme: m.etiket.includes('Meme') ? 1 : 0, lyas: Math.log(1 + yas), llik: Math.log(Math.max(1, mV[g])),
      oncekiPompa: onceki.length, sonPompaGun: onceki.length ? Math.min(365, (t[i] - onceki[onceki.length - 1]) / GUN) : 365,
      sektorIsi: sektor.length ? Math.max(...sektor.map((s) => pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s && p.sek.includes(s)))) : 0,
      alphaIsi: pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s && p.alpha), piyasaIsi: pompaSay(t[i], 7 * GUN, (p) => p.s !== m.s),
      piyasaDip: (DIPTE.get(t[i]) || 0) / Math.max(1, KONT.get(t[i]) || 1), btc72: bt[0], btcTepe30: bt[1], hacimEgim: egim[g],
    };
    ORN.push({ s: m.s, t: t[i], y, y7: y7v, w: y ? 1 : 1 / ORNEK, dus: dI14[i] / c[i], kat: i14[i] / c[i], x: OZ.map((k) => x[k]) });
  }
}
// 3. ONDALIK DİLİM KALDIRAÇLARI (yalnız geliştirme dönemi)
const GEL = ORN.filter((r) => r.t <= GELISTIRME_SON), sayG = GEL.reduce((s, r) => s + r.w, 0), pozG = GEL.filter((r) => r.y).length, taban = pozG / sayG;
const T = [`DİPTEN PATLAMA KEŞFİ · evren: dipte bekleyen saatler (30g dibin ≤ %25 üstü, 72s ≤ +%15, yaş ≥ 14g)`,
  `Bütün dönem: ${tum.n} evren saati · 14 günde ×2: %${(100 * tum.y / tum.n).toFixed(2)} · 7 günde ×1,5: %${(100 * tum.y7 / tum.n).toFixed(2)}`,
  `Geliştirme dönemi (≤ 2026-05-25): taban %${(100 * taban).toFixed(2)} (${pozG} olumlu saat)`, '', 'iz            ondalık dilimlerde 14 günde ×2 olasılığı ÷ taban (en düşük dilim solda)            sınırlar'];
for (let k = 0; k < OZ.length; k++) {
  const A = GEL.filter((r) => isFinite(r.x[k])).sort((p, q) => p.x[k] - q.x[k]), top = A.reduce((s, r) => s + r.w, 0), B = Array.from({ length: 10 }, () => ({ w: 0, p: 0 })), sin = [];
  let acc = 0, j = 0; for (const r of A) { acc += r.w; while (j < 9 && acc >= (top * (j + 1)) / 10) { sin.push(r.x[k]); j++; } const d = Math.min(9, Math.floor((acc - r.w / 2) / top * 10)); B[d].w += r.w; B[d].p += r.y; }
  T.push(`${OZ[k].padEnd(12)} ${B.map((b) => (b.w ? (b.p / b.w / taban).toFixed(1) : ' - ').padStart(5)).join('')}   ${sin.filter((_, q) => q % 2 === 0).map((x) => +x.toPrecision(3)).join(' ')}`);
}
writeFileSync(join(KOK, 'dipten.txt'), T.join('\n') + '\n');
writeFileSync(join(KOK, 'dipten_ornek.json'), JSON.stringify({ OZ, ORNEK, tum, ORN }));
console.log(T.join('\n'));
