import { DEV, yukle, kos, ozet, CIKIS } from './pa_sina.mjs';
const V = { 5: yukle(DEV, 300), 15: yukle(DEV, 900), 60: yukle(DEV, 3600) };
const ic = (s) => s.tip === 'icdonus' && s.rA < 6;
const O = {
 'A0 devam (itki + iç CHoCH)': (s) => ic(s) && s.d > 0,
 'A1 + üst dilim ters değil': (s) => ic(s) && s.d > 0 && s.hd >= 0,
 'A2 + üst dilim yapı aynı': (s) => ic(s) && s.d > 0 && s.hy > 0,
 'A3 + üst dilim itki aynı': (s) => ic(s) && s.d > 0 && s.hd > 0,
 'A4 + sığ geri (<.38)': (s) => ic(s) && s.d > 0 && s.dr < 0.38,
 'A5 + süpürme ≤24': (s) => ic(s) && s.d > 0 && s.sw <= 24,
 'A6 + bölgeden': (s) => ic(s) && s.d > 0 && s.zon,
 'B0 ana süpürme + CHoCH': (s) => ic(s) && s.sw <= 24 && s.swA,
 'B1 + geri<.7': (s) => ic(s) && s.sw <= 24 && s.swA && s.dr < 0.7,
 'B2 + yapı aynı': (s) => ic(s) && s.sw <= 24 && s.swA && s.yap > 0,
 'B3 + üst dilim ters değil': (s) => ic(s) && s.sw <= 24 && s.swA && s.hd >= 0,
 'B4 sup_choch olayı': (s) => s.tip === 'sup_choch' && s.rA < 6,
 'C0 üst dilim itki + iç CHoCH': (s) => ic(s) && s.hd > 0,
 'C1 + geri<.5': (s) => ic(s) && s.hd > 0 && s.dr < 0.5,
 'C2 itki ya da üst dilim itki, ters yok': (s) => ic(s) && (s.d > 0 || s.hd > 0) && s.d >= 0 && s.hd >= 0,
 'D0 A0 ∪ B0': (s) => ic(s) && (s.d > 0 || (s.sw <= 24 && s.swA)),
 'D1 C2 ∪ B3': (s) => ic(s) && s.d >= 0 && s.hd >= 0 && (s.d > 0 || s.hd > 0 || (s.sw <= 24 && s.swA)),
 'E0 itki çıkışı': (s) => s.tip === 'itki' && s.rA < 5,
 'E1 itki + üst dilim itki': (s) => s.tip === 'itki' && s.rA < 5 && s.hd > 0,
 'E2 itki + üst dilim ters değil': (s) => s.tip === 'itki' && s.rA < 5 && s.hd >= 0,
 'E3 itki + süpürme≤60': (s) => s.tip === 'itki' && s.rA < 5 && s.sw <= 60,
};
for (const ck of ['1R', '1.5R', '2R', '3R', '½1R+iz', 'iç iz', 'ana iz']) { console.log('## ' + ck); for (const [ad, f] of Object.entries(O)) { const r = [5, 15, 60].map((k) => { const z = ozet(kos(V[k], f, ck), V[k]); return `${String(z.n).padStart(4)} %${z.kaz.toFixed(0)} ham ${z.ham.toFixed(2).padStart(5)} net ${z.R.toFixed(2).padStart(5)} t${z.t.toFixed(1).padStart(5)} ${z.bp.toFixed(0).padStart(4)}bp ${z.coin} ${z.y.map((q) => q.toFixed(2)).join('/')}`; }); console.log(ad.padEnd(40), r.join(' | ')); } }
