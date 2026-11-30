// POZİSYON METRİKLERİ — Binance açık veri arşivi (data.binance.vision, günlük dosya, 5 dakikalık):
// açık pozisyon (adet / USD), büyük hesap uzun/kısa (hesap ve pozisyon), bütün hesaplar uzun/kısa, agresif alıcı/satıcı oranı.
// HASTA–KONTROL örneklemi (yalnız geliştirme dönemi): her patlamanın büyük mumundan önceki 10 gün (hasta) + eşit sayıda,
// aynı hazırlık katmanından (Alpha ya da genç) rastgele seçilmiş, ±10 gün içinde patlaması olmayan 10 günlük pencere (kontrol).
// Kayıt: data/patlama/metrik/<SEMBOL>.json = { "t(saat sn)": [oiAdet, oiUSD, buyukHesapOran, buyukPozOran, genelOran, alıcıSatıcı] }
// Kullanım: node replay/patlama/veri_metrik.mjs ornek   |   node replay/patlama/veri_metrik.mjs tam <basGün> <sonGün> (hazırlık katmanı)
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { liste, oku, hesapla, KOK, GELISTIRME_SON, GUN } from './ortak.mjs';
const MK = join(KOK, 'metrik'); mkdirSync(MK, { recursive: true });
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
// tek dosyalı zip: merkez dizinden boyut ve yerel başlık konumu okunur, veri ham deflate olarak açılır
function zipAc(b) {
  let e = b.length - 22; while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const cd = b.readUInt32LE(e + 16); if (b.readUInt32LE(cd) !== 0x02014b50) return null;
  const yon = b.readUInt16LE(cd + 10), boy = b.readUInt32LE(cd + 20), lh = b.readUInt32LE(cd + 42);
  const bas = lh + 30 + b.readUInt16LE(lh + 26) + b.readUInt16LE(lh + 28), ham = b.subarray(bas, bas + boy);
  return (yon === 8 ? inflateRawSync(ham) : ham).toString('utf8');
}
async function gunAl(s, g) { // g = 'YYYY-MM-DD'
  const u = `https://data.binance.vision/data/futures/um/daily/metrics/${s}/${s}-metrics-${g}.zip`;
  for (let d = 0; d < 4; d++) { try { const r = await fetch(u); if (r.status === 404) return []; if (!r.ok) { await bekle(2000); continue; } const csv = zipAc(Buffer.from(await r.arrayBuffer())); if (!csv) return []; return csv.split('\n').slice(1).filter(Boolean); } catch (e) { await bekle(2000); } }
  return null;
}
const DB = new Map(); const dbAl = (s) => { if (!DB.has(s)) { const f = join(MK, s + '.json'); DB.set(s, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { _gun: {} }); } return DB.get(s); };
const isler = new Set(); // "SEMBOL|YYYY-MM-DD"
const gunStr = (t) => new Date(t * 1000).toISOString().slice(0, 10);
const kip = process.argv[2] || 'ornek', L = liste();
const H = (m, t) => m.etiket.includes('Alpha') || (t - m.bas) / GUN < 250;
if (kip === 'ornek') {
  // olaylar (geliştirme): büyük mum = olay başından sonraki ilk +%15 saat
  const olay = [], aday = []; let tohum = 12345; const rnd = () => ((tohum = (tohum * 1103515245 + 12345) >>> 0) / 4294967296);
  for (const m of L) {
    const D = oku(m.s); if (!D) continue;
    const X = hesapla(D, m, null).filter((x) => x.t <= GELISTIRME_SON && isFinite(x.y168));
    let sonT = -Infinity, ev = null; const evs = [];
    for (const x of X) if (x.y168 >= 2) { if (x.t - sonT > 86400) { ev = { bas: x.i }; evs.push(ev); } sonT = x.t; }
    for (const e of evs) { for (let i = e.bas + 1; i < Math.min(D.say, e.bas + 200); i++) if (D.c[i] / D.c[i - 1] - 1 >= 0.15) { olay.push({ s: m.s, t: D.t[i] }); break; } }
    const yasak = olay.filter((o) => o.s === m.s).map((o) => o.t);
    for (const x of X) if (x.t % 86400 === 0 && H(m, x.t) && !yasak.some((t) => Math.abs(t - x.t) < 10 * 86400)) aday.push({ s: m.s, t: x.t });
  }
  const kontrol = []; while (kontrol.length < olay.length && aday.length) kontrol.push(aday.splice(Math.floor(rnd() * aday.length), 1)[0]);
  writeFileSync(join(MK, '_ornek.json'), JSON.stringify({ olay, kontrol }));
  for (const o of [...olay, ...kontrol]) for (let k = 0; k <= 10; k++) isler.add(o.s + '|' + gunStr(o.t - k * 86400));
  console.log(`hasta ${olay.length} · kontrol ${kontrol.length} · indirilecek gün dosyası ${isler.size}`);
} else {
  const b = Date.parse(process.argv[3]) / 1000, s = Date.parse(process.argv[4]) / 1000;
  for (const m of L) for (let t = b; t <= s; t += 86400) if (H(m, t) && t >= m.bas) isler.add(m.s + '|' + gunStr(t));
  console.log(`tam kip · ${isler.size} gün dosyası`);
}
const sira = [...isler].filter((k) => { const [s, g] = k.split('|'); return !dbAl(s)._gun[g]; });
let bitti = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (sira.length) {
    const [s, g] = sira.shift().split('|'), satir = await gunAl(s, g); if (satir === null) continue;
    const db = dbAl(s);
    for (const l of satir) { const p = l.split(','); const t = Math.floor(Date.parse(p[0].replace(' ', 'T') + 'Z') / 1000 / 3600) * 3600; db[t] = [+p[2], +p[3], +p[4], +p[5], +p[6], +p[7]]; } // saatin son kaydı kalır
    db._gun[g] = satir.length || -1;
    if (++bitti % 1000 === 0) { console.log(bitti + ' dosya'); for (const [k, v] of DB) writeFileSync(join(MK, k + '.json'), JSON.stringify(v)); }
  }
}));
for (const [k, v] of DB) writeFileSync(join(MK, k + '.json'), JSON.stringify(v));
console.log('bitti', bitti);
