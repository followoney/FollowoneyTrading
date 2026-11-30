// POZİSYON İZLERİ · HASTA–KONTROL (yalnız geliştirme dönemi). Hasta: büyük mumdan (+%15 saat) önceki an; kontrol: aynı hazırlık
// katmanından patlamasız rastgele an. Ölçüm anı: büyük mumdan 24 ve 6 saat önce (hasta) / kontrol anı ve 18 saat sonrası.
// Her iz için AUC = rastgele bir hastanın rastgele bir kontrolden büyük olma olasılığı (%50 = bilgi yok) ve en üst çeyrekte hasta payı.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, oku } from '../../tarama/ortak.mjs';
const MK = join(KOK, 'metrik'), O = JSON.parse(readFileSync(join(MK, '_ornek.json'), 'utf8'));
const cache = new Map(), met = (s) => { if (!cache.has(s)) { const f = join(MK, s + '.json'); cache.set(s, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null); } return cache.get(s); };
const fiyat = new Map(), fy = (s) => { if (!fiyat.has(s)) { const D = oku(s), M = new Map(); if (D) for (let i = 0; i < D.say; i++) M.set(D.t[i], D.c[i]); fiyat.set(s, M); } return fiyat.get(s); };
// metrik dizisi: [oiAdet, oiUSD, büyükHesapOranı, büyükPozisyonOranı, genelHesapOranı, alıcı/satıcı]
function iz(s, t) {
  const M = met(s), F = fy(s); if (!M) return null;
  const al = (u) => { for (let k = 0; k < 3; k++) { const r = M[u - k * 3600]; if (r) return r; } return null; };
  const m0 = al(t), m24 = al(t - 86400), m72 = al(t - 3 * 86400), m7 = al(t - 7 * 86400), c0 = F.get(t), c24 = F.get(t - 86400), c72 = F.get(t - 3 * 86400);
  if (!m0 || !m24 || !m72 || !c0 || !c24 || !c72) return null;
  let tk = 0, tn = 0; for (let k = 0; k < 24; k++) { const r = M[t - k * 3600]; if (r && isFinite(r[5]) && r[5] > 0) { tk += Math.log(r[5]); tn++; } }
  return {
    oi24: m0[0] / m24[0] - 1, oi72: m0[0] / m72[0] - 1, oi7g: m7 ? m0[0] / m7[0] - 1 : NaN,
    oiFiyat72: (m0[0] / m72[0]) / (c0 / c72) - 1, // açık pozisyon fiyattan hızlı mı büyüdü
    buyukHesap: m0[2], buyukHesap72: m0[2] - m72[2], buyukPoz: m0[3], buyukPoz72: m0[3] - m72[3],
    genel: m0[4], genel72: m0[4] - m72[4], aliciSatici24: tn ? tk / tn : NaN, fiyat24: c0 / c24 - 1, fiyat72: c0 / c72 - 1,
  };
}
const auc = (a, b) => { let s = 0, n = 0; const B = b.slice().sort((x, y) => x - y); for (const x of a) { let lo = 0, hi = B.length; while (lo < hi) { const q = (lo + hi) >> 1; if (B[q] < x) lo = q + 1; else hi = q; } let e = lo; while (e < B.length && B[e] === x) e++; s += lo + (e - lo) / 2; n += B.length; } return s / n; };
for (const [ad, kayH, kayK] of [['büyük mumdan 24 saat önce', 24, 0], ['büyük mumdan 6 saat önce', 6, 18]]) {
  const H = O.olay.map((o) => iz(o.s, o.t - kayH * 3600)).filter(Boolean), K = O.kontrol.map((o) => iz(o.s, o.t + kayK * 3600)).filter(Boolean);
  console.log(`\n== ${ad} · hasta ${H.length} · kontrol ${K.length}`);
  console.log('iz'.padEnd(16), 'hasta medyan  kontrol medyan   AUC   üst çeyrekte hasta payı');
  for (const k of Object.keys(H[0])) {
    const a = H.map((x) => x[k]).filter(isFinite), b = K.map((x) => x[k]).filter(isFinite); if (a.length < 50 || b.length < 50) continue;
    const md = (v) => v.slice().sort((x, y) => x - y)[v.length >> 1], tum = [...a, ...b].sort((x, y) => x - y), q75 = tum[Math.floor(0.75 * tum.length)];
    const ust = a.filter((x) => x > q75).length / (a.filter((x) => x > q75).length + b.filter((x) => x > q75).length);
    console.log(k.padEnd(16), md(a).toPrecision(3).padStart(12), md(b).toPrecision(3).padStart(15), (100 * auc(a, b)).toFixed(1).padStart(6), (100 * ust).toFixed(0).padStart(10) + '%');
  }
}
