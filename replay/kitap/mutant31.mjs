import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
process.chdir('C:/Users/follo/Desktop/Trading/Followoney');
const E = 'aggr-native/engine/', A = ['--test', 'tests/alsat.test.mjs'], S = ['--test', '--test-name-pattern', 'sinyal masası', 'tests/cizim.test.mjs'];
const M = [
 ['alsat-cekirdek.js', 'this.gk[this.gun - 1], b = this.gk[this.gun - 28]', 'this.gunC, b = this.gk[this.gun - 28]', A],
 ['alsat-cekirdek.js', 'b = this.gk[this.gun - 28]', 'b = this.gk[this.gun - 29]', A],
 ['alsat-cekirdek.js', 'Math.log(a / b) * y : NaN', 'Math.log(a / b) : NaN', A],
 ['alsat-cekirdek.js', 't.yon === y && i - t.i < n', 't.yon === -y && i - t.i < n', A],
 ['alsat-cekirdek.js', 't.yon === y && i - t.i < n', 't.yon === y && i - t.i < 60', A],
 ['alsat-cekirdek.js', 'if (U[q].tur === -y) g.push', 'if (U[q].tur === y) g.push', A],
 ['alsat-cekirdek.js', 'if (g.length < 3) return NaN;', 'if (g.length < 2) return NaN;', A],
 ['alsat-cekirdek.js', 'return g[0] / (t / (g.length - 1));', 'return g[0] / (t / g.length);', A],
 ['alsat-cekirdek.js', 'dv = k.h1 > 0 && k.d > 0', 'dv = k.h1 > 0', A],
 ['alsat-cekirdek.js', 'dv = k.h1 > 0 && k.d > 0', 'dv = k.d > 0', A],
 ['alsat-cekirdek.js', 'akinti: mm > 0', 'akinti: !(mm < 0)', A],
 ['alsat-cekirdek.js', '&& K.akinti && (', '&& (', A],
 ['alsat-cekirdek.js', '(!this.yildizSart || K.yildiz > 0)', 'true', A],
 ['alsat-cekirdek.js', 'this.yildizSart = this.sn < 600;', 'this.yildizSart = this.sn < 900;', A],
 ['alsat-cekirdek.js', 'var z = this.fy[this.iz], u', 'var z = this.fy.ic, u', A],
 ['alsat-cekirdek.js', "(this.iz === 'ic' || (b.c - u.f) * y > 0)", 'true', A],
 ['alsat-cekirdek.js', "if (this.gun !== null && gn !== this.gun) this.gk[this.gun] = this.gunC;", '', A],
 ['alsat-cekirdek.js', 'this.p.yildiz = K.yildiz;', 'this.p.yildiz = 0;', A],
 ['alsat-cekirdek.js', "!K.yer ? 'yer' : !K.akinti ? 'akinti' : 'yildiz'", "'yer'", A],
 ['alsat-cekirdek.js', "(ik ? 1 : 0) + (nf ? 1 : 0)", "(ik ? 1 : 0)", A],
 ['alsat-cekirdek.js', 'K.ruzgar && !K.engel && K.yer', 'K.ruzgar && K.yer', A],
 ['masa.js', 'if (!ui.masa.tara) return;', '', S],
 ['masa.js', 'if (!ui.masa.bil ||', 'if (', S],
 ['masa.js', 'H.alT = H.son.t;\n  }', '}', S],
 ['masa.js', 'm.t <= H.alT) return;', 'false) return;', S],
 ['masa.js', 'h1: sn < 3600 ? h1.l : null, h4', 'h1: null, h4', S],
 ['masa.js', 'g1: g1.l } })', 'g1: null } })', S],
 ['masa.js', "if (m === 'k-') masaKit += KITAPLIK.length - 1;", '', S],
 ['masa.js', 'sonra.forEach(function (b) { H.z.ekle(b); H.son = b; });', 'sonra.forEach(function (b) { H.z.ekle(b); });', S],
];
const B = +process.argv[2] || 0, SN = +process.argv[3] || 99; let yak = 0; const kac = [], L = M.slice(B, SN);
for (const [f, a, b, t] of L) { const asil = readFileSync(E + f, 'utf8'), s = asil.replace(/\r\n/g, '\n'); if (s.split(a).length !== 2) { console.log('KALIP ' + s.split(a).length, a); continue; } writeFileSync(E + f, s.replace(a, () => b)); let r; try { r = spawnSync(process.execPath, t, { encoding: 'utf8', timeout: 60000 }); } finally { writeFileSync(E + f, asil); } if (r.status !== 0) yak++; else kac.push(f + ': ' + a + ' → ' + b); }
console.log('yakalanan', yak, '/', L.length); kac.forEach((x) => console.log('KAÇTI', x));
