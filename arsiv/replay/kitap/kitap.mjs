// BTC ETH SOL: kitaplardan soyutlanan özellikler + K4 olayları. Kapanmış mum, geleceğe bakmaz.
import { readFileSync, existsSync } from 'node:fs';
const SP = process.argv[2];
import { Followoney, hazirla, topla, CIKIS } from './pa_sina.mjs';
import { ekle } from './pa_ust.mjs';
export const UC = ['BTC', 'ETH', 'SOL'];
const oku1 = (d, c) => { const f = SP + '/' + d + '/' + c + '.bin'; if (!existsSync(f)) return []; const b = readFileSync(f), a = new Float64Array(b.buffer, b.byteOffset, b.length / 8), l = []; for (let i = 0; i < a.length; i += 6) l.push({ t: a[i], o: a[i + 1], h: a[i + 2], l: a[i + 3], c: a[i + 4], v: a[i + 5] }); return l; };
export const seri = (c, dizin = ['m5e', 'm5']) => dizin.flatMap((d) => oku1(d, c)).sort((a, b) => a.t - b.t);
/** Livermore piyasa anahtarı (altı sütun): eşik D = k × ATR100%, onay D/2. durum: 1 yükseliş, -1 düşüş trendi, 0.5/-0.5 doğal ralli / tepki, ±0.25 ikincil */
export class Livermore {
  constructor(k = 5) { this.k = k; this.s = 0; this.a = NaN; this.n = 0; this.pc = NaN; this.uT = this.dT = this.nR = this.nT = NaN; this.x = NaN; this.pUp = this.pDn = NaN; this.tehlike = 0; this.ral = NaN; this.tep = NaN; }
  ekle(b) {
    const c = Math.log(b.c), tr = this.n ? (Math.max(b.h, this.pc) - Math.min(b.l, this.pc)) / b.c : (b.h - b.l) / b.c; this.a = this.n ? this.a + (tr - this.a) / Math.min(this.n + 1, 100) : tr; this.pc = b.c; this.n++;
    const D = this.k * this.a, H = D / 2;
    if (this.n === 1) { this.s = 1; this.uT = this.dT = c; this.x = c; return this.s; }
    const s = this.s;
    if (s === 1) { if (c > this.x) { this.x = c; this.uT = c; } else if (c < this.x - D) { this.pUp = this.x; this.s = c < this.dT - H ? -1 : -0.5; this.x = c; this.tep = c; } }
    else if (s === -1) { if (c < this.x) { this.x = c; this.dT = c; } else if (c > this.x + D) { this.pDn = this.x; this.s = c > this.uT + H ? 1 : 0.5; this.x = c; this.ral = c; } }
    else if (s === -0.5) { // doğal tepki (yükselişten)
      if (c < this.x) { this.x = c; this.tep = c; if (c < this.pUp - D && this.oncTep !== undefined && c < this.oncTep - H) { this.s = -1; this.dT = c; } else if (c < this.dT) { this.s = -1; this.dT = c; } }
      else if (c > this.x + D) { this.oncTep = this.x; if (c > this.uT + 0) { this.s = 1; this.uT = c; this.x = c; } else { this.s = 0.5; this.x = c; this.ral = c; } }
    } else if (s === 0.5) { // doğal ralli
      if (c > this.x) { this.x = c; this.ral = c; if (this.oncRal !== undefined && c > this.oncRal + H) { this.s = 1; this.uT = c; } else if (c > this.uT) { this.s = 1; this.uT = c; } }
      else if (c < this.x - D) { this.oncRal = this.x; if (c < this.dT) { this.s = -1; this.dT = c; this.x = c; } else { this.s = -0.5; this.x = c; this.tep = c; } }
    }
    return this.s;
  }
}
/** günlük (UTC) hacim profili: 70% değer alanı, 5 dk mum hacmi mum aralığına eşit yayılır */
export function profil(m, bolme = 60) {
  let hi = -Infinity, lo = Infinity, V = 0; for (const b of m) { hi = Math.max(hi, b.h); lo = Math.min(lo, b.l); V += b.v; } if (!(hi > lo)) return null;
  const st = (hi - lo) / bolme, w = new Float64Array(bolme); for (const b of m) { const a = Math.max(0, Math.floor((b.l - lo) / st)), z = Math.min(bolme - 1, Math.floor((b.h - lo) / st)); for (let q = a; q <= z; q++) w[q] += b.v / (z - a + 1); }
  let p = 0; for (let q = 1; q < bolme; q++) if (w[q] > w[p]) p = q; let a = p, z = p, t = w[p]; while (t < 0.7 * V && (a > 0 || z < bolme - 1)) { const u = z < bolme - 1 ? w[z + 1] + (z < bolme - 2 ? w[z + 2] : 0) : -1, d = a > 0 ? w[a - 1] + (a > 1 ? w[a - 2] : 0) : -1; if (u >= d) { z = Math.min(bolme - 1, z + 2); t += u; } else { a = Math.max(0, a - 2); t += d; } }
  return { poc: lo + (p + 0.5) * st, vah: lo + (z + 1) * st, val: lo + a * st, hi, lo, V, kapanis: m[m.length - 1].c, acilis: m[0].o };
}
const G = 86400;
/** 5 dk seriden gün bilgisi: dünkü profil, bugünkü başlangıç dengesi (ilk 1 saat), günlük trend, oynaklık */
export function gunler(l5) {
  const g = new Map(); for (const b of l5) { const d = Math.floor(b.t / G); if (!g.has(d)) g.set(d, []); g.get(d).push(b); }
  const k = [...g.keys()].sort((a, b) => a - b), o = new Map(), C = [], RV = []; let prev = null;
  k.forEach((d, i) => { const m = g.get(d); let rv = 0; for (let q = 1; q < m.length; q++) rv += Math.log(m[q].c / m[q - 1].c) ** 2; const ib = m.filter((b) => b.t - d * G < 3600), us = m.filter((b) => b.t - d * G >= 48600 && b.t - d * G < 52200); const L = (n) => C.length >= n ? Math.log(C[C.length - 1] / C[C.length - n]) : NaN, mean = (n) => RV.length >= n ? RV.slice(-n).reduce((a, b) => a + b, 0) / n : NaN, don = C.length >= 20 ? (C[C.length - 1] - Math.min(...C.slice(-20))) / (Math.max(...C.slice(-20)) - Math.min(...C.slice(-20)) || 1) : NaN;
    o.set(d, { dun: prev, ibU: ib.length ? Math.max(...ib.map((b) => b.h)) : NaN, ibA: ib.length ? Math.min(...ib.map((b) => b.l)) : NaN, mom28: L(28), mom7: L(8), don20: don, rv1: RV[RV.length - 1], rv5: mean(5), rv22: mean(22) }); prev = profil(m); C.push(m[m.length - 1].c); RV.push(rv); });
  return o;
}
/** hazırlanmış seriye özellikler ekler (yalnız iç kırılım olayları) */
export function ozellikler(o, l5, btc1h, eth1h) {
  const gm = gunler(l5), lv = new Livermore(5), L = [], n = o.n; for (let i = 0; i < n; i++) L[i] = lv.ekle(o.l[i]);
  // son ana bacağın geri çekilmeleri, aralık yaşı, tuzak sayısı: Followoney'i bir kez daha koştur
  const f = new Followoney({}); const ev = new Map(); o.sig.forEach((s) => { if (s.tip === 'icdonus' || s.tip === 'icbos') ev.set(s.i, s); });
  let hv = []; const vort = new Float64Array(n); let vs = 0; for (let i = 0; i < n; i++) { vs += o.l[i].v; if (i >= 96) vs -= o.l[i - 96].v; vort[i] = vs / Math.min(i + 1, 96); }
  let tzk = { 1: [], '-1': [] };
  const gunVol = new Map();
  for (let i = 0; i < n; i++) {
    f.ekle(o.l[i]); for (let q = f.olaylar.length - 1; q >= 0 && f.olaylar[q].i === i; q--) if (f.olaylar[q].tip === 'tuzak') tzk[f.olaylar[q].yon].push(i);
    const s = ev.get(i); if (!s) continue; const b = o.l[i], y = s.y, at = o.atr[i], d = Math.floor((b.t + o.sn - 1) / G), g = gm.get(Math.floor(b.t / G)) || {}, c = b.c;
    s.lv = L[i] * y; s.sa = ((b.t + o.sn) % G) / 3600; s.gun = new Date((b.t + o.sn) * 1000).getUTCDay();
    s.mom28 = g.mom28 * y; s.mom7 = g.mom7 * y; s.don20 = y > 0 ? g.don20 : 1 - g.don20; s.rvo = g.rv5 / g.rv22; s.rv1o = g.rv1 / g.rv22;
    const P = g.dun; if (P) { const ust = y > 0 ? P.vah : P.val, al = y > 0 ? P.val : P.vah; s.va = (c - ust) * y > 0 ? 1 : (c - al) * y < 0 ? -1 : 0; s.poc = (c - P.poc) * y / at; s.dunSekil = ((P.poc - P.lo) / (P.hi - P.lo) - 0.5) * 2 * y; s.dunKap = ((P.kapanis - P.lo) / (P.hi - P.lo) - 0.5) * 2 * y; s.gapVA = (o.l[i].c - P.kapanis) * y / at; }
    s.ib = (y > 0 ? c > g.ibU : c < g.ibA) ? 1 : (y > 0 ? c < g.ibA : c > g.ibU) ? -1 : 0; s.ibSaat = (b.t + o.sn) % G >= 3600;
    const A = f.aralik; s.arYas = A ? i - A.bas : 0; s.tzk = tzk[y].filter((q) => i - q < 400).length; s.tzkT = tzk[-y].filter((q) => i - q < 100).length;
    // yuvarlak sayı: önündeki en yakın "büyük" fiyat (basamağa göre 1-2-5) kaç ATR uzakta
    const bas = 10 ** Math.floor(Math.log10(c)) / 10, yv = y > 0 ? Math.ceil(c / bas) * bas : Math.floor(c / bas) * bas; s.yuv = Math.abs(yv - c) / at; const onc = o.l[i - 1].c; s.yuvGec = Math.floor(c / bas) !== Math.floor(onc / bas) ? 1 : 0;
    // çaba / sonuç: son 3 mum hacim fazlası ve alınan yol
    const hx = (o.l[i].v + o.l[i - 1].v + o.l[i - 2].v) / (3 * vort[i]); s.hac = hx; s.yol3 = (c - o.l[i - 3].c) * y / at; s.cs = hx / Math.max(0.2, s.yol3);
    // aşırı denge (Gann): bu iç geri çekilme önceki üç geri çekilmeden büyük mü
    const U = f.ic.uclar; let gc = [], bac = []; for (let q = U.length - 1; q > 0 && gc.length < 4; q--) { const ge = U[q].tur === -y ? Math.abs(Math.log(U[q].p / U[q - 1].p)) : null; if (ge !== null) gc.push(ge); } s.ad = gc.length >= 3 ? gc[0] / Math.max(...gc.slice(1)) : NaN; s.adOrt = gc.length >= 3 ? gc[0] / (gc.slice(1).reduce((p, q) => p + q, 0) / (gc.length - 1)) : NaN;
    // göreli güç: son 24 saat kendi getirisi - BTC
    const m24 = Math.round(G / o.sn); s.r24 = i >= m24 ? Math.log(c / o.l[i - m24].c) * y : NaN; s.r4 = i >= m24 / 6 ? Math.log(c / o.l[i - Math.max(1, Math.round(m24 / 6))].c) * y / (at / c) : NaN;
    s.uz = Math.abs((c - (A ? (y > 0 ? A.ust : A.alt) : c))) / at; // aralık sınırından uzaklık
    const gnd = g.rv22; s.ucret = 10 / (1e4 * Math.abs(c - s.stop) / c);
  }
  return o;
}
/** kilit fiyat: BTC + ETH birleşik (log ortalama) Livermore durumu, 1 saatlik */
export function kilit(b5, e5, sn = 3600) { const B = topla(b5, sn), E = new Map(topla(e5, sn).map((x) => [x.t, x])), o = [], lv = new Livermore(5), fy = new Followoney({}); let t0 = NaN; for (const b of B) { const e = E.get(b.t); if (!e) continue; const x = { t: b.t, o: Math.sqrt(b.o * e.o), h: Math.sqrt(b.h * e.h), l: Math.sqrt(b.l * e.l), c: Math.sqrt(b.c * e.c), v: b.v + e.v }; fy.ekle(x); o.push([b.t + sn, lv.ekle(x), fy.durum, fy.ana.yapi]); } return o; }
export function kilitEkle(o, K, ad = 'kl') { let q = -1; for (const s of o.sig) { const kap = o.l[s.i].t + o.sn; while (q + 1 < K.length && K[q + 1][0] <= kap) q++; const z = q >= 0 ? K[q] : [0, 0, 0, 0]; s[ad] = z[1] * s.y; s[ad + 'd'] = z[2] * s.y; s[ad + 'y'] = z[3] * s.y; } return o; }
export function hazir(c, sn, dizin) { const l5 = seri(c, dizin); return { o: ozellikler(ekle(hazirla(c, topla(l5, sn), sn), l5), l5), l5 }; }
export const ICK = (s) => (s.tip === 'icdonus' || s.tip === 'icbos') && s.rA < 6;
export const TERS = (s) => s.d < 0 || s.hd < 0 || s.h1 < 0 || s.h4 < 0, DV = (s) => s.h1 > 0 && (s.d > 0 || s.hd > 0 || s.h4 > 0);
export const K4 = (s) => ICK(s) && !TERS(s) && s.dr < 0.5 && DV(s);
