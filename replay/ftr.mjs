// FTR (Fail To Return) GERİ DÖNÜŞÜ — kullanıcının gözlemi: CHoCH'u yaptıran dalgada bir FTR mumu kalıyor, fiyat sonra mıknatıs gibi
// bu muma geri çekilip trend yönünde gidiyor. ÖN KAYIT (2026-11-23, sonuç görülmeden yazıldı; ayrı md yok).
// Yapı: LIE motoru ana (k2, güçlü CHoCH — ekran görüntüsündeki "güçlü dip · CHoCH"), LIE iç (k1, son), klasik fraktal 3/3.
// Dalga = CHoCH'un korunan kökü (yükselişte en dip) → CHoCH kapanış mumu. FTR adayı bu dalgada, kırılan seviyenin altında (yükseliş):
//   T1 son ters mum: CHoCH mumundan önceki son düşüş mumu (kapanış < açılış) — kırılımın "order block"u.
//   T2 kalkış tabanı: CHoCH'tan önceki son 10 mumun (dalga içinde) en düşük dipli mumu — son itkinin başladığı taban.
//   T3 dönülmeyen taban (katı FTR): dalgadaki SON mum ki ondan sonra CHoCH'a kadar hiçbir mum onun gövdesine geri inmedi.
//   KIYAS: dalganın tam ortasındaki mum (rastgele bir dalga mumu) — aynı kurallarla.
// İşlem: CHoCH kapanışından sonra 96 mum içinde fiyat FTR mumunun tepesine (yükseliş) inerse limit AL; stop FTR dibi − 0,1 ATR;
//   hedef 1R, 2R ve "yeni tepe" (CHoCH'tan sonraki en yüksek tepe); aynı mumda stop + hedef → stop (ihtiyatlı); en fazla 96 mum.
//   Maliyet: limit giriş 2 bp, hedef 2 bp, stop / süre çıkışı 6 bp. Düşüş aynası.
// Rastgele yürüyüş kıyası: 1R'ye stoptan önce varma %50, 2R %33.
// KARAR (geliştirme 9 coin 2023-11..2026-10; 5m, 15m, 30m ayrı): FTR tanımı "sağlıklı" = 2R isabeti %33'ün en az 5 puan üstünde
//   VE KIYAS mumundan yüksek VE ücret sonrası ort. R > 0 — geliştirmenin İKİ yarısında da (2023-11..2025-04, 2025-05..2026-10).
//   Bilgi: 1H / 4H geliştirme + sınav (9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10, vadeli 1 saatlikten).
// EK ÖN KAYIT (2026-11-23, 30 dk sınav verisi indirildikten sonra, ona BAKILMADAN): geliştirmede ölçütü geçen TEK birleşim
//   "T3 dönülmeyen taban + LIE iç (k1 son), 30m" hiç kullanılmamış veride bir kez sınanır: 9 coin 2020-01..2023-10 + yeni 10 coin
//   2020-01..2026-10 (Binance vadeli 30 dk arşivi). TUTAR = 2R isabeti ≥ %38,3 VE KIYAS mumundan yüksek VE ücret sonrası ort. R > 0.
//   Diğer tanımlar / yapılar yalnız bilgi için yazılır, karar yalnız bu birleşimle.
// Kullanım: node --max-old-space-size=6144 replay/ftr.mjs   ·   sınav: node replay/ftr.mjs sinav30
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar } from './veri3.mjs';
import { DOKUZ, dizin } from './bar_trend.mjs';
import { atrDizi } from './kirilim_filtre.mjs';
import { umBar } from './fraktal.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Yapi } = motoruYukle();

/** CHoCH olayları: {i, yon, seviye, koi} — koi dalganın kökü (yükselişte en dip mum) */
function lieChoch(b, o) {
  const y = new Yapi(o), out = [];
  for (let i = 0; i < b.length; i++) { y.step(b[i]); const k = y.sonKirilim; if (k && k.i === i && k.tag === 'CHoCH' && y.korunan) out.push({ i, yon: k.yon, seviye: k.p, koi: y.korunan.i }); }
  return out;
}
function fraktalChoch(b, n = 3) {
  const out = []; let ph = null, pl = null, trend = 0;
  for (let i = 0; i < b.length; i++) {
    const p = i - n;
    if (p >= n) { let ust = true, alt = true; for (let k = p - n; k <= p + n; k++) { if (k === p) continue; if (b[k].h >= b[p].h) ust = false; if (b[k].l <= b[p].l) alt = false; } if (ust) ph = { p: b[p].h, i: p, kirildi: false }; if (alt) pl = { p: b[p].l, i: p, kirildi: false }; }
    for (const [sv, yon] of [[ph, 1], [pl, -1]]) {
      if (!sv || sv.kirildi || (yon > 0 ? b[i].c <= sv.p : b[i].c >= sv.p)) continue;
      sv.kirildi = true; const choch = trend === -yon; trend = yon;
      let koi = sv.i; for (let k = sv.i; k <= i; k++) if (yon > 0 ? b[k].l < b[koi].l : b[k].h > b[koi].h) koi = k;
      if (choch) out.push({ i, yon, seviye: sv.p, koi });
    }
  }
  return out;
}

/** FTR mumu indeksi (yoksa -1) */
function ftrBul(b, ev, tanim) {
  const { i, yon: y, seviye, koi } = ev;
  if (tanim === 'K') return Math.round((koi + i) / 2) < i ? Math.round((koi + i) / 2) : -1;
  if (tanim === 'T1') { for (let k = i - 1; k >= koi; k--) if (y > 0 ? b[k].c < b[k].o : b[k].c > b[k].o) return k; return -1; }
  if (tanim === 'T2') { let en = -1; for (let k = Math.max(koi, i - 10); k < i; k++) if (en < 0 || (y > 0 ? b[k].l < b[en].l : b[k].h > b[en].h)) en = k; return en; }
  // T3: dalgadaki son mum ki sonrasında CHoCH'a kadar fiyat gövdesine geri girmedi
  let uc = y > 0 ? Infinity : -Infinity; // k+1..i arasındaki en düşük dip (yükseliş)
  for (let k = i - 1; k >= koi; k--) {
    uc = y > 0 ? Math.min(uc, b[k + 1].l) : Math.max(uc, b[k + 1].h);
    const gov = y > 0 ? Math.max(b[k].o, b[k].c) : Math.min(b[k].o, b[k].c);
    if ((y > 0 ? b[k].h < seviye : b[k].l > seviye) && (y > 0 ? uc > gov : uc < gov)) return k;
  }
  return -1;
}

const TANIM = { T1: 'T1 son ters mum', T2: 'T2 kalkış tabanı', T3: 'T3 dönülmeyen taban', K: 'KIYAS dalga ortası mum' };
const yeni = () => ({ choch: 0, bulundu: 0, dokundu: 0, derin: [], riskAtr: [], r1: [], r2: [], yt: [], isabet1: 0, isabet2: 0, isabetYt: 0, brut2: [] });

function islem(b, A, ev, k, T) {
  const { i, yon: y } = ev, N = b.length; T.bulundu++;
  const ust = y > 0 ? b[k].h : b[k].l, alt = y > 0 ? b[k].l : b[k].h, stop = alt - y * 0.1 * A[i];
  if (y > 0 ? ust >= b[i].c : ust <= b[i].c) return; // FTR fiyatın zaten ötesinde → geri çekilme yok
  let uc = y > 0 ? b[i].h : b[i].l; for (let q = ev.koi; q <= i; q++) uc = y > 0 ? Math.max(uc, b[q].h) : Math.min(uc, b[q].l);
  T.derin.push((y * (uc - ust)) / Math.max(1e-12, y * (uc - b[ev.koi][y > 0 ? 'l' : 'h'])));
  for (let j = i + 1; j < Math.min(N, i + 97); j++) {
    const x = b[j];
    if (y > 0 ? x.h > uc : x.l < uc) uc = y > 0 ? x.h : x.l; // dokunmadan önceki en uç (yeni tepe hedefi)
    if (!(y > 0 ? x.l <= ust : x.h >= ust)) continue;
    T.dokundu++;
    const gir = y > 0 ? Math.min(x.o, ust) : Math.max(x.o, ust), risk = y * (gir - stop); if (!(risk > 0)) return;
    T.riskAtr.push(risk / A[i]);
    const sonuc = (hedef) => { // R (ücret sonrası), hedefe vardı mı
      for (let q = j; q < Math.min(N, j + 97); q++) {
        const z = b[q];
        if (y > 0 ? z.l <= stop : z.h >= stop) { const cik = q === j ? stop : y > 0 ? Math.min(stop, z.o) : Math.max(stop, z.o); return [(y * (cik - gir) - 8e-4 * gir) / risk, false, y * (cik - gir) / risk]; }
        if (q > j && (y > 0 ? z.h >= hedef : z.l <= hedef)) return [(y * (hedef - gir) - 4e-4 * gir) / risk, true, y * (hedef - gir) / risk];
        if (q - j >= 96) return [(y * (z.c - gir) - 8e-4 * gir) / risk, false, y * (z.c - gir) / risk];
      }
      return null;
    };
    const s1 = sonuc(gir + y * risk), s2 = sonuc(gir + 2 * y * risk), sy = sonuc(uc);
    if (s1) { T.r1.push(s1[0]); if (s1[1]) T.isabet1++; }
    if (s2) { T.r2.push(s2[0]); T.brut2.push(s2[2]); if (s2[1]) T.isabet2++; }
    if (sy) { T.yt.push(sy[0]); if (sy[1]) T.isabetYt++; }
    return;
  }
}
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const medyan = (a) => { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); return s[Math.floor(s.length / 2)]; };
function ozet(T) { return { choch: T.choch, bulundu: T.bulundu / Math.max(1, T.choch), dokundu: T.dokundu / Math.max(1, T.bulundu), derin: medyan(T.derin), riskAtr: medyan(T.riskAtr), n: T.r2.length, isabet1: T.isabet1 / Math.max(1, T.r1.length), isabet2: T.isabet2 / Math.max(1, T.r2.length), isabetYt: T.isabetYt / Math.max(1, T.yt.length), r1: ort(T.r1), r2: ort(T.r2), yt: ort(T.yt), brut2: ort(T.brut2) }; }

const YAPI = [['LIE ana (k2 güçlü)', (b) => lieChoch(b, { k: 2, choch: 'guclu' })], ['LIE iç (k1 son)', (b) => lieChoch(b, { k: 1, choch: 'son' })], ['Fraktal 3/3', (b) => fraktalChoch(b)]];
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

function um30(S) {
  const yol = join(KOK, 'data', 'history', 'arsiv', 'um_30m', S + '.csv'); if (!existsSync(yol)) return null;
  return readFileSync(yol, 'utf8').split('\n').slice(1).filter(Boolean).map((l) => { const [t, o, h, lo, c, q] = l.split(',').map(Number); return { t, o, h, l: lo, c, q }; });
}

if (process.argv[1] && process.argv[1].endsWith('ftr.mjs') && process.argv[2] === 'sinav30') {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const kap = {}, al = (grup, yapi, t) => (((kap[grup] = kap[grup] || {})[yapi] = kap[grup][yapi] || {})[t] = kap[grup][yapi][t] || yeni());
  for (const [liste, son, grup] of [[DOKUZ, G0, 'eski 9 coin 2020-01..2023-10'], [YENI10, G1, 'yeni 10 coin 2020-01..2026-10']]) for (const S of liste) {
    const b = um30(S); if (!b) { console.error(S, 'yok'); continue; } const A = atrDizi(b);
    for (const [yad, fn] of YAPI) for (const ev of fn(b)) {
      if (ev.i + 1 >= b.length || ev.i - ev.koi < 2 || b[ev.i].t < A0 || b[ev.i].t >= son) continue;
      for (const g of [grup, 'TOPLAM']) for (const t in TANIM) { const T = al(g, yad, t); T.choch++; const k = ftrBul(b, ev, t); if (k >= 0) islem(b, A, ev, k, T); }
    }
    console.error(S, 'bitti');
  }
  const sonuc = {};
  for (const grup of ['TOPLAM', 'eski 9 coin 2020-01..2023-10', 'yeni 10 coin 2020-01..2026-10']) {
    console.log(`\n################ SINAV 30m — ${grup} ################`);
    for (const [yad] of YAPI) {
      console.log(`\n=== ${yad} ===`);
      console.log('tanım                    | CHoCH | FTR var | dönüş | derinlik | işlem | 1R isabet | 2R isabet (rastgele %33) | yeni tepe | ort R: 1R / 2R / yeni tepe | 2R ücretsiz');
      for (const t in TANIM) {
        const s = ozet(al(grup, yad, t)); ((sonuc[grup] = sonuc[grup] || {})[`${yad} ${t}`] = s);
        console.log(`${TANIM[t].padEnd(24)} | ${String(s.choch).padStart(5)} | ${(100 * s.bulundu).toFixed(0).padStart(3)}%    | ${(100 * s.dokundu).toFixed(0).padStart(3)}%  | ${(100 * s.derin).toFixed(0).padStart(3)}%     | ${String(s.n).padStart(5)} | ${(100 * s.isabet1).toFixed(0).padStart(3)}%      | ${(100 * s.isabet2).toFixed(1).padStart(5)}%                   | ${(100 * s.isabetYt).toFixed(0).padStart(3)}%     | ${s.r1.toFixed(2)} / ${s.r2.toFixed(2)} / ${s.yt.toFixed(2)}        | ${s.brut2.toFixed(2)}`);
      }
    }
  }
  const h = sonuc.TOPLAM['LIE iç (k1 son) T3'], kk = sonuc.TOPLAM['LIE iç (k1 son) K'];
  const tut = h.isabet2 >= 0.383 && h.isabet2 > kk.isabet2 && h.r2 > 0;
  console.log(`\nKARAR (T3 + LIE iç, 30m, toplam sınav): 2R isabet %${(100 * h.isabet2).toFixed(1)} (eşik %38,3; kıyas %${(100 * kk.isabet2).toFixed(1)}), ort R ${h.r2.toFixed(2)}, ${h.n} işlem → ${tut ? 'TUTTU' : 'TUTMADI'}`);
  writeFileSync(join(KOK, 'data', 'results', 'ftr-sinav30.json'), JSON.stringify(sonuc, null, 1));
} else if (process.argv[1] && process.argv[1].endsWith('ftr.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, GY = Date.UTC(2025, 4, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const DEV = [5, 15, 30, 60, 240], SIN = [60, 240];
  const kap = {}; const al = (grup, yapi, dk, t) => ((((kap[grup] = kap[grup] || {})[yapi] = kap[grup][yapi] || {})[dk] = kap[grup][yapi][dk] || {})[t] = kap[grup][yapi][dk][t] || yeni());
  const isle = (b, dk, grupFn) => {
    const A = atrDizi(b);
    for (const [yad, fn] of YAPI) for (const ev of fn(b)) {
      if (ev.i + 1 >= b.length || ev.i - ev.koi < 2) continue; const grup = grupFn(b[ev.i].t); if (!grup) continue;
      for (const t in TANIM) { const T = al(grup, yad, dk, t); T.choch++; const k = ftrBul(b, ev, t); if (k >= 0) islem(b, A, ev, k, T); }
    }
  };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of DEV) isle(mumlar(D, dk), dk, (t) => (t < GY ? 'gelistirme 1. yarı' : 'gelistirme 2. yarı')); console.error(S, 'geliştirme bitti'); }
  for (const [liste, son] of [[DOKUZ, G0], [YENI10, G1]]) for (const S of liste) for (const dk of SIN) { const b = umBar(S, dk); if (b && b.length > 500) isle(b, dk, (t) => (t >= A0 && t < son ? 'sinav' : null)); }
  console.error('sınav bitti');
  const sonuc = {};
  for (const grup of ['gelistirme 1. yarı', 'gelistirme 2. yarı', 'sinav']) {
    console.log(`\n################ ${grup.toUpperCase()} ################`);
    for (const [yad] of YAPI) {
      console.log(`\n=== ${yad} ===`);
      console.log('dilim | tanım                    | CHoCH | FTR var | dönüş (mıknatıs) | derinlik | risk ATR | işlem | 1R isabet | 2R isabet (rastgele %33) | yeni tepe | ort R: 1R / 2R / yeni tepe | 2R ücretsiz');
      for (const dk of grup === 'sinav' ? SIN : DEV) for (const t in TANIM) {
        const s = ozet(al(grup, yad, dk, t)); ((sonuc[grup] = sonuc[grup] || {})[`${yad} ${tfAd(dk)} ${t}`] = s);
        console.log(`${tfAd(dk).padEnd(5)} | ${TANIM[t].padEnd(24)} | ${String(s.choch).padStart(5)} | ${(100 * s.bulundu).toFixed(0).padStart(3)}%    | ${(100 * s.dokundu).toFixed(0).padStart(3)}%             | ${(100 * s.derin).toFixed(0).padStart(3)}%     | ${s.riskAtr.toFixed(2)}     | ${String(s.n).padStart(5)} | ${(100 * s.isabet1).toFixed(0).padStart(3)}%      | ${(100 * s.isabet2).toFixed(0).padStart(3)}%                     | ${(100 * s.isabetYt).toFixed(0).padStart(3)}%     | ${s.r1.toFixed(2)} / ${s.r2.toFixed(2)} / ${s.yt.toFixed(2)}        | ${s.brut2.toFixed(2)}`);
      }
    }
  }
  writeFileSync(join(KOK, 'data', 'results', 'ftr-latest.json'), JSON.stringify(sonuc, null, 1));
}
