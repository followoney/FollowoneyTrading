// BALİNA İZİ VERİSİ — Binance arşivinden (data.binance.vision, USDT-M vadeli) günlük:
//   bookDepth : her ≈30 sn emir defteri, fiyatın ±%0,2 / 1 / 2 / 3 / 4 / 5 bandındaki BİRİKİMLİ alış ve satış emri (USD)
//   aggTrades : her işlem (fiyat, miktar, zaman, alıcı mı satıcı mı saldırdı)
//   metrics   : 5 dakikalık açık pozisyon, büyük hesapların pozisyon oranı, alıcı/satıcı oranı
// Saat başı özet: data/patlama/derinlik/<SEMBOL>.json → { _gun: {gün: 1}, h: { saat(sn): [
//   b02,b1,b2,b5, a02,a1,a2,a5 (saatlik ortalama USD), alQ, satQ (agresif alım/satım USD), n (işlem), buyukAlQ, buyukSatQ, buyukAlN, buyukSatN,
//   oiUSD (saat sonu), buyukPoz (büyük hesap pozisyon oranı), alSatOran ] } }
// "Büyük işlem": o günün ortanca işleminin ≥ 20 katı VE ≥ 2.000 $. İş listesi: data/patlama/derinlik/_is.json [{s, gunler:[...]}]
// İki tur: 'derinlik' (bookDepth + metrics; _gun) ve 'islem' (aggTrades; _gunI, iş listesi _is_islem.json). Eski kayıtlarda ikisi birlikte inmişti.
// Kullanım: node replay/patlama/veri_derinlik.mjs [isci=6] [derinlik|islem]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { KOK } from './ortak.mjs';
const DK = join(KOK, 'derinlik'); mkdirSync(DK, { recursive: true });
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
function zipAc(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const cd = b.readUInt32LE(e + 16); if (b.readUInt32LE(cd) !== 0x02014b50) return null;
  const yon = b.readUInt16LE(cd + 10), boy = b.readUInt32LE(cd + 20), lh = b.readUInt32LE(cd + 42);
  const bas = lh + 30 + b.readUInt16LE(lh + 26) + b.readUInt16LE(lh + 28), ham = b.subarray(bas, bas + boy);
  return (yon === 8 ? inflateRawSync(ham) : ham).toString('utf8');
}
async function csv(tur, s, g) {
  const u = `https://data.binance.vision/data/futures/um/daily/${tur}/${s}/${s}-${tur}-${g}.zip`;
  for (let d = 0; d < 4; d++) { try { const r = await fetch(u); if (r.status === 404) return []; if (!r.ok) { await bekle(3000); continue; } const t = zipAc(Buffer.from(await r.arrayBuffer())); return t ? t.split('\n') : []; } catch (e) { await bekle(3000); } }
  return null;
}
const saatT = (ms) => Math.floor(ms / 3600000) * 3600;
const TUR = process.argv[3] || 'derinlik';
async function gun(s, g, DB) {
  const islem = TUR === 'islem', [BD, AT, MT] = await Promise.all([islem ? [] : csv('bookDepth', s, g), islem ? csv('aggTrades', s, g) : [], islem ? [] : csv('metrics', s, g)]);
  if (BD === null || AT === null || MT === null) return false;
  const H = {}, sat = (t) => H[t] || (H[t] = { d: new Float64Array(8), dn: 0, alQ: 0, satQ: 0, n: 0, bAl: 0, bSat: 0, bAlN: 0, bSatN: 0, oi: NaN, bp: NaN, ls: NaN });
  const YER = { '-0.20': 0, '-1.00': 1, '-2.00': 2, '-5.00': 3, '0.20': 4, '1.00': 5, '2.00': 6, '5.00': 7 };
  let anlik = null, sonTs = '';
  for (let k = 1; k < BD.length; k++) { const r = BD[k]; if (!r) continue; const p = r.split(','); const q = YER[p[1]]; if (q === undefined) continue; const ts = p[0]; if (ts !== sonTs) { if (anlik) { const S = sat(anlik.t); for (let z = 0; z < 8; z++) S.d[z] += anlik.v[z]; S.dn++; } anlik = { t: saatT(Date.parse(ts.replace(' ', 'T') + 'Z')), v: new Float64Array(8) }; sonTs = ts; } anlik.v[q] = +p[3]; }
  if (anlik) { const S = sat(anlik.t); for (let z = 0; z < 8; z++) S.d[z] += anlik.v[z]; S.dn++; }
  const Q = []; for (let k = 1; k < AT.length; k++) { const r = AT[k]; if (!r) continue; const p = r.split(','); Q.push([+p[1] * +p[2], +p[5], p[6] === 'true']); }
  const md = Q.length ? Q.map((x) => x[0]).sort((a, b) => a - b)[Q.length >> 1] : 0, esik = Math.max(2000, 20 * md);
  for (const [q, ms, satici] of Q) { const S = sat(saatT(ms)); S.n++; if (satici) { S.satQ += q; if (q >= esik) { S.bSat += q; S.bSatN++; } } else { S.alQ += q; if (q >= esik) { S.bAl += q; S.bAlN++; } } }
  for (let k = 1; k < MT.length; k++) { const r = MT[k]; if (!r) continue; const p = r.split(','); const t = Date.parse(p[0].replace(' ', 'T') + 'Z'); if (!(t % 3600000 === 0)) continue; const S = sat(t / 1000 - 3600); S.oi = +p[3]; S.bp = +p[5]; S.ls = +p[7]; }
  for (const t in H) { const S = H[t], E = DB.h[t] || new Array(18).fill(NaN), Y = [...Array.from(S.d, (x) => (S.dn ? x / S.dn : NaN)), S.alQ, S.satQ, S.n, S.bAl, S.bSat, S.bAlN, S.bSatN, S.oi, S.bp, S.ls];
    DB.h[t] = islem ? E.map((x, k) => (k >= 8 && k <= 14 ? Y[k] : x)) : E.map((x, k) => (k >= 8 && k <= 14 ? x : Y[k])); }
  if (islem) DB._gunI[g] = 1; else DB._gun[g] = 1; return true;
}
const yukle = (f) => { const DB = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { _gun: {}, h: {} }; if (!DB._gunI) DB._gunI = { ...DB._gun }; return DB; }; // eski kayıtlarda işlemler de inmişti
const IS = JSON.parse(readFileSync(join(DK, process.argv[4] || (TUR === 'islem' ? '_is_islem.json' : '_is.json')), 'utf8')), isler = [];
for (const x of IS) { const DB = yukle(join(DK, x.s + '.json')), G = TUR === 'islem' ? DB._gunI : DB._gun; for (const g of x.gunler) if (!G[g]) isler.push([x.s, g]); }
console.log('indirilecek gün', isler.length);
const DBS = new Map(), dbAl = (s) => { if (!DBS.has(s)) DBS.set(s, yukle(join(DK, s + '.json'))); return DBS.get(s); };
let bitti = 0, hata = 0; const kirli = new Set();
const yaz = () => { for (const s of kirli) writeFileSync(join(DK, s + '.json'), JSON.stringify(dbAl(s))); kirli.clear(); };
const sira = isler.slice(); await Promise.all(Array.from({ length: +process.argv[2] || 6 }, async () => { while (sira.length) { const [s, g] = sira.shift(); const ok = await gun(s, g, dbAl(s)); if (ok) kirli.add(s); else hata++; if (++bitti % 100 === 0) { yaz(); console.log(`${bitti}/${isler.length} gün · hata ${hata}`); } } }));
yaz(); console.log('bitti', bitti, '· hata', hata);
