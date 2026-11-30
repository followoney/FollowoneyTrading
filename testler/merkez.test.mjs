// v39: TARAMA MERKEZİ — sinyallerin coin başına takip satırlarına dönüşmesi, durum hesabı (×2 / −%30 / süre) ve ekran parçaları.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const yukle = (t) => { const eF = globalThis.fetch, eS = globalThis.localStorage; globalThis.window = globalThis; globalThis.fetch = async () => ({ status: 200, json: async () => ({}) }); globalThis.localStorage = depoKur(); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } globalThis.fetch = eF; globalThis.localStorage = eS; }); return L; };
const T0 = 1795000000 - (1795000000 % 3600);
/** mumlar: [yüksek, düşük, kapanış] dizisi; açılış bir önceki kapanış */
const mum = (L, t0 = T0) => { const n = L.length, D = { say: n }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) D[k] = new Float64Array(n); L.forEach(([h, l, c], i) => { D.t[i] = t0 + i * 3600; D.o[i] = i ? L[i - 1][2] : c; D.h[i] = h; D.l[i] = l; D.c[i] = c; }); return D; };
const duz = (n, c = 1) => Array.from({ length: n }, () => [c * 1.01, c * 0.99, c]);

test('durum: ilk olay sayılır; aynı mumda ikisi birden olursa önce −%30 (kötümser); süre ve takip', (t) => {
  const M = yukle(t).merkez;
  let o = M.sonuc(mum([[1, 1, 1], [1.5, 0.9, 1.4], [2.1, 1.4, 2], [2.5, 0.5, 0.6]]), 0, 1, 336);
  assert.equal(o.durum, 'x2'); assert.equal(o.olayT, T0 + 2 * 3600); assert.equal(o.tepe, 2.5); assert.equal(o.dip, 0.5);
  o = M.sonuc(mum([[1, 1, 1], [1.2, 0.65, 0.7], [2.4, 0.7, 2.2]]), 0, 1, 336); assert.equal(o.durum, 'stop');
  o = M.sonuc(mum([[1, 1, 1], [2.2, 0.6, 1]]), 0, 1, 336); assert.equal(o.durum, 'stop', 'aynı mumda hedef ve stop: önce stop');
  o = M.sonuc(mum(duz(10)), 0, 1, 5); assert.equal(o.durum, 'sure'); assert.equal(o.saat, 5);
  o = M.sonuc(mum(duz(4)), 0, 1, 336); assert.equal(o.durum, 'takip'); assert.equal(o.saat, 3);
  o = M.sonuc(mum([[1, 1, 1], [1.5, 0.9, 1], [3, 0.9, 1]]), 0, 1, 1); assert.equal(o.durum, 'sure', 'ufuktan sonraki ×2 sayılmaz'); assert.equal(o.tepe, 1.5);
});

test('satırlar: aynı coin ve tarayıcıda süre dolmadan gelen sinyaller tek satır; en güçlü sınıf rozet olur', (t) => {
  const M = yukle(t).merkez, DA = mum(duz(24 * 40)), DB = mum(duz(24 * 40, 2));
  const P = [{ s: 'AUSDT', base: 'A', k: 'PRO-B', t: T0 + 48 * 3600, c: 1 }, { s: 'AUSDT', base: 'A', k: 'PRO-A', t: T0 + 48 * 3600, c: 1 }, { s: 'AUSDT', base: 'A', k: 'PRO-A', t: T0 + 120 * 3600, c: 1 }, { s: 'AUSDT', base: 'A', k: 'PRO-B', t: T0 + (24 * 40 - 50) * 3600, c: 1 }];
  const A = [{ s: 'BUSDT', base: 'B', k: 'P2', t: T0 + 30 * 3600, c: 2 }, { s: 'BUSDT', base: 'B', k: 'P4', t: T0 + 30 * 3600, c: 2 }, { s: 'BUSDT', base: 'B', k: 'P3', t: T0 + 33 * 3600, c: 2, r24: 0.8 }];
  const R = M.satirlar(P, A, (s) => ({ AUSDT: DA, BUSDT: DB })[s], () => NaN);
  const pro = R.filter((r) => r.tar === 'PRO'), at = R.filter((r) => r.tar === 'ATES');
  assert.equal(pro.length, 2, 'PRO: 14 gün içindeki tekrar aynı satırda, süresi dolduktan sonraki yeni satır');
  assert.equal(pro[0].k, 'PRO-A'); assert.equal(pro[0].tekrar.length, 1); assert.equal(pro[0].tekrar[0].k, 'PRO-A');
  assert.equal(pro[0].durum, 'sure'); assert.equal(pro[1].durum, 'takip');
  assert.equal(at.length, 1); assert.equal(at[0].k, 'P4'); assert.equal(at[0].tekrar.length, 1); assert.equal(at[0].gec, false);
  assert.ok(Math.abs(at[0].simdi - 1) < 1e-9); assert.ok(R.every((r) => r.D && r.i >= 0));
});

test('satırlar: mum yoksa sinyalin kendi gidişat kaydı kullanılır; canlı fiyat varsa "şimdi" ondan', (t) => {
  const M = yukle(t).merkez;
  const R = M.satirlar([{ s: 'CUSDT', base: 'C', k: 'PRO-A', t: T0, c: 1, g: { tepe: 2.1, dip: 0.9, saat: 30, simdi: 1.5 } }], [{ s: 'DUSDT', base: 'D', k: 'P2', t: T0, c: 4, r24: 1.2, g: { tepe: 1.2, dip: 0.95, saat: 10, simdi: 1.1 } }], () => null, (b) => (b === 'D' ? 5 : NaN));
  assert.equal(R[0].durum, 'x2'); assert.ok(R[0].yaklasik); assert.ok(Math.abs(R[0].simdi - 1.5) < 1e-9);
  const R2 = M.satirlar([], [{ s: 'FUSDT', base: 'F', k: 'P2', t: T0, c: 1, g: { tepe: 4.2, dip: 0.36, yr: -1, bitti: true, simdi: 3.9 } }, { s: 'GUSDT', base: 'G', k: 'P2', t: T0, c: 1, g: { tepe: 2.5, dip: 0.6, yr: 1, bitti: true, simdi: 2 } }], () => null, () => NaN);
  assert.equal(R2[0].durum, 'stop', 'ikisi de olduysa ve sıra önce aşağıysa −%30'); assert.equal(R2[1].durum, 'x2');
  assert.equal(R[1].durum, 'takip'); assert.equal(R[1].son, 5); assert.ok(Math.abs(R[1].simdi - 1.25) < 1e-9); assert.equal(R[1].gec, true);
});

test('ekran parçaları: boş, dolu ve mumsuz durumda NaN / undefined yok; Türkçe etiketler yerinde', (t) => {
  const M = yukle(t).merkez, D = mum([...duz(100), [1.5, 0.95, 1.4], [2.1, 1.3, 1.9], ...duz(20, 1.9)]);
  const R = M.satirlar([{ s: 'PORTALUSDT', base: 'PORTAL', pz: 'BINANCE_FUTURES:portalusdt', k: 'PRO-A', t: T0 + 99 * 3600, c: 1, p: 0.49, tepe90: 0.24, vz72: 1.2 }], [{ s: 'EUSDT', base: 'E', k: 'P3', t: T0 + 99 * 3600, c: 1, r24: 1.68, vk3: 4.7 }], (s) => (s === 'PORTALUSDT' ? D : null), () => NaN);
  const parca = { kpi: M.kpi(R), tablo: M.tablo(R), bos: M.tablo([]), karne: M.karne(), mini: M.mini(R), miniBos: M.mini([]), ust: M.ust(R), d0: M.detay(R[0]), d1: M.detay(R[1]) };
  for (const [ad, h] of Object.entries(parca)) { assert.ok(h.length > 40, ad); assert.doesNotMatch(h, /NaN|undefined|\[object/, ad); }
  assert.match(parca.tablo, /×2 oldu/); assert.match(parca.tablo, /geç/); assert.match(parca.d0, /Neden bulundu/); assert.match(parca.d0, /Oyun \(GameFi\)/); assert.match(parca.d0, /zirvesinin <b>%76<\/b> altında/);
  assert.match(parca.d1, /hareket başlamışken bulundu/); assert.match(parca.karne, /%13,6/); assert.match(parca.karne, /%29,2/); assert.match(parca.karne, /İsabet yüksek, kazanç yok/);
  assert.match(parca.ust, /Tarama Merkezi/); assert.match(parca.kpi, /ortanca/);
});

test('hikâye verisi şablona gömülü: yüzlerce coin, sektörler Türkçe', (t) => {
  const H = yukle(t).merkez.HIK;
  assert.ok(Object.keys(H).length > 400); assert.ok(H.PORTALUSDT[1].includes('Oyun (GameFi)')); assert.ok(H.BTCUSDT[3] > 1e11);
});

test('TradingView Lightweight Charts gömülü ve DEĞİŞTİRİLMEMİŞ; lisans ve NOTICE dosyaları yerinde', async (t) => {
  const { readFileSync, existsSync } = await import('node:fs'); const { createHash } = await import('node:crypto');
  const M = yukle(t).merkez, b = M.lwc(), kaynak = readFileSync(new URL('../aggr/engine/lwc.js', import.meta.url), 'utf8');
  const kod = kaynak.split(/\r?\n/).find((l) => l.startsWith('!function(){'));
  assert.ok(kod && kod.includes('window.LightweightCharts='), 'derleme satırı');
  assert.equal(createHash('sha256').update(kod).digest('hex'), b.iz, 'gömülü kod resmî derlemenin parmak iziyle aynı');
  assert.match(b.lisans, /TradingView Lightweight Charts™ v5\.3\.0.*Apache License 2\.0.*tradingview\.com/);
  for (const f of ['lightweight-charts-LICENSE.txt', 'lightweight-charts-NOTICE.txt']) assert.ok(existsSync(new URL('../aggr/lisanslar/' + f, import.meta.url)), f);
  assert.equal(typeof b.kur, 'function');
  const D = { say: 3, t: Float64Array.of(1, 3601, 7201), o: Float64Array.of(1, 1, 1), h: Float64Array.of(1, 1, 1), l: Float64Array.of(1, 1, 1), c: Float64Array.of(1, 1, 1), v: Float64Array.of(0, 0, 0), n: new Float64Array(3), a: new Float64Array(3) };
  assert.match(M.detay(M.satirlar([{ s: 'XUSDT', base: 'X', k: 'PRO-A', t: 1, c: 1 }], [], () => D, () => NaN)[0]), /tradingview\.com/, 'ayrıntıda atıf bağlantısı');
});
