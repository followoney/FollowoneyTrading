  /* =========================== TEMA: karanlık / açık × renk takımı =========================== */
  // T tek nesnedir; tema değişince ALANLARI değişir (çizimler T'yi çizim anında okur). CSS tarafı --l-* değişkenlerinden okur.
  // Karanlık ve açık için ayrı ayrı seçilmiş renkler: açık temada neon tonlar beyaz zeminde okunmadığı için koyulaştırılır.
  // Tasarım dili (v34): yumuşak, kurumsal, keskin olmayan. Koyu = grafit (neon ışıma yok); açık = beyaza yakın krem.
  var TEMA_MOD = {
    // v47: karanlık = yumuşak grafit (zifiri değil), açık = cam beyazı (soğuk, temiz). Paneller cam olduğu için zemin bir ton açık.
    koyu: {
      sayfa: '#17191E', zemin: '#1D2026', panel: '#22252B', panel2: '#2A2E36', cizgi: '#363B45', cizgi2: '#292D35',
      text: '#E9EBEF', ikincil: '#AFB5C0', soluk: '#868D99', neutral: '#959CA8', violet: '#AC9FF2', amber: '#E3B66E', mint: '#62C6A4', mavi: '#8AAEF0', turuncu: '#E39E66',
      ters: '#1D2026', etiketZemin: '#E9EBEF', zRGB: '29,32,38', nRGB: '156,163,176', yRGB: '233,235,239', isik: 0, aggrZemin: 'rgb(29,32,38)', aggrYazi: 'rgba(233,235,239,0.82)', grafikYazi: 'rgba(233,235,239,0.55)'
    },
    acik: {
      sayfa: '#EDF0F4', zemin: '#F8F9FB', panel: '#FFFFFF', panel2: '#F1F3F7', cizgi: '#DCE1E8', cizgi2: '#E7EBF1',
      text: '#1C222D', ikincil: '#4D5666', soluk: '#666F7E', neutral: '#7C8594', violet: '#6A57C4', amber: '#9A6414', mint: '#227A61', mavi: '#3562B8', turuncu: '#A6591D',
      ters: '#F8F9FB', etiketZemin: '#1C222D', zRGB: '248,249,251', nRGB: '100,110,128', yRGB: '28,34,45', isik: 0, aggrZemin: 'rgb(248,249,251)', aggrYazi: 'rgba(28,34,45,0.85)', grafikYazi: 'rgba(28,34,45,0.55)'
    }
  };
  var TEMA_RENK = {
    yumusak: { ad: 'Yumuşak · Kurumsal', not: 'adaçayı yeşili ve gül', koyu: ['#58B79C', '#DE7A87'], acik: ['#287B64', '#B44D60'] },
    neon: { ad: 'Mavi · Pembe', not: 'eski neon renkler', koyu: ['#29E7FF', '#FF3DA6'], acik: ['#00749A', '#CC1A6C'] },
    klasik: { ad: 'Yeşil · Kırmızı', not: 'klasik borsa', koyu: ['#2EBD94', '#F0566B'], acik: ['#087856', '#CB2E47'] },
    renkkoru: { ad: 'Mavi · Turuncu', not: 'renk körü dostu', koyu: ['#6FA8F0', '#EFA05A'], acik: ['#1F5FB5', '#AC5812'] },
    siyahbeyaz: { ad: 'Siyah · Beyaz', not: 'renksiz: mumlar, defter, her şey', koyu: ['#E9EBEF', '#8E95A1'], acik: ['#1C222D', '#666F7E'] }
  };
  // Mum renkleri defterden ayrı seçilebilir: [açık tema yükseliş, düşüş], [karanlık tema yükseliş, düşüş]
  var MUM_RENK = {
    tema: { ad: 'Temayla aynı', not: 'görünüm rengi' },
    turkuaz: { ad: 'Turkuaz · Siyah', not: 'TradingView\'deki mumların', acik: ['#00BCD4', '#000000'], koyu: ['#00BCD4', '#5F6C88'] },
    klasik: { ad: 'Yeşil · Kırmızı', not: 'TradingView varsayılanı', acik: ['#089981', '#F23645'], koyu: ['#089981', '#F23645'] },
    sade: { ad: 'Boş · Dolu', not: 'tek renk', acik: ['#FFFFFF', '#1B2436'], koyu: ['#0B101A', '#C9D3E6'], kenar: { acik: '#1B2436', koyu: '#C9D3E6' } }
  };
  function mumRenk(k) { var m = MUM_RENK[k]; return m && m[T.mod] ? m[T.mod] : [T.bull, T.bear]; }
  var T = {
    bull: '#29E7FF', bear: '#FF3DA6',
    // TradingView yazı tipi yığını; rakamlar her yerde eşit genişlikte (tabular-nums, stil.js kökünde)
    font: '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif', mono: '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif'
  };
  // Isı renk skalası: karanlıkta boş = koyu, yoğun = parlak; açıkta boş = beyaz, yoğun = koyu
  var ISI_DUR = {
    neon: [[0, 5, 7, 13, 0], [0.08, 20, 16, 74, 0.55], [0.25, 42, 42, 168, 0.8], [0.45, 0, 160, 255, 0.92], [0.65, 41, 231, 255, 1], [0.82, 255, 61, 166, 1], [0.93, 255, 190, 235, 1], [1, 255, 255, 255, 1]],
    koyu: [[0, 8, 11, 18, 0], [0.08, 14, 24, 58, 0.6], [0.25, 22, 62, 128, 0.85], [0.45, 22, 138, 168, 0.95], [0.65, 116, 198, 96, 1], [0.82, 255, 205, 64, 1], [0.93, 255, 112, 52, 1], [1, 255, 246, 236, 1]],
    acik: [[0, 252, 251, 247, 0], [0.08, 232, 236, 240, 0.95], [0.25, 180, 208, 246, 1], [0.45, 98, 154, 236, 1], [0.65, 42, 92, 206, 1], [0.82, 198, 34, 120, 1], [0.93, 142, 10, 70, 1], [1, 66, 0, 34, 1]]
  };
  function isiLut(dur) {
    var lut = new Uint8ClampedArray(256 * 4);
    for (var k = 0; k < 256; k++) {
      var u = k / 255, j = 1;
      while (j < dur.length - 1 && dur[j][0] < u) j++;
      var a = dur[j - 1], b = dur[j], f = (u - a[0]) / Math.max(1e-9, b[0] - a[0]);
      for (var q = 0; q < 3; q++) lut[k * 4 + q] = a[q + 1] + (b[q + 1] - a[q + 1]) * f;
      lut[k * 4 + 3] = 255 * (a[4] + (b[4] - a[4]) * f);
    }
    return lut;
  }
  var ISI_LUT = null;
  function temaMod(secim) {
    if (secim === 'acik' || secim === 'koyu') return secim;
    try { return W.matchMedia('(prefers-color-scheme: light)').matches ? 'acik' : 'koyu'; } catch (e) { return 'koyu'; }
  }
  function temaHesapla(secim, palet) {
    var mod = temaMod(secim), m = TEMA_MOD[mod], r = TEMA_RENK[palet] || TEMA_RENK.yumusak;
    for (var k in m) T[k] = m[k];
    T.mod = mod; T.acik = mod === 'acik'; T.bull = r[mod][0]; T.bear = r[mod][1];
    T.vurgu = palet === 'klasik' || palet === 'renkkoru' ? T.mavi : T.bull;
    T.muted = 'rgba(' + T.nRGB + ',' + (T.acik ? 0.95 : 0.72) + ')';
    T.bg = 'rgba(' + T.zRGB + ',0.9)';
    ISI_LUT = isiLut(T.acik ? ISI_DUR.acik : palet === 'neon' ? ISI_DUR.neon : ISI_DUR.koyu);
  }
  temaHesapla('koyu', 'yumusak');
  /** ışıma yalnız karanlık temada (açık zeminde gölge leke gibi durur) */
  function par(n) { return T.isik ? n : 0; }
  function zem(a) { return 'rgba(' + T.zRGB + ',' + a + ')'; }
  function notr(a) { return 'rgba(' + T.nRGB + ',' + a + ')'; }
  function yazi(a) { return 'rgba(' + T.yRGB + ',' + a + ')'; }
  function cssDegisken() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    var s = document.documentElement.style, d = { sf: T.sayfa, z: T.zemin, p: T.panel, p2: T.panel2, c: T.cizgi, c2: T.cizgi2, t: T.text, i: T.ikincil, s: T.soluk, b: T.bull, r: T.bear, v: T.vurgu, a: T.amber, m: T.mint, mr: T.violet, mv: T.mavi, tu: T.turuncu, ters: T.ters };
    for (var k in d) s.setProperty('--l-' + k, d[k]);
    s.setProperty('--l-golge', T.acik ? '0 12px 32px rgba(70,58,36,.10), 0 2px 6px rgba(70,58,36,.06)' : '0 14px 36px rgba(0,0,0,.38), 0 2px 6px rgba(0,0,0,.2)');
    s.setProperty('--l-golge2', T.acik ? '0 1px 2px rgba(70,58,36,.05)' : '0 1px 2px rgba(0,0,0,.25)');
    s.setProperty('color-scheme', T.acik ? 'light' : 'dark');
  }
  /** aggr'ın kendi teması (sayfa, menüler, grafik zemini, ızgara, mum renkleri) — yalnız farklı olan ayar değiştirilir */
  function aggrTema() {
    if (typeof document === 'undefined') return;
    try {
      var app = document.querySelector('#app'), st = app && app.__vue__ && app.__vue__.$store;
      if (!st || !st.state.settings) return;
      var S = st.state.settings, degisti = false;
      [['SET_CHART_THEME', 'theme', T.acik ? 'light' : 'dark'], ['SET_BACKGROUND_COLOR', 'backgroundColor', T.aggrZemin], ['SET_TEXT_COLOR', 'textColor', T.aggrYazi], ['SET_BUY_COLOR', 'buyColor', rgba(T.bull, 1)], ['SET_SELL_COLOR', 'sellColor', rgba(T.bear, 1)]].forEach(function (x) {
        if (S[x[1]] !== x[2]) { st.commit('settings/' + x[0], x[2]); degisti = true; }
      });
      if (degisti) st.dispatch('settings/updateCSS');
      var G = st.state.chart;
      if (!G) return;
      if (G.textColor !== T.grafikYazi) st.commit('chart/SET_TEXT_COLOR', { value: T.grafikYazi });
      var iz = !ui.izgara ? 'rgba(0,0,0,0)' : T.acik ? 'rgba(70,58,36,0.06)' : 'rgba(170,180,200,0.05)', iz2 = iz; // ızgara varsayılan kapalı (tablo hissi vermesin)
      if (G.horizontalGridlinesColor !== iz) st.commit('chart/SET_GRIDLINES', { type: 'horizontal', value: iz });
      if (G.verticalGridlinesColor !== iz2) st.commit('chart/SET_GRIDLINES', { type: 'vertical', value: iz2 });
      var P = G.indicators && G.indicators.price && G.indicators.price.options;
      if (!P) return;
      var dolgu = 1, oz = MUM_RENK[ui.mum] && MUM_RENK[ui.mum][T.mod] ? MUM_RENK[ui.mum] : null, mr = mumRenk(ui.mum), kn = oz && oz.kenar ? [oz.kenar[T.mod], oz.kenar[T.mod]] : mr, m = { upColor: rgba(mr[0], oz ? 1 : dolgu), downColor: rgba(mr[1], oz ? 1 : dolgu), borderUpColor: kn[0], borderDownColor: kn[1], wickUpColor: rgba(kn[0], 0.8), wickDownColor: rgba(kn[1], 0.8), priceLineColor: T.acik ? 'rgba(18,26,41,0.45)' : 'rgba(233,243,255,0.4)' };
      for (var k in m) if (P[k] !== m[k]) st.commit('chart/SET_INDICATOR_OPTION', { id: 'price', key: k, value: m[k] });
    } catch (e) { hataYaz('aggr teması', e); }
  }
  /** Temayı uygula: T + CSS + aggr + yeniden çizim */
  function temaUygula() {
    temaHesapla(ui.tema, ui.palet);
    cssDegisken();
    aggrTema();
    if (typeof defterTema === 'function') defterTema();
    kabukYenile();
    istek(true);
  }
  function temaSec(tema, palet) {
    if (tema) ui.tema = tema;
    if (palet) ui.palet = palet;
    uiKaydet(); temaUygula();
  }
  var temaDinleKur = false;
  function temaDinle() {
    if (temaDinleKur || !W.matchMedia) return;
    temaDinleKur = true;
    try { W.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () { if (ui.tema === 'oto' && calisiyor) temaUygula(); }); } catch (e) { /* */ }
  }
