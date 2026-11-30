// DİPTEN SINAVI — tam geçiş (örnekleme yok): bir dönemdeki bütün evren saatleri puanlanır, kural başına aynı kontratta 7 gün soğuma.
// Kullanım:
//   node arastirma/patlama/dipten_sinav.mjs dogrulama   → 2026-01-01 → 2026-05-25 (geliştirme), model veri/patlama/dipten_model.json
//   node arastirma/patlama/dipten_sinav.mjs sinav       → 2026-06-01 → bugün − 15 gün, model ve kurallar MÜHÜRLÜ on_kayit_v3.json'dan
// Ölçüler: 14 günde ×2, 7 günde ×1,5, önce düşüş (14 gün içindeki en düşük), tepe, E işlemi (+%100 / −%30 / 14 gün), sinyalden ateşe süre.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KOK, liste, GORULEN, SINAV_BAS, GELISTIRME_SON } from '../../tarama/ortak.mjs';
import { diptenBaglam, diptenSatirlar, diptenPuan, islemE, okuHam } from '../../tarama/dipten_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), KIP = process.argv[2] || 'dogrulama', SOG = 7 * 86400;
let M, KUR, iz = '-', bas, son;
if (KIP === 'sinav') {
  const ham = readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v3.json'), 'utf8'), OK = JSON.parse(ham); iz = createHash('sha256').update(ham).digest('hex').slice(0, 16);
  M = OK.model; KUR = OK.kurallar; bas = SINAV_BAS; son = Math.floor(Date.now() / 1000) - 15 * 86400;
} else {
  M = JSON.parse(readFileSync(join(KOK, 'dipten_model.json'), 'utf8')); bas = Date.parse('2026-01-01T00:00:00Z') / 1000; son = GELISTIRME_SON;
  KUR = [['A1 üst %5', '0.95'], ['A2 üst %1', '0.99'], ['A3 üst %0,5', '0.995'], ['A4 üst %0,1', '0.999']].map(([ad, q]) => ({ ad, q }));
  KUR.push({ ad: 'S1 kurulum+tetik', q: '0.95', tetik: true }, { ad: 'S2 kurulum%1+tetik', q: '0.99', tetik: true });
}
const L = liste(), B = diptenBaglam(L), S = KUR.map((k) => ({ ...k, e: M.esik[k.q], sin: [] })), taban = { n: 0, y: 0, y7: 0, E: [] };
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const sog = S.map(() => -Infinity), kur = S.map(() => -Infinity);
  diptenSatirlar(m, D, B, (i, x, e) => {
    if (!isFinite(e.y)) return;
    taban.n++; taban.y += e.y; taban.y7 += e.y7; if (D.t[i] % 86400 === 0) taban.E.push(islemE(D, i));
    const p = diptenPuan(M, x);
    S.forEach((k, j) => {
      if (k.tetik) { if (p >= k.e) kur[j] = D.t[i]; if (!(D.t[i] - kur[j] <= SOG && x.vk3 >= 3 && x.r3 >= 0.02 && x.r3 <= 0.15) || D.t[i] - sog[j] < SOG) return; sog[j] = D.t[i]; }
      else { if (p < k.e || D.t[i] - sog[j] < SOG) return; sog[j] = D.t[i]; }
      let ates = null; for (let q = i + 1; q <= Math.min(D.say - 1, i + 336); q++) if (D.c[q] >= 1.2 * D.c[i]) { ates = q - i; break; }
      k.sin.push({ s: m.s, t: D.t[i], y: e.y, y7: e.y7, dus: e.dus, kat: e.kat, E: islemE(D, i), ates, p, gor: GORULEN.has(m.s) });
    });
  }, (t) => t >= bas && t <= son);
}
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; }, ort = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (A) => { const G = new Map(); for (const x of A) { const w = Math.floor(x.t / 604800), g = G.get(w) || [0, 0]; g[0] += x.E; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); };
const tb = taban.y / taban.n, tarih = (x) => new Date(x * 1000).toISOString().slice(0, 10);
const T = [`DİPTEN ${KIP === 'sinav' ? 'SINAVI (mühür ' + iz + ')' : 'DOĞRULAMASI (geliştirme dönemi)'} · ${tarih(bas)} → ${tarih(son)}`,
  `Evren: ${taban.n} dipte bekleyen saat · taban 14 günde ×2 %${(100 * tb).toFixed(2)} · 7 günde ×1,5 %${(100 * taban.y7 / taban.n).toFixed(2)} · günlük rastgele E işlemi ort %${(100 * ort(taban.E)).toFixed(1)}`, '',
  'kural              sinyal kontrat  ×2(14g)  kat   ×1,5(7g)  önce düşüş md  tepe md  ateşe saat md   E ort   haftaT  E kazanan'];
const satir = (k, A) => { const n = A.length; if (!n) return `${k.ad.padEnd(18)} 0`; const y = A.filter((x) => x.y).length / n; return `${k.ad.padEnd(18)} ${String(n).padStart(6)} ${String(new Set(A.map((x) => x.s)).size).padStart(7)}  %${(100 * y).toFixed(1).padStart(5)} ${(y / tb).toFixed(1).padStart(5)}×  %${(100 * A.filter((x) => x.y7).length / n).toFixed(1).padStart(5)}     ${(100 * (md(A.map((x) => x.dus)) - 1)).toFixed(0).padStart(5)}%      ×${md(A.map((x) => x.kat)).toFixed(2)}     ${String(md(A.map((x) => x.ates ?? NaN))).padStart(6)}     %${(100 * ort(A.map((x) => x.E))).toFixed(1).padStart(5)}  ${haftaT(A).toFixed(2).padStart(6)}   %${(100 * A.filter((x) => x.E > 0).length / n).toFixed(0)}`; };
for (const k of S) T.push(satir(k, k.sin));
T.push('', 'EVAA ve FIGHT hariç (kullanıcının örnekleri):'); for (const k of S) T.push(satir(k, k.sin.filter((x) => !x.gor)));
const en = S[S.length - 2].sin.slice().sort((a, b) => b.kat - a.kat).slice(0, 25);
T.push('', `${S[S.length - 2].ad} · en iyi 25 yakalama (sinyal tarihi · kontrat · sonra tepe · önce düşüş · ateşe kaç saat):`);
for (const x of en) T.push(`  ${new Date(x.t * 1000).toISOString().slice(0, 16).replace('T', ' ')}  ${x.s.padEnd(16)} ×${x.kat.toFixed(2).padStart(5)}  ${(100 * (x.dus - 1)).toFixed(0).padStart(4)}%  ${x.ates ?? '-'}`);
const dosya = KIP === 'sinav' ? 'dipten_sinav.txt' : 'dipten_dogrulama.txt';
writeFileSync(join(KOK, dosya), T.join('\n') + '\n'); console.log(T.join('\n'));
if (KIP === 'sinav') { const KF = join(KOK, 'sinav_kayit.json'), K = existsSync(KF) ? JSON.parse(readFileSync(KF, 'utf8')) : []; K.push({ zaman: new Date().toISOString(), iz, tur: 'dipten v3', donem: { bas, son }, sonuc: S.map((k) => ({ ad: k.ad, n: k.sin.length, y: k.sin.filter((x) => x.y).length, E: ort(k.sin.map((x) => x.E)), Et: haftaT(k.sin) })), taban: tb }); writeFileSync(KF, JSON.stringify(K, null, 1)); }
