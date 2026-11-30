import { readFileSync } from 'node:fs';
import { GR, AILE, hazirla, islemler } from './iz_sina.mjs';
import { B, STOP } from './iz_birlesim.mjs';
const E = 'C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/', src = readFileSync(E + 'fy-cekirdek.js', 'utf8') + readFileSync(E + 'iz-cekirdek.js', 'utf8');
const { IzStop } = new Function('function clamp(x,a,b){return x<a?a:x>b?b:x}\n' + src + '\nreturn { IzStop };')();
for (const g of ['A', 'B']) { let N = 0, T = 0, fark = 0, ort = 0; for (const f of GR[g]) { const o = hazirla(f), h = islemler(o, B.itkiGir(o, STOP['most k5 n3'](o))), z = new IzStop({}); const L = []; const asil = z.kapat; z.kapat = function (i, c) { const gi = this.acik.gi; asil.call(this, i, c); L.push({ gi, ci: i, net: this.islemler.at(-1).net }); }; o.l.forEach((b) => z.ekle(b)); const m = new Map(h.map((x) => [x.t, x])); for (const x of L) { const y = m.get(o.l[x.gi].t); if (x.gi < 400) continue; T++; if (!y || Math.abs(y.a - x.net) > 1e-6) fark++; ort += x.net; N++; } } console.log(g, 'işlem', N, 'sınavdan farklı', fark, 'ort', (ort / N).toFixed(2) + ' ATR'); }
