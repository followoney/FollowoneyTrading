import { readFileSync } from 'node:fs';
import { GR, hazirla } from '../iz/iz_sina.mjs';
const E = 'C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/', src = ['fy-cekirdek.js', 'iz-cekirdek.js', 'agac-cekirdek.js'].map((f) => readFileSync((f.startsWith('agac') ? 'C:/Users/follo/Desktop/Trading/Followoney/replay/eski/' : E) + f, 'utf8')).join('');
const yap = (ek) => new Function('function clamp(x,a,b){return x<a?a:x>b?b:x}\n' + src.replace(...ek) + '\nreturn { Agacorman };')().Agacorman;
const V = { gemideki: yap(['@@','@@']) };
for (const [ad, A] of Object.entries(V)) for (const g of ['GEL 1s', 'GEL 15d']) for (const isin of [1500, 3000, 6000]) {
  let fark = 0, yfark = 0, n = 0, gir = 0, girF = 0;
  for (const f of GR[g]) { const l = hazirla(f).l; for (let bas = 0; bas + isin + 137 + 400 < l.length && bas < 40000; bas += 5000) {
    const son = bas + isin + 137 + 400, a = new A({}), b = new A({}); for (let i = bas; i < son; i++) a.ekle(l[i]); for (let i = bas + 137; i < son; i++) b.ekle(l[i]);
    const N = son - bas; for (let q = N - 230; q < N; q++) { n++; if (a.tak[q] !== b.tak[q - 137]) fark++; if (a.yon[q] !== b.yon[q - 137]) yfark++; if (a.tak[q] && a.tak[q] !== a.tak[q - 1]) { gir++; if (!(b.tak[q - 137] === a.tak[q] && b.tak[q - 138] !== a.tak[q])) girF++; } }
  } }
  console.log(ad, g, 'ısınma', isin, '| farklı mum %' + (100 * fark / n).toFixed(1), 'yön farkı %' + (100 * yfark / n).toFixed(1), '| giriş', gir, 'kayan', girF);
}
