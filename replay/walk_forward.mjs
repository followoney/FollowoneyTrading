// Kronolojik walk-forward backtest + ablation (B0–B7) + negatif kontroller.
// GERÇEK veri: data/history/bars (Binance resmî arşivi). Test döneminde parametre/eşik ARANMAZ.
//
// Kullanım: node replay/walk_forward.mjs [--folds 3] [--test-days 5] [--val-days 5] [--seed 7]
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRows, EXPERT_DEFS } from '../lib/model-features.mjs';
import { Expert, RegimeMixture, summarize, expertLogLik, mixtureQuantile, mixtureCdf } from '../lib/bayesian.mjs';
import { fitPlatt, fitIsotonic, applyCalibration } from '../lib/calibration.mjs';
import { brier, logloss, reliability, accuracy, pinball, equityStats, blockBootstrap } from '../lib/metrics.mjs';
import { gate, DEFAULT_GATE } from '../lib/risk.mjs';
import { studentCdf, studentLogPdf, sha256, rng, mean } from '../lib/util.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const BARS = join(KOK, 'data', 'history', 'bars');
const OUT = join(KOK, 'data', 'results');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };
const FOLDS = arg('--folds', 3), TEST_DAYS = arg('--test-days', 5), VAL_DAYS = arg('--val-days', 5);
const SEED = arg('--seed', 7);
const EMBARGO_BARS = 5;
const FLAT_BP = 0.5;
// toplam tur maliyeti senaryoları (bp). 0 = yalnız TEŞHİS (brüt sinyal), gerçekçi işlem değildir.
const COSTS = [0, 4, 8, 12, 16];
const LATENCIES = ['0', '100', '500', '2000'];
const GRID = { lambda: [0.01, 0.1, 1, 10], nu: [3, 5, 8, 30], h: [0, 0.001, 0.01, 0.05, 0.2], eta: [0.5, 1] };

/* ---------- veri ---------- */
function loadBars() {
  const files = readdirSync(BARS).filter((f) => f.endsWith('.jsonl')).sort();
  const bars = [];
  for (const f of files) for (const line of readFileSync(join(BARS, f), 'utf8').split('\n')) if (line) bars.push(JSON.parse(line));
  bars.sort((a, b) => a.t - b.t);
  return { bars, files };
}

const usable = (r) => r.y !== null && Number.isFinite(r.y) && r.vol > 0;

/* ---------- tek uzman: ızgara seçimi doğrulamada ---------- */
function fitExpertSelected(name, train, val) {
  let best = null;
  for (const lambda of GRID.lambda) {
    for (const nu of GRID.nu) {
      const e = new Expert(name, EXPERT_DEFS[name].fn).fit(train, { lambda, nu });
      if (!e.fitted) return { expert: e, valScore: null };
      let s = 0, n = 0;
      for (const r of val) {
        const p = e.predict(r);
        if (!p) continue;
        s += studentLogPdf(r.y, p.mu, p.s, p.nu); n++;
      }
      const score = n ? s / n : -Infinity;
      if (!best || score > best.score) best = { expert: e, score, lambda, nu };
    }
  }
  return { expert: best.expert, valScore: best.score, lambda: best.lambda, nu: best.nu };
}

/* ---------- karışımı sırayla çalıştır (çevrimiçi güncelleme, parametreler sabit) ---------- */
function runMixture(experts, rows, { h, eta }, onBar) {
  const mix = new RegimeMixture(experts.map((e) => e.name), { h, eta });
  let logScore = 0, n = 0;
  let pending = null; // {preds, r}: t'de yapılan tahmin, y(t) t+1 kapanışında olgunlaşır
  for (const r of rows) {
    // 1) önceki barın tahmini olgunlaştı mı? (r, önceki satırın hemen ardından geliyorsa)
    if (pending) {
      if (r.t - pending.r.t === 60000) {
        mix.update(pending.preds.map((p) => expertLogLik(p, pending.r.y)));
      }
      pending = null;
    }
    const preds = experts.map((e) => e.predict(r));
    const prior = mix.prior();
    const comps = [];
    preds.forEach((p, i) => { if (p) comps.push({ w: prior[i], mu: p.mu, s: p.s, nu: p.nu, name: experts[i].name }); });
    if (!comps.length) continue;
    const W = comps.reduce((a, c) => a + c.w, 0);
    let dens = 0;
    for (const c of comps) dens += (c.w / W) * Math.exp(studentLogPdf(r.y, c.mu, c.s, c.nu));
    logScore += Math.log(dens + 1e-300); n++;
    onBar?.(r, comps, prior);
    pending = { preds, r };
  }
  return { meanLogScore: n ? logScore / n : -Infinity, n };
}

function chooseMixture(experts, burn, val) {
  let best = null;
  for (const h of GRID.h) for (const eta of GRID.eta) {
    const res = runMixture(experts, [...burn, ...val], { h, eta });
    // yalnız doğrulama barlarının skoru: yanma bölümünün skorunu çıkar
    const resBurn = runMixture(experts, burn, { h, eta });
    const sc = (res.meanLogScore * res.n - resBurn.meanLogScore * resBurn.n) / Math.max(1, res.n - resBurn.n);
    if (!best || sc > best.score) best = { h, eta, score: sc };
  }
  return best;
}

/* ---------- kalibrasyon seçimi: doğrulamanın 1. yarısında öğren, 2. yarısında seç ---------- */
function chooseCalibration(ps, ys) {
  const half = Math.floor(ps.length / 2);
  const cands = [
    { type: 'none' },
    fitPlatt(ps.slice(0, half), ys.slice(0, half)),
    fitIsotonic(ps.slice(0, half), ys.slice(0, half))
  ];
  let best = null;
  for (const c of cands) {
    const ll = logloss(ps.slice(half).map((p) => applyCalibration(c, p)), ys.slice(half));
    if (!best || ll < best.ll) best = { cal: c, ll };
  }
  const final = best.cal.type === 'platt' ? fitPlatt(ps, ys) : best.cal.type === 'isotonic' ? fitIsotonic(ps, ys) : best.cal;
  return { cal: final, chosen: best.cal.type, valLogloss2ndHalf: best.ll };
}

/* ---------- tek bir model (ablation) için tahmin dizisi ---------- */
function predictSeries(spec, rows, burn) {
  const out = new Map(); // t -> {comps}
  if (spec.kind === 'single') {
    for (const r of rows) {
      const p = spec.expert.predict(r);
      if (p) out.set(r.t, [{ w: 1, ...p, name: spec.expert.name }]);
    }
  } else {
    runMixture(spec.experts, [...burn, ...rows], spec.params, (r, comps) => {
      if (rows.length && r.t >= rows[0].t) out.set(r.t, comps.map((c) => ({ ...c })));
    });
  }
  return out;
}

function quantilesFast(comps) {
  if (comps.length === 1) {
    const c = comps[0];
    return [0.05, 0.5, 0.95].map((q) => {
      // tek Student-t: standart t kuantili * s + mu (ikiye bölme ile)
      let lo = -200, hi = 200;
      for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (studentCdf(m, 0, 1, c.nu) < q) lo = m; else hi = m; }
      return c.mu + c.s * (lo + hi) / 2;
    });
  }
  return [0.05, 0.5, 0.95].map((q) => mixtureQuantile(comps, q));
}

/* ---------- değerlendirme ---------- */
function evaluate(name, series, test, cal, { trade = false } = {}) {
  const ps = [], ys = [], blocks = new Map(), rowsOut = [];
  let pin = 0, mae = 0, ls = 0, n = 0;
  for (const r of test) {
    const comps = series.get(r.t);
    if (!comps) continue;
    const s = summarize(comps, { flatBp: FLAT_BP, quantiles: false });
    const pUp = applyCalibration(cal, s.p_up);
    const y = r.y > 0 ? 1 : 0;
    ps.push(pUp); ys.push(y);
    const [q05, q50, q95] = quantilesFast(comps);
    s.q05_bp = q05; s.q50_bp = q50; s.q95_bp = q95;
    pin += (pinball(q05, r.y, 0.05) + pinball(q50, r.y, 0.5) + pinball(q95, r.y, 0.95)) / 3;
    mae += Math.abs(s.expected_bp - r.y);
    const W = comps.reduce((a, c) => a + c.w, 0);
    let dens = 0;
    for (const c of comps) dens += (c.w / W) * Math.exp(studentLogPdf(r.y, c.mu, c.s, c.nu));
    ls += Math.log(dens + 1e-300);
    n++;
    const rec = { t: r.t, day: r.day, p: pUp, y, ret: r.y, e: s.expected_bp, q05, q95, vol: r.vol, comps, s, r };
    rowsOut.push(rec);
    if (!blocks.has(r.day)) blocks.set(r.day, []);
    blocks.get(r.day).push(rec);
  }
  const rel = reliability(ps, ys);
  const acc = accuracy(ps, ys);
  return {
    name, n, brier: brier(ps, ys), logloss: logloss(ps, ys), ece: rel.ece, reliability: rel.curve,
    accuracy: acc.accuracy, balancedAccuracy: acc.balanced, meanLogScore: ls / n, pinballAvg: pin / n, maeBp: mae / n,
    rows: rowsOut, blocks
  };
}

/** Bir maliyet senaryosu için kararlar (gecikmeden bağımsız) — bir kez hesaplanır */
function paperDecisions(evalRes, costBp) {
  const g = { ...DEFAULT_GATE, takerFeeBp: costBp / 2, latencySlipBp: 0 };
  const out = [];
  for (const rec of evalRes.rows) {
    const W = rec.comps.reduce((a, c) => a + c.w, 0);
    const cs = rec.comps.map((c) => ({ ...c, w: c.w / W }));
    const f = { ...rec.s, p_long_net_positive: 1 - mixtureCdf(cs, costBp), p_short_net_positive: mixtureCdf(cs, -costBp) };
    const d = gate(f, { dataState: 'OK', syncedVenues: 1, spreadBp: 0, stalenessMs: null, calibrated: true }, g);
    if (d.decision === 'LONG' || d.decision === 'SHORT') out.push({ rec, side: d.decision });
  }
  return out;
}

function paperTrades(decisions, costBp, L) {
  const trades = [];
  for (const { rec, side } of decisions) {
    const entry = rec.r.pa?.[L], exit = rec.r.next?.pa?.[L];
    if (!entry || !exit) continue;
    const gross = 1e4 * Math.log(exit / entry) * (side === 'LONG' ? 1 : -1);
    trades.push({ t: rec.t, day: rec.day, side, gross, net: gross - costBp, quotedClose: rec.r.c, entry, vol: rec.vol });
  }
  return trades;
}

/* ---------- ana akış ---------- */
function main() {
  const { bars, files } = loadBars();
  const rows = buildRows(bars);
  const days = [...new Set(rows.map((r) => r.day))].sort();
  const manifest = existsSync(join(KOK, 'data', 'history', 'manifest.json')) ? JSON.parse(readFileSync(join(KOK, 'data', 'history', 'manifest.json'), 'utf8')) : null;
  const datasetHash = sha256(JSON.stringify(Object.values(manifest?.days ?? {}).filter((d) => d.status === 'OK').map((d) => [d.day, d.files?.aggTrades?.sha256, d.files?.bookDepth?.sha256])));
  const needDays = FOLDS * TEST_DAYS + VAL_DAYS + 10;
  if (days.length < needDays) {
    console.log(`INSUFFICIENT_SAMPLE: ${days.length} gün var, en az ${needDays} gerekli`);
  }
  console.log(`${bars.length} çubuk, ${days.length} gün (${days[0]} .. ${days.at(-1)}), dataset ${datasetHash.slice(0, 16)}`);

  const ablations = ['B0', 'B1', 'B2', 'B3', 'B4a', 'B5', 'B6', 'B7'];
  const allTest = Object.fromEntries(ablations.map((a) => [a, []]));
  const folds = [];
  const controls = { shifted: [], permuted: [], leak: [] };
  let lastModel = null;

  for (let k = 0; k < FOLDS; k++) {
    const testEnd = days.length - (FOLDS - 1 - k) * TEST_DAYS;
    const testStart = testEnd - TEST_DAYS;
    const valStart = testStart - VAL_DAYS;
    if (valStart < 10) { console.log(`kat ${k + 1}: yetersiz eğitim günü, atlandı`); continue; }
    const trainDays = new Set(days.slice(0, valStart));
    const valDays = new Set(days.slice(valStart, testStart));
    const testDays = new Set(days.slice(testStart, testEnd));
    const sel = (set) => rows.filter((r) => set.has(r.day) && usable(r));
    let train = sel(trainDays), val = sel(valDays), test = sel(testDays);
    // arındırma (purge): etiketi sınırı geçen son bar; ambargo: sınırdan sonraki ilk 5 bar
    const valT0 = Math.min(...val.map((r) => r.t)), testT0 = Math.min(...test.map((r) => r.t));
    train = train.filter((r) => r.t < valT0 - 60000);
    val = val.filter((r) => r.t >= valT0 + EMBARGO_BARS * 60000 && r.t < testT0 - 60000);
    test = test.filter((r) => r.t >= testT0 + EMBARGO_BARS * 60000);
    // test kümesi: TÜM ablation modellerinin tahmin verebildiği ortak barlar (aynı zaman damgaları)
    const fitted = {};
    const info = {};
    for (const name of ['null', 'price', 'trade', 'depth']) {
      const r = fitExpertSelected(name, train, val);
      fitted[name] = r.expert;
      info[name] = { fitted: r.expert.fitted, n: r.expert.n, lambda: r.lambda, nu: r.nu, valLogScore: r.valScore, reason: r.expert.reason };
    }
    const avail = ['null', 'price', 'trade', 'depth'].filter((n) => fitted[n].fitted);
    test = test.filter((r) => avail.every((n) => fitted[n].predict(r)));
    const burn = train.slice(-2880); // karışım ağırlıkları için son 2 günlük ısınma (parametre ÖĞRENİLMEZ)
    const mixSel = chooseMixture(avail.map((n) => fitted[n]), burn, val);

    const specs = {
      B0: { kind: 'single', expert: fitted.null },
      B1: { kind: 'single', expert: fitted.price },
      B2: { kind: 'single', expert: fitted.trade },
      B4a: fitted.depth.fitted ? { kind: 'single', expert: fitted.depth } : null,
      B7: { kind: 'mixture', experts: avail.map((n) => fitted[n]), params: { h: mixSel.h, eta: mixSel.eta } }
    };
    const foldRes = { fold: k + 1, train: [...trainDays][0] + '..' + [...trainDays].at(-1), val: [...valDays][0] + '..' + [...valDays].at(-1), test: [...testDays][0] + '..' + [...testDays].at(-1), nTrain: train.length, nVal: val.length, nTest: test.length, experts: info, mixture: mixSel, calibration: {} };
    for (const [b, spec] of Object.entries(specs)) {
      if (!spec) continue;
      // kalibrasyon: doğrulama tahminleri üzerinde
      const vSeries = predictSeries(spec, val, burn);
      const vp = [], vy = [];
      for (const r of val) { const c = vSeries.get(r.t); if (c) { vp.push(summarize(c, { quantiles: false }).p_up); vy.push(r.y > 0 ? 1 : 0); } }
      const calSel = chooseCalibration(vp, vy);
      foldRes.calibration[b] = calSel.chosen;
      if (b === 'B7') {
        lastModel = {
          version: `B7-kat${k + 1}-${new Date().toISOString().slice(0, 10)}`,
          trainedOn: foldRes.train, validatedOn: foldRes.val, origin: 'REAL',
          experts: avail.map((n) => fitted[n].toJSON()), mixture: { h: mixSel.h, eta: mixSel.eta }, calibration: calSel.cal
        };
      }
      const tSeries = predictSeries(spec, test, [...burn, ...val]);
      const ev = evaluate(b, tSeries, test, calSel.cal);
      allTest[b].push(ev);
    }
    // negatif kontroller (B2 üzerinde): kaydırılmış hedef, karıştırılmış özellik; pozitif kontrol: kasıtlı sızıntı
    const shiftRows = (arr, kk) => arr.map((r, i) => ({ ...r, y: arr[i + kk] && arr[i + kk].t - r.t === kk * 60000 ? arr[i + kk].y : null })).filter(usable);
    const eS = new Expert('trade', EXPERT_DEFS.trade.fn).fit(shiftRows(train, 30), { lambda: info.trade.lambda, nu: info.trade.nu });
    const sTest = shiftRows(test, 30);
    controls.shifted.push(evaluate('shifted', new Map(sTest.map((r) => [r.t, [{ w: 1, ...eS.predict(r), name: 'trade' }]]).filter(([, c]) => c[0].mu !== undefined)), sTest, { type: 'none' }));
    const R = rng(SEED + k);
    const perm = test.map((r) => r.f);
    for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    const pTest = test.map((r, i) => ({ ...r, f: perm[i] }));
    controls.permuted.push(evaluate('permuted', new Map(pTest.map((r) => [r.t, fitted.trade.predict(r)]).filter(([, p]) => p).map(([t, p]) => [t, [{ w: 1, ...p, name: 'trade' }]])), pTest, { type: 'none' }));
    const leakFn = (r) => [r.y / r.vol];
    const eL = new Expert('leak', leakFn).fit(train, { lambda: 0.01, nu: 5 });
    controls.leak.push(evaluate('leak', new Map(test.map((r) => [r.t, [{ w: 1, ...eL.predict(r), name: 'leak' }]])), test, { type: 'none' }));
    folds.push(foldRes);
    console.log(`kat ${foldRes.fold}: eğitim ${foldRes.nTrain}, doğrulama ${foldRes.nVal}, test ${foldRes.nTest} | karışım h=${mixSel.h} eta=${mixSel.eta}`);
  }

  // katları birleştir
  const merge = (list) => {
    if (!list.length) return null;
    const rowsAll = list.flatMap((e) => e.rows);
    const ps = rowsAll.map((r) => r.p), ys = rowsAll.map((r) => r.y);
    const rel = reliability(ps, ys), acc = accuracy(ps, ys);
    const blocks = new Map();
    for (const r of rowsAll) { if (!blocks.has(r.day)) blocks.set(r.day, []); blocks.get(r.day).push(r); }
    const w = (k) => list.reduce((a, e) => a + e[k] * e.n, 0) / list.reduce((a, e) => a + e.n, 0);
    return { n: rowsAll.length, brier: brier(ps, ys), logloss: logloss(ps, ys), ece: rel.ece, reliability: rel.curve, accuracy: acc.accuracy, balancedAccuracy: acc.balanced, meanLogScore: w('meanLogScore'), pinballAvg: w('pinballAvg'), maeBp: w('maeBp'), rows: rowsAll, blocks };
  };
  const results = {};
  for (const b of ablations) {
    const m = merge(allTest[b]);
    results[b] = m ? m : { status: 'UNTESTED', reason: b === 'B3' ? 'Tarihsel L1 kotasyon (bookTicker) arşivi yok; canlı günlük birikince test edilecek' : b === 'B5' ? 'Kuyruk tepkisi için artımlı L2 gerekir; yalnız canlı günlükte var' : b === 'B6' ? 'Eşzamanlı ikinci venue geçmişi yok' : 'model eğitilemedi' };
  }
  // B1'e göre Brier farkı (gün blok bootstrap)
  const base = results.B1;
  const pairs = {};
  for (const b of ['B0', 'B2', 'B4a', 'B7']) {
    const m = results[b];
    if (!m?.rows || !base?.rows) continue;
    const baseMap = new Map(base.rows.map((r) => [r.t, r]));
    const blocks = [...m.blocks.values()].map((rs) => rs.filter((r) => baseMap.has(r.t)).map((r) => [r, baseMap.get(r.t)]));
    const stat = (pairsRows) => mean(pairsRows.map(([a, c]) => (c.p - c.y) ** 2 - (a.p - a.y) ** 2)); // >0: b, B1'den iyi
    const all = blocks.flat();
    pairs[b] = { brierImprovementVsB1: stat(all), ci95: blockBootstrap(blocks, stat, { seed: SEED }), n: all.length };
  }
  // kâğıt işlemler (B7, ayrıca B1 ve B2 karşılaştırma için)
  const paper = {};
  for (const b of ['B1', 'B2', 'B7']) {
    if (!results[b]?.rows) continue;
    paper[b] = {};
    for (const cost of COSTS) {
      const decisions = paperDecisions(results[b], cost);
      for (const L of LATENCIES) {
      const tr = paperTrades(decisions, cost, L);
      const st = equityStats(tr.map((x) => x.net));
      const byDay = new Map();
      for (const x of tr) { if (!byDay.has(x.day)) byDay.set(x.day, []); byDay.get(x.day).push(x); }
      paper[b][`${cost}bp_${L}ms`] = {
        cost, latencyMs: Number(L), trades: tr.length, turnover: tr.length / results[b].n,
        netMeanBp: st.mean, netTotalBp: st.total, maxDD: st.maxDD, cvar5: st.cvar5,
        grossMeanBp: tr.length ? mean(tr.map((x) => x.gross)) : null,
        long: tr.filter((x) => x.side === 'LONG').length, short: tr.filter((x) => x.side === 'SHORT').length,
        quotedVsFillBp: tr.length ? mean(tr.map((x) => 1e4 * Math.abs(Math.log(x.entry / x.quotedClose)))) : null,
        ci95NetMean: tr.length > 10 ? blockBootstrap([...byDay.values()], (rs) => mean(rs.map((x) => x.net)), { seed: SEED }) : null,
        equity: st.curve.filter((_, i) => i % Math.max(1, Math.floor(st.curve.length / 300)) === 0)
      };
      }
    }
  }
  // rejim (volatilite üçte biri) kırılımı — B7
  const regime = {};
  if (results.B7?.rows) {
    const vs = results.B7.rows.map((r) => r.vol).sort((a, b) => a - b);
    const q1 = vs[Math.floor(vs.length / 3)], q2 = vs[Math.floor((2 * vs.length) / 3)];
    for (const [nm, f] of [['düşük oynaklık', (v) => v <= q1], ['orta', (v) => v > q1 && v <= q2], ['yüksek oynaklık', (v) => v > q2]]) {
      const rs = results.B7.rows.filter((r) => f(r.vol));
      const rb = results.B1.rows.filter((r) => f(r.vol));
      regime[nm] = { n: rs.length, brierB7: brier(rs.map((r) => r.p), rs.map((r) => r.y)), brierB1: brier(rb.map((r) => r.p), rb.map((r) => r.y)) };
    }
  }
  const ctrl = Object.fromEntries(Object.entries(controls).map(([k, list]) => [k, list.length ? (() => { const m = merge(list); return { n: m.n, brier: m.brier, logloss: m.logloss, accuracy: m.accuracy }; })() : null]));
  const baseRate = results.B0?.rows ? mean(results.B0.rows.map((r) => r.y)) : null;

  // hipotez kararı
  const b7 = pairs.B7;
  let verdict = 'UNTESTED';
  if (b7) {
    if (b7.ci95.lo > 0) verdict = 'PASS: B7, B1 (fiyat-only) üzerine istatistiksel olarak anlamlı Brier iyileşmesi sağladı';
    else verdict = 'FAILED TO BEAT PRICE-ONLY: B7 iyileşmesinin %95 güven aralığı sıfırı içeriyor veya negatif';
  }

  const codeHash = sha256(['lib/bayesian.mjs', 'lib/model-features.mjs', 'lib/calibration.mjs', 'lib/metrics.mjs', 'lib/risk.mjs', 'replay/walk_forward.mjs'].map((f) => readFileSync(join(KOK, f), 'utf8')).join('\n'));
  const strip = (m) => (m && m.rows ? { n: m.n, brier: m.brier, logloss: m.logloss, ece: m.ece, accuracy: m.accuracy, balancedAccuracy: m.balancedAccuracy, meanLogScore: m.meanLogScore, pinballAvg: m.pinballAvg, maeBp: m.maeBp, reliability: m.reliability } : m);
  const report = {
    generatedAt: new Date().toISOString(), origin: 'REAL (Binance resmî arşivi, tekrar oynatma)', venue: 'Binance USDⓈ-M', market: 'BTCUSDT perpetual',
    datasetSha256: datasetHash, codeSha256: codeHash, seed: SEED, barFiles: files.length, days: { first: days[0], last: days.at(-1), count: days.length },
    config: { FOLDS, TEST_DAYS, VAL_DAYS, EMBARGO_BARS, FLAT_BP, COSTS, LATENCIES, GRID, gate: DEFAULT_GATE, assumptions: manifest?.assumptions },
    folds, baseRateUp: baseRate,
    ablation: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, strip(v)])),
    vsB1: pairs, paper, regime, controls: ctrl, verdict
  };
  mkdirSync(OUT, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  writeFileSync(join(OUT, `backtest-${stamp}.json`), JSON.stringify(report, null, 2));
  writeFileSync(join(OUT, 'backtest-latest.json'), JSON.stringify(report, null, 2));
  if (lastModel) writeFileSync(join(OUT, 'model-latest.json'), JSON.stringify({ ...lastModel, datasetSha256: datasetHash, codeSha256: codeHash, verdict }, null, 2));
  console.log(JSON.stringify({ verdict, ablation: Object.fromEntries(Object.entries(report.ablation).map(([k, v]) => [k, v?.brier !== undefined ? { n: v.n, brier: +v.brier.toFixed(5), acc: +v.accuracy.toFixed(4), ll: +v.logloss.toFixed(5) } : v?.status])), vsB1: Object.fromEntries(Object.entries(pairs).map(([k, v]) => [k, { d: v.brierImprovementVsB1, lo: v.ci95.lo, hi: v.ci95.hi }])), controls: ctrl }, null, 1));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
