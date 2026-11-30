// Arşiv: eski araştırma betiklerinin kullandığı çekirdek. Şablona (Followoney.json) girmez.
import { readFileSync } from 'node:fs';
const oku = (f) => readFileSync(new URL('./' + f, import.meta.url), 'utf8');
export const { SMC, OTE } = new Function('function clamp(x,a,b){return x<a?a:x>b?b:x};' + oku('smc-cekirdek.js') + oku('ote-eski.js') + '\nreturn { SMC: SMC, OTE: OTE };')();
