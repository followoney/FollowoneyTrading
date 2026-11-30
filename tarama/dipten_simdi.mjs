// DİPTEN AVCI · ŞU AN — mühürlü v3 formülü (on_kayit_v3.json): son 14 günün sinyalleri (kural başına 7 gün soğuma) ve gidişatı,
// son kapanan saatte dipte bekleyen en yüksek puanlı adaylar. Kâğıt üstünde: emir yok. Çıktı ekrana ve veri/patlama/dipten_simdi.json'a.
// Kullanım: node tarama/dipten_simdi.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KOK, liste } from './ortak.mjs';
import { diptenBaglam, diptenSatirlar, diptenPuan, okuHam } from './dipten_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), OK = JSON.parse(readFileSync(join(BU, '..', 'belgeler', 'muhurler', 'on_kayit_v3.json'), 'utf8')), M = OK.model;
const HK = existsSync(join(KOK, 'hikaye.json')) ? JSON.parse(readFileSync(join(KOK, 'hikaye.json'), 'utf8')) : {};
const L = liste().filter((m) => m.durum === 'TRADING'), B = diptenBaglam(liste()), su = Math.floor(Date.now() / 1000), bas = su - 14 * 86400 - 7 * 86400;
const SIN = [], ADAY = []; let sonT = 0;
const sinif = (p) => (p >= M.esik['0.999'] ? 'A4' : p >= M.esik['0.995'] ? 'A3' : p >= M.esik['0.99'] ? 'A2' : p >= M.esik['0.95'] ? 'A1' : '');
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; let sog = -Infinity, son = null; sonT = Math.max(sonT, D.t[D.say - 1]);
  diptenSatirlar(m, D, B, (i, x) => {
    const p = diptenPuan(M, x); son = { i, p, x };
    if (p >= M.esik['0.99'] && D.t[i] - sog >= 7 * 86400) {
      sog = D.t[i]; let tepe = 0, dip = Infinity; for (let q = i + 1; q < D.say && q <= i + 336; q++) { tepe = Math.max(tepe, D.h[q]); dip = Math.min(dip, D.l[q]); }
      if (D.t[i] >= su - 14 * 86400) SIN.push({ s: m.s, t: D.t[i], c: D.c[i], p, k: sinif(p), tepe: tepe ? tepe / D.c[i] : NaN, dip: isFinite(dip) ? dip / D.c[i] : NaN, simdi: D.c[D.say - 1] / D.c[i], saat: D.say - 1 - i, tepe90: x.tepe90, alpha: x.alpha, sektorIsi: x.sektorIsi });
    }
  }, (t) => t >= bas);
  if (son && son.i === D.say - 1) ADAY.push({ s: m.s, p: son.p, k: sinif(son.p), c: D.c[son.i], tepe90: son.x.tepe90, r30: son.x.r30, dar7g: son.x.dar7g, alpha: son.x.alpha, sektorIsi: son.x.sektorIsi, oncekiPompa: son.x.oncekiPompa, hik: HK[m.s] ? (HK[m.s].kat || []).slice(0, 3) : [] });
}
ADAY.sort((a, b) => b.p - a.p); SIN.sort((a, b) => b.t - a.t);
writeFileSync(join(KOK, 'dipten_simdi.json'), JSON.stringify({ sonT, ADAY: ADAY.slice(0, 30), SIN }));
const tr = (x) => new Date(x * 1000).toISOString().slice(0, 16).replace('T', ' '), y = (x) => (isFinite(x) ? (x >= 1 ? '+' : '') + (100 * (x - 1)).toFixed(0) + '%' : '-');
console.log(`DİPTEN AVCI · son kapanan saat ${tr(sonT + 3600)} UTC · dipte bekleyen ${ADAY.length} kontrat`);
console.log('\nSON 14 GÜNÜN SİNYALLERİ (A2 ve üstü):'); for (const x of SIN) console.log(`  ${tr(x.t + 3600)} ${x.s.padEnd(16)} ${x.k} giriş ${x.c.toPrecision(5)} · şimdi ${y(x.simdi)} · tepe ${y(x.tepe)} · dip ${y(x.dip)} · ${x.saat} saat`);
console.log('\nŞU AN EN YÜKSEK PUANLI 15 (dipte bekleyen):'); for (const x of ADAY.slice(0, 15)) console.log(`  ${x.s.padEnd(16)} ${(x.k || '·').padEnd(3)} ${x.p.toFixed(2).padStart(6)} · 90g zirvenin %${(100 * x.tepe90).toFixed(0)} · 30g ${(100 * x.r30).toFixed(0)}% · ${x.alpha ? 'Alpha' : '-'} · önceki pompa ${x.oncekiPompa} · ${x.hik.join(', ')}`);
