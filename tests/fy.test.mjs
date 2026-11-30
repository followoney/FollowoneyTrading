// Followoney: motor, kuralların BAĞIMSIZ ve kaba kuvvetle yazılmış karşılığıyla her mumda aynı mı; geleceğe bakıyor mu;
// öğretmen cümlesi durumu doğru anlatıyor mu; ipuçları eksiksiz mi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle(), { Followoney } = L;
function rast(t) { let z = t; return () => (z = (z * 48271) % 2147483647) / 2147483647; }
function seri(n, tohum, p0 = 100) { // dalgalar + yatay dönemler + ani itişler
  const r = rast(tohum), o = []; let lp = Math.log(p0), hiz = 0, kal = 0, yatay = false, orta = lp;
  for (let i = 0; i < n; i++) {
    if (kal-- <= 0) { kal = 30 + Math.floor(r() * 120); yatay = r() < 0.45; hiz = (r() - 0.5) * 0.004; orta = lp; }
    const a = Math.exp(lp), gen = 0.005; lp += (yatay ? (orta - lp) * 0.1 : hiz) + (r() + r() - 1) * gen; if (r() < 0.02) lp += (r() - 0.5) * 0.04;
    const c = Math.exp(lp), u = Math.max(a, c), d = Math.min(a, c);
    o.push({ t: 1700000000 + i * 300, o: a, h: u * (1 + r() * gen * 0.6), l: d * (1 - r() * gen * 0.6), c, v: 500 + r() * r() * 4200 + Math.abs(c / a - 1) * 2.2e5 });
  }
  return o;
}
/* ---------- bağımsız karşılık ---------- */
function referans(m, P) {
  const n = m.length, tr = m.map((b, i) => (i ? Math.max(b.h, m[i - 1].c) - Math.min(b.l, m[i - 1].c) : b.h - b.l));
  const yz = []; tr.forEach((x, i) => { const v = x / m[i].c; yz[i] = i ? yz[i - 1] + (v - yz[i - 1]) / Math.min(i + 1, 100) : v; });
  const atr = []; tr.forEach((x, i) => { atr[i] = i < 13 ? NaN : i === 13 ? tr.slice(0, 14).reduce((a, b) => a + b) / 14 : (atr[i - 1] * 13 + x) / 14; });
  const bac = (k) => { // uçlar: yalnız kapanış dizisiyle; fitiller sonradan aralıktan bulunur
    let yon = 0, hi = P.bas, lo = P.bas, b0 = P.bas; const out = [];
    for (let i = P.bas + 1; i < n; i++) {
      const e = Math.min(Math.max(k * yz[i], 1e-4), 0.6), c = m[i].c;
      if (yon >= 0 && c > m[hi].c) hi = i; if (yon <= 0 && c < m[lo].c) lo = i;
      if (yon >= 0 && c <= m[hi].c * Math.exp(-e)) { let f = b0, fv = m[b0].c; for (let q = b0 + 1; q <= i; q++) if (m[q].h > fv) { f = q; fv = m[q].h; } out.push({ onay: i, tur: 1, i: hi, p: m[hi].c, fi: f, f: fv }); yon = -1; b0 = hi; lo = i; }
      else if (yon <= 0 && c >= m[lo].c * Math.exp(e)) { let f = b0, fv = m[b0].c; for (let q = b0 + 1; q <= i; q++) if (m[q].l < fv) { f = q; fv = m[q].l; } out.push({ onay: i, tur: -1, i: lo, p: m[lo].c, fi: f, f: fv }); yon = 1; b0 = lo; hi = i; }
    }
    return out;
  };
  const kir = (u) => { let ust = null, alt = null, uk = true, ak = true, y = 0; const o = [], yapi = new Int8Array(n); let j = 0; for (let i = P.bas + 1; i < n; i++) { while (j < u.length && u[j].onay === i) { if (u[j].tur > 0) { ust = u[j]; uk = false; } else { alt = u[j]; ak = false; } j++; } const c = m[i].c; let d = 0, s; if (ust && !uk && c > ust.p) { d = 1; uk = true; s = ust; } else if (alt && !ak && c < alt.p) { d = -1; ak = true; s = alt; } if (d) { let ho = 0; for (let q = i - 20; q < i; q++) ho += m[q].v / 20; o.push({ i, yon: d, choch: y === -d, sev: s.p, sevI: s.i, rvol: m[i].v / ho, itis: (c - m[i].o) * d / atr[i] >= 1.8 && m[i].v / ho >= 2 }); y = d; } yapi[i] = y; } return { o, yapi }; };
  const ua = bac(P.ana), ui = bac(P.ic), ka = kir(ua), ki = kir(ui), durum = new Int8Array(n), ar = []; let d = 0, dI = 0, tuzak = 0;
  for (let i = P.bas + 1; i < n; i++) {
    const u = ua.filter((x) => x.onay <= i && x.tur > 0).slice(-2), a = ua.filter((x) => x.onay <= i && x.tur < 0).slice(-2); ar[i] = null;
    if (u.length === 2 && a.length === 2) { const us = Math.max(u[0].p, u[1].p), al = Math.min(a[0].p, a[1].p); if (us > al) ar[i] = [us, al]; }
    const A = ar[i], c = m[i].c, pay = P.donus * atr[i];
    d = !A ? 0 : c > A[0] ? 1 : c < A[1] ? -1 : d === 1 && c >= A[0] - pay ? 1 : d === -1 && c <= A[1] + pay ? -1 : 0; durum[i] = d; if (durum[i - 1] !== d) { if (d === 0 && i - dI <= 5) tuzak++; dI = i; }
  }
  return { ua, ui, ka, ki, durum, ar, atr, tuzak };
}
const VARS = { ana: 5, ic: 2, bas: 60, donus: 1 };
function karsilastir(m, P) {
  const R = referans(m, P), f = new Followoney(P), o0 = f.olcek, kir = { a: [], i: [] }, uc = { a: [], i: [] };
  f.olcek = function (z, i) { const r = o0.call(this, z, i), k = z === this.ana ? 'a' : 'i'; if (r.uc) uc[k].push(r.uc < 0 ? z.ust : z.alt); if (r.k) kir[k].push(r.k); return r; };
  const yk = (a, b, ad) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), ad + ': ' + a + ' ≠ ' + b);
  m.forEach((b, i) => {
    f.ekle(b); if (i <= P.bas) return;
    assert.equal(f.durum, R.durum[i], 'durum ' + i); yk(f.atr, R.atr[i], 'ATR ' + i); assert.equal(f.ana.yapi, R.ka.yapi[i], 'ana yapı ' + i); assert.equal(f.ic.yapi, R.ki.yapi[i], 'iç yapı ' + i);
    assert.equal(!!f.aralik, !!R.ar[i], 'aralık var/yok ' + i); if (R.ar[i]) { yk(f.aralik.ust, R.ar[i][0], 'tavan ' + i); yk(f.aralik.alt, R.ar[i][1], 'taban ' + i); }
  });
  for (const [k, ru, rk] of [['a', R.ua, R.ka.o], ['i', R.ui, R.ki.o]]) {
    assert.deepEqual(uc[k].map((x) => [x.tur, x.i, x.p, x.onay]), ru.map((x) => [x.tur, x.i, x.p, x.onay])); // fitil ucu: ilk bacak dışında birebir
    assert.deepEqual(uc[k].slice(2).map((x) => [x.fi, x.f]), ru.slice(2).map((x) => [x.fi, x.f]));
    assert.deepEqual(kir[k].map((x) => [x.i, x.yon, x.choch, x.sev, x.sevI, x.itis]), rk.map((x) => [x.i, x.yon, x.choch, x.sev, x.sevI, x.itis]));
    rk.forEach((x, q) => yk(kir[k][q].rvol, x.rvol, 'rvol'));
  }
  assert.equal(f.tuzakSay.tuzak, R.tuzak, 'tuzak sayısı');
  return { uc: uc.a.length, kir: kir.a.length, itis: kir.i.filter((x) => x.itis).length, gecis: f.gecisler.length, tuzak: f.tuzakSay.tuzak, sup: f.karne.supurme.n, ob: f.karne.ob.n, fvg: f.karne.fvg.n, choch: kir.a.filter((x) => x.choch).length };
}
test('motor: uçlar, BOS / CHoCH, itiş, aralık ve durum her mumda bağımsız karşılıkla aynı', () => {
  const t = {}; const dene = (m, P) => { const s = karsilastir(m, { ...VARS, ...P }); for (const k in s) t[k] = (t[k] || 0) + s[k]; };
  dene(seri(3200, 7), {}); dene(seri(3200, 19, 60000), {}); dene(seri(2600, 211), { donus: 0 }); const ayna = (l) => l.map((b) => ({ ...b, o: 1e4 / b.o, h: 1e4 / b.l, l: 1e4 / b.h, c: 1e4 / b.c })); dene(ayna(seri(3200, 7)), {}); dene(ayna(seri(3200, 19)), {}); dene(seri(1200, 101), { ana: 3, ic: 1.2 }); dene(seri(1400, 55), { ana: 8, ic: 3.2, donus: 0 }); dene(seri(1000, 5), { bas: 200, donus: 2 });
  assert.ok(t.uc > 60 && t.kir > 30 && t.choch > 10 && t.itis > 3 && t.gecis > 30 && t.tuzak > 2 && t.sup > 20 && t.ob > 30 && t.fvg > 20, 'sınav boş kalmadı: ' + JSON.stringify(t));
});
test('yeniden çizmez: sonradan gelen mumlar eski uçları, kırılımları, süpürmeleri, tuzakları ve durumu değiştirmez', () => {
  const m = seri(1500, 33), kayit = (f) => JSON.stringify([f.ana.uclar.map((x) => [x.i, x.p, x.f, x.ad]), f.ana.kirilimlar, f.ic.kirilimlar.map((x) => [x.i, x.sev]), f.gecisler, f.tuzaklar, f.supurmeler]);
  const f = new Followoney({}), anlik = {}; m.forEach((b, i) => { f.ekle(b); if (i === 700 || i === 1100) anlik[i] = [f.ana.uclar.map((x) => [x.i, x.p, x.f, x.ad].join()), f.ana.kirilimlar.map((x) => JSON.stringify(x)), f.gecisler.map((x) => JSON.stringify(x))]; });
  for (const i of [700, 1100]) { const g = new Followoney({}); m.slice(0, i + 1).forEach((b) => g.ekle(b)); const son = [f.ana.uclar.map((x) => [x.i, x.p, x.f, x.ad].join()), f.ana.kirilimlar.map((x) => JSON.stringify(x)), f.gecisler.map((x) => JSON.stringify(x))]; anlik[i].forEach((l, k) => assert.deepEqual(son[k].slice(0, l.length), l)); assert.equal(kayit(g), kayit((() => { const h = new Followoney({}); m.slice(0, i + 1).forEach((b) => h.ekle(b)); return h; })())); }
});
test('ısınma: son 1500 mumla kurulan motor, 4000 mumla kurulanla aynı yapıyı gösterir', () => {
  const m = seri(4000, 91), a = new Followoney({}), b = new Followoney({}); m.forEach((x) => a.ekle(x)); m.slice(-1500).forEach((x) => b.ekle(x));
  const im = (f, k) => [f.ana.yapi, f.ic.yapi, f.durum, f.aralik.ust, f.aralik.alt, f.seviyeler().ust.p, f.seviyeler().alt.p].map((x) => +x.toFixed(6)).join(); assert.equal(im(a), im(b));
});
test('likidite, OB ve FVG: süpürme kapanış geri dönerse sayılır; OB ötesinde kapanış, FVG dolunca silinir; karne şansı %50 sayar', () => {
  const f = new Followoney({}), m = seri(1600, 12); let sup = 0, obSil = 0, fvgSil = 0;
  m.forEach((b, i) => {
    const once = f.bolgeler.slice(), lik = f.likit.slice(), yon = f.supurmeler.length ? f.supurmeler.at(-1).i : -1; f.ekle(b);
    once.filter((w) => !f.bolgeler.includes(w)).forEach((w) => { if (w.tur === 'ob' && i - w.dogum <= 1500) { assert.ok(w.yon > 0 ? b.c < w.alt : b.c > w.ust); obSil++; } if (w.tur === 'fvg' && i - w.dogum <= 1500 && f.bolgeler.length < 119) { assert.ok(w.cu <= w.ca); fvgSil++; } });
    f.bolgeler.forEach((w) => { if (w.tur === 'ob' && w.dogum < i) assert.ok(w.yon > 0 ? b.c >= w.alt : b.c <= w.ust, 'ötesinde kapanan OB kalmaz'); else if (w.tur === 'fvg') assert.ok(w.cu > w.ca, 'dolan boşluk kalmaz'); });
    f.likit.forEach((w) => { if (lik.includes(w)) assert.ok(w.yon > 0 ? b.h <= w.f + 1e-12 || w.uc > i - 400 : b.l >= w.f - 1e-12 || w.uc > i - 400); });
    const s = f.supurmeler.at(-1); if (s && s.i === i && s.i !== yon) { sup++; assert.ok(s.yon > 0 ? b.h > s.f && b.c < s.f : b.l < s.f && b.c > s.f); }
  });
  assert.ok(sup > 5 && obSil > 10 && fvgSil > 10, [sup, obSil, fvgSil].join());
  // aynı mumda iki yan da görülürse yarış sayılmaz; tek yan görülürse doğru tarafa yazılır
  const Y = new Followoney({}); m.slice(0, 200).forEach((b) => Y.ekle(b)); Y.yarislar = []; const k0 = { ...Y.karne.bos }, c0 = m[199].c, ek = (h, l) => { Y.yarislar = [{ ref: c0, h: c0 * 0.01, yon: 1, bitis: 9999, tur: 'bos' }]; const b0 = { t: 1, o: c0, h: c0 * h, l: c0 * l, c: c0, v: 1 }; const y0 = Y.yarislar; Y.ekle(b0); return [Y.karne.bos.n - k0.n, Y.karne.bos.k - k0.k]; };
  assert.deepEqual(ek(1.02, 0.98), [0, 0]); assert.deepEqual(ek(1.02, 1), [1, 1]); assert.deepEqual(ek(1, 0.98), [2, 1]);
  // şansa yürüyen fiyatta yarışlar ~%50
  const r = rast(4242), g = new Followoney({}); let lp = 4; for (let i = 0; i < 24000; i++) { const a = Math.exp(lp); let h = lp, l = lp; for (let q = 0; q < 8; q++) { lp += (r() + r() + r() - 1.5) * 0.002; h = Math.max(h, lp); l = Math.min(l, lp); } g.ekle({ t: i, o: a, h: Math.exp(h), l: Math.exp(l), c: Math.exp(lp), v: 1 + r() }); }
  const K = g.karne.icDuz, p = K.k / K.n; assert.ok(K.n > 300 && Math.abs(p - 0.5) < 0.09, K.k + '/' + K.n); const o = g.akisOzet(); assert.ok(Math.abs(o.t) < 3.2, 'şansa yürüyen fiyatta durum karnesi anlamsız olmalı, t=' + o.t);
});
test('öğretmen cümlesi: duruma göre doğru cümle; al / sat demez', () => {
  const m = seri(4000, 7), f = new Followoney({}); const gor = {};
  m.forEach((b) => { f.ekle(b); if (!f.aralik) return; const s = L.fyCumle(f, b.c, f.N); gor[f.durum] = 1; assert.doesNotMatch(s, /\b(al|sat|long|short|gir)\b/i, s); if (f.durum === 0) assert.match(s, /yön bilgisi yok/); else { assert.match(s, f.durum > 0 ? /üstünde/ : /altında/); const bz = f.durum > 0 ? f.seviyeler().alt : f.seviyeler().ust; if (bz) assert.match(s, f.durum > 0 ? /altında kapanışla bozulur/ : /üstünde kapanışla bozulur/); } });
  assert.deepEqual(Object.keys(gor).sort(), ['-1', '0', '1']);
});
test('ipuçları: her indikatörün dersi var (nedir, nasıl, dikkat)', () => {
  const I = L.ipuclari();
  for (const k of L.gosterge.liste()) { assert.ok(I[k], k); assert.ok(I[k].ne.length > 20 && I[k].nasil.length >= 1 && I[k].dikkat.length > 20, k); }
  assert.equal(Object.keys(I).length, L.gosterge.liste().length);
});
