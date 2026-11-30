// KESİN SINAV — H1 (4H OTE) ve H2 (4H FVG devam). Ön kayıt: docs/ON_KAYIT_FVG.md (EK, EK 2).
// Veri: data/history/arsiv/um_1h/<S>.csv (Binance vadeli 1 saatlik) → UTC'ye hizalı 4H mumlar.
// Dönem A = 2020-01..2023-10 (hiç bakılmadı — KARAR burada). Dönem B = 2023-11..2026-10 (bilgi; H1 burada geliştirildi).
// Ölçüt (A): birleşik ortalama R > 0, t > 2, en az 5/9 sembolde artı.
// Kullanım: node --max-old-space-size=4096 replay/sinav_4h.mjs
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { istat } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SMC, OTE } = await import('./eski/smc.mjs');
const DOKUZ = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
const A0 = Date.UTC(2020, 0, 1) / 1000, AB = Date.UTC(2023, 10, 1) / 1000, B1 = Date.UTC(2026, 10, 1) / 1000;
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');

function bar4h(S) {
  const yol = join(KOK, 'data', 'history', 'arsiv', 'um_1h', S + '.csv');
  if (!existsSync(yol)) return null;
  const g = new Map();
  for (const l of readFileSync(yol, 'utf8').split('\n').slice(1)) {
    if (!l) continue; const [t, o, h, lo, c] = l.split(',').map(Number); const k = t - (t % 14400);
    let x = g.get(k); if (!x) { x = { t: k, o, h, l: lo, c, n: 0, ilk: t }; g.set(k, x); }
    if (t < x.ilk) { x.ilk = t; x.o = o; }
    x.h = Math.max(x.h, h); x.l = Math.min(x.l, lo); if (t >= x.son || x.son === undefined) { x.son = t; x.c = c; } x.n++;
  }
  return [...g.values()].filter((x) => x.n === 4).sort((a, b) => a.t - b.t);
}
function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }

function h1(b) {
  const s = new SMC(), so = s.opts({ smcSwingUzunluk: 50 }), ote = new OTE({ yapi: 'ic', hedef: 'tepe' });
  b.forEach((x, i) => { const y = { t: x.t, o: x.o, h: x.h, l: x.l, c: x.c, tf: 14400 }; ote.oncesi(y, i); s.step(y, so); ote.sonrasi(y, i, s); });
  return ote.trades.map((x) => ({ t: x.t, R: x.Rnet }));
}
function h2(b) {
  const A = atrDizi(b), out = []; let mesgul = -1;
  for (let i = 30; i < b.length; i++) {
    if (i <= mesgul) continue;
    let yon = 0, ust, alt;
    if (b[i].l > b[i - 2].h) { yon = 1; alt = b[i - 2].h; ust = b[i].l; } else if (b[i].h < b[i - 2].l) { yon = -1; ust = b[i - 2].l; alt = b[i].h; }
    if (!yon || (ust - alt) / A[i] < 0.5) continue;
    const c = b[i].c, ce = (ust + alt) / 2, risk = Math.abs(c - ce); if (risk / c * 1e4 < 20) continue;
    const S = ce, T = c + yon * risk; let j = i + 1, cikis = null, bp = 6;
    for (; j < b.length; j++) {
      const x = b[j];
      if (yon > 0 ? x.l <= S : x.h >= S) { cikis = yon > 0 ? Math.min(S, x.o) : Math.max(S, x.o); bp = 6; break; }
      if (yon > 0 ? x.h >= T : x.l <= T) { cikis = T; bp = 2; break; }
      if (j - i >= 200) { cikis = x.c; bp = 6; break; }
    }
    if (cikis === null) break;
    out.push({ t: b[i].t, R: ((cikis - c) * yon - ((6 + bp) / 1e4) * c) / risk }); mesgul = j;
  }
  return out;
}

const sonuc = {};
for (const [ad, fn] of [['H1 4H OTE', h1], ['H2 4H FVG devam', h2]]) {
  console.log(`\n=== ${ad} ===`);
  const tum = {};
  for (const S of DOKUZ) { const b = bar4h(S); if (!b || b.length < 200) { console.log(`  ${S} veri yok`); continue; } tum[S] = fn(b); }
  sonuc[ad] = {};
  for (const [dad, bas, son] of [['A 2020-01..2023-10 (KARAR)', A0, AB], ['B 2023-11..2026-10 (bilgi)', AB, B1]]) {
    const satir = Object.entries(tum).map(([S, tr]) => [S, istat(tr.filter((x) => x.t >= bas && x.t < son))]);
    const hep = istat(Object.values(tum).flatMap((tr) => tr.filter((x) => x.t >= bas && x.t < son)));
    const arti = satir.filter(([, s]) => s.n && s.ort > 0).length;
    console.log(`  ${dad}: birleşik n ${hep.n} ortR ${f(hep.ort)} t ${f(hep.t, 2)} isabet ${(100 * hep.isabet).toFixed(0)}% | artı sembol ${arti}/${satir.length}`);
    console.log('    ' + satir.map(([S, s]) => `${S.replace('USDT', '')} ${f(s.ort, 2)}(${s.n})`).join('  '));
    sonuc[ad][dad] = { n: hep.n, ort: hep.ort, t: hep.t, arti, sembol: satir.length };
    if (bas === A0) console.log(`  KARAR: ${hep.ort > 0 && hep.t > 2 && arti >= 5 ? 'TUTTU' : 'tutmadı'}`);
  }
}
writeFileSync(join(KOK, 'data', 'results', 'sinav-4h-latest.json'), JSON.stringify(sonuc, null, 1));
