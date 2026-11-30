import { UC, hazir, K4, seri, Livermore } from './kitap.mjs';
import { topla, kos } from './pa_sina.mjs';
import { kume } from './kitap_kume.mjs';
const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
// sade Livermore: son trend yönü + doğal tepki yok (fiyat son uçtan D'den az uzak) — yakınsak tanım: yön = son ana kırılım (kapanış son onaylı tepe/dibi geçti)
for (const k of [5, 15, 30, 60]) { const U = [...UC.map((c) => hazir(c, k * 60).o), ...UC.map((c) => hazir(c, k * 60, ['m5g']).o)]; for (const [ad, f] of [['K4+mom28', () => 1], ['+Livermore', (s) => s.lv === 1], ['+ana yapı aynı', (s) => s.yap > 0], ['+ana yapı ve 4x yapı', (s) => s.yap > 0 && s.hy > 0], ['+kendi itki', (s) => s.d > 0], ['+iç yapı öncesi', (s) => s.yap > 0 && s.dr < 0.38], ['Liv var yapı yok', (s) => s.lv === 1 && s.yap <= 0], ['yapı var Liv yok', (s) => s.lv !== 1 && s.yap > 0]]) { const a = kos(U, (s) => K4(s) && s.mom28 > 0 && f(s), '½1R+iz'); console.log(k + 'dk', ad.padEnd(22), String(a.length).padStart(4), '%' + (100 * a.filter((r) => r.R > 0).length / a.length).toFixed(0), m(a.map((r) => r.R)).toFixed(3), 't' + kume(a).toFixed(1)); } }
