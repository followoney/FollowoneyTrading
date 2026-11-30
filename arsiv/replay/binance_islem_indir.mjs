// Binance vadeli herkese açık birleşik işlemleri (aggTrades) REST'ten indirir — duvar kaydının işlem akışı boş kalan saatleri için.
// Yalnız herkese açık veri; anahtar yok. Hız sınırı: çağrı başına ağırlık 20, dakikada 2400 → çağrılar arası 550 ms.
// Kayıt → data/history/duvar_kayit/islem/<SEMBOL>.jsonl, satır = [T (Binance ms), fiyat, adet, alıcı maker mı (1 = satış agresif)]
// Kullanım: node replay/binance_islem_indir.mjs <başlangıç ISO> <bitiş ISO> [SEMBOL ...]
import { appendFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(KOK, 'data', 'history', 'duvar_kayit', 'islem'); mkdirSync(DIR, { recursive: true });
const bas = Date.parse(process.argv[2]), bit = Date.parse(process.argv[3]);
const SEM = process.argv.length > 4 ? process.argv.slice(4) : ['BTCUSDT', 'SOLUSDT'];
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function getir(u) {
  for (let k = 0; k < 8; k++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(15000) });
      if (r.status === 429 || r.status === 418) { await bekle(60000); continue; }
      if (!r.ok) { await bekle(3000); continue; }
      return await r.json();
    } catch { await bekle(3000); }
  }
  throw new Error('indirilemedi ' + u);
}
for (const s of SEM) {
  const f = join(DIR, s + '.jsonl');
  let sonId = null, t = bas;
  if (existsSync(f)) { const L = readFileSync(f, 'utf8').trim().split('\n'); const x = JSON.parse(L[L.length - 1]); sonId = x[4]; t = x[0]; }
  if (sonId === null) { const j = await getir(`https://fapi.binance.com/fapi/v1/aggTrades?symbol=${s}&startTime=${bas}&endTime=${bas + 3600000}&limit=1`); sonId = j[0].a - 1; }
  let n = 0;
  while (t < bit) {
    const j = await getir(`https://fapi.binance.com/fapi/v1/aggTrades?symbol=${s}&fromId=${sonId + 1}&limit=1000`);
    if (!j.length) break;
    const satir = j.filter((x) => x.T <= bit).map((x) => JSON.stringify([x.T, +x.p, +x.q, x.m ? 1 : 0, x.a])).join('\n');
    if (satir) appendFileSync(f, satir + '\n');
    sonId = j[j.length - 1].a; t = j[j.length - 1].T; n += j.length;
    if (n % 50000 < 1000) console.log(s, new Date(t).toISOString(), n);
    await bekle(550);
  }
  console.log(s, 'bitti', n, 'işlem');
}
