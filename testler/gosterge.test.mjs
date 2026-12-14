// İndikatör hesapları: bağımsız yazılmış karşılıklarıyla aynı mı, geleceğe bakıyor mu; zaman dilimi ve geçmiş tamamlama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

function mumlar(n, tohum = 5) {
  let z = tohum, p = 60000; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, t0 = Date.UTC(2026, 9, 1) / 1000, o = [];
  for (let i = 0; i < n; i++) { const a = p; p += (r() - 0.5) * 120 + Math.sin(i / 40) * 12; o.push({ t: t0 + i * 900, o: a, h: Math.max(a, p) + r() * 30, l: Math.min(a, p) - r() * 30, c: p, va: r() * 1e6, vt: r() * 1e6 }); }
  return o;
}
function motor(l) {
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async () => { throw new Error('ağ yok'); };
  const L = motoruYukle();
  l.forEach((b, i) => L.mum({ ...b, ts: b.t, tf: 900, kapali: i < l.length - 1, opt: {} }));
  return L;
}
const yakin = (a, b, m) => { for (let i = 0; i < a.length; i++) { if (Number.isNaN(b[i])) { assert.ok(Number.isNaN(a[i]), m + ' ' + i + ' boş olmalı, ' + a[i]); continue; } assert.ok(Math.abs(a[i] - b[i]) < 1e-6 * Math.max(1, Math.abs(b[i])), m + ' ' + i + ': ' + a[i] + ' ≠ ' + b[i]); } };
const M = mumlar(400), K = M.map((x) => x.c);

test('EMA, SMA, Bollinger, RSI, MACD bağımsız hesapla aynı', () => {
  const L = motor(M); L.durdur();
  const ema = (d, n) => { let e = null; const k = 2 / (n + 1); return d.map((v) => (e = e === null ? v : v * k + e * (1 - k))); };
  const sma = (d, n) => d.map((_, i) => (i < n - 1 ? NaN : d.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
  yakin(L.gosterge.hesap('ema', { n: 20 }).c, ema(K, 20), 'EMA 20');
  yakin(L.gosterge.hesap('sma', { n: 50 }).c, sma(K, 50), 'SMA 50');
  const bb = L.gosterge.hesap('bb', { n: 20, k: 2 });
  const bbU = K.map((_, i) => { if (i < 19) return NaN; const q = K.slice(i - 19, i + 1), o = q.reduce((a, b) => a + b, 0) / 20; return o + 2 * Math.sqrt(q.reduce((a, b) => a + (b - o) ** 2, 0) / 20); });
  yakin(bb.u.map((v) => Math.round(v * 100) / 100), bbU.map((v) => Math.round(v * 100) / 100), 'Bollinger üst');
  const n = 14, rsi = K.map(() => NaN); let ga = 0, ka = 0;
  for (let i = 1; i < K.length; i++) { const f = K[i] - K[i - 1], g = Math.max(0, f), k = Math.max(0, -f); if (i <= n) { ga += g / n; ka += k / n; if (i === n) rsi[i] = 100 - 100 / (1 + ga / ka); } else { ga = (ga * (n - 1) + g) / n; ka = (ka * (n - 1) + k) / n; rsi[i] = 100 - 100 / (1 + ga / ka); } }
  yakin(L.gosterge.hesap('rsi', { n: 14 }).c, rsi, 'RSI 14 (Wilder)');
  const a = ema(K, 12), b = ema(K, 26), m = a.map((v, i) => v - b[i]), sg = ema(m, 9), md = L.gosterge.hesap('macd', {});
  yakin(md.m, m, 'MACD'); yakin(md.s, sg, 'MACD sinyal'); yakin(md.h, m.map((v, i) => v - sg[i]), 'MACD histogram');
});

test('VWAP gün başında sıfırlanır; CVD alış − satış toplamıdır; Supertrend fiyatın doğru tarafında kalır', () => {
  const L = motor(M); L.durdur();
  const v = L.gosterge.hesap('vwap', {}).c, cvd = L.gosterge.hesap('cvd', {}).c;
  let g0 = null, sp = 0, sv = 0, c = 0; const vb = [], cb = [];
  for (const x of M) { const g = Math.floor(x.t / 86400); if (g !== g0) { g0 = g; sp = sv = c = 0; } const h = x.va + x.vt; sp += h * (x.h + x.l + x.c) / 3; sv += h; c += x.va - x.vt; vb.push(sp / sv); cb.push(c); }
  yakin(v, vb, 'VWAP'); yakin(cvd, cb, 'CVD');
  const st = L.gosterge.hesap('st', { n: 10, k: 3 }); let yuk = 0, dus = 0;
  M.forEach((x, i) => { if (Number.isFinite(st.y[i])) { yuk++; assert.ok(x.c >= st.y[i] - 1e-9, 'yükselişte kapanış çizginin üstünde'); } if (Number.isFinite(st.d[i])) { dus++; assert.ok(x.c <= st.d[i] + 1e-9, 'düşüşte kapanış çizginin altında'); } assert.ok(!(Number.isFinite(st.y[i]) && Number.isFinite(st.d[i])), 'aynı anda iki yön olmaz'); });
  assert.ok(yuk > 20 && dus > 20, 'iki yön de görüldü');
});

// MetaStock formülünün satır satır, motordan bağımsız yazılmış hâli (Ref, If, Mov S, Wilders / Mov E, PREV)
function atrIzMetaStock(B, period, atrfact, ema) {
  const N = B.length, ref = (a, i) => (i > 0 ? a[i - 1] : NaN), H = B.map((b) => b.h), L = B.map((b) => b.l), C = B.map((b) => b.c);
  const movS = (a, n) => a.map((_, i) => (i < n - 1 || a.slice(i - n + 1, i + 1).some((v) => Number.isNaN(v)) ? NaN : a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n));
  const yumus = (a, n, al) => { let e = NaN, s = 0, say = 0; return a.map((v) => { if (Number.isNaN(v)) return NaN; if (say < n) { s += v; say++; if (say === n) e = s / n; return say === n ? e : NaN; } e = v * al + e * (1 - al); return e; }); };
  const HL = B.map((b) => b.h - b.l), M = movS(HL, period);
  const HiLo = HL.map((v, i) => (v < 1.5 * M[i] ? v : 1.5 * M[i]));
  const Href = B.map((_, i) => (L[i] <= ref(H, i) ? H[i] - ref(C, i) : (H[i] - ref(C, i)) - (L[i] - ref(H, i)) / 2));
  const Lref = B.map((_, i) => (H[i] >= ref(L, i) ? ref(C, i) - L[i] : (ref(C, i) - L[i]) - (ref(L, i) - H[i]) / 2));
  const diff2 = B.map((_, i) => (Number.isNaN(HiLo[i]) || Number.isNaN(Href[i]) || Number.isNaN(Lref[i]) ? NaN : Math.max(Math.max(HiLo[i], Href[i]), Lref[i])));
  const atrmod = yumus(diff2, period, ema ? 2 / (period + 1) : 1 / period), out = [];
  let PREV = 0;
  for (let i = 0; i < N; i++) {
    if (Number.isNaN(atrmod[i])) { out.push(NaN); continue; }
    const loss = atrfact * atrmod[i], c = C[i], c1 = i ? C[i - 1] : c;
    const t = c > PREV && c1 > PREV ? Math.max(PREV, c - loss) : c < PREV && c1 < PREV ? Math.min(PREV, c + loss) : c > PREV ? c - loss : c + loss;
    out.push(t); PREV = t;
  }
  return out;
}

test('ATR İz Stop: MetaStock formülüyle birebir (1. sürüm Wilder 5×3,5 · 2. sürüm EMA 10×3,5); boşluklu mumlarda da', () => {
  // boşluk (gap) üreten seri: Href / Lref'in boşluk dalları da sınansın
  const G = M.map((b, i) => (i % 37 === 0 && i ? { ...b, o: b.o + 400, h: b.h + 420, l: b.l + 380, c: b.c + 400 } : b));
  for (const S of [M, G]) {
    const L = motor(S); L.durdur();
    yakin(Array.from(L.gosterge.hesap('atriz', { n: 5, k: 3.5, yum: 'wilder' }).iz), atrIzMetaStock(S, 5, 3.5, false), 'ATR İz Wilder');
    yakin(Array.from(L.gosterge.hesap('atriz', { n: 10, k: 3.5, yum: 'ema' }).iz), atrIzMetaStock(S, 10, 3.5, true), 'ATR İz EMA');
    const D = L.gosterge.hesap('atriz', {});
    let al = 0, sat = 0;
    S.forEach((x, i) => { if (Number.isFinite(D.y[i])) { al++; assert.ok(x.c > D.y[i], 'yükselişte kapanış izin üstünde'); } if (Number.isFinite(D.d[i])) { sat++; assert.ok(x.c < D.d[i], 'düşüşte kapanış izin altında'); } });
    assert.ok(al > 20 && sat > 20, 'iki yön de görüldü');
    // iz yönünde asla geri çekilmez: yön değişmedikçe yükselişte inmez, düşüşte çıkmaz
    for (let i = 1; i < S.length; i++) if (D.yon[i] === D.yon[i - 1] && Number.isFinite(D.iz[i - 1])) assert.ok(D.yon[i] > 0 ? D.iz[i] >= D.iz[i - 1] : D.iz[i] <= D.iz[i - 1], 'iz geri gitmez ' + i);
  }
});

test('geleceğe bakmaz: ilk 250 mumun değerleri, sonradan 150 mum daha gelince değişmez', () => {
  const al = (l) => { const L = motor(l), o = {}; for (const k of ['ema', 'sma', 'bb', 'vwap', 'st', 'atriz', 'rsi', 'macd', 'cvd', 'hacim']) o[k] = L.gosterge.hesap(k, {}); L.durdur(); return o; };
  const kisa = al(M.slice(0, 250)), uzun = al(M);
  for (const k in kisa) for (const s in kisa[k]) yakin(Array.from(kisa[k][s]), Array.from(uzun[k][s]).slice(0, 250), k + '.' + s);
});

test('zaman dilimi: yazılan metin saniyeye çevrilir, kısa adlar TradingView gibidir', () => {
  const L = motoruYukle();
  for (const [y, sn] of [['1sn', 1], ['15 sn', 15], ['5', 300], ['45', 2700], ['2s', 7200], ['4 saat', 14400], ['1g', 86400], ['1hf', 604800], ['0,5s', 1800], ['', 0], ['abc', 0], ['0', 0], ['5x', 0], ['90gün', 0]]) assert.equal(L.zdOku(y), sn, y);
  for (const [sn, y] of [[1, '1sn'], [15, '15sn'], [60, '1d'], [300, '5d'], [2700, '45d'], [3600, '1s'], [14400, '4s'], [86400, 'G'], [604800, 'H'], [2592000, 'A']]) assert.equal(L.zdYaz(sn), y);
});

test('geçmiş tamamlama: 1 saniyelik mumlar 5 saniyeye doğru toplanır; yinelenen ve aralık dışı mumlar atılır', () => {
  const L = motoruYukle(), t0 = 1795520000, ham = [];
  for (let i = 0; i < 20; i++) ham.push({ t: t0 + i, o: 100 + i, h: 101 + i, l: 99 + i, c: 100.5 + i, v: 10 });
  const l = L.mumTopla(ham.concat(ham.slice(3, 6)), 5, t0, t0 + 15);
  assert.equal(l.length, 3);
  assert.deepEqual(l[0], { t: t0, o: 100, h: 105, l: 99, c: 104.5, v: 50 });
  assert.equal(l[2].c, 114.5);
  // aggr'ın mum başlangıcı kuralı: 7 dakika gibi güne tam bölünmeyen dilimler gün başından sayılır
  assert.equal(L.zdTaban(420, 86400 * 10 + 421), 86400 * 10 + 420);
  assert.equal(L.zdTaban(300, 86400 * 10 + 299), 86400 * 10);
});

test('sembol başına fiyat ondalığı: LIT 4 hane (OKX tickSz), BTC 1 hane', async () => {
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async (u) => ({ json: async () => { if (u.includes('/market/ticker?')) return { data: [{ last: '2.4024', volCcy24h: '1' }] }; if (u.includes('/public/instruments')) return { data: [{ ctVal: '1', tickSz: '0.0001' }] }; throw new Error('yok'); } });
  const L = motoruYukle();
  assert.equal(L.sembol().dec, 1);
  L.mum({ t: 1000, ts: 1000, tf: 300, o: 60000, h: 60010, l: 59990, c: 60000, kapali: true, opt: {} });
  L.semDegistir('LIT');
  await new Promise((r) => setTimeout(r, 60));
  const d = L.sembol().dec; L.durdur();
  assert.equal(d, 4);
});

test('fiyat doğrulama: sapma terimleri toplamı grafik − CoinGecko farkına eşit (teleskop özdeşlik); saat yokken simdi() bozulmaz', () => {
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async () => { throw new Error('ağ yok'); };
  const L = motoruYukle();
  assert.ok(Math.abs(L.zaman() - Date.now()) < 50, 'saat ölçülmeden düzeltme yok');
  const D = L.dogrulama();
  D.ref.vadeli = { p: 46000 }; D.ref.spot = { p: 46031 }; D.ref.endeks = { p: 46027 }; D.ref.usdt = { p: 0.99896 }; D.ref.cg = { p: 45981.6, ts: 0 };
  L.mum({ t: 1e9, ts: 1e9, tf: 300, o: 46000, h: 46010, l: 45990, c: 46004.5, kapali: false, opt: {} });
  const A = L.dogrulama().ayristirma;
  const top = A.terim.reduce((s, x) => s + x[1], 0);
  assert.ok(Number.isFinite(top) && Math.abs(top - A.toplam) < 1e-6, 'terimler ' + top + ' ≠ toplam ' + A.toplam);
  assert.ok(A.terim[3][1] > 0, 'USDT kuru < 1 iken USDT fiyatı USD fiyatından yüksek görünür');
  assert.ok(/FİYAT DOĞRULAMA/.test(L.dogrulamaHtml()) && /SAPMA AYRIŞTIRMASI/.test(L.dogrulamaHtml()));
  L.durdur();
});
