// Yalnız kâğıt üstünde: projenin hiçbir kodunda borsa emir uç noktası, API anahtarı ya da imza yok (arşiv dahil taranır).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const ATLA = new Set(['node_modules', '.git', 'veri', 'data', 'testler', 'tests']);

test('yalnız kâğıt işlem: kodda borsa emir uç noktası veya API anahtarı yok', () => {
  const yasak = [/\/fapi\/v1\/order(?!book)/i, /\/api\/v3\/order(?!book)/i, /X-MBX-APIKEY/i, /"action"\s*:\s*\{\s*"type"\s*:\s*"order"/, /signature=/i, /apiSecret/i];
  let n = 0;
  const tara = (d) => {
    for (const ad of readdirSync(d)) {
      if (ATLA.has(ad)) continue;
      const p = join(d, ad);
      if (statSync(p).isDirectory()) tara(p);
      else if (/\.(mjs|js|html)$/.test(ad)) { const s = readFileSync(p, 'utf8'); n++; for (const y of yasak) assert.ok(!y.test(s), `${p} yasak desen içeriyor: ${y}`); }
    }
  };
  tara(KOK);
  assert.ok(n > 100, 'taranan dosya ' + n);
});
