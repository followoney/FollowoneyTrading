  function gstPencere(basKat) {
    // TradingView düzeni: solda kaynaklar (Kişisel · Yerleşik · Topluluk), üstte arama, sağda sekmeli tek liste (Ad · Kaynak · Tür).
    modalAc('lie-gp', function (e, kapat) {
      var kat = basKat || (ui.favGst.length ? 'fav' : 'teknik'), sekme = 'hepsi', q = '', alt = '', topluOnay = 0;
      e.innerHTML = '<div class="mb"><b>Göstergeler, metrikler ve sinyaller</b><button class="kp">' + svg(IKON.carpi) + '</button></div>' +
        '<div class="ma">' + svg(IKON.ara) + '<input placeholder="Ara" spellcheck="false"></div>' +
        '<div class="mg"><div class="mk"></div><div class="sag"><div class="mt"></div><div class="bs"><span></span><span>ADI</span></div><div class="ml"></div></div></div>' +
        '<div class="ms"><button class="jeac">{ } JSON Editör</button><span>Satıra tıkla: grafiğe ekle · ★ favori</span></div>';
      var inp = e.querySelector('input'), mk0 = e.querySelector('.mk'), mt = e.querySelector('.mt'), ml = e.querySelector('.ml'), bs = e.querySelector('.bs');
      e.querySelector('.kp').onclick = kapat;
      e.querySelector('.jeac').onclick = function () { kapat(); jeAc(); };
      var sade = function (s) { return String(s || '').toLocaleLowerCase('tr'); };
      // bütün kaynaklar tek biçimde: {k, ad, kaynak, tur: fiyat|osilator, sinyal, grup, kat, not}
      var yerlesikDon = function (k) { var g = GST[k]; return { k: k, ad: g.ad, kaynak: g.grup === 'temel' ? 'Teknik' : 'Followoney', tur: g.alt ? 'osilator' : 'fiyat', sinyal: k === 'atriz' || k === 'alsat' || k === 'st' || k === 'kurulum' || k === 'ote', grup: g.grup === 'temel' ? 'teknik' : 'followoney', kat: (GST_GRUP.filter(function (x) { return x[0] === g.grup; })[0] || [0, ''])[1], not: g.not }; };
      var yerlesik0 = Object.keys(GST).filter(function (k) { return !GST[k].json; }).map(yerlesikDon);
      var hepsi = function () { return yerlesik0.filter(function (x) { return !ui.silGst[x.k]; }).concat(jgListe()); };
      var BOLUM = [['KİŞİSEL'], ['fav', 'Favoriler', IKON.yildiz], ['json', 'Komut dosyalarım', IKON.metin], ['ekli', 'Grafikte', IKON.goz], ['silinen', 'Silinenler', IKON.sil], ['YERLEŞİK'], ['teknik', 'Teknikler', IKON.trend], ['followoney', 'Followoney', IKON.lamba], ['TOPLULUK'], ['seckin', 'Seçkinler', IKON.yildizDolu], ['uufuk', 'uufuk kütüphanesi', IKON.lamba]];
      var silinenler = function () { var t = yerlesik0.concat(jgListe(true)); return Object.keys(ui.silGst).map(function (k) { return t.filter(function (x) { return x.k === k; })[0]; }).filter(Boolean); };
      var say = function (k) { var l = hepsi(); return k === 'fav' ? ui.favGst.length : k === 'ekli' ? ui.gst.length : k === 'silinen' ? silinenler().length : l.filter(function (x) { return x.grup === k; }).length; };
      var satirlar = function () {
        var l = hepsi();
        if (q) { var w = sade(q).split(/\s+/).filter(Boolean); l = l.filter(function (x) { var h = sade(x.ad + ' ' + x.kaynak + ' ' + x.kat + ' ' + (x.not || '') + (x.no ? ' no ' + x.no + ' no' + x.no : '')); return w.every(function (z) { return h.indexOf(z) >= 0; }); }); }
        else if (kat === 'fav') { l = ui.favGst.map(function (k) { return l.filter(function (x) { return x.k === k; })[0]; }).filter(Boolean); }
        else if (kat === 'silinen') l = silinenler();
        else l = l.filter(function (x) { return x.grup === kat; });
        if (kat === 'uufuk' && alt && !q) l = l.filter(function (x) { return x.kat === alt; });
        if (sekme === 'gosterge') l = l.filter(function (x) { return x.tur === 'fiyat'; });
        else if (sekme === 'osilator') l = l.filter(function (x) { return x.tur === 'osilator'; });
        else if (sekme === 'sinyal') l = l.filter(function (x) { return x.sinyal; });
        return l;
      };
      var yaz = function () {
        mk0.innerHTML = '';
        BOLUM.forEach(function (b) {
          if (b.length === 1) { mk0.appendChild(el('div', 'bb', b[0])); return; }
          var n = say(b[0]), bt = el('button', b[0] === kat && !q ? 'secili' : '', '<span class="ik">' + svg(b[2]) + '</span><span>' + kac(b[1]) + '</span><i>' + (n || '') + '</i>');
          bt.onclick = function () { kat = b[0]; q = ''; inp.value = ''; alt = ''; yaz(); }; mk0.appendChild(bt);
        });
        mt.innerHTML = '';
        if (kat !== 'ekli' || q) [['hepsi', 'Tümü'], ['gosterge', 'Göstergeler'], ['osilator', 'Osilatörler'], ['sinyal', 'Sinyaller']].forEach(function (t) { var b = el('button', sekme === t[0] ? 'secili' : '', t[1]); b.onclick = function () { sekme = t[0]; yaz(); }; mt.appendChild(b); });
        if (kat === 'silinen' && !q) mt.innerHTML = '';
                ml.innerHTML = '';
        bs.style.display = kat === 'ekli' && !q ? 'none' : '';
        if (kat === 'ekli' && !q) {
          if (!ui.gst.length) { ml.appendChild(el('div', 'bos', 'Grafikte indikatör yok.')); return; }
          ui.gst.forEach(function (I) {
            if (!GST[I.tur]) return;
            var r = el('div', 'gs ekli'); r.innerHTML = '<span class="tk">✓</span><span class="gm"><b>' + kac(gstBaslik(I)) + '</b><i>' + kac(GST[I.tur].ad) + '</i></span><span class="gb"></span>';
            var gb = r.querySelector('.gb'), dug = function (ik, bs2, fn) { var b = el('button', '', svg(ik)); b.title = bs2; b.onclick = function (ev) { ev.stopPropagation(); fn(); yaz(); }; gb.appendChild(b); };
            if (/^j_/.test(I.tur)) dug(IKON.metin, 'Editörde aç', function () { kapat(); jeAc(I.tur.slice(2)); });
            dug(I.gizli ? IKON.gozKapali : IKON.goz, I.gizli ? 'Göster' : 'Gizle', function () { gstGizle(I.id); });
            if (GST[I.tur].ayar.length) dug(IK.ayar, 'Ayarlar', function () { kapat(); gstAyarAc(I); });
            dug(IKON.sil, 'Grafikten sil', function () { gstSil(I.id); });
            ml.appendChild(r);
          });
          return;
        }
        var l = satirlar();
        if ((kat === 'uufuk' || kat === 'seckin' || (q && kat !== 'silinen')) && l.length > 1) {
          var tb = el('button', 'toplu' + (topluOnay ? ' onay' : ''), svg(IKON.sil) + '<span>' + (topluOnay ? 'Emin misin? ' + l.length + ' indikatör silinecek · tekrar bas' : 'Bu listedeki ' + l.length + ' indikatörü sil') + '</span>');
          tb.onclick = function () { if (!topluOnay) { topluOnay = 1; yaz(); setTimeout(function () { if (topluOnay) { topluOnay = 0; yaz(); } }, 4000); return; } topluOnay = 0; l.forEach(function (x) { if (x.grup !== 'json') { ui.silGst[x.k] = 1; ui.favGst = ui.favGst.filter(function (z) { return z !== x.k; }); ui.gst = ui.gst.filter(function (I) { return I.tur !== x.k; }); if (GST[x.k] && GST[x.k].json) delete GST[x.k]; } }); gstDegisti(); yaz(); };
          ml.appendChild(tb);
        }
        if (kat === 'silinen' && !q && l.length) { var gh = el('button', 'toplu geri', '<span>Hepsini geri getir (' + l.length + ')</span>'); gh.onclick = function () { ui.silGst = {}; gstDegisti(); yaz(); }; ml.appendChild(gh); }
        if (kat === 'json' && !q) { var yb = el('button', 'yeni', '+ Yeni komut dosyası (JSON Editör)'); yb.onclick = function () { kapat(); jeAc(); }; ml.appendChild(yb); }
        if (!l.length) { ml.appendChild(el('div', 'bos', q ? 'Bulunamadı: ' + kac(q) : kat === 'fav' ? 'Favori yok. Bir satırın yıldızına bas.' : kat === 'json' ? 'Henüz komut dosyan yok. JSON ya da formül yapıştırıp grafikte dene.' : kat === 'silinen' ? 'Çöp kutusu boş.' : 'Bu sekmede indikatör yok.')); return; }
        var sinir = 400, frag = document.createDocumentFragment();
        l.slice(0, sinir).forEach(function (x) {
          var fv = ui.favGst.indexOf(x.k) >= 0, n = ui.gst.filter(function (I) { return I.tur === x.k; }).length;
          var r = el('div', 'tv' + (n ? ' ekli' : ''));
          r.innerHTML = '<button class="yl' + (fv ? ' var' : '') + '">' + svg(fv ? IKON.yildizDolu : IKON.yildiz) + '</button><span class="ad">' + kac(x.ad) + (x.ileri ? ' <em title="Son mumlar yeniden çizilir">↻</em>' : '') + (n ? ' <em class="ek">✓</em>' : '') + '</span>' +
            '<span class="ak">' + (kat === 'silinen' && !q ? '<button class="gg" title="Geri getir">Geri getir</button>' : (x.grup === 'json' ? '<button class="du" title="Editörde aç">✎</button>' : IPUCU[x.k] ? '<button class="du lm" title="İpucu">' + svg(IKON.lamba) + '</button>' : '') + '<button class="si" title="' + (x.grup === 'json' ? 'Komut dosyasını sil' : 'Çöp kutusuna at (Silinenler\'den geri gelir)') + '">' + svg(IKON.sil) + '</button>') + '</span>';
          r.querySelector('.yl').onclick = function (ev) { ev.stopPropagation(); if (!GST[x.k]) jgKaydet(x.k); gstFav(x.k); yaz(); };
          var du = r.querySelector('.du'); if (du) du.onclick = function (ev) { ev.stopPropagation(); kapat(); if (x.grup === 'json') jeAc(x.k.slice(2)); else ipucuAc(x.k); };
          var si = r.querySelector('.si'); if (si) si.onclick = function (ev) { ev.stopPropagation(); r.classList.add('gidiyor'); setTimeout(function () { kutSil(x.k); yaz(); }, 160); };
          var gg = r.querySelector('.gg'); if (gg) gg.onclick = function (ev) { ev.stopPropagation(); kutGeri(x.k); yaz(); };
          r.onclick = function () { if (kat === 'silinen' && !q) return; if (!GST[x.k] && !jgKaydet(x.k)) return; var g = GST[x.k]; if (n && !g.coklu) gstTurSil(x.k); else gstEkle(x.k); yaz(); };
          frag.appendChild(r);
        });
        ml.appendChild(frag);
        if (l.length > sinir) ml.appendChild(el('div', 'bos', (l.length - sinir) + ' indikatör daha: aramayı daralt'));
      };
      inp.addEventListener('input', function () { q = inp.value.trim(); yaz(); });
      inp.addEventListener('keydown', function (ev) { ev.stopPropagation(); if (ev.key === 'Escape') kapat(); if (ev.key === 'Enter') { var r = ml.querySelector('.tv'); if (r) r.click(); } });
      yaz(); setTimeout(function () { inp.focus(); }, 30);
    });
  }
