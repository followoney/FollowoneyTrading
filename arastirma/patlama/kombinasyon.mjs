// KOMBİNASYON MADENCİLİĞİ — "dipte bekleyen" saatlerde, 2–3 koşulun BİRLİKTE görüldüğü durumlar 14 günde ×2'yi ne kadar artırıyor?
// Koşullar: her iz için öğrenme dönemi yüzdeliklerinde eşikler (≤ %10, ≤ %20, ≤ %30, ≥ %70, ≥ %80, ≥ %90; 0/1 izler için = 1).
// Arama yalnız ÖĞRENME döneminde (≤ 2025-12-31): ikililer tamamen, üçlüler en iyi 80 ikiliden genişletilerek. Sıralama: Wilson alt sınırı
// (şansla iyi görüneni cezalandırır), en az 2.000 ağırlıklı saat. Sonra DOĞRULAMADA (2026-01 → 2026-05) aynı kombinasyonun isabeti.
// Kullanım: node arastirma/patlama/kombinasyon.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, GELISTIRME_SON } from '../../tarama/ortak.mjs';
const { OZ, ORN } = JSON.parse(readFileSync(join(KOK, 'dipten_ornek.json'), 'utf8')), OGR = Date.parse('2026-01-01T00:00:00Z') / 1000;
const ogr = ORN.filter((r) => r.t < OGR), dog = ORN.filter((r) => r.t >= OGR && r.t <= GELISTIRME_SON);
const ADL = { lv1g: '1g hacim', lv3g: '3g hacim', lv7g: '7g hacim', ln3g: '3g işlem sayısı', lsz3g: '3g işlem büyüklüğü', buy72: '72s alıcı payı', buy7g: '7g alıcı payı', dar7g: '7g fiyat aralığı', sik: '7g/30g aralık (sıkışma)', tabanSaat: 'dipten beri saat', yukDip: 'yükselen dip', tepe90: '90g zirveye oran', dip30: '30g dibe oran', r24: '24s getiri', r72: '72s getiri', r7g: '7g getiri', r30: '30g getiri', oyn: 'oynaklık 3g/30g', fon: 'fonlama', fon7g: '7g fonlama', fonMin7g: '7g en düşük fonlama', alpha: 'Alpha', meme: 'Meme', lyas: 'yaş', llik: 'likidite', oncekiPompa: 'önceki pompa sayısı', sonPompaGun: 'son pompadan beri gün', sektorIsi: 'sektörde 7g pompa', alphaIsi: "Alpha'da 7g pompa", piyasaIsi: 'piyasada 7g pompa', piyasaDip: 'piyasada dipte olan payı', btc72: 'BTC 72s', btcTepe30: 'BTC 30g zirveye oran', hacimEgim: '14g hacim eğimi' };
// koşullar
const yuzde = (k, q) => { const A = ogr.filter((r) => isFinite(r.x[k])).map((r) => [r.x[k], r.w]).sort((a, b) => a[0] - b[0]), T = A.reduce((s, x) => s + x[1], 0); let acc = 0; for (const [v, w] of A) { acc += w; if (acc >= q * T) return v; } return A[A.length - 1][0]; };
const KOS = [];
OZ.forEach((ad, k) => {
  if (ad === 'alpha' || ad === 'meme') { KOS.push({ ad: ADL[ad], f: (x) => x[k] === 1 }); return; }
  for (const q of [0.1, 0.2, 0.3]) { const e = yuzde(k, q); KOS.push({ ad: `${ADL[ad]} ≤ ${+e.toPrecision(3)}`, f: (x) => x[k] <= e }); }
  for (const q of [0.7, 0.8, 0.9]) { const e = yuzde(k, q); KOS.push({ ad: `${ADL[ad]} ≥ ${+e.toPrecision(3)}`, f: (x) => x[k] >= e, k }); }
});
// her koşul iki bit dizisi: olumlu satırlar ve olumsuz (örneklenmiş) satırlar. Kesişim bit düzeyinde sayılır (hızlı).
const bitler = (R) => { const P = R.filter((r) => r.y), N = R.filter((r) => !r.y), wN = N.length ? N[0].w : 1; const yap = (A, f) => { const B = new Uint32Array(Math.ceil(A.length / 32)); A.forEach((r, i) => { if (f(r.x)) B[i >> 5] |= 1 << (i & 31); }); return B; }; return { wN, P: KOS.map((c) => yap(P, c.f)), N: KOS.map((c) => yap(N, c.f)) }; };
const say = (A, B, C) => { let n = 0; for (let i = 0; i < A.length; i++) { let v = A[i] & B[i]; if (C) v &= C[i]; v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); n += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; } return n; };
const BO = bitler(ogr), BD = bitler(dog);
const olc = (_R, BB, ids) => { const [a, b, c] = ids; const p = say(BB.P[a], BB.P[b], c === undefined ? null : BB.P[c]), n = say(BB.N[a], BB.N[b], c === undefined ? null : BB.N[c]), w = p + n * BB.wN; return { w, p, oran: w ? p / w : 0 }; };
const wilson = (p, n, z = 2.58) => { if (!n) return 0; const d = 1 + z * z / n; return ((p + z * z / (2 * n)) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; };
const tabO = ogr.reduce((s, r) => s + r.y, 0) / ogr.reduce((s, r) => s + r.w, 0), tabD = dog.reduce((s, r) => s + r.y, 0) / dog.reduce((s, r) => s + r.w, 0);
// olaylar ardışık saatlerden oluşur: etkin örnek sayısını kabaca 24'te bire indir (aynı olayın saatleri bağımsız değil)
const puan = (o) => (o.w >= 2000 ? wilson(o.oran, o.w / 24) : 0);
const ikili = []; for (let a = 0; a < KOS.length; a++) for (let b = a + 1; b < KOS.length; b++) { const o = olc(ogr, BO, [a, b]); ikili.push({ ids: [a, b], o, s: puan(o) }); }
ikili.sort((x, y) => y.s - x.s);
const uclu = []; for (const z of ikili.slice(0, 80)) for (let c = 0; c < KOS.length; c++) { if (z.ids.includes(c)) continue; const ids = [...z.ids, c].sort((a, b) => a - b), o = olc(ogr, BO, ids); uclu.push({ ids, o, s: puan(o) }); }
const tum = [...ikili.slice(0, 400), ...uclu].sort((x, y) => y.s - x.s), gor = new Set(), sec = [];
for (const z of tum) { const k = z.ids.join(','); if (gor.has(k)) continue; gor.add(k); sec.push(z); if (sec.length >= 30) break; }
const T = [`KOMBİNASYON MADENCİLİĞİ · dipte bekleyen saatler · ${KOS.length} koşul · taban: öğrenme %${(100 * tabO).toFixed(2)}, doğrulama %${(100 * tabD).toFixed(2)}`, '',
  'kombinasyon                                                                     öğrenme (saat, ×2, kat)     DOĞRULAMA (saat, ×2, kat)'];
for (const z of sec) { const d = olc(dog, BD, z.ids); T.push(`${z.ids.map((i) => KOS[i].ad).join(' + ').padEnd(80).slice(0, 80)} ${String(Math.round(z.o.w)).padStart(7)} %${(100 * z.o.oran).toFixed(1).padStart(4)} ${(z.o.oran / tabO).toFixed(1).padStart(4)}×   ${String(Math.round(d.w)).padStart(7)} %${(100 * d.oran).toFixed(1).padStart(4)} ${(d.oran / tabD).toFixed(1).padStart(4)}×`); }
writeFileSync(join(KOK, 'kombinasyon.txt'), T.join('\n') + '\n'); console.log(T.join('\n'));
