// gemideki çekirdek = K3 mü (işlem işlem, geliştirme verisi) + yenilemede kayma
import { readFileSync } from 'node:fs';
import { m5, topla, kos } from './pa_sina.mjs';
import { yukleU } from './pa_ust.mjs';
import { DV } from './pa_k3.mjs';
const T = (s) => s.d < 0 || s.hd < 0 || s.h1 < 0 || s.h4 < 0, K3 = (s) => ['icdonus', 'icbos'].includes(s.tip) && s.rA < 6 && !T(s) && s.dr < 0.5 && DV(s);
const E = 'C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/', src = ['fy-cekirdek.js', 'iz-cekirdek.js', 'alsat-cekirdek.js'].map((f) => readFileSync(E + f, 'utf8')).join('');
const { FyAlSat } = new Function('function clamp(x,a,b){return x<a?a:x>b?b:x}\n' + src + '\nreturn { FyAlSat };')();
for (const sn of [300, 900, 1800, 3600]) {
  let T = 0, fark = 0, gir = 0, kay = 0, mum = 0, mf = 0, ms = 0;
  for (const c of ['BTC', 'ETH', 'SOL', 'XRP', 'SUI', 'DOT']) {
    const l5 = m5(c), l = topla(l5, sn), o = yukleU([c], sn)[0], R = kos([o], K3, '½1R+iz'), z = new FyAlSat({ sn }), A = []; const k = z.kapat; z.kapat = function (r, i) { A.push({ ...r, t: l[r.gi].t }); k.call(this, r, i); }; const t0 = performance.now(); l.forEach((b) => z.ekle(b)); ms += performance.now() - t0;
    const m = new Map(R.map((r) => [r.t, r])); T += A.length; let f2 = 0; for (const r of A) { const q = m.get(r.t); if (!q || Math.abs(q.R - r.R) > 1e-9) f2++; } fark += f2; if (Math.abs(A.length - R.length) > 1) console.log('sayı', c, A.length, R.length);
    const H = { h1: topla(l5, 3600), h4: topla(l5, 14400) }; // resmî üst mumlar yerine
    for (let b = 3000; b + 6600 < l.length; b += sn === 300 ? 12000 : 2500) { const son = b + 6000, x = new FyAlSat({ sn, on: H }), w = new FyAlSat({ sn, on: H }), hx = [], hw = []; const onc = (z0) => z0.kat2.forEach((K) => { K.on = K.on.filter((u) => u.t > l[b].t - 1500 * K.sn); }); onc(x); onc(w); for (let i = b; i < son; i++) { x.ekle(l[i]); hx[i] = x.p ? x.p.yon : 0; } for (let i = b + 137; i < son; i++) { w.ekle(l[i]); hw[i] = w.p ? w.p.yon : 0; } for (let i = son - 900; i < son; i++) { mum++; if (hx[i] !== hw[i]) mf++; if (hx[i] && hx[i] !== hx[i - 1]) { gir++; if (hw[i] !== hx[i] || hw[i - 1] === hx[i]) kay++; } } }
  }
  console.log(sn / 60 + 'dk işlem', T, 'farklı', fark, '| yenilenince farklı mum %' + (100 * mf / mum).toFixed(2), 'giriş', gir, 'kayan', kay, '| 6 seri', ms.toFixed(0), 'ms');
}
