// ALPHA ZİNCİR ÜSTÜ SINAVI — K1 "Uyanan Alpha" kuralı (on_kayit_v4) HİÇ DEĞİŞTİRİLMEDEN, vadeli kontratı OLMAYAN Binance Alpha
// coinlerinde (veri/alpha, veri_alpha.mjs). Kural vadeli kontratlarda bulundu; bu topluluk onun için tamamen görülmemiştir.
// Mühür: alpha_kayit.json (bu betikten önce yazılır). Evren ve kural:
//   evren: coin ≥ 14 günlük, kapanış ≤ 1,25 × 30 günlük dip, 72 saatlik getiri ≤ +%15, önceki 30 tam günün hacim medyanı > 0
//   K1   : kapanış ≤ 0,25 × 90 günlük zirve VE son 72 saatin ortalama saatlik hacmi ≥ 1,5 × (30 gün medyanı ÷ 24)
// Sonuç: 14 günde ×2 (en yüksek ≥ 2 × kapanış), aynı coinde 7 gün soğuma. Kullanım: node arastirma/patlama/alpha_sinav.mjs
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KOK } from '../../tarama/ortak.mjs';
import { uc } from '../../tarama/dipten_oz.mjs';
const AK = join(KOK, '..', 'alpha'), BU = dirname(fileURLToPath(import.meta.url));
const ham = readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'alpha_kayit.json'), 'utf8'), iz = createHash('sha256').update(ham).digest('hex').slice(0, 16);
// vadelisi olan: sembolü (1000… önekleri dahil) USDT-M vadeli listesinde bulunan coin, durumu ne olursa olsun.
// (Alpha listesindeki listingCex alanı vadeli değil, Binance SPOT listelemesini gösterir; ilk sürümde yanlış yorumlanmıştı.)
const VAD = new Set(JSON.parse(readFileSync(join(KOK, 'liste.json'), 'utf8')).map((m) => m.s.replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase()));
const L = JSON.parse(readFileSync(join(AK, 'liste.json'), 'utf8')).filter((x) => !VAD.has(String(x.s).toUpperCase()));
const oku = (id) => { const f = join(AK, `${id}_1h.bin`); if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / 64); if (n < 24 * 45) return null; const F = new Float64Array(b.buffer, b.byteOffset, n * 8), D = { say: n }; ['t', 'o', 'h', 'l', 'c', 'v', 'n'].forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * 8 + q]; D[k] = x; }); return D; };
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
let tN = 0, tY = 0, coin = 0; const SIN = [];
for (const x of L) {
  const D = oku(x.id); if (!D) continue; coin++; const { t, h, l, c, v } = D, N = D.say;
  const d30 = uc(l, 720, false), y90 = uc(h, 2160, true), i14 = uc(h, 336, true, true), dI14 = uc(l, 336, false, true);
  const g0 = Math.floor(t[0] / 86400), GV = []; for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / 86400) - g0; GV[g] = (GV[g] || 0) + v[i]; }
  const mV = []; for (let g = 30; g < GV.length; g++) { const p = []; for (let k = g - 30; k < g; k++) p.push(GV[k] || 0); mV[g] = medyan(p); }
  const bas = x.bas || t[0]; let sog = -Infinity, s72 = 0;
  for (let i = 0; i < N; i++) {
    s72 += v[i]; if (i >= 72) s72 -= v[i - 72];
    if (i < 720 || !isFinite(i14[i])) continue; const g = Math.floor(t[i] / 86400) - g0, dV = mV[g] / 24;
    if ((t[i] - bas) / 86400 < 14 || !(dV > 0) || !(c[i] <= 1.25 * d30[i]) || !(c[i] / c[i - 72] - 1 <= 0.15)) continue;
    const y = i14[i] >= 2 * c[i] ? 1 : 0; tN++; tY += y;
    if (c[i] <= 0.25 * y90[i] && s72 / 72 >= 1.5 * dV && t[i] - sog >= 7 * 86400) { sog = t[i]; SIN.push({ s: x.s, zincir: x.zincir, t: t[i], y, kat: i14[i] / c[i], dus: dI14[i] / c[i], likit: mV[g] }); }
  }
}
const tb = tY / tN, n = SIN.length, y = SIN.filter((s) => s.y).length / n, md = (a) => { const s = a.filter(isFinite).sort((p, q) => p - q); return s[s.length >> 1]; };
const T = [`ALPHA ZİNCİR ÜSTÜ SINAVI (mühür ${iz}) · vadelisi olmayan ${coin} Alpha coini · bütün geçmiş`,
  `Evren: ${tN} dipte bekleyen saat · taban 14 günde ×2 %${(100 * tb).toFixed(2)}`,
  `K1 Uyanan Alpha: ${n} sinyal · ${new Set(SIN.map((s) => s.s)).size} coin · 14 günde ×2 %${(100 * y).toFixed(1)} (${(y / tb).toFixed(1)} kat) · önce düşüş md ${(100 * (md(SIN.map((s) => s.dus)) - 1)).toFixed(0)}% · tepe md ×${md(SIN.map((s) => s.kat)).toFixed(2)}`,
  `Hipotez (mühürlü): K1 ≥ 2,5 × taban → ${y >= 2.5 * tb ? 'GEÇTİ' : 'GEÇMEDİ'}`];
const lk = SIN.map((s) => s.likit).sort((a, b) => a - b), e1 = lk[Math.floor(lk.length / 3)], e2 = lk[Math.floor((2 * lk.length) / 3)];
for (const [ad, f] of [['en sığ üçte bir (günlük hacim medyanı düşük)', (s) => s.likit < e1], ['orta', (s) => s.likit >= e1 && s.likit < e2], ['en derin üçte bir', (s) => s.likit >= e2]]) { const A = SIN.filter(f); T.push(`  ${ad}: ${A.length} sinyal · ×2 %${(100 * A.filter((s) => s.y).length / A.length).toFixed(1)}`); }
T.push('', 'en iyi 15:'); for (const s of SIN.slice().sort((a, b) => b.kat - a.kat).slice(0, 15)) T.push(`  ${new Date(s.t * 1000).toISOString().slice(0, 16).replace('T', ' ')}  ${s.s.padEnd(12)} ${s.zincir.padEnd(9)} ×${s.kat.toFixed(2)}  önce ${(100 * (s.dus - 1)).toFixed(0)}%`);
writeFileSync(join(KOK, 'alpha_sinav.txt'), T.join('\n') + '\n'); console.log(T.join('\n'));
