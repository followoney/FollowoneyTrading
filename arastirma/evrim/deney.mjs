// Avida + Tierra deneyi: aynı gerçek kayıtta (45 dk birleşik defter çerçevesi) üç popülasyon, aynı başlangıç genomlarıyla:
//   evrim       seçilim gerçek görev başarısına göre (Avida ödülü + Tierra ekonomisi)
//   secilimsiz  aynı hücreler öğrenir, ama doğum/ölüm yok (yalnız öğrenmenin katkısı)
//   karisik     aynı doğum/ölüm ekonomisi, ama seçilim ödülü rastgele etiketle (bilgisiz seçilim = şans kontrolü)
// Ölçü her popülasyonda aynı: GERÇEK etiketlere göre bilgi kazancı (bit/tahmin), görev görev ve zaman dilimi dilimi.
// Evrim gerçek yapı bulduysa: evrim > secilimsiz ve evrim > karisik, özellikle son dilimlerde.
// Kullanım: node arastirma/evrim/deney.mjs [--tohum 1,2,3] [--cerceve cerceveler.jsonl.gz] [--en 10676]
// Süreç kendini "normalin altı" önceliğe alır: canlı servisleri aç bırakmaz.
import { createReadStream, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import os from 'node:os';
try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* */ }

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), KLASOR = join(KOK, 'veri', 'defter_kayit');
const arg = (ad, v) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : v; };
const yol = arg('cerceve', join(KLASOR, readdirSync(KLASOR).filter((f) => f.startsWith('cerceveler_')).sort().pop()));
const TOHUM = arg('tohum', '1').split(',').map(Number), EN = +arg('en', Infinity), DILIM = 4;
// takas: adil şans kontrolü (seçilim ödülü popülasyonun gerçek ödüllerinden rastgele biri); karisik: eski, yanlı kontrol
const KIPLER = arg('kip', 'evrim,secilimsiz,takas,karisik').split(',');
const yukle = (d, ad) => new Function(readFileSync(join(KOK, 'aggr', 'hucre', d), 'utf8') + ';return ' + ad + ';')();
const HUCRE = yukle('hucre.js', 'HUCRE'), EVRIM = yukle('evrim.js', 'EVRIM');
const GOREV = EVRIM.GOREVLER.map((g) => g.kod);

const cer = [];
for await (const l of createInterface({ input: createReadStream(yol).pipe(zlib.createGunzip()), crlfDelay: Infinity })) { try { cer.push(JSON.parse(l)); } catch { /* */ } if (cer.length >= EN) break; }
console.log('çerçeve', cer.length, 'süre dk', ((cer[cer.length - 1].t - cer[0].t) / 60000).toFixed(1));

function istatistik(kayit, Vbas, Vson, kadans) {
  // bit/tahmin ve yaklaşık SE: üst üste binen tahminler bağımsız değil; etkin örneklem = Σ kadans/H
  const o = {};
  for (const g of [...GOREV, 'hepsi']) {
    const x = kayit.filter((k) => k[0] >= Vbas && k[0] < Vson && (g === 'hepsi' || k[1] === g));
    if (!x.length) { o[g] = { n: 0 }; continue; }
    const m = x.reduce((s, k) => s + k[2], 0) / x.length, sd = Math.sqrt(x.reduce((s, k) => s + (k[2] - m) ** 2, 0) / x.length);
    const nE = x.reduce((s, k) => s + Math.min(1, kadans / k[3]), 0);
    o[g] = { n: x.length, bit: m, se: sd / Math.sqrt(Math.max(1, nE)) };
  }
  return o;
}

const sonuc = { cerceve_dosyasi: yol.split(/[\\/]/).pop(), cerceve: cer.length, tohumlar: TOHUM, ayar: EVRIM.VARSAYILAN, kosu: [] };
const t0 = Date.now();
for (const tohum of TOHUM) {
  for (const kip of KIPLER) {
    const P = EVRIM.Populasyon(HUCRE, { kip, tohum }), anlik = [];
    cer.forEach((c, i) => {
      EVRIM.cerceve(P, c);
      if (i % 500 === 0 || i === cer.length - 1) {
        const ns = P.org.noron, say = Object.fromEntries(GOREV.map((g) => [g, ns.filter((n) => n.ev.gorev === g).length]));
        const ort = (f) => ns.reduce((s, n) => s + f(n), 0) / ns.length;
        anlik.push({ i, V: P.org.V, N: ns.length, say, H_ort: ort((n) => n.g.H), nesil_ort: ort((n) => n.ev.nesil), nesil_en: P.nesilEn, enerji_ort: ort((n) => n.ev.enerji) });
      }
    });
    const Vson = P.org.V, dilim = [];
    for (let d = 0; d < DILIM; d++) dilim.push(istatistik(P.kayitlar, Vson * d / DILIM, Vson * (d + 1) / DILIM, P.a.kadans));
    const ns = P.org.noron, med = (f, g) => { const x = ns.filter((n) => n.ev.gorev === g).map(f).sort((a, b) => a - b); return x.length ? x[Math.floor(x.length / 2)] : null; };
    const genom = Object.fromEntries(GOREV.map((g) => [g, { sayi: ns.filter((n) => n.ev.gorev === g).length, H: med((n) => n.g.H, g), b0: med((n) => n.g.b0, g), b1: med((n) => n.g.b1, g), eta: med((n) => n.g.eta, g) }]));
    const k = { tohum, kip, sayac: P.sayac, nesil_en: P.nesilEn, dilim, son_yari: istatistik(P.kayitlar, Vson / 2, Infinity, P.a.kadans), anlik, genom };
    sonuc.kosu.push(k);
    const f = (x, n = 3) => x === undefined || x === null || !isFinite(x) ? '—' : (x >= 0 ? '+' : '') + x.toFixed(n);
    console.log(`tohum ${tohum} ${kip.padEnd(10)} doğum ${P.sayac.dogum} ölüm ${P.sayac.olum} biçilen ${P.sayac.bicilen} göçmen ${P.sayac.gocmen} en çok nesil ${P.nesilEn} · ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
    console.log('   son yarı bit/tahmin: ' + [...GOREV, 'hepsi'].map((g) => `${g} ${f(k.son_yari[g].bit)}±${k.son_yari[g].se ? k.son_yari[g].se.toFixed(3) : '—'} (n ${k.son_yari[g].n})`).join(' | '));
    console.log('   dilimler (hepsi): ' + dilim.map((d) => f(d.hepsi.bit)).join(' → ') + ' · son görev dağılımı ' + JSON.stringify(anlik[anlik.length - 1].say));
  }
}
// eşleşmiş karşılaştırma: aynı tohum = aynı başlangıç genomları; fark tohum tohum alınır, t = ort / (sd/√n)
const bul = (tohum, kip) => sonuc.kosu.find((k) => k.tohum === tohum && k.kip === kip);
sonuc.eslesmis = {};
for (const [a, b] of [['evrim', 'takas'], ['evrim', 'secilimsiz'], ['takas', 'secilimsiz']]) {
  if (!KIPLER.includes(a) || !KIPLER.includes(b)) continue;
  for (const g of ['hepsi', 'cek', 'hiz']) {
    const d = TOHUM.map((t) => (bul(t, a).son_yari[g].bit ?? NaN) - (bul(t, b).son_yari[g].bit ?? NaN)).filter(Number.isFinite);
    const m = d.reduce((s, x) => s + x, 0) / d.length, sd = Math.sqrt(d.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, d.length - 1));
    const kazanan = d.filter((x) => x > 0).length;
    sonuc.eslesmis[`${a}-${b}:${g}`] = { n: d.length, fark_ort: m, sd, t: m / (sd / Math.sqrt(d.length)), olumlu_tohum: kazanan, farklar: d };
    console.log(`eşleşmiş ${a} − ${b} [${g}]: ort ${m >= 0 ? '+' : ''}${m.toFixed(4)} bit, sd ${sd.toFixed(4)}, t ${(m / (sd / Math.sqrt(d.length))).toFixed(2)}, ${kazanan}/${d.length} tohumda pozitif`);
  }
}
for (const kip of KIPLER) {
  const yak = TOHUM.filter((t) => { const s = bul(t, kip).anlik.at(-1); const en = Math.max(...Object.values(s.say)); return en / s.N >= 0.8; }).length;
  console.log(`${kip}: ${yak}/${TOHUM.length} tohumda popülasyonun ≥ %80'i tek göreve yakınsadı`);
  sonuc['yakinsama_' + kip] = yak;
}
sonuc.hesap_sn = (Date.now() - t0) / 1000;
mkdirSync(join(KOK, 'arastirma', 'evrim', 'sonuclar'), { recursive: true });
writeFileSync(join(KOK, 'arastirma', 'evrim', 'sonuclar', 'deney_' + TOHUM.join('-') + '.json'), JSON.stringify(sonuc, null, 1));
console.log('yazıldı · toplam', sonuc.hesap_sn.toFixed(0), 'sn');
