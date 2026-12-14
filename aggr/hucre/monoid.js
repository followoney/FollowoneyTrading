// ===================== MONOİD · hücre v4 veri katmanı (saf hesap, DOM yok) =====================
// Olay e = (t, p, q, s): zaman, fiyat, miktar, taraf (+1 alış / −1 satış). Özet M = (n, Q, D, Q2, PQ, pmin, pmax, t0, t1).
//   birlestir: a ⊕ b — birleşmeli, birim eleman bos(). h(e1…en) = ⊕ h(ei)  ve  h(A ++ B) = h(A) ⊕ h(B)  (homomorfizma).
//   Sonuç: kademe kutuları, borsalar, hacim saatleri ve zaman ölçekleri aynı tek işlemle, artımlı ve kayıpsız birleşir.
//   Bozunmalı özet: (S, τ) ⊕ (S', τ') = (S·e^{−λ(τ'−τ)} + S', τ') — sıralı olaylarda birleşmeli yarı grup eylemi (üstel ortalamalar).
//   Türetilen: VWAP = PQ/Q, delta oranı = D/Q, ortalama işlem = Q/n, yoğunlaşma = Q2/Q² (az ama büyük işlem → balina izi).
//   Ayak izi: fiyat kutusu başına M (kademe analizi). Testler: testler/monoid.test.mjs
var MONOID = (function () {
  'use strict';
  function bos() { return { n: 0, Q: 0, D: 0, Q2: 0, PQ: 0, pmin: Infinity, pmax: -Infinity, t0: Infinity, t1: -Infinity }; }
  function olay(t, p, q, s) { q = Math.abs(q); return { n: 1, Q: q, D: s * q, Q2: q * q, PQ: p * q, pmin: p, pmax: p, t0: t, t1: t }; }
  function birlestir(a, b) {
    return { n: a.n + b.n, Q: a.Q + b.Q, D: a.D + b.D, Q2: a.Q2 + b.Q2, PQ: a.PQ + b.PQ,
      pmin: Math.min(a.pmin, b.pmin), pmax: Math.max(a.pmax, b.pmax), t0: Math.min(a.t0, b.t0), t1: Math.max(a.t1, b.t1) };
  }
  function topla(liste) { var m = bos(); for (var i = 0; i < liste.length; i++) m = birlestir(m, liste[i]); return m; }
  // türetilenler (O(1))
  function vwap(m) { return m.Q > 0 ? m.PQ / m.Q : null; }
  function deltaOrani(m) { return m.Q > 0 ? m.D / m.Q : 0; }
  function ortIslem(m) { return m.n > 0 ? m.Q / m.n : 0; }
  function yogunlasma(m) { return m.Q > 0 ? m.Q2 / (m.Q * m.Q) : 0; } // 1/n (eşit işlemler) … 1 (tek işlem)

  /* ---------- bozunmalı özet: sıralı olaylarda yarı grup ---------- */
  function bBos() { return { n: 0, Q: 0, D: 0, Q2: 0, PQ: 0, tau: -Infinity }; }
  function bOlay(t, p, q, s) { q = Math.abs(q); return { n: 1, Q: q, D: s * q, Q2: q * q, PQ: p * q, tau: t }; }
  /** a önce, b sonra (a.tau ≤ b.tau); lambda: 1/sn */
  function bBirlestir(a, b, lambda) {
    if (a.tau === -Infinity) return Object.assign({}, b);
    if (b.tau === -Infinity) return Object.assign({}, a);
    var tau = Math.max(a.tau, b.tau), fa = Math.exp(-lambda * (tau - a.tau)), fb = Math.exp(-lambda * (tau - b.tau));
    return { n: a.n * fa + b.n * fb, Q: a.Q * fa + b.Q * fb, D: a.D * fa + b.D * fb, Q2: a.Q2 * fa + b.Q2 * fb, PQ: a.PQ * fa + b.PQ * fb, tau: tau };
  }

  /* ---------- ayak izi: fiyat kutusu → M ---------- */
  function ayakIziEkle(iz, kutu, m) { iz[kutu] = iz[kutu] ? birlestir(iz[kutu], m) : m; return iz; }
  function ayakIziBirlestir(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = o[k] ? birlestir(o[k], b[k]) : b[k]; return o; }

  return { bos: bos, olay: olay, birlestir: birlestir, topla: topla, vwap: vwap, deltaOrani: deltaOrani, ortIslem: ortIslem, yogunlasma: yogunlasma,
    bBos: bBos, bOlay: bOlay, bBirlestir: bBirlestir, ayakIziEkle: ayakIziEkle, ayakIziBirlestir: ayakIziBirlestir };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MONOID;
