// Long / short kurulumu (engine/cizim.js, v49): kâr alma planı, kâra stop ve mumlar üstündeki yol.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const L = motoruYukle(); const K = L.kurulum; L.durdur();
const mum = (t, o, h, l, c) => ({ t, o, h, l, c });
const uzun = (ek) => Object.assign({ tip: 'uzun', a: { t: 100, p: 100 }, b: { t: 200, p: 110 }, st: 95 }, ek || {});

test('R:R: TP yoksa hedef / risk; TP1 %50 yolun yarısında ise ortalama kâr düşer', () => {
  assert.equal(K.hesap(uzun()).rr, 2);
  const H = K.hesap(uzun({ tp: [[0.5, 50]] }));
  assert.ok(Math.abs(H.rr - 1.5) < 1e-12, 'ortalama: %50 × 5 + %50 × 10 = 7,5 → 7,5 / 5');
  assert.equal(K.tp(uzun({ tp: [[0.5, 50]] }))[0].p, 105, 'TP fiyatı hedefle birlikte kayar');
});

test('kâra stop: stop girişin kâr tarafındaysa risk yok (R:R ∞), boyut son geçerli riskten gelir', () => {
  const c = uzun(); K.hesap(c); assert.equal(c.r0, 5, 'geçerli risk saklandı');
  c.st = 102; const H = K.hesap(c);
  assert.equal(H.karaStop, true); assert.equal(H.rr, Infinity); assert.equal(c.r0, 5, 'kâra çekmek boyutu değiştirmez');
});

test('yol: giriş mumu, TP, hedef; giriş fiyatına değmeden işlem başlamaz', () => {
  const B = [mum(100, 103, 104, 101, 102), mum(160, 102, 103, 99.5, 101), mum(220, 101, 106, 100, 105), mum(280, 105, 111, 104, 110)];
  const D = K.durum(uzun({ tp: [[0.5, 50]] }), B);
  assert.equal(D.giris, 1, 'ilk mum 100\'e değmedi');
  assert.equal(D.tpV[0], 220, 'TP1 üçüncü mumda');
  assert.deepEqual(D.cikis, { t: 280, p: 110, tur: 'hedef' });
});

test('stop: zarar tarafında hemen; kâra stopta fiyat stopu geçip geri dönünce çalışır', () => {
  const B = [mum(100, 100, 101, 99, 100), mum(160, 100, 101, 94, 95)];
  assert.equal(K.durum(uzun(), B).cikis.tur, 'stop');
  const C = [mum(100, 100, 101, 99, 100), mum(160, 100, 104, 100, 103.5), mum(220, 103.5, 104, 101, 101.5)];
  const D = K.durum(uzun({ st: 102 }), C);
  assert.equal(D.cikis.tur, 'karaStop'); assert.equal(D.cikis.p, 102);
  const E = K.durum(uzun({ st: 102 }), C.slice(0, 1)); assert.equal(E.cikis, null, 'fiyat 102\'yi hiç geçmediyse işlem açık');
});

test('short aynı kurallarla, ters yönde', () => {
  const c = { tip: 'kisa', a: { t: 100, p: 100 }, b: { t: 200, p: 90 }, st: 105 };
  assert.equal(K.hesap(c).rr, 2);
  const B = [mum(100, 100, 101, 99, 100), mum(160, 100, 100, 89, 90)];
  assert.deepEqual(K.durum(c, B).cikis, { t: 160, p: 90, tur: 'hedef' });
});

test('v53: risk % ücret dahil en fazla kayıp — stop daralınca stoptaki kayıp büyümez', () => {
  const H1 = K.hesap(uzun({ st: 95 })), H2 = K.hesap(uzun({ st: 99.9 }));
  assert.ok(H1.usd && H2.usd, 'bakiye var');
  assert.ok(Math.abs(H1.zarar - H1.riskUsd) < 1e-9 && Math.abs(H2.zarar - H2.riskUsd) < 1e-9, 'stopta kayıp = bakiye × risk %');
  assert.ok(H2.adet > H1.adet, 'dar stop → daha büyük boyut');
  assert.ok(H2.netRR < H2.rr && H1.netRR < H1.rr, 'net R:R ücret kadar düşük');
  assert.ok(H2.rr > H1.rr, 'fiyat R:R dar stopla artar');
});
