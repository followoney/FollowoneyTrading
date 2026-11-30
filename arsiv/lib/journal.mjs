// Ekleme-yalnız (append-only) olay günlüğü: ham borsa mesajları + alındığı zaman.
// Saatlik gzip dosyaları; her 5 sn'de bir "sync flush" yapılır, böylece süreç çökse bile
// dosya son flush'a kadar okunabilir kalır.
import { createWriteStream, mkdirSync, createReadStream, readdirSync, statSync } from 'node:fs';
import { createGzip, createGunzip, constants as Z } from 'node:zlib';
import { join } from 'node:path';

export class Journal {
  constructor(dir) {
    this.dir = dir;
    mkdirSync(dir, { recursive: true });
    this.cur = null;
    this.count = 0;
    // Her süreç kendi dosyasına yazar (aynı saatte iki yazıcı aynı gzip'i bozmasın); ad sıralaması kronolojiktir.
    this.startTs = Date.now();
    this.flushTimer = setInterval(() => this.flush(), 5000);
  }

  #fileFor(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}-${this.startTs}.jsonl.gz`;
  }

  write(rec) {
    const name = this.#fileFor(rec.r);
    if (!this.cur || this.cur.name !== name) {
      this.#close();
      const gz = createGzip({ level: 6 });
      const out = createWriteStream(join(this.dir, name), { flags: 'a' });
      gz.pipe(out);
      this.cur = { name, gz, out };
    }
    this.cur.gz.write(JSON.stringify(rec) + '\n');
    this.count++;
  }

  flush() {
    if (this.cur) this.cur.gz.flush(Z.Z_SYNC_FLUSH);
  }

  #close() {
    if (this.cur) {
      this.cur.gz.end();
      this.cur = null;
    }
  }

  close() {
    clearInterval(this.flushTimer);
    this.#close();
  }
}

export function listJournalFiles(dir) {
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.jsonl.gz'))
      .sort()
      .map((f) => ({ name: f, path: join(dir, f), bytes: statSync(join(dir, f)).size }));
  } catch {
    return [];
  }
}

/** Günlük kayıtlarını dosya sırasıyla okur. Kesik (çökme sonrası) son satırları sessizce atlar. */
export async function* readJournal(files) {
  for (const f of files) {
    const gun = createGunzip({ finishFlush: Z.Z_SYNC_FLUSH, chunkSize: 1 << 20 });
    const src = createReadStream(f.path ?? f, { highWaterMark: 1 << 20 });
    src.pipe(gun);
    let rest = '';
    try {
      for await (const chunk of gun) {
        const s = rest + chunk.toString('utf8');
        const lines = s.split('\n');
        rest = lines.pop();
        for (const line of lines) {
          if (!line) continue;
          let rec;
          try { rec = JSON.parse(line); } catch { continue; }
          yield rec;
        }
      }
    } catch {
      // kesik dosya (süreç çökmüş): son tam satıra kadar okunanlar geçerli
    }
  }
}
