// Piyasa yapısı motorlarını ve yapıya dayalı giriş modelini GERÇEK veride sınar.
// Veri: Binance BTCUSDT USDⓈ-M 1m (resmî arşiv, ~12 ay), istenen zaman dilimlerine yeniden örneklenir.
//
// A) YAPI KALİTESİ — aynı veride üç motor:
//    LuxAlgo salınım (50), LuxAlgo iç yapı (5), LIE Yapı (ATR zigzag, k = 1,5 / 2 / 3).
//    Ölçüler: salınımın kaç mum SONRA kesinleştiği (gecikme), 1000 mumda kırılım ve trend dönüşü (CHoCH) sayısı,
//    kırılım sağlığı = kırılımdan sonra 50 mum içinde fiyat kırılım yönünde 1 ATR ilerledi mi, yoksa önce
//    kapanışla kırılan seviyenin gerisine mi döndü (sahte kırılım).
// B) GİRİŞ MODELİ "Dönüş" (parametreler önceden sabit, bu veride ARANMADI):
//    4H yapı trendi yukarıyken grafik zaman diliminde geri çekilme biter ve CHoCH yukarı olur -> LONG (tersi SHORT).
//    Giriş: CHoCH mumunun kapanışı (piyasa emri). Stop: geri çekilmenin dibi (korunan dip) - 0,1 ATR.
//    Hedef: 2R ya da 4H'nin süpürülmemiş en yakın likiditesi (BSL/SSL; R < 1,5 ise işlem yok).
//    İndirim filtresi: geri çekilme dibi 4H işlem aralığının alt yarısında (LONG) / tepesi üst yarısında (SHORT).
//    Risk 40 bp'den küçükse işlem yok (gidiş-dönüş maliyet ~12 bp riskin %30'unu geçmesin).
//    En fazla 100 mum tutulur. Aynı mumda hem stop hem hedef: stop sayılır (temkinli).
// Maliyet (OKX VIP0): giriş piyasa 5 bp + 1 bp kayma; hedef limit 2 bp; stop/zaman 5 bp + 1 bp.
//
// Kullanım: node replay/yapi_testi.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { bir1m, ornekle } from './smc_strateji_testi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Yapi } = motoruYukle();
const { SMC, OTE } = await import('./eski/smc.mjs');

function atrDizi(bars, N = 50) {
  const out = []; let atr = null, top = 0, pc = null;
  bars.forEach((b, i) => {
    const tr = pc === null ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc));
    pc = b.c;
    if (i < N) { top += tr; atr = top / (i + 1); } else atr = (atr * (N - 1) + tr) / N;
    out.push(atr);
  });
  return out;
}

/** kırılım sağlığı: 50 mum içinde +1 ATR ilerleme, kapanışla seviyenin gerisine dönmeden önce */
function saglik(bars, atr, kirilimlar) {
  let iyi = 0, sahte = 0, belirsiz = 0;
  for (const k of kirilimlar) {
    const i = k.i, c = bars[i].c, hedef = c + k.yon * atr[i];
    let sonuc = 0;
    for (let j = i + 1; j < Math.min(bars.length, i + 51); j++) {
      const b = bars[j];
      if (k.yon > 0 ? b.h >= hedef : b.l <= hedef) { sonuc = 1; break; }
      if (k.yon > 0 ? b.c < k.p : b.c > k.p) { sonuc = -1; break; }
    }
    if (sonuc > 0) iyi++; else if (sonuc < 0) sahte++; else belirsiz++;
  }
  const n = kirilimlar.length;
  return { n, iyi: n ? iyi / n : null, sahte: n ? sahte / n : null, belirsiz: n ? belirsiz / n : null };
}

function luxKirilimlar(bars, ic) {
  const s = new SMC(), o = s.opts({ smcSwingUzunluk: 50, smcIc: true, smcSwing: true });
  const out = []; let ev = 0;
  bars.forEach((b, i) => {
    s.step(b, o);
    while (ev < s.events.length) {
      const e = s.events[ev++];
      if (e.internal === ic) out.push({ i, yon: e.bull ? 1 : -1, p: e.price, tag: e.tag });
    }
    if (s.events.length > 40) { s.events.splice(0, 30); ev -= 30; }
  });
  return out;
}

function yapiKirilimlar(bars, k) {
  const y = new Yapi({ k });
  const gec = [];
  let son = 0;
  bars.forEach((b) => {
    y.step(b);
    for (; son < y.olaylar.length; son++) { const e = y.olaylar[son]; if (e.tip === 'salinim') gec.push(e.s.onayI - e.s.i); }
    if (y.olaylar.length > 300) { y.olaylar.splice(0, 200); son -= 200; }
  });
  gec.sort((a, b) => a - b);
  return { kir: y.kirilimlar.map((x) => ({ i: x.i, yon: x.yon, p: x.p, tag: x.tag })), gecikme: gec[gec.length >> 1] ?? null, yapi: y };
}

function yapiKalitesi(b1) {
  const satirlar = [];
  for (const dk of [15, 60, 240]) {
    const bars = ornekle(b1, dk), atr = atrDizi(bars);
    const ekle = (motor, kir, gecikme) => {
      // kirilimlar dizisi yalnız son 300'ü tutar; kalite için hepsini topladık
      const s = saglik(bars, atr, kir);
      satirlar.push({ tf: dk, motor, gecikme, kirilim1000: (kir.length / bars.length) * 1000, choch1000: (kir.filter((x) => x.tag === 'CHoCH').length / bars.length) * 1000, ...s });
    };
    ekle('Lux salınım 50', luxKirilimlar(bars, false), 50);
    ekle('Lux iç 5', luxKirilimlar(bars, true), 5);
    for (const [k, choch] of [[1.5, 'guclu'], [2, 'guclu'], [3, 'guclu'], [1.5, 'son'], [2, 'son'], [3, 'son']]) {
      const y = new Yapi({ k, choch }); const kir = []; const gec = []; let son = 0;
      bars.forEach((b) => {
        y.step(b);
        const x = y.sonKirilim;
        if (x && x.i === y.i) kir.push({ i: x.i, yon: x.yon, p: x.p, tag: x.tag });
        for (; son < y.olaylar.length; son++) { const e = y.olaylar[son]; if (e.tip === 'salinim') gec.push(e.s.onayI - e.s.i); }
        if (y.olaylar.length > 300) { y.olaylar.splice(0, 200); son -= 200; }
      });
      gec.sort((a, b) => a - b);
      ekle(`LIE ${choch} k=${k}`, kir, gec[gec.length >> 1]);
    }
  }
  return satirlar;
}

const MAL = { giris: 6, hedef: 2, stop: 6 };

function donusModeli(b1, dk, { hedefTur, indirim }) {
  const bars = ornekle(b1, dk), htfBars = ornekle(b1, 240), tfS = dk * 60;
  // 4H durumu: kapanış zamanı -> {trend, aralik, bsl, ssl}
  const hy = new Yapi({ k: 2 }); const htf = [];
  for (const b of htfBars) {
    hy.step(b);
    const lk = hy.likidite();
    htf.push({ kap: b.t + 14400, trend: hy.trend, aralik: hy.aralik(), bsl: lk.bsl.map((s) => s.p), ssl: lk.ssl.map((s) => s.p) });
  }
  const y = new Yapi({ k: 2 });
  const islemler = [];
  let poz = null, hi = -1;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    if (poz) {
      const uz = poz.yon > 0;
      const durdu = uz ? b.l <= poz.stop : b.h >= poz.stop;
      const hedefte = uz ? b.h >= poz.hedef : b.l <= poz.hedef;
      let cikis = null, tur = null;
      if (durdu) { cikis = poz.stop; tur = 'stop'; }
      else if (hedefte) { cikis = poz.hedef; tur = 'hedef'; }
      else if (i - poz.i >= 100) { cikis = b.c; tur = 'zaman'; }
      if (cikis !== null) {
        const risk = Math.abs(poz.giris - poz.stop), brut = uz ? cikis - poz.giris : poz.giris - cikis;
        const mbp = MAL.giris + (tur === 'hedef' ? MAL.hedef : MAL.stop);
        islemler.push({ t: poz.t, yon: poz.yon, R: brut / risk, Rnet: (brut - (mbp / 1e4) * poz.giris) / risk, riskBp: (risk / poz.giris) * 1e4, tur });
        poz = null;
      }
    }
    y.step(b);
    const yeni = y.sonKirilim && y.sonKirilim.i === i ? y.sonKirilim : null;
    if (poz || !yeni || yeni.tag !== 'CHoCH') continue;
    const tc = b.t + tfS;
    while (hi + 1 < htf.length && htf[hi + 1].kap <= tc) hi++;
    if (hi < 0) continue;
    const H = htf[hi];
    if (H.trend !== yeni.yon) continue;
    const kor = y.korunan, atr = y.atr;
    if (indirim) {
      if (!H.aralik) continue;
      if (yeni.yon > 0 ? !(kor.p <= H.aralik.eq) : !(kor.p >= H.aralik.eq)) continue;
    }
    const giris = b.c, stop = yeni.yon > 0 ? kor.p - 0.1 * atr : kor.p + 0.1 * atr;
    const risk = Math.abs(giris - stop);
    if (!(risk > 0) || (risk / giris) * 1e4 < 40) continue;
    let hedef;
    if (hedefTur === '2R') hedef = giris + yeni.yon * 2 * risk;
    else {
      const adaylar = (yeni.yon > 0 ? H.bsl.filter((p) => p > giris) : H.ssl.filter((p) => p < giris));
      if (!adaylar.length) continue;
      hedef = yeni.yon > 0 ? Math.min(...adaylar) : Math.max(...adaylar);
      if (Math.abs(hedef - giris) / risk < 1.5) continue;
    }
    poz = { yon: yeni.yon, giris, stop, hedef, i, t: b.t };
  }
  return islemler;
}


/** C) OTE'yi LIE Yapı kırılımlarıyla çalıştırır (aynı OTE sınıfı; yapı kaynağı değişir) */
function oteYapi(b1, dk) {
  const bars = ornekle(b1, dk);
  const y = new Yapi({ k: 2 }), ote = new OTE({ yapi: 'ic', hedef: 'tepe' });
  const uyum = { events: [], internalLow: { cur: null, last: null }, internalHigh: { cur: null, last: null } };
  bars.forEach((b, i) => {
    ote.oncesi(b, i);
    y.step(b);
    const x = y.sonKirilim;
    if (x && x.i === i) {
      if (x.yon > 0) uyum.internalLow.cur = y.korunan.p; else uyum.internalHigh.cur = y.korunan.p;
      uyum.events.push({ internal: true, bull: x.yon > 0, tag: x.tag });
    }
    ote.sonrasi(b, i, uyum);
  });
  return ote.trades.map((t) => ({ ...t, t: t.t }));
}

function ozet(tr, gunSay) {
  const n = tr.length;
  if (!n) return { n: 0 };
  const top = (a) => a.reduce((s, x) => s + x, 0);
  const Rn = tr.map((x) => x.Rnet), ort = top(Rn) / n;
  const sd = Math.sqrt(top(Rn.map((r) => (r - ort) ** 2)) / Math.max(1, n - 1));
  let eq = 0, tepe = 0, dd = 0;
  for (const r of Rn) { eq += r; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  const art = top(Rn.filter((r) => r > 0)), eks = -top(Rn.filter((r) => r <= 0));
  return { n, gunde: n / gunSay, isabet: Rn.filter((r) => r > 0).length / n, ortR_net: ort, t: sd > 0 ? ort / (sd / Math.sqrt(n)) : null, kf: eks > 0 ? art / eks : null, toplamR: top(Rn), maksDD: dd, ortRiskBp: top(tr.map((x) => x.riskBp)) / n };
}

function main() {
  const b1 = bir1m();
  const gunler = [...new Set(b1.map((b) => new Date(b.t * 1000).toISOString().slice(0, 10)))];
  const bolGun = Math.round(gunler.length / 2), bolme = Date.parse(gunler[bolGun] + 'T00:00:00Z') / 1000;
  const f = (x, d = 2) => (x === null || x === undefined || !isFinite(x) ? '  -  ' : x.toFixed(d));
  console.log(`Gerçek veri: Binance BTCUSDT 1m, ${gunler.length} gün (${gunler[0]} .. ${gunler.at(-1)})\n`);
  console.log('A) YAPI KALİTESİ');
  console.log('TF    motor              | gecikme(mum) | kırılım/1000 | CHoCH/1000 | sağlıklı  sahte  belirsiz');
  const A = yapiKalitesi(b1);
  for (const r of A) console.log(`${String(r.tf).padStart(3)}m  ${r.motor.padEnd(18)} | ${String(r.gecikme).padStart(12)} | ${f(r.kirilim1000, 1).padStart(12)} | ${f(r.choch1000, 1).padStart(10)} | ${(100 * r.iyi).toFixed(1).padStart(7)}% ${(100 * r.sahte).toFixed(1).padStart(5)}% ${(100 * r.belirsiz).toFixed(1).padStart(7)}%`);
  console.log('\nB) GİRİŞ MODELİ "Dönüş" (4H trend + grafik TF CHoCH)');
  console.log('TF   hedef     indirim | işlem  günde  isabet  ortR(net)     t     KF   topR  maksDD | 1.yarı ortR (n) | 2.yarı ortR (n)');
  const B = [];
  for (const dk of [5, 15, 60]) for (const hedefTur of ['2R', 'likidite']) for (const indirim of [true, false]) {
    const tr = donusModeli(b1, dk, { hedefTur, indirim });
    const a = ozet(tr, gunler.length), y1 = ozet(tr.filter((x) => x.t < bolme), bolGun), y2 = ozet(tr.filter((x) => x.t >= bolme), gunler.length - bolGun);
    B.push({ tf: dk, hedefTur, indirim, ...a, yari1: y1, yari2: y2 });
    console.log(`${String(dk).padStart(3)}m ${hedefTur.padEnd(9)} ${(indirim ? 'evet' : 'hayır').padEnd(7)} | ${String(a.n).padStart(5)} ${f(a.gunde, 2).padStart(6)} ${a.n ? (100 * a.isabet).toFixed(1).padStart(5) + '%' : '   - '} ${f(a.ortR_net, 3).padStart(9)} ${f(a.t).padStart(6)} ${f(a.kf).padStart(5)} ${f(a.toplamR, 1).padStart(6)} ${f(a.maksDD, 1).padStart(6)} | ${f(y1.ortR_net, 3).padStart(7)} (${String(y1.n ?? 0).padStart(3)}) | ${f(y2.ortR_net, 3).padStart(7)} (${String(y2.n ?? 0).padStart(3)})`);
  }
  console.log('\nC) OTE (%70,5 limit, hedef bacak tepesi) — yapı kaynağı LIE Yapı k=2');
  const C = [];
  for (const dk of [15, 60, 240]) {
    const tr = oteYapi(b1, dk);
    const a = ozet(tr, gunler.length), y1 = ozet(tr.filter((x) => x.t < bolme), bolGun), y2 = ozet(tr.filter((x) => x.t >= bolme), gunler.length - bolGun);
    C.push({ tf: dk, ...a, yari1: y1, yari2: y2 });
    console.log(`${String(dk).padStart(3)}m OTE-Yapı          | ${String(a.n).padStart(5)} ${f(a.gunde, 2).padStart(6)} ${a.n ? (100 * a.isabet).toFixed(1).padStart(5) + '%' : '   - '} ${f(a.ortR_net, 3).padStart(9)} ${f(a.t).padStart(6)} ${f(a.kf).padStart(5)} ${f(a.toplamR, 1).padStart(6)} ${f(a.maksDD, 1).padStart(6)} | ${f(y1.ortR_net, 3).padStart(7)} (${String(y1.n ?? 0).padStart(3)}) | ${f(y2.ortR_net, 3).padStart(7)} (${String(y2.n ?? 0).padStart(3)})`);
  }
  console.log(`\nNot: B'de ${B.length}, C'de ${C.length} varyant. Çoklu test eşiği (Bonferroni, %5): |t| > 3,0.`);
  mkdirSync(join(KOK, 'data', 'results'), { recursive: true });
  writeFileSync(join(KOK, 'data', 'results', 'yapi-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), kaynak: 'Binance BTCUSDT 1m (resmî arşiv)', gunler: [gunler[0], gunler.at(-1)], maliyet: MAL, yapiKalitesi: A, donusModeli: B, oteYapi: C }, null, 2));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
export { yapiKirilimlar, donusModeli };
