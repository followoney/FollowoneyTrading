// ALPHA RADAR — iz ve etiket üretimi. Bütün Alpha coinlerinin (Z: zincir üstü, V: vadeli) "dipte bekleyen" saatleri için
// taban izler (dipten_oz.mjs, aynı tanım) + radar primitifleri (radar_primitif.mjs) + etiketler. Çıktı: veri/alpha_radar/satir_<Z|V>.f32
// (satır × kolon, Float32) ve satir_<Z|V>.json (kolon adları, coinler). Öğrenilen parçalar (SPRT kayması, şablonlar, HMM) YALNIZ öğrenme
// dönemi (≤ OGR_SON) ve AYRILMAMIŞ coinlerden kestirilir, veri/alpha_radar/param.json'a yazılır.
// Kullanım: node arastirma/alpha_radar/ozellik.mjs [kacCoin]   (kacCoin: deneme için parça başına ilk n coin)
import { writeFileSync, mkdirSync, openSync, writeSync, closeSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from '../../tarama/ortak.mjs';
import { diptenSatirlar, islemE } from '../../tarama/dipten_oz.mjs';
import { alphaCoinler, coinOku, metaYap, alphaBaglam, pompaZamanlari, GUN } from '../../tarama/alpha_evren.mjs';
import * as P from '../../tarama/radar_primitif.mjs';
import { hmmEgit, kOrtalama, sablonNorm, ureteç } from './ogren.mjs';
export const CK = join(KOK, '..', 'alpha_radar');
export const OGR_SON = Date.parse('2025-12-17T00:00:00Z') / 1000, DOG_BAS = Date.parse('2026-01-01T00:00:00Z') / 1000, DOG_SON = Date.parse('2026-05-17T00:00:00Z') / 1000;
export const IKI_BAS = Date.parse('2026-06-01T00:00:00Z') / 1000, IKI_SON = Date.parse('2026-11-15T00:00:00Z') / 1000, TAZE_BAS = Date.parse('2026-11-16T00:00:00Z') / 1000;
export const TABAN = ['lv1g', 'lv3g', 'lv7g', 'ln3g', 'lsz3g', 'dar7g', 'sik', 'tabanSaat', 'yukDip', 'tepe90', 'dip30', 'r24', 'r72', 'r7g', 'r30', 'oyn', 'lyas', 'llik', 'oncekiPompa', 'sonPompaGun', 'alphaIsi', 'piyasaDip', 'btc72', 'btcTepe30', 'hacimEgim'];
export const VADELI = ['buy72', 'buy7g', 'fon', 'fon7g', 'fonMin7g'];
export const CFARW = [6, 24, 72, 168, 336];
export const YENI = [...CFARW.map((w) => 'cfarOS' + w), 'cfarCA72', 'cfarGO72', 'cfarSO72', 'cfarNOS24', 'cfarNOS72', 'kesitZ72', 'kesitSira72', 'kesitGenis', 'r72Goreli', 'kargV24', 'kargV72', 'kargN72', 'avOran', 'fiyatsiz72',
  'mtiV1_24', 'mtiV2_24', 'mtiV1_72', 'mtiV2_72', 'mtiN1_72', 'mon24_15', 'mon72_15', 'mon168_15', 'mon24_25', 'mon72_25', 'mon168_25', 'sprtLam', 'sprtGec', 'mfOrt', 'mfEnb', 'mfFark',
  'hmm0', 'hmm1', 'hmm2', 'hmm3', 'hmm4', 'hkZB24', 'hkZB72', 'hkZB168', 'hkZD24', 'hkZD72', 'hkZD168', 'hkV24', 'hkV72', 'hkV168', 'dalOran'];
export const ETIKET = ['y', 'y7', 'yk', 'dd', 'E', 'E1', 'ates', 'kat', 'dus', 'eksik'];
export const KOLON = ['coin', 't', 'c', ...ETIKET, ...TABAN, ...VADELI, ...YENI];
const TAU = [24, 72, 168];
export const T0 = 1577836800; // 't' kolonu: 2020-01-01'den bu yana SAAT (Float32'de tam sayı olarak saklanabilsin)

/** coinin parametreden bağımsız hazırlığı */
function hazirla(k, D) {
  const G = P.gunluk(D), kap = P.gunKapanis(D, G), kzV = P.kargasaZ(D, 'v'), kzN = P.kargasaZ(D, 'n'), cf = {}, cfN = {};
  for (const w of CFARW) cf[w] = P.cfarZaman(D, G, w, 'v'); for (const w of [24, 72]) cfN[w] = P.cfarZaman(D, G, w, 'n');
  return { G, kap, kzV, kzN, cf, cfN };
}
/** bağlam: kesit (saat → sıralı cfarOS72 dizisi ve özet, medyan r72), Hawkes olay dizileri, günlük pompa sayıları */
function baglamKur(C) {
  const B = alphaBaglam(C), KS = new Map(), KR = new Map();
  for (const { k, D } of C) {
    const G = P.gunluk(D), os = P.cfarZaman(D, G, 72, 'v').os;
    for (let i = 72; i < D.say; i++) { const t = D.t[i]; if (k.parca === 'V' && t < k.bas) continue; if (isFinite(os[i])) { let a = KS.get(t); if (!a) KS.set(t, (a = [])); a.push(os[i]); } const r = D.c[i] / D.c[i - 72] - 1; if (isFinite(r)) { let a = KR.get(t); if (!a) KR.set(t, (a = [])); a.push(r); } }
  }
  const KES = new Map(); for (const [t, a] of KS) { const s = Float32Array.from(a).sort(); KES.set(t, { s, o: P.kesitOzet(s) }); }
  const RMD = new Map(); for (const [t, a] of KR) { a.sort((x, y) => x - y); RMD.set(t, a.length >= 5 ? a[a.length >> 1] : NaN); }
  const grup = (p) => (p.parca === 'V' ? 'V' : p.zincir === 'BSC' ? 'ZB' : 'ZD'), HK = { ZB: [], ZD: [], V: [] }, GS = new Map();
  for (const p of B.POMPA) { HK[grup(p)].push(p.t); const g = Math.floor(p.t / GUN); GS.set(g, (GS.get(g) || 0) + 1); }
  return { B, KES, RMD, HK, GS, grup };
}

/** bir coinin evren satırları. par = öğrenilmiş parametreler (yoksa öğrenilen izler NaN). cb(satır nesnesi) */
function satirlar(k, D, H, X, par, cb) {
  const m = metaYap(k, D), N = D.say, { G, kap, kzV, kzN, cf, cfN } = H, kendi = pompaZamanlari(D).filter((t) => k.parca === 'Z' || t >= k.bas), kg = X.grup(k);
  const L24 = P.logOrt(D, 24), L72 = P.logOrt(D, 72), L720 = P.logOrt(D, 720), N72 = P.logOrt(D, 72, 'n'), m24 = P.mti(L24, 24), m72 = P.mti(L72, 72), mN72 = P.mti(N72, 72);
  const kv24 = P.kayanOrt(kzV, 24), kv72 = P.kayanOrt(kzV, 72), kn72 = P.kayanOrt(kzN, 72), MON = {}; for (const w of [24, 72, 168]) for (const e of [1.5, 2.5]) MON[w + '_' + e] = P.mOfN(kzV, w, e);
  const alr = new Float64Array(N); for (let i = 1; i < N; i++) alr[i] = Math.abs(Math.log(D.c[i] / D.c[i - 1])) || 0; const KA = new Float64Array(N + 1); for (let i = 0; i < N; i++) KA[i + 1] = KA[i] + alr[i];
  const sp = par ? P.sprt([kzV, kzN], par.delta) : null, post = par ? P.hmmSuz(par.hmm, P.hmmGozlem(D, G, kap)) : null, penc = new Map();
  const bitti = k.kapali || D.t[N - 1] < Date.now() / 1000 - 3 * GUN;
  diptenSatirlar(m, D, X.B, (i, x, e) => {
    const t = D.t[i], g = G.gun[i], tam = isFinite(e.y); if (!tam && !bitti) return; // canlı coinin son 14 günü: etiket yok
    const r = { coin: 0, t: (t - T0) / 3600, c: D.c[i], _t: t };
    // etiketler (yalnız gelecek). Verisi biten (kapanan) coinde eksik gelecek, eldeki mumlarla kapatılır ve eksik = 1 işaretlenir.
    let tp = -Infinity, tc = -Infinity, dp = Infinity, dd = 0, ddK = false, ates = NaN, t7 = -Infinity; const son = Math.min(N - 1, i + 336);
    for (let q = i + 1; q <= son; q++) { if (D.h[q] > tp) tp = D.h[q]; if (D.c[q] > tc) tc = D.c[q]; if (D.l[q] < dp) dp = D.l[q]; if (q <= i + 168 && D.h[q] > t7) t7 = D.h[q]; if (!ddK) { if (D.l[q] <= 0.7 * D.c[i]) { dd = 1; ddK = true; } else if (D.h[q] >= 1.5 * D.c[i]) ddK = true; } if (!(ates >= 0) && D.c[q] >= 1.2 * D.c[i]) ates = q - i; }
    r.y = tp >= 2 * D.c[i] ? 1 : 0; r.y7 = t7 >= 1.5 * D.c[i] ? 1 : 0; r.yk = tc >= 2 * D.c[i] ? 1 : 0; r.dd = dd; r.E = i + 1 < N ? islemE(D, i) : -0.003; r.E1 = i + 2 < N ? islemE(D, i + 1) : -0.003; r.ates = ates; r.kat = isFinite(tp) ? tp / D.c[i] : 1; r.dus = isFinite(dp) ? dp / D.c[i] : 1; r.eksik = tam ? 0 : 1;
    for (const a of TABAN) r[a] = x[a]; for (const a of VADELI) r[a] = k.parca === 'V' ? x[a] : NaN;
    for (const w of CFARW) r['cfarOS' + w] = cf[w].os[i]; r.cfarCA72 = cf[72].ca[i]; r.cfarGO72 = cf[72].go[i]; r.cfarSO72 = cf[72].so[i]; r.cfarNOS24 = cfN[24].os[i]; r.cfarNOS72 = cfN[72].os[i];
    const ks = X.KES.get(t), yer = ks ? P.kesitYer(ks.s, ks.o, cf[72].os[i]) : { z: NaN, sira: NaN }; r.kesitZ72 = yer.z; r.kesitSira72 = yer.sira; r.kesitGenis = ks && ks.o ? ks.o.genis : NaN; r.r72Goreli = x.r72 - (X.RMD.get(t) ?? NaN);
    r.kargV24 = kv24[i]; r.kargV72 = kv72[i]; r.kargN72 = kn72[i]; r.avOran = cfN[72].os[i] - cf[72].os[i];
    r.fiyatsiz72 = L72[i] - L720[i] - Math.log(((KA[i + 1] - KA[i - 71]) / 72 + 1e-5) / ((KA[i + 1] - KA[i - 719]) / 720 + 1e-5));
    r.mtiV1_24 = m24.tek[i]; r.mtiV2_24 = m24.cift[i]; r.mtiV1_72 = m72.tek[i]; r.mtiV2_72 = m72.cift[i]; r.mtiN1_72 = mN72.tek[i];
    for (const w of [24, 72, 168]) { r['mon' + w + '_15'] = MON[w + '_1.5'][i]; r['mon' + w + '_25'] = MON[w + '_2.5'][i]; }
    for (const [ad, T] of Object.entries(X.HK)) for (const tau of TAU) r['hk' + ad + tau] = P.hawkesCok(T, t, tau * 3600) - (ad === kg ? P.hawkesCok(kendi, t, tau * 3600) : 0);
    const gm = Math.floor(t / GUN), sy = []; for (let q = gm - 60; q < gm; q++) sy.push(X.GS.get(q) || 0); r.dalOran = P.dalOrani(sy);
    let pw = penc.get(g); if (pw === undefined) { pw = P.gunPencere(G, kap, g); penc.set(g, pw); } r._pencere = pw; r._g = g;
    if (par) {
      r.sprtLam = sp.lam[i]; r.sprtGec = isFinite(sp.gec[i]) ? Math.log1p(sp.gec[i]) : Math.log1p(2000);
      if (pw) { r.mfOrt = P.ncc(pw, par.sablon.ort); r.mfEnb = Math.max(...par.sablon.kume.map((s) => P.ncc(pw, s))); r.mfFark = P.ncc(pw, par.sablon.fark); } else r.mfOrt = r.mfEnb = r.mfFark = NaN;
      const ps = g >= 1 && post[g - 1] ? post[g - 1] : null; for (let q = 0; q < 5; q++) r['hmm' + q] = ps ? ps[q] : NaN; // son TAMAMLANMIŞ günün süzgeç olasılığı
    } else for (const a of ['sprtLam', 'sprtGec', 'mfOrt', 'mfEnb', 'mfFark', 'hmm0', 'hmm1', 'hmm2', 'hmm3', 'hmm4']) r[a] = NaN;
    cb(r);
  }, k.parca === 'V' ? (t) => t >= k.bas : null);
}
export { hazirla, baglamKur, satirlar };

if (process.argv[1] && process.argv[1].endsWith('ozellik.mjs')) {
  mkdirSync(CK, { recursive: true }); const t0 = Date.now(), sinir = +process.argv[2] || Infinity;
  let K = alphaCoinler(); if (isFinite(sinir)) K = [...K.filter((k) => k.parca === 'Z').slice(0, sinir), ...K.filter((k) => k.parca === 'V').slice(0, sinir)];
  const C = []; for (const k of K) { const D = coinOku(k); if (D && D.say >= 24 * 45) C.push({ k, D }); }
  console.log('coin', C.length, '· Z', C.filter((c) => c.k.parca === 'Z').length, '· V', C.filter((c) => c.k.parca === 'V').length, '· ayrılmış', C.filter((c) => c.k.ayri).length);
  const X = baglamKur(C); console.log('bağlam hazır · pompa', X.B.POMPA.length, '·', Math.round((Date.now() - t0) / 1000), 'sn');
  // 1. geçiş (yalnız öğrenme, ayrılmamış): SPRT kayması, şablon pencereleri, HMM dizileri
  const r = ureteç(20261216), poz = [], neg = [], diz = []; let sv = 0, sn = 0, sk = 0;
  for (const { k, D } of C) {
    if (k.ayri) continue; const H = hazirla(k, D), gor = new Set();
    satirlar(k, D, H, X, null, (x) => { if (x._t > OGR_SON || x.eksik) return; if (x.y) { if (isFinite(x.kargV72) && isFinite(x.kargN72)) { sv += x.kargV72; sn += x.kargN72; sk++; } } if (x._pencere && !gor.has(x._g)) { gor.add(x._g); if (x.y) poz.push(x._pencere); else if (r() < 0.05) neg.push(x._pencere); } });
    const O = P.hmmGozlem(D, H.G, H.kap), g0 = H.G.g0, kes = O.filter((o, g) => (g0 + g) * GUN <= OGR_SON && (k.parca === 'Z' || (g0 + g) * GUN >= k.bas)); if (kes.filter(Boolean).length >= 30) diz.push(kes);
  }
  const kirp = (x) => Math.max(0.1, Math.min(1.5, x)), ort = (A) => { const o = new Float32Array(A[0].length); for (const a of A) for (let q = 0; q < o.length; q++) o[q] += a[q] / A.length; return o; };
  const po = ort(poz), no = ort(neg), par = { delta: [kirp(sv / sk), kirp(sn / sk)], sablon: { ort: Array.from(sablonNorm(po)), kume: kOrtalama(poz, 3).map((s) => Array.from(sablonNorm(s))), fark: Array.from(sablonNorm(po.map((v, q) => v - no[q]))) }, hmm: hmmEgit(diz, 5), n: { poz: poz.length, neg: neg.length, dizi: diz.length, sprt: sk } };
  writeFileSync(join(CK, 'param.json'), JSON.stringify(par)); console.log('parametreler · δ', par.delta.map((x) => x.toFixed(2)).join(' / '), '· şablon poz', poz.length, 'neg', neg.length, '· HMM dizi', diz.length, '·', Math.round((Date.now() - t0) / 1000), 'sn');
  console.log('HMM durum ortalamaları [hacim, işlem, getiri, aralık]:'); par.hmm.mu.forEach((m, q) => console.log('  ' + q, m.map((x) => x.toFixed(2)).join('  '), '· kalma', par.hmm.A[q][q].toFixed(2)));
  // 2. geçiş: bütün satırlar diske
  for (const parca of ['Z', 'V']) {
    const fd = openSync(join(CK, `satir_${parca}.f32`), 'w'), coinler = []; let n = 0, tampon = new Float32Array(KOLON.length * 4096), dolu = 0;
    for (const { k, D } of C) {
      if (k.parca !== parca) continue; const ci = coinler.length; coinler.push({ ...k, ilk: D.t[0], son: D.t[D.say - 1], mum: D.say });
      satirlar(k, D, hazirla(k, D), X, par, (x) => { x.coin = ci; for (let q = 0; q < KOLON.length; q++) tampon[dolu * KOLON.length + q] = x[KOLON[q]]; n++; if (++dolu === 4096) { writeSync(fd, Buffer.from(tampon.buffer)); dolu = 0; } });
    }
    writeSync(fd, Buffer.from(tampon.buffer, 0, dolu * KOLON.length * 4)); closeSync(fd);
    writeFileSync(join(CK, `satir_${parca}.json`), JSON.stringify({ kolon: KOLON, n, coinler })); console.log(parca, 'satır', n, '· coin', coinler.length, '·', Math.round((Date.now() - t0) / 1000), 'sn');
  }
}
