import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const { SMC } = await import('../replay/eski/smc.mjs');

// küçük yardımcı: kapanış dizisinden mum üret (h/l kapanışın ±0.2'si; istenirse özel)
function mumlar(seri) {
  return seri.map((x, i) => (typeof x === 'number' ? { t: 1000 + i * 60, o: x, h: x + 0.2, l: x - 0.2, c: x, tf: 60 } : { t: 1000 + i * 60, tf: 60, ...x }));
}
function calistir(bars, over = {}) {
  const s = new SMC();
  const o = s.opts({ smcSwingUzunluk: 10, ...over });
  for (const b of bars) s.step(b, o);
  return s;
}

// 100'den 90'a iniş (dip), 105'e çıkış (tepe), 95'e iniş, 108'e çıkış (tepe kırılımı), 88'e iniş (dip kırılımı)
function buyukSalinim() {
  const seri = [];
  for (let k = 0; k <= 10; k++) seri.push(100 - k);
  for (let k = 1; k <= 15; k++) seri.push(90 + k);
  for (let k = 1; k <= 10; k++) seri.push(105 - k);
  for (let k = 1; k <= 13; k++) seri.push(95 + k);
  return seri;
}

test('salınım yapısı: trend yokken yukarı kırılım BOS, boğa trendinde aşağı kırılım CHoCH', () => {
  const seri = buyukSalinim();
  for (let k = 1; k <= 20; k++) seri.push(108 - k);
  const s = calistir(mumlar(seri));
  const sw = s.structures.filter((x) => !x.internal);
  assert.equal(sw.length, 2);
  assert.deepEqual([sw[0].bull, sw[0].tag], [true, 'BOS']);
  assert.ok(Math.abs(sw[0].price - 105.2) < 1e-9, 'kırılan seviye salınım tepesi (105 + 0.2)');
  assert.deepEqual([sw[1].bull, sw[1].tag], [false, 'CHoCH']);
  assert.ok(Math.abs(sw[1].price - 94.8) < 1e-9);
  assert.equal(s.swingTrend, -1);
  // LuxAlgo: iç pivot salınım pivotuyla AYNIYSA iç yapı çizilmez (extraCondition)
  assert.equal(s.structures.filter((x) => x.internal).length, 0);
});

test('iç yapı: salınım içindeki küçük dalgada iç tepe kırılımı ayrı çizilir', () => {
  const seri = buyukSalinim(); // salınım tepesi 105, dibi 95
  // salınım tepesine ulaşmadan küçük dalga: 96..101, 101..98, sonra 102'ye kırılım
  const ek = [99, 100, 101, 100.5, 100, 99.5, 99, 98.5, 99, 99.5, 100, 100.5, 101, 101.5, 102, 102.5];
  const s = calistir(mumlar([...seri.slice(0, 41), ...ek]));
  const ic = s.structures.filter((x) => x.internal);
  assert.ok(ic.length >= 1, 'iç yapı kırılımı var');
  assert.ok(ic.every((x) => x.price !== s.swingHigh.cur), 'iç kırılım salınım tepesinden farklı seviyede');
});

test('emir bloğu: boğa kırılımında tepe ile kırılım arasındaki EN DÜŞÜK mum; fiyat altına inince silinir', () => {
  const bars = mumlar(buyukSalinim());
  const s = new SMC();
  const o = s.opts({ smcSwingUzunluk: 10, smcSOB: true });
  let ob = null;
  for (const b of bars) {
    s.step(b, o);
    if (!ob && s.sobs.length) ob = { ...s.sobs[0] };
  }
  assert.ok(ob, 'salınım emir bloğu oluştu');
  assert.equal(ob.bias, 1);
  assert.ok(Math.abs(ob.barLow - (95 - 0.2)) < 1e-9, 'OB, aradaki en düşük mum (95)');
  // fiyat OB'nin altına inince (High/Low hükümsüzlüğü) silinir
  const t0 = bars.at(-1).t;
  s.step({ t: t0 + 60, o: 100, h: 100.2, l: 94, c: 94.5, tf: 60 }, o);
  assert.ok(!s.sobs.some((x) => x.t === ob.t), 'hükümsüz kalan OB silindi');
});

test('FVG: boğa boşluğu tespit edilir, fiyat boşluğu doldurunca silinir', () => {
  const bars = [
    { t: 0, o: 99.5, h: 100, l: 99, c: 99.8 },
    { t: 60, o: 100, h: 111, l: 100, c: 110 },
    { t: 120, o: 110, h: 112, l: 105, c: 111 },
    { t: 180, o: 111, h: 112, l: 106, c: 107 }
  ].map((b) => ({ ...b, tf: 60 }));
  const s = new SMC();
  const o = s.opts({ smcFVG: true, smcFVGoto: false });
  for (const b of bars) s.step(b, o);
  assert.equal(s.fvgs.length, 1);
  assert.deepEqual([s.fvgs[0].top, s.fvgs[0].bottom, s.fvgs[0].bias], [105, 100, 1]);
  s.step({ t: 240, o: 107, h: 107, l: 99.5, c: 100, tf: 60 }, o);
  assert.equal(s.fvgs.length, 0, 'alt sınırın altına inen fiyat FVG\'yi kapatır');
});

test('EQL: iki dip eşik × volatilite içindeyse eşit dip çizilir', () => {
  const seri = [];
  for (let k = 0; k <= 6; k++) seri.push(100 - k);   // dip 94
  for (let k = 1; k <= 6; k++) seri.push(94 + k);    // 100
  for (let k = 1; k <= 6; k++) seri.push(100 - k);   // dip 94 tekrar
  for (let k = 1; k <= 6; k++) seri.push(94 + k);
  const s = calistir(mumlar(seri), { smcEQesik: 0.5 });
  assert.ok(s.eqs.some((e) => e.tag === 'EQL'), 'eşit dip bulundu');
});

test('Present modu: her yuvada yalnız en son yapı kalır; Historical tümünü saklar', () => {
  const seri = [];
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 8; k++) seri.push(100 + r * 3 - k);
    for (let k = 0; k < 12; k++) seri.push(92 + r * 3 + k);
  }
  const hist = calistir(mumlar(seri));
  const pres = calistir(mumlar(seri), { smcMod: 'Present' });
  const slots = new Set(pres.structures.map((x) => `${x.internal}-${x.bull}`));
  assert.equal(pres.structures.length, slots.size, 'yuva başına tek yapı');
  assert.ok(hist.structures.length > pres.structures.length);
});

test('yeniden çizim yok: k. muma kadarki yapılar, sonraki mumlar eklenince değişmez', () => {
  const seri = [];
  for (let k = 0; k < 300; k++) seri.push(100 + 8 * Math.sin(k / 9) + 3 * Math.sin(k / 2.3));
  const bars = mumlar(seri);
  const a = calistir(bars.slice(0, 200));
  const b = calistir(bars);
  const kes = (s) => JSON.stringify(s.structures.filter((x) => x.t2 <= bars[199].t));
  assert.equal(kes(a), kes(b));
});
