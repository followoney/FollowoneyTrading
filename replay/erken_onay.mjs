// TREND PUANI (3, 4) — DAHA ERKEN VE SAĞLIKLI SİNYAL. ÖN KAYIT (2026-11-23, türev sonuçları görülmeden yazıldı; ayrı md yok).
// Teşhis (yalnız geliştirme dönemi, 1H ve 4H, 9 coin): gerçek tepeden oka medyan 5 mum (ort ~8) = tepeden ilk UYARIYA medyan 2
// (ort 2) + uyarıdan oka medyan 3 (ort ~6). Ok anında pencerede artı puan tamponu az (ort 0,16; dönüşlerin %25'inde).
// → Gecikmenin çoğu uyarıdan SONRA, onay beklerken oluşuyor. Türevler bu bölümü hedefler (puanlar ve diğer kurallar aynı):
//  H1 tamponsuz uyarı: uyarı mumu gelince penceredeki eski ARTI puanlar sıfırlanır (eksiler kalır).
//  H2 uyarı seviyesi hafızası: uyarı mumundan sonraki 3 mumda, kapanış uyarı mumunun dibinin altına inerse puan en az −2
//     (yalnız hemen sonraki mum değil). Kapanış uyarı mumunun tepesinin üstüne çıkarsa hafıza silinir.
//  H3 ikinci uyarı = dönüş: ilk uyarıdan sonraki 3 mum içinde ikinci bir uyarı mumu gelirse (arada kapanış ilk uyarı mumunun
//     tepesini aşmadıysa) puan toplamı beklenmeden dönülür.
//  H4 uyarıda kasaya çık: oklar AYNI (3, 4); pozisyon uyarı mumunda kapatılır (nakit), trend yönünde devam mumu (yükselişte
//     kapanış > önceki tepe) gelirse yeniden girilir, ok gelirse ters yöne girilir.
// Kıyas eğrisi ("ayar eğrisi"): eşik 1,5 / 2 / 2,5 / 3 / 3,5 / 4 (pencere 4). Bir türev ancak bu eğrinin ÜSTÜNDEYSE gerçek iyileşmedir:
// aynı sahte oranında, eğriden okunan (doğrusal ara değer) kaçırılan paydan en az 2 puan daha az kaçırmalı.
// KARAR: H1–H3 "gerçek iyileşme" = geliştirmede 1H VE 4H'de eğrinin üstünde + sınavda (1H, 4H) da üstünde.
//        H4 "işe yarar" = her zaman içeride Sharpe (6 bp/değişim) 3,4'ten yüksek: geliştirmede 4H ve 1D, sınavda 4H ve 1D.
// Veri: geliştirme 9 coin 2023-11..2026-10 (30m, 1H, 4H, 1D); sınav 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10.
// Kullanım: node --max-old-space-size=4096 replay/erken_onay.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';
import { arsivBarQ, atrDizi } from './kirilim_filtre.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Trend Puanı + erken türevler. Dönüş: { st (trend), poz (pozisyon; H4'te uyarıda 0) } */
export function trendErken(b, { esik = 3, pencere = 4, tampon = false, hafiza = false, ikinci = false, kasa = false } = {}) {
  const n = b.length, st = new Int8Array(n), poz = new Int8Array(n);
  let s = 0, uyariOnce = false, son = [], haf = null, ilk = null, bekle = false;
  for (let i = 2; i < n; i++) {
    const x = b[i], p = b[i - 1], a = b[i - 2];
    if (s === 0) { if (x.c > p.h) s = 1; else if (x.c < p.l) s = -1; st[i] = poz[i] = s; continue; }
    let pt = 0;
    const uyari = s > 0 ? x.c < p.l : x.c > p.h;
    if (uyariOnce) {
      if (s > 0) { if (x.c < p.l) pt = -2; else if (x.c < p.c) pt = -1; else if (x.c <= p.h) pt = 0; else { pt = 1; if (x.h > a.h) pt += 1; } }
      else { if (x.c > p.h) pt = -2; else if (x.c > p.c) pt = -1; else if (x.c >= p.l) pt = 0; else { pt = 1; if (x.l < a.l) pt += 1; } }
    } else {
      const R = p.h - p.l;
      if (s > 0) { if (x.c > p.h) pt = 1; else if (uyari) pt = -1; else if (R > 0) { const d = (p.h - x.c) / R; pt = d < 0.382 ? 0.5 : d < 0.705 ? 0 : -0.5; } }
      else { if (x.c < p.l) pt = 1; else if (uyari) pt = -1; else if (R > 0) { const d = (x.c - p.l) / R; pt = d < 0.382 ? 0.5 : d < 0.705 ? 0 : -0.5; } }
    }
    // H2: uyarı seviyesi hafızası (önceki uyarı mumlarından)
    if (hafiza && haf) {
      if (s > 0 ? x.c > haf.iptal : x.c < haf.iptal) haf = null;
      else if (s > 0 ? x.c < haf.sev : x.c > haf.sev) pt = Math.min(pt, -2);
    }
    // H1: uyarı gelince eski artı puanlar sıfırlanır
    if (tampon && uyari) son = son.map((v) => Math.min(v, 0));
    son.push(pt); if (son.length > pencere) son.shift();
    const top = son.reduce((q, v) => q + v, 0);
    // H3: ikinci uyarı
    let ikinciDon = false;
    if (ikinci) {
      if (ilk && (s > 0 ? x.c > ilk.iptal : x.c < ilk.iptal)) ilk = null;
      if (uyari) { if (ilk && i - ilk.i <= 3) ikinciDon = true; else ilk = { i, iptal: s > 0 ? x.h : x.l }; }
      else if (ilk && i - ilk.i > 3) ilk = null;
    }
    if (hafiza) { if (uyari) haf = { sev: s > 0 ? x.l : x.h, iptal: s > 0 ? x.h : x.l, kalan: 3 }; else if (haf && --haf.kalan <= 0) haf = null; }
    uyariOnce = uyari;
    if (top <= -esik || ikinciDon) { s = -s; son = []; uyariOnce = false; haf = null; ilk = null; bekle = false; }
    else if (kasa) { if (uyari) bekle = true; else if (bekle && (s > 0 ? x.c > p.h : x.c < p.l)) bekle = false; }
    st[i] = s; poz[i] = kasa && bekle ? 0 : s;
  }
  return { st, poz };
}

function zigzag(b, A, kat = 3) {
  const out = []; let yon = 0, uc = 0;
  for (let i = 1; i < b.length; i++) {
    if (yon >= 0) { if (b[i].h >= b[uc].h) { if (yon === 0) yon = 1; uc = i; } else if (b[uc].h - b[i].l >= kat * A[uc]) { out.push({ i: uc, yon: -1 }); yon = -1; uc = i; } }
    else { if (b[i].l <= b[uc].l) uc = i; else if (b[i].h - b[uc].l >= kat * A[uc]) { out.push({ i: uc, yon: 1 }); yon = 1; uc = i; } }
  }
  return out;
}
const yeniOlcu = () => ({ gecikme: [], kayip: [], kacti: 0, bacak: 0, donus: 0, sahte: 0, mum: 0, isl: [] });
function olc(b, st, poz, Z, O, bas, son) {
  const n = b.length, d = [];
  for (let i = 1; i < n; i++) if (b[i].t >= bas && b[i].t < son && st[i] !== st[i - 1] && st[i - 1] !== 0) d.push(i);
  let m = 0; for (let i = 0; i < n; i++) if (b[i].t >= bas && b[i].t < son) m++;
  O.donus += d.length; O.mum += m;
  for (let k = 0; k + 1 < d.length; k++) if (d[k + 1] - d[k] <= 8) O.sahte++;
  for (let k = 0; k + 1 < Z.length; k++) {
    const t = Z[k].i, e = Z[k + 1].i, y = Z[k].yon;
    if (e - t < 6 || b[t].t < bas || b[t].t >= son) continue;
    O.bacak++; let j = t; while (j < e && st[j] !== y) j++;
    if (j >= e) { O.kacti++; continue; }
    O.gecikme.push(j - t);
    let f = j; while (f > 0 && !(st[f] !== st[f - 1] && st[f - 1] !== 0)) f--; if (!(f > 0 && st[f] === y)) f = j;
    const P = y < 0 ? b[t].h : b[t].l, E = y < 0 ? b[e].l : b[e].h, boy = Math.abs(E - P);
    if (boy > 0) O.kayip.push((y < 0 ? P - b[f].c : b[f].c - P) / boy);
  }
  // pozisyon parçaları: giriş = pozisyonun açıldığı mumun kapanışı, çıkış = değiştiği mumun kapanışı; 6 + 6 bp
  let g = -1;
  for (let i = 1; i < n; i++) {
    if (poz[i] === poz[i - 1]) continue;
    if (g >= 0 && poz[g] !== 0 && b[g].t >= bas && b[g].t < son) O.isl.push(poz[g] * (b[i].c / b[g].c - 1) - 12e-4);
    g = i;
  }
}
const medyan = (a) => { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); return s[Math.floor(s.length / 2)]; };
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
function ozet(O, acc) {
  const log = console.log; console.log = () => {}; const p = raporla(acc, false); console.log = log;
  return { sinyal200: (200 * O.donus) / O.mum, gecikme: medyan(O.gecikme), gecOrt: ort(O.gecikme), kayip: medyan(O.kayip), kacan: O.kacti / Math.max(1, O.bacak), sahte: O.sahte / Math.max(1, O.donus), isl: O.isl.length, kazanan: O.isl.filter((x) => x > 0).length / Math.max(1, O.isl.length), islOrt: ort(O.isl), her: p.her.sharpe, ln: p.longNakit.sharpe, dd: p.her.dd, altut: p.altut.sharpe };
}

export const TUREV = [
  ['eşik 1,5', { esik: 1.5 }], ['eşik 2', { esik: 2 }], ['eşik 2,5', { esik: 2.5 }], ['eşik 3 (şimdiki)', { esik: 3 }], ['eşik 3,5', { esik: 3.5 }], ['eşik 4', { esik: 4 }],
  ['H1 tamponsuz uyarı', { tampon: true }], ['H2 uyarı seviyesi hafızası', { hafiza: true }], ['H3 ikinci uyarı = dönüş', { ikinci: true }], ['H4 uyarıda kasaya çık', { kasa: true }],
];
const yz = (x, d = 0) => (isFinite(x) ? (100 * x).toFixed(d) + '%' : '-');
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

if (process.argv[1] && process.argv[1].endsWith('erken_onay.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const DEV = [30, 60, 240, 1440], SIN = [60, 240, 1440];
  const yap = (TF, bas, son) => { const o = {}; for (const dk of TF) { o[dk] = {}; for (const [ad] of TUREV) o[dk][ad] = { acc: yeniBirikim(dk, bas, son), O: yeniOlcu() }; } return o; };
  const dev = yap(DEV, G0, G1), sin = yap(SIN, A0, G1);
  const isle = (H, b, dk, bas, son) => { const Z = zigzag(b, atrDizi(b)); for (const [ad, opt] of TUREV) { const { st, poz } = trendErken(b, opt); katla(H[dk][ad].acc, incele(b, bas, son, poz)); olc(b, st, poz, Z, H[dk][ad].O, bas, son); } };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of DEV) isle(dev, mumlar(D, dk), dk, G0, G1); console.error(S, 'geliştirme bitti'); }
  for (const S of DOKUZ) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G0); }
  for (const S of YENI10) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G1); }
  console.error('sınav bitti');
  const sonuc = { gelistirme: {}, sinav: {} };
  const yaz = (baslik, H, TF, kap) => {
    console.log(`\n######## ${baslik} ########`);
    for (const dk of TF) {
      console.log(`\n=== ${tfAd(dk)} ===`);
      console.log('türev                        | 200 mumda ok | gecikme med/ort | kaçırılan pay | kaçan | sahte | pozisyon: kârlı / ort. net | Sharpe her / long-nakit (al-tut)');
      kap[tfAd(dk)] = {};
      for (const [ad] of TUREV) {
        const s = (kap[tfAd(dk)][ad] = ozet(H[dk][ad].O, H[dk][ad].acc));
        console.log(`${ad.padEnd(29)}| ${s.sinyal200.toFixed(1).padStart(6)}       | ${String(s.gecikme).padStart(3)} / ${s.gecOrt.toFixed(1).padStart(4)}      | ${yz(s.kayip).padStart(5)}         | ${yz(s.kacan).padStart(4)}  | ${yz(s.sahte).padStart(4)}  | ${yz(s.kazanan).padStart(4)} / ${(s.islOrt >= 0 ? '+' : '') + (100 * s.islOrt).toFixed(3)}%        | ${s.her.toFixed(2)} / ${s.ln.toFixed(2)} (${s.altut.toFixed(2)})`);
      }
    }
  };
  yaz('GELİŞTİRME 9 coin 2023-11..2026-10', dev, DEV, sonuc.gelistirme);
  yaz('SINAV 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10', sin, SIN, sonuc.sinav);
  writeFileSync(join(KOK, 'data', 'results', 'erken-onay-latest.json'), JSON.stringify(sonuc, null, 1));
}
