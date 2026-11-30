import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gate, expectedExecutable, roundTripCostBp, DEFAULT_GATE, PAPER_ONLY } from '../lib/risk.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const okCtx = { dataState: 'OK', syncedVenues: 2, spreadBp: 0, stalenessMs: 100, calibrated: true };

test('B.7 p(up)=0.65, E=+3.12 bp, maliyet 8 bp -> net beklenti negatif -> WAIT', () => {
  const g = { ...DEFAULT_GATE, takerFeeBp: 4, latencySlipBp: 0 };
  assert.equal(roundTripCostBp(g, 0), 8);
  const f = { p_up: 0.65, expected_bp: 3.12, q05_bp: -10, model_uncertainty: 0.1, p_long_net_positive: 0.3, p_short_net_positive: 0.1 };
  const d = gate(f, okCtx, g);
  assert.equal(d.decision, 'WAIT');
  assert.ok(d.reasons.includes('EDGE_BELOW_COST'));
  assert.ok(Math.abs(d.exec.long - (3.12 - 8)) < 1e-12);
});

test('ücret ile brüt tutarlılığı; uzun ask→bid, kısa bid→ask simetrisi', () => {
  const e = expectedExecutable(12, 1, { ...DEFAULT_GATE, takerFeeBp: 4, latencySlipBp: 0.5 });
  assert.equal(e.costBp, 2 * 4 + 2 * 0.5 + 1);
  assert.equal(e.long, 12 - e.costBp);
  assert.equal(e.short, -12 - e.costBp);
});

test('veri yok / bayat / kalibrasyon yok -> NO DATA veya WAIT, nedeni görünür', () => {
  const f = { expected_bp: 50, q05_bp: -5, model_uncertainty: 0, p_long_net_positive: 0.9, p_short_net_positive: 0 };
  assert.equal(gate(f, { ...okCtx, dataState: 'NO DATA' }).decision, 'NO DATA');
  const d = gate(f, { ...okCtx, stalenessMs: 9000, calibrated: false });
  assert.equal(d.decision, 'WAIT');
  assert.ok(d.reasons.includes('STALE_BOOK') && d.reasons.includes('NOT_CALIBRATED'));
  assert.equal(gate(f, okCtx).decision, 'LONG');
});

test('yalnız kâğıt işlem: kodda borsa emir uç noktası veya API anahtarı yok', () => {
  assert.equal(PAPER_ONLY, true);
  const yasak = [/\/fapi\/v1\/order/i, /\/api\/v3\/order/i, /X-MBX-APIKEY/i, /"action"\s*:\s*\{\s*"type"\s*:\s*"order"/, /signature=/i, /apiSecret/i];
  const tara = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (n === 'node_modules' || n === 'data' || n === 'tests') continue;
      if (statSync(p).isDirectory()) tara(p);
      else if (/\.(mjs|js|html)$/.test(n)) {
        const s = readFileSync(p, 'utf8');
        for (const y of yasak) assert.ok(!y.test(s), `${p} yasak desen içeriyor: ${y}`);
      }
    }
  };
  tara(KOK);
});
