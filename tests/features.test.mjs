import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BookState, SIDE_BID, SIDE_ASK } from '../lib/book-reconstruction.mjs';
import { VenueFeatureEngine, ofiEvent, mlofi, depthImbalance } from '../lib/features.mjs';
import { LPE } from '../lib/lpe.mjs';

const meta = { venue: 'v', instrument: 'X', priceDecimals: 2 };

test('B.2 basit derinlik dengesizliği: (720000-280000)/(720000+280000) = 0.44', () => {
  // tau çok büyük -> φ≈1, saf notional dengesizliği
  const r = depthImbalance([[100, 7200]], [[100, 2800]], 100, 1e12);
  assert.ok(Math.abs(r.Idepth - 0.44) < 1e-9);
});

test('B.1 derinlik kimliği: 100+40-15-30 = 95; yalnız [100->95] gözlenirse ayrışım bilinmez', () => {
  const Q = 100, L = 40, C = 15, M = 30;
  assert.equal(Q + L - C - M, 95);
  // L2 yalnız net değişimi görür: 5 birimlik azalış. Motor bunu "kesin iptal=15" diye raporlamaz.
  const book = new BookState(meta);
  book.applySnapshot({ bids: [['99.00', '10']], asks: [['100.00', '100']] });
  const fe = new VenueFeatureEngine({ venue: 'v', book });
  fe.onDepth({ is_snapshot: true, changes: null, received_ts: 0 });
  const ch = [];
  book.applyLevels(SIDE_ASK, [['100.00', '95']], ch);
  fe.onDepth({ changes: ch, received_ts: 1000, exchange_ts: 1000, topBefore: null });
  const f = fe.frame(5000);
  assert.equal(f.quality.decompositionObserved, false, 'unobserved decomposition bayrağı');
  // 5 birimlik açıklanamayan azalış çekilme VEKİLİ olarak sayılır (iptal sayısı değil)
  assert.ok(Math.abs(f.windows[5].withdrawalAsk - 5 * 100) < 1e-6);
});

test('B.5 görünmeyen iptal ayrımı: 100->60 azalış, 25 taker-buy -> tükenme 25, çekilme vekili 15; çift sayım yok', () => {
  const book = new BookState(meta);
  book.applySnapshot({ bids: [['99.00', '10']], asks: [['100.00', '100']] });
  const fe = new VenueFeatureEngine({ venue: 'v', book, matchWindowMs: 500 });
  fe.onDepth({ is_snapshot: true, changes: null, received_ts: 0 });
  fe.onTrade({ taker_side: 'buy', price: 100, qty_base: 25, notional_usd: 2500, exchange_ts: 1000, received_ts: 1010 });
  const ch = [];
  book.applyLevels(SIDE_ASK, [['100.00', '60']], ch);
  fe.onDepth({ changes: ch, received_ts: 1020, exchange_ts: 1000, topBefore: null });
  const f = fe.frame(4000);
  assert.ok(Math.abs(f.windows[5].depletionAsk - 2500) < 1e-6);
  assert.ok(Math.abs(f.windows[5].withdrawalAsk - 1500) < 1e-6);
  assert.ok(Math.abs(f.windows[5].buyTakerUsd - 2500) < 1e-6, 'işlem hacmi bir kez sayılır');
  assert.ok(f.windows[5].depletionAsk + f.windows[5].withdrawalAsk <= 40 * 100 + 1e-6);
});

test('yeniden dolum gözlenen artışı ve önceki tükenmeyi aşamaz', () => {
  const book = new BookState(meta);
  book.applySnapshot({ bids: [['99.00', '10']], asks: [['100.00', '50']] });
  const fe = new VenueFeatureEngine({ venue: 'v', book, matchWindowMs: 200 });
  fe.onDepth({ is_snapshot: true, changes: null, received_ts: 0 });
  fe.onTrade({ taker_side: 'buy', price: 100, qty_base: 10, notional_usd: 1000, exchange_ts: 1000, received_ts: 1000 });
  let ch = [];
  book.applyLevels(SIDE_ASK, [['100.00', '40']], ch);
  fe.onDepth({ changes: ch, received_ts: 1001, exchange_ts: 1000, topBefore: null });
  fe.frame(1500); // tükenme kesinleşir
  ch = [];
  book.applyLevels(SIDE_ASK, [['100.00', '70']], ch); // +30 artış, ama tükenme yalnız 10
  fe.onDepth({ changes: ch, received_ts: 2000, exchange_ts: 2000, topBefore: null });
  const f = fe.frame(3000);
  assert.ok(Math.abs(f.windows[5].refillAsk - 1000) < 1e-6);
});

test('CKS OFI: alış kotasyonu yükselirse pozitif, satış miktarı artarsa negatif', () => {
  const prev = { bidPx: 100, bidQty: 5, askPx: 101, askQty: 5 };
  assert.equal(ofiEvent(prev, { bidPx: 100.5, bidQty: 3, askPx: 101, askQty: 5 }), 3);
  assert.equal(ofiEvent(prev, { bidPx: 100, bidQty: 5, askPx: 101, askQty: 8 }), -3);
  assert.equal(ofiEvent(prev, prev), 0);
});

test('çok seviyeli OFI: seviye değişmeden orta fiyat kayması sahte ekleme/iptal üretmez', () => {
  assert.equal(mlofi([], 100, 100, 10), 0);
  // aynı mutlak seviyede alış artışı pozitif, satış artışı negatif katkı
  const v = mlofi([[SIDE_BID, 9990, 0, 2], [SIDE_ASK, 10010, 0, 1]], 100, 100, 10);
  assert.ok(v > 0);
});

test('5/15/30 sn pencere sınırı: (t-w, t] — başlangıç hariç, bitiş dahil; gelecek dışarıda', () => {
  const book = new BookState(meta);
  book.applySnapshot({ bids: [['99.00', '10']], asks: [['100.00', '10']] });
  const fe = new VenueFeatureEngine({ venue: 'v', book });
  const tr = (r, usd) => fe.onTrade({ taker_side: 'buy', price: 100, qty_base: usd / 100, notional_usd: usd, exchange_ts: r, received_ts: r });
  tr(10000, 1);   // tam t-5s: HARİÇ
  tr(10001, 2);   // dahil
  tr(15000, 4);   // tam t: DAHİL
  const f = fe.frame(15000);
  assert.equal(f.windows[5].buyTakerUsd, 6);
  tr(15001, 100); // t'den sonra alınan: önceki çerçeveye giremez
  const g = fe.frame(15000);
  assert.equal(g.windows[5].buyTakerUsd, 6, 'gelecek olay geçmiş çerçeveyi değiştiremez');
  assert.ok(g.known_at_ts <= 15000);
});

test('bağlantısı kopan venue NO DATA olur, sıfır likidite olarak yorumlanmaz', () => {
  const book = new BookState(meta);
  const fe = new VenueFeatureEngine({ venue: 'v', book });
  const f = fe.frame(1000);
  assert.equal(f.data_state, 'NO DATA');
  assert.equal(f.book, undefined);
  assert.equal(f.missing_mask.book, true);
  const lpe = new LPE();
  const out = lpe.update(f, 1000);
  assert.equal(out.lpe, null, 'veri yokken LPE çizgisi boşluk bırakır, 0 yazılmaz');
});
