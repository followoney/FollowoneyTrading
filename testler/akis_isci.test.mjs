// Akış işçisi (engine/ekdefter.js): 11 ek defterin soketleri ana iş parçacığı yerine Web Worker'da. Kaynak metni ayrı bir bağlamda
// çalıştırılır; sahte soketten gelen anlık görüntü ve işlem, ana tarafa Float64Array defter ve işlem paketi olarak ulaşmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

test('akış işçisi: kaynak derlenir; OKX Spot anlık görüntüsü ve BingX işlemi ana tarafa paketlenip gelir', async () => {
  const L = motoruYukle(); const kaynak = L.akisIsciKaynak(); L.durdur();
  const giden = [], soketler = [];
  class SahteSoket { constructor(u) { this.u = u; this.readyState = 1; this.giden = []; soketler.push(this); } send(x) { this.giden.push(x); } close() { this.readyState = 3; } }
  const zam = [], ctx = { WebSocket: SahteSoket, postMessage: (m) => giden.push(m), setInterval: (f, ms) => { const z = setInterval(f, ms); zam.push(z); return z; }, setTimeout, Date, Math, JSON, Map, Float64Array, Response, Blob, DecompressionStream, String };
  vm.createContext(ctx); vm.runInContext(kaynak, ctx);
  ctx.onmessage({ data: { tur: 'base', base: 'BTC', saatFark: 0 } });
  ctx.onmessage({ data: { tur: 'bagla', id: 'okxS' } });
  ctx.onmessage({ data: { tur: 'bagla', id: 'bingx' } });
  const okx = soketler.find((w) => /okx/.test(w.u)), bx = soketler.find((w) => /bingx/.test(w.u));
  assert.ok(okx && bx, 'iki soket açıldı');
  okx.onopen(); assert.match(okx.giden[0], /"channel":"books","instId":"BTC-USDT"/);
  okx.onmessage({ data: JSON.stringify({ arg: { channel: 'books' }, action: 'snapshot', data: [{ bids: [['100', '2'], ['99', '3']], asks: [['101', '1']] }] }) });
  bx.onmessage({ data: JSON.stringify({ dataType: 'BTC-USDT@trade', data: [{ m: false, p: '100.5', q: '0.4', T: 1 }] }) });
  await new Promise((r) => setTimeout(r, 1150));
  const d = giden.find((m) => m.tur === 'defter' && m.id === 'okxS'), i = giden.find((m) => m.tur === 'islem');
  assert.ok(d, 'defter paketi geldi'); assert.ok(d.b instanceof Float64Array);
  assert.deepEqual(Array.from(d.b), [100, 2, 99, 3]); assert.deepEqual(Array.from(d.a), [101, 1]);
  assert.deepEqual(Array.from(i.l[0]), ['BingX', 1, 100.5, 0.4, 1]);
  ctx.onmessage({ data: { tur: 'dur' } });
  assert.ok(soketler.every((w) => w.readyState === 3), 'dur: bütün soketler kapandı');
  zam.forEach(clearInterval); // zamanlayıcılar süreci tutmasın
});
