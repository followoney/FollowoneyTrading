import { npy, Followoney } from './fy_py.mjs';
import { readdirSync } from 'node:fs';
const D = process.argv[2] + '/uufuk/3 Arastirma testleri/';
const G = { 'GEL 1s': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_1h'), 'GEL 15d': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_15m'), 'A': readdirSync(D).filter((f) => f.startsWith('y_')).map((f) => f.slice(0, -4)), 'B': readdirSync(D).filter((f) => f.startsWith('eski_')).map((f) => f.slice(0, -4)) };
for (const [ad, fs] of Object.entries(G)) { console.log('==', ad); for (const k of [2, 3, 4, 5, 6, 8]) {
  let blok = [], ret = 0, N = 0, ic = 0, icN = 0, icB = [], tuz = 0, cik = 0, bar = 0;
  for (const f of fs) { const l = npy(D + f + '.npy'), o = new Followoney({ ana: k, ic: k * 0.4, bas: 200 }); let bt = 0, bn = 0, ib = 0, inn = 0; l.forEach((b, i) => { const d = o.durum, y = o.ana.yapi, a = o.atr, pc = i ? l[i - 1].c : 0; if (i > 300) { bar++; const g = (b.c - pc) / a; if (d) { bt += g * d; ret += g * d; N++; if (++bn === 48) { blok.push(bt); bt = 0; bn = 0; } } else if (y) { ic += g * y; icN++; ib += g * y; if (++inn === 48) { icB.push(ib); ib = 0; inn = 0; } } } o.ekle(b); }); tuz += o.tuzakSay.tuzak; cik += o.tuzakSay.cikis; }
  const t = (x) => { const m = x.reduce((a, b) => a + b, 0) / x.length; return m / Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length) * Math.sqrt(x.length); };
  console.log(`  k${k} dışarıda %${(100 * N / bar).toFixed(0)} ${(1000 * ret / N).toFixed(1)}e-3 t=${t(blok).toFixed(1)} | içeride ${(1000 * ic / icN).toFixed(1)}e-3 t=${t(icB).toFixed(1)} | çıkış ${cik} tuzak %${(100 * tuz / cik).toFixed(0)}`); } }
