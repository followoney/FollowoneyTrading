// Çizim duman testi: motor, aggr grafiğini taklit eden sahte bir ortamda tüm katmanları çizer. Mumlar burada üretilen (tohumlu,
// her çalıştırmada aynı) YAPAY veridir; indirilmiş dosyaya bağlı değildir.
// Tarayıcının hata fırlattığı durumlar (sonsuz/NaN gradyan, negatif yarıçap) sahte tuvalde de hata fırlatır;
// katmanlardan biri hata verirse LIE.durum().hata dolar ve test düşer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';
import { buildTemplate } from '../aggr/build-template.mjs';

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
// makine yükliyken sabit bekleme yetmez: yazılar hepsini içerene kadar (en çok 6 sn) bekle
const gorunce = async (yazilar, ...re) => { for (let k = 0; k < 60; k++) { const y = yazilar.join(' | '); if (re.every((x) => x.test(y))) return; await bekle(100); } };

const TOHUM = Number(process.env.TOHUM || 7);
function bir1mSon(gun, simdiyeKadar) {
  let z = TOHUM, p = 84000, hiz = 0;
  const r = () => (z = (z * 16807) % 2147483647) / 2147483647, out = [], t0 = simdiyeKadar ? (Math.floor(Date.now() / 86400000) - gun + 1) * 86400 : Date.UTC(2026, 9, 1) / 1000;
  for (let k = 0; k < gun * 1440; k++) {
    if (simdiyeKadar && (t0 + k * 60) * 1000 > Date.now()) break;
    if (k % 240 === 0) hiz = (r() - 0.5) * 9; // 4 saatlik dalgalar: yapı, geri çekilme ve kırılım oluşsun
    const o = p; p += hiz + (r() + r() + r() - 1.5) * 55;
    out.push({ t: t0 + k * 60, o, h: Math.max(o, p) + r() * 18, l: Math.min(o, p) - r() * 18, c: p });
  }
  return out;
}
function ornekle(b1, sec) {
  const out = []; let cur = null;
  for (const b of b1) {
    const t = b.t - (b.t % sec);
    if (!cur || cur.t !== t) { if (cur) out.push(cur); cur = { t, o: b.o, h: b.h, l: b.l, c: b.c }; }
    cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c;
  }
  if (cur) out.push(cur);
  return out;
}

function ortamKur(b1, grafik) {
  const yazilar = [], hatalar = [];
  const sonlu = (...a) => a.every((v) => Number.isFinite(v));
  const ctx = new Proxy({}, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'createLinearGradient') return (...a) => { if (!sonlu(...a)) throw new TypeError('createLinearGradient: sonlu olmayan değer'); return { addColorStop() {} }; };
      if (k === 'arc') return (x, y, r) => { if (r < 0) throw new RangeError('arc: negatif yarıçap'); };
      if (k === 'measureText') return (s) => ({ width: String(s).length * 5.2 });
      if (k === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
      if (k === 'fillText') return (s) => { yazilar.push(String(s)); };
      return () => {};
    },
    set(o, k, v) { o[k] = v; return true; }
  });
  const eleman = () => {
    const e = {
      style: { setProperty() {} }, className: '', children: [], isConnected: false, offsetHeight: 46, title: '', textContent: '', innerHTML: '',
      clientWidth: 280, clientHeight: 620, offsetWidth: 200, classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, right: 30, bottom: 30 }),
      appendChild(c) { this.children.push(c); c.isConnected = true; c.parentNode = this; return c; },
      contains: () => false, focus() {}, closest: () => null,
      insertBefore(c) { this.children.unshift(c); c.isConnected = true; return c; },
      removeChild(c) { this.children = this.children.filter((x) => x !== c); },
      remove() { this.isConnected = false; },
      getAttribute(k) { return this['_' + k]; },
      querySelector() { return this._ic || (this._ic = eleman()); },
      getContext() { return ctx; }
    };
    Object.defineProperty(e, 'firstChild', { get() { return e.children[0]; } });
    Object.defineProperty(e, 'lastChild', { get() { return e.children[e.children.length - 1]; } });
    return e;
  };
  const host = eleman(); host.clientHeight = 720; host.isConnected = true;
  const pane = { __vue__: { $children: [], bilesen: grafik } };
  const govde = eleman(); govde.isConnected = true;
  grafik.chartElement = host;
  globalThis.window = globalThis;
  globalThis.document = {
    hidden: false, head: eleman(), body: govde, documentElement: eleman(), removeEventListener() {},
    querySelectorAll: () => [],
    querySelector: (s) => (s === '.pane-chart' ? pane : null),
    getElementById: () => null, createElement: () => eleman(), addEventListener() {}
  };
  globalThis.getComputedStyle = () => ({ position: 'relative' });
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async (url) => {
    const u = new URL(url);
    const p0 = b1[b1.length - 1].c;
    const dexB = (adim, n, f) => Array.from({ length: n }, (_, k) => f(String(p0 - (k + 1) * adim), String(0.5 + (k % 7))));
    const dexA = (adim, n, f) => Array.from({ length: n }, (_, k) => f(String(p0 + (k + 1) * adim), String(0.5 + (k % 5))));
    if (u.hostname === 'api.hyperliquid.xyz') return { json: async () => ({ levels: [dexB(10, 20, (px, sz) => ({ px, sz })), dexA(10, 20, (px, sz) => ({ px, sz }))] }) };
    if (u.hostname === 'indexer.dydx.trade') return { json: async () => ({ bids: dexB(2, 100, (price, size) => ({ price, size })), asks: dexA(2, 100, (price, size) => ({ price, size })) }) };
    if (u.hostname === 'api.prod.paradex.trade') return { json: async () => ({ bids: dexB(3, 100, (p, s2) => [p, s2]), asks: dexA(3, 100, (p, s2) => [p, s2]) }) };
    if (u.hostname.includes('zklighter')) return { json: async () => ({ bids: dexB(4, 50, (price, r) => ({ price, remaining_base_amount: r })), asks: dexA(4, 50, (price, r) => ({ price, remaining_base_amount: r })) }) };
    if (u.pathname.includes('openInterestHist')) return { json: async () => Array.from({ length: 30 }, (_, k) => ({ timestamp: Date.now() - (30 - k) * 300000, sumOpenInterest: String(90000 - k * 10) })) };
    if (u.pathname.includes('openInterest')) return { json: async () => ({ openInterest: '89700', time: Date.now() }) };
    if (u.pathname.includes('open-interest')) return { json: async () => ({ data: [{ oiCcy: '32000', ts: String(Date.now()) }] }) };
    if (u.pathname.endsWith('/market/history-candles')) {
      const sec = { '1s': 1, '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1H': 3600, '2H': 7200, '4H': 14400, '1Dutc': 86400 }[u.searchParams.get('bar')], uc = +u.searchParams.get('after');
      const rows = ornekle(b1, sec).filter((b) => b.t * 1000 < uc && (b.t + sec) * 1000 <= Date.now()).slice(-300).reverse().map((b) => [String(b.t * 1000), b.o, b.h, b.l, b.c, '1', '1', String(1e6 + (b.t / sec % 13) * 4e5), '1']);
      return { json: async () => ({ code: '0', data: rows }) };
    }
    if (u.pathname.endsWith('/market/candles')) {
      const bar = u.searchParams.get('bar');
      const sec = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1H': 3600, '2H': 7200, '4H': 14400, '1Dutc': 86400, '1Wutc': 604800, '1Mutc': 2592000 }[bar];
      const rows = ornekle(b1, sec).slice(-300).reverse().map((b, k) => [String(b.t * 1000), b.o, b.h, b.l, b.c, '0', '0', '0', k === 0 ? '0' : '1']);
      return { json: async () => ({ data: rows }) };
    }
    if (u.pathname.includes('books') || u.pathname.includes('orderbook') || u.pathname.includes('depth') || u.pathname.includes('order_book')) {
      const p = b1[b1.length - 1].c, b = [], a = [];
      for (let k = 1; k <= 300; k++) { b.push([String(p - k * 0.5), String(1 + (k % 37))]); a.push([String(p + k * 0.5), String(1 + (k % 41))]); }
      if (u.hostname.includes('okx')) return { json: async () => ({ data: [{ bids: b, asks: a }] }) };
      if (u.hostname.includes('bybit')) return { json: async () => ({ result: { b, a } }) };
      if (u.hostname.includes('bitget')) return { json: async () => ({ data: { bids: b, asks: a } }) };
      if (u.hostname.includes('gate')) return { json: async () => ({ bids: b.map(([p2, s]) => ({ p: p2, s })), asks: a.map(([p2, s]) => ({ p: p2, s })) }) };
      return { json: async () => ({ lastUpdateId: 1, bids: b, asks: a }) };
    }
    throw new Error('ağ yok: ' + url);
  };
  return { yazilar, hatalar, host };
}

function grafikKur(bars, tzOff, gorunen = 220, fiyatYok = () => false) {
  const W = 1240, H = 720 - 28;
  const zaman = new Map(bars.map((b, i) => [b.t + tzOff, i]));
  const ilk = Math.max(0, bars.length - gorunen + 8);
  const gor = bars.slice(ilk);
  const pHi = Math.max(...gor.map((b) => b.h)), pLo = Math.min(...gor.map((b) => b.l));
  const api = {
    priceToCoordinate: (p) => (fiyatYok() ? null : H * 0.04 + ((pHi - p) / (pHi - pLo)) * H * 0.92),
    coordinateToPrice: (y) => (fiyatYok() ? null : pHi - ((y - H * 0.04) / (H * 0.92)) * (pHi - pLo))
  };
  const ts = {
    width: () => W, height: () => 28, options: () => ({ barSpacing: 5.5 }), scrollPosition: () => 0,
    applyOptions() {}, scrollToPosition() {}, subscribeVisibleLogicalRangeChange() {}, unsubscribeVisibleLogicalRangeChange() {},
    timeToCoordinate: (t) => (zaman.has(t) ? (zaman.get(t) - ilk) * 5.5 : null)
  };
  return { timeframe: 300, refreshChartDimensions() {}, loadedIndicators: [{ id: 'lie_motor', apis: [] }, { id: 'price', apis: [api], options: { scaleMargins: { top: 0.04, bottom: 0.04 } } }], chartInstance: { timeScale: () => ts, subscribeCrosshairMove() {}, unsubscribeCrosshairMove() {} } };
}

test('çizim: indikatör eklenmeden grafik boş; eklenince yapı, likidite, kurulum ve OTE etiketleri gelir (15m)', { timeout: 40000 }, async () => {
  const b1 = bir1mSon(40);
  const bars = ornekle(b1, 900).slice(-900);
  const tzOff = 3 * 3600;
  const grafik = grafikKur(bars, tzOff);
  const env = ortamKur(b1, grafik);
  const L = motoruYukle();
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t + tzOff, ts: b.t, tf: 900, o: b.o, h: b.h, l: b.l, c: b.c, va: 5e5 + (i % 7) * 1e5, vt: 4e5 + (i % 5) * 1e5, kapali: i < bars.length - 1, opt }));
  await bekle(1500);
  assert.doesNotMatch(env.yazilar.join(' | '), /CHoCH|BOS|BSL|SSL|OTE/, 'indikatör yokken grafikte yapışık çizim yok');
  assert.deepEqual(Object.keys(L.durum().mtf), [], 'indikatör yokken üst dilim indirilmez');
  for (const k of ['fy', 'bolge', 'likidite', 'seviye', 'trend', 'kurulum', 'ote', 'kademe', 'gunprofil', 'buyukislem', 'hacim', 'ema', 'vwap']) assert.ok(L.gosterge.ekle(k), k + ' eklendi');
  await bekle(3200);
  const d = L.durum();
  L.durdur();
  assert.deepEqual(d.hata, {}, 'katman hatası: ' + JSON.stringify(d.hata));
  assert.ok(d.bagli, 'tuval bağlandı');
  assert.ok(d.kirilim > 5, 'grafik zaman diliminde yapı kırılımları var');
  for (const k of ['5m', '30m', '1H', '4H', '1D']) assert.ok(d.mtf[k] && d.mtf[k].bolge, k + ' bölgeleri hesaplandı');
  const metin = env.yazilar.join(' | ');
  assert.match(metin, /BSL|SSL|EQH|EQL/, 'likidite etiketi');
  assert.ok(d.defterPanosu, 'DEFTER ayrı panoya kuruldu');
  assert.ok(L.kademe().hazir && L.kademe().kademe > 10, 'kademe profili birleşik defteri topladı');
  assert.ok(d.defter.hl.ok, 'Hyperliquid deftere katıldı');
  assert.ok(d.kurulum && d.kurulum.kurulum >= 0, 'kullanıcı stratejisi (MTF kurulum) hesaplandı');
  assert.ok(d.isi && d.isi.sutun >= 1, 'ısı haritası örnek aldı');
  assert.ok(d.oi !== null, 'açık pozisyon değişimi hesaplandı');
  assert.match(metin, /LONG|SHORT/, 'OTE LONG/SHORT etiketi ya da bekleyen kurulum');
});

test('çizim: fiyat ekseni geçici olarak boşken (zaman dilimi değişimi) hata yok, sonra çizim sürer', { timeout: 40000 }, async () => {
  const b1 = bir1mSon(10);
  const bars = ornekle(b1, 300).slice(-600);
  let bos = true;
  const grafik = grafikKur(bars, 0, 200, () => bos);
  const env = ortamKur(b1, grafik);
  const L = motoruYukle();
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
  await bekle(1500);
  L.gosterge.ekle('kademe');
  bos = false;
  await bekle(1600);
  const d = L.durum(), kd = L.kademe();
  L.durdur();
  assert.deepEqual(d.hata, {}, JSON.stringify(d.hata));
  assert.ok(kd.hazir && kd.kademe > 0, 'kademe profili çizildi');
});

test('defter panosu: her bölüm (ISI, İŞLEMLER, PİYASA, HABERLER) karanlık ve açık temada hatasız çizilir; dar panoda tek bölüm açık kalır', { timeout: 150000 }, async (t0) => {
  const b1 = bir1mSon(10);
  const bars = ornekle(b1, 300).slice(-600);
  const grafik = grafikKur(bars, 0, 200);
  const env = ortamKur(b1, grafik);
  const L = motoruYukle(); t0.after(() => { try { L.durdur(); } catch (e) { /* */ } });
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
  await bekle(2300);
  const beklenen = { isi: /son 30 dk|dk birikti/, islem: /CVD|BORSA/ };
  for (const [tema, palet] of [['koyu', 'neon'], ['acik', 'klasik'], ['acik', 'renkkoru']]) {
    const t = L.tema(tema, palet);
    assert.equal(t.mod, tema);
    assert.equal(t.zemin, tema === 'acik' ? '#F8F9FB' : '#1D2026'); // tasarım dili v47: cam beyazı ve yumuşak grafit
    for (const id of ['isi', 'islem', 'piyasa', 'haber', 'bildirim', 'masa']) {
      env.yazilar.length = 0;
      assert.deepEqual(L.defterAc(id), [id], 'dar panoda yalnız ' + id + ' açık');
      await bekle(420); if (beklenen[id]) await gorunce(env.yazilar, beklenen[id]);
      if (beklenen[id]) assert.match(env.yazilar.join(' | '), beklenen[id], tema + ' ' + id);
    }
  }
  const d = L.durum();
  L.durdur();
  assert.deepEqual(d.hata, {}, JSON.stringify(d.hata));
});

test('indikatörler: her biri karanlık ve açık temada, tek başına hatasız eklenir, çizilir ve kaldırılır', { timeout: 150000 }, async (t) => {
  const b1 = bir1mSon(12, true), bars = ornekle(b1, 300).slice(-700);
  const env = ortamKur(b1, grafikKur(bars, 0, 200));
  const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } });
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, va: 3e5 + (i % 9) * 1e5, vt: 3e5 + (i % 4) * 1e5, kapali: i < bars.length - 1, opt }));
  await bekle(600);
  for (const tema of ['koyu', 'acik']) {
    L.tema(tema, 'neon');
    for (const k of L.gosterge.liste()) {
      const id = L.gosterge.ekle(k);
      assert.ok(id, k);
      env.yazilar.length = 0;
      await bekle(330);
      if (k === 'fy') { await gorunce(env.yazilar, /Followoney/, /ARALIK|İTKİ/); // varsayılan sade: tablo tek satır, zigzag ve bölgeler yok; hepsi açılınca da hatasız
        const y0 = env.yazilar.join(' | '); assert.match(y0, /Followoney/); assert.match(y0, /ARALIK|İTKİ/); assert.doesNotMatch(y0, /Ana yapı|likidite|EQH|talep|arz · /, 'sade görünüm');
        for (const p of ['ozet', 'tam']) { L.gosterge.ayar(id, 'panel', p); L.gosterge.tablo(id, 'acik'); L.gosterge.ayar(id, 'adet', 30); for (const z of ['ic', 'fvg', 'ob', 'zigzag', 'devam', 'dolgu', 'cetvel', 'serit', 'likidite', 'supurme']) L.gosterge.ayar(id, z, p === 'tam'); await bekle(700); if (p === 'tam') await gorunce(env.yazilar, /Ana yapı/, /BOS|CHoCH/, /HH|HL|LH|LL/, /kapı|tavan|taban|bozulma/, /kapanış/, /Karne · BOS/); }
        const y = env.yazilar.join(' | '); assert.match(y, /Ana yapı/); assert.match(y, /BOS|CHoCH/); assert.match(y, /HH|HL|LH|LL/); assert.match(y, /kapı|tavan|taban|bozulma/); assert.match(y, /kapanış/, 'öğretmen cümlesi'); assert.match(y, /Karne · BOS/);
        env.yazilar.length = 0; L.gosterge.tablo(id, 'gizli'); await bekle(500); assert.doesNotMatch(env.yazilar.join(' | '), /Followoney|Ana yapı/, 'gizli tablo çizilmez');
        env.yazilar.length = 0; L.gosterge.tablo(id, 'kucuk'); await bekle(500); await gorunce(env.yazilar, /Followoney/); const y2 = env.yazilar.join(' | '); assert.match(y2, /Followoney/); assert.doesNotMatch(y2, /Ana yapı/, 'küçük tablo tek satır'); }
      if (k === 'oto' || k === 'iz') { await bekle(500); await gorunce(env.yazilar, k === 'oto' ? /OtoTrend Pro/ : /İz Süren Stop/); assert.match(env.yazilar.join(' | '), k === 'oto' ? /OtoTrend Pro/ : /İz Süren Stop/); L.gosterge.tablo(id, 'acik'); await bekle(400); await gorunce(env.yazilar, k === 'oto' ? /Yön · bu grafik/ : /Bu grafikte/); assert.match(env.yazilar.join(' | '), k === 'oto' ? /Yön · bu grafik/ : /Bu grafikte/); }
      assert.deepEqual(L.durum().hata, {}, tema + ' ' + k + ': ' + JSON.stringify(L.durum().hata));
      L.gosterge.sil(id);
    }
  }
  assert.deepEqual(L.gosterge.ekli(), []);
  assert.ok(L.gosterge.ekle('fy'), 'bir kez eklenir');
  assert.equal(L.gosterge.ekle('fy'), null, 'aynı yapı indikatörü ikinci kez eklenmez');
  assert.ok(L.gosterge.ekle('ema') && L.gosterge.ekle('ema'), 'EMA birden çok eklenebilir');
  for (const k of ['rsi', 'macd', 'cvd']) L.gosterge.ekle(k);
  assert.equal(L.gosterge.ekli().length, 6);
  await bekle(500);
  const d = L.durum();
  L.durdur();
  assert.deepEqual(d.hata, {}, JSON.stringify(d.hata));
  assert.match(env.yazilar.join(' | '), /70\.0/, 'RSI bölmesinin ekseni çizildi');
});

test('arka plan: grafik 120 saniyeden uzun süre güncellenmese de motor kapanmaz, defter toplamaya devam eder', { timeout: 30000 }, async () => {
  const b1 = bir1mSon(10), bars = ornekle(b1, 300).slice(-400);
  ortamKur(b1, grafikKur(bars, 0, 200));
  const L = motoruYukle();
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
  await bekle(900);
  const asil = Date.now; let d1, d2;
  try {
    Date.now = () => asil() + 400000; // uyku / donma: 400 sn boyunca grafik hiç çağırmadı
    await bekle(1600);
    d1 = L.durum();
    L.uyan();
    await bekle(1200);
    d2 = L.durum();
  } finally { Date.now = asil; }
  L.durdur();
  assert.ok(d1.bagli && d2.bagli, 'motor kapanmadı');
  assert.ok(d2.defter.bitget.ok && d2.defter.bitget.yas < 20000, 'uyanınca defter hemen tazelendi: ' + JSON.stringify(d2.defter.bitget));
  assert.deepEqual(d2.hata, {}, JSON.stringify(d2.hata));
});

test('silme: grafikten silinen gider; listeden silinen pencereden, favorilerden ve grafikten kalkar, geri getirilince döner', { timeout: 30000 }, async () => {
  const b1 = bir1mSon(10), bars = ornekle(b1, 300).slice(-400);
  ortamKur(b1, grafikKur(bars, 0, 200));
  const L = motoruYukle(), opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
  const ui = () => L.durum().ui, n = L.gosterge.katalog().length;
  const id = L.gosterge.ekle('fy'); L.gosterge.ekle('iz'); L.gosterge.ekle('ema'); L.gosterge.ekle('ema');
  L.gosterge.sil(id); assert.deepEqual(L.gosterge.ekli(), ['iz', 'ema', 'ema']); assert.equal(L.gosterge.katalog().length, n, 'grafikten silmek listeden silmez');
  assert.ok(ui().favGst.includes('ema'));
  L.gosterge.listedenSil('ema'); assert.deepEqual(L.gosterge.ekli(), ['iz']); assert.ok(!L.gosterge.katalog().includes('ema')); assert.ok(!ui().favGst.includes('ema'));
  L.gosterge.listedenSil('yokboyle'); assert.equal(L.gosterge.katalog().length, n - 1);
  L.gosterge.geriGetir('ema'); assert.ok(L.gosterge.katalog().includes('ema')); assert.equal(L.gosterge.katalog().length, n); assert.ok(L.gosterge.ekle('ema'));
  await bekle(600); const d = L.durum(); L.durdur(); assert.deepEqual(d.hata, {});
});

test('efektler: hepsi hatasız çizilir ve kendiliğinden biter; kapalıyken çizilmez; sade kipte yalnız önemliler', { timeout: 40000 }, async () => {
  const b1 = bir1mSon(10), bars = ornekle(b1, 300).slice(-400); ortamKur(b1, grafikKur(bars, 0, 200));
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 12); let konusulan = 0, L = null;
  try {
    L = motoruYukle(); const opt = buildTemplate(0).states.chart.indicators.lie_motor.options, ui = L.durum().ui, bas = () => bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
    bas(); L.gosterge.ekle('fy'); L.gosterge.ekle('alsat'); L.gosterge.ekle('iz'); await bekle(3500); bas(); await bekle(1200);
    const s = bars[bars.length - 1], tz = -new Date().getTimezoneOffset() * 60, o = { t: s.t + tz, t1: s.t + tz - 6000, p: s.c, p1: s.c * 1.004, eg: -0.5, ust: s.c * 1.002, alt: s.c * 0.998, yon: 1, renk: '#29E7FF', ad: 'AL' }, tipler = ['kirilim', 'sok', 'kivilcim', 'hud', 'kirik', 'glitch', 'sinyal', 'isin', 'tcKir'];
    for (const tema of ['koyu', 'acik']) {
      // kırılım yazılı animasyonlar (KIRILDI, BOS ▲, trend kırılımı) kullanıcı isteğiyle kapalı: çağrılsa da çizilmez
      const KAPALI = { kirilim: 1, kirik: 1, tcKir: 1 }; let say = 0;
      L.tema(tema); tipler.forEach((t, i) => { const n = L.efekt(t, { ...o, yon: i % 2 ? -1 : 1 }); if (KAPALI[t]) assert.equal(n, say, 'kapalı animasyon: ' + t); else { assert.ok(n >= 1, t); say = n; } });
      L.efekt('sinyal', { ...o, p: NaN }); L.efekt('kirilim', { ...o, t: 1 }); L.efekt('kirilim', { ...o, t: NaN }); // görünmeyen yer hata vermez
      const bas0 = L.efekt('sok', { ...o }); await bekle(3400); assert.ok(bas0 >= 4, "sade kipte açık efektler: " + bas0); assert.equal(L.efekt('sok', { ...o }), 1, 'önceki efektler kendiliğinden bitti');
      await bekle(1500);
    }
    for (let k = 0; k < 60; k++) konusulan = Math.max(konusulan, L.efekt('kivilcim', { ...o })); assert.ok(konusulan <= 22, 'efekt sayısı sınırlı ' + konusulan); await bekle(1200);
    ui.efekt = 'sade'; assert.equal(L.efekt('kivilcim', { ...o }), 0, 'sade: kıvılcım yok'); assert.equal(L.efekt('sinyal', { ...o }), 1); await bekle(2600);
    ui.efekt = 'yok'; tipler.forEach((t) => assert.equal(L.efekt(t, { ...o }), 0, 'kapalı ' + t));
    ui.efekt = 'cyber'; L.konus('Deneme cümlesi'); await bekle(300); assert.deepEqual(L.durum().hata, {});
  } finally { if (L) L.durdur(); await bekle(60); delete globalThis.requestAnimationFrame; }
});
test('canlı bölge karnesi: kenardan 1 ATR geri giderse tuttu, 1 ATR içeri giderse kırıldı; dokunmadan sayılmaz; aynı dokunuş iki kez sayılmaz', { timeout: 90000 }, async (t) => {
  let sinanan = 0;
  for (const gun of [10, 12, 14, 9, 15, 11, 8, 13, 16]) { // fiyat yolunda başka bölge olmayan bölgeler aranır (başkasına değmesin)
    if (sinanan >= 2) break;
    const b0 = bir1mSon(gun).slice(0, -3), kay = Math.floor((Date.now() / 1000 - b0[b0.length - 1].t) / 14400) * 14400, b1 = b0.map((b) => ({ ...b, t: b.t + kay })), bars = ornekle(b1, 300).slice(-400); ortamKur(b1, grafikKur(bars, 0, 200));
    const L = motoruYukle(), opt = buildTemplate(0).states.chart.indicators.lie_motor.options; t.after(() => { try { L.durdur(); } catch (e) { /* */ } });
    const bas = () => bars.forEach((b, k) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: k < bars.length - 1, opt }));
    bas(); L.gosterge.ekle('fy'); await bekle(3500); bas(); await bekle(900);
    const B = L.bolge, atr = L.gosterge.hesap('fy', {}).f.atr, top = () => Object.values(B.karne()).reduce((a, k) => [a[0] + k.n, a[1] + k.k], [0, 0]), git = (p) => { B.fiyat(p); B.izle(); };
    const l = B.liste(), gor = {};
    for (const z of l) {
      const ke = z.yon > 0 ? z.ust : z.alt, d = z.yon, lo = Math.min(ke - 2.1 * atr, ke + d * 3.1 * atr, ke - d * 2.1 * atr), hi = Math.max(ke + d * 3.1 * atr, ke - d * 2.1 * atr);
      if (z.ic || gor[d] || l.some((q) => q !== z && q.alt < hi && q.ust > lo)) continue;
      gor[d] = 1; sinanan++; git(ke + d * 3 * atr); for (const k in B.karne()) delete B.karne()[k];
      git(ke + d * 3 * atr); git(ke + d * 0.3 * atr); git(ke + d * 2 * atr); assert.deepEqual(top(), [0, 0], 'yaklaşıp dönmek sayılmaz');
      git(ke + d * 0.3 * atr); git(ke - d * 0.2 * atr); git(ke + d * 0.5 * atr); assert.deepEqual(top(), [0, 0], 'karar için 1 ATR gerekir');
      git(ke + d * 1.05 * atr); assert.deepEqual(top(), [1, 1], 'tuttu'); git(ke + d * 1.5 * atr); assert.deepEqual(top(), [1, 1], 'ikinci kez sayılmaz');
      git(ke + d * 0.3 * atr); git(ke - d * 0.1 * atr); git(ke - d * 1.05 * atr); assert.deepEqual(top(), [2, 1], 'kırıldı'); git(ke - d * 2 * atr); assert.deepEqual(top(), [2, 1]); git(ke + d * 3 * atr);
    }
    const dd = L.durum(); L.durdur(); assert.deepEqual(dd.hata, {});
  }
  assert.ok(sinanan >= 1, 'sınanan bölge ' + sinanan);
});

test('pozisyon ve alarm katmanı: çizgiler, etiketler, panel ve seçenekler iki temada hatasız; sembol dışı alarm çizilmez; silinince kaybolur', { timeout: 60000 }, async (t) => {
  for (const tema of ['koyu', 'acik']) {
    const b0 = bir1mSon(60), kay = Math.floor((Date.now() / 1000 - b0[b0.length - 1].t) / 86400) * 86400, b1 = b0.map((b) => ({ ...b, t: b.t + kay })), bars = ornekle(b1, 300).slice(-400);
    const g = grafikKur(bars, 0, 200), { hatalar } = ortamKur(b1, g); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } });
    L.durum().ui.tema = tema;
    const opt = buildTemplate(0).states.chart.indicators.lie_motor.options, son = bars[bars.length - 1].c; bars.forEach((b, i) => L.mum({ t: b.t, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, kapali: i < bars.length - 1, opt }));
    L.poz.koy({ yon: 1, giris: son * 0.999, adet: 0.4, kal: 100, stop: son * 0.997, stop0: son * 0.997, tp: [son * 1.001, son * 1.002, 0], t: Date.now() - 36e5, tf: 300, base: 'BTC', ad: 'BTCUSDT.P', bil: {} });
    L.alarmlar.ekle(son * 1.0015, { not: 'deneme' }); L.alarmlar.ekle(son * 1.003, { m: 'BINANCE:btcusdt' });
    const host = g.chartElement, el = (c) => host.children.filter((x) => x.isConnected && new RegExp('(^| )' + c + '( |$)').test(x.className));
    for (let k = 0; k < 60 && !(el('lie-pe').length >= 5 && el('lie-al').length && el('lie-pz').length); k++) { L.poz.tik(); await bekle(150); }
    assert.equal(el('lie-al').length, 1, 'yalnız bu sembolün alarmı'); const y = el('lie-pe').map((x) => x.textContent).join(' | '); for (const z of [/LONG/, /STOP/, /HEDEF 1/, /HEDEF 2/, /TASFİYE/]) assert.match(y, z, tema);
    const h = el('lie-pz')[0].innerHTML; for (const z of [/LONG/, /Yapı 5d|Akış|duvar/, /p5/, /tavsiye değil/]) assert.match(h, z); assert.doesNotMatch(h, /NaN|undefined/);
    L.poz.uygula({ tip: 'stop', p: son * 0.9985 }); assert.equal(L.poz.al().stop, son * 0.9985); const a0 = L.poz.al().adet; L.poz.uygula({ tip: 'kismi', oran: 0.5 }); assert.ok(Math.abs(L.poz.al().adet - a0 / 2) < 1e-12 && L.poz.al().kismi); L.poz.uygula({ tip: 'hedge', adet: 0.1 }); assert.equal(L.poz.al().hedge.adet, 0.1); L.poz.uygula({ tip: 'hedgeKapat' }); assert.equal(L.poz.al().hedge, null);
    L.poz.koy(null); L.alarmlar.liste().length = 0; L.poz.tik(); for (let k = 0; k < 40 && el('lie-pe').length + el('lie-al').length; k++) await bekle(150); assert.equal(el('lie-pe').length + el('lie-al').length + el('lie-pz').length, 0, 'temizlik');
    const d = L.durum(); L.durdur(); assert.deepEqual(d.hata, {}); assert.deepEqual(hatalar || [], []);
  }
});

test('çizim araçları: fib seviyeleri kullanıcıdan, çizgi adları, kutu orta çizgisi ve uzatma; hepsi hatasız çizilir', { timeout: 40000 }, async () => {
  const b1 = bir1mSon(20);
  const bars = ornekle(b1, 900).slice(-600);
  const tzOff = 3 * 3600;
  const grafik = grafikKur(bars, tzOff);
  const env = ortamKur(b1, grafik);
  const A = bars[bars.length - 120], B = bars[bars.length - 40], C2 = bars[bars.length - 80];
  const kayit = [
    { id: 'f1', tip: 'fib', s: 'BTC', a: { t: A.t, p: A.l }, b: { t: B.t, p: B.h }, sev: [[0, 1], [0.5, 1], [0.618, 1], [0.786, 1], [1, 1], [1.414, 1], [0.236, 0]], sol: true, m: 'Ana dalga' },
    { id: 't1', tip: 'trend', s: 'BTC', a: { t: A.t, p: A.c }, b: { t: B.t, p: B.c }, sag: true, m: 'Destek trendi', yazi: 14 },
    { id: 'k1', tip: 'kutu', s: 'BTC', a: { t: A.t, p: A.h }, b: { t: B.t, p: A.l }, orta: true, sag: true, dolgu: 0.2, saydam: 0.5, stil: 1, m: 'OB 4s' },
    { id: 'k2', tip: 'kanal', s: 'BTC', a: { t: A.t, p: A.c }, b: { t: B.t, p: B.c }, c: { t: C2.t, p: C2.c * 1.01 }, sol: true, sag: true, orta: false },
    { id: 'y1', tip: 'yatay', s: 'BTC', a: { t: A.t, p: B.c }, m: 'Direnç', fiyat: false }
  ];
  const depo = { 'lie.cizimler.v1': JSON.stringify(kayit) };
  globalThis.localStorage = { getItem: (k) => (k in depo ? depo[k] : null), setItem: (k, v) => { depo[k] = String(v); }, removeItem: (k) => { delete depo[k]; } };
  try {
    const L = motoruYukle();
    const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
    bars.forEach((b, i) => L.mum({ t: b.t + tzOff, ts: b.t, tf: 900, o: b.o, h: b.h, l: b.l, c: b.c, va: 5e5, vt: 4e5, kapali: i < bars.length - 1, opt }));
    await gorunce(env.yazilar, /Ana dalga/, /OB 4s/, /1\.414/);
    const d = L.durum(); L.durdur();
    assert.deepEqual(d.hata, {}, 'katman hatası: ' + JSON.stringify(d.hata));
    const metin = env.yazilar.join(' | ');
    for (const ad of ['Ana dalga', 'Destek trendi', 'OB 4s', 'Direnç']) assert.match(metin, new RegExp(ad), ad + ' adı çizildi');
    assert.match(metin, /1\.414 \(\d/, 'kullanıcının eklediği fib seviyesi fiyatıyla çizildi (v53: TradingView biçimi "1.414 (fiyat)")');
    assert.doesNotMatch(metin, /0\.236 \(\d/, 'kapatılan fib seviyesi çizilmedi');
    assert.equal(d.ui.surekli, false, 'çizimden sonra imlece dönülür (sürekli kip kapalı)');
  } finally { delete globalThis.localStorage; }
});

test('kademe profili: sağ kenarda ince çizgiler; kademeye tıklayınca seçilir ve kart açılır, iğnelenir; boşa tıklayınca seçim kapanır', { timeout: 40000 }, async () => {
  const b1 = bir1mSon(10);
  const bars = ornekle(b1, 300).slice(-500);
  const tzOff = 3 * 3600;
  const grafik = grafikKur(bars, tzOff);
  const env = ortamKur(b1, grafik);
  const L = motoruYukle();
  const opt = buildTemplate(0).states.chart.indicators.lie_motor.options;
  bars.forEach((b, i) => L.mum({ t: b.t + tzOff, ts: b.t, tf: 300, o: b.o, h: b.h, l: b.l, c: b.c, va: 5e5, vt: 4e5, kapali: i < bars.length - 1, opt }));
  assert.ok(L.gosterge.ekle('kademe'), 'kademe eklendi');
  for (let k = 0; k < 60 && !(L.kademe().hazir && L.kademe().bolge); k++) await bekle(100);
  const d0 = L.kademe();
  assert.ok(d0.hazir && d0.kademe > 10 && d0.adim > 0, 'defter kovalara toplandı: ' + JSON.stringify(d0));
  const B = d0.bolge, n0 = env.yazilar.length;
  assert.ok(B.x2 - B.x1 <= 130, 'ince sütun (mumları kapatmaz): ' + (B.x2 - B.x1) + ' px');
  assert.ok(L.kademeTikla(B.x1 + 30, 692 * 0.5), 'kademeye tıklama seçti');
  await bekle(300);
  const d1 = L.kademe();
  assert.ok(d1.sec && d1.kart, 'seçim ve kart var');
  assert.equal(L.kademeTikla(200, 300), false, 'boş yere tıklama kademe seçmez');
  await bekle(200);
  assert.ok(!L.kademe().sec, 'boşa tıklayınca seçim kapandı');
  assert.doesNotMatch(env.yazilar.slice(n0).join(' | '), /alış|satış/, 'grafiğe kademe yazısı basılmaz (bilgi kartta)');
  const d = L.durum(); L.durdur();
  assert.deepEqual(d.hata, {}, 'katman hatası: ' + JSON.stringify(d.hata));
});
