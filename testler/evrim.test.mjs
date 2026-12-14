// Evrim katmanı (aggr/hucre/evrim.js): genom sınırları, geleceğe bakış yok, popülasyon sınırları, ölçünün doğruluğu.
// Çalıştır: node --test testler/evrim.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const yukle = (dosya, ad) => new Function(readFileSync(new URL('../aggr/hucre/' + dosya, import.meta.url), 'utf8') + ';return ' + ad + ';')();
const HUCRE = yukle('hucre.js', 'HUCRE'), EVRIM = yukle('evrim.js', 'EVRIM');
const D = 50;

/** sentetik dünya: rejim değişen piyasa. Fırtınada işlemler büyük ve fiyat oynak; sakinde tersi. Yön her zaman rastgele. */
function* dunya(n, tohum) {
  const r = EVRIM.Rastgele(tohum); let mid = 60000, t = 0, firtina = false;
  for (let i = 0; i < n; i++) {
    if (i % 240 === 0) firtina = r() < 0.5; // 60 sn'lik rejimler
    t += 250; const s = firtina ? 6e-4 : 0.6e-4; mid *= Math.exp(s * r.normal());
    const z = () => new Array(D).fill(0), c = { t, mid, D, H: { b: z(), a: z() }, olay: {}, islem: [] };
    for (const k of ['ekle', 'iptal', 'dolum', 'hayalet', 'yenile']) c.olay[k] = { b: z(), a: z() };
    for (let k = 0; k < D; k++) { c.H.b[k] = 10 * (0.8 + 0.4 * r()); c.H.a[k] = 10 * (0.8 + 0.4 * r()); if (k < 10) { c.olay.ekle.b[k] = r(); c.olay.ekle.a[k] = r(); c.olay.iptal.b[k] = r(); c.olay.iptal.a[k] = r(); } }
    const q = firtina ? 4 : 1.2; c.islem.push([t, 'x', mid, q * (0.5 + r()), 0], [t, 'y', mid, -q * (0.5 + r()), 0]);
    yield c;
  }
}

test('mutasyon genleri sınırda tutar; alıcı alan geçerli; görev bilinen görevlerden', () => {
  const P = EVRIM.Populasyon(HUCRE, { N: 4, tohum: 3 });
  let g = EVRIM.rastgeleGenom(P, HUCRE);
  const kodlar = new Set(EVRIM.GOREVLER.map((x) => x.kod));
  for (let i = 0; i < 3000; i++) {
    g = EVRIM.mutasyon(P, g);
    assert.ok(g.H >= 5 && g.H <= 200 && g.hill >= 1 && g.hill <= 3 && g.eta >= 0.005 && g.eta <= 0.08 && g.tauM >= 0.5 && g.tauM <= 8);
    assert.ok(g.b0 >= 0 && g.b1 <= 40 && g.b1 > g.b0);
    assert.ok(g.kitap || g.akis);
    assert.ok(kodlar.has(g.gorev));
  }
});

test('geleceğe bakış yok: pencere tahminden ≥ 20 BTC sonra başlar, H BTC sonra biter; zaman sırası korunur', () => {
  const P = EVRIM.Populasyon(HUCRE, { N: 12, tohum: 5, iz: true, kip: 'secilimsiz' });
  for (const c of dunya(2500, 9)) EVRIM.cerceve(P, c);
  assert.ok(P.iz.length > 500, 'puanlanan tahmin sayısı ' + P.iz.length);
  for (const b of P.iz) {
    assert.ok(b.vBas >= b.olusV + 20 - 1e-9, 'pencere öteleme sonrası başlar');
    assert.ok(b.vSon >= b.v1 - 1e-9 && b.v1 >= b.v0 + b.H - 1e-9, 'pencere hacim sonuna ulaşmadan kapanmaz');
    assert.ok(b.t0 >= b.olusT && b.t1 >= b.t0, 'zaman sırası');
  }
});

test('seçilimsiz kipte doğum/ölüm yok; evrim kipinde popülasyon [enAz, N] içinde kalır', () => {
  const S = EVRIM.Populasyon(HUCRE, { N: 16, tohum: 2, kip: 'secilimsiz' });
  const E = EVRIM.Populasyon(HUCRE, { N: 16, enAz: 4, tohum: 2, kip: 'evrim', maliyet: 0.05, baslangic: 0.3, dogum: 0.6, enAzPuan: 5 });
  E.org.noron.forEach((n) => { n.ev.gorev = 'oyn'; n.g.H = 10; }); // kısa ufuk: ödül hızlı akar, sınama süresinde doğum ve ölüm görülür
  let enKucuk = Infinity, enBuyuk = 0;
  for (const c of dunya(4000, 4)) { EVRIM.cerceve(S, c); EVRIM.cerceve(E, c); enKucuk = Math.min(enKucuk, E.org.noron.length); enBuyuk = Math.max(enBuyuk, E.org.noron.length); }
  assert.equal(S.org.noron.length, 16); assert.equal(S.sayac.dogum + S.sayac.olum, 0);
  assert.ok(enKucuk >= 4 && enBuyuk <= 16, `popülasyon ${enKucuk}–${enBuyuk}`);
  assert.ok(E.sayac.dogum > 0 && E.sayac.olum + E.sayac.bicilen > 0, 'seçilim gerçekten çalıştı');
  for (const n of E.org.noron) if (n.ev.ebeveyn) assert.ok(n.ev.nesil >= 1);
});

test('ölçü doğru: öğrenilebilir görevde (oynaklık) bilgi kazancı > 0, rastgele yönde ≈ 0', () => {
  const P = EVRIM.Populasyon(HUCRE, { N: 12, tohum: 11, kip: 'secilimsiz' });
  P.org.noron.forEach((n, i) => { n.ev.gorev = i % 2 ? 'oyn' : 'yon'; n.g.H = 20; });
  for (const c of dunya(9000, 21)) EVRIM.cerceve(P, c);
  const son = P.kayitlar.slice(Math.floor(P.kayitlar.length / 2)), ort = (g) => { const x = son.filter((k) => k[1] === g); return x.reduce((s, k) => s + k[2], 0) / x.length; };
  assert.ok(ort('oyn') > 0.02, 'oynaklık bilgi kazancı ' + ort('oyn'));
  assert.ok(Math.abs(ort('yon')) < 0.02, 'yön bilgi kazancı ' + ort('yon'));
});

test('karışık kipte seçilim ödülü gerçek etiketten kopuk; evrim kipinde aynı', () => {
  const E = EVRIM.Populasyon(HUCRE, { N: 12, tohum: 8, kip: 'evrim' }), K = EVRIM.Populasyon(HUCRE, { N: 12, tohum: 8, kip: 'karisik' });
  for (const c of dunya(2500, 6)) { EVRIM.cerceve(E, c); EVRIM.cerceve(K, c); }
  const top = (s) => Object.values(s).reduce((a, x) => a + x.bit, 0);
  assert.ok(Math.abs(top(E.secim) - top(E.gercek)) < 1e-9);
  assert.ok(Math.abs(top(K.secim) - top(K.gercek)) > 1e-6, 'karışık seçilim farklı ödül görür');
});

test('takas kipi adil şans kontrolü: seçilim ödülü gerçek ödüllerle aynı dağılımda ama hücrenin kendi becerisinden kopuk', () => {
  const kor = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return sab / Math.sqrt(saa * sbb); };
  const T = EVRIM.Populasyon(HUCRE, { N: 16, tohum: 13, kip: 'takas', iz: true }), E = EVRIM.Populasyon(HUCRE, { N: 16, tohum: 13, kip: 'evrim', iz: true });
  for (const P of [T, E]) P.org.noron.forEach((n, i) => { n.ev.gorev = i % 2 ? 'oyn' : 'cek'; n.g.H = 20; });
  for (const c of dunya(5000, 31)) { EVRIM.cerceve(T, c); EVRIM.cerceve(E, c); }
  const g = T.iz.map((b) => b.bitGercek), s = T.iz.map((b) => b.bitSecim), ort = (x) => x.reduce((a, v) => a + v, 0) / x.length;
  assert.ok(T.iz.length > 1000, 'puanlı tahmin ' + T.iz.length);
  // bireysel bileşen (o anki havuz ortalamasından sapma): takasta kendi ödülüyle ilişkisiz olmalı; ortak piyasa bileşeni korunur
  const gi = T.iz.map((b) => b.bitGercek - b.havuzOrt), si = T.iz.map((b) => b.bitSecim - b.havuzOrt);
  assert.ok(Math.abs(kor(gi, si)) < 0.1, 'takasta bireysel bileşenler arası ilişki ' + kor(gi, si));
  assert.ok(Math.abs(ort(g) - ort(s)) < 0.05 + 0.2 * Math.abs(ort(g)), `ortalamalar yakın: gerçek ${ort(g)} seçilim ${ort(s)}`);
  assert.ok(kor(E.iz.map((b) => b.bitGercek), E.iz.map((b) => b.bitSecim)) > 0.999, 'evrimde seçilim ödülü = kendi gerçek ödülü');
});

test('Bayesçi okuma (Kalman lojistik + MacKay): öğrenilebilir görevde kalibrasyon hatası küçük kalır', () => {
  const ece = (iz) => { const k = Array.from({ length: 10 }, () => ({ n: 0, p: 0, y: 0 })); for (const b of iz) { const x = k[Math.min(9, Math.floor(b.p * 10))]; x.n++; x.p += b.p; x.y += b.y; } let s = 0, n = 0; for (const x of k) if (x.n) { s += Math.abs(x.p - x.y); n += x.n; } return s / n; };
  const P = EVRIM.Populasyon(HUCRE, { N: 8, tohum: 19, kip: 'secilimsiz', iz: true });
  P.org.noron.forEach((n) => { n.ev.gorev = 'oyn'; n.g.H = 20; });
  for (const c of dunya(9000, 41)) EVRIM.cerceve(P, c);
  const yari = Math.floor(P.iz.length / 2), ilk = ece(P.iz.slice(0, yari)), son = ece(P.iz.slice(yari));
  const eceHam = (iz) => ece(iz.map((b) => ({ p: b.pHam, y: b.y })));
  const hamSon = eceHam(P.iz.slice(yari));
  const bayesSon = ece(P.iz.slice(yari).map((b) => ({ p: b.pBayes, y: b.y })));
  assert.ok(son < 0.1 && son < hamSon, 'son yarı ECE Bayesçi ' + son.toFixed(3) + ' · doğrusal (eski okuma) ' + hamSon.toFixed(3) + ' (ilk yarı ' + ilk.toFixed(3) + ')');
  assert.ok(P.org.noron.every((n) => n.ev.kf && n.ev.kf.w.some((w) => Math.abs(w) > 0.01)), 'okuma ağırlıkları öğrendi');
});

test('likidite hedefi + dolar ekonomisi: etiket ilk dokunuşla tutarlı, servet sonlu, popülasyon sınırda, kriptobiyoz çalışır', () => {
  const P = EVRIM.Populasyon(HUCRE, { N: 16, tohum: 23, kip: 'evrim', iz: true, ...EVRIM.EKONOMI_DOLAR, yasamDolar: 20 });
  for (const c of dunya(6000, 51)) EVRIM.cerceve(P, c);
  const h = P.iz.filter((b) => b.hA !== undefined);
  assert.ok(h.length > 100, 'puanlanan hedef tahmini ' + h.length);
  for (const b of h) { assert.ok(b.y === (b.lm1 >= b.hA ? 1 : 0), 'etiket ilk dokunuşla tutarlı'); assert.ok(b.vSon >= b.v0 - 1e-9, 'öteleme sonrası dokunuş'); assert.ok(b.LA > 0 && b.LB > 0 && b.kA >= 5 && b.kB >= 5); }
  assert.ok(P.org.noron.every((n) => Number.isFinite(n.ev.enerji)), 'servet sonlu');
  assert.ok(P.org.noron.length >= 4 && P.org.noron.length <= 16);
  assert.ok((P.sayac.uyku || 0) > 0, 'yüksek yaşam bedelinde hücreler kriptobiyoza girer: ' + JSON.stringify(P.sayac));
});
