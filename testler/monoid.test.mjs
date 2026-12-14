// Monoid veri katmanı (aggr/hucre/monoid.js): birim eleman, birleşme, homomorfizma, bozunmalı yarı grup, türetilenler, ayak izi.
// Çalıştır: node --test testler/monoid.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const M = new Function(readFileSync(new URL('../aggr/hucre/monoid.js', import.meta.url), 'utf8') + ';return MONOID;')();
function rng(s) { let x = s >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
const olaylar = (n, r) => { let t = 0, p = 60000; return Array.from({ length: n }, () => { t += r(); p *= Math.exp(1e-4 * (r() - 0.5)); return [t, p, 0.01 + 5 * r() ** 3, r() < 0.5 ? 1 : -1]; }); };
const yakin = (a, b) => { for (const k of ['n', 'Q', 'D', 'Q2', 'PQ']) assert.ok(Math.abs(a[k] - b[k]) <= 1e-9 * Math.max(1, Math.abs(a[k])), k + ' ' + a[k] + ' ≠ ' + b[k]); for (const k of ['pmin', 'pmax', 't0', 't1']) if (k in a) assert.equal(a[k], b[k], k); };

test('birim eleman: ∅ ⊕ a = a ⊕ ∅ = a', () => {
  const r = rng(1); for (const e of olaylar(200, r)) { const a = M.olay(...e); yakin(M.birlestir(M.bos(), a), a); yakin(M.birlestir(a, M.bos()), a); }
});

test('birleşme: (a ⊕ b) ⊕ c = a ⊕ (b ⊕ c)', () => {
  const r = rng(2), E = olaylar(300, r).map((e) => M.olay(...e));
  for (let i = 0; i + 2 < E.length; i += 3) yakin(M.birlestir(M.birlestir(E[i], E[i + 1]), E[i + 2]), M.birlestir(E[i], M.birlestir(E[i + 1], E[i + 2])));
});

test('homomorfizma: h(A ++ B) = h(A) ⊕ h(B), her bölme noktasında', () => {
  const r = rng(3), E = olaylar(500, r).map((e) => M.olay(...e)), tum = M.topla(E);
  for (const k of [0, 1, 7, 250, 499, 500]) yakin(M.birlestir(M.topla(E.slice(0, k)), M.topla(E.slice(k))), tum);
});

test('türetilenler: VWAP, delta oranı, ortalama işlem ve yoğunlaşma doğrudan hesapla aynı', () => {
  const r = rng(4), ham = olaylar(400, r), m = M.topla(ham.map((e) => M.olay(...e)));
  const Q = ham.reduce((s, e) => s + e[2], 0), PQ = ham.reduce((s, e) => s + e[1] * e[2], 0), D = ham.reduce((s, e) => s + e[3] * e[2], 0), Q2 = ham.reduce((s, e) => s + e[2] ** 2, 0);
  assert.ok(Math.abs(M.vwap(m) - PQ / Q) < 1e-6); assert.ok(Math.abs(M.deltaOrani(m) - D / Q) < 1e-12);
  assert.ok(Math.abs(M.ortIslem(m) - Q / 400) < 1e-12); assert.ok(Math.abs(M.yogunlasma(m) - Q2 / (Q * Q)) < 1e-12);
  assert.equal(M.yogunlasma(M.olay(1, 1, 5, 1)), 1, 'tek işlem: yoğunlaşma 1 (balina izi)');
});

test('bozunmalı yarı grup: sıralı olaylarda birleşmeli; tek tek üstel toplamla aynı', () => {
  const r = rng(5), lam = 0.1, E = olaylar(300, r);
  const B = E.map((e) => M.bOlay(...e));
  for (let i = 0; i + 2 < B.length; i += 3) yakin(M.bBirlestir(M.bBirlestir(B[i], B[i + 1], lam), B[i + 2], lam), M.bBirlestir(B[i], M.bBirlestir(B[i + 1], B[i + 2], lam), lam));
  let acc = M.bBos(); for (const b of B) acc = M.bBirlestir(acc, b, lam);
  const T = E[E.length - 1][0], Q = E.reduce((s, e) => s + e[2] * Math.exp(-lam * (T - e[0])), 0);
  assert.ok(Math.abs(acc.Q - Q) < 1e-9 * Q, 'üstel ağırlıklı hacim ' + acc.Q + ' ≠ ' + Q);
});

test('ayak izi: kutu kutu birleşim, bütün olayların kutulara göre homomorfizmasıyla aynı', () => {
  const r = rng(6), E = olaylar(600, r), kutu = (p) => Math.round(Math.log(p) * 1e4) % 7;
  const A = {}, Bz = {}; E.forEach((e, i) => M.ayakIziEkle(i < 300 ? A : Bz, kutu(e[1]), M.olay(...e)));
  const tum = {}; E.forEach((e) => M.ayakIziEkle(tum, kutu(e[1]), M.olay(...e)));
  const bir = M.ayakIziBirlestir(A, Bz);
  assert.deepEqual(Object.keys(bir).sort(), Object.keys(tum).sort());
  for (const k in tum) yakin(bir[k], tum[k]);
});
