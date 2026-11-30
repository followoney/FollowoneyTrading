// K4: BTC ETH SOL, dilim dilim, 2022-11..2026-11
import { UC, hazir, K4, ICK, seri, kilit, kilitEkle } from './kitap.mjs';
import { kos, ozet } from './pa_sina.mjs';
const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), KES = 1732406400; // 2024-11-24
const Kl = kilit(seri('BTC'), seri('ETH'));
for (const dk of [5, 10, 15, 20, 30, 45, 60, 120, 240]) { const V = UC.map((c) => kilitEkle(hazir(c, dk * 60).o, Kl)); const R = kos(V, K4, '½1R+iz'), z = ozet(R, V); const sat = [`${String(dk).padStart(3)}dk n ${String(z.n).padStart(4)} %${z.kaz.toFixed(0)} ham ${z.ham.toFixed(2)} net ${z.R.toFixed(3).padStart(6)} t${z.t.toFixed(1).padStart(5)} risk ${z.r.toFixed(0)}bp`]; for (const o of V) { const q = R.filter((r) => r.o === o), a = q.filter((r) => r.t < KES).map((r) => r.R), b = q.filter((r) => r.t >= KES).map((r) => r.R); sat.push(`${o.ad} ${q.length} ${m(q.map((r) => r.R)).toFixed(2)} (${m(a).toFixed(2)}/${m(b).toFixed(2)}) %${(100 * q.filter((r) => r.R > 0).length / q.length).toFixed(0)}`); } const f = ozet(kos(V, ICK, '½1R+iz'), V); sat.push(`süzgeçsiz ${f.n} ${f.R.toFixed(3)}`); console.log(sat.join(' | ')); }
