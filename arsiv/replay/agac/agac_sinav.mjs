import { GR, hazirla, ozet, yaz } from '../iz/iz_sina.mjs';
import { SIS, SUZ } from './alsat_sina.mjs';
const S = [['ağaçorman 5', (o) => SIS.agac(o, 5)], ['ağaçorman 3', (o) => SIS.agac(o, 3)], ['ağaçorman 4', (o) => SIS.agac(o, 4)], ['ağaçorman 6', (o) => SIS.agac(o, 6)], ['ağaçorman 8', (o) => SIS.agac(o, 8)], ['arsi 301/33', (o) => SIS.arsi(o, 301, 33)], ['ma 13/50', (o) => SIS.ma(o, 13, 50)]];
for (const g of ['A', 'B']) { const veri = GR[g].map(hazirla); console.log('== SINAV ' + g); for (const [ad, fn] of S) { const on = new Map(veri.map((o) => [o, fn(o)])); for (const s of ['ham', 'itki']) yaz(ad + ' · ' + s, ozet(veri, (o) => SUZ[s](o, on.get(o)))); } }
