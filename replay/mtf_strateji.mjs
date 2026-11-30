// KULLANICININ MTF SCALP STRATEJİSİ + WYCKOFF — 12 ay gerçek veride (Binance BTCUSDT 1m, resmî arşiv).
//
// MODEL A — "Üst zaman dilimi OB + 5m CHoCH + OTE/OB geri çekilme" (kullanıcının tarifi):
//   1) Hazırlık: üst zaman diliminde (1H ya da 4H) trend YUKARIYKEN fiyat delinmemiş bir BOĞA OB'ye (ya da boğa FVG'ye) iner
//      (mum POI'ye değer, altında kapanmaz). Trendin tersine işlem YOK (düşüş trendinde yalnız SHORT, ayı OB'den).
//   2) Tetik: hazırlıktan sonraki 36 mum (3 saat) içinde 5m'de CHoCH yukarı; 5m geri çekilmenin dibi POI'ye değmiş olmalı.
//      CHoCH tanımı iki türlü sınanır: 'son' = 5m'nin son alçalan tepesi kapanışla kırılır (ICT / kullanıcının tarifi),
//      'guclu' = 5m güçlü tepe kırılır (LIE Yapı varsayılanı; daha seyrek).
//   3) Giriş: LİMİT emir — CHoCH bacağının %61,8 geri çekilmesi (kullanıcının seviyesi), %70,5 (ICT OTE) ya da 5m OB'nin üstü.
//      36 mum (3 saat) içinde dolmazsa ya da önce hedef/stop seviyesine gidilirse iptal.
//   4) Stop: 5m bacağın dibi − 0,1 ATR(5m). Risk 20 bp'den küçükse işlem yok.
//   5) Hedef: 15m/30m'deki İLK engel — ayı FVG'nin altı, ayı OB'nin (FTR / arz) altı ya da süpürülmemiş tepe (BSL);
//      risk/ödül 1,5'ten küçükse işlem yok. Karşılaştırma için sabit 2R.
//   6) En fazla 96 mum (8 saat). Dolum mumunda yalnız stop sayılır (temkinli). Aynı anda tek işlem.
// MODEL B — Wyckoff spring / upthrust (aralık stratejisi):
//   Aralık: 1H'nin son kesin tepesi ve dibi (ikisi de süpürülmemiş); ikisinden sonra en az 6 saat; genişlik 1,5–8 ATR(1H).
//   (İlk tanım — 24 saat, 2–10 ATR — yılda 2 işlem verdi, ölçülemez; bu yüzden genişletildi.)
//   Spring: 5m mum aralık dibinin altına iner ve aynı mumda içeri kapanır (stop avı + geri alım). Upthrust tersi.
//   Giriş: kapanışta piyasa ya da spring mumunun %50'sine limit. Stop: spring dibi − 0,1 ATR. Hedef: aralık ortası ya da karşı uç.
// MALİYET (OKX VIP0): limit 2 bp, piyasa 5 bp + 1 bp kayma; hedef limit 2 bp; stop/zaman 5 bp + 1 bp.
// PROTOKOL: varyantlar ÖNCEDEN sabit (bu veride aranmadı). Eğitim ilk 8 ay, sınama son 4 ay; ikisi ayrı raporlanır.
// Kullanım: node --max-old-space-size=4096 replay/mtf_strateji.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { dakikaVerisi, cubuklar } from './setup_fabrikasi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Yapi, mtfKurulum } = motoruYukle();
const BP = { limit: 2, piyasa: 6, hedef: 2, stop: 6 };
const MIN_RISK = 20, TUTMA = 96, GECERLI = 36;

/** Bir zaman dilimini 5m kapanışlarıyla eşzamanlı ilerleten akım (yalnız kapanmış mumlar) */
class Akim {
  constructor(bars, sec) { this.bars = bars; this.sec = sec; this.y = new Yapi({ k: 2 }); this.j = 0; }
  ilerle(T) { while (this.j < this.bars.length && this.bars[this.j].t + this.sec <= T) { this.y.step(this.bars[this.j]); this.j++; } return this.y; }
}

function islemKapat(poz, cikis, tur, bp) {
  const uz = poz.yon > 0, risk = Math.abs(poz.giris - poz.stop);
  const brut = uz ? cikis - poz.giris : poz.giris - cikis;
  return { t: poz.t, yon: poz.yon, R: (brut - ((poz.girisBp + bp) / 1e4) * poz.giris) / risk, rr: Math.abs(poz.hedef - poz.giris) / risk, tur, riskBp: (risk / poz.giris) * 1e4 };
}

/** Bekleyen limit emir / açık pozisyon yönetimi (ortak) */
function yonet(durum, b, i, islemler) {
  const e = durum.emir, p = durum.poz;
  if (p) {
    const uz = p.yon > 0;
    const durdu = uz ? b.l <= p.stop : b.h >= p.stop, hedefte = uz ? b.h >= p.hedef : b.l <= p.hedef;
    if (durdu) { islemler.push(islemKapat(p, p.stop, 'stop', BP.stop)); durum.poz = null; }
    else if (hedefte && i > p.i) { islemler.push(islemKapat(p, p.hedef, 'hedef', BP.hedef)); durum.poz = null; }
    else if (i - p.i >= TUTMA) { islemler.push(islemKapat(p, b.c, 'zaman', BP.stop)); durum.poz = null; }
    return;
  }
  if (!e) return;
  const uz = e.yon > 0;
  if (i > e.bitis) { durum.emir = null; return; }
  const doldu = uz ? b.l <= e.giris : b.h >= e.giris;
  const hedefOnce = uz ? b.h >= e.hedef : b.l <= e.hedef;
  if (doldu) {
    durum.poz = { yon: e.yon, giris: e.giris, stop: e.stop, hedef: e.hedef, i, t: b.t, girisBp: BP.limit };
    durum.emir = null;
    if (uz ? b.l <= e.stop : b.h >= e.stop) { islemler.push(islemKapat(durum.poz, e.stop, 'stop', BP.stop)); durum.poz = null; }
  } else if (hedefOnce) durum.emir = null; // fiyat dolmadan hedefe gitti: kaçırıldı
}

/** 15m/30m'de giriş fiyatının ötesindeki İLK engel (FVG / OB / likidite) */
function ilkEngel(yon, giris, akimlar) {
  let en = null;
  for (const y of akimlar) {
    const adaylar = [];
    for (const f of y.fvgs) if (f.yon === -yon) adaylar.push(yon > 0 ? f.alt : f.ust);
    for (const o of y.obs) if (o.yon === -yon) adaylar.push(yon > 0 ? o.alt : o.ust);
    const lk = y.likidite();
    for (const s of (yon > 0 ? lk.bsl : lk.ssl)) adaylar.push(s.p);
    for (const p of adaylar) if (yon > 0 ? p > giris : p < giris) if (en === null || (yon > 0 ? p < en : p > en)) en = p;
  }
  return en;
}

function modelA(T, v) {
  const { b5 } = T, poiSec = v.poi === '1H' ? 3600 : 14400;
  const poiAkim = new Akim(v.poi === '1H' ? T.b60 : T.b240, poiSec), a15 = new Akim(T.b15, 900), a30 = new Akim(T.b30, 1800);
  const y5 = new Yapi({ k: 2, choch: v.choch || 'guclu' });
  const islemler = [], durum = { emir: null, poz: null };
  const hazir = { 1: null, '-1': null };
  for (let i = 0; i < b5.length; i++) {
    const b = b5[i], kap = b.t + 300;
    yonet(durum, b, i, islemler);
    const yp = poiAkim.ilerle(kap), y15 = a15.ilerle(kap), y30 = a30.ilerle(kap);
    y5.step(b);
    // 1) hazırlık: trend yönündeki POI'ye değme
    for (const yon of [1, -1]) {
      if (yp.trend !== yon) continue;
      const poiler = yp.obs.filter((o) => o.yon === yon).map((o) => ({ ust: o.ust, alt: o.alt }));
      if (v.poiTur === 'OB+FVG') for (const f of yp.fvgs) if (f.yon === yon) poiler.push({ ust: f.ust, alt: f.alt });
      for (const z of poiler) {
        const degdi = yon > 0 ? b.l <= z.ust && b.c >= z.alt : b.h >= z.alt && b.c <= z.ust;
        if (degdi) hazir[yon] = { ust: z.ust, alt: z.alt, bitis: i + 36 };
      }
    }
    // 2) tetik: 5m CHoCH trend yönünde
    const k = y5.sonKirilim;
    if (!(k && k.i === i && k.tag === 'CHoCH') || durum.emir || durum.poz) continue;
    const yon = k.yon, h = hazir[yon];
    if (!h || i > h.bitis || yp.trend !== yon) continue;
    const kor = y5.korunan; // yeni güçlü dip = 5m geri çekilmenin dibi
    if (!kor || (yon > 0 ? kor.p > h.ust : kor.p < h.alt)) continue; // tepki POI'den gelmeli
    const ara = y5.aralik(); if (!ara) continue;
    const dip = yon > 0 ? kor.p : kor.p, uc = yon > 0 ? ara.ust : ara.alt, bacak = Math.abs(uc - dip);
    let giris;
    if (v.giris === 'OB') { const ob = y5.obs.find((o) => o.yon === yon); if (!ob) continue; giris = yon > 0 ? ob.ust : ob.alt; }
    else giris = uc - yon * (v.giris === '0.705' ? 0.705 : 0.618) * bacak;
    const stop = dip - yon * 0.1 * y5.atr, risk = Math.abs(giris - stop);
    if (!(risk > 0) || (risk / giris) * 1e4 < MIN_RISK || (yon > 0 ? giris >= b.c : giris <= b.c)) continue;
    let hedef;
    if (v.hedef === '2R') hedef = giris + yon * 2 * risk;
    else { hedef = ilkEngel(yon, giris, [y15, y30]); if (hedef === null || Math.abs(hedef - giris) / risk < 1.5) continue; }
    durum.emir = { yon, giris, stop, hedef, bitis: i + GECERLI };
    hazir[yon] = null;
  }
  return islemler;
}

function modelB(T, v) {
  const { b5 } = T, a60 = new Akim(T.b60, 3600);
  const y5 = new Yapi({ k: 2 });
  const islemler = [], durum = { emir: null, poz: null };
  let sonAralik = null;
  for (let i = 0; i < b5.length; i++) {
    const b = b5[i], kap = b.t + 300;
    yonet(durum, b, i, islemler);
    const yh = a60.ilerle(kap);
    y5.step(b);
    if (durum.emir || durum.poz) continue;
    const tp = yh.tepeler[yh.tepeler.length - 1], dp = yh.dipler[yh.dipler.length - 1];
    if (!tp || !dp || tp.alindi && tp.alindiT < kap - 300 || dp.alindi && dp.alindiT < kap - 300) continue;
    const yas = (kap - Math.max(tp.onayT, dp.onayT)) / 3600, gen = (tp.p - dp.p) / yh.atr;
    if (yas < 6 || gen < 1.5 || gen > 8) continue;
    if (v.htf === 'trend' && yh.trend === 0) continue;
    const H = tp.p, L = dp.p, eq = (H + L) / 2;
    for (const yon of [1, -1]) {
      const sinir = yon > 0 ? L : H;
      const spring = yon > 0 ? b.l < sinir && b.c > sinir : b.h > sinir && b.c < sinir;
      if (!spring) continue;
      if (v.htf === 'trend' && yh.trend !== yon) continue;
      const anahtar = sinir + ':' + yon; if (sonAralik === anahtar) continue; // aynı aralık ucunda bir kez
      sonAralik = anahtar;
      const uc = yon > 0 ? b.l : b.h, stop = uc - yon * 0.1 * y5.atr;
      const giris = v.giris === 'piyasa' ? b.c : b.c - 0.5 * (b.c - uc);
      const risk = Math.abs(giris - stop);
      if (!(risk > 0) || (risk / giris) * 1e4 < MIN_RISK) continue;
      const hedef = v.hedef === 'orta' ? eq : (yon > 0 ? H : L);
      if ((hedef - giris) * yon / risk < 1.5) continue;
      if (v.giris === 'piyasa') durum.poz = { yon, giris, stop, hedef, i, t: b.t, girisBp: BP.piyasa };
      else durum.emir = { yon, giris, stop, hedef, bitis: i + 12 };
    }
  }
  return islemler;
}

function istat(tr) {
  const n = tr.length;
  if (!n) return { n: 0 };
  const R = tr.map((x) => x.R), o = R.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(R.reduce((s, x) => s + (x - o) ** 2, 0) / Math.max(1, n - 1));
  const kaz = R.filter((x) => x > 0).reduce((s, x) => s + x, 0), kay = -R.filter((x) => x <= 0).reduce((s, x) => s + x, 0);
  let eq = 0, tepe = 0, dd = 0; for (const r of R) { eq += r; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  return { n, ort: o, t: sd > 0 ? o / (sd / Math.sqrt(n)) : NaN, isabet: R.filter((x) => x > 0).length / n, kf: kay > 0 ? kaz / kay : null, ortRR: tr.reduce((s, x) => s + x.rr, 0) / n, ortRiskBp: tr.reduce((s, x) => s + x.riskBp, 0) / n, maksDD: dd };
}

function main() {
  const D = dakikaVerisi();
  const T = { b5: cubuklar(D, 5), b15: cubuklar(D, 15), b30: cubuklar(D, 30), b60: cubuklar(D, 60), b240: cubuklar(D, 240) };
  const tBas = D.t0, tSon = D.t0 + D.N * 60, egitimSon = tBas + (tSon - tBas) * (8 / 12), gun = D.N / 1440;
  const f = (x, d = 3) => (x === undefined || x === null || !isFinite(x) ? '  -  ' : (x >= 0 ? '+' : '') + x.toFixed(d));
  const sonuc = [];
  const yaz = (ad, tr) => {
    const e = istat(tr.filter((x) => x.t < egitimSon)), s = istat(tr.filter((x) => x.t >= egitimSon)), a = istat(tr);
    sonuc.push({ ad, egitim: e, sinama: s, tum: a });
    console.log(`${ad.padEnd(44)}| ${String(a.n).padStart(4)} ${(a.n / gun * 7).toFixed(1).padStart(5)} ${a.n ? (100 * a.isabet).toFixed(0).padStart(3) + '%' : '  - '} ${f(a.ortRR, 1).padStart(5)} ${f(a.ort)} ${f(a.t, 2).padStart(6)} ${f(a.kf, 2).padStart(6)} | ${f(e.ort)} (${String(e.n || 0).padStart(3)}) | ${f(s.ort)} (${String(s.n || 0).padStart(3)}) t ${f(s.t, 2)}`);
  };
  console.log(`Veri: ${(gun).toFixed(0)} gün; eğitim ilk 8 ay, sınama son 4 ay. Maliyet: limit ${BP.limit} bp, piyasa ${BP.piyasa} bp, hedef ${BP.hedef} bp, stop ${BP.stop} bp\n`);
  console.log('varyant                                     |    n  /hft isab   RR   ortR      t     KF |  EĞİTİM ortR (n) | SINAMA ortR (n)');
  console.log('— MODEL A: üst TF OB → 5m CHoCH → geri çekilme limit → 15m/30m ilk engel —');
  for (const choch of ['son', 'guclu']) for (const poi of ['1H', '4H']) for (const poiTur of ['OB', 'OB+FVG']) for (const giris of ['0.618', '0.705', 'OB']) for (const hedef of ['engel', '2R']) {
    yaz(`A ${choch} ${poi} ${poiTur} ${giris} → ${hedef}`, modelA(T, { choch, poi, poiTur, giris, hedef }));
  }
  console.log('— MODEL A (motor çekirdeği LIE.mtfKurulum ile — grafikteki kodla aynı) —');
  const cek = (poiler, giris) => mtfKurulum({ b5: T.b5, b15: T.b15, b30: T.b30, poi: poiler }, { choch: 'son', poiTur: 'OB', giris, hedef: '2R' }).islemler;
  const P1 = { bars: T.b60, sec: 3600, ad: '1H' }, P4 = { bars: T.b240, sec: 14400, ad: '4H' };
  yaz('Ç son 1H OB 0.618 → 2R (çekirdek)', cek([P1], '0.618'));
  yaz('Ç son 4H OB OB → 2R (çekirdek)', cek([P4], 'OB'));
  yaz('Ç son 1H+4H OB 0.618 → 2R (birleşik)', cek([P1, P4], '0.618'));
  yaz('Ç son 1H+4H OB OB → 2R (birleşik)', cek([P1, P4], 'OB'));
  console.log('— MODEL B: Wyckoff spring/upthrust (1H aralık, 5m tetik) —');
  for (const giris of ['piyasa', 'limit']) for (const hedef of ['orta', 'karsi']) for (const htf of ['yok', 'trend']) {
    yaz(`B spring ${giris} hedef ${hedef} htf ${htf}`, modelB(T, { giris, hedef, htf }));
  }
  console.log(`\n${sonuc.length} varyant. Tek bir varyantın sınamada t > 1,65 çıkması şans olabilir; çoklu test eşiği ≈ |t| > 3,0.`);
  writeFileSync(join(KOK, 'data', 'results', 'mtf-strateji-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), maliyet: BP, sonuc }, null, 2));
}
main();
