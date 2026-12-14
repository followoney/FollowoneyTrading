// Sinyal karnesi (v57): işlem çıkarma, ücret, testere ve hüküm
import test from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const L = motoruYukle(); L.durdur();
const K = L.sinyalKarne.hesap;
const mum = (c, h, l) => ({ t: 0, o: c, h: h ?? c, l: l ?? c, c });

test('karne: yön değişiminde kapanıştan girer / çıkar, ücret düşülür', () => {
  const B = [mum(100), mum(100), mum(110, 111, 100), mum(105), mum(100)];
  const p = [0, 1, 1, -1, -1];
  const r = K(B, p, 10);
  // tek kapanmış işlem: 100'den al, 105'ten kapat = +500 bp brüt, 490 net; son açık işlem sayılmaz
  assert.equal(r.n, 1);
  assert.equal(Math.round(r.brut), 500);
  assert.equal(Math.round(r.net), 490);
  assert.equal(r.kazanan, 1);
  assert.equal(r.hukum, 'az');
});

test('karne: lehine 1 ATR gitmeden kapanan işlem testere sayılır', () => {
  const B = [], p = [];
  for (let i = 0; i < 40; i++) { B.push(mum(100, 102, 98)); p.push(i < 20 ? 0 : 1); }
  B.push(mum(100, 100.5, 99)); p.push(-1); B.push(mum(100)); p.push(-1);
  const r = K(B, p, 10);
  assert.equal(r.n, 1);
  assert.equal(r.testere, 1);
  assert.ok(r.net < 0);
});

test('karne: rastgele dönüşlerde ücret sonrası kanıt çıkmaz', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const B = [], p = []; let c = 100, y = 1;
  for (let i = 0; i < 4000; i++) { c *= 1 + (rnd() - 0.5) * 0.004; B.push(mum(c, c * 1.001, c * 0.999)); if (rnd() < 0.05) y = -y; p.push(y); }
  const r = K(B, p, 10);
  assert.ok(r.n > 100);
  assert.notEqual(r.hukum, 'var');
  assert.ok(r.net < 0);
});
