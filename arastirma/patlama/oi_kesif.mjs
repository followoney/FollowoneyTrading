// AÇIK POZİSYON KEŞFİ (yalnız son 30 gün; KANIT DEĞİL, keşif): hacim sıçraması saatlerinde açık pozisyonun 1 ve 3 saatlik
// değişimi patlama olasılığını değiştiriyor mu? Ayrıca: patlamadan önceki 24 saatte açık pozisyon sessizce birikiyor mu?
// OI değişimi kontrat sayısı olarak ölçülür (USD değeri fiyatla şişer): oiAdet = oiUSD / kapanış.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { liste, oku, hesapla, btcHarita, KOK } from '../../tarama/ortak.mjs';
const BTC = btcHarita(), L = liste().filter((x) => x.durum === 'TRADING');
const sat = []; let kont = 0;
for (const m of L) {
  const f = join(KOK, 'oi', m.s + '.json'); if (!existsSync(f)) continue;
  const OI = new Map(JSON.parse(readFileSync(f, 'utf8'))); if (OI.size < 200) continue;
  const D = oku(m.s); if (!D) continue; kont++;
  for (const x of hesapla(D, m, BTC)) {
    if (!isFinite(x.y168)) continue;
    // OI zaman damgası = o saatin sonu (mum kapanışı) → mum açılışı t için t + 3600
    const o0 = OI.get(x.t + 3600), o1 = OI.get(x.t), o3 = OI.get(x.t - 7200), o24 = OI.get(x.t - 82800);
    if (!o0 || !o1 || !o3 || !o24) continue;
    const c = D.c, i = x.i, adet = (o, k) => o / c[k];
    sat.push({ s: m.s, y: x.y168 >= 2, vk1: x.vk1, r1: x.r1, oi1: adet(o0, i) / adet(o1, i - 1) - 1, oi3: adet(o0, i) / adet(o3, i - 3) - 1, oi24: adet(o0, i) / adet(o24, i - 24) - 1, oiLik: o0 / x.likit });
  }
}
const taban = sat.filter((r) => r.y).length / sat.length;
console.log(`OI KEŞFİ · ${kont} kontrat · ${sat.length} saat · taban ×2 olasılığı %${(100 * taban).toFixed(3)}`);
const tablo = (ad, A, k, sinir) => { const out = []; for (let j = 0; j <= sinir.length; j++) { const lo = j ? sinir[j - 1] : -Infinity, hi = j < sinir.length ? sinir[j] : Infinity, B = A.filter((r) => r[k] > lo && r[k] <= hi), p = B.filter((r) => r.y).length; out.push(`${(isFinite(lo) ? lo : '-∞') + '..' + (isFinite(hi) ? hi : '∞')}: n ${B.length} ×2 %${B.length ? ((100 * p) / B.length).toFixed(2) : '-'} (${p})`); } console.log(ad + ' · ' + k + '\n   ' + out.join('\n   ')); };
tablo('bütün saatler', sat, 'oi1', [-0.05, 0, 0.05, 0.15]);
tablo('bütün saatler', sat, 'oi24', [-0.1, 0, 0.2, 0.5]);
const sic = sat.filter((r) => r.vk1 >= 5);
console.log(`\nhacim ×5 saatleri: ${sic.length} · ×2 %${((100 * sic.filter((r) => r.y).length) / sic.length).toFixed(2)}`);
tablo('hacim ×5', sic, 'oi1', [-0.05, 0, 0.05, 0.15]);
tablo('hacim ×5', sic, 'oi3', [-0.05, 0, 0.1, 0.3]);
tablo('hacim ×5', sic, 'oiLik', [0.5, 1, 2, 4]);
for (const [ad, f] of [["oiLik<0.5", (r) => r.oiLik <= 0.5], ["oiLik>4", (r) => r.oiLik > 4]]) { const B = sic.filter(f), P = B.filter((r) => r.y); console.log(ad, "isabetli saatlerin coinleri:", [...new Set(P.map((r) => r.s))].join(" "), "· sinyal coin sayısı", new Set(B.map((r) => r.s)).size); }
