// 12 aylık GERÇEK emir defteri + akış verisi (Binance resmî arşivi, data.binance.vision, USDⓈ-M BTCUSDT):
//   1) aylık 1m mumlar + alıcı (taker buy) hacmi + işlem sayısı  -> data/history/akis/klines/BTCUSDT-1m-YYYY-MM.jsonl
//      {t (sn), o,h,l,c, q (USD hacim), tb (agresif ALIŞ USD), n (işlem sayısı)}
//   2) günlük bookDepth (±%1..5 kümülatif derinlik, ~30 sn) -> dakika sonu anlık görüntüsü
//      -> data/history/akis/derinlik/BTCUSDT-YYYY-MM-DD.jsonl  {t (sn, dakika başı), b1,a1,b2,a2,b3,a3,b5,a5 (USD)}
//      Not: dakika t'nin değeri o dakikanın SONUNA kadar bilinen son görüntüdür (geleceğe bakmaz).
//   3) günlük metrics (5 dk): açık pozisyon (OI), üst trader / genel long-short oranı, taker alış/satış oranı
//      -> data/history/akis/metrik/BTCUSDT-YYYY-MM-DD.jsonl  {t (sn), oi (BTC), oiv (USD), ls_ust, ls_genel, taker}
// Kullanım: node replay/akis_indir.mjs [--gun 365] [--sembol ETHUSDT] [--yalniz-mum]
import { mkdirSync, existsSync, writeFileSync, createWriteStream, statSync, openSync, readSync, closeSync, createReadStream, unlinkSync } from 'node:fs';
import { createInflateRaw } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, v) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : v);
const S = arg('--sembol', 'BTCUSDT'), YALNIZ_MUM = process.argv.includes('--yalniz-mum');
// BTC: data/history/akis ; diğer semboller ayrı klasörde (karışmasın): data/history/sembol/<S>
const DIR = S === 'BTCUSDT' ? join(KOK, 'data', 'history', 'akis') : join(KOK, 'data', 'history', 'sembol', S);
const GUN = Number(arg('--gun', 365));
const B = 'https://data.binance.vision/data/futures/um';

function zipAc(path) {
  const size = statSync(path).size, fd = openSync(path, 'r');
  const tl = Math.min(size, 65557), tail = Buffer.alloc(tl);
  readSync(fd, tail, 0, tl, size - tl);
  let e = -1;
  for (let i = tl - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  const cd = Buffer.alloc(46); readSync(fd, cd, 0, 46, tail.readUInt32LE(e + 16));
  const cs = cd.readUInt32LE(20), lho = cd.readUInt32LE(42), yontem = cd.readUInt16LE(10);
  const lh = Buffer.alloc(30); readSync(fd, lh, 0, 30, lho); closeSync(fd);
  const st = lho + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
  const s = createReadStream(path, { start: st, end: st + cs - 1 });
  return yontem === 0 ? s : s.pipe(createInflateRaw());
}
async function indir(url, hedef) {
  for (let deneme = 0; deneme < 3; deneme++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (res.status === 404) return false;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      await pipeline(Readable.fromWeb(res.body), createWriteStream(hedef));
      return true;
    } catch (e) { if (deneme === 2) throw e; await new Promise((r) => setTimeout(r, 2000 * (deneme + 1))); }
  }
  return false;
}
async function satirlar(zip, f) {
  for await (const line of createInterface({ input: zipAc(zip), crlfDelay: Infinity })) {
    if (!line || line.charCodeAt(0) > 57) continue; // başlık satırı
    f(line.split(','));
  }
}

async function klinesAy(ym) {
  const out = join(DIR, 'klines', `${S}-1m-${ym}.jsonl`);
  if (existsSync(out)) return 'var';
  const zip = out + '.zip';
  if (!(await indir(`${B}/monthly/klines/${S}/1m/${S}-1m-${ym}.zip`, zip))) return 'yok';
  const w = createWriteStream(out); let n = 0;
  await satirlar(zip, (c) => { w.write(JSON.stringify({ t: +c[0] / 1000, o: +c[1], h: +c[2], l: +c[3], c: +c[4], q: +c[7], tb: +c[10], n: +c[8] }) + '\n'); n++; });
  await new Promise((r) => w.end(r)); unlinkSync(zip);
  return n;
}

async function derinlikGun(gun) {
  const out = join(DIR, 'derinlik', `${S}-${gun}.jsonl`);
  if (existsSync(out)) return 'var';
  const zip = out + '.zip';
  if (!(await indir(`${B}/daily/bookDepth/${S}/${S}-bookDepth-${gun}.zip`, zip))) return 'yok';
  // satır: timestamp, percentage, depth, notional ; aynı zaman damgalı satırlar bir anlık görüntü
  const goruntu = new Map(); // ts(ms) -> {p: notional}
  await satirlar(zip, (c) => {
    const ts = Date.parse(c[0].replace(' ', 'T') + 'Z'); if (!isFinite(ts)) return;
    let g = goruntu.get(ts); if (!g) goruntu.set(ts, (g = {}));
    g[c[1]] = +c[3];
  });
  unlinkSync(zip);
  const tsler = [...goruntu.keys()].sort((a, b) => a - b);
  const dakika = new Map();
  for (const ts of tsler) {
    const g = goruntu.get(ts), t = Math.floor(ts / 60000) * 60; // görüntü bu dakikanın içinde -> dakika SONUNDA bilinir
    dakika.set(t, { t, b1: g['-1'] ?? g['-1.00'], a1: g['1'] ?? g['1.00'], b2: g['-2'] ?? g['-2.00'], a2: g['2'] ?? g['2.00'], b3: g['-3'] ?? g['-3.00'], a3: g['3'] ?? g['3.00'], b5: g['-5'] ?? g['-5.00'], a5: g['5'] ?? g['5.00'] });
  }
  writeFileSync(out, [...dakika.values()].map((x) => JSON.stringify(x)).join('\n') + '\n');
  return dakika.size;
}

async function metrikGun(gun) {
  const out = join(DIR, 'metrik', `${S}-${gun}.jsonl`);
  if (existsSync(out)) return 'var';
  const zip = out + '.zip';
  if (!(await indir(`${B}/daily/metrics/${S}/${S}-metrics-${gun}.zip`, zip))) return 'yok';
  const rows = [];
  await satirlar(zip, (c) => {
    const ts = Date.parse(c[0].replace(' ', 'T') + 'Z'); if (!isFinite(ts)) return;
    rows.push(JSON.stringify({ t: ts / 1000, oi: +c[2], oiv: +c[3], ls_ust: +c[4], ls_genel: +c[6], taker: +c[7] }));
  });
  unlinkSync(zip);
  writeFileSync(out, rows.join('\n') + '\n');
  return rows.length;
}

async function havuz(isler, n) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < isler.length) { const f = isler[i++]; await f(); } }));
}

async function main() {
  for (const d of ['klines', 'derinlik', 'metrik']) mkdirSync(join(DIR, d), { recursive: true });
  const bugun = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const gunler = [];
  for (let k = GUN; k >= 1; k--) gunler.push(new Date(bugun - k * 86400000).toISOString().slice(0, 10));
  const aylar = [...new Set(gunler.map((g) => g.slice(0, 7)))];
  const ozet = { klines: {}, derinlik: 0, metrik: 0, eksik: [] };
  await havuz(aylar.map((ym) => async () => { const r = await klinesAy(ym); ozet.klines[ym] = r; console.log('mum', ym, r); }), 3);
  if (YALNIZ_MUM) { writeFileSync(join(DIR, 'manifest.json'), JSON.stringify({ kaynak: 'data.binance.vision futures/um (resmî arşiv)', sembol: S, uretildi: new Date().toISOString(), ...ozet }, null, 2)); console.log('bitti (yalnız mum)'); return; }
  let say = 0;
  await havuz(gunler.map((g) => async () => {
    const [d, m] = await Promise.all([derinlikGun(g), metrikGun(g)]);
    if (d === 'yok' || m === 'yok') ozet.eksik.push(g + (d === 'yok' ? ' derinlik' : '') + (m === 'yok' ? ' metrik' : ''));
    if (typeof d === 'number' || d === 'var') ozet.derinlik++;
    if (typeof m === 'number' || m === 'var') ozet.metrik++;
    if (++say % 20 === 0) console.log('gün', say, '/', gunler.length, g, d, m);
  }), 6);
  writeFileSync(join(DIR, 'manifest.json'), JSON.stringify({ kaynak: 'data.binance.vision futures/um (resmî arşiv)', uretildi: new Date().toISOString(), gunler: [gunler[0], gunler.at(-1)], ...ozet }, null, 2));
  console.log('bitti', JSON.stringify({ derinlik: ozet.derinlik, metrik: ozet.metrik, eksik: ozet.eksik.length }));
}
main().catch((e) => { console.error(e); process.exit(1); });
