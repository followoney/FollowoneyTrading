import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BookState, BinanceDiffSync, walkBook, SIDE_BID, SIDE_ASK } from '../lib/book-reconstruction.mjs';
import { BinanceUsdmCore } from '../adapters/binance_usdm.mjs';
import { decToInt } from '../lib/util.mjs';

const meta = { venue: 'test', instrument: 'X', priceDecimals: 2 };

test('decToInt: ondalık fiyat tam sayı tick birimine kayıpsız çevrilir', () => {
  assert.equal(decToInt('60377.40', 1), 603774);
  assert.equal(decToInt('0.1', 1), 1);
  assert.equal(decToInt('100', 2), 10000);
  assert.throws(() => decToInt('1.05', 1));
});

test('B.4 kademe yürüyüşü: 2 BTC alım VWAP 100.05; 3.5 BTC için INSUFFICIENT_L2_DEPTH', () => {
  const asks = [[100.0, 1], [100.1, 2]];
  const r = walkBook(asks, { qty: 2 }, 100.0);
  assert.equal(r.status, 'OK');
  assert.ok(Math.abs(r.vwap - 100.05) < 1e-9);
  assert.equal(r.levelsUsed, 2);
  assert.equal(r.worstPrice, 100.1);
  const r2 = walkBook(asks, { qty: 3.5 }, 100.0);
  assert.equal(r2.status, 'INSUFFICIENT_L2_DEPTH');
  assert.equal(r2.vwap, undefined, 'yetersiz derinlikte VWAP / doldurma uydurulmaz');
});

test('B.3 mikrofiyat: 100.08, orta fiyat 100.05 ile aynı değil', () => {
  const b = new BookState(meta);
  b.applySnapshot({ bids: [['100.00', '800']], asks: [['100.10', '200']] });
  const t = b.top();
  assert.ok(Math.abs(t.microprice - 100.08) < 1e-9);
  assert.ok(Math.abs(t.mid - 100.05) < 1e-9);
  assert.notEqual(t.microprice, t.mid);
});

test('sıfır miktar seviyeyi siler, negatif miktar reddedilir, kesişen anlık görüntü geçersiz', () => {
  const b = new BookState(meta);
  b.applySnapshot({ bids: [['99.00', '1']], asks: [['100.00', '1']] });
  b.applyLevels(SIDE_BID, [['99.00', '0']]);
  assert.equal(b.bids.size, 0);
  assert.throws(() => b.applyLevels(SIDE_ASK, [['100.00', '-1']]));
  const c = new BookState(meta);
  assert.equal(c.applySnapshot({ bids: [['101.00', '1']], asks: [['100.00', '1']] }), false);
  assert.equal(c.isSynced, false);
  assert.equal(c.invalidReason, 'CROSSED_SNAPSHOT');
});

function ev(U, u, pu, b = [], a = []) {
  return { e: 'depthUpdate', E: u, U, u, pu, b, a };
}
const snap = (L) => ({ lastUpdateId: L, E: L, bids: [['99.00', '5']], asks: [['101.00', '5']] });

test('Binance U/u/pu sürekliliği: tampon + anlık görüntü -> SYNCED; pu boşluğu -> geçersiz', () => {
  const book = new BookState(meta);
  const s = new BinanceDiffSync(book);
  assert.equal(s.onEvent(ev(90, 95, 89)).status, 'BUFFERING');      // u < L: atılacak
  assert.equal(s.onEvent(ev(96, 105, 95, [['99.50', '1']])).status, 'BUFFERING'); // U <= L <= u
  assert.equal(s.onEvent(ev(106, 110, 105, [], [['100.50', '2']])).status, 'BUFFERING');
  assert.equal(s.onSnapshot(snap(100)), 'SYNCED');
  assert.equal(book.isSynced, true);
  assert.equal(book.bids.get(9950), 1);
  assert.equal(book.asks.get(10050), 2);
  assert.equal(s.onEvent(ev(111, 115, 110)).status, 'APPLIED');
  const gap = s.onEvent(ev(120, 125, 118));  // pu (118) != önceki u (115)
  assert.equal(gap.status, 'GAP');
  assert.equal(book.isSynced, false);
  assert.equal(book.invalidReason, 'SEQ_GAP');
  assert.equal(book.bids.size, 0, 'boşluktan sonra yeni anlık görüntüye kadar defter boş/geçersiz');
});

test('Binance: anlık görüntü çok eskiyse (ilk olay U > L) yeniden istenir', () => {
  const book = new BookState(meta);
  const s = new BinanceDiffSync(book);
  s.onEvent(ev(200, 210, 199));
  assert.equal(s.onSnapshot(snap(150)), 'SNAPSHOT_TOO_OLD');
  assert.equal(book.isSynced, false);
});

test('Binance: anlık görüntü olaylardan yeniyse yeni olay beklenir', () => {
  const book = new BookState(meta);
  const s = new BinanceDiffSync(book);
  s.onEvent(ev(90, 95, 89));
  assert.equal(s.onSnapshot(snap(100)), 'WAIT_EVENTS');
  s.onEvent(ev(96, 104, 95));
  assert.equal(s.retryPending(), 'SYNCED');
});

test('aggTrade tekrarı ve sıra dışı kimlik tekilleştirilir', () => {
  const c = new BinanceUsdmCore();
  const got = [];
  c.on('trade', (t) => got.push(t));
  const tr = (a) => JSON.stringify({ e: 'aggTrade', a, p: '100.0', q: '1', T: 1000 + a, m: false });
  c.handleTradeRaw(tr(1), 1);
  c.handleTradeRaw(tr(2), 2);
  c.handleTradeRaw(tr(2), 3);
  c.handleTradeRaw(tr(1), 4);
  c.handleTradeRaw('{bozuk', 5);
  c.handleTradeRaw(JSON.stringify({ e: 'aggTrade', a: 3, p: '100', q: '1', m: true }), 6); // zaman damgası yok
  assert.equal(got.length, 2);
  assert.equal(c.stats.duplicateTrades, 1);
  assert.equal(c.stats.outOfOrderTrades, 1);
  assert.equal(c.stats.badMessages, 2);
  assert.equal(got[0].taker_side, 'buy');
});
