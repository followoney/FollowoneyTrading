// LIE V4 Terminal — tarayıcı tarafı. Veri: /events (SSE, saniyede 1), /api/backtest.
'use strict';
const C = { bg: '#0B111A', panel: '#111C2A', border: '#263549', text: '#E7EEF7', muted: '#91A4BD', pos: '#27C48B', neg: '#F26D75', prob: '#68B6FF', warn: '#F4B760' };
const $ = (id) => document.getElementById(id);
const fmt = (x, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? '--' : x.toFixed(d));
const pct = (x) => (x === null || x === undefined || !Number.isFinite(x) ? '--.-%' : (100 * x).toFixed(1) + '%');
const usd = (x) => (!Number.isFinite(x) ? '--' : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : Math.abs(x) >= 1e3 ? (x / 1e3).toFixed(0) + 'K' : x.toFixed(0));
const sgn = (x, d = 2) => (!Number.isFinite(x) ? '--' : (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(d));
const hhmm = (t) => new Date(t).toISOString().slice(11, 16);
let S = null, BT = null;
const weightHist = [];

/* ---------------- tooltip ---------------- */
document.addEventListener('mousemove', (e) => {
  const el = e.target.closest('[data-tip]');
  const tip = $('tip');
  if (!el) { tip.style.display = 'none'; return; }
  tip.textContent = el.getAttribute('data-tip');
  tip.style.display = 'block';
  tip.style.left = Math.min(e.clientX + 14, window.innerWidth - 380) + 'px';
  tip.style.top = e.clientY + 14 + 'px';
});

/* ---------------- canvas yardımcıları ---------------- */
function ctxFor(cv) {
  const r = cv.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) {
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
  }
  const c = cv.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, r.width, r.height);
  c.font = '11px system-ui, sans-serif';
  return { c, w: r.width, h: r.height };
}

/* ---------------- mum grafiği ---------------- */
let candleGeom = null;
function drawCandles() {
  const { c, w, h } = ctxFor($('candles'));
  const bars = S.bars.slice(-90);
  if (!bars.length) { c.fillStyle = C.muted; c.fillText('Veri bekleniyor…', 10, 20); return; }
  const fc = new Map(S.forecasts.map((f) => [f.bar_t, f]));
  const padR = 64, padB = 34, top = 8;
  const lo = Math.min(...bars.map((b) => b.l)), hi = Math.max(...bars.map((b) => b.h));
  const span = hi - lo || 1;
  const y = (p) => top + (h - padB - top) * (1 - (p - lo) / span);
  const bw = (w - padR) / bars.length;
  c.strokeStyle = C.border;
  c.fillStyle = C.muted;
  for (let i = 0; i <= 4; i++) {
    const p = lo + (span * i) / 4;
    c.beginPath(); c.moveTo(0, y(p)); c.lineTo(w - padR, y(p)); c.globalAlpha = 0.35; c.stroke(); c.globalAlpha = 1;
    c.fillText(p.toFixed(1), w - padR + 6, y(p) + 4);
  }
  bars.forEach((b, i) => {
    const x = i * bw + bw / 2;
    const up = b.c >= b.o;
    const seed = b.origin === 'SEED';
    c.strokeStyle = c.fillStyle = seed ? '#4b5a70' : up ? C.pos : C.neg;
    c.beginPath(); c.moveTo(x, y(b.h)); c.lineTo(x, y(b.l)); c.stroke();
    const y1 = y(Math.max(b.o, b.c)), y2 = y(Math.min(b.o, b.c));
    c.fillRect(x - bw * 0.32, y1, bw * 0.64, Math.max(1, y2 - y1));
    const f = fc.get(b.t);
    if (f) {
      const my = h - padB + 14;
      let sym = '●', col = C.prob;
      if (f.decision === 'LONG') { sym = '▲'; col = C.pos; } else if (f.decision === 'SHORT') { sym = '▼'; col = C.neg; } else if (f.decision === 'NO DATA') { sym = '✕'; col = C.warn; }
      c.fillStyle = col;
      c.textAlign = 'center';
      c.fillText(sym, x, my);
      if (f.outcome && f.p_up !== undefined) {
        const right = (f.p_up > 0.5) === (f.outcome.realized_bp > 0);
        c.strokeStyle = right ? C.pos : C.neg;
        c.strokeRect(x - bw * 0.45, my - 10, bw * 0.9, 13);
      }
      c.textAlign = 'left';
    }
    if (i % 15 === 0) { c.fillStyle = C.muted; c.fillText(hhmm(b.t), x - 14, h - 4); }
  });
  const last = bars.at(-1);
  c.fillStyle = C.prob;
  c.fillText(last.c.toFixed(1), w - padR + 6, y(last.c) + 4);
  candleGeom = { bars, bw, fc };
}
$('candles').addEventListener('mousemove', (e) => {
  if (!candleGeom) return;
  const r = e.target.getBoundingClientRect();
  const i = Math.floor((e.clientX - r.left) / candleGeom.bw);
  const b = candleGeom.bars[i];
  const box = $('hoverInfo');
  if (!b) { box.style.display = 'none'; return; }
  const f = candleGeom.fc.get(b.t);
  let s = `${new Date(b.t).toISOString().slice(0, 16).replace('T', ' ')} UTC  O ${b.o} H ${b.h} L ${b.l} C ${b.c}\nkaynak: ${b.origin}`;
  if (f) {
    s += `\nKARAR (o anda hesaplanan): ${f.decision}  ${f.reasons?.join(', ') || ''}`;
    if (f.p_up !== undefined) s += `\nP↑ ${pct(f.p_up)}  E ${fmt(f.expected_bp, 2)} bp  P(net>0) L ${pct(f.p_long_net_positive)} / S ${pct(f.p_short_net_positive)}`;
    s += `\nözellik as-of: ${f.known_at_ts ? new Date(f.known_at_ts).toISOString().slice(11, 23) : '--'}  karar anı: ${new Date(f.forecast_emit_ts).toISOString().slice(11, 23)}`;
    if (f.experts_used) s += `\nuzmanlar: ${f.experts_used.join(', ')}`;
    if (f.outcome) s += `\nsonuç: ${fmt(f.outcome.realized_bp, 2)} bp` + (f.outcome.paper ? `  kâğıt net ${fmt(f.outcome.paper.net_bp, 2)} bp` : '');
  }
  box.textContent = s;
  box.style.whiteSpace = 'pre-line';
  box.style.display = 'block';
  box.style.left = Math.min(e.clientX - r.left + 20, r.width - 330) + 'px';
  box.style.top = '40px';
});
$('candles').addEventListener('mouseleave', () => ($('hoverInfo').style.display = 'none'));

/* ---------------- olasılık kartı ---------------- */
function drawProb() {
  const f = S.forecasts.at(-1);
  $('modeBadge').className = 'badge ' + (S.origin === 'REAL' ? 'real' : S.origin === 'REPLAY' ? 'replay' : 'demo');
  if (!f) { $('decision').textContent = 'İlk mum kapanışı bekleniyor'; return; }
  $('pUp').textContent = pct(f.p_up);
  $('pDown').textContent = pct(f.p_down);
  $('expBp').textContent = f.expected_bp !== undefined ? sgn(f.expected_bp, 2) + ' bp' : '--';
  $('pNetL').textContent = pct(f.p_long_net_positive);
  $('pNetS').textContent = pct(f.p_short_net_positive);
  $('quant').textContent = f.q05_bp !== undefined ? `${fmt(f.q05_bp)} / ${fmt(f.q50_bp)} / ${fmt(f.q95_bp)}` : '--';
  $('costBp').textContent = f.cost_bp !== undefined ? fmt(f.cost_bp, 2) + ' bp' : '--';
  $('disagree').textContent = fmt(f.model_uncertainty, 2);
  const d = $('decision');
  d.textContent = f.decision === 'LONG' ? 'LONG adayı (PAPER)' : f.decision === 'SHORT' ? 'SHORT adayı (PAPER)' : f.decision === 'WAIT' ? 'BEKLE' : 'NO DATA';
  d.className = 'decision ' + (f.decision === 'NO DATA' ? 'NODATA' : f.decision);
  $('reasons').innerHTML = (f.reasons || []).map((r) => `<span>${r}</span>`).join('');
  $('probState').textContent = `veri: ${f.data_state} · kalibrasyon: ${f.calibration_state} · ${hhmm(f.asof_ts)} kapanışı`;
  $('modelInfo').textContent = S.model ? `model ${S.model.version} · eğitim ${S.model.trainedOn} · h=${S.model.mixture.h} η=${S.model.mixture.eta}` : 'model yok: önce gerçek veriyle backtest çalıştırılmalı';
}

/* ---------------- LPE ---------------- */
function drawLpe() {
  const { c, w, h } = ctxFor($('lpe'));
  const pts = S.lpe;
  const vals = pts.filter((p) => p.lpe !== null);
  const m = Math.max(1, ...vals.map((p) => Math.abs(p.lpe) + (p.band || 0)));
  const y = (v) => h / 2 - (v / m) * (h / 2 - 8);
  const x = (i) => (i / Math.max(1, pts.length - 1)) * (w - 30);
  c.strokeStyle = C.border; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w - 30, h / 2); c.stroke();
  c.fillStyle = C.muted; c.fillText('0', w - 24, h / 2 + 4); c.fillText(m.toFixed(1), w - 26, 12); c.fillText((-m).toFixed(1), w - 30, h - 4);
  c.fillStyle = 'rgba(104,182,255,0.12)';
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.lpe === null || b.lpe === null || a.band === null) continue;
    c.beginPath(); c.moveTo(x(i - 1), y(a.lpe + a.band)); c.lineTo(x(i), y(b.lpe + b.band)); c.lineTo(x(i), y(b.lpe - b.band)); c.lineTo(x(i - 1), y(a.lpe - a.band)); c.fill();
  }
  c.lineWidth = 1.6;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.lpe === null || b.lpe === null) continue; // NO DATA: çizgi bağlanmaz, boşluk kalır
    c.strokeStyle = b.lpe >= 0 ? C.pos : C.neg;
    c.beginPath(); c.moveTo(x(i - 1), y(a.lpe)); c.lineTo(x(i), y(b.lpe)); c.stroke();
  }
  c.lineWidth = 1;
  const last = pts.at(-1) || {};
  $('lpeV').textContent = last.lpe === null || last.lpe === undefined ? '--' : sgn(last.lpe, 2) + (last.lpe >= 0 ? ' ▲' : ' ▼');
  $('lpeS').textContent = last.slope === null || last.slope === undefined ? '--' : sgn(last.slope, 3);
  $('lpeA').textContent = last.accel === null || last.accel === undefined ? '--' : sgn(last.accel, 3);
  $('lpeState').textContent = last.state === 'WARMUP' ? 'ısınma: geçmiş örnek birikiyor (60 sn)' : last.state && last.state !== 'OK' ? 'durum: ' + last.state : 'son 15 dk, 1 sn çözünürlük';
}

/* ---------------- merdiven ---------------- */
function drawLadder() {
  const f = S.frames.binance;
  const el = $('ladder');
  if (!f || !f.book) { el.innerHTML = `<div class="warn">NO DATA — ${f?.quality?.invalidReason || 'defter senkron değil'}</div>`; $('ladderFoot').textContent = ''; return; }
  const asks = f.book.ladder.asks.slice(0, 12).reverse(), bids = f.book.ladder.bids.slice(0, 12);
  const mx = Math.max(...[...asks, ...bids].map(([p, q]) => p * q));
  const row = (cls, [p, q]) => `<div class="lrow ${cls}"><span class="px">${p.toFixed(1)}</span><span>${q.toFixed(3)}</span><span style="text-align:right">${usd(p * q)}</span><div class="bar" style="width:${(100 * p * q) / mx}%"></div></div>`;
  el.innerHTML = asks.map((l) => row('ask', l)).join('') + `<div class="lrow mid">orta ${f.book.mid.toFixed(2)} · spread ${fmt(f.book.spreadBp, 3)} bp · mikrofiyat ${sgn(f.book.micropriceOffsetBp, 3)} bp</div>` + bids.map((l) => row('bid', l)).join('');
  const wb = f.book.walkBuy100k, ws = f.book.walkSell100k;
  const bands = [2, 5, 10, 25, 50].map((d) => `${d}bp: <span class="pos">${usd(f.book.band[d].bidUsd)}</span>/<span class="neg">${usd(f.book.band[d].askUsd)}</span>`).join(' · ');
  $('ladderFoot').innerHTML = `100K$ alım: ${wb.status === 'OK' ? `VWAP ${wb.vwap.toFixed(2)}, kayma ${fmt(wb.slippageBp, 3)} bp, ${wb.levelsUsed} seviye` : wb.status} · 100K$ satım: ${ws.status === 'OK' ? `kayma ${fmt(ws.slippageBp, 3)} bp, ${ws.levelsUsed} seviye` : ws.status}<br>Derinlik (alış/satış, USD) ${bands}<br>Kapsam: −${fmt(f.book.coverageBp.bid, 0)} / +${fmt(f.book.coverageBp.ask, 0)} bp · I_depth (φ, τ=10bp) ${sgn(f.book.Idepth, 3)}`;
}

/* ---------------- kuyruk tepkisi ---------------- */
function drawQueue() {
  const f = S.frames.binance;
  if (!f || !f.windows) { $('queue').innerHTML = ''; return; }
  const W = [5, 15, 30];
  const rows = [
    ['Agresif alış $', (w) => usd(w.buyTakerUsd), 'Taker buy notional (USD) son w sn'],
    ['Agresif satış $', (w) => usd(w.sellTakerUsd), 'Taker sell notional'],
    ['Normalize baskı', (w) => fmt(w.normalizedPressure, 4), 'BuyUSD/Dask_önce − SellUSD/Dbid_önce; payda pencere başındaki φ-ağırlıklı derinlik'],
    ['L1 OFI $', (w) => usd(w.ofiL1Usd), 'Cont–Kukanov–Stoikov en iyi kotasyon OFI × orta fiyat'],
    ['Çok sev. OFI $', (w) => usd(w.mlofiUsd), 'Mutlak fiyat seviyesindeki değişimler, φ(d)=e^(−|d|/10bp)'],
    ['Tükenme satış/alış', (w) => `${usd(w.depletionAsk)}/${usd(w.depletionBid)}`, 'İşlemle açıklanan görünür azalış'],
    ['Yeniden dolum s/a', (w) => `${usd(w.refillAsk)}/${usd(w.refillBid)}`, 'Tükenmeden sonra aynı fiyata eklenen'],
    ['Dolum oranı s/a', (w) => `${fmt(w.refillRatioAsk, 2)}/${fmt(w.refillRatioBid, 2)}`, 'Refill / Depletion (yalnız tükenme varsa)'],
    ['Çekilme vekili s/a', (w) => `${usd(w.withdrawalAsk)}/${usd(w.withdrawalBid)}`, 'Açıklanamayan azalış; kesin iptal değil'],
    ['Açıklanamayan agr. a/s', (w) => `${usd(w.unexplainedBuyUsd)}/${usd(w.unexplainedSellUsd)}`, 'Görünür tükenmeyle eşleşmeyen işlem: aynı pakette dolum veya gizli likidite olasılığı (olası emilim)']
  ];
  $('queue').innerHTML = `<tr><th></th>${W.map((w) => `<th>${w} sn</th>`).join('')}</tr>` + rows.map(([n, g, tip]) => `<tr data-tip="${tip}"><td>${n}</td>${W.map((w) => `<td>${g(f.windows[w])}</td>`).join('')}</tr>`).join('');
  const q = f.quality;
  $('queueFoot').textContent = `işlem–derinlik eşleşme oranı: ${q.tradeDepthMatchRate === null ? '--' : pct(q.tradeDepthMatchRate)} · ayrışım gözlenmez (L3 yok)`;
}

/* ---------------- borsalar ---------------- */
function drawVenues() {
  const bm = S.venues.binance.top?.mid;
  const rows = Object.entries(S.venues).map(([v, st]) => {
    const f = S.frames[v];
    const w = f?.windows?.[15];
    const nad = w && w.buyTakerUsd + w.sellTakerUsd > 0 ? (w.buyTakerUsd - w.sellTakerUsd) / (w.buyTakerUsd + w.sellTakerUsd) : null;
    const div = st.top && bm ? ((st.top.mid - bm) / bm) * 1e4 : null;
    const state = st.is_synced ? (st.staleness_ms > 3000 ? '<span class="warn">STALE</span>' : '<span class="pos">SENKRON</span>') : `<span class="neg">NO DATA</span>`;
    return `<tr><td>${v === 'binance' ? 'Binance USDⓈ-M BTCUSDT' : 'Hyperliquid BTC (USDC)'}</td><td>${state}</td><td>${st.staleness_ms ?? '--'} ms</td><td>${fmt(st.clock_skew_ms, 0)} ms</td><td>${fmt(st.spread_bp, 3)}</td><td>${st.top ? st.top.mid.toFixed(1) : '--'}</td><td>${v === 'binance' ? '—' : sgn(div, 2)}</td><td>${nad === null ? '--' : sgn(nad, 2)}</td><td>${w ? w.trades : '--'}</td><td>${f?.book ? `${fmt(f.book.coverageBp.bid, 0)}/${fmt(f.book.coverageBp.ask, 0)}` : '--'}</td><td>${f?.quality?.tradeDepthMatchRate == null ? '--' : pct(f.quality.tradeDepthMatchRate)}</td></tr>`;
  });
  rows.push('<tr><td>OKX BTC-USDT-SWAP</td><td class="muted">NOT CONNECTED</td><td colspan="9" class="muted">adaptör bir sonraki aşama</td></tr>');
  rows.push('<tr><td>Bybit BTCUSDT</td><td class="muted">NOT CONNECTED</td><td colspan="9" class="muted">adaptör bir sonraki aşama</td></tr>');
  $('venues').innerHTML = `<tr><th>Venue</th><th>Durum</th><th>Bayatlık</th><th data-tip="alınma − borsa olay zamanı">Gecikme</th><th>Spread bp</th><th>Orta</th><th data-tip="Binance orta fiyatına uzaklık; USDC/USDT kotasyon farkı içerir">Sapma bp</th><th data-tip="(alış−satış)/(alış+satış), 15 sn">NAD 15s</th><th>İşlem 15s</th><th>Kapsam bp</th><th>Eşleşme</th></tr>` + rows.join('');
}

/* ---------------- uzmanlar + günlük ---------------- */
const EXPERT_TR = { null: 'Boş (öngörülemez)', price: 'Fiyat momentumu', trade: 'Agresif akış', depth: 'Derinlik ±%1/2/5', ofi: 'L1 OFI', queue: 'Kuyruk tepkisi', cross: 'Borsalar arası' };
function drawExperts() {
  const w = S.weights;
  if (!w) { $('experts').innerHTML = '<div class="muted">model yok</div>'; return; }
  if (!weightHist.length || weightHist.at(-1).ts !== S.forecasts.at(-1)?.bar_t) weightHist.push({ ts: S.forecasts.at(-1)?.bar_t, w: { ...w } });
  if (weightHist.length > 120) weightHist.shift();
  const cols = [C.muted, C.prob, C.pos, C.warn, C.neg, '#b48ef0', '#5fd0d0'];
  const names = Object.keys(w);
  $('experts').innerHTML = names.map((n, i) => `<div class="row" style="margin:2px 0"><span style="width:130px;color:${cols[i]}">${EXPERT_TR[n] || n}</span><span style="flex:1;background:#1b2738;border-radius:2px;position:relative;height:12px"><span style="position:absolute;left:0;top:0;bottom:0;width:${100 * w[n]}%;background:${cols[i]};opacity:.7;border-radius:2px"></span></span><b style="width:52px;text-align:right">${pct(w[n])}</b></div>`).join('');
  const { c, w: W, h } = ctxFor($('expHist'));
  names.forEach((n, i) => {
    c.strokeStyle = cols[i];
    c.beginPath();
    weightHist.forEach((p, k) => { const x = (k / Math.max(1, weightHist.length - 1)) * W, y = h - p.w[n] * (h - 4) - 2; k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  });
  $('audit').innerHTML = S.audit.slice().reverse().map((a) => `<div>${new Date(a.ts).toISOString().slice(11, 19)} ${a.msg}</div>`).join('') +
    S.forecasts.slice(-8).reverse().map((f) => `<div>${hhmm(f.asof_ts)} karar ${f.decision} ${(f.reasons || []).join(',')}</div>`).join('');
}

/* ---------------- üst şerit ---------------- */
function drawHeader() {
  const b = S.venues.binance, hl = S.venues.hyperliquid;
  const chip = (name, st) => `<span class="chip ${st.is_synced ? 'ok' : 'bad'}">${name} ${st.is_synced ? '✓' : '✕'}</span>`;
  $('venueChips').innerHTML = chip('Binance', b) + chip('Hyperliquid', hl) + '<span class="chip">OKX —</span><span class="chip">Bybit —</span>';
  $('modeBadge').textContent = S.origin;
  const stale = !b.is_synced || b.staleness_ms > 3000;
  $('liveBadge').textContent = stale ? 'STALE' : 'LIVE';
  $('liveBadge').className = 'badge ' + (stale ? 'warn' : 'real');
  const n = [b, hl].filter((x) => x.is_synced).length;
  $('health').innerHTML = `VERİ SAĞLIĞI: Sıra ${b.stats.gaps === 0 && b.is_synced ? '<b class="pos">✓</b>' : `<b class="warn">${b.stats.gaps} boşluk</b>`} | L2 bayatlık <b>${b.staleness_ms ?? '--'} ms</b> | Saat/ağ gecikmesi <b>${fmt(b.clock_skew_ms, 0)} ms</b> | Venue kapsamı <b>${n}/2</b> (+2 bağlı değil) | Tekrar işlem ${b.stats.duplicateTrades} | Sıra dışı ${b.stats.outOfOrderTrades} | ${new Date(S.now).toISOString().slice(11, 19)} UTC | kaynak: <b>${S.origin}</b>${S.server?.feed?.journal !== undefined ? ` | günlük ${S.server.feed.journal} kayıt` : ''}`;
  $('watermark').classList.toggle('hidden', S.origin !== 'DEMO');
}

/* ---------------- backtest ---------------- */
function drawBacktest() {
  if (!BT) return;
  if (BT.status === 'UNTESTED') { $('verdict').textContent = 'UNTESTED — ' + BT.reason; return; }
  const v = $('verdict');
  v.textContent = BT.verdict;
  v.className = 'verdict ' + (/^PASS/.test(BT.verdict) ? 'pass' : 'fail');
  const names = { B0: 'B0 taban oran', B1: 'B1 fiyat-only', B2: 'B2 işlem-only', B3: 'B3 L1 OFI', B4a: 'B4a derinlik (±%)', B5: 'B5 +dolum/emilim', B6: 'B6 +borsalar arası', B7: 'B7 Bayes karışımı' };
  const rows = Object.entries(BT.ablation).map(([k, m]) => {
    if (!m || m.status === 'UNTESTED' || m.brier === undefined) return `<tr><td>${names[k]}</td><td colspan="6" class="muted">UNTESTED — ${m?.reason || ''}</td></tr>`;
    const vs = BT.vsB1[k];
    return `<tr><td>${names[k]}</td><td>${m.n}</td><td>${m.brier.toFixed(5)}</td><td>${m.logloss.toFixed(5)}</td><td>${m.ece.toFixed(4)}</td><td>${pct(m.accuracy)}</td><td>${vs ? `${(vs.brierImprovementVsB1 * 1e4).toFixed(2)} [${(vs.ci95.lo * 1e4).toFixed(2)}, ${(vs.ci95.hi * 1e4).toFixed(2)}]` : k === 'B1' ? 'referans' : '--'}</td></tr>`;
  });
  $('ablation').innerHTML = `<tr><th>Model</th><th>N</th><th>Brier</th><th>Log-loss</th><th>ECE</th><th>Doğruluk</th><th data-tip="B1'e göre Brier iyileşmesi ×10⁻⁴, gün blok bootstrap %95 GA">ΔBrier vs B1 ×1e4 [%95]</th></tr>` + rows.join('');
  $('prov').innerHTML = `Köken: ${BT.origin} · ${BT.market} · ${BT.days.first} → ${BT.days.last} (${BT.days.count} gün) · veri SHA256 ${BT.datasetSha256.slice(0, 16)}… · kod SHA256 ${BT.codeSha256.slice(0, 16)}… · tohum ${BT.seed} · ${BT.folds.length} kat walk-forward (eğitim < doğrulama < test, arındırma + ${BT.config.EMBARGO_BARS} bar ambargo) · taban P(↑) ${pct(BT.baseRateUp)}`;
  // güvenilirlik
  const { c, w, h } = ctxFor($('reliab'));
  const pad = 24;
  c.strokeStyle = C.border; c.strokeRect(pad, 4, w - pad - 4, h - pad - 4);
  c.beginPath(); c.moveTo(pad, h - pad); c.lineTo(w - 4, 4); c.stroke();
  const X = (p) => pad + p * (w - pad - 4), Y = (p) => h - pad - p * (h - pad - 4);
  for (const [k, col] of [['B1', C.muted], ['B7', C.prob]]) {
    const r = BT.ablation[k]?.reliability;
    if (!r) continue;
    c.strokeStyle = c.fillStyle = col;
    c.beginPath();
    r.forEach((pt, i) => (i ? c.lineTo(X(pt.p), Y(pt.y)) : c.moveTo(X(pt.p), Y(pt.y))));
    c.stroke();
    r.forEach((pt) => c.fillRect(X(pt.p) - 2, Y(pt.y) - 2, 4, 4));
  }
  c.fillStyle = C.muted; c.fillText('tahmin P(↑)', w / 2 - 20, h - 6); c.fillText('B1', w - 40, h - pad - 18); c.fillStyle = C.prob; c.fillText('B7', w - 20, h - pad - 18);
  // kâğıt işlemler
  const p = BT.paper?.B7 || {};
  const pr = Object.values(p).filter((x) => x.latencyMs === 100 || x.cost === 0).map((x) => `<tr><td>${x.cost === 0 ? '0 (teşhis)' : x.cost + ' bp'}</td><td>${x.latencyMs} ms</td><td>${x.trades}</td><td>${(100 * x.turnover).toFixed(2)}%</td><td class="${x.netMeanBp > 0 ? 'pos' : 'neg'}">${fmt(x.netMeanBp, 2)}</td><td>${x.ci95NetMean ? `[${fmt(x.ci95NetMean.lo, 2)}, ${fmt(x.ci95NetMean.hi, 2)}]` : '--'}</td><td>${fmt(x.maxDD, 1)}</td></tr>`);
  $('paperTbl').innerHTML = `<tr><th>Tur maliyeti</th><th>Gecikme</th><th>İşlem</th><th>Ciro</th><th>Net ort. bp</th><th>%95 GA</th><th>Maks DD bp</th></tr>` + pr.join('');
  $('paperNote').innerHTML = 'B7 kâğıt işlemleri (PAPER). Giriş/çıkış: karar anından sonraki ilk işlem fiyatı (tarihsel arşivde kotasyon yok; spread maliyet senaryosuna dahil). <span class="warn">Gerçek emir yok.</span>';
  const ct = BT.controls;
  $('controls').innerHTML = `Kontroller — kaydırılmış hedef (r_{t+30}): Brier ${fmt(ct.shifted?.brier, 5)} · karıştırılmış özellik: Brier ${fmt(ct.permuted?.brier, 5)} · <span class="warn">kasıtlı sızıntı (pozitif kontrol)</span>: doğruluk ${pct(ct.leak?.accuracy)} — boru hattı bilgiyi yakalayabiliyor` +
    (BT.regime ? ' · Rejim: ' + Object.entries(BT.regime).map(([k, r]) => `${k}: B7 ${r.brierB7.toFixed(5)} / B1 ${r.brierB1.toFixed(5)}`).join(' · ') : '');
}
$('exportJson').onclick = () => { if (!BT) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(BT, null, 2)], { type: 'application/json' })); a.download = 'lie-v4-backtest.json'; a.click(); };
$('exportCsv').onclick = () => {
  if (!BT) return;
  const lines = ['model,n,brier,logloss,ece,accuracy,balanced_accuracy,status'];
  for (const [k, m] of Object.entries(BT.ablation)) lines.push(m && m.brier !== undefined ? [k, m.n, m.brier, m.logloss, m.ece, m.accuracy, m.balancedAccuracy, 'TESTED'].join(',') : [k, '', '', '', '', '', '', 'UNTESTED'].join(','));
  for (const [b, rows] of Object.entries(BT.paper || {})) for (const [key, x] of Object.entries(rows)) lines.push([`paper_${b}_${key}`, x.trades, '', '', '', '', '', `net_mean_bp=${x.netMeanBp}`].join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = 'lie-v4-backtest.csv'; a.click();
};

/* ---------------- akış ---------------- */
function render() {
  if (!S) return;
  try { drawHeader(); drawCandles(); drawProb(); drawLpe(); drawLadder(); drawQueue(); drawVenues(); drawExperts(); } catch (e) { console.error(e); }
}
const es = new EventSource('/events');
es.onmessage = (m) => { S = JSON.parse(m.data); render(); };
es.onerror = () => { $('liveBadge').textContent = 'BAĞLANTI YOK'; $('liveBadge').className = 'badge warn'; };
fetch('/api/backtest').then((r) => r.json()).then((j) => { BT = j; drawBacktest(); }).catch(() => {});
window.addEventListener('resize', () => { render(); drawBacktest(); });
