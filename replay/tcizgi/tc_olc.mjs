// Trend çizgisi kırılımı ölçümü. Ön kayıt: Followoney/replay/tcizgi/onkayit_tcizgi.txt
import { setPriority } from 'node:os'; try { setPriority(19); } catch (e) {} // düşük öncelik: grafik yorulmasın
import { motoruYukle } from 'file:///C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/birlestir.mjs';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
globalThis.window = globalThis; const LIE = motoruYukle();
const [kl, basS, sonS, dil] = process.argv.slice(2), bas = Date.parse(basS) / 1000, son = Date.parse(sonS) / 1000, ADIM = dil === '4h' ? 4 : 1;
const COIN = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE', 'BNB', 'ADA', 'LINK', 'AVAX', 'LTC'];
function oku(sem) {
  const f = kl + '/' + sem + '.bin'; if (!existsSync(f)) return null;
  const b = readFileSync(f), t0 = b.readDoubleLE(0), a = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length)), n = a.length / 6, l = [];
  for (let i = 0; i < n; i++) { let o = a[i * 6], h = a[i * 6 + 1], lo = a[i * 6 + 2], c = a[i * 6 + 3]; if (!(c > 0)) { const p = l.length ? l[l.length - 1].c : NaN; if (!(p > 0)) continue; o = h = lo = c = p; } l.push({ t: t0 + i * 3600, o, h, l: lo, c }); }
  if (ADIM === 1) return l;
  const m = new Map(); for (const x of l) { const k = Math.floor(x.t / 14400) * 14400; const y = m.get(k); if (!y) m.set(k, { t: k, o: x.o, h: x.h, l: x.l, c: x.c, n: 1 }); else { y.h = Math.max(y.h, x.h); y.l = Math.min(y.l, x.l); y.c = x.c; y.n++; } }
  return [...m.values()].filter((x) => x.n === 4).sort((x, y) => x.t - y.t);
}
function yaris(l, i, y, atr, enCok) {
  const c = l[i].c, ust = c + atr, alt = c - atr;
  for (let j = i + 1; j <= Math.min(l.length - 1, i + enCok); j++) {
    const u = l[j].h >= ust, a = l[j].l <= alt;
    if (u && a) return 'ikisi';
    if (u) return y > 0 ? 1 : 0;
    if (a) return y < 0 ? 1 : 0;
  }
  return 'sure';
}
const wilson = (k, n) => { if (!n) return [NaN, NaN]; const z = 1.96, p = k / n, d = 1 + z * z / n, m = p + z * z / (2 * n), s = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(m - s) / d, (m + s) / d]; };
const O = [], TB = []; let tohum = 777; const rnd = () => (tohum = (tohum * 16807) % 2147483647) / 2147483647;
for (const cn of COIN) {
  const l = oku(cn + 'USDT'); if (!l || l.length < 1500) { console.log(cn, 'veri yok'); continue; }
  const z = new LIE.TcCizgi({}); let gor = {}, sayac = 0; const t0 = performance.now();
  for (let i = 0; i < l.length; i++) {
    z.ekle(l[i]); if (z.N < 1199) continue;
    const h = z.hesap(), ii = z.N - 1, t = l[ii].t;
    if (z.N >= 1200 && t >= bas && t < son) {
      for (const o of z.olaylar) {
        if (!gor[o.id]) continue;
        const y = o.tur > 0 ? 1 : -1, atr = z.A[ii], r = yaris(l, ii, y, atr, 48);
        let tuzak = 0; for (let j = ii + 1; j <= Math.min(l.length - 1, ii + 5); j++) { const p = LIE.tcFiyat(o.z, j); if (y > 0 ? l[j].c < p : l[j].c > p) { tuzak = 1; break; } }
        O.push({ cn, t, y, r, tuzak, dok: o.z.dok.length, olcek: o.z.olcek, boy: ii - o.z.a.i });
      }
      if (++sayac % 24 === Math.floor(rnd() * 24) % 24) { const yy = rnd() < 0.5 ? 1 : -1; TB.push({ cn, r: yaris(l, ii, yy, z.A[ii], 48) }); }
    }
    gor = {}; for (const x of LIE.tcSecim(h, 2, 0, z.N).aktif) gor[x.id] = 1;
  }
  console.error(cn, l.length, 'mum', ((performance.now() - t0) / 1000).toFixed(0), 's', 'olay', O.filter((x) => x.cn === cn).length);
}
const yaz = (ad, L) => { const S = L.filter((x) => x.r === 0 || x.r === 1), k = S.filter((x) => x.r === 1).length, w = wilson(k, S.length); console.log('  ' + ad.padEnd(28), String(S.length).padStart(5), 'olay  isabet %' + (100 * k / Math.max(1, S.length)).toFixed(1), ' Wilson %' + (100 * w[0]).toFixed(1) + '–%' + (100 * w[1]).toFixed(1), ' (sayılmayan: ikisi ' + L.filter((x) => x.r === 'ikisi').length + ', süre ' + L.filter((x) => x.r === 'sure').length + ')'); return { n: S.length, k, w }; };
console.log('== ' + kl + ' ' + basS + '..' + sonS + ' · ' + dil);
const ana = yaz('HEPSİ (asıl)', O);
yaz('üstten kırılım ▲', O.filter((x) => x.y > 0)); yaz('alttan kırılım ▼', O.filter((x) => x.y < 0));
yaz('3 dokunuş', O.filter((x) => x.dok === 3)); yaz('4 dokunuş', O.filter((x) => x.dok === 4)); yaz('5+ dokunuş', O.filter((x) => x.dok >= 5));
yaz('ana yapı çizgisi', O.filter((x) => x.olcek === 'ana')); yaz('iç / fraktal çizgisi', O.filter((x) => x.olcek !== 'ana'));
console.log('  tuzak (5 mumda geri döndü) %' + (100 * O.filter((x) => x.tuzak).length / Math.max(1, O.length)).toFixed(1) + ' (' + O.length + ' olay)');
yaz('TABAN (rastgele mum ve yön)', TB);
writeFileSync('tc_olc_' + kl + '_' + dil + '.json', JSON.stringify({ ana, O: O.map((x) => [x.cn, x.t, x.y, x.r, x.tuzak, x.dok, x.olcek]) }));
process.exit(0);
