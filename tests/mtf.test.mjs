import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle();

// tohumlu rastgele yürüyüş (rejimli eğilim) → 5m mumlar ve üst zaman dilimleri
function veri(gun = 150, tohum = 7) {
  let s = tohum; const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const b5 = []; let p = 60000, egilim = 0;
  for (let i = 0; i < gun * 288; i++) {
    if (i % 2000 === 0) egilim = (r() - 0.5) * 0.0006;
    const o = p, c = o * (1 + egilim + (r() - 0.5) * 0.004);
    b5.push({ t: 1700000000 - (1700000000 % 86400) + i * 300, o, h: Math.max(o, c) * (1 + r() * 0.0015), l: Math.min(o, c) * (1 - r() * 0.0015), c });
    p = c;
  }
  const topla = (dk) => { const n = dk / 5, out = []; for (let i = 0; i + n <= b5.length; i += n) { const g = b5.slice(i, i + n); out.push({ t: g[0].t, o: g[0].o, h: Math.max(...g.map((x) => x.h)), l: Math.min(...g.map((x) => x.l)), c: g[n - 1].c }); } return out; };
  return { b5, b15: topla(15), b30: topla(30), poi: [{ bars: topla(60), sec: 3600, ad: '1H' }, { bars: topla(240), sec: 14400, ad: '4H' }] };
}
const T = veri();

test('MTF çekirdeği: varsayılan = 0.618 giriş + 2R; filtre false dönerse hiç kurulum yok', () => {
  const a = L.mtfKurulum(T, { choch: 'son' }), b = L.mtfKurulum(T, { choch: 'son', giris: '0.618', hedef: '2R' });
  assert.ok(a.kurulumlar.length > 0, 'sentetik veride kurulum oluştu');
  assert.deepEqual(a.islemler.map((x) => x.R), b.islemler.map((x) => x.R));
  const c = L.mtfKurulum(T, { choch: 'son', filtre: () => false });
  assert.equal(c.kurulumlar.length, 0);
  let bilgi = null; L.mtfKurulum(T, { choch: 'son', filtre: (x) => { bilgi = bilgi || x; return true; } });
  for (const k of ['yon', 'i', 't', 'giris', 'stop', 'poi', 'trendler', 'eq']) assert.ok(k in bilgi, 'filtre bilgisi: ' + k);
  assert.ok(bilgi.poi.dokunus >= 1, 'POI dokunuş sayısı');
});

test('MTF yönetimleri: R hesabı giriş riskine göre ve maliyet düşülmüş', () => {
  const tum = {};
  for (const hedef of ['2R', '3R', 'kismi', 'izleyen']) tum[hedef] = L.mtfKurulum(T, { choch: 'son', hedef }).islemler;
  const aralik = (x, a, b, m) => assert.ok(x.R > a && x.R < b, `${m}: R ${x.R}`);
  for (const x of tum['2R']) { if (x.tur === 'hedef') aralik(x, 1.5, 2, '2R hedef'); if (x.tur === 'stop') assert.ok(x.R < -1, '2R stop'); }
  for (const x of tum['3R']) if (x.tur === 'hedef') aralik(x, 2.4, 3, '3R hedef');
  for (const x of tum.kismi) {
    if (x.tur === 'kismi+hedef') aralik(x, 1.3, 1.75, 'yarı 1R + yarı 2,5R');
    if (x.tur === 'kismi+basabas') assert.ok(x.R < 0.5, 'yarı 1R + yarı başa-baş (maliyet ve boşluk düşülür)');
    if (x.tur === 'stop') assert.ok(x.R < -1, 'kısmi öncesi stop');
  }
  for (const x of tum.izleyen) { if (x.tur === 'hedef') aralik(x, 2.4, 3, 'izleyen hedef'); assert.ok(x.R > -1.6, 'izleyen en fazla 1R (+ maliyet/boşluk) kaybeder'); }
  assert.ok(tum['2R'].length > 0 && tum.kismi.length > 0, 'işlem oluştu');
});

test('risk hesabı: boyut = hesap × risk% ÷ stop mesafesi; ücret R cinsinden; dar stop uyarısı', () => {
  const R = L.risk;
  // BTC (OKX ctVal 0,01): 1000 USDT, %1 risk, 100000 giriş, 99600 stop (40 bp, 400 $) → 10 $ risk → 0,025 BTC = 2,5 kontrat
  assert.equal(R.boyut(100000, 99600, 1000, 1), 'boyut 0.025 BTC (2.5 kontrat) · risk $10.00');
  assert.equal(R.boyut(100000, 99600, 0, 1), '', 'hesap girilmemişse boyut yazılmaz');
  assert.ok(Math.abs(R.riskBp(100000, 99600) - 40) < 1e-9);
  assert.ok(Math.abs(R.maliyetR(100000, 99600) - 0.2) < 1e-9, '8 bp ücret / 40 bp stop = 0,2R');
  assert.match(R.ozet(100000, 99800), /⚠ dar stop/, '20 bp stopta ücret 0,4R → uyarı');
  assert.doesNotMatch(R.ozet(100000, 98000), /⚠/, '200 bp stopta ücret 0,04R → uyarı yok');
  assert.match(R.KARNE.mtf, /KANIT YOK/);
});
