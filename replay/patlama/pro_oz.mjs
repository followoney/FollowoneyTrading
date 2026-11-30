// UYANAN ALPHA PRO — ortak hesap: yeni izler (sağlam hacim z'si, işlem z'si, CUSUM, Hawkes bulaşması) ve P↑ puanı.
// pro_ornek.mjs ile aynı tanımlar; sınama (pro_sinav.mjs) ve aggr çekirdeği bu dosyayı esas alır.
import { DON, SEKTOR } from './dipten_oz.mjs';
const GUN = 86400, H = 3600, TAU = 72 * H;
const medyan = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
export const YENI = ['vz72', 'nz72', 'cusum', 'cusum24', 'hkSek', 'hkAlpha', 'hkTum'];
/** bir kontratın saat başı hazırlığı: günlük log-medyan/MAD (hacim, işlem), saatlik sağlam z ve CUSUM */
export function proHazirla(D) {
  const { t, v, n: ns } = D, N = D.say, g0 = Math.floor(t[0] / GUN), GV = [], GN = [];
  for (let i = 0; i < N; i++) { const g = Math.floor(t[i] / GUN) - g0; GV[g] = (GV[g] || 0) + v[i]; GN[g] = (GN[g] || 0) + ns[i]; }
  const ist = (A, g) => { const x = []; for (let k = g - 30; k < g; k++) if (A[k] > 0) x.push(Math.log(A[k])); if (x.length < 20) return null; const m0 = medyan(x), mad = 1.4826 * medyan(x.map((y) => Math.abs(y - m0))); return { m: m0 - Math.log(24), s: Math.max(0.15, mad) }; };
  const SV = [], SN = []; for (let g = 0; g < GV.length; g++) { SV[g] = ist(GV, g); SN[g] = ist(GN, g); }
  const lv = Float64Array.from(v, (x) => Math.log(Math.max(1, x))), cus = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const g = Math.floor(t[i] / GUN) - g0, st = SV[g]; if (!st) { cus[i] = 0; continue; }
    if (i >= 720 && i % 24 === 0) { const w = []; for (let k = i - 720; k < i; k++) w.push(lv[k]); const mm = medyan(w); st.sh = Math.max(0.3, 1.4826 * medyan(w.map((y) => Math.abs(y - mm)))); st.mh = mm; }
    const sh = st.sh || 1, mh = st.mh !== undefined ? st.mh : st.m; cus[i] = Math.max(0, (i ? cus[i - 1] : 0) + (lv[i] - mh) / sh - 0.5);
  }
  return { g0, SV, SN, cus };
}
/** Hawkes çekirdeği: Σ exp(−(t − t_i)/72 saat), POMPA zamana göre sıralı */
export function hawkes(P, t, f) { let a = 0, b = P.length - 1; while (a <= b) { const q = (a + b) >> 1; if (P[q].t <= t) a = q + 1; else b = q - 1; } let s = 0; for (let k = b; k >= 0 && P[k].t > t - 10 * TAU; k--) if (f(P[k])) s += Math.exp(-(t - P[k].t) / TAU); return s; }
/** i. saatin yeni izleri; hazırlık yetersizse null */
export function proIzler(m, D, ctx, POMPA, i) {
  const t = D.t[i], g = Math.floor(t / GUN) - ctx.g0, sv = ctx.SV[g], sn = ctx.SN[g]; if (!sv || !sn) return null;
  let v72 = 0, n72 = 0, c24 = 0; for (let k = i - 71; k <= i; k++) { v72 += D.v[k]; n72 += D.n[k]; } for (let k = i - 23; k <= i; k++) c24 = Math.max(c24, ctx.cus[k]);
  const sek = SEKTOR(m);
  return { vz72: (Math.log(v72 / 72) - sv.m) / sv.s, nz72: (Math.log(n72 / 72) - sn.m) / sn.s, cusum: ctx.cus[i], cusum24: c24,
    hkSek: sek.length ? Math.max(...sek.map((s) => hawkes(POMPA, t, (p) => p.s !== m.s && p.sek.includes(s)))) : 0, hkAlpha: hawkes(POMPA, t, (p) => p.s !== m.s && p.alpha), hkTum: hawkes(POMPA, t, (p) => p.s !== m.s) };
}
const k = (a, b) => (x) => (isFinite(x) ? Math.min(b, Math.max(a, x)) : 0), lp = (x) => Math.log1p(Math.max(0, x || 0));
export const DON2 = { ...DON, vz72: k(-3, 6), nz72: k(-3, 6), cusum: lp, cusum24: lp, hkSek: lp, hkAlpha: lp, hkTum: lp };
/** P↑: model = pro_model.json (AD, SUT, mu, sd, wUp); x = izler nesnesi (dipten izleri + yeni izler) */
export function proPuan(M, x, w) {
  const W = w || M.wUp, h = {}; for (const a of M.AD) h[a] = DON2[a](x[a]); let s = W[0];
  M.SUT.forEach((u, q) => { const z = u.tip === 'd' ? h[u.a] : Math.max(0, h[u.a] - u.kn); s += W[q + 1] * ((z - M.mu[q]) / M.sd[q]); });
  return 1 / (1 + Math.exp(-s));
}
