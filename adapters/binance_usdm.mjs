// Binance USDⓈ-M BTCUSDT perpetual: aggTrade + artımlı depth (@100ms) + REST anlık görüntü.
// Çekirdek (BinanceUsdmCore) saf işlem mantığıdır: canlıda da replay'de de AYNI kod çalışır.
// Canlı taşıma (BinanceUsdmLive) yalnızca ham mesajı alıp alındığı zamanla çekirdeğe verir.
import { EventEmitter } from 'node:events';
import { BookState, BinanceDiffSync } from '../lib/book-reconstruction.mjs';

export const BINANCE_META = Object.freeze({
  venue: 'binance',
  instrument: 'BTCUSDT',
  contractType: 'linear_perp',
  quote: 'USDT',
  priceDecimals: 1,          // tick 0,1 USDT
  contractMultiplier: 1      // miktar zaten BTC
});

const WS_DEPTH = 'wss://fstream.binance.com/public/ws/btcusdt@depth@100ms';
const WS_TRADE = 'wss://fstream.binance.com/market/ws/btcusdt@aggTrade';
const REST_SNAPSHOT = 'https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT&limit=1000';

export class BinanceUsdmCore extends EventEmitter {
  constructor() {
    super();
    this.meta = BINANCE_META;
    this.book = new BookState(BINANCE_META);
    this.sync = new BinanceDiffSync(this.book);
    this.lastTradeId = null;
    this.stats = { trades: 0, duplicateTrades: 0, outOfOrderTrades: 0, depthEvents: 0, gaps: 0, snapshots: 0, badMessages: 0 };
    this.lastDepthReceived = 0;
    this.lastTradeReceived = 0;
  }

  /** Ham depth mesajı (metin) */
  handleDepthRaw(raw, receivedTs) {
    let e;
    try { e = JSON.parse(raw); } catch { this.stats.badMessages++; return; }
    if (e.e !== 'depthUpdate') return;
    if (typeof e.E !== 'number') { this.stats.badMessages++; return; }
    e.receivedTs = receivedTs;
    this.stats.depthEvents++;
    this.lastDepthReceived = receivedTs;
    this.clockSkewMs = receivedTs - e.E; // alınma − borsa olay zamanı (ağ gecikmesi + saat kayması)
    const before = this.book.isSynced ? this.book.top() : null;
    const r = this.sync.onEvent(e);
    if (r.status === 'BUFFERING') {
      const st = this.sync.retryPending();
      if (st) this.#afterSnapshotStatus(st, receivedTs);
      return;
    }
    if (r.status === 'GAP' || r.status === 'CROSSED') {
      this.stats.gaps++;
      this.emit('invalid', { venue: this.meta.venue, reason: r.status === 'GAP' ? 'SEQ_GAP' : 'CROSSED_BOOK', receivedTs });
      this.emit('need-snapshot');
      return;
    }
    if (r.status === 'APPLIED') {
      this.emit('depth', {
        venue: this.meta.venue, instrument_id: this.meta.instrument,
        exchange_ts: e.E, received_ts: receivedTs, update_seq: e.u, prev_update_seq: e.pu,
        is_snapshot: false, changes: r.changes, topBefore: before, quality: 'OK'
      });
    }
  }

  handleSnapshot(json, receivedTs) {
    let snap = json;
    if (typeof json === 'string') {
      try { snap = JSON.parse(json); } catch { this.stats.badMessages++; return 'BAD'; }
    }
    if (!snap || !snap.lastUpdateId) return 'BAD';
    this.stats.snapshots++;
    const st = this.sync.onSnapshot(snap, receivedTs);
    this.#afterSnapshotStatus(st, receivedTs);
    return st;
  }

  #afterSnapshotStatus(st, receivedTs) {
    if (st === 'SYNCED') {
      this.emit('synced', { venue: this.meta.venue, receivedTs, seq: this.book.seq });
      this.emit('depth', {
        venue: this.meta.venue, instrument_id: this.meta.instrument,
        exchange_ts: this.book.exchangeTs, received_ts: receivedTs, update_seq: this.book.seq,
        is_snapshot: true, changes: null, topBefore: null, quality: 'OK'
      });
    } else if (st === 'SNAPSHOT_TOO_OLD' || st === 'GAP_IN_BUFFER' || st === 'CROSSED_SNAPSHOT') {
      this.emit('need-snapshot');
    }
  }

  handleTradeRaw(raw, receivedTs) {
    let t;
    try { t = JSON.parse(raw); } catch { this.stats.badMessages++; return; }
    if (t.e !== 'aggTrade') return;
    if (typeof t.T !== 'number' || t.p === undefined) { this.stats.badMessages++; return; }
    this.lastTradeReceived = receivedTs;
    if (this.lastTradeId !== null && t.a <= this.lastTradeId) {
      if (t.a === this.lastTradeId) this.stats.duplicateTrades++;
      else this.stats.outOfOrderTrades++;
      return; // tekilleştirme: aynı / eski kimlik tekrar sayılmaz
    }
    this.lastTradeId = t.a;
    this.stats.trades++;
    const price = Number(t.p);
    const qty = Number(t.q) * this.meta.contractMultiplier;
    this.emit('trade', {
      venue: this.meta.venue, instrument_id: this.meta.instrument, contract_type: this.meta.contractType,
      exchange_ts: t.T, received_ts: receivedTs, seq_or_trade_id: t.a,
      price, qty_base: qty, notional_usd: price * qty, // USDT cinsinden; USD≈USDT varsayımı belgelenmiştir
      taker_side: t.m ? 'sell' : 'buy', quality: 'OK'
    });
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

export class BinanceUsdmLive extends BinanceUsdmCore {
  /** @param {{onRaw?:(rec:object)=>void, log?:(s:string)=>void}} o */
  constructor(o = {}) {
    super();
    this.onRaw = o.onRaw;
    this.log = o.log ?? (() => {});
    this.sockets = {};
    this.backoff = { depth: 1000, trade: 1000 };
    this.snapshotInFlight = false;
    this.lastSnapshotReq = 0;
    this.closed = false;
    this.on('need-snapshot', () => this.requestSnapshot());
  }

  start() {
    this.closed = false;
    this.#open('depth', WS_DEPTH, (raw, r) => this.handleDepthRaw(raw, r));
    this.#open('trade', WS_TRADE, (raw, r) => this.handleTradeRaw(raw, r));
    this.watchdog = setInterval(() => this.#watch(), 2000);
  }

  stop() {
    this.closed = true;
    clearInterval(this.watchdog);
    for (const k of Object.keys(this.sockets)) {
      try { this.sockets[k].close(); } catch { /* */ }
    }
  }

  #open(kind, url, handler) {
    if (this.closed) return;
    const ws = new WebSocket(url);
    this.sockets[kind] = ws;
    ws.onopen = () => {
      this.backoff[kind] = 1000;
      this.log(`binance ${kind} bağlandı`);
      this.onRaw?.({ v: 'binance', c: 'status', r: Date.now(), m: `${kind}:open` });
      if (kind === 'depth') {
        this.book.reset('RECONNECT');
        this.sync.buffer = [];
        // ilk olaylar tamponlansın diye kısa gecikmeyle anlık görüntü
        setTimeout(() => this.requestSnapshot(true), 600);
      }
    };
    ws.onmessage = (ev) => {
      const r = Date.now();
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8');
      this.onRaw?.({ v: 'binance', c: kind, r, m: raw });
      handler(raw, r);
    };
    ws.onclose = () => {
      if (this.sockets[kind] !== ws) return;
      this.onRaw?.({ v: 'binance', c: 'status', r: Date.now(), m: `${kind}:close` });
      if (kind === 'depth') {
        this.book.reset('DISCONNECTED');
        this.emit('invalid', { venue: 'binance', reason: 'DISCONNECTED', receivedTs: Date.now() });
      }
      if (this.closed) return;
      const wait = this.backoff[kind];
      this.backoff[kind] = Math.min(wait * 2, 30000);
      setTimeout(() => this.#open(kind, url, handler), wait);
    };
    ws.onerror = () => {};
  }

  async requestSnapshot(force = false) {
    const now = Date.now();
    if (this.snapshotInFlight) return;
    if (!force && now - this.lastSnapshotReq < 2000) {
      setTimeout(() => this.requestSnapshot(), 2000 - (now - this.lastSnapshotReq));
      return;
    }
    this.snapshotInFlight = true;
    this.lastSnapshotReq = now;
    try {
      const res = await fetch(REST_SNAPSHOT, { signal: AbortSignal.timeout(15000) });
      const txt = await res.text();
      const r = Date.now();
      this.onRaw?.({ v: 'binance', c: 'snapshot', r, m: txt });
      const st = this.handleSnapshot(txt, r);
      this.log(`binance anlık görüntü: ${st}`);
    } catch (err) {
      this.log(`binance anlık görüntü hatası: ${err.message}`);
      setTimeout(() => this.requestSnapshot(true), 3000);
    } finally {
      this.snapshotInFlight = false;
    }
  }

  #watch() {
    const now = Date.now();
    const ws = this.sockets.depth;
    if (ws && ws.readyState === 1 && this.lastDepthReceived && now - this.lastDepthReceived > 15000) {
      this.log('binance depth bayat (15 sn) — yeniden bağlanılıyor');
      this.book.reset('STALE');
      try { ws.close(); } catch { /* */ }
    }
  }
}
