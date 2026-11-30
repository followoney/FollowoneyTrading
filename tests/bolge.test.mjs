// Bölgeler: OB + FVG birleşimi, defterden dolu / boş ölçüsü (canlı dokunuş karnesi cizim testinde).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const B = motoruYukle().bolge;
const yk = (a, b, ad) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), ad + ': ' + a + ' ≠ ' + b);
/* =========================== BÖLGELER =========================== */
const mumlar = Array.from({ length: 50 }, (_, i) => ({ t: 1000 + i * 60 }));
const w = (tur, yon, i, alt, ust, ek) => ({ tur, yon, i, ust, alt, cu: ust, ca: alt, ...ek });
test('bölge: FVG komşu OB\'ye katılır; üst üste OB\'ler birleşir; fiyatın geçtiği bölge gösterilmez; küçük FVG elenir', () => {
  const f = (l) => ({ atr: 1, bolgeler: l });
  let z = B.tek(f([w('ob', 1, 5, 90, 91), w('fvg', 1, 6, 91.2, 92)]), mumlar, 100, '');
  assert.equal(z.length, 1); assert.deepEqual([z[0].ob, z[0].fvg, z[0].alt, z[0].ust, z[0].t], [true, true, 90, 91, 1000 + 5 * 60]);
  z = B.tek(f([w('ob', 1, 5, 90, 91), w('fvg', 1, 6, 91.6, 92.6)]), mumlar, 100, ''); assert.equal(z.length, 2, 'uzak FVG ayrı');
  z = B.tek(f([w('ob', 1, 5, 90, 91), w('fvg', -1, 6, 90.2, 90.9)]), mumlar, 90.1, ''); assert.equal(z.filter((q) => q.fvg && q.ob).length, 0, 'ters yönler birleşmez');
  z = B.tek(f([w('ob', 1, 5, 90, 91), w('ob', 1, 9, 90.3, 91.4)]), mumlar, 100, ''); assert.equal(z.length, 1); assert.deepEqual([z[0].alt, z[0].ust, z[0].kat, z[0].i], [90, 91.4, 2, 9]);
  z = B.tek(f([w('ob', 1, 5, 88, 90.4), w('ob', 1, 9, 90, 91)]), mumlar, 100, ''); assert.equal(z.length, 1); assert.deepEqual([z[0].alt, z[0].ust], [90, 91], '2 ATR\'den geniş birleşim büyümez');
  z = B.tek(f([w('ob', 1, 5, 90, 91), w('ob', -1, 6, 110, 111)]), mumlar, 89, ''); assert.deepEqual(z.map((q) => q.yon), [-1], 'altına inilen talep gitti');
  z = B.tek(f([w('ob', 1, 5, 90, 91), w('ob', -1, 6, 110, 111)]), mumlar, 112, ''); assert.deepEqual(z.map((q) => q.yon), [1], 'üstüne çıkılan arz gitti');
  z = B.tek(f([w('fvg', 1, 5, 90, 90.2), w('fvg', 1, 6, 95, 95.5)]), mumlar, 100, ''); assert.deepEqual(z.map((q) => q.alt), [95]);
  assert.equal(B.tek({ atr: NaN, bolgeler: [w('ob', 1, 5, 90, 91)] }, mumlar, 100, '').length, 0);
  assert.equal(B.ortak({ ust: 10, alt: 8 }, { ust: 9, alt: 5 }), 0.5); assert.equal(B.ortak({ ust: 10, alt: 8 }, { ust: 7, alt: 5 }), 0);
});
// yapay defter: fiyat 100, adım 0,1, her kademede "v" dolar; bölge içine "ek" dolar eklenebilir
function defter(v, ek = [], uzak = 10) {
  const n = 200, base = 90, step = 0.1, bid = new Float64Array(n), ask = new Float64Array(n);
  for (let r = 0; r < n; r++) { const p = base + (r + 0.5) * step; if (Math.abs(p - 100) > uzak) continue; if (p < 100) bid[r] = v; else ask[r] = v; }
  ek.forEach(([p, d]) => { const r = Math.floor((p - base) / step); if (p < 100) bid[r] += d; else ask[r] += d; });
  return { n, base, step, bid, ask, canli: ['x'] };
}
const TA = { yon: 1, alt: 96, ust: 97 }, AR = { yon: -1, alt: 103, ust: 104 };
test('defter: ölçü karşı tarafta aynı uzaklığa göredir; dolu / normal / boş; uzaklık ölçüyü bozmaz', () => {
  let d = B.defter(TA, defter(10), 100, []); yk(d.oran, 1, 'eşit defter'); yk(d.top, 100, 'toplam'); assert.equal(B.hal(d), 'normal');
  d = B.defter(AR, defter(10), 100, []); yk(d.oran, 1, 'arz'); assert.equal(B.hal(d), 'normal');
  d = B.defter(TA, defter(10, [[96.55, 100]]), 100, []); yk(d.oran, 2, 'alıcı eklendi'); assert.equal(B.hal(d), 'dolu'); assert.equal(d.sat.indexOf(Math.max(...d.sat)), 3);
  d = B.defter(TA, defter(10, [[103.55, 100]]), 100, []); yk(d.oran, 0.5, 'karşıda çok'); assert.equal(B.hal(d), 'bos');
  d = B.defter(AR, defter(10, [[103.55, 100]]), 100, []); yk(d.oran, 2, 'satıcı eklendi'); assert.equal(B.hal(d), 'dolu');
  // fiyata yakın kalın, uzakta ince defter: iki yan eşitse oran yine 1
  const p = defter(10); for (let r = 0; r < p.n; r++) { const u = Math.abs(p.base + (r + 0.5) * p.step - 100); p.bid[r] *= 1 / (1 + u); p.ask[r] *= 1 / (1 + u); }
  yk(B.defter(TA, p, 100, []).oran, 1, 'eğimli defter');
  // fiyat bölgenin içindeyken yalnız doğru taraf sayılır
  d = B.defter({ yon: 1, alt: 99, ust: 101 }, defter(10), 100, []); yk(d.top, 100, 'yalnız alıcı tarafı'); yk(d.oran, 1, 'içeride');
  const cap = defter(10); cap.bid[104] = 500; d = B.defter({ yon: 1, alt: 99, ust: 101 }, cap, 100, []); yk(d.top, 100, 'borsalar kesişse de fiyatın üstündeki alıcı sayılmaz');
  assert.equal(B.hal(null), 'yok'); assert.equal(B.hal(B.defter({ yon: 1, alt: 100.5, ust: 101 }, defter(10), 100, [])), 'yok', 'fiyatın yanlış tarafı');
});
test('defter: bölgenin dörtte üçünü görmeyen defter hüküm vermez; duvar ancak büyükse ve içerideyse sayılır', () => {
  assert.equal(B.hal(B.defter(TA, defter(10, [], 3.4), 100, [])), 'yok', 'defter 3,4 uzağı görüyor, bölge 3–4');
  assert.notEqual(B.hal(B.defter(TA, defter(10, [], 3.9), 100, [])), 'yok');
  const tek = defter(10); for (let r = 0; r < tek.n; r++) if (tek.base + (r + 0.5) * tek.step > 103.2) tek.ask[r] = 0; tek.ask[199] = 50; assert.equal(B.hal(B.defter(TA, tek, 100, [])), 'yok', 'karşı taraf kısa, uzaktaki tek emir kandırmaz');
  const sey = defter(10, [], 2); [96.05, 96.55, 96.95].forEach((q) => { sey.bid[Math.floor((q - 90) / 0.1)] = 900; }); [103.15, 103.75].forEach((q) => { sey.ask[Math.floor((q - 90) / 0.1)] = 5; }); assert.equal(B.hal(B.defter(TA, sey, 100, [])), 'yok', 'seyrek uzak emirler');
  const D = (v, p, yon = 1) => B.defter(TA, defter(10), 100, [{ p, v, yon }]);
  assert.equal(B.hal(D(30, 96.5)), 'dolu'); assert.equal(B.hal(D(20, 96.5)), 'normal', 'küçük duvar'); assert.equal(B.hal(D(30, 95)), 'normal', 'dışarıda'); assert.equal(B.hal(D(30, 96.5, -1)), 'normal', 'ters yön');
  const z = B.defter(TA, defter(10, [[103.5, 60]]), 100, [{ p: 96.5, v: 90, yon: 1 }]); assert.equal(B.hal(z), 'bos', 'karşı taraf çok üstünse duvar boşu dolu yapmaz');
});
