// Kullanıcının Borsa İstanbul taramaları, günlük mumda (UTC gün kapanışı), kıyas için. Sinyal günün son saatinin kapanışında okunur.
//  abdullah    : 14'lük Hull 50'lik Hull'u yukarı keser VE kapanış 9'luk Hull'un üstünde (HMA3 hatası düzeltilmiş hali)
//  abdullahOrj : aynısı, özgün hatasıyla (kapanış 50'lik Hull'un üstünde)
//  ust1a       : 10>50>200 ort. · Aroon yukarı = 100 · Aroon yukarı > aşağı · Tenkan > Kijun · CMF(20) > 0 · kapanış > 9'luk Hull
//  profesor    : 13 koşul (EMA21, OscP, MFI, Mo, Stoch, EMA5-35, RSI, Ult, Aroon ×2, hacim, CCI, MACD)
const wma = (x, n) => { const r = new Float64Array(x.length).fill(NaN), d = (n * (n + 1)) / 2; for (let i = n - 1; i < x.length; i++) { let s = 0; for (let k = 0; k < n; k++) s += x[i - k] * (n - k); r[i] = s / d; } return r; };
const sma = (x, n) => { const r = new Float64Array(x.length).fill(NaN); let s = 0; for (let i = 0; i < x.length; i++) { s += x[i]; if (i >= n) s -= x[i - n]; if (i >= n - 1) r[i] = s / n; } return r; };
const ema = (x, n) => { const r = new Float64Array(x.length).fill(NaN), k = 2 / (n + 1); let e = NaN; for (let i = 0; i < x.length; i++) { if (!isFinite(x[i])) continue; e = isFinite(e) ? e + k * (x[i] - e) : x[i]; r[i] = e; } return r; };
const hma = (c, n) => { const a = wma(c, Math.floor(n / 2)), b = wma(c, n), d = new Float64Array(c.length); for (let i = 0; i < c.length; i++) d[i] = 2 * a[i] - b[i]; return wma(d.map((x) => (isFinite(x) ? x : 0)), Math.floor(Math.sqrt(n))).map((x, i) => (i >= n - 1 + Math.floor(Math.sqrt(n)) ? x : NaN)); };
const hhv = (x, n, i) => { let m = -Infinity; for (let k = Math.max(0, i - n + 1); k <= i; k++) m = Math.max(m, x[k]); return m; };
const llv = (x, n, i) => { let m = Infinity; for (let k = Math.max(0, i - n + 1); k <= i; k++) m = Math.min(m, x[k]); return m; };
function aroon(h, l, n) { const U = new Float64Array(h.length).fill(NaN), Dn = new Float64Array(h.length).fill(NaN); for (let i = n; i < h.length; i++) { let ih = i, il = i; for (let k = i - n; k <= i; k++) { if (h[k] >= h[ih]) ih = k; if (l[k] <= l[il]) il = k; } U[i] = (100 * (n - (i - ih))) / n; Dn[i] = (100 * (n - (i - il))) / n; } return [U, Dn]; }
function rsi(c, n) { const r = new Float64Array(c.length).fill(NaN); let g = 0, q = 0; for (let i = 1; i < c.length; i++) { const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= n) { g += u / n; q += w / n; if (i === n) r[i] = q === 0 ? 100 : 100 - 100 / (1 + g / q); } else { g = (g * (n - 1) + u) / n; q = (q * (n - 1) + w) / n; r[i] = q === 0 ? 100 : 100 - 100 / (1 + g / q); } } return r; }

/** saatlik seriden günlük mumlar ve her günün son saatinin indeksi */
export function gunlukMum(D) {
  const G = []; let cur = null;
  for (let i = 0; i < D.say; i++) { const g = Math.floor(D.t[i] / 86400); if (!cur || cur.g !== g) { cur = { g, o: D.o[i], h: D.h[i], l: D.l[i], c: D.c[i], v: D.v[i], son: i }; G.push(cur); } else { cur.h = Math.max(cur.h, D.h[i]); cur.l = Math.min(cur.l, D.l[i]); cur.c = D.c[i]; cur.v += D.v[i]; cur.son = i; } }
  // son gün tam değilse (24 saat dolmadıysa) at
  if (G.length && (D.t[G[G.length - 1].son] % 86400) !== 82800) G.pop();
  return G;
}
/** saat indeksi → { abdullah, abdullahOrj, ust1a, profesor } (yalnız gün kapanış saatlerinde) */
export function gunlukSinyaller(D) {
  const G = gunlukMum(D), n = G.length, M = new Map(); if (n < 60) return M;
  const C = Float64Array.from(G, (g) => g.c), H = Float64Array.from(G, (g) => g.h), L = Float64Array.from(G, (g) => g.l), V = Float64Array.from(G, (g) => g.v);
  const h9 = hma(C, 9), h14 = hma(C, 14), h50 = hma(C, 50), s10 = sma(C, 10), s50 = sma(C, 50), s200 = sma(C, 200), [aU, aD] = aroon(H, L, 14);
  const TP = C.map((c, i) => (H[i] + L[i] + c) / 3);
  // CMF 20
  const mfv = C.map((c, i) => (H[i] > L[i] ? ((c - L[i]) - (H[i] - c)) / (H[i] - L[i]) : 0) * V[i]), smf = sma(mfv, 20), sv20 = sma(V, 20);
  // Profesör bileşenleri
  const e21 = ema(C, 21), e25 = ema(C, 25), osc = C.map((c, i) => (100 * (c - e25[i])) / e25[i]), oscE = ema(osc, 35);
  const mfi = new Float64Array(n).fill(NaN); for (let i = 14; i < n; i++) { let p = 0, q = 0; for (let k = i - 13; k <= i; k++) { const f = TP[k] * V[k]; if (TP[k] > TP[k - 1]) p += f; else if (TP[k] < TP[k - 1]) q += f; } mfi[i] = q === 0 ? 100 : 100 - 100 / (1 + p / q); }
  const mo = C.map((c, i) => (i >= 12 ? (100 * c) / C[i - 12] : NaN)), moE = ema(mo, 35), mfiE = ema(mfi, 35);
  const kraw = C.map((c, i) => { const hh = hhv(H, 5, i), ll = llv(L, 5, i); return hh > ll ? (100 * (c - ll)) / (hh - ll) : 50; }), st = sma(kraw, 3), stE = ema(st, 3);
  const e5 = ema(C, 5), e35 = ema(C, 35), r14 = rsi(C, 14), rE = ema(r14, 35);
  const bp = C.map((c, i) => (i ? c - Math.min(L[i], C[i - 1]) : 0)), tr = C.map((c, i) => (i ? Math.max(H[i], C[i - 1]) - Math.min(L[i], C[i - 1]) : H[i] - L[i]));
  const sb = (w) => sma(bp, w), stt = (w) => sma(tr, w), b7 = sb(7), t7 = stt(7), b14 = sb(14), t14 = stt(14), b28 = sb(28), t28 = stt(28);
  const ult = C.map((c, i) => (100 * (4 * (b7[i] / t7[i]) + 2 * (b14[i] / t14[i]) + b28[i] / t28[i])) / 7), ultE = ema(ult, 35);
  const vE = ema(V, 35), tpS = sma(TP, 14), cci = TP.map((x, i) => { if (i < 13) return NaN; let md = 0; for (let k = i - 13; k <= i; k++) md += Math.abs(TP[k] - tpS[i]); md /= 14; return md > 0 ? (x - tpS[i]) / (0.015 * md) : 0; }), cciE = ema(cci, 35);
  const e12 = ema(C, 12), e26 = ema(C, 26), macd = C.map((c, i) => e12[i] - e26[i]), macdS = ema(macd, 9);
  for (let i = 51; i < n; i++) {
    const kes = h14[i - 1] <= h50[i - 1] && h14[i] > h50[i];
    const abdullah = kes && C[i] > h9[i], abdullahOrj = kes && C[i] > h50[i];
    const ust1a = i >= 200 && s10[i] > s50[i] && s50[i] > s200[i] && aU[i] === 100 && aU[i] > aD[i]
      && (hhv(H, 9, i) + llv(L, 9, i)) / 2 > (hhv(H, 26, i) + llv(L, 26, i)) / 2 && smf[i] / sv20[i] > 0 && C[i] > h9[i];
    const profesor = C[i] > e21[i] && osc[i] > oscE[i] && mfi[i] > mfiE[i] && mo[i] > moE[i] && st[i] > stE[i] && e5[i] - e35[i] > 0 && r14[i] > rE[i] && ult[i] > ultE[i]
      && aU[i] > 70 && aU[i] - aU[i - 1] >= 0 && aD[i] - aD[i - 1] <= 0 && (aD[i] < 70 || (aU[i - 1] <= aD[i - 1] && aU[i] > aD[i])) && V[i] > vE[i] && cci[i] > cciE[i] && macd[i] > macdS[i];
    M.set(G[i].son, { abdullah, abdullahOrj, ust1a, profesor });
  }
  return M;
}
