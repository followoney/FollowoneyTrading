import { YENI, DEV, yukle, kos, ozet, yaz } from './pa_sina.mjs';
import { readFileSync, existsSync } from 'node:fs';
const ic = (s) => s.tip === 'icdonus' && s.rA < 6, ters = (s) => s.d >= 0 && s.hd >= 0, dev = (s) => s.d > 0 || s.hd > 0, sup = (s) => s.sw <= 24 && s.swA;
const KURAL = (s) => ic(s) && ters(s) && (dev(s) || sup(s)) && s.dr < 0.5;
for (const sn of [300, 900, 600, 1800, 3600]) { const V = yukle(YENI, sn); console.log('== S1 yeni coinler ' + sn / 60 + ' dk (' + V.length + ')'); yaz('KURAL · ½1R+iç iz', ozet(kos(V, KURAL, '½1R+iz'), V)); yaz('filtresiz iç CHoCH', ozet(kos(V, ic, '½1R+iz'), V)); yaz('yalnız devam', ozet(kos(V, (s) => KURAL(s) && dev(s), '½1R+iz'), V)); yaz('yalnız süpürme', ozet(kos(V, (s) => KURAL(s) && !dev(s), '½1R+iz'), V)); yaz('KURAL · 1R', ozet(kos(V, KURAL, '1R'), V)); yaz('KURAL · 2R', ozet(kos(V, KURAL, '2R'), V)); yaz('KURAL · ana iz', ozet(kos(V, KURAL, 'ana iz'), V)); }
