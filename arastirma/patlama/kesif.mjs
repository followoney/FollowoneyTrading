// KEŞİF — yalnız GELİŞTİRME dönemi (2026-05-25'e kadar). Sınav dönemine dokunmaz.
// 1) taban oran: rastgele bir saatte alsan 7 günde ikiye katlanma olasılığı; 2) patlama olayları (ardışık "katlanır" saatler);
// 3) her özelliğin dilimlere göre katlanma olasılığı (kaç kat taban); 4) büyük mumdan önceki saatlerde izler.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { liste, oku, hesapla, btcHarita, GELISTIRME_SON, KOK } from '../../tarama/ortak.mjs';
const OZ = ['vk1', 'vk3', 'vk24', 'nk1', 'sz', 'r1', 'r3', 'r24', 'r72', 'buy3', 'buy24', 'sessiz', 'tepe90', 'dip30', 'dar72', 'yas', 'likit', 'alpha', 'meme', 'btc24', 'fon', 'fon24', 'fon7g', 'fonMin7g'];
const ORNEK = 0.04; // negatiflerden %4 örnek (pozitiflerin hepsi)
const hash = (s, t) => { let x = (t / 3600) * 2654435761 ^ s.length * 97; for (let k = 0; k < s.length; k++) x = Math.imul(x ^ s.charCodeAt(k), 16777619); return ((x >>> 0) % 10000) / 10000; };
const BTC = btcHarita(), L = liste();
let satir = 0, poz = 0; const orn = [], olaylar = [], PROF = new Map([-72, -48, -24, -12, -6, -3, -2, -1, 0].map((o) => [o, []]));
let kont = 0;
for (const m of L) {
  const D = oku(m.s); if (!D) continue; kont++;
  const X = hesapla(D, m, BTC).filter((x) => x.t <= GELISTIRME_SON && isFinite(x.y168));
  let run = null; const byI = new Map(X.map((x) => [x.i, x]));
  for (const x of X) {
    satir++; const y = x.y168 >= 2; if (y) poz++;
    if (y || hash(m.s, x.t) < ORNEK) orn.push({ s: m.s, y: y ? 1 : 0, w: y ? 1 : 1 / ORNEK, ...Object.fromEntries(OZ.map((k) => [k, x[k]])), y72: x.y72, d72: x.d72 });
    if (y) { if (run && x.t - run.son <= 24 * 3600) { run.son = x.t; run.sonI = x.i; } else { if (run) olaylar.push(run); run = { s: m.s, bas: x.t, son: x.t, basI: x.i, sonI: x.i, c0: x.c, alpha: x.alpha, yas: x.yas, likit: x.likit } } }
  }
  if (run) olaylar.push(run);
  // olay başına büyük mum (+%15'lik ilk saat, olay başından itibaren 7 gün içinde) ve öncesindeki izler
  for (const e of olaylar.filter((e) => e.s === m.s && e.buyuk === undefined)) {
    e.buyuk = null; let tepe = 0;
    for (let i = e.basI + 1; i <= Math.min(D.say - 1, e.sonI + 168); i++) { tepe = Math.max(tepe, D.h[i]); if (e.buyuk === null && D.c[i] / D.c[i - 1] - 1 >= 0.15) e.buyuk = i; }
    e.kat = tepe / e.c0;
    if (e.buyuk !== null) for (const [o, A] of PROF) { const x = byI.get(e.buyuk + o); if (x) A.push(x); }
  }
}
const taban = poz / satir;
const S = [];
S.push(`KEŞİF (geliştirme dönemi, ${new Date(GELISTIRME_SON * 1000).toISOString().slice(0, 10)} sonuna kadar) · ${kont} kontrat · ${satir} saat`);
S.push(`Taban oran: rastgele saatte alsan 7 günde ikiye katlanma = %${(100 * taban).toFixed(3)} (${poz} saat)`);
S.push(`Patlama olayı (ardışık katlanır saatler): ${olaylar.length} · büyük mumlu (+%15 saat) ${olaylar.filter((e) => e.buyuk !== null).length} · Alpha etiketli ${olaylar.filter((e) => e.alpha).length}`);
const yasD = olaylar.map((e) => e.yas).sort((a, b) => a - b); S.push(`Olayda kontrat yaşı (gün) medyan ${yasD[yasD.length >> 1]?.toFixed(0)} · %25 ${yasD[yasD.length >> 2]?.toFixed(0)} · %75 ${yasD[(3 * yasD.length) >> 2]?.toFixed(0)}`);
// özellik dilimleri (ağırlıklı ondalıklar)
const agirlikliDilim = (k) => { const a = orn.filter((r) => isFinite(r[k])).sort((p, q) => p[k] - q[k]), top = a.reduce((s, r) => s + r.w, 0); const sinir = []; let acc = 0, j = 1; for (const r of a) { acc += r.w; while (j < 10 && acc >= (top * j) / 10) { sinir.push(r[k]); j++; } } return { a, sinir }; };
S.push('', 'ÖZELLİK DİLİMLERİ: her ondalıkta katlanma olasılığı ÷ taban (1,0 = rastgele). En düşük ondalık solda.');
for (const k of OZ) {
  const { a, sinir } = agirlikliDilim(k), B = Array.from({ length: 10 }, () => ({ w: 0, p: 0 }));
  for (const r of a) { let d = 0; while (d < 9 && r[k] > sinir[d]) d++; B[d].w += r.w; B[d].p += r.y; }
  const lift = B.map((b) => (b.w ? b.p / b.w / taban : NaN));
  S.push(`${k.padEnd(7)} ${lift.map((x) => (isFinite(x) ? x.toFixed(1) : ' - ').padStart(5)).join('')}   sınırlar: ${sinir.map((x) => +x.toPrecision(3)).join(' ')}`);
}
// büyük mumdan önceki izler: olayların medyanı ve tabandaki yüzdelik sırası
S.push('', 'BÜYÜK MUMDAN (+%15 saat) ÖNCE: olayların medyanı (parantezde: rastgele saatlerin yüzde kaçından büyük)');
const tabanDagilim = (k) => orn.filter((r) => !r.y && isFinite(r[k])).map((r) => r[k]).sort((p, q) => p - q);
const TD = Object.fromEntries(['vk1', 'vk3', 'nk1', 'r3', 'r24', 'dar72', 'fon', 'fon7g', 'fonMin7g'].map((k) => [k, tabanDagilim(k)]));
const sira = (k, x) => { const a = TD[k]; let lo = 0, hi = a.length; while (lo < hi) { const q = (lo + hi) >> 1; if (a[q] < x) lo = q + 1; else hi = q; } return (100 * lo) / a.length; };
S.push('saat   n     ' + Object.keys(TD).map((k) => k.padStart(13)).join(''));
for (const [o, A] of PROF) {
  if (!A.length) continue;
  S.push(`${String(o).padStart(4)} ${String(A.length).padStart(4)} ` + Object.keys(TD).map((k) => { const v = A.map((x) => x[k]).filter(isFinite).sort((p, q) => p - q), md = v[v.length >> 1]; return `${(+md.toPrecision(3)).toString().padStart(7)}(${sira(k, md).toFixed(0).padStart(3)})`; }).join(' '));
}
writeFileSync(join(KOK, 'kesif.txt'), S.join('\n') + '\n');
writeFileSync(join(KOK, 'kesif_ornek.json'), JSON.stringify({ taban, orn: orn.map((r) => [r.s, r.y, r.w, ...OZ.map((k) => r[k]), r.y72, r.d72]), OZ }));
console.log(S.join('\n'));
