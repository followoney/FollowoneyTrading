  /* =========================== WIDGET'LAR: grafiğin üstünde sürüklenen, tıklayınca açılan küçük cam kartlar (v47) =========================== */
  // Kapalıyken tek satırlık hap (başlık + bir değer), tıklayınca kart açılır, tekrar tıklayınca kapanır. Başlıktan sürüklenir; yeri
  // tarayıcıda saklanır. Menü › Widget'tan eklenir / kaldırılır. İçerik saniyede bir, yalnız ekranda widget varsa güncellenir.
  var WG = {
    saat: { ad: 'Saat · takvim', ikon: '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.2 1.4"/>' },
    portfoy: { ad: 'Portföy', ikon: '<rect x="2" y="4.5" width="12" height="8.5" rx="1.5"/><path d="M5.5 4.5V3.2h5v1.3M2 8h12"/>' },
    nabiz: { ad: 'Piyasa nabzı', ikon: '<path d="M1.5 8.5h3l1.5-4 2.5 8 1.8-5.5 1.2 1.5h3"/>' },
    not: { ad: 'Not', ikon: '<path d="M3.5 2.5h7l2 2v9h-9z"/><path d="M5.5 7h5M5.5 9.5h5M5.5 12h3"/>' }
  };
  var wgEl = {}, wgZam = 0, wgHost = null, wgUst = 7;
  function wgListe() { if (!Array.isArray(ui.wg)) ui.wg = []; return ui.wg; }
  function wgVar(tur) { return wgListe().some(function (w) { return w.tur === tur; }); }
  function wgEkle(tur) { if (!WG[tur] || wgVar(tur)) return; var n = wgListe().length; wgListe().push({ id: 'w' + Date.now().toString(36) + n, tur: tur, x: 24, y: 64 + n * 40, acik: false }); uiKaydet(); wgKur(wgHost); }
  function wgSil(id) { ui.wg = wgListe().filter(function (w) { return w.id !== id; }); var e = wgEl[id]; if (e) { e.classList.add('kapan'); setTimeout(function () { e.remove(); }, 160); delete wgEl[id]; } uiKaydet(); }
  function wgKur(host) {
    wgHost = host || wgHost; if (!wgHost) return;
    wgListe().forEach(function (w) { if (!wgEl[w.id] && WG[w.tur]) wgEl[w.id] = wgYap(w); });
    for (var id in wgEl) if (!wgListe().some(function (w) { return w.id === id; })) { wgEl[id].remove(); delete wgEl[id]; }
    if (!wgZam && wgListe().length) wgZam = setInterval(wgYenile, 1000);
    if (wgZam && !wgListe().length) { clearInterval(wgZam); wgZam = 0; }
    wgYenile();
  }
  function wgKaldir() { for (var id in wgEl) wgEl[id].remove(); wgEl = {}; if (wgZam) { clearInterval(wgZam); wgZam = 0; } }
  function wgYap(w) {
    var e = el('div', 'lie-wg lie-cam' + (w.acik ? ' acik' : '')), bas = el('div', 'wb', '<span class="ik">' + svg(WG[w.tur].ikon) + '</span><b>' + kac(WG[w.tur].ad) + '</b><em></em><button class="wx" title="Kaldır">' + svg(IKON.carpi) + '</button>'), gov = el('div', 'wv');
    e.appendChild(bas); e.appendChild(gov); e.style.left = w.x + 'px'; e.style.top = w.y + 'px';
    bas.querySelector('.wx').onclick = function (ev) { ev.stopPropagation(); wgSil(w.id); };
    bas.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || ev.target.closest('.wx')) return; ev.stopPropagation(); ev.preventDefault(); e.style.zIndex = ++wgUst; // tutulan öne gelir
      var x0 = ev.clientX, y0 = ev.clientY, bx = w.x, by = w.y, oynadi = false;
      var hareket = function (e2) { var dx = e2.clientX - x0, dy = e2.clientY - y0; if (!oynadi && Math.abs(dx) + Math.abs(dy) < 4) return; oynadi = true; e.classList.add('tasi'); var H = wgHost.getBoundingClientRect(); w.x = clamp(bx + dx, 4, H.width - e.offsetWidth - 4); w.y = clamp(by + dy, 4, H.height - 40); e.style.left = w.x + 'px'; e.style.top = w.y + 'px'; };
      var birak = function () { W.removeEventListener('pointermove', hareket, true); W.removeEventListener('pointerup', birak, true); e.classList.remove('tasi'); if (!oynadi) { w.acik = !w.acik; e.classList.toggle('acik', w.acik); wgYenile(); } uiKaydet(); };
      W.addEventListener('pointermove', hareket, true); W.addEventListener('pointerup', birak, true);
    });
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    e.addEventListener('wheel', function (ev) { ev.stopPropagation(); }, { passive: true });
    wgHost.appendChild(e);
    return e;
  }
  function wgYenile() {
    if (typeof document !== 'undefined' && document.hidden) return;
    wgListe().forEach(function (w) {
      var e = wgEl[w.id]; if (!e) return;
      var o = wgIcerik(w), em = e.querySelector('.wb em'), gv = e.querySelector('.wv');
      if (em.__h !== o.ozet) { em.__h = o.ozet; em.innerHTML = o.ozet; }
      if (w.acik && gv.__h !== o.govde && !(w.tur === 'not' && gv.contains(document.activeElement))) { gv.__h = o.govde; gv.innerHTML = o.govde; if (o.bagla) o.bagla(gv); }
    });
  }
  function wgSatir(a, b, renk) { return '<div class="kv"><span>' + a + '</span><b' + (renk ? ' style="color:' + renk + '"' : '') + '>' + b + '</b></div>'; }
  function wgIcerik(w) {
    var su = simdi(), d = new Date(su);
    if (w.tur === 'saat') {
      var iki = function (x) { return ('0' + x).slice(-2); }, utcS = d.getUTCHours() + d.getUTCMinutes() / 60;
      var fon = 8 * 3600000, kalan = fon - (su % fon), kS = Math.floor(kalan / 3600000), kD = Math.floor(kalan % 3600000 / 60000);
      var mum = bars.length ? Math.max(0, Math.round(bars[bars.length - 1].ts + tf - su / 1000)) : 0;
      var seans = [['Asya', 0, 9], ['Londra', 7, 16], ['New York', 13.5, 20]].map(function (x) { var ac = utcS >= x[1] && utcS < x[2]; return '<span class="sn' + (ac ? ' ac' : '') + '">' + x[0] + '</span>'; }).join('');
      var gunler = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], aylar = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
      return {
        ozet: iki(d.getHours()) + ':' + iki(d.getMinutes()),
        govde: '<div class="buyuk">' + iki(d.getHours()) + ':' + iki(d.getMinutes()) + '<small>:' + iki(d.getSeconds()) + '</small></div><div class="alt">' + d.getDate() + ' ' + aylar[d.getMonth()] + ' ' + d.getFullYear() + ' · ' + gunler[d.getDay()] + ' · UTC ' + iki(d.getUTCHours()) + ':' + iki(d.getUTCMinutes()) + '</div>' +
          '<div class="snl">' + seans + '</div>' + wgSatir('Fonlama', kS + ' sa ' + kD + ' dk sonra') + wgSatir('Mum kapanışı', Math.floor(mum / 60) + ':' + iki(mum % 60))
      };
    }
    if (w.tur === 'portfoy') {
      var H = null, O = null; try { H = kgH(); O = kgOzet(H); } catch (x) { /* */ }
      if (!O) return { ozet: '—', govde: '<div class="alt">Kâğıt hesap yok</div>' };
      var P = Object.keys(H.poz || {}).map(function (pz) { var Q = H.poz[pz], p = kgFiyat(pz), kz = p > 0 ? (p - Q.giris) * Q.adet * Q.yon : 0; return '<div class="pz"><i class="' + (Q.yon > 0 ? 'l' : 's') + '"></i><span>' + kac(kgAd(pz)) + '</span><b style="color:' + (kz >= 0 ? 'var(--l-m)' : 'var(--l-r)') + '">' + kgPara(kz) + '</b></div>'; }).join('');
      var gz = O.gerceklesmemis, renk = gz > 0 ? 'var(--l-m)' : gz < 0 ? 'var(--l-r)' : '';
      return { ozet: '$' + kgUsd(O.sermaye), govde: '<div class="buyuk">$' + kgUsd(O.sermaye) + '</div><div class="alt">' + kac(H.ad) + '</div>' + wgSatir('Gerçekleşmemiş', kgPara(gz), renk) + wgSatir('Gerçekleşen', kgPara(O.gerceklesen), O.gerceklesen ? (O.gerceklesen > 0 ? 'var(--l-m)' : 'var(--l-r)') : '') + wgSatir('Serbest', '$' + kgUsd(O.serbest)) + (P ? '<div class="pzl">' + P + '</div>' : '<div class="alt">Açık pozisyon yok</div>') };
    }
    if (w.tur === 'nabiz') {
      var p = sonFiyat.p, tk = piyasa && piyasa.tk, deg = tk && tk.ac > 0 && p > 0 ? (p / tk.ac - 1) * 100 : NaN, ak = akisNet(5), net = ak.al - ak.sat, oi = oiDegisim(900), fn = piyasa && (piyasa.fonB || piyasa.fonO);
      var pay = ak.al + ak.sat > 0 ? ak.al / (ak.al + ak.sat) : 0.5;
      return {
        ozet: p > 0 ? fmtPx(p) + (isFinite(deg) ? ' <span style="color:' + (deg >= 0 ? 'var(--l-m)' : 'var(--l-r)') + '">' + (deg >= 0 ? '+' : '') + deg.toFixed(2) + '%</span>' : '') : '—',
        govde: '<div class="buyuk">' + (p > 0 ? fmtPx(p) : '—') + '</div><div class="alt">' + kac(SEM.ad) + (isFinite(deg) ? ' · 24 sa ' + (deg >= 0 ? '+' : '') + deg.toFixed(2) + '%' : '') + '</div>' +
          '<div class="cub"><i style="width:' + (pay * 100).toFixed(0) + '%"></i></div>' + wgSatir('Akış 5 dk (al − sat)', (net >= 0 ? '+' : '−') + usd(Math.abs(net)), net >= 0 ? 'var(--l-m)' : 'var(--l-r)') +
          wgSatir('Açık pozisyon 15 dk', oi === null ? '—' : (oi >= 0 ? '+' : '') + oi.toFixed(2) + '%') + wgSatir('Fonlama', fn ? (fn.r * 100).toFixed(4) + '%' : '—')
      };
    }
    if (w.tur === 'not') {
      var N = ui.wgNot || (ui.wgNot = {}), m = N[SEM.base] || '';
      return { ozet: m ? kac(m.split('\n')[0].slice(0, 18)) : 'boş', govde: '<textarea placeholder="' + kac(SEM.base) + ' için not…">' + kac(m) + '</textarea>', bagla: function (gv) { var ta = gv.querySelector('textarea'); ta.addEventListener('keydown', function (ev) { ev.stopPropagation(); }); ta.addEventListener('input', function () { N[SEM.base] = ta.value; uiKaydet(); }); } };
    }
    return { ozet: '', govde: '' };
  }
