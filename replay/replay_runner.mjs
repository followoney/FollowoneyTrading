// Günlük tekrar oynatma: data/journal altındaki GERÇEK kayıtları canlıdaki AYNI işlem hattından geçirir.
// Çıktı: tahmin/sonuç olayları + L2 özellikli çubuklar + tekrar üretilebilirlik özeti (SHA256).
// Kullanım: node replay/replay_runner.mjs [--files 20261121-14] [--no-model]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { listJournalFiles, readJournal } from '../lib/journal.mjs';
import { Pipeline, loadModel } from '../lib/pipeline.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function runReplay({ files, model = null, onEvent, limit = Infinity } = {}) {
  const pipe = new Pipeline({ origin: 'REPLAY', model, onEvent });
  const h = createHash('sha256');
  let n = 0, first = null, last = null;
  const events = [];
  pipe.onEvent = (e) => {
    const s = JSON.stringify(e);
    h.update(s);
    events.push(e);
    onEvent?.(e);
  };
  for await (const rec of readJournal(files)) {
    if (first === null) first = rec.r;
    last = rec.r;
    pipe.ingest(rec);
    if (++n >= limit) break;
  }
  return { pipe, records: n, first, last, events, outputSha256: h.digest('hex') };
}

async function main() {
  const filt = process.argv.includes('--files') ? process.argv[process.argv.indexOf('--files') + 1] : '';
  const files = listJournalFiles(join(KOK, 'data', 'journal')).filter((f) => f.name.includes(filt));
  if (!files.length) {
    console.log('Günlük dosyası yok. Önce kayıt alın: node service/recorder.mjs');
    return;
  }
  const modelPath = join(KOK, 'data', 'results', 'model-latest.json');
  const model = !process.argv.includes('--no-model') && existsSync(modelPath) ? loadModel(JSON.parse(readFileSync(modelPath, 'utf8'))) : null;
  const limit = process.argv.includes('--limit') ? Number(process.argv[process.argv.indexOf('--limit') + 1]) : Infinity;
  const t0 = Date.now();
  const a = await runReplay({ files, model, limit });
  // tekrar üretilebilirlik: aynı girdi -> aynı çıktı (ikinci bağımsız çalıştırma)
  const b = process.argv.includes('--once') ? a : await runReplay({ files, model, limit });
  const forecasts = a.events.filter((e) => e.type === 'forecast');
  const outcomes = a.events.filter((e) => e.type === 'outcome');
  const summary = {
    origin: 'REPLAY (gerçek canlı günlük)', files: files.map((f) => f.name), records: a.records,
    from: new Date(a.first).toISOString(), to: new Date(a.last).toISOString(),
    forecasts: forecasts.length, outcomes: outcomes.length,
    decisions: forecasts.reduce((m, f) => ((m[f.decision] = (m[f.decision] || 0) + 1), m), {}),
    reasons: forecasts.flatMap((f) => f.reasons || []).reduce((m, r) => ((m[r] = (m[r] || 0) + 1), m), {}),
    binanceStats: a.pipe.bn.stats, hyperliquidStats: a.pipe.hl.stats,
    reproducible: a.outputSha256 === b.outputSha256, outputSha256: a.outputSha256,
    model: model ? model.version : null, seconds: (Date.now() - t0) / 1000
  };
  mkdirSync(join(KOK, 'data', 'replay'), { recursive: true });
  writeFileSync(join(KOK, 'data', 'replay', 'replay-latest.json'), JSON.stringify({ summary, events: a.events }, null, 1));
  const bars = a.pipe.barHist.filter((x) => x.l2);
  writeFileSync(join(KOK, 'data', 'replay', 'l2-bars-latest.jsonl'), bars.map((x) => JSON.stringify(x)).join('\n'));
  console.log(JSON.stringify(summary, null, 2));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
