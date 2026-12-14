  /* =========================== EK DEFTERLER: bekleyen emirler, 11 kaynak daha (yalnız WebSocket / toplu anlık görüntü) =========================== */
  // Her kaynağın ham kademeleri kendi haritasında durur; saniyede bir ana deftere yazılır. Dolar ve spot piyasalarda fiyat, grafikteki
  // vadeliye göre ölçeklenir (USD/USDT farkı ve baz duvarların yerini kaydırmasın). Kontrat büyüklüğü bilinmeyen borsa eklenmez.
  // kur(b): {u, ac(ws), al(m, ham, ws), gz}; ham = {b: Map(fiyat→adet), a: Map}
  var EK = {
    okxS: { ad: 'OKX Spot', kisa: 'Os', kur: function (b) { return { u: 'wss://ws.okx.com/ws/v5/public', ac: function (w) { w.send('{"op":"subscribe","args":[{"channel":"books","instId":"' + b + '-USDT"}]}'); }, al: function (m, h) { if (!m.data || !m.arg) return; if (m.action === 'snapshot') ekTemiz(h); ekYaz(h, m.data[0].bids, m.data[0].asks); }, ping: 'ping' }; } },
    bySpot: { ad: 'Bybit Spot', kisa: 'Ys', kur: function (b) { return { u: 'wss://stream.bybit.com/v5/public/spot', ac: function (w) { w.send('{"op":"subscribe","args":["orderbook.200.' + b + 'USDT"]}'); }, al: function (m, h) { if (!m.data || !m.topic) return; if (m.type === 'snapshot') ekTemiz(h); ekYaz(h, m.data.b, m.data.a); }, ping: '{"op":"ping"}' }; } },
    bnSpot: { ad: 'Binance Spot', kisa: 'Bs', rest: function (b) { return ['https://data-api.binance.vision/api/v3/depth?symbol=' + b + 'USDT&limit=1000', 5000, function (j, h) { if (!j.bids) throw new Error('biçim'); ekTemiz(h); ekYaz(h, j.bids, j.asks); }]; } },
    bingx: { ad: 'BingX', kisa: 'X', kur: function (b) { return { u: 'wss://open-api-swap.bingx.com/swap-market', gz: true, ac: function (w) { w.send('{"id":"d","reqType":"sub","dataType":"' + b + '-USDT@depth100@500ms"}'); w.send('{"id":"t","reqType":"sub","dataType":"' + b + '-USDT@trade"}'); }, al: function (m, h, w) { if (m === 'Ping') { w.send('Pong'); return; } if (!m.dataType || !m.data) return; if (/@depth/.test(m.dataType)) { ekTemiz(h); ekYaz(h, m.data.bids, m.data.asks); } else if (/@trade/.test(m.dataType)) m.data.forEach(function (x) { islemEkle('BingX', x.m ? -1 : 1, +x.p, +x.q, +x.T || simdi()); }); } }; } },
    aster: { ad: 'Aster', kisa: 'A', dex: true, kur: function (b) { return { u: 'wss://fstream.asterdex.com/ws/' + b.toLowerCase() + 'usdt@depth20@500ms', al: function (m, h) { if (!m.b || !m.a) return; ekTemiz(h); ekYaz(h, m.b, m.a); } }; } },
    krakenF: { ad: 'Kraken', kisa: 'K', kur: function (b) { var p = 'PF_' + (b === 'BTC' ? 'XBT' : b) + 'USD'; return { u: 'wss://futures.kraken.com/ws/v1', ac: function (w) { w.send('{"event":"subscribe","feed":"book","product_ids":["' + p + '"]}'); }, al: function (m, h) { if (m.feed === 'book_snapshot') { ekTemiz(h); ekYaz(h, m.bids.map(function (x) { return [x.price, x.qty]; }), m.asks.map(function (x) { return [x.price, x.qty]; })); } else if (m.feed === 'book' && m.price) ekYaz(h, m.side === 'buy' ? [[m.price, m.qty]] : [], m.side === 'sell' ? [[m.price, m.qty]] : []); } }; } },
    cryptocom: { ad: 'Crypto.com', kisa: 'C', kur: function (b) { return { u: 'wss://stream.crypto.com/exchange/v1/market', ac: function (w) { setTimeout(function () { try { w.send('{"id":1,"method":"subscribe","params":{"channels":["book.' + b + 'USD-PERP.50"]}}'); } catch (e) { /* */ } }, 1000); }, al: function (m, h, w) { if (m.method === 'public/heartbeat') { w.send('{"id":' + m.id + ',"method":"public/respond-heartbeat"}'); return; } var d = m.result && m.result.data && m.result.data[0]; if (d && d.bids) { ekTemiz(h); ekYaz(h, d.bids, d.asks); } } }; } },
    deribit: { ad: 'Deribit', kisa: 'R', kur: function (b) { var ters = b === 'BTC' || b === 'ETH', p = ters ? b + '-PERPETUAL' : b + '_USDC-PERPETUAL'; return { u: 'wss://www.deribit.com/ws/api/v2', ac: function (w) { w.send('{"jsonrpc":"2.0","id":1,"method":"public/subscribe","params":{"channels":["book.' + p + '.none.20.100ms"]}}'); }, al: function (m, h) { var d = m.params && m.params.data; if (!d || !d.bids) return; ekTemiz(h); var f = function (x) { return [x[0], ters ? x[1] / x[0] : x[1]]; }; ekYaz(h, d.bids.map(f), d.asks.map(f)); }, ping: '{"jsonrpc":"2.0","id":9,"method":"public/test"}' }; } },
    bitfinex: { ad: 'Bitfinex', kisa: 'F', kur: function (b) { var k = 0; return { u: 'wss://api-pub.bitfinex.com/ws/2', ac: function (w) { w.send('{"event":"subscribe","channel":"book","symbol":"t' + b + 'F0:USTF0","prec":"P1","freq":"F1","len":"100"}'); }, al: function (m, h) { if (m.event === 'subscribed') { k = m.chanId; return; } if (!Array.isArray(m) || m[0] !== k || m[1] === 'hb') return; var s = Array.isArray(m[1][0]); if (s) ekTemiz(h); (s ? m[1] : [m[1]]).forEach(function (x) { var y = x[2] > 0 ? h.b : h.a; if (x[1] > 0) y.set(x[0], Math.abs(x[2])); else y.delete(x[0]); }); h.t = simdi(); } }; } },
    bitunix: { ad: 'Bitunix', kisa: 'U', kur: function (b) { return { u: 'wss://fapi.bitunix.com/public/', ac: function (w) { w.send('{"op":"subscribe","args":[{"symbol":"' + b + 'USDT","ch":"depth_book15"}]}'); }, al: function (m, h) { if (!m.data || !m.data.b) return; ekTemiz(h); ekYaz(h, m.data.b, m.data.a); }, ping: function () { return '{"op":"ping","ping":' + Math.floor(simdi() / 1000) + '}'; } }; } },
    bitmex: { ad: 'BitMEX', kisa: 'M', kur: function (b) { var btc = b === 'BTC', p = btc ? ['XBTUSD', 'XBTUSDT'] : [b + 'USDT']; return { u: 'wss://ws.bitmex.com/realtime?subscribe=' + p.map(function (x) { return 'trade:' + x; }).join(',') + (btc ? ',orderBook10:XBTUSD' : ''), al: function (m, h) { if (m.table === 'trade' && m.action === 'insert') { if (tapT.BITMEX && simdi() - tapT.BITMEX < 60000) return; m.data.forEach(function (x) { if (x.homeNotional > 0) islemEkle('BitMEX', x.side === 'Buy' ? 1 : -1, +x.price, +x.homeNotional, Date.parse(x.timestamp)); }); } else if (m.table === 'orderBook10' && m.data && m.data[0]) { ekTemiz(h); var y = function (x) { return [x[0], x[1] / x[0]]; }; ekYaz(h, m.data[0].bids.map(y), m.data[0].asks.map(y)); } }, ping: 'ping' }; } },
    whitebit: { ad: 'WhiteBIT', kisa: 'W', kur: function (b) { return { u: 'wss://api.whitebit.com/ws', ac: function (w) { w.send('{"id":1,"method":"depth_subscribe","params":["' + b + '_PERP",100,"0",true]}'); }, al: function (m, h) { if (m.method !== 'depth_update') return; if (m.params[0]) ekTemiz(h); ekYaz(h, m.params[1].bids || [], m.params[1].asks || []); }, ping: '{"id":0,"method":"ping","params":[]}' }; } }
  };
  function ekTemiz(h) { h.b.clear(); h.a.clear(); }
  function ekYaz(h, b, a) { [[h.b, b], [h.a, a]].forEach(function (z) { (z[1] || []).forEach(function (x) { var p = +x[0], q = +x[1]; if (!(p > 0)) return; if (q > 0) z[0].set(p, q); else z[0].delete(p); }); }); h.t = simdi(); }
  for (var ekId in EK) { feeds[ekId] = { ad: EK[ekId].ad, kisa: EK[ekId].kisa, book: new Book(), dex: !!EK[ekId].dex, ek: true, ham: { b: new Map(), a: new Map(), t: 0 } }; FEED_SIRA.push(ekId); }
  /* ---------- AKIŞ İŞÇİSİ: 11 kaynağın soketleri, JSON çözme ve gzip açma ana iş parçacığından çıkar ----------
   * Ölçüm (6 Ara 2026): bu soketler saniyede ~550 mesaj getiriyordu; hepsi ana iş parçacığında çözülünce grafik 1–4 sn geride kalıyordu.
   * İşçi (Web Worker) her kaynağın ham kademelerini kendi tutar; ana iş parçacığına saniyede bir, kaynak başına iki Float64Array
   * [fiyat, adet, fiyat, adet …] devreder (kopyasız aktarım) ve işlemleri 100 ms'lik paketlerle yollar. Ana taraf yalnız ekKur() yapar.
   * Worker olmayan ortamda (Node testleri) eski yol, aynı kod (EK.kur) ana iş parçacığında çalışır. */
  var ekIsci = null;
  function ekIsciKaynak() {
    var kurlar = []; for (var id in EK) if (!EK[id].rest) kurlar.push(JSON.stringify(id) + ':' + EK[id].kur.toString());
    return [
      'var saatFark = 0, base = "", socks = {}, sonT = {}, ham = {}, dene = {}, tr = [], tapT = {}; // tapT: aggr\'ın kendi akışı ana tarafta denetlenir',
      'function simdi() { return Date.now() + saatFark; }',
      'function hataYaz(a, e) { postMessage({ tur: "hata", ad: a, m: String(e && e.message || e) }); }',
      'function islemEkle(v, s, p, q, t) { tr.push([v, s, p, q, t]); }',
      'function ekTemiz(h) { h.b.clear(); h.a.clear(); }',
      ekYaz.toString(),
      'var KUR = {' + kurlar.join(',') + '};',
      'function kapat(id) { var w = socks[id]; delete socks[id]; try { if (w) w.close(); } catch (e) {} if (ham[id]) { ekTemiz(ham[id]); ham[id].t = 0; } }',
      'function bagla(id) {',
      '  if (!KUR[id] || socks[id] || !base) return; var b = base, K = KUR[id](b), ws, h = ham[id] || (ham[id] = { b: new Map(), a: new Map(), t: 0 });',
      '  try { ws = new WebSocket(K.u); } catch (e) { return; }',
      '  if (K.gz) ws.binaryType = "arraybuffer"; socks[id] = ws; sonT[id] = simdi(); dene[id] = (dene[id] || 0) + 1; ws.K = K;',
      '  ws.onopen = function () { if (K.ac && socks[id] === ws) { try { K.ac(ws); } catch (e) {} } };',
      '  var isle = function (s) { var m; if (s === "pong") return; if (s === "Ping") m = s; else { try { m = JSON.parse(s); } catch (x) { return; } } try { K.al(m, h, ws); } catch (e) { hataYaz("defter " + id, e); } };',
      '  ws.onmessage = function (ev) { if (socks[id] !== ws) return; sonT[id] = simdi(); if (!K.gz || typeof ev.data === "string") { isle(ev.data); return; }',
      '    new Response(new Blob([ev.data]).stream().pipeThrough(new DecompressionStream("gzip"))).text().then(function (s) { if (socks[id] === ws) isle(s); }).catch(function () {}); };',
      '  ws.onclose = function () { if (socks[id] !== ws) return; delete socks[id]; ekTemiz(h); h.t = 0; if (b === base) setTimeout(function () { if (b === base && !socks[id]) bagla(id); }, Math.min(60000, 4000 * Math.pow(1.6, Math.min(6, dene[id])))); };',
      '}',
      'function dizi(m) { var a = new Float64Array(m.size * 2), i = 0; m.forEach(function (q, p) { a[i++] = p; a[i++] = q; }); return a; }',
      'setInterval(function () { for (var id in ham) { var h = ham[id]; if (!h.t || h.gT === h.t) continue; h.gT = h.t; var B = dizi(h.b), A = dizi(h.a); postMessage({ tur: "defter", id: id, t: h.t, b: B, a: A }, [B.buffer, A.buffer]); } }, 1000);',
      'setInterval(function () { if (tr.length) { postMessage({ tur: "islem", l: tr }); tr = []; } }, 100);',
      'setInterval(function () { for (var id in socks) { var w = socks[id], p = w.K && w.K.ping; if (w.readyState === 1 && p) { try { w.send(typeof p === "function" ? p() : p); } catch (e) {} } if (w.readyState === 1 && simdi() - sonT[id] > 60000) { try { w.close(); } catch (e) {} } } }, 15000);',
      'onmessage = function (e) { var m = e.data; if (m.saatFark !== undefined) saatFark = m.saatFark;',
      '  if (m.tur === "base") { for (var id in socks) kapat(id); base = m.base; dene = {}; }',
      '  else if (m.tur === "bagla") bagla(m.id); else if (m.tur === "kapat") kapat(m.id); else if (m.tur === "dur") { base = ""; for (var id2 in socks) kapat(id2); } };'
    ].join('\n');
  }
  function ekIsciKur() {
    if (ekIsci !== null) return ekIsci;
    ekIsci = false;
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return false;
    try {
      ekIsci = new Worker(URL.createObjectURL(new Blob([ekIsciKaynak()], { type: 'text/javascript' })));
      ekIsci.onmessage = function (e) {
        var m = e.data;
        if (m.tur === 'defter') { var f = feeds[m.id]; if (!f) return; var h = f.ham; h.b.clear(); h.a.clear(); for (var i = 0; i < m.b.length; i += 2) h.b.set(m.b[i], m.b[i + 1]); for (var k = 0; k < m.a.length; k += 2) h.a.set(m.a[k], m.a[k + 1]); h.t = m.t; sockT['ek_' + m.id] = simdi(); }
        else if (m.tur === 'islem') { for (var j = 0; j < m.l.length; j++) { var x = m.l[j]; if (x[0] === 'BitMEX' && tapT.BITMEX && simdi() - tapT.BITMEX < 60000) continue; islemEkle(x[0], x[1], x[2], x[3], x[4]); } } // aggr BitMEX'i zaten getiriyorsa çift sayılmaz
        else if (m.tur === 'hata') hataYaz(m.ad, m.m);
      };
      ekIsci.onerror = function () { try { ekIsci.terminate(); } catch (e) { /* */ } ekIsci = false; };
    } catch (e) { ekIsci = false; }
    return ekIsci;
  }
  function ekKapat(id) {
    if (ekIsci) { ekIsci.postMessage({ tur: 'kapat', id: id }); ekTemiz(feeds[id].ham); return; }
    var w = socks['ek_' + id]; delete socks['ek_' + id]; try { if (w) w.close(); } catch (e) { /* */ } ekTemiz(feeds[id].ham);
  }
  function ekBagla(id) {
    var f = feeds[id], E = EK[id], b = SEM.base, K, ws;
    if (typeof dg !== 'undefined' && dg && dg.ekDurdu) return; // yük koruyucu: akış gecikirken ek defterler bekler (engine/dogrulama.js)
    if (E.rest || !feedsOn || (SEM.kat || 1) !== 1) return; // katlı (1000PEPE) yazılışlarda ek defter kapalı
    if (ekIsciKur()) { ekIsci.postMessage({ tur: 'bagla', id: id, saatFark: typeof saatFark === 'number' ? saatFark : 0 }); return; }
    K = E.kur(b);
    try { ws = new WebSocket(K.u); } catch (e) { return; }
    if (K.gz) ws.binaryType = 'arraybuffer';
    sockBasla('ek_' + id, ws, function () { ekBagla(id); }); f.ping = K.ping; f.dene = (f.dene || 0) + 1;
    ws.onopen = function () { if (K.ac && socks['ek_' + id] === ws) { try { K.ac(ws); } catch (e) { /* */ } } };
    var isle = function (s) { var m; if (s === 'pong') return; if (s === 'Ping') m = s; else { try { m = JSON.parse(s); } catch (x) { return; } } try { K.al(m, f.ham, ws); } catch (e) { hataYaz('defter ' + E.ad, e); } };
    ws.onmessage = function (ev) {
      if (socks['ek_' + id] !== ws) return; sockT['ek_' + id] = simdi();
      if (!K.gz || typeof ev.data === 'string') { isle(ev.data); return; }
      if (typeof DecompressionStream === 'undefined') return;
      new Response(new Blob([ev.data]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function (s) { if (socks['ek_' + id] === ws) isle(s); }).catch(function () { /* */ });
    };
    ws.onclose = function () { if (socks['ek_' + id] !== ws) return; delete socks['ek_' + id]; ekTemiz(f.ham); if (feedsOn && b === SEM.base) setTimeout(function () { if (feedsOn && b === SEM.base && !socks['ek_' + id]) ekBagla(id); }, Math.min(60000, 4000 * Math.pow(1.6, Math.min(6, f.dene)))); };
  }
  /** ham kademeleri ana deftere yaz (saniyede bir); 12 sn yeni veri gelmeyen kaynak düşer */
  function ekKur() {
    var ref = enIyi('okxF') || enIyi('binance') || enIyi('bybit'), rm = ref ? (ref.a + ref.b) / 2 : sonFiyat.p;
    for (var id in EK) {
      var f = feeds[id], h = f.ham, bk = f.book;
      if (simdi() - h.t > 12000 || !h.b.size || !h.a.size) { if (bk.ok) { bk.clear(); bk.ok = false; } continue; }
      if (h.yazT === h.t) { bk.t = h.t; continue; } h.yazT = h.t;
      var bb = -Infinity, ba = Infinity; h.b.forEach(function (q, p) { if (p > bb) bb = p; }); h.a.forEach(function (q, p) { if (p < ba) ba = p; });
      if (bb >= ba * 1.0005) { ekTemiz(h); h.t = 0; continue; } // çapraz defter: bozuk, yeniden beklenir
      var k = rm > 0 ? rm / ((bb + ba) / 2) : 1; if (!(Math.abs(k - 1) < 0.01)) { if (Math.abs(k - 1) > 0.05) continue; k = 1; }
      var alt = bb * 0.94, ust = ba * 1.06; bk.clear(); h.b.forEach(function (q, p) { if (p >= alt) bk.set(false, p * k, q / k); }); h.a.forEach(function (q, p) { if (p <= ust) bk.set(true, p * k, q / k); });
      bk.ok = true; bk.t = h.t;
    }
  }
  function ekBaslat() {
    for (var id in EK) { ekTemiz(feeds[id].ham); feeds[id].ham.t = 0; feeds[id].dene = 0; }
    if (ui.ekDefter === false) return;
    if (ekIsciKur() && (SEM.kat || 1) === 1) ekIsci.postMessage({ tur: 'base', base: SEM.base, saatFark: typeof saatFark === 'number' ? saatFark : 0 });
    var sira = 0; for (var id2 in EK) (function (x, n) { setTimeout(function () { if (feedsOn) ekBagla(x); }, 1500 + 350 * n); })(id2, sira++);
    feedTimers.push(her(1000, function () { try { ekKur(); } catch (e) { hataYaz('ek defter', e); } }));
    var rest = function () { for (var id3 in EK) (function (x) { var E = EK[x], f = feeds[x]; if (!E.rest || (SEM.kat || 1) !== 1) return; var R = E.rest(SEM.base), b = SEM.base; if (simdi() - (f.restT || 0) < R[1] || f.busy) return; f.busy = true; f.restT = simdi(); fetch(R[0]).then(function (r) { return r.json(); }).then(function (j) { if (b === SEM.base) R[2](j, f.ham); }).catch(function () { f.restT = simdi() + 20000; }).then(function () { f.busy = false; }); })(id3); };
    feedTimers.push(her(1000, rest));
    feedTimers.push(her(15000, function () { for (var id4 in EK) { var w = socks['ek_' + id4], p = feeds[id4].ping; if (!w) continue; if (w.readyState === 1 && p) { try { w.send(typeof p === 'function' ? p() : p); } catch (e) { /* */ } } if (w.readyState === 1 && simdi() - sockT['ek_' + id4] > 60000) { try { w.close(); } catch (e2) { /* */ } } } }));
  }
