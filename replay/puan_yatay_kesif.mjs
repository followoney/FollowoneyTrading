// KEŞİF (ön kayıt dışı, sonuçlar §22'yi gördükten sonra): Trend Puanı eşik 3 sinyalleri GECİKTİRİLMEDEN, verimlilik oranı ER(14) < 0,3
// olan "yatay" dönemde pozisyon nakitte tutulur (üç durum: yükseliş / düşüş / yatay). Kanıt değil; yalnız yönü göstermek için.
// Kullanım: node --max-old-space-size=4096 replay/puan_yatay_kesif.mjs
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { trendPuani, YENI10 } from './trend_puani.mjs';

function er(b, n = 14) { const E = new Float64Array(b.length).fill(1); for (let i = n; i < b.length; i++) { let y = 0; for (let k = i - n + 1; k <= i; k++) y += Math.abs(b[k].c - b[k - 1].c); E[i] = y > 0 ? Math.abs(b[i].c - b[i - n].c) / y : 0; } return E; }
const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
const TUR = ['V0 eşik 3', 'V0 eşik 3 + yatayda nakit'], acc = {};
for (const dk of [30, 60, 240]) { acc[dk] = {}; for (const t of TUR) acc[dk][t] = yeniBirikim(dk, dk === 240 ? A0 : G0, G1); }
const isle = (b, dk, bas) => { const st = trendPuani(b, { esik: 3 }).st, E = er(b), st2 = st.map((v, i) => (E[i] >= 0.3 ? v : 0)); katla(acc[dk][TUR[0]], incele(b, bas, G1, st)); katla(acc[dk][TUR[1]], incele(b, bas, G1, Int8Array.from(st2))); };
for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of [30, 60]) isle(mumlar(D, dk), dk, G0); }
for (const S of [...DOKUZ, ...YENI10]) { const b = arsivBar(S, 240); if (b && b.length > 300) isle(b, 240, A0); }
for (const dk of [30, 60, 240]) {
  console.log(`\n=== ${dk >= 60 ? dk / 60 + 'H' : dk + 'm'} ===`);
  for (const t of TUR) { const log = console.log; console.log = () => {}; const p = raporla(acc[dk][t], false); console.log = log; console.log(`  ${t.padEnd(28)} her zaman içeride Sharpe ${p.her.sharpe.toFixed(2)} (yıllık ${(100 * p.her.yillik).toFixed(0)}%, düşüş %${(100 * p.her.dd).toFixed(0)}) · long/nakit Sharpe ${p.longNakit.sharpe.toFixed(2)} (yıllık ${(100 * p.longNakit.yillik).toFixed(0)}%, düşüş %${(100 * p.longNakit.dd).toFixed(0)}) · al-tut ${p.altut.sharpe.toFixed(2)}`); }
}
