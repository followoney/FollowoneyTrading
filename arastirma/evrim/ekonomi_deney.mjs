// Dolar ekonomisi deneyi: v3 hücreleri, "likidite hedefi" görevi (fiyat önce üstteki mi alttaki en büyük likiditeye mi gider),
// ödül = seçilen tarafın likiditesinin %0,001'i (yanlışsa kayıp). Kriptobiyoz, onarım, kemotaksis, kalabalık bedeli açık.
// Evrim (kendi kârıyla seçilim) ile takas (aynı anda başka bir bahsin kârıyla seçilim = adil şans) karşılaştırılır.
// KÂĞIT ÜSTÜ: emir yok, gerçek para yok. Kullanım: node arastirma/evrim/ekonomi_deney.mjs [--tohum 1,2,3] [--N 32]
import { createReadStream, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import os from 'node:os';
try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* */ }
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), KLASOR = join(KOK, 'veri', 'defter_kayit');
const arg = (ad, v) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : v; };
const yol = arg('cerceve', join(KLASOR, readdirSync(KLASOR).filter((f) => f.startsWith('cerceveler_2')).sort().pop()));
const TOHUM = arg('tohum', '1,2,3').split(',').map(Number), N = +arg('N', 32);
const yukle = (d, ad) => new Function(readFileSync(join(KOK, 'aggr', 'hucre', d), 'utf8') + ';return ' + ad + ';')();
const ILKEL = yukle('ilkeller.js', 'ILKEL'), H3 = yukle('hucre3.js', 'HUCRE3'), EVRIM = yukle('evrim.js', 'EVRIM'); H3.bagla(ILKEL);
const cer = [];
for await (const l of createInterface({ input: createReadStream(yol).pipe(zlib.createGunzip()), crlfDelay: Infinity })) { try { cer.push(JSON.parse(l)); } catch { /* */ } }
console.log('çerçeve', cer.length, yol.split(/[\\/]/).pop());
const sonuc = { kosu: [] };
for (const tohum of TOHUM) for (const kip of ['evrim', 'takas']) {
  const P = EVRIM.Populasyon(H3, { N, tohum, kip, ...EVRIM.EKONOMI_DOLAR });
  const yari = Math.floor(cer.length / 2); let kar2 = 0, kar1 = 0;
  cer.forEach((c, i) => { const once = P.kar ? P.kar.toplam : 0; EVRIM.cerceve(P, c); const d = (P.kar ? P.kar.toplam : 0) - once; if (i >= yari) kar2 += d; else kar1 += d; });
  const k = P.kayitlar.filter((r) => r[1] === 'hedef'), Vs = P.org.V / 2, s2 = k.filter((r) => r[0] >= Vs), bit = s2.reduce((a, r) => a + r[2], 0) / Math.max(1, s2.length);
  const servet = P.org.noron.map((n) => n.ev.enerji).sort((a, b) => a - b);
  const r = { tohum, kip, bit_son_yari: bit, n: s2.length, kar_ilk_yari: kar1, kar_son_yari: kar2, isabet: P.kar ? P.kar.isabet / Math.max(1, P.kar.bahis) : null, bahis: P.kar ? P.kar.bahis : 0, sayac: P.sayac, N_son: P.org.noron.length, nesil: P.nesilEn, servet_medyan: servet[servet.length >> 1], uyuyan: P.org.noron.filter((n) => n.ev.uyku).length };
  sonuc.kosu.push(r);
  console.log(`tohum ${tohum} ${kip.padEnd(6)} bit ${bit >= 0 ? '+' : ''}${bit.toFixed(4)} (n ${s2.length}) · isabet ${(100 * r.isabet).toFixed(1)}% (${r.bahis} bahis) · kâğıt kâr ilk yarı $${kar1.toFixed(0)} son yarı $${kar2.toFixed(0)} · doğum ${P.sayac.dogum} ölüm ${P.sayac.olum} biçilen ${P.sayac.bicilen} göçmen ${P.sayac.gocmen} uyku ${P.sayac.uyku || 0} uyanma ${P.sayac.uyanma || 0} onarım ${P.sayac.onarim || 0} kemotaksis ${P.sayac.kemo || 0} · N ${r.N_son} (uyuyan ${r.uyuyan}) nesil ${P.nesilEn} servet medyan $${r.servet_medyan.toFixed(0)}`);
}
for (const alan of ['bit_son_yari', 'kar_son_yari']) {
  const d = TOHUM.map((t) => sonuc.kosu.find((k) => k.tohum === t && k.kip === 'evrim')[alan] - sonuc.kosu.find((k) => k.tohum === t && k.kip === 'takas')[alan]);
  const m = d.reduce((a, x) => a + x, 0) / d.length, sd = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, d.length - 1));
  console.log(`eşleşmiş evrim − takas [${alan}]: ort ${m.toFixed(4)}, t ${(m / (sd / Math.sqrt(d.length))).toFixed(2)}, ${d.filter((x) => x > 0).length}/${d.length} pozitif`);
}
mkdirSync(join(KOK, 'arastirma', 'evrim', 'sonuclar'), { recursive: true });
writeFileSync(join(KOK, 'arastirma', 'evrim', 'sonuclar', 'ekonomi_' + TOHUM.join('-') + '.json'), JSON.stringify(sonuc, null, 1));
