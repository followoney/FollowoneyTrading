// Canlı L2 + işlem özellikleri (tek venue). Tüm zaman pencereleri ALINMA zamanına (received_ts) göredir:
// karar anında gerçekten erişilebilen veri. Pencere (t-w, t]: başlangıç HARİÇ, bitiş DAHİL.
//
// Önemli dürüstlük sınırları:
//  - L2 bir fiyat düzeyi haritasıdır; bireysel emir, sıra konumu, gizli/iceberg emir, piyasa yapıcı kimliği yoktur.
//  - Bir seviyedeki azalış = işlemle açıklanan kısım (tükenme) + açıklanamayan kısım (ÇEKİLME VEKİLİ).
//    Açıklanamayan kısım "kesin iptal" değildir: aynı 100 ms'lik pakette ekleme+iptal+işlem birbirini götürebilir.
//  - aggTrade ve depth farklı soketlerden gelir; eşleştirme borsa zamanı ±matchWindowMs ile yapılır, güven bayrağı taşır.
import { SIDE_BID, SIDE_ASK, walkBook } from './book-reconstruction.mjs';

export const WINDOWS_S = [5, 15, 30];
export const DIST_BP = [2, 5, 10, 25, 50];
export const LEVELS_N = [1, 5, 10, 20, 50];

class TimedList {
  constructor(maxAgeMs) { this.a = []; this.maxAgeMs = maxAgeMs; }
  push(ts, v) { this.a.push([ts, v]); }
  prune(now) {
    const lim = now - this.maxAgeMs;
    let i = 0;
    while (i < this.a.length && this.a[i][0] <= lim) i++;
    if (i) this.a.splice(0, i);
  }
  /** (from, to] aralığında f ile toplam */
  sum(from, to, f = (v) => v) {
    let s = 0;
    for (const [ts, v] of this.a) if (ts > from && ts <= to) s += f(v);
    return s;
  }
  count(from, to) {
    let n = 0;
    for (const [ts] of this.a) if (ts > from && ts <= to) n++;
    return n;
  }
  /** ts <= t olan son kayıt */
  lastAtOrBefore(t) {
    for (let i = this.a.length - 1; i >= 0; i--) if (this.a[i][0] <= t) return this.a[i][1];
    return null;
  }
}

/** Cont–Kukanov–Stoikov en iyi kotasyon OFI olayı (baz birim). Pozitif = alış baskısı. */
export function ofiEvent(prev, cur) {
  if (!prev || !cur) return 0;
  const eBid = (cur.bidPx >= prev.bidPx ? cur.bidQty : 0) - (cur.bidPx <= prev.bidPx ? prev.bidQty : 0);
  const eAsk = -(cur.askPx <= prev.askPx ? cur.askQty : 0) + (cur.askPx >= prev.askPx ? prev.askQty : 0);
  return eBid + eAsk;
}

/** Mesafe ağırlığı phi(d) = exp(-|d_bp| / tau_bp) */
export const phi = (dBp, tauBp) => Math.exp(-Math.abs(dBp) / tauBp);

/**
 * Çok seviyeli OFI (mutlak fiyat seviyeli): yalnız GERÇEKTEN değişen fiyat seviyeleri sayılır.
 * Orta fiyat kaydı tek başına (seviye değişmeden) sıfır üretir; seviye-indeksli OFI'deki sahte
 * ekleme/iptal etkisi oluşmaz.  MLOFI = Σ_bid φ(d)·ΔQ·p − Σ_ask φ(d)·ΔQ·p   (USD)
 */
export function mlofi(changes, scale, midRef, tauBp) {
  if (!changes || !midRef) return 0;
  let s = 0;
  for (const [side, tick, oldQ, newQ] of changes) {
    const px = tick / scale;
    const w = phi(((px - midRef) / midRef) * 1e4, tauBp);
    const d = (newQ - oldQ) * px * w;
    s += side === SIDE_BID ? d : -d;
  }
  return s;
}

/** φ ağırlıklı derinlik ve dengesizlik: Idepth = (Dbid − Dask)/(Dbid + Dask + ε) */
export function depthImbalance(bidLevels, askLevels, mid, tauBp) {
  let Db = 0, Da = 0;
  for (const [p, q] of bidLevels) if (p <= mid) Db += phi(((mid - p) / mid) * 1e4, tauBp) * q * p;
  for (const [p, q] of askLevels) if (p >= mid) Da += phi(((p - mid) / mid) * 1e4, tauBp) * q * p;
  return { Dbid: Db, Dask: Da, Idepth: (Db - Da) / (Db + Da + 1e-9) };
}

export class VenueFeatureEngine {
  constructor({ venue, book, tauBp = 10, matchWindowMs = 500, refillWindowMs = 5000 }) {
    this.venue = venue;
    this.book = book;
    this.tauBp = tauBp;
    this.matchWindowMs = matchWindowMs;
    this.refillWindowMs = refillWindowMs;
    const keep = 35000;
    this.trades = new TimedList(keep);       // [r, {side, usd, qty, px, T}]
    this.ofi = new TimedList(keep);          // [r, usd]
    this.mlofi = new TimedList(keep);        // [r, usd]
    this.depl = new TimedList(keep);         // [knownAt, {side, usd}]
    this.withdraw = new TimedList(keep);     // [knownAt, {side, usd}]
    this.refill = new TimedList(keep);       // [r, {side, usd}]
    this.unexplainedTrade = new TimedList(keep); // [knownAt, {side, usd}] görünür tükenmeyle açıklanamayan agresif hacim
    this.depthHist = new TimedList(keep);    // [r, {Dbid, Dask, mid}]
    this.pendingDec = [];                    // görünür azalışlar (eşleştirme bekliyor)
    this.pendingTrades = new Map();          // "side:tick" -> [{T, r, qty}]
    this.depletedAt = new Map();             // "side:tick" -> {qty, until}
    this.lastTop = null;
    this.matchedQty = 0;
    this.takerQty = 0;
    this.lastDepthR = 0;
    this.lastTradeR = 0;
  }

  onTrade(tr) {
    const r = tr.received_ts;
    this.lastTradeR = r;
    this.trades.push(r, { side: tr.taker_side, usd: tr.notional_usd, qty: tr.qty_base, px: tr.price, T: tr.exchange_ts });
    // alış agresörü satış (ask) seviyesini tüketir, satış agresörü alış (bid) seviyesini
    const consumed = tr.taker_side === 'buy' ? SIDE_ASK : SIDE_BID;
    const key = consumed + ':' + this.book.toTick(tr.price);
    if (!this.pendingTrades.has(key)) this.pendingTrades.set(key, []);
    this.pendingTrades.get(key).push({ T: tr.exchange_ts, r, qty: tr.qty_base, px: tr.price });
    this.takerQty += tr.qty_base;
    this.#finalize(r, false);
  }

  onDepth(ev) {
    const r = ev.received_ts;
    this.lastDepthR = r;
    const top = this.book.isSynced ? this.book.top() : null;
    if (ev.is_snapshot && !ev.changes) {
      // anlık görüntüden yeniden kurulum: önceki duruma göre değişim bilinmiyor -> akış olayları üretilmez
      this.lastTop = top;
      this.pendingDec = [];
      this.pendingTrades.clear();
      this.#recordDepth(r, top);
      return;
    }
    const before = ev.topBefore ?? this.lastTop;
    if (before && top) this.ofi.push(r, ofiEvent(before, top) * top.mid);
    if (before) this.mlofi.push(r, mlofi(ev.changes, this.book.scale, before.mid, this.tauBp));
    for (const [side, tick, oldQ, newQ] of ev.changes || []) {
      const px = tick / this.book.scale;
      const key = side + ':' + tick;
      if (newQ < oldQ) {
        this.pendingDec.push({ side, tick, key, qty: oldQ - newQ, E: ev.exchange_ts, r, px });
      } else if (newQ > oldQ) {
        // yeniden dolum: yakın zamanda AYNI mutlak fiyatta tükenme olduysa, artışın en fazla o kadarı
        const d = this.depletedAt.get(key);
        if (d && r <= d.until && d.qty > 0) {
          const ref = Math.min(newQ - oldQ, d.qty);
          d.qty -= ref;
          this.refill.push(r, { side, usd: ref * px });
        }
      }
    }
    this.lastTop = top;
    this.#recordDepth(r, top);
    this.#finalize(r, false);
  }

  #recordDepth(r, top) {
    // "işlemler öncesi" payda için derinlik geçmişi: en fazla 250 ms'de bir, sıralamasız O(n)
    if (!top || r - (this.lastDepthRec ?? -Infinity) < 250) return;
    this.lastDepthRec = r;
    const sc = this.book.scale, mid = top.mid;
    let Db = 0, Da = 0;
    for (const [t, q] of this.book.bids) { const p = t / sc; if (p <= mid) Db += phi(((mid - p) / mid) * 1e4, this.tauBp) * q * p; }
    for (const [t, q] of this.book.asks) { const p = t / sc; if (p >= mid) Da += phi(((p - mid) / mid) * 1e4, this.tauBp) * q * p; }
    this.depthHist.push(r, { Dbid: Db, Dask: Da, mid });
  }

  /** Eşleştirme penceresi dolmuş azalışları kesinleştir (knownAt = r + matchWindowMs) */
  #finalize(now, force = true) {
    // olay başına değil en fazla 100 ms'de bir (çerçeve isteğinde her zaman) — sonuç aynı, maliyet düşük
    if (!force && now - (this.lastFinalize ?? -Infinity) < 100) return;
    this.lastFinalize = now;
    const keep = [];
    for (const dec of this.pendingDec) {
      if (dec.r + this.matchWindowMs > now) { keep.push(dec); continue; }
      const knownAt = dec.r + this.matchWindowMs;
      const list = this.pendingTrades.get(dec.key) || [];
      let need = dec.qty, explained = 0;
      for (const t of list) {
        if (need <= 1e-12) break;
        if (Math.abs(t.T - dec.E) > this.matchWindowMs || t.qty <= 1e-12) continue;
        const take = Math.min(need, t.qty);
        t.qty -= take; need -= take; explained += take;
      }
      this.matchedQty += explained;
      const withdrawn = dec.qty - explained;
      if (explained > 0) {
        this.depl.push(knownAt, { side: dec.side, usd: explained * dec.px });
        const d = this.depletedAt.get(dec.key) || { qty: 0, until: 0 };
        d.qty += explained;
        d.until = knownAt + this.refillWindowMs;
        this.depletedAt.set(dec.key, d);
      }
      if (withdrawn > 1e-12) this.withdraw.push(knownAt, { side: dec.side, usd: withdrawn * dec.px });
    }
    this.pendingDec = keep;
    // süresi dolan işlem kayıtları: görünür azalışla eşleşmeyen agresif hacim
    for (const [key, list] of this.pendingTrades) {
      const rest = [];
      for (const t of list) {
        if (t.r + 2 * this.matchWindowMs > now) { rest.push(t); continue; }
        if (t.qty > 1e-12) this.unexplainedTrade.push(t.r + 2 * this.matchWindowMs, { side: key.startsWith(SIDE_ASK) ? 'buy' : 'sell', usd: t.qty * t.px });
      }
      if (rest.length) this.pendingTrades.set(key, rest); else this.pendingTrades.delete(key);
    }
    for (const [k, d] of this.depletedAt) if (now > d.until) this.depletedAt.delete(k);
    for (const l of [this.trades, this.ofi, this.mlofi, this.depl, this.withdraw, this.refill, this.unexplainedTrade, this.depthHist]) l.prune(now);
  }

  /**
   * asof anındaki özellik çerçevesi. known_at_ts <= asof garanti edilir.
   * @returns {object} FeatureFrame
   */
  frame(asof) {
    this.#finalize(asof);
    const missing = {};
    const top = this.book.isSynced ? this.book.top() : null;
    const staleness = this.lastDepthR ? asof - this.lastDepthR : null;
    const f = { asof_ts: asof, venue: this.venue, windows: {} };
    for (const w of WINDOWS_S) {
      const from = asof - w * 1000;
      const buyUsd = this.trades.sum(from, asof, (v) => (v.side === 'buy' ? v.usd : 0));
      const sellUsd = this.trades.sum(from, asof, (v) => (v.side === 'sell' ? v.usd : 0));
      const pre = this.depthHist.lastAtOrBefore(from);
      const dAsk = this.depl.sum(from, asof, (v) => (v.side === SIDE_ASK ? v.usd : 0));
      const dBid = this.depl.sum(from, asof, (v) => (v.side === SIDE_BID ? v.usd : 0));
      const rAsk = this.refill.sum(from, asof, (v) => (v.side === SIDE_ASK ? v.usd : 0));
      const rBid = this.refill.sum(from, asof, (v) => (v.side === SIDE_BID ? v.usd : 0));
      const wAsk = this.withdraw.sum(from, asof, (v) => (v.side === SIDE_ASK ? v.usd : 0));
      const wBid = this.withdraw.sum(from, asof, (v) => (v.side === SIDE_BID ? v.usd : 0));
      const uBuy = this.unexplainedTrade.sum(from, asof, (v) => (v.side === 'buy' ? v.usd : 0));
      const uSell = this.unexplainedTrade.sum(from, asof, (v) => (v.side === 'sell' ? v.usd : 0));
      f.windows[w] = {
        buyTakerUsd: buyUsd, sellTakerUsd: sellUsd, trades: this.trades.count(from, asof),
        aggressorDelta: buyUsd - sellUsd,
        normalizedPressure: pre ? buyUsd / (pre.Dask + 1e-9) - sellUsd / (pre.Dbid + 1e-9) : null,
        ofiL1Usd: this.ofi.sum(from, asof),
        mlofiUsd: this.mlofi.sum(from, asof),
        depletionAsk: dAsk, depletionBid: dBid,
        refillAsk: rAsk, refillBid: rBid,
        withdrawalAsk: wAsk, withdrawalBid: wBid,
        refillRatioAsk: dAsk > 0 ? rAsk / dAsk : null,
        refillRatioBid: dBid > 0 ? rBid / dBid : null,
        unexplainedBuyUsd: uBuy, unexplainedSellUsd: uSell
      };
      if (!pre) missing[`normalizedPressure_${w}`] = true;
    }
    if (top) {
      const bids = this.book.levels(SIDE_BID, 1000);
      const asks = this.book.levels(SIDE_ASK, 1000);
      const di = depthImbalance(bids, asks, top.mid, this.tauBp);
      const band = {};
      for (const d of DIST_BP) {
        let b = 0, a = 0;
        for (const [p, q] of bids) { if ((top.mid - p) / top.mid * 1e4 <= d) b += p * q; else break; }
        for (const [p, q] of asks) { if ((p - top.mid) / top.mid * 1e4 <= d) a += p * q; else break; }
        band[d] = { bidUsd: b, askUsd: a, imb: (b - a) / (b + a + 1e-9) };
      }
      const lv = {};
      for (const n of LEVELS_N) {
        let b = 0, a = 0;
        for (let i = 0; i < n && i < bids.length; i++) b += bids[i][0] * bids[i][1];
        for (let i = 0; i < n && i < asks.length; i++) a += asks[i][0] * asks[i][1];
        lv[n] = { bidUsd: b, askUsd: a, imb: (b - a) / (b + a + 1e-9) };
      }
      f.book = {
        mid: top.mid, bestBid: top.bidPx, bestAsk: top.askPx, spreadBp: top.spreadBp,
        microprice: top.microprice, micropriceOffsetBp: ((top.microprice - top.mid) / top.mid) * 1e4,
        Dbid: di.Dbid, Dask: di.Dask, Idepth: di.Idepth, band, levels: lv,
        walkBuy100k: walkBook(asks, { usd: 100000 }, top.mid),
        walkSell100k: walkBook(bids, { usd: 100000 }, top.mid),
        coverageBp: this.book.coverageBp(),
        ladder: { bids: bids.slice(0, 50), asks: asks.slice(0, 50) }
      };
    } else {
      missing.book = true;
    }
    f.staleness_ms = staleness;
    f.quality = {
      synced: this.book.isSynced,
      invalidReason: this.book.invalidReason,
      tradeDepthMatchRate: this.takerQty > 0 ? this.matchedQty / this.takerQty : null,
      decompositionObserved: false // L2'den ekleme/iptal/işlem ayrışımı kesin GÖZLENMEZ
    };
    f.missing_mask = missing;
    f.known_at_ts = Math.min(asof, Math.max(this.lastDepthR, this.lastTradeR));
    f.data_state = !this.book.isSynced ? 'NO DATA' : staleness !== null && staleness > 3000 ? 'STALE' : 'OK';
    return f;
  }
}
