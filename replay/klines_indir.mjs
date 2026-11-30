// Binance resmî arşivinden aylık BTCUSDT USDⓈ-M 1m mumları (strateji araştırması için hafif veri).
// Çıktı: data/history/klines-1m/BTCUSDT-1m-YYYY-MM.jsonl  {t(sn),o,h,l,c,v}
// Kullanım: node replay/klines_indir.mjs [--ay 12]
import { mkdirSync, existsSync, writeFileSync, createWriteStream, statSync, openSync, readSync, closeSync, createReadStream, unlinkSync, readFileSync } from 'node:fs';
import { createInflateRaw } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { sha256File } from '../lib/util.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(KOK, 'data', 'history', 'klines-1m');
const AY = Number(process.argv.includes('--ay') ? process.argv[process.argv.indexOf('--ay') + 1] : 12);

function zipAc(path) {
  const size = statSync(path).size, fd = openSync(path, 'r');
  const tl = Math.min(size, 65557), tail = Buffer.alloc(tl);
  readSync(fd, tail, 0, tl, size - tl);
  let e = -1;
  for (let i = tl - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  const cd = Buffer.alloc(46); readSync(fd, cd, 0, 46, tail.readUInt32LE(e + 16));
  const cs = cd.readUInt32LE(20), lho = cd.readUInt32LE(42);
  const lh = Buffer.alloc(30); readSync(fd, lh, 0, 30, lho); closeSync(fd);
  const st = lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  return createReadStream(path, { start: st, end: st + cs - 1 }).pipe(createInflateRaw());
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  const simdi = new Date();
  const manifest = { kaynak: 'data.binance.vision futures/um/monthly/klines BTCUSDT 1m', aylar: {} };
  for (let k = AY; k >= 1; k--) {
    const d = new Date(Date.UTC(simdi.getUTCFullYear(), simdi.getUTCMonth() - k, 1));
    const ym = d.toISOString().slice(0, 7);
    const out = join(DIR, `BTCUSDT-1m-${ym}.jsonl`);
    if (existsSync(out)) { console.log(ym, 'var'); continue; }
    const url = `https://data.binance.vision/data/futures/um/monthly/klines/BTCUSDT/1m/BTCUSDT-1m-${ym}.zip`;
    const zip = out + '.zip';
    const res = await fetch(url, { signal: AbortSignal.timeout(180000) });
    if (!res.ok) { console.log(ym, 'yok', res.status); continue; }
    await pipeline(Readable.fromWeb(res.body), createWriteStream(zip));
    const sha = await sha256File(zip);
    const w = createWriteStream(out);
    let n = 0;
    for await (const line of createInterface({ input: zipAc(zip), crlfDelay: Infinity })) {
      if (!line || line.charCodeAt(0) > 57) continue;
      const c = line.split(',');
      w.write(JSON.stringify({ t: Number(c[0]) / 1000, o: +c[1], h: +c[2], l: +c[3], c: +c[4], v: +c[7] }) + '\n');
      n++;
    }
    await new Promise((r) => w.end(r));
    unlinkSync(zip);
    manifest.aylar[ym] = { mum: n, sha256: sha };
    console.log(ym, n, 'mum');
  }
  const mp = join(DIR, 'manifest.json');
  const eski = existsSync(mp) ? JSON.parse(readFileSync(mp, 'utf8')) : { aylar: {} };
  writeFileSync(mp, JSON.stringify({ ...manifest, aylar: { ...eski.aylar, ...manifest.aylar } }, null, 2));
}
main();
