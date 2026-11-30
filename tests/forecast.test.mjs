import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RegimeMixture, summarize, normalizeLog } from '../lib/bayesian.mjs';
import { logsumexp, studentCdf } from '../lib/util.mjs';
import { fitPlatt, fitIsotonic, applyCalibration } from '../lib/calibration.mjs';

test('B.6 Bayes güncellemesi: prior [0.5,0.5], olabilirlik 0.8/0.2 -> posterior [0.8,0.2]; karışım p(up)=0.62', () => {
  const m = new RegimeMixture(['a', 'b'], { h: 0, eta: 1 });
  const post = m.update([Math.log(0.8), Math.log(0.2)]);
  assert.ok(Math.abs(post[0] - 0.8) < 1e-12 && Math.abs(post[1] - 0.2) < 1e-12);
  const w = m.prior();
  const pUp = w[0] * 0.7 + w[1] * 0.3;
  assert.ok(Math.abs(pUp - 0.62) < 1e-12);
});

test('B.6 rejim geçişi: h=0.1, pi=[0.5,0.5], posterior [0.8,0.2] -> sonraki önsel [0.77,0.23]', () => {
  const m = new RegimeMixture(['a', 'b'], { h: 0.1, eta: 1 });
  m.logPost = [Math.log(0.8), Math.log(0.2)];
  const p = m.prior();
  assert.ok(Math.abs(p[0] - 0.77) < 1e-12);
  assert.ok(Math.abs(p[1] - 0.23) < 1e-12);
  assert.ok(Math.abs(p[0] + p[1] - 1) < 1e-12, 'ağırlık toplamı 1');
});

test('ağırlıklar yalnız olgunlaşan etiketle değişir: update çağrılmadan önsel sabit kalır', () => {
  const m = new RegimeMixture(['a', 'b', 'c'], { h: 0.05, eta: 1 });
  m.logPost = normalizeLog([Math.log(0.6), Math.log(0.3), Math.log(0.1)]);
  const p1 = m.prior();
  const p2 = m.prior();
  assert.deepEqual(p1, p2);
});

test('tahmin vermeyen uzman (eksik veri) ödüllendirilmez/cezalandırılmaz', () => {
  const m = new RegimeMixture(['a', 'b', 'c'], { h: 0, eta: 1 });
  const post = m.update([Math.log(0.5), null, Math.log(0.5)]);
  assert.ok(Math.abs(post[1] - 1 / 3) < 1e-9);
});

test('logsumexp sayısal kararlılık', () => {
  assert.ok(Math.abs(logsumexp([1000, 1000]) - (1000 + Math.log(2))) < 1e-9);
  assert.ok(Math.abs(logsumexp([-1000, -1000]) - (-1000 + Math.log(2))) < 1e-9);
  assert.equal(logsumexp([-Infinity, -Infinity]), -Infinity);
});

test('olasılık bölümü tutarlı (P↑+Pdüz+P↓=1), kuantiller artan, P(r>0) ≠ P(r>maliyet)', () => {
  const comps = [{ w: 0.6, mu: 1, s: 4, nu: 5 }, { w: 0.4, mu: -0.5, s: 6, nu: 3 }];
  const s = summarize(comps, { flatBp: 0.5, costBp: 8 });
  assert.ok(Math.abs(s.p_up_flat + s.p_flat + s.p_down_flat - 1) < 1e-9);
  assert.ok(Math.abs(s.p_up + s.p_down - 1) < 1e-9);
  assert.ok(s.q05_bp < s.q50_bp && s.q50_bp < s.q95_bp);
  assert.ok(s.p_long_net_positive < s.p_up, 'P(r>8bp) < P(r>0)');
  assert.ok(Math.abs(s.expected_bp - (0.6 * 1 + 0.4 * -0.5)) < 1e-12);
});

test('Student-t CDF doğruluğu (nu=1 Cauchy, büyük nu ~ normal)', () => {
  assert.ok(Math.abs(studentCdf(1, 0, 1, 1) - 0.75) < 1e-9);
  assert.ok(Math.abs(studentCdf(1.959964, 0, 1, 1e6) - 0.975) < 1e-4);
  assert.equal(studentCdf(0, 0, 1, 5), 0.5);
});

test('kalibrasyon: Platt ve izotonik monoton, [0,1] aralığında', () => {
  const ps = [], ys = [];
  for (let i = 0; i < 400; i++) { const p = i / 400; ps.push(p); ys.push(p > 0.7 ? 1 : 0); }
  const pl = fitPlatt(ps, ys), iso = fitIsotonic(ps, ys);
  let prev = -1;
  for (let x = 0; x <= 1; x += 0.05) {
    const v = applyCalibration(iso, x);
    assert.ok(v >= prev - 1e-12 && v >= 0 && v <= 1);
    prev = v;
  }
  assert.ok(applyCalibration(pl, 0.9) > applyCalibration(pl, 0.1));
});
