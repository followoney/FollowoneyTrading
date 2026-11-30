/* SMC çekirdeği — LuxAlgo "Smart Money Concepts" (Pine v5) mantığının aktarımı.
 * Lisans: CC BY-NC-SA 4.0 © LuxAlgo — ticari olmayan kullanım, atıf zorunlu, türev aynı lisansla.
 * Bu dosya lie-engine.js ile birleştirilerek tek betik hâline getirilir (build-template.mjs). */
  /* =========================== SMC =========================== */
  var BULL = 1, BEAR = -1;
  function Pivot() { this.cur = null; this.last = null; this.crossed = false; this.barTime = null; this.barIndex = null; }

  function SMC() { this.reset(); }
  SMC.prototype.reset = function () {
    this.i = -1;
    this.T = []; this.O = []; this.H = []; this.L = []; this.C = []; this.PH = []; this.PL = [];
    this.trSum = 0; this.atr = null; this.trWarm = []; this.atrM = null;
    this.swingHigh = new Pivot(); this.swingLow = new Pivot();
    this.internalHigh = new Pivot(); this.internalLow = new Pivot();
    this.equalHigh = new Pivot(); this.equalLow = new Pivot();
    this.swingTrend = 0; this.internalTrend = 0;
    this.legs = { swing: { leg: 0, prev: null }, internal: { leg: 0, prev: null }, equal: { leg: 0, prev: null } };
    this.cross = { ib: { pc: null, pl: null }, is: { pc: null, pl: null }, sb: { pc: null, pl: null }, ss: { pc: null, pl: null } };
    this.trailing = { top: null, bottom: null, barTime: null, barIndex: null, lastTopTime: null, lastBottomTime: null };
    this.structures = []; this.swingLabels = []; this.eqs = [];
    this.iobs = []; this.sobs = []; this.fvgs = [];
    this.fvgCum = 0;
    this.trendAt = new Map();
    this.events = [];
  };

  SMC.prototype.opts = function (o) {
    o = o || {};
    var b = function (v, d) { return typeof v === 'boolean' ? v : d; };
    var n = function (v, d) { return isFinite(+v) && v !== '' && v !== null ? +v : d; };
    var s = function (v, d, list) { return list.indexOf(v) >= 0 ? v : d; };
    return {
      present: s(o.smcMod, 'Historical', ['Historical', 'Present']) === 'Present',
      internal: b(o.smcIc, true), internalBull: s(o.smcIcBoga, 'All', ['All', 'BOS', 'CHoCH']), internalBear: s(o.smcIcAyi, 'All', ['All', 'BOS', 'CHoCH']),
      confluence: b(o.smcKesisimFiltresi, false),
      swing: b(o.smcSwing, true), swingBull: s(o.smcSwingBoga, 'All', ['All', 'BOS', 'CHoCH']), swingBear: s(o.smcSwingAyi, 'All', ['All', 'BOS', 'CHoCH']),
      swingPoints: b(o.smcSwingNokta, false), swingLen: Math.max(10, Math.round(n(o.smcSwingUzunluk, 50))),
      strongWeak: b(o.smcGucluZayif, true),
      iob: b(o.smcIOB, true), iobN: clamp(Math.round(n(o.smcIOBadet, 5)), 1, 20),
      sob: b(o.smcSOB, false), sobN: clamp(Math.round(n(o.smcSOBadet, 5)), 1, 20),
      obFilter: s(o.smcOBfiltre, 'Atr', ['Atr', 'Cumulative Mean Range']) === 'Atr' ? 'atr' : 'cmr',
      mitig: s(o.smcOBmitig, 'High/Low', ['Close', 'High/Low']) === 'Close' ? 'close' : 'highlow',
      eq: b(o.smcEQ, true), eqLen: Math.max(1, Math.round(n(o.smcEQuzunluk, 3))), eqTh: clamp(n(o.smcEQesik, 0.1), 0, 0.5),
      fvg: b(o.smcFVG, false), fvgAuto: b(o.smcFVGoto, true), fvgExt: Math.max(0, Math.round(n(o.smcFVGuzat, 1))),
      daily: b(o.smcGunluk, false), weekly: b(o.smcHaftalik, false), monthly: b(o.smcAylik, false),
      pd: b(o.smcPD, false)
    };
  };

  function filt(sel, tag) { return sel === 'All' || (sel === 'BOS' && tag !== 'CHoCH') || (sel === 'CHoCH' && tag === 'CHoCH'); }

  /** Kapanmış bir mumu işler. b: {t, o, h, l, c, tf}. o: opts() çıktısı */
  SMC.prototype.step = function (b, o) {
    var i = ++this.i;
    var h = b.h, l = b.l, c = b.c, op = b.o, t = b.t;
    this.T.push(t); this.O.push(op); this.H.push(h); this.L.push(l); this.C.push(c);
    // gerçek aralık ve ATR(200) (Wilder/RMA, ilk değer 200 TR'nin ortalaması)
    var pc = i > 0 ? this.C[i - 1] : null;
    var tr = pc === null ? h - l : Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    this.trSum += tr;
    if (this.atr === null) {
      this.trWarm.push(tr);
      if (this.trWarm.length === 200) {
        var s0 = 0;
        for (var k0 = 0; k0 < 200; k0++) s0 += this.trWarm[k0];
        this.atr = s0 / 200;
        this.trWarm = [];
      }
    } else this.atr = (this.atr * 199 + tr) / 200;
    var cmr = i > 0 ? this.trSum / i : null; // ta.cum(ta.tr) / bar_index
    // 200 mumdan az veri varken ATR yerine kümülatif ortalama aralık (LuxAlgo'nun az veri önerisi)
    this.atrM = this.atr !== null ? this.atr : cmr;
    var vol = o.obFilter === 'atr' ? this.atrM : cmr;
    var highVol = vol !== null && vol > 0 && (h - l) >= 2 * vol;
    this.PH.push(highVol ? l : h);
    this.PL.push(highVol ? h : l);

    var tr2 = this.trailing;
    if (o.strongWeak || o.pd) {
      if (tr2.top !== null) { tr2.top = Math.max(h, tr2.top); if (tr2.top === h) tr2.lastTopTime = t; }
      if (tr2.bottom !== null) { tr2.bottom = Math.min(l, tr2.bottom); if (tr2.bottom === l) tr2.lastBottomTime = t; }
    }
    if (o.fvg) {
      this.fvgs = this.fvgs.filter(function (f) { return !((l < f.bottom && f.bias === BULL) || (h > f.top && f.bias === BEAR)); });
    }
    this.getCurrentStructure(o.swingLen, false, false, o);
    this.getCurrentStructure(5, false, true, o);
    if (o.eq) this.getCurrentStructure(o.eqLen, true, false, o);
    this.displayStructure(true, b, o);
    this.displayStructure(false, b, o);
    if (o.iob) this.deleteOB(true, b, o);
    if (o.sob) this.deleteOB(false, b, o);
    if (o.fvg) this.detectFVG(b, o);
    this.trendAt.set(t, { internal: this.internalTrend, swing: this.swingTrend });
    if (this.trendAt.size > 6000) this.trendAt.delete(this.trendAt.keys().next().value);
    // depolama sınırları (Pine'da 500 çizgi/etiket)
    if (this.structures.length > 500) this.structures.splice(0, this.structures.length - 500);
    if (this.swingLabels.length > 500) this.swingLabels.splice(0, this.swingLabels.length - 500);
    if (this.eqs.length > 300) this.eqs.splice(0, this.eqs.length - 300);
    if (this.fvgs.length > 200) this.fvgs.length = 200;
    if (this.events.length > 50) this.events.splice(0, this.events.length - 50);
  };

  SMC.prototype.getCurrentStructure = function (size, eq, internal, o) {
    var st = eq ? this.legs.equal : internal ? this.legs.internal : this.legs.swing;
    var i = this.i;
    if (i >= size) {
      var hs = this.H[i - size], ls = this.L[i - size];
      var mx = -Infinity, mn = Infinity;
      for (var k = i - size + 1; k <= i; k++) { if (this.H[k] > mx) mx = this.H[k]; if (this.L[k] < mn) mn = this.L[k]; }
      if (hs > mx) st.leg = 0;          // BEARISH_LEG: yeni tepe oluştu
      else if (ls < mn) st.leg = 1;     // BULLISH_LEG: yeni dip oluştu
    }
    var change = st.prev === null ? 0 : st.leg - st.prev;
    st.prev = st.leg;
    if (change === 0) return;
    var j = i - size;
    var p, lvl;
    if (change === 1) {
      p = eq ? this.equalLow : internal ? this.internalLow : this.swingLow;
      lvl = this.L[j];
      if (eq && p.cur !== null && this.atrM !== null && Math.abs(p.cur - lvl) < o.eqTh * this.atrM) {
        this.addEq({ t1: p.barTime, p1: p.cur, t2: this.T[j], p2: lvl, bull: true, tag: 'EQL' }, o);
      }
      p.last = p.cur; p.cur = lvl; p.crossed = false; p.barTime = this.T[j]; p.barIndex = j;
      if (!eq && !internal) {
        this.trailing.bottom = p.cur; this.trailing.barTime = p.barTime; this.trailing.barIndex = j; this.trailing.lastBottomTime = p.barTime;
        if (o.swingPoints) this.addSwingLabel({ t: this.T[j], price: p.cur, tag: p.last !== null && p.cur < p.last ? 'LL' : 'HL', bull: true, slot: 'low' }, o);
      }
    } else {
      p = eq ? this.equalHigh : internal ? this.internalHigh : this.swingHigh;
      lvl = this.H[j];
      if (eq && p.cur !== null && this.atrM !== null && Math.abs(p.cur - lvl) < o.eqTh * this.atrM) {
        this.addEq({ t1: p.barTime, p1: p.cur, t2: this.T[j], p2: lvl, bull: false, tag: 'EQH' }, o);
      }
      p.last = p.cur; p.cur = lvl; p.crossed = false; p.barTime = this.T[j]; p.barIndex = j;
      if (!eq && !internal) {
        this.trailing.top = p.cur; this.trailing.barTime = p.barTime; this.trailing.barIndex = j; this.trailing.lastTopTime = p.barTime;
        if (o.swingPoints) this.addSwingLabel({ t: this.T[j], price: p.cur, tag: p.last !== null && p.cur > p.last ? 'HH' : 'LH', bull: false, slot: 'high' }, o);
      }
    }
  };

  SMC.prototype.addEq = function (e, o) {
    if (o.present) this.eqs = this.eqs.filter(function (x) { return x.tag !== e.tag; });
    this.eqs.push(e);
  };
  SMC.prototype.addSwingLabel = function (e, o) {
    if (o.present) this.swingLabels = this.swingLabels.filter(function (x) { return x.slot !== e.slot; });
    this.swingLabels.push(e);
  };

  SMC.prototype.displayStructure = function (internal, b, o) {
    var h = b.h, l = b.l, c = b.c, op = b.o, t = b.t, i = this.i;
    // LuxAlgo kaynağındaki "math.min(close, open - low)" yazım hatası düzeltildi: min(close, open) - low
    var bullishBar = o.confluence ? (h - Math.max(c, op)) > (Math.min(c, op) - l) : true;
    var bearishBar = o.confluence ? (h - Math.max(c, op)) < (Math.min(c, op) - l) : true;
    var trendKey = internal ? 'internalTrend' : 'swingTrend';

    var p = internal ? this.internalHigh : this.swingHigh;
    var extra = internal ? (this.internalHigh.cur !== this.swingHigh.cur && bullishBar) : true;
    var xs = this.cross[internal ? 'ib' : 'sb'];
    var crossOver = xs.pl !== null && p.cur !== null && xs.pc !== null && c > p.cur && xs.pc <= xs.pl;
    xs.pc = c; xs.pl = p.cur;
    if (crossOver && !p.crossed && extra) {
      var tag = this[trendKey] === BEAR ? 'CHoCH' : 'BOS';
      p.crossed = true;
      this[trendKey] = BULL;
      var show = internal ? (o.internal && filt(o.internalBull, tag)) : (o.swing && filt(o.swingBull, tag));
      if (show) this.addStructure({ internal: internal, bull: true, tag: tag, t1: p.barTime, t2: t, price: p.cur }, o);
      if (internal ? o.iob : o.sob) this.storeOB(p, internal, BULL);
      this.events.push({ t: t, internal: internal, bull: true, tag: tag, price: p.cur });
    }

    p = internal ? this.internalLow : this.swingLow;
    extra = internal ? (this.internalLow.cur !== this.swingLow.cur && bearishBar) : true;
    var xs2 = this.cross[internal ? 'is' : 'ss'];
    var crossUnder = xs2.pl !== null && p.cur !== null && xs2.pc !== null && c < p.cur && xs2.pc >= xs2.pl;
    xs2.pc = c; xs2.pl = p.cur;
    if (crossUnder && !p.crossed && extra) {
      var tag2 = this[trendKey] === BULL ? 'CHoCH' : 'BOS';
      p.crossed = true;
      this[trendKey] = BEAR;
      var show2 = internal ? (o.internal && filt(o.internalBear, tag2)) : (o.swing && filt(o.swingBear, tag2));
      if (show2) this.addStructure({ internal: internal, bull: false, tag: tag2, t1: p.barTime, t2: t, price: p.cur }, o);
      if (internal ? o.iob : o.sob) this.storeOB(p, internal, BEAR);
      this.events.push({ t: t, internal: internal, bull: false, tag: tag2, price: p.cur });
    }
    void i;
  };

  SMC.prototype.addStructure = function (s, o) {
    if (o.present) this.structures = this.structures.filter(function (x) { return !(x.internal === s.internal && x.bull === s.bull); });
    this.structures.push(s);
  };

  SMC.prototype.storeOB = function (p, internal, bias) {
    var i = this.i;
    if (p.barIndex === null || p.barIndex >= i) return; // boş dilim
    var idx = p.barIndex, k;
    if (bias === BEAR) { for (k = p.barIndex; k < i; k++) if (this.PH[k] > this.PH[idx]) idx = k; }
    else { for (k = p.barIndex; k < i; k++) if (this.PL[k] < this.PL[idx]) idx = k; }
    var arr = internal ? this.iobs : this.sobs;
    arr.unshift({ barHigh: this.PH[idx], barLow: this.PL[idx], t: this.T[idx], bias: bias });
    if (arr.length > 100) arr.pop();
  };

  SMC.prototype.deleteOB = function (internal, b, o) {
    var srcBear = o.mitig === 'close' ? b.c : b.h;
    var srcBull = o.mitig === 'close' ? b.c : b.l;
    var keep = function (ob) { return !((ob.bias === BEAR && srcBear > ob.barHigh) || (ob.bias === BULL && srcBull < ob.barLow)); };
    if (internal) this.iobs = this.iobs.filter(keep); else this.sobs = this.sobs.filter(keep);
  };

  SMC.prototype.detectFVG = function (b, o) {
    var i = this.i;
    if (i < 2) return;
    var lastClose = this.C[i - 1], lastOpen = this.O[i - 1], lastTime = this.T[i - 1];
    var l2H = this.H[i - 2], l2L = this.L[i - 2];
    var bdp = (lastClose - lastOpen) / (lastOpen * 100);
    this.fvgCum += Math.abs(bdp);
    var thr = o.fvgAuto ? (this.fvgCum / i) * 2 : 0;
    var t2 = b.t + o.fvgExt * (b.tf || 60);
    if (b.l > l2H && lastClose > l2H && bdp > thr) this.fvgs.unshift({ top: b.l, bottom: l2H, bias: BULL, t1: lastTime, t2: t2 });
    if (b.h < l2L && lastClose < l2L && -bdp > thr) this.fvgs.unshift({ top: l2L, bottom: b.h, bias: BEAR, t1: lastTime, t2: t2 });
  };

