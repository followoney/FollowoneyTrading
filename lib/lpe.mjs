// LPE — Liquidity Pressure Estimate (Likidite Baskı Tahmini), nedensel.
//   u_t   = clip( θᵀ · robust_z_past(x_t), −uMax, uMax )
//   α_t   = 1 − exp(−Δt / τ)
//   LPE_t = (1 − α_t)·LPE_{t−1} + α_t·u_t
// robust_z_past: yalnız GEÇMİŞ örneklerin medyan/MAD'ı (o anki örnek dahil edilmeden). Merkezli/sıfır fazlı
// yumuşatma ve geçmiş değerin yeniden boyanması YOK. Belirsizlik bandı: u'nun EMA varyansından.
import { median, madScale, clip } from './util.mjs';

export const LPE_FEATURES = [
  // [ad, çerçeveden okuyucu, ağırlık θ (önceden sabit, eşit; veriyle öğrenilmedi)]
  ['normalizedPressure5', (f) => f.windows?.[5]?.normalizedPressure, 1],
  ['mlofi15', (f) => f.windows?.[15]?.mlofiUsd, 1],
  ['depthImbalance', (f) => f.book?.Idepth, 1],
  ['withdrawalAsym15', (f) => (f.windows?.[15] ? f.windows[15].withdrawalAsk - f.windows[15].withdrawalBid : null), 1],
  ['refillAsym15', (f) => (f.windows?.[15] ? f.windows[15].refillBid - f.windows[15].refillAsk : null), 1]
];

export class LPE {
  constructor({ tauSeconds = 15, uMax = 3, histSize = 1800, minHist = 60 } = {}) {
    this.tau = tauSeconds;
    this.uMax = uMax;
    this.histSize = histSize;
    this.minHist = minHist;
    this.hist = LPE_FEATURES.map(() => []);
    this.value = null;
    this.prev = null;
    this.prev2 = null;
    this.varU = 0;
    this.lastTs = null;
  }

  /** @returns {{lpe:number|null, u:number|null, slope:number|null, accel:number|null, band:number|null, state:string}} */
  update(frame, ts) {
    if (!frame || frame.data_state !== 'OK') {
      // veri yok: çizgi son değere bağlanmaz, boşluk bırakılır
      this.value = null;
      this.lastTs = ts;
      return { lpe: null, u: null, slope: null, accel: null, band: null, state: frame ? frame.data_state : 'NO DATA' };
    }
    let num = 0, den = 0;
    const z = {};
    LPE_FEATURES.forEach(([name, get, th], i) => {
      const x = get(frame);
      const h = this.hist[i];
      if (x === null || x === undefined || !Number.isFinite(x)) return;
      if (h.length >= this.minHist) {
        const m = median(h);
        const s = madScale(h) || 1e-9;
        z[name] = clip((x - m) / s, -5, 5);
        num += th * z[name];
        den += Math.abs(th);
      }
      h.push(x); // örnek, z-skoru HESAPLANDIKTAN SONRA geçmişe eklenir
      if (h.length > this.histSize) h.shift();
    });
    if (!den) {
      this.lastTs = ts;
      return { lpe: null, u: null, slope: null, accel: null, band: null, state: 'WARMUP', z };
    }
    const u = clip(num / Math.sqrt(den), -this.uMax, this.uMax);
    const dt = this.lastTs === null ? 1 : Math.max(0.001, (ts - this.lastTs) / 1000);
    const a = 1 - Math.exp(-dt / this.tau);
    this.prev2 = this.prev;
    this.prev = this.value;
    this.value = this.value === null ? u : (1 - a) * this.value + a * u;
    this.varU = (1 - a) * this.varU + a * (u - this.value) ** 2;
    this.lastTs = ts;
    const slope = this.prev === null ? null : this.value - this.prev;
    const accel = this.prev2 === null || this.prev === null ? null : this.value - 2 * this.prev + this.prev2;
    return { lpe: this.value, u, slope, accel, band: Math.sqrt(this.varU * (a / (2 - a))) * 2, state: 'OK', z };
  }
}
