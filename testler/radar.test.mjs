// v37: PATLAMA RADARI — aggr motorundaki çekirdek (radar-cekirdek.js), sınanan Node kodunun (tarama) BİREBİR aynısı mı?
// Gerçek veri (veri/patlama) yoksa veriye dayanan sınamalar atlanır; model eşitliği ve yapay sınamalar her zaman koşar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';
import { KOK, liste, oku, hesapla, btcHarita, isiHazirla, islemD, yaris } from '../tarama/ortak.mjs';
import { OZ, puanla } from '../tarama/puan_oz.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const yukle = (t) => { const eskiF = globalThis.fetch, eskiS = globalThis.localStorage; globalThis.window = globalThis; globalThis.fetch = async () => ({ status: 200, json: async () => ({}) }); globalThis.localStorage = depoKur(); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } globalThis.fetch = eskiF; globalThis.localStorage = eskiS; }); return L; };
const OKF = join(KOK, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v2.json');
const VERI = existsSync(join(KOK, 'liste.json')) && existsSync(join(KOK, 'isi.json'));
const fonOku = (s) => { const f = join(KOK, 'fon', s + '.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const kes = (D, n) => { const o = { say: Math.min(n, D.say) }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) o[k] = D[k].slice(D.say - o.say); return o; };
const meta = (m) => ({ bas: m.bas, alpha: m.etiket.includes('Alpha') ? 1 : 0, meme: m.etiket.includes('Meme') ? 1 : 0 });
const ayni = (a, b) => (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

test('motordaki model, mühürlü ön kayıttaki (on_kayit_v2.json) model ile aynı', (t) => {
  const L = yukle(t), M = JSON.parse(readFileSync(OKF, 'utf8')).model, R = L.radar.MODEL;
  for (const k of ['AD', 'mu', 'sd', 'w1', 'w2', 'esik1', 'esik2']) assert.deepEqual(R[k], M[k], k);
  assert.deepEqual(Object.keys(L.radar.OZ).sort(), Object.keys(OZ).sort(), 'iz adları');
});

test('yapay seri: çekirdeğin izleri ve puanı Node hesabıyla aynı (fonlama ve ısı yokken)', (t) => {
  const L = yukle(t), N = 1600; let z = 7; const r = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const D = { say: N }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) D[k] = new Float64Array(N);
  let p = 1; for (let i = 0; i < N; i++) { const a = p; p *= Math.exp((r() - 0.5) * 0.06 + (i > 1500 ? 0.03 : 0)); const v = 2e5 * (0.3 + r() * (i > 1580 ? 30 : 1.5)); D.t[i] = 1.75e9 - (1.75e9 % 3600) + i * 3600; D.o[i] = a; D.h[i] = Math.max(a, p) * (1 + r() * 0.02); D.l[i] = Math.min(a, p) * (1 - r() * 0.02); D.c[i] = p; D.v[i] = v; D.n[i] = Math.round(v / (50 + r() * 100)); D.a[i] = v * (0.35 + r() * 0.3); }
  const m = { s: 'YAPAYUSDT', bas: D.t[0] - 40 * 86400, etiket: ['Alpha'] }, A = hesapla(D, m, null, null), B = L.radar.hesapla(D, meta(m), null, null, null, 0);
  assert.equal(A.length, B.length); assert.ok(A.length > 800, "satır " + A.length);
  const M1 = JSON.parse(readFileSync(OKF, 'utf8')).model, w = { AD: M1.AD, mu: M1.mu, sd: M1.sd, w: M1.w1 };
  A.forEach((x, j) => { const y = B[j]; assert.equal(x.t, y.t); for (const k of Object.keys(OZ)) assert.ok(ayni(OZ[k](x), L.radar.OZ[k](y)), `${k} @${j}`); assert.ok(ayni(puanla(w, x), L.radar.puan(y)), `puan @${j}`); });
});

test('sinyal sonucu: tepe, D işlemi ve yön yarışı Node kodu (islemD, yaris) ile aynı', (t) => {
  const L = yukle(t); let z = 3; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, N = 900, D = { say: N, t: [], o: [], h: [], l: [], c: [] };
  let p = 1; for (let i = 0; i < N; i++) { const a = p; p *= Math.exp((r() - 0.5) * 0.12); D.t.push(i * 3600); D.o.push(a); D.h.push(Math.max(a, p) * (1 + r() * 0.05)); D.l.push(Math.min(a, p) * (1 - r() * 0.05)); D.c.push(p); }
  for (let i = 0; i < N - 1; i += 7) { const s = L.radar.sonuc(D, i); if (!s.bitti) { assert.ok(i + 168 > N - 1); continue; } assert.ok(ayni(s.Dx, islemD(D, i)), 'D ' + i); assert.equal(s.yr, yaris(D, i), 'yarış ' + i); let u = -Infinity; for (let k = i + 1; k <= i + 168; k++) u = Math.max(u, D.h[k]); assert.ok(ayni(s.y168, u / D.c[i]), 'tepe ' + i); }
});

test('GERÇEK VERİ: çekirdek, sınanan Node kodunun aynı puanını veriyor (fonlama, ısı, BTC dahil)', { skip: !VERI && 'veri/patlama yok' }, (t) => {
  const L = yukle(t), M1 = JSON.parse(readFileSync(OKF, 'utf8')).model, w1 = { AD: M1.AD, mu: M1.mu, sd: M1.sd, w: M1.w1 }, w2 = { ...w1, w: M1.w2 };
  const BTC = btcHarita(), ISI = isiHazirla(false), isi = { say: ISI, oran: ISI.oran };
  const secim = liste().filter((m) => m.durum === 'TRADING' && (m.etiket.includes('Alpha') || m.s === 'EVAAUSDT' || m.s === 'FIGHTUSDT')).slice(0, 30);
  let satir = 0, enFark = 0;
  for (const m of secim) {
    const D = oku(m.s); if (!D) continue;
    const A = hesapla(D, m, BTC, ISI).filter((x) => x.i >= D.say - 3000), B = new Map(L.radar.hesapla(D, meta(m), BTC, isi, fonOku(m.s), D.say - 3000).map((y) => [y.i, y]));
    for (const x of A) {
      const y = B.get(x.i); assert.ok(y, m.s + ' satır ' + x.i);
      for (const k of Object.keys(OZ)) assert.ok(ayni(OZ[k](x), L.radar.OZ[k](y)), `${m.s} ${k} @${x.i}: ${OZ[k](x)} ≠ ${L.radar.OZ[k](y)}`);
      const a = puanla(w1, x), b = L.radar.puan(y); enFark = Math.max(enFark, Math.abs(a - b)); assert.ok(ayni(a, b), `${m.s} puan @${x.i}`);
      assert.ok(ayni(puanla(w2, x), L.radar.puan(y, M1.w2)), `${m.s} getiri puanı @${x.i}`); satir++;
    }
  }
  assert.ok(satir > 20000, 'yeterli satır: ' + satir);
  t.diagnostic(`${secim.length} kontrat · ${satir} saat · en büyük puan farkı ${enFark.toExponential(1)}`);
});

test('GERÇEK VERİ: tarayıcının 2450 saatlik penceresi son saatlerin puanını değiştirmiyor', { skip: !VERI && 'veri/patlama yok' }, (t) => {
  const L = yukle(t), BTC = btcHarita(), ISI = isiHazirla(false), isi = { say: ISI, oran: ISI.oran };
  const secim = liste().filter((m) => m.durum === 'TRADING' && m.etiket.includes('Alpha')).slice(0, 40);
  let n = 0;
  for (const m of secim) {
    const D = oku(m.s); if (!D || D.say < 2600) continue; const F = fonOku(m.s);
    const tam = new Map(L.radar.hesapla(D, meta(m), BTC, isi, F, D.say - 200).map((y) => [y.t, L.radar.puan(y)]));
    const K = kes(D, 2450); for (const y of L.radar.hesapla(K, meta(m), BTC, isi, F, K.say - 200)) { assert.ok(ayni(L.radar.puan(y), tam.get(y.t)), `${m.s} @${y.t}`); n++; }
  }
  assert.ok(n > 3000, 'saat: ' + n); t.diagnostic(n + ' saat aynı');
});

test('GERÇEK VERİ: tarayıcının kendi saydığı piyasa ısısı, Node ısısına yakın (fark puana etkisiyle ölçülür)', { skip: !VERI && 'veri/patlama yok' }, (t) => {
  const L = yukle(t), ISI = isiHazirla(false), su = Math.max(...[...ISI.keys()]), say = new Map();
  // tarayıcının gördüğü küme: bugün işlemde VE (Alpha ya da 320 günden genç); son 2450 saat; en az 960 mum
  for (const m of liste()) {
    if (m.durum !== 'TRADING' || !(m.etiket.includes('Alpha') || (su - m.bas) / 86400 < 320)) continue;
    const D = oku(m.s); if (!D) continue; const K = kes(D, 2450); if (K.say < 960) continue;
    L.radar.isiEkle(say, L.radar.hesapla(K, meta(m), null, null, null, K.say - 1000));
  }
  const oran = L.radar.isiOran(say), A = [];
  for (let h = su - 200 * 3600; h <= su; h += 3600) { const a = ISI.oran.get(h), b = oran.get(h); if (isFinite(a) && isFinite(b)) A.push(Math.abs(Math.min(5, a) - Math.min(5, b))); }
  A.sort((x, y) => x - y); const md = A[A.length >> 1], en = A[A.length - 1], M = L.radar.MODEL, k = M.AD.indexOf('isiO'), etki = Math.abs(M.w1[k + 1] / M.sd[k]) * en;
  t.diagnostic(`son 200 saat: ısı oranı farkı medyan ${md.toFixed(3)}, en çok ${en.toFixed(3)} → puana en çok ${etki.toFixed(3)} etki`);
  assert.ok(A.length > 150); assert.ok(etki < 0.1, 'ısı farkının puana etkisi küçük olmalı: ' + etki);
});

test('tarama sayfası: sekmeler boş durumda da düzgün; eski stratejiler Kasa altında; karne Tarama Merkezi’nde', (t) => {
  const L = yukle(t), S = L.sinyal;
  for (const sek of ['radar', 'takip', 'kasa', 'sinyal', 'pusu', 'kural', 'rsin', 'karne']) { S.sekme(sek); const h = L.masa.html(); assert.ok(h.length > 200, sek); assert.doesNotMatch(h, /NaN|undefined/, sek); assert.match(h, /Tarama Merkezi/, sek); }
  assert.match(L.merkez.karne(), /%29,2/); S.sekme('kasa'); assert.match(L.masa.html(), /ESKİ STRATEJİLER/);
  S.sekme('radar'); assert.match(L.masa.html(), /RADAR HAZIRLANIYOR/);
});
