import { GR, AILE, hazirla, ozet, yaz } from './iz_sina.mjs';
import { B, STOP } from './iz_birlesim.mjs';
for (const g of ['A', 'B']) { const veri = GR[g].map(hazirla); console.log('== SINAV ' + g); yaz('Followoney itki (kıyas)', ozet(veri, (o) => o.d)); for (const st of ['most k5 n3', 'most k3 n3', 'most k5 n10', 'most k8 n10', 'atriz k5']) for (const b of ['duz', 'itkiGir', 'yapiyla']) yaz(st + ' ' + b, ozet(veri, (o) => B[b](o, STOP[st](o)))); }
