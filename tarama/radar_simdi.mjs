// PATLAMA RADARI · ŞU AN — dondurulmuş v2 puan formülü (on_kayit_v2.json) her işlemdeki kontratın son KAPANMIŞ saatinde.
// Ayrıca formülün okunur hâlini veri/patlama/radar_formulu.txt'ye yazar. Kâğıt üstünde: emir yok.
// Kullanım: node tarama/radar_simdi.mjs [--guncelle]   (--guncelle: önce mum ve ısı verisi yenilenir)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { liste, oku, hesapla, btcHarita, isiHazirla, KOK } from './ortak.mjs';
import { OZ, puanla } from './puan_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--guncelle')) execFileSync(process.execPath, [join(BU, 'veri_patlama.mjs')], { stdio: 'inherit' });
const OK = JSON.parse(readFileSync(join(BU, '..', 'belgeler', 'muhurler', 'on_kayit_v2.json'), 'utf8')), Mo = OK.model, M1 = { AD: Mo.AD, mu: Mo.mu, sd: Mo.sd, w: Mo.w1 };
const ACIK = {
  lv1: 'son saatin hacmi ÷ normal saatlik hacim (log)', lv3: 'son 3 saatin hacmi ÷ normal (log)', lv24: 'son 24 saatin hacmi ÷ normal (log)', ln1: 'son saatin işlem sayısı ÷ normal (log)',
  lsz: 'ortalama işlem büyüklüğü ÷ normal (log)', r1: 'son 1 saat getiri', r3: 'son 3 saat getiri', r24: 'son 24 saat getiri', r72: 'son 72 saat getiri', buy3: 'son 3 saatte agresif alıcı payı',
  buy24: 'son 24 saatte agresif alıcı payı', lses: 'son 7 gün hacmi ÷ son 30 gün (log)', tepe90: 'fiyat ÷ 90 günlük zirve', ldip: 'fiyat ÷ 30 günlük dip (log)', ldar: 'önceki 72 saatin fiyat aralığı ÷ fiyat (log)',
  lyas: 'kontrat yaşı (gün, log)', llik: 'günlük hacim medyanı USD (log)', alpha: 'Binance Alpha etiketi (1/0)', meme: 'Meme etiketi (1/0)', btc24: 'BTC 24 saat getiri',
  luyku: 'önceki haftanın en büyük saatlik hacim katı (log)', r7g: 'ateşten önceki hafta getirisi', isiO: 'piyasa ısısı ÷ son 30 gün medyanı', fon: 'son fonlama oranı (×10000)', fon7g: '7 günlük ort. fonlama (×10000)', fonMin7g: '7 gündeki en düşük fonlama (×10000)',
};
const F = ['PATLAMA RADARI · v2 puan formülü (ön kayıt ' + OK.tarih + ')', '', 'PUAN = ' + Mo.w1[0].toFixed(4) + ' + Σ ağırlık × (iz − ortalama) ÷ sapma', 'Evren: (Alpha etiketli YA DA 250 günden genç) VE son 3 saat hacmi ≥ 2 × normal', '',
  'iz         ağırlık   ortalama    sapma   anlamı'];
Mo.AD.map((k, i) => [k, Mo.w1[i + 1], Mo.mu[i], Mo.sd[i]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).forEach(([k, w, m, s]) => F.push(`${k.padEnd(9)} ${(w >= 0 ? '+' : '') + w.toFixed(3)}  ${m.toFixed(3).padStart(9)} ${s.toFixed(3).padStart(8)}   ${ACIK[k] || ''}`));
F.push('', 'Eşikler (öğrenme dönemindeki puan yüzdelikleri):', ...Object.entries(Mo.esik1).map(([q, e]) => `  üst %${(100 * (1 - q)).toFixed(1)} → puan ≥ ${e.toFixed(3)}`));
F.push('', 'Görülmemiş dönem (2026-06-01 → 2026-11-22, EVAA/FIGHT hariç): üst %1 → 7 günde ×2 olan %29 (taban %1,5); üst %0,5 → %33.', 'Kâr hipotezi (P1, M2) GEÇMEDİ. Üst %1 ve %0,5 dilimlerinde %44 oranında fiyat önce −%33 düştü: küçük pozisyon.');
writeFileSync(join(KOK, 'radar_formulu.txt'), F.join('\n') + '\n');
const BTC = btcHarita(), ISI = isiHazirla(true), L = liste().filter((m) => m.durum === 'TRADING'), S = [];
let sonT = 0;
for (const m of L) {
  const D = oku(m.s); if (!D) continue; const X = hesapla(D, m, BTC, ISI); if (!X.length) continue;
  const x = X[X.length - 1]; sonT = Math.max(sonT, x.t); if (x.t < sonT - 7200) continue;
  const evren = (x.alpha === 1 || x.yas < 250) && x.vk3 >= 2, p = puanla(M1, x);
  S.push({ s: m.s, x, p, evren });
}
const sinif = (r) => (!r.evren ? '' : r.p >= Mo.esik1['0.995'] ? 'P4 ●●●' : r.p >= Mo.esik1['0.99'] ? 'P3 ●●' : r.p >= Mo.esik1['0.95'] ? 'P2 ●' : r.p >= Mo.esik1['0.8'] ? 'P1' : '');
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
console.log(`RADAR · son kapanan saat ${tarih(sonT + 3600)} UTC · ${S.length} kontrat · evrende ${S.filter((r) => r.evren).length}`);
console.log('kontrat          sınıf    puan   fiyat      1s%    3s%   24s%  hacim3s×  72s aralık  Alpha  yaş(g)');
for (const r of S.filter((r) => r.evren).sort((a, b) => b.p - a.p).slice(0, 20)) {
  const x = r.x; console.log(`${r.s.padEnd(16)} ${sinif(r).padEnd(8)} ${r.p.toFixed(2).padStart(6)} ${x.c.toPrecision(5).padStart(9)} ${(100 * x.r1).toFixed(1).padStart(6)} ${(100 * x.r3).toFixed(1).padStart(6)} ${(100 * x.r24).toFixed(1).padStart(6)} ${x.vk3.toFixed(1).padStart(8)} ${(100 * x.dar72).toFixed(0).padStart(9)}% ${x.alpha ? '  evet' : '     -'} ${x.yas.toFixed(0).padStart(6)}`);
}
