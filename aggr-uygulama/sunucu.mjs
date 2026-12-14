// Followoney · aggr yerel sunucusu — sıfır bağımlılık (yalnız Node yerleşik modülleri).
// - aggr-dist.zip içindeki derlenmiş aggr 3.8.3'ü doğrudan zip'ten sunar (açmaya gerek yok;
//   güncellemek = bu tek dosyayı değiştirmek). SPA: uzantısız yollar index.html'e düşer.
// - /Followoney.json → projedeki asıl şablon (../aggr/Followoney.json); kopya tutulmaz.
//   `npm run template` ile şablonu yeniden üretirsen aggr'da Settings > Workspaces'ten yeniden yükleyebilirsin.
// - /proxy/<https://...> → borsa REST uçları için CORS köprüsü (cors.aggr.trade yerine).
// Yalnız 127.0.0.1'e bağlanır: ağdaki başka cihazlar için açık bir proxy değildir.
import http from 'node:http';
import { createReadStream, statSync, existsSync, readFileSync } from 'node:fs';
import { join, extname, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const KOK = dirname(fileURLToPath(import.meta.url));
const ZIP = join(KOK, 'aggr-dist.zip');
const SABLON = join(KOK, '..', 'aggr', 'Followoney.json');

// ---- Zip okuyucu (yalnız okuma; stored + deflate) ----
function zipAc(yol) {
  const b = readFileSync(yol);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('zip sonu bulunamadi');
  const adet = b.readUInt16LE(eocd + 10);
  let p = b.readUInt32LE(eocd + 16);
  const girdiler = new Map();
  for (let k = 0; k < adet; k++) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('bozuk zip dizini');
    const yontem = b.readUInt16LE(p + 10), boy = b.readUInt32LE(p + 20), acikBoy = b.readUInt32LE(p + 24);
    const n = b.readUInt16LE(p + 28), e = b.readUInt16LE(p + 30), c = b.readUInt16LE(p + 32), yerel = b.readUInt32LE(p + 42);
    const ad = b.toString('utf8', p + 46, p + 46 + n);
    if (!ad.endsWith('/')) girdiler.set(ad, { yontem, boy, acikBoy, yerel });
    p += 46 + n + e + c;
  }
  const onbellek = new Map();
  return {
    var: (ad) => girdiler.has(ad),
    oku(ad) {
      if (onbellek.has(ad)) return onbellek.get(ad);
      const g = girdiler.get(ad);
      if (b.readUInt32LE(g.yerel) !== 0x04034b50) throw new Error('bozuk yerel baslik');
      const bas = g.yerel + 30 + b.readUInt16LE(g.yerel + 26) + b.readUInt16LE(g.yerel + 28);
      const ham = b.subarray(bas, bas + g.boy);
      const veri = g.yontem === 0 ? ham : g.yontem === 8 ? inflateRawSync(ham) : null;
      if (!veri || veri.length !== g.acikBoy) throw new Error('desteklenmeyen/bozuk girdi: ' + ad);
      onbellek.set(ad, veri);
      return veri;
    }
  };
}
const arsiv = zipAc(ZIP);
const HOST = '127.0.0.1';
const PORT = Number(process.env.AGGR_PORT || 8060);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.map': 'application/json'
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': '*'
};

function dosyaGonder(res, yol, onbellek) {
  const st = statSync(yol);
  res.writeHead(200, {
    'Content-Type': MIME[extname(yol).toLowerCase()] || 'application/octet-stream',
    'Content-Length': st.size,
    'Cache-Control': onbellek ? 'public, max-age=31536000, immutable' : 'no-cache'
  });
  createReadStream(yol).pipe(res);
}

async function proxy(req, res, hedef) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  let url;
  try { url = new URL(hedef); } catch { res.writeHead(400, CORS); return res.end('gecersiz hedef'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') { res.writeHead(400, CORS); return res.end('yalniz http(s)'); }
  const govde = await new Promise((ok) => { const p = []; req.on('data', (c) => p.push(c)); req.on('end', () => ok(Buffer.concat(p))); });
  const basliklar = {};
  if (req.headers['content-type']) basliklar['content-type'] = req.headers['content-type'];
  if (req.headers['accept']) basliklar['accept'] = req.headers['accept'];
  try {
    const r = await fetch(url, { method: req.method, headers: basliklar, body: ['GET', 'HEAD'].includes(req.method) ? undefined : govde, redirect: 'follow' });
    const veri = Buffer.from(await r.arrayBuffer());
    res.writeHead(r.status, { ...CORS, 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Content-Length': veri.length });
    res.end(veri);
  } catch (e) {
    res.writeHead(502, CORS); res.end('proxy hatasi: ' + e.message);
  }
}

const sunucu = http.createServer((req, res) => {
  const yol = decodeURIComponent(req.url.split('?')[0]);

  if (req.url.startsWith('/proxy/')) return proxy(req, res, req.url.slice('/proxy/'.length));

  if (yol === '/Followoney.json') {
    if (!existsSync(SABLON)) { res.writeHead(404); return res.end(); }
    return dosyaGonder(res, SABLON, false);
  }

  const ad = posix.normalize(yol).replace(/^\/+/, '');
  if (ad.startsWith('..')) { res.writeHead(403); return res.end(); }
  if (ad && arsiv.var(ad)) return zipGonder(res, ad);
  if (extname(yol)) { res.writeHead(404); return res.end(); }
  return zipGonder(res, 'index.html'); // SPA: /<workspace-id> gibi yollar
});

function zipGonder(res, ad) {
  const veri = arsiv.oku(ad);
  res.writeHead(200, {
    'Content-Type': MIME[extname(ad).toLowerCase()] || 'application/octet-stream',
    'Content-Length': veri.length,
    'Cache-Control': /\.[0-9a-f]{7,8}\./.test(ad) ? 'public, max-age=31536000, immutable' : 'no-cache'
  });
  res.end(veri);
}

sunucu.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`aggr zaten calisiyor (port ${PORT}).`); process.exit(0); }
  console.error(e); process.exit(1);
});
sunucu.listen(PORT, HOST, () => console.log(`Followoney aggr: http://${HOST}:${PORT}`));
