// TREND KIRILIMI ARAŞTIRMASI — Followoney Trend Çizgileri motoru (aggr/engine/tc-cekirdek.js, birebir aynı kod) bütün
// kontratların 1 saatlik mumlarında koşturulur; DÜŞEN direnç çizgisinin kapanışla yukarı kırıldığı her an bir olaydır.
// Olay anında (yalnız geçmiş): dipte mi (dipten evreni), çizginin ölçeği / dokunuş sayısı / uzunluğu, kırılım mumunun hacmi ve alıcı payı,
// Dipten Avcı v3 puanı. Kırılımdan SONRA (onaylı giriş için, giriş o saatin kapanışı): 6 / 24 saatlik hacim ÷ önceki 72 saat,
// fiyat çizginin üstünde kaldı mı. Sonuç: girişten 14 günde ×2, 7 günde ×1,5, önce en derin düşüş.
// Yalnız geliştirme dönemi (≤ 2026-05-25) raporlanır; olaylar veri/patlama/trend_kirilim.json'a yazılır (sınav dönemi dahil, sonra kullanılmak üzere).
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KOK, liste, GELISTIRME_SON } from '../../tarama/ortak.mjs';
import { okuHam, uc, diptenBaglam, diptenSatirlar, diptenPuan } from '../../tarama/dipten_oz.mjs';
import { motoruYukle } from '../../aggr/engine/birlestir.mjs';
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }; globalThis.fetch = async () => ({ status: 200, json: async () => ({}) });
const DIL = +(process.argv[2] || 1), LIE = motoruYukle(), BU = dirname(fileURLToPath(import.meta.url)), M3 = JSON.parse(readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v3.json'), 'utf8')).model;
const L = liste(), B = diptenBaglam(L), OL = [];
for (const m of L) {
  const D = okuHam(m.s); if (!D || D.say < 900) continue; const { t, h, l, c, v, a } = D, N = D.say;
  const tc = new LIE.TcCizgi({}), d30 = uc(l, 720, false), i14 = uc(h, 336, true, true), i7 = uc(h, 168, true, true), dI14 = uc(l, 336, false, true), kir = [];
  // DIL saatlik mum: saat dilimine hizalı; kırılım, dilimin son saatinin kapanışında (i) sayılır. Çizgi fiyatı dilim sırasıyla hesaplanır
  let bk = null, k4 = 0; const iDil = [];
  for (let i = 0; i < N; i++) {
    const bas = Math.floor(t[i] / (3600 * DIL)) * 3600 * DIL; if (!bk || bk.t !== bas) bk = { t: bas, o: D.o[i], h: h[i], l: l[i], c: c[i] }; else { bk.h = Math.max(bk.h, h[i]); bk.l = Math.min(bk.l, l[i]); bk.c = c[i]; }
    if ((t[i] + 3600) % (3600 * DIL) !== 0) continue;
    tc.ekle(bk); iDil.push(i); k4++;
    for (const e of tc.olaylar) if (e.tip === 'kirilim' && e.tur > 0 && e.z.m < 0 && i >= 720) kir.push({ i, z: e.z, k: k4 - 1 });
  }
  if (!kir.length) continue;
  // olay saatlerinde Dipten v3 puanı (evrende değilse NaN)
  const P = new Map(); const IS = new Set(kir.map((k) => t[k.i]));
  diptenSatirlar(m, D, B, (i, x) => P.set(t[i], diptenPuan(M3, x)), (tt) => IS.has(tt));
  const S = (i, w) => { let s = 0; for (let q = Math.max(0, i - w + 1); q <= i; q++) s += v[q]; return s; };
  for (const { i, z, k: kk } of kir) {
    const once72 = S(i - 1, 72) / 72, dipte = c[i] <= 1.25 * d30[i] && c[i] / c[i - 72] - 1 <= 0.15 + 0.5; // kırılım mumu fiyatı oynatabilir: 72s şartı gevşek
    const e = { s: m.s, t: t[i], c: c[i], olcek: z.olcek, dok: z.dok.length, uzun: (kk - z.a.i) * DIL, egim: -z.m / c[i] * 100 / DIL, alpha: m.etiket.includes('Alpha') ? 1 : 0,
      dipte: c[i] <= 1.25 * d30[i] ? 1 : 0, dip30: c[i] / d30[i], r72: c[i] / c[i - 72] - 1, kvk: S(i, DIL) / DIL / Math.max(1e-9, once72), kal: a[i] / Math.max(1e-9, v[i]), p3: P.has(t[i]) ? P.get(t[i]) : NaN, son: {} };
    for (const k of [0, 6, 24]) {
      const j = i + k; if (j >= N) continue;
      const hacim = k ? S(j, k) / k / Math.max(1e-9, once72) : e.kvk, ustte = c[j] > z.a.p + z.m * (kk + k / DIL - z.a.i);
      e.son[k] = { c: c[j], hacim, ustte: ustte ? 1 : 0, y14: isFinite(i14[j]) ? (i14[j] >= 2 * c[j] ? 1 : 0) : NaN, y7: isFinite(i7[j]) ? (i7[j] >= 1.5 * c[j] ? 1 : 0) : NaN, dus: dI14[j] / c[j], kat: i14[j] / c[j] };
    }
    OL.push(e); void dipte;
  }
}
writeFileSync(join(KOK, `trend_kirilim${DIL > 1 ? '_' + DIL + 's' : ''}.json`), JSON.stringify(OL));
// RAPOR (geliştirme dönemi)
const G = OL.filter((e) => e.t <= GELISTIRME_SON && e.son[0] && isFinite(e.son[0].y14)), md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const ozet = (ad, A, k = 0) => { const B2 = A.filter((e) => e.son[k] && isFinite(e.son[k].y14)), n = B2.length; if (!n) return `${ad.padEnd(52)}      0`; const y = B2.filter((e) => e.son[k].y14).length / n; return `${ad.padEnd(52)} ${String(n).padStart(6)}  %${(100 * y).toFixed(2).padStart(5)}  %${(100 * B2.filter((e) => e.son[k].y7).length / n).toFixed(1).padStart(5)}  ${(100 * (md(B2.map((e) => e.son[k].dus)) - 1)).toFixed(0).padStart(4)}%`; };
const T = [`TREND KIRILIMI (${DIL} saatlik mum) · düşen direnç çizgisinin yukarı kırılması · ${OL.length} olay (geliştirme dönemi ${G.length})`, '', 'grup (giriş: kırılım kapanışı, ya da +k saat sonra)          olay   ×2/14g  ×1,5/7g  önce düşüş'];
T.push(ozet('bütün kırılımlar', G), ozet('dipte (30g dibin ≤ %25 üstü)', G.filter((e) => e.dipte)), ozet('dipte DEĞİL', G.filter((e) => !e.dipte)));
T.push(ozet('dipte · ana çizgi', G.filter((e) => e.dipte && e.olcek === 'ana')), ozet('dipte · kısa çizgi', G.filter((e) => e.dipte && e.olcek === 'kisa')));
for (const d of [2, 3, 4]) T.push(ozet(`dipte · dokunuş ≥ ${d}`, G.filter((e) => e.dipte && e.dok >= d)));
T.push(ozet('dipte · Alpha', G.filter((e) => e.dipte && e.alpha)));
T.push('', 'Kırılım mumunun hacmi (÷ önceki 72 saat ortalaması), dipte:');
for (const [a, b] of [[0, 1], [1, 2], [2, 4], [4, 8], [8, 1e9]]) T.push(ozet(`  ${a}× – ${b > 1e8 ? '∞' : b + '×'}`, G.filter((e) => e.dipte && e.kvk >= a && e.kvk < b)));
T.push('', 'ONAYLI GİRİŞ: kırılımdan 24 saat sonra, fiyat hâlâ çizginin üstünde; giriş o saatin kapanışı. 24 saatlik hacim ÷ önceki 72 saat:');
for (const [a, b] of [[0, 1], [1, 1.5], [1.5, 2.5], [2.5, 5], [5, 1e9]]) T.push(ozet(`  dipte · üstte · ${a}× – ${b > 1e8 ? '∞' : b + '×'}`, G.filter((e) => e.dipte && e.son[24] && e.son[24].ustte && e.son[24].hacim >= a && e.son[24].hacim < b), 24));
T.push(ozet('  dipte · 24 saatte çizginin ALTINA dönmüş', G.filter((e) => e.dipte && e.son[24] && !e.son[24].ustte), 24));
T.push('', 'Dipten Avcı v3 puanıyla birlikte (kırılım anında):');
for (const q of ['0.8', '0.95', '0.99']) T.push(ozet(`  dipte · kırılım · Dipten puanı ≥ üst %${(100 * (1 - q)).toFixed(0)}`, G.filter((e) => e.dipte && e.p3 >= M3.esik[q])));
for (const q of ['0.8', '0.95']) T.push(ozet(`  … ve 24 saat sonra üstte, hacim ≥ 1,5×`, G.filter((e) => e.dipte && e.p3 >= M3.esik[q] && e.son[24] && e.son[24].ustte && e.son[24].hacim >= 1.5), 24));
writeFileSync(join(KOK, `trend_kirilim${DIL > 1 ? '_' + DIL + 's' : ''}.txt`), T.join('\n') + '\n'); console.log(T.join('\n'));
