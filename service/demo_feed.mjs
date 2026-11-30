// DEMO kaynağı: SENTETİK Binance biçimli mesajlar üretir (gerçek değildir!). Arayüz ve işlem hattını
// ağ olmadan göstermek içindir. Tüm çıktılar origin=DEMO etiketlidir; kâr alanlarında "SIMULATED ONLY" görünür.
import { rng } from '../lib/util.mjs';

export class DemoFeed {
  constructor(onRecord, { seed = 42, startPrice = 60000 } = {}) {
    this.onRecord = onRecord;
    this.r = rng(seed);
    this.mid = startPrice;
    this.u = 1000;
    this.tradeId = 1;
    this.bids = new Map();
    this.asks = new Map();
    this.timers = [];
  }

  #rebuild() {
    const tick = Math.round(this.mid * 10);
    for (const k of [...this.bids.keys()]) if (k >= tick) this.bids.delete(k);
    for (const k of [...this.asks.keys()]) if (k <= tick) this.asks.delete(k);
    for (let i = 1; i <= 300; i++) {
      if (!this.bids.has(tick - i)) this.bids.set(tick - i, +(this.r() * 3 * Math.exp(-i / 120) + 0.001).toFixed(3));
      if (!this.asks.has(tick + i)) this.asks.set(tick + i, +(this.r() * 3 * Math.exp(-i / 120) + 0.001).toFixed(3));
    }
  }

  start() {
    this.#rebuild();
    const now = Date.now();
    this.onRecord({ v: 'binance', c: 'status', r: now, m: 'depth:open' });
    const ev = () => {
      const t = Date.now();
      const changes = { b: [], a: [] };
      this.mid *= Math.exp((this.r() - 0.5) * 0.0004);
      const before = { b: new Map(this.bids), a: new Map(this.asks) };
      this.#rebuild();
      for (let i = 0; i < 15; i++) {
        const side = this.r() < 0.5 ? 'bids' : 'asks';
        const keys = [...this[side].keys()];
        const k = keys[Math.floor(this.r() * keys.length)];
        this[side].set(k, +(this.r() * 2).toFixed(3));
      }
      for (const [s, key] of [['b', 'bids'], ['a', 'asks']]) {
        for (const [k, q] of this[key]) if (before[s].get(k) !== q) changes[s].push([(k / 10).toFixed(1), String(q)]);
        for (const k of before[s].keys()) if (!this[key].has(k)) changes[s].push([(k / 10).toFixed(1), '0']);
      }
      const U = this.u + 1, u = this.u + 1 + Math.floor(this.r() * 5);
      const msg = { e: 'depthUpdate', E: t, T: t, s: 'BTCUSDT', U, u, pu: this.u, b: changes.b, a: changes.a };
      this.u = u;
      this.onRecord({ v: 'binance', c: 'depth', r: t, m: JSON.stringify(msg) });
    };
    const tr = () => {
      const t = Date.now();
      const buy = this.r() < 0.5;
      const book = buy ? this.asks : this.bids;
      const best = buy ? Math.min(...book.keys()) : Math.max(...book.keys());
      const q = +(this.r() * 0.5).toFixed(3) + 0.001;
      this.onRecord({ v: 'binance', c: 'trade', r: t, m: JSON.stringify({ e: 'aggTrade', a: this.tradeId++, p: (best / 10).toFixed(1), q: String(q), T: t - 5, m: !buy }) });
    };
    this.timers.push(setInterval(ev, 100));
    this.timers.push(setInterval(tr, 60));
    setTimeout(() => {
      const t = Date.now();
      const sortB = [...this.bids].sort((x, y) => y[0] - x[0]).map(([k, q]) => [(k / 10).toFixed(1), String(q)]);
      const sortA = [...this.asks].sort((x, y) => x[0] - y[0]).map(([k, q]) => [(k / 10).toFixed(1), String(q)]);
      this.onRecord({ v: 'binance', c: 'snapshot', r: t, m: JSON.stringify({ lastUpdateId: this.u, E: t, T: t, bids: sortB, asks: sortA }) });
    }, 500);
  }

  stop() {
    this.timers.forEach(clearInterval);
  }
}
