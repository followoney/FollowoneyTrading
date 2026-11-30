// Ortak işlem hattı: canlı servis ve günlük tekrar oynatma (replay) AYNI kodu kullanır.
// Girdi: günlük kayıtları {v, c, r, m} (venue, kanal, alındığı zaman, ham mesaj). Saat: kayıtların r değeri.
import { BinanceUsdmCore } from '../adapters/binance_usdm.mjs';
import { HyperliquidCore } from '../adapters/hyperliquid.mjs';
import { VenueFeatureEngine } from './features.mjs';
import { BarBuilder } from './bars.mjs';
import { LPE } from './lpe.mjs';
import { buildRows, EXPERT_DEFS } from './model-features.mjs';
import { Expert, RegimeMixture, summarize, expertLogLik } from './bayesian.mjs';
import { applyCalibration } from './calibration.mjs';
import { gate, roundTripCostBp, DEFAULT_GATE } from './risk.mjs';

const nad = (b, s) => (b + s > 0 ? (b - s) / (b + s) : 0);

/** walk_forward'un dışa aktardığı modeli yükler */
export function loadModel(json) {
  if (!json) return null;
  const experts = json.experts.map((e) => {
    const x = new Expert(e.name, EXPERT_DEFS[e.name].fn);
    Object.assign(x, { fitted: e.fitted, n: e.n, nu: e.nu, lambda: e.lambda, c: e.c, model: e.model, scaler: e.scaler });
    return x;
  }).filter((e) => e.fitted);
  return { ...json, experts };
}

export class Pipeline {
  /**
   * @param {object} o
   * @param {'REAL'|'REPLAY'|'DEMO'} o.origin
   * @param {object|null} o.model  loadModel çıktısı
   * @param {Array<object>} [o.seedBars]  ısınma için geçmiş çubuklar (ör. REST klines)
   * @param {(e:object)=>void} [o.onEvent] tahmin/karar/sonuç olayları (değişmez kayıt)
   */
  constructor({ origin, model = null, seedBars = [], onEvent, gateCfg = DEFAULT_GATE, emitDelayMs = 250 }) {
    this.origin = origin;
    this.model = model;
    this.gateCfg = gateCfg;
    this.onEvent = onEvent ?? (() => {});
    this.emitDelayMs = emitDelayMs;
    this.bn = new BinanceUsdmCore();
    this.hl = new HyperliquidCore();
    this.fe = {
      binance: new VenueFeatureEngine({ venue: 'binance', book: this.bn.book }),
      hyperliquid: new VenueFeatureEngine({ venue: 'hyperliquid', book: this.hl.book })
    };
    this.bars = new BarBuilder({ emitDelayMs });
    this.hlBars = new BarBuilder({ emitDelayMs });
    this.lpe = new LPE();
    this.lpeSeries = [];
    this.barHist = [...seedBars];
    this.forecasts = [];
    this.paper = [];
    this.audit = [];
    this.mixture = model ? new RegimeMixture(model.experts.map((e) => e.name), { h: model.mixture.h, eta: model.mixture.eta }) : null;
    this.pendingForecast = null;
    this.nextEmit = null;
    this.lastFrameTs = 0;
    this.now = 0;
    this.lastFrame = {};
    this.invalid = {};
    this.bn.on('trade', (t) => { this.fe.binance.onTrade(t); this.bars.onTrade(t); });
    this.bn.on('depth', (d) => this.fe.binance.onDepth(d));
    this.hl.on('trade', (t) => { this.fe.hyperliquid.onTrade(t); this.hlBars.onTrade(t); });
    this.hl.on('depth', (d) => this.fe.hyperliquid.onDepth(d));
    for (const [v, c] of [['binance', this.bn], ['hyperliquid', this.hl]]) {
      c.on('invalid', (e) => { this.invalid[v] = e; this.log(`${v}: ${e.reason}`); });
      c.on('synced', () => { delete this.invalid[v]; this.log(`${v}: senkron`); });
    }
  }

  log(msg) {
    this.audit.push({ ts: this.now, msg });
    if (this.audit.length > 200) this.audit.shift();
  }

  /** Günlük kaydı işle (canlıda BinanceUsdmLive/HyperliquidLive onRaw ile aynı biçim) */
  ingest(rec) {
    if (this.startedAt === undefined) this.startedAt = rec.r;
    this.tick(rec.r);
    if (rec.v === 'binance') {
      if (rec.c === 'depth') this.bn.handleDepthRaw(rec.m, rec.r);
      else if (rec.c === 'trade') this.bn.handleTradeRaw(rec.m, rec.r);
      else if (rec.c === 'snapshot') this.bn.handleSnapshot(rec.m, rec.r);
      else if (rec.c === 'status' && /depth:open/.test(rec.m)) { this.bn.book.reset('RECONNECT'); this.bn.sync.buffer = []; }
    } else if (rec.v === 'hyperliquid') {
      if (rec.c === 'ws') this.hl.handleRaw(rec.m, rec.r);
      else if (rec.c === 'status' && rec.m === 'close') this.hl.book.reset('DISCONNECTED');
    }
  }

  /** Saat ilerletme: 1 sn'lik çerçeveler ve çubuk kapanışı (barEnd + emitDelay) */
  tick(now) {
    if (now < this.now) return; // saat geri gitmez
    this.now = now;
    if (this.nextEmit === null) this.nextEmit = now - (now % 60000) + 60000 + this.emitDelayMs;
    while (now >= this.nextEmit) {
      this.#emitBar(this.nextEmit);
      this.nextEmit += 60000;
    }
    if (now - this.lastFrameTs >= 1000) {
      this.lastFrameTs = now - (now % 1000);
      this.#frame(this.lastFrameTs);
    }
  }

  #frame(ts) {
    for (const v of Object.keys(this.fe)) this.lastFrame[v] = this.fe[v].frame(ts);
    const out = this.lpe.update(this.lastFrame.binance, ts);
    this.lpeSeries.push({ ts, ...out, z: undefined });
    if (this.lpeSeries.length > 1800) this.lpeSeries.shift();
  }

  #l2Summary(emitTs) {
    const f = this.fe.binance.frame(emitTs);
    if (f.data_state !== 'OK' || !f.book) return { state: f.data_state, l2: null, bd: null };
    const w = f.windows[15];
    const depthRef = (f.book.Dbid + f.book.Dask) / 2 || 1;
    const hlF = this.fe.hyperliquid.frame(emitTs);
    const cov = f.book.coverageBp;
    // ±%1/2/5 bant dengesizliği (yalnız defter kapsamı yetiyorsa; yoksa EKSİK — sıfır sayılmaz)
    const bands = {};
    for (const pct of [1, 2, 5]) {
      const bp = pct * 100;
      if (cov.bid >= bp && cov.ask >= bp) {
        let b = 0, a = 0;
        for (const [p, q] of this.bn.book.levels('bid')) { if ((f.book.mid - p) / f.book.mid * 1e4 <= bp) b += p * q; else break; }
        for (const [p, q] of this.bn.book.levels('ask')) { if ((p - f.book.mid) / f.book.mid * 1e4 <= bp) a += p * q; else break; }
        bands[pct] = (b - a) / (b + a);
      } else bands[pct] = null;
    }
    return {
      state: 'OK',
      frame: f,
      l2: {
        ofiNorm15: w.ofiL1Usd / depthRef,
        mlofiNorm15: w.mlofiUsd / depthRef,
        idepth: f.book.Idepth,
        refillAsym15: (w.refillBid - w.refillAsk) / (w.depletionBid + w.depletionAsk + 1e-9),
        withdrawAsym15: (w.withdrawalAsk - w.withdrawalBid) / (w.withdrawalAsk + w.withdrawalBid + 1e-9),
        xvenuePressure: hlF.data_state === 'OK' ? nad(hlF.windows[15].buyTakerUsd, hlF.windows[15].sellTakerUsd) - nad(w.buyTakerUsd, w.sellTakerUsd) : null,
        hlState: hlF.data_state
      },
      bd: bands[1] !== null && bands[2] !== null && bands[5] !== null ? { imb1: bands[1], imb2: bands[2], imb5: bands[5] } : null
    };
  }

  #emitBar(emitTs) {
    const barStart = emitTs - this.emitDelayMs - 60000;
    const bar = this.bars.barAsOf(barStart, emitTs);
    // önceki tahminin sonucu: bu çubuğun kapanışı ile olgunlaşır
    if (this.pendingForecast) this.#mature(bar, emitTs);
    if (!bar) {
      this.log(`çubuk ${new Date(barStart).toISOString().slice(11, 16)}: işlem yok -> NO DATA`);
      this.pendingForecast = null;
      return;
    }
    const l2s = this.#l2Summary(emitTs);
    bar.l2 = l2s.l2;
    bar.bd = l2s.bd;
    bar.origin = this.origin;
    this.barHist.push(bar);
    if (this.barHist.length > 600) this.barHist.shift();
    const rows = buildRows(this.barHist);
    const row = rows.at(-1);
    const fc = this.#forecast(row, bar, l2s, emitTs);
    this.forecasts.push(fc);
    if (this.forecasts.length > 300) this.forecasts.shift();
    this.onEvent({ type: 'forecast', ...fc });
    this.pendingForecast = fc;
  }

  #forecast(row, bar, l2s, emitTs) {
    const top = this.bn.book.isSynced ? this.bn.book.top() : null;
    const base = {
      asof_ts: bar.t + 60000, forecast_emit_ts: emitTs, target_ts: bar.t + 120000, bar_t: bar.t, close: bar.c,
      known_at_ts: bar.known_at_ts, origin: this.origin, model_version: this.model?.version ?? null
    };
    let dataState = 'OK';
    if (!this.bn.book.isSynced) dataState = 'NO DATA';
    else if (l2s.state !== 'OK') dataState = l2s.state;
    else if (this.startedAt === undefined || bar.t < this.startedAt) dataState = 'PARTIAL_BAR'; // bağlanmadan önce başlamış çubuk
    if (bar.known_at_ts > emitTs) throw new Error('ileriye bakma ihlali: known_at_ts > forecast_emit_ts');
    if (!this.model) return { ...base, data_state: dataState, decision: 'NO DATA', reasons: ['NO_MODEL'], calibration_state: 'NONE' };
    const prior = this.mixture.prior();
    const comps = [];
    const preds = this.model.experts.map((e) => e.predict(row));
    preds.forEach((p, i) => { if (p) comps.push({ w: prior[i], mu: p.mu, s: p.s, nu: p.nu, name: this.model.experts[i].name }); });
    if (!comps.length) return { ...base, data_state: dataState, decision: 'NO DATA', reasons: ['NO_EXPERT_INPUT'], calibration_state: 'NONE' };
    const spreadBp = top ? top.spreadBp : null;
    const cost = roundTripCostBp(this.gateCfg, spreadBp ?? 0);
    const s = summarize(comps, { flatBp: 0.5, costBp: cost });
    const cal = this.model.calibration;
    const pUpCal = applyCalibration(cal, s.p_up);
    const d = gate({ ...s, p_long_net_positive_cost: s.p_long_net_positive, p_short_net_positive_cost: s.p_short_net_positive }, {
      dataState, syncedVenues: [this.bn.book.isSynced, this.hl.book.isSynced].filter(Boolean).length,
      spreadBp, stalenessMs: this.lastFrame.binance?.staleness_ms ?? null, calibrated: !!cal
    }, this.gateCfg);
    return {
      ...base, data_state: dataState,
      p_up: pUpCal, p_down: 1 - pUpCal, p_up_raw: s.p_up,
      p_up_flat: s.p_up_flat, p_flat: s.p_flat, p_down_flat: s.p_down_flat,
      expected_bp: s.expected_bp, q05_bp: s.q05_bp, q50_bp: s.q50_bp, q95_bp: s.q95_bp,
      p_long_net_positive: s.p_long_net_positive, p_short_net_positive: s.p_short_net_positive,
      model_uncertainty: s.model_uncertainty, weights: s.weights, cost_bp: cost,
      calibration_state: cal ? cal.type : 'NONE', decision: d.decision, reasons: d.reasons, exec: d.exec,
      entry_quote: top ? { bid: top.bidPx, ask: top.askPx } : null,
      experts_used: comps.map((c) => c.name)
    };
  }

  #mature(bar, emitTs) {
    const fc = this.pendingForecast;
    this.pendingForecast = null;
    if (!bar || bar.t !== fc.bar_t + 60000) return;
    const r = 1e4 * Math.log(bar.c / fc.close);
    // uzman ağırlıkları YALNIZ olgunlaşan sonuçla güncellenir (tahmin anındaki uzman yoğunlukları ile)
    if (this.mixture && fc.experts_used) {
      const rows = buildRows(this.barHist.filter((b) => b.t <= fc.bar_t));
      const row = rows.at(-1);
      const ll = this.model.experts.map((e) => expertLogLik(e.predict(row), r));
      this.mixture.update(ll);
    }
    const top = this.bn.book.isSynced ? this.bn.book.top() : null;
    const outcome = { type: 'outcome', bar_t: fc.bar_t, realized_bp: r, up: r > 0 ? 1 : 0, matured_at: emitTs, origin: this.origin };
    if ((fc.decision === 'LONG' || fc.decision === 'SHORT') && fc.entry_quote && top) {
      const gross = fc.decision === 'LONG' ? 1e4 * Math.log(top.bidPx / fc.entry_quote.ask) : 1e4 * Math.log(fc.entry_quote.bid / top.askPx);
      const fees = 2 * this.gateCfg.takerFeeBp;
      const tr = { bar_t: fc.bar_t, side: fc.decision, entry: fc.decision === 'LONG' ? fc.entry_quote.ask : fc.entry_quote.bid, exit: fc.decision === 'LONG' ? top.bidPx : top.askPx, gross_bp: gross, net_bp: gross - fees, mode: 'PAPER', origin: this.origin };
      this.paper.push(tr);
      outcome.paper = tr;
    }
    fc.outcome = outcome; // tahmin alanları değişmez; yalnız sonuç eklenir
    this.onEvent(outcome);
  }

  state() {
    const now = this.now;
    return {
      origin: this.origin, now,
      venues: {
        binance: { ...this.bn.bookState(now), stats: this.bn.stats, invalid: this.invalid.binance ?? null },
        hyperliquid: { ...this.hl.bookState(now), stats: this.hl.stats, invalid: this.invalid.hyperliquid ?? null }
      },
      frames: this.lastFrame,
      lpe: this.lpeSeries.slice(-900),
      bars: this.barHist.slice(-120).map((b) => ({ t: b.t, o: b.o, h: b.h, l: b.l, c: b.c, ub: b.ub, us: b.us, origin: b.origin ?? 'SEED' })),
      forecasts: this.forecasts.slice(-120),
      paper: this.paper.slice(-200),
      weights: this.mixture ? Object.fromEntries(this.model.experts.map((e, i) => [e.name, this.mixture.prior()[i]])) : null,
      audit: this.audit.slice(-40),
      model: this.model ? { version: this.model.version, trainedOn: this.model.trainedOn, experts: this.model.experts.map((e) => e.name), calibration: this.model.calibration?.type ?? 'none', mixture: this.model.mixture } : null
    };
  }
}
