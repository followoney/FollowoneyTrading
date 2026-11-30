// v37: Yapı Merdiveni — eşiksiz, fitil tabanlı, ölçeksiz piyasa yapısı (Followoney indikatörünün motoru).
// Özellik sınavları: sıra, uç = gerçek en uç fitil, geçmiş değişmez, artan dönüşümde aynı yapı; TEEKAY şemasıyla BOS/CHoCH sırası.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let L0 = null;
const L = () => { if (!L0) { globalThis.window = globalThis; globalThis.localStorage = depoKur(); globalThis.fetch = async () => { throw new Error('ağ yok'); }; L0 = motoruYukle(); } return L0; };
// tohumlu rastgele yürüyüş: oynaklığı rejim rejim değişen OHLC (dalga boyları bilerek farklı)
function seri(n, tohum) {
  let s = tohum >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const l = []; let p = 100, v = 0.004;
  for (let i = 0; i < n; i++) {
    if (r() < 0.01) v = 0.001 + r() * 0.012;
    const o = p, c = o * Math.exp((r() - 0.5) * 2 * v + (r() < 0.5 ? 0.0004 : -0.0004)), h = Math.max(o, c) * (1 + r() * v), lo = Math.min(o, c) * (1 - r() * v);
    l.push({ t: 1e9 + i * 60, o, h, l: lo, c }); p = c;
  }
  return l;
}
const calis = (l, o) => { const M = L().Merdiven, m = new M(Object.assign({ choch: 'son' }, o)); l.forEach((b) => m.ekle(b)); return m; };
// bellek için en eski uçlar silinir (600 üstü): karşılaştırma tam çalışmanın sakladığı en eski uçtan başlar
const imza = (m, kes, ref) => m.b.map((B, n) => { const R = (ref || m).b[n], u0 = R.uclar.length ? R.uclar[0].no : 0, k0 = R.kirilimlar.length ? R.kirilimlar[0].no : 0; return B.uclar.filter((u) => u.no >= u0 && u.onay < kes).map((u) => `${u.tur}:${u.i}:${u.onay}:${u.ad}`).join(',') + '|' + B.kirilimlar.filter((k) => k.no >= k0 && k.i < kes).map((k) => `${k.yon}${k.choch ? 'C' : 'B'}${k.i}:${k.sevI}`).join(','); });

test('merdiven: tepe-dip sırası bozulmaz; her uç iki komşu ters uç arasındaki en uç fitildir (fitil kipinde kesin)', () => {
  let say = 0;
  for (const tohum of [1, 2, 3, 4, 5]) {
    const l = seri(3000, tohum), m = calis(l);
    m.b.forEach((B) => {
      const u = B.uclar;
      const dO = (b) => (b.c > b.o ? true : b.c < b.o ? false : b.o - b.l <= b.h - b.o), poz = (x) => x.i * 2 + ((x.tur < 0) === dO(l[x.i]) ? 0 : 1);
      for (let k = 1; k < u.length; k++) { assert.notEqual(u[k].tur, u[k - 1].tur, `sıra: basamak ${B.n}`); assert.ok(poz(u[k]) > poz(u[k - 1]), `mum içi zaman sırası: basamak ${B.n}, ${u[k - 1].i} → ${u[k].i}`); }
      for (let k = 1; k < u.length - 1; k++) {
        const a = u[k - 1], s = u[k], c = u[k + 1]; say++;
        for (let j = a.i; j < c.i; j++) { if (j === a.i && (s.tur > 0 ? !dO(l[j]) : dO(l[j]))) continue; assert.ok(s.tur > 0 ? l[j].h <= s.p : l[j].l >= s.p, `basamak ${B.n} uç ${s.i}: ${j}. mum aşıyor`); }
        assert.equal(s.p, s.tur > 0 ? l[s.i].h : l[s.i].l, 'uç fiyatı fitildir');
      }
    });
  }
  assert.ok(say > 3000, 'yeterli uç sınandı: ' + say);
});

test('merdiven: geçmiş değişmez (önek) ve ölçek / kaydırma yapıyı değiştirmez (ATR, yüzde, eşik yok)', () => {
  const l = seri(2500, 11), m = calis(l), tam = imza(m, Infinity);
  for (const k of [400, 901, 1500, 2222]) assert.deepEqual(imza(calis(l.slice(0, k)), k, m), imza(m, k), 'önek ' + k);
  const olc = (f) => l.map((b) => ({ t: b.t, o: f(b.o), h: f(b.h), l: f(b.l), c: f(b.c) }));
  assert.deepEqual(imza(calis(olc((x) => x * 8)), Infinity), tam, '× 8');
  assert.deepEqual(imza(calis(olc((x) => x / 1024)), Infinity), tam, '÷ 1024');
  assert.deepEqual(imza(calis(olc((x) => x + 4096)), Infinity), tam, '+ 4096');
  const oz = m.ozet();
  assert.ok(oz[1].bacak < oz[2].bacak && oz[2].bacak < oz[3].bacak, 'basamaklar büyüdükçe bacak uzar: ' + oz.map((z) => z.bacak).join(' '));
});

// TEEKAY şeması: HH/HL yükseliş, iki BOS, HL kırılınca CHoCH ↓, iki BOS ↓, son LH aşılınca CHoCH ↑, BOS ↑
function sema() {
  const nokta = [100, 110, 104, 116, 108, 122, 101, 112, 95, 106, 90, 108, 98, 115, 109], l = [];
  let p = nokta[0], t = 1e9;
  for (let q = 1; q < nokta.length; q++) { const hedef = nokta[q], d = Math.sign(hedef - p); while (p !== hedef) { const o = p; p += d; l.push({ t: (t += 60), o, h: Math.max(o, p), l: Math.min(o, p), c: p }); } }
  return l;
}
test('merdiven: TEEKAY şemasında BOS / CHoCH sırası ve HH-HL-LH-LL adları; fiyatı geçen ilk mumda', () => {
  const l = sema(), m = calis(l), B = m.b[0];
  assert.deepEqual(B.uclar.map((u) => u.ad + u.p), ['H110', 'L104', 'HH116', 'HL108', 'HH122', 'LL101', 'LH112', 'LL95', 'LH106', 'LL90', 'HH108', 'HL98', 'HH115']);
  const k = B.kirilimlar.map((x) => (x.choch ? 'CHoCH' : 'BOS') + (x.yon > 0 ? '↑' : '↓') + x.sev);
  assert.deepEqual(k, ['BOS↑110', 'BOS↑116', 'CHoCH↓108', 'BOS↓101', 'BOS↓95', 'CHoCH↑106', 'BOS↑108']);
  B.kirilimlar.forEach((x) => {
    const gec = (j) => (x.yon > 0 ? l[j].h > x.sev : l[j].l < x.sev);
    assert.ok(gec(x.i), 'kırılım mumu seviyeyi geçer');
    for (let j = B.uclar.find((u) => u.i === x.sevI).onay; j < x.i; j++) assert.ok(!gec(j), 'daha önce geçen mum yok: ' + j);
  });
  // korunan seviyeler: CHoCH ↓ sonrası korunan tepe = 122 (tepeyi yapan), CHoCH ↑ sonrası korunan dip = 90
  const iz = []; const M = L().Merdiven, m2 = new M({ choch: 'son' }); l.forEach((b) => { m2.ekle(b); const kr = m2.b[0].korunan; if (kr && (!iz.length || iz[iz.length - 1] !== kr.p)) iz.push(kr.p); });
  assert.ok(iz.includes(122) && iz.includes(90), 'korunan seviyeler: ' + iz.join(' '));
  // bir üst basamak: CHoCH'ların biten bacakları = 122 tepesi ve 90 dibi
  assert.deepEqual(m.b[1].uclar.map((u) => u.tur + ':' + u.p), ['-1:100', '1:122', '-1:90']);
});

test('merdiven: kapanış kipinde yalnız fitille geçilen seviye kırılım sayılmaz; fitil kipinde sayılır ve "kapanış geçmedi" yazılır', () => {
  const l = sema(), i = l.findIndex((b) => b.h === 116); // 116 tepesinden önceki yükselişte 110'u geçen mum
  const j = l.findIndex((b, q) => q > 3 && b.h > 110);
  const igne = l.map((b) => ({ ...b })); igne[j] = { ...igne[j], c: 109.5, o: 109.2, h: 110.5, l: 109 }; // fitil 110'u geçiyor, kapanış altında
  const f = calis(igne), k = calis(igne, { kirilim: 'kapanis' });
  const ilkF = f.b[0].kirilimlar[0], ilkK = k.b[0].kirilimlar[0];
  assert.equal(ilkF.i, j, 'fitil kipi: ilk geçişte'); assert.equal(ilkF.kapanis, false, 'kapanış geçmedi işareti');
  assert.ok(ilkK.i > j && ilkK.kapanis, 'kapanış kipi: kapanışın geçtiği mumu bekler');
  assert.ok(i > 0);
});

test('Followoney merdiven kipi: ana ve iç yapı basamaklardan; kırılım ve seviyeler motorla aynı; ATR kipi eskisi gibi', () => {
  const l = seri(3000, 21), F = L().Followoney, f = new F({ motor: 'merdiven', anaB: 2, icB: 1 });
  l.forEach((b) => f.ekle(b));
  const m = calis(l);
  assert.deepEqual(f.ana.kirilimlar.map((k) => k.i + (k.choch ? 'C' : 'B')), m.b[2].kirilimlar.map((k) => k.i + (k.choch ? 'C' : 'B')));
  assert.deepEqual(f.ic.uclar.map((u) => u.i), m.b[1].uclar.map((u) => u.i));
  assert.ok(f.ana.uclar.every((u) => u.f === u.p && u.fi === u.i), 'uç fitil alanları');
  const sv = f.seviyeler(); assert.equal(sv.yapi, m.b[2].trend);
  assert.ok(f.olaylar.some((o) => o.tip === 'bos' || o.tip === 'choch'), 'olaylar üretildi');
  const eski = new F({ ana: 5, ic: 2 }); l.forEach((b) => eski.ekle(b));
  assert.ok(!eski.m && eski.ana.kat === 5, 'Al-Sat ve İz için ATR kipi korunur');
});

test('SMC kipi (kapanış): kırılımda kapanış seviyenin ötesinde; fitil geçip dönen süpürmedir; uçları aşan her fitil kayıtlı süpürme ya da kırılımla açıklanır', () => {
  const dO = (b) => (b.c > b.o ? true : b.c < b.o ? false : b.o - b.l <= b.h - b.o);
  let sup = 0, acik = 0;
  for (const tohum of [31, 32, 33]) {
    const l = seri(3000, tohum), M = L().Merdiven, m = new M({ kirilim: 'kapanis', choch: 'son' }), U = m.b.map(() => []), K = m.b.map(() => []), S = m.b.map(() => []);
    l.forEach((b) => { const o = m.ekle(b); o.uclar.forEach((u) => U[u.n] && U[u.n].push(u)); o.kirilimlar.forEach((k) => K[k.n].push(k)); o.supurmeler.forEach((s) => S[s.n].push(s)); });
    K.flat().forEach((k) => assert.ok(k.yon > 0 ? l[k.i].c > k.sev : l[k.i].c < k.sev, 'kırılımda kapanış geçer'));
    S.flat().forEach((s) => { sup++; assert.ok(s.yon > 0 ? l[s.i].h > s.sev && l[s.i].c <= s.sev : l[s.i].l < s.sev && l[s.i].c >= s.sev, 'süpürme: fitil geçer, kapanış geçmez'); });
    for (let n = 1; n < U.length; n++) {
      const u = U[n], once = (L2, a, j) => L2.some((x) => x.i > a && x.i <= j);
      for (let k = 1; k < u.length - 1; k++) {
        const a = u[k - 1], s = u[k], c = u[k + 1];
        for (let j = a.i; j < c.i; j++) {
          if (j === a.i && (s.tur > 0 ? !dO(l[j]) : dO(l[j]))) continue;
          if (s.tur > 0 ? l[j].h > s.p : l[j].l < s.p) { if (!once(S[n - 1], s.i, j) && !once(K[n - 1], s.i, j)) acik++; }
        }
      }
    }
  }
  assert.equal(acik, 0, 'açıklanamayan aşım yok'); assert.ok(sup > 50, 'süpürmeler bulundu: ' + sup);
});
