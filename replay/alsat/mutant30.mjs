import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
process.chdir('C:/Users/follo/Desktop/Trading/Followoney');
const F = 'aggr-native/engine/alsat-cekirdek.js', A = ['--test', 'tests/alsat.test.mjs'];
const M = [
 ["if (ol[q].tip === 'ic') t", "if (ol[q].tip === 'ic' && ol[q].choch) t"],
 ["return u && !u.kirik ? u.p : NaN", "return u ? u.p : NaN"],
 ["t.choch ? 'donus' : 'devam'", "t.choch ? 'devam' : 'donus'"],
 ["K.ruzgar && !K.engel && K.yer", "K.ruzgar && K.yer"],
 ["K.ruzgar && !K.engel && K.yer", "K.ruzgar && !K.engel"],
 ["if (h) this.ust.ekle(h); this.hb", "this.hb = null; if (h) this.ust.ekle(h); this.ust.ekle(b); this.hb"],
 ["this.sn * this.S.kat, t", "this.sn * 5, t"],
 ["K.on = K.on.filter(function (x) { return x.t < t1; });", ""],
 ["K.t1 = b.t === t ? t : t + K.sn;", "K.t1 = t;"],
 ["K.on[0].t + K.sn <= son", "K.on[0].t <= son"],
 ["if (son >= t + K.sn)", "if (son >= t)"],
 ["h1: B ? this.h1.durum * y : a", "h1: a"],
 ["h4: B ? this.h4.durum * y : b", "h4: b"],
 ["(y > 0 ? (te - c) / b : (c - di) / b)", "(y > 0 ? (c - di) / b : (te - c) / b)"],
 ["u.f - y * this.S.tampon * this.fy.atr", "u.f"],
 ["u.f - y * this.S.tampon", "u.p - y * this.S.tampon"],
 ["k.h1 > 0 && (k.d > 0 || k.hd > 0 || k.h4 > 0)", "k.h1 > 0"],
 ["k.h1 < 0 || k.h4 < 0, geri", "k.h1 < 0, geri"],
 ["engel: k.d < 0 || ", "engel: "],
 ["g < this.S.geri, kat", "g < 0.8, kat"],
 ["y > 0 ? Math.min(b.o, P.stop) : Math.max(b.o, P.stop), o", "P.stop, o"],
 ["P.yari ? (P.hedef + c) / 2 : c", "P.yari ? P.hedef : c"],
 ["P.stop = P.gp; }", "}"],
 ["if (P.yari && u) P.stop", "if (u) P.stop"],
 ["Math.max(P.stop, u.f) : Math.min(P.stop, u.f)", "u.f : u.f"],
 ["(g - this.S.maliyet / 1e4) / P.r", "g / P.r"],
 ["r / this.fy.atr < this.S.maxR", "true"],
 ["if (!tamam) {", "if (false) {"],
 ["if (this.p || i <= this.kapI) return;", "if (this.p) return;"],
 ["if (!H.p && i > H.kapI)", "if (!H.p)"],
 ["if (i < S.bas || !(f.atr > 0)) return;", "if (i < 60 || !(f.atr > 0)) return;"],
 ["hedef: c + y * this.S.hedef * r", "hedef: c + y * 1.2 * r"],
 ["K.n++; K.R += r.R;", "K.n++; K.R += Math.abs(r.R);"],
];
const B = +process.argv[2] || 0, S = +process.argv[3] || 99; let yak = 0; const kac = [], L = M.slice(B, S);
for (const [a, b] of L) { const asil = readFileSync(F, 'utf8'), s = asil.replace(/\r\n/g, '\n'); if (s.split(a).length !== 2) { console.log('KALIP ' + s.split(a).length, a); continue; } writeFileSync(F, s.replace(a, () => b)); let r; try { r = spawnSync(process.execPath, A, { encoding: 'utf8', timeout: 60000 }); } finally { writeFileSync(F, asil); } if (r.status !== 0) yak++; else kac.push(a + ' → ' + b); }
console.log('yakalanan', yak, '/', L.length); kac.forEach((x) => console.log('KAÇTI', x));
