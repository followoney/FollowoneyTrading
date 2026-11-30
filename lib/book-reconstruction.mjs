// L2 emir defteri durumu (fiyat düzeyi haritası; bireysel emir DEĞİL).
// Fiyatlar tam sayı tick biriminde tutulur (kayan nokta hatası yok).
import { decToInt } from './util.mjs';

export const SIDE_BID = 'bid';
export const SIDE_ASK = 'ask';

export class BookState {
  /**
   * @param {object} o
   * @param {string} o.venue
   * @param {string} o.instrument
   * @param {number} o.priceDecimals  fiyat tam sayı birimi (BTCUSDT: 1 -> 0,1 USDT)
   * @param {number} [o.contractMultiplier=1]  1 kontrat kaç baz birim (BTC)
   * @param {string} [o.contractType='linear_perp']
   */
  constructor(o) {
    this.venue = o.venue;
    this.instrument = o.instrument;
    this.priceDecimals = o.priceDecimals;
    this.scale = 10 ** o.priceDecimals;
    this.contractMultiplier = o.contractMultiplier ?? 1;
    this.contractType = o.contractType ?? 'linear_perp';
    this.bids = new Map(); // tick -> qty (baz birim)
    this.asks = new Map();
    this.seq = null;
    this.isSynced = false;
    this.exchangeTs = 0;
    this.receivedTs = 0;
    this.invalidReason = 'NO_SNAPSHOT';
  }

  toTick(price) {
    return typeof price === 'number' ? Math.round(price * this.scale) : decToInt(price, this.priceDecimals);
  }
  toPrice(tick) {
    return tick / this.scale;
  }

  reset(reason) {
    this.bids.clear();
    this.asks.clear();
    this._bb = undefined;
    this._ba = undefined;
    this.isSynced = false;
    this.seq = null;
    this.invalidReason = reason;
  }

  /** Bir taraftaki seviyeleri uygular. Değişiklik listesi döner: [tick, eskiQty, yeniQty] */
  applyLevels(side, levels, changes) {
    const m = side === SIDE_BID ? this.bids : this.asks;
    for (const lv of levels) {
      const tick = this.toTick(lv[0]);
      const qty = Number(lv[1]) * this.contractMultiplier;
      if (!(qty >= 0) || !Number.isFinite(qty)) {
        throw new Error(`geçersiz miktar ${lv[1]} (${this.venue})`);
      }
      const old = m.get(tick) ?? 0;
      if (qty === 0) m.delete(tick);
      else m.set(tick, qty);
      // en iyi fiyat önbelleği (undefined = yeniden hesapla)
      if (side === SIDE_BID) {
        if (qty > 0 && this._bb !== undefined && (this._bb === null || tick > this._bb)) this._bb = tick;
        else if (qty === 0 && tick === this._bb) this._bb = undefined;
      } else {
        if (qty > 0 && this._ba !== undefined && (this._ba === null || tick < this._ba)) this._ba = tick;
        else if (qty === 0 && tick === this._ba) this._ba = undefined;
      }
      if (changes && old !== qty) changes.push([side, tick, old, qty]);
    }
  }

  applySnapshot({ bids, asks, seq, exchangeTs, receivedTs }) {
    this.bids.clear();
    this.asks.clear();
    this._bb = undefined;
    this._ba = undefined;
    this.applyLevels(SIDE_BID, bids);
    this.applyLevels(SIDE_ASK, asks);
    this.seq = seq ?? null;
    this.exchangeTs = exchangeTs ?? 0;
    this.receivedTs = receivedTs ?? 0;
    if (this.isCrossed()) {
      this.isSynced = false;
      this.invalidReason = 'CROSSED_SNAPSHOT';
      return false;
    }
    this.isSynced = true;
    this.invalidReason = null;
    return true;
  }

  bestBidTick() {
    if (this._bb === undefined) {
      let b = -Infinity;
      for (const t of this.bids.keys()) if (t > b) b = t;
      this._bb = b === -Infinity ? null : b;
    }
    return this._bb;
  }
  bestAskTick() {
    if (this._ba === undefined) {
      let a = Infinity;
      for (const t of this.asks.keys()) if (t < a) a = t;
      this._ba = a === Infinity ? null : a;
    }
    return this._ba;
  }
  isCrossed() {
    const b = this.bestBidTick();
    const a = this.bestAskTick();
    return b !== null && a !== null && b >= a;
  }

  top() {
    const b = this.bestBidTick();
    const a = this.bestAskTick();
    if (b === null || a === null) return null;
    const bidPx = this.toPrice(b);
    const askPx = this.toPrice(a);
    const bidQty = this.bids.get(b);
    const askQty = this.asks.get(a);
    const mid = (bidPx + askPx) / 2;
    return {
      bidPx, askPx, bidQty, askQty, mid,
      spreadBp: ((askPx - bidPx) / mid) * 1e4,
      microprice: (askPx * bidQty + bidPx * askQty) / (bidQty + askQty + 1e-12)
    };
  }

  /** Sıralı seviyeler: [[fiyat, miktar], ...] en iyiden başlayarak */
  levels(side, n = Infinity) {
    const m = side === SIDE_BID ? this.bids : this.asks;
    const arr = Array.from(m.entries());
    arr.sort(side === SIDE_BID ? (x, y) => y[0] - x[0] : (x, y) => x[0] - y[0]);
    const out = [];
    for (let i = 0; i < arr.length && i < n; i++) out.push([this.toPrice(arr[i][0]), arr[i][1]]);
    return out;
  }

  /** Orta fiyattan en fazla maxBp uzaklıktaki kapsamı (bp) — veri ne kadar derine iniyor */
  coverageBp() {
    const t = this.top();
    if (!t) return { bid: 0, ask: 0 };
    let minB = Infinity, maxA = -Infinity;
    for (const k of this.bids.keys()) if (k < minB) minB = k;
    for (const k of this.asks.keys()) if (k > maxA) maxA = k;
    return {
      bid: ((t.mid - this.toPrice(minB)) / t.mid) * 1e4,
      ask: ((this.toPrice(maxA) - t.mid) / t.mid) * 1e4
    };
  }
}

/**
 * Gerçek kademe yürüyüşü: bir piyasa emrinin O ANDA görünen karşı taraf kademelerini
 * hangi fiyatlarda tüketeceği. Yalnızca tek venue; borsalar arası toplam likidite aynı anda
 * yürütülebilir değildir.
 * @param {Array<[number,number]>} levels karşı taraf seviyeleri (en iyiden)
 * @param {{qty?:number, usd?:number}} size
 * @param {number} refPrice kayma bp hesabı için referans (genelde orta fiyat)
 */
export function walkBook(levels, size, refPrice) {
  let remQty = size.qty ?? Infinity;
  let remUsd = size.usd ?? Infinity;
  let filledQty = 0, cost = 0, used = 0, worst = null;
  for (const [px, q] of levels) {
    if (remQty <= 1e-15 || remUsd <= 1e-9) break;
    const takeQty = Math.min(q, remQty, remUsd / px);
    if (takeQty <= 0) break;
    filledQty += takeQty;
    cost += takeQty * px;
    remQty -= takeQty;
    remUsd -= takeQty * px;
    used++;
    worst = px;
  }
  const want = size.qty !== undefined ? size.qty : size.usd;
  const got = size.qty !== undefined ? filledQty : cost;
  const insufficient = got + 1e-9 < want;
  if (insufficient) {
    return { status: 'INSUFFICIENT_L2_DEPTH', filledQty, filledUsd: cost, levelsUsed: used };
  }
  const vwap = cost / filledQty;
  return {
    status: 'OK',
    filledQty,
    filledUsd: cost,
    vwap,
    worstPrice: worst,
    levelsUsed: used,
    slippageBp: refPrice ? (Math.abs(vwap - refPrice) / refPrice) * 1e4 : null
  };
}

/**
 * Binance USDⓈ-M fark akışı senkronizasyonu (resmî kurallar):
 *  1) olayları tamponla  2) REST anlık görüntü al (lastUpdateId=L)
 *  3) u < L olanları at  4) ilk işlenen olay U <= L <= u olmalı
 *  5) sonraki her olayda pu == önceki u olmalı; değilse defter GEÇERSİZ, yeniden anlık görüntü.
 */
export class BinanceDiffSync {
  constructor(book) {
    this.book = book;
    this.buffer = [];
    this.lastU = null;
    this.gaps = 0;
  }

  /** @returns {{status:string, changes?:Array}} */
  onEvent(e) {
    if (!this.book.isSynced) {
      this.buffer.push(e);
      if (this.buffer.length > 5000) this.buffer.shift();
      return { status: 'BUFFERING' };
    }
    if (e.u < this.lastU) return { status: 'STALE_EVENT' };
    if (e.pu !== this.lastU) {
      this.gaps++;
      this.book.reset('SEQ_GAP');
      this.buffer = [e];
      return { status: 'GAP' };
    }
    const changes = [];
    this.book.applyLevels(SIDE_BID, e.b, changes);
    this.book.applyLevels(SIDE_ASK, e.a, changes);
    this.lastU = e.u;
    this.book.seq = e.u;
    this.book.exchangeTs = e.E;
    this.book.receivedTs = e.receivedTs ?? this.book.receivedTs;
    if (this.book.isCrossed()) {
      this.book.reset('CROSSED_BOOK');
      this.buffer = [];
      return { status: 'CROSSED' };
    }
    return { status: 'APPLIED', changes };
  }

  /** @returns {'SYNCED'|'WAIT_EVENTS'|'SNAPSHOT_TOO_OLD'|'GAP_IN_BUFFER'|'CROSSED_SNAPSHOT'} */
  onSnapshot(snap, receivedTs) {
    const L = snap.lastUpdateId;
    const pending = this.buffer.filter((e) => e.u >= L);
    if (!pending.length) {
      this.pendingSnapshot = { snap, receivedTs };
      return 'WAIT_EVENTS';
    }
    if (pending[0].U > L) {
      this.pendingSnapshot = null;
      return 'SNAPSHOT_TOO_OLD';
    }
    const ok = this.book.applySnapshot({ bids: snap.bids, asks: snap.asks, seq: L, exchangeTs: snap.E, receivedTs });
    if (!ok) return 'CROSSED_SNAPSHOT';
    let prev = null;
    for (const e of pending) {
      if (prev !== null && e.pu !== prev) {
        this.book.reset('SEQ_GAP');
        this.buffer = [];
        this.gaps++;
        return 'GAP_IN_BUFFER';
      }
      this.book.applyLevels(SIDE_BID, e.b);
      this.book.applyLevels(SIDE_ASK, e.a);
      prev = e.u;
      this.book.exchangeTs = e.E;
    }
    this.lastU = prev;
    this.book.seq = prev;
    this.buffer = [];
    this.pendingSnapshot = null;
    if (this.book.isCrossed()) {
      this.book.reset('CROSSED_BOOK');
      return 'CROSSED_SNAPSHOT';
    }
    return 'SYNCED';
  }

  /** Anlık görüntü beklerken yeni olay gelirse tekrar dene */
  retryPending() {
    if (!this.pendingSnapshot) return null;
    const { snap, receivedTs } = this.pendingSnapshot;
    return this.onSnapshot(snap, receivedTs);
  }
}
