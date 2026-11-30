// Binance resmî geçmiş verisi (data.binance.vision) -> 1 dakikalık özellik çubukları.
// GERÇEK veri: USDⓈ-M BTCUSDT aggTrades + bookDepth (±% derinlik, 30 sn) + 1m klines (çapraz kontrol).
// Tarihsel arşivde L1 kotasyon (bookTicker) ve artımlı L2 yok: L1 OFI / kuyruk tepkisi bu veriyle TEST EDİLEMEZ.
//
// Kullanım: node replay/binance_history.mjs [--from 2026-10-07] [--to 2026-11-20] [--keep-raw]
import { mkdirSync, existsSync, writeFileSync, readFileSync, createWriteStream, createReadStream, openSync, readSync, closeSync, statSync, unlinkSync } from 'node:fs';
import { createInflateRaw } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { sha256File } from '../lib/util.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(KOK, 'data', 'history', 'raw');
const BARS = join(KOK, 'data', 'history', 'bars');
const MANIFEST = join(KOK, 'data', 'history', 'manifest.json');
const BASE = 'https://data.binance.vision/data/futures/um/daily';

export const FEATURE_CUTOFF_MS = 50;      // işlem T + 50 ms'de bilinir varsayımı (ağ gecikmesi)
export const BOOKDEPTH_KNOWN_MS = 1000;   // bookDepth anlık görüntüsü zaman damgasından 1 sn sonra bilinir varsayımı
export const LATENCIES = [0, 100, 500, 2000];
export const WINDOWS = [5, 15, 30];

function argv(name, def) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : def;
}

function gunler(from, to) {
  const out = [];
  for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 86400000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

async function indir(url, hedef) {
  if (existsSync(hedef)) return 'cache';
  const res = await fetch(url, { signal: AbortSignal.timeout(300000) });
  if (res.status === 404) return 'missing';
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(hedef + '.part'));
  const { renameSync } = await import('node:fs');
  renameSync(hedef + '.part', hedef);
  return 'downloaded';
}

/** Tek dosyalı zip'in deflate verisini akış olarak açar (merkezi dizinden boyutları okur). */
function zipStream(path) {
  const size = statSync(path).size;
  const fd = openSync(path, 'r');
  const tailLen = Math.min(size, 65557);
  const tail = Buffer.alloc(tailLen);
  readSync(fd, tail, 0, tailLen, size - tailLen);
  let eocd = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip EOCD bulunamadı: ' + path);
  const cdOffset = tail.readUInt32LE(eocd + 16);
  const cd = Buffer.alloc(46);
  readSync(fd, cd, 0, 46, cdOffset);
  if (cd.readUInt32LE(0) !== 0x02014b50) throw new Error('zip merkezi dizin hatalı: ' + path);
  const method = cd.readUInt16LE(10);
  const csize = cd.readUInt32LE(20);
  const lho = cd.readUInt32LE(42);
  const lh = Buffer.alloc(30);
  readSync(fd, lh, 0, 30, lho);
  const start = lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  closeSync(fd);
  const raw = createReadStream(path, { start, end: start + csize - 1 });
  if (method === 0) return raw;
  if (method !== 8) throw new Error('desteklenmeyen zip sıkıştırması ' + method);
  return raw.pipe(createInflateRaw());
}

async function* satirlar(path) {
  const rl = createInterface({ input: zipStream(path), crlfDelay: Infinity });
  for await (const line of rl) if (line) yield line;
}

/** bookDepth: her anlık görüntü için ±% bant imbalansı */
async function bookDepthOku(path) {
  const snaps = [];
  let cur = null;
  for await (const line of satirlar(path)) {
    if (line.startsWith('timestamp')) continue;
    const [ts, pct, , notional] = line.split(',');
    const t = Date.parse(ts.replace(' ', 'T') + 'Z');
    if (!cur || cur.t !== t) {
      cur = { t, n: {} };
      snaps.push(cur);
    }
    cur.n[Number(pct)] = Number(notional);
  }
  return snaps.map((s) => {
    const f = (k) => {
      const b = s.n[-k], a = s.n[k];
      return b > 0 && a > 0 ? (b - a) / (b + a) : null;
    };
    return { t: s.t, imb1: f(1), imb2: f(2), imb5: f(5), b1: s.n[-1] ?? null, a1: s.n[1] ?? null };
  });
}

async function klinesOku(path) {
  const m = new Map();
  for await (const line of satirlar(path)) {
    if (line.startsWith('open_time')) continue;
    const c = line.split(',');
    m.set(Number(c[0]), { o: +c[1], h: +c[2], l: +c[3], c: +c[4], n: +c[8] });
  }
  return m;
}

/** aggTrades -> 1m çubuklar + çubuk kapanışında 5/15/30 sn pencereler + gecikmeli giriş fiyatları */
async function aggTradesIsle(path, gunBas, depth) {
  const bars = [];
  const gunSon = gunBas + 86400000;
  let bar = null;
  const pencere = []; // son 30 sn işlemleri [T, side(1 alış,-1 satış), usd]
  const bekleyen = []; // {bar, L, hedef}
  let satir = 0, oncekiId = null, sirasiz = 0, tekrar = 0;
  let di = 0; // depth imleci

  const kapat = (b) => {
    const barEnd = b.t + 60000;
    const cutoff = barEnd - FEATURE_CUTOFF_MS;
    b.w = {};
    for (const w of WINDOWS) {
      let ub = 0, us = 0, n = 0;
      const bas = cutoff - w * 1000;
      for (const [T, s, usd] of pencere) {
        if (T > bas && T <= cutoff) {
          if (s > 0) ub += usd; else us += usd;
          n++;
        }
      }
      b.w[w] = [+ub.toFixed(2), +us.toFixed(2), n];
    }
    // derinlik: barEnd anında BİLİNEN en son anlık görüntü (ts + 1 sn <= barEnd)
    while (di + 1 < depth.length && depth[di + 1].t + BOOKDEPTH_KNOWN_MS <= barEnd) di++;
    const d = depth[di];
    b.bd = d && d.t + BOOKDEPTH_KNOWN_MS <= barEnd ? { ts: d.t, imb1: d.imb1, imb2: d.imb2, imb5: d.imb5, b1: d.b1, a1: d.a1 } : null;
    b.pa = {};
    for (const L of LATENCIES) bekleyen.push({ b, L, hedef: barEnd + L });
    b.ub = +b.ub.toFixed(2);
    b.us = +b.us.toFixed(2);
    bars.push(b);
  };

  for await (const line of satirlar(path)) {
    if (line.charCodeAt(0) > 57) continue; // başlık satırı
    const c = line.split(',');
    const id = Number(c[0]);
    const price = Number(c[1]);
    const qty = Number(c[2]);
    const T = Number(c[5]);
    const side = c[6] === 'true' ? -1 : 1; // alıcı maker ise agresör satıcıdır
    satir++;
    if (oncekiId !== null) {
      if (id === oncekiId) { tekrar++; continue; }
      if (id < oncekiId) { sirasiz++; continue; }
    }
    oncekiId = id;
    for (let i = bekleyen.length - 1; i >= 0; i--) {
      if (T >= bekleyen[i].hedef) {
        bekleyen[i].b.pa[bekleyen[i].L] = price;
        bekleyen.splice(i, 1);
      }
    }
    const bt = T - (T % 60000);
    if (!bar || bt !== bar.t) {
      if (bar) kapat(bar);
      bar = { t: bt, o: price, h: price, l: price, c: price, n: 0, ub: 0, us: 0, firstId: id, lastId: id };
    }
    bar.h = Math.max(bar.h, price);
    bar.l = Math.min(bar.l, price);
    bar.c = price;
    bar.n++;
    bar.lastId = id;
    const usd = price * qty;
    if (side > 0) bar.ub += usd; else bar.us += usd;
    pencere.push([T, side, usd]);
    while (pencere.length && pencere[0][0] < T - 31000) pencere.shift();
  }
  if (bar) kapat(bar);
  return { bars: bars.filter((b) => b.t >= gunBas && b.t < gunSon), satir, sirasiz, tekrar, bekleyen: bekleyen.length };
}

async function gunIsle(gun, keepRaw, manifest) {
  const dosyalar = {
    aggTrades: [`${BASE}/aggTrades/BTCUSDT/BTCUSDT-aggTrades-${gun}.zip`, join(RAW, `BTCUSDT-aggTrades-${gun}.zip`)],
    bookDepth: [`${BASE}/bookDepth/BTCUSDT/BTCUSDT-bookDepth-${gun}.zip`, join(RAW, `BTCUSDT-bookDepth-${gun}.zip`)],
    klines: [`${BASE}/klines/BTCUSDT/1m/BTCUSDT-1m-${gun}.zip`, join(RAW, `BTCUSDT-1m-${gun}.zip`)]
  };
  const kayit = { day: gun, files: {} };
  for (const [k, [url, hedef]] of Object.entries(dosyalar)) {
    const st = await indir(url, hedef);
    if (st === 'missing') {
      kayit.files[k] = { status: 'MISSING' };
      continue;
    }
    kayit.files[k] = { name: url.split('/').pop(), bytes: statSync(hedef).size, sha256: await sha256File(hedef) };
  }
  if (kayit.files.aggTrades.status === 'MISSING') {
    kayit.status = 'MISSING_AGGTRADES';
    return kayit;
  }
  const depth = kayit.files.bookDepth.status === 'MISSING' ? [] : await bookDepthOku(dosyalar.bookDepth[1]);
  const kl = kayit.files.klines.status === 'MISSING' ? new Map() : await klinesOku(dosyalar.klines[1]);
  const gunBas = Date.parse(gun + 'T00:00:00Z');
  const r = await aggTradesIsle(dosyalar.aggTrades[1], gunBas, depth);
  // çapraz kontrol: kendi OHLC'miz ile resmî 1m mum
  let uyumsuz = 0;
  for (const b of r.bars) {
    const k = kl.get(b.t);
    if (k && (Math.abs(k.c - b.c) > 1e-9 || Math.abs(k.h - b.h) > 1e-9 || Math.abs(k.l - b.l) > 1e-9)) uyumsuz++;
  }
  const out = createWriteStream(join(BARS, `BTCUSDT-${gun}.jsonl`));
  for (const b of r.bars) out.write(JSON.stringify(b) + '\n');
  await new Promise((res) => out.end(res));
  Object.assign(kayit, {
    status: 'OK', rows: r.satir, bars: r.bars.length, depthSnapshots: depth.length,
    duplicateTrades: r.tekrar, outOfOrderTrades: r.sirasiz, klineMismatch: uyumsuz, klineBars: kl.size
  });
  if (!keepRaw) for (const [, hedef] of Object.values(dosyalar)) if (existsSync(hedef)) unlinkSync(hedef);
  return kayit;
}

async function main() {
  mkdirSync(RAW, { recursive: true });
  mkdirSync(BARS, { recursive: true });
  const dun = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const to = argv('--to', dun);
  const from = argv('--from', new Date(Date.parse(to) - 44 * 86400000).toISOString().slice(0, 10));
  const keepRaw = process.argv.includes('--keep-raw');
  const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { source: BASE, market: 'BTCUSDT USDⓈ-M perpetual', origin: 'REAL', days: {} };
  manifest.assumptions = { FEATURE_CUTOFF_MS, BOOKDEPTH_KNOWN_MS, LATENCIES, WINDOWS };
  for (const gun of gunler(from, to)) {
    if (manifest.days[gun]?.status === 'OK' && existsSync(join(BARS, `BTCUSDT-${gun}.jsonl`))) {
      console.log(gun, 'zaten işlendi');
      continue;
    }
    const t0 = Date.now();
    try {
      manifest.days[gun] = await gunIsle(gun, keepRaw, manifest);
      const k = manifest.days[gun];
      console.log(gun, k.status, `${k.bars ?? 0} çubuk, ${k.rows ?? 0} işlem, derinlik ${k.depthSnapshots ?? 0}, mum uyumsuz ${k.klineMismatch ?? '-'}, ${((Date.now() - t0) / 1000).toFixed(1)} sn`);
    } catch (err) {
      manifest.days[gun] = { day: gun, status: 'ERROR', error: String(err.message || err) };
      console.log(gun, 'HATA', err.message);
    }
    manifest.updatedAt = new Date().toISOString();
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
