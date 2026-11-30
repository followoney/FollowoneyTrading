// TREND PUANI — kullanıcının A/B/C puan mantığı (ön kayıt: docs/ON_KAYIT_PUAN.md). Puanlar §20 atlasından, sabit.
// Kesin sınav: hiç kullanılmamış 10 coin (LTC, DOT, TRX, ATOM, ETC, BCH, NEAR, FIL, UNI, XLM), 4H ve 1D (1H bilgi).
// Kullanım: node --max-old-space-size=4096 replay/trend_puani.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { incele, arsivBar, DOKUZ } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
export const YENI10 = ['LTCUSDT', 'DOTUSDT', 'TRXUSDT', 'ATOMUSDT', 'ETCUSDT', 'BCHUSDT', 'NEARUSDT', 'FILUSDT', 'UNIUSDT', 'XLMUSDT'];

/** Dönüş: { st (+1/−1/0), puan (o mumun puanı), S (son 4 mum toplamı), uyari } */
export function trendPuani(b, { esik = 3, pencere = 4, erMin = 0, erN = 14 } = {}) {
  const n = b.length, st = new Int8Array(n), puan = new Float64Array(n), S = new Float64Array(n), uy = new Uint8Array(n);
  // Kaufman verimlilik oranı: |net hareket| / yol uzunluğu (yatayda düşük). erMin > 0 ise ER < erMin iken dönüşe izin yok.
  const ER = new Float64Array(n).fill(1);
  if (erMin > 0) for (let i = erN; i < n; i++) { let yol = 0; for (let k = i - erN + 1; k <= i; k++) yol += Math.abs(b[k].c - b[k - 1].c); ER[i] = yol > 0 ? Math.abs(b[i].c - b[i - erN].c) / yol : 0; }
  let s = 0, uyariOnce = false, son = [];
  for (let i = 2; i < n; i++) {
    const x = b[i], p = b[i - 1], a = b[i - 2];
    if (s === 0) { if (x.c > p.h) s = 1; else if (x.c < p.l) s = -1; st[i] = s; continue; }
    let pt = 0;
    const uyari = s > 0 ? x.c < p.l : x.c > p.h; // bu mum bir sonraki mum için uyarı mı
    if (uyariOnce) { // üç mum: a = A, p = B (uyarı mumu), x = C
      if (s > 0) { if (x.c < p.l) pt = -2; else if (x.c < p.c) pt = -1; else if (x.c <= p.h) pt = 0; else { pt = 1; if (x.h > a.h) pt += 1; } }
      else { if (x.c > p.h) pt = -2; else if (x.c > p.c) pt = -1; else if (x.c >= p.l) pt = 0; else { pt = 1; if (x.l < a.l) pt += 1; } }
    } else { // iki mum
      const R = p.h - p.l;
      if (s > 0) { if (x.c > p.h) pt = 1; else if (uyari) pt = -1; else if (R > 0) { const d = (p.h - x.c) / R; pt = d < 0.382 ? 0.5 : d < 0.705 ? 0 : -0.5; } }
      else { if (x.c < p.l) pt = 1; else if (uyari) pt = -1; else if (R > 0) { const d = (x.c - p.l) / R; pt = d < 0.382 ? 0.5 : d < 0.705 ? 0 : -0.5; } }
    }
    son.push(pt); if (son.length > pencere) son.shift();
    const top = son.reduce((q, v) => q + v, 0);
    uyariOnce = uyari;
    puan[i] = pt; S[i] = top; uy[i] = uyari ? 1 : 0;
    if (top <= -esik && ER[i] >= erMin) { s = -s; son = []; uyariOnce = false; S[i] = 0; }
    st[i] = s;
  }
  return { st, puan, S, uyari: uy };
}
function momentum(b, L) { const st = new Int8Array(b.length); for (let i = L; i < b.length; i++) st[i] = b[i].c > b[i - L].c ? 1 : -1; return st; }

if (process.argv[1] && process.argv[1].endsWith('trend_puani.mjs')) {
  const T0 = Date.UTC(2020, 0, 1) / 1000, TB = Date.UTC(2023, 10, 1) / 1000, T1 = Date.UTC(2026, 10, 1) / 1000;
  const TUREV = [['Trend Puanı eşik 2', (b) => trendPuani(b, { esik: 2 }).st], ['Trend Puanı eşik 3', (b) => trendPuani(b, { esik: 3 }).st], ['Trend Puanı eşik 4', (b) => trendPuani(b, { esik: 4 }).st],
    ['Kıyas: 4 haftalık momentum', (b, dk) => momentum(b, dk >= 1440 ? 28 : 168)]];
  const DON = [['TÜM 2020-01..2026-10', T0, T1], ['2020-01..2023-10', T0, TB], ['2023-11..2026-10', TB, T1]];
  const sonuc = {};
  for (const [grup, liste] of [['YENİ 10 COIN (KESİN SINAV)', YENI10], ['BİLGİ: eski 9 coin (puanlar bunlardan çıkarıldı)', DOKUZ]]) {
    console.log(`\n################ ${grup} ################`);
    sonuc[grup] = {};
    for (const dk of [240, 1440, 60]) {
      const acc = {}; for (const [ad] of TUREV) { acc[ad] = {}; for (const [d, a, z] of DON) acc[ad][d] = yeniBirikim(dk, a, z); }
      let sayi = 0;
      for (const S of liste) { const b = arsivBar(S, dk); if (!b || b.length < 300) continue; sayi++; for (const [ad, fn] of TUREV) { const st = fn(b, dk); for (const [d, a, z] of DON) katla(acc[ad][d], incele(b, a, z, st)); } }
      const tf = dk >= 1440 ? '1D' : dk / 60 + 'H';
      console.log(`\n======== ${tf} (${sayi} coin) ========`);
      sonuc[grup][tf] = {};
      for (const [ad] of TUREV) {
        console.log(`--- ${ad} ---`); sonuc[grup][tf][ad] = {};
        for (const [d] of DON) {
          console.log(`  [${d}]`);
          const o = raporla(acc[ad][d], false); sonuc[grup][tf][ad][d] = o;
          if (d.startsWith('TÜM') && grup.startsWith('YENİ') && ad.startsWith('Trend') && dk !== 60) {
            const tut = o.her.sharpe > 0.5 && o.her.sharpe > o.ort20.sharpe && o.her.arti >= 6;
            console.log(`     KARAR (ön kayıtlı): ${tut ? 'TUTTU' : 'tutmadı'} · ek: long/nakit Sharpe ${o.longNakit.sharpe.toFixed(2)} vs al-tut ${o.altut.sharpe.toFixed(2)} → ${o.longNakit.sharpe > o.altut.sharpe ? 'üstün' : 'değil'}`);
          }
        }
      }
    }
  }
  writeFileSync(join(KOK, 'data', 'results', 'trend-puani-latest.json'), JSON.stringify(sonuc, null, 1));
}
