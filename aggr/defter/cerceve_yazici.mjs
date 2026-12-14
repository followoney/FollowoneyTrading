// Çerçeve yazıcı: birleşik defter çerçevelerini saatlik gzip dosyalarına yazar (UTC saat başına bir dosya).
// Kullanan: aggr/defter/cerceve_kaydet.mjs (bağımsız) ve aggr/evrim/servis.mjs (evrim zaten her çerçeveyi okuyor).
// Çıktı: veri/defter_kayit/cerceveler_canli_YYYY-MM-DDTHH.jsonl.gz · borsa ayrıntısı ve balina kopyası yazılmaz (deneyler kullanmıyor).
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';

export function cerceveYazici(klasor) {
  mkdirSync(klasor, { recursive: true });
  let saat = null, gz = null;
  const durum = { satir: 0, atilan: 0, dosya: null };
  setInterval(() => { if (gz) gz.flush(zlib.constants.Z_SYNC_FLUSH); }, 10000).unref();
  return {
    durum,
    yaz(c) {
      const s = new Date(c.t).toISOString().slice(0, 13);
      if (s !== saat) {
        if (gz) gz.end();
        saat = s; durum.dosya = `cerceveler_canli_${s}.jsonl.gz`;
        gz = zlib.createGzip({ level: 6 }); gz.pipe(createWriteStream(join(klasor, durum.dosya), { flags: 'a' }));
        // her 10 sn eşitle: süreç kapanırken parça yarım kalsa da en çok 10 sn veri kaybolur, gerisi okunabilir
      }
      if (gz.writableLength > 32 * 1048576) { durum.atilan++; return; } // disk yavaşsa bellek taşmasın
      const { borsa, balina, ...yalin } = c; // eslint-disable-line no-unused-vars
      gz.write(JSON.stringify(yalin) + '\n'); durum.satir++;
    },
    kapat(cb) { if (gz) gz.end(cb); else if (cb) cb(); }
  };
}
