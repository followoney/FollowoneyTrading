// PATLAMA ARAŞTIRMASI ortak parçaları: veri okuma, saat başı özellikler (yalnız geçmiş), etiketler (yalnız gelecek, sınav için).
// Hedef (ön kayıtlı): bir saatin kapanışında alınsaydı fiyat 7 gün (168 saat) içinde İKİYE KATLANIR mı (en yüksek ≥ 2 × kapanış).
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'patlama');
export const ALAN = 8, SN = 3600, GUN = 86400;
export const SINAV_BAS = Date.parse('2026-06-01T00:00:00Z') / 1000;           // sınav dönemi başı
export const GELISTIRME_SON = SINAV_BAS - 7 * GUN;                              // geliştirmenin etiketi sınava taşmasın
export const GORULEN = new Set(['EVAAUSDT', 'FIGHTUSDT']);                     // kullanıcının örnekleri: sınavda ayrıca çıkarılır
export const liste = () => JSON.parse(readFileSync(join(KOK, 'liste.json'), 'utf8'));

export function oku(s) {
  const f = join(KOK, `${s}_1h.bin`); if (!existsSync(f)) return null;
  const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); if (n < 24 * 40) return null;
  const F = new Float64Array(b.buffer, b.byteOffset, n * ALAN), D = {}; const ad = ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a'];
  ad.forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * ALAN + q]; D[k] = x; });
  D.say = n; return D;
}
// geçmiş pencere en büyük / en küçük (i dahil, w mum)
function gecmisUc(x, w, buyuk) { const n = x.length, r = new Float64Array(n), q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { while (b > a && (buyuk ? x[q[b - 1]] <= x[i] : x[q[b - 1]] >= x[i])) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = x[q[a]]; } return r; }
// gelecek pencere en büyük / en küçük: i+1 … i+w (yetmezse NaN)
function gelecekUc(x, w, buyuk) { const n = x.length, r = new Float64Array(n).fill(NaN), q = new Int32Array(n); let a = 0, b = 0; for (let i = n - 1; i >= 0; i--) { const j = i + 1; if (j < n) { while (b > a && (buyuk ? x[q[b - 1]] <= x[j] : x[q[b - 1]] >= x[j])) b--; q[b++] = j; } while (b > a && q[a] > i + w) a++; if (i + w < n) r[i] = x[q[a]]; } return r; }
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

/** bir kontratın saat başı özellikleri (YALNIZ geçmiş veri) ve etiketleri (yalnız gelecek). meta = liste kaydı, BTC = Map(t → 24s getiri) */
export function hesapla(D, meta, BTC, ISI) {
  const { t, h, l, c, v, n: ns, a } = D, N = D.say;
  const FN = fonDizi(meta.s, t, N);
  // günlük toplamlar → önceki 30 / 7 TAM günün medyanı (bugün hariç)
  const gun = new Int32Array(N), g0 = Math.floor(t[0] / GUN); const GV = [], GN = [];
  for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / GUN) - g0; gun[i] = g; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + ns[i]; }
  const G = GV.length, mV30 = new Float64Array(G).fill(NaN), mN30 = new Float64Array(G).fill(NaN), mV7 = new Float64Array(G).fill(NaN);
  for (let g = 30; g < G; g++) { const pv = [], pn = []; for (let k = g - 30; k < g; k++) { pv.push(GV[k] || 0); pn.push(GN[k] || 0); } mV30[g] = medyan(pv); mN30[g] = medyan(pn); mV7[g] = medyan(pv.slice(-7)); }
  const yuk90 = gecmisUc(h, 2160, true), dus30 = gecmisUc(l, 720, false), yuk72 = gecmisUc(h, 72, true), dus72 = gecmisUc(l, 72, false);
  // uyku: önceki hafta (i−168 … i−4) içindeki en büyük saatlik hacim katı — "ilk uyanış" için
  const vkA = new Float64Array(N); for (let i = 0; i < N; i++) { const d = mV30[gun[i]] / 24; vkA[i] = d > 0 ? v[i] / d : 0; }
  const uykuM = gecmisUc(vkA, 165, true);
  const ileriY168 = gelecekUc(h, 168, true), ileriY72 = gelecekUc(h, 72, true), ileriD72 = gelecekUc(l, 72, false);
  const O = []; // her uygun saat için bir kayıt
  for (let i = 75; i < N; i++) {
    const g = gun[i], dV = mV30[g] / 24, dN = mN30[g] / 24;
    if (!(dV > 0) || !(dN > 0) || !(v[i] >= 0) || c[i - 24] <= 0) continue;
    const s3 = v[i] + v[i - 1] + v[i - 2]; let s24 = 0, a24 = 0; for (let k = i - 23; k <= i; k++) { s24 += v[k]; a24 += a[k]; }
    const x = {
      i, t: t[i], c: c[i],
      vk1: v[i] / dV, vk3: s3 / (3 * dV), vk24: s24 / (24 * dV), nk1: ns[i] / dN,
      sz: ns[i] > 0 ? (v[i] / ns[i]) / (mV30[g] / mN30[g]) : NaN,
      r1: c[i] / c[i - 1] - 1, r3: c[i] / c[i - 3] - 1, r24: c[i] / c[i - 24] - 1, r72: c[i] / c[i - 72] - 1,
      buy3: s3 > 0 ? (a[i] + a[i - 1] + a[i - 2]) / s3 : 0.5, buy24: s24 > 0 ? a24 / s24 : 0.5,
      sessiz: mV7[g] / mV30[g], tepe90: c[i] / yuk90[i], dip30: c[i] / dus30[i],
      dar72: (yuk72[i - 3] - dus72[i - 3]) / c[i - 3], uyku: i >= 172 ? uykuM[i - 4] : NaN, r7g: i >= 172 ? c[i - 3] / c[i - 171] - 1 : NaN, yas: (t[i] - meta.bas) / GUN, likit: mV30[g],
      alpha: meta.etiket.includes('Alpha') ? 1 : 0, meme: meta.etiket.includes('Meme') ? 1 : 0, btc24: BTC ? (BTC.get(t[i]) ?? 0) : 0, isi24: ISI ? isiAl(ISI, t[i]) : NaN, fon: FN ? FN.son[i] : NaN, fon24: FN ? FN.o24[i] : NaN, fon7g: FN ? FN.o7[i] : NaN, fonMin7g: FN ? FN.min7[i] : NaN, isiO: ISI && ISI.oran ? (ISI.oran.get(t[i]) ?? NaN) : NaN,
      // etiketler (gelecek): 7 günde en yüksek / kapanış, 3 günde en yüksek ve en düşük, 7 gün sonraki kapanış
      y168: ileriY168[i] / c[i], y72: ileriY72[i] / c[i], d72: ileriD72[i] / c[i], k168: i + 168 < N ? c[i + 168] / c[i] : NaN,
    };
    O.push(x);
  }
  return O;
}
export function btcHarita() { const B = oku('BTCUSDT'), M = new Map(); if (!B) return M; for (let i = 24; i < B.say; i++) M.set(B.t[i], B.c[i] / B.c[i - 24] - 1); return M; }

/** bir sinyal listesinin (aynı kontratta 72 saat soğuma ile) karnesi. isl: { yon:1 } giriş kapanışta, maliyet gidiş-dönüş %0,3
 *  iki çıkış (ön kayıtlı): A) 7 gün tut; B) +%50 hedef / −%20 stop / 7 gün (aynı mumda ikisi → stop) */
export const MALIYET = 0.003;
export function islemB(D, i) {
  const g = D.c[i], hed = g * 1.5, stp = g * 0.8;
  for (let k = i + 1; k <= i + 168 && k < D.say; k++) { if (D.l[k] <= stp) return 0.8 - 1 - MALIYET; if (D.h[k] >= hed) return 0.5 - MALIYET; }
  const k = Math.min(i + 168, D.say - 1); return D.c[k] / g - 1 - MALIYET;
}
/** D) yarış eşikleriyle işlem: +%50 hedef / ÷1,5 (−%33) stop / 7 gün; aynı mumda ikisi → stop (temkinli) */
export function islemD(D, i) {
  const g = D.c[i], hed = g * 1.5, stp = g / 1.5;
  for (let k = i + 1; k <= i + 168 && k < D.say; k++) { if (D.l[k] <= stp) return Math.min(D.o[k], stp) / g - 1 - MALIYET; if (D.h[k] >= hed) return 0.5 - MALIYET; }
  const k = Math.min(i + 168, D.say - 1); return D.c[k] / g - 1 - MALIYET;
}
/** YÖN YARIŞI: 7 gün içinde fiyat önce ×1,5'e mi (+1) yoksa ÷1,5'e mi (−1) değiyor; ikisi de yok ya da aynı mumda ikisi → 0.
 *  Logaritmik olarak simetrik eşikler: yön bilgisi yoksa +1'lerin payı ≈ %50 olur. */
export function yaris(D, i, m = 1.5, w = 168) { const g = D.c[i]; for (let k = i + 1; k <= i + w && k < D.say; k++) { const u = D.h[k] >= g * m, d = D.l[k] <= g / m; if (u && d) return 0; if (u) return 1; if (d) return -1; } return 0; }
/** C) iz süren stop: başlangıç −%15; stop = görülen en yüksek × 0,75'e çekilir (yalnız yukarı); 7 gün. Mum açılışı stopun altındaysa
 *  açılıştan çıkılır (boşluk). Aynı mumda önce stop sınanır, tepe sonra güncellenir (temkinli). */
export function islemC(D, i) {
  const g = D.c[i]; let stp = g * 0.85, tepe = g;
  for (let k = i + 1; k <= i + 168 && k < D.say; k++) {
    if (D.l[k] <= stp) return Math.min(D.o[k], stp) / g - 1 - MALIYET;
    tepe = Math.max(tepe, D.h[k]); stp = Math.max(stp, tepe * 0.75);
  }
  const k = Math.min(i + 168, D.say - 1); return D.c[k] / g - 1 - MALIYET;
}

/** PİYASA ISISI: her saat, hazırlık katmanındaki (Alpha ya da 250 günden genç) kaç kontrat ateşlendi (vk3 ≥ 5, r3 2..15%).
 *  Bir kez hesaplanır, data/patlama/isi.json'a yazılır. isiAl: son 24 saatin toplamı (yalnız geçmiş). */
export function isiHazirla(yeniden = false) {
  const f = join(KOK, 'isi.json'); if (!yeniden && existsSync(f)) return isiOranEkle(new Map(JSON.parse(readFileSync(f, 'utf8'))));
  const M = new Map();
  for (const m of liste()) { const D = oku(m.s); if (!D) continue; for (const x of hesapla(D, m, null)) if ((m.etiket.includes('Alpha') || x.yas < 250) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15) M.set(x.t, (M.get(x.t) || 0) + 1); }
  writeFileSync(f, JSON.stringify([...M.entries()])); return isiOranEkle(M);
}
/** göreli ısı: son 24 saatlik ateş sayısı ÷ önceki 30 günün saatlik değerlerinin medyanı (liste büyüdükçe ölçek kaymasın) */
export function isiOranEkle(ISI) {
  const ts = [...ISI.keys()].sort((a, b) => a - b), O = new Map(), gecmis = []; if (!ts.length) return ISI;
  for (let t = ts[0]; t <= ts[ts.length - 1] + 86400; t += 3600) { const v = isiAl(ISI, t); if (gecmis.length >= 240) { const m = medyan(gecmis.slice(-720)); O.set(t, m > 0 ? v / m : NaN); } gecmis.push(v); }
  ISI.oran = O; return ISI;
}
export function isiAl(ISI, t) { let s = 0; for (let k = 0; k < 24; k++) s += ISI.get(t - k * 3600) || 0; return s; }
/** GERİ ÇEKİLME GİRİŞİ: sinyalden sonra limit emir (geçerli 'gecerli' saat); dolarsa stop / hedef / süre. Dolmazsa null.
 *  Dolduğu mumda düşük stopun altındaysa stop sayılır (temkinli). Getiri yüzde, maliyet düşülmüş. */
export function islemGeri(D, i, lim, stp, hed, gecerli = 24, sure = 168) {
  let k = i + 1; for (; k <= i + gecerli && k < D.say; k++) if (D.l[k] <= lim) break;
  if (k > i + gecerli || k >= D.say) return null;
  const g = Math.min(lim, D.o[k]); if (D.l[k] <= stp) return stp / g - 1 - MALIYET;
  for (let q = k + 1; q <= k + sure && q < D.say; q++) { if (D.l[q] <= stp) return Math.min(D.o[q], stp) / g - 1 - MALIYET; if (D.h[q] >= hed) return hed / g - 1 - MALIYET; }
  const q = Math.min(k + sure, D.say - 1); return D.c[q] / g - 1 - MALIYET;
}

/** FONLAMA: data/patlama/fon/<s>.json → saat i'nin KAPANIŞINDA bilinen son ödeme (ödeme zamanı ≤ mum kapanışı), son 24 saat ve 7 günde
 *  ödenenlerin ortalaması, 7 gündeki en düşük. Dosya yoksa null. */
export function fonDizi(s, t, N) {
  const f = join(KOK, 'fon', s + '.json'); if (!existsSync(f)) return null;
  const F = JSON.parse(readFileSync(f, 'utf8')); if (!F.length) return null;
  const son = new Float64Array(N).fill(NaN), o24 = new Float64Array(N).fill(NaN), o7 = new Float64Array(N).fill(NaN), min7 = new Float64Array(N).fill(NaN);
  let j = -1;
  for (let i = 0; i < N; i++) {
    const kap = t[i] + 3600; while (j + 1 < F.length && F[j + 1][0] <= kap) j++;
    if (j < 0) continue; son[i] = F[j][1];
    let s24 = 0, n24 = 0, s7 = 0, n7 = 0, mn = Infinity;
    for (let q = j; q >= 0 && F[q][0] > kap - 7 * 86400; q--) { s7 += F[q][1]; n7++; mn = Math.min(mn, F[q][1]); if (F[q][0] > kap - 86400) { s24 += F[q][1]; n24++; } }
    o24[i] = n24 ? s24 / n24 : son[i]; o7[i] = n7 ? s7 / n7 : son[i]; min7[i] = isFinite(mn) ? mn : son[i];
  }
  return { son, o24, o7, min7 };
}
