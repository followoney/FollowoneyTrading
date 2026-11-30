// KOMBİNASYON TARAYICILARI — kombinasyon madenciliğinde doğrulamada ayakta kalan "dipte uyanan Alpha" kombinasyonları, sinyal düzeyinde.
// Evren: dipte bekleyen saatler (dipten_oz.mjs). Aynı kontratta kural başına 7 gün soğuma. Eşikler okunur sayılara yuvarlandı:
//   K1 Uyanan Alpha        : Alpha VE fiyat 90 günlük zirvenin ≤ %25'i VE son 3 günün saatlik hacmi 30 günlük normalin ≥ 1,5 katı
//   K2 Çöküşe para girişi  : Alpha VE 30 günde ≥ %30 düşmüş VE son 3 günün hacmi ≥ 1,5 kat
//   K3 Derin Alpha uyanışı : Alpha VE fiyat 90 günlük zirvenin ≤ %25'i VE son 3 günün oynaklığı 30 güne göre ≥ 1,0
// Kullanım: node arastirma/patlama/kombo_sinav.mjs dogrulama | sinav   (sinav: on_kayit_v4.json mühürlü kurallarla, 2026-06-01 → bugün − 15 gün)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KOK, liste, GORULEN, SINAV_BAS, GELISTIRME_SON } from '../../tarama/ortak.mjs';
import { diptenBaglam, diptenSatirlar, islemE, okuHam } from '../../tarama/dipten_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), KIP = process.argv[2] || 'dogrulama', SOG = 7 * 86400;
export const KOMBO = {
  K1: { ad: 'K1 Uyanan Alpha', f: (x) => x.alpha === 1 && x.tepe90 <= 0.25 && x.lv3g >= Math.log(1.5) },
  K2: { ad: 'K2 Çöküşe para girişi', f: (x) => x.alpha === 1 && x.r30 <= -0.3 && x.lv3g >= Math.log(1.5) },
  K3: { ad: 'K3 Derin Alpha uyanışı', f: (x) => x.alpha === 1 && x.tepe90 <= 0.25 && x.oyn >= 1.0 },
};
let iz = '-', bas, son;
if (KIP === 'sinav') { const ham = readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v4.json'), 'utf8'); iz = createHash('sha256').update(ham).digest('hex').slice(0, 16); bas = SINAV_BAS; son = Math.floor(Date.now() / 1000) - 15 * 86400; }
else { bas = Date.parse('2026-01-01T00:00:00Z') / 1000; son = GELISTIRME_SON; }
const L = liste(), B = diptenBaglam(L), K = Object.entries(KOMBO).map(([id, k]) => ({ id, ...k, sin: [] })), taban = { n: 0, y: 0 };
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const sog = K.map(() => -Infinity);
  diptenSatirlar(m, D, B, (i, x, e) => {
    if (!isFinite(e.y)) return; taban.n++; taban.y += e.y;
    K.forEach((k, j) => { if (!k.f(x) || D.t[i] - sog[j] < SOG) return; sog[j] = D.t[i]; let ates = null; for (let q = i + 1; q <= Math.min(D.say - 1, i + 336); q++) if (D.c[q] >= 1.2 * D.c[i]) { ates = q - i; break; } k.sin.push({ s: m.s, t: D.t[i], y: e.y, y7: e.y7, dus: e.dus, kat: e.kat, E: islemE(D, i), ates, gor: GORULEN.has(m.s) }); });
  }, (t) => t >= bas && t <= son);
}
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, ort = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (A) => { const G = new Map(); for (const x of A) { const w = Math.floor(x.t / 604800), g = G.get(w) || [0, 0]; g[0] += x.E; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); };
const tb = taban.y / taban.n, tarih = (x) => new Date(x * 1000).toISOString().slice(0, 10);
const satir = (k, A) => { const n = A.length; if (!n) return `${k.ad.padEnd(26)} 0`; const y = A.filter((x) => x.y).length / n; return `${k.ad.padEnd(26)} ${String(n).padStart(5)} ${String(new Set(A.map((x) => x.s)).size).padStart(6)}  %${(100 * y).toFixed(1).padStart(5)} ${(y / tb).toFixed(1).padStart(5)}×  %${(100 * A.filter((x) => x.y7).length / n).toFixed(1).padStart(5)}    ${(100 * (md(A.map((x) => x.dus)) - 1)).toFixed(0).padStart(5)}%    ×${md(A.map((x) => x.kat)).toFixed(2)}   ${String(md(A.map((x) => x.ates ?? NaN))).padStart(5)}   %${(100 * ort(A.map((x) => x.E))).toFixed(1).padStart(5)} ${haftaT(A).toFixed(2).padStart(6)}  %${(100 * A.filter((x) => x.E > 0).length / n).toFixed(0)}`; };
const T = [`KOMBİNASYON TARAYICILARI · ${KIP === 'sinav' ? 'SINAV (mühür ' + iz + ')' : 'DOĞRULAMA (geliştirme)'} · ${tarih(bas)} → ${tarih(son)} · taban (dipte bekleyen saat) 14g ×2 %${(100 * tb).toFixed(2)}`, '',
  'tarayıcı                   sinyal kontrat  ×2(14g)  kat   ×1,5(7g)  önce düşüş  tepe md  ateşe sa   E ort  haftaT  E kaz'];
for (const k of K) T.push(satir(k, k.sin)); T.push('', 'EVAA ve FIGHT hariç:'); for (const k of K) T.push(satir(k, k.sin.filter((x) => !x.gor)));
for (const k of K) { T.push('', `${k.ad} · en iyi 10:`); for (const x of k.sin.slice().sort((a, b) => b.kat - a.kat).slice(0, 10)) T.push(`  ${new Date(x.t * 1000).toISOString().slice(0, 16).replace('T', ' ')}  ${x.s.padEnd(16)} ×${x.kat.toFixed(2).padStart(5)}  önce ${(100 * (x.dus - 1)).toFixed(0)}%  ateşe ${x.ates ?? '-'} sa`); }
writeFileSync(join(KOK, `kombo_${KIP}.txt`), T.join('\n') + '\n'); console.log(T.join('\n'));
if (KIP === 'sinav') { const KF = join(KOK, 'sinav_kayit.json'), S = existsSync(KF) ? JSON.parse(readFileSync(KF, 'utf8')) : []; S.push({ zaman: new Date().toISOString(), iz, tur: 'kombinasyon v4', donem: { bas, son }, taban: tb, sonuc: K.map((k) => ({ id: k.id, n: k.sin.length, y: k.sin.filter((x) => x.y).length, E: ort(k.sin.map((x) => x.E)), Et: haftaT(k.sin) })) }); writeFileSync(KF, JSON.stringify(S, null, 1)); }
