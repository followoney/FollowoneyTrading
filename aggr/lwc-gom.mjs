// TradingView Lightweight Charts™ (Apache 2.0) → motora gömülü kopya: aggr/engine/lwc.js
// Resmî npm paketinin standalone production derlemesi DEĞİŞTİRİLMEDEN alınır; yalnız sarmalanır (ilk çağrıda bir kez çalışır,
// window.LightweightCharts'ı TM_LWC'ye alır ve küresel adı eski hâline getirir). Lisans ve NOTICE metni aggr/lisanslar/ altında.
// Kullanım: npm pack lightweight-charts@5.3.0 → açılan klasör:  node aggr/lwc-gom.mjs <package klasörü> <NOTICE dosyası>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const BU = dirname(fileURLToPath(import.meta.url)), [P, NOTICE] = process.argv.slice(2);
if (!P || !NOTICE) { console.log('kullanım: node aggr/lwc-gom.mjs <package klasörü> <NOTICE>'); process.exit(1); }
const paket = JSON.parse(readFileSync(join(P, 'package.json'), 'utf8')), ham = readFileSync(join(P, 'dist', 'lightweight-charts.standalone.production.js'), 'utf8');
const satir = ham.split(/\r?\n/).filter((l) => l.trim() && !/^\s*(\/\*|\*)/.test(l));
if (satir.length !== 1 || !satir[0].startsWith('!function(){') || !satir[0].includes('window.LightweightCharts=')) throw new Error('beklenmeyen derleme biçimi');
const kod = satir[0], iz = createHash('sha256').update(kod).digest('hex');
const lisans = `TradingView Lightweight Charts™ v${paket.version} · Copyright (c) 2026 TradingView, Inc. · Apache License 2.0 · https://www.tradingview.com/`;
const govde = [
  `  /* =========================== TRADINGVIEW LIGHTWEIGHT CHARTS™ v${paket.version} (Apache 2.0): aggr/lwc-gom.mjs üretir, elle düzenlenmez =========================== */`,
  '  // Resmî derleme değiştirilmeden gömülüdür (sha256 ' + iz + '). Lisans: aggr/lisanslar/. Yalnız Tarama Merkezi grafiği açılınca çalışır.',
  `  var TM_LWC_LISANS = ${JSON.stringify(lisans)}, TM_LWC_IZ = '${iz}', TM_LWC = null;`,
  '  function tmLwc() {',
  '    if (TM_LWC) return TM_LWC;',
  "    var window = W, onceki = W.LightweightCharts;",
  kod,
  '    TM_LWC = W.LightweightCharts; if (onceki === undefined) { try { delete W.LightweightCharts; } catch (e) { W.LightweightCharts = undefined; } } else W.LightweightCharts = onceki;',
  '    return TM_LWC;',
  '  }',
  ''
].join('\n');
writeFileSync(join(BU, 'engine', 'lwc.js'), govde);
mkdirSync(join(BU, 'lisanslar'), { recursive: true });
writeFileSync(join(BU, 'lisanslar', 'lightweight-charts-LICENSE.txt'), readFileSync(join(P, 'LICENSE'), 'utf8'));
writeFileSync(join(BU, 'lisanslar', 'lightweight-charts-NOTICE.txt'), readFileSync(NOTICE, 'utf8'));
console.log(`lwc.js: v${paket.version} · ${(govde.length / 1024).toFixed(0)} KB · sha256 ${iz.slice(0, 16)}`);
