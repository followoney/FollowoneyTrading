// Birleşik defter kaydından, canlı servisin ürettiği 250 ms'lik çerçevelerin aynısını yeniden üretir
// (aynı Kitap + Ayirici + birlesik.cerceve kodu; kayıttaki her 'F' satırı bir çerçeve anı).
// Kullanım: node arastirma/orderflow/cerceve_uret.mjs [kayit.jsonl.gz]  →  aynı klasörde cerceveler_<ad>.jsonl.gz
import { createReadStream, createWriteStream, readdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { Kitap, Ayirici } from '../../aggr/defter/kitap.mjs';
import { BORSALAR } from '../../aggr/defter/borsalar.mjs';
import { cerceve } from '../../aggr/defter/birlesik.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), KLASOR = join(KOK, 'veri', 'defter_kayit');
const yol = process.argv[2] || join(KLASOR, readdirSync(KLASOR).filter((f) => f.startsWith('kayit_') && f.endsWith('.gz')).sort().pop());
const cikis = join(dirname(yol), 'cerceveler_' + basename(yol).replace(/^kayit_/, ''));
const cfg = Object.fromEntries(BORSALAR.map((b) => [b.id, b]));
const V = {}, liste = [];
function borsa(id) {
  if (V[id]) return V[id];
  const c = cfg[id] || {}, B = { id, kitap: new Kitap(c.kap || Infinity), ay: new Ayirici({ yenileme: c.mod === 'artimli' }), mod: c.mod, tazeMs: c.tazeMs || (c.mod === 'rest' ? 9000 : 5000), olaylar: [], islemler: [], mid: NaN, midT: -1e15 };
  V[id] = B; liste.push(B); return B;
}
const yuvarla = (a) => a.map((x) => Math.round(x * 1e4) / 1e4);
const gz = zlib.createGzip({ level: 6 }); gz.pipe(createWriteStream(cikis));
const rl = createInterface({ input: createReadStream(yol).pipe(zlib.createGunzip({ finishFlush: zlib.constants.Z_SYNC_FLUSH })), crlfDelay: Infinity });
let okunan = 0, uretilen = 0; const t0 = performance.now();
for await (const line of rl) {
  let L; try { L = JSON.parse(line); } catch { continue; }
  okunan++;
  const tip = L[0], t = L[1];
  if (tip === 's') {
    const B = borsa(L[2]); B.kitap.temizle();
    const bb = Math.max(...L[3].map((x) => x[0])), ba = Math.min(...L[4].map((x) => x[0])), m0 = (bb + ba) / 2;
    for (const [p, q] of L[3]) if (!(m0 > 0) || (m0 - p) / m0 < 0.02) B.kitap.b.set(p, q);
    for (const [p, q] of L[4]) if (!(m0 > 0) || (p - m0) / m0 < 0.02) B.kitap.a.set(p, q);
    B.kitap._en = null; B.kitap.ok = true; B.kitap.t = t; B.midT = -1e15;
  } else if (tip === 'd') {
    const B = borsa(L[2]); if (!B.kitap.ok) continue;
    if (t - B.midT > 200) { B.mid = B.kitap.enIyi().mid; B.midT = t; }
    if (B.mid > 0 && Math.abs(L[4] - B.mid) / B.mid > 0.02) continue;
    const eski = B.kitap.ayarla(L[3], L[4], L[5]); B.ay.degisim(L[3], L[4], eski, L[5], t, B.olaylar); B.kitap.t = t;
  } else if (tip === 'T') {
    const B = borsa(L[2]), q = L[4];
    if (!L[5]) B.ay.islem(q > 0 ? 1 : -1, L[3], Math.abs(q), t);
    B.islemler.push({ t, p: L[3], q: Math.abs(q), yon: q > 0 ? 1 : -1, tasfiye: !!L[5] });
  } else if (tip === 'F') {
    for (const B of liste) B.ay.tik(t, B.olaylar);
    const c = cerceve(liste, t, { D: 50 });
    for (const B of liste) { B.olaylar = []; B.islemler = []; }
    if (!(c.mid > 0)) continue;
    const o = { t: c.t, mid: Math.round(c.mid * 100) / 100, D: 50, H: { b: yuvarla(c.H.b), a: yuvarla(c.H.a) }, olay: {}, islem: c.islem.map((x) => [x[0], x[1], Math.round(x[2] * 100) / 100, Math.round(x[3] * 1e6) / 1e6, x[4]]), n: c.kullanilan.length };
    for (const k in c.olay) o.olay[k] = { b: yuvarla(c.olay[k].b), a: yuvarla(c.olay[k].a) };
    gz.write(JSON.stringify(o) + '\n'); uretilen++;
  }
}
gz.end(() => console.log(JSON.stringify({ kayit: basename(yol), cikis: basename(cikis), okunan, cerceve: uretilen, sn: Math.round((performance.now() - t0) / 1000) })));
