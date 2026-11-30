// Trend Çizgileri (teğet): önbellekli motor, her mumda kaba kuvvetle baştan arayan bağımsız karşılıkla birebir aynı mı;
// her çizgi tanıma uyuyor mu (pencerenin en uç fitilinden teğet, arada fitil delmez, kapanışla kırılım, ayrı dokunuşlar);
// çizgi sonradan oynuyor mu (geçmiş değişmez); olaylar doğru mu; planlanan alarm yalnız kapanışla ve bir kez çalıyor mu.
// Mumlar tohumlu YAPAY veridir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle(), { TcCizgi, tcFiyat, tcSecim } = L;
function rast(t) { let z = t; return () => (z = (z * 48271) % 2147483647) / 2147483647; }
function seri(n, tohum, p0 = 100, sn = 3600) {
  const r = rast(tohum), o = []; let lp = Math.log(p0), hiz = 0, kal = 0;
  for (let i = 0; i < n; i++) {
    if (kal-- <= 0) { kal = 40 + Math.floor(r() * 160); hiz = (r() - 0.5) * 0.004; }
    const a = Math.exp(lp); lp += hiz + (r() + r() - 1) * 0.006;
    const c = Math.exp(lp);
    o.push({ t: 1700002800 - (1700002800 % sn) + i * sn, o: a, h: Math.max(a, c) * (1 + r() * 0.004), l: Math.min(a, c) * (1 - r() * 0.004), c, v: 1000 });
  }
  return o;
}
/** bağımsız karşılık: önbellek yok, her mumda her şey baştan aranır */
function referans(m, S0 = {}) {
  const S = { pencere: 200, kisa: true, tol: 0.15, minDok: 3, ayril: 0.5, aralik: 3, uzak: 12, onay: 3, ...S0 };
  const H = [], Lo = [], C = [], A = [], olc = [{ ad: 'ana', W: S.pencere }].concat(S.kisa ? [{ ad: 'kisa', W: Math.max(30, Math.round(S.pencere / 4)) }] : []);
  let atr = NaN; const aktif = {}, kirik = [], kayit = [], bitti = new Set();
  const f = (z, i) => z.ap + z.m * (i - z.a);
  const dokun = (z, j) => { const P = z.tur > 0 ? H : Lo, c = f(z, j), tl = S.tol * A[j], u = P[j]; if (z.tur > 0 ? u >= c - tl : u <= c + tl) { if (z.ayr && j - z.sonD >= S.aralik) { z.dok.push(j); z.sonD = j; z.ayr = false; } else if (j === z.b && z.dok.length) { if (z.dok.length === 1 && z.dok[0] === z.a) z.dok.push(j); else z.dok[z.dok.length - 1] = j; z.sonD = j; z.ayr = false; } } else if (z.tur > 0 ? u < c - S.ayril * A[j] : u > c + S.ayril * A[j]) z.ayr = true; };
  const kur = (tur, o, n) => {
    const P = tur > 0 ? H : Lo, bas = Math.max(0, n - o.W + 1), minYas = Math.max(10, Math.round(o.W / 4)), minLen = Math.max(5, Math.round(o.W / 20));
    if (n - bas < minYas + S.onay) return null;
    let a = bas; for (let j = bas; j <= n; j++) if (tur > 0 ? P[j] > P[a] : P[j] < P[a]) a = j;
    if (n - a < minYas) return null;
    let en = -Infinity, b = -1; for (let j = a + 1; j <= n - S.onay; j++) { const e = tur * (P[j] - P[a]) / (j - a); if (e >= en) { en = e; b = j; } }
    if (b < 0 || b - a < minLen) return null;
    const z = { tur, a, b, ap: P[a], m: tur * en, dogum: n, kir: -1, dok: [], ayr: true, sonD: -1e9, olcek: o.ad, id: tur + ':' + m[a].t + ':' + m[b].t };
    if (bitti.has(z.id) || Object.values(aktif).some((w) => w.id === z.id)) return null;
    for (let j = n - S.onay + 1; j <= n; j++) if (tur > 0 ? H[j] > f(z, j) + S.tol * A[j] : Lo[j] < f(z, j) - S.tol * A[j]) return null;
    for (let j = a; j <= n; j++) dokun(z, j);
    return z;
  };
  m.forEach((b, n) => {
    const pc = n ? C[n - 1] : b.c, tr = Math.max(b.h, pc) - Math.min(b.l, pc);
    H.push(b.h); Lo.push(b.l); C.push(b.c); atr = n < 100 ? (n ? (atr * n + tr) / (n + 1) : tr) : atr + (tr - atr) * 2 / 101; A.push(Math.max(atr, Math.abs(b.c) * 1e-5));
    for (const tur of [1, -1]) for (const o of olc) {
      const k = tur + ':' + o.ad, z = aktif[k];
      if (z) {
        const c = f(z, n), tl = S.tol * A[n];
        if (tur > 0 ? C[n] > c + tl : C[n] < c - tl) { z.kir = n; kirik.push(z); bitti.add(z.id); delete aktif[k]; continue; }
        dokun(z, n);
        const uz = Math.abs(C[n] - c) / A[n];
        if (o.ad === 'kisa' && uz > S.uzak / 2) { bitti.add(z.id); delete aktif[k]; continue; }
        if (uz > S.uzak) { const y = kur(tur, o, n); if (y) { bitti.add(z.id); aktif[k] = y; } }
        continue;
      }
      const y = kur(tur, o, n); if (y) aktif[k] = y;
    }
    kayit.push(JSON.stringify(Object.keys(aktif).sort().map((k) => [k, aktif[k].id, aktif[k].dok.join(',')])) + '|' + kirik.length + ':' + (kirik.length ? kirik[kirik.length - 1].id + '@' + kirik[kirik.length - 1].kir : ''));
  });
  return kayit;
}
const ozet = (z, son) => JSON.stringify(Object.keys(z.aktif).sort().map((k) => [k, z.aktif[k].id, z.aktif[k].dok.join(',')])) + '|' + son;

test('trend çizgileri: önbellekli motor, her mumda baştan arayan bağımsız karşılıkla birebir aynı (3 seri × farklı ayar)', { timeout: 120000 }, () => {
  for (const [tohum, S] of [[3, {}], [11, { pencere: 120, kisa: false }], [29, { tol: 0.3, minDok: 4 }]]) {
    const m = seri(1800, tohum), ref = referans(m, S), z = new TcCizgi(S); let kir = 0, kirSay = 0;
    m.forEach((b, i) => {
      z.ekle(b); kir += z.olaylar.length; kirSay += z.olaylar.length;
      const k = z.kiriklar, son = kirSay + ':' + (k.length ? k[k.length - 1].id + '@' + k[k.length - 1].kir : '');
      assert.equal(ozet(z, son), ref[i], 'tohum ' + tohum + ' mum ' + i);
    });
    assert.ok(kir > 30, 'yeterli kırılım yok: ' + kir);
  }
});

test('trend çizgileri: her çizgi tanıma uyar (pencerenin en uç fitili, teğet, arada fitil delmez, kapanışla kırılım, ayrı dokunuşlar)', { timeout: 120000 }, () => {
  let say = 0;
  for (const tohum of [5, 17]) {
    const m = seri(2500, tohum), z = new TcCizgi({}), S = z.S, gor = {};
    m.forEach((b) => { z.ekle(b); Object.values(z.aktif).concat(z.olaylar.map((o) => o.z)).forEach((x) => { gor[x.id] = x; }); });
    const N = z.N, H = z.H, Lo = z.L, Cl = z.C, A = z.A;
    for (const x of Object.values(gor)) {
      const P = x.tur > 0 ? H : Lo, f = (j) => tcFiyat(x, j), ad = x.id, W = x.olcek === 'ana' ? S.pencere : Math.max(30, Math.round(S.pencere / 4)), d = x.dogum;
      assert.equal(x.a.p, P[x.a.i], 'çapa fitil ucu değil (a) ' + ad); assert.equal(x.b.p, P[x.b.i], 'çapa fitil ucu değil (b) ' + ad);
      for (let j = Math.max(0, d - W + 1); j <= d; j++) assert.ok(x.tur > 0 ? P[j] <= x.a.p : P[j] >= x.a.p, 'a pencerenin en uç fitili değil ' + ad);
      assert.ok(x.b.i - x.a.i >= Math.max(5, Math.round(W / 20)) && d - x.a.i >= Math.max(10, Math.round(W / 4)), 'uzunluk ve yaş şartı ' + ad);
      assert.ok(x.tur > 0 ? x.m <= 0 : x.m >= 0, 'en uç fitilden teğet: üstten çizgi düşer, alttan çizgi yükselir ' + ad);
      for (let j = x.a.i + 1; j <= d - S.onay; j++) assert.ok(x.tur > 0 ? P[j] <= f(j) + 1e-9 * P[j] : P[j] >= f(j) - 1e-9 * P[j], 'teğeti fitil deldi ' + ad + ' j' + j);
      for (let j = d - S.onay + 1; j <= d; j++) assert.ok(x.tur > 0 ? P[j] <= f(j) + S.tol * A[j] : P[j] >= f(j) - S.tol * A[j], 'son mumlar pay dışında ' + ad);
      let kir = -1; for (let j = d + 1; j < N; j++) if (x.tur > 0 ? Cl[j] > f(j) + S.tol * A[j] : Cl[j] < f(j) - S.tol * A[j]) { kir = j; break; }
      if (x.bitis === undefined && !Object.values(z.aktif).includes(x) && x.kir < 0) continue; // kısa vadeli çizgi fiyattan kopunca kaldırıldı
      if (x.bitis === undefined) assert.equal(x.kir, kir, 'kırılım ilk kapanış değil ' + ad); else assert.ok(x.kir < 0 && (kir < 0 || kir > x.bitis), 'emekli çizgi ' + ad);
      x.dok.forEach((j, q) => { assert.ok(x.tur > 0 ? P[j] >= f(j) - S.tol * A[j] : P[j] <= f(j) + S.tol * A[j], 'dokunuş değil ' + ad); if (q && !(q === 1 && x.dok[0] === x.a.i && j === x.b.i)) { let ayr = false; for (let k = x.dok[q - 1] + 1; k < j; k++) if (x.tur > 0 ? P[k] < f(k) - S.ayril * A[k] : P[k] > f(k) + S.ayril * A[k]) ayr = true; assert.ok(ayr, 'iki dokunuş arasında fiyat ayrılmadı ' + ad); } });
      assert.ok(x.dok.includes(x.a.i), 'tepe (dip) dokunuş sayılmadı ' + ad);
      assert.equal(x.kilit >= 0, x.dok.length >= S.minDok, 'sağlık etiketi ' + ad);
      say++;
    }
  }
  assert.ok(say > 100, 'yeterli çizgi yok: ' + say);
});

test('trend çizgileri: geçmiş oynamaz: çizginin uçları, eğimi, doğumu ve kırıldığı mum sonradan değişmez; olay yalnız aktif çizgiden', { timeout: 60000 }, () => {
  const m = seri(3000, 41), z = new TcCizgi({}), gor = new Map(); let bak = 0, onceki = new Set();
  m.forEach((b) => {
    z.ekle(b);
    z.olaylar.forEach((o) => { assert.equal(o.z.kir, z.N - 1); assert.ok(onceki.has(o.id), 'önceki mumda aktif olmayan çizgiden olay'); });
    const h = z.hesap();
    h.aktif.concat(h.kirik).forEach((x) => {
      const o = gor.get(x.id);
      if (!o) { gor.set(x.id, { a: x.a.i, b: x.b.i, m: x.m, dogum: x.dogum, kir: x.kir }); return; }
      bak++; assert.equal(x.a.i, o.a); assert.equal(x.b.i, o.b); assert.equal(x.m, o.m); assert.equal(x.dogum, o.dogum, 'doğum ' + x.id);
      if (o.kir >= 0) assert.equal(x.kir, o.kir, 'kırılım mumu değişti ' + x.id); o.kir = x.kir;
    });
    onceki = new Set(h.aktif.map((x) => x.id));
  });
  assert.ok(bak > 1000);
});

test('trend çizgileri: seçim her yönde en çok "adet" aktif çizgi ve son "gecmis" mumda kırılanlardan en yenisi', () => {
  const m = seri(2000, 7), z = new TcCizgi({}); m.forEach((b) => z.ekle(b));
  const h = z.hesap(), s = tcSecim(h, 2, 80, z.N);
  for (const tur of [1, -1]) { assert.ok(s.aktif.filter((x) => x.tur === tur).length <= 2); assert.ok(s.kirik.filter((x) => x.tur === tur).length <= 1); }
  s.kirik.forEach((x) => assert.ok(x.kir >= z.N - 80));
  s.aktif.forEach((x) => assert.ok(Number.isFinite(tcFiyat(x, z.N + 20))));
});

test('trend alarmı: fitil taşması çalmaz, ilk kapanış kırılımı bir kez çalar ve alarm kalkar; dokunuş alarmı ayrı', () => {
  const ui = L.durum().ui, sn = 3600, t0 = 1750000000 - (1750000000 % sn);
  const mum = (k, h, l, c) => ({ t: t0 + k * sn, o: c, h, l, c });
  ui.tcAlarm = [{ id: 'tdeneme', zid: '1:x:y', pz: 'DENEME:BTC', ad: 'BTC', sn, tur: 1, t1: t0, p1: 100, eg: 0, tolP: 0.1, kir: true, dok: true, acik: true, sonT: t0 }];
  const a = ui.tcAlarm[0], once = L.anlatim().length;
  L.tcAlarmBak(a, [mum(1, 99.8, 99, 99.5), mum(2, 100.3, 99.4, 99.9), mum(3, 100.2, 99.9, 100.05)]); // fitil taştı, kapanışlar pay içinde
  assert.equal(a.acik, true, 'kapanış kırmadan çaldı');
  assert.equal(L.anlatim().slice(once).filter((x) => /değdi/.test(x.metin)).length, 1, 'dokunuş alarmı 4 mum ara ile bir kez');
  L.tcAlarmBak(a, [mum(3, 100.2, 99.9, 100.05), mum(4, 100.6, 100, 100.4), mum(5, 101, 100.3, 100.9)]);
  assert.equal(a.acik, false, 'kapanış kırılımında çalmadı'); assert.equal(ui.tcAlarm.length, 0, 'çalan alarm listeden kalkmadı');
  const kir = L.anlatim().slice(once).filter((x) => /kırıldı/.test(x.metin)); assert.equal(kir.length, 1, 'kırılım bir kez çalmalı'); assert.match(kir[0].metin, /100\.4/);
  L.tcAlarmBak(a, [mum(6, 102, 101, 101.5)]); assert.equal(L.anlatim().slice(once).filter((x) => /kırıldı/.test(x.metin)).length, 1, 'ikinci kez çaldı');
  ui.tcAlarm = [{ id: 'tegim', zid: '1:a:b', pz: 'DENEME:BTC', ad: 'BTC', sn, tur: 1, t1: t0, p1: 100, eg: -1, tolP: 0.1, kir: true, dok: false, acik: true, sonT: t0 }];
  L.tcAlarmBak(ui.tcAlarm[0], [mum(1, 99.05, 98, 98.95), mum(2, 98.3, 97.5, 98.2)]); // eğimli çizgi zamana göre: 2. mumda çizgi 98
  assert.equal(ui.tcAlarm.length, 0, 'eğimli çizgide kapanış kırılımı');
});
