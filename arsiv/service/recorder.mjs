// Yalnız kayıt: Binance + Hyperliquid ham mesajlarını data/journal altına yazar.
// Çalıştırma: node service/recorder.mjs   (Ctrl+C ile durur)
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { Journal } from '../lib/journal.mjs';
import { BinanceUsdmLive } from '../adapters/binance_usdm.mjs';
import { HyperliquidLive } from '../adapters/hyperliquid.mjs';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const journal = new Journal(join(kok, 'data', 'journal'));
const log = (s) => console.log(new Date().toISOString(), s);

const bn = new BinanceUsdmLive({ onRaw: (rec) => journal.write(rec), log });
const hl = new HyperliquidLive({ onRaw: (rec) => journal.write(rec), log });
bn.start();
hl.start();

const durumYaz = () => {
  const now = Date.now();
  const d = {
    ts: new Date(now).toISOString(),
    records: journal.count,
    binance: { ...bn.bookState(now), stats: bn.stats },
    hyperliquid: { ...hl.bookState(now), stats: hl.stats }
  };
  writeFileSync(join(kok, 'data', 'recorder-status.json'), JSON.stringify(d, null, 2));
  return d;
};
setInterval(() => {
  const d = durumYaz();
  log(`kayıt=${d.records} binance senk=${d.binance.is_synced} işlem=${d.binance.stats.trades} boşluk=${d.binance.stats.gaps} | hl senk=${d.hyperliquid.is_synced} işlem=${d.hyperliquid.stats.trades}`);
}, 60000);
setTimeout(durumYaz, 10000);

const kapat = () => {
  log('kapanıyor');
  bn.stop();
  hl.stop();
  journal.close();
  setTimeout(() => process.exit(0), 500);
};
process.on('SIGINT', kapat);
process.on('SIGTERM', kapat);
