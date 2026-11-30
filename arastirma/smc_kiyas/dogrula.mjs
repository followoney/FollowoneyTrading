// smc_port.mjs, smartmoneyconcepts kütüphanesinin kendi beklenen sonuçlarını (EURUSD 15 dk, 24.423 mum) birebir veriyor mu?
// Kullanım: node arastirma/smc_kiyas/dogrula.mjs <smart-money-concepts deposunun tests/test_data/EURUSD klasörü>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fvg, swingHighsLows, bosChoch, ob, liquidity } from './smc_port.mjs';

const K = process.argv[2]; if (!K) { console.log('kullanım: node dogrula.mjs <tests/test_data/EURUSD>'); process.exit(1); }
const csv = (f) => { const [bas, ...L] = readFileSync(join(K, f), 'utf8').trim().split(/\r?\n/); const ad = bas.split(','); return { ad, sat: L.map((l) => l.split(',')) }; };
const ham = csv('EURUSD_15M.csv'), n = ham.sat.length, D = { say: n };
for (const [k, s] of [['o', 'Open'], ['h', 'High'], ['l', 'Low'], ['c', 'Close'], ['v', 'Volume']]) { const j = ham.ad.indexOf(s); D[k] = Float64Array.from(ham.sat, (r) => +r[j]); }
const kiyas = (ad, bizim, dosya) => {
  const B = csv(dosya); let fark = 0, ilk = '';
  B.ad.forEach((sut, j) => {
    const A = bizim[sut]; if (!A) { fark++; ilk ||= sut + ' sütunu yok'; return; }
    for (let i = 0; i < n; i++) {
      const b = B.sat[i][j] === '' ? NaN : +B.sat[i][j], a = A[i];
      const ok = (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
      if (!ok) { fark++; ilk ||= `${sut}[${i}]: bizim ${a}, beklenen ${b}`; }
    }
  });
  console.log(`${ad.padEnd(18)} ${fark ? 'FARK ' + fark + ' · ilk: ' + ilk : 'birebir aynı'}`);
  return fark;
};
const S = swingHighsLows(D, 5); let top = 0;
top += kiyas('swing_highs_lows', S, 'swing_highs_lows_result_data.csv');
top += kiyas('fvg', fvg(D), 'fvg_result_data.csv');
top += kiyas('bos_choch', bosChoch(D, S), 'bos_choch_result_data.csv');
top += kiyas('ob', ob(D, S), 'ob_result_data.csv');
top += kiyas('liquidity', liquidity(D, S), 'liquidity_result_data.csv');
console.log(top ? 'SONUÇ: çeviride fark var' : `SONUÇ: ${n} mumda beş işlevin hepsi kütüphanenin beklenen sonucuyla aynı`);
process.exit(top ? 1 : 0);
