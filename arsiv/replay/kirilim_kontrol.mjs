// Pine doğrulaması için: ETH 1D ve BTC 1H barları + her filtre kümesinin JS sonucu → data/results/kirilim-kontrol.json
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kirilim, arsivBarQ } from './kirilim_filtre.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const KUMELER = [[], ['guclu'], ['net'], ['hacim'], ['uc'], ['er'], ['donus'], ['onay'], ['buyuk'], ...process.argv.slice(2).map((s) => s.split('+')), ['guclu', 'net', 'hacim', 'uc', 'er', 'donus', 'onay', 'buyuk']];
const out = {};
for (const [ad, S, dk] of [['ETH 1D', 'ETHUSDT', 1440], ['BTC 1H', 'BTCUSDT', 60]]) {
  const b = arsivBarQ(S, dk).slice(-2500);
  out[ad] = { bars: b.map((x) => [x.t, x.o, x.h, x.l, x.c, x.q]), sonuc: {} };
  for (const k of KUMELER) out[ad].sonuc[k.join('+') || 'temel'] = Array.from(kirilim(b, k).st);
}
writeFileSync(join(KOK, 'data', 'results', 'kirilim-kontrol.json'), JSON.stringify(out));
console.log('yazıldı', Object.keys(out).map((k) => k + ' ' + out[k].bars.length).join(', '), '·', KUMELER.length, 'küme');
