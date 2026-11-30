// Kâğıt işlem motoru (gerçek emir yok): piyasa / limit / stop emirleri, ücret, gerçekleşmemiş ve gerçekleşen kâr, stop / hedef,
// yön çevirme, tasfiye, teminat denetimi, analiz. Takip listesi ve oynatmanın yapay işlem dönüşümü.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

globalThis.window = globalThis;
const L = motoruYukle(), K = L.kagit, pz = L.sembol().pazar, [ex, ...pr] = pz.split(':');
const fiyat = (p) => L.tap([{ exchange: ex, pair: pr.join(':'), price: p, size: 1, side: 'buy', timestamp: Date.now() }]);
const yakin = (a, b, ad) => assert.ok(Math.abs(a - b) < 1e-6, (ad || '') + ': ' + a + ' ≠ ' + b);

test('kâğıt: piyasa emri, ücret, gerçekleşmemiş kâr; hedefte yapıcı ücretle kapanır', () => {
  K.sifirla(10000); fiyat(100); K.tik();
  assert.ok(K.emir({ yon: 1, tip: 'piyasa', tutar: 1000, kaldirac: 10, sl: 98, tp: 110 }));
  const H = K.hesap(), P = H.poz[pz];
  yakin(P.adet, 10, 'adet'); yakin(P.giris, 100, 'giriş'); yakin(H.bakiye, 10000 - 1000 * 0.0005, 'giriş ücreti'); assert.equal(P.sl, 98); assert.equal(P.tp, 110);
  fiyat(105); yakin(K.ozet().gerceklesmemis, 50, 'gerçekleşmemiş'); yakin(K.ozet().teminat, 100, 'teminat');
  fiyat(110); K.tik();
  assert.equal(H.poz[pz], undefined, 'hedefte kapanmalı');
  const T = H.islem[0]; yakin(T.pnl, 100); yakin(T.ucret, 0.5 + 1100 * 0.0002, 'ücret'); assert.equal(T.neden, 'hedef');
  yakin(H.bakiye, 10000 + 100 - 0.5 - 0.22, 'bakiye');
});

test('kâğıt: limit emir fiyat gelince dolar; stop yönüne göre tetiklenir; iptal; stop kaybı', () => {
  K.sifirla(10000); fiyat(100); K.tik();
  const E = K.emir({ yon: 1, tip: 'limit', fiyat: 95, tutar: 950, kaldirac: 5 }); assert.equal(E.durum, 'bekliyor');
  fiyat(97); K.tik(); assert.equal(K.hesap().emir.length, 1, 'henüz dolmamalı');
  fiyat(94); K.tik(); assert.equal(K.hesap().emir.length, 0); yakin(K.hesap().poz[pz].giris, 95, 'limit fiyatından dolar'); yakin(K.hesap().poz[pz].adet, 10);
  const S = K.emir({ yon: -1, tip: 'stop', fiyat: 90, adet: 10 }); fiyat(92); K.tik(); assert.equal(K.hesap().emir.length, 1);
  K.iptal(S.id); assert.equal(K.hesap().emir.length, 0);
  K.hesap().poz[pz].sl = 91; fiyat(90.5); K.tik();
  assert.equal(K.hesap().poz[pz], undefined); assert.equal(K.hesap().islem[0].neden, 'stop'); yakin(K.hesap().islem[0].pnl, (91 - 95) * 10, 'stop fiyatından kapanır');
});

test('kâğıt: ters yönde büyük emir pozisyonu kapatıp çevirir; tasfiye; teminat yetmezse emir reddedilir; analiz', () => {
  K.sifirla(10000); fiyat(100); K.tik();
  K.emir({ yon: 1, tip: 'piyasa', adet: 10, kaldirac: 10 }); fiyat(102);
  K.emir({ yon: -1, tip: 'piyasa', adet: 25, kaldirac: 10 });
  const P = K.hesap().poz[pz]; assert.equal(P.yon, -1); yakin(P.adet, 15, 'kalan short'); yakin(K.hesap().islem[0].pnl, 20, 'kapanan longun kârı');
  K.kapat(pz); assert.equal(K.hesap().poz[pz], undefined);
  K.emir({ yon: 1, tip: 'piyasa', adet: 10, kaldirac: 10 }); // 102'den long, tasfiye ≈ 102 × (1 − 0.095) = 92.31
  fiyat(93); K.tik(); assert.ok(K.hesap().poz[pz], 'tasfiye fiyatına gelmeden kapanmaz');
  fiyat(92); K.tik(); assert.equal(K.hesap().poz[pz], undefined); assert.equal(K.hesap().islem[0].neden, 'TASFİYE');
  assert.equal(K.emir({ yon: 1, tip: 'piyasa', tutar: 500000, kaldirac: 10 }), false, 'teminat yetmeyen emir reddedilir');
  assert.equal(K.hesap().poz[pz], undefined, 'teminat yetmediği için pozisyon açılmamalı'); assert.match(K.hesap().gunluk[0].m, /Teminat yetmedi/);
  const A = K.analiz(); assert.equal(A.n, 3); assert.ok(A.oran > 0 && A.oran < 100); assert.ok(A.dd > 0);
});

test('takip listesi ekler, tekrarı reddeder, siler; oynatma her küçük mumu sıralı 4 işleme böler', () => {
  const once = L.takip.liste().bolum.reduce((s, b) => s + b.sem.length, 0);
  assert.equal(L.takip.ekle('pepe'), true); assert.equal(L.takip.ekle('PEPE'), false, 'tekrar eklenmez');
  assert.ok(L.takip.liste().bolum.some((b) => b.sem.includes('PEPE'))); L.takip.sil('PEPE');
  assert.equal(L.takip.liste().bolum.reduce((s, b) => s + b.sem.length, 0), once);
  const t0 = 1700000000, y = L.oynat.islem({ t: t0, o: 100, h: 105, l: 98, c: 103, v: 8, tb: 6 }), a = L.oynat.islem({ t: t0, o: 103, h: 104, l: 97, c: 98, v: 8 });
  assert.deepEqual(y.map((x) => x.price), [100, 98, 105, 103], 'yükselen mum: açılış, dip, tepe, kapanış');
  assert.deepEqual(a.map((x) => x.price), [103, 104, 97, 98], 'düşen mum: açılış, tepe, dip, kapanış');
  assert.ok(y.every((x, i) => x.__rp && x.timestamp >= t0 * 1000 && x.timestamp < (t0 + 60) * 1000 && (!i || x.timestamp > y[i - 1].timestamp)));
  yakin(y.filter((x) => x.side === 'buy').reduce((s, x) => s + x.size, 0), 6, 'alıcı hacmi'); yakin(y.filter((x) => x.side === 'sell').reduce((s, x) => s + x.size, 0), 2, 'satıcı hacmi');
  L.durdur && L.durdur();
});

test('kâğıt: emirden ÖNCEKİ fitil dolum yaptırmaz; emirden SONRA gelen fitil (iki tik arasında da olsa) doldurur', () => {
  K.sifirla(10000); fiyat(100); K.tik();
  fiyat(105); fiyat(100); // aynı aralıkta yukarı fitil, emir yokken
  const S = K.emir({ yon: -1, tip: 'limit', fiyat: 103, adet: 1 });
  fiyat(100.5); K.tik(); assert.equal(K.hesap().emir.length, 1, 'önceki 105 fitili satış limitini doldurmamalı');
  fiyat(103.2); fiyat(101); K.tik(); assert.equal(K.hesap().emir.length, 0, 'emirden sonra gelen fitil doldurur'); yakin(K.hesap().poz[pz].giris, 103);
  K.kapat(pz); assert.ok(S);
  K.emir({ yon: 1, tip: 'limit', fiyat: 98, adet: 1 }); fiyat(97.5); fiyat(100); K.tik();
  assert.equal(K.hesap().emir.length, 0, 'iki tik arasındaki aşağı fitil alış limitini doldurur'); yakin(K.hesap().poz[pz].giris, 98);
});
