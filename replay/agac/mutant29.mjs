import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
process.chdir('C:/Users/follo/Desktop/Trading/Followoney');
const E = 'aggr-native/engine/';
const A = ['--test', 'tests/agac.test.mjs'], K = ['--test', '--test-name-pattern', 'canlı bölge karnesi', 'tests/cizim.test.mjs'], F = ['--test', '--test-name-pattern', 'efektler', 'tests/cizim.test.mjs'];
const BAS = +process.argv[2] || 0, SON = +process.argv[3] || 99;
const M = [
 ['agac-cekirdek.js', "if (c > this.a + kt) { this.a = c; y = 1; }", "if (c > this.a + kt) { this.a += kt; y = 1; }", A],
 ['agac-cekirdek.js', "else if (c < this.a - kt) { this.a = c; y = -1; }", "else if (c <= this.a - kt * 0.98) { this.a = c; y = -1; }", A],
 ['agac-cekirdek.js', "this.fy.durum === this.d ? this.d : 0", "this.fy.durum !== -this.d ? this.d : 0", A],
 ['agac-cekirdek.js', "if (this.p && this.d !== this.p) this.kapat(i, c);", "if (this.p && this.d !== this.p) this.kapat(i, b.o);", A],
 ['agac-cekirdek.js', "i >= this.fy.S.bas", "i >= 0", A],
 ['agac-cekirdek.js', "* H.yon * 1e4 - S.maliyet", "* H.yon * 1e4", A],
 ['agac-cekirdek.js', "H.yon = this.d; H.gp = c;", "H.yon = this.d; H.gp = b.o;", A],
 ['agac-cekirdek.js', "this.p = this.d; this.bekleyen = null;", "this.p = this.d;", A],
 ['agac-cekirdek.js', "this.egri[this.egri.length - 1] + t.bp", "this.egri[this.egri.length - 1] + Math.abs(t.bp)", A],
 ['agac-cekirdek.js', "this.a / (1 + q)", "this.a * (1 - q)", A],
 ['agac-cekirdek.js', "this.a / (1 - q)", "this.a * (1 + q)", A],
 ['agac-cekirdek.js', "this.S.yuzde / 100", "this.S.yuzde / 90", A],
 ['fy-bolge.js', "return q.yon === z.yon && q.ob &&", "return q.ob &&", A],
 ['fy-bolge.js', "< 0.35 * atr); });", "< 0.9 * atr); });", A],
 ['fy-bolge.js', "if (u - a <= 2 * atr)", "if (u - a <= 9 * atr)", A],
 ['fy-bolge.js', "(w.yon > 0 ? fiyat < alt : fiyat > ust)", "(w.yon > 0 ? fiyat < alt : false)", A],
 ['fy-bolge.js', "if (z.ust - z.alt >= 0.35 * atr) out.push(z);", "out.push(z);", A],
 ['fy-bolge.js', "lo = y ? z.alt : Math.max(z.alt, fiyat), hi = y ? Math.min(z.ust, fiyat) : z.ust, H", "lo = z.alt, hi = z.ust, H", A],
 ['fy-bolge.js', "var a1 = 2 * fiyat - hi, a2 = 2 * fiyat - lo", "var a1 = 2 * fiyat - hi - (hi - lo), a2 = 2 * fiyat - lo", A],
 ['fy-bolge.js', "kz = y ? pr.ask : pr.bid", "kz = y ? pr.bid : pr.ask", A],
 ['fy-bolge.js', "Math.min(u1, u2) + pr.step < yakin", "Math.max(u1, u2) + pr.step < yakin", A],
 ['fy-bolge.js', "0.75 * (hi - lo)) return", "0.2 * (hi - lo)) return", A],
 ['fy-bolge.js', "d.duvar.v >= 0.25 * d.top", "true", A],
 ['fy-bolge.js', "!!d.duvar && d.oran >= 0.8 &&", "!!d.duvar &&", A],
 ['fy-bolge.js', "w.yon === z.yon && w.p >= lo", "w.p >= lo", A],
 ['fy-bolge.js', "FY_BOS = 0.65", "FY_BOS = 0.2", A],
 ['fy-bolge.js', "if (Math.abs(yol) < g.atr) return;", "if (Math.abs(yol) < g.atr * 0.4) return;", K],
 ['fy-bolge.js', "var tuttu = yol > 0", "var tuttu = yol < 0", K],
 ['fy-bolge.js', "uiKaydet(); s.giris = null;", "uiKaydet();", K],
 ['fy-bolge.js', "(s.hal === 'yakin' || s.hal === 'uzak') && uzak < 0", "uzak < 0.35 * atr", K],
 ['fy-bolge.js', "yol = (p - g.ref) * z.yon", "yol = (p - g.ref)", K],
 ['efekt.js', "if (u >= 1) return false;", "if (u >= 3) return false;", F],
 ['efekt.js', "if (efL.length > 22) efL.shift();", "", F],
 ['efekt.js', "(ui.efekt === 'sade' && !EF_SADE[tip])", "false", F],
 ['efekt.js', "return ui.efekt !== 'yok' &&", "return true &&", F],
 ['efekt.js', "if (!sonlu(x1, x2, y)) return;", "", F],
 ['efekt.js', "var x = C.x(o.t), y = C.y(o.p); if (!sonlu(x, y)) return; var b = yumusak", "var x = C.x(o.t), y = C.y(o.p); var b = yumusak", F]
];
M.splice(0, M.length, ...M.slice(BAS, SON)); let yak = 0; const kac = [];
for (const [f, a, b, t] of M) { const asil = readFileSync(E + f, 'utf8'), s = asil.replace(/\r\n/g, '\n'); if (s.split(a).length !== 2) { console.log('KALIP ' + s.split(a).length, a); continue; } writeFileSync(E + f, s.replace(a, () => b)); let r; try { r = spawnSync(process.execPath, t, { encoding: 'utf8', timeout: 90000 }); } finally { writeFileSync(E + f, asil); } const oldu = r.status !== 0; if (oldu) yak++; else kac.push(f + ': ' + a + ' → ' + b); }
console.log('yakalanan', yak, '/', M.length); kac.forEach((x) => console.log('KAÇTI', x));
