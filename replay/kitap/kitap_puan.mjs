import { UC, hazir, K4, ICK, TERS, DV } from './kitap.mjs';
import { kos } from './pa_sina.mjs';
const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), KES = 1732406400, V = {}; const TF = [5, 10, 15, 30, 60, 120]; for (const k of TF) V[k] = UC.map((c) => hazir(c, k * 60).o);
export const C = { sikisma: (s) => s.rvo < 0.7, ikinci: (s) => s.tzk > 0, poc: (s) => s.dunSekil > 0.2, geri: (s) => s.adOrt > 1.3, mom28: (s) => s.mom28 > 0, liv: (s) => s.lv === 1 };
const puan = (s) => Object.values(C).filter((f) => f(s)).length, satir = (ad, R) => { const x = R.map((r) => r.R), mm = m(x), sd = Math.sqrt(m(x.map((v) => (v - mm) ** 2))), y = (p) => { const q = R.filter(p); return q.length ? m(q.map((r) => r.R)).toFixed(2) : '-'; }; console.log(ad.padEnd(26), String(R.length).padStart(5), '%' + (100 * x.filter((v) => v > 0).length / x.length).toFixed(0), 'net', mm.toFixed(3).padStart(6), 't', (mm / sd * Math.sqrt(x.length)).toFixed(1).padStart(4), '|', y((r) => r.t < KES), y((r) => r.t >= KES), '|', UC.map((c) => c + ' ' + y((r) => r.o.ad === c)).join(' ')); };
console.log('## eşik taraması (hepsi K4, 5-120 dk birlikte)');
const hep = (f) => TF.flatMap((k) => kos(V[k], (s) => K4(s) && f(s), '½1R+iz'));
for (const [a, b] of [[0, 0.4], [0.4, 0.55], [0.55, 0.7], [0.7, 0.85], [0.85, 1], [1, 1.2], [1.2, 1.5], [1.5, 9]]) satir('rvo ' + a + '-' + b, hep((s) => s.rvo >= a && s.rvo < b));
for (const [a, b] of [[-1, -0.6], [-0.6, -0.2], [-0.2, 0.2], [0.2, 0.6], [0.6, 1.1]]) satir('POC yeri ' + a + '..' + b, hep((s) => s.dunSekil >= a && s.dunSekil < b));
for (const n of [0, 1, 2, 3]) satir('önceki tuzak ' + n, hep((s) => (n === 3 ? s.tzk >= 3 : s.tzk === n)));
for (const [a, b] of [[0, 0.6], [0.6, 0.9], [0.9, 1.3], [1.3, 1.8], [1.8, 9]]) satir('geri/ort ' + a + '-' + b, hep((s) => s.adOrt >= a && s.adOrt < b));
for (const [a, b] of [[-9, -0.1], [-0.1, 0], [0, 0.05], [0.05, 0.15], [0.15, 0.3], [0.3, 9]]) satir('mom28 ' + a + '..' + b, hep((s) => s.mom28 >= a && s.mom28 < b));
console.log('## puan (6 ölçüt)'); for (const k of [...TF, 0]) { const vv = k ? [k] : TF; for (const p of [[0, 1], [2], [3], [4], [5, 6]]) satir((k ? k + 'dk' : 'hepsi') + ' puan ' + p.join('-'), vv.flatMap((q) => kos(V[q], (s) => K4(s) && p.includes(puan(s)), '½1R+iz'))); }
console.log('## puan≥3, dilim dilim'); for (const k of TF) { satir(k + 'dk puan≥3', kos(V[k], (s) => K4(s) && puan(s) >= 3, '½1R+iz')); satir(k + 'dk puan≥4', kos(V[k], (s) => K4(s) && puan(s) >= 4, '½1R+iz')); }
console.log('## birini çıkar (puan≥3 kalan 5 ölçütle)'); for (const ad of Object.keys(C)) { const pp = (s) => Object.entries(C).filter(([a]) => a !== ad).filter(([, f]) => f(s)).length; satir('çıkar ' + ad, TF.flatMap((k) => kos(V[k], (s) => K4(s) && pp(s) >= 3, '½1R+iz'))); }
