  /* =========================== BORSALAR: piyasa adları, mum kaynakları, bütün borsaların işlem akışı =========================== */
  // Grafik herhangi bir borsanın herhangi bir piyasası olabilir (aggr'ın bildiği bütün piyasalar). Mum geçmişi o borsanın kendi
  // herkese açık kaynağından; tarayıcıya kapalı borsalarda aynı coinin en derin piyasasından alınır ve "vekil" diye işaretlenir.
  var BORSA_AD = { OKEX: 'OKX', BINANCE_FUTURES: 'Binance', BINANCE: 'Binance Spot', BINANCE_US: 'Binance US', BYBIT: 'Bybit', BITGET: 'Bitget', GATEIO: 'Gate', MEXC: 'MEXC', MEXC_FUTURES: 'MEXC Vadeli', KUCOIN: 'KuCoin', HYPERLIQUID: 'Hyperliquid', COINBASE: 'Coinbase', KRAKEN: 'Kraken', HUOBI: 'HTX', CRYPTOCOM: 'Crypto.com', BITFINEX: 'Bitfinex', BITSTAMP: 'Bitstamp', BITMEX: 'BitMEX', DERIBIT: 'Deribit', PHEMEX: 'Phemex', DYDX: 'dYdX', ASTER: 'Aster', BITUNIX: 'Bitunix', WHITEBIT: 'WhiteBIT', POLONIEX: 'Poloniex', BITMART: 'BitMart', HITBTC: 'HitBTC' };
  var BORSA_SIRA = ['BINANCE_FUTURES', 'OKEX', 'BYBIT', 'MEXC_FUTURES', 'BITGET', 'GATEIO', 'KUCOIN', 'HYPERLIQUID', 'ASTER', 'HUOBI', 'BITUNIX', 'KRAKEN', 'BITMEX', 'DERIBIT', 'CRYPTOCOM', 'PHEMEX', 'DYDX', 'WHITEBIT', 'BITMART', 'BINANCE', 'COINBASE', 'MEXC', 'BITFINEX', 'BITSTAMP', 'POLONIEX', 'HITBTC', 'BINANCE_US'];
  function borsaAdi(x) { return BORSA_AD[x] || x; }
  var COIN_ES = { XBT: 'BTC', XDG: 'DOGE' };
  // 1000PEPE, kPEPE, 1MBABYDOGE: aynı coinin katlı yazılışı. carpan = bir "tane"nin kaç gerçek coin olduğu
  function coinCarpan(x) { var m = /^(1000000|100000|10000|1000|1M|k)(?=[A-Z]{2,})/.exec(x || ''); return !m ? 1 : m[1] === 'k' ? 1000 : m[1] === '1M' ? 1e6 : +m[1]; }
  function coinAdi(x) { var y = coinCarpan(x) > 1 ? x.replace(/^(1000000|100000|10000|1000|1M|k)/, '') : x; return COIN_ES[y] || y; }
  /** "BORSA:parite" → {borsa, pid, base, quote, tur: 'perp'|'spot'|'vade', ad}; tanınmıyorsa null */
  function pazarOku(m) {
    var k = /^([A-Z_]+):(.+)$/.exec(String(m || '')); if (!k) return null;
    var b = k[1], p = k[2], o = { borsa: b, pid: p, pazar: m, base: '', quote: '', tur: 'spot' }, q, u = p.toUpperCase();
    var bitis = function (s) { var r = /^(.+?)(USDT|USDC|FDUSD|USDE|USD1|USD|EUR|GBP|TRY|BRL|JPY|KRW|BTC|ETH)$/.exec(s); if (r) { o.base = r[1]; o.quote = r[2]; } else o.base = s; };
    if (b === 'OKEX') { q = u.split('-'); o.base = q[0]; o.quote = q[1] || ''; o.tur = q[2] === 'SWAP' ? 'perp' : q.length > 2 ? 'vade' : 'spot'; }
    else if (b === 'BINANCE_FUTURES' || b === 'ASTER') { o.tur = 'perp'; if (/_PERP$/.test(u)) { bitis(u.replace(/_PERP$/, '')); } else if (/_\d{6}$/.test(u)) { o.tur = 'vade'; bitis(u.replace(/_\d+$/, '')); } else bitis(u); }
    else if (b === 'BYBIT' || b === 'BITGET' || b === 'GATEIO' || b === 'BITMART') {
      var sp = /-SPOT$/.test(u), g = u.replace(/-SPOT$/, ''); o.tur = sp ? 'spot' : 'perp';
      if (b === 'BITMART') o.tur = g.indexOf('_') >= 0 ? 'spot' : 'perp';
      if (/-\d{2}[A-Z]{3}\d{2}$|_\d{8}$/.test(g)) { o.tur = 'vade'; g = g.replace(/[-_].*$/, ''); }
      if (/PERP$/.test(g) && b === 'BYBIT') { o.base = g.replace(/PERP$/, ''); o.quote = 'USDC'; } else bitis(g.replace('_', ''));
    } else if (b === 'BITMEX') { o.tur = /[FGHJKMNQUVXZ]\d{2}$/.test(u) ? 'vade' : 'perp'; bitis(u.replace(/[FGHJKMNQUVXZ]\d{2}$/, '')); }
    else if (b === 'DERIBIT') { q = u.split('-'); o.tur = q[1] === 'PERPETUAL' ? 'perp' : 'vade'; var d = q[0].split('_'); o.base = d[0]; o.quote = d[1] || 'USD'; }
    else if (b === 'HYPERLIQUID') { o.tur = 'perp'; o.base = u.replace(/^.*:/, ''); o.quote = 'USD'; if (/\/|^@/.test(u)) { o.tur = 'spot'; } }
    else if (b === 'DYDX') { o.tur = 'perp'; q = u.split('-'); o.base = q[0]; o.quote = 'USD'; }
    else if (b === 'KRAKEN') { if (/^P[FI]_/.test(u)) { o.tur = 'perp'; bitis(u.slice(3)); } else if (/^F[FI]_/.test(u)) { o.tur = 'vade'; bitis(u.slice(3).replace(/_\d+$/, '')); } else { q = u.split('/'); o.base = q[0]; o.quote = q[1] || ''; if (!q[1]) bitis(u); } }
    else if (b === 'KUCOIN') { if (u.indexOf('-') > 0) { q = u.split('-'); o.base = q[0]; o.quote = q[1]; } else { o.tur = /M$/.test(u) ? 'perp' : 'vade'; bitis(u.replace(/M$/, '')); } }
    else if (b === 'HUOBI') { if (u.indexOf('-') > 0) { o.tur = /-\d+$/.test(u) ? 'vade' : 'perp'; q = u.split('-'); o.base = q[0]; o.quote = q[1]; } else if (/_(CW|NW|CQ|NQ)$/.test(u)) { o.tur = 'vade'; o.base = u.replace(/_.*/, ''); o.quote = 'USD'; } else bitis(u); }
    else if (b === 'BITFINEX') { if (/^(.+)F0:(.+)F0$/.test(u)) { o.tur = 'perp'; q = /^(.+)F0:(.+)F0$/.exec(u); o.base = q[1]; o.quote = q[2].replace('UST', 'USDT'); } else { q = u.replace(/^T/, function (x) { return /^T[A-Z]{6}/.test(u) && u.length === 7 ? '' : x; }); if (q.indexOf(':') > 0) { o.base = q.split(':')[0]; o.quote = q.split(':')[1]; } else bitis(q.replace(/UST$/, 'USDT')); } }
    else if (b === 'WHITEBIT') { if (/_PERP$/.test(u)) { o.tur = 'perp'; o.base = u.replace(/_PERP$/, ''); o.quote = 'USDT'; } else { q = u.split('_'); o.base = q[0]; o.quote = q[1] || ''; } }
    else if (b === 'MEXC_FUTURES' || (b === 'MEXC' && u.indexOf('_') > 0)) { o.tur = 'perp'; q = u.split('_'); o.base = q[0]; o.quote = q[1] || ''; }
    else if (b === 'CRYPTOCOM') { if (/-PERP$/.test(u)) { o.tur = 'perp'; bitis(u.replace(/-PERP$/, '')); } else if (/-\d/.test(u)) { o.tur = 'vade'; bitis(u.replace(/-.*/, '')); } else { q = u.split('_'); o.base = q[0]; o.quote = q[1] || ''; } }
    else if (b === 'BITUNIX' || b === 'PHEMEX') { o.tur = 'perp'; bitis(u.replace(/^S(?=[A-Z0-9]+USDT$)/, function (x) { return b === 'PHEMEX' && /^S[A-Z0-9]{2,}USDT$/.test(u) && p.charAt(0) === 's' ? '' : x; })); if (b === 'PHEMEX' && p.charAt(0) === 's') o.tur = 'spot'; }
    else if (/[-_\/]/.test(u)) { q = u.split(/[-_\/]/); o.base = q[0]; o.quote = q[1] || ''; }
    else bitis(u);
    o.ham = b === 'HYPERLIQUID' && /^k[A-Z]/.test(p) ? p : o.base; o.carpan = coinCarpan(o.ham); o.base = coinAdi(o.ham);
    o.kod = (o.ham + o.quote).replace(/[^A-Z0-9]/g, ''); // aramada yazılan: BTCUSDT
    o.ad = o.kod + (o.tur === 'perp' ? '.P' : o.tur === 'vade' ? '.V' : '');
    return o.base ? o : null;
  }
  function okxPazar(base) { return 'OKEX:' + base + '-USDT-SWAP'; }
  var IKILI = { OKEX: 1, MEXC: 1, BYBIT: 1, BITGET: 1, GATEIO: 1, KUCOIN: 1, KRAKEN: 1, HUOBI: 1, CRYPTOCOM: 1, BITFINEX: 1, WHITEBIT: 1, BITMART: 1, HYPERLIQUID: 1, PHEMEX: 1 };
  function venueAdi(o) { return borsaAdi(o.borsa) + (o.tur === 'spot' && IKILI[o.borsa] ? ' Spot' : ''); }
  /** motorun kendi soketlerindeki borsada bu coinin adı ve fiyat katsayısı (1000PEPE gibi) */
  function semBorsa(b, yedek) {
    var o = (urunIndeks[SEM.base] || []).filter(function (x) { return x.borsa === b && x.tur === 'perp' && (x.quote === 'USDT' || b === 'HYPERLIQUID' || b === 'DYDX'); })[0];
    return o ? { pid: o.pid, f: (SEM.kat || 1) / o.carpan } : { pid: yedek, f: SEM.kat || 1 };
  }

  /* ---------- mum kaynakları ---------- */
  // bar: [saniye, borsanın dilim kodu]; url(pid, kod, basMs, sonMs, adet) → adres ya da {u, o}; ayr(cevap) → [{t,o,h,l,c,v(USD),tb?(alıcı USD)}]
  var D1 = { 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 7200: '2h', 14400: '4h', 86400: '1d' };
  function barlar(o) { return Object.keys(o).map(function (k) { return [+k, o[k]]; }).sort(function (a, b) { return a[0] - b[0]; }); }
  function bnAyr(j) { if (!Array.isArray(j)) throw new Error('mum'); return j.map(function (x) { return { t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[7], tb: +x[10] }; }); }
  function bnUrl(kok) { return function (p, k, b, s, n) { return kok + '?symbol=' + p.toUpperCase() + '&interval=' + k + '&startTime=' + b + '&endTime=' + (s - 1) + '&limit=' + n; }; }
  var MUMLAR = {
    OKEX: { n: 300, bar: [[1, '1s']].concat(barlar({ 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1H', 7200: '2H', 14400: '4H', 86400: '1Dutc' })),
      url: function (p, k, b, s) { return 'https://www.okx.com/api/v5/market/history-candles?instId=' + p + '&bar=' + k + '&limit=300&after=' + s; },
      kuy: function (p, k) { return 'https://www.okx.com/api/v5/market/candles?instId=' + p + '&bar=' + k + '&limit=300'; },
      ayr: function (j) { if (!j || (j.code && j.code !== '0') || !Array.isArray(j.data)) throw new Error(j && j.code === '50011' ? 'sınır' : 'OKX mum'); return j.data.map(function (x) { return { t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[7] || 0, kap: x[8] === '1' }; }); } },
    BINANCE_FUTURES: { n: 1500, bar: barlar(D1), al: true, url: function (p, k, b, s, n) { return bnUrl(/_perp$/i.test(p) ? 'https://dapi.binance.com/dapi/v1/klines' : 'https://fapi.binance.com/fapi/v1/klines')(p, k, b, s, /_perp$/i.test(p) ? Math.min(n, 1000) : n); }, ayr: bnAyr },
    BINANCE: { n: 1000, bar: [[1, '1s']].concat(barlar(D1)), al: true, url: bnUrl('https://data-api.binance.vision/api/v3/klines'), ayr: bnAyr },
    BYBIT: { n: 1000, bar: barlar({ 60: '1', 180: '3', 300: '5', 900: '15', 1800: '30', 3600: '60', 7200: '120', 14400: '240', 86400: 'D' }),
      url: function (p, k, b, s, n) { var sp = /-SPOT$/.test(p); return 'https://api.bybit.com/v5/market/kline?category=' + (sp ? 'spot' : /USD$/.test(p) ? 'inverse' : 'linear') + '&symbol=' + p.replace(/-SPOT$/, '') + '&interval=' + k + '&start=' + b + '&end=' + (s - 1) + '&limit=' + n; },
      ayr: function (j) { if (!j || !j.result || !j.result.list) throw new Error('Bybit mum'); var t = j.result.category === 'inverse'; return j.result.list.map(function (x) { return { t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: t ? +x[5] : +x[6] }; }); } },
    BITGET: { n: 200, bar: barlar({ 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1H', 14400: '4H', 86400: '1Dutc' }),
      url: function (p, k, b, s, n) { var sp = /-SPOT$/.test(p); return sp ? 'https://api.bitget.com/api/v2/spot/market/history-candles?symbol=' + p.replace(/-SPOT$/, '') + '&granularity=' + k.replace(/m$/, 'min').replace(/H$/, 'h') + '&endTime=' + s + '&limit=200' : 'https://api.bitget.com/api/v2/mix/market/history-candles?symbol=' + p + '&productType=' + (/USD$/.test(p) ? 'coin-futures' : 'usdt-futures') + '&granularity=' + k + '&startTime=' + b + '&endTime=' + s + '&limit=200'; },
      kuy: function (p, k) { var sp = /-SPOT$/.test(p); return sp ? 'https://api.bitget.com/api/v2/spot/market/candles?symbol=' + p.replace(/-SPOT$/, '') + '&granularity=' + k.replace(/m$/, 'min').replace(/H$/, 'h') + '&limit=200' : 'https://api.bitget.com/api/v2/mix/market/candles?symbol=' + p + '&productType=' + (/USD$/.test(p) ? 'coin-futures' : 'usdt-futures') + '&granularity=' + k + '&limit=200'; },
      ayr: function (j) { if (!j || !Array.isArray(j.data)) throw new Error('Bitget mum'); return j.data.map(function (x) { return { t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[6] || 0 }; }); } },
    GATEIO: { n: 900, bar: barlar({ 60: '1m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 14400: '4h', 86400: '1d' }),
      url: function (p, k, b, s) { var f = Math.floor(b / 1000), t = Math.ceil(s / 1000) - 1; return /-SPOT$/.test(p) ? 'https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=' + p.replace(/-SPOT$/, '') + '&interval=' + k + '&from=' + f + '&to=' + t : 'https://api.gateio.ws/api/v4/futures/' + (/_USD$/.test(p) ? 'btc' : 'usdt') + '/candlesticks?contract=' + p + '&interval=' + k + '&from=' + f + '&to=' + t; },
      ayr: function (j) { if (!Array.isArray(j)) throw new Error('Gate mum'); return j.map(function (x) { return Array.isArray(x) ? { t: +x[0], o: +x[5], h: +x[3], l: +x[4], c: +x[2], v: +x[1] } : { t: +x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.sum || 0 }; }); } },
    HYPERLIQUID: { n: 4000, bar: barlar({ 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 7200: '2h', 14400: '4h', 86400: '1d' }),
      url: function (p, k, b, s) { return { u: 'https://api.hyperliquid.xyz/info', o: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'candleSnapshot', req: { coin: p, interval: k, startTime: b, endTime: s - 1 } }) } }; },
      ayr: function (j) { if (!Array.isArray(j)) throw new Error('HL mum'); return j.map(function (x) { return { t: +x.t / 1000, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v * +x.c }; }); } },
    COINBASE: { n: 290, bar: barlar({ 60: '60', 300: '300', 900: '900', 3600: '3600', 86400: '86400' }),
      url: function (p, k, b, s) { return 'https://api.exchange.coinbase.com/products/' + p + '/candles?granularity=' + k + '&start=' + new Date(b).toISOString() + '&end=' + new Date(s - 1000).toISOString(); },
      ayr: function (j) { if (!Array.isArray(j)) throw new Error('Coinbase mum'); return j.map(function (x) { return { t: +x[0], l: +x[1], h: +x[2], o: +x[3], c: +x[4], v: +x[5] * +x[4] }; }); } },
    HUOBI: { n: 1000, bar: barlar({ 60: '1min', 300: '5min', 900: '15min', 1800: '30min', 3600: '60min', 14400: '4hour', 86400: '1day' }), yok: function (p) { return p.indexOf('-') < 0 || /-\d+$/.test(p); },
      url: function (p, k, b, s) { return 'https://api.hbdm.com/linear-swap-ex/market/history/kline?contract_code=' + p + '&period=' + k + '&from=' + Math.floor(b / 1000) + '&to=' + (Math.ceil(s / 1000) - 1); },
      ayr: function (j) { if (!j || !Array.isArray(j.data)) throw new Error('HTX mum'); return j.data.map(function (x) { return { t: +x.id, o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.trade_turnover || 0 }; }); } },
    CRYPTOCOM: { n: 300, bar: barlar({ 60: '1m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 7200: '2h', 14400: '4h', 86400: '1D' }),
      url: function (p, k, b, s) { return 'https://api.crypto.com/exchange/v1/public/get-candlestick?instrument_name=' + p + '&timeframe=' + k + '&count=300&start_ts=' + b + '&end_ts=' + s; },
      ayr: function (j) { if (!j || !j.result || !Array.isArray(j.result.data)) throw new Error('Crypto.com mum'); return j.result.data.map(function (x) { return { t: +x.t / 1000, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v * +x.c }; }); } },
    BITSTAMP: { n: 1000, bar: barlar({ 60: '60', 180: '180', 300: '300', 900: '900', 1800: '1800', 3600: '3600', 7200: '7200', 14400: '14400', 86400: '86400' }),
      url: function (p, k, b, s, n) { return 'https://www.bitstamp.net/api/v2/ohlc/' + p.toLowerCase() + '/?step=' + k + '&limit=' + n + '&start=' + Math.floor(b / 1000) + '&end=' + (Math.ceil(s / 1000) - 1); },
      ayr: function (j) { if (!j || !j.data || !Array.isArray(j.data.ohlc)) throw new Error('Bitstamp mum'); return j.data.ohlc.map(function (x) { return { t: +x.timestamp, o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.volume * +x.close }; }); } },
    DYDX: { n: 1000, bar: barlar({ 60: '1MIN', 300: '5MINS', 900: '15MINS', 1800: '30MINS', 3600: '1HOUR', 14400: '4HOURS', 86400: '1DAY' }),
      url: function (p, k, b, s, n) { return 'https://indexer.dydx.trade/v4/candles/perpetualMarkets/' + p + '?resolution=' + k + '&limit=' + n + '&fromISO=' + new Date(b).toISOString() + '&toISO=' + new Date(s).toISOString(); },
      ayr: function (j) { if (!j || !Array.isArray(j.candles)) throw new Error('dYdX mum'); return j.candles.map(function (x) { return { t: Date.parse(x.startedAt) / 1000, o: +x.open, h: +x.high, l: +x.low, c: +x.close, v: +x.usdVolume || 0 }; }); } }
  };
  /** bu piyasanın mumları doğrudan alınabiliyorsa o piyasa, değilse aynı coinin vekili: [kaynak, pid, vekil mi] */
  var vekilOnbellek = {};
  function mumKaynagi(pazar) {
    if (vekilOnbellek[pazar]) return vekilOnbellek[pazar];
    var o = pazarOku(pazar); if (!o) return null;
    var M = MUMLAR[o.borsa];
    if (M && !(M.yok && M.yok(o.pid)) && o.tur !== 'vade') return (vekilOnbellek[pazar] = { m: M, pid: o.pid, borsa: o.borsa, vekil: false });
    return (vekilOnbellek[pazar] = { m: null, base: o.base, ham: o.ham.toUpperCase().replace(/^K(?=[A-Z])/, function (x) { return o.carpan === 1000 && o.ham.charAt(0) === 'k' ? '1000' : x; }), carpan: o.carpan, vekil: true, borsa: '' });
  }
  /** vekil: sırayla Binance, OKX, Bybit, Gate vadelisi denenir; ilk cevap veren bu coin için hatırlanır */
  function vekilBul(k) {
    if (k.m) return Promise.resolve(k);
    if (k.ara) return k.ara;
    var L = [['BINANCE_FUTURES', k.ham.toLowerCase() + 'usdt'], ['OKEX', k.base + '-USDT-SWAP'], ['BYBIT', k.ham + 'USDT'], ['GATEIO', k.base + '_USDT'], ['BINANCE', k.base.toLowerCase() + 'usdt'], ['COINBASE', k.base + '-USD']], q = 0;
    var dene = function () {
      if (q >= L.length) return Promise.reject(new Error('bu coinin mum geçmişi hiçbir açık kaynakta yok'));
      var x = L[q++], M = MUMLAR[x[0]], s = Math.floor(simdi() / 3600000) * 3600000;
      return mumIste(M, M.url(x[1], (M.bar.filter(function (b) { return b[0] === 3600; })[0] || [])[1], s - 20 * 3600000, s, 20)).then(function (l) { if (!l.length) return dene(); k.m = M; k.pid = x[1]; k.borsa = x[0]; k.f = k.carpan / coinCarpan(x[1].toUpperCase()); return k; }, dene);
    };
    k.ara = dene(); k.ara.catch(function () { k.ara = null; });
    return k.ara;
  }
  /** tek mum isteği: ağ sırasından geçer (öncelik: 0 grafik, 1 gösterge/oynatma, 2 ön yükleme); 429/418 = sınır */
  function mumIste(M, adres, oncelik) {
    var f = asilFetch || fetch, u = adres && adres.u ? adres.u : adres, o = adres && adres.o ? adres.o : undefined;
    return agSira(agHost(u), oncelik, function () { return (o ? f.call(W, u, o) : f.call(W, u)).then(function (r) { if (r && (r.status === 429 || r.status === 418)) throw new Error('sınır'); return r.json(); }); }).then(function (j) { return M.ayr(j); });
  }
  function mumKat(x, f) { return !f || f === 1 ? x : { t: x.t, o: x.o * f, h: x.h * f, l: x.l * f, c: x.c * f, v: x.v, tb: x.tb, kap: x.kap }; }
  function mumBar(M, sn) { var tb = M.bar[0]; M.bar.forEach(function (x) { if (sn % x[0] === 0 && x[0] <= sn) tb = x; }); return tb; }
  /** pazarın [bas, son) aralığındaki "sn" saniyelik mumları; en fazla enbSayfa istek */
  function mumlar(pazar, sn, bas, son, enbSayfa, azamiDeneme, oncelik) {
    var K = mumKaynagi(pazar); if (!K) return Promise.reject(new Error('piyasa tanınmadı'));
    return vekilBul(K).then(function (k) {
      var M = k.m, tb = mumBar(M, sn), sayfa = M.n * tb[0], enb = (enbSayfa || 24) * 300 * tb[0];
      if (son - bas > enb) bas = son - enb;
      bas = zdTaban(sn, bas);
      var isler = [], ham = [], sira = 0;
      for (var u = son; u > bas; u -= sayfa) isler.push(u);
      var bir = function (uc, deneme) {
        return mumIste(M, M.url(k.pid, tb[1], Math.round(Math.max(bas, uc - sayfa)) * 1000, Math.round(uc * 1000), M.n), oncelik).then(function (l) { for (var q = 0; q < l.length; q++) ham.push(mumKat(l[q], k.f)); }, function (e) {
          if (deneme < (azamiDeneme === undefined ? 3 : azamiDeneme)) return new Promise(function (r) { setTimeout(r, 700 * (deneme + 1)); }).then(function () { return bir(uc, deneme + 1); });
          throw e;
        });
      };
      var isci = function () { if (sira >= isler.length) return Promise.resolve(); var uc = isler[sira++]; return bir(uc, 0).then(isci); };
      return Promise.all(isler.length > 24 ? [isci(), isci()] : [isci(), isci(), isci(), isci()]).then(function () { return mumTopla(ham, sn, bas, son); });
    });
  }
  /** kapandığı kesin olan son mumlar (temel dilimde): borsa "kapandı" derse ya da arkasından yeni mum geldiyse */
  function mumKuyruk(pazar, sn) {
    var K = mumKaynagi(pazar); if (!K) return Promise.reject(new Error('piyasa tanınmadı'));
    return vekilBul(K).then(function (k) {
      var M = k.m, tb = mumBar(M, sn), s = (Math.floor(simdi() / 1000 / tb[0]) + 1) * tb[0], n = Math.min(M.n, 300);
      return mumIste(M, M.kuy ? M.kuy(k.pid, tb[1]) : M.url(k.pid, tb[1], (s - n * tb[0]) * 1000, s * 1000, n)).then(function (l) {
        l.sort(function (a, b) { return a.t - b.t; }); if (k.f && k.f !== 1) l = l.map(function (x) { return mumKat(x, k.f); });
        var son = l.length ? l[l.length - 1].t : 0, su = simdi() / 1000;
        return { tb: tb[0], l: l.filter(function (x) { return x.kap !== undefined ? x.kap : x.t < son || su > x.t + tb[0] + 20; }) };
      });
    });
  }

  /* ---------- bütün borsaların işlem akışı (aggr'ın kendi bağlantılarından) ---------- */
  // Grafik panosunun piyasa listesine aynı coinin bütün borsalardaki piyasaları eklenir; mumlar yalnız seçili piyasadan çizilir,
  // öbürlerinin işlemleri ve likidasyonları motora akar (balon, bant, akış, profil, pozisyon takibi). OKX, Binance, Bybit,
  // Hyperliquid, dYdX vadelileri motorun kendi bağlantısından geldiği için buradan ikinci kez sayılmaz.
  var KENDI = { OKEX: 1, BINANCE_FUTURES: 1, BYBIT: 1, HYPERLIQUID: 1, DYDX: 1 };
  var urunler = [], urunT = 0, urunIndeks = {}, urunYuk = null, tumListe = [], tumAnahtar = '', tapSay = {}, tapT = {}, tapToplam = 0, anaFiyat = { p: 0, t: 0 };
  /** aggr'ın indirdiği ürün listeleri (IndexedDB aggr/products) → piyasa dizini */
  function urunGetir(zorla) {
    if (urunYuk) return urunYuk;
    if (!zorla && urunler.length && simdi() - urunT < 120000) return Promise.resolve(urunler);
    if (typeof indexedDB === 'undefined') return Promise.resolve(urunler);
    urunYuk = new Promise(function (tamam) {
      var q; try { q = indexedDB.open('aggr'); } catch (e) { tamam(urunler); return; }
      q.onerror = function () { tamam(urunler); };
      q.onsuccess = function () {
        var db = q.result;
        if (!db.objectStoreNames.contains('products')) { db.close(); tamam(urunler); return; }
        var s = db.transaction('products').objectStore('products').getAll();
        s.onerror = function () { db.close(); tamam(urunler); };
        s.onsuccess = function () {
          var L = [], gor = {};
          s.result.forEach(function (x) {
            var d = x && x.data; if (!d || !x.exchange) return;
            var l = Array.isArray(d) ? d : d.products || (d && typeof d === 'object' ? Object.keys(d) : []);
            l.forEach(function (p) { var m = x.exchange + ':' + p; if (typeof p !== 'string' || gor[m]) return; gor[m] = 1; var o = pazarOku(m); if (o) L.push(o); });
          });
          db.close();
          if (L.length) { urunler = L; urunT = simdi(); urunIndeks = {}; L.forEach(function (o) { (urunIndeks[o.base] || (urunIndeks[o.base] = [])).push(o); }); }
          tamam(urunler);
        };
      };
    }).then(function (l) { urunYuk = null; return l; }, function (e) { urunYuk = null; throw e; });
    return urunYuk;
  }
  /** coinin bütün borsalardaki piyasaları: her borsadan en çok iki vadeli + iki spot (dolar karşılıkları) */
  function tumPazarlar(base) {
    var L = urunIndeks[base] || [], say = {}, oncelik = { USDT: 0, USD: 1, USDC: 2, FDUSD: 3 };
    return L.filter(function (o) { return o.tur !== 'vade' && oncelik[o.quote] !== undefined && !(o.borsa === 'BITUNIX' && o.quote !== 'USDT'); })
      .sort(function (a, b) { return BORSA_SIRA.indexOf(a.borsa) - BORSA_SIRA.indexOf(b.borsa) || oncelik[a.quote] - oncelik[b.quote]; })
      .filter(function (o) { var k = o.borsa + o.tur; say[k] = (say[k] || 0) + 1; return say[k] <= (o.tur === 'perp' || /^(COINBASE|BINANCE|OKEX|KRAKEN|BITSTAMP|BITFINEX)$/.test(o.borsa) ? 2 : 1); })
      .map(function (o) { return o.pazar; });
  }
  /** kapalı duran borsaları aç, ürün listeleri eksikse birer piyasayla istet */
  var borsaAcT = 0;
  function borsalariAc() {
    var st = depo(); if (!st || !st.state.exchanges || simdi() - borsaAcT < 30000) return; borsaAcT = simdi();
    BORSA_SIRA.forEach(function (x) { var E = st.state.exchanges[x]; if (E && E.disabled) { try { st.dispatch('exchanges/toggleExchange', x); } catch (e) { hataYaz('borsa aç', e); } } });
  }
  var ILK_PAZAR = { BINANCE_FUTURES: 'btcusdt', BYBIT: 'BTCUSDT', MEXC_FUTURES: 'BTC_USDT', BITGET: 'BTCUSDT', GATEIO: 'BTC_USDT', KUCOIN: 'XBTUSDTM', HYPERLIQUID: 'BTC', ASTER: 'BTCUSDT', HUOBI: 'BTC-USDT', BITUNIX: 'BTCUSDT', KRAKEN: 'PF_XBTUSD', BITMEX: 'XBTUSDT', DERIBIT: 'BTC-PERPETUAL', CRYPTOCOM: 'BTCUSD-PERP', PHEMEX: 'BTCUSDT', DYDX: 'BTC-USD', WHITEBIT: 'BTC_PERP', BITMART: 'BTCUSDT', BINANCE: 'btcusdt', COINBASE: 'BTC-USD', MEXC: 'BTCUSDT', BITFINEX: 'BTCF0:USTF0', BITSTAMP: 'btcusd', POLONIEX: 'BTC_USDT', HITBTC: 'BTCUSDT', BINANCE_US: 'BTCUSDT', OKEX: 'BTC-USDT-SWAP' };
  // ürün listesi tarayıcıya gelmeyen borsalarda parite adı kurala göre yazılır
  var TAHMIN = { BITMEX: function (b) { return b === 'BTC' ? ['XBTUSD', 'XBTUSDT'] : [b + 'USDT']; }, BITMART: function (b) { return [b + 'USDT']; }, MEXC_FUTURES: function (b) { return [b + '_USDT']; } };
  // Fiyat sapması: aggr'a 60 piyasa yazılınca sekme saniyede binlerce işlem mesajı işliyor, grafik 1–4 sn geride kalıyordu (dogrulama.js ölçümü).
  // Toplam akış için hacmin büyük kısmını taşıyan ilk 16 piyasa yeter (BORSA_SIRA hacim sırası); kalanı gecikme getirir, bilgi getirmez.
  var TUM_AZAMI = 16;
  /** öbür borsaların piyasaları ekranda görünmeyen ikinci bir panoya yazılır: aggr onlara da bağlanır, grafiğin mumlarına dokunulmaz */
  function tumUygula(zorla) {
    var st = depo(); if (!st || !st.state.panes || !st.state.panes.panes.chart) return;
    var P = st.state.panes.panes, ana = SEM.pazar, L = [];
    if (ui.tumBorsa) {
      tumPazarlar(SEM.base).forEach(function (m) { if (m !== ana && L.indexOf(m) < 0 && L.length < TUM_AZAMI) L.push(m); });
      var v2 = {}; urunler.forEach(function (o) { v2[o.borsa] = 1; });
      for (var b in ILK_PAZAR) if (!v2[b] && st.state.exchanges && st.state.exchanges[b]) (TAHMIN[b] ? TAHMIN[b](SEM.base) : [ILK_PAZAR[b]]).forEach(function (p) { var m2 = b + ':' + p; if (L.indexOf(m2) < 0 && m2 !== ana && L.length < TUM_AZAMI) L.push(m2); });
    }
    var an = ana + '|' + L.join('+'), su = P.lie_akis ? P.lie_akis.markets || [] : [];
    if (!zorla && an === tumAnahtar && su.length === L.length) return;
    tumAnahtar = an; tumListe = [ana].concat(L);
    try {
      if (!P.lie_akis) { if (!L.length) return; document.querySelector('#app').__vue__.$set(P, 'lie_akis', { id: 'lie_akis', name: 'Followoney akış', type: 'trades', zoom: 1, markets: [] }); }
      st.dispatch('panes/setMarketsForPane', { id: 'lie_akis', markets: L });
    } catch (e) { hataYaz('piyasa listesi', e); }
  }
  /** aggr grafiğinin işlem kuyruğuna gir: hepsi motora, yalnız seçili piyasa mumlara */
  function tapKur() {
    if (!ch || ch.__lieTap === SURUM || typeof ch.queueTrades !== 'function') return;
    var asil = ch.__lieAsilKuyruk || ch.queueTrades; ch.__lieAsilKuyruk = asil; ch.__lieTap = SURUM;
    var sarmal = function (tr) {
      var ben = W.LIE && W.LIE.tap;
      if (!ben) return asil.call(this, tr);
      var l; try { l = ben(tr); } catch (e) { hataYaz('akış', e); l = tr; }
      if (l.length) return asil.call(this, l);
    };
    ch.queueTrades = sarmal;
  }
  function tapIsle(tr) {
    if (!Array.isArray(tr)) return tr;
    var ana = [], su = simdi();
    for (var i = 0; i < tr.length; i++) {
      var x = tr[i], m = x.exchange + ':' + x.pair;
      if (rp.on && !x.__rp) continue; // oynatmada canlı işlemler grafiğe ve hesaplara girmez
      tapSay[x.exchange] = (tapSay[x.exchange] || 0) + (x.count || 1); tapT[x.exchange] = su; tapToplam++;
      if (m === SEM.pazar) { ana.push(x); if (!x.liquidation && x.price > 0) { anaFiyat.p = +x.price; anaFiyat.t = su; if (x.__rp) { rp.fiyatT = su; rp.fiyat = +x.price; } else rp.canliT = su; kgIz(anaFiyat.p); } }
      var o = tapPazar(m); if (!o || o.base !== SEM.base || semDegisiyor) continue;
      var f = (SEM.kat || 1) / o.carpan, px = x.price * f, q = x.size / f;
      if (x.liquidation) { if (m === okxPazar(SEM.base) || !(px * q < 3e7) || tapSuphe[m]) continue; liks.push({ t: +x.timestamp, side: x.side === 'buy' ? 1 : -1, usd: px * q, px: px, b: borsaAdi(o.borsa), dogum: perf() }); if (liks.length > 400) liks.shift(); continue; }
      if (!tapGuven(m, tapKendi(m, o), px * q, su) || tapKendi(m, o)) continue;
      islemEkle(venueAdi(o), x.side === 'buy' ? 1 : -1, px, q, +x.timestamp);
    }
    return ana;
  }
  // Güven denetimi: bir piyasanın dolar akışı, çekirdek borsaların (OKX, Binance, Bybit, Hyperliquid, dYdX) toplamının iki katını aşıyorsa
  // o borsa büyüklüğü yanlış birimle yolluyordur (canlıda BITUNIX:BTCUSD böyleydi); sayılmaz. Toplamlar 5 dakikada söner.
  var tapUsd = {}, tapCek = { v: 0, t: 0 }, tapSuphe = {};
  function tapSon(o, u, su) { o.v = o.v * Math.exp(-(su - o.t) / 300000) + u; o.t = su; return o.v; }
  function tapGuven(m, cek, u, su) {
    if (!(u > 0) || u > 5e7) return false;
    if (cek) { tapSon(tapCek, u, su); return true; }
    var v = tapSon(tapUsd[m] || (tapUsd[m] = { v: 0, t: su }), u, su), c = tapCek.v * Math.exp(-(su - tapCek.t) / 300000);
    var kotu = c > 0 && v > Math.max(2e5, 2 * c); if (kotu) tapSuphe[m] = su; else if (tapSuphe[m] && su - tapSuphe[m] > 600000) delete tapSuphe[m];
    return !tapSuphe[m];
  }
  var tapOn = {};
  function tapPazar(m) { var o = tapOn[m]; if (o === undefined) { o = pazarOku(m); tapOn[m] = o; } return o; }
  /** motorun kendi soketinden zaten gelen piyasa mı (OKX/Binance/Bybit USDT vadeli, HL, dYdX) */
  function tapKendi(m, o) { return !!KENDI[o.borsa] && o.tur === 'perp' && (o.borsa === 'HYPERLIQUID' || o.borsa === 'DYDX' || o.quote === 'USDT'); }
  /** son 60 sn içinde işlem gelen borsa sayısı */
  function canliBorsa() { var su = simdi(), n = 0; for (var k in tapT) if (su - tapT[k] < 60000) n++; return n; }
  /** saniyede bir: borsaları aç, ürün listesini getir, panoyu kur */
  var borsaTikT = 0;
  function borsaTik() {
    if (!ch) return;
    tapKur();
    if (simdi() - borsaTikT < 4000) return; borsaTikT = simdi();
    if (ui.tumBorsa) borsalariAc();
    if (semDegisiyor) return;
    var eksik = ui.tumBorsa && simdi() - urunT > 15000 && BORSA_SIRA.some(function (b) { return !urunler.some(function (o) { return o.borsa === b; }); });
    urunGetir(eksik && urunDene < 12 && ++urunDene > 0).then(function () { if (!semDegisiyor) tumUygula(); }).catch(function () { /* */ });
  }
  var urunDene = 0;
