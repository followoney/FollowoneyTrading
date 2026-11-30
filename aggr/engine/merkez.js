  /* =========================== TARAMA MERKEZİ: sinyal defteri, grafik, karne (tam ekran pencere) =========================== */
  // Kaynak: PRO (prSin) ve Ateşleme (rdSin) sinyalleri, radarın indirdiği 1 saatlik mumlar (rd.coin), canlı fiyat (msFiyat).
  // Her coin, aynı tarayıcıda süresi dolmadan gelen tekrar sinyalleriyle TEK satırda izlenir: ilk bulunduğu saat ve fiyat, sonrası.
  // Durum mumlarla hesaplanır: +%100 hedef / −%30 / süre (PRO 14 gün, Ateşleme 7 gün); aynı mumda ikisi birden olursa önce −%30
  // sayılır (kötümser). Yalnız izleme ve kâğıt üstünde kayıt: emir yok.
  var TM_H = { PRO: 336, ATES: 168 }, TM_AD = { PRO: 'Uyanan Alpha PRO', ATES: 'Ateşleme v2' }, TM_GUC = { 'PRO-A': 2, 'PRO-B': 1, P4: 3, P3: 2, P2: 1 };
  var TM_DUR = { takip: ['Takipte', 'izl'], x2: ['×2 oldu', 'x2'], stop: ['−%30 kesildi', 'st'], sure: ['Süresi doldu', 'sr'] };
  var TM_DILIM = { P2: 'üst %5', P3: 'üst %1', P4: 'üst %0,5' }, TM_AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  var TM_LOGO = '<svg class="tm-logo" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="4.2" opacity=".55"/><path d="M10 10 16 4.5"/><circle cx="13.6" cy="7.6" r="1.3" class="d"/></svg>';
  var tm = { lw: null, lwYok: false, e: null, gor: 'defter', tar: 'HEPSI', suz: 'HEPSI', sirala: 'bulundu', ters: true, sec: '', ara: '', imza: '', satir: [], cizT: 0, kur: '', gr: null, fare: null, raf: 0 };

  /** sinyal saatinden (i) sonraki en çok H mum: tepe, dip, ilk olay (×2 ya da −%30; aynı mumda ikisi birden → −%30) */
  function tmSonuc(D, i, c, H) {
    var son = D.say - 1, bit = Math.min(son, i + H), o = { tepe: 1, dip: 1, tepeT: D.t[i], dipT: D.t[i], olay: '', olayT: 0 };
    for (var k = i + 1; k <= bit; k++) {
      var hi = D.h[k] / c, lo = D.l[k] / c;
      if (hi > o.tepe) { o.tepe = hi; o.tepeT = D.t[k]; }
      if (lo < o.dip) { o.dip = lo; o.dipT = D.t[k]; }
      if (!o.olay) { if (lo <= 0.7) { o.olay = 'stop'; o.olayT = D.t[k]; } else if (hi >= 2) { o.olay = 'x2'; o.olayT = D.t[k]; } }
    }
    o.saat = Math.max(0, Math.min(son - i, H)); o.durum = o.olay || (son - i >= H ? 'sure' : 'takip');
    return o;
  }
  /** P: PRO sinyalleri, A: Ateşleme sinyalleri; veri(s) → mumlar (rdD biçimi) ya da null; fiyat(base) → canlı fiyat ya da NaN */
  function tmSatirlar(P, A, veri, fiyat) {
    var R = [];
    [['PRO', P], ['ATES', A]].forEach(function (z) {
      var tar = z[0], L = (z[1] || []).slice().sort(function (a, b) { return a.t - b.t; });
      L.forEach(function (S) {
        if (S.veriYok || !(S.c > 0)) return;
        var r = null; for (var q = R.length - 1; q >= 0; q--) { var y = R[q]; if (y.tar === tar && y.s === S.s && S.t < y.t + TM_H[tar] * 3600) { r = y; break; } }
        if (r) { if (S.t === r.t) { if ((TM_GUC[S.k] || 0) > (TM_GUC[r.k] || 0)) { r.k = S.k; r.p = S.p; } } else r.tekrar.push({ k: S.k, t: S.t, c: S.c }); return; }
        R.push({ id: tar + ':' + S.s + ':' + S.t, tar: tar, s: S.s, base: S.base || S.s.replace(/USDT$/, ''), pz: S.pz, k: S.k, t: S.t, c: S.c, p: S.p, alpha: S.alpha, zirve: S.tepe90, r24: S.r24, vz72: S.vz72, vk3: S.vk3, canli: S.canli, g: S.g || null, tekrar: [] });
      });
    });
    R.forEach(function (r) { var D = null, p = NaN; try { D = veri(r.s); p = fiyat(r.base); } catch (e) { /* */ } tmHesap(r, D, p); });
    return R;
  }
  function tmHesap(r, D, p) {
    var i = D && D.say ? rdBul(D.t, r.t) : -1; r.i = i; r.D = i >= 0 ? D : null;
    if (i >= 0) {
      var o = tmSonuc(D, i, r.c, TM_H[r.tar]); for (var k in o) r[k] = o[k];
      r.son = p > 0 ? p : D.c[D.say - 1];
      if (!isFinite(r.r24) && i >= 24) r.r24 = D.c[i] / D.c[i - 24] - 1;
      if (!(r.zirve > 0)) { var z = 0; for (var q = i; q >= 0 && D.t[q] >= r.t - 90 * 86400; q--) z = Math.max(z, D.h[q]); if (z > 0) r.zirve = r.c / z; }
      r.tekrar.forEach(function (x) { x.i = rdBul(D.t, x.t); });
    } else {
      // mumlar yoksa (Tarama kapalı ya da coin listeden çıktı): sinyalin kendi kaydındaki gidişat
      var g = r.g || {}; r.yaklasik = true; r.tepe = g.tepe; r.dip = g.dip; r.saat = isFinite(g.saat) ? g.saat : NaN; r.son = p > 0 ? p : r.c * g.simdi;
      // ikisi de olduysa sıra bilinmez: Ateşleme kaydındaki yön yarışı (yr = 1: önce yukarı) yoksa kötümser (önce −%30)
      var x2 = g.tepe >= 2, st = g.dip <= 0.7;
      r.durum = x2 && st ? (g.yr === 1 ? 'x2' : 'stop') : x2 ? 'x2' : st ? 'stop' : g.bitti ? 'sure' : 'takip';
    }
    r.simdi = r.son / r.c; r.gec = r.r24 > 0.5;
  }

  /* ---------- biçim ---------- */
  function tmYz(x, d) { if (!isFinite(x)) return '–'; var a = Math.abs(x * 100); return (x > 0.0005 ? '+' : x < -0.0005 ? '−' : '') + '%' + a.toFixed(d === undefined ? (a >= 100 ? 0 : 1) : d).replace('.', ','); }
  function tmIki(n) { return ('0' + n).slice(-2); }
  function tmTarih(t) { var d = new Date(t * 1000); return tmIki(d.getDate()) + '.' + tmIki(d.getMonth() + 1) + ' ' + tmIki(d.getHours()) + ':' + tmIki(d.getMinutes()); }
  function tmOnce(t) { var s = Math.max(0, Math.round((simdi() / 1000 - t) / 3600)); return s < 24 ? s + ' sa önce' : Math.floor(s / 24) + ' gün ' + (s % 24) + ' sa önce'; }
  function tmRenk(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return 'hsl(' + h + ',' + (T.acik ? '32%,46%' : '36%,40%') + ')'; }
  function tmAv(r, b) { return '<span class="tm-av' + (b ? ' b' : '') + '" style="background:' + tmRenk(r.s) + '">' + kac(String(r.base).slice(0, 2)) + '</span>'; }
  function tmRozet(r) { return '<span class="tm-rz ' + (r.tar === 'ATES' ? 'at' : r.k === 'PRO-A' ? 'pa' : 'pb') + '">' + (r.tar === 'ATES' ? 'ATEŞ ' + kac(r.k) : kac(r.k)) + '</span>'; }
  function tmDurum(r) { var d = TM_DUR[r.durum] || TM_DUR.takip; return '<span class="tm-d ' + d[1] + '">' + d[0] + '</span>'; }
  function tmMcap(m) { return !(m > 0) ? '–' : m >= 1e9 ? '$' + (m / 1e9).toFixed(2).replace('.', ',') + ' Mr' : m >= 1e6 ? '$' + (m / 1e6).toFixed(1).replace('.', ',') + ' M' : '$' + Math.round(m / 1e3) + ' B'; }
  function tmFy(p) { return isFinite(p) && p > 0 ? masaPx(p) : '–'; }
  function tmImza() { return [rd.hesapKap, pr.hesapKap, rdSin.length, prSin.length, Math.floor(simdi() / 30000), T.mod, T.bull, ui.masa.tara ? 1 : 0].join('|'); }
  function tmHepsi() { return tmSatirlar(prSin, rdSin, function (s) { var C = rd.coin[s]; return C && C.ham.length ? rdD(C) : null; }, msFiyat); }

  /* ---------- görünen satırlar ---------- */
  function tmGorunen(R) {
    var A = R.filter(function (r) { return (tm.tar === 'HEPSI' || r.tar === tm.tar) && (tm.suz === 'HEPSI' || r.durum === tm.suz) && (!tm.ara || (r.base + ' ' + r.s).toLowerCase().indexOf(tm.ara) >= 0); });
    var f = { coin: function (r) { return r.base; }, bulundu: function (r) { return r.t; }, simdi: function (r) { return r.simdi; }, tepe: function (r) { return r.tepe; }, durum: function (r) { return r.durum === 'takip' ? r.saat / TM_H[r.tar] : 2 + ['x2', 'stop', 'sure'].indexOf(r.durum); } }[tm.sirala] || function (r) { return r.t; };
    var deg = function (r) { var x = f(r); return typeof x === 'number' && !isFinite(x) ? -Infinity : x; };
    return A.sort(function (a, b) { var x = deg(a), y = deg(b); return ((x < y ? -1 : x > y ? 1 : 0) || a.t - b.t) * (tm.ters ? -1 : 1); });
  }

  /* ---------- HTML parçaları ---------- */
  function tmUstHtml(R) {
    var say = function (t) { return R.filter(function (r) { return t === 'HEPSI' || r.tar === t; }).length; }, N = rd.liste ? rd.liste.length : 0, calis = ui.masa.tara && rd.hesapKap;
    return '<div class="tm-marka">' + TM_LOGO + '<b>Tarama Merkezi</b></div>' +
      '<div class="tm-gor">' + [['defter', 'Sinyal defteri'], ['karne', 'Karne']].map(function (x) { return '<button data-tm="gor" data-v="' + x[0] + '" class="' + (tm.gor === x[0] ? 'ac' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><i class="tm-ayr"></i>' +
      (tm.gor === 'defter' ? '<div class="tm-seg">' + [['HEPSI', 'Hepsi', ''], ['PRO', '<span class="tm-gz">Uyanan Alpha </span>PRO', 'pa'], ['ATES', 'Ateşleme<span class="tm-gz"> v2</span>', 'at']].map(function (x) { return '<button data-tm="tar" data-v="' + x[0] + '" class="' + (tm.tar === x[0] ? 'ac' : '') + '">' + (x[2] ? '<i class="tm-n ' + x[2] + '"></i>' : '') + x[1] + '<em>' + say(x[0]) + '</em></button>'; }).join('') + '</div>' : '') +
      '<span class="tm-bosluk"></span><div class="tm-durum"><i class="tm-nabiz' + (calis ? '' : ' dur') + '"></i>' + (!ui.masa.tara ? 'Tarama kapalı' : calis ? 'Çalışıyor' : 'Hazırlanıyor') + '<span class="tm-uz"> · <b>' + N + '</b> vadeli · dipte <b>' + (pr.hesapKap ? pr.dipteN : '–') + '</b></span><span> · <span class="tm-gz">yeni saat </span><b class="tm-dz">' + msKalan() + '</b><span class="tm-gz"> sonra</span></span></div>' +
      '<button class="tm-x" data-tm="kapat" title="Kapat (Esc)">' + svg('<path d="M4 4l8 8M12 4l-8 8"/>') + '</button>';
  }
  function tmKpiHtml(L) {
    var n = function (d) { return L.filter(function (r) { return r.durum === d; }).length; };
    var T2 = L.map(function (r) { return r.tepe - 1; }).filter(function (x) { return isFinite(x); }).sort(function (a, b) { return a - b; }), m = T2.length;
    var med = m ? (m % 2 ? T2[(m - 1) / 2] : (T2[m / 2 - 1] + T2[m / 2]) / 2) : NaN, ilk = L.reduce(function (a, r) { return Math.min(a, r.t); }, Infinity);
    return '<div class="tm-k"><em><i class="tm-n izl"></i>Takipte</em><b>' + n('takip') + '<small>coin</small></b></div>' +
      '<div class="tm-k"><em>×2 oldu</em><b class="ar">' + n('x2') + '<small>/ ' + L.length + '</small></b></div>' +
      '<div class="tm-k"><em>−%30 kesildi</em><b class="az">' + n('stop') + '<small>/ ' + L.length + '</small></b></div>' +
      '<div class="tm-k"><em>Bulunduktan sonra tepe</em><b class="' + (med >= 0 ? 'ar' : 'az') + '">' + tmYz(med) + '<small>ortanca</small></b></div>' +
      '<div class="tm-k tm-not">' + svg('<circle cx="8" cy="8" r="6.3"/><path d="M8 5v3.6M8 11v.2"/>') + '<span>Burada tarayıcının bulduğu coinler izlenir' + (isFinite(ilk) ? ' (ilk kayıt <b>' + tmTarih(ilk + 3600).slice(0, 5) + '</b>)' : '') + '. Bu sayılar kanıt değildir; tarayıcının asıl sınavı <b>Karne</b>’deki mühürlü kayıttadır.</span></div>';
  }
  function tmCipHtml(L) {
    var n = function (d) { return d === 'HEPSI' ? L.length : L.filter(function (r) { return r.durum === d; }).length; };
    return [['HEPSI', 'Hepsi', ''], ['takip', 'Takipte', 'izl'], ['x2', '×2 oldu', 'x2'], ['stop', '−%30 kesildi', 'st'], ['sure', 'Süresi doldu', 'sr']].map(function (x) {
      return '<button data-tm="suz" data-v="' + x[0] + '" class="' + (tm.suz === x[0] ? 'ac' : '') + '">' + (x[2] ? '<i class="tm-n ' + x[2] + '"></i>' : '') + x[1] + '<em>' + n(x[0]) + '</em></button>';
    }).join('');
  }
  /** bulunduktan sonraki kapanışlar (ufuk boyunca ölçekli), giriş çizgisi kesikli */
  function tmSpark(r) {
    if (!r.D) return '<span class="tm-yok">mum yok</span>';
    var D = r.D, H = TM_H[r.tar], b = Math.min(D.say - 1, r.i + H), xs = [];
    for (var k = r.i; k <= b; k++) xs.push(D.c[k] / r.c);
    var w = 96, h = 30, lo = Math.min(0.85, Math.min.apply(null, xs)), hi = Math.max(1.15, Math.max.apply(null, xs)), lL = Math.log(lo), lH = Math.log(hi);
    var X = function (k) { return (k / H * (w - 3) + 1).toFixed(1); }, Y = function (v) { return (h - 2 - (Math.log(v) - lL) / (lH - lL) * (h - 4)).toFixed(1); };
    var d = xs.map(function (v, k) { return (k ? 'L' : 'M') + X(k) + ' ' + Y(v); }).join(''), son = xs[xs.length - 1], sn = son >= 1 ? 'ar' : 'az';
    return '<svg class="tm-sp ' + sn + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '"><path class="b" d="M1 ' + Y(1) + 'H' + (w - 1) + '"/><path class="a" d="' + d + 'L' + X(xs.length - 1) + ' ' + Y(1) + 'L1 ' + Y(1) + 'Z"/><path class="c" d="' + d + '"/><circle cx="' + X(xs.length - 1) + '" cy="' + Y(son) + '" r="2.2"/></svg>';
  }
  function tmSatirHtml(r) {
    var hk = TM_HIK[r.s], kat = hk && hk[1] && hk[1][0];
    var etk = tmRozet(r) + (r.alpha ? '<span class="tm-e al">Alpha</span>' : '') + (r.gec ? '<span class="tm-e uy" title="Bulunmadan önceki 24 saatte ' + tmYz(r.r24, 0) + ' koşmuştu">geç</span>' : kat ? '<span class="tm-e">' + kac(kat) + '</span>' : '');
    var durum = r.durum === 'takip' && isFinite(r.saat) ? '<div class="tm-il"><small>' + r.saat + ' / ' + TM_H[r.tar] + ' sa</small><i><u style="width:' + (100 * r.saat / TM_H[r.tar]).toFixed(0) + '%"></u></i></div>' : tmDurum(r);
    return '<div class="tm-s' + (r.id === tm.sec ? ' ac' : '') + '" data-tm="sec" data-v="' + kac(r.id) + '">' +
      '<div class="tm-coin">' + tmAv(r) + '<div><b>' + kac(r.base) + '</b><span>' + etk + '</span></div></div>' +
      '<div class="tm-zm"><b>' + tmTarih(r.t + 3600) + '</b><small>@ ' + tmFy(r.c) + '</small></div>' +
      '<div class="tm-sag"><b class="tm-m">' + tmFy(r.son) + '</b><small class="' + (r.simdi >= 1 ? 'ar' : 'az') + '">' + tmYz(r.simdi - 1) + '</small></div>' +
      '<div class="tm-sag"><b class="ar">' + tmYz(r.tepe - 1, r.tepe >= 2 ? 0 : 1) + '</b><small class="az">' + tmYz(r.dip - 1) + '</small></div>' +
      '<div class="tm-gid">' + tmSpark(r) + '</div><div>' + durum + '</div></div>';
  }
  function tmTabloHtml(A) {
    var ok = function (k) { return tm.sirala === k ? (tm.ters ? ' ↓' : ' ↑') : ''; }, bas = function (k, ad, s) { return '<span data-tm="sirala" data-v="' + k + '"' + (s ? ' class="' + s + '"' : '') + '>' + ad + ok(k) + '</span>'; };
    var h = '<div class="tm-s tm-b">' + bas('coin', 'Coin') + bas('bulundu', 'Bulundu · giriş') + bas('simdi', 'Şimdi', 'tm-sag') + bas('tepe', 'Tepe · dip', 'tm-sag') + '<span class="tm-gid">Gidişat</span>' + bas('durum', 'Durum') + '</div>';
    if (!A.length) return h + '<div class="tm-bos">' + (tm.satir.length ? 'Bu süzgeçte coin yok.' : ui.masa.tara ? 'Henüz sinyal yok. Tarayıcılar her saat kapanışında bütün vadeli piyasaya bakar; bir coin bulununca burada izlenmeye başlar.' : 'Tarama kapalı. Sağdaki Tarama panelinden açın.') + '</div>';
    return h + A.map(tmSatirHtml).join('');
  }
  function tmNeden(r) {
    var N = [], zr = r.zirve > 0 ? '90 günlük zirvesinin <b>%' + Math.round((1 - r.zirve) * 100) + '</b> altında' : '';
    if (r.tar === 'PRO') {
      if (zr) N.push(['', '<b>Dipte bekliyor:</b> fiyat ' + zr]);
      N.push(['', '<b>Uyanma puanı (P↑) ' + tmYz(r.p) + '</b> · ' + (r.k === 'PRO-A' ? 'taranan bütün saatlerin en üst binde biri' : 'taranan bütün saatlerin en üst %0,5’i')]);
      if (isFinite(r.vz72)) N.push(['', 'Son 3 günde hacim normalden <b>' + (r.vz72 >= 0 ? 'yüksek' : 'düşük') + '</b> (sağlam z ' + r.vz72.toFixed(1).replace('.', ',') + ')']);
    } else {
      N.push(['', '<b>Ateşleme puanı ' + (TM_DILIM[r.k] || r.k) + '</b> (' + kac(r.k) + ')' + (isFinite(r.vk3) ? ' · son 3 saatte hacim normalin <b>' + r.vk3.toFixed(1).replace('.', ',') + ' katı</b>' : '')]);
      if (zr) N.push(['', 'Fiyat ' + zr]);
    }
    if (isFinite(r.r24)) N.push([r.gec ? 'uy' : '', 'Bulunmadan önceki 24 saatte <b>' + tmYz(r.r24) + '</b>' + (r.gec ? ' — <b>hareket başlamışken bulundu (geç)</b>' : r.r24 < 0.1 ? ' · henüz koşmamış' : '')]);
    if (r.tekrar.length) N.push(['', 'Aynı coinde <b>' + r.tekrar.length + ' tekrar sinyal</b>: ' + r.tekrar.slice(0, 4).map(function (x) { return kac(x.k) + ' ' + tmTarih(x.t + 3600); }).join(', ') + (r.tekrar.length > 4 ? '…' : '')]);
    return N.map(function (x) { return '<div><i class="' + x[0] + '"></i><span>' + x[1] + '</span></div>'; }).join('');
  }
  function tmHikaye(r) {
    var hk = TM_HIK[r.s], C = rd.coin[r.s], bas = C && C.meta ? C.meta.bas : 0, h = '';
    if (hk && hk[1] && hk[1].length) h += '<div class="tm-kat">' + hk[1].map(function (k) { return '<span>' + kac(k) + '</span>'; }).join('') + '</div>';
    var b = [];
    if (hk && hk[3] > 0) b.push('Piyasa değeri <b>' + tmMcap(hk[3]) + '</b>' + (hk[4] ? ' · sıra <b>#' + hk[4] + '</b>' : '') + (hk[5] ? ' · dolaşımda <b>%' + Math.round(hk[5] * 100) + '</b>' : '') + ' <small>(' + kac(TM_HIK_T.slice(8, 10) + ' ' + TM_AY[+TM_HIK_T.slice(5, 7) - 1]) + ')</small>');
    if (bas) { var d = new Date(bas * 1000); b.push('Binance vadeliye geliş <b>' + d.getDate() + ' ' + TM_AY[d.getMonth()] + ' ' + d.getFullYear() + '</b>' + (hk && hk[2] ? ' · ağ <b>' + kac(hk[2]) + '</b>' : '')); }
    if (!b.length && !h) return '<div class="tm-bil">Bu coin için hikâye kaydı yok.</div>';
    return h + '<div class="tm-bil">' + b.join('<br>') + '</div>';
  }
  function tmDetayHtml(r) {
    var hk = TM_HIK[r.s], olay = r.durum === 'x2' ? ['×2 oldu', tmTarih(r.olayT + 3600), 'ar'] : r.durum === 'stop' ? ['−%30 kesildi', tmTarih(r.olayT + 3600), 'az'] : r.durum === 'sure' ? ['Süresi doldu', TM_H[r.tar] / 24 + '. gün', ''] : ['Kalan süre', isFinite(r.saat) ? TM_H[r.tar] - r.saat + ' saat' : '–', ''];
    return '<div class="tm-db">' + tmAv(r, 1) + '<div class="tm-da"><h2>' + kac(r.base) + tmRozet(r) + tmDurum(r) + '</h2><div>' + kac(hk ? hk[0] : r.s) + ' · ' + TM_AD[r.tar] + (r.alpha ? ' · <b class="al">Binance Alpha</b>' : '') + '</div></div>' +
      '<div class="tm-df"><b class="tm-m">' + tmFy(r.son) + '</b><span class="' + (r.simdi >= 1 ? 'ar' : 'az') + '">' + tmYz(r.simdi - 1) + '</span><small>bulunduğundan beri</small></div>' +
      (r.pz ? '<button class="tm-git" data-tm="git" data-v="' + kac(r.pz) + '" title="Ana grafikte aç">' + svg('<path d="M2.5 13.5 6 9l2.5 2.5L13.5 5"/><path d="M10 5h3.5v3.5"/>') + '<span class="tm-gz">Grafikte aç</span></button>' : '') + '</div>' +
      '<div class="tm-oz"><div><small>Bulundu</small><b>' + tmTarih(r.t + 3600) + '</b><em class="tm-m">@ ' + tmFy(r.c) + '</em></div>' +
      '<div><small>Tepe</small><b class="ar">' + tmYz(r.tepe - 1) + '</b><em>' + (r.tepeT ? tmTarih(r.tepeT + 3600) : '–') + '</em></div>' +
      '<div><small>Dip</small><b class="az">' + tmYz(r.dip - 1) + '</b><em>' + (r.dipT ? tmTarih(r.dipT + 3600) : '–') + '</em></div>' +
      '<div><small>' + olay[0] + '</small><b class="' + olay[2] + '">' + olay[1] + '</b><em>hedef ×2 · stop −%30</em></div></div>' +
      '<div class="tm-gr"></div>' +
      '<div class="tm-atif">Grafik: TradingView Lightweight Charts™ · <a href="https://www.tradingview.com/" target="_blank" rel="noopener">tradingview.com</a></div>' +
      '<div class="tm-alt"><div><h4>Neden bulundu</h4><div class="tm-nd">' + tmNeden(r) + '</div></div><div><h4>Hikâyesi</h4>' + tmHikaye(r) + '</div></div>';
  }
  /** küçük panelin "Takip" sekmesi: en yeni izlenenler; tıklayınca Tarama Merkezi o coinle açılır */
  function tmMiniHtml(R) {
    R = R || tmHepsi(); var A = R.slice().sort(function (a, b) { return (a.durum === 'takip' ? 0 : 1) - (b.durum === 'takip' ? 0 : 1) || b.t - a.t; }), n = function (d) { return R.filter(function (r) { return r.durum === d; }).length; };
    var h = '<div class="tm-mo"><span><b>' + n('takip') + '</b> takipte</span><span class="ar"><b>' + n('x2') + '</b> ×2</span><span class="az"><b>' + n('stop') + '</b> −%30</span><span><b>' + n('sure') + '</b> süresi doldu</span></div>';
    if (!A.length) h += '<div class="ac">Henüz izlenen coin yok. PRO ya da Ateşleme bir coin bulunca burada izlenmeye başlar.</div>';
    A.slice(0, 12).forEach(function (r) {
      h += '<button class="tm-mini" data-tmac="' + kac(r.id) + '" title="Tarama Merkezi’nde aç">' + tmAv(r) + '<span class="a"><b>' + kac(r.base) + '</b>' + tmRozet(r) + (r.gec ? '<i class="tm-e uy">geç</i>' : '') + '<small>' + tmTarih(r.t + 3600) + ' · @ ' + tmFy(r.c) + '</small></span><span class="z"><b class="' + (r.simdi >= 1 ? 'ar' : 'az') + '">' + tmYz(r.simdi - 1) + '</b>' + (r.durum === 'takip' ? '<small>tepe ' + tmYz(r.tepe - 1) + '</small>' : tmDurum(r)) + '</span></button>';
    });
    return h + (A.length > 12 ? '<div class="ac">+' + (A.length - 12) + ' coin daha: hepsi Tarama Merkezi’nde.</div>' : '');
  }

  /* ---------- karne ---------- */
  function tmKarneHtml() {
    var bar = function (et, v, kat, taban) { return '<div class="tm-bar"><span>' + et + '</span><i><u class="' + (taban ? 'tb' : '') + '" style="width:' + Math.min(100, v / 0.35 * 100).toFixed(1) + '%"></u></i><b>%' + (v * 100).toFixed(1).replace('.', ',') + (kat ? '<small>' + kat + '</small>' : '') + '</b></div>'; };
    var kayit = function (L, kural, n, olcut, metin) {
      var K = L.filter(function (S) { return S.k === kural; }), B = K.filter(function (S) { return S.bitti && !S.veriYok && S.g; }), m = B.length;
      return '<div class="tm-hip"><div><b>' + kac(kural) + ' · ' + olcut + '</b> — ' + metin + '</div><div class="tm-hp"><small>' + m + ' / ' + n + ' sonuç</small><small>' + K.length + ' sinyal kayıtlı</small><i><u style="width:' + Math.min(100, 100 * m / n).toFixed(1) + '%"></u></i></div></div>';
    };
    var PL = prSin.filter(function (S) { return S.t >= PR_MUHUR; }), RL = rdSin.filter(function (S) { return S.t >= RD_MUHUR; });
    var h = '<div class="tm-kk"><h3><i class="tm-n pa"></i>Uyanan Alpha PRO</h3><p>Dipte bekleyen (zirvesinden çok düşmüş, son günlerde koşmamış) coinlerde hacmin uyanmasını arar. Ölçü: <b>14 günde ×2</b>.</p>' +
      '<h5><span>Mühürlü geçmiş sınav · Haziran–Kasım 2026</span><span>14 günde ×2</span></h5>' + bar('Rastgele dipteki coin', 0.0202, '', 1) + bar('<b>PRO-B</b> · üst %0,5', 0.084, '4,2 kat') + bar('<b>PRO-A</b> · üst binde 1', 0.136, '6,7 kat') +
      '<div class="tm-snc"><i class="o">!</i><span><b>Kâr testi sınırda geçti:</b> PRO-A’da +%100 hedef / −%30 stop / 14 gün işlemi ortalama <b>+%7,2</b> (t 2,01). %21’i önce −%30 düştü. Bu dönem daha önce bir kez bakılmış dönemdi; asıl karar ileriye kayıtta.</span></div>' +
      '<h5><span>İleriye kayıt · mühür ' + tmTarih(PR_MUHUR) + '</span><span>karar sayısı</span></h5>' +
      kayit(PL, 'PRO-A', 100, 'kâr', 'ortalama işlem sonucu sıfırın üstünde ve t ≥ 2') + kayit(PL, 'PRO-A', 60, 'isabet', '14 günde ×2 oranı, rastgele dipteki coinin en az 4 katı') + kayit(PL, 'PRO-A', 60, 'bıçak', 'önce −%30 düşen en çok %30') +
      '<div class="tm-snc"><i class="b">i</i><span>Çubuklar bu tarayıcının kendi kaydıdır (aynı kurallar). Resmî karar bilgisayardaki mühürlü defterde verilir (<b>npm run pro:surekli</b>); ilk sonuçlar mühürden 14 gün sonra gelir.</span></div></div>';
    h += '<div class="tm-kk"><h3><i class="tm-n at"></i>Ateşleme v2</h3><p>Bütün vadeli kontratları puanlar; puanı en üstte olanı işaretler. Çoğu zaman <b>hareket başlamışken</b> bulur. Ölçü: <b>7 günde ×2</b>.</p>' +
      '<h5><span>Mühürlü geçmiş sınav · Haziran–Kasım 2026</span><span>7 günde ×2</span></h5>' + bar('Rastgele coin', 0.0146, '', 1) + RD_SINAV.map(function (x) { return bar('<b>' + x[0].split(' · ')[0] + '</b> · ' + x[0].split(' · ')[1], x[1] / 100, x[2].toFixed(1).replace('.', ',').replace(',0', '') + ' kat'); }).join('') +
      '<div class="tm-snc"><i class="k">✕</i><span><b>İsabet yüksek, kazanç yok:</b> P2’de 7 gün tutunca ortalama <b>−%4,8</b>, P4’te <b>−%19,3</b>. Coin sık sık ×2 oluyor ama bulunduğu an çoğu zaman tepeye yakın.</span></div>' +
      '<h5><span>İleriye kayıt · mühür ' + tmTarih(RD_MUHUR) + '</span><span>karar sayısı</span></h5>' +
      kayit(RL, 'P3', 40, 'isabet', '7 günde ×2 en az %10 ve rastgelenin en az 5 katı') + kayit(RL, 'P3', 60, 'kâr', '+%50 / −%33 / 7 gün işlemi ortalaması sıfırın üstünde ve t ≥ 2') + kayit(RL, 'P4', 40, 'kâr', 'aynı kâr ölçütü') +
      '<div class="tm-snc"><i class="b">i</i><span>Resmî karar bilgisayardaki mühürlü defterde (<b>npm run radar:surekli</b>); ilk sonuçlar mühürden 7 gün sonra gelir.</span></div></div>';
    return h;
  }

  /* ---------- büyük grafik: TradingView Lightweight Charts™ (gömülü, lwc.js); kurulamazsa aşağıdaki tuval çizimi ---------- */
  function tmRgba(hex, a) { var h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); var n = parseInt(h, 16); return h.length === 6 && isFinite(n) ? 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')' : hex; }
  function tmLwSil() { if (tm.lw) { try { tm.lw.chart.remove(); } catch (e) { /* */ } tm.lw = null; } }
  function tmGrafik(r) {
    var kap = tm.e && tm.e.querySelector('.tm-gr'); if (!kap) { tm.gr = null; return; }
    if (r.D && !tm.lwYok) { try { if (tmGrafikLwc(r, kap)) { tm.gr = null; return; } } catch (e) { tm.lwYok = true; tmLwSil(); kap.innerHTML = ''; } }
    tmTuval(r);
  }
  /** üst sol lejant (TradingView gibi): imlecin altındaki mumun A Y D K'si, girişe göre fark; imleç yoksa son mum */
  function tmLejant(t) {
    var G = tm.lw; if (!G || !G.lej || !G.r || !G.r.D) return; var r = G.r, D = r.D, k = t === null || t === undefined ? D.say - 1 : rdBul(D.t, t - G.tz);
    var bas = '<b>' + kac(r.base) + '</b><span class="tm-ls">1 saat · Binance vadeli</span>';
    if (k < 0) { G.lej.innerHTML = bas + '<span class="tm-ls">gelecek · ' + TM_AD[r.tar] + ' ' + TM_H[r.tar] / 24 + ' günlük takip süresi</span>'; return; }
    var gz = D.c[k] / r.c - 1, up = D.c[k] >= D.o[k];
    G.lej.innerHTML = bas + '<span>A <i>' + tmFy(D.o[k]) + '</i> Y <i>' + tmFy(D.h[k]) + '</i> D <i>' + tmFy(D.l[k]) + '</i> K <i class="' + (up ? 'ar' : 'az') + '">' + tmFy(D.c[k]) + '</i></span>' +
      (k >= r.i ? '<span>girişe göre <b class="' + (gz >= 0 ? 'ar' : 'az') + '">' + tmYz(gz) + '</b>' + (k > r.i ? ' · bulunduktan ' + (k - r.i) + ' sa sonra' : ' · bulunduğu mum') + '</span>' : '<span class="tm-ls">bulunmadan ' + (r.i - k) + ' sa önce</span>');
  }
  function tmGrafikLwc(r, kap) {
    var LW = tmLwc(); if (!LW || !LW.createChart) return false;
    var D = r.D, i0 = r.i, son = D.say - 1, H = TM_H[r.tar], ufuk = i0 + H, a = Math.max(0, i0 - 240), tz = -new Date().getTimezoneOffset() * 60, tema = T.mod + T.bull + T.bear, k;
    if (!(tm.lw && tm.lw.id === r.id && tm.lw.kap === kap && tm.lw.tema === tema)) {
      tmLwSil(); kap.innerHTML = '';
      var alan = el('div', 'tm-lwc'), lej = el('div', 'tm-lej'); kap.appendChild(alan); kap.appendChild(lej);
      var cizgiR = tmRgba(T.soluk, 0.55), chart = LW.createChart(alan, {
        autoSize: true,
        layout: { background: { type: LW.ColorType.Solid, color: T.panel }, textColor: T.soluk, fontFamily: T.font, fontSize: 11, attributionLogo: true },
        grid: { vertLines: { color: T.cizgi2 }, horzLines: { color: T.cizgi2 } },
        rightPriceScale: { borderColor: T.cizgi, mode: LW.PriceScaleMode.Logarithmic, scaleMargins: { top: 0.1, bottom: 0.2 } },
        timeScale: { borderColor: T.cizgi, timeVisible: true, secondsVisible: false, rightOffset: 3 },
        crosshair: { mode: LW.CrosshairMode.Normal, vertLine: { color: cizgiR, labelBackgroundColor: T.panel2 }, horzLine: { color: cizgiR, labelBackgroundColor: T.panel2 } },
        localization: { locale: 'tr-TR', priceFormatter: tmFy }
      });
      var mum = chart.addSeries(LW.CandlestickSeries, { upColor: T.bull, downColor: T.bear, wickUpColor: T.bull, wickDownColor: T.bear, borderVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', formatter: tmFy, minMove: Math.pow(10, Math.floor(Math.log(r.c) / Math.LN10) - 4) } });
      var hac = chart.addSeries(LW.HistogramSeries, { priceScaleId: 'hacim', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
      chart.priceScale('hacim').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
      tm.lw = { chart: chart, mum: mum, hac: hac, isaret: LW.createSeriesMarkers(mum, []), id: r.id, kap: kap, tema: tema, cizgi: [], lej: lej, ilk: true, tz: tz };
      chart.subscribeCrosshairMove(function (p) { tmLejant(p && p.time !== undefined ? p.time : null); });
    }
    var G = tm.lw, md = [], hd = []; G.r = r;
    for (k = a; k <= son; k++) {
      var t = D.t[k] + tz, rk = D.c[k] >= D.o[k] ? T.bull : T.bear, o = { time: t, open: D.o[k], high: D.h[k], low: D.l[k], close: D.c[k] };
      if (k <= i0) { o.color = tmRgba(rk, 0.42); o.wickColor = tmRgba(rk, 0.42); } // bulunmadan öncesi soluk
      md.push(o); hd.push({ time: t, value: D.v[k], color: tmRgba(rk, k <= i0 ? 0.16 : 0.3) });
    }
    var bos = r.durum === 'takip' ? Math.max(0, Math.min(ufuk - son, Math.round((son - a) * 0.3))) : 0; // takip süresinin kalanı: boş gelecek
    for (k = 1; k <= bos; k++) md.push({ time: D.t[son] + tz + k * 3600 });
    G.mum.setData(md); G.hac.setData(hd);
    G.cizgi.forEach(function (c) { try { G.mum.removePriceLine(c); } catch (e) { /* */ } }); G.cizgi = [];
    var cz = function (p, renk, ad, stil) { G.cizgi.push(G.mum.createPriceLine({ price: p, color: renk, lineWidth: 1, lineStyle: stil, axisLabelVisible: true, title: ad })); };
    cz(r.c, T.amber, 'giriş', LW.LineStyle.Dashed); cz(r.c * 2, T.bull, '×2', LW.LineStyle.Dotted); cz(r.c * 0.7, T.bear, '−%30', LW.LineStyle.Dotted);
    var M = [{ time: D.t[i0] + tz, position: 'belowBar', color: T.amber, shape: 'arrowUp', text: 'Bulundu' }];
    r.tekrar.forEach(function (x) { if (x.i >= a) M.push({ time: D.t[x.i] + tz, position: 'belowBar', color: T.amber, shape: 'circle', size: 0.5 }); });
    var ti = rdBul(D.t, r.tepeT); if (r.tepe > 1.02 && ti > i0) M.push({ time: D.t[ti] + tz, position: 'aboveBar', color: T.bull, shape: 'arrowDown', text: 'tepe ' + tmYz(r.tepe - 1) });
    if (r.olayT) { var oi = rdBul(D.t, r.olayT); if (oi >= a) M.push({ time: D.t[oi] + tz, position: r.durum === 'x2' ? 'aboveBar' : 'belowBar', color: r.durum === 'x2' ? T.bull : T.bear, shape: 'circle', text: r.durum === 'x2' ? '×2' : '−%30' }); }
    M.sort(function (x, y) { return x.time - y.time; }); G.isaret.setMarkers(M);
    if (G.ilk) { G.ilk = false; G.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, i0 - a - 72), to: md.length + 1 }); }
    tmLejant(null);
    return true;
  }
  function tmTuval(r) {
    var kap = tm.e && tm.e.querySelector('.tm-gr'); if (!kap) { tm.gr = null; return; }
    if (!r.D) { kap.innerHTML = '<div class="tm-bos">' + (ui.masa.tara ? 'Bu coinin mumları henüz inmedi. Tarama açıkken ilk açılışta birkaç dakika sürer.' : 'Grafik için Tarama açık olmalı.') + '</div>'; tm.gr = null; return; }
    var cv = kap.querySelector('canvas'), ip = kap.querySelector('.tm-ip');
    if (!cv) {
      cv = el('canvas'); ip = el('div', 'tm-ip'); kap.appendChild(cv); kap.appendChild(ip);
      cv.addEventListener('mousemove', function (ev) { var b = cv.getBoundingClientRect(); tm.fare = { x: ev.clientX - b.left, y: ev.clientY - b.top }; if (!tm.raf) tm.raf = requestAnimationFrame(function () { tm.raf = 0; if (tm.gr) tmTuval(tm.gr.r); }); });
      cv.addEventListener('mouseleave', function () { tm.fare = null; if (tm.gr) tmTuval(tm.gr.r); });
    }
    var W2 = Math.round(kap.clientWidth), Hh = Math.round(kap.clientHeight), dpr = Math.min(2, W.devicePixelRatio || 1);
    if (W2 < 60 || Hh < 60) return;
    if (cv.width !== W2 * dpr || cv.height !== Hh * dpr) { cv.width = W2 * dpr; cv.height = Hh * dpr; cv.style.width = W2 + 'px'; cv.style.height = Hh + 'px'; }
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W2, Hh);
    var D = r.D, i0 = r.i, a = Math.max(0, i0 - 72), son = D.say - 1, H = TM_H[r.tar], ufuk = i0 + H, k;
    var bos = r.durum === 'takip' ? Math.max(0, Math.min(ufuk - son, Math.round((son - a) * 0.35))) : 0;
    var n = son - a + 1 + bos, sag = 92, ust = 30, alt = 22, pw = W2 - sag - 8, ph = Hh - alt - ust;
    var lo = Infinity, hi = 0; for (k = a; k <= son; k++) { lo = Math.min(lo, D.l[k]); hi = Math.max(hi, D.h[k]); }
    if (r.son > 0) { lo = Math.min(lo, r.son); hi = Math.max(hi, r.son); }
    lo = Math.min(lo, r.c * 0.7 * 0.97); var hedefIc = r.c * 2 <= hi * 1.6; if (hedefIc) hi = Math.max(hi, r.c * 2 * 1.03);
    var lL = Math.log(lo), lH = Math.log(hi * 1.02), F = T.font, M = T.mono;
    var X = function (q) { return 8 + (q - a + 0.5) * pw / n; }, Y = function (p) { return ust + (lH - Math.log(p)) / (lH - lL) * ph; }, cw = Math.max(1, pw / n * 0.68);
    tm.gr = { r: r, cv: cv, a: a, son: son, n: n, pw: pw, ust: ust, ph: ph, W: W2, Hh: Hh, X: X };
    var xs = X(i0), ETK = [];
    var etiket = function (y, renk, yazi, yr) { ETK.push([y, renk, yazi, yr]); };
    var yatay = function (p, renk, ad, kesik) { var y = Math.round(Y(p)) + 0.5; g.strokeStyle = renk; g.lineWidth = 1; g.setLineDash(kesik); g.beginPath(); g.moveTo(xs, y); g.lineTo(8 + pw, y); g.stroke(); g.setLineDash([]); etiket(y, renk, (ad ? ad + ' ' : '') + tmFy(p), T.ters); };
    // fiyat ızgarası (yuvarlak değerler; etiketlerle çakışanın yazısı gizlenir)
    var dolu = [r.c, r.son, r.c * 0.7].concat(hedefIc ? [r.c * 2] : []).map(Y), adim = Math.pow(10, Math.floor(Math.log(Math.max(1e-12, hi - lo) / 4) / Math.LN10)), izler = [];
    [1, 2, 2.5, 5, 10].some(function (m) { var s = adim * m; izler = []; for (var p = Math.ceil(lo / s) * s; p <= hi && izler.length < 40; p += s) izler.push(p); return izler.length <= 7; });
    g.font = '10.5px ' + M; g.textBaseline = 'middle'; g.textAlign = 'left';
    izler.forEach(function (p) { var y = Math.round(Y(p)) + 0.5; g.strokeStyle = T.cizgi2; g.lineWidth = 1; g.beginPath(); g.moveTo(8, y); g.lineTo(8 + pw, y); g.stroke(); if (dolu.some(function (d) { return Math.abs(d - y) < 17; })) return; g.fillStyle = T.soluk; g.fillText(tmFy(p), 8 + pw + 8, y); });
    // gün çizgileri ve tarihleri (sıkışırsa seyreltilir)
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '10.5px ' + F; var sonX = -1e9;
    for (k = a; k < a + n; k++) { var d = new Date((D.t[a] + (k - a) * 3600 + 3600) * 1000); if (d.getHours() !== 0 || X(k) - sonX < 52) continue; sonX = X(k); var xg = Math.round(X(k)) + 0.5; g.strokeStyle = T.cizgi2; g.beginPath(); g.moveTo(xg, ust); g.lineTo(xg, ust + ph); g.stroke(); g.fillStyle = T.soluk; g.fillText(d.getDate() + ' ' + TM_AY[d.getMonth()], xg, Hh - 6); }
    // bulunduktan sonraki bölge, kalan süre
    var bit = Math.min(X(son), X(Math.min(ufuk, a + n - 1)));
    var grd = g.createLinearGradient(0, ust, 0, ust + ph); grd.addColorStop(0, 'rgba(' + T.nRGB + ',.09)'); grd.addColorStop(1, 'rgba(' + T.nRGB + ',.02)'); g.fillStyle = grd; g.fillRect(xs, ust, Math.max(0, bit - xs), ph);
    if (bos > 0) {
      var x0 = X(son) + cw, x1 = X(a + n - 1); g.save(); g.beginPath(); g.rect(x0, ust, x1 - x0, ph); g.clip(); g.strokeStyle = 'rgba(' + T.nRGB + ',.14)'; for (var q = -ph; q < x1 - x0; q += 9) { g.beginPath(); g.moveTo(x0 + q, ust + ph); g.lineTo(x0 + q + ph, ust); g.stroke(); } g.restore();
      g.fillStyle = T.soluk; g.font = '11px ' + F; g.textAlign = 'center'; g.fillText('kalan ' + (ufuk - son) + ' sa', (x0 + x1) / 2, ust + ph - 10);
    }
    if (ufuk <= a + n - 1) { var xu = Math.round(X(ufuk)) + 0.5; g.setLineDash([2, 3]); g.strokeStyle = T.soluk; g.beginPath(); g.moveTo(xu, ust); g.lineTo(xu, ust + ph); g.stroke(); g.setLineDash([]); g.fillStyle = T.soluk; g.textAlign = 'center'; g.font = '10.5px ' + F; g.fillText(H / 24 + '. gün', xu, ust - 8); }
    // hedef ve stop
    if (r.c * 0.7 > Math.exp(lL)) yatay(r.c * 0.7, T.bear, '−%30', [3, 3]);
    if (hedefIc) yatay(r.c * 2, T.bull, '×2', [3, 3]); else { g.fillStyle = T.bull; g.font = '600 11px ' + F; g.textAlign = 'right'; g.fillText('×2 hedef ' + tmFy(r.c * 2) + ' ↑ (grafiğin üstünde)', 8 + pw - 4, ust - 10); }
    // mumlar (bulunmadan öncekiler soluk)
    for (k = a; k <= son; k++) {
      var up = D.c[k] >= D.o[k], x = X(k); g.globalAlpha = k > i0 ? 1 : 0.5; g.strokeStyle = g.fillStyle = up ? T.bull : T.bear;
      g.beginPath(); g.moveTo(Math.round(x) + 0.5, Y(D.h[k])); g.lineTo(Math.round(x) + 0.5, Y(D.l[k])); g.stroke();
      var y1 = Y(Math.max(D.o[k], D.c[k])), y2 = Y(Math.min(D.o[k], D.c[k])); g.fillRect(x - cw / 2, y1, cw, Math.max(1, y2 - y1));
    }
    g.globalAlpha = 1;
    yatay(r.c, T.amber, 'giriş', [5, 3]);
    // bulundu işareti
    var yb = Y(r.c); g.strokeStyle = T.amber; g.globalAlpha = 0.55; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(Math.round(xs) + 0.5, ust); g.lineTo(Math.round(xs) + 0.5, ust + ph); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    g.fillStyle = T.amber; g.beginPath(); g.arc(xs, yb, 5, 0, 7); g.fill(); g.strokeStyle = T.zemin; g.lineWidth = 2; g.stroke(); g.lineWidth = 1;
    g.font = '700 11px ' + F; var bt = 'BULUNDU ' + tmTarih(r.t + 3600), bw = g.measureText(bt).width + 14, bx = Math.min(Math.max(8, xs - bw / 2), 8 + pw - bw);
    g.fillStyle = T.amber; g.beginPath(); if (g.roundRect) g.roundRect(bx, ust - 24, bw, 18, 4); else g.rect(bx, ust - 24, bw, 18); g.fill(); g.fillStyle = T.ters; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(bt, bx + 7, ust - 14.5); g.textBaseline = 'alphabetic';
    // tekrar sinyalleri (yakın olanlar tek işarette)
    var obek = []; r.tekrar.forEach(function (x2) { if (!(x2.i >= a)) return; var o = obek[obek.length - 1]; if (o && x2.i - o.j1 <= 8) { o.j1 = x2.i; o.ad.push(x2.k); } else obek.push({ j0: x2.i, j1: x2.i, ad: [x2.k] }); });
    obek.forEach(function (o) { var xx = X(o.j0), en = Infinity; for (var j = o.j0; j <= o.j1; j++) en = Math.min(en, D.l[j]); var yy = Math.min(ust + ph - 16, Y(en) + 14); g.fillStyle = T.amber; g.beginPath(); g.moveTo(xx, yy - 6); g.lineTo(xx - 5, yy + 3); g.lineTo(xx + 5, yy + 3); g.closePath(); g.fill(); g.font = '600 10px ' + F; g.textAlign = 'center'; g.fillText('tekrar ' + o.ad.join('·'), xx, yy + 15); });
    // tepe ve olay
    var ti = rdBul(D.t, r.tepeT);
    if (r.tepe > 1.02 && ti >= a && ti <= son) { var tx = X(ti), ty = Y(D.h[ti]) - 8, tt = 'tepe ' + tmYz(r.tepe - 1), tyy = Math.max(ust + 10, ty - 4); g.font = '700 11px ' + F; g.textAlign = 'center'; var tw = g.measureText(tt).width + 8; g.fillStyle = 'rgba(' + T.zRGB + ',.85)'; g.fillRect(tx - tw / 2, tyy - 11, tw, 15); g.fillStyle = T.bull; g.fillText(tt, tx, tyy); g.beginPath(); g.arc(tx, ty + 6, 2.5, 0, 7); g.fill(); }
    if (r.olayT) { var oi = rdBul(D.t, r.olayT), oy = r.durum === 'x2' ? Y(r.c * 2) : Y(r.c * 0.7); if (oi >= a && oy > ust && oy < ust + ph) { g.strokeStyle = r.durum === 'x2' ? T.bull : T.bear; g.lineWidth = 2; g.beginPath(); g.arc(X(oi), oy, 6, 0, 7); g.stroke(); g.lineWidth = 1; } }
    // son fiyat
    var ys = Math.round(Y(r.son)) + 0.5, rs = r.simdi >= 1 ? T.bull : T.bear; g.strokeStyle = rs; g.globalAlpha = 0.6; g.setLineDash([1, 2]); g.beginPath(); g.moveTo(X(son), ys); g.lineTo(8 + pw, ys); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; etiket(ys, rs, tmFy(r.son), T.ters);
    // sağ eksen etiketleri üst üste binmesin: sırala, en az 20 piksel aralık
    ETK.sort(function (p, q2) { return p[0] - q2[0]; });
    for (k = 1; k < ETK.length; k++) if (ETK[k][0] < ETK[k - 1][0] + 20) ETK[k][0] = ETK[k - 1][0] + 20;
    for (k = ETK.length - 1; k >= 0; k--) { var sn = k === ETK.length - 1 ? ust + ph - 9 : ETK[k + 1][0] - 20; if (ETK[k][0] > sn) ETK[k][0] = sn; }
    g.font = '600 10.5px ' + F; g.textAlign = 'left'; g.textBaseline = 'middle';
    ETK.forEach(function (e2) { var w = Math.min(sag + 2, g.measureText(e2[2]).width + 10); g.fillStyle = e2[1]; g.beginPath(); if (g.roundRect) g.roundRect(8 + pw + 2, e2[0] - 9, w, 18, 3); else g.rect(8 + pw + 2, e2[0] - 9, w, 18); g.fill(); g.fillStyle = e2[3]; g.fillText(e2[2], 8 + pw + 7, e2[0] + 0.5); });
    g.textBaseline = 'alphabetic';
    // artı imleci ve ipucu
    var F2 = tm.fare;
    if (!F2 || F2.x < 8 || F2.x > 8 + pw || F2.y < ust || F2.y > ust + ph) { if (ip) ip.style.display = 'none'; return; }
    var ki = Math.round((F2.x - 8) / (pw / n) - 0.5) + a; if (ki > son) { if (ip) ip.style.display = 'none'; return; }
    g.strokeStyle = 'rgba(' + T.nRGB + ',.55)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(Math.round(X(ki)) + 0.5, ust); g.lineTo(Math.round(X(ki)) + 0.5, ust + ph); g.moveTo(8, Math.round(F2.y) + 0.5); g.lineTo(8 + pw, Math.round(F2.y) + 0.5); g.stroke(); g.setLineDash([]);
    var gz = D.c[ki] / r.c - 1;
    ip.innerHTML = '<div class="tz">' + tmTarih(D.t[ki] + 3600) + (ki > i0 ? ' · bulunduktan ' + (ki - i0) + ' sa sonra' : ki === i0 ? ' · BULUNDU' : '') + '</div>A <b>' + tmFy(D.o[ki]) + '</b> Y <b>' + tmFy(D.h[ki]) + '</b> D <b>' + tmFy(D.l[ki]) + '</b> K <b>' + tmFy(D.c[ki]) + '</b>' + (ki >= i0 ? '<div>girişe göre <b class="' + (gz >= 0 ? 'ar' : 'az') + '">' + tmYz(gz) + '</b></div>' : '');
    ip.style.display = 'block'; var px = F2.x + 16, py = F2.y + 14; if (px + ip.offsetWidth > W2 - 4) px = F2.x - ip.offsetWidth - 16; if (py + ip.offsetHeight > Hh - 4) py = F2.y - ip.offsetHeight - 10; ip.style.left = px + 'px'; ip.style.top = py + 'px';
  }

  /* ---------- pencere ---------- */
  function tmAc(sec) {
    if (sec) { tm.sec = sec; tm.suz = 'HEPSI'; tm.ara = ''; var tr = String(sec).split(':')[0]; if (tm.tar !== 'HEPSI' && tm.tar !== tr) tm.tar = 'HEPSI'; tm.gor = 'defter'; }
    modalAc('tm-pen', function (e) {
      tm.e = e; tm.kur = ''; tm.imza = ''; tm.fare = null;
      e.innerHTML = '<div class="tm-ust"></div><div class="tm-ic"></div>';
      e.addEventListener('click', tmTikla);
      e.addEventListener('keydown', function (ev) {
        if (ev.target && ev.target.tagName === 'INPUT') return;
        if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
        var A = tmGorunen(tm.satir), j = -1; A.forEach(function (r, q) { if (r.id === tm.sec) j = q; });
        var y = A[Math.max(0, Math.min(A.length - 1, j + (ev.key === 'ArrowDown' ? 1 : -1)))]; if (!y) return;
        ev.preventDefault(); ev.stopPropagation(); tm.sec = y.id; tmCiz(); var s = e.querySelector('.tm-s.ac'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
      });
      e.tabIndex = -1; try { e.focus({ preventScroll: true }); } catch (x) { /* */ }
      tmCiz();
    });
  }
  function tmKapat() { tmLwSil(); if (tm.e && modal && modal.kok.contains(tm.e)) modalKapat(); tm.e = null; tm.gr = null; }
  function tmTikla(ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-tm]') : null; if (!b) return;
    var a = b.getAttribute('data-tm'), v = b.getAttribute('data-v');
    if (a === 'kapat') { tmKapat(); return; }
    if (a === 'git') { msGit(v); tmKapat(); return; }
    if (a === 'gor') tm.gor = v; else if (a === 'tar') tm.tar = v; else if (a === 'suz') tm.suz = v; else if (a === 'sec') tm.sec = v;
    else if (a === 'sirala') { if (tm.sirala === v) tm.ters = !tm.ters; else { tm.sirala = v; tm.ters = v !== 'coin'; } }
    tmCiz();
  }
  function tmCiz() {
    var e = tm.e; if (!e) return;
    tm.satir = tmHepsi(); tm.imza = tmImza(); tm.cizT = simdi(); tm.fare = null;
    var ust = e.querySelector('.tm-ust'), ic = e.querySelector('.tm-ic'); if (!ust || !ic) return;
    ust.innerHTML = tmUstHtml(tm.satir);
    if (tm.kur !== tm.gor) {
      tm.kur = tm.gor;
      ic.innerHTML = tm.gor === 'karne' ? '<div class="tm-karne"></div>' : '<div class="tm-kpi"></div><div class="tm-gov"><div class="tm-kutu"><div class="tm-arac"><div class="tm-cip"></div><label class="tm-ara">' + svg('<circle cx="7" cy="7" r="4.4"/><path d="M10.3 10.3 13.5 13.5"/>') + '<input placeholder="Coin ara" spellcheck="false"></label></div><div class="tm-tablo"></div></div><div class="tm-kutu tm-detay"></div></div>';
      var inp = ic.querySelector('input');
      if (inp) { inp.value = tm.ara; inp.addEventListener('keydown', function (ev) { if (ev.key !== 'Escape') ev.stopPropagation(); }); inp.addEventListener('input', function () { tm.ara = inp.value.trim().toLowerCase(); tmCiz(); }); }
    }
    if (tm.gor === 'karne') { tmLwSil(); ic.querySelector('.tm-karne').innerHTML = tmKarneHtml(); tm.gr = null; return; }
    var L = tm.satir.filter(function (r) { return tm.tar === 'HEPSI' || r.tar === tm.tar; }), A = tmGorunen(tm.satir);
    ic.querySelector('.tm-kpi').innerHTML = tmKpiHtml(L);
    ic.querySelector('.tm-cip').innerHTML = tmCipHtml(L);
    if (!A.some(function (r) { return r.id === tm.sec; })) tm.sec = A.length ? A[0].id : '';
    var tb = ic.querySelector('.tm-tablo'), y = tb.scrollTop; tb.innerHTML = tmTabloHtml(A); tb.scrollTop = y;
    var r = A.filter(function (x) { return x.id === tm.sec; })[0], dt = ic.querySelector('.tm-detay');
    var eski = dt.querySelector('.tm-gr'), koru = r && tm.lw && tm.lw.id === r.id && eski && tm.lw.kap === eski; // aynı coin: grafik (yakınlaştırma, kaydırma) korunur
    dt.innerHTML = r ? tmDetayHtml(r) : '<div class="tm-bos">Soldan bir coin seçin.</div>';
    if (koru) { var yeni = dt.querySelector('.tm-gr'); if (yeni) yeni.parentNode.replaceChild(eski, yeni); } else tmLwSil();
    tm.gr = null; if (r) tmGrafik(r);
  }
  /** ana döngüden: pencere açıksa geri sayım, veri değişince yeniden çizim, boyut değişince grafik */
  function tmTik() {
    if (!tm.e) return;
    if (!tm.e.isConnected) { tmLwSil(); tm.e = null; tm.gr = null; return; }
    var dz = tm.e.querySelector('.tm-dz'); if (dz) dz.textContent = msKalan();
    if (tmImza() !== tm.imza && simdi() - tm.cizT > 1500) { tmCiz(); return; }
    var G = tm.gr; if (G && G.cv && G.cv.parentNode && (Math.round(G.cv.parentNode.clientWidth) !== G.W || Math.round(G.cv.parentNode.clientHeight) !== G.Hh)) tmTuval(G.r);
  }
