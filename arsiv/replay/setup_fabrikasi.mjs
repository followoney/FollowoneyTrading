// SETUP FABRİKASI — veriyle beslenen setup üretimi, seçimi ve görülmemiş veride sınanması.
//
// Veri (GERÇEK, Binance resmî arşivi, 12 ay; replay/akis_indir.mjs):
//   1m mum + agresif alış hacmi (delta = alış − satış), emir defteri derinliği ±%1/2/3/5 (dakika sonu), açık pozisyon (5 dk).
// Yapı: LIE Yapı (k=2). Üst zaman dilimi trendi: 5m için 1H, 15m/1H için 4H.
//
// TETİKLER (LONG; SHORT tam tersi) — hepsi kapanmış mumda, geleceğe bakmadan:
//   SR  Süpürme + geri alım : mum, süpürülmemiş kesin bir dibin (SSL) altına iner, aynı mumda üstünde kapanır.
//   SC  Süpürme + CHoCH     : son 12 mumda SSL süpürüldü, ardından CHoCH yukarı (güçlü dip = süpürme dibi).
//   RT  Kırılım + yeniden test: BOS yukarı sonrası 2–20 mum içinde fiyat kırılan seviyeye döner (±0,15 ATR), üstünde kapanır.
//   AB  Emilim               : çok güçlü agresif satış (delta z < −2) ama mum yukarı/yatay ve üst yarıda kapanır,
//                              dip bir SSL'nin 0,5 ATR yakınında (satıcılar pasif alıcıya çarptı, fiyat düşmedi).
// FİLTRELER (veri):
//   htf  üst zaman dilimi trendi aynı yönde
//   imb  ±%2 defter dengesi son 500 mumun ortancasından alış lehine (alıcılar yoğun)
//   dlt  tetik mumunda delta ters yönde (LONG'da agresif satıcılar tuzağa düştü)
//   oi   son 3 mumda açık pozisyon azaldı (stoplar/likidasyonlar temizlendi)
// GİRİŞ: tetik mumunun kapanışı (piyasa emri). STOP: süpürme/test dibinin 0,1 ATR ötesi. HEDEF: 2R ya da
//   karşı taraftaki en yakın süpürülmemiş likidite (en az 1,5R). En fazla 96 mum. Aynı mumda stop+hedef = stop.
//   Risk 35 bp'den küçükse işlem yok (maliyet riskin üçte birini geçmesin).
// MALİYET (OKX VIP0): giriş 5 bp + 1 bp kayma; hedef limit 2 bp; stop/zaman 5 bp + 1 bp.
//
// GENİŞLEME 2 (ilk koşudan SONRA, sınama sonuçları görülerek eklendi — bu yüzden sınama "ikinci bakış"tır):
//   GİRİŞ 'limit': tetik bacağının %50'sine limit emir (ICT "consequent encroachment"), 8 mum içinde dolmazsa iptal; maker 2 bp.
//   seans: giriş Londra (07–10 UTC) ya da New York (12–16 UTC) açılışında (ICT killzone).
//   ind  : LONG yalnız üst zaman dilimi aralığının ALT yarısında (ucuz bölge), SHORT üst yarıda (pahalı bölge).
// SEÇİM PROTOKOLÜ (aşırı uyuma karşı):
//   1) Eğitim = ilk 8 ay. En az 30 işlemli varyantlar eğitim t-istatistiğine göre sıralanır, ilk 10 seçilir.
//   2) Sınama = son ~4 ay (hiç bakılmamış). Seçilen 10 varyant yalnız burada ölçülür.
//   3) PBO (Bailey, Borwein, López de Prado, Zhu): 12 ay 8 bloğa bölünür; 70 eğitim/sınama birleşiminde
//      "eğitimde en iyi" varyantın sınamada ortancanın altında kalma olasılığı.
// Kullanım: node replay/setup_fabrikasi.mjs
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const AKIS = join(KOK, 'data', 'history', 'akis');
const { Yapi } = motoruYukle();
const MAL = { giris: 6, hedef: 2, stop: 6 };
const MIN_RISK_BP = 35, TUTMA = 96;

/* ---------------- veri ---------------- */
function jsonl(dir) {
  const out = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const l of readFileSync(join(dir, f), 'utf8').split('\n')) if (l) out.push(JSON.parse(l));
  }
  return out;
}
export function dakikaVerisi() {
  const k = jsonl(join(AKIS, 'klines'));
  const t0 = k[0].t, N = Math.round((k[k.length - 1].t - t0) / 60) + 1;
  const A = (v = NaN) => new Float64Array(N).fill(v);
  const D = { t0, N, o: A(), h: A(), l: A(), c: A(), q: A(0), tb: A(0), b1: A(), a1: A(), b2: A(), a2: A(), b5: A(), a5: A(), oi: A() };
  for (const r of k) { const i = Math.round((r.t - t0) / 60); if (i < 0 || i >= N) continue; D.o[i] = r.o; D.h[i] = r.h; D.l[i] = r.l; D.c[i] = r.c; D.q[i] = r.q; D.tb[i] = r.tb; }
  for (const r of jsonl(join(AKIS, 'derinlik'))) {
    const i = Math.round((r.t - t0) / 60); if (i < 0 || i >= N) continue;
    D.b1[i] = r.b1; D.a1[i] = r.a1; D.b2[i] = r.b2; D.a2[i] = r.a2; D.b5[i] = r.b5; D.a5[i] = r.a5;
  }
  // açık pozisyon: t anındaki değer t+5 dk'da bilinir varsayımı; ileri doldurulur
  const oi = jsonl(join(AKIS, 'metrik')).sort((a, b) => a.t - b.t);
  let j = 0, son = NaN;
  for (let i = 0; i < N; i++) {
    const tk = t0 + i * 60 + 60; // dakika sonu
    while (j < oi.length && oi[j].t + 300 <= tk) { son = oi[j].oi; j++; }
    D.oi[i] = son;
  }
  // eksik mumlar: önceki kapanışla doldur (hacim 0)
  for (let i = 1; i < N; i++) if (!(D.c[i] > 0)) { D.o[i] = D.h[i] = D.l[i] = D.c[i] = D.c[i - 1]; }
  return D;
}
export function cubuklar(D, dk) {
  const out = [];
  const bas = Math.ceil((D.t0 % (dk * 60)) ? (dk * 60 - (D.t0 % (dk * 60))) / 60 : 0);
  for (let s = bas; s + dk <= D.N; s += dk) {
    let h = -Infinity, l = Infinity, q = 0, tb = 0;
    for (let i = s; i < s + dk; i++) { if (D.h[i] > h) h = D.h[i]; if (D.l[i] < l) l = D.l[i]; q += D.q[i]; tb += D.tb[i]; }
    const e = s + dk - 1;
    const imb = (b, a) => (b > 0 && a > 0 ? (b - a) / (b + a) : NaN);
    out.push({ t: D.t0 + s * 60, o: D.o[s], h, l, c: D.c[e], q, delta: 2 * tb - q, imb1: imb(D.b1[e], D.a1[e]), imb2: imb(D.b2[e], D.a2[e]), imb5: imb(D.b5[e], D.a5[e]), dep1: D.b1[e] + D.a1[e], oi: D.oi[e] });
  }
  return out;
}

/* ---------------- sinyaller ---------------- */
function htfDurum(D, dk) {
  const bars = cubuklar(D, dk), y = new Yapi({ k: 2 }), kap = [], tr = [], eq = [];
  for (const b of bars) { y.step(b); kap.push(b.t + dk * 60); tr.push(y.trend); const a = y.aralik(); eq.push(a ? a.eq : NaN); }
  return { kap, tr, eq };
}
function sinyaller(bars, htf) {
  const y = new Yapi({ k: 2 });
  const out = [];
  let hi = -1, sonOlay = 0;
  const dz = [], imbs = [];
  const supSon = { 1: -999, '-1': -999 }, supSeviye = { 1: null, '-1': null };
  const bosAcik = []; // {yon, p, i}
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    y.step(b);
    const atr = y.atr;
    // olaylar
    const sup = { 1: [], '-1': [] };
    let kir = null;
    for (; sonOlay < y.olaylar.length; sonOlay++) {
      const e = y.olaylar[sonOlay];
      if (e.tip === 'supurme') sup[e.tur].push(e.p);
      if (e.tip === 'kirilim' && e.k.i === i) kir = e.k;
    }
    if (y.olaylar.length > 300) { y.olaylar.splice(0, 200); sonOlay -= 200; }
    // delta z-skoru (son 100 mum) ve defter dengesi ortancası (son 500 mum) — ikisi de geçmişten
    const ort = dz.length ? dz.reduce((s, x) => s + x, 0) / dz.length : 0;
    const sd = dz.length > 10 ? Math.sqrt(dz.reduce((s, x) => s + (x - ort) ** 2, 0) / (dz.length - 1)) : NaN;
    const z = sd > 0 ? (b.delta - ort) / sd : 0;
    const medImb = imbs.length > 50 ? [...imbs].sort((a, c) => a - c)[imbs.length >> 1] : NaN;
    dz.push(b.delta); if (dz.length > 100) dz.shift();
    if (isFinite(b.imb2)) { imbs.push(b.imb2); if (imbs.length > 500) imbs.shift(); }
    const tc = b.t + (bars[1].t - bars[0].t);
    while (hi + 1 < htf.kap.length && htf.kap[hi + 1] <= tc) hi++;
    const htfTr = hi >= 0 ? htf.tr[hi] : 0, htfEq = hi >= 0 ? htf.eq[hi] : NaN;
    const saatUtc = new Date(tc * 1000).getUTCHours();
    const oiD = i >= 3 && isFinite(b.oi) && isFinite(bars[i - 3].oi) ? b.oi / bars[i - 3].oi - 1 : NaN;
    const lk = y.likidite();
    const ozellik = (yon) => ({
      htf: htfTr === yon,
      imb: isFinite(b.imb2) && isFinite(medImb) && (yon > 0 ? b.imb2 > medImb : b.imb2 < medImb),
      dlt: yon > 0 ? b.delta < 0 : b.delta > 0,
      oi: isFinite(oiD) && oiD < 0,
      seans: (saatUtc >= 7 && saatUtc < 10) || (saatUtc >= 12 && saatUtc < 16),
      ind: isFinite(htfEq) && (yon > 0 ? b.c < htfEq : b.c > htfEq)
    });
    const ekle = (tetik, yon, stopRef) => {
      const stop = yon > 0 ? stopRef - 0.1 * atr : stopRef + 0.1 * atr, risk = Math.abs(b.c - stop);
      if (!(risk > 0) || (risk / b.c) * 1e4 < MIN_RISK_BP) return;
      const karsi = (yon > 0 ? lk.bsl.filter((s) => s.p > b.c).map((s) => s.p) : lk.ssl.filter((s) => s.p < b.c).map((s) => s.p));
      const likHedef = karsi.length ? (yon > 0 ? Math.min(...karsi) : Math.max(...karsi)) : null;
      out.push({ i, t: b.t, tetik, yon, giris: b.c, stop, limit: b.c - 0.5 * (b.c - stopRef), likHedef, f: ozellik(yon) });
    };
    for (const yon of [1, -1]) {
      const sp = sup[-yon]; // LONG için dip (SSL, tur -1) süpürmesi
      if (sp.length) { supSon[yon] = i; supSeviye[yon] = yon > 0 ? Math.max(...sp) : Math.min(...sp); }
      // SR: süpürme + aynı mumda geri alım
      if (sp.length) {
        const p = yon > 0 ? Math.max(...sp) : Math.min(...sp);
        if (yon > 0 ? b.c > p : b.c < p) ekle('SR', yon, yon > 0 ? b.l : b.h);
      }
      // SC: süpürmeden sonra 12 mum içinde CHoCH
      if (kir && kir.tag === 'CHoCH' && kir.yon === yon && i - supSon[yon] <= 12 && y.korunan) ekle('SC', yon, y.korunan.p);
      // AB: emilim
      if (yon > 0 ? z < -2 : z > 2) {
        const ust = (b.c - b.l) / Math.max(1e-9, b.h - b.l);
        const yakin = (yon > 0 ? lk.ssl : lk.bsl).some((s) => Math.abs((yon > 0 ? b.l : b.h) - s.p) <= 0.5 * atr) || sp.length > 0;
        if ((yon > 0 ? b.c >= b.o && ust >= 0.5 : b.c <= b.o && ust <= 0.5) && yakin) ekle('AB', yon, yon > 0 ? b.l : b.h);
      }
    }
    // RT: kırılım + yeniden test
    if (kir && kir.tag === 'BOS') bosAcik.push({ yon: kir.yon, p: kir.p, i, bitti: false });
    for (const k of bosAcik) {
      if (k.bitti) continue;
      const fark = i - k.i;
      if (fark > 20 || (k.yon > 0 ? b.c < k.p : b.c > k.p)) { k.bitti = true; continue; }
      if (fark >= 2 && (k.yon > 0 ? b.l <= k.p + 0.15 * atr && b.c > k.p : b.h >= k.p - 0.15 * atr && b.c < k.p)) { k.bitti = true; ekle('RT', k.yon, k.yon > 0 ? b.l : b.h); }
    }
    while (bosAcik.length && bosAcik[0].bitti) bosAcik.shift();
  }
  return out;
}

/** sinyalin sonucunu bir kez hesapla (hedef türüne göre) */
function sonuc(bars, s, hedefTur, girisTur = 'piyasa') {
  const uz = s.yon > 0;
  let bas = s.i + 1, giris = s.giris, girisBp = MAL.giris;
  if (girisTur === 'limit') {
    giris = s.limit; girisBp = 2; bas = -1;
    for (let j = s.i + 1; j <= Math.min(bars.length - 1, s.i + 8); j++) {
      const b = bars[j];
      if (uz ? b.l <= giris : b.h >= giris) { bas = j; break; }
    }
    if (bas < 0) return null;
  }
  const risk = Math.abs(giris - s.stop);
  if (!(risk > 0)) return null;
  let hedef;
  if (hedefTur === '2R') hedef = giris + s.yon * 2 * risk;
  else { if (s.likHedef === null || (uz ? s.likHedef <= giris : s.likHedef >= giris) || Math.abs(s.likHedef - giris) / risk < 1.5) return null; hedef = s.likHedef; }
  for (let j = bas; j < Math.min(bars.length, bas + TUTMA); j++) {
    const b = bars[j];
    const durdu = uz ? b.l <= s.stop : b.h >= s.stop, hedefte = uz ? b.h >= hedef : b.l <= hedef;
    let cikis = null, tur = null;
    // limit dolum mumunda hedef sayılmaz (sıra belirsiz), stop sayılır (temkinli)
    if (durdu) { cikis = s.stop; tur = 'stop'; } else if (hedefte && !(girisTur === 'limit' && j === bas)) { cikis = hedef; tur = 'hedef'; } else if (j === bas + TUTMA - 1) { cikis = b.c; tur = 'zaman'; }
    if (cikis !== null) {
      const brut = uz ? cikis - giris : giris - cikis, mbp = girisBp + (tur === 'hedef' ? MAL.hedef : MAL.stop);
      return { R: (brut - (mbp / 1e4) * giris) / risk, cikisI: j, tur };
    }
  }
  return null;
}

const FILTRELER = [[], ['htf'], ['imb'], ['dlt'], ['oi'], ['htf', 'dlt'], ['htf', 'oi'], ['dlt', 'oi'], ['htf', 'imb'], ['imb', 'dlt'], ['seans'], ['ind'], ['imb', 'oi'], ['seans', 'imb'], ['htf', 'ind']];
function varyantIslemleri(sin, sonuclar, tetik, filtre) {
  const out = [];
  let mesgul = -1;
  for (let k = 0; k < sin.length; k++) {
    const s = sin[k];
    if (s.tetik !== tetik || s.i <= mesgul) continue;
    if (!filtre.every((f) => s.f[f])) continue;
    const r = sonuclar[k];
    if (!r) continue;
    out.push({ t: s.t, R: r.R, yon: s.yon });
    mesgul = r.cikisI;
  }
  return out;
}
function istat(tr) {
  const n = tr.length;
  if (!n) return { n: 0, ort: NaN, t: NaN };
  const ort = tr.reduce((s, x) => s + x.R, 0) / n;
  const sd = Math.sqrt(tr.reduce((s, x) => s + (x.R - ort) ** 2, 0) / Math.max(1, n - 1));
  const kaz = tr.filter((x) => x.R > 0).reduce((s, x) => s + x.R, 0), kay = -tr.filter((x) => x.R <= 0).reduce((s, x) => s + x.R, 0);
  return { n, ort, t: sd > 0 ? ort / (sd / Math.sqrt(n)) : NaN, isabet: tr.filter((x) => x.R > 0).length / n, kf: kay > 0 ? kaz / kay : null, toplam: ort * n };
}
function kombinasyon(n, k) { const out = []; const f = (bas, sec) => { if (sec.length === k) { out.push(sec.slice()); return; } for (let i = bas; i < n; i++) { sec.push(i); f(i + 1, sec); sec.pop(); } }; f(0, []); return out; }

function main() {
  if (!existsSync(join(AKIS, 'klines'))) { console.error('Önce: node replay/akis_indir.mjs'); process.exit(1); }
  const D = dakikaVerisi();
  const tBas = D.t0, tSon = D.t0 + D.N * 60;
  const egitimSon = tBas + (tSon - tBas) * (8 / 12);
  const derinlikVar = D.b2.reduce((s, x) => s + (isFinite(x) ? 1 : 0), 0) / D.N;
  console.log(`Veri: ${new Date(tBas * 1000).toISOString().slice(0, 10)} .. ${new Date(tSon * 1000).toISOString().slice(0, 10)} (${(D.N / 1440).toFixed(0)} gün), derinlik kapsamı %${(100 * derinlikVar).toFixed(1)}`);
  console.log(`Eğitim: ilk 8 ay (${new Date(egitimSon * 1000).toISOString().slice(0, 10)}'e kadar) · Sınama: sonrası (görülmemiş)\n`);
  const varyantlar = [];
  for (const [dk, htfDk] of [[5, 60], [15, 240], [60, 240]]) {
    const bars = cubuklar(D, dk), htf = htfDurum(D, htfDk);
    const sin = sinyaller(bars, htf);
    for (const girisTur of ['piyasa', 'limit']) for (const hedefTur of ['2R', 'lik']) {
      const sonuclar = sin.map((s) => sonuc(bars, s, hedefTur, girisTur));
      for (const tetik of ['SR', 'SC', 'RT', 'AB']) for (const filtre of FILTRELER) {
        const tr = varyantIslemleri(sin, sonuclar, tetik, filtre);
        varyantlar.push({ ad: `${dk}m ${tetik} ${filtre.join('+') || 'filtresiz'} ${girisTur} → ${hedefTur}`, dk, tetik, filtre, hedefTur, girisTur, tr });
      }
    }
    console.log(`${dk}m: ${bars.length} mum, ${sin.length} ham sinyal (SR ${sin.filter((s) => s.tetik === 'SR').length}, SC ${sin.filter((s) => s.tetik === 'SC').length}, RT ${sin.filter((s) => s.tetik === 'RT').length}, AB ${sin.filter((s) => s.tetik === 'AB').length})`);
  }
  // 1) eğitimde sırala, ilk 10'u seç
  for (const v of varyantlar) { v.egitim = istat(v.tr.filter((x) => x.t < egitimSon)); v.sinama = istat(v.tr.filter((x) => x.t >= egitimSon)); v.tum = istat(v.tr); }
  const uygun = varyantlar.filter((v) => v.egitim.n >= 30 && v.egitim.ort > 0).sort((a, b) => b.egitim.t - a.egitim.t);
  const secilen = uygun.slice(0, 10);
  const f = (x, d = 2) => (x === null || x === undefined || !isFinite(x) ? '  -  ' : (x >= 0 ? ' ' : '') + x.toFixed(d));
  console.log(`\n${varyantlar.length} varyant üretildi; eğitimde ≥30 işlem ve pozitif: ${uygun.length}. Eğitimin en iyi 10'u, GÖRÜLMEMİŞ sınamada:`);
  console.log('varyant                                          | EĞİTİM n   ortR     t   | SINAMA n   ortR     t   isabet  KF');
  for (const v of secilen) console.log(`${v.ad.padEnd(49)}| ${String(v.egitim.n).padStart(6)} ${f(v.egitim.ort, 3)} ${f(v.egitim.t)} | ${String(v.sinama.n).padStart(6)} ${f(v.sinama.ort, 3)} ${f(v.sinama.t)}  ${v.sinama.n ? (100 * v.sinama.isabet).toFixed(0).padStart(4) + '%' : '   - '} ${f(v.sinama.kf)}`);
  // 2) PBO (CSCV): 8 zaman bloğu, 70 birleşim
  const S = 8, blokSure = (tSon - tBas) / S;
  const aday = varyantlar.filter((v) => v.tum.n >= 40);
  const blokR = aday.map((v) => { const a = Array.from({ length: S }, () => []); for (const x of v.tr) a[Math.min(S - 1, Math.floor((x.t - tBas) / blokSure))].push(x.R); return a; });
  const ortR = (bl, idx) => { let s = 0, n = 0; for (const k of idx) { for (const r of bl[k]) { s += r; n++; } } return n >= 10 ? s / n : -Infinity; };
  let alt = 0, toplam = 0;
  for (const is of kombinasyon(S, S / 2)) {
    const oos = [...Array(S).keys()].filter((k) => !is.includes(k));
    let best = -1, bestV = -Infinity;
    aday.forEach((v, a) => { const r = ortR(blokR[a], is); if (r > bestV) { bestV = r; best = a; } });
    if (best < 0) continue;
    const oosR = aday.map((v, a) => ortR(blokR[a], oos)).filter((x) => isFinite(x)).sort((a, b) => a - b);
    const benim = ortR(blokR[best], oos);
    const sira = oosR.filter((x) => x < benim).length / Math.max(1, oosR.length);
    if (sira < 0.5) alt++;
    toplam++;
  }
  const pbo = toplam ? alt / toplam : NaN;
  console.log(`\nPBO (aşırı uyum olasılığı, ${aday.length} varyant, ${toplam} birleşim): %${(100 * pbo).toFixed(0)}  — %50'ye yakınsa seçim şanstan ayırt edilemez.`);
  // 3) hayatta kalanlar: sınamada ortR > 0 ve t > 2,6 (10 aday için tek yönlü Bonferroni %5)
  const kalan = secilen.filter((v) => v.sinama.n >= 15 && v.sinama.ort > 0 && v.sinama.t > 2.6);
  const zayif = secilen.filter((v) => v.sinama.n >= 15 && v.sinama.ort > 0 && v.sinama.t > 1.65 && !kalan.includes(v));
  console.log(`Sınamayı GEÇEN (t > 2,6): ${kalan.length ? kalan.map((v) => v.ad).join(' | ') : 'yok'}`);
  console.log(`Zayıf olumlu (1,65 < t ≤ 2,6): ${zayif.length ? zayif.map((v) => v.ad).join(' | ') : 'yok'}`);
  // filtre katkısı: aynı tetikte filtreli / filtresiz farkı (tüm dönem) — verinin işe yarayıp yaramadığı
  console.log('\nFiltre katkısı (tüm 12 ay, aynı TF+tetik+hedef, filtresiz ortR’ye göre fark):');
  for (const fl of ['htf', 'imb', 'dlt', 'oi', 'seans', 'ind']) {
    const farklar = [];
    for (const v of varyantlar.filter((x) => x.filtre.length === 1 && x.filtre[0] === fl)) {
      const baz = varyantlar.find((x) => x.dk === v.dk && x.tetik === v.tetik && x.hedefTur === v.hedefTur && x.girisTur === v.girisTur && x.filtre.length === 0);
      if (baz && v.tum.n >= 30 && baz.tum.n >= 30) farklar.push(v.tum.ort - baz.tum.ort);
    }
    const o = farklar.reduce((s, x) => s + x, 0) / Math.max(1, farklar.length);
    console.log(`  ${fl.padEnd(4)} ortalama fark ${f(o, 3)} R (${farklar.filter((x) => x > 0).length}/${farklar.length} varyantta iyileştirdi)`);
  }
  const gFark = [];
  for (const v of varyantlar.filter((x) => x.girisTur === 'limit')) {
    const baz = varyantlar.find((x) => x.dk === v.dk && x.tetik === v.tetik && x.hedefTur === v.hedefTur && x.girisTur === 'piyasa' && x.filtre.join() === v.filtre.join());
    if (baz && v.tum.n >= 30 && baz.tum.n >= 30) gFark.push(v.tum.ort - baz.tum.ort);
  }
  console.log(`  limit giriş (piyasa yerine) ortalama fark ${f(gFark.reduce((s, x) => s + x, 0) / Math.max(1, gFark.length), 3)} R (${gFark.filter((x) => x > 0).length}/${gFark.length})`);
  mkdirSync(join(KOK, 'data', 'results'), { recursive: true });
  writeFileSync(join(KOK, 'data', 'results', 'setup-fabrikasi-latest.json'), JSON.stringify({
    uretildi: new Date().toISOString(), egitimSon: new Date(egitimSon * 1000).toISOString(), maliyet: MAL, pbo,
    secilen: secilen.map((v) => ({ ad: v.ad, egitim: v.egitim, sinama: v.sinama, tum: v.tum })), kalan: kalan.map((v) => v.ad), zayif: zayif.map((v) => v.ad),
    tum: varyantlar.map((v) => ({ ad: v.ad, egitim: v.egitim, sinama: v.sinama }))
  }, null, 2));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
export { sinyaller, sonuc, htfDurum, istat };
