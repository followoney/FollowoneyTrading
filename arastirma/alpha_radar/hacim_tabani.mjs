// ALPHA RADAR — SINAV SONRASI BETİMLEME (seçim için kullanılmaz; ON_KAYIT.md değişiklik 7): zincir üstü Alpha'da sinyaller gerçekte
// alınabilir mi? Evren ve sinyaller, o saatte bilinen "önceki 30 günün günlük hacim medyanı" (llik izi, USD) alt sınırına göre süzülür.
// Çıktı: sonuc/hacim_tabani.txt ve .json.   node arastirma/alpha_radar/hacim_tabani.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { yukle, maske, taban, sinyaller, olc } from './sinav_motoru.mjs';
import { SK, K1, kosulYap } from './deney.mjs';
const AD = JSON.parse(readFileSync(join(SK, 'aday.json'), 'utf8')), S = yukle('Z'), T = [], J = { yuzdelik: {}, satir: [] };
const q = (A, p) => { const s = A.slice().sort((a, b) => a - b); return Math.round(Math.exp(s[Math.floor(p * (s.length - 1))])); };
const m = maske(S, 'sonra', 1), L = []; for (let i = 0; i < S.n; i++) if (m[i]) L.push(S.kol.llik[i]);
for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) J.yuzdelik[p] = q(L, p);
T.push('ZİNCİR ÜSTÜ ALPHA · GÜNLÜK HACİM ALT SINIRINA GÖRE SONUÇLAR (sınav sonrası betimleme)', '', `Evren saatlerinde (ayrılmış coinler, 2026-01-01 →) günlük hacim medyanı, USD: %10 ${J.yuzdelik[0.1]} · %25 ${J.yuzdelik[0.25]} · %50 ${J.yuzdelik[0.5]} · %75 ${J.yuzdelik[0.75]} · %90 ${J.yuzdelik[0.9]}`,
  'Hacim: Alpha saatlik mumlarındaki USD hacmi (veri_alpha.mjs); zincirdeki toplam DEX hacmi bundan yüksek olabilir.', '', 'alt sınır USD/gün  küme         evren saati  taban ×2   kural   sinyal   ×2     kat    bıçak   E ort   haftaT');
for (const alt of [0, 1e3, 1e4, 1e5]) for (const [don, ay, ad] of [['sonra', 1, 'S-A görülmemiş'], ['dog', 0, 'doğrulama'], ['iki', 0, 'S-C ikinci bakış']]) {
  const mm = maske(S, don, ay, (i) => S.kol.llik[i] >= Math.log(Math.max(1, alt))), tb = taban(S, mm);
  for (const [rol, A] of [['K1', { K: K1 }], ['ADAY3', AD.Z3]]) {
    const o = olc(S, sinyaller(S, kosulYap(S, A.K), mm), tb); J.satir.push({ alt, kume: ad, rol, saat: tb.n, taban: tb.y, n: o.n, y: o.y, kat: o.kat, dd: o.dd, E: o.E, Et: o.Et });
    T.push(`${String(alt).padStart(8)}           ${ad.padEnd(17)} ${String(tb.n).padStart(7)}   %${(100 * tb.y).toFixed(2).padStart(5)}   ${rol.padEnd(6)} ${String(o.n).padStart(5)}  ${o.n ? '%' + (100 * o.y).toFixed(1).padStart(5) + '  ' + o.kat.toFixed(2) + '×   %' + (100 * o.dd).toFixed(0).padStart(3) + '  ' + (100 * o.E).toFixed(1).padStart(6) + '%  ' + (isFinite(o.Et) ? o.Et.toFixed(2).padStart(6) : '     -') : ''}`);
  }
}
writeFileSync(join(SK, 'hacim_tabani.txt'), T.join('\n') + '\n'); writeFileSync(join(SK, 'hacim_tabani.json'), JSON.stringify(J)); console.log(T.join('\n'));
