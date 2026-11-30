// PRICE ACTION kurulumları — Followoney olaylarından. GELİŞTİRME: BTC ETH SOL XRP (5d, 15d, 1s; OKX 2024-11..2026-11).
// Giriş kapanışta, stop yapısal, aynı mumda hem stop hem hedef varsa STOP sayılır. Maliyet gidiş-dönüş 10 bp.
import { readFileSync, existsSync } from 'node:fs';
const SP = process.argv[2], E = 'C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/';
export const { Followoney } = new Function('function clamp(x,a,b){return x<a?a:x>b?b:x}\n' + readFileSync(E + 'fy-cekirdek.js', 'utf8') + '\nreturn { Followoney };')();
export const MAL = 0.001;
export function m5(c) { const f = SP + '/m5/' + c + '.bin'; if (!existsSync(f)) return null; const b = readFileSync(f), a = new Float64Array(b.buffer, b.byteOffset, b.length / 8), l = []; for (let i = 0; i < a.length; i += 6) l.push({ t: a[i], o: a[i + 1], h: a[i + 2], l: a[i + 3], c: a[i + 4], v: a[i + 5] }); return l; }
export function topla(l, sn) { if (sn === 300) return l; const o = []; let k = null; for (const b of l) { const t = b.t - b.t % sn; if (!k || k.t !== t) { k = { t, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; o.push(k); } else { k.h = Math.max(k.h, b.h); k.l = Math.min(k.l, b.l); k.c = b.c; k.v += b.v; } } o.pop(); return o; }
/** seri hazırla: Followoney'i bir kez koştur, olayları ve mum başına durumu sakla */
export function hazirla(ad, l, sn, kat = 4) {
  const n = l.length, o = { ad, l, n, sn, sig: [], atr: new Float64Array(n), icA: new Float64Array(n), icU: new Float64Array(n), anA: new Float64Array(n), anU: new Float64Array(n), d: new Int8Array(n), yap: new Int8Array(n), icy: new Int8Array(n), hd: new Int8Array(n), hy: new Int8Array(n) };
  const f = new Followoney({}), h = new Followoney({}); let hb = null;
  const geri = []; // S1 bekleyenleri
  const sup = { 1: null, '-1': null }; const supB = []; // süpürme sonrası iç CHoCH bekleyenler
  let zonDok = { 1: -999, '-1': -999 }, derin = { 1: 0, '-1': 0 };
  for (let i = 0; i < n; i++) {
    const b = l[i];
    // üst dilim (yalnız kapanmış): bu mum yeni üst mumu başlatıyorsa önceki kapanmıştır
    const ht = b.t - b.t % (sn * kat); if (!hb || hb.t !== ht) { if (hb) h.ekle(hb); hb = { t: ht, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v }; } else { hb.h = Math.max(hb.h, b.h); hb.l = Math.min(hb.l, b.l); hb.c = b.c; hb.v += b.v; }
    const onceL = f.likit.map((w) => [w.yon, w.f, w.ana, w.adet]);
    f.ekle(b); const at = f.atr, c = b.c; o.atr[i] = at; o.d[i] = f.durum; o.yap[i] = f.ana.yapi; o.icy[i] = f.ic.yapi; o.hd[i] = h.durum; o.hy[i] = h.ana.yapi;
    o.icA[i] = f.ic.alt ? f.ic.alt.f : NaN; o.icU[i] = f.ic.ust ? f.ic.ust.f : NaN; o.anA[i] = f.ana.alt ? f.ana.alt.f : NaN; o.anU[i] = f.ana.ust ? f.ana.ust.f : NaN;
    if (i < 400 || !(at > 0)) continue;
    const A = f.aralik, yer = A ? (c - A.alt) / (A.ust - A.alt) : 0.5;
    // son ana bacak: geri çekilme derinliği (0 = uçta, 1 = bacağın başında)
    const sevTepe = f.ana.yon > 0 ? f.ana.tepe : f.ana.ust ? f.ana.ust.p : NaN, sevDip = f.ana.yon < 0 ? f.ana.dip : f.ana.alt ? f.ana.alt.p : NaN, bac = sevTepe - sevDip;
    const dr = (y) => bac > 0 ? (y > 0 ? (sevTepe - c) / bac : (c - sevDip) / bac) : 0.5;
    const ver = (tip, y, stop, ek) => { const risk = (c - stop) * y; if (!(risk > 0)) return; o.sig.push({ i, tip, y, c, stop, atr: at, rA: risk / at, yer: y > 0 ? yer : 1 - yer, dr: dr(y), d: f.durum * y, yap: f.ana.yapi * y, ic: f.ic.yapi * y, hd: h.durum * y, hy: h.ana.yapi * y, zon: i - zonDok[y] <= 12 ? 1 : 0, rv: f.V[i] / (f.hacOrt(i) || 1), gov: (c - b.o) * y / at, sw: sup[y] ? i - sup[y].i : 9999, swA: sup[y] && sup[y].ana ? 1 : 0, swE: sup[y] ? sup[y].adet : 0, swU: sup[y] ? sup[y].u : NaN, swT: sup[y] ? ((y > 0 ? f.ic.alt && f.ic.alt.f : f.ic.ust && f.ic.ust.f) === sup[y].u ? 1 : 0) : 0, saat: new Date(b.t * 1000).getUTCHours(), kap: y > 0 ? (c - b.l) / (b.h - b.l || 1) : (b.h - c) / (b.h - b.l || 1), ...ek }); };
    for (const [y, fl, ana, adet] of onceL) if (y > 0 ? b.h > fl && c < fl : b.l < fl && c > fl) { const yy = -y; sup[yy] = { i, u: y > 0 ? b.h : b.l, ana, adet, fl }; }
    // dokunuşlar
    for (const w of f.bolgeler) { if (w.yon > 0 ? b.l <= w.cu && c >= w.ca : b.h >= w.ca && c <= w.cu) if (w.dogum < i) zonDok[w.yon] = i; }
    const ol = []; for (let q = f.olaylar.length - 1; q >= 0 && f.olaylar[q].i === i; q--) ol.push(f.olaylar[q]);
    for (const e of ol) {
      if (e.tip === 'itki') ver('itki', e.yon, e.yon > 0 ? Math.min(o.icA[i], c - at) : Math.max(o.icU[i], c + at));
      if (e.tip === 'tuzak') { const y = -e.yon; let u = y > 0 ? Infinity : -Infinity; for (let q = Math.max(0, i - 7); q <= i; q++) u = y > 0 ? Math.min(u, l[q].l) : Math.max(u, l[q].h); ver('tuzak', y, u - y * 0.1 * at); }
      if (e.tip === 'supurme') { const y = -e.yon, u = y > 0 ? b.l : b.h; ver('supurme', y, u - y * 0.1 * at, { adet: e.adet }); supB.push({ y, u, i }); }
      if (e.tip === 'bos' || e.tip === 'choch') { ver('kirilim_' + e.tip, e.yon, e.yon > 0 ? Math.min(o.icA[i], c - at) : Math.max(o.icU[i], c + at)); const s = e.yon > 0 ? f.ana.alt : f.ana.ust; geri.push({ y: e.yon, sev: e.sev, i, k: s && s.kok, dok: 0, u: NaN, tip: e.tip, uzak: 0 }); }
      if (e.tip === 'ic' && !e.choch) ver('icbos', e.yon, (e.yon > 0 ? o.icA[i] : o.icU[i]) - e.yon * 0.1 * at);
      if (e.tip === 'ic' && e.choch) { const y = e.yon; ver('icdonus', y, (y > 0 ? o.icA[i] : o.icU[i]) - y * 0.1 * at); for (let q = supB.length - 1; q >= 0; q--) if (supB[q].y === y && i - supB[q].i <= 24) { ver('sup_choch', y, supB[q].u - y * 0.1 * at); supB.splice(q, 1); break; } }
    }
    for (let q = supB.length - 1; q >= 0; q--) if (i - supB[q].i > 24 || (c - supB[q].u) * supB[q].y < 0) supB.splice(q, 1);
    // S1: kırılan seviyenin geri testi ve OB geri testi
    for (let q = geri.length - 1; q >= 0; q--) {
      const g = geri[q]; if (i === g.i) continue; g.uzak = Math.max(g.uzak, (c - g.sev) * g.y / at);
      if (i - g.i > 150 || (g.k && (g.y > 0 ? c < g.k.a : c > g.k.u))) { geri.splice(q, 1); continue; }
      const pb = l[i - 1], onay = (c - b.o) * g.y > 0 && (g.y > 0 ? c > pb.h : c < pb.l);
      if (!g.dok && g.uzak > 1 && (g.y > 0 ? b.l <= g.sev + 0.25 * at : b.h >= g.sev - 0.25 * at)) { g.dok = 1; g.u = g.y > 0 ? b.l : b.h; }
      if (g.dok === 1) { g.u = g.y > 0 ? Math.min(g.u, b.l) : Math.max(g.u, b.h); if (onay && (c - g.sev) * g.y > 0) { ver('geritest', g.y, g.u - g.y * 0.1 * at, { kt: g.tip }); g.dok = 2; } }
      if (g.k && !g.ob && (g.y > 0 ? b.l <= g.k.u : b.h >= g.k.a)) { g.ob = 1; g.uo = g.y > 0 ? b.l : b.h; }
      if (g.ob === 1) { g.uo = g.y > 0 ? Math.min(g.uo, b.l) : Math.max(g.uo, b.h); if (onay) { ver('obtest', g.y, g.uo - g.y * 0.1 * at, { kt: g.tip }); g.ob = 2; geri.splice(q, 1); } }
    }
  }
  return o;
}
/** çıkışlar: net R ve bp. tek pozisyon (aynı kurulumda üst üste binmez) */
export const CIKIS = {};
for (const k of [1, 1.5, 2, 3]) CIKIS[k + 'R'] = (o, s) => { const r = Math.abs(s.c - s.stop), h = s.c + s.y * k * r; for (let j = s.i + 1; j < o.n && j < s.i + 600; j++) { const b = o.l[j]; if (s.y > 0 ? b.l <= s.stop : b.h >= s.stop) return [j, s.y > 0 ? Math.min(b.o, s.stop) : Math.max(b.o, s.stop)]; if (s.y > 0 ? b.h >= h : b.l <= h) return [j, h]; } const j = Math.min(o.n - 1, s.i + 600); return [j, o.l[j].c]; };
// yarısı 1R'de, stop girişe; kalanı iç yapı stopuyla (kapanış)
CIKIS['½1R+iz'] = (o, s) => { const r = Math.abs(s.c - s.stop), h = s.c + s.y * r; let st = s.stop, yari = false, top = 0; for (let j = s.i + 1; j < o.n; j++) { const b = o.l[j]; if (s.y > 0 ? b.l <= st : b.h >= st) { const p = s.y > 0 ? Math.min(b.o, st) : Math.max(b.o, st); return [j, yari ? (top + p) / 2 : p]; } if (!yari && (s.y > 0 ? b.h >= h : b.l <= h)) { yari = true; top = h; st = s.c; } const iz = s.y > 0 ? o.icA[j] : o.icU[j]; if (yari && iz > 0) st = s.y > 0 ? Math.max(st, iz) : Math.min(st, iz); } return [o.n - 1, o.l[o.n - 1].c]; };
CIKIS['iç iz'] = (o, s) => { let st = s.stop; for (let j = s.i + 1; j < o.n; j++) { const b = o.l[j]; if (s.y > 0 ? b.l <= st : b.h >= st) return [j, s.y > 0 ? Math.min(b.o, st) : Math.max(b.o, st)]; const iz = s.y > 0 ? o.icA[j] : o.icU[j]; if (iz > 0 && (b.c - iz) * s.y > 0) st = s.y > 0 ? Math.max(st, iz) : Math.min(st, iz); } return [o.n - 1, o.l[o.n - 1].c]; };
CIKIS['ana iz'] = (o, s) => { let st = s.stop; for (let j = s.i + 1; j < o.n; j++) { const b = o.l[j]; if (s.y > 0 ? b.l <= st : b.h >= st) return [j, s.y > 0 ? Math.min(b.o, st) : Math.max(b.o, st)]; const iz = s.y > 0 ? o.anA[j] : o.anU[j]; if (iz > 0 && (b.c - iz) * s.y > 0) st = s.y > 0 ? Math.max(st, iz) : Math.min(st, iz); } return [o.n - 1, o.l[o.n - 1].c]; };
export function kos(veri, suz, cik) {
  const R = []; for (const o of veri) { let bos = -1; for (const s of o.sig) { if (s.i <= bos || !suz(s, o)) continue; const [j, p] = CIKIS[cik](o, s), g = (p / s.c - 1) * s.y, r = Math.abs(s.c - s.stop) / s.c; R.push({ R: (g - MAL) / r, ham: g / r, bp: (g - MAL) * 1e4, o, t: o.l[s.i].t, y: s.y, sure: j - s.i, r }); bos = j; } }
  return R;
}
const ort = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export function ozet(R, veri) { const x = R.map((r) => r.R), m = ort(x), sd = Math.sqrt(ort(x.map((v) => (v - m) ** 2))); let bar = 0; veri.forEach((o) => { bar += o.n; }); return { n: R.length, kaz: 100 * x.filter((v) => v > 0).length / (x.length || 1), ham: ort(R.map((r) => r.ham)), R: m, t: m / sd * Math.sqrt(x.length), bp: ort(R.map((r) => r.bp)), r: 1e4 * ort(R.map((r) => r.r)), coin: veri.filter((o) => { const a = R.filter((q) => q.o === o); return a.length && ort(a.map((q) => q.R)) > 0; }).length + '/' + veri.length, sik: 1000 * R.length / bar, y: [ort(R.filter((q) => q.t < 1763942400).map((q) => q.R)), ort(R.filter((q) => q.t >= 1763942400).map((q) => q.R))] }; }
export const yaz = (ad, z) => console.log(`  ${ad.padEnd(34)} ${String(z.n).padStart(6)} · ${z.sik.toFixed(1).padStart(4)}/1000 | kazanan %${z.kaz.toFixed(0)} | ham ${z.ham.toFixed(3).padStart(6)}R net ${z.R.toFixed(3).padStart(6)}R t=${z.t.toFixed(1).padStart(5)} ${z.bp.toFixed(1).padStart(6)} bp | risk ${z.r.toFixed(0).padStart(3)} bp | ${z.coin} | yıl1 ${z.y[0].toFixed(2)} yıl2 ${z.y[1].toFixed(2)}`);
export const DEV = ['BTC', 'ETH', 'SOL', 'XRP'], YENI = ['SUI', 'ARB', 'OP', 'DOT', 'BCH', 'UNI', 'APT', 'FIL'];
export const yukle = (coins, sn) => coins.map((c) => { const l = m5(c); return l ? hazirla(c, topla(l, sn), sn) : null; }).filter(Boolean);
export const TIP = ['itki', 'kirilim_bos', 'kirilim_choch', 'geritest', 'obtest', 'icdonus', 'sup_choch', 'supurme', 'tuzak'];
if (process.argv[1].endsWith('pa_sina.mjs')) for (const sn of [300, 900, 3600]) {
  const veri = yukle(DEV, sn); console.log('== ' + sn / 60 + ' dk'); for (const tip of TIP) for (const ck of ['1R', '2R', '½1R+iz', 'ana iz']) yaz(tip + ' · ' + ck, ozet(kos(veri, (s) => s.tip === tip && s.rA < 5, ck), veri));
}
