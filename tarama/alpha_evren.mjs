// ALPHA EVRENİ — bütün Binance Alpha coinleri için TEK evren tanımı (Alpha Radar araştırması ve gölge defter bunu kullanır).
// İki parça:
//   Z (zincir üstü): veri/alpha mumları olan ve coin adı USDT-M vadeli listesinde BULUNMAYAN Alpha coinleri. Mumda alıcı payı ve fonlama yok.
//   V (vadeli)     : USDT-M vadeli kontratı olan Alpha coinleri, veri/patlama mumlarıyla (alıcı payı, fonlama var). Bir kontrat-saat ancak
//                    coinin Alpha'ya listelendiği andan SONRA evrene girer (Alpha etiketi geriye taşınmaz).
// Kapalı coinler evrende kalır. Evren saati = dipten_oz.mjs'teki "dipte bekleyen" tanımı (≥ 14 günlük, kapanış ≤ 1,25 × 30 günlük dip,
// 72 saatlik getiri ≤ +%15); izlerin tanımı da oradan gelir (diptenSatirlar), ikinci bir tanım yazılmaz.
// AYRILMIŞ coinler: anahtarın sha256'sına göre sabit %30; araştırmada yalnız en sondaki tek sınavda kullanılır.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { KOK } from './ortak.mjs';
import { uc, okuHam } from './dipten_oz.mjs';
export const AK = join(KOK, '..', 'alpha'), GUN = 86400;
export const coinAdi = (s) => String(s).replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase();
export const TOHUM = 'alpha-radar-v1';
export const ayrilmis = (anahtar) => createHash('sha256').update(TOHUM + '|' + anahtar).digest().readUInt32BE(0) % 100 < 30;
/** veri/alpha/<id>_1h.bin → D (a = 0: alıcı payı yok). En az `enAz` mum yoksa null. */
export function okuAlpha(id, enAz = 24 * 45) {
  const f = join(AK, `${id}_1h.bin`); if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / 64); if (n < enAz) return null;
  const F = new Float64Array(b.buffer, b.byteOffset, n * 8), D = { say: n }; ['t', 'o', 'h', 'l', 'c', 'v', 'n'].forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * 8 + q]; D[k] = x; }); D.a = new Float64Array(n); return D;
}
/** coin listesi: [{ anahtar, parca: 'Z' | 'V', s (dosya adı / kontrat), ad, zincir, bas (Alpha listelenme, sn), kapali, ayri }] — veri okunmaz */
export function alphaCoinler() {
  const A = JSON.parse(readFileSync(join(AK, 'liste.json'), 'utf8')), F = JSON.parse(readFileSync(join(KOK, 'liste.json'), 'utf8'));
  const VAD = new Map(); for (const m of F) { const k = coinAdi(m.s); if (!VAD.has(k)) VAD.set(k, []); VAD.get(k).push(m); }
  const O = [], gorulen = new Set();
  for (const x of A) {
    const ad = String(x.s).toUpperCase(), bas = x.bas || 0;
    if (VAD.has(ad)) { for (const m of VAD.get(ad)) { if (gorulen.has(m.s)) { const e = O.find((o) => o.s === m.s); if (bas && bas < e.bas) e.bas = bas; continue; } gorulen.add(m.s); O.push({ anahtar: ad, parca: 'V', s: m.s, ad, zincir: x.zincir || '', bas, vadeliBas: m.bas, kapali: m.durum !== 'TRADING', ayri: ayrilmis(ad) }); } }
    else O.push({ anahtar: x.id, parca: 'Z', s: x.id, ad, zincir: x.zincir || '', bas, kapali: !!x.kapali, ayri: ayrilmis(x.id) });
  }
  return O;
}
export const coinOku = (k) => (k.parca === 'Z' ? okuAlpha(k.s) : okuHam(k.s));
/** diptenSatirlar'ın beklediği liste kaydı (etiket: yalnız Alpha; sektör bilgisi yok) */
export const metaYap = (k, D) => ({ s: k.s, bas: k.parca === 'Z' ? (k.bas || D.t[0]) : Math.min(k.vadeliBas || D.t[0], D.t[0]), etiket: ['Alpha'] });
/** bir coinin pompa başlangıçları: kapanış 14 günlük dibin ilk kez 2 katı (1,5 katın altına inince yeniden kurulur) — diptenBaglam ile aynı tanım */
export function pompaZamanlari(D) { const { c, l } = D, d14 = uc(l, 336, false), T = []; let ici = false; for (let i = 336; i < D.say; i++) { const p = c[i] >= 2 * d14[i]; if (p && !ici) T.push(D.t[i]); ici = p ? true : c[i] < 1.5 * d14[i] ? false : ici; } return T; }
/** Alpha çapında piyasa bağlamı (diptenBaglam'ın Alpha evreni için karşılığı; aynı alanlar). coinler = [{ k, D }] */
export function alphaBaglam(coinler) {
  const POMPA = [], DIPTE = new Map(), KONT = new Map(), BTC = okuHam('BTCUSDT');
  for (const { k, D } of coinler) {
    const d30 = uc(D.l, 720, false); for (const t of pompaZamanlari(D)) if (k.parca === 'Z' || t >= k.bas) POMPA.push({ s: k.s, t, sek: [], alpha: true, parca: k.parca, zincir: k.zincir });
    for (let i = 720; i < D.say; i++) { const t = D.t[i]; if (k.parca === 'V' && t < k.bas) continue; KONT.set(t, (KONT.get(t) || 0) + 1); if (D.c[i] <= 1.05 * d30[i]) DIPTE.set(t, (DIPTE.get(t) || 0) + 1); }
  }
  POMPA.sort((a, b) => a.t - b.t);
  const btcT = new Map(); if (BTC) { const yk = uc(BTC.h, 720, true); for (let i = 72; i < BTC.say; i++) btcT.set(BTC.t[i], [BTC.c[i] / BTC.c[i - 72] - 1, BTC.c[i] / yk[i]]); }
  const pompaSay = (t, w, f) => { let a = 0, b = POMPA.length - 1; while (a <= b) { const q = (a + b) >> 1; if (POMPA[q].t <= t) a = q + 1; else b = q - 1; } let n = 0; for (let j = b; j >= 0 && POMPA[j].t > t - w; j--) if (f(POMPA[j])) n++; return n; };
  return { POMPA, DIPTE, KONT, btcT, pompaSay };
}
