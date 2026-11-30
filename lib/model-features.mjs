// Çubuk (1 dk) dizisinden uzman özelliklerini üretir. Tarihsel backtest ve canlı servis AYNI kodu kullanır.
// Tüm özellikler nedenseldir: t çubuğunun özelliği yalnız t ve öncesindeki (bilinmiş) verilerden gelir.
// Hedef y(t) = 1e4 * ln(C[t+1]/C[t]) yalnız etiket olarak eklenir, özellik olarak ASLA kullanılmaz.

export const VOL_LAMBDA = 0.94;   // EWMA volatilite (RiskMetrics benzeri)

const nad = (ub, us) => (ub + us > 0 ? (ub - us) / (ub + us) : 0);

/**
 * @param {Array<object>} bars  zaman sıralı çubuklar {t,o,h,l,c,n,ub,us,w:{5,15,30},bd,pa, ...live?}
 * @returns {Array<object>} satırlar: {t, c, y, vol, f:{...}, pa, day}
 */
export function buildRows(bars) {
  const rows = [];
  let ewVar = null, ewFlow = null, ewN = null;
  let prevImb1 = null;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const p = bars[i - 1];
    const contiguous = p && b.t - p.t === 60000;
    const r0 = contiguous ? 1e4 * Math.log(b.c / p.c) : null;
    const p2 = bars[i - 2];
    const r1 = contiguous && p2 && p.t - p2.t === 60000 ? 1e4 * Math.log(p.c / p2.c) : null;
    const p5 = bars[i - 5];
    const mom5 = p5 && b.t - p5.t === 300000 ? 1e4 * Math.log(b.c / p5.c) : null;
    // nedensel volatilite: bu çubuğun getirisi DAHİL (t anında biliniyor), gelecek hariç
    if (r0 !== null) ewVar = ewVar === null ? r0 * r0 : VOL_LAMBDA * ewVar + (1 - VOL_LAMBDA) * r0 * r0;
    const vol = ewVar === null ? null : Math.sqrt(ewVar);
    const tot = b.ub + b.us;
    ewFlow = ewFlow === null ? tot : 0.97 * ewFlow + 0.03 * tot;
    const logN = Math.log1p(b.n);
    ewN = ewN === null ? logN : 0.97 * ewN + 0.03 * logN;
    const w = b.w || {};
    const imb1 = b.bd ? b.bd.imb1 : null;
    const f = {
      r0, r1, mom5,
      rangeBp: 1e4 * (b.h - b.l) / b.c,
      nad60: nad(b.ub, b.us),
      nad30: w[30] ? nad(w[30][0], w[30][1]) : null,
      nad15: w[15] ? nad(w[15][0], w[15][1]) : null,
      nad5: w[5] ? nad(w[5][0], w[5][1]) : null,
      flowZ: ewFlow > 0 ? (b.ub - b.us) / ewFlow : null,
      intensity: logN - ewN,
      imb1,
      imb2: b.bd ? b.bd.imb2 : null,
      imb5: b.bd ? b.bd.imb5 : null,
      dImb1: imb1 !== null && prevImb1 !== null ? imb1 - prevImb1 : null,
      // yalnız canlı L2 günlüğünden gelen özellikler (tarihsel arşivde yok)
      ofi15: b.l2?.ofiNorm15 ?? null,
      mlofi15: b.l2?.mlofiNorm15 ?? null,
      idepth: b.l2?.idepth ?? null,
      refillAsym: b.l2?.refillAsym15 ?? null,
      withdrawAsym: b.l2?.withdrawAsym15 ?? null,
      xvenue: b.l2?.xvenuePressure ?? null
    };
    if (imb1 !== null) prevImb1 = imb1;
    const n = bars[i + 1];
    const y = n && n.t - b.t === 60000 ? 1e4 * Math.log(n.c / b.c) : null;
    rows.push({ t: b.t, day: new Date(b.t).toISOString().slice(0, 10), c: b.c, y, vol, f, pa: b.pa, next: n && n.t - b.t === 60000 ? n : null });
  }
  return rows;
}

const has = (...v) => v.every((x) => x !== null && x !== undefined && Number.isFinite(x));

/** Uzman tanımları: her biri kendi özellik alt kümesini kullanır (aynı girdi tekrar edilmez). */
export const EXPERT_DEFS = {
  null: { label: 'Boş (öngörülemez)', fn: () => [] },
  price: { label: 'Fiyat momentumu', fn: (r) => (has(r.f.r0, r.f.r1, r.f.mom5) ? [r.f.r0 / r.vol, r.f.r1 / r.vol, r.f.mom5 / r.vol] : null) },
  trade: { label: 'Agresif işlem akışı', fn: (r) => (has(r.f.nad60, r.f.nad30, r.f.nad15, r.f.nad5, r.f.flowZ, r.f.intensity) ? [r.f.nad60, r.f.nad30, r.f.nad15, r.f.nad5, r.f.flowZ, r.f.intensity] : null) },
  depth: { label: 'Derinlik dengesizliği (±%1/2/5)', fn: (r) => (has(r.f.imb1, r.f.imb2, r.f.imb5, r.f.dImb1) ? [r.f.imb1, r.f.imb2, r.f.imb5, r.f.dImb1] : null) },
  ofi: { label: 'L1 OFI (canlı)', fn: (r) => (has(r.f.ofi15) ? [r.f.ofi15] : null) },
  queue: { label: 'Çok seviyeli OFI + kuyruk tepkisi (canlı)', fn: (r) => (has(r.f.mlofi15, r.f.idepth, r.f.refillAsym, r.f.withdrawAsym) ? [r.f.mlofi15, r.f.idepth, r.f.refillAsym, r.f.withdrawAsym] : null) },
  cross: { label: 'Borsalar arası (canlı)', fn: (r) => (has(r.f.xvenue) ? [r.f.xvenue] : null) }
};
