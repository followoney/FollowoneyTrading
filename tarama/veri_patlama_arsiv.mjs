// PATLAMA VERİSİ · ARŞİVDEN — veri_patlama.mjs ve veri_fonlama.mjs ile AYNI dosyaları, fapi.binance.com yerine Binance'in herkese açık
// arşivinden (data.binance.vision, anahtarsız) üretir. fapi'nin kapalı olduğu konumlarda (HTTP 451) kullanılır.
// Mum : futures/um/monthly/klines/<S>/1h/<S>-1h-YYYY-AA.zip, içinde bulunulan ay için daily/.../<S>-1h-YYYY-AA-GG.zip
//       → veri/patlama/<S>_1h.bin = Float64 [t(sn), o, h, l, c, hacim(USD), işlem sayısı, alıcı hacmi(USD)] × mum (aynı biçim).
// Fon : futures/um/monthly/fundingRate/<S>/<S>-fundingRate-YYYY-AA.zip → veri/patlama/fon/<S>.json = [[t(sn), oran], …].
//       Arşivde günlük fonlama dosyası yok: içinde bulunulan ayın fonlaması ay bitince gelir (kuyrukta en çok ≈ 1 ay boşluk).
// Kontrat listesi arşivde YOK (listelenme günü, durum, Alpha/Meme etiketi exchangeInfo'dan gelir): veri/patlama/liste.json hazır olmalı
// (veri_patlama.mjs'in yazdığı dosya). Bu betik listeyi değiştirmez. Artımlı: var olan dosyanın son mumundan sonrası eklenir.
// Kullanım: node tarama/veri_patlama_arsiv.mjs [gun=730] [isci=8] [mum|fon|hepsi] [alpha]   (alpha: yalnız Alpha etiketliler + BTCUSDT)
import { existsSync, readFileSync, writeFileSync, mkdirSync, appendFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', 'veri', 'patlama'), FK = join(KOK, 'fon');
const GUN = +process.argv[2] || 730, ISCI = +process.argv[3] || 8, TUR = process.argv[4] || 'hepsi', SN = 3600, ALAN = 8, ARSIV = 'https://data.binance.vision/data/futures/um';
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
// tek dosyalı zip: merkez dizinden boyut ve yerel başlık konumu okunur, veri ham deflate olarak açılır (veri_metrik.mjs ile aynı)
export function zipAc(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const cd = b.readUInt32LE(e + 16); if (b.readUInt32LE(cd) !== 0x02014b50) return null;
  const yon = b.readUInt16LE(cd + 10), boy = b.readUInt32LE(cd + 20), lh = b.readUInt32LE(cd + 42);
  const bas = lh + 30 + b.readUInt16LE(lh + 26) + b.readUInt16LE(lh + 28), ham = b.subarray(bas, bas + boy);
  return (yon === 8 ? inflateRawSync(ham) : ham).toString('utf8');
}
/** arşiv mum CSV'si → [t(sn), o, h, l, c, hacim USD, işlem, alıcı USD] satırları (başlık satırı varsa atlanır; zaman ms ya da µs olabilir) */
export function mumCoz(csv) {
  const O = [];
  for (const l of csv.split('\n')) { const p = l.split(','); if (p.length < 11 || !(+p[0] > 0)) continue; let t = +p[0]; if (t > 1e14) t /= 1000; O.push([t / 1000, +p[1], +p[2], +p[3], +p[4], +p[7], +p[8], +p[10]]); }
  return O;
}
/** arşiv fonlama CSV'si → [[t(sn), oran], …] */
export function fonCoz(csv) {
  const O = [];
  for (const l of csv.split('\n')) { const p = l.split(','); if (p.length < 3 || !(+p[0] > 0)) continue; O.push([Math.floor(+p[0] / 1000), +p[2]]); }
  return O;
}
async function zipAl(u) { // dosya yoksa '' (404), ağ hatasında null
  for (let d = 0; d < 4; d++) { try { const r = await fetch(u); if (r.status === 404) return ''; if (!r.ok) { await bekle(2000); continue; } return zipAc(Buffer.from(await r.arrayBuffer())) || ''; } catch (e) { await bekle(2000); } }
  return null;
}
const ay = (d) => d.toISOString().slice(0, 7), gunStr = (d) => d.toISOString().slice(0, 10);
async function mumIndir(c, su) {
  const f = join(KOK, `${c.s}_1h.bin`); let son = Math.max(Math.floor((su - GUN * 86400000) / 1000), c.bas - SN) - SN;
  if (existsSync(f) && statSync(f).size >= ALAN * 8) { const b = readFileSync(f); son = b.readDoubleLE(b.length - ALAN * 8); }
  let yeni = 0;
  const ekle = (S) => { const Y = S.filter((x) => x[0] > son && x[0] % SN === 0 && (x[0] + SN) * 1000 <= su && x[2] >= x[3]).sort((a, b) => a[0] - b[0]); if (!Y.length) return; const buf = Buffer.alloc(Y.length * ALAN * 8); Y.forEach((x, k) => x.forEach((y, q) => buf.writeDoubleLE(y, (k * ALAN + q) * 8))); appendFileSync(f, buf); son = Y[Y.length - 1][0]; yeni += Y.length; };
  const buAy = ay(new Date(su));
  for (let d = new Date(Date.UTC(new Date((son + SN) * 1000).getUTCFullYear(), new Date((son + SN) * 1000).getUTCMonth(), 1)); ay(d) <= buAy; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const a = ay(d), csv = await zipAl(`${ARSIV}/monthly/klines/${c.s}/1h/${c.s}-1h-${a}.zip`); if (csv === null) return -1;
    if (csv) { ekle(mumCoz(csv)); continue; }
    // aylık dosya yok (ay bitmedi ya da henüz yayımlanmadı): gün gün; sıra bozulmasın diye bir günün ağ hatasında durulur
    for (let g = new Date(d); ay(g) === a && g.getTime() < su; g.setUTCDate(g.getUTCDate() + 1)) { if (g.getTime() / 1000 + 86400 <= son + SN) continue; const cg = await zipAl(`${ARSIV}/daily/klines/${c.s}/1h/${c.s}-1h-${gunStr(g)}.zip`); if (cg === null) return -1; if (cg) ekle(mumCoz(cg)); }
  }
  return yeni;
}
async function fonIndir(c, su) {
  const f = join(FK, c.s + '.json'), M = new Map(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);
  const enSon = M.size ? Math.max(...M.keys()) : Math.max(Math.floor((su - GUN * 86400000) / 1000), c.bas), bas = new Date(enSon * 1000), buAy = ay(new Date(su)); let yeni = 0;
  for (let d = new Date(Date.UTC(bas.getUTCFullYear(), bas.getUTCMonth(), 1)); ay(d) <= buAy; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const csv = await zipAl(`${ARSIV}/monthly/fundingRate/${c.s}/${c.s}-fundingRate-${ay(d)}.zip`); if (csv === null) return -1;
    if (csv) for (const [t, o] of fonCoz(csv)) if (!M.has(t) && t * 1000 >= su - GUN * 86400000) { M.set(t, o); yeni++; }
  }
  if (yeni) writeFileSync(f, JSON.stringify([...M.entries()].sort((a, b) => a[0] - b[0])));
  return yeni;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const lf = join(KOK, 'liste.json'); if (!existsSync(lf)) { console.log('veri/patlama/liste.json yok: kontrat listesi arşivden üretilemez (veri_patlama.mjs yazar).'); process.exit(1); }
  mkdirSync(FK, { recursive: true });
  const L = JSON.parse(readFileSync(lf, 'utf8')).filter((m) => process.argv[5] !== 'alpha' || m.s === 'BTCUSDT' || (m.etiket || []).includes('Alpha')), su = Date.now(), sira = [...L]; let bitti = 0, mum = 0, fon = 0, hata = 0;
  console.log('kontrat', L.length, '· son', GUN, 'gün ·', ISCI, 'işçi ·', TUR);
  await Promise.all(Array.from({ length: ISCI }, async () => {
    while (sira.length) {
      const c = sira.shift();
      if (TUR !== 'fon') { const n = await mumIndir(c, su); if (n < 0) hata++; else mum += n; }
      if (TUR !== 'mum') { const n = await fonIndir(c, su); if (n < 0) hata++; else fon += n; }
      if (++bitti % 25 === 0) console.log(`${bitti}/${L.length} kontrat · ${mum} yeni mum · ${fon} yeni fonlama · hata ${hata}`);
    }
  }));
  console.log('bitti ·', mum, 'yeni mum ·', fon, 'yeni fonlama · hata', hata);
}
