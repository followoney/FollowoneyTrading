// Canlı 1 dakikalık çubuk kurucu. Çubuk aralığı BORSA zamanına (exchange_ts) göre,
// karar anındaki bilgi ise ALINMA zamanına (received_ts <= emit_ts) göredir.
// Tarihsel hattaki tanımlarla aynı: pencereler (cutoff − w, cutoff], cutoff = barEnd − 50 ms.
export const FEATURE_CUTOFF_MS = 50;
export const WINDOWS = [5, 15, 30];

export class BarBuilder {
  constructor({ emitDelayMs = 250 } = {}) {
    this.emitDelayMs = emitDelayMs;
    this.trades = []; // {T, r, price, usd, side}
  }

  onTrade(tr) {
    this.trades.push({ T: tr.exchange_ts, r: tr.received_ts, price: tr.price, usd: tr.notional_usd, side: tr.taker_side });
    const lim = tr.exchange_ts - 5 * 60000;
    let i = 0;
    while (i < this.trades.length && this.trades[i].T < lim) i++;
    if (i) this.trades.splice(0, i);
  }

  /**
   * barStart çubuğunun emit_ts anında BİLİNEN hâli. received_ts > emit_ts olan olay (geç gelen) dahil edilmez.
   * @returns {object|null}
   */
  barAsOf(barStart, emitTs) {
    const barEnd = barStart + 60000;
    const cutoff = barEnd - FEATURE_CUTOFF_MS;
    const known = this.trades.filter((t) => t.r <= emitTs);
    const inBar = known.filter((t) => t.T >= barStart && t.T < barEnd);
    if (!inBar.length) return null;
    const b = { t: barStart, o: inBar[0].price, h: -Infinity, l: Infinity, c: inBar.at(-1).price, n: inBar.length, ub: 0, us: 0, w: {}, emit_ts: emitTs };
    for (const t of inBar) {
      b.h = Math.max(b.h, t.price);
      b.l = Math.min(b.l, t.price);
      if (t.side === 'buy') b.ub += t.usd; else b.us += t.usd;
    }
    for (const w of WINDOWS) {
      let ub = 0, us = 0, n = 0;
      for (const t of known) {
        if (t.T > cutoff - w * 1000 && t.T <= cutoff) {
          if (t.side === 'buy') ub += t.usd; else us += t.usd;
          n++;
        }
      }
      b.w[w] = [ub, us, n];
    }
    b.known_at_ts = Math.max(...known.filter((t) => t.T < barEnd).map((t) => t.r));
    return b;
  }
}
