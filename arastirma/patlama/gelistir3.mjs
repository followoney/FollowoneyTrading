// GELİŞTİRME 3. tur: piyasa ısısı (son 24 saatte ateşlenen hazırlık kontratı sayısı) ve geri çekilme girişleri (G1, G2).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { degerlendir, tablo } from './degerlendir.mjs';
import { GELISTIRME_SON, KOK } from '../../tarama/ortak.mjs';
const H = (x) => x.alpha === 1 || x.yas < 250;
const R2 = (x) => H(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15, R3 = (x) => H(x) && x.vk1 >= 20 && x.r1 >= 0.05 && x.r1 <= 0.25, R4 = (x) => x.buy3 >= 0.55 && x.vk3 >= 3 && x.r3 > 0;
const ADAY = [
  { ad: 'herşey', f: () => true },
  { ad: 'H', f: H },
  { ad: 'H ısıO<0.7', f: (x) => H(x) && x.isiO < 0.7 },
  { ad: 'H ısıO .7..1.3', f: (x) => H(x) && x.isiO >= 0.7 && x.isiO < 1.3 },
  { ad: 'H ısıO 1.3..2', f: (x) => H(x) && x.isiO >= 1.3 && x.isiO < 2 },
  { ad: 'H ısıO≥2', f: (x) => H(x) && x.isiO >= 2 },
  { ad: 'R2', f: R2 },
  { ad: 'R2 ısıO<0.7', f: (x) => R2(x) && x.isiO < 0.7 },
  { ad: 'R2 ısıO≥1.3', f: (x) => R2(x) && x.isiO >= 1.3 },
  { ad: 'R2 ısıO≥2', f: (x) => R2(x) && x.isiO >= 2 },
  { ad: 'R3', f: R3 },
  { ad: 'R3 ısıO≥1.3', f: (x) => R3(x) && x.isiO >= 1.3 },
  { ad: 'R4 H', f: (x) => R4(x) && H(x) },
  { ad: 'R4 H ısıO≥1.3', f: (x) => R4(x) && H(x) && x.isiO >= 1.3 },
  { ad: 'R4 H ısıO<0.7', f: (x) => R4(x) && H(x) && x.isiO < 0.7 },
];
const R = degerlendir(ADAY, { bas: 0, son: GELISTIRME_SON });
const T = 'GELİŞTİRME DÖNEMİ · 3. tur\n' + tablo(R);
writeFileSync(join(KOK, 'gelistirme3.txt'), T + '\n');
// kısa özet: isabet, kat, yön, D, G1, G2
console.log(R.kont + ' kontrat · taban %' + (100 * R.taban).toFixed(2));
console.log('kural'.padEnd(16), 'sinyal  isb%  ×tab  yön7g%  D ort% tH | G1 dolum% ort% tH | G2 dolum% ort% tH');
const p = (x, d = 1) => (isFinite(x) ? (100 * x).toFixed(d) : '-'), q = (x) => (isFinite(x) ? x.toFixed(1) : '-');
for (const r of R.sonuc) if (r.n) console.log(r.ad.padEnd(16), String(r.n).padStart(6), p(r.isabet, 2).padStart(5), q(r.kat).padStart(5), p(r.yon).padStart(7), p(r.Dort).padStart(7), q(r.Dt).padStart(5), '|', p(r.G1d, 0).padStart(5), p(r.G1o).padStart(6), q(r.G1t).padStart(5), '|', p(r.G2d, 0).padStart(5), p(r.G2o).padStart(6), q(r.G2t).padStart(5));
