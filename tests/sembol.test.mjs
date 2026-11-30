import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

test('sembol değişimi: SOL için kontrat büyüklüğü, fiyat hassasiyeti, kademe birimi ve kaynak adresleri', async () => {
  const istekler = [];
  globalThis.WebSocket = class { constructor(u) { istekler.push('ws ' + u); this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 0); } send(m) { istekler.push('wsmsg ' + m); } close() {} };
  globalThis.fetch = async (url, o) => {
    istekler.push(url + (o && o.body ? ' ' + o.body : ''));
    const json = async () => {
      if (url.includes('/market/ticker?')) return { data: [{ last: url.includes('SOL') ? '200' : '60000', volCcy24h: url.includes('SOL') ? '5000000' : '100000' }] };
      if (url.includes('/public/instruments')) return { data: [{ ctVal: '1' }] };
      if (url.includes('gateio') && url.includes('contracts')) return { quanto_multiplier: '1' };
      if (url.includes('orderBooks')) return { order_books: [{ symbol: 'SOL', market_id: 2 }] };
      throw new Error('yok');
    };
    return { json };
  };
  const L = motoruYukle();
  assert.equal(L.sembol().base, 'BTC');
  L.mum({ t: 1000, ts: 1000, tf: 300, o: 60000, h: 60010, l: 59990, c: 60000, kapali: true, opt: {} }); // motoru başlatır
  L.semDegistir('sol');
  await new Promise((r) => setTimeout(r, 50));
  const S = L.sembol();
  L.durdur();
  assert.equal(S.base, 'SOL');
  assert.equal(S.okx, 'SOL-USDT-SWAP');
  assert.equal(S.ctVal, 1, 'OKX kontrat büyüklüğü borsadan');
  assert.equal(S.gateMul, 1, 'Gate çarpanı borsadan');
  assert.equal(S.lighter, 2, 'Lighter piyasa numarası');
  assert.equal(S.tick, 1000, '200$ için 0,001 hassasiyet');
  assert.equal(S.birim, 0.005, 'kademe birimi');
  assert.ok(S.olcek > 0 && S.olcek <= 1, 'USD eşik ölçeği');
  const hepsi = istekler.join('\n');
  for (const beklenen of ['solusdt@depth', 'symbol=SOLUSDT', 'publicTrade.SOLUSDT', '"coin":"SOL"', 'SOL-USD', 'SOL_USDT', 'instId=SOL-USDT-SWAP']) assert.ok(hepsi.includes(beklenen), beklenen);
  assert.ok(!/btcusdt@|symbol=BTCUSDT|BTC_USDT/.test(hepsi.split('SOL')[1] || ''), 'SOL\'a geçince BTC adresleri kullanılmıyor');
});
