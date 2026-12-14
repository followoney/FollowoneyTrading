// Kademe çekirdeği (engine/kademe-cekirdek.js, v51): balina, çekilen / yenilen duvar, 200 mum temas testi, hacim profili, güç.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const L = motoruYukle(); const K = L.kdc; L.durdur();
let z = 7; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
const mum = (t, o, h, l, c, v = 1) => ({ t, o, h, l, c, v });

test('sağlam z: tek dev duvar ortalamayı bozmaz; duvarın kendisi açıkça sıra dışı', () => {
  const d = Array.from({ length: 200 }, () => Math.log(5e4 * (0.5 + r()))); const Z0 = new K.KdZ(d);
  d.push(Math.log(5e7)); const Z1 = new K.KdZ(d);
  assert.ok(Math.abs(Z1.m - Z0.m) < 0.05 && Math.abs(Z1.s - Z0.s) / Z0.s < 0.05, 'medyan ve MAD yerinde');
  assert.ok(Z1.z(Math.log(5e7)) > 10, 'dev duvar z > 10');
  assert.ok(Math.abs(Z1.z(Math.log(5e4))) < 2, 'sıradan kademe sıradan');
});

test('Beta-Wilson oranı: veri yokken %50 ve alt sınır 0; 9/10 tutmada ortalama yüksek, alt sınır temkinli', () => {
  assert.deepEqual(K.oran(0, 0), { ort: 0.5, alt: 0, n: 0 });
  const o = K.oran(9, 1); assert.ok(o.ort > 0.8 && o.alt > 0.55 && o.alt < o.ort);
  assert.ok(K.oran(2, 0).alt < K.oran(20, 0).alt, 'aynı oran, daha çok örnek → daha güvenli alt sınır');
});

// destek 100: üç kez üstten gelip tutar, dördüncüde kırılır
function destekSenaryosu() {
  const B = []; let t = 0, p = 104;
  const yuru = (hedef, adim) => { while (Math.abs(p - hedef) > 1e-9) { const q = p + Math.sign(hedef - p) * Math.min(adim, Math.abs(hedef - p)); B.push(mum(t += 60, p, Math.max(p, q) + 0.2, Math.min(p, q) - 0.2, q)); p = q; } };
  for (let k = 0; k < 3; k++) { yuru(100.05, 0.5); yuru(104, 0.5); }
  yuru(100.05, 0.5); yuru(97, 0.5); yuru(96, 0.5);
  return B;
}

test('200 mum temas testi: üç tutma, bir kırılma; aynı temas iki kez sayılmaz', () => {
  const B = destekSenaryosu(), T = K.temas(B, 100, { n: 200, atr: 1 });
  assert.equal(T.tuttu, 3, JSON.stringify(T.liste)); assert.equal(T.kirildi, 1);
  assert.ok(T.liste.every((x) => x.yon === 1), 'hepsi üstten (destek) temas');
  assert.ok(T.oran.ort > 0.5 && T.oran.ort < 0.8);
  const U = K.temas(B, 110, { n: 200, atr: 1 }); assert.equal(U.liste.length, 0, 'hiç değilmeyen fiyatın temas yok');
});

test('hacim profili: hacmin toplandığı fiyat POC ve düğüm; boş fiyat zayıf', () => {
  const B = []; for (let i = 0; i < 200; i++) { const yogun = i % 4 !== 0; const c = yogun ? 100.5 + (r() - 0.5) * 0.4 : 95 + r() * 10; B.push(mum(i * 60, c, c + 0.2, c - 0.2, c, yogun ? 10 : 1)); }
  const P = K.profil(B, 0.5, 200, (b) => b.v);
  const poc = (P.r0 + P.poc) * 0.5; assert.ok(poc >= 100 && poc <= 101, 'POC ' + poc);
  assert.ok(P.ust(100.6) > 0.6 && P.ust(96.2) < 0.2);
  assert.ok(P.hvn.length >= 1);
});

test('olay izleyici: tepeden hızlı erime + o fiyatta işlem yok → ÇEKİLDİ; işlem var → YENİLDİ; yavaş erime olay değil', () => {
  const a = {}; K.izle(a, 5e6, 0, () => 0); K.izle(a, 5e6, 1000, () => 0);
  const o = K.izle(a, 1e6, 3000, () => 0.1e6); assert.equal(o.tur, 'cekildi'); assert.ok(o.usd >= 3.9e6);
  const b = {}; K.izle(b, 5e6, 0, () => 0); const y = K.izle(b, 0.5e6, 2000, () => 4.2e6); assert.equal(y.tur, 'yenildi');
  const c = {}; let son = null; for (let t = 0, v = 5e6; t <= 60000; t += 200, v *= 0.99) { const e = K.izle(c, v, t, () => 0); if (e) son = e; }
  assert.equal(son, null, 'bir dakikada yavaş erime piyasa yapıcı çekmesi değil');
  const d = {}; for (let t = 0; t <= 10000; t += 200) K.izle(d, 3e6, t, () => 0); assert.equal(K.varlik(d), 1, 'hep yerinde → varlık 1');
});

test('güç: büyüklük, kalıcılık ve geçmiş arttıkça artar; biri sıfıra yakınsa güç düşer', () => {
  const g = (z, om, v, t, h) => K.guc(z, om, v, t, h);
  assert.ok(g(4, 300000, 1, 0.7, 1) > g(2, 300000, 1, 0.7, 1));
  assert.ok(g(4, 300000, 1, 0.7, 1) > g(4, 10000, 0.3, 0.7, 1));
  assert.ok(g(4, 300000, 1, 0.7, 1) > g(4, 300000, 1, 0, 0));
  assert.ok(g(0, 300000, 1, 0.9, 1) < 50, 'büyük olmayan kademe güçlü sayılmaz');
  for (const x of [g(0, 0, 0, 0, 0), g(9, 1e7, 1, 1, 1)]) assert.ok(x >= 0 && x <= 100);
});

test('ATR: sabit 2 birimlik mumlarda 2', () => {
  const B = Array.from({ length: 40 }, (_, i) => mum(i, 100, 101, 99, 100)); assert.ok(Math.abs(K.atr(B) - 2) < 1e-9);
});

test('olay ayrıştırma (muhasebe özdeşliği): son = önceki − emilen + eklenen − çekilen', () => {
  for (let i = 0; i < 500; i++) {
    const once = r() * 1e6, isl = r() < 0.5 ? 0 : r() * 5e5, son = Math.max(0, once - isl + (r() - 0.5) * 8e5), A = K.ayir(once, son, isl);
    assert.ok(Math.abs(once - A.em + A.ekl + A.yen - A.cek - son) < 1e-6, 'özdeşlik');
    assert.ok(A.cek >= 0 && A.ekl >= 0 && A.yen >= 0 && A.em >= 0);
    assert.ok(A.cek === 0 || A.ekl + A.yen === 0, 'aynı aralıkta hem net çekilme hem net ekleme yok');
  }
  assert.deepEqual(K.ayir(100, 40, 0), { em: 0, cek: 60, yen: 0, ekl: 0 }, 'işlemsiz düşüş = çekilme');
  assert.deepEqual(K.ayir(100, 40, 60), { em: 60, cek: 0, yen: 0, ekl: 0 }, 'işlemle açıklanan düşüş = emilen');
  assert.deepEqual(K.ayir(100, 100, 50), { em: 50, cek: 0, yen: 50, ekl: 0 }, 'vurulup geri dolan = yenilenen');
});

test('OFI (Cont–Kukanov–Stoikov): alış kuyruğu büyürse +, satış kuyruğu büyürse −; fiyat adımları doğru işaretli', () => {
  const o = { pb: 100, qb: 10, pa: 101, qa: 10 };
  assert.equal(K.ofi(o, { pb: 100, qb: 15, pa: 101, qa: 10 }), 5);
  assert.equal(K.ofi(o, { pb: 100, qb: 10, pa: 101, qa: 14 }), -4);
  assert.equal(K.ofi(o, { pb: 100.5, qb: 3, pa: 101, qa: 10 }), 3, 'alış fiyatı yükseldi: yeni kuyruk tamamen eklenmiş sayılır');
  assert.equal(K.ofi(o, { pb: 99.5, qb: 7, pa: 101, qa: 10 }), -10, 'alış fiyatı düştü: eski kuyruk tamamen gitti');
  assert.equal(K.ofi(o, { pb: 100, qb: 10, pa: 100.5, qa: 2 }), -2);
});

test('çok kademeli dengesizlik: yakın kademeler uzaklardan ağır basar; simetrik defter 0', () => {
  const s = [[0, 10], [1, 10], [2, 10]];
  assert.equal(K.denge(s, s, 1), 0);
  assert.ok(K.denge([[0, 20], [5, 0]], [[0, 0], [5, 20]], 1) > 0.9, 'aynı miktar: yakındaki kazanır');
  assert.ok(Math.abs(K.agirlikliOrta(100, 30, 101, 10) - 100.75) < 1e-12, 'kalın alış kuyruğu fiyatı satışa yaklaştırır');
});

test('kalibrasyon primitifleri: halka nicelik ağır kuyrukta doğru; unutmalı EKK bilinen β\'yı bulur, gürültüyle R² düşer', () => {
  const N = new K.KdNicelik(1024); for (let i = 0; i < 5000; i++) N.ekle(Math.exp(3 * (r() + r() + r() - 1.5)));
  const q99 = N.q(0.99, 0); let ust = 0; for (let i = 0; i < 20000; i++) if (Math.exp(3 * (r() + r() + r() - 1.5)) >= q99) ust++;
  assert.ok(ust / 20000 > 0.004 && ust / 20000 < 0.025, 'yeni örneklerin ~%1\'i eşiği aşar: ' + ust / 20000);
  assert.equal(new K.KdNicelik(100).q(0.99, 0), Infinity, 'az örnekte olay üretilmez');
  const G = new K.KdRegresyon(600), H = new K.KdRegresyon(600);
  for (let i = 0; i < 3000; i++) { const x = (r() - 0.5) * 4; G.ekle(x, 4.4 * x + (r() - 0.5) * 1); H.ekle(x, 4.4 * x + (r() - 0.5) * 40); }
  assert.ok(Math.abs(G.beta() - 4.4) < 0.15 && G.r2() > 0.95, 'β ' + G.beta() + ' R² ' + G.r2());
  assert.ok(H.r2() < 0.3, 'gürültülü ilişkide R² düşük');
});

test('tek kaynaklı tepe: en iyi fiyatlar, USD boyut ve 10 kademe uzaklığı; çapraz defter reddedilir', () => {
  const B = { b: new Map(), a: new Map() }, tick = 10;
  for (let i = 0; i < 20; i++) { B.b.set(1000 - i, 2); B.a.set(1001 + i, 1); }
  const P = K.tepe(B, tick); assert.equal(P.pb, 100); assert.equal(P.pa, 100.1); assert.equal(P.qb, 200); assert.ok(Math.abs(P.qa - 100.1) < 1e-9);
  assert.equal(P.al.length, 10); assert.ok(Math.abs(P.al[9][0] - 0.9) < 1e-9);
  B.b.set(1005, 1); assert.equal(K.tepe(B, tick), null, 'alış ≥ satış: çapraz');
  assert.deepEqual([0.5, 2, 7, 25, 90].map(K.uzakSinif), [0, 1, 2, 3, 4]);
});

test('v53 log boy: medyan ~¼, büyük duvar tam boya yakın, farklar açılır, sınırlar', () => {
  const med = 5e4, q99 = 1e6;
  const m = K.logBoy(med, med, q99), d = K.logBoy(q99, med, q99), b = K.logBoy(2e5, med, q99);
  assert.ok(m > 0.15 && m < 0.35, 'medyan ~¼: ' + m);
  assert.ok(Math.abs(d - 0.85) < 1e-9, '%99 = 0,85');
  assert.ok(b > m + 0.15 && b < d, '4× medyan belirgin uzun');
  assert.equal(K.logBoy(1e9, med, q99), 1); assert.equal(K.logBoy(0, med, q99), 0); assert.equal(K.logBoy(1, 0, 1), 0);
});

test('v53 kalıcılık güveni: titreşim 0, zamanla artar, 1\'i aşmaz', () => {
  assert.equal(K.guven(300), 0); assert.equal(K.guven(499), 0);
  assert.ok(K.guven(5000) < K.guven(20000) && K.guven(20000) < K.guven(60000));
  assert.ok(K.guven(60000) > 0.9 && K.guven(1e9) <= 1);
});

test('v53 işlem deltası: işaret, oran, boş durum', () => {
  assert.deepEqual(K.delta(0, 0), { d: 0, top: 0, net: 0 });
  const a = K.delta(300, 100); assert.equal(a.net, 200); assert.ok(Math.abs(a.d - 0.5) < 1e-12);
  assert.equal(K.delta(0, 50).d, -1); assert.equal(K.delta(-5, 10).d, -1);
});
