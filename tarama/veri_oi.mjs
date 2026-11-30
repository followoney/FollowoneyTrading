// AÇIK POZİSYON (OI) — Binance yalnız son 30 günü verir. İşlemdeki her kontrat için 1 saatlik toplam açık pozisyon (USD).
// Dosya: veri/patlama/oi/<SEMBOL>.json = [[t(sn), oiUSD], …]. Var olan kayıtlarla birleştirilir (zamanla geçmiş birikir).
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, liste } from './ortak.mjs';
const OK = join(KOK, 'oi'); mkdirSync(OK, { recursive: true });
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
async function al(u) { for (let d = 0; d < 5; d++) { try { const r = await fetch(u); if (r.status === 429 || r.status === 418) { await bekle(60000); continue; } const j = await r.json(); if (Array.isArray(j)) return j; return []; } catch (e) { await bekle(3000); } } return []; }
const L = liste().filter((x) => x.durum === 'TRADING'); let k = 0;
for (const m of L) {
  const f = join(OK, m.s + '.json'), M = new Map(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);
  let bit = Date.now();
  for (let q = 0; q < 2; q++) {
    const j = await al(`https://fapi.binance.com/futures/data/openInterestHist?symbol=${m.s}&period=1h&limit=500&endTime=${bit}`);
    if (!j.length) break; for (const x of j) M.set(x.timestamp / 1000, +x.sumOpenInterestValue); bit = j[0].timestamp - 1; await bekle(350);
  }
  writeFileSync(f, JSON.stringify([...M.entries()].sort((a, b) => a[0] - b[0])));
  if (++k % 100 === 0) console.log(k + '/' + L.length);
}
console.log('bitti', k);
