// v40: Örüntü makinesi — her model ayrı adım dizisi; emir defteri (limit dolumu, stop, hedef, süre, masraf); karne.
// Sınavlar: emir kuralları elle kurulmuş mumlarla; geleceğe bakmama (kısa koşu = uzun koşunun başı); modeller birbirinden
// bağımsız; Wyckoff ve SMC kurulumlarının her biri kendi kurallarını sağlıyor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
let L0 = null;
const L = () => { if (!L0) { globalThis.window = globalThis; globalThis.localStorage = depoKur(); globalThis.fetch = async () => { throw new Error('ağ yok'); }; L0 = motoruYukle(); } return L0; };
// üst dilim yönü verilmezse 500 mumda bir değişen yapay yön kullanılır (SMC modeli de çalışsın)
// tohumlu rastgele yürüyüş + hacim (büyük mumda hacim büyür, arada doruk hacim)
function seri(n, tohum, olcek = 1) {
  let s = tohum >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const l = []; let p = 100, v = 0.004 * olcek, egim = 0;
  for (let i = 0; i < n; i++) {
    if (r() < 0.01) v = (0.002 + r() * 0.01) * olcek;
    if (r() < 0.005) egim = (r() - 0.5) * 0.002;
    const sok = r() < 0.01 ? (r() < 0.5 ? -1 : 1) * v * 4 : 0;
    const o = p, c = o * Math.exp((r() - 0.5) * 2 * v + egim + sok), h = Math.max(o, c) * (1 + r() * v), lo = Math.min(o, c) * (1 - r() * v);
    const hv = 1000 * (1 + Math.abs(Math.log(c / o)) / v * 2) * (0.5 + r()) * (sok ? 4 : 1);
    // agresif alıcı payı: mum yönüne eğilimli + sözde gürültü (r() çağırmaz: öbür testlerin serileri değişmesin)
    l.push({ t: 1e9 + i * 300, o, h, l: lo, c, v: hv, a: hv * Math.min(0.98, Math.max(0.02, 0.5 + 0.2 * Math.tanh(Math.log(c / o) / v) + 0.25 * Math.sin(i * 12.9898 + tohum))) }); p = c;
  }
  return l;
}
const kos = (l, o, ust) => { const M = new (L().OruntuMakinesi)(o); l.forEach((b, i) => M.ekle(b, { ust: (ust || ((j) => (Math.floor(j / 500) % 2 ? 1 : -1)))(i) })); return M; };
// tek kurulum veren deneme modeli: 0. mumda alış limiti 100, stop 98, hedef 104 (RR 2)
const tek = (k) => [{ kod: 'deneme', ad: 'deneme', adimlar: ['a'], secenek: {}, bar: (D, ctx) => { if (ctx.i === 0) ctx.kur({ d: 1, n: 1 }, Object.assign({ yon: 1, giris: 100, stop: 98, hedef: 104, omur: 3, sure: 5 }, k)); } }];
const m = (o, h, l, c) => ({ t: 0, o, h, l, c, v: 1 });

test('örüntü: emir defteri — dolum, hedef, stop, süre ve masraf kuralları', () => {
  const sonuc = (mumlar) => { const M = kos(mumlar.map((b, i) => Object.assign(b, { t: i })), { modeller: tek() }); return M.sonuclar; };
  // dolar (99,9) sonra hedef: +2R, masraf (0,02 + 0,02)% × giriş / risk = 0,02R
  let s = sonuc([m(101, 101, 100.5, 101), m(101, 101.2, 100.5, 101), m(101, 101, 99.9, 100.5), m(100.5, 104.5, 100.4, 104)]);
  assert.equal(s.length, 1); assert.equal(s[0].R, 2); assert.ok(Math.abs(s[0].net - 1.98) < 1e-9, 'net ' + s[0].net);
  // dolum mumunda stopa da değer: zarar (temkinli), masraf (0,02 + 0,07)% → −1,045R
  s = sonuc([m(101, 101, 100.5, 101), m(101, 101, 97.5, 99)]);
  assert.equal(s[0].R, -1); assert.ok(Math.abs(s[0].net + 1.045) < 1e-9);
  // dolmadan hedefe gitti: işlem yok
  const DUS = m(100, 100, 97, 97); // iptal edilmiş emir yanlışlıkla dolsaydı bu mum onu stop ederdi
  assert.equal(sonuc([m(101, 101, 100.5, 101), m(101, 104.2, 100.5, 104), m(104, 104, 99, 100), DUS]).length, 0);
  // aynı mumda giriş + hedef (stopsuz): sıra belirsiz → işlem sayılmaz
  assert.equal(sonuc([m(101, 101, 100.5, 101), m(101, 104.2, 99.9, 103), DUS]).length, 0);
  // ömür (3 mum) içinde dolmadı: iptal
  assert.equal(sonuc([m(101, 101, 100.5, 101), m(101, 102, 100.5, 101), m(101, 102, 100.5, 101), m(101, 102, 100.5, 101), m(101, 101, 99, 100), DUS]).length, 0);
  // doldu, ne stop ne hedef: 5 mum sonra kapanıştan çıkış (piyasa masrafı)
  s = sonuc([m(101, 101, 100.5, 101), m(101, 101, 99.9, 100.5), m(100.5, 101, 100, 101), m(101, 101.5, 100.5, 101), m(101, 101.5, 100.5, 101), m(101, 101.5, 100.5, 101.4), m(101, 102, 100.5, 101)]);
  assert.equal(s.length, 1); assert.equal(s[0].R, 0.5); assert.ok(Math.abs(s[0].net - (0.5 - 0.0009 * 50)) < 1e-9);
  // piyasadan giriş (giriş yok = kurulum mumunun kapanışı 101): hedef 104'e +1R, masraf (0,07 + 0,02)% × 101 / 3
  s = kos([m(101, 101, 100.5, 101), m(101, 104.2, 100.8, 104)].map((b, i) => Object.assign(b, { t: i })), { modeller: tek({ giris: null }) }).sonuclar;
  assert.equal(s.length, 1); assert.equal(s[0].giris, 101); assert.equal(s[0].R, 1); assert.ok(Math.abs(s[0].net - (1 - 0.0009 * 101 / 3)) < 1e-9);
  // dolumdan sonraki ilk mumda hedef
  s = sonuc([m(101, 101, 100.5, 101), m(100.5, 100.8, 99.9, 100.5), m(100.5, 104.1, 100.2, 104)]);
  assert.equal(s[0].R, 2);
});

test('örüntü: geleceğe bakmaz — kısa koşunun kurulum ve sonuçları uzun koşunun başıyla birebir aynı', () => {
  for (const tohum of [3, 7]) {
    const l = seri(6000, tohum), uzun = kos(l), kes = 3500, kisa = kos(l.slice(0, kes));
    const imza = (M) => M.kurulumlar.filter((k) => k.i < kes).map((k) => [k.model, k.i, k.yon, k.giris, k.stop, k.hedef].join(':')).join('|');
    assert.equal(imza(kisa), imza(uzun), 'kurulumlar');
    const sImza = (M) => M.sonuclar.filter((x) => x.kap < kes).map((x) => [x.model, x.kur, x.kap, x.R].join(':')).join('|');
    assert.equal(sImza(kisa), sImza(uzun), 'sonuçlar');
    assert.ok(uzun.kurulumlar.length > 5, 'yeterli kurulum: ' + uzun.kurulumlar.length);
  }
});

test('örüntü: modeller birbirine yapışmaz — tek başına çalışan model aynı sonucu verir', () => {
  const l = seri(8000, 11), ikisi = kos(l), MOD = L().oruntuModelleri;
  for (const M0 of MOD) {
    const yalniz = kos(l, { modeller: [M0] }), f = (M) => M.sonuclar.filter((x) => x.model === M0.kod).map((x) => [x.kur, x.R, x.net].join(':')).join('|');
    assert.equal(f(yalniz), f(ikisi), M0.kod);
  }
});

test('örüntü: Wyckoff kurulumları kendi adım kurallarını sağlar (SC → AR → ST → Spring → SOS, ayna dağıtım)', () => {
  let say = 0;
  for (const tohum of [1, 2, 4, 5, 6, 8, 9, 12]) {
    const l = seri(12000, tohum), M = kos(l, { modeller: L().oruntuModelleri.filter((x) => x.kod === 'wyckoff') });
    M.sonuclar.forEach((s) => {
      say++;
      const d = s.yon, iz = s.iz, h = s.ek.h;
      assert.equal(iz.length, 5, 'beş adım izi'); for (let k = 1; k < 5; k++) assert.ok(iz[k] >= iz[k - 1], 'adımlar sırayla');
      assert.ok(Math.abs((s.hedef - s.giris) - d * 2 * h) < 1e-9 * s.giris, 'hedef = üst + 2h');
      assert.ok(d > 0 ? s.stop < s.giris : s.stop > s.giris, 'stop spring ucunda, girişin ardında');
      const sos = l[iz[4]]; assert.ok(d > 0 ? sos.c > s.giris : sos.c < s.giris, 'SOS mumu aralık üstünde kapanır');
      const sp = iz[3]; let uc = d > 0 ? Infinity : -Infinity; for (let j = sp; j <= iz[4]; j++) uc = d > 0 ? Math.min(uc, l[j].l) : Math.max(uc, l[j].h);
      assert.equal(s.stop, uc, 'stop = spring dibi (spring → SOS arası en uç fitil)');
    });
  }
  assert.ok(say >= 3, 'yeterli Wyckoff işlemi: ' + say);
});

test('örüntü: SMC kurulumları RR ≥ 2, stop ≥ %0,4 ve üst dilim yönünde', () => {
  let say = 0;
  for (const tohum of [2, 3]) {
    const l = seri(10000, tohum), M = kos(l, { modeller: L().oruntuModelleri.filter((x) => x.kod === 'smcFVG') }, () => 1);
    M.kurulumlar.forEach((k) => { say++; assert.equal(k.yon, 1, 'üst dilim yukarıyken yalnız alış'); assert.ok(k.rr >= 2 - 1e-9); assert.ok(Math.abs(k.giris - k.stop) / k.giris >= 0.004 - 1e-12); });
    const D = M.durum(); assert.equal(D.length, 1); assert.deepEqual(D[0].adimlar, ['CHoCH', 'İtki FVG', 'Geri çekilme (CE)']);
  }
  assert.ok(say >= 5, 'yeterli SMC kurulumu: ' + say);
});

test('örüntü: likidite avı modelleri — süpürme mumunda kurulur, emilim şartı model ile kontrolü ayırır, stop fitil ucu, hedef 2R', () => {
  const say = { supurmeEmilim: 0, supurmeKontrol: 0 };
  for (const tohum of [1, 2, 3]) {
    const l = seri(10000, tohum), MOD = L().oruntuModelleri.filter((x) => /^supurme/.test(x.kod)), M = kos(l, { modeller: MOD });
    const sup = new Map(); { const m = new (L().Merdiven)({ kirilim: 'kapanis', choch: 'son' }); l.forEach((b, i) => m.ekle(b).supurmeler.forEach((sp) => { if (sp.n === 1 || sp.n === 2) sup.set(i + ':' + sp.yon, sp); })); }
    M.kurulumlar.forEach((k) => {
      say[k.model]++;
      const sp = sup.get(k.i + ':' + -k.yon); assert.ok(sp, 'kurulum bir süpürme mumunda, süpürmenin tersine');
      assert.equal(k.stop, sp.uc, 'stop = fitil ucu'); assert.equal(k.giris, l[k.i].c, 'giriş = mum kapanışı');
      assert.ok(Math.abs((k.hedef - k.giris) - k.yon * 2 * Math.abs(k.giris - k.stop)) < 1e-9 * k.giris, 'hedef 2R');
      assert.ok(Math.abs(k.giris - k.stop) / k.giris >= 0.004 - 1e-12, 'stop ≥ %0,4');
      const emilim = k.ek.rv >= 1.5 && k.ek.z * -k.yon >= 1; assert.equal(emilim, k.model === 'supurmeEmilim', 'emilim şartı');
    });
    const bir = new Set(); M.kurulumlar.forEach((k) => { const a = k.i + ':' + k.yon; assert.ok(!bir.has(a), 'aynı mum, aynı yön: tek işlem'); bir.add(a); });
  }
  assert.ok(say.supurmeEmilim >= 5 && say.supurmeKontrol >= 20, 'yeterli örnek: ' + JSON.stringify(say));
});

// İkiz uygulama sınavları (sentetik 16 seri + gerçek veri) ağır olduğu için ayrı dosyada: npm run sinav:oruntu.
// Tam takım dosyaları paralel koşar; bunlar burada olursa zamanlamaya duyarlı öbür testleri işlemciden aç bırakıyor.
export { L, kos, seri };
