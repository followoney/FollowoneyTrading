// ALPHA RADAR primitifleri: GELECEĞE BAKMAZ. Önek testi: verinin sonu kesilince geçmiş saatlerin değeri değişmemeli.
// Yapay veriyle koşar (gerçek veri gerekmez). Ayrıca birkaç tanım denetimi (CFAR eşiği, M-of-N, SPRT sınırları, likidasyon haritası).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../tarama/radar_primitif.mjs';
import { baglamKur, hazirla, satirlar, TABAN, YENI } from '../arastirma/alpha_radar/ozellik.mjs';
import { ureteç, hmmEgit } from '../arastirma/alpha_radar/ogren.mjs';

function yapay(tohum, N, t0 = 1750000000 - (1750000000 % 3600)) {
  const r = ureteç(tohum), D = { say: N, t: new Float64Array(N), o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N), v: new Float64Array(N), n: new Float64Array(N), a: new Float64Array(N) }; let p = 1 + r();
  for (let i = 0; i < N; i++) { const o = p, sok = r() < 0.004 ? 1 + 2 * r() : 1; p = Math.max(1e-6, p * Math.exp((r() - 0.505) * 0.04 * sok)); D.t[i] = t0 + i * 3600; D.o[i] = o; D.c[i] = p; D.h[i] = Math.max(o, p) * (1 + 0.01 * r()); D.l[i] = Math.min(o, p) * (1 - 0.01 * r()); D.v[i] = r() < 0.05 ? 0 : 5000 * Math.exp(2 * r()) * sok * sok * (1 + 0.5 * Math.sin(i / 24)); D.n[i] = Math.round(D.v[i] / (50 + 100 * r())); D.a[i] = 0; }
  return D;
}
const kes = (D, n) => { const o = { say: n }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) o[k] = D[k].slice(0, n); return o; };
const ayni = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
function onek(ad, f, D, n) { const tam = f(D), kis = f(kes(D, n)); for (const [k, A] of Object.entries(tam)) for (let i = 0; i < n; i++) assert.ok(ayni(kis[k][i], A[i]), `${ad}.${k}[${i}] önek ${kis[k][i]} ≠ tam ${A[i]}`); }

test('primitifler: önek testi (CFAR, kargaşa, MTI, M-of-N, SPRT, HMM süzgeci, likidasyon haritası)', () => {
  const D = yapay(11, 3000), n = 2311;
  for (const w of [6, 24, 72, 168, 336]) for (const alan of ['v', 'n']) onek('cfar' + w + alan, (X) => P.cfarZaman(X, P.gunluk(X), w, alan), D, n);
  onek('kargasa', (X) => ({ v: P.kargasaZ(X, 'v'), n: P.kargasaZ(X, 'n') }), D, n);
  onek('kayanOrt', (X) => ({ o: P.kayanOrt(P.kargasaZ(X, 'v'), 72) }), D, n);
  onek('mti', (X) => P.mti(P.logOrt(X, 72), 72), D, n);
  onek('mOfN', (X) => ({ m: P.mOfN(P.kargasaZ(X, 'v'), 72, 1.5) }), D, n);
  onek('sprt', (X) => { const s = P.sprt([P.kargasaZ(X, 'v'), P.kargasaZ(X, 'n')], [0.5, 0.4]); return { lam: s.lam, gec: s.gec }; }, D, n);
  const oi = Float64Array.from(D.c, (c, i) => 1e6 * (1 + 0.3 * Math.sin(i / 50)) + (i % 97 === 0 ? NaN : 0));
  onek('likidasyon', (X) => P.likidasyonHaritasi(X, oi.slice(0, X.say)), D, n);
  // HMM: gözlem ve süzgeç yalnız TAMAMLANMIŞ günlerde eşit olmalı (son gün önekte yarımdır)
  const G = P.gunluk(D), O = P.hmmGozlem(D, G, P.gunKapanis(D, G)), M = hmmEgit([O], 3, 5), Dk = kes(D, n), Gk = P.gunluk(Dk), Ok = P.hmmGozlem(Dk, Gk, P.gunKapanis(Dk, Gk)), a = P.hmmSuz(M, O), b = P.hmmSuz(M, Ok);
  for (let g = 0; g < Gk.GV.length - 1; g++) for (let q = 0; q < 3; q++) assert.ok(ayni(b[g][q], a[g][q]), `hmm gün ${g}`);
});

test('uçtan uca önek testi: evren satırlarının bütün izleri (kesit ve Hawkes bağlamı dahil) veri kesilince değişmiyor', () => {
  const N = 2600, n = 2000, C = [1, 2, 3, 4, 5, 6, 7].map((s) => ({ k: { anahtar: 'A' + s, parca: 'Z', s: 'YAPAY_' + s, ad: 'A' + s, zincir: s % 2 ? 'BSC' : 'Solana', bas: 0, kapali: true, ayri: false }, D: yapay(100 + s, N) }));
  const Ck = C.map(({ k, D }) => ({ k, D: kes(D, n) })), X = baglamKur(C), Xk = baglamKur(Ck);
  const Hm = hmmEgit(C.map(({ D }) => { const G = P.gunluk(D); return P.hmmGozlem(D, G, P.gunKapanis(D, G)); }), 5, 3), sab = Array.from({ length: 42 }, (_, q) => Math.sin(q)), par = { delta: [0.5, 0.4], sablon: { ort: sab, kume: [sab, sab, sab], fark: sab }, hmm: Hm };
  let say = 0;
  C.forEach(({ k, D }, j) => {
    const tam = new Map(); satirlar(k, D, hazirla(k, D), X, par, (x) => tam.set(x._t, x));
    satirlar(k, Ck[j].D, hazirla(k, Ck[j].D), Xk, par, (x) => { const y = tam.get(x._t); assert.ok(y, 'satır tam veride de var'); for (const a of [...TABAN, ...YENI]) assert.ok(ayni(x[a], y[a]), `${k.s} ${a} t=${x._t}: önek ${x[a]} ≠ tam ${y[a]}`); say++; });
  });
  assert.ok(say > 500, 'yeterli satır sınandı: ' + say);
});

test('CFAR eşiği Neyman–Pearson: α = Φ⁻¹(1 − Pfa); M-of-N payı; SPRT sınırları; dal oranı', () => {
  assert.ok(Math.abs(P.cfarAlfa(0.05) - 1.6449) < 1e-3 && Math.abs(P.cfarAlfa(0.01) - 2.3263) < 1e-3 && Math.abs(P.cfarAlfa(0.001) - 3.0902) < 1e-3);
  assert.deepEqual(Array.from(P.mOfN(Float64Array.from([0, 3, 3, 0, 3, 0]), 3, 2)).slice(2), [2 / 3, 2 / 3, 2 / 3, 1 / 3]);
  const s = P.sprt([new Float64Array(200).fill(2)], [1]); assert.ok(Math.abs(s.A - Math.log(0.8 / 0.01)) < 1e-12 && s.lam[199] === 3 * s.A && s.gec[199] === 0);
  const s0 = P.sprt([new Float64Array(200).fill(-1)], [1]); assert.ok(s0.lam.every((x) => x <= 0 && x > s0.B) && Number.isNaN(s0.gec[199]));
  assert.equal(P.dalOrani([1, 1, 1, 1]), 0); assert.ok(P.dalOrani([0, 0, 0, 9, 0, 0, 0, 8]) > 0.5);
});

test('likidasyon haritası: açık pozisyon artınca üstte short kümesi oluşur, fiyat geçince silinir', () => {
  const N = 6, D = { say: N, t: Float64Array.from({ length: N }, (_, i) => i * 3600), h: Float64Array.from([100, 100, 100, 100, 106, 125]), l: new Float64Array(N).fill(99), c: Float64Array.from([100, 100, 100, 100, 105, 124]) };
  const L = P.likidasyonHaritasi(D, Float64Array.from([1000, 1000, 1200, 1200, 1200, 1200]));
  assert.equal(L.yakin10[1], 0); assert.ok(L.yakin10[2] > 0 && L.yakin20[2] >= L.yakin10[2]); assert.ok(L.yakin20[4] > 0); assert.equal(L.yakin20[5], 0);
});
