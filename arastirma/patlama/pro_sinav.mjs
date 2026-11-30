// UYANAN ALPHA PRO — sinyal düzeyinde tam geçiş (örnekleme yok), kural başına aynı kontratta 7 gün soğuma.
// Kullanım: node arastirma/patlama/pro_sinav.mjs dogrulama   → 2026-01-01 → 2026-05-17, model veri/patlama/pro_model.json
//           node arastirma/patlama/pro_sinav.mjs ikinci      → 2026-06-01 → bugün − 15 gün, MÜHÜRLÜ on_kayit_pro.json (bu döneme K1 için önceden bakıldı: ikinci bakış)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KOK, liste, GORULEN } from '../../tarama/ortak.mjs';
import { diptenBaglam, diptenSatirlar, islemE, okuHam } from '../../tarama/dipten_oz.mjs';
import { proHazirla, proIzler, proPuan } from '../../tarama/pro_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), KIP = process.argv[2] || 'dogrulama', SOG = 7 * 86400;
let M, KUR, iz = '-', bas, son;
const K1 = (x) => x.alpha === 1 && x.tepe90 <= 0.25 && x.lv3g >= Math.log(1.5);
if (KIP === 'ikinci') { const ham = readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_pro.json'), 'utf8'); iz = createHash('sha256').update(ham).digest('hex').slice(0, 16); const OK = JSON.parse(ham); M = OK.model; bas = Date.parse('2026-06-01') / 1000; son = Math.floor(Date.now() / 1000) - 15 * 86400; }
else { M = JSON.parse(readFileSync(join(KOK, 'pro_model.json'), 'utf8')); bas = Date.parse('2026-01-01') / 1000; son = Date.parse('2026-05-17') / 1000; }
KUR = [
  { ad: 'K1 Uyanan Alpha (kural)', f: (x) => K1(x) },
  { ad: 'PRO P↑ üst %1', f: (x, p) => p >= M.esik['0.99'].up },
  { ad: 'PRO P↑ üst %0,5', f: (x, p) => p >= M.esik['0.995'].up },
  { ad: 'PRO P↑ üst %0,1', f: (x, p) => p >= M.esik['0.999'].up },
  { ad: 'K1 ∩ PRO P↑ üst %5', f: (x, p) => K1(x) && p >= M.esik['0.95'].up },
];
const L = liste(), B = diptenBaglam(L), S = KUR.map((k) => ({ ...k, sin: [] })), taban = { n: 0, y: 0 };
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const ctx = proHazirla(D), sog = S.map(() => -Infinity);
  diptenSatirlar(m, D, B, (i, x, e) => {
    if (!isFinite(e.y)) return; taban.n++; taban.y += e.y;
    const yz = proIzler(m, D, ctx, B.POMPA, i); if (!yz) return; const X = { ...x, ...yz }, p = proPuan(M, X);
    S.forEach((k, j) => {
      if (!k.f(X, p) || D.t[i] - sog[j] < SOG) return; sog[j] = D.t[i];
      let ates = null, dd = 0; for (let q = i + 1; q <= Math.min(D.say - 1, i + 336); q++) { if (ates === null && D.c[q] >= 1.2 * D.c[i]) ates = q - i; }
      for (let q = i + 1; q <= Math.min(D.say - 1, i + 336); q++) { const a = D.l[q] <= 0.7 * D.c[i], b = D.h[q] >= 1.5 * D.c[i]; if (a) { dd = 1; break; } if (b) break; }
      k.sin.push({ s: m.s, t: D.t[i], p, y: e.y, y7: e.y7, dus: e.dus, kat: e.kat, E: islemE(D, i), ates, dd, gor: GORULEN.has(m.s) });
    });
  }, (t) => t >= bas && t <= son);
}
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, ort = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (A) => { const G = new Map(); for (const x of A) { const w = Math.floor(x.t / 604800), g = G.get(w) || [0, 0]; g[0] += x.E; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); };
const tb = taban.y / taban.n, tarih = (x) => new Date(x * 1000).toISOString().slice(0, 10);
const satir = (k, A) => { const n = A.length; if (!n) return `${k.ad.padEnd(28)} 0`; const y = A.filter((x) => x.y).length / n; return `${k.ad.padEnd(28)} ${String(n).padStart(5)} ${String(new Set(A.map((x) => x.s)).size).padStart(5)}  %${(100 * y).toFixed(1).padStart(5)} ${(y / tb).toFixed(1).padStart(5)}×  %${(100 * A.filter((x) => x.y7).length / n).toFixed(1).padStart(5)}  %${(100 * A.filter((x) => x.dd).length / n).toFixed(0).padStart(3)}   ${(100 * (md(A.map((x) => x.dus)) - 1)).toFixed(0).padStart(4)}%  ${String(md(A.map((x) => x.ates ?? NaN))).padStart(5)}   %${(100 * ort(A.map((x) => x.E))).toFixed(1).padStart(5)} ${haftaT(A).toFixed(2).padStart(6)}  %${(100 * A.filter((x) => x.E > 0).length / n).toFixed(0)}`; };
const T = [`UYANAN ALPHA PRO · ${KIP === 'ikinci' ? 'İKİNCİ BAKIŞ (mühür ' + iz + '; bu döneme K1 sınavında bakılmıştı)' : 'DOĞRULAMA (sinyal düzeyi)'} · ${tarih(bas)} → ${tarih(son)} · taban 14g ×2 %${(100 * tb).toFixed(2)}`, '',
  'tarayıcı                     sinyal  coin  ×2(14g)  kat  ×1,5(7g) bıçak önce düş ateş sa   E ort  haftaT  E kaz'];
for (const k of S) T.push(satir(k, k.sin)); T.push('', 'EVAA ve FIGHT hariç:'); for (const k of S) T.push(satir(k, k.sin.filter((x) => !x.gor)));
const en = S[3].sin.slice().sort((a, b) => b.kat - a.kat).slice(0, 12); T.push('', `${S[3].ad} · en iyi 12:`); for (const x of en) T.push(`  ${new Date(x.t * 1000).toISOString().slice(0, 16).replace('T', ' ')}  ${x.s.padEnd(16)} ×${x.kat.toFixed(2).padStart(5)}  önce ${(100 * (x.dus - 1)).toFixed(0)}%  P↑ %${(100 * x.p).toFixed(1)}`);
writeFileSync(join(KOK, `pro_${KIP}.txt`), T.join('\n') + '\n'); console.log(T.join('\n'));
if (KIP === 'ikinci') { const KF = join(KOK, 'sinav_kayit.json'), R = existsSync(KF) ? JSON.parse(readFileSync(KF, 'utf8')) : []; R.push({ zaman: new Date().toISOString(), iz, tur: 'pro ikinci bakış', donem: { bas, son }, taban: tb, sonuc: S.map((k) => ({ ad: k.ad, n: k.sin.length, y: k.sin.filter((x) => x.y).length, E: k.sin.length ? ort(k.sin.map((x) => x.E)) : null, Et: haftaT(k.sin) })) }); writeFileSync(KF, JSON.stringify(R, null, 1)); }
