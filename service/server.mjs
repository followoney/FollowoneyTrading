// LIE V4 yerel servis: canlı (REAL) / günlük tekrar (REPLAY) / sentetik (DEMO) + dashboard.
// YALNIZ OKUMA: borsalara emir gönderilmez, API anahtarı kullanılmaz. Kararlar PAPER/SIGNAL'dir.
//
// node service/server.mjs                     -> canlı, http://localhost:8787
// node service/server.mjs --mode replay --speed 30
// node service/server.mjs --mode demo
// node service/server.mjs --no-dashboard      -> yalnız kayıt + tahmin
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Journal, listJournalFiles, readJournal } from '../lib/journal.mjs';
import { Pipeline, loadModel } from '../lib/pipeline.mjs';
import { BinanceUsdmLive } from '../adapters/binance_usdm.mjs';
import { HyperliquidLive } from '../adapters/hyperliquid.mjs';
import { DemoFeed } from './demo_feed.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const MODE = arg('--mode', 'live');
const PORT = Number(arg('--port', process.env.PORT || 8787));
const SPEED = Number(arg('--speed', 30));
const ORIGIN = MODE === 'live' ? 'REAL' : MODE === 'replay' ? 'REPLAY' : 'DEMO';
const log = (s) => console.log(new Date().toISOString(), s);

const modelPath = join(KOK, 'data', 'results', 'model-latest.json');
const model = existsSync(modelPath) ? loadModel(JSON.parse(readFileSync(modelPath, 'utf8'))) : null;
log(model ? `model yüklendi: ${model.version}` : 'model yok (önce: npm run backtest) — tahminler NO DATA');

const liveDir = join(KOK, 'data', 'live');
mkdirSync(liveDir, { recursive: true });
const eventFile = join(liveDir, `events-${ORIGIN}-${new Date().toISOString().slice(0, 10)}.jsonl`);
const onEvent = (e) => appendFileSync(eventFile, JSON.stringify(e) + '\n'); // değişmez tahmin/sonuç kaydı

async function seedBars() {
  // Isınma için REST 1m mumları (taker alış hacmi -> ub, kalan -> us). İşlem penceresi (w) yok: işaretlidir.
  try {
    const res = await fetch('https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1m&limit=400', { signal: AbortSignal.timeout(15000) });
    const k = await res.json();
    const now = Date.now();
    return k.filter((x) => x[6] < now).map((x) => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], n: x[8], ub: +x[10], us: +x[7] - +x[10], w: null, origin: 'SEED' }));
  } catch (e) {
    log('ısınma mumları alınamadı: ' + e.message);
    return [];
  }
}

let pipe;
let feed = { status: 'başlıyor' };

async function start() {
  if (MODE === 'live') {
    pipe = new Pipeline({ origin: ORIGIN, model, seedBars: await seedBars(), onEvent });
    const journal = new Journal(join(KOK, 'data', 'journal'));
    const onRaw = (rec) => { journal.write(rec); pipe.ingest(rec); };
    const bn = new BinanceUsdmLive({ onRaw, log });
    const hl = new HyperliquidLive({ onRaw, log });
    bn.start();
    hl.start();
    setInterval(() => pipe.tick(Date.now()), 250);
    feed = { status: 'canlı', journal: () => journal.count };
    process.on('SIGINT', () => { bn.stop(); hl.stop(); journal.close(); setTimeout(() => process.exit(0), 300); });
  } else if (MODE === 'replay') {
    pipe = new Pipeline({ origin: ORIGIN, model, onEvent });
    const files = listJournalFiles(join(KOK, 'data', 'journal'));
    feed = { status: 'tekrar oynatılıyor', files: files.map((f) => f.name), speed: SPEED };
    (async () => {
      let wall0 = null, sim0 = null;
      for await (const rec of readJournal(files)) {
        if (wall0 === null) { wall0 = Date.now(); sim0 = rec.r; }
        const due = wall0 + (rec.r - sim0) / SPEED;
        const wait = due - Date.now();
        if (wait > 5) await new Promise((r) => setTimeout(r, wait));
        pipe.ingest(rec);
      }
      feed.status = 'tekrar bitti';
      log('tekrar oynatma bitti');
    })();
  } else {
    pipe = new Pipeline({ origin: ORIGIN, model, onEvent });
    const demo = new DemoFeed((rec) => pipe.ingest(rec));
    demo.start();
    setInterval(() => pipe.tick(Date.now()), 250);
    feed = { status: 'DEMO (sentetik)' };
  }
}

function stateJSON() {
  const s = pipe.state();
  // ağır alanları kırp
  for (const v of Object.keys(s.frames)) {
    const f = s.frames[v];
    if (f?.book?.ladder) f.book.ladder = { bids: f.book.ladder.bids.slice(0, 25), asks: f.book.ladder.asks.slice(0, 25) };
  }
  s.lpe = s.lpe.filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map((x) => ({ ts: x.ts, lpe: x.lpe, band: x.band, slope: x.slope, accel: x.accel, state: x.state }));
  s.forecasts = s.forecasts.map((f) => ({ ...f, exec: f.exec ? { long: f.exec.long, short: f.exec.short, costBp: f.exec.costBp } : null }));
  s.server = { mode: MODE, feed: { ...feed, journal: typeof feed.journal === 'function' ? feed.journal() : undefined }, paperOnly: true, liveOrders: 'KAPALI', serverTime: Date.now() };
  return JSON.stringify(s);
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const send = () => { if (pipe) res.write(`data: ${stateJSON()}\n\n`); };
    send();
    const t = setInterval(send, 1000);
    req.on('close', () => clearInterval(t));
    return;
  }
  if (url.pathname === '/api/state') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(pipe ? stateJSON() : '{}');
  }
  if (url.pathname === '/api/backtest') {
    const p = join(KOK, 'data', 'results', 'backtest-latest.json');
    res.writeHead(existsSync(p) ? 200 : 404, { 'Content-Type': MIME['.json'] });
    return res.end(existsSync(p) ? readFileSync(p) : JSON.stringify({ status: 'UNTESTED', reason: 'backtest çalıştırılmadı' }));
  }
  if (url.pathname === '/api/replay') {
    const p = join(KOK, 'data', 'replay', 'replay-latest.json');
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(existsSync(p) ? JSON.stringify(JSON.parse(readFileSync(p, 'utf8')).summary) : '{}');
  }
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const p = join(KOK, 'demo', file);
  if (!p.startsWith(join(KOK, 'demo')) || !existsSync(p)) { res.writeHead(404); return res.end('yok'); }
  res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
});

await start();
if (!process.argv.includes('--no-dashboard')) {
  server.listen(PORT, () => log(`LIE V4 dashboard: http://localhost:${PORT}  (mod: ${ORIGIN})`));
}
