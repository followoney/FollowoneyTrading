// GELİŞTİRME koşusu: aday kurallar YALNIZ geliştirme döneminde ölçülür (sınav dönemine dokunmaz).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { degerlendir, tablo } from './degerlendir.mjs';
import { GELISTIRME_SON, KOK } from '../../tarama/ortak.mjs';
const genc = (x) => x.alpha === 1 || x.yas < 250; // hazırlık katmanı: Alpha etiketli ya da 250 günden genç kontrat
const ADAY = [
  { ad: 'herşey (her saat)', f: () => true },
  { ad: 'BIST abdullah (düzeltilmiş)', f: (x) => x.abdullah },
  { ad: 'BIST abdullah (özgün hata)', f: (x) => x.abdullahOrj },
  { ad: 'BIST üst 1a', f: (x) => x.ust1a },
  { ad: 'BIST profesör', f: (x) => x.profesor },
  { ad: 'H: alpha', f: (x) => x.alpha === 1 },
  { ad: 'H: alpha|genç', f: genc },
  { ad: 'vk3≥3', f: (x) => x.vk3 >= 3 },
  { ad: 'vk3≥5', f: (x) => x.vk3 >= 5 },
  { ad: 'vk3≥10', f: (x) => x.vk3 >= 10 },
  { ad: 'vk3≥5 r3 2..15%', f: (x) => x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15 },
  { ad: 'H+ vk3≥5 r3 2..15%', f: (x) => genc(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15 },
  { ad: 'H+ vk3≥3 nk1≥3 r3 1..10%', f: (x) => genc(x) && x.vk3 >= 3 && x.nk1 >= 3 && x.r3 >= 0.01 && x.r3 <= 0.1 },
  { ad: 'vk1≥10 r1 3..15%', f: (x) => x.vk1 >= 10 && x.r1 >= 0.03 && x.r1 <= 0.15 },
  { ad: 'H+ vk1≥10 r1 3..15%', f: (x) => genc(x) && x.vk1 >= 10 && x.r1 >= 0.03 && x.r1 <= 0.15 },
  { ad: 'H+ vk1≥20 r1 5..25%', f: (x) => genc(x) && x.vk1 >= 20 && x.r1 >= 0.05 && x.r1 <= 0.25 },
  { ad: 'birikim: sessiz≥1.5 r72<10% dar<15%', f: (x) => x.sessiz >= 1.5 && x.r72 < 0.1 && x.dar72 < 0.15 },
  { ad: 'H+ birikim', f: (x) => genc(x) && x.sessiz >= 1.5 && x.r72 < 0.1 && x.dar72 < 0.15 },
  { ad: 'dipten: tepe90<.4 vk3≥5 r3≥2%', f: (x) => x.tepe90 < 0.4 && x.vk3 >= 5 && x.r3 >= 0.02 },
  { ad: 'H+ dipten', f: (x) => genc(x) && x.tepe90 < 0.4 && x.vk3 >= 5 && x.r3 >= 0.02 },
  { ad: 'iri işlem: sz≥1.5 vk3≥3 r3>0', f: (x) => x.sz >= 1.5 && x.vk3 >= 3 && x.r3 > 0 },
  { ad: 'H+ vk24≥3 r24 5..30%', f: (x) => genc(x) && x.vk24 >= 3 && x.r24 >= 0.05 && x.r24 <= 0.3 },
  { ad: 'H+ güçlü: vk3≥8 nk1≥5 r3 3..20% r24<40%', f: (x) => genc(x) && x.vk3 >= 8 && x.nk1 >= 5 && x.r3 >= 0.03 && x.r3 <= 0.2 && x.r24 < 0.4 },
  { ad: 'alıcı: buy3≥.55 vk3≥3 r3>0', f: (x) => x.buy3 >= 0.55 && x.vk3 >= 3 && x.r3 > 0 },
];
const R = degerlendir(ADAY, { bas: 0, son: GELISTIRME_SON });
const T = 'GELİŞTİRME DÖNEMİ\n' + tablo(R);
writeFileSync(join(KOK, 'gelistirme.txt'), T + '\n'); console.log(T);
