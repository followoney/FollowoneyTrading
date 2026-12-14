// OKX ↔ birleşik BTC fiyatı karşılaştırması için ham kayıt: borsaların en iyi alış/satış (BBO) akışı.
// Yalnız herkese açık soketler okunur; emir gönderilmez, anahtar gerekmez.
// Her satır: [borsa, alım_ms (yerel, yüksek çözünürlük), borsa_ms, alış, satış]  · işlem satırı: ['T:'+borsa, alım_ms, borsa_ms, fiyat, ±miktar]
// Kullanım: node arastirma/okx_fark/kaydet.mjs [dakika=30]   →  veri/okx_fark/kayit_<zaman>.jsonl
import { createWriteStream, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '../..');
const DAKIKA = Number(process.argv[2] || 30);
mkdirSync(join(KOK, 'veri/okx_fark'), { recursive: true });
const dosya = join(KOK, 'veri/okx_fark', 'kayit_' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.jsonl');
const out = createWriteStream(dosya);
const t0 = performance.timeOrigin;
const simdi = () => +(t0 + performance.now()).toFixed(2);
const say = {};
function yaz(b, te, x, y) { if (!(x > 0) || !(y > 0)) return; out.write(JSON.stringify([b, simdi(), te, x, y]) + '\n'); say[b] = (say[b] || 0) + 1; }
function islem(b, te, p, q) { if (!(p > 0) || !q) return; out.write(JSON.stringify(['T:' + b, simdi(), te, p, q]) + '\n'); say['T:' + b] = (say['T:' + b] || 0) + 1; }

function sok(ad, url, ac, al, ping, aralik) {
  let ws, zam;
  const kur = () => {
    try { ws = new WebSocket(url); } catch (e) { console.error(ad, e.message); setTimeout(kur, 3000); return; }
    ws.onopen = () => { if (ac) ac(ws); if (ping) zam = setInterval(() => { try { ws.send(ping); } catch { /* */ } }, aralik || 20000); };
    ws.onmessage = (ev) => { if (ev.data === 'pong') return; let m; try { m = JSON.parse(ev.data); } catch { return; } try { al(m); } catch (e) { /* */ } };
    ws.onclose = () => { clearInterval(zam); if (!bitti) setTimeout(kur, 2000); };
    ws.onerror = () => { };
  };
  kur();
  return () => { try { ws.close(); } catch { /* */ } };
}
let bitti = false;
const kapat = [];
// OKX vadeli (takas) ve spot: tick-by-tick en iyi fiyat + işlemler
kapat.push(sok('okx', 'wss://ws.okx.com/ws/v5/public', (w) => w.send(JSON.stringify({ op: 'subscribe', args: [
  { channel: 'bbo-tbt', instId: 'BTC-USDT-SWAP' }, { channel: 'bbo-tbt', instId: 'BTC-USDT' }, { channel: 'trades', instId: 'BTC-USDT-SWAP' }] })), (m) => {
  if (!m.arg || !m.data) return;
  for (const d of m.data) {
    if (m.arg.channel === 'bbo-tbt') yaz(m.arg.instId === 'BTC-USDT-SWAP' ? 'okx_swap' : 'okx_spot', +d.ts, +d.bids[0][0], +d.asks[0][0]);
    else islem('okx_swap', +d.ts, +d.px, (d.side === 'buy' ? 1 : -1) * d.sz * 0.01);
  }
}, 'ping', 20000));
// Binance vadeli ve spot
kapat.push(sok('bnf', 'wss://fstream.binance.com/public/ws/btcusdt@bookTicker', null, (m) => { if (m.b) yaz('binance_fut', +m.T || +m.E, +m.b, +m.a); }));
kapat.push(sok('bnfT', 'wss://fstream.binance.com/market/ws/btcusdt@aggTrade', null, (m) => { if (m.e === 'aggTrade') islem('binance_fut', +m.T, +m.p, (m.m ? -1 : 1) * m.q); }));
kapat.push(sok('bns', 'wss://stream.binance.com:9443/ws/btcusdt@bookTicker', null, (m) => { if (m.b) yaz('binance_spot', null, +m.b, +m.a); }));
// Bybit vadeli
kapat.push(sok('byb', 'wss://stream.bybit.com/v5/public/linear', (w) => w.send('{"op":"subscribe","args":["orderbook.1.BTCUSDT"]}'), (m) => {
  if (!m.data || !m.data.b) return;
  if (m.type === 'snapshot' || m.data.b.length || m.data.a.length) { byb.b = m.data.b[0] ? +m.data.b[0][0] : byb.b; byb.a = m.data.a[0] ? +m.data.a[0][0] : byb.a; yaz('bybit_fut', +m.cts || +m.ts, byb.b, byb.a); }
}, '{"op":"ping"}', 20000));
const byb = { b: NaN, a: NaN };
// Bitget vadeli
kapat.push(sok('bg', 'wss://ws.bitget.com/v2/ws/public', (w) => w.send(JSON.stringify({ op: 'subscribe', args: [{ instType: 'USDT-FUTURES', channel: 'books1', instId: 'BTCUSDT' }] })), (m) => {
  if (m.data && m.data[0] && m.data[0].bids) { const d = m.data[0]; yaz('bitget_fut', +d.ts, +d.bids[0][0], +d.asks[0][0]); }
}, 'ping', 25000));
// Coinbase spot (USD)
kapat.push(sok('cb', 'wss://ws-feed.exchange.coinbase.com', (w) => w.send('{"type":"subscribe","product_ids":["BTC-USD"],"channels":["ticker"]}'), (m) => {
  if (m.type === 'ticker' && m.best_bid) yaz('coinbase_spot', Date.parse(m.time), +m.best_bid, +m.best_ask);
}));
// Hyperliquid (DEX)
kapat.push(sok('hl', 'wss://api.hyperliquid.xyz/ws', (w) => w.send('{"method":"subscribe","subscription":{"type":"l2Book","coin":"BTC"}}'), (m) => {
  if (m.channel === 'l2Book' && m.data && m.data.levels) yaz('hyperliquid', +m.data.time, +m.data.levels[0][0].px, +m.data.levels[1][0].px);
}, '{"method":"ping"}', 50000));

const bas = Date.now();
const durum = setInterval(() => console.log(((Date.now() - bas) / 60000).toFixed(1) + ' dk', JSON.stringify(say)), 60000);
setTimeout(() => {
  bitti = true; clearInterval(durum); kapat.forEach((f) => f()); out.end();
  console.log('BİTTİ', dosya, JSON.stringify(say));
  setTimeout(() => process.exit(0), 1500);
}, DAKIKA * 60000);
console.log('kayıt başladı →', dosya);
