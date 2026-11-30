// BINANCE ALPHA VERİSİ — Alpha'daki BÜTÜN coinler (vadelisi olmayanlar ve kapananlar dahil): 1 saatlik mumlar listelenmeden bu yana.
// Kaynak: Binance'in herkese açık Alpha uçları (bapi/defi/v1/public/alpha-trade/klines). Mumda alıcı/satıcı ayrımı YOK (alanlar eşit gelir).
// Dosya: data/alpha/<ALPHA_n>_1h.bin = Float64 [t(sn), o, h, l, c, hacim(USD), işlem sayısı, 0] × mum. Liste: data/alpha/liste.json
// (sembol, ad, zincir, sözleşme, listelenme, sahip sayısı, likidite, piyasa değeri, dolaşım, vadelisi var mı, kapalı mı — BUGÜNKÜ değerler).
// Saniyede en çok ≈ 3 istek. Artımlı. Kullanım: node replay/patlama/veri_alpha.mjs
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from './ortak.mjs';
const AK = join(KOK, '..', 'alpha'), API = 'https://www.binance.com/bapi/defi/v1/public', bekle = (ms) => new Promise((s) => setTimeout(s, ms));
mkdirSync(AK, { recursive: true });
async function al(u) { for (let d = 0; d < 6; d++) { try { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (r.status === 429 || r.status === 418) { await bekle(60000); continue; } const j = await r.json(); if (j && j.data !== undefined) return j.data; await bekle(2000); } catch (e) { await bekle(3000); } } return null; }
const T = await al(`${API}/wallet-direct/buw/wallet/cex/alpha/all/token/list`); if (!T) { console.log('liste alınamadı'); process.exit(1); }
const L = T.filter((x) => x.alphaId).map((x) => ({ id: x.alphaId, s: x.symbol, ad: x.name, zincir: x.chainName, adres: x.contractAddress, bas: Math.floor((+x.listingTime || 0) / 1000), sahip: +x.holders || null, likidite: +x.liquidity || null, mcap: +x.marketCap || null, fdv: +x.fdv || null, dolasim: +x.circulatingSupply && +x.totalSupply ? +x.circulatingSupply / +x.totalSupply : null, vadeli: !!x.listingCex, kapali: !!x.offline || !!x.fullyDelisted, hacim24: +x.volume24h || 0, islem24: +x.count24h || 0, etiket: x.hotTag || null, an: Date.now() }));
writeFileSync(join(AK, 'liste.json'), JSON.stringify(L));
console.log('Alpha coin', L.length, '· kapalı', L.filter((x) => x.kapali).length, '· vadelisi olan', L.filter((x) => x.vadeli).length);
const su = Date.now(); let bitti = 0, mum = 0;
for (const x of L) {
  const f = join(AK, `${x.id}_1h.bin`); let bas = Math.max(x.bas * 1000 - 3600000, Date.parse('2024-01-01'));
  if (existsSync(f) && statSync(f).size >= 64) { const b = readFileSync(f); bas = (b.readDoubleLE(b.length - 64) + 3600) * 1000; }
  for (let k = 0; k < 40 && bas < su - 3600000; k++) {
    const j = await al(`${API}/alpha-trade/klines?symbol=${x.id}USDT&interval=1h&limit=1000&startTime=${bas}`); await bekle(330);
    if (!j || !j.length) break;
    const y = j.filter((r) => +r[6] < su); if (!y.length) break;
    const buf = Buffer.alloc(y.length * 64); y.forEach((r, i) => [+r[0] / 1000, +r[1], +r[2], +r[3], +r[4], +r[7], +r[8], 0].forEach((v, q) => buf.writeDoubleLE(v, (i * 8 + q) * 8)));
    appendFileSync(f, buf); mum += y.length; bas = +y[y.length - 1][0] + 3600000; if (j.length < 1000) break;
  }
  if (++bitti % 50 === 0) console.log(`${bitti}/${L.length} coin · ${mum} mum`);
}
console.log('bitti ·', mum, 'mum');
