// v38: UYANAN ALPHA PRO — aggr çekirdeği (pro-cekirdek.js), sınanan Node kodunun (dipten_oz.mjs + pro_oz.mjs) aynı puanını veriyor mu?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { KOK, liste } from '../replay/patlama/ortak.mjs';
import { diptenBaglam, diptenSatirlar, okuHam, OZ } from '../replay/patlama/dipten_oz.mjs';
import { proHazirla, proIzler, proPuan, YENI } from '../replay/patlama/pro_oz.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const yukle = (t) => { const eF = globalThis.fetch, eS = globalThis.localStorage; globalThis.window = globalThis; globalThis.fetch = async () => ({ status: 200, json: async () => ({}) }); globalThis.localStorage = depoKur(); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } globalThis.fetch = eF; globalThis.localStorage = eS; }); return L; };
const OKF = join(KOK, '..', '..', 'replay', 'patlama', 'on_kayit_pro.json'), VERI = existsSync(join(KOK, 'liste.json'));
const ayni = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const fonOku = (s) => { const f = join(KOK, 'fon', s + '.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };

test('motordaki PRO modeli mühürlü on_kayit_pro.json ile aynı; dönüşüm adları eksiksiz', (t) => {
  const L = yukle(t), M = JSON.parse(readFileSync(OKF, 'utf8')).model, R = L.pro.MODEL;
  for (const k of ['AD', 'SUT', 'mu', 'sd', 'wUp', 'esik']) assert.deepEqual(R[k], M[k], k);
  for (const a of [...OZ, ...YENI]) assert.equal(typeof L.pro.DON[a], 'function', a);
  assert.ok(L.pro.POMPA0.L.length > 1000);
});

test('GERÇEK VERİ: aynı bağlamla çekirdeğin izleri ve P↑ puanı Node koduyla aynı', { skip: !VERI && 'veri yok' }, (t) => {
  const L = yukle(t), Mn = JSON.parse(readFileSync(OKF, 'utf8')).model, B = diptenBaglam(liste());
  const secim = liste().filter((m) => m.durum === 'TRADING' && m.etiket.includes('Alpha')).slice(0, 25);
  let n = 0, enFark = 0;
  for (const m of secim) {
    const D = okuHam(m.s); if (!D) continue; const son = D.t[D.say - 1] - 45 * 86400, A = new Map(), ctx = proHazirla(D), ctx2 = L.pro.hazirla(D);
    diptenSatirlar(m, D, B, (i, x) => { const yz = proIzler(m, D, ctx, B.POMPA, i); if (yz) A.set(i, { x: { ...x, ...yz }, p: proPuan(Mn, { ...x, ...yz }) }); }, (tt) => tt >= son);
    L.pro.satirlar(m, D, B, fonOku(m.s), (i, x) => {
      const yz = L.pro.izler(m, D, ctx2, B.POMPA, i), a = A.get(i); assert.ok(a && yz, m.s + ' satır ' + i);
      const X = { ...x, ...yz }; for (const k of [...OZ, ...YENI]) assert.ok(ayni(X[k], a.x[k]), `${m.s} ${k} @${i}: ${X[k]} ≠ ${a.x[k]}`);
      const p = L.pro.puan(X); enFark = Math.max(enFark, Math.abs(p - a.p)); assert.ok(ayni(p, a.p), `${m.s} puan @${i}`); n++;
    }, (tt) => tt >= son);
  }
  assert.ok(n > 1000, 'satır ' + n); t.diagnostic(`${secim.length} kontrat · ${n} saat · en büyük puan farkı ${enFark.toExponential(1)}`);
});

test('GERÇEK VERİ: tarayıcı bağlamı (2450 saatlik pencere + gömülü pompa geçmişi) son saatlerin PRO sınıfını değiştirmiyor', { skip: !VERI && 'veri yok' }, (t) => {
  const L = yukle(t), Mn = JSON.parse(readFileSync(OKF, 'utf8')).model, Ln = liste(), B = diptenBaglam(Ln);
  const kes = (D, n) => { const o = { say: Math.min(n, D.say) }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) o[k] = D[k].slice(D.say - o.say); return o; };
  const K = []; for (const m of Ln) { if (m.durum !== 'TRADING') continue; const D = okuHam(m.s); if (D && D.say >= 480) K.push({ m, D: kes(D, 2450) }); }
  const Bt = L.pro.baglam(K); let n = 0, ayniSinif = 0, enFark = 0;
  for (const { m, D } of K.filter((k) => k.m.etiket.includes('Alpha'))) {
    const Dt = okuHam(m.s), son = Dt.t[Dt.say - 1] - 5 * 86400, A = new Map(), c1 = proHazirla(Dt);
    diptenSatirlar(m, Dt, B, (i, x) => { const yz = proIzler(m, Dt, c1, B.POMPA, i); if (yz) A.set(Dt.t[i], proPuan(Mn, { ...x, ...yz })); }, (tt) => tt >= son);
    const c2 = L.pro.hazirla(D);
    L.pro.satirlar(m, D, Bt, fonOku(m.s), (i, x) => { const yz = L.pro.izler(m, D, c2, Bt.POMPA, i); if (!yz || !A.has(D.t[i])) return; const p = L.pro.puan({ ...x, ...yz }), q = A.get(D.t[i]); enFark = Math.max(enFark, Math.abs(p - q)); n++; if (L.pro.sinif(p) === L.pro.sinif(q)) ayniSinif++; }, (tt) => tt >= son);
  }
  t.diagnostic(`${n} saat · sınıfı aynı ${ayniSinif} · en büyük P↑ farkı ${enFark.toExponential(2)}`);
  assert.ok(n > 300); assert.ok(ayniSinif / n >= 0.99, 'sınıf uyumu ' + ayniSinif / n);
});
