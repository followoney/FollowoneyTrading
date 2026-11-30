import { UC, hazir, K4, seri } from './kitap.mjs';
import { kos, CIKIS, MAL } from './pa_sina.mjs';
import { kume } from './kitap_kume.mjs';
const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), KES = 1732406400;
// genel çıkış: yarı 1R + iç iz, ek kurallarla
const cik = (P) => (o, s) => { const r = Math.abs(s.c - s.stop), h = s.c + s.y * r * (P.h || 1); let st = s.stop, yari = false, top = 0, uc = s.c; for (let j = s.i + 1; j < o.n; j++) { const b = o.l[j];
  if (s.y > 0 ? b.l <= st : b.h >= st) { const p = s.y > 0 ? Math.min(b.o, st) : Math.max(b.o, st); return [j, yari ? (top * P.pay + p * (1 - P.pay)) : p]; }
  if (!yari && P.pay > 0 && (s.y > 0 ? b.h >= h : b.l <= h)) { yari = true; top = h; if (P.be !== false) st = s.c; }
  uc = s.y > 0 ? Math.max(uc, b.h) : Math.min(uc, b.l);
  const iz = P.iz === 'an' ? (s.y > 0 ? o.anA[j] : o.anU[j]) : (s.y > 0 ? o.icA[j] : o.icU[j]); if ((yari || P.hepIz) && iz > 0 && (b.c - iz) * s.y > 0) st = s.y > 0 ? Math.max(st, iz) : Math.min(st, iz);
  const kar = (b.c - s.c) * s.y / r, kapat = () => [j, yari ? top * P.pay + b.c * (1 - P.pay) : b.c];
  if (P.zaman && !yari && j - s.i >= P.zaman && kar < (P.zk ?? 0)) return kapat();
  if (P.azami && j - s.i >= P.azami) return kapat();
  if (P.anormal && (uc - b.c) * s.y > P.anormal * o.atr[j] && (o.l[j].o - b.c) * s.y > 0.6 * P.anormal * o.atr[j]) return kapat();
  if (P.tersIc && o.icy[j] === -s.y && !yari) return kapat();
  if (P.chan && yari) { const cs = uc - s.y * P.chan * o.atr[j]; st = s.y > 0 ? Math.max(st, cs) : Math.min(st, cs); }
} return [o.n - 1, o.l[o.n - 1].c]; };
const X = { 'temel ½1R+iç iz': { pay: 0.5 }, 'zaman 6 mum <0R': { pay: 0.5, zaman: 6 }, 'zaman 12 <0R': { pay: 0.5, zaman: 12 }, 'zaman 24 <0R': { pay: 0.5, zaman: 24 }, 'zaman 48 <0R': { pay: 0.5, zaman: 48 }, 'zaman 12 <.25R': { pay: 0.5, zaman: 12, zk: 0.25 }, 'zaman 24 <.25R': { pay: 0.5, zaman: 24, zk: 0.25 }, 'zaman 48 <.5R': { pay: 0.5, zaman: 48, zk: 0.5 }, 'anormal 2 ATR': { pay: 0.5, anormal: 2 }, 'anormal 3 ATR': { pay: 0.5, anormal: 3 }, 'ters iç yapı': { pay: 0.5, tersIc: 1 }, '⅓ 1R + iç iz': { pay: 1 / 3 }, '½2R + iç iz': { pay: 0.5, h: 2 }, '½1.5R + iç iz': { pay: 0.5, h: 1.5 }, '½1R + ana iz': { pay: 0.5, iz: 'an' }, '½1R, stop kalır': { pay: 0.5, be: false }, '½1R + avize 4 ATR': { pay: 0.5, chan: 4 }, '½1R + avize 6 ATR': { pay: 0.5, chan: 6 }, 'parça yok, iç iz hep': { pay: 0, hepIz: 1 }, 'parça yok, ana iz hep': { pay: 0, hepIz: 1, iz: 'an' } };
for (const [a, P] of Object.entries(X)) CIKIS[a] = cik(P);
const K5 = (s) => K4(s) && s.mom28 > 0 && s.lv === 1, TF = [5, 15, 30, 60], D = {}; for (const k of TF) D[k] = { y: UC.map((c) => hazir(c, k * 60).o), e: UC.map((c) => hazir(c, k * 60, ['m5g']).o) };
for (const a of Object.keys(X)) console.log(a.padEnd(24), TF.map((k) => { const R = kos(D[k].y, K5, a), E = kos(D[k].e, K5, a), h = [...R, ...E]; return `${k}dk ${m(h.map((r) => r.R)).toFixed(3).padStart(6)} t${kume(h).toFixed(1)} %${(100 * h.filter((r) => r.R > 0).length / h.length).toFixed(0)} (20-22 ${m(E.map((r) => r.R)).toFixed(2)} 22-24 ${m(R.filter((r) => r.t < KES).map((r) => r.R)).toFixed(2)} 24-26 ${m(R.filter((r) => r.t >= KES).map((r) => r.R)).toFixed(2)})`; }).join(' | '));
console.log('## K5 coin coin, ½1R+iz, 2020-26; ★ = ikinci ya da geri'); for (const k of [5, 15, 30, 60]) for (const [ad, f] of [['K4', K4], ['K5', K5], ['K5 ★', (s) => K5(s) && (s.tzk > 0 || s.adOrt > 1.3)], ['K5 ★★', (s) => K5(s) && s.tzk > 0 && s.adOrt > 1.3], ['K5 yıldızsız', (s) => K5(s) && !(s.tzk > 0 || s.adOrt > 1.3)]]) { const h = [...kos(D[k].y, f, 'temel ½1R+iç iz'), ...kos(D[k].e, f, 'temel ½1R+iç iz')]; if (h.length < 8) continue; console.log(k + 'dk', ad.padEnd(14), h.length, '%' + (100 * h.filter((r) => r.R > 0).length / h.length).toFixed(0), m(h.map((r) => r.R)).toFixed(3), 't' + kume(h).toFixed(1), UC.map((c) => c + ' ' + m(h.filter((r) => r.o.ad === c).map((r) => r.R)).toFixed(2)).join(' ')); }
