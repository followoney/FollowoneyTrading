  /* =========================== FORMÜL ÇEKİRDEĞİ: MetaStock / Matriks formül dili → seri hesabı =========================== */
  // Saf: DOM'a, ağa, motorun durumuna dokunmaz. formulDerle(metin, secenek) bir kez derler; donus.hesapla(mumlar, girdiler) her
  // mumda değeri hesaplar. Kurallar (MetaStock ile aynı):
  //   a := ifade;   atama.  ';' ya da yeni satır ifadeyi bitirir (satır işleçle bitiyor / başlıyorsa devam eder).  { … } yorum.
  //   Atama olmayan her ifade bir ÇIKTI (çizgi). Sabit çıktı (0; 4; −4) yatay seviye olur. "ifade : −0,5 : 0,5" seviye ekler.
  //   PREV: atanmakta olan değişkenin bir önceki mumdaki değeri (ilk mumda 0).
  //   Mantık: MetaStock'ta doğru = 1. Matriks lehçesinde KARŞILAŞTIRMA doğruysa −1 (Cross gibi işlevler 1) — forumdaki MOST
  //   formülü "s1 = −1" diye bunu kullanır. secenek.lehce = 'matriks' | 'metastock'.
  //   Değer yoksa NaN (ısınma). Geleceğe bakan işlevler (LastValue, Zig, Peak, Trough, Ref(x,+n)) işaretlenir: son mumlar oynar.
  // Değerlendirme: ifade ağacı bir kez düzleştirilir; her mumda düğümler sırayla bir kez hesaplanır (her düğümün kendi dizisi).
  // Geleceğe bakan düğümler için hesap birkaç geçişte yapılır (önce argümanın tamamı, sonra o işlev, sonra geri kalanı).
  var FORMUL = (function () {
    var NAN = NaN;
    function sayiMi(x) { return x === x && x !== Infinity && x !== -Infinity; }
    function hataAt(m, poz) { var e = new Error(m); e.poz = poz; throw e; }

    /* ---------- sözcükleyici ---------- */
    function sozcukle(metin) {
      var s = String(metin || '').replace(/\r/g, ''), i = 0, n = s.length, out = [], satir = 1, yeniSatir = true;
      while (i < n) {
        var ch = s[i];
        if (ch === '\n') { satir++; yeniSatir = true; i++; continue; }
        if (ch === ' ' || ch === '\t' || ch === ' ') { i++; continue; }
        if (ch === '{') { var j = s.indexOf('}', i + 1); if (j < 0) j = n - 1; for (var q = i; q <= j; q++) if (s[q] === '\n') satir++; i = j + 1; continue; }
        if (ch === '/' && s[i + 1] === '/') { while (i < n && s[i] !== '\n') i++; continue; }
        var t = { satir: satir, ys: yeniSatir, poz: i }; yeniSatir = false;
        if (/[0-9.]/.test(ch) && /[0-9]/.test(s[i + 1] === undefined && ch !== '.' ? ch : (ch === '.' ? s[i + 1] || '' : ch))) {
          var m = /^(\d*\.?\d+(?:[eE][-+]?\d+)?|\d+\.)/.exec(s.slice(i)); t.tip = 'sayi'; t.v = parseFloat(m[1]); i += m[1].length; out.push(t); continue;
        }
        if (/[A-Za-z_ğüşıöçĞÜŞİÖÇ]/.test(ch)) {
          var m2 = /^[A-Za-z_ğüşıöçĞÜŞİÖÇ][A-Za-z0-9_ğüşıöçĞÜŞİÖÇ]*/.exec(s.slice(i)); t.tip = 'ad'; t.v = m2[0]; t.k = m2[0].toLocaleLowerCase('en'); i += m2[0].length; out.push(t); continue;
        }
        if (ch === '"' || ch === '“' || ch === '”') { var son = i + 1; while (son < n && !/["“”\n]/.test(s[son])) son++; t.tip = 'metin'; t.v = s.slice(i + 1, son); i = son + 1; out.push(t); continue; }
        var iki = s.substr(i, 2);
        if (iki === ':=' || iki === '<>' || iki === '>=' || iki === '<=' || iki === '=>' || iki === '=<' || iki === '!=' || iki === '==') {
          t.tip = 'op'; t.v = iki === '=>' ? '>=' : iki === '=<' ? '<=' : iki === '!=' ? '<>' : iki === '==' ? '=' : iki; i += 2; out.push(t); continue;
        }
        if (ch === ':' && /^:\s*=/.test(s.slice(i, i + 4)) && s.slice(i).match(/^:\s*=(?!=)/)) { var mm = /^:\s*=/.exec(s.slice(i)); t.tip = 'op'; t.v = ':='; i += mm[0].length; out.push(t); continue; }
        if ('+-*/()<>=,;:$%^'.indexOf(ch) >= 0) { t.tip = 'op'; t.v = ch; i++; out.push(t); continue; }
        hataAt('Tanınmayan karakter "' + ch + '" (satır ' + satir + ')', i);
      }
      out.push({ tip: 'son', satir: satir, ys: true, poz: n });
      return out;
    }

    /* ---------- ayrıştırıcı (ifade ağacı) ---------- */
    // düğüm: {t:'sayi',v} {t:'veri',k} {t:'deg',k} {t:'prev'} {t:'op',o,a,b} {t:'tek',o,a} {t:'f',k,args,poz} {t:'yontem',k}
    var YONTEM = { zl: 'zl', s: 's', simple: 's', e: 'e', exponential: 'e', w: 'w', weighted: 'w', t: 't', timeseries: 't', tri: 'tri', triangular: 'tri', var: 'var', variable: 'var', vol: 'vol', ww: 'ww', wilder: 'ww', wilders: 'ww', h: 'h' };
    var VERI = { c: 'c', close: 'c', kapanis: 'c', o: 'o', open: 'o', h: 'h', high: 'h', l: 'l', low: 'l', v: 'v', volume: 'v', vol: 'v', p: 'c', oi: 'v', typ: 'typ', typical: 'typ' };
    function ayristir(tk) {
      var i = 0, ifadeler = [];
      var bak = function (o) { return tk[i]; }, al = function () { return tk[i++]; };
      var esit = function (v) { return tk[i].tip === 'op' && tk[i].v === v; };
      var bekle = function (v) { if (!esit(v)) hataAt('"' + v + '" bekleniyordu, "' + (tk[i].v === undefined ? 'son' : tk[i].v) + '" geldi (satır ' + tk[i].satir + ')', tk[i].poz); i++; };
      var bitti = function () { var t = tk[i]; return t.tip === 'son' || (t.tip === 'op' && (t.v === ';' || t.v === ')' || t.v === ',' || t.v === ':')); };
      // yeni satırla başlayan ve işleç olmayan belirteç ifadeyi bitirir
      var satirKes = function () { var t = tk[i]; return t.ys && !(t.tip === 'op' && '+-*/<>=^'.indexOf(t.v.charAt(0)) >= 0 && t.v !== '-' ) && !(t.tip === 'ad' && (t.k === 'and' || t.k === 'or')); };
      function birincil() {
        var t = al();
        if (t.tip === 'sayi') return { t: 'sayi', v: t.v };
        if (t.tip === 'metin') return { t: 'metin', v: t.v };
        if (t.tip === 'op' && t.v === '(') { var e = ifade(true); bekle(')'); return e; }
        if (t.tip === 'op' && (t.v === '-' || t.v === '+')) { var a = birincil(); return t.v === '-' ? { t: 'tek', o: '-', a: a } : a; }
        if (t.tip === 'op' && (t.v === '$' || t.v === '%')) return { t: 'yontem', k: t.v };
        if (t.tip === 'ad') {
          if (t.k === 'not' && !esit('(')) { return { t: 'tek', o: 'not', a: karsilastirma(false) }; }
          if (esit('(')) {
            i++; var args = [];
            if (!esit(')')) { for (;;) { args.push(ifade(true)); if (esit(',')) { i++; continue; } break; } }
            bekle(')');
            return { t: 'f', k: t.k, ad: t.v, args: args, poz: t.poz, satir: t.satir };
          }
          if (t.k === 'prev') return { t: 'prev' };
          if (t.k === 'true') return { t: 'sayi', v: 1, mantik: true };
          if (t.k === 'false') return { t: 'sayi', v: 0 };
          return { t: 'ad', k: t.k, ad: t.v, poz: t.poz, satir: t.satir };
        }
        hataAt('Beklenmeyen "' + (t.v === undefined ? 'formül sonu' : t.v) + '" (satır ' + t.satir + ')', t.poz);
      }
      function carpim(ic) { var a = birincil(); for (;;) { if (!ic && satirKes()) return a; if (esit('*') || esit('/') || esit('^')) { var o = al().v; a = { t: 'op', o: o, a: a, b: birincil() }; } else return a; } }
      function toplam(ic) { var a = carpim(ic); for (;;) { if (!ic && satirKes()) return a; if (esit('+') || esit('-')) { var o = al().v; a = { t: 'op', o: o, a: a, b: carpim(ic) }; } else return a; } }
      function karsilastirma(ic) { var a = toplam(ic); for (;;) { if (!ic && satirKes()) return a; if (esit('<') || esit('>') || esit('<=') || esit('>=') || esit('=') || esit('<>')) { var o = al().v; a = { t: 'op', o: o, a: a, b: toplam(ic) }; } else return a; } }
      function ve(ic) { var a = karsilastirma(ic); for (;;) { if (!ic && satirKes()) return a; var t = tk[i]; if (t.tip === 'ad' && t.k === 'and') { i++; a = { t: 'op', o: 'and', a: a, b: karsilastirma(ic) }; } else return a; } }
      function ifade(ic) { var a = ve(ic); for (;;) { if (!ic && satirKes()) return a; var t = tk[i]; if (t.tip === 'ad' && t.k === 'or') { i++; a = { t: 'op', o: 'or', a: a, b: ve(ic) }; } else return a; } }
      while (tk[i].tip !== 'son') {
        if (esit(';')) { i++; continue; }
        var bas = tk[i], d;
        if (bas.tip === 'ad' && tk[i + 1].tip === 'op' && tk[i + 1].v === ':=') { i += 2; d = { atama: bas.k, ad: bas.v, e: ifade(false), satir: bas.satir }; }
        else if (bas.tip === 'ad' && tk[i + 1].tip === 'op' && tk[i + 1].v === ':' && !(tk[i + 2].tip === 'sayi' || (tk[i + 2].tip === 'op' && tk[i + 2].v === '-' && tk[i + 3].tip === 'sayi'))) {
          // Matriks sistem biçimi: "al : koşul" adlı çıktı
          i += 2; d = { e: ifade(false), satir: bas.satir, seviye: [], adli: bas.v };
        }
        else {
          d = { e: ifade(false), satir: bas.satir, seviye: [] };
          while (esit(':')) { i++; var sv = ifade(false); d.seviye.push(sv); }
        }
        ifadeler.push(d);
        if (!(tk[i].tip === 'son' || esit(';') || tk[i].ys)) hataAt('İfade bitmeden "' + tk[i].v + '" geldi (satır ' + tk[i].satir + ')', tk[i].poz);
      }
      return ifadeler;
    }

    /* ---------- seri işlevleri ---------- */
    // Her işlev bir "düğüm üreticisi": f(argDüğümleri, bağlam) → {hes(i), ileri?}. hes(i) argümanların ≤ i değerlerini okur.
    function pencere(d, i, n, f) { var r = NAN; for (var j = Math.max(0, i - n + 1); j <= i; j++) { var x = d[j]; if (!sayiMi(x)) return NAN; r = j === Math.max(0, i - n + 1) ? x : f(r, x); } return i - n + 1 < 0 ? NAN : r; }
    function sabit(a, i) { return a.d[i]; }
    // Hareketli ortalama yürütücüsü (MetaStock yöntemleri)
    function ortalama(x, nD, yontem) {
      var y = yontem || 's', st = { e: NAN, say: 0, top: 0, son: -1 }, yard = null;
      return {
        hes: function (i, D) {
          var n = Math.max(1, Math.round(nD.d[i])), v = x.d[i];
          if (y === 's') { return pencere(x.d, i, n, function (a, b) { return a + b; }) / n; }
          if (y === 'w') { if (i - n + 1 < 0) return NAN; var s = 0, w = 0; for (var k = 0; k < n; k++) { var z = x.d[i - k]; if (!sayiMi(z)) return NAN; s += z * (n - k); w += n - k; } return s / w; }
          if (y === 't') return dogruUcu(x.d, i, n, 0);
          if (y === 'tri') { if (!yard) { yard = []; } var n1 = Math.ceil((n + 1) / 2), n2 = Math.floor(n / 2) + 1; yard[i] = pencere(x.d, i, n1, function (a, b) { return a + b; }) / n1; return pencere(yard, i, n2, function (a, b) { return a + b; }) / n2; }
          if (y === 'vol') { if (i - n + 1 < 0) return NAN; var sv = 0, svv = 0; for (var q = 0; q < n; q++) { var vv = D.v[i - q], xx = x.d[i - q]; if (!sayiMi(xx)) return NAN; sv += vv; svv += vv * xx; } return sv > 0 ? svv / sv : NAN; }
          // özyinelemeli yöntemler: e (2/(n+1)), ww (1/n), var (VIDYA: CMO(9) ile ayarlı)
          if (!sayiMi(v)) return st.e;
          if (y === 'var') {
            if (!yard) yard = { y: [], a: [] };
            var dd = i > 0 && sayiMi(x.d[i - 1]) ? v - x.d[i - 1] : 0; yard.y[i] = Math.max(dd, 0); yard.a[i] = Math.max(-dd, 0);
            var su = 0, sd = 0; if (i >= 9) for (var r = i - 8; r <= i; r++) { su += yard.y[r] || 0; sd += yard.a[r] || 0; }
            var cmo = su + sd > 0 ? Math.abs((su - sd) / (su + sd)) : 0, al = 2 / (n + 1) * cmo;
            st.e = sayiMi(st.e) ? al * v + (1 - al) * st.e : v; return st.e;
          }
          if (y === 'zl') { var lag = Math.floor((n - 1) / 2), g = i - lag >= 0 ? x.d[i - lag] : NAN; if (!sayiMi(g)) return NAN; v = 2 * v - g; }
          var alfa = y === 'ww' ? 1 / n : 2 / (n + 1);
          if (st.say < n) { st.top += v; st.say++; if (st.say === n) st.e = st.top / n; return st.say === n ? st.e : NAN; }
          st.e = v * alfa + st.e * (1 - alfa); return st.e;
        }
      };
    }
    function dogruUcu(d, i, n, ileri) { // en küçük kareler doğrusunun i'deki (+ileri) değeri
      if (i - n + 1 < 0 || n < 2) return NAN; var sx = 0, sy = 0, sxy = 0, sxx = 0;
      for (var k = 0; k < n; k++) { var y = d[i - n + 1 + k]; if (!sayiMi(y)) return NAN; sx += k; sy += y; sxy += k * y; sxx += k * k; }
      var b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; return a + b * (n - 1 + ileri);
    }
    function egim(d, i, n) { if (i - n + 1 < 0 || n < 2) return NAN; var sx = 0, sy = 0, sxy = 0, sxx = 0; for (var k = 0; k < n; k++) { var y = d[i - n + 1 + k]; if (!sayiMi(y)) return NAN; sx += k; sy += y; sxy += k * y; sxx += k * k; } return (n * sxy - sx * sy) / (n * sxx - sx * sx); }
    function stdev(d, i, n) { if (i - n + 1 < 0) return NAN; var s = 0, s2 = 0; for (var k = i - n + 1; k <= i; k++) { var y = d[k]; if (!sayiMi(y)) return NAN; s += y; s2 += y * y; } var m = s / n; return Math.sqrt(Math.max(0, s2 / n - m * m)); }

    // Sabit (yalnız fiyat verisine bağlı) yardımcı seriler: bir kez, tümü birden hesaplanır
    function tr(D) { var n = D.c.length, o = new Float64Array(n); for (var i = 0; i < n; i++) { var p = i ? D.c[i - 1] : D.c[i]; o[i] = Math.max(D.h[i] - D.l[i], Math.abs(D.h[i] - p), Math.abs(D.l[i] - p)); } return o; }
    function rmaDizi(x, n) { var o = new Float64Array(x.length).fill(NAN), s = 0, say = 0, e = NAN; for (var i = 0; i < x.length; i++) { var v = x[i]; if (!sayiMi(v)) { o[i] = e; continue; } if (say < n) { s += v; say++; if (say === n) e = s / n; } else e = (e * (n - 1) + v) / n; o[i] = say >= n ? e : NAN; } return o; }
    function emaDizi(x, n) { var o = new Float64Array(x.length).fill(NAN), s = 0, say = 0, e = NAN, a = 2 / (n + 1); for (var i = 0; i < x.length; i++) { var v = x[i]; if (!sayiMi(v)) { o[i] = e; continue; } if (say < n) { s += v; say++; if (say === n) e = s / n; } else e = v * a + e * (1 - a); o[i] = say >= n ? e : NAN; } return o; }
    function smaDizi(x, n) { var o = new Float64Array(x.length).fill(NAN), s = 0, k = 0, q = []; for (var i = 0; i < x.length; i++) { var v = x[i]; if (!sayiMi(v)) { q = []; s = 0; continue; } q.push(v); s += v; if (q.length > n) s -= q.shift(); if (q.length === n) o[i] = s / n; } return o; }
    function rsiDizi(x, n) { var u = new Float64Array(x.length).fill(NAN), d = new Float64Array(x.length).fill(NAN); for (var i = 1; i < x.length; i++) { var f = x[i] - x[i - 1]; if (!sayiMi(f)) continue; u[i] = Math.max(f, 0); d[i] = Math.max(-f, 0); } u = rmaDizi(u, n); d = rmaDizi(d, n); var o = new Float64Array(x.length).fill(NAN); for (var k = 0; k < x.length; k++) if (sayiMi(u[k]) && sayiMi(d[k])) o[k] = d[k] === 0 ? (u[k] === 0 ? 50 : 100) : 100 - 100 / (1 + u[k] / d[k]); return o; }
    function dmi(D, n) { var N = D.c.length, p = new Float64Array(N).fill(NAN), m = new Float64Array(N).fill(NAN); for (var i = 1; i < N; i++) { var up = D.h[i] - D.h[i - 1], dn = D.l[i - 1] - D.l[i]; p[i] = up > dn && up > 0 ? up : 0; m[i] = dn > up && dn > 0 ? dn : 0; } var t = rmaDizi(tr(D), n), ps = rmaDizi(p, n), ms = rmaDizi(m, n), pdi = new Float64Array(N).fill(NAN), mdi = new Float64Array(N).fill(NAN), dx = new Float64Array(N).fill(NAN); for (var k = 0; k < N; k++) if (t[k] > 0) { pdi[k] = 100 * ps[k] / t[k]; mdi[k] = 100 * ms[k] / t[k]; dx[k] = pdi[k] + mdi[k] > 0 ? 100 * Math.abs(pdi[k] - mdi[k]) / (pdi[k] + mdi[k]) : 0; } return { pdi: pdi, mdi: mdi, adx: rmaDizi(dx, n) }; }
    function zigzag(x, p, yuzde) { // MetaStock Zig: tepe/dipler arası doğrusal; son parça son muma (yeniden çizer)
      var n = x.length, o = new Float64Array(n).fill(NAN), piv = [], i0 = -1;
      for (var i = 0; i < n; i++) if (sayiMi(x[i])) { i0 = i; break; }
      if (i0 < 0) return { z: o, piv: piv };
      var yon = 0, ui = i0, uv = x[i0]; piv.push([i0, x[i0]]);
      var esik = function (a, b) { return yuzde ? Math.abs(b - a) / Math.abs(a) * 100 >= p : Math.abs(b - a) >= p; };
      for (var k = i0 + 1; k < n; k++) {
        var v = x[k]; if (!sayiMi(v)) continue;
        if (yon >= 0 && v >= uv) { if (yon > 0 || esik(piv[piv.length - 1][1], v)) { if (yon === 0) yon = 1; ui = k; uv = v; continue; } }
        if (yon <= 0 && v <= uv) { if (yon < 0 || esik(piv[piv.length - 1][1], v)) { if (yon === 0) yon = -1; ui = k; uv = v; continue; } }
        if (yon > 0 && esik(uv, v) && v < uv) { piv.push([ui, uv]); yon = -1; ui = k; uv = v; }
        else if (yon < 0 && esik(uv, v) && v > uv) { piv.push([ui, uv]); yon = 1; ui = k; uv = v; }
        else if (yon === 0) { if (v > uv && esik(piv[0][1], v)) { yon = 1; ui = k; uv = v; } else if (v < uv && esik(piv[0][1], v)) { yon = -1; ui = k; uv = v; } }
      }
      if (ui !== piv[piv.length - 1][0]) piv.push([ui, uv]);
      var son = n - 1; while (son > 0 && !sayiMi(x[son])) son--;
      if (piv[piv.length - 1][0] !== son) piv.push([son, x[son]]);
      for (var q = 1; q < piv.length; q++) { var a = piv[q - 1], b = piv[q]; for (var r = a[0]; r <= b[0]; r++) o[r] = a[1] + (b[1] - a[1]) * (r - a[0]) / Math.max(1, b[0] - a[0]); }
      return { z: o, piv: piv };
    }

    /* ---------- işlev tablosu ---------- */
    // a(i, k) = k. argümanın i'deki değeri; sabit argümanlar (uzunluk) mumdan mumda değişebilir ama genelde sabittir.
    // tip: 'v' = her mumda hesaplanan, 'tum' = tüm seri bir anda (yalnız fiyat verisine bağlı), 'ileri' = geleceğe bakar
    var F = {};
    function tanim(adlar, ozellik) { adlar.split(' ').forEach(function (a) { F[a] = ozellik; }); }
    function num(A, k, i, vars) { var a = A[k]; return a ? a.d[i] : vars; }
    // basit matematik
    tanim('abs', { n: [1], f: function (A, i) { return Math.abs(A[0].d[i]); } });
    tanim('sqrt sqr', { n: [1], f: function (A, i) { var v = A[0].d[i]; return v >= 0 ? Math.sqrt(v) : NAN; } });
    tanim('exp', { n: [1], f: function (A, i) { return Math.exp(A[0].d[i]); } });
    tanim('log ln', { n: [1], f: function (A, i) { var v = A[0].d[i]; return v > 0 ? Math.log(v) : NAN; } });
    tanim('log10', { n: [1], f: function (A, i) { var v = A[0].d[i]; return v > 0 ? Math.log(v) / Math.LN10 : NAN; } });
    tanim('int', { n: [1], f: function (A, i) { return Math.trunc(A[0].d[i]); } });
    tanim('floor', { n: [1], f: function (A, i) { return Math.floor(A[0].d[i]); } });
    tanim('ceiling ceil', { n: [1], f: function (A, i) { return Math.ceil(A[0].d[i]); } });
    tanim('frac', { n: [1], f: function (A, i) { var v = A[0].d[i]; return v - Math.trunc(v); } });
    tanim('round', { n: [1, 2], f: function (A, i) { var v = A[0].d[i], k = A[1] ? Math.pow(10, A[1].d[i]) : 1; return Math.round(v * k) / k; } });
    tanim('neg', { n: [1], f: function (A, i) { return -A[0].d[i]; } });
    tanim('sign', { n: [1], f: function (A, i) { return Math.sign(A[0].d[i]); } });
    tanim('power pow', { n: [2], f: function (A, i) { return Math.pow(A[0].d[i], A[1].d[i]); } });
    tanim('mod', { n: [2], f: function (A, i) { var b = A[1].d[i]; return b ? A[0].d[i] % b : NAN; } });
    tanim('max', { n: [2, 9], f: function (A, i) { var r = -Infinity; for (var k = 0; k < A.length; k++) { var v = A[k].d[i]; if (!sayiMi(v)) return NAN; if (v > r) r = v; } return r; } });
    tanim('min', { n: [2, 9], f: function (A, i) { var r = Infinity; for (var k = 0; k < A.length; k++) { var v = A[k].d[i]; if (!sayiMi(v)) return NAN; if (v < r) r = v; } return r; } });
    tanim('if iif', { n: [3], f: function (A, i) { var c = A[0].d[i]; return c !== 0 && sayiMi(c) ? A[1].d[i] : c === 0 ? A[2].d[i] : NAN; } });
    tanim('isdefined', { n: [1], f: function (A, i) { return sayiMi(A[0].d[i]) ? 1 : 0; } });
    tanim('isundefined isnull', { n: [1], f: function (A, i) { return sayiMi(A[0].d[i]) ? 0 : 1; } });
    tanim('sin', { n: [1], f: function (A, i) { return Math.sin(A[0].d[i] * Math.PI / 180); } });
    tanim('cos', { n: [1], f: function (A, i) { return Math.cos(A[0].d[i] * Math.PI / 180); } });
    tanim('atan', { n: [2], f: function (A, i) { var r = Math.atan2(A[0].d[i], A[1].d[i]) * 180 / Math.PI; return r < 0 ? r + 360 : r; } });
    // zaman (grafiğin yerel saati)
    var ZAMAN = { hour: function (g) { return g.getUTCHours(); }, minute: function (g) { return g.getUTCMinutes(); }, dayofmonth: function (g) { return g.getUTCDate(); }, day: function (g) { return g.getUTCDate(); }, month: function (g) { return g.getUTCMonth() + 1; }, year: function (g) { return g.getUTCFullYear(); }, dayofweek: function (g) { return g.getUTCDay() || 7; }, dayofyear: function (g) { return Math.floor((g - Date.UTC(g.getUTCFullYear(), 0, 1)) / 864e5) + 1; } };
    Object.keys(ZAMAN).forEach(function (k) { tanim(k, { n: [0], f: function (A, i, D) { return ZAMAN[k](new Date(D.t[i] * 1000)); } }); });
    tanim('timenum', { n: [0], f: function (A, i, D) { var g = new Date(D.t[i] * 1000); return g.getUTCHours() * 10000 + g.getUTCMinutes() * 100 + g.getUTCSeconds(); } });
    tanim('cum', { n: [1], dur: true, f: function (A, i, D, S) { var v = A[0].d[i]; if (sayiMi(v)) S.t = (S.t || 0) + v; return S.t === undefined ? NAN : S.t; } });
    // geçmiş
    tanim('ref', { n: [2], f: function (A, i, D, S, B) { var k = Math.round(A[1].d[i]); if (k > 0) B.ileri = true; var j = i + k; return j >= 0 && j < D.c.length ? A[0].d[j] : NAN; }, ileriOl: function (A) { return !(A[1].t === 'sabit' && A[1].v <= 0); } });
    tanim('mov ma', { n: [2, 3], yontem: 2, kur: function (A) { return ortalama(A[0], A[1], A[2] ? A[2].yontem : 's'); } });
    tanim('ema', { n: [2], kur: function (A) { return ortalama(A[0], A[1], 'e'); } });
    tanim('sma', { n: [2], kur: function (A) { return ortalama(A[0], A[1], 's'); } });
    tanim('wma', { n: [2], kur: function (A) { return ortalama(A[0], A[1], 'w'); } });
    tanim('wilders wilder rma', { n: [2], kur: function (A) { return ortalama(A[0], A[1], 'ww'); } });
    tanim('dema', { n: [2], kur: function (A) { var a = ortalama(A[0], A[1], 'e'), ara = { d: [] }, b = ortalama(ara, A[1], 'e'); return { hes: function (i, D) { var x = a.hes(i, D); ara.d[i] = x; var y = b.hes(i, D); return 2 * x - y; } }; } });
    tanim('tema', { n: [2], kur: function (A) { var a = ortalama(A[0], A[1], 'e'), r1 = { d: [] }, b = ortalama(r1, A[1], 'e'), r2 = { d: [] }, c = ortalama(r2, A[1], 'e'); return { hes: function (i, D) { var x = a.hes(i, D); r1.d[i] = x; var y = b.hes(i, D); r2.d[i] = y; var z = c.hes(i, D); return 3 * x - 3 * y + z; } }; } });
    tanim('sum', { n: [2], f: function (A, i) { return pencere(A[0].d, i, Math.round(A[1].d[i]), function (a, b) { return a + b; }); } });
    tanim('hhv', { n: [2], f: function (A, i) { return pencere(A[0].d, i, Math.round(A[1].d[i]), Math.max); } });
    tanim('llv', { n: [2], f: function (A, i) { return pencere(A[0].d, i, Math.round(A[1].d[i]), Math.min); } });
    tanim('hhvbars', { n: [2], f: function (A, i) { var n = Math.round(A[1].d[i]), b = -1, m = -Infinity; if (i - n + 1 < 0) return NAN; for (var j = i - n + 1; j <= i; j++) if (A[0].d[j] >= m) { m = A[0].d[j]; b = j; } return i - b; } });
    tanim('llvbars', { n: [2], f: function (A, i) { var n = Math.round(A[1].d[i]), b = -1, m = Infinity; if (i - n + 1 < 0) return NAN; for (var j = i - n + 1; j <= i; j++) if (A[0].d[j] <= m) { m = A[0].d[j]; b = j; } return i - b; } });
    tanim('highest', { n: [1], dur: true, f: function (A, i, D, S) { var v = A[0].d[i]; if (sayiMi(v) && !(S.m >= v)) S.m = v; return S.m === undefined ? NAN : S.m; } });
    tanim('lowest', { n: [1], dur: true, f: function (A, i, D, S) { var v = A[0].d[i]; if (sayiMi(v) && !(S.m <= v)) S.m = v; return S.m === undefined ? NAN : S.m; } });
    tanim('stdev std', { n: [2, 3], f: function (A, i) { return stdev(A[0].d, i, Math.round(A[1].d[i])); } });
    tanim('var', { n: [2], f: function (A, i) { var s = stdev(A[0].d, i, Math.round(A[1].d[i])); return s * s; } });
    tanim('linearreg linreg', { n: [2], f: function (A, i) { return dogruUcu(A[0].d, i, Math.round(A[1].d[i]), 0); } });
    tanim('tsf', { n: [2], f: function (A, i) { return dogruUcu(A[0].d, i, Math.round(A[1].d[i]), 1); } });
    tanim('linregslope', { n: [2], f: function (A, i) { return egim(A[0].d, i, Math.round(A[1].d[i])); } });
    tanim('correl', { n: [2, 4], f: function (A, i) { var n = Math.round(A[2] ? A[2].d[i] : 20); if (i - n + 1 < 0) return NAN; var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; for (var k = i - n + 1; k <= i; k++) { var x = A[0].d[k], y = A[1].d[k]; if (!sayiMi(x) || !sayiMi(y)) return NAN; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; } var cv = sxy / n - sx * sy / n / n, vx = sxx / n - sx * sx / n / n, vy = syy / n - sy * sy / n / n; return vx > 0 && vy > 0 ? cv / Math.sqrt(vx * vy) : NAN; } });
    tanim('roc', { n: [2, 3], yontem: 2, f: function (A, i) { var n = Math.round(A[1].d[i]), b = i - n >= 0 ? A[0].d[i - n] : NAN, v = A[0].d[i]; return A[2] && A[2].yontem === '$' ? v - b : (v / b - 1) * 100; } });
    tanim('mo momentum', { n: [1, 2], f: function (A, i, D) { var x = A.length > 1 ? A[1].d : D.c, n = Math.round(A[0].d[i]); return i - n >= 0 ? x[i] / x[i - n] * 100 : NAN; } });
    tanim('cross', { n: [2], f: function (A, i) { if (i < 1) return 0; var a = A[0].d, b = A[1].d; return a[i] > b[i] && a[i - 1] <= b[i - 1] ? 1 : 0; } });
    tanim('valuewhen', { n: [3], dur: true, f: function (A, i, D, S) { if (!S.l) S.l = []; var c = A[1].d[i]; if (c && sayiMi(c)) S.l.push(i); var n = Math.round(A[0].d[i]), j = S.l[S.l.length - n]; return j === undefined ? NAN : A[2].d[j]; } });
    tanim('barssince', { n: [1], dur: true, f: function (A, i, D, S) { var c = A[0].d[i]; if (c && sayiMi(c)) S.j = i; return S.j === undefined ? NAN : i - S.j; } });
    var sincef = function (enb, cubuk) { return { n: [3], dur: true, f: function (A, i, D, S) { if (!S.l) { S.l = []; S.m = []; } var c = A[1].d[i], v = A[2].d[i]; if (c && sayiMi(c)) { S.l.push(i); S.m.push({ v: v, j: i }); } for (var k = 0; k < S.m.length; k++) { var q = S.m[k]; if (sayiMi(v) && (!sayiMi(q.v) || (enb ? v > q.v : v < q.v))) { q.v = v; q.j = i; } } var n = Math.round(A[0].d[i]), r = S.m[S.m.length - n]; if (S.m.length > 64) { S.m.shift(); S.l.shift(); } return !r ? NAN : cubuk ? i - r.j : r.v; } }; };
    tanim('highestsince', sincef(true, false)); tanim('lowestsince', sincef(false, false));
    tanim('highestsincebars', sincef(true, true)); tanim('lowestsincebars', sincef(false, true));
    tanim('alert', { n: [2], f: function (A, i) { for (var k = 0; k < Math.round(A[1].d[i]); k++) { var v = i - k >= 0 ? A[0].d[i - k] : 0; if (v && sayiMi(v)) return 1; } return 0; } });
    // fiyat göstergeleri (yalnız fiyata bağlıysa tüm seri bir kez hesaplanır)
    function fiyatX(A, k, D) { return A[k] && A[k].t !== 'sabit' ? A[k] : null; }
    tanim('atr', { n: [0, 1], tum: function (A, D) { return rmaDizi(tr(D), A[0] ? A[0].v : 14); } });
    // RSI(n) | RSI(x, n): Wilder; kaynak her mumda hesaplanan bir seri olabilir (akışlı)
    function kaynakUzunluk(A, varsay) { var x = A.length === 2 ? A[0] : A.length === 1 && A[0].t !== 'sabit' && A[0].t !== 'girdi' ? A[0] : null, n = A.length === 2 ? A[1] : A.length === 1 && !x ? A[0] : null; return { x: x, n: n, v: varsay }; }
    tanim('rsi', { n: [0, 1, 2], kur: function (A) { var k = kaynakUzunluk(A, 14), st = { u: NAN, d: NAN, say: 0, su: 0, sd: 0, p: NAN }; return { hes: function (i, D) { var x = k.x ? k.x.d[i] : D.c[i], n = k.n ? Math.max(1, Math.round(k.n.d[i])) : 14; if (!sayiMi(x)) return NAN; var p = st.p; st.p = x; if (!sayiMi(p)) return NAN; var f = x - p, up = Math.max(f, 0), dn = Math.max(-f, 0); if (st.say < n) { st.su += up; st.sd += dn; st.say++; if (st.say < n) return NAN; st.u = st.su / n; st.d = st.sd / n; } else { st.u = (st.u * (n - 1) + up) / n; st.d = (st.d * (n - 1) + dn) / n; } return st.d === 0 ? (st.u === 0 ? 50 : 100) : 100 - 100 / (1 + st.u / st.d); } }; } });
    tanim('cmo', { n: [1, 2], kur: function (A) { var k = kaynakUzunluk(A, 14), son = []; return { hes: function (i, D) { var x = k.x ? k.x.d : D.c, n = k.n ? Math.max(1, Math.round(k.n.d[i])) : 14; if (i < n) return NAN; var u = 0, d = 0; for (var q = i - n + 1; q <= i; q++) { var f = x[q] - x[q - 1]; if (!sayiMi(f)) return NAN; if (f > 0) u += f; else d -= f; } return u + d > 0 ? 100 * (u - d) / (u + d) : 0; } }; } });
    tanim('macd', { n: [0, 1, 2, 3], yontem: 2, tum: function (A, D) { var a = emaDizi(D.c, A[0] && A[0].v > 0 ? A[0].v : 12), b = emaDizi(D.c, A[1] && A[1].v > 0 ? A[1].v : 26), o = new Float64Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] - b[i]; return o; } });
    tanim('macdtrigger macdsignal', { n: [0, 1], tum: function (A, D) { var a = emaDizi(D.c, 12), b = emaDizi(D.c, 26), m = new Float64Array(a.length); for (var i = 0; i < a.length; i++) m[i] = a[i] - b[i]; return emaDizi(m, A[0] ? A[0].v : 9); } });
    tanim('stofk', { n: [1, 2], tum: function (A, D) { var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n - 1; i < N; i++) { var hh = -Infinity, ll = Infinity; for (var k = i - n + 1; k <= i; k++) { if (D.h[k] > hh) hh = D.h[k]; if (D.l[k] < ll) ll = D.l[k]; } o[i] = hh > ll ? 100 * (D.c[i] - ll) / (hh - ll) : 50; } return A[1] && A[1].v > 1 ? smaDizi(o, A[1].v) : o; } });
    tanim('stofd', { n: [0, 2, 3], yontem: 2, tum: function (A, D) { if (!A.length) A = [{ v: 5 }, { v: 3 }]; A = A.filter(function (z) { return z.t !== 'yontem'; }); var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n - 1; i < N; i++) { var hh = -Infinity, ll = Infinity; for (var k = i - n + 1; k <= i; k++) { if (D.h[k] > hh) hh = D.h[k]; if (D.l[k] < ll) ll = D.l[k]; } o[i] = hh > ll ? 100 * (D.c[i] - ll) / (hh - ll) : 50; } var k1 = A.length === 3 ? smaDizi(o, A[1].v) : o; return smaDizi(k1, A[A.length - 1].v); } });
    tanim('stoch', { n: [2], tum: function (A, D) { var n = A[0].v, s = A[1].v, N = D.c.length, u = new Float64Array(N).fill(NAN), a = new Float64Array(N).fill(NAN), o = new Float64Array(N).fill(NAN); for (var i = n - 1; i < N; i++) { var hh = -Infinity, ll = Infinity; for (var k = i - n + 1; k <= i; k++) { if (D.h[k] > hh) hh = D.h[k]; if (D.l[k] < ll) ll = D.l[k]; } u[i] = D.c[i] - ll; a[i] = hh - ll; } for (var j = n + s - 2; j < N; j++) { var su = 0, sa = 0; for (var q = j - s + 1; q <= j; q++) { su += u[q]; sa += a[q]; } o[j] = sa > 0 ? 100 * su / sa : 50; } return o; } });
    tanim('stochrsi', { n: [1, 2, 3], tum: function (A, D) { var n = A[0].v, r = rsiDizi(D.c, n), N = r.length, o = new Float64Array(N).fill(NAN); for (var i = 0; i < N; i++) { var hh = pencere(r, i, n, Math.max), ll = pencere(r, i, n, Math.min); o[i] = hh > ll ? (r[i] - ll) / (hh - ll) : NAN; } return o; } });
    tanim('willr', { n: [1], tum: function (A, D) { var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n - 1; i < N; i++) { var hh = pencere(D.h, i, n, Math.max), ll = pencere(D.l, i, n, Math.min); o[i] = hh > ll ? -100 * (hh - D.c[i]) / (hh - ll) : -50; } return o; } });
    tanim('cci', { n: [0, 1], tum: function (A, D) { var n = A[0] ? A[0].v : 14, N = D.c.length, tp = new Float64Array(N), o = new Float64Array(N).fill(NAN); for (var i = 0; i < N; i++) tp[i] = (D.h[i] + D.l[i] + D.c[i]) / 3; var m = smaDizi(tp, n); for (var j = n - 1; j < N; j++) { var md = 0; for (var k = j - n + 1; k <= j; k++) md += Math.abs(tp[k] - m[j]); md /= n; o[j] = md > 0 ? (tp[j] - m[j]) / (0.015 * md) : 0; } return o; } });
    tanim('adx', { n: [0, 1], tum: function (A, D) { return dmi(D, A[0] ? A[0].v : 14).adx; } });
    tanim('pdi', { n: [1], tum: function (A, D) { return dmi(D, A[0].v).pdi; } });
    tanim('mdi', { n: [1], tum: function (A, D) { return dmi(D, A[0].v).mdi; } });
    tanim('mfi', { n: [1], tum: function (A, D) { var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n; i < N; i++) { var p = 0, m = 0; for (var k = i - n + 1; k <= i; k++) { var t1 = (D.h[k] + D.l[k] + D.c[k]) / 3, t0 = (D.h[k - 1] + D.l[k - 1] + D.c[k - 1]) / 3, f = t1 * D.v[k]; if (t1 > t0) p += f; else if (t1 < t0) m += f; } o[i] = m > 0 ? 100 - 100 / (1 + p / m) : 100; } return o; } });
    tanim('obv', { n: [0, 1], tum: function (A, D) { var N = D.c.length, o = new Float64Array(N); for (var i = 1; i < N; i++) o[i] = o[i - 1] + (D.c[i] > D.c[i - 1] ? D.v[i] : D.c[i] < D.c[i - 1] ? -D.v[i] : 0); return o; } });
    tanim('pvi nvi', { n: [0], tum: function (A, D, ad) { var N = D.c.length, o = new Float64Array(N); o[0] = 1000; for (var i = 1; i < N; i++) { var art = D.v[i] > D.v[i - 1]; o[i] = (ad === 'pvi' ? art : D.v[i] < D.v[i - 1]) ? o[i - 1] * D.c[i] / D.c[i - 1] : o[i - 1]; } return o; } });
    tanim('aroonup', { n: [1], tum: function (A, D) { var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n; i < N; i++) { var b = i, m = -Infinity; for (var k = i - n; k <= i; k++) if (D.h[k] >= m) { m = D.h[k]; b = k; } o[i] = 100 * (n - (i - b)) / n; } return o; } });
    tanim('aroondown', { n: [1], tum: function (A, D) { var n = A[0].v, N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n; i < N; i++) { var b = i, m = Infinity; for (var k = i - n; k <= i; k++) if (D.l[k] <= m) { m = D.l[k]; b = k; } o[i] = 100 * (n - (i - b)) / n; } return o; } });
    tanim('ewo', { n: [0, 2], tum: function (A, D) { var a = smaDizi(D.c, A[0] ? A[0].v : 5), b = smaDizi(D.c, A[1] ? A[1].v : 35), o = new Float64Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] - b[i]; return o; } });
    tanim('tenkansen', { n: [0, 1], tum: function (A, D) { var n = A[0] ? A[0].v : 9; return ortaKanal(D, n, 0); } });
    tanim('kijunsen', { n: [0, 1], tum: function (A, D) { var n = A[0] ? A[0].v : 26; return ortaKanal(D, n, 0); } });
    tanim('senkouspana', { n: [0], tum: function (A, D) { var t = ortaKanal(D, 9, 0), k = ortaKanal(D, 26, 0), N = t.length, o = new Float64Array(N).fill(NAN); for (var i = 26; i < N; i++) o[i] = (t[i - 26] + k[i - 26]) / 2; return o; } });
    tanim('senkouspanb', { n: [0], tum: function (A, D) { var b = ortaKanal(D, 52, 0), N = b.length, o = new Float64Array(N).fill(NAN); for (var i = 26; i < N; i++) o[i] = b[i - 26]; return o; } });
    function ortaKanal(D, n) { var N = D.c.length, o = new Float64Array(N).fill(NAN); for (var i = n - 1; i < N; i++) o[i] = (pencere(D.h, i, n, Math.max) + pencere(D.l, i, n, Math.min)) / 2; return o; }
    tanim('bbandtop bbandbot', { n: [3, 4], yontem: 2, f: function (A, i, D, S, B, ad) { var n = Math.round(A[1].d[i]), sd = A[A.length - 1].d[i], m = 0; if (i - n + 1 < 0) return NAN; for (var k = i - n + 1; k <= i; k++) m += A[0].d[k]; m /= n; var s = stdev(A[0].d, i, n); return ad === 'bbandtop' ? m + sd * s : m - sd * s; } });
    tanim('bband', { n: [3, 4], yontem: 2, kur: function (A) { return ortalama(A[0], A[1], A[2] && A[2].yontem || 's'); } });
    tanim('inside', { n: [0], f: function (A, i, D) { return i && D.h[i] < D.h[i - 1] && D.l[i] > D.l[i - 1] ? 1 : 0; } });
    tanim('outside', { n: [0], f: function (A, i, D) { return i && D.h[i] > D.h[i - 1] && D.l[i] < D.l[i - 1] ? 1 : 0; } });
    // OscP(kısa, uzun, yöntem, $|%): fiyat osilatörü
    tanim('oscp', { n: [4], kur: function (A) { var a = ortalama({ d: null }, A[0], A[2].yontem || 's'), b = ortalama({ d: null }, A[1], A[2].yontem || 's'); return { hes: function (i, D) { if (!a.x) { a = ortalama({ d: D.c }, A[0], A[2].yontem || 's'); b = ortalama({ d: D.c }, A[1], A[2].yontem || 's'); a.x = 1; } var p = a.hes(i, D), q = b.hes(i, D); return A[3].yontem === '$' ? p - q : (p / q - 1) * 100; } }; }, yontem: 2 });
    // MOST (Anıl Özekşi, açık formülle aynı: EMA ± % bant, kırılımla taraf değiştirir) ve OTT
    tanim('most', { n: [3], dur: true, kur: function (A) { var e = ortalama(A[0], A[1], 'e'); return { hes: function (i, D, S) { var a1 = e.hes(i, D), p = A[2].d[i] / 100; if (!sayiMi(a1)) return NAN; var a2 = a1 * (1 - p), a3 = a1 * (1 + p); if (S.y === undefined) { S.y = 1; S.b1 = a2; S.b2 = a3; return a2; } var b1 = a1 < S.b1 ? a2 : (a2 > S.b1 ? a2 : S.b1), b2 = a1 > S.b2 ? a3 : (a3 < S.b2 ? a3 : S.b2); if (S.y < 0 && a1 > S.b2) S.y = 1; else if (S.y > 0 && a1 < S.b1) S.y = -1; S.b1 = b1; S.b2 = b2; return S.y > 0 ? b1 : b2; } }; } });
    tanim('qqef qqes', { n: [0, 1, 2, 3], tumAd: function (A, D, ad) { var n = A[0] ? A[0].v : 14, m = A[1] ? A[1].v : 5, r = emaDizi(rsiDizi(D.c, n), m); if (ad === 'qqef') return r; var N = r.length, d = new Float64Array(N).fill(NAN); for (var i = 1; i < N; i++) d[i] = Math.abs(r[i] - r[i - 1]); var w = 2 * n - 1, at = emaDizi(emaDizi(d, w), w), o = new Float64Array(N).fill(NAN), tr0 = NAN; for (var j = 0; j < N; j++) { if (!sayiMi(r[j]) || !sayiMi(at[j])) continue; var dar = at[j] * 4.236, lo = r[j] - dar, hi = r[j] + dar; if (!sayiMi(tr0)) tr0 = lo; else if (r[j] > tr0) { tr0 = r[j - 1] > tr0 ? Math.max(tr0, lo) : lo; } else { tr0 = r[j - 1] < tr0 ? Math.min(tr0, hi) : hi; } o[j] = tr0; } return o; } });
    tanim('proc', { n: [1, 2], kur: function (A) { var x = A.length === 2 ? A[0] : null, nn = A[A.length - 1]; return { hes: function (i, D) { var d = x ? x.d : D.c, n = Math.round(nn.d[i]); return i - n >= 0 ? (d[i] / d[i - n] - 1) * 100 : NAN; } }; } });
    tanim('dis disparity', { n: [1, 2], kur: function (A) { var x = A.length === 2 ? A[0] : null, m = ortalama({ d: null }, A[A.length - 1], 's'); return { hes: function (i, D) { if (!m.k) { m = ortalama({ d: x ? x.d : D.c }, A[A.length - 1], 's'); m.k = 1; } var a = m.hes(i, D), v = (x ? x.d : D.c)[i]; return (v / a - 1) * 100; } }; } });
    tanim('stosk', { n: [2], tum: function (A, D) { return F.stoch.tum(A, D); } });
    tanim('arsi', { n: [1, 2], kur: function (A) { var x = A.length === 2 ? A[0] : null, nn = A[A.length - 1], st = { um: 0, dm: 0 }; return { hes: function (i, D) { var d = x ? x.d : D.c, n = Math.round(nn.d[i]); if (i < n) return NAN; var uc = 0; for (var k = i - n + 1; k <= i; k++) if (d[k] - d[k - 1] >= 0) uc++; var dc = n - uc, f = d[i] - d[i - 1], a1 = uc ? 1 / uc : 0, a2 = dc ? 1 / dc : 0; st.um = (f >= 0 ? f : 0) * a1 + st.um * (1 - a1); st.dm = (f < 0 ? -f : 0) * a2 + st.dm * (1 - a2); return st.dm > 0 ? 100 - 100 / (1 + st.um / st.dm) : 100; } }; } });
    // Parabolik SAR (Wilder): SAR(adım, en çok)
    tanim('sar psar', { n: [0, 2], tum: function (A, D) { var adim = A[0] ? A[0].v : 0.02, enc = A[1] ? A[1].v : 0.2, N = D.c.length, o = new Float64Array(N).fill(NAN); if (N < 2) return o; var yuk = D.c[1] >= D.c[0], s = yuk ? D.l[0] : D.h[0], ep = yuk ? D.h[1] : D.l[1], af = adim; for (var i = 1; i < N; i++) { s = s + af * (ep - s); if (yuk) { s = Math.min(s, D.l[i - 1], i > 1 ? D.l[i - 2] : D.l[i - 1]); if (D.l[i] < s) { yuk = false; s = ep; ep = D.l[i]; af = adim; } else if (D.h[i] > ep) { ep = D.h[i]; af = Math.min(enc, af + adim); } } else { s = Math.max(s, D.h[i - 1], i > 1 ? D.h[i - 2] : D.h[i - 1]); if (D.h[i] > s) { yuk = true; s = ep; ep = D.h[i]; af = adim; } else if (D.l[i] < ep) { ep = D.l[i]; af = Math.min(enc, af + adim); } } o[i] = s; } return o; } });
    // Relative Volatility Index (Dorsey): RSI mantığı, fark yerine 10 mumluk standart sapma
    tanim('rvi', { n: [0, 1], tum: function (A, D) { var n = A[0] ? A[0].v : 14, N = D.c.length, u = new Float64Array(N).fill(NAN), d = new Float64Array(N).fill(NAN), o = new Float64Array(N).fill(NAN); for (var i = 10; i < N; i++) { var sd = stdev(D.c, i, 10); u[i] = D.c[i] > D.c[i - 1] ? sd : 0; d[i] = D.c[i] < D.c[i - 1] ? sd : 0; } u = emaDizi(u, 2 * n - 1); d = emaDizi(d, 2 * n - 1); for (var k = 0; k < N; k++) if (u[k] + d[k] > 0) o[k] = 100 * u[k] / (u[k] + d[k]); return o; } });
    // geleceğe bakanlar
    var REF_ILERI = { n: [2], ileri: true, kaynak: 0, son: function (A, D, x) { var k = Math.round(A[1].v), N = x.length, o = new Float64Array(N).fill(NAN); for (var i = 0; i + k < N; i++) o[i] = x[i + k]; return o; } };
    tanim('lastvalue', { n: [1], ileri: true, kaynak: 0, son: function (A, D, x) { var N = x.length, j = N - 1; while (j > 0 && !sayiMi(x[j])) j--; var v = x[j], o = new Float64Array(N); o.fill(v); return o; } });
    tanim('zig zigzag', { n: [3], ileri: true, kaynak: 0, yontem: 2, son: function (A, D, x, i0) { return zigzag(x, A[1].v, !(A[2] && A[2].yontem === '$')).z; } });
    // PolyReg(x, n, derece): son n mumun en küçük kareler polinomu (Belkhayate barycentre); PolyStd: artıkların standart sapması.
    // Uydurma SON muma göre yapılır: yeni mum gelince bütün eğri yeniden çizilir (geleceğe bakar).
    function polyUydur(x, n, der) {
      var N = x.length, son = N - 1; while (son > 0 && !sayiMi(x[son])) son--; var bas = son - n + 1; if (bas < 0 || n < der + 2) return null;
      der = Math.max(1, Math.min(6, Math.round(der))); var m = der + 1, A = [], B = [];
      for (var r = 0; r < m; r++) { A.push(new Array(m).fill(0)); B.push(0); }
      for (var i = bas; i <= son; i++) { var t = (i - bas) / (n - 1) * 2 - 1, y = x[i], p = [1]; if (!sayiMi(y)) return null; for (var k = 1; k <= 2 * der; k++) p.push(p[k - 1] * t); for (var a = 0; a < m; a++) { B[a] += y * p[a]; for (var b = 0; b < m; b++) A[a][b] += p[a + b]; } }
      for (var c = 0; c < m; c++) { var piv = c; for (var q = c + 1; q < m; q++) if (Math.abs(A[q][c]) > Math.abs(A[piv][c])) piv = q; var tmp = A[c]; A[c] = A[piv]; A[piv] = tmp; var tb = B[c]; B[c] = B[piv]; B[piv] = tb; if (Math.abs(A[c][c]) < 1e-14) return null; for (var q2 = c + 1; q2 < m; q2++) { var f = A[q2][c] / A[c][c]; for (var z = c; z < m; z++) A[q2][z] -= f * A[c][z]; B[q2] -= f * B[c]; } }
      var k0 = new Array(m); for (var c2 = m - 1; c2 >= 0; c2--) { var sum = B[c2]; for (var z2 = c2 + 1; z2 < m; z2++) sum -= A[c2][z2] * k0[z2]; k0[c2] = sum / A[c2][c2]; }
      var o = new Float64Array(N).fill(NAN), ss = 0;
      for (var j = bas; j <= son; j++) { var tt = (j - bas) / (n - 1) * 2 - 1, v = 0, pw = 1; for (var e2 = 0; e2 < m; e2++) { v += k0[e2] * pw; pw *= tt; } o[j] = v; ss += (x[j] - v) * (x[j] - v); }
      return { o: o, sd: Math.sqrt(ss / n), bas: bas, son: son };
    }
    tanim('polyreg', { n: [3], ileri: true, kaynak: 0, son: function (A, D, x) { var r = polyUydur(x, Math.round(A[1].v), A[2].v); return r ? r.o : new Float64Array(x.length).fill(NAN); } });
    tanim('polystd', { n: [3], ileri: true, kaynak: 0, son: function (A, D, x) { var r = polyUydur(x, Math.round(A[1].v), A[2].v), o = new Float64Array(x.length).fill(NAN); if (r) for (var i = r.bas; i <= r.son; i++) o[i] = r.sd; return o; } });
    var tepeDip = function (tepe, cubuk) { return { n: [3], ileri: true, kaynak: 1, son: function (A, D, x) { var zz = zigzag(x, A[2].v, true), piv = zz.piv, N = x.length, o = new Float64Array(N).fill(NAN), sira = Math.round(A[0].v); var l = []; for (var k = 1; k < piv.length - 1; k++) { var a = piv[k - 1][1], b = piv[k][1], c = piv[k + 1][1]; if (tepe ? b > a && b > c : b < a && b < c) l.push(piv[k]); } var q = 0, gecmis = []; for (var i = 0; i < N; i++) { while (q < l.length && l[q][0] <= i) gecmis.push(l[q++]); var p = gecmis[gecmis.length - sira]; o[i] = p ? (cubuk ? i - p[0] : p[1]) : NAN; } return o; } }; };
    tanim('peak', tepeDip(true, false)); tanim('trough', tepeDip(false, false)); tanim('peakbars', tepeDip(true, true)); tanim('troughbars', tepeDip(false, true));
    var DESTEKSIZ = { security: 'başka sembolün verisi (Security) desteklenmiyor', fml: 'başka formüle başvuru (Fml) desteklenmiyor', printf: 'yazı çıktısı (AmiBroker) desteklenmiyor', plot: 'AmiBroker Plot() söz dizimi', plotshapes: 'AmiBroker söz dizimi', setoption: 'AmiBroker söz dizimi', param: 'AmiBroker söz dizimi', paramoptimize: 'AmiBroker söz dizimi', datakanal: 'Matriks veri kanalı desteklenmiyor', setlineweight: 'AmiBroker söz dizimi', setdefaultcolor: 'ThinkScript söz dizimi', setpaintingstrategy: 'ThinkScript söz dizimi' };

    /* ---------- derleme ---------- */
    function derle(metin, secenek) {
      secenek = secenek || {};
      var matriks = secenek.lehce !== 'metastock', dogru = matriks ? -1 : 1;
      var ifadeler = ayristir(sozcukle(metin));
      var girdiler = [], gAd = {}, degler = {}, dugum = [], ciktilar = [], ileri = false, uyari = [];
      var yeniD = function (o) { o.d = null; o.no = dugum.length; dugum.push(o); return o; };
      var sabitD = function (v) { return yeniD({ t: 'sabit', v: v }); };
      var kapsamPrev = null;
      function cevir(e) {
        if (e.t === 'sayi') return sabitD(e.v);
        if (e.t === 'metin') return sabitD(NAN);
        if (e.t === 'yontem') return { t: 'yontem', yontem: e.k };
        if (e.t === 'prev') { if (!kapsamPrev) hataAt('PREV yalnız bir atamanın içinde kullanılır', 0); kapsamPrev.prev = true; return yeniD({ t: 'prev', hedef: kapsamPrev }); }
        if (e.t === 'ad') {
          if (degler[e.k]) return degler[e.k];
          if (VERI[e.k]) return yeniD({ t: 'veri', k: VERI[e.k] });
          if (/^opt\d+$/.test(e.k)) { var g0 = girdiEkle(e.ad, 1, 1000, 1); g0.opt = true; return g0.dugum; }
          if (F[e.k] && F[e.k].n && F[e.k].n[0] === 0) return cevir({ t: 'f', k: e.k, ad: e.ad, args: [] });
          hataAt('Tanımsız ad: ' + e.ad + ' (satır ' + e.satir + ')', e.poz);
        }
        if (e.t === 'tek') { var a = cevir(e.a); return yeniD({ t: 'islem', o: e.o === '-' ? 'neg' : 'not', a: a }); }
        if (e.t === 'op') { var x = cevir(e.a), y = cevir(e.b); if (x.t === 'yontem' || y.t === 'yontem') hataAt('"' + e.o + '" işleminde geçersiz terim', 0); return yeniD({ t: 'islem', o: e.o, a: x, b: y }); }
        if (e.t === 'f') {
          if (DESTEKSIZ[e.k]) hataAt(DESTEKSIZ[e.k], e.poz);
          if (e.k === 'input') { var ad = e.args[0] && e.args[0].t === 'metin' ? e.args[0].v : 'Girdi', sy = e.args.slice(1).map(function (z) { return z.t === 'sayi' ? z.v : z.t === 'tek' && z.a.t === 'sayi' ? -z.a.v : NAN; }); var g = girdiEkle(ad, sy[0], sy[1], sy[2]); return g.dugum; }
          var tn = F[e.k]; if (!tn) hataAt('Bilinmeyen işlev: ' + e.ad + '() (satır ' + e.satir + ')', e.poz);
          if (e.k === 'ref' && e.args.length === 2) { var ka = e.args[1]; var kv = ka.t === 'sayi' ? ka.v : ka.t === 'tek' && ka.a.t === 'sayi' ? -ka.a.v : NAN; if (kv > 0) tn = REF_ILERI; else if (!sayiMi(kv)) uyari.push('Ref() uzunluğu sabit değil (satır ' + e.satir + ')'); }
          var A = e.args.map(function (z, k) {
            if (tn.yontem === k && z.t === 'ad' && YONTEM[z.k]) return { t: 'yontem', yontem: YONTEM[z.k] };
            if (tn.yontem === k && z.t === 'yontem') return { t: 'yontem', yontem: z.k };
            if (tn.yontem === k && z.t === 'ad' && (z.k === 'percent' || z.k === 'points')) return { t: 'yontem', yontem: z.k === 'percent' ? '%' : '$' };
            return z.t === 'yontem' ? { t: 'yontem', yontem: z.k } : cevir(z);
          });
          if (tn.n[1] !== undefined && tn.n.length === 2 && tn.n[1] >= tn.n[0] && tn.n[1] < 9 && (A.length < tn.n[0] || A.length > tn.n[1])) hataAt(e.ad + '() ' + tn.n[0] + '–' + tn.n[1] + ' girdi alır, ' + A.length + ' verildi (satır ' + e.satir + ')', e.poz);
          if (tn.n.length === 1 && A.length !== tn.n[0] && !(tn.n[0] === 0 && A.length === 0)) hataAt(e.ad + '() ' + tn.n[0] + ' girdi alır, ' + A.length + ' verildi (satır ' + e.satir + ')', e.poz);
          if (tn.n.length > 2 && tn.n.indexOf(A.length) < 0) hataAt(e.ad + '() için girdi sayısı uygun değil (satır ' + e.satir + ')', e.poz);
          var sabitler = A.every(function (z) { return z.t === 'sabit' || z.t === 'yontem' || (z.t === 'girdi'); });
          var nd = yeniD({ t: 'f', k: e.k, A: A, tn: tn });
          if (tn.ileri) ileri = true;
          if ((tn.tum || tn.tumAd) && A[0] && A[0].t === 'veri' && A.length > 1) { nd.kaynak = A[0].k; nd.A = A = A.slice(1); sabitler = A.every(function (z) { return z.t === 'sabit' || z.t === 'yontem' || z.t === 'girdi'; }); }
          if ((tn.tum || tn.tumAd) && !sabitler) hataAt(e.ad + '() uzunluk girdileri sabit ya da Input olmalı', e.poz);
          return nd;
        }
        hataAt('Çözülemeyen ifade', 0);
      }
      function girdiEkle(ad, min, max, v) {
        var k = String(ad).trim() || 'Girdi', anahtar = 'g' + girdiler.length;
        if (gAd[k]) return gAd[k];
        var dd = yeniD({ t: 'girdi', v: sayiMi(v) ? v : sayiMi(min) ? min : 1, anahtar: anahtar });
        var g = { ad: k, k: anahtar, min: sayiMi(min) ? min : 0, max: sayiMi(max) ? max : 1e9, v: dd.v, dugum: dd };
        g.yuzde = /%|yüzde|yuzde|percent|perc|stop|oran/i.test(k) && !/period|per[iy]od|uzun|len/i.test(k);
        girdiler.push(g); gAd[k] = g; return g;
      }
      ifadeler.forEach(function (s, no) {
        if (s.atama) {
          var hedef = { t: 'deg', ad: s.ad, prev: false }; kapsamPrev = hedef;
          var kok = cevir(s.e); kapsamPrev = null;
          if (hedef.prev) { var sar = yeniD({ t: 'kok', a: kok, prevHedef: hedef }); hedef.dugum = sar; degler[s.atama] = sar; }
          else { if (kok.t === 'girdi' && s.e.t === 'f' && s.e.k === 'input') { var gg = girdiler[girdiler.length - 1]; if (gg && gg.dugum === kok && gg.ad === 'Girdi') gg.ad = s.ad; } degler[s.atama] = kok; kok.ad = kok.ad || s.ad; }
        } else {
          var hc = { t: 'deg', ad: 'çıktı', prev: false }; kapsamPrev = hc;
          var d = cevir(s.e); kapsamPrev = null;
          if (hc.prev) { d = yeniD({ t: 'kok', a: d, prevHedef: hc }); hc.dugum = d; }
          var sev = (s.seviye || []).map(function (z) { var c = cevir(z); return c.t === 'sabit' ? c.v : NAN; }).filter(sayiMi);
          ciktilar.push({ dugum: d, satir: s.satir, ad: s.adli || d.ad || (s.e.t === 'ad' ? s.e.ad : null), seviye: sev, sabit: d.t === 'sabit' || (d.t === 'islem' && d.o === 'neg' && d.a.t === 'sabit') ? (d.t === 'sabit' ? d.v : -d.a.v) : null });
        }
      });
      if (!ciktilar.length) {
        // çıktısız formül: son atama çizilir (forumda sık rastlanan biçim)
        var son = ifadeler[ifadeler.length - 1]; if (!son || !son.atama) hataAt('Formülde çizilecek ifade yok', 0);
        ciktilar.push({ dugum: degler[son.atama], ad: son.ad, seviye: [], sabit: null, ortuk: true });
      }
      return { girdiler: girdiler, ciktilar: ciktilar, ileri: ileri, dugum: dugum, matriks: matriks, degler: degler, uyari: uyari,
        hesapla: function (bars, deger) { return calistir(this, bars, deger || {}, dogru); } };
    }
    function islemYap(o, a, b, dogru) {
      switch (o) {
        case '+': return a + b; case '-': return a - b; case '*': return a * b;
        case '/': return b === 0 ? NAN : a / b; case '^': return Math.pow(a, b);
        case '>': return a > b ? dogru : 0; case '<': return a < b ? dogru : 0; case '>=': return a >= b ? dogru : 0; case '<=': return a <= b ? dogru : 0;
        case '=': return Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b)) ? dogru : 0; case '<>': return Math.abs(a - b) > 1e-12 * Math.max(1, Math.abs(a), Math.abs(b)) ? dogru : 0;
        case 'and': return a && b && sayiMi(a) && sayiMi(b) ? dogru : 0; case 'or': return (a && sayiMi(a)) || (b && sayiMi(b)) ? dogru : 0;
      }
      return NAN;
    }
    function calistir(P, bars, deger, dogru) {
      var N = bars.length, D = { o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N), v: new Float64Array(N), t: new Float64Array(N), typ: new Float64Array(N) };
      for (var i = 0; i < N; i++) { var b = bars[i]; D.o[i] = b.o; D.h[i] = b.h; D.l[i] = b.l; D.c[i] = b.c; D.v[i] = (b.va || 0) + (b.vt || 0) || b.v || 0; D.t[i] = b.t; D.typ[i] = (b.h + b.l + b.c) / 3; }
      var dg = P.dugum, ileriDugum = dg.filter(function (z) { return z.t === 'f' && z.tn.son; }), bilgi = {};
      var sab = function (a) { return a && (a.t === 'sabit' || a.t === 'girdi') ? { t: 'sabit', v: a.d[0] } : a && a.t === 'yontem' ? a : a; };
      function gecis(sabitSon) {
        dg.forEach(function (z) {
          z.S = {}; z.yur = null; z.hazir = false;
          if (z.t === 'sabit') { z.d = new Float64Array(N); z.d.fill(z.v); }
          else if (z.t === 'girdi') { var v = deger[z.anahtar]; z.d = new Float64Array(N); z.d.fill(sayiMi(+v) && v !== '' && v !== null ? +v : z.v); }
          else if (z.t === 'veri') z.d = D[z.k];
          else z.d = new Float64Array(N).fill(NAN);
        });
        dg.forEach(function (z) {
          if (z.t !== 'f') return;
          if (z.tn.son) { if (sabitSon[z.no]) z.d = sabitSon[z.no]; z.hazir = true; return; }
          var Dk = z.kaynak && z.kaynak !== 'c' ? Object.assign({}, D, { c: D[z.kaynak] }) : D;
          if (z.tn.tum) { z.d = z.tn.tum(z.A.map(sab), Dk, z.k); z.hazir = true; return; }
          if (z.tn.tumAd) { z.d = z.tn.tumAd(z.A.map(sab), Dk, z.k); z.hazir = true; return; }
          if (z.tn.kur) z.yur = z.tn.kur(z.A);
        });
        for (var i = 0; i < N; i++) {
          for (var k = 0; k < dg.length; k++) {
            var z = dg[k], v;
            if (z.t === 'sabit' || z.t === 'girdi' || z.t === 'veri' || z.hazir || z.t === 'yontem') continue;
            if (z.t === 'islem') {
              var a = z.a.d[i];
              if (z.o === 'neg') v = -a;
              else if (z.o === 'not') v = a === 0 ? dogru : sayiMi(a) ? 0 : NAN;
              else { var bb = z.b.d[i]; v = z.o === 'and' || z.o === 'or' ? islemYap(z.o, a, bb, dogru) : sayiMi(a) && sayiMi(bb) ? islemYap(z.o, a, bb, dogru) : NAN; }
            } else if (z.t === 'prev') { v = i > 0 ? z.hedef.dugum.d[i - 1] : 0; if (!sayiMi(v)) v = 0; }
            else if (z.t === 'kok') v = z.a.d[i];
            else if (z.yur) v = z.yur.hes(i, D, z.S);
            else v = z.tn.f(z.A, i, D, z.S, bilgi, z.k);
            z.d[i] = v;
          }
        }
      }
      // geleceğe bakan düğümler: argüman tamamlanınca hesaplanır, sonuç sabitlenip yeniden geçilir (iç içe en çok 5 kat)
      var sabitSon = {}, tekrar = 0;
      for (;;) {
        gecis(sabitSon);
        var degisti = false;
        ileriDugum.forEach(function (z) { var x = z.A[z.tn.kaynak || 0]; if (!x || !x.d) return; var r = z.tn.son(z.A.map(sab), D, Array.prototype.slice.call(x.d)); if (!sabitSon[z.no] || !esitDizi(sabitSon[z.no], r)) { sabitSon[z.no] = r; degisti = true; } });
        if (!degisti || ++tekrar > 5) break;
      }
      return { ciktilar: P.ciktilar.map(function (c) { return { ad: c.ad, d: c.dugum.d, seviye: c.seviye, sabit: c.sabit }; }), ileri: P.ileri, N: N };
    }
    function esitDizi(a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) { var x = a[i], y = b[i]; if (x !== y && !(x !== x && y !== y)) return false; } return true; }
    /** Forumdan / sohbetten yapıştırılan metni derlenebilir hâle getirir: düzyazı satırlarını atar, kod sonrası yorumu keser.
     *  Kodun anlamını değiştirmez (yalnız satır siler ya da satırı hatalı belirteçten keser); ne yaptığını notlar'a yazar. */
    function onar(kod, secenek) {
      var satirlar = String(kod || '').replace(/\r/g, '').replace(/\[\/?quote[^\]]*\]/gi, '').replace(/[−–]/g, '-').replace(/[“”]/g, '"').split('\n').map(function (x) {
        var m = /^\s*([A-Za-zğüşıöçĞÜŞİÖÇ]\w*)\s*-{3,}>?\s*(.+)$/.exec(x); if (m && !/:=/.test(x)) return m[1] + ' : ' + m[2].replace(/\s-{2,}.*$/, '');
        return x.replace(/\s*(-{3,}>?|={2,}>+|\.{4,}).*$/, '');
      });
      var notlar = [];
      for (var k = 0; k < 60; k++) {
        var metin = satirlar.join('\n');
        if (!metin.trim()) return { hata: 'Kod kalmadı', notlar: notlar };
        try { return { P: derle(metin, secenek), kod: metin, notlar: notlar }; }
        catch (e) {
          var L = (metin.slice(0, e.poz || 0).match(/\n/g) || []).length; if (L >= satirlar.length) L = satirlar.length - 1;
          var satir = satirlar[L], basP = L ? metin.split('\n').slice(0, L).join('\n').length + 1 : 0, kol = (e.poz || 0) - basP, once = satir.slice(0, Math.max(0, kol)).trim();
          if (kol > 3 && /[;)\w]\s*$/.test(once) && !/^(Tanımsız|Bilinmeyen|PREV|başka|Matriks|AmiBroker|ThinkScript)/.test(e.message)) { satirlar[L] = satir.slice(0, kol); notlar.push('satır ' + (L + 1) + ' kesildi: ' + satir.slice(kol).trim().slice(0, 40)); }
          else { notlar.push('satır ' + (L + 1) + ' atıldı: ' + satir.trim().slice(0, 50) + ' (' + e.message.slice(0, 60) + ')'); satirlar.splice(L, 1); }
        }
      }
      return { hata: 'Onarılamadı', notlar: notlar };
    }
    return { derle: derle, onar: onar, sozcukle: sozcukle, ayristir: ayristir, islevler: function () { return Object.keys(F).sort(); }, zigzag: zigzag, sayiMi: sayiMi };
  })();
