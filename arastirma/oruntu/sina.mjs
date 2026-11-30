// SINAV KOŞUCUSU — örüntü makinesini (aggr/engine/oruntu.js) bütün veri havuzunda çalıştırır, her modelin karnesini çıkarır.
// ÖN KAYIT (2026-11-29, sonuçlardan ÖNCE yazıldı; ayar değişmez):
//   Model kuralları ve ayarları BTC / ETH / SOL'ün son 1 yılında (2025-11-29 → 2026-11-29) seçildi = İÇ ÖRNEK (bilgi amaçlı).
//   Asıl sınav DIŞ ÖRNEK: (a) ZAMAN — aynı 3 coinin önceki yılı; (b) COİN — havuzdaki öbür coinlerin bütün geçmişi.
//   GEÇME ölçütü (dış örnekte, masraf sonrası): ortalama R > 0 ve t ≥ 2; iki yılın ikisinde de artı; en az 10 işlemi olan
//   coinlerin yarıdan fazlasında artı. Biri tutmazsa model GEÇMEDİ sayılır.
//   Isınma: her serinin ilk 1000 mumunda kurulan işlemler sayılmaz (yapı basamakları oturana kadar).
//   Üst dilim yönü (kullanıcının eşlemesi): 5d ← 1s, 15d ← 4s, 1s ← 1g; üst dilim mumu ancak KAPANINCA okunur (geleceğe bakmaz).
// Kullanım: node arastirma/oruntu/sina.mjs [BTCUSDT,ETHUSDT,...] → konsolda karne + arastirma/oruntu/karne.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAVUZ, DILIM, oku, btcBt, ustSeriler, seriKos } from '../../tarama/oruntu/ortak.mjs';
const BU = dirname(fileURLToPath(import.meta.url));
const IC_COIN = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], IC_BAS = Date.parse('2025-11-29T16:15:00Z') / 1000, ISINMA = 1000;
const liste = process.argv[2] ? process.argv[2].split(',') : JSON.parse(readFileSync(join(HAVUZ, 'liste.json'), 'utf8'));
// Wyckoff olay başarısı (işlemden bağımsız): olaydan sonra fiyat, aralık dibine dönmeden üst + 1 aralık boyuna ulaşıyor mu?
function basari(l, i0, ust, alt, h, d) { for (let j = i0 + 1; j < Math.min(l.length, i0 + 1000); j++) { const b = l[j]; if (d > 0 ? b.l < alt : b.h > alt) return 0; if (d > 0 ? b.h >= ust + h : b.l <= ust - h) return 1; } return 0; }

const BTC_BT = btcBt(oku('BTCUSDT', '1h'));
const ISLEM = [], OLAY = [], t0 = Date.now(); let mum = 0;
for (const c of liste) {
  const h1 = oku(c, '1h'); if (!h1) { console.log(c, 'veri yok, atlandı'); continue; }
  const ustS = ustSeriler(h1);
  for (const [d, sn] of Object.entries(DILIM)) {
    const l = d === '1h' ? h1 : oku(c, d); if (!l || l.length < ISINMA * 2) continue;
    const mak = seriKos(l, d, ustS, BTC_BT, liste.indexOf(c));
    mum += l.length;
    const grup = (t) => IC_COIN.includes(c) ? (t >= IC_BAS ? 'ic' : 'disZaman') : 'disCoin';
    for (const s of mak.sonuclar) if (s.kur >= ISINMA) ISLEM.push({ model: s.model, c, d, n: s.n, yon: s.yon, t: s.t, kapT: l[s.kap].t, R: s.R, net: s.net, rr: s.rr, stopYuzde: s.risk / s.giris, grup: grup(s.t), ek: s.ek });
    // b: Wyckoff'ta bozulma çizgisi spring dibi (kontrolde SC dibi). bEs: EŞİT GEOMETRİ — ikisinde de SC dibi (aralık altı);
    // spring dibi aralığın altında olduğundan b, Wyckoff'a yalnız geometriden pay verir; asıl karşılaştırma bEs ile yapılır.
    for (const k of mak.kurulumlar) if (k.model === 'wyckoff' && k.i >= ISINMA) { const h = k.ek.h; OLAY.push({ tip: 'wyckoff', c, d, t: k.t, grup: grup(k.t), b: basari(l, k.i, k.giris, k.stop, h, k.yon), bEs: basari(l, k.i, k.giris, k.ek.alt, h, k.yon) }); }
    for (const o of mak.olaylar) if (o.model === 'wyckoff' && o.ad === 'kontrol' && o.i >= ISINMA) { const b0 = basari(l, o.i, o.es.ust, o.es.alt, o.es.h, o.yon); OLAY.push({ tip: 'kontrol', c, d, t: o.t, grup: grup(o.t), b: b0, bEs: b0, st: o.es.adim === 2 }); }
    process.stdout.write(`\r${c} ${d} tamam · ${ISLEM.length} işlem · ${((Date.now() - t0) / 1000).toFixed(0)} sn      `);
  }
}
console.log(`\n${liste.length} coin, ${(mum / 1e6).toFixed(2)} milyon mum, ${((Date.now() - t0) / 1000).toFixed(0)} sn\n`);

const ozet = (A, al = 'net') => { const R = A.map((x) => x[al]), n = R.length; if (!n) return { n: 0 }; const m = R.reduce((a, b) => a + b, 0) / n, v = n > 1 ? R.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0; return { n, ort: m, t: v > 0 ? m / Math.sqrt(v) * Math.sqrt(n) : NaN, kaz: R.filter((x) => x > 0).length / n, top: m * n }; };
const yaz = (o) => o.n ? `${o.ort >= 0 ? '+' : ''}${o.ort.toFixed(3)}R t ${o.t.toFixed(2).padStart(5)} n ${String(o.n).padStart(5)} kazanma %${(100 * o.kaz).toFixed(0)}` : 'n 0';
function dusus(A) { let s = 0, tepe = 0, dd = 0; A.slice().sort((a, b) => a.kapT - b.kapT).forEach((x) => { s += x.net; tepe = Math.max(tepe, s); dd = Math.max(dd, tepe - s); }); return dd; }
const YIL = Date.now() / 1000 - 365 * 86400, KARNE = {};
for (const model of [...new Set(ISLEM.map((x) => x.model))].filter((x) => !/^akis/.test(x))) {
  const M = ISLEM.filter((x) => x.model === model), DIS = M.filter((x) => x.grup !== 'ic');
  console.log('═'.repeat(100) + '\n' + model.toUpperCase() + '  (her işlemde 1R risk; masraf: limit %0,02, stop ve süre çıkışı %0,07)');
  for (const [g, ad] of [['ic', 'İÇ ÖRNEK (ayarların seçildiği yer, BTC/ETH/SOL son yıl)'], ['disZaman', 'DIŞ · ZAMAN (BTC/ETH/SOL önceki yıl)'], ['disCoin', 'DIŞ · COİN (öbür coinler)']]) {
    const G = M.filter((x) => x.grup === g); console.log(`  ${ad.padEnd(58)} NET ${yaz(ozet(G))} | BRÜT ${yaz(ozet(G, 'R'))}`);
  }
  const od = ozet(DIS), y1 = ozet(DIS.filter((x) => x.t < YIL)), y2 = ozet(DIS.filter((x) => x.t >= YIL));
  console.log(`  DIŞ ÖRNEK TOPLAM ${yaz(od)} | toplam ${od.n ? od.top.toFixed(1) : 0}R, en büyük düşüş ${dusus(DIS).toFixed(1)}R`);
  console.log(`    önceki yıl ${yaz(y1)}\n    son yıl    ${yaz(y2)}`);
  for (const d of Object.keys(DILIM)) console.log(`    ${d.padEnd(4)} ${yaz(ozet(DIS.filter((x) => x.d === d)))}`);
  for (const y of [1, -1]) console.log(`    ${y > 0 ? 'alış ' : 'satış'} ${yaz(ozet(DIS.filter((x) => x.yon === y)))}`);
  for (const n of [1, 2]) console.log(`    basamak ${n} ${yaz(ozet(DIS.filter((x) => x.n === n)))}`);
  const coinler = [...new Set(DIS.map((x) => x.c))].map((c) => ({ c, o: ozet(DIS.filter((x) => x.c === c)) })).filter((x) => x.o.n >= 10), arti = coinler.filter((x) => x.o.ort > 0).length;
  console.log(`    coin: ${arti}/${coinler.length} artıda (≥10 işlemli) → ` + coinler.sort((a, b) => b.o.ort - a.o.ort).map((x) => `${x.c.replace('USDT', '')} ${x.o.ort >= 0 ? '+' : ''}${x.o.ort.toFixed(2)}(${x.o.n})`).join(' '));
  const aylar = {}; DIS.forEach((x) => { const a = new Date(x.t * 1000).toISOString().slice(0, 7); aylar[a] = (aylar[a] || 0) + x.net; }); const ay = Object.values(aylar);
  console.log(`    aylar: ${ay.filter((x) => x > 0).length}/${ay.length} ay artıda`);
  const gecti = od.n > 0 && od.ort > 0 && od.t >= 2 && y1.n && y1.ort > 0 && y2.n && y2.ort > 0 && arti > coinler.length / 2;
  console.log(`  KARAR (ön kayıtlı ölçüt): ${gecti ? 'GEÇTİ' : 'GEÇMEDİ'}`);
  KARNE[model] = { ic: ozet(M.filter((x) => x.grup === 'ic')), disZaman: ozet(M.filter((x) => x.grup === 'disZaman')), disCoin: ozet(M.filter((x) => x.grup === 'disCoin')), dis: od, oncekiYil: y1, sonYil: y2, dusus: dusus(DIS), coinArti: arti, coinSay: coinler.length, gecti };
}
// KALICI AKIŞ — tarama kurallarının örüntü makinesindeki birebir taşıması. UYARI: kurallar 2024-07 sonrası bütün coinlerde
// geliştirildi; bu havuz o dönemle çakışır → bu bir TEKRAR ÖLÇÜMÜDÜR, temiz sınav değil (temiz sınav: 2020–22, geçti; bir de ileriye kayıt).
if (ISLEM.some((x) => /^akis/.test(x.model))) {
  const welch = (A, B) => { const m = (X) => X.reduce((p, q) => p + q, 0) / X.length, v = (X, o) => X.reduce((p, q) => p + (q - o) ** 2, 0) / (X.length - 1); if (A.length < 2 || B.length < 2) return { f: NaN, t: NaN }; const ma = m(A), mb = m(B); return { f: ma - mb, t: (ma - mb) / Math.sqrt(v(A, ma) / A.length + v(B, mb) / B.length) }; };
  console.log('═'.repeat(100) + '\nKALICI AKIŞ (1 saatlik; havuz kuralların geliştirme dönemiyle çakışıyor → tekrar ölçümü)');
  for (const [kod, kon] of [['akisToplama', 'akisRastgeleAL'], ['akisDagitim', 'akisRastgeleSAT']]) {
    const M = ISLEM.filter((x) => x.model === kod), K = ISLEM.filter((x) => x.model === kon), o = ozet(M), w = welch(M.map((x) => x.net), K.map((x) => x.net));
    console.log(`  ${kod.padEnd(12)} NET ${yaz(o)} | BRÜT ${yaz(ozet(M, 'R'))} | toplam ${o.n ? o.top.toFixed(1) : 0}R, en büyük düşüş ${dusus(M).toFixed(1)}R`);
    console.log(`    kontrol (${kon}) NET ${yaz(ozet(K))} → fark ${w.f >= 0 ? '+' : ''}${(w.f || 0).toFixed(3)}R t ${(w.t || 0).toFixed(2)}`);
    for (const [a, b] of [['2024-11', '2025-11'], ['2025-11', '2026-12']]) { const X = M.filter((x) => { const g = new Date(x.t * 1000).toISOString().slice(0, 7); return g >= a && g < b; }); console.log(`    ${a} → ${b}  ${yaz(ozet(X))}`); }
    const coin = [...new Set(M.map((x) => x.c))].map((c) => ({ c, o: ozet(M.filter((x) => x.c === c)) })), arti = coin.filter((x) => x.o.ort > 0).length;
    console.log(`    coin: ${arti}/${coin.length} artıda → ` + coin.sort((a, b) => b.o.ort - a.o.ort).map((x) => `${x.c.replace('USDT', '')} ${x.o.ort >= 0 ? '+' : ''}${x.o.ort.toFixed(2)}(${x.o.n})`).join(' '));
    KARNE[kod] = { hepsi: o, kontrol: ozet(K), fark: w, coinArti: arti, coinSay: coin.length, not: 'geliştirme dönemiyle çakışık' };
  }
}
// DATA TARAFI ETKİSİ (ön kayıt 2026-11-30): emilimli süpürme − emilimsiz süpürme (aynı işlem kuralı), masraf sonrası R, Welch t.
// Etki "var" sayılması için dış örnekte fark > 0 ve t ≥ 2 olmalı.
{
  const welch = (A, B) => { const m = (X) => X.reduce((p, q) => p + q, 0) / X.length, v = (X, o) => X.reduce((p, q) => p + (q - o) ** 2, 0) / (X.length - 1); if (A.length < 2 || B.length < 2) return { f: NaN, t: NaN }; const ma = m(A), mb = m(B); return { f: ma - mb, t: (ma - mb) / Math.sqrt(v(A, ma) / A.length + v(B, mb) / B.length) }; };
  const sec = (kod, f) => ISLEM.filter((x) => x.model === kod && f(x)).map((x) => x.net);
  if (ISLEM.some((x) => x.model === 'supurmeEmilim')) {
    console.log('\nDATA TARAFI ETKİSİ — emilimli süpürme vs emilimsiz süpürme (masraf sonrası R)');
    const satir = (ad, f) => { const A = sec('supurmeEmilim', f), B = sec('supurmeKontrol', f), w = welch(A, B), o = (X) => X.length ? (X.reduce((p, q) => p + q, 0) / X.length) : NaN; console.log(`  ${ad.padEnd(34)} emilim ${o(A) >= 0 ? '+' : ''}${o(A).toFixed(3)}R (n ${A.length})  kontrol ${o(B) >= 0 ? '+' : ''}${o(B).toFixed(3)}R (n ${B.length})  fark ${w.f >= 0 ? '+' : ''}${w.f.toFixed(3)} t ${w.t.toFixed(2)}`); return w; };
    satir('iç örnek', (x) => x.grup === 'ic');
    const w = satir('DIŞ ÖRNEK', (x) => x.grup !== 'ic');
    for (const d of Object.keys(DILIM)) satir('   ' + d, (x) => x.grup !== 'ic' && x.d === d);
    for (const n of [1, 2]) satir('   basamak ' + n, (x) => x.grup !== 'ic' && x.n === n);
    satir('   korunan seviye (CHoCH seviyesi)', (x) => x.grup !== 'ic' && x.ek && x.ek.choch);
    satir('   BOS seviyesi', (x) => x.grup !== 'ic' && x.ek && !x.ek.choch);
    console.log('  KARAR (ön kayıtlı): data tarafı etkisi ' + (w.f > 0 && w.t >= 2 ? 'VAR' : 'YOK'));
  }
}
if (OLAY.length) {
  const W = OLAY.filter((x) => x.tip === 'wyckoff'), K = OLAY.filter((x) => x.tip === 'kontrol');
  const K2 = K.filter((x) => x.st);
  for (const [al, baslik] of [['b', 'bozulma çizgisi: Wyckoff spring dibi, kontrol SC dibi (geometri Wyckoff lehine)'], ['bEs', 'EŞİT GEOMETRİ: ikisinde de SC dibi (adil karşılaştırma)']]) {
    const yz = (A) => A.length ? `%${(100 * A.filter((x) => x[al]).length / A.length).toFixed(1)} (${A.filter((x) => x[al]).length}/${A.length})` : '-';
    console.log('\nWYCKOFF OLAY BAŞARISI (+1 aralık boyu, bozulmadan) — ' + baslik);
    for (const g of ['ic', 'disZaman', 'disCoin']) console.log(`  ${g.padEnd(9)} Wyckoff ${yz(W.filter((x) => x.grup === g)).padEnd(20)} kontrol ${yz(K.filter((x) => x.grup === g))}`);
    const wd = W.filter((x) => x.grup !== 'ic'), kd = K.filter((x) => x.grup !== 'ic'), p1 = wd.filter((x) => x[al]).length / wd.length, p2 = kd.filter((x) => x[al]).length / kd.length, p = (wd.filter((x) => x[al]).length + kd.filter((x) => x[al]).length) / (wd.length + kd.length);
    console.log(`  dış örnek fark: ${(100 * (p1 - p2)).toFixed(1)} puan, z = ${((p1 - p2) / Math.sqrt(p * (1 - p) * (1 / wd.length + 1 / kd.length))).toFixed(2)}`);
    for (const d of Object.keys(DILIM)) { const a = wd.filter((x) => x.d === d), k = kd.filter((x) => x.d === d); console.log(`    ${d.padEnd(4)} Wyckoff ${yz(a).padEnd(20)} kontrol ${yz(k)}`); }
    // aynı aşama kontrolü: ST'den SONRA gelen spring'siz kırılımlar (aralık Wyckoff kadar olgun, tek fark spring)
    const k2 = K2.filter((x) => x.grup !== 'ic'), q2 = k2.filter((x) => x[al]).length / k2.length, pp = (wd.filter((x) => x[al]).length + k2.filter((x) => x[al]).length) / (wd.length + k2.length);
    console.log(`  aynı aşama kontrolü (ST sonrası, spring'siz): ${yz(k2)} → fark ${(100 * (p1 - q2)).toFixed(1)} puan, z = ${((p1 - q2) / Math.sqrt(pp * (1 - pp) * (1 / wd.length + 1 / k2.length))).toFixed(2)}`);
  }
}
writeFileSync(join(BU, 'karne.json'), JSON.stringify({ tarih: new Date().toISOString(), coinler: liste, karne: KARNE, islemler: ISLEM.map(({ ek, ...x }) => x) }));
