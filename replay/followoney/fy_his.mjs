import { npy, Followoney } from './fy_py.mjs';
import { readdirSync } from 'node:fs';
const D = process.argv[2] + '/uufuk/3 Arastirma testleri/';
const G = { 'GEL 1s': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_1h'), 'GEL 15d': ['BTC', 'ETH', 'SOL', 'XRP'].map((s) => s + 'USDT_15m'), 'A': readdirSync(D).filter((f) => f.startsWith('y_')).map((f) => f.slice(0, -4)), 'B': readdirSync(D).filter((f) => f.startsWith('eski_')).map((f) => f.slice(0, -4)) };
const V = { 'ham': [0, 0, 0], 'çıkış 0,25 dönüş 0,25': [.25, .25, 0], 'çıkış 0,5 dönüş 0,5': [.5, .5, 0], 'çıkış 0 dönüş 1': [0, 1, 0], 'çıkış 0,5 dönüş 1': [.5, 1, 0], 'iki kapanış': [0, 0, 2], 'çıkış 0 dönüş 2': [0, 2, 0] };
for (const [ad, fs] of Object.entries(G)) {
  console.log('==', ad); const veri = fs.map((f) => { const l = npy(D + f + '.npy'), o = new Followoney({ bas: 200 }), ar = [], at = []; l.forEach((b) => { o.ekle(b); ar.push(o.aralik); at.push(o.atr); }); return { l, ar, at }; });
  for (const [vn, [cik, don, iki]] of Object.entries(V)) {
    let blok = [], gec = 0, bar = 0, N = 0, tuz = 0, cikis = 0, ret = 0, sure = [];
    for (const { l, ar, at } of veri) {
      let d = 0, dI = 0, say = 0, bt = 0, bn = 0;
      for (let i = 301; i < l.length; i++) {
        if (d) { const g = (l[i].c - l[i - 1].c) / at[i - 1] * d; bt += g; ret += g; N++; if (++bn === 48) { blok.push(bt); bt = 0; bn = 0; } }
        bar++; const a = ar[i], c = l[i].c; if (!a) continue;
        let y = d; const m = at[i];
        if (d === 0) { const h = c > a.ust + cik * m ? 1 : c < a.alt - cik * m ? -1 : 0; if (iki) { say = h && Math.sign(say || h) === h ? say + h : h; if (Math.abs(say) >= iki) y = h; } else y = h; }
        else if (d > 0) { if (c < a.alt - cik * m) y = -1; else if (c < a.ust - don * m) y = 0; } else { if (c > a.ust + cik * m) y = 1; else if (c > a.alt + don * m) y = 0; }
        if (y !== d) { gec++; if (d !== 0) sure.push(i - dI); if (y === 0 && i - dI <= 5) tuz++; if (y !== 0) cikis++; d = y; dI = i; say = 0; }
      }
    }
    const m = blok.reduce((a, b) => a + b, 0) / blok.length, sd = Math.sqrt(blok.reduce((a, b) => a + (b - m) ** 2, 0) / blok.length); sure.sort((a, b) => a - b);
    console.log(`  ${vn.padEnd(24)} dışarıda %${(100 * N / bar).toFixed(0)} ort ${(1000 * ret / N).toFixed(1)}e-3 t=${(m / sd * Math.sqrt(blok.length)).toFixed(1)} | 1000 mumda geçiş ${(1000 * gec / bar).toFixed(1)} | 5 mumda geri dönen %${(100 * tuz / cikis).toFixed(0)} | ortanca süre ${sure[sure.length >> 1]}`);
  }
}
