// Stop + aralık bilgisi birleşimleri (GELİŞTİRME)
import { GR, AILE, hazirla, ozet, yaz } from './iz_sina.mjs';
/** C1 yön yalnız yapıyla aynıysa · C2 itkiyle gir, stopla çık · C3 dönüş ancak itki onaylarsa · C4 aralıkta nakit */
export const B = {
  duz: (o, s) => s.d,
  yapiyla: (o, s) => s.d.map((d, i) => (d === o.yapi[i] ? d : 0)),
  itkiGir: (o, s) => { const r = new Int8Array(o.n); let p = 0; for (let i = 1; i < o.n; i++) { if (p && s.d[i] !== p) p = 0; if (!p && o.d[i] && o.d[i] === s.d[i]) p = o.d[i]; r[i] = p; } return r; },
  // C3: stop döndü ama fiyat aralıktaysa dönüş BEKLETİLİR; itki aynı yönde gelince onaylanır. ters itki gelirse bekleyen dönüş düşer.
  onayli: (o, s) => { const r = new Int8Array(o.n); let p = 0; for (let i = 1; i < o.n; i++) { if (s.d[i] !== p && o.d[i] === s.d[i]) p = s.d[i]; r[i] = p; } return r; },
  // C3b: onaylı + stop ters döndüğünde nakde geç, onay gelince yeni yön
  nakitli: (o, s) => { const r = new Int8Array(o.n); let p = 0; for (let i = 1; i < o.n; i++) { if (p && s.d[i] !== p) p = 0; if (!p && o.d[i] === s.d[i] && o.d[i]) p = s.d[i]; r[i] = p; } return r; },
  aralikNakit: (o, s) => s.d.map((d, i) => (o.d[i] ? d : 0)),
  // yalnız aralık DIŞINDA dönüşe izin: itki varken ters itki olmadan dönme
  kilit: (o, s) => { const r = new Int8Array(o.n); let p = 0; for (let i = 1; i < o.n; i++) { if (s.d[i] !== p && o.d[i] !== p) p = o.d[i] === s.d[i] || o.d[i] === 0 ? s.d[i] : p; r[i] = p; } return r; }
};
export const STOP = { 'most k3 n3': (o) => AILE.most(o, 3, 3), 'most k5 n3': (o) => AILE.most(o, 5, 3), 'most k5 n10': (o) => AILE.most(o, 5, 10), 'most k8 n10': (o) => AILE.most(o, 8, 10), 'atriz k5': (o) => AILE.atriz(o, 5), 'vstop k8': (o) => AILE.vstop(o, 8) };
if (process.argv[3] === 'gelistir') for (const g of ['GEL 1s', 'GEL 15d']) { const veri = GR[g].map(hazirla); console.log('== ' + g); for (const st in STOP) { const on = new Map(veri.map((o) => [o, STOP[st](o)])); for (const b of ['duz', 'yapiyla', 'itkiGir', 'onayli', 'aralikNakit']) yaz(st + ' ' + b, ozet(veri, (o) => B[b](o, on.get(o)))); } }
