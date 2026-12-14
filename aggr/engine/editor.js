  /* =========================== JSON EDİTÖR (Pine Editör gibi): yapıştır → derle → grafikte gör =========================== */
  // Sağdan açılan panel. Metin JSON tanımı ya da çıplak MetaStock / Matriks formülü olabilir (forumdan kopyalanan düzyazı ayıklanır).
  // Ctrl+Enter ya da ▶ : derler, grafiğe ekler (aynı betik zaten grafikteyse günceller). Kaydet: "Komut dosyalarım"a yazar.
  var jeEl = null, jeId = null;
  var JE_ORNEK = '{\n  "ad": "Benim indikatörüm",\n  "tur": "osilator",\n  "girdiler": [ { "k": "n", "ad": "Uzunluk", "v": 14, "min": 2, "max": 200 } ],\n  "formul": "r := RSI(n);\\ns := Mov(r, 9, E);",\n  "cizgiler": [ { "f": "r", "ad": "RSI", "renk": "mavi", "kal": 2, "tip": "alan" }, { "f": "s", "ad": "Ortalama", "renk": "amber" } ],\n  "seviyeler": [50, { "v": 70, "renk": "bear" }, { "v": 30, "renk": "bull" }],\n  "bolgeler": [ { "alt": 70, "ust": 100, "renk": "bear" }, { "alt": 0, "ust": 30, "renk": "bull" } ],\n  "sinyaller": [ { "f": "Cross(r, 30)", "yon": 1, "metin": "AL" }, { "f": "Cross(70, r)", "yon": -1, "metin": "SAT" } ]\n}';
  function jeYeniId() { return 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
  function jeKayit(id) { return ui.jsonGst.filter(function (x) { return x.id === id; })[0] || null; }
  /** metni derler; {spek, Dd, hata, satir, ozet} */
  function jeDene(metin) {
    var sp = jgOku(metin); if (sp.hata) return { hata: sp.hata, satir: sp.satir };
    var Dd = jgDerle(sp); if (Dd.hata) { var sat = 0; if (!sp.ham && isFinite(Dd.poz)) { /* formül içindeki konum → JSON'daki satır */ var i = String(metin).indexOf('"formul"'); sat = i >= 0 ? (String(metin).slice(0, i).match(/\n/g) || []).length + 1 : 0; } return { spek: sp, hata: Dd.hata, satir: sat }; }
    var R; try { R = Dd.P.hesapla(bars.length ? bars : [{ t: 0, o: 1, h: 1, l: 1, c: 1 }]); } catch (e) { return { spek: sp, hata: 'Çalışma: ' + e.message }; }
    return { spek: sp, Dd: Dd, ozet: (Dd.cizgiler.length ? Dd.cizgiler.length + ' çizgi' : '') + (Dd.mum ? ' · mum' : '') + (Dd.sinyaller.length ? ' · ' + Dd.sinyaller.length + ' sinyal' : '') + ' · ' + (sp.tur === 'osilator' ? 'osilatör' : sp.tur === 'fiyat' || !sp.ham ? 'grafik üstü' : 'tür otomatik') + (Dd.P.girdiler.length ? ' · ' + Dd.P.girdiler.length + ' girdi' : '') + (R.ileri ? ' · ⚠ geleceğe bakar' : '') + (Dd.notlar.length ? ' · ' + Dd.notlar.length + ' satır ayıklandı' : '') };
  }
  /** betiği kaydeder (yoksa oluşturur) ve grafiğe ekler / günceller; anahtarı döndürür */
  function jeUygula(metin, kaydet) {
    var d = jeDene(metin); if (d.hata) return { hata: d.hata, satir: d.satir };
    if (d.spek.ham && !/"tur"/.test(metin)) { // çıplak formül: tür, çıktının fiyat ölçeğinde olup olmamasına göre
      try { var R = d.Dd.P.hesapla(bars); var c = R.ciktilar.filter(function (z) { return z.sabit === null; })[0]; if (c && bars.length) { var r = [], n = bars.length; for (var i = Math.max(0, n - 300); i < n; i++) if (isFinite(c.d[i]) && c.d[i] !== 0) r.push(Math.abs(c.d[i] / bars[i].c)); r.sort(function (a, b) { return a - b; }); var m = r[r.length >> 1]; d.spek.tur = m > 0.5 && m < 2 ? 'fiyat' : 'osilator'; } } catch (e) { /* */ }
      metin = JSON.stringify({ ad: d.spek.ad, tur: d.spek.tur || 'osilator', lehce: 'matriks', formul: d.Dd.kod }, null, 2);
    }
    var k = jeId && jeKayit(jeId);
    if (!k) { k = { id: jeYeniId(), metin: metin }; ui.jsonGst.push(k); jeId = k.id; } else k.metin = metin;
    k.ad = (jgOku(metin).ad || 'Betik');
    var anahtar = 'j_' + k.id; delete GST[anahtar]; jgDerlenmis = {}; jgKaydet(anahtar);
    var var0 = ui.gst.filter(function (I) { return I.tur === anahtar; })[0];
    if (!var0) gstEkle(anahtar); else { delete gstRun[var0.id]; gstDegisti(); }
    uiKaydet();
    return { anahtar: anahtar, metin: metin, ozet: jeDene(metin).ozet || d.ozet };
  }
  function jeKapat() { if (jeEl) { jeEl.remove(); jeEl = null; } }
  /** Paneli açar. id verilirse o betik, yoksa yeni (örnekle) */
  function jeAc(id, ilkMetin) {
    jeKapat(); jeId = id || null;
    var k = jeId && jeKayit(jeId), metin = k ? k.metin : (ilkMetin || JE_ORNEK);
    jeEl = el('div', 'lie-je');
    jeEl.innerHTML = '<div class="jb"><span class="ji">{ }</span><b>JSON Editör</b><span class="jad"></span><span class="bosluk"></span>' +
      '<button class="jo" title="Örnekler">Örnekler ▾</button><button class="jy" title="Yeni betik">Yeni</button><button class="jk" title="Komut dosyalarıma kaydet">Kaydet</button>' +
      '<button class="ju ana" title="Grafiğe ekle (Ctrl+Enter)">▶ Grafiğe ekle</button><button class="kp" title="Editörü kapat (Esc)">' + svg(IKON.carpi) + '<span>Kapat</span></button></div>' +
      '<button class="jtut" title="Kenara kaydır / geri getir">' + svg('<path d="M6 3.5 10.5 8 6 12.5"/>') + '<span>{ }</span></button>' +
      '<div class="jg"><pre class="jn"></pre><textarea spellcheck="false" wrap="off"></textarea></div>' +
      '<div class="jd"><span class="jdu"></span><span class="jy2">JSON ya da çıplak formül yapıştır · Ctrl+Enter</span></div>' +
      '<details class="jh"><summary>Formül dili ve JSON alanları</summary><div class="jhi"></div></details>';
    document.body.appendChild(jeEl);
    var ta = jeEl.querySelector('textarea'), no = jeEl.querySelector('.jn'), du = jeEl.querySelector('.jdu'), ad = jeEl.querySelector('.jad');
    ta.value = metin; ta.scrollLeft = 0;
    var satirNo = function (hataSat) { var n = ta.value.split('\n').length, h = ''; for (var i = 1; i <= n; i++) h += (i === hataSat ? '<i>' + i + '</i>' : i) + '\n'; no.innerHTML = h; no.scrollTop = ta.scrollTop; };
    var durum = function (d) {
      if (d.hata) { du.className = 'jdu hata'; du.textContent = '✕ ' + d.hata + (d.satir ? ' · satır ' + d.satir : ''); satirNo(d.satir); }
      else { du.className = 'jdu ok'; du.textContent = '✓ Derlendi' + (d.ozet ? ' · ' + d.ozet : ''); satirNo(0); }
      var sp = jgOku(ta.value); ad.textContent = sp && sp.ad ? '· ' + sp.ad : '';
    };
    var zam = 0; ta.addEventListener('input', function () { satirNo(0); clearTimeout(zam); zam = setTimeout(function () { durum(jeDene(ta.value)); }, 350); });
    ta.addEventListener('scroll', function () { no.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', function (ev) {
      ev.stopPropagation();
      if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') { ev.preventDefault(); uygula(); }
      else if (ev.key === 'Tab') { ev.preventDefault(); var s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); }
      else if (ev.key === 'Escape') jeKapat();
    });
    var uygula = function () { var r = jeUygula(ta.value); if (r.hata) { durum(r); return; } if (r.metin !== ta.value) { ta.value = r.metin; ta.scrollLeft = 0; } durum({ ozet: r.ozet + ' · grafikte' }); };
    jeEl.querySelector('.ju').onclick = uygula;
    jeEl.querySelector('.jk').onclick = function () { var r = jeUygula(ta.value); if (r.hata) durum(r); else durum({ ozet: 'Kaydedildi · Komut dosyalarım' }); };
    jeEl.querySelector('.jy').onclick = function () { jeId = null; ta.value = JE_ORNEK; durum(jeDene(ta.value)); };
    jeEl.querySelector('.kp').onclick = jeKapat;
    // kenara kaydır: panel sağa çekilir, kenarda yalnız tutamak kalır (grafik tam görünür); tutamağa basınca geri gelir
    var tut = jeEl.querySelector('.jtut'); tut.onclick = function () { jeEl.classList.toggle('gizli'); tut.title = jeEl.classList.contains('gizli') ? 'Editörü geri getir' : 'Kenara kaydır'; if (!jeEl.classList.contains('gizli')) ta.focus(); };
    jeEl.querySelector('.jo').onclick = function (ev) {
      var m = el('div', 'lie-pop je-pop'); var kapa = function () { m.remove(); document.removeEventListener('pointerdown', dis, true); };
      var dis = function (e) { if (!m.contains(e.target)) kapa(); };
      [['Boş şablon', JE_ORNEK]].concat(SECKIN_KUT.map(function (s) { var o = Object.assign({}, s); delete o.id; delete o.kat; return [s.ad, JSON.stringify(o, null, 2)]; })).forEach(function (x) { var b = el('button', '', kac(x[0])); b.onclick = function () { jeId = null; ta.value = x[1]; durum(jeDene(ta.value)); kapa(); }; m.appendChild(b); });
      var r = ev.currentTarget.getBoundingClientRect(); m.style.cssText = 'position:fixed;z-index:2147481500;top:' + (r.bottom + 4) + 'px;left:' + Math.max(8, r.right - 260) + 'px;width:260px;max-height:60vh;overflow:auto';
      document.body.appendChild(m); setTimeout(function () { document.addEventListener('pointerdown', dis, true); }, 0);
    };
    jeEl.querySelector('.jhi').innerHTML = '<p><b>Formül</b> MetaStock / Matriks dili: <code>a := ifade;</code> atama, atama olmayan her satır bir çizgi, sabit satır (<code>0; 70</code>) seviye. <code>PREV</code>, <code>{yorum}</code>, <code>Input("ad",en az,en çok,varsayılan)</code>.</p>' +
      '<p><b>İşlevler</b> ' + FORMUL.islevler().map(function (f) { return '<code>' + f + '</code>'; }).join(' ') + '</p>' +
      '<p><b>JSON</b> <code>ad · tur (fiyat|osilator) · lehce (metastock|matriks) · girdiler[{k,ad,v,min,max,adim,yuzde,tip:"evet"}] · formul · cizgiler[{f,ad,renk,kal,tip:cizgi|alan|histogram|nokta|basamak,yonRenk,renkF}] · mum{o,h,l,c} · seviyeler · bolgeler[{alt,ust,renk}] · sinyaller[{f,yon:1|-1,metin}] · olcek{min,max}</code></p>' +
      '<p><b>Renkler</b> mavi · bull · bear · mint · amber · turuncu · violet · soluk · #RRGGBB. <b>Matriks lehçesi</b>: karşılaştırma doğruysa −1.</p>';
    satirNo(0); durum(jeDene(ta.value));
    setTimeout(function () { ta.focus(); }, 30);
  }
  function jeSil(id) { ui.jsonGst = ui.jsonGst.filter(function (x) { return x.id !== id; }); ui.gst = ui.gst.filter(function (I) { return I.tur !== 'j_' + id; }); ui.favGst = ui.favGst.filter(function (k) { return k !== 'j_' + id; }); delete GST['j_' + id]; gstDegisti(); }
