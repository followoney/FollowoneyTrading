// OB / FVG ilk dokunuş: hangi özellik "tutan" bölgeyi ayırıyor? (GELİŞTİRME: BTC ETH SOL XRP 1s + 15d; SINAV A, B ayrı çağrılır)
import { npy, Followoney } from './fy_py.mjs';
import { GR, D } from '../iz/iz_sina.mjs';
export function olaylar(f) {
  const l = npy(D + f + '.npy'), fy = new Followoney({ bas: 200 }), out = [], ob0 = fy.obEkle, dog = new Map();
  let ort20 = [], sonKir = null; const olc = fy.olcek; fy.olcek = function (z, i) { const r = olc.call(this, z, i); if (r.k) sonKir = r.k; return r; };
  fy.obEkle = function (z, yon, ana, i) { const n0 = this.bolgeler.length; ob0.call(this, z, yon, ana, i); if (this.bolgeler.length > n0) { const w = this.bolgeler.at(-1); dog.set(w, { itis: sonKir && sonKir.i === i ? sonKir.itis : false, govde: sonKir ? sonKir.govde : 0, rvol: sonKir ? sonKir.rvol : 1 }); } };
  l.forEach((b, i) => {
    const uz = fy.bolgeler.map((w) => w); fy.ekle(b); const atr = fy.atr;
    for (const w of fy.bolgeler) { const g = dog.get(w) || (dog.set(w, {}), dog.get(w)); if (w.dogum === i) { g.atr = atr; g.kvol = i > 25 ? l[w.i].v / (l.slice(Math.max(0, w.i - 20), w.i).reduce((a, x) => a + x.v, 0) / Math.min(20, w.i || 1)) : 1; g.fvg = fy.bolgeler.some((q) => q !== w && q.tur === 'fvg' && q.yon === w.yon && q.i >= w.i && q.i <= i && (w.yon > 0 ? q.alt - w.ust < 1 * atr && q.ust > w.alt : w.alt - q.ust < 1 * atr && q.alt < w.ust)); g.uc = w.yon > 0 ? b.h : b.l; g.yapi0 = fy.ana.yapi; } g.uc = w.yon > 0 ? Math.max(g.uc, b.h) : Math.min(g.uc, b.l); }
    for (const w of uz.concat(fy.bolgeler.filter((x) => !uz.includes(x)))) if (w.dok === i && w.dogum < i && i > 400 && !w.__s) {
      w.__s = 1; const g = dog.get(w) || {}, y = w.yon, kenar = y > 0 ? w.ust : w.alt, uzak = y > 0 ? w.alt : w.ust, kal = Math.abs(kenar - uzak), R = kal + 0.1 * atr;
      let k1 = null, kR = null; { const h = atr, c = b.c; for (let q = i + 1; q < Math.min(l.length, i + 200); q++) { const u = l[q].h >= c + h, a = l[q].l <= c - h; if (u && a) break; if (u || a) { k1 = u === (y > 0) ? 1 : 0; break; } } }
      { const st = kenar - y * R, hd = kenar + y * R; if (y > 0 ? b.l <= st : b.h >= st) kR = 0; else for (let q = i + 1; q < Math.min(l.length, i + 300); q++) { const s = y > 0 ? l[q].l <= st : l[q].h >= st, t = y > 0 ? l[q].h >= hd : l[q].l <= hd; if (s && t) break; if (s || t) { kR = t ? 1 : 0; break; } } }
      const gd = l.slice(Math.max(0, i - 5), i); out.push({ tur: w.tur, ana: w.ana ? 1 : 0, y, itis: g.itis ? 1 : 0, govde: g.govde || 0, rvol: g.rvol || 1, kvol: g.kvol || 1, fvg: g.fvg ? 1 : 0, kal: kal / atr, yas: i - w.dogum, gitti: Math.abs(g.uc - kenar) / atr, hiz: Math.abs(b.c - l[Math.max(0, i - 5)].c) / atr, yapi: fy.ana.yapi * y, ic: fy.ic.yapi * y, durum: fy.durum * y, rejim: fy.aralik ? (b.c - fy.aralik.alt) / (fy.aralik.ust - fy.aralik.alt) : 0.5, kap: y > 0 ? (b.c > uzak ? 1 : 0) : (b.c < uzak ? 1 : 0), ret: y > 0 ? (b.c > kenar ? 1 : 0) : (b.c < kenar ? 1 : 0), k1, kR });
    }
  });
  return out;
}
const wil = (w, n) => { const z = 1.96, p = w / n, b = 1 + z * z / n, m = (p + z * z / 2 / n) / b, y = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / b; return `%${(100 * p).toFixed(1)} [${(100 * (m - y)).toFixed(1)}-${(100 * (m + y)).toFixed(1)}] n=${n}`; };
export const or = (L, k) => { const x = L.map((o) => o[k]).filter((v) => v !== null); return x.length ? wil(x.reduce((a, b) => a + b, 0), x.length) : '-'; };
if (process.argv[1].endsWith('bolge_sina.mjs')) for (const g of ['GEL 1s', 'GEL 15d']) {
  const O = GR[g].flatMap(olaylar); console.log('== ' + g);
  for (const tur of ['ob', 'fvg']) {
    const T = O.filter((o) => o.tur === tur); console.log(' ' + tur.toUpperCase(), 'yarış', or(T, 'k1'), '| R', or(T, 'kR'));
    const bol = (ad, fn, ks) => ks.forEach(([e, f2]) => { const M = T.filter((o) => f2(fn(o))); if (M.length > 60) console.log(`   ${ad} ${e}`.padEnd(24), or(M, 'k1').padEnd(32), '| R', or(M, 'kR')); });
    const iki = [['evet', (v) => v === 1], ['hayır', (v) => v !== 1]]; const ceyrek = (fn) => { const v = T.map(fn).sort((a, b) => a - b), q = [0.25, 0.5, 0.75].map((p) => v[Math.floor(p * v.length)]); return [['1. çeyrek <' + q[0].toFixed(2), (x) => x < q[0]], ['2.', (x) => x >= q[0] && x < q[1]], ['3.', (x) => x >= q[1] && x < q[2]], ['4. ≥' + q[2].toFixed(2), (x) => x >= q[2]]]; };
    if (tur === 'ob') { bol('itiş', (o) => o.itis, iki); bol('ana', (o) => o.ana, iki); bol('FVG var', (o) => o.fvg, iki); bol('kök hacim', (o) => o.kvol, ceyrek((o) => o.kvol)); }
    for (const k of ['kal', 'yas', 'gitti', 'hiz', 'rejim']) bol(k, (o) => o[k], ceyrek((o) => o[k]));
    for (const k of ['yapi', 'ic', 'durum']) bol(k + ' uyumlu', (o) => o[k], [['uyumlu', (v) => v === 1], ['ters', (v) => v === -1], ['yok', (v) => v === 0]]);
    bol('kapanış kenarın dışında (ret)', (o) => o.ret, iki);
  }
}
