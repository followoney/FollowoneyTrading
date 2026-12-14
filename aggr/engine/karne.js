  // ---------- SİNYAL KARNESİ (v57) ----------
  // Göstergenin kendi pozisyon dizisinden (−1 / 0 / +1, yalnız KAPANMIŞ mumlar) işlemleri çıkarır ve ücret sonrası ölçer.
  // Giriş ve çıkış, yönün değiştiği mumun kapanışında: geleceğe bakmaz, yeniden çizim yoksa canlıda alınabilecek fiyat budur.
  // Ücret: kâğıt hesabındaki piyasa (alıcı) ücreti × 2 (gidiş-dönüş). Kayma eklenmez; gerçek sonuç bundan biraz kötüdür.
  // Testere = lehine 1 ATR(14) bile gitmeden kapanan işlem (sahte sinyalin ölçüsü).
  // Hüküm: en az 30 işlem; t ≥ 2 ve iki yarının ikisi de artı → "kanıt var"; ortalama artı ama zayıf → "zayıf"; değilse "kanıt yok".
  function karneUcretBp() { var u = ui.kagit && ui.kagit.ucret ? +ui.kagit.ucret.piyasa : 0.05; return 2 * (isFinite(u) ? u : 0.05) * 100; }
  function karneHesap(B, poz, ucretBp) {
    var n = Math.min(B.length, poz.length), a = NaN, ac = null, R = [], G = [], tes = 0, kaz = 0;
    if (!(ucretBp >= 0)) ucretBp = karneUcretBp();
    for (var i = 0; i < n; i++) {
      var b = B[i], tr = i ? Math.max(b.h - b.l, Math.abs(b.h - B[i - 1].c), Math.abs(b.l - B[i - 1].c)) : b.h - b.l;
      a = isFinite(a) ? a + (tr - a) / 14 : tr;
      var p = poz[i] > 0 ? 1 : poz[i] < 0 ? -1 : 0;
      if (ac && i > ac.i) ac.en = Math.max(ac.en, ac.y > 0 ? b.h - ac.g : ac.g - b.l);
      if (ac && p !== ac.y) {
        var g = ac.y * (b.c / ac.g - 1) * 1e4, r = g - ucretBp;
        G.push(g); R.push(r); if (r > 0) kaz++; if (ac.en < ac.atr) tes++;
        ac = null;
      }
      if (!ac && p && i < n - 1) ac = { i: i, y: p, g: b.c, en: 0, atr: a };
    }
    var k = R.length, ort = function (L) { var s = 0; for (var q = 0; q < L.length; q++) s += L[q]; return L.length ? s / L.length : 0; };
    var m = ort(R), v = 0; for (var q = 0; q < k; q++) v += (R[q] - m) * (R[q] - m);
    var sd = k > 1 ? Math.sqrt(v / (k - 1)) : 0, t = sd > 0 ? m / (sd / Math.sqrt(k)) : 0, y1 = ort(R.slice(0, k >> 1)), y2 = ort(R.slice(k >> 1));
    var hk = k < 30 ? 'az' : t >= 2 && y1 > 0 && y2 > 0 ? 'var' : m > 0 && t >= 1 ? 'zayif' : 'yok';
    return { n: k, mum: n, ucret: ucretBp, net: m, brut: ort(G), t: t, kazanan: k ? kaz / k : 0, testere: k ? tes / k : 0, y1: y1, y2: y2, hukum: hk };
  }
  // Pozisyon dizisi kapanmış mumlar için: canlı (kapanmamış) son mum dışarıda kalır
  function karneKapali(B) { var n = B.length; return n && B[n - 1].done === false ? B.slice(0, n - 1) : B; }
  var karneOnb = {};
  /** I: gösterge örneği. Göstergenin GST tanımında poz(D, S) → { B, p } varsa karne döner, yoksa null */
  function gstKarne(I) {
    var G = GST[I.tur]; if (!G || !G.poz) return null;
    var S = gstAyar(I), D = gstVeri(I, S); if (!D) return null;
    var P = G.poz(D, S); if (!P || !P.B || !P.B.length) return { hazir: false };
    var B = karneKapali(P.B), son = B[B.length - 1], an = B.length + ':' + B[0].t + ':' + (son ? son.t : 0) + ':' + karneUcretBp() + JSON.stringify(S);
    var o = karneOnb[I.id]; if (o && o.an === an) return o.k;
    var k = karneHesap(B, P.p, karneUcretBp()); k.hazir = true; k.not = P.not || ''; k.ilkT = B[0].t; k.sonT = son ? son.t : 0;
    karneOnb[I.id] = { an: an, k: k };
    return k;
  }
  var KARNE_HUKUM = { var: ['Kanıt var', 'var(--l-b)'], zayif: ['Zayıf kanıt', 'var(--l-a)'], yok: ['Kanıt yok', 'var(--l-r)'], az: ['Örnek az', 'var(--l-s)'] };
  function karneBp(v) { return (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' bp'; }
  /** ayar paneline konan karne kutusu (yoksa null) */
  function karneEl(I) {
    var k = null; try { k = gstKarne(I); } catch (e) { hataYaz('karne', e); }
    if (!k) return null;
    var e = el('div', 'gkarne');
    if (!k.hazir) { e.innerHTML = '<div class="kb"><b>Sinyal karnesi</b><span>geçmiş yükleniyor…</span></div>'; return e; }
    var h = KARNE_HUKUM[k.hukum], gun = Math.max(1, Math.round((k.sonT - k.ilkT) / 86400));
    var hc = function (v) { return v >= 0 ? 'var(--l-b)' : 'var(--l-r)'; };
    e.innerHTML = '<div class="kb"><b>Sinyal karnesi</b><span style="color:' + h[1] + '">' + h[0] + '</span></div>' +
      '<div class="kg">' +
      '<div><i>İşlem başına net</i><em style="color:' + hc(k.net) + '">' + karneBp(k.net) + '</em></div>' +
      '<div><i>Ücretsiz</i><em>' + karneBp(k.brut) + '</em></div>' +
      '<div><i>Testere (sahte)</i><em>%' + Math.round(k.testere * 100) + '</em></div>' +
      '<div><i>Kazanan</i><em>%' + Math.round(k.kazanan * 100) + '</em></div>' +
      '<div class="tam"><i>İlk yarı / son yarı (tutarlılık)</i><em><span style="color:' + hc(k.y1) + '">' + karneBp(k.y1) + '</span> / <span style="color:' + hc(k.y2) + '">' + karneBp(k.y2) + '</span></em></div>' +
      '<div><i>Güven (t)</i><em>' + k.t.toFixed(1) + '</em></div>' +
      '</div>' +
      '<div class="kn">' + k.n + ' işlem · ' + k.mum + ' mum (~' + gun + ' gün) · ücret ' + k.ucret.toFixed(0) + ' bp gidiş-dönüş, kayma hariç · giriş/çıkış dönüş mumunun kapanışında. ' + (k.not ? kac(k.not) + ' ' : '') + 'Geçmiş sonuç geleceği garanti etmez.</div>';
    return e;
  }
