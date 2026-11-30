// İşlem karar kapısı. Yalnız PAPER/SIGNAL: hiçbir borsaya emir gönderilmez, API anahtarı gerekmez.
// (A) yön olasılığı ile (B) yürütülebilir fiyattan net kârlılığı AYRI tutar.

export const PAPER_ONLY = true;

export const DEFAULT_GATE = Object.freeze({
  takerFeeBp: 5,          // tek yön taker ücreti (Binance USDⓈ-M VIP0: %0,05) — tur başına 2x
  latencySlipBp: 0.5,     // gecikme kayması varsayımı (tek yön)
  minEdgeBp: 0,           // önceden kayıtlı eşik: beklenen NET getiri bunun üstünde olmalı
  minProbNet: 0.55,       // P(net > 0) alt sınırı
  maxSpreadBp: 2,
  maxStalenessMs: 3000,
  minVenues: 1,
  maxDisagreement: 1.0,
  minQ05Bp: -60,          // kuyruk riski: %5 kuantil bundan kötü olmamalı
  requireCalibration: true
});

/** Tur maliyeti (giriş + çıkış), baz puan */
export function roundTripCostBp(g = DEFAULT_GATE, spreadBp = 0) {
  return 2 * g.takerFeeBp + 2 * g.latencySlipBp + spreadBp;
}

/**
 * Beklenen yürütülebilir getiriler.
 * Uzun: giriş = ask, çıkış = sonraki bid.  ExpectedExecutableLongBP = E[r] - spread - ücretler - kayma
 * Kısa: giriş = bid, çıkış = sonraki ask.   ExpectedExecutableShortBP = -E[r] - spread - ücretler - kayma
 * (Orta fiyat getirisi r ve sabit spread varsayımı; finansman 1 dakikada ihmal edilir, ayrıca raporlanır.)
 */
export function expectedExecutable(expectedBp, spreadBp, g = DEFAULT_GATE) {
  const cost = roundTripCostBp(g, spreadBp);
  return { long: expectedBp - cost, short: -expectedBp - cost, costBp: cost };
}

/**
 * @param {object} f  tahmin (summarize çıktısı + bağlam)
 * @param {object} ctx {dataState, syncedVenues, spreadBp, stalenessMs, calibrated}
 * @returns {{decision:'LONG'|'SHORT'|'WAIT'|'NO DATA', reasons:string[], exec:object}}
 */
export function gate(f, ctx, g = DEFAULT_GATE) {
  const reasons = [];
  if (!f || ctx.dataState !== 'OK') {
    return { decision: 'NO DATA', reasons: [ctx.dataState || 'NO_FORECAST'], exec: null };
  }
  if (ctx.syncedVenues < g.minVenues) reasons.push('FEW_VENUES');
  if (ctx.stalenessMs !== null && ctx.stalenessMs > g.maxStalenessMs) reasons.push('STALE_BOOK');
  if (ctx.spreadBp !== null && ctx.spreadBp > g.maxSpreadBp) reasons.push('WIDE_SPREAD');
  if (g.requireCalibration && !ctx.calibrated) reasons.push('NOT_CALIBRATED');
  if (f.model_uncertainty > g.maxDisagreement) reasons.push('MODEL_DISAGREEMENT');
  if (f.q05_bp < g.minQ05Bp) reasons.push('TAIL_RISK');
  const exec = expectedExecutable(f.expected_bp, ctx.spreadBp ?? 0, g);
  const cost = exec.costBp;
  const pLong = f.p_long_net_positive_cost ?? f.p_long_net_positive;
  const pShort = f.p_short_net_positive_cost ?? f.p_short_net_positive;
  let decision = 'WAIT';
  if (!reasons.length) {
    if (exec.long > g.minEdgeBp && pLong >= g.minProbNet) decision = 'LONG';
    else if (exec.short > g.minEdgeBp && pShort >= g.minProbNet) decision = 'SHORT';
    else reasons.push(Math.max(exec.long, exec.short) <= g.minEdgeBp ? 'EDGE_BELOW_COST' : 'PROB_NET_TOO_LOW');
  }
  return { decision, reasons, exec: { ...exec, costBp: cost, pLongNet: pLong, pShortNet: pShort } };
}
