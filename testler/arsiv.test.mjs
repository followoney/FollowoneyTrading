// Arşiv çözücüleri (tarama/veri_patlama_arsiv.mjs): Binance arşiv CSV'si, veri_patlama.mjs'in yazdığı alanlarla aynı sıraya çevrilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { zipAc, mumCoz, fonCoz } from '../tarama/veri_patlama_arsiv.mjs';

test('arşiv mumu: başlık atlanır, alanlar [t(sn), o, h, l, c, hacim USD, işlem, alıcı USD]; mikro saniyeli zaman da okunur', () => {
  const csv = 'open_time,open,high,low,close,volume,close_time,quote_volume,count,taker_buy_volume,taker_buy_quote_volume,ignore\n1796083200000,10,12,9,11,500,1796086799999,5500,42,200,2200,0\n1796086800000000,11,13,10,12,1,1796090399999999,12,3,1,6,0\n';
  assert.deepEqual(mumCoz(csv), [[1796083200, 10, 12, 9, 11, 5500, 42, 2200], [1796086800, 11, 13, 10, 12, 12, 3, 6]]);
});
test('arşiv fonlaması: [t(sn), oran]', () => {
  assert.deepEqual(fonCoz('calc_time,funding_interval_hours,last_funding_rate\n1796054400007,8,0.00003966\n'), [[1796054400, 0.00003966]]);
});
test('tek dosyalı zip açılır (deflate)', () => {
  const ad = Buffer.from('a.csv'), ham = Buffer.from('1,2,3\n'.repeat(50)), sik = deflateRawSync(ham);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(sik.length, 18); lh.writeUInt32LE(ham.length, 22); lh.writeUInt16LE(ad.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(sik.length, 20); cd.writeUInt32LE(ham.length, 24); cd.writeUInt16LE(ad.length, 28); cd.writeUInt32LE(0, 42);
  const on = Buffer.concat([lh, ad, sik]), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(1, 8); eo.writeUInt16LE(1, 10); eo.writeUInt32LE(46 + ad.length, 12); eo.writeUInt32LE(on.length, 16);
  assert.equal(zipAc(Buffer.concat([on, cd, ad, eo])), ham.toString('utf8'));
});
