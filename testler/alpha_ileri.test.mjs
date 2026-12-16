// ALPHA RADAR gölge defteri ve anlık görüntü kaydı: öneri KENDİLİĞİNDEN devreye girmez, defter yeniden üretilebilir, sinyal sonucu
// geleceğe bakmaz (önek testi), anlık görüntü yalnız ekler. Veri gerektiren test, veri yoksa atlanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { modelPuanla, kuralBak, sinyalSonucu } from '../tarama/ileri_alpha_radar.mjs';
import { anlikKayit, anlikEkle, sonSaat, ANLIK_KOLON } from '../tarama/veri_alpha_anlik.mjs';
import { donustur } from '../arastirma/alpha_radar/sinav_motoru.mjs';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..'), ONERI = JSON.parse(readFileSync(join(KOK, 'belgeler', 'muhurler', 'on_kayit_v5_oneri.json'), 'utf8'));
const gecici = () => mkdtempSync(join(tmpdir(), 'alpha-ileri-'));

test('öneri dosyası: mühürlenmemiş öneri; model sınavda dondurulan adayla aynı; K1 değiştirilmemiş', () => {
  assert.match(ONERI.durum, /^ÖNERİ — MÜHÜRLENMEMİŞ/);
  const A = JSON.parse(readFileSync(join(KOK, 'arastirma', 'alpha_radar', 'sonuc', 'aday.json'), 'utf8')).Z3.K, M = ONERI.kurallar.find((k) => k.kod === 'AR-M').K;
  assert.equal(M.esik, A.esik); assert.deepEqual(M.model.w, A.model.w); assert.deepEqual(M.model.AD, A.model.AD); assert.deepEqual(M.model.olcek, A.model.olcek);
  assert.deepEqual(ONERI.kurallar.find((k) => k.kod === 'AR-K1').K.k, [['tepe90', '<=', 0.25], ['lv3g', '>=', Math.log(1.5)]]);
  for (const h of Object.values(ONERI.hipotezler)) if (h.kural) { assert.ok(ONERI.kurallar.some((k) => k.kod === h.kural)); assert.ok(h.n >= 60); assert.ok(['isabet', 'kar', 'bicak'].includes(h.olcut)); }
});

test('model puanı: sınav motorundaki dönüşümle aynı; eşik kuralı; eksik iz ortalama sayılır', () => {
  const M = ONERI.kurallar.find((k) => k.kod === 'AR-M').K.model, x = {}; M.AD.forEach((a, q) => { x[a] = M.olcek[a].mu + (q % 5 - 2) * M.olcek[a].sd; });
  let s = M.w[0]; M.AD.forEach((a, q) => { s += M.w[q + 1] * donustur(M.olcek[a], x[a]); }); assert.ok(Math.abs(modelPuanla(M, x) - s) < 1e-12);
  const y = { ...x, lv3g: NaN }; let s2 = M.w[0]; M.AD.forEach((a, q) => { s2 += M.w[q + 1] * donustur(M.olcek[a], y[a]); }); assert.ok(Math.abs(modelPuanla(M, y) - s2) < 1e-12);
  const K1 = ONERI.kurallar.find((k) => k.kod === 'AR-K1').K;
  assert.equal(kuralBak(K1, { tepe90: 0.2, lv3g: 0.5 }).gecti, true); assert.equal(kuralBak(K1, { tepe90: 0.3, lv3g: 0.5 }).gecti, false); assert.equal(kuralBak(K1, { tepe90: 0.2, lv3g: 0.3 }).gecti, false); assert.equal(kuralBak(K1, { tepe90: NaN, lv3g: 0.5 }).gecti, false);
});

test('sinyal sonucu: yalnız sinyalden sonraki mumlar; 14 gün dolmadan karar yok; biten coin eksik işaretiyle kapanır; önek testi', () => {
  const N = 900, D = { say: N, t: new Float64Array(N), o: new Float64Array(N), h: new Float64Array(N), l: new Float64Array(N), c: new Float64Array(N) };
  for (let i = 0; i < N; i++) { const p = 1 + 0.1 * Math.sin(i / 37) + (i >= 500 && i < 520 ? 1.4 : 0); D.t[i] = 1750000000 + i * 3600; D.o[i] = p; D.c[i] = p; D.h[i] = p * 1.01; D.l[i] = p * 0.99; }
  const kes = (n) => ({ say: n, t: D.t.slice(0, n), o: D.o.slice(0, n), h: D.h.slice(0, n), l: D.l.slice(0, n), c: D.c.slice(0, n) });
  const i = 300, tam = sinyalSonucu(D, i, false); assert.ok(tam.sonuc && tam.sonuc.y === 1 && !tam.sonuc.eksik);
  // sinyal mumunun kendisi sonucu etkilemez
  const D2 = kes(N); D2.h[i] = 99; D2.l[i] = 0.001; assert.deepEqual(sinyalSonucu(D2, i, false), tam);
  // 14 gün (336 saat) sonrasındaki mumlar sonucu değiştirmez (önek)
  assert.deepEqual(sinyalSonucu(kes(i + 337), i, false), tam); assert.deepEqual(sinyalSonucu(kes(i + 500), i, false), tam);
  // 14 gün dolmadıysa: canlı coinde açık kalır, verisi biten coinde eldeki mumlarla kapanır ve eksik işaretlenir
  const erken = sinyalSonucu(kes(i + 100), i, false); assert.ok(erken.acik && !erken.sonuc && erken.acik.saat === 99);
  const biten = sinyalSonucu(kes(i + 100), i, true); assert.ok(biten.sonuc && biten.sonuc.eksik === true && biten.sonuc.y === 0);
  // düşen bıçak: +%50'den önce −%30
  const D3 = kes(N); for (let q = i + 5; q < i + 10; q++) D3.l[q] = 0.6 * D3.c[i]; assert.equal(sinyalSonucu(D3, i, false).sonuc.dd, 1); assert.equal(tam.sonuc.dd, 0);
});

test('anlık görüntü: saf dönüşüm, aynı saat iki kez yazılmaz, dosya yalnız büyür', () => {
  const T = [{ alphaId: 'ALPHA_1', symbol: 'AAA', holders: '120', liquidity: '5000.5', marketCap: '1e6', fdv: '', circulatingSupply: '10', totalSupply: '100', price: '0.1', volume24h: '77', count24h: '9', hotTag: 'X', offline: false, listingCex: true, mulPoint: 4 }, { symbol: 'kimliksiz' }, { alphaId: 'ALPHA_2', symbol: 'bbb', fullyDelisted: true }];
  const k = anlikKayit(T, 1800003700, new Set(['BBB'])); assert.equal(k.saat, 1800003600); assert.equal(k.satir.length, 2); assert.equal(k.satir[0].length, ANLIK_KOLON.length);
  const s = Object.fromEntries(ANLIK_KOLON.map((a, q) => [a, k.satir[0][q]])); assert.deepEqual([s.id, s.sahip, s.likidite, s.fdv, s.kapali, s.cex, s.vadeli, s.puanCarpani], ['ALPHA_1', 120, 5000.5, null, 0, 1, 0, 4]);
  assert.equal(k.satir[1][ANLIK_KOLON.indexOf('kapali')], 1); assert.equal(k.satir[1][ANLIK_KOLON.indexOf('vadeli')], 1); assert.equal(k.satir[1][ANLIK_KOLON.indexOf('sahip')], null);
  const d = gecici();
  try {
    assert.equal(anlikEkle(d, k), true); assert.equal(anlikEkle(d, anlikKayit(T, 1800003999)), false); assert.equal(anlikEkle(d, anlikKayit(T, 1800007300)), true);
    const f = join(d, readdirSync(d)[0]); assert.equal(readFileSync(f, 'utf8').trimEnd().split('\n').length, 2); assert.equal(sonSaat(f), 1800007200);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('gölge defter: açık komut (--muhurle) olmadan defter açılmaz', () => {
  const d = join(gecici(), 'defter');
  try { const c = execFileSync(process.execPath, [join(KOK, 'tarama', 'ileri_alpha_radar.mjs')], { env: { ...process.env, ILERI_DIZIN: d, ILERI_VERISIZ: '1' }, encoding: 'utf8' }); assert.match(c, /henüz mühürlenmemiş/); assert.equal(existsSync(d), false); }
  finally { rmSync(dirname(d), { recursive: true, force: true }); }
});

const VERI = existsSync(join(KOK, 'veri', 'alpha', 'liste.json')) && existsSync(join(KOK, 'veri', 'patlama', 'liste.json'));
test('gölge defter: geriye alınmış deneme mührüyle iki koşu aynı zinciri üretir, uyumsuz kayıt yok', { skip: !VERI && 'veri/alpha ve veri/patlama yok' }, () => {
  const d = join(gecici(), 'defter'), env = { ...process.env, ILERI_DIZIN: d, ILERI_VERISIZ: '1', ILERI_GERI_GUN: '120' }, kos = (...a) => execFileSync(process.execPath, [join(KOK, 'tarama', 'ileri_alpha_radar.mjs'), ...a], { env, encoding: 'utf8' });
  try {
    kos('--muhurle'); const D1 = JSON.parse(readFileSync(join(d, 'defter.json'), 'utf8')); kos(); const D2 = JSON.parse(readFileSync(join(d, 'defter.json'), 'utf8'));
    assert.ok(D1.kayitlar.length > 0 && D1.muhur.deneme === true); assert.equal(D2.kayitlar.length, D1.kayitlar.length); assert.equal(D2.kayitlar.at(-1).iz, D1.kayitlar.at(-1).iz); assert.equal(D2.kayitlar.filter((r) => r.uyumsuz).length, 0);
    assert.ok(D1.kayitlar.every((r) => r.t >= D1.muhur.basT)); assert.equal(D2.kosular.length, 2); assert.equal(D2.kosular[1].eklenen, 0);
  } finally { rmSync(dirname(d), { recursive: true, force: true }); }
});
