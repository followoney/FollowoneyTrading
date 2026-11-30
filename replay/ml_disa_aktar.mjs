// Özellikleri Python eğitimi için ikili dosyaya yazar: data/ml/<SEMBOL>.f32 (N×F float32), <SEMBOL>.json (t, c, adlar).
// Kullanım: node --max-old-space-size=6144 replay/ml_disa_aktar.mjs BTCUSDT ETHUSDT SOLUSDT ...
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar, AKIS } from './veri3.mjs';
import { ozellikler } from './ozellik.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const CIK = join(KOK, 'data', 'ml'); mkdirSync(CIK, { recursive: true });
const BAS = Date.UTC(2023, 10, 1) / 1000, SON = Date.UTC(2026, 10, 1) / 1000;
for (const S of process.argv.slice(2)) {
  const dir = S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S);
  if (!existsSync(join(dir, 'klines'))) { console.log(S, 'veri yok'); continue; }
  const t0 = Date.now();
  const D = veri3({ bas: BAS, son: SON, dir });
  const b5 = mumlar(D, 5);
  const { X, F, adlar, gecerli } = ozellikler(b5, { yapi: true });
  writeFileSync(join(CIK, S + '.f32'), Buffer.from(X.buffer));
  writeFileSync(join(CIK, S + '.json'), JSON.stringify({ S, N: b5.length, F, adlar, t: b5.map((b) => b.t), c: b5.map((b) => b.c), o: b5.map((b) => b.o), gecerli: Array.from(gecerli) }));
  console.log(S, b5.length, 'mum', F, 'özellik', ((Date.now() - t0) / 1000).toFixed(0) + ' sn', new Date(b5[0].t * 1000).toISOString().slice(0, 10), '..', new Date(b5.at(-1).t * 1000).toISOString().slice(0, 10));
}
