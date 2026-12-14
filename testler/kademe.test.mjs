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
