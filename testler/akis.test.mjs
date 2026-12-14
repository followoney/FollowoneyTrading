// Order flow primitifleri (engine/akis-cekirdek.js): her biri bağımsız, kaba ama doğru hesapla karşılaştırılır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const L = motoruYukle(); const A = L.akis; L.durdur();
let z = 11; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;

test('Neumaier toplayıcısı: büyük birikime küçük ekler kaybolmaz; birleşme sırası sonucu değiştirmez', () => {
  const T = new A.AkTop(); let saf = 0;
  T.ekle(1e16); saf += 1e16; for (let i = 0; i < 10000; i++) { T.ekle(1); saf += 1; } T.ekle(-1e16); saf -= 1e16;
  assert.equal(T.deger(), 10000); assert.notEqual(saf, 10000, 'saf toplam kaybediyor (sınamanın anlamı)');
  const a = new A.AkTop(), b = new A.AkTop(), h = new A.AkTop(); for (let i = 0; i < 5000; i++) { const x = (r() - 0.5) * 1e6; (i % 2 ? a : b).ekle(x); h.ekle(x); }
  assert.ok(Math.abs(a.birlestir(b).deger() - h.deger()) < 1e-6);
});

test('zaman sabitli üstel ortalama: τ sonunda basamağın %63,2\'si; düzensiz aralıkta aynı', () => {
  const E = new A.AkUstel(1000); E.ekle(0, 0); E.ekle(100, 1000);
  assert.ok(Math.abs(E.v - 100 * (1 - Math.exp(-1))) < 1e-9);
  const F = new A.AkUstel(1000); F.ekle(0, 0); F.ekle(100, 300); F.ekle(100, 1000);
  assert.ok(Math.abs(F.v - E.v) < 1e-9, 'parçalı adımlar tek adımla aynı');
});

test('Welford: iki geçişli ortalama ve sapmayla aynı; iki özetin birleşimi bütünün özeti', () => {
  const x = Array.from({ length: 2000 }, () => r() * 50 + 1e6), W = new A.AkOrt(); x.forEach((v) => W.ekle(v));
  const m = x.reduce((s, v) => s + v, 0) / x.length, sd = Math.sqrt(x.reduce((s, v) => s + (v - m) ** 2, 0) / (x.length - 1));
  assert.ok(Math.abs(W.m - m) < 1e-6 && Math.abs(W.sapma() - sd) < 1e-6);
  const P = new A.AkOrt(), Q = new A.AkOrt(); x.forEach((v, i) => (i < 700 ? P : Q).ekle(v)); P.birlestir(Q);
  assert.ok(Math.abs(P.m - m) < 1e-6 && Math.abs(P.sapma() - sd) < 1e-6 && P.n === 2000);
});

test('zaman penceresi: her an, son "ms" içindeki değerlerin kaba toplamıyla aynı', () => {
  const P = new A.AkPencere(5000), l = []; let t = 0;
  for (let i = 0; i < 6000; i++) { t += Math.floor(r() * 40); const x = r() * 100; l.push([t, x]); P.ekle(x, t);
    if (i % 97 === 0) { const k = l.filter((y) => y[0] > t - 5000).reduce((s, y) => s + y[1], 0); assert.ok(Math.abs(P.toplam(t) - k) < 1e-6, 'pencere ' + i); } }
  assert.equal(P.toplam(t + 10000), 0, 'boşalınca sıfır');
});

test('sönümlü ayak izi: yarı ömürde yarıya iner; kovalar fiyat aralığına doğru düşer', () => {
  const Y = new A.AkAyak(10, 60000); Y.ekle(100005, 200, 1, 0); Y.ekle(100015, 100, -1, 0); Y.ekle(100500, 999, 1, 0);
  const a = Y.aralik(100000, 100020, 60000); assert.ok(Math.abs(a.al - 100) < 1e-9 && Math.abs(a.sat - 50) < 1e-9);
  const b = Y.aralik(100010, 100020, 60000); assert.equal(b.al, 0); assert.ok(Math.abs(b.sat - 50) < 1e-9);
  const genis = Y.aralik(0, 1e7, 60000); assert.ok(Math.abs(genis.al - 599.5) < 1e-9, 'geniş aralık (kova sayısından büyük) da doğru');
});

test('kademe izi: yaş, kademe tabanının %40 altına inince sıfırlanır; gösterilen değer gerçeğe kayar; emilim oranı', () => {
  const K = new A.AkKademe(60000); let rec = K.yaz(7, 1e6, 0);
  for (let t = 1000; t <= 120000; t += 1000) rec = K.yaz(7, 1e6, t);
  assert.equal(rec.ilk, 0, 'iki dakika duran kademenin yaşı başından');
  rec = K.yaz(7, 2e5, 121000); assert.equal(rec.ilk, 121000, 'eriyince yaş sıfırlandı');
  rec.v = 0; rec.ham = 1000; let k = 0; while (K.kay(rec, 16, 250) && k < 1000) k++;
  assert.ok(k > 5 && k < 200 && Math.abs(rec.v - 1000) < 12, 'yumuşak geçiş ' + k + ' karede');
  assert.ok(A.emilim(3e6, 1e6, 0.95e6) >= 3, 'çok vuruldu, az eridi → emilim');
  assert.ok(A.emilim(1e6, 1e6, 0.1e6) < 3, 'vuruldu ve eridi → emilim yok');
});
