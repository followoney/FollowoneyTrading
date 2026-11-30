// FRAKTAL ÇAPRAZLAMA — kullanıcının fikri: piyasa önce küçük zaman diliminde (KZD) döner, sonra büyükte (BZD) görünür;
// KZD'deki dönüşü yakalayıp BZD dönüşüne erken girmek. ÖN KAYIT (2026-11-23, sonuç görülmeden yazıldı; ayrı md yok).
// Her iki dilimde Trend Puanı (eşik 3, pencere 4). Geleceğe bakmama: KZD mumunun kapanışında yalnız KAPANMIŞ son BZD mumu bilinir.
// A) Öncülük ölçümü: BZD dönüşlerinin yüzde kaçında KZD aynı yöne ÖNCE dönmüştü, ne kadar erken, fiyat avantajı ne?
//    KZD'de BZD trendine TERS çıkan okların yüzde kaçı BZD dönüşüne büyüdü (KZD geri dönmeden BZD de döndü mü)? BZD uyarı modundayken?
//    (BZD uyarı modu: BZD'de uyarı mumu geldi, henüz ne devam mumu ne ok geldi.)
// B) İşlem kuralları (KZD mum ızgarasında, pozisyon değişimi başına 6 bp):
//    B0 yalnız BZD · B1 yalnız KZD · B2 BZD yönündeki KZD (ters iken nakit) ·
//    B3 ÇAPRAZLAMA: BZD yönü; ama BZD uyarı modundayken KZD ters döndüyse KZD yönüne erken geç ·
//    B4 ÇAPRAZLAMA ihtiyatlı: aynı durumda ters yöne geçme, nakitte bekle.
// KARAR: B3 "işe yarar" = her zaman içeride Sharpe B0'dan yüksek, aynı çiftte geliştirmede VE sınavda; sınavdaki 3 çiftin en az 2'sinde.
// Çiftler (BZD / KZD): geliştirme 9 coin 2023-11..2026-10: 1D/4H, 1D/1H, 4H/1H, 4H/15m, 1H/5m.
//                      sınav (vadeli 1 saatlikten kurulur) 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10: 1D/4H, 1D/1H, 4H/1H.
// Kullanım: node --max-old-space-size=6144 replay/fraktal.mjs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { atrDizi } from './kirilim_filtre.mjs';
import { trendErken } from './erken_onay.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** vadeli 1 saatlik arşivden dk'lık mumlar (tek kaynak → dilimler birebir hizalı) */
export function umBar(S, dk) {
  const yol = join(KOK, 'data', 'history', 'arsiv', 'um_1h', S + '.csv'); if (!existsSync(yol)) return null;
  const g = new Map(), adim = dk * 60;
  for (const l of readFileSync(yol, 'utf8').split('\n').slice(1)) {
    if (!l) continue; const [t, o, h, lo, c, q] = l.split(',').map(Number); const k = t - (t % adim);
    const x = g.get(k); if (!x) g.set(k, { t: k, o, h, l: lo, c, q, n: 1, ilk: t, son: t }); else { x.h = Math.max(x.h, h); x.l = Math.min(x.l, lo); x.q += q; if (t > x.son) { x.son = t; x.c = c; } if (t < x.ilk) { x.ilk = t; x.o = o; } x.n++; }
  }
  return [...g.values()].filter((x) => x.n === dk / 60).sort((a, b) => a.t - b.t);
}

/** KZD ızgarasında her mum için son KAPANMIŞ BZD mumunun indeksi */
function hizala(bL, dkL, bH, dkH) {
  const h = new Int32Array(bL.length).fill(-1); let k = -1;
  for (let j = 0; j < bL.length; j++) { const kap = bL[j].t + dkL * 60; while (k + 1 < bH.length && bH[k + 1].t + dkH * 60 <= kap) k++; h[j] = k; }
  return h;
}

export function cift(bL, dkL, bH, dkH) {
  const H = trendErken(bH, {}), HK = trendErken(bH, { kasa: true }), L = trendErken(bL, {});
  const sH = H.st, uyH = HK.poz.map((p, i) => (p === 0 && sH[i] !== 0 ? 1 : 0)), sL = L.st, hi = hizala(bL, dkL, bH, dkH);
  const n = bL.length, P = { B0: new Int8Array(n), B1: new Int8Array(n), B2: new Int8Array(n), B3: new Int8Array(n), B4: new Int8Array(n) };
  for (let j = 0; j < n; j++) {
    const k = hi[j]; const h = k >= 0 ? sH[k] : 0, u = k >= 0 ? uyH[k] : 0, l = sL[j];
    P.B0[j] = h; P.B1[j] = l; P.B2[j] = l === h ? l : 0;
    const ters = h !== 0 && l === -h && u;
    P.B3[j] = ters ? l : h; P.B4[j] = ters ? 0 : h;
  }
  return { sH, uyH, sL, hi, P };
}

const yeniA = () => ({ bzdDon: 0, kzdOnce: 0, erken: [], avantaj: [], tersOk: 0, buyuyen: 0, tersUy: 0, buyuyenUy: 0, bzdMum: 0, b3Erken: [] });
function oncul(bL, dkL, bH, dkH, R, A, bas, son) {
  const { sH, uyH, sL, hi, P } = R, n = bL.length, AH = atrDizi(bH);
  const ilkL = new Int32Array(bH.length).fill(-1); for (let j = 0; j < n; j++) if (hi[j] >= 0 && ilkL[hi[j]] < 0) ilkL[hi[j]] = j; // BZD k'nin kapandığı an = ilkL[k]
  for (let k = 1; k < bH.length; k++) {
    if (bH[k].t < bas || bH[k].t >= son) continue; A.bzdMum++;
    if (!(sH[k] !== sH[k - 1] && sH[k - 1] !== 0)) continue;
    const y = sH[k], j = ilkL[k]; if (j < 1) continue; A.bzdDon++;
    const ortak = (dizi) => { if (dizi[j - 1] !== y) return null; let j0 = j - 1; while (j0 > 0 && dizi[j0 - 1] === y) j0--; return j0; }; // j-1: BZD kapanışından hemen önceki KZD
    const j0 = ortak(sL);
    if (j0 !== null && hi[j0] < k) { // KZD BZD okundan önce dönmüştü
      A.kzdOnce++; A.erken.push(((bH[k].t + dkH * 60) - (bL[j0].t + dkL * 60)) / (dkH * 60));
      A.avantaj.push((y * (bL[j].c - bL[j0].c)) / AH[k]);
    }
    const j3 = ortak(P.B3); if (j3 !== null && hi[j3] < k) A.b3Erken.push(((bH[k].t + dkH * 60) - (bL[j3].t + dkL * 60)) / (dkH * 60)); else A.b3Erken.push(0);
  }
  // KZD'de BZD trendine ters oklar: KZD geri dönmeden BZD de o yöne döndü mü?
  for (let j = 1; j < n; j++) {
    if (bL[j].t < bas || bL[j].t >= son || !(sL[j] !== sL[j - 1] && sL[j - 1] !== 0)) continue;
    const k = hi[j]; if (k < 0 || sH[k] === 0 || sL[j] !== -sH[k]) continue;
    const y = sL[j]; let buyudu = false;
    for (let q = j + 1; q < n && sL[q] === y; q++) if (hi[q] >= 0 && sH[hi[q]] === y) { buyudu = true; break; }
    A.tersOk++; if (buyudu) A.buyuyen++;
    if (uyH[k]) { A.tersUy++; if (buyudu) A.buyuyenUy++; }
  }
}
const medyan = (a) => { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); return s[Math.floor(s.length / 2)]; };
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');
const KURAL = { B0: 'B0 yalnız BZD', B1: 'B1 yalnız KZD', B2: 'B2 BZD yönündeki KZD', B3: 'B3 ÇAPRAZLAMA (erken geç)', B4: 'B4 çaprazlama ihtiyatlı (nakit)' };

if (process.argv[1] && process.argv[1].endsWith('fraktal.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const DEV = [[1440, 240], [1440, 60], [240, 60], [240, 15], [60, 5]], SIN = [[1440, 240], [1440, 60], [240, 60]];
  const yap = (C, bas, son) => { const o = {}; for (const [H, L] of C) { const ad = `${tfAd(H)}/${tfAd(L)}`; o[ad] = { A: yeniA(), acc: {} }; for (const k in KURAL) o[ad].acc[k] = yeniBirikim(L, bas, son); } return o; };
  const dev = yap(DEV, G0, G1), sin = yap(SIN, A0, G1);
  const isle = (O, bH, dkH, bL, dkL, bas, son) => { const ad = `${tfAd(dkH)}/${tfAd(dkL)}`, R = cift(bL, dkL, bH, dkH); oncul(bL, dkL, bH, dkH, R, O[ad].A, bas, son); for (const k in KURAL) katla(O[ad].acc[k], incele(bL, bas, son, R.P[k])); };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); const M = {}; for (const dk of [5, 15, 60, 240, 1440]) M[dk] = mumlar(D, dk); for (const [H, L] of DEV) isle(dev, M[H], H, M[L], L, G0, G1); console.error(S, 'geliştirme bitti'); }
  for (const [liste, son] of [[DOKUZ, G0], [YENI10, G1]]) for (const S of liste) { const M = {}; for (const dk of [60, 240, 1440]) M[dk] = umBar(S, dk); if (!M[60] || M[60].length < 2000) continue; for (const [H, L] of SIN) isle(sin, M[H], H, M[L], L, A0, son); }
  console.error('sınav bitti');
  const sonuc = { gelistirme: {}, sinav: {} };
  const yaz = (baslik, O, kap) => {
    console.log(`\n######## ${baslik} ########`);
    for (const ad in O) {
      const A = O[ad].A, kz = ad.split('/')[1];
      const r = (kap[ad] = { kzdOnce: A.kzdOnce / A.bzdDon, erken: medyan(A.erken), avantaj: medyan(A.avantaj), tersOk200: (200 * A.tersOk) / A.bzdMum, buyuyen: A.buyuyen / A.tersOk, tersUy200: (200 * A.tersUy) / A.bzdMum, buyuyenUy: A.buyuyenUy / Math.max(1, A.tersUy), b3Erken: medyan(A.b3Erken), b3ErkenPay: A.b3Erken.filter((x) => x > 0).length / Math.max(1, A.b3Erken.length), kural: {} });
      console.log(`\n=== BZD ${ad.split('/')[0]} / KZD ${kz} ===`);
      console.log(`A) BZD dönüşlerinin %${(100 * r.kzdOnce).toFixed(0)}'inde KZD aynı yöne önce dönmüştü: medyan ${r.erken.toFixed(2)} BZD mumu erken, fiyat avantajı medyan ${r.avantaj.toFixed(2)} BZD-ATR.`);
      console.log(`   KZD'de BZD trendine ters ok: 200 BZD mumunda ${r.tersOk200.toFixed(0)}; bunların %${(100 * r.buyuyen).toFixed(1)}'i BZD dönüşüne büyüdü. BZD uyarı modundayken: ${r.tersUy200.toFixed(0)} ok, %${(100 * r.buyuyenUy).toFixed(1)}'i büyüdü.`);
      console.log(`   B3 çaprazlama BZD dönüşlerinin %${(100 * r.b3ErkenPay).toFixed(0)}'inde erken geçti (medyan erkenlik tüm dönüşlerde ${r.b3Erken.toFixed(2)} BZD mumu).`);
      for (const k in KURAL) {
        const log = console.log; console.log = () => {}; const p = raporla(O[ad].acc[k], false); console.log = log;
        r.kural[k] = { sharpe: p.her.sharpe, yillik: p.her.yillik, dd: p.her.dd, arti: p.her.arti };
        console.log(`   ${KURAL[k].padEnd(32)} Sharpe ${p.her.sharpe.toFixed(2).padStart(6)} · yıllık ${(100 * p.her.yillik).toFixed(0).padStart(5)}% · en büyük düşüş %${(100 * p.her.dd).toFixed(0)} · artı coin ${p.her.arti}`);
      }
    }
  };
  yaz('GELİŞTİRME 9 coin 2023-11..2026-10', dev, sonuc.gelistirme);
  yaz('SINAV 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10 (vadeli 1 saatlikten)', sin, sonuc.sinav);
  writeFileSync(join(KOK, 'data', 'results', 'fraktal-latest.json'), JSON.stringify(sonuc, null, 1));
}
