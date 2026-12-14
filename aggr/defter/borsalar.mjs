// BTC emir defteri ve işlem bağlantıları: aggr.trade'in desteklediği CEX ve DEX'ler. Yalnız herkese açık okuma.
// Her bağlantı fiyatı kendi biriminde, miktarı BTC olarak verir (kontrat çevirisi burada yapılır).
// mod: 'artimli' = anlık görüntü + değişiklik akışı (sıra/sağlama denetimi); 'anlik' = her mesaj ilk N seviyenin tam görüntüsü;
//      'rest' = periyodik REST anlık görüntüsü. Olay ayrıştırma (ekleme/iptal/dolum) her modda yapılır; yenilenme yalnız artımlıda.
import { okxSaglama, crc32 } from './kitap.mjs';

/** Kraken v2 sağlama: ilk 10 satış (artan) + ilk 10 alış (azalan); fiyat (1 hane) ve miktar (8 hane) noktasız, baştaki sıfırlar atılmış */
export function krakenSaglama(kitap) {
  const bic = (x, d) => x.toFixed(d).replace('.', '').replace(/^0+/, '');
  const a = [...kitap.a].sort((x, y) => x[0] - y[0]).slice(0, 10), b = [...kitap.b].sort((x, y) => y[0] - x[0]).slice(0, 10);
  return crc32(a.concat(b).map(([p, q]) => bic(p, 1) + bic(q, 8)).join('')) >>> 0;
}

const sayi = (x) => +x;
const ikili = (l, f = 1) => (l || []).map((x) => [+x[0], +x[1] * f]);

/** Binance tarzı eşitleme (REST anlık görüntü + artımlı akış), resmî kurala göre:
 *  u < L olan olaylar atılır; ilk işlenen olay U ≤ L+k ≤ u sağlamalı (vadeli k = 0, spot k = 1);
 *  sonrakiler zincirlenir: vadelide pu = önceki u, spotta U = önceki u + 1. Kopukluk → yeniden eşitleme. */
function binanceEsitle(restUrl, vadeli) {
  const k = vadeli ? 0 : 1;
  let tampon = [], esit = false, ilk = false, L = null, son = null, yukleniyor = false;
  function uygula(e, ctx) { const t = e.T || e.E; for (const [p, q] of e.b) ctx.seviye('b', +p, +q, t); for (const [p, q] of e.a) ctx.seviye('a', +p, +q, t); ctx.bitti(t); son = e.u; }
  function kopar(ctx, e) { ctx.sayac('bosluk'); esit = false; ilk = false; ctx.sifirla(); tampon = e ? [e] : []; goruntu(ctx); }
  function isle(e, ctx) {
    if (ilk) {
      if (e.u < L + k) return;
      if (!(e.U <= L + k && e.u >= L + k)) { kopar(ctx, null); return; }
      ilk = false; uygula(e, ctx); return;
    }
    if (vadeli ? e.pu !== son : e.U !== son + 1) { kopar(ctx, e); return; }
    uygula(e, ctx);
  }
  async function goruntu(ctx) {
    if (yukleniyor) return; yukleniyor = true;
    try {
      const j = await ctx.rest(restUrl);
      L = j.lastUpdateId; ctx.yukle(ikili(j.bids), ikili(j.asks), Date.now());
      esit = true; ilk = true; son = L;
      const b = tampon; tampon = [];
      for (const e of b) { if (!esit) break; isle(e, ctx); }
    } catch (e) { ctx.hata('anlık görüntü: ' + e.message); setTimeout(() => { yukleniyor = false; goruntu(ctx); }, 4000); return; }
    yukleniyor = false;
  }
  return {
    ac: (ws, ctx) => { tampon = []; esit = false; ilk = false; ctx.sifirla(); },
    mesaj(m, ctx) {
      const e = m.data || m; if (e.e !== 'depthUpdate') return false;
      if (esit) isle(e, ctx);
      else { tampon.push(e); if (tampon.length > 3000) tampon.shift(); goruntu(ctx); }
      return true;
    }
  };
}

/** OKX books kanalı: seqId zinciri + CRC32 sağlama; bozulursa yeniden abone olunur */
function okxDefter(instId, carpan) {
  let son = null;
  const ham = { b: new Map(), a: new Map() };
  const abone = (ws, op) => ws.send(JSON.stringify({ op, args: [{ channel: 'books', instId }] }));
  return {
    mesaj(m, ctx, ws) {
      if (!m.arg || m.arg.channel !== 'books' || m.arg.instId !== instId || !m.data) return false;
      const d = m.data[0], te = +d.ts;
      if (m.action === 'snapshot') {
        ham.b.clear(); ham.a.clear();
        for (const x of d.bids) ham.b.set(x[0], [x[0], x[1], +x[0]]);
        for (const x of d.asks) ham.a.set(x[0], [x[0], x[1], +x[0]]);
        ctx.yukle(d.bids.map((x) => [+x[0], x[1] * carpan]), d.asks.map((x) => [+x[0], x[1] * carpan]), te);
        son = d.seqId;
      } else {
        if (son === null || d.prevSeqId !== son) { ctx.sayac('bosluk'); son = null; ctx.sifirla(); abone(ws, 'unsubscribe'); abone(ws, 'subscribe'); return true; }
        for (const [yan, l] of [['b', d.bids], ['a', d.asks]]) for (const x of l) {
          const H = yan === 'b' ? ham.b : ham.a;
          if (+x[1] > 0) H.set(x[0], [x[0], x[1], +x[0]]); else H.delete(x[0]);
          ctx.seviye(yan, +x[0], x[1] * carpan, te);
        }
        ctx.bitti(te); son = d.seqId;
      }
      if (d.checksum && okxSaglama(ham.b, ham.a) !== d.checksum) { ctx.sayac('saglama'); son = null; ctx.sifirla(); abone(ws, 'unsubscribe'); abone(ws, 'subscribe'); }
      else if (d.checksum) ctx.sayac('saglamaOk');
      return true;
    },
    ac: (ws) => { son = null; abone(ws, 'subscribe'); }
  };
}

export const BORSALAR = [
  /* ------------------------------ Binance ------------------------------ */
  (() => { const s = binanceEsitle('https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT&limit=1000', true); return {
    id: 'binance_f', ad: 'Binance vadeli', aggr: 'BINANCE_FUTURES:btcusdt', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'artimli',
    dogrula: { url: 'https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT&limit=50', ayrist: (j) => ({ b: ikili(j.bids), a: ikili(j.asks) }) },
    soketler: [
      { url: 'wss://fstream.binance.com/public/ws/btcusdt@depth@100ms', ac: s.ac, mesaj: s.mesaj },
      { url: 'wss://fstream.binance.com/market/stream?streams=btcusdt@aggTrade/btcusdt@forceOrder', mesaj(m, ctx) {
        const d = m.data; if (!d) return;
        if (d.e === 'aggTrade') ctx.islem(d.T, +d.p, +d.q, d.m ? -1 : 1);
        else if (d.e === 'forceOrder' && d.o) ctx.islem(d.E, +(d.o.ap || d.o.p), +(d.o.z || d.o.q), d.o.S === 'BUY' ? 1 : -1, true);
      } }
    ] }; })(),
  (() => { const s = binanceEsitle('https://api.binance.com/api/v3/depth?symbol=BTCUSDT&limit=5000', false); return {
    id: 'binance_s', ad: 'Binance spot', aggr: 'BINANCE:btcusdt', tur: 'CEX', urun: 'spot', para: 'USDT', mod: 'artimli',
    dogrula: { url: 'https://api.binance.com/api/v3/depth?symbol=BTCUSDT&limit=50', ayrist: (j) => ({ b: ikili(j.bids), a: ikili(j.asks) }) },
    soketler: [{ url: 'wss://stream.binance.com:9443/stream?streams=btcusdt@depth@100ms/btcusdt@trade', ac: s.ac, mesaj(m, ctx) {
      if (m.data && m.data.e === 'trade') { ctx.islem(m.data.T, +m.data.p, +m.data.q, m.data.m ? -1 : 1); return; }
      s.mesaj(m, ctx);
    } }] }; })(),
  /* ------------------------------ Bybit ------------------------------ */
  ...['linear', 'spot'].map((k) => { let son = null; return {
    id: k === 'linear' ? 'bybit_f' : 'bybit_s', ad: k === 'linear' ? 'Bybit vadeli' : 'Bybit spot', aggr: 'BYBIT:BTCUSDT' + (k === 'spot' ? '-SPOT' : ''), tur: 'CEX', urun: k === 'linear' ? 'vadeli' : 'spot', para: 'USDT', mod: 'artimli', kap: k === 'linear' ? 1000 : 200,
    dogrula: { url: 'https://api.bybit.com/v5/market/orderbook?category=' + k + '&symbol=BTCUSDT&limit=50', ayrist: (j) => ({ b: ikili(j.result.b), a: ikili(j.result.a) }) },
    soketler: [{ url: 'wss://stream.bybit.com/v5/public/' + k, ping: '{"op":"ping"}', aralik: 20000,
      ac: (ws, ctx) => { son = null; ctx.sifirla(); ws.send(JSON.stringify({ op: 'subscribe', args: [(k === 'linear' ? 'orderbook.1000.' : 'orderbook.200.') + 'BTCUSDT', 'publicTrade.BTCUSDT'].concat(k === 'linear' ? ['allLiquidation.BTCUSDT'] : []) })); },
      mesaj(m, ctx) {
        if (!m.topic || !m.data) return;
        if (m.topic.startsWith('orderbook')) {
          const d = m.data, te = +m.cts || +m.ts;
          if (m.type === 'snapshot') { ctx.yukle(ikili(d.b), ikili(d.a), te); son = d.u; return; }
          if (son !== null && d.u !== son + 1) ctx.sayac('bosluk');
          for (const [p, q] of d.b) ctx.seviye('b', +p, +q, te); for (const [p, q] of d.a) ctx.seviye('a', +p, +q, te);
          ctx.bitti(te); son = d.u;
        } else if (m.topic.startsWith('publicTrade')) for (const x of m.data) ctx.islem(+x.T, +x.p, +x.v, x.S === 'Buy' ? 1 : -1);
        else if (m.topic.startsWith('allLiquidation')) for (const x of m.data) ctx.islem(+x.T, +x.p, +x.v, x.S === 'Buy' ? -1 : 1, true);
      } }] }; }),
  /* ------------------------------ OKX ------------------------------ */
  ...[['BTC-USDT-SWAP', 0.01, 'okx_f', 'OKX vadeli', 'vadeli'], ['BTC-USDT', 1, 'okx_s', 'OKX spot', 'spot']].map(([inst, c, id, ad, urun]) => { const d = okxDefter(inst, c); return {
    id, ad, aggr: 'OKEX:' + inst, tur: 'CEX', urun, para: 'USDT', mod: 'artimli', kap: 400, saglama: true,
    dogrula: { url: 'https://www.okx.com/api/v5/market/books?instId=' + inst + '&sz=50', ayrist: (j) => ({ b: ikili(j.data[0].bids, c), a: ikili(j.data[0].asks, c) }) },
    soketler: [{ url: 'wss://ws.okx.com/ws/v5/public', ping: 'ping', aralik: 20000,
      ac: (ws, ctx) => { ctx.sifirla(); d.ac(ws); ws.send(JSON.stringify({ op: 'subscribe', args: [{ channel: 'trades', instId: inst }].concat(urun === 'vadeli' ? [{ channel: 'liquidation-orders', instType: 'SWAP' }] : []) })); },
      mesaj(m, ctx, ws) {
        if (d.mesaj(m, ctx, ws) || !m.arg || !m.data) return;
        if (m.arg.channel === 'trades') for (const x of m.data) ctx.islem(+x.ts, +x.px, x.sz * c, x.side === 'buy' ? 1 : -1);
        else if (m.arg.channel === 'liquidation-orders') for (const x of m.data) if (x.instId === inst) for (const y of x.details || []) ctx.islem(+y.ts, +y.bkPx, y.sz * c, y.side === 'buy' ? 1 : -1, true);
      } }] }; }),
  /* ------------------------------ Coinbase ------------------------------ */
  { id: 'coinbase', ad: 'Coinbase', aggr: 'COINBASE:BTC-USD', tur: 'CEX', urun: 'spot', para: 'USD', mod: 'artimli',
    dogrula: { url: 'https://api.exchange.coinbase.com/products/BTC-USD/book?level=2', ayrist: (j) => ({ b: ikili(j.bids), a: ikili(j.asks) }) },
    soketler: [{ url: 'wss://ws-feed.exchange.coinbase.com',
      ac: (ws, ctx) => { ctx.sifirla(); ws.send('{"type":"subscribe","product_ids":["BTC-USD"],"channels":["level2_batch","matches"]}'); },
      mesaj(m, ctx) {
        if (m.type === 'snapshot') ctx.yukle(ikili(m.bids), ikili(m.asks), Date.now());
        else if (m.type === 'l2update') { const te = Date.parse(m.time); for (const [s, p, q] of m.changes) ctx.seviye(s === 'buy' ? 'b' : 'a', +p, +q, te); ctx.bitti(te); }
        else if (m.type === 'match') ctx.islem(Date.parse(m.time), +m.price, +m.size, m.side === 'sell' ? 1 : -1);
        else if (m.type === 'error') ctx.hata(m.message + ' ' + (m.reason || ''));
      } }] },
  /* ------------------------------ Kraken ------------------------------ */
  { id: 'kraken_s', ad: 'Kraken spot', aggr: 'KRAKEN:XBT/USD', tur: 'CEX', urun: 'spot', para: 'USD', mod: 'artimli', kap: 1000, kirp: 1000,
    dogrula: { url: 'https://api.kraken.com/0/public/Depth?pair=XBTUSD&count=50', ayrist: (j) => { const d = Object.values(j.result)[0]; return { b: ikili(d.bids), a: ikili(d.asks) }; } },
    soketler: [{ url: 'wss://ws.kraken.com/v2', ping: '{"method":"ping"}', aralik: 30000,
      ac: (ws, ctx) => { ctx.sifirla(); ws.send('{"method":"subscribe","params":{"channel":"book","symbol":["BTC/USD"],"depth":1000}}'); ws.send('{"method":"subscribe","params":{"channel":"trade","symbol":["BTC/USD"]}}'); },
      mesaj(m, ctx, ws) {
        if (m.channel === 'book' && m.data) for (const d of m.data) {
          const te = Date.parse(d.timestamp) || Date.now(), f = (l) => l.map((x) => [x.price, x.qty]);
          if (m.type === 'snapshot') ctx.yukle(f(d.bids), f(d.asks), te);
          else { for (const x of d.bids) ctx.seviye('b', x.price, x.qty, te); for (const x of d.asks) ctx.seviye('a', x.price, x.qty, te); ctx.bitti(te); }
          if (d.checksum !== undefined) { if (krakenSaglama(ctx.kitap) === d.checksum) ctx.sayac('saglamaOk'); else { ctx.sayac('saglama'); ctx.sifirla(); ws.send('{"method":"unsubscribe","params":{"channel":"book","symbol":["BTC/USD"],"depth":1000}}'); ws.send('{"method":"subscribe","params":{"channel":"book","symbol":["BTC/USD"],"depth":1000}}'); return; } }
        } else if (m.channel === 'trade' && m.type === 'update') for (const x of m.data) ctx.islem(Date.parse(x.timestamp), x.price, x.qty, x.side === 'buy' ? 1 : -1);
      } }] },
  // Kraken vadeli defter akışı seviye başına ayrı mesaj gönderir (saniyede ~700): işlemciyi boğduğu için defter REST'ten alınır
  { id: 'kraken_f', ad: 'Kraken vadeli', aggr: 'KRAKEN:PF_XBTUSD', tur: 'CEX', urun: 'vadeli', para: 'USD', mod: 'rest',
    rest: { aralik: 2000, url: 'https://futures.kraken.com/derivatives/api/v3/orderbook?symbol=PF_XBTUSD', ayrist: (j) => ({ b: ikili(j.orderBook.bids), a: ikili(j.orderBook.asks) }) },
    soketler: [{ url: 'wss://futures.kraken.com/ws/v1',
      ac: (ws) => ws.send('{"event":"subscribe","feed":"trade","product_ids":["PF_XBTUSD"]}'),
      mesaj(m, ctx) { if (m.feed === 'trade') ctx.islem(m.time, m.price, m.qty, m.side === 'buy' ? 1 : -1, m.type === 'liquidation'); } }] },
  /* ------------------------------ Bitfinex ------------------------------ */
  (() => { const kanal = {}; return { id: 'bitfinex', ad: 'Bitfinex', aggr: 'BITFINEX:BTCUSD', tur: 'CEX', urun: 'spot', para: 'USD', mod: 'artimli', kap: 250,
    soketler: [{ url: 'wss://api-pub.bitfinex.com/ws/2',
      ac: (ws, ctx) => { ctx.sifirla(); ws.send('{"event":"subscribe","channel":"book","symbol":"tBTCUSD","prec":"P0","freq":"F0","len":"250"}'); ws.send('{"event":"subscribe","channel":"trades","symbol":"tBTCUSD"}'); },
      mesaj(m, ctx) {
        if (m.event === 'subscribed') { kanal[m.chanId] = m.channel; return; }
        if (!Array.isArray(m) || m[1] === 'hb') return;
        const k = kanal[m[0]], t = Date.now();
        if (k === 'book') {
          if (Array.isArray(m[1][0])) { const b = [], a = []; for (const [p, c, q] of m[1]) (q > 0 ? b : a).push([p, Math.abs(q)]); ctx.yukle(b, a, t); }
          else { const [p, c, q] = m[1]; ctx.seviye(q > 0 ? 'b' : 'a', p, c > 0 ? Math.abs(q) : 0, t); ctx.bitti(t); }
        } else if (k === 'trades' && m[1] === 'te') { const x = m[2]; ctx.islem(x[1], x[3], Math.abs(x[2]), x[2] > 0 ? 1 : -1); }
      } }] }; })(),
  /* ------------------------------ BitMEX (ters kontrat: dolar → BTC) ------------------------------ */
  (() => { const kim = new Map(); return { id: 'bitmex', ad: 'BitMEX', aggr: 'BITMEX:XBTUSD', tur: 'CEX', urun: 'vadeli', para: 'USD', mod: 'artimli',
    soketler: [{ url: 'wss://ws.bitmex.com/realtime?subscribe=orderBookL2:XBTUSD,trade:XBTUSD,liquidation:XBTUSD', ping: 'ping', aralik: 20000,
      ac: (ws, ctx) => { kim.clear(); ctx.sifirla(); },
      mesaj(m, ctx) {
        if (m.table === 'orderBookL2' && m.data) {
          const t = Date.now();
          if (m.action === 'partial') { kim.clear(); const b = [], a = []; for (const x of m.data) { kim.set(x.id, [x.side, x.price]); (x.side === 'Buy' ? b : a).push([x.price, x.size / x.price]); } ctx.yukle(b, a, t); return; }
          for (const x of m.data) {
            const k = kim.get(x.id), side = x.side || (k && k[0]), p = x.price || (k && k[1]); if (!side || !p) continue;
            if (m.action === 'delete') { kim.delete(x.id); ctx.seviye(side === 'Buy' ? 'b' : 'a', p, 0, t); }
            else { kim.set(x.id, [side, p]); ctx.seviye(side === 'Buy' ? 'b' : 'a', p, (x.size || 0) / p, t); }
          }
          ctx.bitti(t);
        } else if (m.table === 'trade' && m.action === 'insert') for (const x of m.data) ctx.islem(Date.parse(x.timestamp), x.price, x.homeNotional || x.size / x.price, x.side === 'Buy' ? 1 : -1);
      } }] }; })(),
  /* ------------------------------ Deribit (ters kontrat) ------------------------------ */
  (() => { let son = null; return { id: 'deribit', ad: 'Deribit', aggr: 'DERIBIT:BTC-PERPETUAL', tur: 'CEX', urun: 'vadeli', para: 'USD', mod: 'artimli',
    soketler: [{ url: 'wss://www.deribit.com/ws/api/v2', ping: '{"jsonrpc":"2.0","id":9,"method":"public/test"}', aralik: 20000,
      ac: (ws, ctx) => { son = null; ctx.sifirla(); ws.send('{"jsonrpc":"2.0","id":1,"method":"public/subscribe","params":{"channels":["book.BTC-PERPETUAL.100ms","trades.BTC-PERPETUAL.100ms"]}}'); },
      mesaj(m, ctx, ws) {
        const d = m.params && m.params.data; if (!d) return;
        if (m.params.channel.startsWith('book')) {
          const te = d.timestamp;
          if (d.type === 'snapshot') { ctx.yukle(d.bids.map((x) => [x[1], x[2] / x[1]]), d.asks.map((x) => [x[1], x[2] / x[1]]), te); son = d.change_id; return; }
          if (son === null || d.prev_change_id !== son) { ctx.sayac('bosluk'); son = null; ctx.sifirla(); ws.send('{"jsonrpc":"2.0","id":2,"method":"public/unsubscribe","params":{"channels":["book.BTC-PERPETUAL.100ms"]}}'); ws.send('{"jsonrpc":"2.0","id":3,"method":"public/subscribe","params":{"channels":["book.BTC-PERPETUAL.100ms"]}}'); return; }
          for (const x of d.bids) ctx.seviye('b', x[1], x[0] === 'delete' ? 0 : x[2] / x[1], te);
          for (const x of d.asks) ctx.seviye('a', x[1], x[0] === 'delete' ? 0 : x[2] / x[1], te);
          ctx.bitti(te); son = d.change_id;
        } else for (const x of d) ctx.islem(x.timestamp, x.price, x.amount / x.price, x.direction === 'buy' ? 1 : -1, !!x.liquidation);
      } }] }; })(),
  /* ------------------------------ Bitget ------------------------------ */
  (() => { let son = null; return { id: 'bitget_f', ad: 'Bitget vadeli', aggr: 'BITGET:BTCUSDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'artimli',
    dogrula: { url: 'https://api.bitget.com/api/v2/mix/market/merge-depth?symbol=BTCUSDT&productType=usdt-futures&limit=50', ayrist: (j) => ({ b: ikili(j.data.bids), a: ikili(j.data.asks) }) },
    soketler: [{ url: 'wss://ws.bitget.com/v2/ws/public', ping: 'ping', aralik: 25000,
      ac: (ws, ctx) => { ctx.sifirla(); ws.send(JSON.stringify({ op: 'subscribe', args: [{ instType: 'USDT-FUTURES', channel: 'books', instId: 'BTCUSDT' }, { instType: 'USDT-FUTURES', channel: 'trade', instId: 'BTCUSDT' }] })); },
      mesaj(m, ctx, ws) {
        if (!m.arg || !m.data) return;
        if (m.arg.channel === 'books') {
          const d = m.data[0], te = +d.ts;
          if (m.action === 'snapshot') { ctx.yukle(ikili(d.bids), ikili(d.asks), te); son = d.seq; return; }
          if (son === null || (d.pseq && d.pseq !== son)) { ctx.sayac('bosluk'); son = null; ctx.sifirla(); const a = { instType: 'USDT-FUTURES', channel: 'books', instId: 'BTCUSDT' }; ws.send(JSON.stringify({ op: 'unsubscribe', args: [a] })); ws.send(JSON.stringify({ op: 'subscribe', args: [a] })); return; }
          for (const [p, q] of d.bids) ctx.seviye('b', +p, +q, te); for (const [p, q] of d.asks) ctx.seviye('a', +p, +q, te); ctx.bitti(te); son = d.seq;
        } else if (m.arg.channel === 'trade' && m.action !== 'snapshot') for (const x of m.data) ctx.islem(+x.ts, +x.price, +x.size, x.side === 'buy' ? 1 : -1);
      } }] }; })(),
  /* ------------------------------ Gate (REST defter + işlem soketi; kontrat 0,0001 BTC) ------------------------------ */
  { id: 'gate_f', ad: 'Gate vadeli', aggr: 'GATEIO:BTC_USDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'rest', kap: 100,
    rest: { aralik: 2000, url: 'https://api.gateio.ws/api/v4/futures/usdt/order_book?contract=BTC_USDT&limit=100', ayrist: (j) => ({ b: j.bids.map((x) => [+x.p, x.s * 1e-4]), a: j.asks.map((x) => [+x.p, x.s * 1e-4]) }) },
    soketler: [{ url: 'wss://fx-ws.gateio.ws/v4/ws/usdt', ac: (ws) => ws.send(JSON.stringify({ time: Math.floor(Date.now() / 1000), channel: 'futures.trades', event: 'subscribe', payload: ['BTC_USDT'] })),
      ping: () => JSON.stringify({ time: Math.floor(Date.now() / 1000), channel: 'futures.ping' }), aralik: 20000,
      mesaj(m, ctx) { if (m.channel === 'futures.trades' && m.event === 'update') for (const x of m.result) ctx.islem(x.create_time_ms, +x.price, Math.abs(x.size) * 1e-4, x.size > 0 ? 1 : -1); } }] },
  /* ------------------------------ HTX (REST defter + gzip işlem soketi; kontrat 0,001 BTC) ------------------------------ */
  { id: 'htx_f', ad: 'HTX vadeli', aggr: 'HUOBI:BTC-USDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'rest', kap: 150,
    rest: { aralik: 2000, url: 'https://api.hbdm.com/linear-swap-ex/market/depth?contract_code=BTC-USDT&type=step0', ayrist: (j) => ({ b: ikili(j.tick.bids, 1e-3), a: ikili(j.tick.asks, 1e-3) }) },
    soketler: [{ url: 'wss://api.hbdm.com/linear-swap-ws', gz: true, ac: (ws) => ws.send('{"sub":"market.BTC-USDT.trade.detail","id":"t"}'),
      mesaj(m, ctx, ws) { if (m.ping) { ws.send(JSON.stringify({ pong: m.ping })); return; } if (m.tick && m.tick.data) for (const x of m.tick.data) ctx.islem(x.ts, +x.price, +x.quantity || x.amount * 1e-3, x.direction === 'buy' ? 1 : -1); } }] },
  /* ------------------------------ KuCoin (REST; lot 0,001 BTC) ------------------------------ */
  { id: 'kucoin_f', ad: 'KuCoin vadeli', aggr: 'KUCOIN:XBTUSDTM', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'rest', kap: 100,
    rest: { aralik: 2000, url: 'https://api-futures.kucoin.com/api/v1/level2/depth100?symbol=XBTUSDTM', ayrist: (j) => ({ b: ikili(j.data.bids, 1e-3), a: ikili(j.data.asks, 1e-3) }) } },
  /* ------------------------------ MEXC (REST defter + işlem soketi; kontrat 0,0001 BTC) ------------------------------ */
  { id: 'mexc_f', ad: 'MEXC vadeli', aggr: 'MEXC:BTC_USDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'rest', kap: 100,
    rest: { aralik: 2000, url: 'https://contract.mexc.com/api/v1/contract/depth/BTC_USDT?limit=100', ayrist: (j) => ({ b: ikili(j.data.bids, 1e-4), a: ikili(j.data.asks, 1e-4) }) },
    soketler: [{ url: 'wss://contract.mexc.com/edge', ping: '{"method":"ping"}', aralik: 15000, ac: (ws) => ws.send('{"method":"sub.deal","param":{"symbol":"BTC_USDT"}}'),
      mesaj(m, ctx) { if (m.channel === 'push.deal' && m.data) for (const x of [].concat(m.data)) ctx.islem(x.t, +x.p, x.v * 1e-4, x.T === 1 ? 1 : -1); } }] },
  /* ------------------------------ Crypto.com ------------------------------ */
  { id: 'cryptocom', ad: 'Crypto.com', aggr: 'CRYPTOCOM:BTCUSD-PERP', tur: 'CEX', urun: 'vadeli', para: 'USD', mod: 'anlik', kap: 50,
    soketler: [{ url: 'wss://stream.crypto.com/exchange/v1/market',
      ac: (ws) => setTimeout(() => { try { ws.send('{"id":1,"method":"subscribe","params":{"channels":["book.BTCUSD-PERP.50","trade.BTCUSD-PERP"]}}'); } catch { /* */ } }, 1000),
      mesaj(m, ctx, ws) {
        if (m.method === 'public/heartbeat') { ws.send(JSON.stringify({ id: m.id, method: 'public/respond-heartbeat' })); return; }
        const r = m.result; if (!r || !r.data) return;
        if (r.channel === 'book' || (r.subscription || '').startsWith('book')) { const d = r.data[0]; if (d && d.bids) ctx.anlik(ikili(d.bids), ikili(d.asks), d.t); }
        else if (r.channel === 'trade') for (const x of r.data) ctx.islem(+x.t, +x.p, +x.q, x.s === 'BUY' ? 1 : -1);
      } }] },
  /* ------------------------------ Bitstamp ------------------------------ */
  { id: 'bitstamp', ad: 'Bitstamp', aggr: 'BITSTAMP:btcusd', tur: 'CEX', urun: 'spot', para: 'USD', mod: 'anlik', kap: 100,
    soketler: [{ url: 'wss://ws.bitstamp.net', ac: (ws) => { ws.send('{"event":"bts:subscribe","data":{"channel":"order_book_btcusd"}}'); ws.send('{"event":"bts:subscribe","data":{"channel":"live_trades_btcusd"}}'); },
      mesaj(m, ctx) {
        if (m.event === 'data' && m.channel === 'order_book_btcusd') ctx.anlik(ikili(m.data.bids), ikili(m.data.asks), +m.data.microtimestamp / 1000);
        else if (m.event === 'trade') ctx.islem(+m.data.microtimestamp / 1000, +m.data.price, +m.data.amount, m.data.type === 0 ? 1 : -1);
      } }] },
  /* ------------------------------ BingX (gzip) ------------------------------ */
  { id: 'bingx_f', ad: 'BingX vadeli', aggr: 'BINGX:BTC-USDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'anlik', kap: 100,
    soketler: [{ url: 'wss://open-api-swap.bingx.com/swap-market', gz: true,
      ac: (ws) => { ws.send('{"id":"d","reqType":"sub","dataType":"BTC-USDT@depth100@500ms"}'); ws.send('{"id":"t","reqType":"sub","dataType":"BTC-USDT@trade"}'); },
      mesaj(m, ctx, ws) {
        if (m === 'Ping') { ws.send('Pong'); return; }
        if (!m.dataType || !m.data) return;
        if (m.dataType.includes('@depth')) ctx.anlik(ikili(m.data.bids), ikili(m.data.asks), Date.now());
        else if (m.dataType.includes('@trade')) for (const x of m.data) ctx.islem(+x.T, +x.p, +x.q, x.m ? -1 : 1);
      } }] },
  /* ------------------------------ WhiteBIT, Bitunix ------------------------------ */
  { id: 'whitebit_f', ad: 'WhiteBIT vadeli', aggr: 'WHITEBIT:BTC_PERP', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'artimli', kap: 100,
    soketler: [{ url: 'wss://api.whitebit.com/ws', ping: '{"id":0,"method":"ping","params":[]}', aralik: 20000,
      ac: (ws, ctx) => { ctx.sifirla(); ws.send('{"id":1,"method":"depth_subscribe","params":["BTC_PERP",100,"0",true]}'); ws.send('{"id":2,"method":"trades_subscribe","params":["BTC_PERP"]}'); },
      mesaj(m, ctx) {
        if (m.method === 'depth_update') { const [tam, d] = m.params, t = Date.now(); if (tam) ctx.yukle(ikili(d.bids), ikili(d.asks), t); else { for (const [p, q] of d.bids || []) ctx.seviye('b', +p, +q, t); for (const [p, q] of d.asks || []) ctx.seviye('a', +p, +q, t); ctx.bitti(t); } }
        else if (m.method === 'trades_update') for (const x of m.params[1]) ctx.islem(x.time * 1000, +x.price, +x.amount, x.type === 'buy' ? 1 : -1);
      } }] },
  { id: 'bitunix_f', ad: 'Bitunix vadeli', aggr: 'BITUNIX:BTCUSDT', tur: 'CEX', urun: 'vadeli', para: 'USDT', mod: 'anlik', kap: 15,
    soketler: [{ url: 'wss://fapi.bitunix.com/public/', ping: () => '{"op":"ping","ping":' + Math.floor(Date.now() / 1000) + '}', aralik: 20000,
      ac: (ws) => ws.send('{"op":"subscribe","args":[{"symbol":"BTCUSDT","ch":"depth_book15"}]}'),
      mesaj(m, ctx) { if (m.data && m.data.b) ctx.anlik(ikili(m.data.b), ikili(m.data.a), +m.ts || Date.now()); } }] },
  /* ------------------------------ DEX ------------------------------ */
  { id: 'hyperliquid', ad: 'Hyperliquid', aggr: 'HYPERLIQUID:BTC', tur: 'DEX', urun: 'vadeli', para: 'USDC', mod: 'anlik', kap: 20, tazeMs: 15000,
    soketler: [{ url: 'wss://api.hyperliquid.xyz/ws', ping: '{"method":"ping"}', aralik: 50000,
      ac: (ws) => { ws.send('{"method":"subscribe","subscription":{"type":"l2Book","coin":"BTC"}}'); ws.send('{"method":"subscribe","subscription":{"type":"trades","coin":"BTC"}}'); },
      mesaj(m, ctx) {
        if (m.channel === 'l2Book' && m.data) ctx.anlik(m.data.levels[0].map((x) => [+x.px, +x.sz]), m.data.levels[1].map((x) => [+x.px, +x.sz]), m.data.time);
        else if (m.channel === 'trades' && m.data) for (const x of m.data) ctx.islem(x.time, +x.px, +x.sz, x.side === 'B' ? 1 : -1);
      } }] },
  { id: 'dydx', ad: 'dYdX', aggr: 'DYDX:BTC-USD', tur: 'DEX', urun: 'vadeli', para: 'USD', mod: 'artimli',
    dogrula: { url: 'https://indexer.dydx.trade/v4/orderbooks/perpetualMarket/BTC-USD', ayrist: (j) => ({ b: j.bids.map((x) => [+x.price, +x.size]), a: j.asks.map((x) => [+x.price, +x.size]) }) },
    soketler: [{ url: 'wss://indexer.dydx.trade/v4/ws',
      // dYdX akışında sıra numarası yok: derin seviyelerdeki kaymayı sınırlamak için defter dakikada bir yeniden alınır
      ac: (ws, ctx) => { ctx.sifirla(); ws.send('{"type":"subscribe","channel":"v4_orderbook","id":"BTC-USD"}'); ws.send('{"type":"subscribe","channel":"v4_trades","id":"BTC-USD"}');
        const z = setInterval(() => { if (ws.readyState !== 1) { clearInterval(z); return; } ws.send('{"type":"unsubscribe","channel":"v4_orderbook","id":"BTC-USD"}'); ws.send('{"type":"subscribe","channel":"v4_orderbook","id":"BTC-USD"}'); }, 60000); },
      mesaj(m, ctx) {
        const c = m.contents; if (!c) return; const t = Date.now();
        if (m.channel === 'v4_orderbook') {
          const f = (l) => (l || []).map((x) => Array.isArray(x) ? [+x[0], +x[1]] : [+x.price, +x.size]);
          if (m.type === 'subscribed') ctx.yukle(f(c.bids), f(c.asks), t);
          else if (m.type === 'channel_data') { for (const [p, q] of f(c.bids)) ctx.seviye('b', p, q, t); for (const [p, q] of f(c.asks)) ctx.seviye('a', p, q, t); ctx.bitti(t); }
        } else if (m.channel === 'v4_trades' && m.type === 'channel_data') for (const x of c.trades || []) ctx.islem(Date.parse(x.createdAt), +x.price, +x.size, x.side === 'BUY' ? 1 : -1, x.type === 'LIQUIDATED');
      } }] },
  { id: 'aster', ad: 'Aster', aggr: 'ASTER:BTCUSDT', tur: 'DEX', urun: 'vadeli', para: 'USDT', mod: 'anlik', kap: 20,
    soketler: [{ url: 'wss://fstream.asterdex.com/stream?streams=btcusdt@depth20@100ms/btcusdt@aggTrade',
      mesaj(m, ctx) { const d = m.data; if (!d) return; if (d.e === 'depthUpdate' && d.b) ctx.anlik(ikili(d.b), ikili(d.a), d.T || d.E); else if (d.e === 'aggTrade') ctx.islem(d.T, +d.p, +d.q, d.m ? -1 : 1); } }] },
  { id: 'paradex', ad: 'Paradex', aggr: 'PARADEX:BTC-USD-PERP', tur: 'DEX', urun: 'vadeli', para: 'USD', mod: 'rest', kap: 100,
    rest: { aralik: 2500, url: 'https://api.prod.paradex.trade/v1/orderbook/BTC-USD-PERP?depth=100', ayrist: (j) => ({ b: ikili(j.bids), a: ikili(j.asks) }) } },
  { id: 'lighter', ad: 'Lighter', aggr: 'LIGHTER:BTC', tur: 'DEX', urun: 'vadeli', para: 'USD', mod: 'rest', kap: 250,
    rest: { aralik: 3000, url: 'https://mainnet.zklighter.elliot.ai/api/v1/orderBookOrders?market_id=1&limit=250', ayrist: (j) => {
      const top = (l) => { const m = new Map(); for (const x of l) m.set(+x.price, (m.get(+x.price) || 0) + +x.remaining_base_amount); return [...m]; };
      return { b: top(j.bids), a: top(j.asks) };
    } } }
];

/** aggr.trade'in BTC için desteklediği ama henüz bağlanmayan piyasalar (kapsam raporu için) */
export const BAGLANMAYAN = [
  { aggr: 'BINANCE_US:btcusd', neden: 'hacmi çok düşük; ileride eklenebilir' },
  { aggr: 'PHEMEX:BTCUSDT', neden: 'henüz yazılmadı' },
  { aggr: 'POLONIEX:BTC_USDT', neden: 'henüz yazılmadı' },
  { aggr: 'BITMART:BTCUSDT', neden: 'henüz yazılmadı' },
  { aggr: 'KUCOIN işlemleri', neden: 'soket için oturum belirteci (bullet) gerekir; defter REST ile alınıyor' }
];
