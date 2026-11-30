// UYANAN ALPHA PRO — örnekleme. Evren: dipte bekleyen saatler (dipten_oz.mjs; zaten koşmuş olan girmez).
// Yeni izler (yalnız geçmiş):
//   vz72   : son 72 saatin ortalama saatlik hacminin log'u, önceki 30 TAM günün günlük hacimlerinin log medyanından (÷24) kaç sağlam
//            sapma (MAD × 1,4826) uzakta → coinin kendi hacim dağılımına göre uyanış
//   nz72   : aynısı işlem sayısı için
//   cusum  : saatlik log hacmin sağlam z'si üzerinde tek yönlü CUSUM, S_t = max(0, S_{t−1} + z_t − 0,5); şimdiki değer ve son 24 saatin en büyüğü
//   hk*    : Hawkes çekirdeği, Σ exp(−(t − t_i)/72 saat) — aynı sektörde / Alpha'da / bütün piyasada geçmiş pompa başlangıçları (kendi hariç)
// Hedefler (yalnız gelecek): y = 14 günde ×2; dd = 14 gün içinde +%50'den ÖNCE −%30 (düşen bıçak); E = +%100 / −%30 / 14 gün işlemi.
// Negatifler %5 örneklenir (ağırlık 20). Çıktı: veri/patlama/pro_ornek.json. Kullanım: node arastirma/patlama/pro_ornek.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, liste } from '../../tarama/ortak.mjs';
import { diptenBaglam, diptenSatirlar, okuHam, islemE, OZ, SEKTOR } from '../../tarama/dipten_oz.mjs';
const ORNEK = 0.05, H = 3600, GUN = 86400, TAU = 72 * H;
const hash = (s, t) => { let x = (t / 3600) * 2654435761 ^ (s.length * 97); for (let k = 0; k < s.length; k++) x = Math.imul(x ^ s.charCodeAt(k), 16777619); return ((x >>> 0) % 10000) / 10000; };
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const L = liste(), B = diptenBaglam(L), P = B.POMPA;
const hawkes = (t, f) => { let a = 0, b = P.length - 1; while (a <= b) { const q = (a + b) >> 1; if (P[q].t <= t) a = q + 1; else b = q - 1; } let s = 0; for (let k = b; k >= 0 && P[k].t > t - 10 * TAU; k--) if (f(P[k])) s += Math.exp(-(t - P[k].t) / TAU); return s; };
export const YENI = ['vz72', 'nz72', 'cusum', 'cusum24', 'hkSek', 'hkAlpha', 'hkTum'];
const ORN = []; let n = 0;
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; const { t, v, n: ns, c, h, l } = D, N = D.say;
  // günlük toplamlar ve önceki 30 TAM günün log medyanı ve MAD'ı (hacim ve işlem sayısı)
  const g0 = Math.floor(t[0] / GUN), GV = [], GN = []; for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / GUN) - g0; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + ns[i]; }
  const ist = (A, g) => { const x = []; for (let k = g - 30; k < g; k++) if (A[k] > 0) x.push(Math.log(A[k])); if (x.length < 20) return null; const m0 = medyan(x), mad = 1.4826 * medyan(x.map((y) => Math.abs(y - m0))); return { m: m0 - Math.log(24), s: Math.max(0.15, mad) }; };
  const SV = [], SN = []; for (let g = 0; g < GV.length; g++) { SV[g] = ist(GV, g); SN[g] = ist(GN, g); }
  // saatlik sağlam z ve CUSUM (saatlik gürültü günlükten büyük: saatlik MAD ayrı ölçülür)
  const lv = Float64Array.from(v, (x) => Math.log(Math.max(1, x))), cus = new Float64Array(N), zh = new Float64Array(N).fill(NaN);
  for (let i = 0; i < N; i++) {
    const g = Math.floor(t[i] / GUN) - g0, st = SV[g]; if (!st) { cus[i] = 0; continue; }
    if (i >= 720 && i % 24 === 0) { const w = []; for (let k = i - 720; k < i; k++) w.push(lv[k]); const mm = medyan(w); SV[g].sh = Math.max(0.3, 1.4826 * medyan(w.map((y) => Math.abs(y - mm)))); SV[g].mh = mm; }
    const sh = st.sh || 1, mh = st.mh !== undefined ? st.mh : st.m; zh[i] = (lv[i] - mh) / sh; cus[i] = Math.max(0, (i ? cus[i - 1] : 0) + zh[i] - 0.5);
  }
  const sek = SEKTOR(m);
  diptenSatirlar(m, D, B, (i, x, e) => {
    if (!isFinite(e.y)) return; n++;
    if (!e.y && hash(m.s, t[i]) >= ORNEK) return;
    const g = Math.floor(t[i] / GUN) - g0, sv = SV[g], sn = SN[g]; if (!sv || !sn) return;
    let v72 = 0, n72 = 0, c24 = 0; for (let k = i - 71; k <= i; k++) { v72 += v[k]; n72 += ns[k]; } for (let k = i - 23; k <= i; k++) c24 = Math.max(c24, cus[k]);
    // düşen bıçak: 14 gün içinde −%30'a +%50'den önce değdi mi (aynı mumda ikisi → düşüş sayılır)
    let dd = 0; for (let k = i + 1; k <= i + 336 && k < N; k++) { const a = l[k] <= 0.7 * c[i], b = h[k] >= 1.5 * c[i]; if (a) { dd = 1; break; } if (b) break; }
    const y = {
      vz72: (Math.log(v72 / 72) - sv.m) / sv.s, nz72: (Math.log(n72 / 72) - sn.m) / sn.s, cusum: cus[i], cusum24: c24,
      hkSek: sek.length ? Math.max(...sek.map((s) => hawkes(t[i], (p) => p.s !== m.s && p.sek.includes(s)))) : 0, hkAlpha: hawkes(t[i], (p) => p.s !== m.s && p.alpha), hkTum: hawkes(t[i], (p) => p.s !== m.s),
    };
    ORN.push({ s: m.s, t: t[i], y: e.y, dd, E: islemE(D, i), kat: e.kat, dus: e.dus, w: e.y ? 1 : 1 / ORNEK, x: [...OZ.map((k) => x[k]), ...YENI.map((k) => y[k])] });
  });
}
writeFileSync(join(KOK, 'pro_ornek.json'), JSON.stringify({ AD: [...OZ, ...YENI], ORNEK, ORN }));
console.log('evren saati', n, '· örnek', ORN.length, '· olumlu', ORN.filter((r) => r.y).length);
