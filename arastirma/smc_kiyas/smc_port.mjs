// smartmoneyconcepts (joshyattridge/smart-money-concepts, sürüm 0.0.27) — Python kodunun BİREBİR JavaScript çevirisi.
// Amaç: Followoney ile aynı veride, aynı ölçütlerle kıyaslamak. Kod çalıştırılmadı; algoritma satır satır çevrildi ve
// kütüphanenin kendi beklenen sonuç dosyalarıyla (tests/test_data/EURUSD/*.csv) doğrulandı (dogrula.mjs).
// Pandas / numpy davranışları korunur: rolling(n) tam pencere ister (NaN varsa NaN), float32 dizilerde Math.fround,
// Python zincir karşılaştırmaları, "en sondaki" kopya ilk/son mum zorlaması dahil.
//
// Özgün lisans (MIT): Copyright (c) 2020 NeuralNine. Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including
// without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software,
// and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright
// notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS
// PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

const f32 = Math.fround;

/** FVG: 1 yükseliş, -1 düşüş (orta mumda işaretlenir; bir SONRAKİ mumun fitili gerekir). MitigatedIndex: dolduran mum (gelecek). */
export function fvg(D) {
  const n = D.say, o = { FVG: new Float64Array(n).fill(NaN), Top: new Float64Array(n).fill(NaN), Bottom: new Float64Array(n).fill(NaN), MitigatedIndex: new Float64Array(n).fill(NaN) };
  for (let i = 1; i < n - 1; i++) {
    const up = D.c[i] > D.o[i], dn = D.c[i] < D.o[i];
    if ((D.h[i - 1] < D.l[i + 1] && up) || (D.l[i - 1] > D.h[i + 1] && dn)) {
      o.FVG[i] = up ? 1 : -1; o.Top[i] = up ? D.l[i + 1] : D.l[i - 1]; o.Bottom[i] = up ? D.h[i - 1] : D.h[i + 1];
    }
  }
  for (let i = 0; i < n; i++) {
    if (Number.isNaN(o.FVG[i])) continue;
    let j = 0;
    for (let k = i + 2; k < n; k++) if (o.FVG[i] === 1 ? D.l[k] <= o.Top[i] : D.h[k] >= o.Bottom[i]) { j = k; break; }
    o.MitigatedIndex[i] = j;
  }
  return o;
}

/** Salınım tepe / dipleri: sağında ve solunda swing_length mum (pencere 2 × uzunluk, merkez). Sonra ardışık aynı türler
 *  BÜTÜN veri üzerinden temizlenir ve ilk / son muma zorla ters uç konur (kütüphanenin davranışı). */
export function swingHighsLows(D, swingLength = 50) {
  const n = D.say, L2 = swingLength * 2, yarim = swingLength, hl = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    if (i < L2 - 1 || i + yarim > n - 1) continue; // rolling tam pencere ister, shift(-yarim) sonda NaN
    let mx = -Infinity, mn = Infinity;
    for (let k = i - yarim + 1; k <= i + yarim; k++) { if (D.h[k] > mx) mx = D.h[k]; if (D.l[k] < mn) mn = D.l[k]; }
    if (D.h[i] === mx) hl[i] = 1; else if (D.l[i] === mn) hl[i] = -1;
  }
  for (;;) {
    const P = []; for (let i = 0; i < n; i++) if (!Number.isNaN(hl[i])) P.push(i);
    if (P.length < 2) break;
    const sil = new Uint8Array(P.length);
    for (let q = 0; q < P.length - 1; q++) {
      const a = P[q], b = P[q + 1];
      if (hl[a] === 1 && hl[b] === 1) { if (D.h[a] < D.h[b]) sil[q] = 1; else sil[q + 1] = 1; }
      if (hl[a] === -1 && hl[b] === -1) { if (D.l[a] > D.l[b]) sil[q] = 1; else sil[q + 1] = 1; }
    }
    if (!sil.some((x) => x)) break;
    for (let q = 0; q < P.length; q++) if (sil[q]) hl[P[q]] = NaN;
  }
  const P = []; for (let i = 0; i < n; i++) if (!Number.isNaN(hl[i])) P.push(i);
  if (P.length > 0) {
    const p0 = P[0], p1 = P[P.length - 1];
    if (hl[p0] === 1) hl[0] = -1;
    if (hl[p0] === -1) hl[0] = 1;
    if (hl[p1] === -1) hl[n - 1] = 1;
    if (hl[p1] === 1) hl[n - 1] = -1;
  }
  const Level = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) if (!Number.isNaN(hl[i])) Level[i] = hl[i] === 1 ? D.h[i] : D.l[i];
  return { HighLow: hl, Level };
}

/** BOS / CHoCH: dört ardışık uç dizisinden; işaret sondan ikinci ucun mumuna konur, kırılım (BrokenIndex) sonradan aranır,
 *  kırılmayanlar ve sonradan "aşılanlar" silinir. Seviye float32. */
export function bosChoch(D, S, closeBreak = true) {
  const n = D.say, bos = new Int32Array(n), choch = new Int32Array(n), level = new Float32Array(n), lev = [], hlo = [], son = [];
  const esit = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
  for (let i = 0; i < n; i++) {
    if (Number.isNaN(S.HighLow[i])) continue;
    lev.push(S.Level[i]); hlo.push(S.HighLow[i]);
    if (lev.length >= 4) {
      const k = son[son.length - 2], L = (q) => lev[lev.length + q], H4 = hlo.slice(-4);
      bos[k] = esit(H4, [-1, 1, -1, 1]) && L(-4) < L(-2) && L(-2) < L(-3) && L(-3) < L(-1) ? 1 : 0;
      level[k] = bos[k] !== 0 ? L(-3) : 0;
      bos[k] = esit(H4, [1, -1, 1, -1]) && L(-4) > L(-2) && L(-2) > L(-3) && L(-3) > L(-1) ? -1 : bos[k];
      level[k] = bos[k] !== 0 ? L(-3) : 0;
      choch[k] = esit(H4, [-1, 1, -1, 1]) && L(-1) > L(-3) && L(-3) > L(-4) && L(-4) > L(-2) ? 1 : 0;
      level[k] = choch[k] !== 0 ? L(-3) : level[k];
      choch[k] = esit(H4, [1, -1, 1, -1]) && L(-1) < L(-3) && L(-3) < L(-4) && L(-4) < L(-2) ? -1 : choch[k];
      level[k] = choch[k] !== 0 ? L(-3) : level[k];
    }
    son.push(i);
  }
  const broken = new Int32Array(n), isa = () => { const o = []; for (let i = 0; i < n; i++) if (bos[i] !== 0 || choch[i] !== 0) o.push(i); return o; };
  for (const i of isa()) {
    if (bos[i] === 0 && choch[i] === 0) continue; // önceki adımda silinmiş olabilir (numpy listesi baştan alınır)
    let j = -1;
    if (bos[i] === 1 || choch[i] === 1) { for (let k = i + 2; k < n; k++) if ((closeBreak ? D.c[k] : D.h[k]) > level[i]) { j = k; break; } }
    else if (bos[i] === -1 || choch[i] === -1) { for (let k = i + 2; k < n; k++) if ((closeBreak ? D.c[k] : D.l[k]) < level[i]) { j = k; break; } }
    if (j >= 0) {
      broken[i] = j;
      for (const k of isa()) if (k < i && broken[k] >= j) { bos[k] = 0; choch[k] = 0; level[k] = 0; }
    }
  }
  for (let i = 0; i < n; i++) if ((bos[i] !== 0 || choch[i] !== 0) && broken[i] === 0) { bos[i] = 0; choch[i] = 0; level[i] = 0; }
  const nan = (x) => (x !== 0 ? x : NaN), o = { BOS: new Float64Array(n), CHOCH: new Float64Array(n), Level: new Float64Array(n), BrokenIndex: new Float64Array(n) };
  for (let i = 0; i < n; i++) { o.BOS[i] = nan(bos[i]); o.CHOCH[i] = nan(choch[i]); o.Level[i] = nan(level[i]); o.BrokenIndex[i] = nan(broken[i]); }
  return o;
}

/** Emir blokları: kapanış son salınım tepesini (dibini) geçince, aradaki en düşük (yüksek) mum blok olur; fitil kırılınca "breaker",
 *  sonra ters yönde aşılınca blok SİLİNİR. Dizi değerleri float32. */
export function ob(D, S, closeMitigation = false, kayit = null) { // kayit: (yalnız ölçüm için) doğan HER blok {obI, i: doğduğu mum, yon, top, btm, pct, swing}
  const n = D.say, crossed = new Uint8Array(n), OB = new Int32Array(n), top = new Float32Array(n), btm = new Float32Array(n), vol = new Float32Array(n), lowV = new Float32Array(n), highV = new Float32Array(n), pct = new Float32Array(n), mit = new Int32Array(n), breaker = new Uint8Array(n);
  const V = D.v || new Float64Array(n), sh = [], sl = []; for (let i = 0; i < n; i++) { if (S.HighLow[i] === 1) sh.push(i); if (S.HighLow[i] === -1) sl.push(i); }
  const once = (A, x) => { let a = 0, b = A.length; while (a < b) { const m = (a + b) >> 1; if (A[m] < x) a = m + 1; else b = m; } return a > 0 ? A[a - 1] : null; };
  const sifirla = (idx) => { OB[idx] = 0; top[idx] = 0; btm[idx] = 0; vol[idx] = 0; lowV[idx] = 0; highV[idx] = 0; mit[idx] = 0; pct[idx] = 0; };
  let akt = [];
  for (let i = 0; i < n; i++) {
    for (const idx of akt.slice()) {
      if (breaker[idx]) { if (D.h[i] > top[idx]) { sifirla(idx); akt = akt.filter((x) => x !== idx); } }
      else if ((!closeMitigation && D.l[i] < btm[idx]) || (closeMitigation && Math.min(D.o[i], D.c[i]) < btm[idx])) { breaker[idx] = 1; mit[idx] = i - 1; }
    }
    const t = once(sh, i);
    if (t !== null && D.c[i] > D.h[t] && !crossed[t]) {
      crossed[t] = 1; let b0 = D.h[i - 1], t0 = D.l[i - 1], obI = i - 1;
      if (i - t > 1) { const s = t + 1, e = i; if (e > s) { let mv = Infinity; for (let k = s; k < e; k++) mv = Math.min(mv, D.l[k]); let c = -1; for (let k = s; k < e; k++) if (D.l[k] === mv) c = k; if (c >= 0) { b0 = D.l[c]; t0 = D.h[c]; obI = c; } } }
      OB[obI] = 1; top[obI] = t0; btm[obI] = b0;
      const v0 = V[i], v1 = i >= 1 ? V[i - 1] : 0, v2 = i >= 2 ? V[i - 2] : 0;
      vol[obI] = v0 + v1 + v2; lowV[obI] = v2; highV[obI] = v0 + v1; const mx = Math.max(highV[obI], lowV[obI]); pct[obI] = mx !== 0 ? Math.min(highV[obI], lowV[obI]) / mx * 100 : 100;
      akt.push(obI); if (kayit) kayit.push({ obI, i, yon: 1, top: top[obI], btm: btm[obI], pct: pct[obI], swing: t });
    }
  }
  akt = [];
  for (let i = 0; i < n; i++) {
    for (const idx of akt.slice()) {
      if (breaker[idx]) { if (D.l[i] < btm[idx]) { sifirla(idx); akt = akt.filter((x) => x !== idx); } }
      else if ((!closeMitigation && D.h[i] > top[idx]) || (closeMitigation && Math.max(D.o[i], D.c[i]) > top[idx])) { breaker[idx] = 1; mit[idx] = i; }
    }
    const b = once(sl, i);
    if (b !== null && D.c[i] < D.l[b] && !crossed[b]) {
      crossed[b] = 1; let t0 = D.h[i - 1], b0 = D.l[i - 1], obI = i - 1;
      if (i - b > 1) { const s = b + 1, e = i; if (e > s) { let mv = -Infinity; for (let k = s; k < e; k++) mv = Math.max(mv, D.h[k]); let c = -1; for (let k = s; k < e; k++) if (D.h[k] === mv) c = k; if (c >= 0) { t0 = D.h[c]; b0 = D.l[c]; obI = c; } } }
      OB[obI] = -1; top[obI] = t0; btm[obI] = b0;
      const v0 = V[i], v1 = i >= 1 ? V[i - 1] : 0, v2 = i >= 2 ? V[i - 2] : 0;
      vol[obI] = v0 + v1 + v2; lowV[obI] = v0 + v1; highV[obI] = v2; const mx = Math.max(highV[obI], lowV[obI]); pct[obI] = mx !== 0 ? Math.min(highV[obI], lowV[obI]) / mx * 100 : 100;
      akt.push(obI); if (kayit) kayit.push({ obI, i, yon: -1, top: top[obI], btm: btm[obI], pct: pct[obI], swing: b });
    }
  }
  const o = { OB: new Float64Array(n).fill(NaN), Top: new Float64Array(n).fill(NaN), Bottom: new Float64Array(n).fill(NaN), OBVolume: new Float64Array(n).fill(NaN), MitigatedIndex: new Float64Array(n).fill(NaN), Percentage: new Float64Array(n).fill(NaN) };
  for (let i = 0; i < n; i++) if (OB[i] !== 0) { o.OB[i] = OB[i]; o.Top[i] = top[i]; o.Bottom[i] = btm[i]; o.OBVolume[i] = vol[i]; o.MitigatedIndex[i] = mit[i]; o.Percentage[i] = pct[i]; }
  return o;
}

/** Likidite: aralığı BÜTÜN verinin en yükseği − en düşüğü × range_percent olan eşit tepe / dip kümeleri. */
export function liquidity(D, S, rangePercent = 0.01) {
  const n = D.say; let mx = -Infinity, mn = Infinity; for (let i = 0; i < n; i++) { mx = Math.max(mx, D.h[i]); mn = Math.min(mn, D.l[i]); }
  const pip = (mx - mn) * rangePercent, HL = Float64Array.from(S.HighLow), LV = S.Level;
  const o = { Liquidity: new Float64Array(n).fill(NaN), Level: new Float64Array(n).fill(NaN), End: new Float64Array(n).fill(NaN), Swept: new Float64Array(n).fill(NaN) };
  for (const yon of [1, -1]) {
    const I = []; for (let i = 0; i < n; i++) if (HL[i] === yon) I.push(i);
    for (const i of I) {
      if (HL[i] !== yon) continue;
      const lv = LV[i], lo = lv - pip, hi = lv + pip, grup = [lv]; let end = i, swept = 0;
      for (let k = i + 1; k < n; k++) if (yon === 1 ? D.h[k] >= hi : D.l[k] <= lo) { swept = k; break; }
      for (const j of I) { if (j <= i) continue; if (swept && j >= swept) break; if (HL[j] === yon && lo <= LV[j] && LV[j] <= hi) { grup.push(LV[j]); end = j; HL[j] = 0; } }
      if (grup.length > 1) { o.Liquidity[i] = yon; o.Level[i] = f32(grup.reduce((a, x) => a + x, 0) / grup.length); o.End[i] = end; o.Swept[i] = swept; }
    }
  }
  return o;
}
