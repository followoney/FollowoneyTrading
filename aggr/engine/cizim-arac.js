  /* =========================== EK ÇİZİM ARAÇLARI (v53, TradingView kategorileri) =========================== */
  // Her araç: n (nokta sayısı), ciz(C, g, c, n, renk, cz, sec), vur(x, y, n, c, C) → piksel uzaklığı.
  // Noktalar diğer çizimler gibi {t: UTC sn, p: fiyat}; zaman dilimi değişse de yerinde kalır.
  var FIB_UZAT_VARS = [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618];
  var FIB_ZAMAN = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89];
  function czSure(s) { s = Math.abs(s); return s >= 86400 ? Math.floor(s / 86400) + 'g ' + Math.floor(s % 86400 / 3600) + 's' : s >= 3600 ? Math.floor(s / 3600) + 's ' + Math.floor(s % 3600 / 60) + 'dk' : s >= 60 ? Math.floor(s / 60) + 'dk' : Math.round(s) + 'sn'; }
  function czFark(a, b) { var f = b - a; return (f >= 0 ? '+' : '−') + fmtPx(Math.abs(f)) + ' (' + (f >= 0 ? '+' : '−') + (Math.abs(f) / a * 100).toFixed(2) + '%)'; }
  function czMumAralik(t1, t2) { // [t1, t2] (UTC sn) arasındaki mumlar
    var a = Math.min(t1, t2) + tzOff, b = Math.max(t1, t2) + tzOff, lo = 0, hi = bars.length;
    while (lo < hi) { var m = (lo + hi) >> 1; if (bars[m].t < a) lo = m + 1; else hi = m; }
    var o = []; for (var i = lo; i < bars.length && bars[i].t <= b; i++) o.push(bars[i]); return o;
  }
  function czCizgiUzak(x, y, x1, y1, x2, y2) { return dogruUzaklik(x, y, x1, y1, x2, y2, 0, 1); }
  var CZ_EK = {
    bilgi: { ad: 'Bilgi çizgisi', n: 2, kisa: 'Bilgi', ikon: '<path d="M2.5 13.5l8-8"/><rect x="9" y="1.8" width="5.6" height="4.2" rx="1"/><circle cx="2.5" cy="13.5" r="1.3"/>',
      ciz: function (C, g, c, n, renk, cz) {
        cz(n.xa, n.ya, n.xb, n.yb);
        var bs = czMumAralik(c.a.t, c.b.t).length, aci = Math.atan2(-(n.yb - n.ya), n.xb - n.xa) * 180 / Math.PI;
        var y0 = n.yb + (n.yb < n.ya ? -30 : 14);
        etiket(g, n.xb + 6, y0, czFark(c.a.p, c.b.p), renk, 'left', 10, 0.92);
        etiket(g, n.xb + 6, y0 + 14, Math.max(0, bs - 1) + ' mum · ' + czSure(c.b.t - c.a.t) + ' · ' + aci.toFixed(1) + '°', T.ikincil, 'left', 9, 0.92);
      },
      vur: function (x, y, n) { return czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb); } },
    aci: { ad: 'Trend açısı', n: 2, kisa: 'Açı', ikon: '<path d="M2 13.5h12M2 13.5L12 4"/><path d="M7 13.5a5 5 0 0 0-1.4-3.6"/>',
      ciz: function (C, g, c, n, renk, cz) {
        cz(n.xa, n.ya, n.xb, n.yb);
        var r = 34, sag = n.xb >= n.xa, taban = sag ? 0 : Math.PI, ac = Math.atan2(n.yb - n.ya, n.xb - n.xa), d = ac - taban;
        while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI;
        var derece = -d * 180 / Math.PI * (sag ? 1 : -1);
        g.save(); g.setLineDash([3, 3]); g.globalAlpha *= 0.6; cz(n.xa, n.ya, n.xa + (sag ? 1 : -1) * (Math.abs(n.xb - n.xa) + 20), n.ya); g.setLineDash([]);
        g.beginPath(); g.arc(n.xa, n.ya, r, taban, taban + d, d < 0); g.stroke(); g.restore();
        etiket(g, n.xa + (sag ? r + 8 : -r - 8), n.ya + (d < 0 ? -10 : 10), derece.toFixed(1) + '°', renk, sag ? 'left' : 'right', 10, 0.9);
      },
      vur: function (x, y, n) { return czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb); } },
    kesisim: { ad: 'Kesişim çizgisi', n: 1, kisa: 'Kesişim', ikon: '<path d="M1.5 8h13M8 1.5v13"/><circle cx="8" cy="8" r="1.5" fill="var(--l-z)"/>',
      ciz: function (C, g, c, n, renk, cz) { cz(0, n.ya, C.xr, n.ya); cz(n.xa, C.yTop, n.xa, C.yAlt); if (c.fiyat !== false) sagYaz(C, n.ya - 7, fmtPx(c.a.p), renk, 9, 0.85); },
      vur: function (x, y, n) { return Math.min(Math.abs(y - n.ya), Math.abs(x - n.xa)); } },
    regresyon: { ad: 'Regresyon trendi', n: 2, kisa: 'Regresyon', ikon: '<path d="M2 12l12-7M2 9l12-7M2 15l12-7" /><circle cx="2" cy="12" r="1.2" fill="var(--l-z)"/><circle cx="14" cy="5" r="1.2" fill="var(--l-z)"/>',
      // seçilen aralıktaki kapanışlara en küçük kareler doğrusu; ±2σ (artıkların standart sapması) kanal
      hesap: function (c) {
        var B = czMumAralik(c.a.t, c.b.t), n = B.length; if (n < 3) return null;
        var sx = 0, sy = 0, sxx = 0, sxy = 0; B.forEach(function (b, i) { sx += i; sy += b.c; sxx += i * i; sxy += i * b.c; });
        var bb = (n * sxy - sx * sy) / (n * sxx - sx * sx), aa = (sy - bb * sx) / n, ss = 0; B.forEach(function (b, i) { var r = b.c - (aa + bb * i); ss += r * r; });
        return { B: B, a: aa, b: bb, s: Math.sqrt(ss / Math.max(1, n - 2)), n: n };
      },
      ciz: function (C, g, c, n, renk, cz) {
        var R = this.hesap(c); if (!R) { cz(n.xa, n.ya, n.xb, n.yb); return; }
        var x1 = C.x(R.B[0].t), x2 = C.x(R.B[R.n - 1].t), y1 = function (k) { return C.y(R.a + k * R.s); }, y2 = function (k) { return C.y(R.a + R.b * (R.n - 1) + k * R.s); };
        if (c.sag) { var ek = Math.max(0, C.xr - x2); x2 += ek; var oran = (R.n - 1) ? ek / ((C.x(R.B[R.n - 1].t) - C.x(R.B[0].t)) / (R.n - 1)) : 0; y2 = function (k) { return C.y(R.a + R.b * (R.n - 1 + oran) + k * R.s); }; }
        if (!sonlu(x1, x2)) return;
        g.save(); g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.07); g.beginPath(); g.moveTo(x1, y1(2)); g.lineTo(x2, y2(2)); g.lineTo(x2, y2(-2)); g.lineTo(x1, y1(-2)); g.closePath(); g.fill(); g.restore();
        cz(x1, y1(0), x2, y2(0)); g.save(); g.globalAlpha *= 0.7; cz(x1, y1(2), x2, y2(2)); cz(x1, y1(-2), x2, y2(-2)); g.restore();
        etiket(g, x2 - 4, y2(2) - 8, 'eğim ' + (R.b / R.B[0].c * 1e4).toFixed(1) + ' bp/mum · σ ' + fmtPx(R.s), renk, 'right', 9, 0.85);
      },
      vur: function (x, y, n, c, C) { var R = this.hesap(c); if (!R) return czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb); var x1 = C.x(R.B[0].t), x2 = C.x(R.B[R.n - 1].t); if (x < x1 - 4 || x > (c.sag ? C.xr : x2) + 4) return 99; var k = (x - x1) / Math.max(1, x2 - x1) * (R.n - 1), yc = C.y(R.a + R.b * k), yu = C.y(R.a + R.b * k + 2 * R.s), ya = C.y(R.a + R.b * k - 2 * R.s); return Math.min(Math.abs(y - yc), Math.abs(y - yu), Math.abs(y - ya)); } },
    duzTD: { ad: 'Düz tepe / dip', n: 3, kisa: 'Düz T/D', ikon: '<path d="M2 12L13 5M2 4h11"/><circle cx="2" cy="12" r="1.2" fill="var(--l-z)"/><circle cx="13" cy="5" r="1.2" fill="var(--l-z)"/>',
      ciz: function (C, g, c, n, renk, cz) {
        cz(n.xa, n.ya, n.xb, n.yb); if (!c.c || !sonlu(n.yc)) return;
        var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb); cz(x1, n.yc, x2, n.yc);
        g.save(); g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.06); g.beginPath(); g.moveTo(n.xa, n.ya); g.lineTo(n.xb, n.yb); g.lineTo(n.xb, n.yc); g.lineTo(n.xa, n.yc); g.closePath(); g.fill(); g.restore();
      },
      vur: function (x, y, n) { var d = czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb); if (sonlu(n.yc) && x >= Math.min(n.xa, n.xb) - 4 && x <= Math.max(n.xa, n.xb) + 4) d = Math.min(d, Math.abs(y - n.yc)); return d; } },
    dirgen: { ad: 'Dirgen (Andrews)', n: 3, kisa: 'Dirgen', ikon: '<path d="M2 8h4M6 8l8-5M6 8l8 5M6 8h8"/><circle cx="2" cy="8" r="1.3" fill="var(--l-z)"/>',
      // a = sap; b, c = çatal uçları. Orta çizgi a'dan b-c ortasına; uçlardan ona paralel iki çizgi
      ciz: function (C, g, c, n, renk, cz) {
        if (!c.c || !sonlu(n.xc, n.yc)) { cz(n.xa, n.ya, n.xb, n.yb); return; }
        var mx = (n.xb + n.xc) / 2, my = (n.yb + n.yc) / 2, dx = mx - n.xa, dy = my - n.ya; if (Math.abs(dx) < 1) return;
        var k = Math.max(1, (C.xr - n.xa) / dx);
        cz(n.xa, n.ya, n.xa + dx * k, n.ya + dy * k); cz(n.xb, n.yb, n.xc, n.yc);
        var kb = Math.max(0, (C.xr - n.xb) / dx), kc = Math.max(0, (C.xr - n.xc) / dx);
        cz(n.xb, n.yb, n.xb + dx * kb, n.yb + dy * kb); cz(n.xc, n.yc, n.xc + dx * kc, n.yc + dy * kc);
        g.save(); g.fillStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, c.dolgu >= 0 ? c.dolgu : 0.05); g.beginPath(); g.moveTo(n.xb, n.yb); g.lineTo(n.xb + dx * kb, n.yb + dy * kb); g.lineTo(n.xc + dx * kc, n.yc + dy * kc); g.lineTo(n.xc, n.yc); g.closePath(); g.fill(); g.restore();
      },
      vur: function (x, y, n) {
        if (!sonlu(n.xc, n.yc)) return czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb);
        var mx = (n.xb + n.xc) / 2, my = (n.yb + n.yc) / 2, dx = mx - n.xa, dy = my - n.ya, L = 1e4;
        return Math.min(dogruUzaklik(x, y, n.xa, n.ya, n.xa + dx, n.ya + dy, 0, L), dogruUzaklik(x, y, n.xb, n.yb, n.xb + dx, n.yb + dy, 0, L), dogruUzaklik(x, y, n.xc, n.yc, n.xc + dx, n.yc + dy, 0, L));
      } },
    fibUzat: { ad: 'Trend tabanlı Fib uzatma', n: 3, kisa: 'Fib uzatma', ikon: '<path d="M2 13l5-8 3 4"/><path d="M9 3h6M9 6h6M9 9h6" stroke-dasharray="1.5 1.5"/>',
      // a → b dalga boyu, c'den itibaren uzatma seviyeleri: c + L × (b − a)
      ciz: function (C, g, c, n, renk, cz) {
        g.save(); g.setLineDash([3, 3]); g.globalAlpha *= 0.5; cz(n.xa, n.ya, n.xb, n.yb); if (c.c && sonlu(n.xc, n.yc)) cz(n.xb, n.yb, n.xc, n.yc); g.restore();
        if (!c.c || !sonlu(n.xc, n.yc)) return;
        var d = c.b.p - c.a.p, x1 = Math.min(n.xc, n.xb), x2 = c.sag === false ? Math.max(n.xa, n.xb, n.xc) + 80 : C.xr, L = (c.sev || FIB_UZAT_VARS.map(function (v) { return [v, 1]; })).filter(function (q) { return q[1]; }).map(function (q) { return +q[0]; });
        L.forEach(function (Lv) {
          var p = c.c.p + Lv * d, yy = C.y(p); if (!sonlu(yy)) return;
          g.save(); g.strokeStyle = c.tekRenk || fibRenk(c, Lv) || renk; g.globalAlpha *= Lv === 1 || Lv === 1.618 ? 0.75 : 0.4; g.setLineDash(Lv === 0 || Lv === 1 ? [] : [2, 3]); cz(x1, yy, x2, yy); g.restore();
          g.save(); g.font = '500 9px ' + T.font; g.fillStyle = c.tekRenk || fibRenk(c, Lv) || renk; g.textBaseline = 'bottom'; g.fillText((+Lv.toFixed(3)) + (c.fiyat === false ? '' : ' (' + fmtPx(p) + ')'), x1 + 4, yy - 2); g.restore();
        });
      },
      vur: function (x, y, n, c, C) {
        if (!c.c || !sonlu(n.xc)) return czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb);
        var d = c.b.p - c.a.p, en = Math.min(czCizgiUzak(x, y, n.xa, n.ya, n.xb, n.yb), czCizgiUzak(x, y, n.xb, n.yb, n.xc, n.yc));
        if (x >= Math.min(n.xc, n.xb) - 4) FIB_UZAT_VARS.forEach(function (Lv) { var yy = C.y(c.c.p + Lv * d); if (sonlu(yy)) en = Math.min(en, Math.abs(y - yy)); });
        return en;
      } },
    fibZaman: { ad: 'Fib zaman bölgeleri', n: 2, kisa: 'Fib zaman', ikon: '<path d="M2 2v12M4 2v12M6.5 2v12M10 2v12M14.5 2v12"/>',
      // a'dan başlayıp (b − a) birimiyle Fibonacci sayılarında dikey çizgiler: 0, 1, 2, 3, 5, 8, 13 …
      ciz: function (C, g, c, n, renk, cz) {
        var u = c.b.t - c.a.t; if (!u) return;
        FIB_ZAMAN.forEach(function (k) {
          var x = C.x(c.a.t + k * u + tzOff); if (!sonlu(x) || x > C.xr) return;
          g.save(); g.globalAlpha *= k <= 1 ? 0.8 : 0.45; g.setLineDash(k <= 1 ? [] : [2, 3]); cz(x, C.yTop, x, C.yAlt); g.restore();
          g.save(); g.font = '500 9px ' + T.font; g.fillStyle = renk; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(String(k), x + 3, C.yTop + 18); g.restore();
        });
      },
      vur: function (x, y, n, c, C) { var u = c.b.t - c.a.t, en = 99; if (!u) return en; FIB_ZAMAN.forEach(function (k) { var xx = C.x(c.a.t + k * u + tzOff); if (sonlu(xx)) en = Math.min(en, Math.abs(x - xx)); }); return en; } },
    avwap: { ad: 'Sabitlenmiş VWAP', n: 1, kisa: 'VWAP', ikon: '<path d="M2 12c3-1 4-6 7-6s3 3 5 2"/><path d="M2 3v11" stroke-dasharray="1.5 1.5"/>',
      // seçilen mumdan bu yana hacim ağırlıklı ortalama fiyat (tipik fiyat × hacim); ±1σ bant. Hacim yoksa mum sayısıyla ağırlıklanır.
      hesap: function (c) {
        var B = czMumAralik(c.a.t, 4e9), o = [], sv = 0, spv = 0, sp2v = 0;
        B.forEach(function (b) { var v = b.vt > 0 ? b.vt : 1, tp = (b.h + b.l + b.c) / 3; sv += v; spv += tp * v; sp2v += tp * tp * v; var m = spv / sv; o.push([b.t, m, Math.sqrt(Math.max(0, sp2v / sv - m * m))]); });
        return o;
      },
      ciz: function (C, g, c, n, renk, cz) {
        var L = this.hesap(c); if (L.length < 2) return;
        var yol = function (k) { g.beginPath(); var bas = false; L.forEach(function (q) { var x = C.x(q[0]), y = C.y(q[1] + k * q[2]); if (!sonlu(x, y)) return; if (!bas) { g.moveTo(x, y); bas = true; } else g.lineTo(x, y); }); g.stroke(); };
        yol(0); g.save(); g.globalAlpha *= 0.4; g.setLineDash([2, 3]); yol(1); yol(-1); g.restore();
        var s = L[L.length - 1]; if (c.fiyat !== false) sagYaz(C, C.y(s[1]) - 7, 'VWAP ' + fmtPx(s[1]), renk, 9, 0.85);
      },
      vur: function (x, y, n, c, C) { var L = this.hesap(c), en = 99; for (var i = 0; i < L.length; i++) { var xx = C.x(L[i][0]); if (sonlu(xx) && Math.abs(xx - x) < C.spacing) en = Math.min(en, Math.abs(C.y(L[i][1]) - y)); } return en; } },
    hprofil: { ad: 'Sabit aralıklı hacim profili', n: 2, kisa: 'Hacim profili', ikon: '<path d="M2 2v12"/><path d="M2 4h5M2 6.5h9M2 9h12M2 11.5h7M2 14h3"/>',
      // a–b zaman aralığındaki mumların hacmi fiyat kovalarına dağıtılır (her mumun hacmi kendi aralığına eşit yayılır); POC ve %70 değer alanı
      hesap: function (c, kova) {
        var B = czMumAralik(c.a.t, c.b.t); if (!B.length) return null;
        var lo = Infinity, hi = -Infinity; B.forEach(function (b) { if (b.l < lo) lo = b.l; if (b.h > hi) hi = b.h; });
        var N = kova || 40, st = (hi - lo) / N || 1, V = new Float64Array(N), A = new Float64Array(N), top = 0;
        B.forEach(function (b) { var v = b.vt > 0 ? b.vt : 1, al = b.va > 0 && b.vt > 0 ? b.va / b.vt : 0.5, i0 = clamp(Math.floor((b.l - lo) / st), 0, N - 1), i1 = clamp(Math.floor((b.h - lo) / st), 0, N - 1), k = i1 - i0 + 1; for (var i = i0; i <= i1; i++) { V[i] += v / k; A[i] += v * al / k; } top += v; });
        var poc = 0; for (var i = 1; i < N; i++) if (V[i] > V[poc]) poc = i;
        var lo2 = poc, hi2 = poc, s = V[poc]; while (s < 0.7 * top && (lo2 > 0 || hi2 < N - 1)) { var u = hi2 < N - 1 ? V[hi2 + 1] : -1, d = lo2 > 0 ? V[lo2 - 1] : -1; if (u >= d) { hi2++; s += V[hi2]; } else { lo2--; s += V[lo2]; } }
        return { lo: lo, st: st, N: N, V: V, A: A, poc: poc, va: [lo2, hi2], en: V[poc] };
      },
      ciz: function (C, g, c, n, renk) {
        var P = this.hesap(c); if (!P) return; var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb), w = Math.max(20, (x2 - x1) * 0.6);
        g.save(); g.setLineDash([]); g.strokeStyle = rgba(renk.charAt(0) === '#' ? renk : T.mavi, 0.35); g.strokeRect(x1 + 0.5, C.y(P.lo + P.N * P.st) + 0.5, x2 - x1, C.y(P.lo) - C.y(P.lo + P.N * P.st));
        for (var i = 0; i < P.N; i++) {
          var ya = C.y(P.lo + (i + 1) * P.st), yb = C.y(P.lo + i * P.st), h = Math.max(1, Math.abs(yb - ya) - 1), L = w * P.V[i] / P.en, va = i >= P.va[0] && i <= P.va[1], al = P.V[i] > 0 ? P.A[i] / P.V[i] : 0.5;
          g.globalAlpha = va ? 0.55 : 0.25; g.fillStyle = T.bull; g.fillRect(x1, Math.min(ya, yb), L * al, h); g.fillStyle = T.bear; g.fillRect(x1 + L * al, Math.min(ya, yb), L * (1 - al), h);
        }
        g.globalAlpha = 0.9; var yp = C.y(P.lo + (P.poc + 0.5) * P.st); g.strokeStyle = T.amber; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x1, yp); g.lineTo(x2, yp); g.stroke();
        etiket(g, x2 - 4, yp - 8, 'POC ' + fmtPx(P.lo + (P.poc + 0.5) * P.st), T.amber, 'right', 9, 0.85);
        g.restore();
      },
      vur: function (x, y, n, c, C) { var P = this.hesap(c, 10); if (!P) return 99; var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb), y1 = C.y(P.lo + P.N * P.st), y2 = C.y(P.lo); return x >= x1 - 4 && x <= x2 + 4 && y >= Math.min(y1, y2) - 4 && y <= Math.max(y1, y2) + 4 ? 4 : 99; } },
    fiyatAr: { ad: 'Fiyat aralığı', n: 2, kisa: 'Fiyat aralığı', ikon: '<path d="M8 2v12M5.5 4.5L8 2l2.5 2.5M5.5 11.5L8 14l2.5-2.5M3 2h10M3 14h10"/>',
      ciz: function (C, g, c, n, renk, cz) {
        var yuk = c.b.p >= c.a.p, rk = yuk ? T.mavi : T.bear, x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb), xm = (x1 + x2) / 2;
        g.save(); g.fillStyle = rgba(rk, 0.12); g.fillRect(x1, Math.min(n.ya, n.yb), Math.max(2, x2 - x1), Math.abs(n.yb - n.ya)); g.strokeStyle = rk; cz(x1, n.ya, x2, n.ya); cz(x1, n.yb, x2, n.yb); cz(xm, n.ya, xm, n.yb); g.restore();
        etiket(g, xm, n.yb + (yuk ? -10 : 10), czFark(c.a.p, c.b.p), rk, 'center', 10, 0.92);
      },
      vur: function (x, y, n) { var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb); return x >= x1 - 4 && x <= x2 + 4 && y >= Math.min(n.ya, n.yb) - 4 && y <= Math.max(n.ya, n.yb) + 4 ? 4 : 99; } },
    tarihAr: { ad: 'Tarih aralığı', n: 2, kisa: 'Tarih aralığı', ikon: '<path d="M2 8h12M4.5 5.5L2 8l2.5 2.5M11.5 5.5L14 8l-2.5 2.5M2 3v10M14 3v10"/>',
      ciz: function (C, g, c, n, renk, cz) {
        var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb), y1 = Math.min(n.ya, n.yb), y2 = Math.max(n.ya, n.yb), ym = (y1 + y2) / 2, bs = czMumAralik(c.a.t, c.b.t).length;
        g.save(); g.fillStyle = rgba(T.mavi, 0.12); g.fillRect(x1, y1, x2 - x1, Math.max(2, y2 - y1)); g.strokeStyle = T.mavi; cz(x1, y1, x1, y2); cz(x2, y1, x2, y2); cz(x1, ym, x2, ym); g.restore();
        etiket(g, (x1 + x2) / 2, y2 + 10, Math.max(0, bs - 1) + ' mum · ' + czSure(c.b.t - c.a.t), T.mavi, 'center', 10, 0.92);
      },
      vur: function (x, y, n) { var x1 = Math.min(n.xa, n.xb), x2 = Math.max(n.xa, n.xb); return x >= x1 - 4 && x <= x2 + 4 && y >= Math.min(n.ya, n.yb) - 4 && y <= Math.max(n.ya, n.yb) + 4 ? 4 : 99; } }
  };
  // ARAC tablosuna ve kısa adlara kayıt (kabuk.js ızgarası, ayar penceresi, şablonlar aynı tablodan okur)
  Object.keys(CZ_EK).forEach(function (k) { ARAC[k] = { ad: CZ_EK[k].ad, n: CZ_EK[k].n }; IKON[k] = CZ_EK[k].ikon; KISA_AD[k] = CZ_EK[k].kisa; });
  ARAC_GRUP.push(['bilgi', 'aci', 'kesisim'], ['regresyon', 'duzTD'], ['dirgen'], ['fibUzat', 'fibZaman'], ['avwap', 'hprofil'], ['fiyatAr', 'tarihAr']);
