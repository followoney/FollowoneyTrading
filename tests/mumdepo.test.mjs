// v36: mum deposu — delik denetimi ve dolgu, tarayıcı önbelleği (yalnız eksik parça indirilir), aggr'ın yarım geçmiş
// cevabının tamamlanması, oynatmada geleceğe düşen pencerenin oynatma saatine kaydırılması. Yapay borsa, gerçek ağ yok.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const SN = 60, SIMDI = Math.floor(Date.now() / 1000 / SN) * SN, BAS = SIMDI - 8000 * SN;
// yapay Binance vadeli 1 dk mumları; "yok" kümesindeki dakikalar borsada eksik
function borsaKur(yok, yokIkinci) {
  const istek = [], sayac = new Map();
  const fetchFn = async (url) => {
    istek.push(url);
    const m = /startTime=(\d+)&endTime=(\d+)&limit=(\d+)/.exec(url);
    if (!m) return { status: 200, json: async () => ({}) };
    const a = +m[1] / 1000, b = +m[2] / 1000, n = +m[3], l = [];
    for (let t = Math.ceil(a / SN) * SN; t <= b && l.length < n; t += SN) {
      const kac = (sayac.get(t) || 0) + 1; sayac.set(t, kac); // bu dakika kaçıncı kez isteniyor
      if (yok.has(t) && (kac < 2 || (yokIkinci && yokIkinci.has(t)))) continue;
      const c = 100 + (t / SN) % 50;
      l.push([t * 1000, String(c - 0.5), String(c + 1), String(c - 1), String(c), '10', t * 1000 + 59999, String(c * 10), 5, '6', String(c * 6)]);
    }
    return { status: 200, json: async () => l };
  };
  return { istek, fetchFn };
}
const yukle = (t, fetchFn) => { const eskiF = globalThis.fetch, eskiS = globalThis.localStorage; globalThis.window = globalThis; globalThis.fetch = fetchFn; globalThis.localStorage = depoKur(); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } globalThis.fetch = eskiF; globalThis.localStorage = eskiS; }); return L; };
const PZ = 'BINANCE_FUTURES:btcusdt';

test('mum deposu: delik bir kez daha istenir; borsada gerçekten yoksa önceki kapanışla düz mum konur', async (t) => {
  const a = BAS + 100 * SN, gelir = new Set([a + 10 * SN, a + 11 * SN]), kalici = new Set([a + 40 * SN]);
  const B = borsaKur(new Set([...gelir, ...kalici]), kalici), L = yukle(t, B.fetchFn);
  const l = await L.depo.al(PZ, SN, a, a + 300 * SN);
  assert.equal(l.length, 300, 'istenen aralığın bütün mumları');
  for (let i = 1; i < l.length; i++) assert.equal(l[i].t - l[i - 1].t, SN, 'deliksiz, artan sıra');
  const ikinciTur = l.filter((m) => gelir.has(m.t));
  assert.equal(ikinciTur.length, 2); assert.ok(ikinciTur.every((m) => !m.d && m.v > 0), 'ikinci istekte gelen mum gerçek');
  const dolgu = l.find((m) => m.t === a + 40 * SN), once = l.find((m) => m.t === a + 39 * SN);
  assert.equal(dolgu.d, 1, 'dolgu işaretli'); assert.equal(dolgu.v, 0, 'dolgu hacimsiz');
  assert.equal(dolgu.o, once.c); assert.equal(dolgu.c, once.c, 'dolgu = önceki kapanış');
  const Z = L.depo.ozet(); assert.ok(Z.delik >= 1 && Z.yama === 2 && Z.dolgu === 1, JSON.stringify(Z));
});

test('mum deposu: aynı aralık ikinci kez ağa çıkmaz; genişleyen aralıkta yalnız eksik parça indirilir; eşzamanlı istek tek indirme', async (t) => {
  const B = borsaKur(new Set()), L = yukle(t, B.fetchFn);
  const a = BAS + 2000 * SN;
  const [x, y] = await Promise.all([L.depo.al(PZ, SN, a, a + 500 * SN), L.depo.al(PZ, SN, a + 100 * SN, a + 400 * SN)]);
  assert.equal(x.length, 500); assert.equal(y.length, 300);
  const n1 = B.istek.length;
  const z = await L.depo.al(PZ, SN, a + 50 * SN, a + 450 * SN);
  assert.equal(z.length, 400); assert.equal(B.istek.length, n1, 'önbellekten: yeni istek yok');
  const w = await L.depo.al(PZ, SN, a - 1500 * SN, a + 500 * SN);
  assert.equal(w.length, 2000);
  const yeni = B.istek.slice(n1).map((u) => +/startTime=(\d+)/.exec(u)[1] / 1000);
  assert.ok(yeni.length > 0 && yeni.every((s) => s < a), 'yalnız önceki (eksik) kısım istendi');
  for (let i = 1; i < w.length; i++) assert.equal(w[i].t - w[i - 1].t, SN);
});

test('mum deposu: aggr sunucusunun yarım cevabı (baştaki eksik + içteki delik) borsa mumlarıyla tamamlanır, sıra korunur', async (t) => {
  const B = borsaKur(new Set()), L = yukle(t, B.fetchFn);
  const a = BAS + 4000 * SN, b = a + 200 * SN, kol = { time: 0, cbuy: 1, close: 2, csell: 3, high: 4, lbuy: 5, low: 6, lsell: 7, market: 8, open: 9, vbuy: 10, vsell: 11 };
  const satir = (t0) => [t0, 1, 101, 1, 102, null, 100, null, PZ, 100.5, 500, 400];
  const sonuc = []; for (let t0 = a + 80 * SN; t0 < b; t0 += SN) if (t0 !== a + 150 * SN) sonuc.push(satir(t0)); // ilk 80 mum ve 150. mum yok
  sonuc.push({ time: (b + 5) * 1000, market: PZ, open: 1, high: 1, low: 1, close: 1, vbuy: 0, vsell: 0, cbuy: 0, csell: 0, lbuy: 0, lsell: 0 }); // aggr'ın bekleyen (yazılmamış) satırı
  const j = { format: 'point', columns: kol, results: sonuc };
  const r = await L.depo.tamamla({ yanit: 'asil' }, j, PZ, SN, a, b + SN);
  assert.notEqual(r.yanit, 'asil', 'yeni cevap üretildi');
  const j2 = await r.json(), zaman = (x) => (Array.isArray(x) ? x[0] : x.time / 1000);
  const diziler = j2.results.filter(Array.isArray);
  assert.equal(diziler.length, 200, '119 aggr + 81 tamamlanan');
  for (let i = 1; i < j2.results.length; i++) assert.ok(zaman(j2.results[i]) > zaman(j2.results[i - 1]), 'artan sıra (aggr birleştirirken bunu ister)');
  assert.ok(!Array.isArray(j2.results[j2.results.length - 1]), 'bekleyen satır en sonda kaldı');
  assert.equal(L.depo.ozet().aggrYama, 81);
  const tam = await L.depo.tamamla({ yanit: 'asil' }, { format: 'point', columns: kol, results: j2.results }, PZ, SN, a, b + SN);
  assert.equal(tam.yanit, 'asil', 'eksiksiz cevaba dokunulmaz');
});

test('oynatma: zaman dilimi değişince aggr bugünü ister; pencere oynatma saatinde biten geçmişe kaydırılır (boş cevap yok, gelecek yok)', async (t) => {
  const B = borsaKur(new Set()), L = yukle(t, B.fetchFn);
  const rpT = BAS + 5000 * SN + 30; // oynatma saati: dakikanın ortası
  L.oynat.saat(rpT, true, PZ);
  const r = await L.depo.rpGecmis(PZ, SN, SIMDI - 100 * SN, SIMDI + SN);
  const j = await r.json();
  L.oynat.saat(0, false);
  assert.ok(j.results.length >= 300, 'en az 300 mum: ' + j.results.length);
  const son = j.results[j.results.length - 1][0];
  assert.equal(son, Math.floor(rpT / SN) * SN - SN, 'oluşan mum verilmez: son mum, oynatma saatinin mumundan bir önceki');
  assert.ok(j.results.every((x) => x[0] < rpT), 'gelecek yok');
});
