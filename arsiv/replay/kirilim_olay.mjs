// KIRILIM OLAY ÇALIŞMASI — her CHoCH / BOS sonrası ne oluyor? (kullanıcının isteği, 2026-11-22; BETİMLEYİCİ — strateji seçimi değil)
// 6 yapı tanımı × 4 zaman dilimi × 9 sembol (2023-11..2026-10). Her olay kırılım mumunun KAPANIŞINDA (geleceğe bakmadan).
//   Tanımlar: LIE ana (k2 güçlü), LIE k2 son, LIE iç (k1 son), Fraktal 3/3 (klasik pivot), LuxAlgo iç, LuxAlgo salınım.
// Ölçümler (ATR = 14 mumluk ortalama gerçek aralık):
//   A) Sürüklenme: kırılım yönünde h = 1, 3, 6, 12, 24, 48 mum sonraki getiri (ATR). Kıyas: "20 mumluk yeni tepe/dip" (basit momentum).
//      Ücret (12 bp gidiş-dönüş) ATR cinsinden yanında.
//   B) Vurkaç: kırılım kapanışında piyasa emri, stop bacak başı − 0,1 ATR, hedef 1R / 2R, en fazla 48 mum (ücret sonrası R).
//   C) Geri çekilme: bacak = korunan seviye → kırılım anındaki uç. Yeni uç ya da bacak başı kırılana kadar en derin geri çekilme;
//      %38,2 / %50 / %61,8 / %78,6'ya dokunanların yeni uç yapma oranı vs rastgele yürüyüş (1 − seviye).
//   D) Nedenler: kırılım mumu gövdesi, hacim, agresif akış (delta), üst zaman dilimi uyumu, öncesinde likidite süpürmesi,
//      CHoCH / BOS → 12 mum sürüklenme.
// Kullanım: node --max-old-space-size=4096 replay/kirilim_olay.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Yapi } = motoruYukle();
const { SMC } = await import('./eski/smc.mjs');
const BAS = Date.UTC(2023, 10, 1) / 1000, SON = Date.UTC(2026, 10, 1) / 1000;
const DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
const dizin = (S) => (S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S));
const TFS = [5, 15, 60, 240], HTF = { 5: 60, 15: 60, 60: 240, 240: 1440 }, H = [1, 3, 6, 12, 24, 48], SEV = [0.382, 0.5, 0.618, 0.786];
const TANIM = ['LIE ana (k2 güçlü)', 'LIE k2 son', 'LIE iç (k1 son)', 'Fraktal 3/3', 'LuxAlgo iç', 'LuxAlgo salınım', 'KIYAS: 20 mum yeni tepe/dip'];
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }

// olay listeleri: {i, yon, tag, koken?, koi?, uc?}
function lieOlaylar(b, o) {
  const y = new Yapi(o), out = [];
  for (let i = 0; i < b.length; i++) {
    y.step(b[i]); const k = y.sonKirilim;
    if (k && k.i === i) { const ar = y.aralik(); out.push({ i, yon: k.yon, tag: k.tag, koken: y.korunan ? y.korunan.p : null, koi: y.korunan ? y.korunan.i : null, uc: ar ? (k.yon > 0 ? ar.ust : ar.alt) : null }); }
  }
  return out;
}
function fraktalOlaylar(b, n = 3) {
  const out = []; let ph = null, pl = null, trend = 0;
  for (let i = 0; i < b.length; i++) {
    const p = i - n; // p mumu artık onaylı pivot olabilir
    if (p >= n) {
      let ust = true, alt = true;
      for (let k = p - n; k <= p + n; k++) { if (k === p) continue; if (b[k].h >= b[p].h) ust = false; if (b[k].l <= b[p].l) alt = false; }
      if (ust) ph = { p: b[p].h, i: p, kirildi: false };
      if (alt) pl = { p: b[p].l, i: p, kirildi: false };
    }
    const c = b[i].c;
    for (const [sv, yon] of [[ph, 1], [pl, -1]]) {
      if (!sv || sv.kirildi || (yon > 0 ? c <= sv.p : c >= sv.p)) continue;
      sv.kirildi = true; const tag = trend === -yon ? 'CHoCH' : 'BOS'; trend = yon;
      let koi = sv.i; for (let k = sv.i; k <= i; k++) if (yon > 0 ? b[k].l < b[koi].l : b[k].h > b[koi].h) koi = k;
      let uc = yon > 0 ? -Infinity : Infinity; for (let k = koi; k <= i; k++) uc = yon > 0 ? Math.max(uc, b[k].h) : Math.min(uc, b[k].l);
      out.push({ i, yon, tag, koken: yon > 0 ? b[koi].l : b[koi].h, koi, uc });
    }
  }
  return out;
}
function luxOlaylar(b, dk) {
  const s = new SMC(), so = s.opts({ smcSwingUzunluk: 50 }), ic = [], sal = [];
  for (let i = 0; i < b.length; i++) {
    const x = b[i]; s.step({ t: x.t, o: x.o, h: x.h, l: x.l, c: x.c, tf: dk * 60 }, so);
    for (let k = s.events.length - 1; k >= 0 && s.events[k].t === x.t; k--) { const e = s.events[k]; (e.internal ? ic : sal).push({ i, yon: e.bull ? 1 : -1, tag: e.tag }); }
  }
  return [ic, sal];
}
function momentumOlaylar(b, n = 20) {
  const out = []; let son = -99;
  for (let i = n; i < b.length; i++) {
    let hi = -Infinity, lo = Infinity; for (let k = i - n; k < i; k++) { hi = Math.max(hi, b[k].h); lo = Math.min(lo, b[k].l); }
    const yon = b[i].c > hi ? 1 : b[i].c < lo ? -1 : 0;
    if (yon && i - son > 3) { out.push({ i, yon, tag: 'MOM' }); son = i; }
  }
  return out;
}

function sonuclar(b, A, ev, ozel) {
  const N = b.length, i = ev.i, c = b[i].c, a = A[i], y = ev.yon;
  if (i + 48 >= N || !(a > 0)) return null;
  const r = { tag: ev.tag, fwd: H.map((h) => (y * (b[i + h].c - c)) / a), maliyet: (12e-4 * c) / a, ...ozel };
  if (ev.koken != null && ev.uc != null && (ev.uc - ev.koken) * y > 0 && (c - ev.koken) * y > 0) {
    // B) vurkaç
    const stop = ev.koken - y * 0.1 * a, risk = Math.abs(c - stop);
    if (risk / c * 1e4 >= 20) {
      r.vurkac = {};
      for (const kat of [1, 2]) {
        const T = c + y * kat * risk; let cikis = null, bp = 6;
        for (let j = i + 1; j < N; j++) {
          const x = b[j];
          if (y > 0 ? x.l <= stop : x.h >= stop) { cikis = y > 0 ? Math.min(stop, x.o) : Math.max(stop, x.o); bp = 6; break; }
          if (y > 0 ? x.h >= T : x.l <= T) { cikis = T; bp = 2; break; }
          if (j - i >= 48) { cikis = x.c; bp = 6; break; }
        }
        if (cikis !== null) r.vurkac[kat] = ((cikis - c) * y - ((6 + bp) / 1e4) * c) / risk;
      }
    }
    // C) geri çekilme
    const L = Math.abs(ev.uc - ev.koken); let derin = 0, sonuc = null; const dokundu = SEV.map(() => false);
    for (let j = i + 1; j < Math.min(N, i + 97); j++) {
      const x = b[j];
      if (y > 0 ? x.l <= ev.koken : x.h >= ev.koken) { sonuc = 'basarisiz'; break; }
      if (y > 0 ? x.h > ev.uc : x.l < ev.uc) { sonuc = 'devam'; break; }
      derin = Math.max(derin, (y > 0 ? ev.uc - x.l : x.h - ev.uc) / L);
      SEV.forEach((s, k) => { if (derin >= s) dokundu[k] = true; });
    }
    r.geri = { sonuc, derin, dokundu };
  }
  return r;
}

const kayit = {}; // tanim → tf → [olay sonuçları]
for (const S of DOKUZ) {
  const D = veri3({ bas: BAS, son: SON, dir: dizin(S) });
  for (const dk of TFS) {
    const b = mumlar(D, dk), A = atrDizi(b), hb = mumlar(D, HTF[dk]);
    // üst zaman dilimi trendi (yalnız kapanmış mumlar)
    const hy = new Yapi({ k: 2 }), htr = new Int8Array(b.length); let j = 0;
    for (let i = 0; i < b.length; i++) { while (j < hb.length && hb[j].t + HTF[dk] * 60 <= b[i].t + dk * 60) { hy.step(hb[j]); j++; } htr[i] = hy.trend; }
    const qOrt = new Float64Array(b.length); { let s = 0; for (let i = 0; i < b.length; i++) { s += b[i].q; if (i >= 50) s -= b[i - 50].q; qOrt[i] = s / Math.min(50, i + 1); } }
    const [luxIc, luxSal] = luxOlaylar(b, dk);
    const listeler = [lieOlaylar(b, { k: 2, choch: 'guclu' }), lieOlaylar(b, { k: 2, choch: 'son' }), lieOlaylar(b, { k: 1, choch: 'son' }), fraktalOlaylar(b), luxIc, luxSal, momentumOlaylar(b)];
    listeler.forEach((L, d) => {
      const hedef = ((kayit[TANIM[d]] = kayit[TANIM[d]] || {})[dk] = kayit[TANIM[d]][dk] || []);
      for (const ev of L) {
        const x = b[ev.i];
        let supurme = null;
        if (ev.koi != null && ev.koi >= 48) { let uc = ev.yon > 0 ? Infinity : -Infinity; for (let k = ev.koi - 48; k < ev.koi; k++) uc = ev.yon > 0 ? Math.min(uc, b[k].l) : Math.max(uc, b[k].h); supurme = ev.yon > 0 ? (ev.koken < uc ? 1 : 0) : (ev.koken > uc ? 1 : 0); }
        const r = sonuclar(b, A, ev, { govde: Math.abs(x.c - x.o) / A[ev.i], hacim: Math.log((x.q + 1) / (qOrt[ev.i] + 1)), akis: x.q > 0 ? (ev.yon * x.delta) / x.q : 0, htf: htr[ev.i] === ev.yon ? 1 : htr[ev.i] === -ev.yon ? -1 : 0, supurme });
        if (r) hedef.push(r);
      }
    });
  }
  console.log(S, 'bitti');
}

// ---------------- rapor ----------------
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a), sd = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)); return m / (sd / Math.sqrt(n)); };
const f = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const yz = (x) => (isFinite(x) ? (100 * x).toFixed(0) + '%' : '-');
const yil = (SON - BAS) / 86400 / 365;
const ozet = {};
console.log('\n================ A) SÜRÜKLENME: kırılım yönünde getiri (ATR) ================');
console.log('tanım                          TF   olay/yıl/coin |  h=1   h=3   h=6  h=12  h=24  h=48 | t(h12) | ücret (ATR)');
for (const dk of TFS) {
  for (const T of TANIM) {
    const L = kayit[T][dk]; if (!L || !L.length) continue;
    const fw = H.map((_, k) => ort(L.map((r) => r.fwd[k]))), t12 = tst(L.map((r) => r.fwd[3]));
    ((ozet[T] = ozet[T] || {})[dk] = { n: L.length, fwd: fw, t12, maliyet: ort(L.map((r) => r.maliyet)) });
    console.log(`${T.padEnd(30)} ${tfAd(dk).padEnd(4)} ${String(Math.round(L.length / 9 / yil)).padStart(6)}        | ${fw.map((x) => f(x).padStart(5)).join(' ')} | ${f(t12, 1).padStart(6)} | ${ort(L.map((r) => r.maliyet)).toFixed(2)}`);
  }
  console.log('');
}
console.log('================ B) VURKAÇ: kırılımda piyasa emri, stop bacak başı, hedef 1R / 2R (ücret sonrası R) ================');
for (const dk of TFS) for (const T of TANIM.slice(0, 4)) {
  const L = kayit[T][dk].filter((r) => r.vurkac);
  const s = [1, 2].map((k) => { const a = L.map((r) => r.vurkac[k]).filter((x) => x !== undefined); return `${k}R: n ${a.length} isabet ${yz(a.filter((x) => x > 0).length / a.length)} ortR ${f(ort(a), 3)} t ${f(tst(a), 1)}`; });
  console.log(`${T.padEnd(22)} ${tfAd(dk).padEnd(4)} ${s.join(' | ')}`);
}
console.log('\n================ C) GERİ ÇEKİLME: seviyeye dokunduktan sonra yeni uç yapma oranı (rastgele = 1 − seviye) ================');
for (const dk of TFS) for (const T of TANIM.slice(0, 4)) {
  const L = kayit[T][dk].filter((r) => r.geri && r.geri.sonuc);
  const kacti = L.filter((r) => !r.geri.dokundu[0]).length / L.length;
  const s = SEV.map((sv, k) => { const d = L.filter((r) => r.geri.dokundu[k]); const dv = d.filter((r) => r.geri.sonuc === 'devam').length / d.length; return `%${(sv * 100).toFixed(1)} dokunma ${yz(d.length / L.length)} → devam ${yz(dv)} (rastgele ${yz(1 - sv)})`; });
  console.log(`${T.padEnd(22)} ${tfAd(dk).padEnd(4)} n ${L.length} · geri çekilmeden kaçan ${yz(kacti)} | ${s.join(' | ')}`);
}
console.log('\n================ D) NEDENLER: 12 mum sonraki sürüklenme (ATR), koşullara göre — tüm LIE + fraktal tanımları birlikte ================');
for (const dk of TFS) {
  const L = TANIM.slice(0, 4).flatMap((T) => kayit[T][dk]);
  const dilim = (ad, fn) => { const v = L.map(fn); const s = [...v].filter(isFinite).sort((a, b) => a - b); const q1 = s[Math.floor(s.length / 3)], q2 = s[Math.floor((2 * s.length) / 3)]; const g = [L.filter((r, k) => v[k] <= q1), L.filter((r, k) => v[k] > q1 && v[k] <= q2), L.filter((r, k) => v[k] > q2)]; return `${ad} düşük ${f(ort(g[0].map((r) => r.fwd[3])))} orta ${f(ort(g[1].map((r) => r.fwd[3])))} yüksek ${f(ort(g[2].map((r) => r.fwd[3])))}`; };
  const grup = (ad, fn, d) => `${ad} ${d.map(([e, v]) => `${e} ${f(ort(L.filter((r) => fn(r) === v).map((r) => r.fwd[3])))}`).join(' ')}`;
  console.log(`${tfAd(dk)} (n ${L.length}) ücret ≈ ${ort(L.map((r) => r.maliyet)).toFixed(2)} ATR`);
  console.log('   ' + dilim('gövde:', (r) => r.govde) + ' | ' + dilim('hacim:', (r) => r.hacim) + ' | ' + dilim('akış:', (r) => r.akis));
  console.log('   ' + grup('üst TF:', (r) => r.htf, [['ters', -1], ['yok', 0], ['uyumlu', 1]]) + ' | ' + grup('süpürme:', (r) => r.supurme, [['yok', 0], ['var', 1]]) + ' | ' + grup('tür:', (r) => r.tag, [['CHoCH', 'CHoCH'], ['BOS', 'BOS']]));
}
writeFileSync(join(KOK, 'data', 'results', 'kirilim-olay-latest.json'), JSON.stringify(ozet, null, 1));
