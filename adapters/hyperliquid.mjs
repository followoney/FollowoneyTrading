// Hyperliquid BTC perpetual (USDC teminatlı): trades + l2Book.
// l2Book her mesajda TAM görüntü verir (her tarafta en fazla 20 seviye) — artımlı değil.
// Binance ile AYNI defter gibi birleştirilmez; ayrı venue olarak tutulur.
import { EventEmitter } from 'node:events';
import { BookState, SIDE_BID, SIDE_ASK } from '../lib/book-reconstruction.mjs';

export const HYPERLIQUID_META = Object.freeze({
  venue: 'hyperliquid',
  instrument: 'BTC',
  contractType: 'linear_perp',
  quote: 'USDC',
  priceDecimals: 1,
  contractMultiplier: 1
});

const WS = 'wss://api.hyperliquid.xyz/ws';

export class HyperliquidCore extends EventEmitter {
  constructor() {
    super();
    this.meta = HYPERLIQUID_META;
    this.book = new BookState(HYPERLIQUID_META);
    this.seenTids = new Set();
    this.tidOrder = [];
    this.stats = { trades: 0, duplicateTrades: 0, books: 0, badMessages: 0 };
    this.lastDepthReceived = 0;
    this.lastTradeReceived = 0;
  }

  handleRaw(raw, receivedTs) {
    let m;
    try { m = JSON.parse(raw); } catch { this.stats.badMessages++; return; }
    if (m.channel === 'l2Book' && m.data && m.data.levels) {
      const before = this.book.isSynced ? this.book.top() : null;
      const old = { bids: new Map(this.book.bids), asks: new Map(this.book.asks) };
      const ok = this.book.applySnapshot({
        bids: m.data.levels[0].map((x) => [x.px, x.sz]),
        asks: m.data.levels[1].map((x) => [x.px, x.sz]),
        seq: m.data.time, exchangeTs: m.data.time, receivedTs
      });
      this.stats.books++;
      this.lastDepthReceived = receivedTs;
      this.clockSkewMs = receivedTs - m.data.time;
      if (!ok) {
        this.emit('invalid', { venue: this.meta.venue, reason: 'CROSSED_SNAPSHOT', receivedTs });
        return;
      }
      // Tam görüntüden seviye değişimlerini türet (yalnızca görünen 20 seviye içinde).
      const changes = [];
      diffSide(SIDE_BID, old.bids, this.book.bids, changes);
      diffSide(SIDE_ASK, old.asks, this.book.asks, changes);
      this.emit('depth', {
        venue: this.meta.venue, instrument_id: this.meta.instrument, exchange_ts: m.data.time,
        received_ts: receivedTs, update_seq: m.data.time, is_snapshot: true, changes,
        topBefore: before, quality: 'TOP20_SNAPSHOT'
      });
    } else if (m.channel === 'trades' && Array.isArray(m.data)) {
      this.lastTradeReceived = receivedTs;
      for (const t of m.data) {
        if (this.seenTids.has(t.tid)) { this.stats.duplicateTrades++; continue; }
        this.seenTids.add(t.tid);
        this.tidOrder.push(t.tid);
        if (this.tidOrder.length > 20000) this.seenTids.delete(this.tidOrder.shift());
        this.stats.trades++;
        const price = Number(t.px), qty = Number(t.sz);
        this.emit('trade', {
          venue: this.meta.venue, instrument_id: this.meta.instrument, contract_type: this.meta.contractType,
          exchange_ts: t.time, received_ts: receivedTs, seq_or_trade_id: t.tid,
          price, qty_base: qty, notional_usd: price * qty,
          taker_side: t.side === 'B' ? 'buy' : 'sell', quality: 'OK'
        });
      }
    }
  }

  bookState(now) {
    const top = this.book.isSynced ? this.book.top() : null;
    return {
      venue: this.meta.venue, ts: now, seq: this.book.seq, is_synced: this.book.isSynced,
      invalid_reason: this.book.invalidReason,
      staleness_ms: this.lastDepthReceived ? now - this.lastDepthReceived : null,
      clock_skew_ms: this.clockSkewMs ?? null,
      spread_bp: top ? top.spreadBp : null, tick_size: 10 ** -this.meta.priceDecimals, top
    };
  }
}

function diffSide(side, oldMap, newMap, out) {
  // Not: HL yalnız en iyi 20 seviyeyi verir. Görünür pencereden çıkan seviye "silindi" gibi
  // görünür; bu nedenle HL değişimleri düşük güvenli (quality: TOP20_SNAPSHOT) işaretlenir.
  for (const [tick, q] of newMap) {
    const o = oldMap.get(tick) ?? 0;
    if (o !== q) out.push([side, tick, o, q]);
  }
  for (const [tick, o] of oldMap) if (!newMap.has(tick)) out.push([side, tick, o, 0]);
}

export class HyperliquidLive extends HyperliquidCore {
  constructor(o = {}) {
    super();
    this.onRaw = o.onRaw;
    this.log = o.log ?? (() => {});
    this.backoff = 1000;
    this.closed = false;
  }
  start() {
    this.closed = false;
    this.#open();
    this.watchdog = setInterval(() => {
      const now = Date.now();
      if (this.ws && this.ws.readyState === 1 && this.lastDepthReceived && now - this.lastDepthReceived > 20000) {
        this.book.reset('STALE');
        try { this.ws.close(); } catch { /* */ }
      }
    }, 2000);
  }
  stop() {
    this.closed = true;
    clearInterval(this.watchdog);
    clearInterval(this.ping);
    try { this.ws.close(); } catch { /* */ }
  }
  #open() {
    if (this.closed) return;
    const ws = new WebSocket(WS);
    this.ws = ws;
    ws.onopen = () => {
      this.backoff = 1000;
      this.log('hyperliquid bağlandı');
      this.onRaw?.({ v: 'hyperliquid', c: 'status', r: Date.now(), m: 'open' });
      ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'l2Book', coin: 'BTC' } }));
      ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'trades', coin: 'BTC' } }));
      clearInterval(this.ping);
      this.ping = setInterval(() => { try { ws.send(JSON.stringify({ method: 'ping' })); } catch { /* */ } }, 50000);
    };
    ws.onmessage = (ev) => {
      const r = Date.now();
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8');
      this.onRaw?.({ v: 'hyperliquid', c: 'ws', r, m: raw });
      this.handleRaw(raw, r);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.onRaw?.({ v: 'hyperliquid', c: 'status', r: Date.now(), m: 'close' });
      this.book.reset('DISCONNECTED');
      this.emit('invalid', { venue: 'hyperliquid', reason: 'DISCONNECTED', receivedTs: Date.now() });
      if (this.closed) return;
      const w = this.backoff;
      this.backoff = Math.min(w * 2, 30000);
      setTimeout(() => this.#open(), w);
    };
    ws.onerror = () => {};
  }
}
