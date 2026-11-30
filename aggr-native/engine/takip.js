  /* =========================== TAKİP LİSTESİ =========================== */
  // Birden çok liste, liste içinde katlanır bölümler (ekle, adlandır, taşı, kaldır); semboller ve bölümler sürükle-bırakla sıralanır.
  // (yaklaşık 20 sn'de bir); grafikteki sembolün fiyatı canlı. Satıra tıkla: grafik o sembole geçer.
  if (!ui.takip || !Array.isArray(ui.takip.listeler) || !ui.takip.listeler.length) ui.takip = { listeler: [{ id: 'l1', ad: 'Listem', bolum: [{ ad: 'ENDEKS', sem: ['BTC', 'ETH'], kapali: false }, { ad: 'İŞLEMDEKİLER', sem: ['SOL'], kapali: false }] }], aktif: 'l1' };
  var tkFlas = {};
  function tkListe() { var T2 = ui.takip; return T2.listeler.filter(function (l) { return l.id === T2.aktif; })[0] || T2.listeler[0]; }
  // Fiyat kaynağı takip listesinin KENDİSİNDE: OKX canlı ticker akışı (wss, liste değişince yeniden abone olur); OKX'te olmayan
  // semboller 30 sn'de bir Binance / Bybit vadeli toplu fiyatından. Sinyal Masası taraması kapalı olsa da liste dolu kalır.
  var tkCanli = {}, tkYedek = {}, tkWs = null, tkWsAn = '', tkPing = 0, tkYedekT = 0, tkWsT = 0;
  function tkSemboller() { var o = {}; ui.takip.listeler.forEach(function (l) { l.bolum.forEach(function (x) { x.sem.forEach(function (b) { o[b] = 1; }); }); }); return Object.keys(o).slice(0, 80); }
  function tkAkis() {
    if (typeof WebSocket === 'undefined') return;
    var L = tkSemboller(), an = L.join(',');
    if (tkWs && tkWs.readyState <= 1 && an === tkWsAn) { if (tkWs.readyState === 1 && simdi() - tkPing > 20000) { tkPing = simdi(); try { tkWs.send('ping'); } catch (e) { /* */ } } return; }
    if (!tkWs && simdi() - tkWsT < 5000) return; // kopunca 5 sn bekleyip yeniden bağlan
    if (tkWs) { try { tkWs.onclose = null; tkWs.close(); } catch (e) { /* */ } tkWs = null; }
    tkWsAn = an; tkWsT = simdi(); if (!L.length) return;
    var ws; try { ws = new WebSocket('wss://ws.okx.com/ws/v5/public'); } catch (e) { return; }
    tkWs = ws; tkPing = simdi();
    ws.onopen = function () { L.forEach(function (b) { try { ws.send('{"op":"subscribe","args":[{"channel":"tickers","instId":"' + b + '-USDT-SWAP"}]}'); } catch (e) { /* */ } }); }; // tek tek: OKX'te olmayan biri ötekileri bozmasın
    ws.onmessage = function (e) {
      if (e.data === 'pong') return; var j; try { j = JSON.parse(e.data); } catch (x) { return; }
      (j.data || []).forEach(function (x) { var b = String(x.instId || '').replace(/-USDT-SWAP$/, ''), p = +x.last, o = +x.open24h; if (p > 0) tkCanli[b] = { p: p, o: o > 0 ? o : NaN, t: simdi() }; });
    };
    ws.onclose = function () { if (tkWs === ws) { tkWs = null; tkWsT = simdi(); } };
  }
  function tkYedekYokla() {
    if (simdi() - tkYedekT < 30000) return;
    var eksik = tkSemboller().filter(function (b) { var c = tkCanli[b]; return !(c && simdi() - c.t < 120000); }); if (!eksik.length) return;
    tkYedekT = simdi();
    var koy = function (sem, p, deg) { var m = /^(.+?)USDT$/.exec(sem); if (!m || !(p > 0)) return; var k = coinCarpan(m[1]) || 1, b = coinAdi(m[1]); if (eksik.indexOf(b) < 0 || tkYedek[b] && tkYedek[b].t === tkYedekT) return; tkYedek[b] = { p: p / k, o: isFinite(deg) ? p / k / (1 + deg / 100) : NaN, t: tkYedekT }; };
    fetch('https://fapi.binance.com/fapi/v1/ticker/24hr').then(function (r) { return r.json(); }).then(function (j) { (Array.isArray(j) ? j : []).forEach(function (x) { koy(x.symbol, +x.lastPrice, +x.priceChangePercent); }); }).catch(function () { /* */ })
      .then(function () { return fetch('https://api.bybit.com/v5/market/tickers?category=linear').then(function (r) { return r.json(); }).then(function (j) { ((j.result || {}).list || []).forEach(function (x) { koy(x.symbol, +x.lastPrice, +x.price24hPcnt * 100); }); }); }).catch(function () { /* */ });
  }
  /** sembolün son fiyatı ve 24 saatlik değişimi: grafikteki sembolde canlı fiyat; değişim 24 saat önceki açılışa göre */
  function tkVeri(b) {
    var c = tkCanli[b], y = tkYedek[b], m = msCoin[b] && msCoin[b].son, taze = c && simdi() - c.t < 120000;
    var kay = taze ? c : m && m.p > 0 ? { p: m.p, o: isFinite(m.deg) ? m.p / (1 + m.deg / 100) : NaN } : y || c || null;
    var p = b === SEM.base && dFiyat() > 0 && !rp.on ? dFiyat() : kay ? kay.p : NaN, o = kay ? kay.o : NaN, yz = o > 0 && p > 0 ? (p / o - 1) * 100 : NaN;
    return { p: p, yz: yz, d: o > 0 && p > 0 ? p - o : NaN };
  }
  function tkEkle(b, bi) { b = String(b || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!b) return false; var L = tkListe(), B = L.bolum[bi || 0] || L.bolum[0]; if (L.bolum.some(function (x) { return x.sem.indexOf(b) >= 0; })) return false; B.sem.push(b); uiKaydet(); return true; }
  function tkSil(b) { tkListe().bolum.forEach(function (x) { x.sem = x.sem.filter(function (s) { return s !== b; }); }); uiKaydet(); }
  /* ---------- bölümler: ekle, yeniden adlandır, sil (semboller komşu bölüme geçer), taşı ---------- */
  function tkYenile(B) { B.tkAn = ''; dIstek(true); }
  function tkBolumEkle(B, sonra) {
    var L = tkListe(), yeni = { ad: 'YENİ BÖLÜM', sem: [], kapali: false }, i = sonra === undefined ? L.bolum.length : sonra + 1;
    L.bolum.splice(i, 0, yeni); uiKaydet(); B.tkDuzen = i; tkYenile(B);
  }
  function tkBolumSil(B, bi) {
    var L = tkListe(); if (L.bolum.length < 2 || !L.bolum[bi]) return;
    var x = L.bolum[bi], k = bi > 0 ? bi - 1 : 1; // TradingView gibi: bölüm silinir, sembolleri üstteki bölüme geçer
    L.bolum[k].sem = L.bolum[k].sem.concat(x.sem); L.bolum.splice(bi, 1); uiKaydet(); tkYenile(B);
  }
  function tkBolumTasi(B, bi, hedef) {
    var L = tkListe(); if (!L.bolum[bi] || hedef === bi || hedef === bi + 1) return;
    var x = L.bolum.splice(bi, 1)[0]; L.bolum.splice(hedef > bi ? hedef - 1 : hedef, 0, x); uiKaydet(); tkYenile(B);
  }
  function tkSemTasi(B, b, bi, j) {
    var L = tkListe(), k0 = -1, j0 = -1;
    L.bolum.forEach(function (x, k) { var i = x.sem.indexOf(b); if (i >= 0) { k0 = k; j0 = i; } });
    if (k0 < 0 || !L.bolum[bi]) return;
    if (k0 === bi && (j === j0 || j === j0 + 1)) return;
    L.bolum[k0].sem.splice(j0, 1); if (k0 === bi && j > j0) j--;
    L.bolum[bi].sem.splice(Math.max(0, Math.min(j, L.bolum[bi].sem.length)), 0, b); uiKaydet(); tkYenile(B);
  }
  function tkBolumMenu(anchor, B, bi) {
    var L = tkListe(), x = L.bolum[bi]; if (!x) return;
    popAc(anchor, function (e) {
      pBas(e, x.ad);
      pDug(e, { ad: 'Bu bölüme sembol ekle', im: false, fn: function () { B.tkAra = true; B.tkAraBol = bi; tkYenile(B); setTimeout(function () { var i0 = B.tk && B.tk.querySelector('.tk-ekle input'); if (i0) i0.focus(); }, 30); } });
      pDug(e, { ad: 'Yeniden adlandır', im: false, fn: function () { B.tkDuzen = bi; tkYenile(B); } });
      pDug(e, { ad: 'Altına yeni bölüm', im: false, fn: function () { tkBolumEkle(B, bi); } });
      if (bi > 0) pDug(e, { ad: 'Yukarı taşı', im: false, fn: function () { tkBolumTasi(B, bi, bi - 1); } });
      if (bi < L.bolum.length - 1) pDug(e, { ad: 'Aşağı taşı', im: false, fn: function () { tkBolumTasi(B, bi, bi + 2); } });
      if (L.bolum.length > 1) { pCiz(e); pDug(e, { ad: 'Bölümü kaldır', not: x.sem.length ? 'semboller ' + (bi > 0 ? 'üstteki' : 'alttaki') + ' bölüme geçer' : '', im: false, fn: function () { tkBolumSil(B, bi); } }); }
    });
  }
  function tkListeMenu(anchor, B) {
    popAc(anchor, function (e) {
      pBas(e, 'TAKİP LİSTELERİ');
      ui.takip.listeler.forEach(function (l) { pDug(e, { ad: l.ad, not: l.bolum.reduce(function (s, x) { return s + x.sem.length; }, 0) + ' sembol', secili: l.id === ui.takip.aktif, fn: function () { ui.takip.aktif = l.id; uiKaydet(); tkYenile(B); } }); });
      pCiz(e);
      pDug(e, { ad: 'Yeni liste', im: false, fn: function () { var a = prompt('Liste adı', 'Yeni liste'); if (!a) return; var l = { id: 'l' + Math.floor(simdi()).toString(36), ad: a.trim().slice(0, 30) || 'Liste', bolum: [{ ad: 'SEMBOLLER', sem: [], kapali: false }] }; ui.takip.listeler.push(l); ui.takip.aktif = l.id; uiKaydet(); tkYenile(B); } });
      pDug(e, { ad: 'Bölüm ekle', im: false, fn: function () { tkBolumEkle(B); } });
      pDug(e, { ad: 'Listenin adını değiştir', im: false, fn: function () { var L = tkListe(), a = prompt('Liste adı', L.ad); if (a && a.trim()) { L.ad = a.trim().slice(0, 30); uiKaydet(); tkYenile(B); } } });
      if (ui.takip.listeler.length > 1) pDug(e, { ad: 'Bu listeyi sil', im: false, fn: function () { if (!confirm('"' + tkListe().ad + '" listesi silinsin mi?')) return; ui.takip.listeler = ui.takip.listeler.filter(function (l) { return l.id !== ui.takip.aktif; }); ui.takip.aktif = ui.takip.listeler[0].id; uiKaydet(); tkYenile(B); } });
      pNot(e, 'Sembolleri ve bölüm başlıklarını sürükleyerek sıralayın.');
    });
  }

  /* ---------- sürükle-bırak: fare 5 px kımıldayınca, dokunmatikte basılı tutunca (0,3 sn) başlar ---------- */
  // Satır bölümler arasında, başlık (bölüm bütünüyle) bölümler arasında taşınır. Hedefte mavi çizgi görünür.
  function tkSurukle(B) {
    var kap = B.tk, s = null;
    kap.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || B.tkDuzen !== undefined) return;
      var t = ev.target; if (!t.closest || t.closest('button,input')) return;
      var el0 = t.closest('.tk-s,.tk-b'); if (!el0) return;
      s = { el: el0, tur: el0.classList.contains('tk-s') ? 'sem' : 'bol', x: ev.clientX, y: ev.clientY, id: ev.pointerId, dokun: ev.pointerType === 'touch', basladi: false, zam: 0 };
      if (s.dokun) { var s0 = s; s.zam = setTimeout(function () { if (s === s0) tkSurBasla(B, s0); }, 300); }
    });
    kap.addEventListener('pointermove', function (ev) {
      if (!s || ev.pointerId !== s.id) return;
      if (!s.basladi) {
        if (s.dokun) { if (Math.abs(ev.clientY - s.y) > 8) { clearTimeout(s.zam); s = null; } return; } // dokunmatikte kaydırma
        if (Math.abs(ev.clientY - s.y) + Math.abs(ev.clientX - s.x) < 5) return;
        tkSurBasla(B, s);
      }
      ev.preventDefault(); tkSurIlerle(B, s, ev.clientY);
    });
    var bit = function (ev) { if (!s || ev.pointerId !== s.id) return; clearTimeout(s.zam); var x = s; s = null; if (x.basladi) tkSurBitir(B, x, ev.type === 'pointerup'); };
    kap.addEventListener('pointerup', bit); kap.addEventListener('pointercancel', bit);
  }
  function tkSurBasla(B, s) {
    var liste = B.tk.querySelector('.tk-l'); if (!liste) return;
    s.basladi = true; s.liste = liste;
    try { B.tk.setPointerCapture(s.id); } catch (e) { /* */ }
    var r = s.el.getBoundingClientRect(), lr = liste.getBoundingClientRect();
    s.dy = s.y - r.top; s.hay = s.el.cloneNode(true); s.hay.className += ' tk-hay'; s.hay.style.width = r.width + 'px'; s.hay.style.top = (r.top - lr.top + liste.scrollTop) + 'px';
    liste.appendChild(s.hay); s.cizgi = el('div', 'tk-cizgi'); liste.appendChild(s.cizgi);
    s.el.classList.add('tk-tasin');
    if (s.tur === 'bol') liste.querySelectorAll('.tk-s[data-bi="' + s.el.getAttribute('data-bol') + '"]').forEach(function (x) { x.classList.add('tk-tasin'); });
    B.tk.classList.add('tk-suruk'); tkSurIlerle(B, s, s.y);
  }
  function tkSurIlerle(B, s, y) {
    var liste = s.liste, lr = liste.getBoundingClientRect(), ust = liste.scrollTop;
    s.hay.style.top = (y - s.dy - lr.top + ust) + 'px';
    if (y < lr.top + 24) liste.scrollTop -= 8; else if (y > lr.bottom - 24) liste.scrollTop += 8; // kenarda kendiliğinden kaydır
    var oge = Array.prototype.filter.call(liste.children, function (x) { return (x.classList.contains('tk-s') || x.classList.contains('tk-b')) && x !== s.hay && !x.classList.contains('tk-tasin'); });
    var hedef = null, cy = null, i, r;
    if (s.tur === 'sem') {
      for (i = 0; i < oge.length; i++) { r = oge[i].getBoundingClientRect(); if (r.top + r.height / 2 > y) break; }
      var o = oge[i];
      if (o && o.classList.contains('tk-s')) { hedef = { bi: +o.getAttribute('data-bi'), j: +o.getAttribute('data-j') }; cy = o.getBoundingClientRect().top; }
      else if (o) { var k = +o.getAttribute('data-bol'), L = tkListe(); hedef = k > 0 ? { bi: k - 1, j: L.bolum[k - 1].sem.length } : { bi: 0, j: 0 }; cy = k > 0 ? o.getBoundingClientRect().top : o.getBoundingClientRect().bottom; }
      else if (oge.length) { var L2 = tkListe(), son = L2.bolum.length - 1; hedef = { bi: son, j: L2.bolum[son].sem.length }; cy = oge[oge.length - 1].getBoundingClientRect().bottom; }
    } else {
      var bas = oge.filter(function (x) { return x.classList.contains('tk-b'); });
      for (i = 0; i < bas.length; i++) { r = bas[i].getBoundingClientRect(); if (r.top + r.height / 2 > y) break; }
      if (bas[i]) { hedef = { bol: +bas[i].getAttribute('data-bol') }; cy = bas[i].getBoundingClientRect().top; }
      else { hedef = { bol: tkListe().bolum.length }; cy = oge.length ? oge[oge.length - 1].getBoundingClientRect().bottom : lr.top; }
    }
    s.hedef = hedef;
    if (cy !== null) { s.cizgi.style.display = 'block'; s.cizgi.style.top = (cy - lr.top + ust - 1) + 'px'; } else s.cizgi.style.display = 'none';
  }
  function tkSurBitir(B, s, tamam) {
    try { B.tk.releasePointerCapture(s.id); } catch (e) { /* */ }
    if (s.hay) s.hay.remove(); if (s.cizgi) s.cizgi.remove();
    B.tk.classList.remove('tk-suruk'); B.tk.querySelectorAll('.tk-tasin').forEach(function (x) { x.classList.remove('tk-tasin'); });
    B.tkSurT = perf();
    if (!tamam || !s.hedef) return;
    if (s.tur === 'sem') tkSemTasi(B, s.el.getAttribute('data-sem'), s.hedef.bi, s.hedef.j);
    else tkBolumTasi(B, +s.el.getAttribute('data-bol'), s.hedef.bol);
  }
  /** başlığı yerinde düzenle: Enter / dışarı tıkla kaydeder, Esc vazgeçer */
  function tkDuzenle(B) {
    var bi = B.tkDuzen, L = tkListe(), x = L.bolum[bi], h = B.tk.querySelector('.tk-b[data-bol="' + bi + '"] .ba');
    if (!x || !h) { B.tkDuzen = undefined; return; }
    var inp = el('input'); inp.value = x.ad; inp.maxLength = 24; inp.className = 'tk-bad'; inp.lang = 'tr'; h.replaceWith(inp); inp.focus(); inp.select();
    var bitti = false, kapat = function (kaydet) { if (bitti) return; bitti = true; var v = inp.value.trim().toLocaleUpperCase('tr-TR'); if (kaydet && v) { x.ad = v.slice(0, 24); uiKaydet(); } B.tkDuzen = undefined; tkYenile(B); };
    inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') kapat(true); if (ev.key === 'Escape') kapat(false); });
    inp.addEventListener('blur', function () { kapat(true); });
    inp.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    inp.addEventListener('click', function (ev) { ev.stopPropagation(); });
  }
  var TK_RENK = ['#F7931A', '#627EEA', '#14A37F', '#E84142', '#8247E5', '#2775CA', '#F3BA2F', '#26A17B', '#C2A633', '#0033AD', '#E6007A', '#00A3FF'];
  function tkLogoRenk(b) { var h = 0; for (var i = 0; i < b.length; i++) h = (h * 33 + b.charCodeAt(i)) >>> 0; return TK_RENK[h % TK_RENK.length]; }
  /** fiyatın değişen son haneleri renkli (TradingView gibi): ortak önek düz, kalan kısım yön rengiyle */
  var tkSon = {};
  function tkFiyatHtml(b, s) {
    var o = tkSon[b] || { s: s, n: 0, y: '' };
    if (o.s !== s) { var n = 0; while (n < s.length && n < o.s.length && s.charAt(n) === o.s.charAt(n)) n++; var a = parseFloat(o.s.replace(/,/g, '')), c = parseFloat(s.replace(/,/g, '')); o = { s: s, n: n, y: c > a ? 'yuk' : c < a ? 'dus' : '' }; tkSon[b] = o; }
    else if (!tkSon[b]) tkSon[b] = o;
    return o.y && o.n < s.length ? kac(s.slice(0, o.n)) + '<b class="' + o.y + '">' + kac(s.slice(o.n)) + '</b>' : kac(s);
  }
  function takipCiz(B) {
    var L = tkListe(); tkAkis(); tkYedekYokla();
    if (!B.tk || !B.tk.isConnected) {
      B.ic.innerHTML = ''; B.tk = el('div', 'tk'); B.ic.appendChild(B.tk); B.tkAn = ''; B.tkAra = false;
      B.tk.addEventListener('click', function (ev) {
        if (B.tkSurT && perf() - B.tkSurT < 250) return; // sürükleme bitti: tıklama sayılmaz
        var t = ev.target, en = function (s) { return t.closest && t.closest(s); }, sil = en('.tk-sil'), sat = en('[data-sem]'), bol = en('[data-bol]'), bart = en('[data-bart]'), bmen = en('[data-bmen]'), yeni = en('.tk-yeni');
        if (sil) { ev.stopPropagation(); tkSil(sil.getAttribute('data-s')); tkYenile(B); return; }
        if (bart) { ev.stopPropagation(); B.tkAra = true; B.tkAraBol = +bart.getAttribute('data-bart'); B.tkAn = ''; takipCiz(B); var i0 = B.tk.querySelector('.tk-ekle input'); if (i0) i0.focus(); return; }
        if (bmen) { ev.stopPropagation(); tkBolumMenu(bmen, B, +bmen.getAttribute('data-bmen')); return; }
        if (yeni) { ev.stopPropagation(); tkBolumEkle(B); return; }
        if (sat) { semDegistir(sat.getAttribute('data-sem'), true); return; }
        if (bol) { // tek tık: katla / aç; çift tık: adını değiştir
          var bi = +bol.getAttribute('data-bol');
          if (B.tkTikZam) { clearTimeout(B.tkTikZam); B.tkTikZam = 0; B.tkDuzen = bi; tkYenile(B); return; }
          B.tkTikZam = setTimeout(function () { B.tkTikZam = 0; var Bx = tkListe().bolum[bi]; if (Bx) { Bx.kapali = !Bx.kapali; uiKaydet(); tkYenile(B); } }, 230);
        }
      });
      tkSurukle(B);
    }
    if (B.tkDuzen !== undefined && B.tk.querySelector('.tk-bad')) return; // başlık düzenlenirken yeniden çizme
    var an = L.id + '|' + JSON.stringify(L.bolum) + '|' + SEM.base + '|' + B.tkAra + '|' + B.tkAraBol + '|' + B.tkDuzen;
    if (B.tkAn !== an) {
      B.tkAn = an;
      var hedefBol = L.bolum[B.tkAraBol] ? B.tkAraBol : 0, uc = svg('<circle cx="3.5" cy="8" r=".9"/><circle cx="8" cy="8" r=".9"/><circle cx="12.5" cy="8" r=".9"/>'), arti = svg('<path d="M8 3.5v9M3.5 8h9"/>');
      B.tk.innerHTML = '<div class="tk-ust"><button class="tk-ad"><i class="bayrak"></i>' + kac(L.ad) + svg(IKON.asagi) + '</button><span class="bos"></span><button class="tk-ik tk-arti" title="Sembol ekle">' + svg('<path d="M8 3v10M3 8h10"/>') + '</button><button class="tk-ik tk-men" title="Liste menüsü">' + uc + '</button></div>' +
        (B.tkAra ? '<div class="tk-ekle"><input placeholder="Sembol ara: BTC, PEPE, SOL…" maxlength="16">' + (L.bolum.length > 1 ? '<div class="tk-hb">Eklenecek bölüm: <b>' + kac(L.bolum[hedefBol].ad) + '</b></div>' : '') + '<div class="tk-oner"></div></div>' : '') +
        '<div class="tk-bas"><span>Sembol</span><span>Son</span><span>Değ</span><span>Değ%</span><span></span></div><div class="tk-l">' +
        L.bolum.map(function (Bx, bi) {
          return '<div class="tk-b" data-bol="' + bi + '">' + svg(Bx.kapali ? '<path d="M6 3.5L10.5 8 6 12.5"/>' : '<path d="M3.5 6L8 10.5 12.5 6"/>') + '<span class="ba" title="Tıkla: katla · çift tıkla: adını değiştir · sürükle: taşı">' + kac(Bx.ad) + '</span>' + (Bx.kapali && Bx.sem.length ? '<em class="sy">' + Bx.sem.length + '</em>' : '') + '<span class="bos"></span>' +
            '<button class="tk-bik" data-bart="' + bi + '" title="Bu bölüme sembol ekle">' + arti + '</button><button class="tk-bik" data-bmen="' + bi + '" title="Bölüm: adlandır, taşı, kaldır">' + uc + '</button></div>' +
            (Bx.kapali ? '' : Bx.sem.map(function (b, j) { return '<div class="tk-s' + (b === SEM.base ? ' sec' : '') + '" data-sem="' + kac(b) + '" data-bi="' + bi + '" data-j="' + j + '"><span class="ad"><i style="background:' + tkLogoRenk(b) + '">' + kac(b.charAt(0)) + '</i><em>' + kac(b) + '</em></span><span class="p" data-p="' + kac(b) + '"></span><span class="d" data-d="' + kac(b) + '"></span><span class="y" data-y="' + kac(b) + '"></span><button class="tk-sil" data-s="' + kac(b) + '" title="Listeden çıkar">' + svg('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>') + '</button></div>'; }).join(''));
        }).join('') + '<button class="tk-yeni">' + arti + '<span>Bölüm ekle</span></button></div>';
      B.tk.querySelector('.tk-ad').onclick = function (ev) { tkListeMenu(ev.currentTarget, B); };
      B.tk.querySelector('.tk-men').onclick = function (ev) { tkListeMenu(ev.currentTarget, B); };
      B.tk.querySelector('.tk-arti').onclick = function () { B.tkAra = !B.tkAra; if (!B.tkAra) B.tkAraBol = 0; B.tkAn = ''; takipCiz(B); var i0 = B.tk.querySelector('.tk-ekle input'); if (i0) i0.focus(); };
      var inp = B.tk.querySelector('.tk-ekle input'), on = B.tk.querySelector('.tk-oner');
      if (inp) {
        var oner = function () { var v = inp.value.trim().toUpperCase(); if (!v) { on.innerHTML = ''; return; } var l = Object.keys(msCoin).filter(function (b) { return b.indexOf(v) === 0; }).sort(function (a, b) { return a.length - b.length; }).slice(0, 7); if (l.indexOf(v) < 0) l.unshift(v); on.innerHTML = l.map(function (b) { var V = tkVeri(b); return '<button data-ek="' + kac(b) + '"><i style="background:' + tkLogoRenk(b) + '">' + kac(b.charAt(0)) + '</i><b>' + kac(b) + '</b><span>' + (V.p > 0 ? fmtPx0(V.p) : '') + '</span></button>'; }).join(''); };
        var kapat = function () { B.tkAra = false; B.tkAraBol = 0; tkYenile(B); };
        inp.addEventListener('input', oner);
        inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Enter') { tkEkle(inp.value, hedefBol); kapat(); } if (ev.key === 'Escape') kapat(); });
        on.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('[data-ek]'); if (!b) return; ev.stopPropagation(); tkEkle(b.getAttribute('data-ek'), hedefBol); kapat(); });
      }
      if (B.tkDuzen !== undefined) tkDuzenle(B);
    }
    L.bolum.forEach(function (Bx) {
      if (Bx.kapali) return;
      Bx.sem.forEach(function (b) {
        var V = tkVeri(b), pe = B.tk.querySelector('[data-p="' + b + '"]'), de = B.tk.querySelector('[data-d="' + b + '"]'), ye = B.tk.querySelector('[data-y="' + b + '"]'); if (!pe) return;
        var ph = V.p > 0 ? tkFiyatHtml(b, fmtPx0(V.p)) : '—', rk = !isFinite(V.yz) ? '' : V.yz >= 0 ? 'b' : 'r';
        if (pe.__h !== ph) { pe.__h = ph; pe.innerHTML = ph; }
        var dc = V.p > 0 ? (fmtPx0(V.p).split('.')[1] || '').length : 2, ds = isFinite(V.d) ? (V.d >= 0 ? '' : '−') + Math.abs(V.d).toLocaleString('en-US', { minimumFractionDigits: dc, maximumFractionDigits: dc }) : '—', ys = isFinite(V.yz) ? (V.yz >= 0 ? '' : '−') + Math.abs(V.yz).toFixed(2) + '%' : '—';
        if (de.textContent !== ds) { de.textContent = ds; } if (de.className !== 'd ' + rk) de.className = 'd ' + rk;
        if (ye.textContent !== ys) { ye.textContent = ys; } if (ye.className !== 'y ' + rk) ye.className = 'y ' + rk;
      });
    });
  }
