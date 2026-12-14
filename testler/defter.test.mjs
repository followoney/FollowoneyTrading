// Birleşik defter (aggr/defter): sağlama toplamları, defter, emir olayı ayırıcı, Binance eşitleme kuralı, birleşik çerçeve.
// Çalıştır: node --test testler/defter.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kitap, Ayirici, goruntuFarki, crc32, okxSaglama } from '../aggr/defter/kitap.mjs';
import { BORSALAR, krakenSaglama } from '../aggr/defter/borsalar.mjs';
import { cerceve, medyan } from '../aggr/defter/birlesik.mjs';

test('sağlama: CRC32 standart vektörü, OKX dizisi (alış/satış sırayla), Kraken biçimi', () => {
  assert.equal(crc32('123456789'), 0xCBF43926 | 0);
  const hb = new Map([['3366.1', ['3366.1', '7', 3366.1]], ['3366', ['3366', '6', 3366]]]), ha = new Map([['3366.8', ['3366.8', '9', 3366.8]], ['3368', ['3368', '8', 3368]]]);
  assert.equal(okxSaglama(hb, ha), crc32('3366.1:7:3366.8:9:3366:6:3368:8'));
  const k = new Kitap(); k.ayarla('a', 61121.7, 1.601); k.ayarla('b', 61121.6, 0.052);
  assert.equal(krakenSaglama(k), crc32('611217' + '160100000' + '611216' + '5200000') >>> 0);
});

test('defter: en iyi fiyat, çapraz denetimi, kesik defter ufku', () => {
  const k = new Kitap(3);
  k.ayarla('b', 100, 1); k.ayarla('b', 99, 2); k.ayarla('a', 101, 1);
  assert.deepEqual([k.enIyi().bid, k.enIyi().ask, k.enIyi().mid], [100, 101, 100.5]);
  assert.equal(k.ufukBp(), Infinity, 'seviye sınırına ulaşılmadı');
  k.ayarla('b', 98, 1); k.ayarla('a', 102, 1); k.ayarla('a', 103, 1);
  assert.ok(Math.abs(k.ufukBp() - (100.5 - 98) / 100.5 * 1e4) < 1e-9);
  assert.equal(k.ayarla('b', 100, 0), 1, 'silmede eski miktar döner');
  k.ayarla('b', 101.5, 1); assert.equal(k.enIyi().capraz, true);
});

test('olay ayırıcı: ekleme, dolum, kısmi dolum + iptal, hayalet, yenilenme', () => {
  const A = new Ayirici({ krediMs: 1500, tazeMs: 2000 }), o = [];
  A.degisim('a', 100, 0, 5, 0, o); assert.deepEqual(o.pop(), { tip: 'ekle', yan: 'a', p: 100, q: 5 });
  A.islem(1, 100, 2, 3000); A.degisim('a', 100, 5, 3, 3100, o);
  assert.deepEqual(o.splice(0), [{ tip: 'dolum', yan: 'a', p: 100, q: 2 }], 'alıcı saldırgan satış seviyesini tüketir');
  A.islem(-1, 99, 1, 4000); A.degisim('b', 99, 4, 0, 4100, o);
  assert.deepEqual(o.splice(0).map((x) => [x.tip, x.q]), [['dolum', 1], ['iptal', 3]]);
  A.degisim('b', 98, 0, 7, 5000, o); A.degisim('b', 98, 7, 0, 6000, o);
  assert.deepEqual(o.splice(0).map((x) => [x.tip, x.q]), [['ekle', 7], ['iptal', 7], ['hayalet', 7]], '1 sn içinde dolmadan çekilen');
  A.islem(1, 101, 0.5, 7000); A.tik(9000, o);
  assert.deepEqual(o.splice(0), [{ tip: 'yenile', yan: 'a', p: 101, q: 0.5 }], 'seviyeyi azaltmayan işlem = gizli likidite');
  const B = new Ayirici({ yenileme: false }); B.islem(1, 101, 0.5, 0); assert.equal(B.tik(5000).length, 0, 'anlık görüntü akışında yenilenme sayılmaz');
});

test('anlık görüntü farkı: yalnız değişen seviyeler, defter yeni duruma geçer', () => {
  const k = new Kitap(); k.ayarla('b', 99, 1); k.ayarla('b', 98, 2); k.ayarla('a', 101, 3);
  const f = goruntuFarki(k, [[99, 1], [97, 4]], [[101, 2]]);
  assert.deepEqual(f.map((x) => [x.yan, x.p, x.eski, x.yeni]).sort(), [['a', 101, 3, 2], ['b', 97, 0, 4], ['b', 98, 2, 0]].sort());
  assert.deepEqual([...k.b].sort(), [[97, 4], [99, 1]]);
});

test('Binance eşitleme: ilk olay U ≤ L ≤ u kuralı, pu zinciri kopunca yeniden eşitleme', async () => {
  const cfg = BORSALAR.find((b) => b.id === 'binance_f'), s = cfg.soketler[0];
  const k = new Kitap(), say = {}, ctx = {
    kitap: k, sayac: (a) => { say[a] = (say[a] || 0) + 1; }, hata: () => {}, sifirla: () => k.temizle(),
    yukle: (b, a) => { k.temizle(); b.forEach(([p, q]) => k.ayarla('b', p, q)); a.forEach(([p, q]) => k.ayarla('a', p, q)); k.ok = true; },
    seviye: (y, p, q) => k.ayarla(y, p, q), bitti: () => {},
    rest: async () => ({ lastUpdateId: 100, bids: [['99', '1']], asks: [['101', '1']] })
  };
  s.ac(null, ctx);
  s.mesaj({ e: 'depthUpdate', U: 90, u: 95, pu: 89, b: [['98', '9']], a: [] }, ctx); // L'den eski: atılır
  s.mesaj({ e: 'depthUpdate', U: 96, u: 102, pu: 95, b: [['99', '2']], a: [] }, ctx); // U ≤ 100 ≤ u: ilk işlenen
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(k.b.get(98), undefined); assert.equal(k.b.get(99), 2);
  s.mesaj({ e: 'depthUpdate', U: 103, u: 105, pu: 102, b: [], a: [['101', '0']] }, ctx);
  assert.equal(k.a.get(101), undefined, 'zincirli olay uygulandı');
  s.mesaj({ e: 'depthUpdate', U: 110, u: 112, pu: 108, b: [], a: [] }, ctx);
  assert.equal(say.bosluk, 1, 'kopukluk sayıldı ve yeniden eşitlemeye geçildi');
});

test('birleşik çerçeve: baz farkı defteri kaydırmaz, sapık borsa dışarıda, işlemler birleşik fiyata ölçeklenir', () => {
  const mk = (id, mid, sapma = 0) => { const k = new Kitap(); const m = mid * (1 + sapma); k.ayarla('b', m - 0.5, 1); k.ayarla('b', m * (1 - 5e-4), 2); k.ayarla('a', m + 0.5, 3); k.ok = true; k.t = 1000; return { id, kitap: k, olaylar: [{ tip: 'iptal', yan: 'b', p: m * (1 - 5e-4), q: 2 }], islemler: [{ t: 990, p: m, q: 0.1, yon: 1 }] }; };
  const c = cerceve([mk('a', 60000), mk('b', 60030), mk('c', 60010), mk('x', 60000, 0.02)], 1000, { D: 50 });
  assert.equal(c.mid, 60010, 'medyan, sapık (+%2) borsa hariç');
  assert.equal(c.borsa.x.sapik, true);
  assert.equal(c.kullanilan.length, 3);
  assert.ok(Math.abs(c.H.b[0] - 3) < 1e-9, 'her borsanın en iyi alışı kendi ortasına göre 0. kutuda');
  assert.ok(Math.abs(c.H.b[4] + c.H.b[5] - 6) < 1e-9, '5 bp uzaktaki seviyeler aynı kutu bölgesinde toplanır');
  assert.ok(c.olay.iptal.b[4] + c.olay.iptal.b[5] >= 6 - 1e-9);
  assert.ok(c.islem.every((x) => Math.abs(x[2] - 60010) < 1e-6), 'işlem fiyatı birleşik ortaya ölçeklenir');
  assert.equal(medyan([3, 1, 2]), 2);
});

test('borsa listesi: aggr kimliği benzersiz, CEX ve DEX var, her bağlantının defter kaynağı var', () => {
  const ids = BORSALAR.map((b) => b.id), aggr = BORSALAR.map((b) => b.aggr);
  assert.equal(new Set(ids).size, ids.length); assert.equal(new Set(aggr).size, aggr.length);
  assert.ok(BORSALAR.filter((b) => b.tur === 'DEX').length >= 5 && BORSALAR.filter((b) => b.tur === 'CEX').length >= 20);
  for (const b of BORSALAR) assert.ok((b.soketler && b.soketler.length) || b.rest, b.id);
});
