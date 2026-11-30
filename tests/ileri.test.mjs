// v40: İleriye kayıt defteri — mühürlü, yalnız eklenir. Kayıt mühürden sonra kapanan mumlardan başlar; eski kayıtlar aynen
// yeniden üretilmeli, tutmazsa silinmez 'uyumsuz' işaretlenir; açıklar sonuçlanınca yazılır; sonradan eklenen model kendi
// gününden başlar. Ayrıca kurulum durumları (kapandı / açık / bekliyor / iptal) makinenin emir defteriyle tutarlı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defterGuncelle, kurulumDurumlari, OruntuMakinesi } from '../replay/oruntu/ortak.mjs';

const k = (o) => Object.assign({ id: 'a|X|1h|' + o.t, model: 'a', c: 'X', d: '1h', kapanisT: o.t + 3600, yon: 1, giris: 100, stop: 98, hedef: 104, rr: 2, durum: 'acik' }, o);
const bos = () => ({ bas: 1000, capa: 0, liste: ['X'], modelBas: {}, kayitlar: [], kosular: [] });

test('ileri defter: mühürden önce kapanan mumlar sayılmaz, sonrası eklenir, aynı koşu yeniden yeni kayıt doğurmaz', () => {
  const D = bos();
  let s = defterGuncelle(D, [k({ t: 0 }), k({ t: 5000 })], 4000, 'kod1', ['a']);
  assert.equal(D.modelBas.a, 4000); assert.equal(s.eklenen, 1, 'yalnız mühürden sonra kapanan'); assert.equal(D.kayitlar[0].t, 5000); assert.equal(D.kayitlar[0].ilk, 4000);
  s = defterGuncelle(D, [k({ t: 0 }), k({ t: 5000 })], 9000, 'kod1', ['a']);
  assert.deepEqual([s.eklenen, s.kapanan, s.uyumsuz], [0, 0, 0]); assert.equal(D.kosular.length, 2);
});

test('ileri defter: açık işlem sonuçlanınca yazılır ve kesinleşir; kesin sonuç sonradan değişirse kayıt silinmez, uyumsuz olur', () => {
  const D = bos();
  defterGuncelle(D, [k({ t: 5000 })], 4000, 'kod1', ['a']);
  let s = defterGuncelle(D, [k({ t: 5000, durum: 'kapandi', sonuc: { R: 2, net: 1.98, kapT: 9000 } })], 10000, 'kod1', ['a']);
  assert.equal(s.kapanan, 1); assert.equal(D.kayitlar[0].durum, 'kapandi'); assert.equal(D.kayitlar[0].kesin, 10000);
  s = defterGuncelle(D, [k({ t: 5000, durum: 'kapandi', sonuc: { R: -1, net: -1.05, kapT: 9000 } })], 11000, 'kod2', ['a']);
  assert.equal(s.uyumsuz, 1); assert.equal(D.kayitlar.length, 1, 'silinmez'); assert.equal(D.kayitlar[0].uyumsuz, 'kesin sonuç değişti'); assert.equal(D.kayitlar[0].sonuc.R, 2, 'ilk yazılan sonuç korunur');
  s = defterGuncelle(D, [], 12000, 'kod2', ['a']); assert.equal(s.uyumsuz, 0, 'bir kez işaretlenir');
});

test('ileri defter: yeniden üretilmeyen ya da fiyatı değişen kayıt uyumsuz; bekleyen emir iptale ilerler', () => {
  const D = bos();
  defterGuncelle(D, [k({ t: 5000 }), k({ t: 6000, durum: 'bekliyor' }), k({ t: 7000 })], 4000, 'kod1', ['a']);
  const s = defterGuncelle(D, [k({ t: 5000, stop: 97 }), k({ t: 6000, durum: 'iptal' })], 8000, 'kod1', ['a']);
  assert.equal(s.uyumsuz, 2); assert.equal(s.iptal, 1);
  const by = Object.fromEntries(D.kayitlar.map((x) => [x.t, x]));
  assert.equal(by[5000].uyumsuz, 'fiyatlar değişti'); assert.equal(by[7000].uyumsuz, 'yeniden üretilmedi'); assert.equal(by[6000].durum, 'iptal'); assert.ok(!by[6000].uyumsuz);
});

test('ileri defter: sonradan eklenen model kendi gününden başlar (eski verideki kurulumları sayılmaz)', () => {
  const D = bos();
  defterGuncelle(D, [k({ t: 5000 })], 4000, 'kod1', ['a']);
  const s = defterGuncelle(D, [k({ t: 5000 }), k({ id: 'b|X|1h|6000', model: 'b', t: 6000 }), k({ id: 'b|X|1h|20000', model: 'b', t: 20000 })], 10000, 'kod2', ['a', 'b']);
  assert.equal(D.modelBas.b, 10000); assert.equal(s.eklenen, 1); assert.ok(D.kayitlar.some((x) => x.model === 'b' && x.t === 20000)); assert.ok(!D.kayitlar.some((x) => x.model === 'b' && x.t === 6000));
});

test('ileri defter: kurulum durumları makinenin emir defteriyle tutarlı (kapandı / açık / bekliyor / iptal)', () => {
  // dört kurulum veren deneme modeli: 0. mumda piyasadan AL (stop 99, hedef 102 = 2R), 0. mumda limit 90 (hiç dolmaz → bekliyor),
  // 1. mumda limit 99,5 (dolar, açık kalır), 0. mumda limit 100,6 ömür 1 (dolmadan ömrü biter → iptal)
  const M = [{ kod: 'deneme', ad: 'deneme', adimlar: ['a'], secenek: {}, bar: (D, ctx) => {
    if (ctx.i === 0) { ctx.kur({ d: 1, n: 1 }, { yon: 1, giris: null, stop: 99, hedef: 102 }); ctx.kur({ d: 1, n: 1 }, { yon: 1, giris: 90, stop: 85, hedef: 120, omur: 999 }); ctx.kur({ d: 1, n: 1 }, { yon: 1, giris: 100.6, stop: 95, hedef: 110, omur: 1 }); }
    if (ctx.i === 1) ctx.kur({ d: 1, n: 1 }, { yon: 1, giris: 99.5, stop: 95, hedef: 150, omur: 999 });
  } }];
  const l = [[100, 100.5, 99.8, 100], [100, 101, 100.8, 101], [101, 102.5, 99.4, 102], [102, 102.4, 101, 102]].map((x, i) => ({ t: i * 3600, o: x[0], h: x[1], l: x[2], c: x[3], v: 1 }));
  const mak = new OruntuMakinesi({ modeller: M }); l.forEach((b) => mak.ekle(b, {}));
  const D = kurulumDurumlari(mak, l, 'X', '1h'), by = Object.fromEntries(D.map((x) => [x.giris, x]));
  assert.equal(by[100].durum, 'kapandi'); assert.equal(by[100].sonuc.R, 2); assert.equal(by[100].sonuc.kapT, 2 * 3600);
  assert.equal(by[90].durum, 'bekliyor'); assert.equal(by[99.5].durum, 'acik'); assert.equal(by[100.6].durum, 'iptal');
  assert.equal(new Set(D.map((x) => x.id)).size, 4, 'kimlikler tekil');
});
