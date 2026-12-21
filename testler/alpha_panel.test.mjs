// ALPHA TARAMA PANELİ (alpha-panel/): hesap motoru depodaki tarayıcıyla aynı sayıyı verir, geleceğe bakmaz; Binance istemcisi yalnız okur,
// hız sınırına ve konum engeline uyar (başka adres denemez); disk önbelleği araştırma verisine yazmaz; panel sahte kaynakla uçtan uca
// çalışır; arayüzün süzgeç, sıralama ve sayı yazımı doğrudur. Ağ kullanılmaz. Gerçek veri isteyen test, veri yoksa atlanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync, existsSync, mkdtempSync, rmSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { diptenSatirlar, islemE } from '../tarama/dipten_oz.mjs';
import { pompaZamanlari } from '../tarama/alpha_evren.mjs';
import { kuralBak, modelPuanla, sinyalSonucu } from '../tarama/ileri_alpha_radar.mjs';
import { MumDizi, mumGecerli, mumCoz, listeCoz, pariteCoz, pariteSec, coinAdi, baglamKur, izlerGenel, coinHesapla, modelDokum, Halka, satirYap, olayUret, ozetYap, kivilcim, medyan, OLAY_ESIK, GUN, SAAT, SOGUMA, SINYAL_GUN, KARNE_GUN, UFUK_SAAT, ISLEM, kagitIslem } from '../alpha-panel/motor.mjs';
import { Kuyruk, Binance, ALPHA, VADELI, vadeliListeCoz, vadeliYerelCoz, vadeliOzetCoz } from '../alpha-panel/kaynak.mjs';
import { Depo, binCoz, binYap } from '../alpha-panel/depo.mjs';
import { Panel, YENI_SAAT, TARA_SINIR_MS } from '../alpha-panel/panel.mjs';
import { Borsalar, okxCoz, bybitCoz, borsaDizin, borsaEsle, BORSALAR, FIYAT_PAYI } from '../alpha-panel/borsa.mjs';
import { istekIsle, kurallariOku } from '../alpha-panel/sunucu.mjs';
import { KOLONLAR, KOLON, GRUPLAR, fiyatYaz, yuzdeYaz, usdYaz, katYaz, sayiYaz, zYaz, oranYaz, gunYaz, saatYaz, fonYaz, kisaYaz, hucreYaz, sayisal, gunSaatMetni, onceMetni, zincirKisa, BOS } from '../alpha-panel/arayuz/kolonlar.js';
import { HAZIR, hazirTarama, uygula, sirala, girdiCoz, kosulTutar, kosulMetni, degismis, panoMetni, KOSUL_ALANLARI, HIZLI_BOS, ornekDeger, tanimKisa, dagilim, kosulAdi, taramaAdi } from '../alpha-panel/arayuz/tarama.js';
import { YON, KURAL_AD, KURAL_UZUN, KURAL_ACIK, duzeyler, duzeyYuzde, satirDurum, YENI_SECENEK, GECMIS_SECENEK, YENI_BOS, GECMIS_BOS, INCE_USD, DURUM_AD, sinyalAnahtar, kapanisAni, grup, acikMi, canliGetiri, sonuc, kalanSaat, yeniSuz, buSaat, gecmisSuz, gecmisSirala, ozetle, MENZIL, menzilKonum, sureMetni, dagilimOlcek, gecmisPano } from '../alpha-panel/arayuz/sinyal.js';
import { EN_AZ, GUVEN_Z, BANTLAR, BANT_AD, DERECE_AD, DERECE_PUAN, bantNo, derece, grupOzet, kaliteTablo, kaliteSec, grupAdi, kaliteSatirlari } from '../alpha-panel/arayuz/kalite.js';
import { islemGoren, enCok, degisimDagilimi, tekille, adaylar, k1Esik, acikIslemler, haftalik, kuralKarne, pompaGunleri, akisBirlestir, sonKapananlar, eksen } from '../alpha-panel/arayuz/ozet.js';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..'), PANEL = join(KOK, 'alpha-panel');
const ONERI = JSON.parse(readFileSync(join(KOK, 'belgeler', 'muhurler', 'on_kayit_v5_oneri.json'), 'utf8')), KURAL = ONERI.kurallar;
const gecici = () => mkdtempSync(join(tmpdir(), 'alpha-panel-'));
const SON = 1797537600;                                   // yapay verinin son KAPANMIŞ mumunun açılışı (saat başı)
const yakin = (v, w, pay = 1e-6) => v === w || (Number.isNaN(v) && Number.isNaN(w)) || Math.abs(v - w) <= pay * Math.max(1, Math.abs(v), Math.abs(w));   // v === w: ±Infinity (hacmi sıfır pencerenin logaritması) dahil

// ───────────────────────────── yapay veri ─────────────────────────────
function rastgele(tohum) { let s = tohum >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
/** yapay saatlik mumlar, son mumun açılışı sonT. bolum = [[bitişSırası, saatlikEğim, hacimÇarpanı], …]; bosOran: işlemsiz (düz) saatlerin payı */
function mumUret(tohum, N, sonT, { p0 = 1, hacim = 4800, oynak = 0.004, bosOran = 0, bolum = [[Infinity, 0, 1]] } = {}) {
  const r = rastgele(tohum), R = []; let p = p0;
  for (let i = 0; i < N; i++) {
    const [, egim, carp] = bolum.find((b) => i < b[0]) || bolum[bolum.length - 1], t = sonT - (N - 1 - i) * SAAT, o = p;
    if (r() < bosOran) { R.push([t, o, o, o, o, 0, 0]); r(); r(); r(); r(); continue; }      // işlemsiz saat: Binance düz mum verir
    p = Math.max(1e-9, p * Math.exp(egim + (r() - 0.5) * 2 * oynak));
    const c = p, h = Math.max(o, c) * (1 + r() * oynak), l = Math.min(o, c) * (1 - r() * oynak), n = 1 + Math.floor(r() * 30);
    R.push([t, o, h, l, c, (hacim / 24) * carp * (0.5 + r()), n]);
  }
  return R;
}
const dizi = (R) => { const M = new MumDizi(64); M.ekle(R); return M; };
/** yapay evren: K1'e uyan, dipte bekleyen, pompalayan, yeni listelenen ve seyrek işlem gören coinler */
function evrenUret() {
  const N = 2400;
  return [
    // A: 5'ten 1'e düştü (90 günlük zirvenin %20'si), 37 gündür düz; son 72 saatte hacim 3 kat → K1
    { id: 'ALPHA_1', R: mumUret(11, N, SON, { p0: 5, oynak: 0.002, bolum: [[1200, 0, 1], [1500, Math.log(0.2) / 300, 1], [N - 72, 0, 1], [Infinity, 0, 3]] }) },
    // B: yavaş düşüş, saatlerin %15'i işlemsiz → dipte bekleyen, K1 değil
    { id: 'ALPHA_2', R: mumUret(22, N, SON, { p0: 2, bosOran: 0.15, bolum: [[Infinity, -0.00012, 1]] }) },
    // C: son 10 günde 3 katına çıktı → pompa; evren dışı
    { id: 'ALPHA_3', R: mumUret(33, N, SON, { p0: 0.5, bolum: [[N - 240, -0.0001, 1], [N - 120, Math.log(3) / 120, 6], [Infinity, 0, 2]] }) },
    // D: 20 gün önce listelendi → 30 günlük mum yok
    { id: 'ALPHA_4', R: mumUret(44, 480, SON, { p0: 0.02 }) },
    // E: seyrek işlem (%70 işlemsiz), düşük hacim
    { id: 'ALPHA_5', R: mumUret(55, N, SON, { p0: 0.003, hacim: 40, bosOran: 0.7, bolum: [[Infinity, -0.00005, 1]] }) },
  ].map((c) => ({ ...c, bas: c.R[0][0], D: dizi(c.R).gorunum() }));
}

// ───────────────────────────── mum dizisi ve ayrıştırma ─────────────────────────────
test('MumDizi: yalnız geçerli ve artan zamanlı mumları alır, büyür, başa ekler; görünüm depodaki D biçimindedir', () => {
  const M = new MumDizi(4), R = mumUret(1, 50, SON);
  assert.equal(M.ekle(R.slice(10, 30)), 20); assert.equal(M.say, 20);
  assert.equal(M.ekle(R.slice(0, 30)), 0, 'eski ve yinelenen mumlar alınmaz');
  assert.equal(M.ekle([[R[30][0] + 1800, 1, 1, 1, 1, 0, 0], [R[30][0], 1, 0.5, 2, 1, 0, 0], [R[30][0], NaN, 1, 1, 1, 0, 0], [R[30][0], 1, 1, 1, 0, 0, 0], [R[30][0], 1, 1, 1, 1, -1, 0]]), 0, 'saat başına oturmayan, h < l, NaN, sıfır fiyat, eksi hacim');
  assert.equal(M.ekle(R.slice(30)), 20); assert.equal(M.basaEkle([...R.slice(0, 10), R[5], R[12]]), 10, 'yinelenen ve dizinin içindeki mumlar başa eklenmez');
  assert.equal(M.say, 50); assert.equal(M.ilkT, R[0][0]); assert.equal(M.sonT, SON); assert.deepEqual(M.satirlar(), R); assert.deepEqual(M.satirlar(48), R.slice(48));
  const D = M.gorunum(); assert.equal(D.say, 50); for (const a of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) assert.equal(D[a].length, 50, a);
  for (let i = 1; i < 50; i++) assert.equal(D.t[i] - D.t[i - 1], SAAT); assert.ok(D.a.every((x) => x === 0));
  assert.equal(M.gorunum(), D, 'değişmedikçe aynı görünüm'); M.ekle([[SON + SAAT, 1, 1, 1, 1, 0, 0]]); assert.notEqual(M.gorunum(), D); assert.equal(M.gorunum().say, 51);
  assert.equal(mumGecerli([SON, 1, 2, 0.5, 1, 10, 3]), true); assert.equal(mumGecerli([SON, 1, 2, 0.5, 1, 10]), false); assert.equal(mumGecerli('x'), false);
});

test('MumDizi.bul: açılış zamanından mumun sırası; olmayan zaman −1', () => {
  const R = mumUret(5, 300, SON), M = dizi(R);
  for (const q of [0, 1, 137, 298, 299]) assert.equal(M.bul(R[q][0]), q);
  assert.equal(M.bul(R[0][0] - SAAT), -1); assert.equal(M.bul(SON + SAAT), -1); assert.equal(M.bul(R[10][0] + 60), -1); assert.equal(new MumDizi(8).bul(SON), -1);
});

test('mumCoz: Binance kline satırlarını çözer; kapanmamış mum ayrı döner; bozuk satır atılır', () => {
  const t = SON * 1000, ham = [
    [String(t - 7200000), '1.0', '1.2', '0.9', '1.1', '100', String(t - 3600001), '110.5', '7', '0', '0', '0'],
    [String(t - 3600000), '1.1', '1.3', '1.0', '1.2', '50', String(t - 1), '60', '3', '0', '0', '0'],
    [String(t), '1.2', '1.25', '1.15', '1.21', '5', String(t + 3599999), '6.05', '2', '0', '0', '0'],
    [String(t - 10800000 + 5000), '1', '1', '1', '1', '1', String(t - 7200001), '1', '1'],                  // saat başında değil
    [String(t - 14400000), '1', '0.5', '0.9', '1', '1', String(t - 10800001), '1', '1'],                    // h < l
    [String(t - 18000000), 'x', '1', '1', '1', '1', String(t - 14400001), '1', '1'],                        // sayı değil
  ];
  const r = mumCoz(ham, t + 600000);
  assert.deepEqual(r.kapali, [[SON - 7200, 1, 1.2, 0.9, 1.1, 110.5, 7], [SON - 3600, 1.1, 1.3, 1, 1.2, 60, 3]], 'hacim = teklif para birimi cinsinden (7. alan), işlem sayısı 8. alan');
  assert.deepEqual(r.acik, [SON, 1.2, 1.25, 1.15, 1.21, 6.05, 2]);
  assert.deepEqual(mumCoz(ham, t + 3600000).acik, null, 'saat dolduysa son mum da kapalıdır'); assert.equal(mumCoz(ham, t + 3600000).kapali.length, 3);
  assert.deepEqual(mumCoz(null, t), { kapali: [], acik: null }); assert.deepEqual(mumCoz({ code: '-1121' }, t), { kapali: [], acik: null });
  assert.equal(mumCoz([[String(t - 300000), '1', '1', '1', '1', '1', String(t - 1), '1', '1']], t, 300).kapali.length, 1, '5 dakikalık adım');
});

test('liste ve pariteler: alanlar sayıya çevrilir, eksikler null olur; parite önceliği USDT → USDC → U', () => {
  const L = listeCoz([
    { alphaId: 'ALPHA_9', symbol: 'ABC', name: 'Abc Coin', chainName: 'BSC', chainId: '56', contractAddress: '0xabc', price: '0.5', percentChange24h: '12.5', volume24h: '1000000', marketCap: '5000000', fdv: '10000000', liquidity: '250000', totalSupply: '1000', circulatingSupply: '250', holders: '1234', listingTime: 1764928800000, count24h: '4321', priceHigh24h: '0.6', priceLow24h: '0.4', mulPoint: 4, hotTag: true, listingCex: false, offline: false },
    { alphaId: 'ALPHA_10', symbol: 'TSLAon', name: 'Tesla', stockState: true, price: null, volume24h: '', offline: true },
    { symbol: 'kimliksiz' }, null,
  ]);
  assert.equal(L.length, 2);
  assert.deepEqual({ id: L[0].id, s: L[0].s, fiyat: L[0].fiyat, d24: L[0].d24, hacim24: L[0].hacim24, dolasim: L[0].dolasim, bas: L[0].bas, carpan: L[0].carpan, sicak: L[0].sicak, kapali: L[0].kapali, hisse: L[0].hisse }, { id: 'ALPHA_9', s: 'ABC', fiyat: 0.5, d24: 12.5, hacim24: 1e6, dolasim: 0.25, bas: 1764928800, carpan: 4, sicak: 1, kapali: 0, hisse: 0 });
  assert.deepEqual({ fiyat: L[1].fiyat, hacim24: L[1].hacim24, hisse: L[1].hisse, kapali: L[1].kapali, dolasim: L[1].dolasim, bas: L[1].bas }, { fiyat: null, hacim24: null, hisse: 1, kapali: 1, dolasim: null, bas: null });
  assert.deepEqual(listeCoz('bozuk'), []);
  const P = pariteCoz({ symbols: [{ baseAsset: 'ALPHA_9', quoteAsset: 'USDT', status: 'DELISTED' }, { baseAsset: 'ALPHA_9', quoteAsset: 'USDC', status: 'TRADING' }, { baseAsset: 'ALPHA_8', quoteAsset: 'U', status: 'TRADING' }] });
  assert.equal(pariteSec(P.get('ALPHA_9')), 'USDC'); assert.equal(pariteSec(P.get('ALPHA_8')), 'U'); assert.equal(pariteSec({ USDT: 'TRADING', USDC: 'TRADING' }), 'USDT');
  assert.equal(pariteSec({ USDT: 'DELISTED' }), 'USDT', 'hepsi kapalıysa geçmiş mumlar için var olan parite'); assert.equal(pariteSec(undefined), null); assert.equal(pariteSec({}), null);
  assert.equal(coinAdi('1000PEPEUSDT'), 'PEPE'); assert.equal(coinAdi('1MBABYDOGEUSDT'), 'BABYDOGE'); assert.equal(coinAdi('powerusdt'.toUpperCase()), 'POWER');
});

// ───────────────────────────── izler: depodaki tarayıcıyla eşdeğerlik ─────────────────────────────
const ES = { lv1g: 'vk24', lv3g: 'vk72', lv7g: 'vk7g', ln3g: 'nk72', lsz3g: 'szKat' }, AYNI = ['dar7g', 'sik', 'tabanSaat', 'yukDip', 'tepe90', 'dip30', 'r24', 'r72', 'r7g', 'r30', 'oyn', 'oncekiPompa', 'sonPompaGun', 'alphaIsi', 'piyasaDip', 'hacimEgim', 'vk3', 'r3'];
/** evrendeki her satırda izlerGenel = diptenSatirlar; evren koşulları evren üyeliğiyle çelişmez. Dönüş: karşılaştırılan satır sayısı */
function esdegerlikDenetle(C, B, alt, pay) {
  let say = 0;
  for (const c of C) {
    const D = c.D, evren = new Set(); if (D.say <= 720) continue;
    diptenSatirlar({ s: c.id, bas: c.bas || D.t[0], etiket: ['Alpha'] }, D, B, (i, x) => {
      const g = izlerGenel(D, i, c.bas, B, c.id); evren.add(i); say++;
      for (const [a, b] of Object.entries(ES)) assert.ok(yakin(x[a], Math.log(g[b]), pay), `${c.id} mum ${i} ${a}: tarayıcı ${x[a]}, panel ${Math.log(g[b])}`);
      for (const a of AYNI) assert.ok(yakin(x[a], g[a], pay), `${c.id} mum ${i} ${a}: tarayıcı ${x[a]}, panel ${g[a]}`);
      assert.ok(yakin(x.lyas, Math.log(1 + g.yas), pay)); assert.ok(yakin(x.llik, Math.log(Math.max(1, g.medHacim)), pay));
      if (B.btcT.size) { assert.ok(yakin(x.btc72, Number.isFinite(g.btc72) ? g.btc72 : 0, pay)); assert.ok(yakin(x.btcTepe30, Number.isFinite(g.btcTepe30) ? g.btcTepe30 : 1, pay)); }
      assert.ok(Object.values(g.evrenKosul).every(Boolean), `${c.id} mum ${i}: evrende ama koşul düşük ${JSON.stringify(g.evrenKosul)}`);
    }, (t) => t >= alt);
    // evren DIŞI mumlarda en az bir koşul düşmeli (ekrandaki "neden evrende değil" açıklaması doğru olsun)
    for (let i = Math.max(721, D.say - 400); i < D.say; i += 7) if (D.t[i] >= alt && !evren.has(i)) assert.ok(!Object.values(izlerGenel(D, i, c.bas, B, c.id).evrenKosul).every(Boolean), `${c.id} mum ${i}: evren dışı ama bütün koşullar tutuyor`);
  }
  return say;
}

test('izler: evrendeki her satırda depodaki diptenSatirlar ile aynı sayı (yapay veri, BTC bağlamıyla)', () => {
  const C = evrenUret(), BTC = dizi(mumUret(99, 1200, SON, { p0: 90000, oynak: 0.003 })).gorunum(), B = baglamKur(C, BTC, SON - 60 * GUN);
  const say = esdegerlikDenetle(C, B, SON - 45 * GUN, 1e-7);
  assert.ok(say > 1500, 'karşılaştırılan satır: ' + say);
  // bağlam: pompa listesi sıralı ve coinin kendi pompası sayılmaz; dipteki coin payı kaba kuvvetle aynı
  assert.ok(B.POMPA.length >= 1 && B.POMPA.every((p, i) => !i || p.t >= B.POMPA[i - 1].t)); assert.deepEqual(B.kendi.get('ALPHA_3'), pompaZamanlari(C[2].D));
  assert.ok(B.kendi.get('ALPHA_3').some((t) => t > SON - 10 * GUN), 'C son 10 günde pompaladı');
  assert.equal(izlerGenel(C[2].D, C[2].D.say - 1, C[2].bas, B, 'ALPHA_3').alphaIsi, B.pompaSay(SON, 7 * GUN, (p) => p.s !== 'ALPHA_3'));
  for (const t of [SON, SON - 5 * GUN, SON - 30 * GUN]) {
    let kont = 0, dip = 0; for (const c of C) { const i = c.D.t.indexOf(t); if (i < 720) continue; kont++; let d = Infinity; for (let k = i - 719; k <= i; k++) d = Math.min(d, c.D.l[k]); if (c.D.c[i] <= 1.05 * d) dip++; }
    assert.equal(B.KONT.get(t) || 0, kont); assert.equal(B.DIPTE.get(t) || 0, dip);
  }
  assert.equal(B.btcT.size, 1200 - 72); const bt = B.btcT.get(SON); assert.ok(yakin(bt[0], BTC.c[1199] / BTC.c[1199 - 72] - 1)); assert.ok(bt[1] > 0 && bt[1] <= 1);
});

test('izler: gerçek Alpha verisinde de aynı (veri/alpha yoksa atlanır)', { skip: !existsSync(join(KOK, 'veri', 'alpha', 'liste.json')) }, () => {
  const AK = join(KOK, 'veri', 'alpha'), L = JSON.parse(readFileSync(join(AK, 'liste.json'), 'utf8')).filter((x) => existsSync(join(AK, x.id + '_1h.bin'))).slice(0, 40);
  const C = L.map((x) => ({ id: x.id, bas: x.bas, D: dizi(binCoz(readFileSync(join(AK, x.id + '_1h.bin')))).gorunum() })).filter((c) => c.D.say > 800);
  const tSon = Math.max(...C.map((c) => c.D.t[c.D.say - 1])), B = baglamKur(C, null, tSon - 30 * GUN);
  assert.ok(esdegerlikDenetle(C, B, tSon - 14 * GUN, 1e-4) > 0);                 // büyük hacimlerde birikimli toplamın yuvarlaması 1e-5 düzeyinde
});

test('izler: pencere yetmeyen yerde NaN, hiçbir yerde ileri bakış yok (önek testi)', () => {
  const C = evrenUret(), B = baglamKur(C, null, 0), A = C[0], D = A.D, i = 2000;
  const kes = (n) => dizi(A.R.slice(0, n)).gorunum(), g = izlerGenel(D, i, A.bas, B, A.id), gk = izlerGenel(kes(i + 1), i, A.bas, B, A.id);
  for (const [k, v] of Object.entries(g)) if (typeof v === 'number') assert.ok(yakin(v, gk[k], 0), `${k}: sonraki mumlar ${i}. mumun izini değiştiriyor`);
  assert.deepEqual(g.evrenKosul, gk.evrenKosul);
  const kisa = izlerGenel(D, 100, A.bas, B, A.id);
  for (const k of ['r7g', 'r30', 'medHacim', 'vk24', 'vk72', 'vk7g', 'oyn', 'hacimEgim', 'vz72']) assert.ok(Number.isNaN(kisa[k]), k + ' 100. mumda hesaplanamaz');
  assert.ok(Number.isFinite(kisa.r72) && Number.isFinite(kisa.tepe90) && kisa.evrenKosul.mum === false);
  assert.equal(izlerGenel(D, i, 0, B, A.id).yas, (D.t[i] - D.t[0]) / GUN, 'listeleme zamanı bilinmiyorsa ilk mum');
  assert.equal(medyan([3, 1, 2]), 2); assert.equal(medyan([4, 1, 3, 2]), 2.5); assert.ok(Number.isNaN(medyan([])));
});

test('coinHesapla: evren ve kurallar depodaki fonksiyonlarla; sinyaller son SINYAL_GUN gün, kural başına 7 gün soğuma; sonuç yalnız sonraki mumlardan', () => {
  const C = evrenUret(), B = baglamKur(C, null, SON - 60 * GUN), K1 = KURAL.find((k) => k.kod === 'AR-K1'), KM = KURAL.find((k) => k.kod === 'AR-M');
  const H = Object.fromEntries(C.map((c) => [c.id, coinHesapla({ id: c.id, bas: c.bas }, c.D, B, KURAL)]));
  // A: K1 sağlanıyor; B: evrende, K1 değil; C: pompaladı, evren dışı; D: 30 günlük mum yok
  assert.equal(H.ALPHA_1.evren, true); assert.equal(H.ALPHA_1.kural['AR-K1'].gecti, true); assert.ok(H.ALPHA_1.g.tepe90 <= 0.25 && H.ALPHA_1.g.vk72 >= 1.5);
  assert.equal(H.ALPHA_2.evren, true); assert.equal(H.ALPHA_2.kural['AR-K1'].gecti, false);
  assert.equal(H.ALPHA_3.evren, false); assert.equal(H.ALPHA_3.x, null); assert.deepEqual(H.ALPHA_3.kural, {}); assert.equal(H.ALPHA_3.g.evrenKosul.dip, false);
  assert.equal(H.ALPHA_4.evren, false); assert.equal(H.ALPHA_4.g.evrenKosul.mum, false); assert.deepEqual(H.ALPHA_4.sinyal, []);
  assert.equal(coinHesapla({ id: 'x' }, dizi(C[0].R.slice(0, 1)).gorunum(), B, KURAL), null);
  for (const c of C) {
    const h = H[c.id], D = c.D, i = D.say - 1; if (!h.evren) continue;
    // son mumdaki kural durumu: depodaki satır (x) ve depodaki kuralBak
    let xSon = null; diptenSatirlar({ s: c.id, bas: c.bas, etiket: ['Alpha'] }, D, B, (q, x) => { if (q === i) xSon = x; }, (t) => t === D.t[i]);
    assert.deepEqual(h.x, xSon); assert.equal(h.kural['AR-K1'].gecti, kuralBak(K1.K, xSon).gecti); assert.ok(yakin(h.kural['AR-M'].p, modelPuanla(KM.K.model, xSon), 1e-12)); assert.equal(h.kural['AR-M'].gecti, kuralBak(KM.K, xSon).gecti);
    // AR-M dökümü: katkıların toplamı puanın kendisi
    assert.ok(yakin(modelDokum(KM.K.model, xSon).reduce((s, d) => s + d.katki, 0), h.kural['AR-M'].p, 1e-10));
  }
  const S = H.ALPHA_1.sinyal, D = C[0].D, i = D.say - 1; assert.equal(SINYAL_GUN, 45); assert.ok(S.length >= 1, 'A son 45 günde K1 sinyali verdi');
  for (const s of S) {
    const q = D.t.indexOf(s.t); assert.ok(s.t >= D.t[i] - SINYAL_GUN * GUN && s.t <= D.t[i]); assert.equal(s.c, D.c[q]);
    const r = sinyalSonucu(D, q, false), a = r.acik || { tepe: r.sonuc.kat, dip: r.sonuc.dip, simdi: D.c[i] / D.c[q], saat: i - q };
    assert.deepEqual({ tepe: s.tepe, dip: s.dip, simdi: s.simdi, saat: s.saat }, a);
    if (q < i) { let tp = -Infinity; for (let k = q + 1; k <= Math.min(i, q + UFUK_SAAT); k++) tp = Math.max(tp, D.h[k]); assert.equal(s.tepe, tp / D.c[q], 'tepe yalnız sinyalden SONRAKİ mumlardan'); } else assert.equal(s.tepe, 1);
    // kâğıt işlem: araştırmadaki islemE ile aynı sonuç; durum ve süre kagitIslem'den
    const k = kagitIslem(D, q); assert.equal(s.is, k.durum); assert.equal(s.isSaat, k.saat); assert.ok(yakin(s.E, islemE(D, q), 1e-4), 'kâğıt sonuç'); assert.ok(['acik', 'hedef', 'stop', 'sure'].includes(s.is));
    assert.equal(s.is === 'acik', q + UFUK_SAAT > i && k.durum === 'acik'); if (s.is === 'hedef') assert.ok(s.tepe >= 2); if (s.is === 'stop') assert.ok(s.dip <= 0.7);
    // sinyal anındaki bağlam: o mumun kendi satırından (ileri bakış yok)
    let xq = null; diptenSatirlar({ s: 'ALPHA_1', bas: C[0].bas, etiket: ['Alpha'] }, D, B, (qq, x) => { if (qq === q) xq = x; }, (t) => t === s.t);
    assert.ok(yakin(s.tepe90, xq.tepe90, 1e-3)); assert.ok(yakin(s.vk72, Math.exp(xq.lv3g), 1e-3)); assert.ok(yakin(s.likit, Math.exp(xq.llik), 1e-4)); if (s.kod === 'AR-K1') assert.ok(s.tepe90 <= 0.25 && s.vk72 >= 1.5);
  }
  for (const kod of ['AR-K1', 'AR-M']) { const T = S.filter((s) => s.kod === kod).map((s) => s.t); for (let k = 1; k < T.length; k++) assert.ok(T[k] - T[k - 1] >= SOGUMA, kod + ' soğuma'); }
  // gölge defterle aynı sıra: geçmişi baştan tarayan düz döngü, son 14 günde aynı sinyalleri verir (soğuma pencere dışından devralınır)
  const beklenen = []; { const sog = KURAL.map(() => -Infinity); diptenSatirlar({ s: 'ALPHA_1', bas: C[0].bas, etiket: ['Alpha'] }, D, B, (q, x) => { KURAL.forEach((kr, j) => { if (!kuralBak(kr.K, x).gecti || D.t[q] - sog[j] < SOGUMA) return; sog[j] = D.t[q]; if (D.t[q] >= D.t[i] - SINYAL_GUN * GUN) beklenen.push(kr.kod + '@' + D.t[q]); }); }); }
  assert.deepEqual(S.map((s) => s.kod + '@' + s.t), beklenen);
});

// ───────────────────────────── kâğıt işlem ve sinyal bölümleri ─────────────────────────────
/** elle kurulmuş mumlardan D: [açılış, yüksek, düşük, kapanış] satırları; son mum SON'da açılır */
const elD = (F) => dizi(F.map(([o, h, l, c], i) => [SON - (F.length - 1 - i) * SAAT, o, h, l, c, 1000, 10])).gorunum();

test('kalite penceresi: karne son KARNE_GUN günün sinyalleridir; sinyal onun son SINYAL_GUN günlük alt kümesidir (aynı kayıtlar), soğuma karne boyunca geçerli', () => {
  const C = evrenUret(), B = baglamKur(C, null, SON - (KARNE_GUN + 21) * GUN); let n = 0;
  assert.ok(KARNE_GUN > SINYAL_GUN, 'kalite, listelenen sinyallerden daha uzun bir geçmişe bakar');
  for (const c of C) {
    const H = coinHesapla({ id: c.id, bas: c.bas }, c.D, B, KURAL); if (!H) continue; const T = c.D.t[c.D.say - 1];
    assert.ok(Array.isArray(H.karne)); assert.ok(H.karne.every((k) => k.t >= T - KARNE_GUN * GUN && k.t <= T));
    assert.deepEqual(H.sinyal, H.karne.filter((k) => k.t >= T - SINYAL_GUN * GUN)); assert.ok(H.sinyal.every((x) => H.karne.includes(x)), 'aynı kayıtlar: sayılar iki yerde ayrışamaz');
    for (const kod of ['AR-K1', 'AR-M']) { const Z = H.karne.filter((k) => k.kod === kod).map((k) => k.t); for (let i = 1; i < Z.length; i++) assert.ok(Z[i] - Z[i - 1] >= SOGUMA, 'aynı kuraldan 7 gün içinde ikinci sinyal yok'); }
    for (const k of H.karne) { assert.ok(['acik', 'hedef', 'stop', 'sure'].includes(k.is)); assert.ok(Number.isFinite(k.E) && k.likit > 0); }
    n += H.karne.length;
  }
  assert.ok(n >= 1, 'yapay evrende en az bir sinyal var');
});

test('kalite: benzer sinyallerin gerçekleşen sonucu; hacim bantları, derece kuralı; veri yetmezse daha geniş gruba bakılır; sıralama ve kopya', () => {
  assert.deepEqual([0, 9999.9, 1e4, 99999, 1e5, 999999, 1e6, 5e9].map(bantNo), [0, 0, 1, 1, 2, 2, 3, 3]); assert.equal(bantNo(NaN), null); assert.equal(bantNo(undefined), null); assert.equal(BANT_AD.length, BANTLAR.length + 1);
  const is = (durum, E) => ({ is: durum, E }), cok = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // sayım: açık işlemler paydada yok; 'bitti' (veri bitti) süre dolmuş sayılır; sonucu olmayan kayıt sayılmaz
  const o = grupOzet([is('hedef', 0.997), is('stop', -0.303), is('sure', 0.05), is('bitti', -0.02), is('acik', 0.4), is('sure', null)]);
  assert.deepEqual([o.n, o.acik, o.hedef, o.stop, o.sure, o.arti], [4, 1, 1, 1, 2, 2]); assert.ok(yakin(o.isabet, 0.25)); assert.ok(yakin(o.ortE, (0.997 - 0.303 + 0.05 - 0.02) / 4)); assert.equal(o.derece, 'az', 'EN_AZ işlemden az');
  assert.ok(o.alt < o.ortE && o.ust > o.ortE); assert.ok(yakin(o.ust - o.ortE, o.ortE - o.alt));
  const bos = grupOzet([]); assert.deepEqual([bos.n, bos.isabet, bos.ortE, bos.alt, bos.derece], [0, null, null, null, 'az']);
  // derece: ortalama ≤ 0 zayıf · artıda ama aralık sıfırı içeriyor orta · aralık sıfırın üstünde iyi · az veriyle karar verilmez
  assert.equal(grupOzet(cok(EN_AZ, () => is('stop', -0.303))).derece, 'zayif');
  assert.equal(grupOzet(cok(EN_AZ, (i) => is('sure', i % 2 ? 0.1 : -0.1))).derece, 'zayif', 'ortalama sıfır: kazandırmadı');
  assert.equal(grupOzet(cok(EN_AZ - 1, () => is('hedef', 0.997))).derece, 'az', 'hepsi hedefe ulaşsa da az veriyle "iyi" denmez');
  const orta = grupOzet(cok(40, (i) => (i % 5 === 0 ? is('hedef', 0.997) : is('stop', -0.2)))); assert.ok(orta.ortE > 0 && orta.alt <= 0); assert.equal(orta.derece, 'orta');
  const iyi = grupOzet(cok(40, (i) => is('sure', 0.1 + 0.01 * (i % 3)))); assert.ok(iyi.alt > 0); assert.equal(iyi.derece, 'iyi');
  assert.equal(derece({ n: 30, ortE: 0.05, alt: -0.01 }), 'orta'); assert.equal(derece({ n: 30, ortE: 0.05, alt: 0.01 }), 'iyi'); assert.equal(derece({ n: 30, ortE: -0.05, alt: -0.1 }), 'zayif'); assert.equal(derece({ n: 0, ortE: null, alt: null }), 'az');
  // güven aralığı: ortalama ± 1,96 × standart hata
  const A = [0.1, -0.1, 0.3, -0.3, 0.5], q = grupOzet(A.map((E) => is('sure', E))), sd = Math.sqrt(A.reduce((t, v) => t + (v - 0.1) ** 2, 0) / 4); assert.equal(GUVEN_Z, 1.96); assert.ok(yakin(q.ust, 0.1 + GUVEN_Z * sd / Math.sqrt(5))); assert.ok(yakin(q.alt, 0.1 - GUVEN_Z * sd / Math.sqrt(5)));
  // tablo: kural × hacim bandı, kuralın hacimli sinyalleri, kuralın tamamı, bütün kuralların hacimli / hacimsiz sinyalleri, hepsi
  const sn = (kod, likit, durum, E) => ({ kod, likit, is: durum, E });
  const G = [...cok(25, (i) => sn('AR-K1', 2e4, i < 2 ? 'hedef' : 'stop', i < 2 ? 0.997 : -0.303)), ...cok(5, () => sn('AR-K1', 3e6, 'hedef', 0.997)), ...cok(6, () => sn('AR-M', 5e4, 'sure', 0.02)), sn('AR-K1', 2e4, 'acik', 0.3)];
  const T = kaliteTablo(G); assert.equal(T.enAz, EN_AZ); assert.deepEqual(T.bantlar, BANTLAR); assert.deepEqual(Object.keys(T.gruplar).sort(), ['*', '*|+', 'AR-K1', 'AR-K1|+', 'AR-K1|1', 'AR-K1|3', 'AR-M', 'AR-M|+', 'AR-M|1']);
  const g1 = T.gruplar['AR-K1|1']; assert.deepEqual([g1.n, g1.acik, g1.hedef, g1.stop, g1.kod, g1.bant, g1.yan, g1.anahtar], [25, 1, 2, 23, 'AR-K1', 1, '+', 'AR-K1|1']); assert.equal(T.gruplar['AR-K1'].n, 30); assert.equal(T.gruplar['*'].n, 36); assert.equal(T.gruplar['*'].kod, null); assert.equal(T.gruplar['AR-M'].bant, null);
  assert.deepEqual([T.gruplar['AR-K1|+'].n, T.gruplar['AR-K1|+'].bant, T.gruplar['AR-K1|+'].yan, T.gruplar['*|+'].n, T.gruplar['*|+'].kod, T.gruplar['AR-K1'].yan], [30, null, '+', 36, null, null]);
  // sinyalin kalitesi: en dar YETERLİ grup
  const k1 = kaliteSec(T, 'AR-K1', 5e4); assert.deepEqual([k1.anahtar, k1.duzey, k1.derece, k1.dar.anahtar], ['AR-K1|1', 2, 'zayif', 'AR-K1|1']);
  const k3 = kaliteSec(T, 'AR-K1', 3e6); assert.deepEqual([k3.anahtar, k3.duzey, k3.n, k3.dar.n, k3.derece], ['AR-K1|+', 1, 30, 5, 'orta'], 'kendi grubunda 5 işlem var: kuralın hacimli sinyallerine bakılır');
  const km = kaliteSec(T, 'AR-M', 5e4); assert.deepEqual([km.anahtar, km.duzey, km.n, km.dar.n], ['*|+', 0, 36, 6], 'kural da yetmiyor: bütün kuralların hacimli sinyalleri');
  const kn = kaliteSec(T, 'AR-K1', NaN); assert.deepEqual([kn.anahtar, kn.duzey, kn.dar], ['AR-K1', 1, null], 'hacmi bilinmeyen sinyal: kuralın tamamı');
  const az = kaliteSec(kaliteTablo(G.slice(0, 10)), 'AR-K1', 2e4); assert.deepEqual([az.derece, az.anahtar, az.n, az.duzey], ['az', '*|+', 10, 0], 'hiçbir grup yetmiyor: veri az');
  assert.equal(kaliteSec(null, 'AR-K1', 1), null); const hic = kaliteSec(kaliteTablo([]), 'AR-K1', 1); assert.deepEqual([hic.derece, hic.n, hic.anahtar, hic.yan], ['az', 0, '*|-', '-']);
  // hacim çizgisi aşılmaz: hacimsiz coinlerin iyi sonucu hacimli sinyale, hacimlilerin kötü sonucu hacimsiz sinyale derece vermez
  const G2 = [...cok(40, (i) => sn('AR-M', 500, 'sure', 0.2 + 0.01 * (i % 3))), ...cok(8, () => sn('AR-M', 5e5, 'stop', -0.303)), ...cok(30, () => sn('AR-K1', 5e4, 'stop', -0.303))], T2 = kaliteTablo(G2);
  assert.equal(T2.gruplar['AR-M'].derece, 'iyi', 'kuralın tamamı hacimsizler yüzünden iyi görünür');
  const h2 = kaliteSec(T2, 'AR-M', 5e5); assert.deepEqual([h2.anahtar, h2.n, h2.derece, h2.duzey, h2.dar.n], ['*|+', 38, 'zayif', 0, 8], 'hacimli AR-M sinyali: kuralın hacimlisi 8 işlem, bütün kuralların hacimlisine bakılır');
  const i2 = kaliteSec(T2, 'AR-M', 500); assert.deepEqual([i2.anahtar, i2.derece, i2.duzey, i2.yan], ['AR-M|0', 'iyi', 2, '-']);
  const j2 = kaliteSec(T2, 'AR-K1', 500); assert.deepEqual([j2.anahtar, j2.n, j2.derece, j2.dar], ['*|-', 40, 'iyi', null], 'hacimsiz K1 sinyali: tabloda kendi grubu yok, bütün kuralların hacimsizlerine bakılır');
  const T3 = kaliteTablo(G2.slice(40)), j3 = kaliteSec(T3, 'AR-K1', 500); assert.deepEqual([j3.derece, j3.n, j3.anahtar], ['az', 0, '*|-'], 'hacimsiz sinyal yokken hacimlilerin sonucu kullanılmaz');
  // adlar ve Özet tablosunun satır sırası (aynı sayıyı yineleyen satır konmaz)
  assert.equal(grupAdi(g1), 'K1 · hacim 10–100 bin $'); assert.equal(grupAdi(T.gruplar['AR-M']), 'AR-M sinyallerinin tamamı'); assert.equal(grupAdi(T.gruplar['*']), 'bütün sinyaller'); assert.equal(grupAdi(null), 'bütün sinyaller');
  assert.equal(grupAdi(T.gruplar['AR-K1|+']), 'K1 · hacmi 10 bin $ üstü'); assert.equal(grupAdi(T.gruplar['*|+']), 'bütün kurallar · hacmi 10 bin $ üstü'); assert.equal(grupAdi(T2.gruplar['*|-']), 'bütün kurallar · hacmi 10 bin $ altı'); assert.equal(grupAdi(T2.gruplar['AR-M|0']), 'AR-M · hacim 10 bin $ altı');
  assert.deepEqual(kaliteSatirlari(T).map((g) => [g.anahtar, g.tur]), [['AR-K1|1', 'bant'], ['AR-K1|3', 'bant'], ['AR-K1|+', 'yan'], ['AR-M|1', 'bant'], ['*', 'hepsi']]); assert.deepEqual(kaliteSatirlari(null), []);
  assert.deepEqual(kaliteSatirlari(T2).map((g) => [g.anahtar, g.tur]), [['AR-K1|1', 'bant'], ['AR-M|0', 'bant'], ['AR-M|2', 'bant'], ['AR-M', 'kural'], ['*|-', 'yan'], ['*|+', 'yan'], ['*', 'hepsi']]);
  assert.deepEqual(Object.keys(DERECE_AD).sort(), ['az', 'iyi', 'orta', 'zayif']); assert.deepEqual([DERECE_PUAN.iyi, DERECE_PUAN.orta, DERECE_PUAN.zayif, DERECE_PUAN.az], [3, 2, 1, 0]);
  // geçmiş tablosunda "kalite" sıralaması benzerlerin ortalama sonucuna göre; verisi yetmeyen her yönde sonda
  const S1 = { id: 'a', s: 'A', ad: 'a', kod: 'AR-K1', t: 3 * SAAT, likit: 5e4, is: 'stop', E: -0.3, c: 1, simdi: 1, tepe: 1, dip: 1 }, S2 = { ...S1, id: 'b', s: 'B', likit: 3e6, t: 2 * SAAT }, S3 = { ...S1, id: 'c', s: 'C', kod: 'AR-M', t: SAAT }, S4 = { ...S1, id: 'd', s: 'D', kod: 'YOK' };
  const Tz = { ...T, gruplar: { ...T.gruplar, YOK: { ...T.gruplar['AR-M|1'], anahtar: 'YOK', kod: 'YOK', bant: null } } }, kal = (x) => (x.kod === 'YOK' ? { ...Tz.gruplar.YOK, derece: 'az' } : kaliteSec(T, x.kod, x.likit));
  assert.deepEqual(gecmisSirala([S1, S2, S3, S4], ['kalite', -1], null, kal).map((x) => x.s), ['C', 'B', 'A', 'D']); assert.deepEqual(gecmisSirala([S4, S3, S2, S1], ['kalite', 1], null, kal).map((x) => x.s), ['A', 'B', 'C', 'D']);
  const pano = gecmisPano([S1], new Map(), (t) => 'T' + t, undefined, kal, DERECE_AD).split('\n').map((x) => x.split('\t')); assert.equal(pano[0].length, 22); assert.deepEqual(pano[0].slice(18), ['Kalite', 'Benzer sonuçlanan işlem', 'Benzerlerin hedef oranı', 'Benzerlerin ortalama sonucu']); assert.deepEqual(pano[1].slice(18), ['Zayıf', '25', '0,08', '-0,199']);
});

test('kâğıt işlem: araştırmadaki islemE ile aynı sonuç; hedef, stop, aynı mumda ikisi, boşluklu açılış, süre ve açık işlem', () => {
  for (const c of evrenUret()) for (let q = 0; q < c.D.say; q += 7) assert.equal(kagitIslem(c.D, q).E, islemE(c.D, q), c.id + ' @' + q);
  assert.deepEqual(ISLEM, { hedef: 1, stop: -0.3, maliyet: 0.003 }); assert.equal(UFUK_SAAT, 336);
  const duz = (n, f = 1) => Array.from({ length: n }, () => [f, f * 1.01, f * 0.99, f]);
  // hedef: 3. mumda yüksek 2,05 → +%100 − maliyet
  let D = elD([[1, 1, 1, 1], [1, 1.2, 0.9, 1.1], [1.1, 1.5, 1, 1.4], [1.4, 2.05, 1.3, 1.9], ...duz(3, 1.9)]); assert.deepEqual(kagitIslem(D, 0), { durum: 'hedef', E: 1 - 0.003, saat: 3 });
  // stop: düşük 0,69 → −%30 − maliyet
  D = elD([[1, 1, 1, 1], [1, 1.1, 0.69, 0.8], ...duz(3, 0.8)]); let k = kagitIslem(D, 0); assert.equal(k.durum, 'stop'); assert.ok(yakin(k.E, -0.303, 1e-12)); assert.equal(k.saat, 1);
  // aynı mumda hem stop hem hedef görülürse stop sayılır
  D = elD([[1, 1, 1, 1], [1, 2.2, 0.6, 1.5], ...duz(3, 1.5)]); assert.equal(kagitIslem(D, 0).durum, 'stop');
  // boşluklu açılış: stopun altında açılırsa açılış fiyatından çıkılır (−%30'dan kötü)
  D = elD([[1, 1, 1, 1], [0.5, 0.55, 0.45, 0.5], ...duz(3, 0.5)]); k = kagitIslem(D, 0); assert.equal(k.durum, 'stop'); assert.ok(yakin(k.E, -0.503, 1e-12));
  // süre: 336 mum boyunca ne hedef ne stop → 336. mumun kapanışından çıkış; sonraki mumlar okunmaz
  D = elD([[1, 1, 1, 1], ...duz(335, 1.1), [1.1, 1.3, 1.05, 1.25], ...duz(10, 5)]); k = kagitIslem(D, 0); assert.equal(k.durum, 'sure'); assert.ok(yakin(k.E, 0.247, 1e-12)); assert.equal(k.saat, 336);
  // ufuk dolmadıysa açık; tam 336. mum geldiğinde süre dolar
  D = elD([[1, 1, 1, 1], ...duz(335, 1.1)]); k = kagitIslem(D, 0); assert.equal(k.durum, 'acik'); assert.equal(k.saat, 335); assert.ok(yakin(k.E, 0.097, 1e-12));
  D = elD([[1, 1, 1, 1], ...duz(336, 1.1)]); assert.equal(kagitIslem(D, 0).durum, 'sure');
  // sinyal son mumdaysa: açık, henüz getiri yok
  D = elD([[1, 1, 1, 1], [1, 1, 1, 1]]); assert.deepEqual(kagitIslem(D, 1), { durum: 'acik', E: -0.003, saat: 0 });
});

test('sinyal bölümleri: yeni / geçmiş süzgeçleri, sıralama, özet, menzil ve panoya kopya', () => {
  const T = SON, sn = (o) => ({ id: 'ALPHA_1', s: 'AAA', ad: 'A Coin', kod: 'AR-K1', t: T, c: 2, tepe: 1.1, dip: 0.95, simdi: 1.05, saat: 0, is: 'acik', E: 0.047, isSaat: 0, tepe90: 0.2, vk72: 2, likit: 50000, vadeli: 0, ...o });
  const G = [
    sn({ id: 'ALPHA_1', s: 'AAA', t: T }),                                                                            // bu saat, açık
    sn({ id: 'ALPHA_2', s: 'BBB', kod: 'AR-M', t: T - 5 * SAAT, saat: 5, likit: 900, vadeli: 1 }),                    // 5 saat önce, AR-M, ince, vadelisi var
    sn({ id: 'ALPHA_3', s: 'CCC', ad: 'Çınar', t: T - 30 * SAAT, saat: 30, is: 'stop', E: -0.303, isSaat: 12, dip: 0.69, simdi: 0.6, likit: 3000 }),
    sn({ id: 'ALPHA_4', s: 'DDD', t: T - 10 * GUN, saat: 240, is: 'hedef', E: 0.997, isSaat: 100, tepe: 2.4, simdi: 1.7 }),
    sn({ id: 'ALPHA_5', s: 'EEE', t: T - 20 * GUN, saat: 336, is: 'sure', E: 0.12, isSaat: 336, vadeli: null }),
    sn({ id: 'ALPHA_6', s: 'FFF', t: T - 40 * GUN, saat: 200, is: 'bitti', E: -0.1, isSaat: 200, likit: 100 }),
  ];
  assert.deepEqual([YENI_SECENEK, GECMIS_SECENEK, YENI_BOS.saat, GECMIS_BOS.gun, INCE_USD], [[1, 6, 24, 72], [7, 14, 30, 45], 24, 45, 10000]); assert.ok(Math.max(...YENI_SECENEK) <= YENI_SAAT, 'en geniş "yeni" penceresi sunucunun durumda gönderdiği kadar'); assert.ok(Math.max(...GECMIS_SECENEK) <= SINYAL_GUN);
  assert.equal(sinyalAnahtar(G[1]), 'ALPHA_2|AR-M|' + (T - 5 * SAAT)); assert.equal(kapanisAni(G[0]), T + SAAT); assert.deepEqual(G.map(grup), ['acik', 'acik', 'stop', 'hedef', 'sure', 'sure']); assert.deepEqual(G.map(acikMi), [true, true, false, false, false, false]);
  // yeni: pencere saat sayısı kadar KAPANIŞI kapsar (1 = yalnız son kapanan mum)
  const yeni = (saat, kural = 'hepsi') => yeniSuz(G, { saat, kural }, T).map((s) => s.s);
  assert.deepEqual(yeni(1), ['AAA']); assert.deepEqual(yeni(5), ['AAA']); assert.deepEqual(yeni(6), ['AAA', 'BBB']); assert.deepEqual(yeni(24), ['AAA', 'BBB']); assert.deepEqual(yeni(72), ['AAA', 'BBB', 'CCC']); assert.deepEqual(yeni(72, 'AR-M'), ['BBB']);
  assert.deepEqual(yeniSuz([...G, sn({ s: 'ILERI', t: T + SAAT })], { saat: 72, kural: 'hepsi' }, T).map((s) => s.s), ['AAA', 'BBB', 'CCC'], 'son kapanan mumdan ileri tarihli kayıt gösterilmez'); assert.equal(buSaat(G[0], T), true); assert.equal(buSaat(G[1], T), false);
  // canlı getiri: emir defteri fiyatından; satır yoksa ya da mumu bayatsa son kapanıştan. Sonuç: bitmiş işlemde kesin değer (maliyet düşülmüş), açıkta canlı getirinin kendisi (her bölümde aynı sayı)
  assert.ok(yakin(canliGetiri(G[0], { defterFiyat: 2.5 }), 0.25)); assert.ok(yakin(canliGetiri(G[0], null), 0.05)); assert.ok(yakin(canliGetiri(G[0], { defterFiyat: 2.5, mumEski: 1 }), 0.05)); assert.ok(yakin(canliGetiri(G[0], { defterFiyat: 0 }), 0.05));
  assert.ok(yakin(sonuc(G[0], { defterFiyat: 2.5 }), 0.25)); assert.equal(sonuc(G[0], { defterFiyat: 2.5 }), canliGetiri(G[0], { defterFiyat: 2.5 }), 'açık işlemde sonuç = girişten beri değişim'); assert.equal(sonuc(G[2], { defterFiyat: 9 }), -0.303, 'stop olmuş işlemin sonucu sonraki fiyattan etkilenmez'); assert.equal(sonuc(G[3], null), 0.997);
  assert.equal(kalanSaat(G[1]), 331); assert.equal(kalanSaat(G[3]), 0); assert.equal(kalanSaat(sn({ saat: 400 })), 0);
  // geçmiş süzgeçleri
  const gec = (o) => gecmisSuz(G, { ...GECMIS_BOS, gun: 45, ...o }, T).map((s) => s.s);
  assert.deepEqual(gec({}), ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']); assert.deepEqual(gec({ gun: 30 }), ['AAA', 'BBB', 'CCC', 'DDD', 'EEE']); assert.deepEqual(gec({ gun: 7 }), ['AAA', 'BBB', 'CCC']);
  assert.deepEqual(gec({ kural: 'AR-M' }), ['BBB']); assert.deepEqual(gec({ durum: 'acik' }), ['AAA', 'BBB']); assert.deepEqual(gec({ durum: 'sure' }), ['EEE', 'FFF'], 'verisi biten işlem süre dolmuş sayılır'); assert.deepEqual(gec({ durum: 'hedef' }), ['DDD']);
  assert.deepEqual(gec({ vadeli: 'var' }), ['BBB']); assert.deepEqual(gec({ vadeli: 'yok' }), ['AAA', 'CCC', 'DDD', 'FFF'], 'vadeli durumu bilinmeyen (null) coin "yok" sayılmaz'); assert.deepEqual(gec({ likit: true }), ['AAA', 'DDD', 'EEE']);
  assert.deepEqual(gec({ ara: 'cc' }), ['CCC']); assert.deepEqual(gec({ ara: 'ÇINAR' }), ['CCC'], 'Türkçe büyük-küçük harf'); assert.deepEqual(gec({ ara: 'alpha_4' }), ['DDD']); assert.deepEqual(gec({ ara: 'yok-böyle' }), []);
  // sıralama: boş değer her yönde sonda; eşitlikte yeni olan önce
  const sira = (k, y, satir) => gecmisSirala(G, [k, y], satir).map((s) => s.s);
  assert.deepEqual(sira('t', -1), ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']); assert.deepEqual(sira('t', 1), ['FFF', 'EEE', 'DDD', 'CCC', 'BBB', 'AAA']); assert.deepEqual(sira('s', 1)[0], 'AAA');
  assert.deepEqual(sira('likit', -1).slice(0, 2), ['AAA', 'DDD']); assert.deepEqual(sira('likit', 1)[0], 'FFF'); assert.deepEqual(sira('tepe', -1)[0], 'DDD'); assert.deepEqual(sira('sonuc', -1)[0], 'DDD'); assert.deepEqual(sira('sonuc', 1)[0], 'CCC');
  assert.deepEqual(sira('sonuc', -1, new Map([['ALPHA_2', { defterFiyat: 20 }]]))[0], 'BBB', 'açık işlem canlı fiyatla sıralanır'); assert.deepEqual(sira('is', 1).map((x) => x[0]).join(''), 'DABEFC'); assert.deepEqual(sira('sure', -1)[0], 'EEE');
  const bosluklu = [sn({ s: 'X', tepe90: NaN, t: T - SAAT }), sn({ s: 'Y', tepe90: 0.1, t: T - 2 * SAAT }), sn({ s: 'Z', tepe90: 0.2, t: T - 3 * SAAT })];
  assert.deepEqual(gecmisSirala(bosluklu, ['tepe90', 1]).map((s) => s.s), ['Y', 'Z', 'X']); assert.deepEqual(gecmisSirala(bosluklu, ['tepe90', -1]).map((s) => s.s), ['Z', 'Y', 'X']);
  // özet: oranlar yalnız SONUÇLANAN işlemler üzerinden
  const O = ozetle(G, new Map([['ALPHA_1', { defterFiyat: 2.2 }]]));
  assert.deepEqual({ n: O.n, k1: O.k1, arm: O.arm, acik: O.acik, hedef: O.hedef, stop: O.stop, sure: O.sure, sonuclanan: O.sonuclanan, ince: O.ince, sureArti: O.sureArti, acikArti: O.acikArti }, { n: 6, k1: 5, arm: 1, acik: 2, hedef: 1, stop: 1, sure: 2, sonuclanan: 4, ince: 3, sureArti: 1, acikArti: 2 });
  assert.equal(O.isabet, 0.25); assert.equal(O.stopOran, 0.25); assert.ok(yakin(O.ortE, (-0.303 + 0.997 + 0.12 - 0.1) / 4)); assert.ok(yakin(O.medE, 0.01)); assert.ok(yakin(O.acikOrt, (0.1 + 0.05) / 2)); assert.equal(O.medLikit, (3000 + 50000) / 2);
  const bos = ozetle([], null); assert.deepEqual([bos.n, bos.isabet, bos.ortE, bos.medE, bos.acikOrt, bos.medLikit], [0, null, null, null, null, null], 'boş listede oran uydurulmaz');
  assert.equal(ozetle([G[0]], null).isabet, null, 'yalnız açık işlem varsa isabet oranı yoktur');
  // menzil: stop solda, hedef sağda, doğrusal; taşan değer uca sıkışır
  assert.ok(menzilKonum(MENZIL.stop) > 0 && menzilKonum(MENZIL.stop) < 0.06); assert.ok(menzilKonum(MENZIL.hedef) > 0.94 && menzilKonum(MENZIL.hedef) < 1); assert.ok(yakin(menzilKonum(0.35) - menzilKonum(0), menzilKonum(0.7) - menzilKonum(0.35)));
  assert.equal(menzilKonum(-0.9), 0); assert.equal(menzilKonum(5), 1); assert.equal(menzilKonum(NaN), null); assert.equal(menzilKonum(undefined), null);
  assert.deepEqual([0, 5, 24, 29, 336, 47.6, NaN].map(sureMetni), ['0 sa', '5 sa', '1 g', '1 g 5 sa', '14 g', '2 g', '–']);
  assert.deepEqual(dagilimOlcek([0.1, -0.2]), { alt: -0.4, ust: 1.1 }); assert.deepEqual(dagilimOlcek([-0.6, 0.997]), { alt: -0.65, ust: 1.1 }); assert.deepEqual(dagilimOlcek([-3, 9, NaN]), { alt: -1, ust: 1.6 }); assert.deepEqual(dagilimOlcek([]), { alt: -0.4, ust: 1.1 });
  assert.deepEqual(Object.keys(DURUM_AD).sort(), ['acik', 'bitti', 'hedef', 'stop', 'sure']);
  // panoya kopya: sekmeli, ondalık virgül; coin adındaki sekme ve satır sonu tabloyu bozmaz
  const pano = gecmisPano([G[2], sn({ s: 'K\tÖ', ad: 'satır\nsonu' })], new Map(), (t) => 'T' + t).split('\n'), bas = pano[0].split('\t');
  assert.equal(pano.length, 3); assert.equal(bas.length, 18); assert.deepEqual(bas.slice(3, 9), ['Yön', 'Kural', 'Sinyal kapanışı', 'Giriş', 'Hedef fiyatı', 'Stop fiyatı']);
  assert.deepEqual(pano[1].split('\t'), ['CCC', 'Çınar', 'ALPHA_3', 'AL', 'K1', 'T' + (T - 29 * SAAT), '2', '4', '1,4', 'Stop', '-0,303', '-0,4', '0,1', '-0,31', '3000', '0,2', '2', 'yok']); assert.equal(pano[2].split('\t').length, 18); assert.match(pano[2], /^K Ö\tsatır sonu\t/);
});

test('sinyal yönü ve düzeyleri: her sinyal AL; giriş, hedef ve stop fiyatı; tablo satırının sinyal durumu', () => {
  assert.equal(YON, 'AL', 'tarayıcı yalnız AL (alım) sinyali üretir'); assert.deepEqual(KURAL_AD, { 'AR-K1': 'K1', 'AR-M': 'AR-M' }, 'kural adı her yerde aynı yazılır');
  for (const k of ['AR-K1', 'AR-M']) { assert.ok(KURAL_UZUN[k].length > 3); assert.ok(KURAL_ACIK[k].length > 15, 'kuralın düz anlatımı var'); }
  // düzeyler: hedef girişin 2 katı, stop girişin %30 altı (sunucudaki ISLEM ile aynı)
  assert.equal(ISLEM.hedef, 1); assert.equal(ISLEM.stop, -0.3); const D = duzeyler({ c: 2 }, ISLEM);
  assert.equal(D.giris, 2); assert.equal(D.hedef, 4); assert.ok(yakin(D.stop, 1.4)); assert.deepEqual(duzeyler({ c: 2 }), D, 'varsayılan düzeyler sunucudakiyle aynı');
  assert.deepEqual(duzeyler({ c: 0 }), { giris: null, hedef: null, stop: null }); assert.deepEqual(duzeyler({ c: 10 }, { hedef: 0.5, stop: -0.1 }), { giris: 10, hedef: 15, stop: 9 });
  assert.deepEqual([1, -0.3, 0.255, NaN].map(duzeyYuzde), ['+%100', '−%30', '+%25,5', '–'], 'hedef ve stop oranı aynı biçimde yazılır');
  // satırın durumu: yeni (son kapanan saatte) · açık · son 7 günde biten · aday · yok
  const T = SON, s = (o) => ({ sT: T - SAAT, sKod: 'AR-K1', sC: 2, sIs: 'acik', defterFiyat: 2.5, ...o });
  assert.deepEqual(satirDurum(s({ sT: T }), T), { tur: 'yeni', kod: 'AR-K1', t: T, c: 2, getiri: 0.25 });
  let d = satirDurum(s({ defterFiyat: 1.8 }), T); assert.equal(d.tur, 'acik'); assert.ok(yakin(d.getiri, -0.1));
  assert.equal(satirDurum(s({ mumEski: 1 }), T).getiri, null, 'mumu geride kalan coinde canlı getiri uydurulmaz'); assert.equal(satirDurum(s({ defterFiyat: 0 }), T).getiri, null);
  assert.deepEqual(satirDurum(s({ sIs: 'hedef', sE: 0.997, sT: T - 6 * GUN }), T), { tur: 'hedef', kod: 'AR-K1', t: T - 6 * GUN, c: 2, E: 0.997 });
  assert.equal(satirDurum(s({ sIs: 'stop', sE: -0.303 }), T).tur, 'stop'); assert.equal(satirDurum(s({ sIs: 'bitti', sE: 0.1 }), T).tur, 'sure', 'verisi biten işlem süre dolmuş sayılır'); assert.equal(satirDurum(s({ sIs: 'sure' }), T).E, null);
  assert.deepEqual(satirDurum(s({ sIs: 'stop', sE: -0.303, sT: T - 7 * GUN, evren: 1, k1Kosul: 2 }), T), { tur: 'aday', kosul: 2 }, '7 günden eski biten işlem satırda durmaz; coin adaysa aday görünür');
  assert.equal(satirDurum(s({ sIs: 'acik', sT: T - 13 * GUN }), T).tur, 'acik', 'açık işlem ne kadar eski olursa olsun görünür');
  assert.deepEqual(satirDurum({ evren: 1 }, T), { tur: 'aday', kosul: 0 }); assert.deepEqual(satirDurum({}, T), { tur: 'yok' }); assert.deepEqual(satirDurum(null, T), { tur: 'yok' });
});

test('özet bölümü: sıralı listeler, piyasa genişliği, adaylar, açık ve kapanan işlemler, haftalık karne, patlama günleri, akış', () => {
  const T = SON, r = (o) => ({ id: 'ALPHA_1', s: 'A', tur: 'kripto', kapali: 0, hacim24: 1000, ...o });
  const S = [r({ id: 'a', d24: 0.3 }), r({ id: 'b', d24: -0.25, hacim24: 5 }), r({ id: 'c', d24: 0.03 }), r({ id: 'd', d24: 0 }), r({ id: 'e', d24: -0.01 }), r({ id: 'f', d24: null }), r({ id: 'g', d24: 0.03, hacim24: 9000 }), r({ id: 'h', d24: 0.9, kapali: 1 }), r({ id: 'i', d24: 0.9, tur: 'hisse' })];
  assert.deepEqual(islemGoren(S).map((x) => x.id), ['a', 'b', 'c', 'd', 'e', 'f', 'g'], 'kapalı coin ve hisse tokenı dışarıda');
  assert.deepEqual(enCok(islemGoren(S), 'd24', -1, 3).map((x) => x.id), ['a', 'g', 'c'], 'eşitlikte hacmi büyük olan önde; boş değer yok'); assert.deepEqual(enCok(islemGoren(S), 'd24', 1, 2).map((x) => x.id), ['b', 'e']);
  assert.deepEqual(enCok(islemGoren(S), 'd24', -1, 9, (x) => x.hacim24 >= 1000).map((x) => x.id), ['a', 'g', 'c', 'd', 'e']);
  // piyasa genişliği: 10 kutu, soldan sağa en çok düşenden en çok yükselene; sıfır ayrı sayılır; toplamlar tutar
  const G = degisimDagilimi(islemGoren(S));
  assert.deepEqual(G.kutular.map((k) => k.n), [1, 0, 0, 0, 1, 0, 2, 0, 0, 1]); assert.deepEqual([G.kutular[0].yon, G.kutular[0].alt, G.kutular[0].ust, G.kutular[9].yon, G.kutular[9].ust, G.kutular[4].alt, G.kutular[5].ust], [-1, 0.2, null, 1, null, 0, 0.02]);
  assert.deepEqual([G.dolu, G.sifir, G.dusen, G.yukselen, G.enCok, G.buyuk], [6, 1, 2, 3, 2, 2]); assert.equal(G.dusen + G.yukselen + G.sifir, G.dolu); assert.ok(yakin(G.medyan, 0.015)); assert.equal(degisimDagilimi([]).medyan, null); assert.equal(degisimDagilimi([]).enCok, 1);
  // eksen: en çok 4 aralık, yuvarlak adım
  assert.deepEqual([1, 4, 6, 9, 15, 64, 76, 100, 101, 330, 0, NaN].map((v) => { const e = eksen(v); return e.adim + '/' + e.ust; }), ['1/1', '1/4', '2/6', '5/10', '5/15', '20/80', '20/80', '25/100', '50/150', '100/400', '1/1', '1/1']);
  for (const v of [3, 7, 23, 64, 999]) { const e = eksen(v); assert.ok(e.ust >= v && e.ust / e.adim <= 4 && Number.isInteger(e.adim)); }
  // adaylar: evrende, K1 tutmuyor, açık AL işlemi yok; yakınlık = iki koşulun tutma oranının çarpımı
  const A = adaylar([r({ id: 'p', evren: 1, k1: 0, tepe90: 0.5, vk72: 3 }), r({ id: 'q', evren: 1, k1: 0, tepe90: 0.2, vk72: 0.75 }), r({ id: 'x', evren: 1, k1: 1, tepe90: 0.2, vk72: 3 }), r({ id: 'y', evren: 1, k1: 0, tepe90: 0.2, vk72: 1.4, sIs: 'acik' }), r({ id: 'z', evren: 0, tepe90: 0.2, vk72: 1.4 }), r({ id: 'w', evren: 1, k1: 0, tepe90: 0.25, vk72: 1.2, hacim24: 9e6 })]);
  assert.deepEqual(A.map((a) => a.r.id), ['w', 'p', 'q']); assert.deepEqual([A[0].fiyatTamam, A[0].hacimTamam, A[1].fiyatTamam, A[1].hacimTamam, A[2].fiyatTamam, A[2].hacimTamam], [true, false, false, true, true, false]);
  assert.ok(yakin(A[0].yakinlik, 0.8) && yakin(A[1].yakinlik, 0.5) && yakin(A[2].yakinlik, 0.5)); assert.ok(A.every((a) => a.fiyat <= 1 && a.hacim <= 1));
  assert.deepEqual(k1Esik([['tepe90', '<=', 0.3], ['lv3g', '>=', Math.log(2)]]), { tepe: 0.3, hacim: 2 }); assert.deepEqual(k1Esik(null), { tepe: 0.25, hacim: 1.5 }); assert.deepEqual(k1Esik([['baska', '>=', 1]]), { tepe: 0.25, hacim: 1.5 });
  // sinyaller: açık işlemler, tekilleme, son kapananlar, haftalık karne
  const sn = (o) => ({ id: 'ALPHA_1', s: 'AAA', kod: 'AR-K1', t: T, c: 2, tepe: 1.1, dip: 0.95, simdi: 1.05, saat: 0, is: 'acik', E: 0.047, isSaat: 0, likit: 50000, ...o });
  const L = [sn({ id: 'A1', t: T - SAAT }), sn({ id: 'A1', t: T - SAAT, kod: 'AR-M' }), sn({ id: 'A2', t: T - 2 * GUN, simdi: 1.4 }), sn({ id: 'A3', t: T - 9 * GUN, is: 'stop', E: -0.303, isSaat: 24 }), sn({ id: 'A4', t: T - 20 * GUN, is: 'hedef', E: 0.997, isSaat: 48 }), sn({ id: 'A5', t: T - 44 * GUN, is: 'sure', E: 0.1, isSaat: 336, likit: 100 }), sn({ id: 'A6', t: T - 20 * GUN, is: 'bitti', E: -0.05, isSaat: 400 })];
  const acik = acikIslemler(L, new Map([['A1', { defterFiyat: 1.6 }]])); assert.deepEqual(acik.map((x) => x.s.id), ['A2', 'A1', 'A1']); assert.ok(yakin(acik[0].getiri, 0.4) && yakin(acik[1].getiri, -0.2)); assert.deepEqual(acikIslemler(L, null, 1).map((x) => x.s.id), ['A1', 'A1', 'A2']);
  const tek = tekille(acik, (x) => x.s); assert.deepEqual(tek.map((t) => [t.x.s.id, t.kodlar.join('+')]), [['A2', 'AR-K1'], ['A1', 'AR-K1+AR-M']], 'aynı coinde aynı mumda iki kural tek satır; sıra korunur'); assert.deepEqual(tekille([]).length, 0);
  const kap = sonKapananlar(L, 3); assert.deepEqual(kap.map((x) => [x.s.id, x.bitis]), [['A6', T - 20 * GUN + SAAT + 400 * SAAT], ['A3', T - 9 * GUN + SAAT + 24 * SAAT], ['A4', T - 20 * GUN + SAAT + 48 * SAAT]], 'bitiş anına göre yeniden eskiye; açık işlemler yok'); assert.equal(sonKapananlar(L, 99).length, 4);
  const H = haftalik(L, T, 45); assert.equal(H.length, 7); assert.deepEqual(H.map((h) => h.gun), [3, 7, 7, 7, 7, 7, 7]); assert.deepEqual(H.map((h) => h.n), [1, 0, 0, 0, 2, 1, 3]); assert.equal(H.reduce((t, h) => t + h.n, 0), L.length, 'sütunların toplamı dönemin toplamı');
  assert.deepEqual([H[6].acik, H[5].stop, H[4].hedef, H[4].sure, H[0].sure], [3, 1, 1, 1, 1]); assert.ok(H.every((h, i) => !i || h.bas === H[i - 1].bit)); assert.equal(H[6].bit, T + SAAT); assert.equal(haftalik([sn({ t: T - 50 * GUN })], T, 45).reduce((t, h) => t + h.n, 0), 0, 'dönemden eski sinyal sayılmaz');
  const K = kuralKarne(L, null); assert.deepEqual(K.map((k) => [k.kod, k.n, k.acik, k.hedef, k.stop, k.sure]), [['AR-K1', 6, 2, 1, 1, 2], ['AR-M', 1, 1, 0, 0, 0], [null, 7, 3, 1, 1, 2]]); assert.equal(K[2].ince, 1); assert.equal(K[2].isabet, 0.25);
  // patlama günleri: bugün dahil 14 sütun, eskiden yeniye; pencere dışındaki başlangıç sayılmaz
  const su = T + 5 * SAAT, P = pompaGunleri([['x', su - SAAT], ['y', su - 3 * GUN], ['z', su - 3 * GUN + 60], ['w', su - 20 * GUN]], su, 14);
  assert.equal(P.length, 14); assert.ok(P.every((g, i) => !i || g.t === P[i - 1].t + GUN)); assert.equal(P[13].t, Math.floor(su / GUN) * GUN); assert.equal(P.reduce((t, g) => t + g.n, 0), 3); assert.equal(P[13].n + P[12].n, 1); assert.deepEqual(P.find((g) => g.n === 2).idler, ['y', 'z']); assert.equal(pompaGunleri(null, su).length, 14);
  // akış: gerçek AL sinyalleri kapanış anıyla girer; sunucunun "koşul sağlandı" olayları alınmaz; yeniden eskiye
  const O = akisBirlestir([{ tur: 'k1', an: T + 9, no: 1 }, { tur: 'arm', an: T + 9, no: 2 }, { tur: 'hacim', id: 'h', an: T + SAAT, no: 3 }, { tur: 'yukari', id: 'u', an: T - 5, no: 4 }], [{ tur: 'tarama', id: 't', an: T + 2 * SAAT, yerel: 1 }], [L[0], L[2]], 10);
  assert.deepEqual(O.map((o) => o.tur), ['tarama', 'hacim', 'al', 'yukari', 'al']); assert.deepEqual([O[2].id, O[2].an, O[2].fiyat, O[2].kod, O[2].anahtar], ['A1', T, 2, 'AR-K1', 'A1|AR-K1|' + (T - SAAT)]); assert.equal(akisBirlestir(null, null, null).length, 0); assert.equal(akisBirlestir([], [], L, 2).length, 2);
});

// ───────────────────────────── anlık görüntü geçmişi ─────────────────────────────
test('Halka: dakikalık değişimler istenen ana en yakın görüntüden; liste aralığı 55 ile 80 saniye arasında oynasa da 1 dk dolar', () => {
  for (const adim of [55, 59, 60, 61, 65, 80]) {
    const h = new Halka(); let t = 1000;
    for (let i = 0; i < 70; i++) { assert.equal(h.ekle(t, [{ id: 'A', fiyat: 100 + i, hacim24: 1e6 + i * 1000, islem24: 1000 + i }, { id: 'B', fiyat: null, hacim24: null, islem24: null }]), true); t += adim; }
    const f = h.farklar('A'), son = 169, k = (sn) => Math.round(sn / adim);
    assert.ok(yakin(f.dk1, son / (son - 1) - 1), `aralık ${adim}: 1 dk bir önceki görüntüye göre`);
    assert.ok(yakin(f.dk5, son / (son - k(300)) - 1), `aralık ${adim}: 5 dk`); assert.ok(yakin(f.dk15, son / (son - k(900)) - 1)); assert.ok(yakin(f.dk60, son / (son - k(3600)) - 1));
    const sure = k(300) * adim, net = k(300) * 1000 * (300 / sure); assert.ok(yakin(f.hacim5, net)); assert.ok(yakin(f.ivme5, net / ((1e6 + 69000) / 288)));
    assert.ok(yakin(f.islemIvme5, (k(300) * (300 / sure)) / (1069 / 288)));
    assert.deepEqual(h.farklar('B'), { dk1: null, dk5: null, dk15: null, dk60: null, ivme5: null, islemIvme5: null, hacim5: null }, 'fiyatı olmayan coin');
    assert.deepEqual(h.farklar('yok'), h.farklar('B'));
  }
  const h = new Halka(); assert.equal(h.sonAn, 0); assert.equal(h.farklar('A').dk1, null); h.ekle(1000, [{ id: 'A', fiyat: 1, hacim24: 5e5, islem24: 50 }]);
  assert.equal(h.ekle(1000, []), false, 'aynı ya da eski zamanlı görüntü alınmaz'); assert.equal(h.ekle(900, []), false); assert.equal(h.farklar('A').dk1, null, 'tek görüntüyle değişim yok');
  h.ekle(1300, [{ id: 'A', fiyat: 1.1, hacim24: 4e5, islem24: 60 }]);
  assert.equal(h.farklar('A').dk1, null, '5 dakikalık boşlukta 1 dk uydurulmaz'); assert.ok(yakin(h.farklar('A').dk5, 0.1)); assert.equal(h.farklar('A').hacim5, 0, '24 saatlik hacim düştüyse net ek 0'); assert.equal(h.farklar('A').islemIvme5, null, 'işlem sayısı 100 altındaysa ivme hesaplanmaz');
  const u = new Halka(600); for (let t = 0; t <= 3000; t += 60) u.ekle(t + 1, []); assert.ok(u.G[0].an >= 3001 - 600 - 60 && u.G.length <= 12, 'eski görüntüler atılır');
});

// ───────────────────────────── satır ─────────────────────────────
const LISTE = (o = {}) => ({ id: 'ALPHA_1', s: 'AAA', ad: 'A Coin', zincir: 'BSC', adres: '0xa', bas: SON - 400 * GUN, fiyat: 1.02, d24: 3.5, yuksek24: 1.1, dusuk24: 0.9, hacim24: 250000, islem24: 5000, likidite: 80000, mcap: 4e6, fdv: 8e6, toplamArz: 1e9, dolasimArz: 5e8, dolasim: 0.5, sahip: 900, kapali: 0, cex: 0, hisse: 0, sicak: 0, carpan: 2, airdrop: 0, tge: 0, skor: 5, ...o });

test('satır: liste fiyatı ile emir defteri fiyatı karıştırılmaz; saat içi, zirve ve dip emir defterinden; fark ayrı verilir', () => {
  const C = evrenUret(), B = baglamKur(C, null, SON - 60 * GUN), A = C[0], H = coinHesapla({ id: A.id, bas: A.bas }, A.D, B, KURAL), g = H.g;
  const acik = [SON + SAAT, g.c, g.c * 1.03, g.c * 0.97, g.c * 1.02, (g.medHacim / 24) * 2, 9], L = LISTE({ fiyat: g.c * 1.2 });
  const r = satirYap(L, { parite: 'USDT', vadeli: 0, H, acik, F: { dk5: 0.012345678, ivme5: 3.3333333 }, simdi: SON + SAAT + 1800, mumAn: SON + SAAT + 1800, sonSaat: SON });
  assert.equal(r.fiyat, g.c * 1.2); assert.equal(r.defterFiyat, acik[4]); assert.equal(r.defterCanli, 1);
  assert.ok(yakin(r.saatIci, 0.02, 1e-4), 'saat içi = yarım mumun son fiyatı ÷ son kapanış − 1 (liste fiyatından bağımsız)');
  assert.ok(yakin(r.fark, (g.c * 1.2) / acik[4] - 1, 1e-4), 'defter farkı = liste ÷ emir defteri − 1');
  assert.ok(yakin(r.zirveOran, acik[4] / Math.max(g.y90, acik[2]), 1e-4)); assert.ok(yakin(r.dipOran, acik[4] / Math.min(g.d30, acik[3]), 1e-4)); assert.ok(r.zirveOran <= 1 && r.dipOran >= 1);
  assert.ok(yakin(r.hiz, 4, 1e-3), 'yarım saatte olağanın 2 saatlik hacmi → hız 4'); assert.equal(r.acikIslem, 9);
  assert.equal(r.d24, 0.035, 'liste yüzdesi orana çevrilir'); assert.equal(r.tur, 'kripto'); assert.equal(r.mum, 1); assert.equal(r.mumT, SON); assert.equal(r.mumC, g.c);
  assert.equal(r.evren, 1); assert.equal(r.evrenEksik, ''); assert.equal(r.k1, 1); assert.equal(r.k1Kosul, 3); assert.equal(r.k1T, H.sinyal.filter((s) => s.kod === 'AR-K1').pop().t);
  assert.ok(yakin(r.vk72, g.vk72, 1e-4) && yakin(r.tepe90, g.tepe90, 1e-4)); assert.equal(r.dk5, 0.012346); assert.equal(r.ivme5, 3.333);
  assert.ok(yakin(r.konum24, (g.c * 1.2 - 0.9) / 0.2 > 1 ? 1 : (g.c * 1.2 - 0.9) / 0.2, 1e-3)); assert.equal(r.hl, 3.125); assert.equal(r.islemBoy24, 50);
  // ilk 10 dakikada hız payı 10 dakika sayılır; yarım mum yoksa saat içi ve hız boş, emir defteri fiyatı son kapanıştır
  assert.ok(yakin(satirYap(L, { H, acik, simdi: SON + SAAT + 60, mumAn: SON + SAAT + 60, sonSaat: SON }).hiz, 12, 1e-3));
  const y = satirYap(L, { H, acik: null, simdi: SON + SAAT + 60, mumAn: SON + SAAT + 60, sonSaat: SON });
  assert.equal(y.saatIci, undefined); assert.equal(y.hiz, undefined); assert.equal(y.defterFiyat, g.c); assert.equal(y.defterCanli, 0); assert.ok(yakin(y.zirveOran, g.tepe90, 1e-4)); assert.ok(yakin(y.fark, 0.2, 1e-4));
  // başka bir saate ait (bayat) yarım mum kullanılmaz
  assert.equal(satirYap(L, { H, acik: [SON, 1, 1, 1, 1, 5, 1], simdi: SON + SAAT + 60, mumAn: SON + SAAT + 60, sonSaat: SON }).defterCanli, 0);
  // bütün sayılar sonlu ya da null: JSON'a NaN ve Infinity gitmez
  for (const [k, v] of Object.entries(r)) assert.ok(v === null || typeof v !== 'number' || Number.isFinite(v), k + ' sonlu değil');
  assert.doesNotMatch(JSON.stringify(r), /NaN|Infinity/);
});

test('satır: mumu olmayan, mumu bayat ve yeni listelenen coinler', () => {
  const C = evrenUret(), B = baglamKur(C, null, SON - 60 * GUN);
  const hisse = satirYap(LISTE({ hisse: 1, fiyat: null, d24: null, hacim24: null, likidite: null, mcap: null }), { simdi: SON + SAAT, sonSaat: SON });
  assert.equal(hisse.tur, 'hisse'); assert.equal(hisse.mum, 0); assert.equal(hisse.d24, null); assert.equal(hisse.hl, null); assert.equal(hisse.konum24, null); assert.equal(hisse.evren, undefined); assert.equal(hisse.vadeli, null);
  // emir defteri kapanmış: son mum 48 saatten eski → izler gösterilmez
  const A = C[0], H = coinHesapla({ id: A.id, bas: A.bas }, A.D, B, KURAL), eski = satirYap(LISTE(), { H, simdi: SON + 60 * SAAT, sonSaat: SON + 49 * SAAT });
  assert.equal(eski.mum, 0); assert.equal(eski.mumEski, 1); assert.equal(eski.mumT, SON); assert.equal(eski.k1, undefined); assert.equal(eski.vk72, undefined); assert.equal(eski.defterFiyat, undefined);
  assert.equal(satirYap(LISTE(), { H, simdi: SON + 60 * SAAT, sonSaat: SON + 48 * SAAT }).mum, 1, 'tam 48 saat: hâlâ gösterilir');
  // satırdaki "son sinyal" izi (k1T / armT) yalnız son 7 günün sinyalidir; daha eskisi Geçmiş sinyaller bölümündedir
  const izli = (gun, kod = 'AR-K1') => satirYap(LISTE(), { H: { ...H, sinyal: [{ kod, t: SON - gun * GUN, c: 1.5 }] }, simdi: SON + SAAT, sonSaat: SON });
  assert.equal(izli(6).k1T, SON - 6 * GUN); assert.equal(izli(6).k1C, 1.5); assert.equal(izli(7).k1T, undefined, 'tam 7 gün: soğuma bitti'); assert.equal(izli(30).k1T, undefined); assert.equal(izli(2, 'AR-M').armT, SON - 2 * GUN); assert.equal(izli(2, 'AR-M').k1T, undefined);
  // satırın sinyal durumu (sT, sKod, sC, sIs, sE, sAcik): açık işlem varsa en yenisi; yoksa son 7 günün son sinyali; daha eskisi yok
  const sinyalli = (L2) => satirYap(LISTE(), { H: { ...H, sinyal: L2 }, simdi: SON + SAAT, sonSaat: SON });
  let q = sinyalli([{ kod: 'AR-K1', t: SON - 10 * GUN, c: 1.5, is: 'acik', E: 0.1 }, { kod: 'AR-M', t: SON - 2 * GUN, c: 2, is: 'stop', E: -0.303 }]);
  assert.deepEqual([q.sT, q.sKod, q.sC, q.sIs, q.sE, q.sAcik], [SON - 10 * GUN, 'AR-K1', 1.5, 'acik', 0.1, 1], 'açık işlem, daha yeni kapanmış sinyalin önüne geçer');
  q = sinyalli([{ kod: 'AR-K1', t: SON - 3 * GUN, c: 1.5, is: 'acik', E: 0 }, { kod: 'AR-M', t: SON - GUN, c: 2, is: 'acik', E: 0 }]); assert.deepEqual([q.sT, q.sKod, q.sAcik], [SON - GUN, 'AR-M', 2], 'iki açık işlemden yenisi');
  q = sinyalli([{ kod: 'AR-K1', t: SON - 6 * GUN, c: 1.5, is: 'hedef', E: 0.997 }]); assert.deepEqual([q.sT, q.sIs, q.sE, q.sAcik], [SON - 6 * GUN, 'hedef', 0.997, undefined]);
  assert.equal(sinyalli([{ kod: 'AR-K1', t: SON - 8 * GUN, c: 1.5, is: 'stop', E: -0.303 }]).sT, undefined, '7 günden eski, bitmiş işlem satırda görünmez'); assert.equal(sinyalli([]).sT, undefined);
  // 20 günlük coin: evren dışı, nedeni mum ve hacim medyanı
  const D4 = C[3], H4 = coinHesapla({ id: D4.id, bas: D4.bas }, D4.D, B, KURAL), y = satirYap(LISTE({ id: 'ALPHA_4', bas: D4.bas }), { H: H4, simdi: SON + SAAT, sonSaat: SON });
  assert.equal(y.evren, 0); assert.ok(y.evrenEksik.split(',').includes('mum')); assert.equal(y.k1, 0); assert.equal(y.arm, null); assert.equal(y.vk72, null); assert.ok(Number.isFinite(y.tepe90)); assert.ok(yakin(y.yas, 20, 0.01));
  const O = ozetYap([hisse, eski, y, satirYap(LISTE({ id: 'k', kapali: 1 }), {}), satirYap(LISTE({ id: 'z', d24: -2 }), { H, simdi: SON + SAAT, sonSaat: SON })]);
  assert.deepEqual({ coin: O.coin, mumlu: O.mumlu, hisse: O.hisse, kapali: O.kapali, yukselen: O.yukselen, dusen: O.dusen, evren: O.evren, k1: O.k1 }, { coin: 3, mumlu: 2, hisse: 1, kapali: 1, yukselen: 2, dusen: 1, evren: 1, k1: 1 });
  assert.equal(O.hacim24, 750000); assert.equal(O.medyan24, 0.035);
  const kv = kivilcim(A.D); assert.equal(kv.length, 42); assert.equal(kv[41], +A.D.c[A.D.say - 1].toPrecision(4)); assert.equal(kv[40], +A.D.c[A.D.say - 5].toPrecision(4)); assert.deepEqual(kivilcim(dizi(A.R.slice(0, 6)).gorunum()).length, 2);
});

test('olaylar: ilk açılışta ve mum yeni gelmediyse "yeni sağlandı" denmez; eşikler ve soğumalar', () => {
  const a = { id: 'X', s: 'XX', fiyat: 1, kapali: 0, cex: 0, sicak: 0, carpan: 1, mumT: SON - SAAT, k1: 0, armGecti: 0, vk1: 1, mhacim24: 5000, vk72: 1 }, an = SON + SAAT + 5;
  const b = { ...a, mumT: SON, k1: 1, armGecti: 1, vk1: 7.25, vk72: 2, arm: -0.5 };
  assert.deepEqual(olayUret(null, a, {}, an, false).map((o) => o.tur), ['yeni']); assert.deepEqual(olayUret(null, a, {}, an, true), [], 'ilk listede herkes "yeni" değildir');
  assert.deepEqual(olayUret(a, b, {}, an, false).map((o) => o.tur), ['k1', 'arm', 'hacim']); assert.match(olayUret(a, b, {}, an, false)[2].metin, /7,3 katı|7,2 katı/);
  assert.deepEqual(olayUret(a, b, {}, an, true), [], 'panel yeni açıldıysa geçmiş bilinmez');
  assert.deepEqual(olayUret({ ...a, mumT: SON }, b, {}, an, false), [], 'aynı mum: yeni kapanış yok');
  assert.deepEqual(olayUret({ ...a, mumT: undefined }, b, {}, an, false), [], 'önceki satırda mum yoktu (veri yeni indi)');
  assert.deepEqual(olayUret({ ...a, k1: 1, armGecti: 1 }, b, {}, an, false).map((o) => o.tur), ['hacim'], 'zaten sağlanıyordu');
  assert.deepEqual(olayUret(a, { ...b, k1: 0, armGecti: 0, mhacim24: OLAY_ESIK.hacimUsd - 1 }, {}, an, false), [], 'günlük hacmi 2 bin doların altındaki coinde hacim olayı yok');
  const d = {}; assert.equal(olayUret(a, b, d, an, false).length, 3); assert.deepEqual(olayUret({ ...b, mumT: SON, k1: 1, armGecti: 1 }, { ...b, mumT: SON + SAAT }, d, an + SAAT, false), [], 'hacim olayı 3 saat soğur');
  assert.equal(olayUret({ ...b, k1: 1, armGecti: 1 }, { ...b, mumT: SON + 3 * SAAT }, d, an + 3 * SAAT, false).length, 1);
  // canlı olaylar: ivme ve 5 dakikalık fiyat hareketi (ilk açılışta da üretilir, kendi soğumalarıyla)
  const c = { ...a, ivme5: 9, hacim5: 6000, dk5: 0.07 }, e = {};
  assert.deepEqual(olayUret(a, c, e, an, true).map((o) => o.tur), ['ivme', 'yukari']); assert.deepEqual(olayUret(a, c, e, an + 600, false), []);
  assert.deepEqual(olayUret(a, c, e, an + OLAY_ESIK.fiyatSog, false).map((o) => o.tur), ['yukari']); assert.deepEqual(olayUret(a, { ...c, dk5: -0.0601 }, {}, an, false).map((o) => o.tur), ['ivme', 'asagi']);
  assert.deepEqual(olayUret(a, { ...c, hacim5: 4999, dk5: 0.0599 }, {}, an, false), [], 'eşik altı');
  assert.deepEqual(olayUret(a, { ...a, kapali: 1, cex: 1, sicak: 1, carpan: 4 }, {}, an, false).map((o) => o.tur), ['kapandi', 'cex', 'sicak', 'carpan']);
  assert.deepEqual(olayUret({ ...a, carpan: null }, { ...a, carpan: 2 }, {}, an, false), []);
});

// ───────────────────────────── Binance istemcisi ─────────────────────────────
/** sahte fetch: yanit(url, secenek) → { durum, govde, baslik } ; çağrılar kaydedilir */
function sahteGetir(yanit) {
  const cagri = [];
  const getir = async (url, o) => { cagri.push({ url, baslik: o.headers, an: Date.now() }); const y = await yanit(url, o, cagri.length); if (y instanceof Error) throw y; const B = new Map(Object.entries(y.baslik || {}).map(([k, v]) => [k.toLowerCase(), String(v)])); return { status: y.durum || 200, headers: { get: (k) => B.get(k.toLowerCase()) ?? null }, json: async () => { if (y.govde === undefined) throw new Error('JSON değil'); return y.govde; }, arrayBuffer: async () => new ArrayBuffer(0) }; };
  return { getir, cagri };
}

test('Kuyruk: istekleri aralıkla ve öncelik sırasıyla gönderir; yalnız okur; hata fırlatmaz', async () => {
  const { getir, cagri } = sahteGetir((url) => (url.endsWith('/bozuk') ? { durum: 200 } : url.endsWith('/500') ? { durum: 503, govde: {} } : url.endsWith('/ag') ? new Error('bağlantı yok') : { govde: { ok: 1, url } }));
  const k = new Kuyruk({ ad: 'deneme', hiz: 50, getir });
  const S = []; await Promise.all([['a', 4], ['b', 2], ['c', 0], ['d', 2], ['e', 1]].map(([ad, oncelik]) => k.istek('https://x/' + ad, { oncelik }).then((r) => { S.push(ad); assert.equal(r.ok, true); })));
  assert.deepEqual(cagri.map((c) => c.url.slice(-1)), ['a', 'c', 'e', 'b', 'd'], 'ilk istek hemen gider; kalanlar öncelik sırasıyla');
  for (let i = 1; i < cagri.length; i++) assert.ok(cagri[i].an - cagri[i - 1].an >= 15, 'aralık en az 1000/hız ms (zamanlayıcı payıyla)');
  assert.ok(cagri.every((c) => c.baslik['User-Agent'] && !Object.keys(c.baslik).some((b) => /key|auth|sign/i.test(b))), 'anahtar ya da imza başlığı yok');
  assert.deepEqual(await k.istek('https://x/bozuk', { deneme: 0 }).then((r) => [r.ok, /JSON/.test(r.hata)]), [false, true]);
  assert.deepEqual(await k.istek('https://x/500', { deneme: 0 }).then((r) => [r.ok, r.durum]), [false, 503]);
  assert.deepEqual(await k.istek('https://x/ag', { deneme: 0 }).then((r) => [r.ok, r.durum]), [false, 0]);
  const d = k.durum(); assert.equal(d.toplam, 8); assert.equal(d.hata, 3); assert.equal(d.bekleyen, 0); assert.equal(d.dakikada, 8); assert.equal(d.durak, 0); assert.equal(d.engel, null); assert.ok(d.sonHata);
  // boşaltma: bekleyen işler "iptal" ile döner
  const y = new Kuyruk({ hiz: 1, getir }); y.istek('https://x/1'); const p2 = y.istek('https://x/2', { oncelik: 3 }); y.bosalt(0); assert.deepEqual(await p2, { ok: false, durum: 0, hata: 'iptal' });
});

test('Kuyruk: hız sınırında (429) herkes durur ve istek yeniden denenir; konum engelinde (451) başka adres DENENMEZ', async () => {
  let n = 0; const a = sahteGetir(() => (++n === 1 ? { durum: 429, baslik: { 'Retry-After': '1' }, govde: {} } : { govde: { tamam: n } }));
  const k = new Kuyruk({ ad: 'A', hiz: 100, getir: a.getir }), t0 = Date.now(), [r1, r2] = await Promise.all([k.istek('https://x/1'), k.istek('https://x/2')]);
  assert.equal(r1.ok, true); assert.equal(r2.ok, true); assert.ok(Date.now() - t0 >= 950, 'Retry-After kadar beklendi'); assert.equal(a.cagri.length, 3); assert.equal(a.cagri[1].url, 'https://x/1', 'sınıra takılan istek önce yeniden denenir');
  assert.ok(a.cagri[1].an - a.cagri[0].an >= 950, 'bekleme sırasında başka istek gitmedi'); assert.equal(k.durum().sinir, 1);
  const b = sahteGetir(() => ({ durum: 451, govde: {} })), v = new Kuyruk({ ad: 'V', hiz: 100, getir: b.getir });
  const s = await Promise.all([v.istek(VADELI + '/fapi/v1/exchangeInfo'), v.istek(VADELI + '/fapi/v1/premiumIndex'), v.istek(VADELI + '/fapi/v1/ticker/24hr')]);
  assert.ok(s.every((r) => r.ok === false)); assert.equal(s[0].durum, 451); assert.match(s[0].hata, /konumdan erişime kapalı/);
  assert.equal(b.cagri.length, 1, 'engelden sonra kuyruktaki istekler gönderilmedi');
  assert.deepEqual(await v.istek(VADELI + '/fapi/v1/exchangeInfo'), { ok: false, durum: 451, hata: 'bu konumdan erişime kapalı (HTTP 451)' }); assert.equal(b.cagri.length, 1, 'engel sürerken ağa çıkılmaz');
  assert.match(v.durum().engel, /451/);
});

test('Binance: yalnız iki resmi adres; liste ETag ile sorulur ve veri yaşı Age başlığından; mum, özet, tahta, işlem ayrıştırması', async () => {
  const an = { ms: (SON + SAAT + 600) * 1000 };
  const kl = (t, c) => [String(t * 1000), '1', '1.1', '0.9', String(c), '10', String((t + SAAT) * 1000 - 1), '12.5', '4', '0', '0', '0'];
  const { getir, cagri } = sahteGetir((url, o) => {
    const u = new URL(url), q = u.searchParams, sar = (data) => ({ govde: { code: '000000', success: true, data } });
    if (u.pathname.endsWith('/token/list')) return o.headers['If-None-Match'] === 'W/"e1"' ? { durum: 304 } : { ...sar([{ alphaId: 'ALPHA_1', symbol: 'AAA', price: '1.5', volume24h: '10' }]), baslik: { ETag: 'W/"e1"', Age: '41', Date: 'Thu, 17 Dec 2026 21:17:54 GMT' } };
    if (u.pathname.endsWith('/get-exchange-info')) return sar({ symbols: [{ baseAsset: 'ALPHA_1', quoteAsset: 'USDT', status: 'TRADING' }] });
    if (u.pathname.endsWith('/klines')) return q.get('symbol') === 'ALPHA_1USDT' ? sar([kl(SON - SAAT, 1.01), kl(SON, 1.02), kl(SON + SAAT, 1.03)]) : { govde: { code: '-1121', message: 'Invalid symbol.' } };
    if (u.pathname.endsWith('/ticker')) return sar({ lastPrice: '1.03', openPrice: '1', highPrice: '1.1', lowPrice: '0.9', priceChangePercent: '3.0', quoteVolume: '5000', volume: '4900', count: '77', weightedAvgPrice: '1.02', closeTime: 1797541800000 });
    if (u.pathname.endsWith('/book-ticker')) return sar({ bidPrice: '1.02', bidQty: '10', askPrice: '1.04', askQty: '5', time: 1797541800000 });
    if (u.pathname.endsWith('/agg-trades')) return sar([{ T: 1, p: '1.0', q: '2' }, { T: 2, p: '1.03', q: '10' }, { T: 3, p: '0', q: '1' }]);
    return { durum: 404, govde: { code: '404' } };
  });
  const bn = new Binance({ getir, hiz: 200, simdi: () => an.ms });
  const l = await bn.liste(); assert.equal(l.ok, true); assert.equal(l.coinler[0].fiyat, 1.5); assert.equal(l.veriAn, SON + SAAT + 600 - 41, 'veri anı = yanıtın alındığı an − Age (Date başlığı kullanılmaz)');
  assert.deepEqual(await bn.liste(), { ok: true, degismedi: true }); assert.equal(cagri[1].baslik['If-None-Match'], 'W/"e1"');
  assert.equal((await bn.pariteler()).pariteler.get('ALPHA_1').USDT, 'TRADING');
  const m = await bn.mumlar('ALPHA_1', 'USDT', { limit: 3, bas: (SON - SAAT) * 1000 }); assert.equal(m.ok, true); assert.equal(m.adet, 3); assert.deepEqual(m.kapali.map((x) => x[0]), [SON - SAAT, SON]); assert.deepEqual(m.acik, [SON + SAAT, 1, 1.1, 0.9, 1.03, 12.5, 4]); assert.equal(m.an, SON + SAAT + 600);
  assert.match(cagri[cagri.length - 1].url, /symbol=ALPHA_1USDT&interval=1h&limit=3&startTime=\d+$/);
  const yok = await bn.mumlar('ALPHA_2', 'USDT'); assert.equal(yok.ok, false); assert.equal(yok.yok, true);
  assert.deepEqual((await bn.ozet24('ALPHA_1', 'USDT')).ozet, { son: 1.03, acilis: 1, yuksek: 1.1, dusuk: 0.9, degisim: 0.03, hacim: 5000, adet: 4900, islem: 77, ortFiyat: 1.02, an: 1797541800 });
  const t = (await bn.tahta('ALPHA_1', 'USDT')).tahta; assert.equal(t.alis, 1.02); assert.equal(t.satis, 1.04); assert.ok(yakin(t.makas, 0.02 / 1.03));
  assert.deepEqual((await bn.islemler('ALPHA_1', 'USDT', 3)).islemler, [{ t: 2, fiyat: 1.03, adet: 10, usd: 10.3 }, { t: 1, fiyat: 1, adet: 2, usd: 2 }], 'yeniden eskiye; sıfır fiyatlı kayıt atılır');
  assert.ok(cagri.every((c) => c.url.startsWith(ALPHA + '/')), 'Alpha istekleri yalnız resmi adrese');
  assert.equal(ALPHA, 'https://www.binance.com/bapi/defi/v1/public'); assert.equal(VADELI, 'https://fapi.binance.com');
});

test('vadeli: resmi uç 451 verince başka adres denenmez; kontrat süzgeci depodaki listeyle aynı; fonlama ve özet ayrıştırması', async () => {
  const { getir, cagri } = sahteGetir(() => ({ durum: 451, govde: { code: 0, msg: 'restricted location' } })), bn = new Binance({ getir });
  const r = await bn.vadeliListe(); assert.equal(r.ok, false); assert.equal(r.durum, 451);
  assert.equal((await bn.vadeliOzet()).ok, false); assert.equal((await bn.btcMum()).ok, false);
  assert.deepEqual(cagri.map((c) => c.url), [VADELI + '/fapi/v1/exchangeInfo'], 'tek istek, tek adres');
  const bilgi = { symbols: [
    { symbol: 'POWERUSDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'TRADING', onboardDate: 1765000000000 },
    { symbol: '1000PEPEUSDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'TRADING', onboardDate: 1 },
    { symbol: 'PEPEUSDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'SETTLING', onboardDate: 2 },
    { symbol: 'USDCUSDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'TRADING' },
    { symbol: 'BTCUSDT_270326', contractType: 'CURRENT_QUARTER', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'TRADING' },
    { symbol: 'BTCUSDC', contractType: 'PERPETUAL', quoteAsset: 'USDC', underlyingType: 'COIN', status: 'TRADING' },
    { symbol: 'DEFIUSDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'INDEX', status: 'TRADING' },
  ] };
  const M = vadeliListeCoz(bilgi); assert.deepEqual([...M.keys()].sort(), ['PEPE', 'POWER']); assert.deepEqual(M.get('POWER'), { s: 'POWERUSDT', durum: 'TRADING', bas: 1765000000 }); assert.equal(M.get('PEPE').s, '1000PEPEUSDT', 'işlem gören kontrat yeğlenir');
  assert.deepEqual(vadeliListeCoz(null).size, 0);
  const Y = vadeliYerelCoz([{ s: 'POWERUSDT', durum: 'TRADING', bas: 5 }, { s: '1000SATSUSDT', durum: 'TRADING' }, null, {}]); assert.deepEqual([...Y.keys()], ['POWER', 'SATS']); assert.equal(vadeliYerelCoz('x').size, 0);
  const O = vadeliOzetCoz([{ symbol: 'POWERUSDT', lastFundingRate: '0.00010000', markPrice: '0.1281', nextFundingTime: 1797552000000 }, { symbol: 'X', lastFundingRate: '' }], [{ symbol: 'POWERUSDT', quoteVolume: '12345678.9', priceChangePercent: '-4.5' }]);
  assert.deepEqual(O.get('POWERUSDT'), { fon: 0.0001, sonrakiFon: 1797552000, isaret: 0.1281, hacim24: 12345678.9, d24: -0.045 }); assert.equal(O.get('X').fon, null);
  // resmi uç açıkken: BTC mumları 792'den azsa bağlam kurulmaz
  const kl = (t) => [t * 1000, '90000', '90500', '89500', '90100', '10', (t + SAAT) * 1000 - 1, '900000', '50'];
  const acik = sahteGetir((url) => (url.includes('exchangeInfo') ? { govde: bilgi } : url.includes('klines') ? { govde: Array.from({ length: 800 }, (_, i) => kl(SON - (799 - i) * SAAT)) } : { govde: [] }));
  const b2 = new Binance({ getir: acik.getir, simdi: () => (SON + SAAT + 5) * 1000 }); assert.equal((await b2.vadeliListe()).kontratlar.size, 2); const btc = await b2.btcMum(); assert.equal(btc.ok, true); assert.equal(btc.kapali.length, 800);
  const b3 = new Binance({ getir: sahteGetir(() => ({ govde: [kl(SON)] })).getir, simdi: () => (SON + SAAT + 5) * 1000 }); assert.equal((await b3.btcMum()).ok, false);
  // kalite penceresi için BTC geçmişi sayfa sayfa (yeniden eskiye, endTime ile) iner; sayfalar sıralı ve boşluksuz birleşir
  const sayfa = (url) => { const lim = +/limit=(\d+)/.exec(url)[1], m = /endTime=(\d+)/.exec(url), son = m ? Math.floor(+m[1] / 1000 / SAAT) * SAAT : SON; return { govde: Array.from({ length: lim }, (_, i) => kl(son - (lim - 1 - i) * SAAT)) }; };
  const sayfali = sahteGetir(sayfa), b4 = new Binance({ getir: sayfali.getir, simdi: () => (SON + SAAT + 5) * 1000 }), uc = await b4.btcMum(3);
  assert.equal(uc.ok, true); assert.equal(uc.kapali.length, 4500); assert.equal(uc.kapali[4499][0], SON); assert.ok(uc.kapali.every((m, i) => !i || m[0] - uc.kapali[i - 1][0] === SAAT), 'artan ve boşluksuz');
  assert.deepEqual(sayfali.cagri.map((c) => /endTime=(\d+)/.exec(c.url)?.[1] ?? null), [null, String((SON - 1499 * SAAT) * 1000 - 1), String((SON - 2999 * SAAT) * 1000 - 1)]); assert.ok(sayfali.cagri.every((c) => c.url.startsWith(VADELI + '/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=1500')));
  // eski bir sayfa gelmezse eldekiyle yetinilir; tek sayfa isteği eskisi gibi 1000 mumdur
  const yarim = sahteGetir((url) => (url.includes('endTime') ? { durum: 503, govde: {} } : sayfa(url))), b5 = new Binance({ getir: yarim.getir, simdi: () => (SON + SAAT + 5) * 1000 }), bir = await b5.btcMum(3); assert.equal(bir.ok, true); assert.equal(bir.kapali.length, 1500);
  const tek = sahteGetir(sayfa); assert.equal((await new Binance({ getir: tek.getir, simdi: () => (SON + SAAT + 5) * 1000 }).btcMum()).kapali.length, 1000); assert.equal(tek.cagri.length, 1);
});

// ───────────────────────────── disk önbelleği ─────────────────────────────
test('Depo: gidiş dönüş, sona ekleme, bozuk kuyruğun kesilmesi; araştırma verisi (tohum) yalnız okunur', () => {
  const kok = gecici(), veri = join(kok, 'veri', 'alpha_panel'), tohum = join(kok, 'veri', 'alpha'); mkdirSync(tohum, { recursive: true });
  try {
    const R = mumUret(7, 300, SON), d = new Depo(veri, tohum), M = dizi(R.slice(0, 200));
    assert.equal(d.yukle('ALPHA_1', 'USDT'), null); assert.equal(d.sonaYaz('ALPHA_1', 'USDT', R.slice(200, 210)), false, 'dosya yokken sona eklenmez');
    d.tumYaz('ALPHA_1', 'USDT', M); d.isaretle('ALPHA_1', 'USDT', false); assert.equal(d.sonaYaz('ALPHA_1', 'USDT', R.slice(200, 210)), true); assert.equal(d.sonaYaz('ALPHA_1', 'USDT', []), true);
    assert.equal(d.sonaYaz('ALPHA_1', 'USDT', R.slice(205, 215)), false, 'zamanı dosyanın sonundan büyük olmayan mum eklenmez');
    let y = d.yukle('ALPHA_1', 'USDT'); assert.deepEqual(y.M.satirlar(), R.slice(0, 210)); assert.equal(y.tam, false); assert.equal(y.kaynak, 'panel');
    d.isaretle('ALPHA_1', 'USDT', true); d.durumYaz(); assert.equal(new Depo(veri, tohum).yukle('ALPHA_1', 'USDT').tam, true, 'durum.json kalıcı'); assert.equal(new Depo(veri, tohum).yukle('ALPHA_1', 'USDC'), null);
    // yarım yazılmış kayıt ve zamanı geri giden kuyruk kesilir
    const f = join(veri, 'mum', 'ALPHA_1_USDT_1h.bin'); writeFileSync(f, Buffer.concat([binYap(R.slice(0, 50)), binYap([R[10]]), Buffer.alloc(13)]));
    y = d.yukle('ALPHA_1', 'USDT'); assert.equal(y.M.say, 50); assert.equal(statSync(f).size, 50 * 64, 'dosya sağlam kısma kesildi');
    assert.deepEqual(binCoz(binYap(R)), R); assert.deepEqual(binCoz(Buffer.alloc(0)), []);
    // tohum: listelemeden başlayan araştırma verisi panelinkinden eskiye uzanıyorsa esas alınır; dosyasına dokunulmaz
    const tf = join(tohum, 'ALPHA_2_1h.bin'), govde = binYap(R.slice(0, 250)); writeFileSync(tf, govde);
    d.tumYaz('ALPHA_2', 'USDT', dizi(R.slice(100, 290)));
    const t = d.yukle('ALPHA_2', 'USDT'); assert.equal(t.kaynak, 'tohum'); assert.equal(t.tam, true); assert.deepEqual(t.M.satirlar(), R.slice(0, 290), 'tohum + panelin yeni mumları');
    assert.equal(d.tohumBekliyor('ALPHA_2'), true); assert.equal(d.sonaYaz('ALPHA_2', 'USDT', R.slice(290, 291)), false, 'birleşik dizi önce bütün olarak yazılmalı');
    t.M.ekle(R.slice(290)); d.tumYaz('ALPHA_2', 'USDT', t.M); assert.equal(d.tohumBekliyor('ALPHA_2'), false); d.isaretle('ALPHA_2', 'USDT', true);
    assert.deepEqual(d.yukle('ALPHA_2', 'USDT').M.satirlar(), R); assert.equal(d.yukle('ALPHA_2', 'USDT').kaynak, 'panel');
    assert.deepEqual(readFileSync(tf), govde, 'tohum dosyası değişmedi'); assert.deepEqual(readdirSync(tohum), ['ALPHA_2_1h.bin'], 'tohum klasörüne dosya yazılmadı');
    assert.equal(new Depo(veri, null).yukle('ALPHA_3', 'USDT'), null); assert.equal(d.yukle('ALPHA_2', 'USDC'), null, 'tohum yalnız USDT paritesi içindir');
    assert.deepEqual(readdirSync(veri).sort(), ['durum.json', 'mum']); assert.ok(readdirSync(join(veri, 'mum')).every((x) => /^ALPHA_\d+_(USDT|USDC|U)_1h\.bin$/.test(x)));
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

// ───────────────────────────── panel: sahte kaynakla uçtan uca ─────────────────────────────
/** bellekte bir Binance: mum uçları gerçek uçla aynı davranır (limit, startTime, endTime, kapanmamış mum) */
function sahteBinance(saat) {
  const E = evrenUret(), SERI = new Map(E.map((c) => [c.id, c.R.map((m) => [...m])])), PAR = { ALPHA_1: { USDT: 'TRADING' }, ALPHA_2: { USDT: 'TRADING', USDC: 'TRADING' }, ALPHA_3: { USDT: 'TRADING' }, ALPHA_4: { USDT: 'TRADING' }, ALPHA_5: { USDT: 'DELISTED', USDC: 'TRADING' }, ALPHA_7: { USDT: 'DELISTED' }, ALPHA_8: { USDT: 'DELISTED' } };
  SERI.set('ALPHA_7', mumUret(77, 900, SON - 100 * 24 * SAAT, { p0: 3 }));          // emir defteri 100 gün önce kapandı, coin hâlâ listede
  SERI.set('ALPHA_8', mumUret(88, 900, SON - 10 * 24 * SAAT, { p0: 7 }));           // 10 gün önce kapanan coin: bağlam için indirilir
  // saat devrinde A'nın yeni mumu: olağan saatlik hacmin 60 katı → K1 yeni mumla sürer, "hacim" olayı doğar
  const sonraki = (id, carp) => { const S = SERI.get(id), s = S[S.length - 1], ort = S.slice(-720).reduce((a, m) => a + m[5], 0) / 720; S.push([s[0] + SAAT, s[4], s[4] * 1.004, s[4] * 0.996, s[4] * 1.001, ort * carp, 25]); };
  for (const id of ['ALPHA_1', 'ALPHA_2', 'ALPHA_3', 'ALPHA_4', 'ALPHA_5']) { sonraki(id, id === 'ALPHA_1' ? 60 : 1); sonraki(id, 1); sonraki(id, 1); }
  const ham = (fiyat) => [
    ...E.map((c, i) => ({ alphaId: c.id, symbol: 'C' + (i + 1), name: 'Coin ' + (i + 1), chainName: i === 4 ? 'Solana' : 'BSC', contractAddress: '0x' + (i + 1), price: String(fiyat(c.id)), priceHigh24h: String(fiyat(c.id) * 1.08), priceLow24h: String(fiyat(c.id) * 0.94), percentChange24h: String(i - 2), volume24h: String(1e6 / (i + 1)), count24h: '900', liquidity: '50000', marketCap: '1000000', fdv: '2000000', totalSupply: '100', circulatingSupply: '50', holders: '10', listingTime: c.bas * 1000, mulPoint: 1 })),
    { alphaId: 'ALPHA_6', symbol: 'TSLAon', name: 'Tesla', chainName: 'Ethereum', price: '400', volume24h: '5000', stockState: true },
    { alphaId: 'ALPHA_7', symbol: 'ESKI', name: 'Defteri kapali', chainName: 'BSC', price: '2.5', volume24h: '10' },
    { alphaId: 'ALPHA_8', symbol: 'KAP', name: 'Kapanan', chainName: 'BSC', price: '7', volume24h: '0', offline: true },
  ];
  const kuyruk = (ad) => ({ durum: () => ({ ad, dakikada: 0, bekleyen: 0, toplam: 0, hata: 0, sinir: 0, durak: 0, engel: null, sonHata: null, sonHataAn: 0 }), bosalt() {} });
  const bn = { cagri: [], etiket: 0, vadeliAcik: false, alpha: kuyruk('Alpha'), vadeli: kuyruk('Vadeli'),
    sonFiyat(id) { const S = SERI.get(id).filter((m) => m[0] * 1000 <= saat.ms); return S[S.length - 1][4]; },
    async liste() { if (this.listeHata) return { ok: false, hata: this.listeHata }; if (this.etiket === this._son) return { ok: true, degismedi: true }; this._son = this.etiket; return { ok: true, coinler: listeCoz(ham((id) => this.sonFiyat(id) * (id === 'ALPHA_5' ? 1.3 : 1))), veriAn: Math.floor(saat.ms / 1000) - 5 }; },
    async pariteler() { return { ok: true, pariteler: pariteCoz({ symbols: Object.entries(PAR).flatMap(([b, q]) => Object.entries(q).map(([quoteAsset, status]) => ({ baseAsset: b, quoteAsset, status }))) }) }; },
    async mumlar(id, parite, { aralik = '1h', limit = 1500, bas, bit, oncelik } = {}) {
      this.cagri.push({ id, parite, aralik, limit, bas, bit, oncelik }); const S = SERI.get(id);
      if (!S || !PAR[id] || !PAR[id][parite] || aralik !== '1h') return { ok: false, yok: true, hata: 'Invalid symbol.' };
      let A = S.filter((m) => m[0] * 1000 <= saat.ms && (!bas || m[0] * 1000 >= bas) && (!bit || m[0] * 1000 <= bit)); A = bas ? A.slice(0, limit) : A.slice(-limit);
      const kapali = A.filter((m) => (m[0] + SAAT) * 1000 <= saat.ms), a = A.find((m) => (m[0] + SAAT) * 1000 > saat.ms);
      return { ok: true, kapali, acik: a ? [a[0], a[1], a[2], a[3], a[4], a[5] / 2, Math.ceil(a[6] / 2)] : null, an: Math.floor(saat.ms / 1000), adet: A.length };
    },
    async ozet24() { return { ok: true, ozet: { son: 1 } }; }, async tahta() { return { ok: false, hata: 'tahta yok' }; }, async islemler() { return { ok: true, islemler: [] }; },
    async vadeliListe() { return this.vadeliAcik ? { ok: true, kontratlar: vadeliListeCoz({ symbols: [{ symbol: 'C1USDT', contractType: 'PERPETUAL', quoteAsset: 'USDT', underlyingType: 'COIN', status: 'TRADING' }] }) } : { ok: false, durum: 451, hata: 'bu konumdan erişime kapalı (HTTP 451)' }; },
    async vadeliOzet() { return { ok: true, ozet: vadeliOzetCoz([{ symbol: 'C1USDT', lastFundingRate: '0.0002', markPrice: String(this.sonFiyat('ALPHA_1') * 1.01) }], [{ symbol: 'C1USDT', quoteVolume: '777', priceChangePercent: '1' }]) }; },
    async btcMum() { return { ok: true, kapali: mumUret(99, 900, Math.floor(saat.ms / 1000 / SAAT) * SAAT - SAAT, { p0: 90000 }) }; },
  };
  return { bn, SERI, E };
}
async function calistir(panel, saat) { panel.sonIstemci = saat.ms; let n = 0; for (;;) { const is = panel.sonrakiIs(); if (!is) break; assert.ok(++n < 400, 'plan bitmiyor'); await is(); } panel.hesapHepsi(); return n; }

test('Panel: liste → mum planı → hesap → satırlar; saat devri, olaylar, önbellekten yeniden açılış', async () => {
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn, E } = sahteBinance(saat);
  try {
    const yeniPanel = () => new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, oneriDurum: 'ÖNERİ — MÜHÜRLENMEMİŞ', simdi: () => saat.ms, ayar: { sicakAdet: 2 } });
    let p = yeniPanel();
    assert.equal(await p.pariteTur(), true); assert.equal(await p.listeTur(), true); assert.equal(p.coin.size, 8); assert.equal(await p.listeTur(), false, 'liste değişmediyse yeniden işlenmez');
    assert.equal(p.sonSaat, SON); assert.deepEqual([...p.coin.values()].map((c) => c.parite), ['USDT', 'USDT', 'USDT', 'USDT', 'USDC', null, 'USDT', 'USDT']);
    const n = await calistir(p, saat); assert.ok(n >= 7 && n <= 14, 'istek sayısı ' + n);
    // 2400 mumluk coin: ilk sayfa 1500 satır (1499 kapalı + içinde bulunulan saat), sonra geriye bir sayfa (901 < 1500 → geçmiş tam)
    const c1 = bn.cagri.filter((c) => c.id === 'ALPHA_1'); assert.equal(c1.length, 2); assert.equal(c1[0].bit, undefined); assert.equal(c1[1].bit, (SON - 1498 * SAAT) * 1000 - 1);
    assert.equal(p.coin.get('ALPHA_1').M.say, 2400); assert.equal(p.coin.get('ALPHA_1').tam, true); assert.equal(p.coin.get('ALPHA_4').M.say, 480); assert.equal(p.coin.get('ALPHA_4').tam, true);
    assert.equal(bn.cagri.filter((c) => c.id === 'ALPHA_5').every((c) => c.parite === 'USDC'), true, 'USDT kapalıysa mumlar USDC paritesinden');
    assert.equal(bn.cagri.some((c) => c.id === 'ALPHA_6'), false, 'paritesi olmayan hisse tokenı için mum istenmez');
    assert.equal(bn.cagri.filter((c) => c.id === 'ALPHA_7').length, 1, 'emir defteri kapalı coinin mumu bir kez iner, 35 günden eskiyse geçmişi tamamlanmaz');
    assert.equal(bn.cagri.filter((c) => c.id === 'ALPHA_8').length, 1, 'yeni kapanan coin bağlam için iner (900 mum < bir sayfa)');
    const j = p.durumJson(), R = Object.fromEntries(j.satirlar.map((r) => [r.id, r])), m = j.meta;
    assert.deepEqual(m.mum, { acik: 7, ciftli: 5, hazir: 5, guncel: 5, tam: 5, mumsuz: 2, hesapBekleyen: 0, ilkHesap: true }); assert.equal(m.sonSaat, SON); assert.equal(m.kural.oneri, 'ÖNERİ — MÜHÜRLENMEMİŞ'); assert.equal(m.kural.armEsik, KURAL.find((k) => k.kod === 'AR-M').K.esik);
    // satırlar doğrudan hesapla aynı
    const B = baglamKur([...p.coin.values()].filter((c) => c.M).map((c) => ({ id: c.id, D: c.M.gorunum() })), null, SON - 35 * GUN);
    for (const c of E) { const H = coinHesapla({ id: c.id, bas: c.bas }, c.D, B, KURAL), r = R[c.id]; assert.equal(r.evren, H.evren ? 1 : 0, c.id); assert.equal(r.k1, H.kural['AR-K1'] && H.kural['AR-K1'].gecti ? 1 : 0, c.id); assert.equal(r.mumT, SON); assert.equal(r.mumGec, 0); assert.equal(r.gecmisTam, 1); assert.ok(yakin(r.tepe90, H.g.tepe90, 1e-4)); assert.equal(r.alphaIsi, H.g.alphaIsi, c.id + ' bağlam'); }
    assert.equal(R.ALPHA_1.k1, 1); assert.equal(R.ALPHA_1.defterCanli, 1); assert.ok(typeof R.ALPHA_1.saatIci === 'number'); assert.ok(R.ALPHA_1.hiz > 20, '60 kat hacimli mumun yarısı 25 dakikada');
    assert.ok(yakin(R.ALPHA_5.fark, 0.3, 1e-3), 'liste fiyatı emir defterinden %30 yukarıda'); assert.equal(R.ALPHA_5.parite, 'USDC'); assert.equal(R.ALPHA_5.zincir, 'Solana');
    assert.equal(R.ALPHA_6.tur, 'hisse'); assert.equal(R.ALPHA_6.mumYok, 1); assert.equal(R.ALPHA_6.mum, 0);
    assert.equal(R.ALPHA_7.pariteKapali, 1); assert.equal(R.ALPHA_7.mumEski, 1); assert.equal(R.ALPHA_7.mum, 0); assert.equal(R.ALPHA_8.kapali, 1);
    assert.equal(j.ozet.coin, 6); assert.equal(j.ozet.hisse, 1); assert.equal(j.ozet.kapali, 1); assert.equal(j.ozet.k1, 1); assert.equal(j.ozet.mumlu, 5);
    assert.ok(j.sinyaller.length >= 1 && j.sinyaller.every((s, i) => !i || s.t <= j.sinyaller[i - 1].t), 'sinyaller yeniden eskiye'); assert.equal(j.sinyaller.find((s) => s.kod === 'AR-K1').id, 'ALPHA_1');
    assert.deepEqual(j.olaylar, [], 'ilk açılışta geçmişe dönük olay üretilmez'); assert.doesNotMatch(JSON.stringify(j), /NaN|Infinity/);
    // durumda yalnız YENİ sinyaller (son YENI_SAAT saat); bütün geçmiş sinyallerJson'da, her biri fiyat yoluyla
    const sj = p.sinyallerJson(), yeniAlt = SON - YENI_SAAT * SAAT; assert.deepEqual([sj.sonSaat, sj.gun, sj.ufukGun, m.kural.sinyalGun, m.kural.ufukGun, m.kural.yeniSaat], [SON, SINYAL_GUN, 14, SINYAL_GUN, 14, YENI_SAAT]); assert.deepEqual(sj.islem, ISLEM); assert.deepEqual(m.kural.islem, ISLEM);
    assert.ok(j.sinyaller.every((s) => s.t >= yeniAlt && s.yol === undefined)); assert.deepEqual(j.sinyaller.map(sinyalAnahtar), sj.sinyaller.filter((s) => s.t >= yeniAlt).map(sinyalAnahtar));
    assert.ok(sj.sinyaller.length >= j.sinyaller.length && sj.sinyaller.every((s, i) => !i || s.t <= sj.sinyaller[i - 1].t)); assert.ok(sj.sinyaller.every((s) => s.t >= SON - SINYAL_GUN * GUN)); assert.doesNotMatch(JSON.stringify(sj), /NaN|Infinity/);
    for (const s of sj.sinyaller) {
      const c = p.coin.get(s.id), D = c.M.gorunum(), q = c.M.bul(s.t), bit = Math.min(D.say - 1, q + UFUK_SAAT), oran = (k) => +(D.c[k] / D.c[q]).toPrecision(4);
      assert.ok(q >= 0); assert.equal(s.c, D.c[q]); assert.equal(s.s, c.L.s); assert.equal(s.ad, c.L.ad); assert.equal(s.parite, c.parite); assert.ok(['acik', 'hedef', 'stop', 'sure'].includes(s.is));
      assert.equal(s.yol[s.giris], 1, 'yolun giriş noktası sinyal mumudur'); assert.ok(s.yol.length >= 2 && s.yol.length <= 67, 'yol ' + s.yol.length + ' nokta'); assert.ok(s.adim >= 1 && s.giris * s.adim <= 24, 'sinyalden en çok 24 saat öncesi');
      assert.equal(s.yol[0], oran(q - s.giris * s.adim)); assert.equal(s.yol[s.yol.length - 1], oran(bit), 'son nokta ufkun sonu ya da son mum'); for (let k = 0; k < s.yol.length - 1; k++) assert.equal(s.yol[k], oran(q + (k - s.giris) * s.adim));
    }
    assert.equal(p.sinyallerJson(), sj, '10 saniye önbellek'); assert.deepEqual(p.coinJson('ALPHA_1').sinyal.map(sinyalAnahtar), sj.sinyaller.filter((s) => s.id === 'ALPHA_1').map(sinyalAnahtar).reverse(), 'coin ayrıntısındaki sinyaller aynı kayıtlar (eskiden yeniye)');
    // emir defteri kapanan (mumu 48 saatten eski) coinde açık görünen işlem "veri bitti" sayılır; sonuçlanmış işlem değişmez
    const sahte = (gec) => p._sinyaller({ id: 'ALPHA_1', H: { sinyal: [{ kod: 'AR-K1', t: SON - 400 * SAAT, is: 'stop' }, { kod: 'AR-K1', t: SON - 100 * SAAT, is: 'acik' }] }, M: { sonT: SON - gec * SAAT }, L: { s: 'X', ad: 'x', zincir: 'BSC', kapali: 0 }, parite: 'USDT' }, SON - 200 * SAAT);
    assert.deepEqual(sahte(49).map((s) => s.is), ['bitti']); assert.deepEqual(sahte(48).map((s) => s.is), ['acik']); assert.deepEqual(p._sinyaller({ id: 'x', H: null }, 0), []);
    assert.equal(m.vadeli.durum, 'bekliyor'); await p.vadeliTur(); assert.equal(p.meta().vadeli.durum, 'yok'); assert.match(p.meta().vadeli.neden, /451/); assert.equal(p.durumJson().satirlar[0].vadeli, null, 'vadeli durumu bilinmiyorsa Var / Yok denmez');
    // ayrıntı uçları
    const cj = p.coinJson('ALPHA_1'); assert.equal(cj.evren, true); assert.equal(cj.kural.length, 2); assert.equal(cj.kural[0].gecti, true); assert.deepEqual(cj.kural[0].kosul.map((k) => k.gecti), [true, true]); assert.equal(cj.kural[1].dokum.length, 26); assert.ok(yakin(cj.kural[1].dokum.reduce((s, d) => s + d.katki, 0), cj.kural[1].p, 1e-9)); assert.deepEqual(cj.pariteler, { USDT: 'TRADING' }); assert.equal(cj.gecmis.mumSay, 2400); assert.equal(cj.vadeli, null);
    assert.equal(p.coinJson('ALPHA_999'), null); assert.equal(p.coinJson('ALPHA_6').mumYok, true); assert.equal(p.coinJson('ALPHA_6').izler, null);
    const mj = await p.mumJson('ALPHA_1', '1h', 600); assert.equal(mj.mum.length, 600); assert.equal(mj.mum[599][0], SON); assert.equal(mj.acik[0], SON + SAAT); assert.equal(await p.mumJson('ALPHA_1', '7m'), null); assert.equal((await p.mumJson('ALPHA_6', '1h')).yok, true); assert.equal((await p.mumJson('ALPHA_6', '5m')).yok, true);
    const canli = await p.canliJson('ALPHA_1'); assert.equal(canli.parite, 'USDT'); assert.equal(canli.tahta, null); assert.equal(canli.hata, 'tahta yok'); assert.equal((await p.canliJson('ALPHA_6')).yok, true); assert.equal(await p.canliJson('ALPHA_1'), canli, '4 saniye önbellek');
    const K = p.kivilcimJson().K; assert.equal(K.ALPHA_1.length, 42); assert.equal(K.ALPHA_8, undefined, 'kapalı coine çizgi yok'); assert.equal(K.ALPHA_7, undefined, '100 gün önceki mumlar "son 7 gün" diye çizilmez'); assert.deepEqual(Object.keys(K), ['ALPHA_1', 'ALPHA_2', 'ALPHA_3', 'ALPHA_4', 'ALPHA_5']);
    // dönemsel tazeleme: yalnız panel açıkken; sıcak coinler 60 saniyede, ötekiler 10 dakikada
    assert.equal(p.sonrakiIs(), null); saat.ms += 61000; p.sonIstemci = 0; assert.equal(p.sonrakiIs(), null, 'istemci yokken tazeleme yapılmaz');
    bn.cagri.length = 0; assert.equal(await p.listeTur(), false); assert.deepEqual([...p.sicak].sort(), ['ALPHA_1', 'ALPHA_2'], 'liste değişmese de sıcak küme kurulur: hacimde ilk iki coin (ALPHA_1 ayrıca K1)');
    await calistir(p, saat); assert.deepEqual(bn.cagri.map((c) => [c.id, c.bas]), [['ALPHA_1', (SON + SAAT) * 1000], ['ALPHA_2', (SON + SAAT) * 1000]], '61. saniyede yalnız sıcak coinler, son mumdan ileri');
    p.izle(['ALPHA_4', 'ALPHA_999']); assert.ok(p.sicak.has('ALPHA_4') && !p.sicak.has('ALPHA_999'), 'ayrıntısı açılan coin hemen sıcak kümeye girer');
    saat.ms += 600000; bn.cagri.length = 0; await calistir(p, saat); assert.deepEqual([...new Set(bn.cagri.map((c) => c.id))].sort(), ['ALPHA_1', 'ALPHA_2', 'ALPHA_3', 'ALPHA_4', 'ALPHA_5']);
    // saat devri: yeni mum iner, K1 sürer, hacim olayı doğar; liste yenilenince dakikalık değişimler dolar
    saat.ms = (SON + 2 * SAAT + 90) * 1000; bn.cagri.length = 0; assert.equal(p.sonSaat, SON + SAAT); assert.equal(p.meta().mum.guncel, 0);
    bn.etiket++; await p.listeTur(); await calistir(p, saat);
    assert.equal(p.meta().mum.guncel, 5); const r1 = p.satir.get('ALPHA_1'); assert.equal(r1.mumT, SON + SAAT); assert.ok(r1.vk1 > 40, 'son saatin hacim katı ' + r1.vk1); assert.equal(r1.k1, 1); assert.equal(p.coin.get('ALPHA_1').M.say, 2401);
    assert.deepEqual(p.durumJson().olaylar.map((o) => o.tur + ':' + o.id), ['hacim:ALPHA_1']); assert.ok(p.durumJson().olaylar[0].no > 0);
    assert.equal(p.satir.get('ALPHA_2').mumGec, 0); assert.equal(p.satir.get('ALPHA_1').dk60, null, '36 dakika önceki görüntü "60 dakika" diye kullanılmaz');
    saat.ms += 25 * 60000; bn.etiket++; await p.listeTur(); assert.ok(typeof p.satir.get('ALPHA_1').dk60 === 'number', '61,5 dakika önceki görüntüye göre 60 dk değişimi'); assert.equal(p.satir.get('ALPHA_1').dk5, null);
    // liste alınamazsa hata görünür, eldeki satırlar kalır
    bn.listeHata = 'ağ hatası'; assert.equal(await p.listeTur(), false); assert.equal(p.meta().listeHata, 'ağ hatası'); assert.equal(p.satir.size, 8); bn.listeHata = null;
    // önbellekten yeniden açılış: geçmiş için ağa çıkılmaz, yalnız eksik mum istenir
    p.dur(); const dosyalar = readdirSync(join(kok, 'p', 'mum')).sort(); assert.deepEqual(dosyalar, ['ALPHA_1_USDT_1h.bin', 'ALPHA_2_USDT_1h.bin', 'ALPHA_3_USDT_1h.bin', 'ALPHA_4_USDT_1h.bin', 'ALPHA_5_USDC_1h.bin', 'ALPHA_7_USDT_1h.bin', 'ALPHA_8_USDT_1h.bin']);
    saat.ms += SAAT * 1000; bn.cagri.length = 0; bn._son = -1; p = yeniPanel(); await p.pariteTur(); await p.listeTur(); assert.equal(p.coin.get('ALPHA_1').M.say, 2401, 'mumlar diskten');
    await calistir(p, saat); assert.equal(bn.cagri.filter((c) => c.id === 'ALPHA_1').length, 1); assert.equal(bn.cagri.find((c) => c.id === 'ALPHA_1').bas, (SON + 2 * SAAT) * 1000); assert.equal(p.coin.get('ALPHA_1').M.say, 2402); assert.equal(p.coin.get('ALPHA_1').tam, true);
    assert.equal(bn.cagri.some((c) => c.id === 'ALPHA_7'), false, 'kapalı emir defteri yeniden sorulmaz'); assert.equal(p.meta().mum.guncel, 5);
    // vadeli ucu açıksa: adla eşleşme, fonlama ve baz; BTC bağlamı kurulur
    bn.vadeliAcik = true; p.vadeli.an = 0; await p.vadeliTur(); p.hesapHepsi(); const v = p.satir.get('ALPHA_1'), mm = p.meta();
    assert.equal(mm.vadeli.durum, 'canli'); assert.equal(mm.btc.var, true); assert.equal(v.vadeli, 1); assert.equal(v.vSembol, 'C1USDT'); assert.equal(v.vFon, 0.0002); assert.equal(v.vHacim24, 777); assert.ok(Math.abs(v.vBaz - 0.01) < 2e-3); assert.equal(p.satir.get('ALPHA_2').vadeli, 0);
    assert.ok(Number.isFinite(p.coinJson('ALPHA_1').izler.btc72));
    // Özet bölümünün "Son patlamalar" kutusu: son 14 günün pompa başlangıçları, yeniden eskiye, [coin kimliği, mumun açılışı]
    assert.equal(mm.baglam.pompaGun, 14); assert.ok(Array.isArray(mm.baglam.pompalar) && mm.baglam.pompalar.length <= 200);
    for (const [id, t] of mm.baglam.pompalar) { assert.match(id, /^ALPHA_\d+$/); assert.ok(t <= mm.sonSaat && t > mm.sonSaat - 14 * GUN); }
    assert.ok(mm.baglam.pompalar.every((x, i, A) => !i || x[1] <= A[i - 1][1]), 'yeniden eskiye'); assert.equal(mm.baglam.pompalar.filter(([, t]) => t > mm.sonSaat - 7 * GUN).length, mm.baglam.pompa7g, 'şeritteki 7 günlük sayı ile aynı liste');
    p.dur();
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

test('manuel tarama ("Taramayı başlat"): taranan her coinin mumu sırasını beklemeden bir kez yeniden istenir; sayaç, bitiş, yeni sinyal ve hata sayımı; süzgeç ve zaman sınırı', async () => {
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn } = sahteBinance(saat);
  try {
    const p = new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, simdi: () => saat.ms });
    await p.pariteTur(); await p.listeTur(); await calistir(p, saat);
    assert.equal(p.taraJson(), null); assert.equal(p.meta().tara, null, 'hiç tarama yapılmadıysa özet yok');
    // dönemsel tazelemenin sırası gelmemişken (30 sn sonra) başlatılır: yine de beş canlı coinin hepsi istenir
    saat.ms += 30000; p.sonIstemci = saat.ms; assert.equal(p.sonrakiIs(), null, 'tarama yokken yapılacak iş yok'); bn.cagri.length = 0;
    const T = p.taraBaslat(), j0 = p.taraJson(), surum0 = p.surum;
    assert.deepEqual([j0.no, j0.toplam, j0.biten, j0.hata, j0.bitis, j0.bas], [1, 5, 0, 0, 0, Math.floor(saat.ms / 1000)]); assert.deepEqual(j0.yeni, []);
    assert.deepEqual([...T.kume].sort(), ['ALPHA_1', 'ALPHA_2', 'ALPHA_3', 'ALPHA_4', 'ALPHA_5'], 'hisse tokenı, emir defteri kapalı ve işleme kapalı coin taranmaz');
    assert.equal(p.taraBaslat(), T, 'süren tarama varken yenisi başlamaz'); assert.equal(p.taraJson().no, 1);
    // ilk iş: hacimde öndeki coin, öncelik 1, son mumdan ileri (yeni kapanan mumlar + içinde bulunulan saat)
    await p.sonrakiIs()(); p.hesapTur(); assert.deepEqual(bn.cagri.map((c) => [c.id, c.oncelik, c.bas]), [[p.sira[0].id, 1, (SON + SAAT) * 1000]]); assert.deepEqual([p.taraJson().biten, p.taraJson().bitis], [1, 0]);
    // tarama sürerken bir coine yeni sinyal düşerse sonuçta adıyla yazar (önceden var olan sinyaller "yeni" sayılmaz)
    const c2 = p.coin.get('ALPHA_2'); c2.H = { ...c2.H, sinyal: [...c2.H.sinyal, { kod: 'AR-K1', t: p.sonSaat, c: 1, is: 'acik', likit: 1e6 }] };
    await calistir(p, saat); const j1 = p.taraJson();
    assert.deepEqual(bn.cagri.map((c) => c.id), p.sira.filter((c) => T.kume.has(c.id)).map((c) => c.id), 'her coin bir kez, hacim sırasıyla'); assert.ok(bn.cagri.every((c) => c.oncelik === 1 && c.bas === (SON + SAAT) * 1000 && c.aralik === '1h'));
    assert.deepEqual([j1.toplam, j1.biten, j1.hata], [5, 5, 0]); assert.equal(j1.bitis, Math.floor(saat.ms / 1000)); assert.deepEqual(j1.yeni, [{ id: 'ALPHA_2', s: c2.L.s, kod: 'AR-K1', t: p.sonSaat }]);
    assert.ok(p.surum > surum0, 'tarama bitince sürüm artar: açık sayfalar yeni durumu çeker'); assert.deepEqual(p.meta().tara, j1); assert.equal(p.sonrakiIs(), null, 'tarama bitince fazladan istek yok');
    // ikinci tarama: bir coinin verisi alınamazsa sayılır, tarama yine biter; hata beklemesindeki coin bir sonraki taramada yeniden denenir
    saat.ms += 20000; p.sonIstemci = saat.ms; bn.cagri.length = 0; const asil = bn.mumlar;
    bn.mumlar = async function (id, ...a) { if (id === 'ALPHA_3') { this.cagri.push({ id }); return { ok: false, hata: 'zaman aşımı' }; } return asil.call(this, id, ...a); };
    assert.equal(p.taraBaslat().no, 2); await calistir(p, saat); const j2 = p.taraJson();
    assert.deepEqual([j2.no, j2.toplam, j2.biten, j2.hata], [2, 5, 5, 1]); assert.ok(j2.bitis > 0); assert.deepEqual(j2.yeni, [], 'ilk taramada görülen sinyal ikinci kez "yeni" denmez'); assert.ok(p.coin.get('ALPHA_3').bekleT > saat.ms, 'başarısız coin beklemeye alınır');
    bn.mumlar = asil; saat.ms += 5000; p.sonIstemci = saat.ms; bn.cagri.length = 0; assert.equal(p.sonrakiIs(), null, 'bekleme süresi dolmadan kendiliğinden denenmez');
    assert.equal(p.taraBaslat().no, 3); await calistir(p, saat); assert.ok(bn.cagri.some((c) => c.id === 'ALPHA_3'), 'yeni tarama beklemeyi kaldırır'); assert.deepEqual([p.taraJson().biten, p.taraJson().hata], [5, 0]);
    // zaman sınırı: bir coin yanıt vermezse tarama TARA_SINIR_MS sonra eldekiyle biter
    saat.ms += 5000; p.sonIstemci = saat.ms; p.coin.get('ALPHA_4').mesgul = true; assert.equal(p.taraBaslat().no, 4); await calistir(p, saat);
    assert.deepEqual([p.taraJson().biten, p.taraJson().bitis], [4, 0], 'bir coin sürerken tarama açık kalır'); saat.ms += TARA_SINIR_MS; p.hesapTur(); assert.deepEqual([p.taraJson().biten, p.taraJson().toplam], [4, 5]); assert.ok(p.taraJson().bitis > 0);
    p.coin.get('ALPHA_4').mesgul = false;
    // süzgeç açıkken yalnız borsada listeli coinler taranır (bu yapay evrende yok: tarama boş biter)
    p.suzgecAyarla({ borsa: true, ince: true }); saat.ms += 1000; bn.cagri.length = 0; assert.equal(p.taraBaslat().no, 5); await calistir(p, saat);
    assert.deepEqual([p.taraJson().toplam, p.taraJson().biten], [0, 0]); assert.ok(p.taraJson().bitis > 0); assert.deepEqual(bn.cagri.filter((c) => c.oncelik === 1), [], 'tarama isteği yok'); assert.doesNotMatch(JSON.stringify(p.meta().tara), /NaN|null/);
    p.dur();
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

test('HTTP: yalnız yerel Host ve GET; kimlik ve yol doğrulanır; null alanlar gönderilmez; arayüz dosyaları doğru türle gelir', async () => {
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn } = sahteBinance(saat), p = new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, simdi: () => saat.ms });
  await p.pariteTur(); await p.listeTur(); await calistir(p, saat);
  let isle; const sunucu = http.createServer((q, s) => isle(q, s)); await new Promise((c) => sunucu.listen(0, '127.0.0.1', c)); const port = sunucu.address().port; isle = istekIsle(p, port);
  const iste = (yol, o = {}) => new Promise((coz, red) => { const q = http.request({ host: '127.0.0.1', port, path: yol, method: o.method || 'GET', headers: o.headers || {} }, (r) => { const P = []; r.on('data', (d) => P.push(d)); r.on('end', () => coz({ durum: r.statusCode, tur: r.headers['content-type'], govde: Buffer.concat(P).toString('utf8'), baslik: r.headers })); }); q.on('error', red); q.end(); });
  try {
    assert.equal((await iste('/api/saglik', { headers: { Host: 'kotu.example:' + port } })).durum, 403, 'başka Host adıyla gelen istek (DNS yeniden bağlama) reddedilir');
    assert.equal((await iste('/api/saglik', { headers: { Host: 'localhost:' + port } })).durum, 200);
    assert.equal((await iste('/api/durum', { method: 'POST' })).durum, 405); assert.equal((await iste('/api/durum', { method: 'DELETE' })).durum, 405);
    const d = await iste('/api/durum?v=0&izle=ALPHA_2,kotu,ALPHA_999'), j = JSON.parse(d.govde); assert.equal(d.durum, 200); assert.match(d.tur, /application\/json/); assert.equal(d.baslik['cache-control'], 'no-store');
    assert.equal(j.satirlar.length, 8); assert.doesNotMatch(d.govde, /:null|NaN/); assert.ok(p.izlenen.has('ALPHA_2') && p.izlenen.size === 1); assert.equal(p.sonIstemci, saat.ms);
    assert.deepEqual(Object.keys(JSON.parse((await iste('/api/durum?v=' + j.meta.surum)).govde)), ['degismedi', 'meta'], 'sürüm aynıysa satırlar yeniden gönderilmez');
    for (const yol of ['/api/coin?id=ALPHA_999', '/api/coin?id=../../x', '/api/coin', '/api/mum?id=ALPHA_1%27', '/api/bilinmeyen?id=ALPHA_1', '/yok.js', '/..%2Fsunucu.mjs', '/%2e%2e/%2e%2e/package.json', '/../panel.mjs']) assert.equal((await iste(yol)).durum, 404, yol);
    assert.equal((await iste('/api/mum?id=ALPHA_1&aralik=2h')).durum, 400); assert.equal(JSON.parse((await iste('/api/mum?id=ALPHA_1&aralik=1h&adet=99999')).govde).mum.length, 1500);
    assert.equal(JSON.parse((await iste('/api/coin?id=ALPHA_1')).govde).evren, true); assert.equal(JSON.parse((await iste('/api/canli?id=ALPHA_1')).govde).parite, 'USDT'); assert.equal(Object.keys(JSON.parse((await iste('/api/kivilcim')).govde).K).length, 5);
    const sg = await iste('/api/sinyaller'), sgj = JSON.parse(sg.govde); assert.equal(sg.durum, 200); assert.match(sg.tur, /application\/json/); assert.equal(sgj.gun, SINYAL_GUN); assert.ok(sgj.sinyaller.length >= 1 && Array.isArray(sgj.sinyaller[0].yol) && sgj.sinyaller[0].yol[sgj.sinyaller[0].giris] === 1); assert.doesNotMatch(sg.govde, /:null|NaN/);
    assert.equal((await iste('/api/sinyaller', { method: 'POST' })).durum, 405); assert.equal((await iste('/api/sinyaller/x')).durum, 404);
    // "Taramayı başlat": POST, yalnız panelin kendi sayfasının gönderebildiği başlıkla; GET yalnız durumu okur
    assert.equal((await iste('/api/tara', { method: 'POST' })).durum, 403, 'özel başlık yoksa reddedilir'); assert.deepEqual(JSON.parse((await iste('/api/tara')).govde), {}, 'tarama yokken boş'); assert.equal(p.tara, null);
    assert.equal((await iste('/api/tara', { method: 'POST', headers: { 'X-Alpha-Panel': '1', Host: 'kotu.example:' + port } })).durum, 403);
    const tr = await iste('/api/tara', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } }), trj = JSON.parse(tr.govde).tara; assert.equal(tr.durum, 200); assert.deepEqual([trj.no, trj.toplam, trj.biten, trj.bitis], [1, 5, 0, 0]);
    assert.equal(JSON.parse((await iste('/api/tara', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } })).govde).tara.no, 1, 'süren tarama yinelenmez'); await calistir(p, saat);
    const tg = JSON.parse((await iste('/api/tara')).govde).tara; assert.deepEqual([tg.no, tg.toplam, tg.biten], [1, 5, 5]); assert.ok(tg.bitis > 0); assert.deepEqual(JSON.parse((await iste('/api/saglik')).govde).meta.tara, tg);
    // evren düğmesi: öteki POST ucu; yalnız panelin kendi sayfasının gönderebildiği başlıkla ve yalnız iki değerle çalışır
    assert.equal((await iste('/api/evren?mod=listeli', { method: 'POST' })).durum, 403, 'özel başlık yoksa reddedilir'); assert.equal((await iste('/api/evren?mod=listeli')).durum, 404, 'GET ile değişmez'); assert.deepEqual(p.suzgec, { borsa: false, ince: false });
    assert.equal((await iste('/api/evren?mod=herkes', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } })).durum, 400); assert.equal((await iste('/api/evren?mod=listeli', { method: 'POST', headers: { 'X-Alpha-Panel': '1', Host: 'kotu.example:' + port } })).durum, 403);
    const ev = await iste('/api/evren?mod=listeli', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } }); assert.equal(ev.durum, 200); assert.deepEqual(JSON.parse(ev.govde).suzgec, { borsa: true, ince: true }); assert.deepEqual(p.suzgec, { borsa: true, ince: true });
    assert.equal(JSON.parse((await iste('/api/durum?v=0')).govde).satirlar.length, 0, 'bu yapay evrende borsada listeli coin yok: süzgeç açıkken satır gitmez');
    assert.deepEqual(JSON.parse((await iste('/api/evren?mod=tum', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } })).govde).suzgec, { borsa: false, ince: false }); assert.equal(JSON.parse((await iste('/api/durum?v=0')).govde).satirlar.length, 8);
    const s = await iste('/'); assert.equal(s.durum, 200); assert.match(s.tur, /text\/html/); assert.match(s.govde, /Alpha Tarama Paneli/); assert.equal(s.baslik['x-content-type-options'], 'nosniff');
    for (const [f, tur] of [['panel.js', /javascript/], ['kolonlar.js', /javascript/], ['tarama.js', /javascript/], ['grafik.js', /javascript/], ['tema.js', /javascript/], ['dom.js', /javascript/], ['sinyal.js', /javascript/], ['sinyalGor.js', /javascript/], ['ozet.js', /javascript/], ['ozetGor.js', /javascript/], ['panel.css', /text\/css/]]) { const r = await iste('/' + f); assert.equal(r.durum, 200, f); assert.match(r.tur, tur); assert.ok(r.govde.length > 100); }
    // sayfanın ve modüllerin istediği her dosya gerçekten var
    for (const m of s.govde.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.equal((await iste('/' + m[1])).durum, 200, m[1]);
    for (const f of readdirSync(join(PANEL, 'arayuz')).filter((x) => x.endsWith('.js'))) for (const m of readFileSync(join(PANEL, 'arayuz', f), 'utf8').matchAll(/from '\.\/([^']+)'/g)) assert.equal((await iste('/' + m[1])).durum, 200, f + ' → ' + m[1]);
  } finally { p.dur(); await new Promise((c) => sunucu.close(c)); rmSync(kok, { recursive: true, force: true }); }
});

test('borsa listeleri: OKX ve Bybit yanıtları çözülür; eşleşme ad VE fiyatla; kapalı kaynakta başka adres denenmez, eski liste korunur', async () => {
  const okxS = { code: '0', msg: '', data: [{ instType: 'SPOT', instId: 'BTC-USDT', last: '45551.5', volCcy24h: '501503983.03', vol24h: '11154.7' }, { instId: 'VELO-USDT', last: '0.001704', volCcy24h: '250000' },
    { instId: 'BOME-USDC', last: '0.002', volCcy24h: '9' }, { instId: 'VVV-TRY', last: '900', volCcy24h: '9' }, { instId: 'SIFIR-USDT', last: '0', volCcy24h: '1' }, null] };
  const okxV = { code: '0', data: [{ instId: 'BTC-USDT-SWAP', last: '45528.9', volCcy24h: '182506.2067', vol24h: '18250620.67' }, { instId: 'BTC-USD-SWAP', last: '45528', volCcy24h: '5' }, { instId: 'APR-USDT-SWAP', last: '0.01857', volCcy24h: '1000000' }] };
  const byS = { retCode: 0, retMsg: 'OK', result: { category: 'spot', list: [{ symbol: 'BTCUSDT', lastPrice: '45550.7', turnover24h: '962014308.5' }, { symbol: 'WBTCBTC', lastPrice: '1' }, { symbol: 'USDTAED', lastPrice: '3.6' }, { symbol: 'velousdt', lastPrice: '0.001687', turnover24h: '90000' }] } };
  const byV = { retCode: 0, result: { list: [{ symbol: '1000PEPEUSDT', lastPrice: '0.0123', turnover24h: '5000000' }, { symbol: 'BTCPERP', lastPrice: '45000' }, { symbol: 'BTC-26DEC25', lastPrice: '46000' }, { symbol: 'B2USDT', lastPrice: '0.4563', turnover24h: '1' }] } };
  assert.deepEqual(okxCoz(okxS, 'spot'), [{ ad: 'BTC', tur: 'spot', fiyat: 45551.5, hacim: 501503983.03 }, { ad: 'VELO', tur: 'spot', fiyat: 0.001704, hacim: 250000 }], 'yalnız USDT çiftleri; spot hacmi zaten dolar');
  const ov = okxCoz(okxV, 'vadeli'); assert.deepEqual(ov.map((e) => e.ad), ['BTC', 'APR']); assert.ok(yakin(ov[0].hacim, 182506.2067 * 45528.9), 'sürekli kontratta hacim coin adedidir: fiyatla çarpılır');
  assert.deepEqual(bybitCoz(byS, 'spot').map((e) => [e.ad, e.fiyat, e.hacim]), [['BTC', 45550.7, 962014308.5], ['VELO', 0.001687, 90000]]);
  const bv = bybitCoz(byV, 'vadeli'); assert.deepEqual(bv.map((e) => e.ad), ['PEPE', 'B2'], 'USDC PERP ve tarihli vadeli dışarıda; çarpanlı ad sadeleşir'); assert.ok(yakin(bv[0].fiyat, 0.0000123));
  for (const bos of [null, {}, { data: 'x' }, { result: {} }, { result: { list: [null, {}] } }]) { assert.deepEqual(okxCoz(bos, 'spot'), []); assert.deepEqual(bybitCoz(bos, 'vadeli'), []); }
  const D = borsaDizin({ OKX: [...okxCoz(okxS, 'spot'), ...ov], BYBIT: [...bybitCoz(byS, 'spot'), ...bv] });
  assert.deepEqual(borsaEsle('velo', 0.0016945, D).map((e) => e.kod + ':' + e.tur), ['OKX:spot', 'BYBIT:spot'], 'ad büyük küçük harfe bakmaz');
  assert.equal(borsaEsle('VELO', 0.001704 * (1 + FIYAT_PAYI) * 0.999, D).length, 1, 'pay sınırının hemen içi'); assert.deepEqual(borsaEsle('VELO', 0.0016945 * 1.3, D), [], 'fiyatı tutmayan aynı adlı çift başka tokendir'); assert.deepEqual(borsaEsle('VELO', 0.0016945 / 1.3, D), []);
  assert.deepEqual(borsaEsle('VELO', null, D), [], 'fiyat bilinmiyorsa eşleşme yok'); assert.deepEqual(borsaEsle('YOK', 1, D), []); assert.deepEqual(borsaEsle('PEPE', 0.0000124, D).map((e) => e.kod), ['BYBIT']); assert.deepEqual(borsaEsle('VELO', 0.0017, null), []);
  assert.deepEqual(BORSALAR.map((b) => b.kod), ['BN', 'OKX', 'BYBIT']);
  // istemci: dört istek, yalnız iki resmi adres; Bybit vadeli yanıtı bozuk → o parça boş kalır, neden yazılır
  const ist = []; let okxKapali = false;
  const getir = async (url) => { const u = String(url); ist.push(u); if (u.includes('okx.com')) return okxKapali ? new Response('', { status: 403 }) : new Response(JSON.stringify(u.includes('SPOT') ? okxS : okxV)); return new Response(JSON.stringify(u.includes('category=spot') ? byS : { retCode: 10001, retMsg: 'hata' })); };
  let an = 1e12; const B = new Borsalar({ getir, simdi: () => an });
  assert.deepEqual(B.durum().map((x) => [x.kod, x.durum, x.adet]), [['OKX', 'bekliyor', 0], ['BYBIT', 'bekliyor', 0]]);
  assert.equal(await B.tur(), true);
  assert.deepEqual([...new Set(ist.map((u) => new URL(u).origin))].sort(), ['https://api.bybit.com', 'https://www.okx.com']); assert.equal(ist.length, 4); assert.ok(ist.every((u) => /\/market\/tickers\?(instType|category)=/.test(u)), 'yalnız herkese açık fiyat listesi uçları');
  const d1 = B.durum(); assert.deepEqual(d1.map((x) => [x.durum, x.adet]), [['canli', 4], ['canli', 2]]); assert.equal(d1[0].neden, null); assert.match(d1[1].neden, /vadeli listesi alınamadı: beklenmeyen yanıt/);
  assert.equal(borsaEsle('VELO', 0.0017, B.dizin).length, 2); assert.equal(borsaEsle('APR', 0.0186, B.dizin)[0].tur, 'vadeli');
  // OKX bu konumdan kapanırsa: tek deneme, başka adres yok; eski liste korunur; uzun süre yenilenmezse "eski" diye bildirilir
  okxKapali = true; const once = ist.length; await B.tur(); await B.tur();
  assert.equal(ist.filter((u) => u.includes('okx')).length, 3, '403 sonrası OKX yeniden sorulmaz'); assert.ok(ist.slice(once).every((u) => /^https:\/\/(www\.okx\.com|api\.bybit\.com)\//.test(u)), 'başka adres denenmez');
  assert.equal(borsaEsle('VELO', 0.0017, B.dizin).length, 2, 'eski OKX listesi korunur'); assert.match(B.durum()[0].neden, /403/); assert.equal(B.durum()[0].durum, 'canli');
  an += 3600 * 1000; assert.equal(B.durum()[0].durum, 'eski');
  // baştan kapalıysa "yok": o borsa evrene katılmaz
  const B2 = new Borsalar({ getir, simdi: () => an }); await B2.tur(); assert.deepEqual(B2.durum().map((x) => x.durum), ['yok', 'canli']); assert.deepEqual(borsaEsle('VELO', 0.0017, B2.dizin).map((e) => e.kod), ['BYBIT']);
});

test('süzgeç: yalnız borsada listeli coinler taranır; hacimsiz coine AL sinyali verilmez ve aday sayılmaz; kapatınca her şey geri gelir', async () => {
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn } = sahteBinance(saat);
  const sahte = { dizin: new Map(), kuyruk: {}, durum: () => [{ kod: 'OKX', ad: 'OKX', durum: 'canli', an: 1, neden: null, adet: sahte.dizin.size }], tur: async () => true };
  try {
    const p = new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, simdi: () => saat.ms, borsalar: sahte }); await p.pariteTur(); await p.listeTur(); await calistir(p, saat);
    assert.deepEqual(p.suzgec, { borsa: false, ince: false }, 'Panel sınıfında süzgeç varsayılan kapalı (sunucu açık başlatır)');
    const anahtar = (s) => s.id + '|' + s.kod + '|' + s.t, T0 = p.sinyallerJson().sinyaller, R0 = p.durumJson().satirlar;
    assert.equal(R0.length, 8); assert.ok(T0.length >= 1); assert.ok(R0.every((r) => Array.isArray(r.borsa) && r.borsa.length === 0), 'borsa bilgisi her satırda; bu evrende henüz kimse listeli değil');
    // en çok sinyali olan coin ile bir başka coin OKX'te listeli (fiyatları tutuyor); bir üçüncüsünün adı var ama fiyatı tutmuyor
    const say = new Map(); for (const s of T0) say.set(s.id, (say.get(s.id) || 0) + 1);
    const A = [...say.entries()].sort((a, b) => b[1] - a[1])[0][0], Bid = ['ALPHA_1', 'ALPHA_2', 'ALPHA_3'].find((x) => x !== A), Cid = ['ALPHA_1', 'ALPHA_2', 'ALPHA_3', 'ALPHA_4'].find((x) => x !== A && x !== Bid), L = (id) => p.coin.get(id).L;
    sahte.dizin = borsaDizin({ OKX: [{ ad: L(A).s.toUpperCase(), tur: 'spot', fiyat: L(A).fiyat * 1.01, hacim: 2e6 }, { ad: L(Bid).s.toUpperCase(), tur: 'vadeli', fiyat: L(Bid).fiyat * 0.99, hacim: 3e6 }, { ad: L(Cid).s.toUpperCase(), tur: 'spot', fiyat: L(Cid).fiyat * 2, hacim: 9e6 }] });
    const surum0 = p.surum; assert.equal(await p.borsaTur(), true); assert.ok(p.surum > surum0, 'liste değişince sürüm artar');
    assert.deepEqual(p.satir.get(A).borsa, ['OKX']); assert.equal(p.satir.get(A).bHacim, 2e6); assert.deepEqual(p.satir.get(Bid).borsa, ['OKX']); assert.deepEqual(p.satir.get(Cid).borsa, [], 'adı aynı ama fiyatı iki kat: başka token');
    assert.equal(p.durumJson().satirlar.length, 8, 'süzgeç kapalıyken herkes görünür'); assert.equal(p.sinyallerJson().sinyaller.length, T0.length);
    // borsa şartı
    p.suzgecAyarla({ borsa: true }); let d = p.durumJson();
    assert.deepEqual(d.satirlar.map((r) => r.id).sort(), [A, Bid].sort()); assert.equal(d.meta.borsa.listeli, 2); assert.deepEqual(d.meta.borsa.suzgec, { borsa: true, ince: false }); assert.equal(d.meta.borsa.inceUsd, INCE_USD);
    assert.ok(d.olaylar.every((o) => o.id === A || o.id === Bid) && d.meta.baglam.pompalar.every(([id]) => id === A || id === Bid), 'olaylar ve patlamalar da yalnız evrendeki coinlerden');
    assert.deepEqual(p.sinyallerJson().sinyaller.map(anahtar).sort(), T0.filter((s) => s.id === A || s.id === Bid).map(anahtar).sort(), 'kuralın sinyallerinin alt kümesi: yeni sinyal üretilmez, yalnız seçilir');
    assert.ok(d.sinyaller.every((s) => s.id === A || s.id === Bid)); assert.equal(d.ozet.coin, d.satirlar.filter((r) => !r.kapali && r.tur === 'kripto').length);
    assert.equal(p.coinJson(Cid).sinyal.length, 0, 'evren dışı coinin ayrıntısında da sinyal yok'); assert.equal(p.coinJson(Cid).suzgec.gizlenen, T0.filter((s) => s.id === Cid).length);
    assert.deepEqual(p.coinJson(A).borsa.map((e) => [e.kod, e.tur]), [['OKX', 'spot']]);
    // hacim şartı: yapay evrendeki sinyal anında hacimsizdi (olağan günlük hacim ≈ 4.900 $). Yanına aynı coinde hacimli bir sinyal konur:
    // süzgeç açıkken yalnız hacimli olan kalır; satırdaki sinyal bilgisi de kalanlardan kurulur
    const cA = p.coin.get(A), ince = cA.H.sinyal[cA.H.sinyal.length - 1]; assert.ok(ince.likit < INCE_USD, 'yapay sinyal hacimsiz');
    const hacimli = { ...ince, kod: 'AR-M', t: ince.t - 240 * SAAT, likit: 5 * INCE_USD }; cA.H.sinyal.unshift(hacimli); const nA = cA.H.sinyal.length;
    p.suzgecAyarla({ ince: true });
    assert.deepEqual(p.coinJson(A).sinyal.map((s) => [s.kod, s.t]), [['AR-M', hacimli.t]]); assert.equal(p.coinJson(A).suzgec.gizlenen, nA - 1); assert.equal(p.coinJson(A).suzgec.inceUsd, INCE_USD);
    assert.deepEqual(p.sinyallerJson().sinyaller.map(anahtar), [anahtar({ ...hacimli, id: A })], 'hacimsiz sinyal geçmişte de görünmez');
    assert.deepEqual(p.durumJson().sinyaller.map(anahtar), []); assert.equal(p.satir.get(A).sT, hacimli.t, 'satırın sinyal alanı gizlenen sinyali değil, kalanı gösterir'); assert.equal(p.satir.get(A).sAcik, 1);
    // coin şu an hacimsizse aday da sayılmaz (olağan günlük hacim eşiğin altında); hacmi yeterliyse sayılır
    const cB = p.coin.get(Bid); cB.H.evren = true; cB.H.kural['AR-K1'] = { gecti: true, p: null }; p.satirGuncelle(cB);
    let rB = p.satir.get(Bid); assert.ok(rB.medHacim < INCE_USD); assert.equal(rB.ince, 1); assert.equal(rB.evren, 0); assert.equal(rB.k1, 0); assert.equal(rB.evrenEksik, 'likit');
    assert.equal(p.durumJson().ozet.k1, 0, 'özet sayıları da süzgeçle aynı');
    const medEski = cB.H.g.medHacim; cB.H.g.medHacim = 3 * INCE_USD; p.satirGuncelle(cB); rB = p.satir.get(Bid); assert.equal(rB.ince, undefined); assert.equal(rB.evren, 1); assert.equal(rB.k1, 1);
    cB.H.g.medHacim = NaN; p.satirGuncelle(cB); rB = p.satir.get(Bid); assert.equal(rB.medHacim, null); assert.equal(rB.ince, undefined, 'olağan hacmi henüz ölçülemeyen (yeni) coin hacimsiz diye işaretlenmez'); cB.H.g.medHacim = medEski;
    p.suzgecAyarla({ ince: false }); rB = p.satir.get(Bid); assert.equal(rB.ince, 1, 'hacimsiz bilgisi süzgeç kapalıyken de satırda'); assert.equal(rB.evren, 1); assert.equal(rB.k1, 1, 'süzgeç kapalıyken kuralın dediği görünür');
    assert.equal(p.coinJson(A).sinyal.length, nA); assert.equal(p.satir.get(A).sAcik, 2);
    // kapatınca her şey geri gelir
    cA.H.sinyal.shift(); p.suzgecAyarla({ borsa: false, ince: false }); d = p.durumJson();
    assert.equal(d.satirlar.length, 8); assert.deepEqual(p.sinyallerJson().sinyaller.map(anahtar).sort(), T0.map(anahtar).sort()); assert.deepEqual(d.meta.borsa.suzgec, { borsa: false, ince: false });
    const s1 = p.surum; assert.deepEqual(p.suzgecAyarla({ borsa: false, kotu: 1, ince: 'evet' }), { borsa: false, ince: false }); assert.equal(p.surum, s1, 'değişiklik yoksa sürüm artmaz; tanınmayan alan yok sayılır'); p.dur();
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

test('kalite sunucuda: tablo ekrandaki sinyallerle aynı süzgeçten geçer ve aynı sayım kuralını kullanır; satırda sinyal anındaki hacim; BTC geçmişi ilk açılışta sayfalı iner', async () => {
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn } = sahteBinance(saat);
  const btcIstek = [], btcEski = bn.btcMum.bind(bn); bn.btcMum = async (sayfa) => { btcIstek.push(sayfa); return btcEski(); };
  const sahte = { dizin: new Map(), kuyruk: {}, durum: () => [], tur: async () => true };
  try {
    const p = new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, simdi: () => saat.ms, borsalar: sahte }); await p.pariteTur(); await p.listeTur(); await calistir(p, saat);
    saat.ms += SAAT * 1000; bn.etiket++; await p.listeTur(); await calistir(p, saat);
    // tablo = görünen coinlerin karne sinyalleri; süzgeç kapalıyken hepsi. Sayım: [sonuçlanan, açık]; mumu bitmiş coinde açık işlem "veri bitti" sayılır
    const say = (f) => { let n = 0, a = 0; for (const c of p.coin.values()) for (const k of (c.H && c.H.karne) || []) if (f(c, k)) { if (k.is === 'acik' && !(p.sonSaat - c.M.sonT > 48 * SAAT)) a++; else n++; } return [n, a]; };
    const tum = (K) => (K.gruplar['*'] ? [K.gruplar['*'].n, K.gruplar['*'].acik] : [0, 0]), listeli = (c) => !!(c.borsa && c.borsa.kodlar.length);
    let K = p.meta().kalite; assert.equal(K.gun, KARNE_GUN); assert.equal(K.enAz, EN_AZ); assert.deepEqual(K.bantlar, BANTLAR);
    const hepsi = say(() => true); assert.ok(hepsi[0] + hepsi[1] >= 1); assert.deepEqual(tum(K), hepsi);
    assert.equal(p.meta().kalite, K, 'sürüm değişmedikçe tablo yeniden kurulmaz'); assert.deepEqual(p.durumJson().meta.kalite, K);
    // karneyle tutar: son SINYAL_GUN günün sinyalleri /api/sinyaller ile aynı sayılır
    const T45 = p.sinyallerJson().sinyaller, o45 = grupOzet(T45), k45 = say((c, k) => k.t >= p.sonSaat - SINYAL_GUN * GUN); assert.deepEqual([o45.n, o45.acik], k45);
    // satır: gösterilen sinyalin sinyal anındaki olağan hacmi (kalite grubu bundan bulunur)
    const rS = p.durumJson().satirlar.filter((r) => r.sT); assert.ok(rS.length >= 1); for (const r of rS) { const k = p.coin.get(r.id).H.sinyal.find((x) => x.t === r.sT && x.kod === r.sKod); assert.equal(r.sL, k.likit); assert.equal(kaliteSec(K, r.sKod, r.sL).derece, 'az', 'yapay evrende karar verecek kadar işlem yok'); }
    // hacim şartı: hacimsiz sinyaller tabloya da girmez
    p.suzgecAyarla({ ince: true }); K = p.meta().kalite; assert.deepEqual(tum(K), say((c, k) => k.likit >= INCE_USD));
    assert.ok(Object.keys(K.gruplar).every((a) => !a.endsWith('|0')), 'hacimsiz bant yok');
    // borsa şartı: yalnız listeli coinlerin sinyalleri. Vadeli ucu kapalı ve OKX / Bybit listesi boşken hiçbir coin listeli değildir
    assert.ok([...p.coin.values()].every((c) => !listeli(c)));
    p.suzgecAyarla({ ince: false, borsa: true }); assert.deepEqual(p.meta().kalite.gruplar, {}, 'kimse listeli değilken tablo boş'); assert.equal(kaliteSec(p.meta().kalite, 'AR-K1', 5e4).derece, 'az', 'boş tabloda derece "veri az"');
    const A = [...p.coin.values()].find((c) => c.H && c.H.karne.length).id, L = p.coin.get(A).L; sahte.dizin = borsaDizin({ OKX: [{ ad: L.s.toUpperCase(), tur: 'spot', fiyat: L.fiyat, hacim: 1e6 }] }); await p.borsaTur();
    assert.ok(listeli(p.coin.get(A)), 'OKX eşleşmesi coini listeli yapar'); const yalnizA = say((c) => c.id === A); assert.ok(yalnizA[0] + yalnizA[1] >= 1); assert.deepEqual(tum(p.meta().kalite), yalnizA, 'listeye giren coinin sinyalleri tabloya girer');
    p.suzgecAyarla({ borsa: false }); assert.deepEqual(tum(p.meta().kalite), hepsi);
    // BTC: vadeli ucu açılınca ilk istek kalite penceresini kapsayacak kadar sayfadır; saat devrinde yalnız son sayfa istenir ve sona eklenir
    assert.equal(btcIstek.length, 0, 'vadeli ucu kapalıyken BTC mumu istenmez'); assert.equal(p.meta().btc.var, false);
    bn.vadeliAcik = true; p.vadeli.an = 0; await p.vadeliTur(); assert.ok(btcIstek[0] >= 3, 'ilk istek ' + btcIstek[0] + ' sayfa'); const btcSay = p.btc.D.say; assert.equal(p.meta().btc.ilkT, p.btc.D.t[0]); assert.equal(p.meta().btc.sonT, p.btc.sonT);
    saat.ms += SAAT * 1000; bn.etiket++; await p.listeTur(); p.btc.an = 0; await p.vadeliTur(); assert.equal(btcIstek[btcIstek.length - 1], 1); assert.equal(p.btc.D.say, btcSay + 1, 'yeni kapanan mum sona eklenir, geçmiş korunur');
    p.dur();
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

test('kurallar: mühürlenmemiş öneri dosyası salt okunur kullanılır; dosya yoksa yalnız K1', () => {
  const K = kurallariOku(); assert.deepEqual(K.kurallar, KURAL); assert.match(K.durum, /^ÖNERİ — MÜHÜRLENMEMİŞ/);
  const bos = gecici(); try { const y = kurallariOku(bos); assert.deepEqual(y.kurallar.map((k) => k.kod), ['AR-K1']); assert.deepEqual(y.kurallar[0].K.k, [['tepe90', '<=', 0.25], ['lv3g', '>=', Math.log(1.5)]]); } finally { rmSync(bos, { recursive: true, force: true }); }
});

// ───────────────────────────── arayüz: sütunlar, süzgeçler, yazım ─────────────────────────────
test('sütun kataloğu: her sütunun tanımı var ve panelin ürettiği bir alanı gösterir', async () => {
  assert.equal(new Set(KOLONLAR.map((c) => c.k)).size, KOLONLAR.length, 'yinelenen sütun yok');
  for (const c of KOLONLAR) { assert.ok(GRUPLAR.includes(c.grup), c.k + ' grubu'); assert.ok(c.ad && c.uzun && c.tanim && c.tanim.length > 15, c.k + ' tanımı'); assert.ok(['liste', 'anlik', 'yarim', 'mum', 'kural', 'vadeli', 'borsa'].includes(c.kaynak), c.k + ' kaynağı'); assert.equal(KOLON[c.k], c); }
  assert.ok(GRUPLAR.every((g) => KOLONLAR.some((c) => c.grup === g)), 'boş grup yok');
  // dolu veriyle çalışan panelin satırlarında her sütunun alanı bulunmalı (ölü sütun olmasın)
  const kok = gecici(), saat = { ms: (SON + SAAT + 25 * 60) * 1000 }, { bn } = sahteBinance(saat); bn.vadeliAcik = true;
  try {
    const p = new Panel({ bn, depo: new Depo(join(kok, 'p'), null), kurallar: KURAL, simdi: () => saat.ms }); await p.pariteTur(); await p.listeTur(); await calistir(p, saat); await p.vadeliTur();
    for (let i = 1; i <= 62; i++) { saat.ms += 60000; bn.etiket++; await p.listeTur(); } p.hesapHepsi();
    const r = JSON.parse(JSON.stringify(p.satir.get('ALPHA_1'))), ozel = new Set(['kiv', 'sinyal']);
    for (const c of KOLONLAR) if (!ozel.has(c.k)) { assert.ok(r[c.k] !== undefined && r[c.k] !== null, `"${c.uzun}" (${c.k}) sütununun alanı satırda yok`); assert.notEqual(hucreYaz(c, r), BOS, c.k); assert.doesNotMatch(hucreYaz(c, r), /NaN|undefined|Infinity/, c.k); }
    assert.ok(sayisal(KOLON.sinyal, r) >= 4, 'K1 sağlayan coin sinyal sıralamasında üstte'); p.dur();
  } finally { rmSync(kok, { recursive: true, force: true }); }
});

test('sayı yazımı: Türkçe ondalık virgül, işaretli yüzde, kısaltmada "B" yok, çok küçük fiyatta alt simge', () => {
  assert.deepEqual([0.1284, 26.4655, 105432.1, 4.03, 0.0005885, 0.000000005938, 0, 1].map(fiyatYaz), ['0,1284', '26,4655', '105.432,10', '4,03', '0,0005885', '0,0₈5938', '0', '1,00']);
  assert.deepEqual([0.0812, -0.03, 0, 1.5, 12.345, 0.123].map((v) => yuzdeYaz(v)), ['+%8,12', '−%3,00', '%0,00', '+%150', '+%1.235', '+%12,3']); assert.equal(yuzdeYaz(0.05, false), '%5,00');
  assert.deepEqual([0, 0.004, 12.345, 2157, 144588.5, 999999.6, 6029223, 30032844, 297884451, 999960000, 1234500000, 3.2e12, -2500000].map(usdYaz), ['$0', '$0,004', '$12', '$2.157', '$144.589', '$1 Mn', '$6,03 Mn', '$30,03 Mn', '$297,9 Mn', '$1 Mr', '$1,23 Mr', '$3,2 Tr', '−$2,5 Mn']);
  for (const v of [1, 999, 1e3, 12345, 999999, 1e6, 5.5e7, 1e9, 9.9e11, 1e13]) { assert.doesNotMatch(usdYaz(v) + sayiYaz(v) + katYaz(v), /\dB|\sB\b|bin/, 'bin kısaltması yok: ' + v); assert.match(kisaYaz(v), /^[\d.,]+( Mn| Mr| Tr)?$/); }
  assert.deepEqual([0.33, 1.5, 41.7, 174, 5200, 2.5e6].map(katYaz), ['×0,33', '×1,50', '×41,7', '×174', '×5.200', '×2,5 Mn']); assert.deepEqual([286107, 5259, 1e9, 0].map(sayiYaz), ['286.107', '5.259', '1 Mr', '0']);
  assert.deepEqual([0.97, 1.21, 13.88, 99.6].map(usdYaz), ['$0,97', '$1', '$14', '$100'], '1 doların üstünde kuruş yazılmaz');
  assert.deepEqual(['Ethereum', 'solana', 'BSC', 'Robinhood Chain', 'X Layer', ''].map(zincirKisa), ['ETH', 'SOL', 'BSC', 'Robinhood ', 'X Layer', '']);
  assert.deepEqual([-0.716, 0.45, 0].map(zYaz), ['−0,72', '+0,45', '0,00']); assert.deepEqual([0.583, 0.0639, 1.03].map(oranYaz), ['%58,3', '%6,39', '%103']);
  assert.deepEqual([377.4, 1.5, 0.2].map(gunYaz), ['377 g', '36 sa', '5 sa']); assert.deepEqual([12, 309].map(saatYaz), ['12 sa', '12,9 g']); assert.deepEqual([0.0001, -0.00025, 0].map(fonYaz), ['+%0,010', '−%0,025', '%0,000']);
  for (const f of [fiyatYaz, yuzdeYaz, usdYaz, katYaz, sayiYaz, zYaz, oranYaz, gunYaz, saatYaz, fonYaz]) for (const v of [null, undefined, NaN, Infinity]) assert.equal(f(v), BOS);
  assert.equal(hucreYaz(KOLON.dipOran, { dipOran: 1.25 }), '+%25,0', 'dibe uzaklık oran − 1 olarak'); assert.equal(hucreYaz(KOLON.vadeli, { vadeli: 1 }), 'Var'); assert.equal(hucreYaz(KOLON.vadeli, { vadeli: 0 }), 'Yok'); assert.equal(hucreYaz(KOLON.vadeli, {}), BOS); assert.equal(hucreYaz(KOLON.zincir, { zincir: 'BSC' }), 'BSC'); assert.equal(hucreYaz(KOLON.parite, {}), BOS);
  assert.match(gunSaatMetni(Date.UTC(new Date().getUTCFullYear() - 2, 5, 15, 12) / 1000), /\d{4}/, 'başka yıldan tarihte yıl yazılır'); assert.doesNotMatch(gunSaatMetni(Date.now() / 1000), /20\d\d/); assert.equal(gunSaatMetni(0), BOS);
  assert.deepEqual([12, 89, 90, 300, 5399, 5400, 86400, 400000].map(onceMetni), ['12 sn', '89 sn', '2 dk', '5 dk', '90 dk', '2 sa', '24 sa', '5 gün']); assert.equal(onceMetni(NaN), BOS);
});

test('manuel tarama: girdi çözme, koşullar, hazır taramalar, sıralama ve panoya kopya', () => {
  const C = (k) => KOLON[k];
  assert.equal(girdiCoz(C('d24'), '5'), 0.05); assert.equal(girdiCoz(C('d24'), '%2,5'), 0.025); assert.ok(yakin(girdiCoz(C('d24'), '−3'), -0.03)); assert.ok(yakin(girdiCoz(C('d24'), '-3'), -0.03)); assert.equal(girdiCoz(C('dipOran'), '25'), 0.25); assert.equal(girdiCoz(C('zirveOran'), '25'), 0.25);
  assert.equal(girdiCoz(C('hacim24'), '10k'), 10000); assert.equal(girdiCoz(C('hacim24'), '10 bin'), 10000); assert.equal(girdiCoz(C('hacim24'), '$2,5m'), 2500000); assert.equal(girdiCoz(C('hacim24'), '1,2 Mr'), 1.2e9); assert.equal(girdiCoz(C('hacim24'), '3 milyon'), 3e6);
  assert.equal(girdiCoz(C('hacim24'), '10.000'), 10000, 'nokta binlik ayırıcı'); assert.equal(girdiCoz(C('hacim24'), '1.250.000'), 1250000); assert.equal(girdiCoz(C('hacim24'), '1.250.000,5'), 1250000.5); assert.equal(girdiCoz(C('vk24'), '1.5'), 1.5, 'tek nokta ve üç hane değilse ondalık'); assert.equal(girdiCoz(C('vk24'), '×3'), 3); assert.equal(girdiCoz(C('fiyat'), '0,0005'), 0.0005);
  for (const kotu of ['', '  ', 'abc', '1,2,3', '5x', '--5', '1e5', 'k']) assert.equal(girdiCoz(C('vk24'), kotu), null, JSON.stringify(kotu));
  const r = (o) => ({ id: 'ALPHA_' + o.n, s: o.s || 'S' + o.n, ad: 'Ad ' + o.n, adres: '0x' + o.n, zincir: 'BSC', tur: 'kripto', kapali: 0, hacim24: 1000 * o.n, ...o });
  const S = [r({ n: 1, d24: 0.1, vk24: 4, medHacim: 5000, dipOran: 1.1, sik: 0.2, vk72: 1, evren: 1, k1: 1, yas: 100 }), r({ n: 2, d24: -0.2, vk24: 0.5, medHacim: 500, dipOran: 1.5, evren: 1, yas: 5, ivme5: 5 }), r({ n: 3, d24: 0.02, vadeli: 1, armGecti: 1, arm: -0.1, zincir: 'Solana', k1T: 5 }), r({ n: 4, kapali: 1, d24: 0.5 }), r({ n: 5, tur: 'hisse', s: 'TSLAon' }), r({ n: 6, vadeli: 0, hacim24: 20000, d24: 0.3, dk5: -0.03 })];
  const say = (T, izl) => uygula(S, T, izl).map((x) => x.id.slice(6)).join('');
  assert.equal(say(hazirTarama('tumu')), '6321', 'kapalılar ve hisseler gizli; 24 saatlik hacme göre azalan');
  assert.equal(say({ ...hazirTarama('tumu'), hizli: { ...HIZLI_BOS, kapali: true, tur: 'hepsi' } }), '654321');
  assert.equal(say(hazirTarama('k1')), '1'); assert.equal(say(hazirTarama('arm')), '3'); assert.equal(say(hazirTarama('evren')), '12', '72 saatlik hacim katına göre; boş olan sona'); assert.equal(say(hazirTarama('hareket')), '26', 'ivme ≥ 3 ya da 5 dakikada ≥ %2');
  assert.equal(say(hazirTarama('uyanan')), '1'); assert.equal(say(hazirTarama('sikisma')), '1'); assert.equal(say(hazirTarama('yukselen')), '6', '24 saatlik hacmi 10 bin doların altındakiler girmez'); assert.equal(say(hazirTarama('dusen')), ''); assert.equal(say(hazirTarama('yeni')), '2');
  assert.equal(say(hazirTarama('izleme')), ''); assert.equal(say(hazirTarama('izleme'), new Set(['ALPHA_3', 'ALPHA_1', 'ALPHA_4'])), '31');
  const T = hazirTarama('tumu'); assert.equal(degismis(T), false); T.kosul.push({ k: 'd24', op: '>=', v: 0.05 }); assert.equal(degismis(T), true); assert.equal(say(T), '61'); assert.equal(kosulMetni(T.kosul[0]), 'Değişim 24 sa ≥ +%5,00', 'fiyat değişimi sütununun adı tablonun dışında "Değişim" ile başlar');
  T.kosul.push({ k: 'dipOran', op: '<=', v: 0.2 }); assert.equal(say(T), '1', 'koşullar VE ile; dibe uzaklık ekrandaki yüzdeyle karşılaştırılır; alanı boş olan satır koşulu sağlamaz'); assert.equal(kosulMetni(T.kosul[1]), 'Dibe uzaklık ≤ +%20,0');
  assert.equal(kosulTutar(S[0], { k: 'yok', op: '>=', v: 1 }), true, 'bilinmeyen alan (eski kayıtlı tarama) satırı elemez'); assert.equal(hazirTarama('tumu').kosul.length, 0, 'hazır tarama her seferinde temiz kopya');
  const H = (h) => ({ ...hazirTarama('tumu'), hizli: { ...HIZLI_BOS, ...h } });
  assert.equal(say(H({ vadeli: 'var' })), '3'); assert.equal(say(H({ vadeli: 'yok' })), '6', 'vadeli durumu bilinmeyen coin iki süzgece de girmez'); assert.equal(say(H({ zincir: ['Solana'] })), '3'); assert.equal(say(H({ sinyal: 'son7' })), '31'); assert.equal(say(H({ tur: 'hisse' })), '5');
  assert.equal(say(H({ ara: 's2' })), '2'); assert.equal(say(H({ ara: 'AD 3' })), '3'); assert.equal(say(H({ ara: '0x6' })), '6'); assert.equal(say(H({ ara: 'alpha_1' })), '1'); assert.equal(say(H({ ara: 'İ' })), '', 'Türkçe büyük-küçük harf');
  assert.equal(sirala([...S], ['d24', 1]).map((x) => x.id.slice(6)).join(''), '231645', 'artan; boş değer her yönde sonda'); assert.equal(sirala([...S], ['d24', -1]).map((x) => x.id.slice(6)).join(''), '461325');
  assert.equal(sirala([...S], ['s', 1])[0].s, 'S1'); assert.equal(sirala([...S], ['sinyal', -1])[0].id, 'ALPHA_1');
  assert.ok(KOSUL_ALANLARI.length > 40 && KOSUL_ALANLARI.every((c) => !['kiv', 'sinyal', 'metin', 'evet'].includes(c.tip)));
  for (const h of HAZIR) { assert.ok(h.ad && h.acik.length > 10 && KOLON[h.sirala[0]], h.id); for (const k of h.kosul) assert.ok(KOLON[k.k] && ['>=', '<='].includes(k.op) && Number.isFinite(k.v), h.id); }
  const pano = panoMetni(uygula(S, hazirTarama('tumu')), [C('fiyat'), C('d24'), C('kiv'), C('sinyal'), C('dipOran')]).split('\n');
  assert.equal(pano[0], 'Coin\tAd\tKimlik\tFiyat (USD)\t24 saatlik değişim (Binance)\tSinyal durumu\tEmir defteri fiyatının 30 günlük dibe uzaklığı'); assert.equal(pano.length, 5);
  assert.equal(pano[4], 'S1\tAd 1\tALPHA_1\t\t0,1\tK1 evren\t0,1', 'ondalık virgül; dibe uzaklık oran − 1'); assert.ok(pano.every((x) => x.split('\t').length === 7));
  assert.doesNotMatch(panoMetni([r({ n: 9, s: 'A\tB\nC' })], [C('fiyat')]).split('\n')[1], /\t.*\t.*\t.*\t.*\t/, 'coin adındaki sekme ve satır sonu temizlenir');
  // koşul satırının ipucu: sütunun kısa tanımı (iz adı jargonu olmadan), örnek değer ve değerlerin nerede toplandığı
  assert.deepEqual(dagilim(C('vk24'), [1, 2, 3, 4, 5, 6, 7, 8].map((v) => r({ n: v, vk24: v })).concat([r({ n: 9, vk24: 100, kapali: 1 }), r({ n: 10 })])), { n: 8, alt: 3, orta: 5, ust: 7 }, 'kapalı ve alanı boş coin sayılmaz');
  assert.deepEqual(dagilim(C('vk24'), []), { n: 0, alt: null, orta: null, ust: null }); assert.deepEqual(dagilim(C('dipOran'), [r({ n: 1, dipOran: 1.25 })]), { n: 1, alt: 0.25, orta: 0.25, ust: 0.25 }, 'dibe uzaklık ekrandaki yüzdeyle (oran − 1)');
  assert.deepEqual(['d24', 'hacim24', 'vk24', 'yas', 'tabanSaat', 'islem24'].map((k) => ornekDeger(C(k))), ['5', '10 bin', '3', '30', '24', '1']); for (const c of KOSUL_ALANLARI) assert.notEqual(girdiCoz(c, ornekDeger(c)), null, c.k + ': örnek değer geçerli bir girdi');
  assert.equal(tanimKisa(C('vk24')), 'Son 24 saatin hacmi ÷ olağan günlük hacim.'); assert.equal(tanimKisa(C('r72')), 'Son kapanış ÷ 72 saat önceki kapanış − 1.'); assert.equal(tanimKisa({}), '');
  // koşulda ve koşul seçiminde sütunun adı tablo başlığındaki addır (seçilen ile eklenen aynı adı taşır); fiyat değişimlerinde başına "Değişim" gelir
  assert.equal(kosulAdi(C('vk24')), 'Hacim artışı 24 sa'); assert.equal(kosulAdi(C('medHacim')), C('medHacim').ad); assert.equal(kosulAdi(C('d24')), 'Değişim 24 sa'); assert.equal(kosulAdi(C('saatIci')), 'Değişim bu saat'); assert.equal(kosulAdi(C('fark')), 'Defter farkı'); assert.equal(kosulAdi(C('fiyat')), 'Fiyat'); assert.equal(kosulAdi(C('konum24')), '24 sa konum');
  assert.equal(new Set(KOSUL_ALANLARI.map(kosulAdi)).size, KOSUL_ALANLARI.length, 'koşul adları birbirinden ayırt edilir'); assert.equal(kosulMetni({ k: 'vk24', op: '>=', v: 3 }), 'Hacim artışı 24 sa ≥ ×3,00');
  // etkin taramanın adı: hazır tarama düğmesinde ve sonuç çubuğunda aynı
  const TA = hazirTarama('tumu'); assert.equal(taramaAdi(TA), 'Tümü'); TA.kosul.push({ k: 'vk24', op: '>=', v: 3 }); assert.equal(taramaAdi(TA), 'Tümü + 1 koşul'); TA.kosul.push({ k: 'yas', op: '<=', v: 90 }); assert.equal(taramaAdi(TA), 'Tümü + 2 koşul');
  TA.hizli.vadeli = 'yok'; assert.equal(taramaAdi(TA), 'Tümü + filtre ve 2 koşul'); TA.kosul = []; assert.equal(taramaAdi(TA), 'Tümü + filtre'); TA.hizli.vadeli = 'hepsi'; TA.hizli.ara = 'btc'; assert.equal(taramaAdi(TA), 'Tümü + filtre', 'arama da bir filtredir');
  const TU = hazirTarama('uyanan'); assert.equal(taramaAdi(TU), 'Hacmi uyanan'); TU.kosul.push({ k: 'yas', op: '<=', v: 90 }); assert.equal(taramaAdi(TU), 'Hacmi uyanan + 1 koşul'); TU.kosul.shift(); assert.equal(taramaAdi(TU), 'Hacmi uyanan + koşul değişikliği', 'hazır taramanın kendi koşulu kalkınca sayı verilmez');
  assert.equal(taramaAdi({ hazir: null, hizli: { ...HIZLI_BOS }, kosul: [], sirala: ['hacim24', -1] }), 'Kendi taraman'); for (const h of HAZIR) assert.equal(taramaAdi(hazirTarama(h.id)), h.ad, h.id);
  for (const c of KOSUL_ALANLARI) { const t = tanimKisa(c); assert.ok(t.length > 8 && t.length <= c.tanim.length, c.k); assert.doesNotMatch(t, /tarayıcının|\bizi\b|PRO izleri/, c.k + ': ipucunda iz adı jargonu yok'); }
});

// ───────────────────────────── güvenlik ve sınırlar ─────────────────────────────
test('arayüz iskeleti: dört bölüm ve gezinme sayfada; kodun aradığı her kimlik ve kullandığı her biçem sınıfı tanımlı', () => {
  const oku = (f) => readFileSync(join(PANEL, 'arayuz', f), 'utf8'), html = oku('index.html'), css = oku('panel.css'), JS = ['panel.js', 'sinyalGor.js', 'ozetGor.js', 'kaliteGor.js', 'dom.js'].map(oku).join('\n');
  for (const id of ['gezOzet', 'gezYeni', 'gezGecmis', 'gezTarama', 'gorOzet', 'gorYeni', 'gorGecmis', 'gorTarama', 'rehber', 'ozetSerit', 'ozetIc', 'ipucu', 'grupBaslik', 'yeniRozet', 'yeniArac', 'yeniOzet', 'yeniListe', 'gecmisArac', 'gecmisIc', 'gecmisAciklama', 'akis', 'durumlar', 'baglanti']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.deepEqual([...html.matchAll(/data-gorunum="([a-z]+)"/g)].map((m) => m[1]), ['ozet', 'yeni', 'gecmis', 'tarama'], 'açılış bölümü Özet'); assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
  assert.match(html, /id="gorOzet">/); assert.match(html, /id="gorTarama" hidden>/); assert.match(html, /id="gorYeni" hidden>/); assert.match(html, /id="gorGecmis" hidden>/);
  const sayfada = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(sayfada).size, sayfada.length, 'sayfada yinelenen kimlik yok');
  const tanimli = new Set([...sayfada, ...[...JS.matchAll(/\bid: '([A-Za-z_]+)'/g)].map((m) => m[1])]), aranan = [...new Set([...JS.matchAll(/\$\('([A-Za-z_]+)'\)/g)].map((m) => m[1]))];
  assert.ok(aranan.length > 30); assert.deepEqual(aranan.filter((id) => !tanimli.has(id)), [], 'kodun aradığı ama hiçbir yerde tanımlanmayan kimlik');
  // sinyal bölümlerinin kullandığı her sınıfın biçemi var (yön sınıfları art / eks ve boş birleştirmeler dışında)
  const sinif = new Set(); for (const f of ['sinyalGor.js', 'ozetGor.js', 'kaliteGor.js', 'dom.js']) for (const m of oku(f).matchAll(/class: '([^']+)'/g)) for (const c of m[1].trim().split(/\s+/)) if (c && !c.endsWith('-')) sinif.add(c);   // 'bc bc-' + g gibi birleştirmelerin yarım parçası sayılmaz
  for (const g of ['hedef', 'stop', 'sure', 'acik']) for (const on of ['bc-', 'drm-', 'yg-']) sinif.add(on + g);
  for (const c of ['rh-ic', 'rh-not', 'rh-bas', 'kur', 'kur-et', 'tarama-ust', 'kosul-satir', 'kosul-kur', 'kosul-deger', 'kosul-ipucu', 'kosul-et', 'ki-dagilim', 'sonuc', 'sonuc-arac', 'sayac-not', 'tara-satir', 'tara-durum', 'tara-cubuk', 'td', 'cerceveli', 'buyuk']) sinif.add(c);   // panel.js ve index.html'in manuel tarama ve rehber sınıfları
  for (const c of ['mz-n', 'yl-sonra', 'yl-son', 'dg-im', 'dg-kilavuz', 'kl', 'kl-im', 'kl-iyi', 'kl-orta', 'kl-zayif', 'kl-az', 'ka-n', 'ka-bant', 'ka-0', 'g12']) sinif.add(c);
  const eksik = [...sinif].filter((c) => !new RegExp('\\.' + c.replace(/[-]/g, '\\-') + '(?![\\w-])').test(css)).filter((c) => !['drm-hedef', 'drm-stop', 'drm-acik', 'd1', 'd2', 'd3'].includes(c));
  assert.deepEqual(eksik, [], 'biçemi olmayan sınıf'); for (const c of ['d1', 'd2', 'd3']) assert.match(css, new RegExp('table\\.gecmis \\.' + c + ' \\{ display: none'));
  // manuel tarama: sekmenin ve bölümün adı açık; koşul satırı sayfada açıkta durur (bir pencerenin arkasında değil); tablonun üstünde sonuç çubuğu var
  assert.match(html, />Manuel tarama<\/button>/); assert.match(html, /<h2>Manuel tarama<\/h2>/); for (const et of ['Hazır tarama', 'Filtre', 'Koşul ekle', 'Tara']) assert.match(html, new RegExp(`class="kur-et"[^>]*>${et}<`), et);
  for (const id of ['hazir', 'ara', 'zincir', 'tur', 'vadeli', 'sinyal', 'kapali', 'kAlan', 'kIslec', 'kDeger', 'kBirim', 'dugmeKosul', 'kosulIpucu', 'kosullar', 'dugmeTara', 'taraDurum', 'sayac', 'aciklama', 'dugmeSifirla', 'dugmeDuraklat', 'dugmeKaydet', 'dugmeBildir', 'dugmeSutun', 'dugmeYan', 'dugmeKopyala']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.doesNotMatch(oku('panel.js') + html, /Bu tarayıcı (SAT|yalnız AL)/, '"tarayıcı" günlük dilde web tarayıcısıdır: panel kendine "panel" der'); assert.match(oku('panel.js'), /Bu panel SAT sinyali üretmez\./);
  const yer = (m) => html.indexOf(m); assert.ok(yer('id="gorTarama"') < yer('id="hazir"') && yer('id="hazir"') < yer('id="ara"') && yer('id="ara"') < yer('id="kAlan"') && yer('id="kAlan"') < yer('id="dugmeTara"') && yer('id="dugmeTara"') < yer('id="sayac"') && yer('id="sayac"') < yer('<main class="govde">'), 'sıra: hazır tarama, süzgeç, koşul, taramayı başlat, sonuç çubuğu, tablo');
  // "Taramayı başlat": bölümün tek dolu (vurgulu) düğmesi, adı açık; basınca sunucunun tarama ucuna panelin özel başlığıyla POST eder, ilerlemeyi GET ile izler
  assert.match(html, /<button class="dugme vurgulu buyuk" id="dugmeTara" type="button"[^>]*>Taramayı başlat<\/button>/); assert.equal((html.slice(yer('id="gorTarama"'), yer('<main class="govde">')).match(/class="dugme vurgulu/g) || []).length, 1, 'Manuel tarama bölümünde tek dolu düğme');
  assert.match(oku('panel.js'), /fetch\('\/api\/tara', \{ method: 'POST', headers: \{ 'X-Alpha-Panel': '1' \} \}\)/); assert.match(oku('panel.js'), /fetch\('\/api\/tara', \{ cache: 'no-store' \}\)/); assert.match(oku('panel.js'), /\$\('dugmeTara'\)\.addEventListener\('click', taraBaslat\)/);
  assert.doesNotMatch(oku('panel.js'), /pencereAc\('Koşul ekle'/, 'koşul ekleme ayrı pencerede değil'); assert.match(oku('panel.js'), /tarama: 'Manuel tarama'/);
  // sinyal rehberi tek satırdır: maddeler kendi kabında sarar, kap taşanı gizler (madde yarım kesilmez, bütün düşer); SAT notu ve kapatma düğmesi kabın dışında, sağda
  assert.match(css, /\.rh-ic \{[^}]*flex-wrap: wrap;[^}]*max-height: var\(--rh\);[^}]*overflow: hidden;/); assert.doesNotMatch(css.match(/\n\.rehber \{[^}]*\}/)[0], /flex-wrap/); assert.match(oku('panel.js'), /h\('div', \{ class: 'rh-ic' \},/);
  // üst çubuk: 1150 px altında bölümler ikinci satıra iner; sekmeler sağdaki düğmelerin altına girmez
  assert.match(css, /@media \(max-width: 1150px\) \{ \.ust \{[^}]*flex-wrap: wrap;/);
  // renk yalnız durumu taşır: "süre doldu" içi boş çizilir (dolu gri, yeşil ve maviyle karışır)
  assert.match(css, /\.bc path \{ fill: none; stroke: var\(--notr\)/); assert.doesNotMatch(css, /\.bc-sure path \{[^}]*fill:/, 'süre doldu imi boş kalır'); assert.match(css, /\.bc-hedef path \{ stroke: var\(--art\)/); assert.match(css, /\.bc-stop path \{ stroke: var\(--eks\)/); assert.match(css, /\.yg-sure \{ box-shadow: inset/); for (const tema of [':root {', ':root[data-theme="dark"] {']) assert.match(css.slice(css.indexOf(tema), css.indexOf('}', css.indexOf(tema))), /--notr: #[0-9a-f]{6}/);
});

test('panel kodu: yalnız okur; yalnız resmi Binance, OKX ve Bybit adreslerine gider; yalnız 127.0.0.1 dinler; arayüz güvenilmez metni HTML olarak basmaz', () => {
  const oku = (f) => readFileSync(join(PANEL, f), 'utf8'), sunucuKodu = ['motor.mjs', 'kaynak.mjs', 'borsa.mjs', 'depo.mjs', 'panel.mjs', 'sunucu.mjs'], arayuz = readdirSync(join(PANEL, 'arayuz'));
  const adres = (m) => [...m.matchAll(/https?:\/\/[a-z0-9.-]+[^\s'"`)]*/gi)].map((x) => x[0]);
  const A = sunucuKodu.flatMap((f) => adres(oku(f))).filter((u) => !/^http:\/\/(127\.0\.0\.1|x)\b/.test(u));
  assert.deepEqual([...new Set(A)].sort(), ['https://api.bybit.com', 'https://fapi.binance.com', 'https://www.binance.com/bapi/defi/v1/public', 'https://www.okx.com'], 'sunucu tarafında başka adres yok');
  assert.doesNotMatch(oku('borsa.mjs'), /apiKey|api_key|secret|sign|OK-ACCESS|X-BAPI|\/trade\/|\/account\/|\/order/i, 'borsa listeleri: anahtar, imza, hesap ya da emir ucu yok');
  for (const f of sunucuKodu) { const m = oku(f); assert.doesNotMatch(m, /binance\.com\/fapi|fapi\d|dapi\.binance|\/sapi\//, f + ': konum kısıtını dolanan ya da hesap ucu yok'); assert.doesNotMatch(m, /method:\s*['"](POST|PUT|DELETE)/, f + ': yazan istek yok'); }
  assert.match(oku('sunucu.mjs'), /sunucu\.listen\(port, '127\.0\.0\.1'/); assert.doesNotMatch(oku('sunucu.mjs'), /0\.0\.0\.0|listen\(port\)/);
  // disk: panel yalnız kendi önbelleğine yazar; mühür ve defter yollarına yazan kod yok
  for (const f of sunucuKodu) if (f !== 'depo.mjs') assert.doesNotMatch(oku(f), /writeFile|appendFile|renameSync|unlink|rmSync|truncate/, f + ' diske yazmaz');
  const yorumsuz = (m) => m.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  for (const f of sunucuKodu) { const m = yorumsuz(oku(f)); assert.doesNotMatch(m, /defterler|--muhurle|muhurle\(/, f + ': defter ya da mühürleme yok'); if (f !== 'sunucu.mjs') assert.doesNotMatch(m, /muhur/, f + ': mühür klasörüne dokunmaz'); }
  const sm = yorumsuz(oku('sunucu.mjs')); assert.deepEqual(sm.match(/.*muhur.*/g).map((x) => x.trim()), ["const f = join(kok, 'belgeler', 'muhurler', 'on_kayit_v5_oneri.json');"], 'mühür klasöründen yalnız öneri dosyası, yalnız okunur');
  // depo yalnız kendi kökünün altına yazar: yazan her çağrının yolu this.kok / this.mumKok ile kurulur; tohum yolu yazan çağrılarda geçmez
  for (const st of yorumsuz(oku('depo.mjs')).split('\n').filter((x) => /writeFileSync|appendFileSync|renameSync|truncateSync|mkdirSync/.test(x) && !/^import /.test(x))) assert.doesNotMatch(st, /tohum/i, 'tohum klasörüne yazan satır yok: ' + st.trim().slice(0, 90));
  for (const f of arayuz.filter((x) => x.endsWith('.js'))) { const m = oku(join('arayuz', f)); assert.doesNotMatch(m, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, f + ': HTML olarak basan çağrı yok'); }
  // arayüzün dışarıya açtığı bağlantılar: yalnız bilinen gezginler; hepsi yeni sekmede ve noopener ile
  const D = [...new Set(arayuz.filter((x) => /\.(js|html)$/.test(x)).flatMap((f) => adres(oku(join('arayuz', f)))).map((u) => new URL(u).host))].sort();
  assert.deepEqual(D, ['arbiscan.io', 'basescan.org', 'bscscan.com', 'dexscreener.com', 'etherscan.io', 'lineascan.build', 'solscan.io', 'sonicscan.org', 'suiscan.xyz', 'tronscan.org', 'www.binance.com', 'www.w3.org']);
  const pj = oku('arayuz/panel.js'); assert.equal((pj.match(/target: '_blank'/g) || []).length, (pj.match(/rel: 'noopener noreferrer'/g) || []).length);
  assert.doesNotMatch(pj, /fetch\(['"`]https?:/, 'arayüz yalnız kendi sunucusuna istek atar');
  assert.deepEqual(pj.match(/method: '[A-Z]+'/g), ["method: 'POST'", "method: 'POST'"], 'arayüzün yazan iki isteği: evren düğmesi ve "Taramayı başlat" (ikisi de yalnız panelin kendi sunucusuna)'); assert.match(pj, /fetch\('\/api\/evren\?mod=' \+ [^,]+, \{ method: 'POST', headers: \{ 'X-Alpha-Panel': '1' \} \}\)/);
  assert.deepEqual([...pj.matchAll(/fetch\('([^']*)'[^;]*?method: 'POST'/g)].map((m) => m[1]), ['/api/tara', '/api/evren?mod='], 'POST yalnız bu iki yerel uca gider');
  assert.equal(JSON.parse(readFileSync(join(KOK, 'package.json'), 'utf8')).scripts['alpha:panel'], 'node alpha-panel/sunucu.mjs');
});
