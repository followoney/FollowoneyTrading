// FONLAMA ORANI geçmişi — bütün kontratlar (işlemde + listeden çıkmış), son GUN gün. data/patlama/fon/<SEMBOL>.json = [[t(sn), oran], …]
// Binance sınırı: bu uç için 5 dakikada 500 istek → istekler arası 650 ms. Artımlı.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, liste } from './ortak.mjs';
const FK = join(KOK, 'fon'); mkdirSync(FK, { recursive: true });
const GUN = +process.argv[2] || 730, bekle = (ms) => new Promise((s) => setTimeout(s, ms));
async function al(u) { for (let d = 0; d < 5; d++) { try { const r = await fetch(u); if (r.status === 429 || r.status === 418) { await bekle(70000); continue; } const j = await r.json(); return Array.isArray(j) ? j : []; } catch (e) { await bekle(3000); } } return []; }
const L = liste(); let k = 0;
for (const m of L) {
  const f = join(FK, m.s + '.json'), M = new Map(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);
  let bas = M.size ? Math.max(...M.keys()) * 1000 + 1 : Date.now() - GUN * 86400000;
  for (;;) {
    const j = await al(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${m.s}&startTime=${bas}&limit=1000`); await bekle(650);
    if (!j.length) break; for (const x of j) M.set(Math.floor(x.fundingTime / 1000), +x.fundingRate);
    if (j.length < 1000) break; bas = j[j.length - 1].fundingTime + 1;
  }
  writeFileSync(f, JSON.stringify([...M.entries()].sort((a, b) => a[0] - b[0])));
  if (++k % 50 === 0) console.log(k + '/' + L.length);
}
console.log('bitti', k);
