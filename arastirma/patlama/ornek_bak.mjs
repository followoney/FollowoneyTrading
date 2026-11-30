// GÖSTERİM (kanıt değil): ön kayıtlı kurallar EVAA ve FIGHT'ta hangi saatte, hangi fiyattan yanardı; sonra fiyat nereye gitti.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { liste, oku, hesapla, btcHarita } from '../../tarama/ortak.mjs';
const OK = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'belgeler', 'muhurler', 'on_kayit.json'), 'utf8'));
const K = OK.kurallar.filter((k) => /^R[2-5]/.test(k.ad)).map((k) => ({ ad: k.ad.slice(0, 2), f: new Function('x', 'return ' + k.kosul + ';') }));
const BTC = btcHarita(), L = liste(), tarih = (t) => new Date(t * 1000).toISOString().slice(5, 16).replace('T', ' ');
for (const s of process.argv.slice(2)) {
  const m = L.find((x) => x.s === s), D = oku(s), X = hesapla(D, m, BTC).filter((x) => x.t >= Date.parse('2026-10-20T00:00:00Z') / 1000);
  console.log(`\n== ${s} (son fiyat ${D.c[D.say - 1].toPrecision(4)})`);
  let son = -Infinity;
  for (const x of X) {
    const yan = K.filter((k) => k.f(x)).map((k) => k.ad); if (!yan.length) continue;
    if (x.t - son < 6 * 3600) { son = x.t; continue; } son = x.t; // 6 saat içinde tekrar edeni gizle
    let tepe = 0; for (let k = x.i + 1; k <= Math.min(D.say - 1, x.i + 168); k++) tepe = Math.max(tepe, D.h[k]);
    let dip = Infinity; for (let k = x.i + 1; k <= Math.min(D.say - 1, x.i + 72); k++) dip = Math.min(dip, D.l[k]);
    console.log(`${tarih(x.t + 3600)} kapanış ${x.c.toPrecision(4).padStart(8)} · ${yan.join(',').padEnd(11)} · hacim×${x.vk1.toFixed(0).padStart(4)} · saat ${(100 * x.r1).toFixed(1).padStart(5)}% · sonraki 7g tepe ×${(tepe / x.c).toFixed(2)} · 3g dip ${(100 * (dip / x.c - 1)).toFixed(0)}%`);
  }
}
