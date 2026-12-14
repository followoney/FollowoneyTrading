// Çerçeve kaydedici (bağımsız): birleşik defter servisinin /akis çerçevelerini saatlik gzip dosyalarına yazar.
// Neden: hücre deneylerinin hepsi tek bir 45 dakikalık, tek eğilimli kayda dayanıyordu; farklı rejimleri kapsayan uzun kayıt
// gerekiyor. Ham olay kaydı (servis --kayit) ~4 GB/gün; çerçeve kaydı ~0,4 GB/gün ve deneylerin doğrudan girdisi.
// Not: evrim servisi (aggr/evrim/servis.mjs) aynı yazıcıyla zaten kaydeder; bu betik evrim servisi kapalıyken kullanılır.
//   node aggr/defter/cerceve_kaydet.mjs [--kaynak http://127.0.0.1:8767/akis]
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cerceveYazici } from './cerceve_yazici.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (ad, v) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : v; };
const KAYNAK = arg('kaynak', 'http://127.0.0.1:8767/akis');
const Y = cerceveYazici(join(KOK, 'veri', 'defter_kayit'));
setInterval(() => console.log(new Date().toISOString().slice(11, 19), JSON.stringify(Y.durum)), 600000);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => Y.kapat(() => process.exit(0)));

for (;;) {
  const kes = new AbortController(); let son = Date.now(), bekci = null;
  try {
    const r = await fetch(KAYNAK, { signal: kes.signal }); if (!r.ok || !r.body) throw new Error('akış ' + r.status);
    console.log('birleşik defter akışına bağlandı');
    bekci = setInterval(() => { if (Date.now() - son > 12000) kes.abort(); }, 2000);
    const coz = new TextDecoder(); let tampon = '';
    for await (const parca of r.body) {
      tampon += coz.decode(parca, { stream: true }); let i;
      while ((i = tampon.indexOf('\n\n')) >= 0) {
        const blok = tampon.slice(0, i); tampon = tampon.slice(i + 2);
        const v = blok.split('\n').filter((x) => x.startsWith('data: ')).map((x) => x.slice(6)).join('');
        if (!v) continue; let c; try { c = JSON.parse(v); } catch { continue; }
        son = Date.now(); Y.yaz(c);
      }
    }
  } catch { /* yeniden bağlan */ }
  finally { clearInterval(bekci); }
  await new Promise((r) => setTimeout(r, 2000));
}
