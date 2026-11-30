// sixlots (Instagram) setup'ları: 11 aile, 5 dakikalık Binance mumlarıyla yürütülür. Ön kayıt: onkayit_instagram.txt
// Kullanım: node ig.mjs <veri klasörü> <gel|s1|s2> [aile,...]
import { readFileSync, existsSync } from 'node:fs';
const SP = process.argv[2], MOD = process.argv[3] || 'gel', SEC = (process.argv[4] || '').split(',').filter(Boolean);
const T_AYIR = Date.parse('2024-07-01') / 1000, T_BAS = Date.parse('2022-01-01') / 1000;
export const COIN = { gel: ['BTC', 'ETH', 'SOL'], s1: ['BTC', 'ETH', 'SOL'], s2: ['XRP', 'DOGE', 'BNB', 'ADA', 'LINK', 'AVAX', 'LTC'] };
const donem = (t) => MOD === 'gel' ? t < T_AYIR : MOD === 's1' ? t >= T_AYIR : true;
export function oku5(c) {
  const f = SP + '/bn5m/' + c + 'USDT.bin'; if (!existsSync(f)) return null;
  const b = readFileSync(f), t0 = b.readDoubleLE(0), a = new Float32Array(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length)), n = a.length / 6;
  const s = { c: c, t0, n, o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), cl: new Float64Array(n), v: new Float64Array(n), tb: new Float64Array(n) };
  let son = NaN; for (let i = 0; i < n; i++) { let o = a[i * 6], h = a[i * 6 + 1], l = a[i * 6 + 2], cc = a[i * 6 + 3]; if (!(cc > 0)) { o = h = l = cc = son; s.v[i] = 0; s.tb[i] = 0; } else { s.v[i] = a[i * 6 + 4]; s.tb[i] = a[i * 6 + 5]; } s.o[i] = o; s.h[i] = h; s.l[i] = l; s.cl[i] = cc; son = cc; }
  return s;
}
const T = (s, i) => s.t0 + i * 300;
/** dk dakikalık mumlar (UTC hizalı): {o,h,l,c,i0,i1,t} — i0/i1 5 dk indeksleri */
export function topla(s, dk) {
  const sn = dk * 60, o = [], h = [], l = [], c = [], i0 = [], i1 = [], t = []; let cur = -1;
  for (let i = 0; i < s.n; i++) { const k = Math.floor(T(s, i) / sn); if (k !== cur) { cur = k; o.push(s.o[i]); h.push(s.h[i]); l.push(s.l[i]); c.push(s.cl[i]); i0.push(i); i1.push(i); t.push(k * sn); } else { const q = h.length - 1; if (s.h[i] > h[q]) h[q] = s.h[i]; if (s.l[i] < l[q]) l[q] = s.l[i]; c[q] = s.cl[i]; i1[q] = i; } }
  const n = o.length, atr = new Float64Array(n); let a = 0; for (let k = 0; k < n; k++) { const pc = k ? c[k - 1] : o[k], tr = Math.max(h[k], pc) - Math.min(l[k], pc); a = k < 14 ? (a * k + tr) / (k + 1) : (a * 13 + tr) / 14; atr[k] = a; }
  return { o, h, l, c, i0, i1, t, n, atr, dk };
}
/** New York saati (yaz saati dahil): UTC saniye → {gun (NY takvim günü no), dk (günün dakikası)} */
function nyOfs(t) { const d = new Date(t * 1000), y = d.getUTCFullYear(), m2 = new Date(Date.UTC(y, 2, 1)), s1 = new Date(Date.UTC(y, 10, 1)); const mar = Date.UTC(y, 2, 1 + ((7 - m2.getUTCDay()) % 7) + 7, 7), kas = Date.UTC(y, 10, 1 + ((7 - s1.getUTCDay()) % 7), 6); return t * 1000 >= mar && t * 1000 < kas ? -4 : -5; }
const nyCache = new Map();
export function ny(t) { const g = Math.floor(t / 86400); let o = nyCache.get(g); if (o === undefined) { o = nyOfs(g * 86400 + 43200); nyCache.set(g, o); } const z = t + o * 3600; return { gun: Math.floor(z / 86400), dk: Math.floor((z % 86400) / 60) }; }
/** işlem yürütme 5 dk mumlarla. lim: limit emir geçerlilik sonu indeksi (yoksa piyasa) */
export function yurut(s, ib, y, giris, stop, hedef, son, lim) {
  const r = Math.abs(giris - stop) / giris; if (!(r >= 0.0015 && r <= 0.15) || !((hedef - giris) * y > 0) || !((giris - stop) * y > 0)) return null;
  let j = ib;
  if (lim !== undefined) { for (; j <= Math.min(lim, s.n - 1); j++) if (y > 0 ? s.l[j] <= giris : s.h[j] >= giris) break; if (j > Math.min(lim, s.n - 1)) return null; if (y > 0 ? s.l[j] <= stop : s.h[j] >= stop) return { R: -1 - 8e-4 / r, j, r, m: 8e-4 / r, d: 1 }; if (y > 0 ? s.cl[j] >= hedef && s.h[j] >= hedef : s.cl[j] <= hedef && s.l[j] <= hedef) return { R: (hedef - giris) * y / (giris * r) - 8e-4 / r, j, r, m: 8e-4 / r, d: 1 }; j++; }
  const mal = lim !== undefined ? 8e-4 : 12e-4;
  for (; j <= Math.min(son, s.n - 1); j++) {
    if (y > 0 ? s.l[j] <= stop : s.h[j] >= stop) { const p = y > 0 ? Math.min(s.o[j], stop) : Math.max(s.o[j], stop); return { R: (p - giris) * y / (giris * r) - mal / r, j, r, m: mal / r }; }
    if (y > 0 ? s.h[j] >= hedef : s.l[j] <= hedef) return { R: (hedef - giris) * y / (giris * r) - mal / r, j, r, m: mal / r };
  }
  const q = Math.min(son, s.n - 1); return { R: (s.cl[q] - giris) * y / (giris * r) - mal / r, j: q, r, m: mal / r, zaman: 1 };
}
const hd2 = (g, st, y) => g + y * 2 * Math.abs(g - st);
/* ---------------- aileler: her biri (s, ek) → [{t, y, R, ...}] ---------------- */
export const AILE = {};
// 1 CRT-2 ve 11 ret bloğu
for (const dk of [60, 240, 1440]) for (const ck of ['karsi', 'karsi_rr2', '2R']) AILE['crt2_' + dk + '_' + ck] = (s) => { const B = topla(s, dk), o = []; let bos = -1; for (let k = 1; k < B.n - 1; k++) { const iA = k - 1; for (const y of [1, -1]) { const sup = y < 0 ? B.h[k] > B.h[iA] && B.l[k] > B.l[iA] : B.l[k] < B.l[iA] && B.h[k] < B.h[iA]; if (!sup || !(B.c[k] < B.h[iA] && B.c[k] > B.l[iA])) continue; const g = B.c[k], st = y < 0 ? B.h[k] : B.l[k], kr = y < 0 ? B.l[iA] : B.h[iA]; if (ck === 'karsi_rr2' && (kr - g) * y < 2 * Math.abs(g - st)) continue; const hd = ck === '2R' ? hd2(g, st, y) : kr; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd, B.i1[k] + 3 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
for (const dk of [240, 1440]) AILE['ret_' + dk] = (s) => { const B = topla(s, dk), o = []; let bos = -1; for (let k = 1; k < B.n - 1; k++) { const iA = k - 1; for (const y of [1, -1]) { const sup = y < 0 ? B.h[k] > B.h[iA] && B.l[k] > B.l[iA] : B.l[k] < B.l[iA] && B.h[k] < B.h[iA]; if (!sup || !(B.c[k] < B.h[iA] && B.c[k] > B.l[iA])) continue; const uc = y < 0 ? B.h[k] : B.l[k], gv = y < 0 ? Math.max(B.o[k], B.c[k]) : Math.min(B.o[k], B.c[k]), g = (uc + gv) / 2, kr = y < 0 ? B.l[iA] : B.h[iA]; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, uc, kr, B.i1[k] + 2 * dk / 5, B.i1[k] + dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// 2 CRT-3
for (const dk of [60, 240, 1440]) AILE['crt3_' + dk] = (s) => { const B = topla(s, dk), o = []; let bos = -1; for (let k = 2; k < B.n - 1; k++) { const a = k - 2, b = k - 1; for (const y of [1, -1]) { const sup = y < 0 ? B.h[b] > B.h[a] && B.l[b] > B.l[a] : B.l[b] < B.l[a] && B.h[b] < B.h[a]; if (!sup || !(y < 0 ? B.c[k] < B.l[a] : B.c[k] > B.h[a])) continue; const g = B.c[k], st = y < 0 ? Math.max(B.h[b], B.h[k]) : Math.min(B.l[b], B.l[k]); if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd2(g, st, y), B.i1[k] + 3 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// 3 H4 (1s, 1g) dönüşü: süpürme + 5 dk yapı kırılımı
const fraktal = (s, i, y) => y > 0 ? s.h[i] > s.h[i - 1] && s.h[i] > s.h[i - 2] && s.h[i] >= s.h[i + 1] && s.h[i] >= s.h[i + 2] : s.l[i] < s.l[i - 1] && s.l[i] < s.l[i - 2] && s.l[i] <= s.l[i + 1] && s.l[i] <= s.l[i + 2];
for (const dk of [60, 240, 1440]) for (const ck of ['karsi', '2R']) AILE['donus_' + dk + '_' + ck] = (s) => { const B = topla(s, dk), o = []; let bos = -1; for (let k = 1; k < B.n - 2; k++) { const A = k - 1, son = B.i1[k + 1]; for (const y of [1, -1]) { const sv = y > 0 ? B.l[A] : B.h[A]; let sup = -1, uc = NaN, iu = -1; for (let i = B.i0[k]; i <= son; i++) { if (i <= bos) continue; if (sup < 0) { if (y > 0 ? s.l[i] < sv : s.h[i] > sv) { sup = i; uc = y > 0 ? s.l[i] : s.h[i]; iu = i; } else continue; } if (y > 0 ? s.l[i] < uc : s.h[i] > uc) { uc = y > 0 ? s.l[i] : s.h[i]; iu = i; } if (y > 0 ? s.h[i] > B.h[A] : s.l[i] < B.l[A]) break; let sev = NaN; for (let q = iu - 2; q >= Math.max(sup - 36, 2); q--) if (fraktal(s, q, y) && q + 2 < i) { sev = y > 0 ? s.h[q] : s.l[q]; break; } if (!isFinite(sev) || !(y > 0 ? s.cl[i] > sev : s.cl[i] < sev) || i <= iu) continue; const g = s.cl[i], kr = y > 0 ? B.h[A] : B.l[A], hd = ck === '2R' ? hd2(g, uc, y) : kr; const z = yurut(s, i + 1, y, g, uc, hd, i + 2 * dk / 5); if (z) { o.push({ t: T(s, i) + 300, y, ...z }); bos = z.j; } break; } } } return o; };
// 4 Turtle Soup
for (const dk of [15, 60, 240, 1440]) AILE['turtle_' + dk] = (s) => { const B = topla(s, dk), o = []; let bos = -1; for (let k = 21; k < B.n - 1; k++) { for (const y of [1, -1]) { let u = y < 0 ? -Infinity : Infinity, ui = -1; for (let q = k - 20; q < k; q++) if (y < 0 ? B.h[q] > u : B.l[q] < u) { u = y < 0 ? B.h[q] : B.l[q]; ui = q; } if (ui > k - 4) continue; if (!(y < 0 ? B.h[k] > u && B.c[k] < u : B.l[k] < u && B.c[k] > u)) continue; const g = B.c[k], st = y < 0 ? B.h[k] : B.l[k]; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd2(g, st, y), B.i1[k] + 10 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// CISD: uca giden art arda aynı yönlü mumların en uç açılışı
function cisd(s, iu, y) { let sev = s.o[iu]; for (let q = iu; q > iu - 12; q--) { if (y < 0 ? s.cl[q] > s.o[q] : s.cl[q] < s.o[q]) sev = y < 0 ? Math.min(sev, s.o[q]) : Math.max(sev, s.o[q]); else if (q < iu) break; } return sev; }
/** NY günleri: {gun → {i: [5dk indeksleri sırayla]}} */
function gunler(s) { const g = new Map(); for (let i = 0; i < s.n; i++) { const z = ny(T(s, i)); let e = g.get(z.gun); if (!e) { e = []; g.set(z.gun, e); } e.push([i, z.dk]); } return g; }
function aralik(s, L, a, b) { let h = -Infinity, l = Infinity, n = 0; for (const [i, d] of L) if (d >= a && d < b) { if (s.h[i] > h) h = s.h[i]; if (s.l[i] < l) l = s.l[i]; n++; } return n >= (b - a) / 5 * 0.8 ? { h, l } : null; }
// 5 NY manipülasyonu
for (const ck of ['karsi', '2R']) AILE['nyman_' + ck] = (s) => { const G = gunler(s), o = []; for (const [gn, L] of G) { const Lo = aralik(s, L, 120, 300); if (!Lo) continue; const W = L.filter(([i, d]) => d >= 510 && d < 660), son = (L.filter(([i, d]) => d < 960).pop() || [0])[0]; let yap = null; for (const y of [1, -1]) { let sup = false, uc = NaN, iu = -1, karsi = false; for (const [i] of W) { if (y < 0 ? s.l[i] < Lo.l : s.h[i] > Lo.h) karsi = true; if (karsi) break; if (y < 0 ? s.h[i] > Lo.h : s.l[i] < Lo.l) { if (!sup || (y < 0 ? s.h[i] > uc : s.l[i] < uc)) { uc = y < 0 ? s.h[i] : s.l[i]; iu = i; } sup = true; } if (!sup || i === iu) continue; const sev = cisd(s, iu, y); if (y < 0 ? s.cl[i] < sev : s.cl[i] > sev) { const g = s.cl[i], hd = ck === '2R' ? hd2(g, uc, y) : (y < 0 ? Lo.l : Lo.h); const z = yurut(s, i + 1, y, g, uc, hd, son); if (z && (!yap || i < yap.i)) yap = { i, t: T(s, i) + 300, y, ...z }; break; } } } if (yap) o.push(yap); } return o; };
// 6 Londra dönüşü
AILE.londra = (s) => { const G = gunler(s), o = []; let onc = null; for (const [gn, L] of G) { const once = onc; onc = aralik(s, L, 0, 1440); if (!once) continue; const W = L.filter(([i, d]) => d >= 120 && d < 300), son = (L.filter(([i, d]) => d < 720).pop() || [0])[0]; let yap = null; for (const y of [1, -1]) { let sup = false, uc = NaN, iu = -1; for (const [i] of W) { if (y < 0 ? s.h[i] > once.h : s.l[i] < once.l) { if (!sup || (y < 0 ? s.h[i] > uc : s.l[i] < uc)) { uc = y < 0 ? s.h[i] : s.l[i]; iu = i; } sup = true; } if (!sup || i === iu) continue; const sev = cisd(s, iu, y); if (y < 0 ? s.cl[i] < sev : s.cl[i] > sev) { const g = s.cl[i]; const z = yurut(s, i + 1, y, g, uc, hd2(g, uc, y), son); if (z && (!yap || i < yap.i)) yap = { i, t: T(s, i) + 300, y, ...z }; break; } } } if (yap) o.push(yap); } return o; };
// 7 AMDX çeyrekleri (NY günü 18:00'de başlar: önceki günün 18–24'ü + bugünün 00–18'i)
for (const ck of ['karsi', '2R']) AILE['amdx_' + ck] = (s) => { const G = gunler(s), o = [], gl = [...G.keys()].sort((a, b) => a - b); for (let q = 1; q < gl.length; q++) { const D = G.get(gl[q]), Dp = G.get(gl[q - 1]); const Q1 = aralik(s, Dp, 1080, 1440), Q2 = aralik(s, D, 0, 360); if (!Q1 || !Q2) continue; const q2s = D.filter(([i, d]) => d < 360).pop(), q4s = D.filter(([i, d]) => d < 1080).pop(); if (!q2s || !q4s) continue; const cK = s.cl[q2s[0]]; for (const y of [1, -1]) { const sup = y > 0 ? Q2.l < Q1.l && Q2.h <= Q1.h && cK > Q1.l : Q2.h > Q1.h && Q2.l >= Q1.l && cK < Q1.h; if (!sup) continue; const st = y > 0 ? Q2.l : Q2.h, hd = ck === '2R' ? hd2(cK, st, y) : (y > 0 ? Q1.h : Q1.l); const z = yurut(s, q2s[0] + 1, y, cK, st, hd, q4s[0]); if (z) o.push({ t: T(s, q2s[0]) + 300, y, ...z }); } } return o; };
// 8 FVG / CE
for (const dk of [5, 15, 60]) AILE['fvg_' + dk] = (s) => { const B = dk === 5 ? { o: s.o, h: s.h, l: s.l, c: s.cl, n: s.n, i1: Array.from({ length: s.n }, (_, i) => i), t: Array.from({ length: s.n }, (_, i) => T(s, i)), atr: topla(s, 5).atr } : topla(s, dk), o = []; let bos = -1; for (let k = 32; k < B.n - 1; k++) { const m = k - 1; for (const y of [1, -1]) { const gov = (B.c[m] - B.o[m]) * y; if (!(gov >= 1.5 * B.atr[m - 1])) continue; const fvg = y > 0 ? B.l[k] > B.h[k - 2] : B.h[k] < B.l[k - 2]; if (!fvg) continue; let ls = y > 0 ? Infinity : -Infinity, sp = false; for (let q = m - 10; q < m; q++) { let ref = y > 0 ? Infinity : -Infinity; for (let r = q - 20; r < q; r++) ref = y > 0 ? Math.min(ref, B.l[r]) : Math.max(ref, B.h[r]); if (y > 0 ? B.l[q] < ref : B.h[q] > ref) sp = true; ls = y > 0 ? Math.min(ls, B.l[q]) : Math.max(ls, B.h[q]); } if (!sp) continue; let mss = y > 0 ? -Infinity : Infinity; for (let q = k - 12; q < k - 1; q++) mss = y > 0 ? Math.max(mss, B.h[q]) : Math.min(mss, B.l[q]); if (!(y > 0 ? B.c[k] > mss : B.c[k] < mss)) continue; const ce = y > 0 ? (B.h[k - 2] + B.l[k]) / 2 : (B.l[k - 2] + B.h[k]) / 2; if (B.i1[k] <= bos) continue; const i1 = B.i1[k], z = yurut(s, i1 + 1, y, ce, ls, hd2(ce, ls, y), i1 + 40 * dk / 5, i1 + 12 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// 9 SMT (ek = karşı coin, BTC)
for (const dk of [15, 60]) AILE['smt_' + dk] = (s, ek) => { if (!ek || ek.c === s.c) return []; const A = topla(s, dk), B = topla(ek, dk), bi = new Map(B.t.map((t, k) => [t, k])), o = []; let bos = -1; const ust = (X, k, y) => { let u = y < 0 ? -Infinity : Infinity, ui = -1; for (let q = k - 20; q < k; q++) if (y < 0 ? X.h[q] > u : X.l[q] < u) { u = y < 0 ? X.h[q] : X.l[q]; ui = q; } return [u, ui]; }; for (let k = 21; k < A.n - 1; k++) { const kb = bi.get(A.t[k]); if (kb === undefined || kb < 21) continue; for (const y of [1, -1]) { const [ua, uia] = ust(A, k, y), [ub, uib] = ust(B, kb, y); if (uia > k - 3 || uib > kb - 3) continue; const aGec = y < 0 ? A.h[k] > ua : A.l[k] < ua, bGec = y < 0 ? B.h[kb] > ub : B.l[kb] < ub; if (aGec === bGec) continue; const lider = aGec ? B : null; if (!(bGec ? (y < 0 ? B.c[kb] < ub : B.c[kb] > ub) : (y < 0 ? A.c[k] < ua : A.c[k] > ua))) continue; const g = A.c[k], st = y < 0 ? Math.max(A.h[k], ua) : Math.min(A.l[k], ua); if (A.i1[k] <= bos) continue; const z = yurut(s, A.i1[k] + 1, y, g, st, hd2(g, st, y), A.i1[k] + 10 * dk / 5); if (!z) continue; o.push({ t: A.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// 10 Inside bar
for (const dk of [60, 240, 1440]) AILE['inside_' + dk] = (s) => { const B = topla(s, dk), o = [], e = new Float64Array(B.n); let bos = -1; for (let k = 0; k < B.n; k++) e[k] = k ? e[k - 1] + (B.c[k] - e[k - 1]) * 2 / 51 : B.c[k]; for (let k = 52; k < B.n - 1; k++) { const m = k - 2, ib = k - 1; if (!(B.h[ib] <= B.h[m] && B.l[ib] >= B.l[m])) continue; for (const y of [1, -1]) { if (!(y > 0 ? B.c[k] > B.h[m] && B.c[k] > e[k] : B.c[k] < B.l[m] && B.c[k] < e[k])) continue; const g = B.c[k], st = y > 0 ? B.l[ib] : B.h[ib]; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd2(g, st, y), B.i1[k] + 10 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// kontrol: her 4 saatte bir, sıra ile al / sat, stop 1 ATR(1s), hedef 2R
AILE.kontrol = (s) => { const B = topla(s, 60), o = []; let bos = -1, y = 1; for (let k = 20; k < B.n - 1; k += 4) { y = -y; if (B.i1[k] <= bos) continue; const g = B.c[k], st = g - y * B.atr[k]; const z = yurut(s, B.i1[k] + 1, y, g, st, hd2(g, st, y), B.i1[k] + 120); if (!z) continue; o.push({ t: B.t[k] + 3600, y, ...z }); bos = z.j; } return o; };
/* ---------------- özet ---------------- */
export function ozet(R) { if (!R.length) return null; const x = R.map((r) => r.R), m = x.reduce((a, b) => a + b, 0) / x.length, g = new Map(); for (const r of R) { const k = Math.floor(r.t / 604800); g.set(k, (g.get(k) || 0) + r.R - m); } let v = 0; for (const q of g.values()) v += q * q; return { n: R.length, kaz: 100 * x.filter((q) => q > 0).length / x.length, R: m, t: m / (Math.sqrt(v) / R.length), rb: 1e4 * R.reduce((a, r) => a + r.r, 0) / R.length, br: R.reduce((a, r) => a + r.R + (r.m || 0), 0) / R.length }; }
export const yaz = (ad, R) => { const z = ozet(R); if (!z || z.n < 10) return console.log('  ' + ad.padEnd(28), R.length); const yil = (y) => { const q = R.filter((r) => new Date(r.t * 1000).getUTCFullYear() === y); return q.length > 9 ? y % 100 + ':' + (q.reduce((a, r) => a + r.R, 0) / q.length).toFixed(2) : ''; }; console.log('  ' + ad.padEnd(28), String(z.n).padStart(6), '%' + z.kaz.toFixed(0).padStart(2), (z.R >= 0 ? '+' : '') + z.R.toFixed(3) + 'R', 't ' + z.t.toFixed(2).padStart(5), 'brüt ' + (z.br >= 0 ? '+' : '') + z.br.toFixed(2), 'risk ' + z.rb.toFixed(0) + 'bp', '|', [2022, 2023, 2024, 2025, 2026].map(yil).filter(Boolean).join(' ')); };
// 12 A+ (kullanıcının 4 süzgeci): BAĞLAM = günlük kapanış 20 günlük ortalamanın o yanında VE 4s'te son 20 mumda HH/HL (HL/LH);
// BÖLGE = önceki 4s mumun ya da önceki günün ucunun süpürülmesi; TETİK = 5 dk yapı kırılımı (CHoCH) ya da CISD;
// R/Ö = hedef karşı likidite (önceki günün karşı ucu ya da 4s karşı ucu) ≥ 2R, değilse girme.
export function gunlukEma(s) { const D = topla(s, 1440), e = new Float64Array(D.n); for (let k = 0; k < D.n; k++) e[k] = k ? e[k - 1] + (D.c[k] - e[k - 1]) * 2 / 21 : D.c[k]; const m = new Map(); for (let k = 1; k < D.n; k++) m.set(D.t[k], { y: D.c[k - 1] > e[k - 1] ? 1 : -1, h: D.h[k - 1], l: D.l[k - 1] }); return m; }
for (const bolge of ['h4', 'gun']) for (const tet of ['choch', 'cisd']) for (const bag of ['ema', 'ema_yapi', 'yok']) AILE['aplus_' + bolge + '_' + tet + '_' + bag] = (s) => {
  const B = topla(s, 240), G = gunlukEma(s), o = []; let bos = -1;
  const yapi = (k, y) => { let a = -Infinity, b = -Infinity, c = Infinity, d = Infinity; for (let q = k - 20; q < k - 10; q++) { a = Math.max(a, B.h[q]); c = Math.min(c, B.l[q]); } for (let q = k - 10; q < k; q++) { b = Math.max(b, B.h[q]); d = Math.min(d, B.l[q]); } return y > 0 ? b > a && d > c : b < a && d < c; };
  for (let k = 21; k < B.n - 2; k++) {
    const gun = Math.floor(B.t[k] / 86400) * 86400, Gd = G.get(gun); if (!Gd) continue;
    for (const y of [1, -1]) {
      if (bag !== 'yok' && Gd.y !== y) continue; if (bag === 'ema_yapi' && !yapi(k, y)) continue;
      const sv = bolge === 'h4' ? (y > 0 ? B.l[k - 1] : B.h[k - 1]) : (y > 0 ? Gd.l : Gd.h), hedefL = bolge === 'h4' ? (y > 0 ? B.h[k - 1] : B.l[k - 1]) : (y > 0 ? Gd.h : Gd.l);
      let sup = -1, uc = NaN, iu = -1;
      for (let i = B.i0[k]; i <= B.i1[k]; i++) {
        if (i <= bos) continue;
        if (sup < 0) { if (y > 0 ? s.l[i] < sv : s.h[i] > sv) { sup = i; uc = y > 0 ? s.l[i] : s.h[i]; iu = i; } else continue; }
        if (y > 0 ? s.l[i] < uc : s.h[i] > uc) { uc = y > 0 ? s.l[i] : s.h[i]; iu = i; }
        if (i <= iu) continue;
        let sev = NaN;
        if (tet === 'cisd') sev = cisd(s, iu, -y); else for (let q = iu - 2; q >= Math.max(sup - 36, 2); q--) if (fraktal(s, q, y) && q + 2 < i) { sev = y > 0 ? s.h[q] : s.l[q]; break; }
        if (!isFinite(sev) || !(y > 0 ? s.cl[i] > sev : s.cl[i] < sev)) continue;
        const g = s.cl[i]; if ((hedefL - g) * y < 2 * Math.abs(g - uc)) break;
        const z = yurut(s, i + 1, y, g, uc, hedefL, i + 72); if (z) { o.push({ t: T(s, i) + 300, y, ...z }); bos = z.j; }
        break;
      }
    }
  }
  return o;
};

// 13 CRT + emilim (Delta gönderisi): süpürme mumunda saldırgan akış süpürme yönünde (tuzağa düşenler) ama kapanış içeride
export function toplaAkis(s, dk) { const B = topla(s, dk), a = new Float64Array(B.n), v = new Float64Array(B.n); for (let k = 0; k < B.n; k++) { let V = 0, TB = 0; for (let i = B.i0[k]; i <= B.i1[k]; i++) { V += s.v[i]; TB += s.tb[i]; } v[k] = V; a[k] = V > 0 ? (2 * TB - V) / V : 0; } B.ak = a; B.v = v; return B; }
for (const dk of [60, 240, 1440]) for (const esik of [0, 0.05, 0.1]) for (const ck of ['karsi', '2R']) AILE['crtak_' + dk + '_' + esik + '_' + ck] = (s) => { const B = toplaAkis(s, dk), o = []; let bos = -1; for (let k = 1; k < B.n - 1; k++) { const iA = k - 1; for (const y of [1, -1]) { const sup = y < 0 ? B.h[k] > B.h[iA] && B.l[k] > B.l[iA] : B.l[k] < B.l[iA] && B.h[k] < B.h[iA]; if (!sup || !(B.c[k] < B.h[iA] && B.c[k] > B.l[iA])) continue; if (!(-y * B.ak[k] >= esik)) continue; const g = B.c[k], st = y < 0 ? B.h[k] : B.l[k], kr = y < 0 ? B.l[iA] : B.h[iA], hd = ck === '2R' ? hd2(g, st, y) : kr; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd, B.i1[k] + 3 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
// 14 Turtle soup + emilim
for (const dk of [60, 240]) for (const esik of [0.05, 0.1]) AILE['turak_' + dk + '_' + esik] = (s) => { const B = toplaAkis(s, dk), o = []; let bos = -1; for (let k = 21; k < B.n - 1; k++) { for (const y of [1, -1]) { let u = y < 0 ? -Infinity : Infinity, ui = -1; for (let q = k - 20; q < k; q++) if (y < 0 ? B.h[q] > u : B.l[q] < u) { u = y < 0 ? B.h[q] : B.l[q]; ui = q; } if (ui > k - 4) continue; if (!(y < 0 ? B.h[k] > u && B.c[k] < u : B.l[k] < u && B.c[k] > u)) continue; if (!(-y * B.ak[k] >= esik)) continue; const g = B.c[k], st = y < 0 ? B.h[k] : B.l[k]; if (B.i1[k] <= bos) continue; const z = yurut(s, B.i1[k] + 1, y, g, st, hd2(g, st, y), B.i1[k] + 10 * dk / 5); if (!z) continue; o.push({ t: B.t[k] + dk * 60, y, ...z }); bos = z.j; } } return o; };
if (process.argv[1] && process.argv[1].endsWith('ig.mjs')) {
  const V = COIN[MOD].map(oku5).filter(Boolean), btc = oku5('BTC'), eth = oku5('ETH'); console.log(MOD, V.map((s) => s.c).join(' '));
  const sonuc = {};
  for (const ad of SEC.length ? SEC : Object.keys(AILE)) { const R = []; for (const s of V) { const ek = ad.startsWith('smt') ? (s.c === 'BTC' ? eth : btc) : null; AILE[ad](s, ek).forEach((r) => { if (r.t >= T_BAS && donem(r.t)) R.push({ ...r, c: s.c }); }); } yaz(ad, R); sonuc[ad] = ozet(R); }
}
