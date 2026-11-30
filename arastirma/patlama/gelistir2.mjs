// GELİŞTİRME 2. tur: "ilk uyanış" (önceki haftada sıçrama yokken gelen ilk hacim patlaması). Yalnız geliştirme dönemi.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { degerlendir, tablo } from './degerlendir.mjs';
import { GELISTIRME_SON, KOK } from '../../tarama/ortak.mjs';
const genc = (x) => x.alpha === 1 || x.yas < 250, al = (x) => x.alpha === 1;
const ates = (x) => x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15;
const ADAY = [
  { ad: 'herşey (her saat)', f: () => true },
  { ad: 'H: alpha', f: al },
  { ad: 'H: alpha|genç', f: genc },
  { ad: 'H+ vk1≥20 r1 5..25%', f: (x) => genc(x) && x.vk1 >= 20 && x.r1 >= 0.05 && x.r1 <= 0.25 },
  { ad: 'ateş: vk3≥5 r3 2..15%', f: ates },
  { ad: 'uyanış: uyku<3 + ateş', f: (x) => x.uyku < 3 && ates(x) },
  { ad: 'uyanış: uyku<2 + ateş', f: (x) => x.uyku < 2 && ates(x) },
  { ad: 'H+ uyanış uyku<3', f: (x) => genc(x) && x.uyku < 3 && ates(x) },
  { ad: 'H+ uyanış uyku<2', f: (x) => genc(x) && x.uyku < 2 && ates(x) },
  { ad: 'alpha+ uyanış uyku<3', f: (x) => al(x) && x.uyku < 3 && ates(x) },
  { ad: 'H+ uyanış uyku<3 vk3≥8', f: (x) => genc(x) && x.uyku < 3 && ates(x) && x.vk3 >= 8 },
  { ad: 'H+ uyanış uyku<3 r7g<0', f: (x) => genc(x) && x.uyku < 3 && ates(x) && x.r7g < 0 },
  { ad: 'H+ uyanış uyku<3 tepe90<.6', f: (x) => genc(x) && x.uyku < 3 && ates(x) && x.tepe90 < 0.6 },
  { ad: 'H+ uyanış uyku<3 nk1≥5 sz≥1.2', f: (x) => genc(x) && x.uyku < 3 && ates(x) && x.nk1 >= 5 && x.sz >= 1.2 },
  { ad: 'H+ uyanış uyku<3 r72<20%', f: (x) => genc(x) && x.uyku < 3 && ates(x) && x.r72 < 0.2 },
  { ad: 'H+ uyku<2 vk1≥10 r1 3..15%', f: (x) => genc(x) && x.uyku < 2 && x.vk1 >= 10 && x.r1 >= 0.03 && x.r1 <= 0.15 },
  { ad: 'eski coin uyanış (yaş≥250, alpha değil)', f: (x) => !genc(x) && x.uyku < 3 && ates(x) },
];
const R = degerlendir(ADAY, { bas: 0, son: GELISTIRME_SON });
const T = 'GELİŞTİRME DÖNEMİ · 2. tur\n' + tablo(R);
writeFileSync(join(KOK, 'gelistirme2.txt'), T + '\n'); console.log(T);
