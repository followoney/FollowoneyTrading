import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRows } from '../lib/model-features.mjs';
import { BarBuilder } from '../lib/bars.mjs';
import { Expert } from '../lib/bayesian.mjs';
import { EXPERT_DEFS } from '../lib/model-features.mjs';

function synthBars(n, seed = 1) {
  let s = seed, c = 60000;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out = [];
  for (let i = 0; i < n; i++) {
    c *= Math.exp((rnd() - 0.5) * 0.002);
    const ub = rnd() * 1e6, us = rnd() * 1e6;
    out.push({ t: i * 60000, o: c, h: c * 1.0005, l: c * 0.9995, c, n: 100 + Math.floor(rnd() * 50), ub, us, w: { 5: [ub / 12, us / 12, 10], 15: [ub / 4, us / 4, 30], 30: [ub / 2, us / 2, 60] }, bd: { imb1: rnd() - 0.5, imb2: rnd() - 0.5, imb5: rnd() - 0.5 } });
  }
  return out;
}

test('özellikler geleceğe bakmaz: t sonrası çubuklar değişse de t ve öncesi özellikler aynı kalır', () => {
  const a = synthBars(300);
  const b = a.map((x, i) => (i > 200 ? { ...x, c: x.c * 1.5, ub: 0, us: 9e9, bd: { imb1: 0.9, imb2: 0.9, imb5: 0.9 } } : x));
  const ra = buildRows(a), rb = buildRows(b);
  for (let i = 0; i <= 199; i++) {
    assert.deepEqual(ra[i].f, rb[i].f, `bar ${i} özelliği gelecekten etkilendi`);
    assert.equal(ra[i].vol, rb[i].vol);
  }
  // etiket (y) ise geleceği kullanır ve özelliğe girmez
  assert.notEqual(ra[200].y, rb[200].y);
});

test('B.8: karar anından 1 ms sonra ALINAN olay o kararın verisine giremez', () => {
  const bb = new BarBuilder();
  bb.onTrade({ exchange_ts: 59000, received_ts: 59050, price: 100, notional_usd: 10, taker_side: 'buy' });
  bb.onTrade({ exchange_ts: 59900, received_ts: 60001, price: 200, notional_usd: 999, taker_side: 'sell' }); // geç geldi
  const bar = bb.barAsOf(0, 60000);
  assert.equal(bar.c, 100);
  assert.equal(bar.us, 0);
  assert.ok(bar.known_at_ts <= 60000, 'known_at_ts <= forecast_emit_ts');
  // aynı olay, karar anı 60001 olsaydı kullanılabilirdi
  const later = bb.barAsOf(0, 60001);
  assert.equal(later.c, 200);
});

test('B.8: sıfır gecikme varsayılmaz — kesim barEnd−50ms; son 50 ms penceriye girmez', () => {
  const bb = new BarBuilder();
  bb.onTrade({ exchange_ts: 59960, received_ts: 59970, price: 100, notional_usd: 5, taker_side: 'buy' });
  const bar = bb.barAsOf(0, 60100);
  assert.equal(bar.w[5][0], 0, 'kesimden sonraki işlem 5 sn penceresine girmez');
  assert.equal(bar.ub, 5, 'ama çubuk OHLC/hacmine dahildir');
});

test('kasıtlı sızıntı pozitif kontrolü: hedefi özellik yapan model neredeyse mükemmel; gerçek uzman öyle değil', () => {
  const rows = buildRows(synthBars(800)).filter((r) => r.y !== null && r.vol > 0);
  const leak = new Expert('leak', (r) => [r.y / r.vol]).fit(rows.slice(0, 600), { lambda: 0.001, nu: 5 });
  const real = new Expert('trade', EXPERT_DEFS.trade.fn).fit(rows.slice(0, 600), { lambda: 1, nu: 5 });
  let okL = 0, okR = 0, n = 0;
  for (const r of rows.slice(600)) {
    const pl = leak.predict(r), pr = real.predict(r);
    if (!pl || !pr) continue;
    n++;
    if (Math.sign(pl.mu) === Math.sign(r.y)) okL++;
    if (Math.sign(pr.mu) === Math.sign(r.y)) okR++;
  }
  assert.ok(okL / n > 0.95, 'sızıntı tespit edilebilir olmalı');
  assert.ok(okR / n < 0.7, 'rastgele veride gerçek uzman olağanüstü başarı göstermemeli');
});
