  function OTE(o) {
    this.o = Object.assign({ yapi: 'ic', hedef: 'tepe', supurme: false, htf: null, gecerlilik: 40, tutma: 120, maliyet: { maker: 2, taker: 5, kayma: 1 } }, o || {});
    this.reset();
  }
  OTE.prototype.reset = function () { this.setup = null; this.poz = null; this.trades = []; this.ev = 0; this.olaylar = []; };
  OTE.prototype.seviyeler = function (k) {
    var uzun = k.yon > 0, bacak = Math.abs(k.uc - k.koken);
    return {
      giris: uzun ? k.uc - 0.705 * bacak : k.uc + 0.705 * bacak,
      bant1: uzun ? k.uc - 0.62 * bacak : k.uc + 0.62 * bacak,
      bant2: uzun ? k.uc - 0.79 * bacak : k.uc + 0.79 * bacak,
      stop: uzun ? k.koken - 0.05 * bacak : k.koken + 0.05 * bacak,
      hedef: this.o.hedef === 'tepe' ? k.uc : (uzun ? k.uc + 0.27 * bacak : k.uc - 0.27 * bacak)
    };
  };
  OTE.prototype.kapat = function (cikis, tur, b) {
    var p = this.poz, uzun = p.yon > 0, M = this.o.maliyet;
    var risk = Math.abs(p.giris - p.stop);
    var brut = uzun ? cikis - p.giris : p.giris - cikis;
    var mbp = M.maker + (tur === 'hedef' ? M.maker : M.taker + M.kayma);
    var tr = { t: p.giris_t, yon: p.yon, giris: p.giris, stop: p.stop, hedef: p.hedef, cikis: cikis, cikis_t: b.t, tur: tur, R: brut / risk, Rnet: (brut - (mbp / 1e4) * p.giris) / risk, riskBp: (risk / p.giris) * 1e4 };
    this.trades.push(tr);
    this.olaylar.push({ tip: 'kapandi', tr: tr });
    this.poz = null;
  };
  /** smc.step(b)'den ÖNCE: pozisyon ve bekleyen kurulum bu mumla yönetilir */
  OTE.prototype.oncesi = function (b, i) {
    if (this.poz) {
      var p = this.poz, uzun = p.yon > 0;
      var durdu = uzun ? b.l <= p.stop : b.h >= p.stop;
      var hedefte = uzun ? b.h >= p.hedef : b.l <= p.hedef;
      if (durdu) this.kapat(p.stop, 'durdur', b);
      else if (hedefte && i > p.giris_i) this.kapat(p.hedef, 'hedef', b);
      else if (i - p.giris_i >= this.o.tutma) this.kapat(b.c, 'zaman', b);
    }
    if (!this.poz && this.setup) {
      var k = this.setup, uz = k.yon > 0, sv = this.seviyeler(k);
      var kirildi = uz ? b.l <= k.koken : b.h >= k.koken;
      var yeniUc = uz ? b.h > k.uc : b.l < k.uc;
      var doldu = uz ? b.l <= sv.giris : b.h >= sv.giris;
      if (i > k.bitis) { this.setup = null; this.olaylar.push({ tip: 'sure', k: k }); }
      else if (yeniUc && doldu) k.uc = uz ? b.h : b.l;
      else if (doldu && !kirildi) {
        this.poz = { yon: k.yon, giris: sv.giris, stop: sv.stop, hedef: sv.hedef, giris_i: i, giris_t: b.t, kur_t: k.t };
        this.setup = null;
        this.olaylar.push({ tip: 'doldu', poz: this.poz });
        if (uz ? b.l <= sv.stop : b.h >= sv.stop) this.kapat(sv.stop, 'durdur', b);
      } else if (kirildi) { this.setup = null; this.olaylar.push({ tip: 'iptal', k: k }); }
      else if (yeniUc) k.uc = uz ? b.h : b.l;
    }
  };
  /** smc.step(b)'den SONRA: yeni kırılımlardan kurulum */
  OTE.prototype.sonrasi = function (b, i, smc) {
    var o = this.o;
    while (this.ev < smc.events.length) {
      var e = smc.events[this.ev++];
      if (e.internal !== (o.yapi === 'ic')) continue;
      if (this.poz) continue;
      if (o.htf) { var tr = o.htf(b.t); if (tr !== (e.bull ? 1 : -1)) continue; }
      var p = e.bull ? (o.yapi === 'ic' ? smc.internalLow : smc.swingLow) : (o.yapi === 'ic' ? smc.internalHigh : smc.swingHigh);
      if (p.cur === null) continue;
      if (o.supurme && (p.last === null || (e.bull ? !(p.cur < p.last) : !(p.cur > p.last)))) continue;
      var uc = e.bull ? b.h : b.l;
      if (e.bull ? p.cur >= uc : p.cur <= uc) continue;
      this.setup = { yon: e.bull ? 1 : -1, koken: p.cur, koken_t: p.barTime, uc: uc, bitis: i + o.gecerlilik, tag: e.tag, t: b.t };
      this.olaylar.push({ tip: 'kurulum', k: this.setup });
    }
    if (smc.events.length > 40) { var cut = smc.events.length - 10; smc.events.splice(0, cut); this.ev = Math.max(0, this.ev - cut); }
  };

