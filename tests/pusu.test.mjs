// v32: pusu taraması, sinyal masası, kâğıt kasa, zil ve alarmlar, pozisyon takibi, borsalar, mikro yapı. Yapay (tohumlu) veri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const depoKur = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const yukle = (t, fetchFn) => { const eskiF = globalThis.fetch, eskiS = globalThis.localStorage; globalThis.window = globalThis; globalThis.fetch = fetchFn || (async () => ({ status: 200, json: async () => ({}) })); globalThis.localStorage = depoKur(); const L = motoruYukle(); t.after(() => { try { L.durdur(); } catch (e) { /* */ } globalThis.fetch = eskiF; globalThis.localStorage = eskiS; }); return L; };
const yk = (a, b, m, e = 1e-9) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${m || ''} ${a} ≠ ${b}`);
const H = 3600, T0 = 1764000000 - (1764000000 % H);
/** sakin, hafif dalgalı saatlik seri; son mum ayrıca verilir */
function seri(n, o = {}) { let z = o.tohum || 11; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, l = []; let p = o.p || 100; for (let i = 0; i < n; i++) { const a = p; p += (r() - 0.5) * (o.gen || 0.3) - (p - (o.p || 100)) * 0.05; const v = 3e6 * (0.8 + 0.4 * r()); l.push({ t: T0 + i * H, o: a, h: Math.max(a, p) + 0.1, l: Math.min(a, p) - 0.1, c: p, v, tb: v * (0.5 + (o.akis || 0) / 2) }); } return l; }
const ek = (l, o) => { const s = l[l.length - 1]; const b = { t: s.t + H, o: s.c, h: Math.max(s.c, o.c) * 1.0005, l: Math.min(s.c, o.c) * 0.9995, c: o.c, v: o.v, tb: o.v * (0.5 + o.akis / 2) }; return l.concat([b]); };
const enk = (l, n) => Math.min(...l.slice(-n).map((b) => b.l)), enb = (l, n) => Math.max(...l.slice(-n).map((b) => b.h));
const BTC = { b24: 0, bt: 1 };

test('ölçüler: ATR, hacim katı, akış, aralıklar ve bant elle hesapla aynı; yetersiz geçmişte null', (t) => {
  const L = yukle(t), l = ek(seri(400), { c: 99, v: 9e6, akis: -0.3 }), M = L.tarama.olc(l);
  assert.equal(L.tarama.olc(l.slice(0, 280)), null);
  const o7 = l.slice(-169, -1).reduce((a, b) => a + b.v, 0) / 168; yk(M.kat, 9e6 / o7); yk(M.akis, -0.3); yk(M.h7, enb(l.slice(0, -1), 168)); yk(M.l3, enk(l.slice(0, -1), 72)); yk(M.h2, enb(l.slice(0, -1), 48));
  let a = 0; l.forEach((b, i) => { const pc = i ? l[i - 1].c : b.o, tr = (Math.max(b.h, pc) - Math.min(b.l, pc)) / b.c; a = i ? a + (tr - a) / Math.min(i + 1, 48) : tr; }); yk(M.atr, a);
  const s72 = l.slice(-73, -1), v = s72.reduce((x, b) => x + b.v, 0), tb = s72.reduce((x, b) => x + b.tb, 0); yk(M.akis72, (2 * tb - v) / v);
  L.tarama.bant(l, M); const w = (e, n) => { let s = 0, q = 0; for (let k = 0; k < n; k++) { s += l[e - k].c * (n - k); q += n - k; } return s / q; }, P = [55, 89, 144, 233].map((n) => w(l.length - 1, n)); yk(M.bu, Math.max(...P)); yk(M.ba, Math.min(...P));
});

test('stratejiler bağımsız ve tek tek koşula bağlı: her koşul bozulunca sinyal düşer; sonraki mumlar geçmiş sinyali değiştirmez', (t) => {
  const L = yukle(t), tara = (l, B = BTC, iz) => L.tarama.tara(l, iz, B).map((x) => x.s + x.yon);
  // Sıkışma SAT
  const d = seri(400), sk = (o = {}) => ek(d, { c: enk(d, 48) * 0.985, v: 9e6, akis: -0.3, ...o });
  assert.deepEqual(tara(sk()), ['sikisma-1']); assert.deepEqual(tara(sk({ v: 5.5e6 })), [], 'hacim'); assert.deepEqual(tara(sk({ akis: -0.1 })), [], 'akış'); assert.deepEqual(tara(sk({ c: enk(d, 48) * 1.001 })), [], 'kırılım'); assert.deepEqual(tara(sk(), { b24: 0.02, bt: 1 }), [], 'BTC ters'); assert.deepEqual(tara(sk(), null), [], 'BTC bilinmiyor');
  const tr = d.map((b, i) => ({ ...b, o: b.o * (1 + i * 0.002), h: b.h * (1 + i * 0.002), l: b.l * (1 + i * 0.002), c: b.c * (1 + i * 0.002) })); assert.ok(!tara(ek(tr, { c: enk(tr, 48) * 0.97, v: 9e6, akis: -0.3 })).includes('sikisma-1'), 'bant açık');
  const or = d.map((b, i) => ({ ...b, o: b.o * (1 + i * 0.0004), h: b.h * (1 + i * 0.0004), l: b.l * (1 + i * 0.0004), c: b.c * (1 + i * 0.0004) })), ol = ek(or, { c: enk(or, 48) * 0.97, v: 9e6, akis: -0.3 }), OM = L.tarama.bant(ol, L.tarama.olc(ol)), bo = OM.bant / OM.atr; assert.ok(bo > 1.6 && bo < 9, 'bant/ATR ' + bo); assert.ok(!tara(ol).includes('sikisma-1'), 'bant orta genişlikte');
  // Toplama AL
  const q = seri(400, { akis: 0.025 }), tp = (o = {}) => ek(o.l || q, { c: enb(o.l || q, 72) * 1.004, v: 6e6, akis: 0.05, ...o });
  assert.deepEqual(tara(tp()), ['toplama1']); assert.equal(L.tarama.tara(tp(), null, BTC)[0].yildiz, false); assert.equal(L.tarama.tara(tp({ l: seri(400, { akis: 0.035 }) }), null, BTC)[0].yildiz, true);
  assert.deepEqual(tara(tp(), { b24: 0, bt: -1 }), [], 'BTC altında'); assert.deepEqual(tara(tp({ l: seri(400, { akis: 0.015 }) })), [], '72s akış'); assert.deepEqual(tara(tp({ akis: -0.05 })), [], 'satıcı mumu'); assert.deepEqual(tara(tp({ v: 4e6 })), [], 'hacim'); assert.deepEqual(tara(tp({ c: enb(q, 72) * 0.999 })), [], 'kırılım yok');
  // Dağıtım SAT (sıkışma kapalıyken tek başına)
  const g = seri(400, { akis: -0.07 }), dg = (o = {}) => ek(o.l || g, { c: enk(o.l || g, 72) * 0.996, v: 6e6, akis: -0.05, ...o });
  assert.deepEqual(tara(dg()), ['dagitim-1']); assert.deepEqual(tara(dg({ l: seri(400, { akis: -0.05 }) })), [], '72s satıcı'); assert.deepEqual(tara(dg(), BTC, (id) => id !== 'dagitim'), [], 'kapatılan strateji susar');
  // geleceğe bakmama: önek aynı
  const uz = ek(ek(sk(), { c: 90, v: 2e6, akis: 0 }), { c: 120, v: 9e7, akis: 0.9 }); assert.deepEqual(tara(uz.slice(0, 401)), ['sikisma-1']);
  // kurulan işlem: stop 3 ATR
  const x = L.tarama.tara(sk(), null, BTC)[0], M = L.tarama.olc(sk()); yk(x.r, 3 * M.atr); yk(x.stop, M.c * (1 + 3 * M.atr));
});

test('işlem yürütme: stop önce sayılır, hedef 2R, 7 gün dolunca kapanış, kısa yönde ayna', (t) => {
  const L = yukle(t), il = L.tarama.ilerlet, P = (y = 1) => ({ yon: y, p: 100, stop: 100 - y * 5, r: 0.05, cikis: 'h2' }), b = (o, h, l, c) => ({ o, h, l, c });
  yk(il(P(), b(100, 111, 94, 105)).R, -1, 'aynı mumda ikisi: stop'); yk(il(P(), b(93, 94, 92, 93)).R, -1.4, 'boşlukta açılış fiyatı'); yk(il(P(), b(100, 110.01, 99, 109)).R, 2); assert.equal(il(P(), b(100, 109.9, 95.1, 105)), null);
  yk(il(P(-1), b(100, 105, 99, 101)).R, -1); yk(il(P(-1), b(100, 101, 89.99, 95)).R, 2); yk(L.tarama.R(P(-1), 95), 1);
  const u = P(); let z = null, n = 0; while (!z) { z = il(u, b(100, 103, 98, 101)); n++; } assert.equal(n, 168); yk(z.R, 0.2); assert.equal(z.neden, '7 gün doldu');
  const iz = { yon: 1, p: 100, stop: 95, r: 0.05, cikis: 'iz', ilkUc: 99 }; assert.equal(il(iz, b(100, 105, 99, 104)), null); assert.equal(iz.stop, 100, 'yarı alınınca stop girişe'); for (let k = 0; k < 11; k++) il(iz, b(110, 112, 108, 111)); assert.equal(iz.stop, 100); for (let k = 0; k < 50; k++) il(iz, b(110, 112, 108, 111)); assert.equal(iz.stop, 108); yk(il(iz, b(109, 109, 107, 108)).R, (1 + 1.6) / 2);
});

test('nöron: sakin piyasada susar, hacim + ivme patlamasında ateşler, dinlenir; eksik ve bozuk veri ateşletmez', (t) => {
  const L = yukle(t), N = L.tarama.Noron, n = new N('X'); let q = 1e8, p = 1, at = 0, s = 0; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  for (let k = 0; k < 400; k++) { q += (r() - 0.5) * 4e4; p *= 1 + (r() - 0.5) * 0.0006; if (n.gor({ t: 1e6 + k * 20, p, q, h: 1.03, l: 0.97 })) at++; } assert.equal(at, 0, 'sakin');
  let ilk = 0; for (let k = 400; k < 440; k++) { q += 1.2e6; p *= 1.0035; if (n.gor({ t: 1e6 + k * 20, p, q, h: Math.max(1.03, p), l: 0.97 })) { at++; if (!ilk) ilk = k; } } assert.ok(at >= 1 && ilk < 420, 'ateş ' + ilk); assert.ok(at <= 2, 'dinlenme');
  const m = new N('Y'); for (let k = 0; k < 30; k++) { assert.equal(m.gor({ t: 1e6 + k * 400, p: 1 + k, q: 1e9 * k, h: 99, l: 0 }), false, 'seyrek veri'); } assert.equal(m.gor({ t: 2e6, p: NaN, q: 1, h: 1, l: 1 }), false); assert.ok(Number.isFinite(m.V));
});

test('masa: gözlemci coinleri kendisi bulur, derin kaynak önceliklidir, canlı sinyal bir kez zil çalar, geçmiş sinyal çalmaz, sonuç işlenir', (t) => {
  const asilSaat = Date.now; Date.now = () => Math.floor(asilSaat() / 36e5) * 36e5 + 60000 + (asilSaat() % 5000); t.after(() => { Date.now = asilSaat; }); // saat kapanışından 1 dakika sonra
  const L = yukle(t), S = L.sinyal; S.sifirla(); const su = Math.floor(Date.now() / 1000);
  for (let k = 0; k < 3; k++) { S.ver('SOL', { t: su - 60 + k * 20, p: 70, q: 1e9, h: 72, l: 68, pz: 'BYBIT:SOLUSDT' }, 'by'); S.ver('SOL', { t: su - 59 + k * 20, p: 70, q: 2e9, h: 72, l: 68, pz: 'BINANCE_FUTURES:solusdt', sem: 'SOLUSDT' }, 'bn'); }
  const c = S.coin().SOL; assert.equal(c.kay, 'bn'); assert.equal(c.pz, 'BINANCE_FUTURES:solusdt'); S.ver('SOL', { t: su, p: 71, q: 1e9, h: 72, l: 68, pz: 'OKEX:SOL-USDT-SWAP' }, 'okx'); assert.equal(c.kay, 'bn', 'Binance yaşıyorsa OKX beklesin');
  // saat kapanışında sinyal: zamanı şimdiye kaydır
  const kay = Math.floor(su / H) * H - H - (T0 + 400 * H), g = seri(400, { akis: -0.07 }), l = ek(g, { c: enk(g, 72) * 0.996, v: 6e6, akis: -0.05 }).map((b) => ({ ...b, t: b.t + kay }));
  c.l = l; const K0 = L.zil.kayit().length; S.degerlendir(c, true); let x = S.liste().filter((q) => q.base === 'SOL'); assert.equal(x.length, 1); assert.equal(x[0].s, 'dagitim'); assert.equal(x[0].acik, true);
  const zil = () => L.zil.kayit().length - K0; const taze = su - (x[0].t + H) < 900; assert.ok(taze); if (taze) { assert.equal(zil(), 1); assert.equal(L.zil.liste().length, 1); }
  S.degerlendir(c, true); assert.equal(S.liste().length, 1, 'aynı sinyal iki kez eklenmez'); assert.ok(!S.liste()[0].n, 'giriş mumu işleme sayılmaz'); if (taze) assert.equal(zil(), 1);
  c.l = l.concat([{ t: l[l.length - 1].t + H, o: 98, h: 98.1, l: 60, c: 61, v: 3e6, tb: 1.5e6 }]); S.degerlendir(c, true); x = S.liste()[0]; assert.equal(x.acik, false); yk(x.R, 2); assert.equal(x.neden, 'hedef 2R');
  // canlı değilse (geçmiş doldurma) taze sinyal bile çalmaz
  S.sifirla(); S.ver('XRP', { t: su, p: 1, q: 1e9, h: 1, l: 1, pz: 'BINANCE_FUTURES:xrpusdt', sem: 'XRPUSDT' }, 'bn'); S.coin().XRP.l = l; const kx = L.zil.kayit().length; S.degerlendir(S.coin().XRP, false); assert.equal(S.liste().length, 1); assert.equal(L.zil.kayit().length, kx);
  // geçmişten yüklenen sinyal zil çalmaz
  const k1 = L.zil.kayit().length; S.sifirla(); S.ver('ADA', { t: su, p: 1, q: 1e9, h: 1, l: 1, pz: 'BINANCE_FUTURES:adausdt', sem: 'ADAUSDT' }, 'bn'); const a = S.coin().ADA; a.l = l.concat(Array.from({ length: 5 }, (_, i) => ({ ...l[l.length - 1], t: l[l.length - 1].t + (i + 1) * H, v: 3e6, tb: 1.5e6, o: l[l.length - 1].c, h: l[l.length - 1].c * 1.001, l: l[l.length - 1].c * 0.999 }))).map((b) => ({ ...b, t: b.t - 5 * H })); S.gecmis(a);
  assert.equal(S.liste().filter((q) => q.base === 'ADA' && q.s === 'dagitim').length, 1); assert.equal(S.liste()[0].canli, false); assert.equal(L.zil.kayit().length, k1);
  for (const sek of ['sinyal', 'pusu', 'kasa', 'kural']) { S.sekme(sek); const h = L.masa.html(); assert.ok(h.length > 200, sek); assert.doesNotMatch(h, /NaN|undefined|KİTAPLIK/, sek); }
  S.sekme('kural'); const h = L.masa.html(); for (const z of [/Sıkışma Kırılımı/, /Toplama Kırılımı/, /Dağıtım Kırılımı/, /DENENİP ELENENLER/, /sınavı geçti/]) assert.match(h, z);
});

test('kâğıt kasa: büyüklük riskten, ücret düşülür, stop önce, hedef, yarı + iz, geç giriş, kasa toplamı tutar', (t) => {
  const L = yukle(t), K = L.kasa, D = () => K.durum(); D().bas = D().para = 1000; D().risk = 1; D().acik.length = 0; D().biten.length = 0;
  const a = K.ekle({ base: 'SOL', pz: 'X:Y', yon: 1, p: 100, stop: 98, hedef: 104 }); yk(a.riskUsd, 10); yk(a.buyukluk, 500); assert.equal(K.ekle({ base: 'S', pz: 'X:Y', yon: 1, p: 100, stop: 101 }), null, 'ters stop'); assert.equal(K.ekle({ base: 'S', pz: 'X:Y', yon: 1, p: 100, stop: 99.99 }), null, 'sıfıra yakın risk');
  const t1 = a.sonT; K.mum(a, { t: t1 + 60, o: 100, h: 103, l: 99, c: 102 }); assert.equal(D().acik.length, 1); K.mum(a, { t: t1 + 60, o: 1, h: 1, l: 1, c: 1 }); assert.equal(D().acik.length, 1, 'aynı mum iki kez işlenmez');
  K.mum(a, { t: t1 + 120, o: 102, h: 105, l: 97, c: 104 }); assert.equal(D().acik.length, 0); yk(D().biten[0].R, -1, 'stop önce'); yk(D().para, 1000 - 10 - 500 * 12 / 1e4);
  const b = K.ekle({ base: 'E', pz: 'X:Y', yon: -1, p: 100, stop: 102, hedef: 96 }); K.mum(b, { t: b.sonT + 60, o: 100, h: 101, l: 95, c: 96 }); yk(D().biten[1].R, 2); const oz = K.ozet(); assert.equal(oz.n, 2); yk(oz.kaz, 0.5); yk(oz.toplam, D().para); assert.ok(oz.dd > 0);
  const c = K.ekle({ base: 'G', pz: 'X:Y', yon: 1, p: 100, stop: 95, hedef: 110, cikis: 'h2' }); K.gec(c, 102); yk(c.p, 102); yk(c.r, 7 / 102); yk(c.riskUsd, c.buyukluk * c.r); const d = K.ekle({ base: 'G', pz: 'X:Y', yon: 1, p: 100, stop: 95 }); K.gec(d, 94); assert.ok(!D().acik.includes(d), 'stopun ötesinde alınmaz');
  const buy = K.ekle({ base: 'B', pz: 'X:Y', yon: 1, p: 100, stop: 99.94 }); assert.ok(Math.abs(buy.buyukluk - D().para * 10) < 1e-6, 'en çok 10 kat'); yk(buy.riskUsd, buy.buyukluk * buy.r);
});

test('alarmlar: sınırsız, yalnız geçişte ve kendi sembolünde çalar, bir kez / her geçiş, tam fiyatta kurulan önce uzaklaşmayı bekler', (t) => {
  const L = yukle(t), A = L.alarmlar, calan = () => L.zil.liste().filter((u) => /^alarm/.test(u.anahtar)).length; A.liste().length = 0;
  const say = 150; for (let k = 0; k < say; k++) A.ekle(1000 + k); assert.equal(A.liste().length, say); assert.equal(A.ekle(NaN), null);
  A.fiyat('OKEX:BTC-USDT-SWAP', 999); assert.equal(calan(), 0); A.fiyat('BINANCE:btcusdt', 2000); A.fiyat('BINANCE:btcusdt', 900); assert.equal(calan(), 0, 'başka piyasa'); A.fiyat('OKEX:BTC-USDT-SWAP', 1000.5); assert.equal(calan(), 1); assert.equal(A.liste()[0].acik, false); A.fiyat('OKEX:BTC-USDT-SWAP', 999); A.fiyat('OKEX:BTC-USDT-SWAP', 1000.6); assert.equal(calan(), 1, 'bir kez');
  A.fiyat('OKEX:BTC-USDT-SWAP', 1005.5); assert.equal(A.liste().filter((x) => !x.acik).length, 6, 'aradan geçilenlerin hepsi çalar');
  A.liste().length = 0; const h = A.ekle(50, { tek: false, not: 'bölge' }); A.fiyat('OKEX:BTC-USDT-SWAP', 49); A.fiyat('OKEX:BTC-USDT-SWAP', 51); assert.ok(h.acik && h.caldi > 0); const c1 = h.caldi; A.fiyat('OKEX:BTC-USDT-SWAP', 49); assert.equal(h.caldi, c1, '60 sn susar'); h.caldi = Date.now() - 61000; A.fiyat('OKEX:BTC-USDT-SWAP', 51); assert.ok(h.caldi > c1 - 61000);
  A.liste().length = 0; A.fiyat('OKEX:BTC-USDT-SWAP', 70); const e = A.ekle(70); A.fiyat('OKEX:BTC-USDT-SWAP', 71); assert.equal(e.acik, true); A.fiyat('OKEX:BTC-USDT-SWAP', 69); assert.equal(e.acik, false); A.sil(e.id); assert.equal(A.liste().length, 0);
  A.fiyat('OKEX:BTC-USDT-SWAP', 70); const e2 = A.ekle(70); A.fiyat('OKEX:BTC-USDT-SWAP', 69); assert.equal(e2.acik, true, 'tam fiyattan uzaklaşmak geçiş değildir'); A.fiyat('OKEX:BTC-USDT-SWAP', 71); assert.equal(e2.acik, false); A.liste().length = 0;
  const ui = L.durum().ui; assert.ok(Array.isArray(ui.alarmlar)); assert.match(globalThis.localStorage.getItem('lie.v11.ui'), /"alarmlar"/, 'kalıcı');
});

test('pozisyon hesabı: kâr, R, ücret, tasfiye, hedge; olaylar bir kez uyarır; uygulamalar kaydı doğru değiştirir', (t) => {
  const L = yukle(t), Z = L.poz, P = { yon: 1, giris: 100, adet: 2, kal: 10, stop: 95, stop0: 95, tp: [105, 110, 0], ad: 'X', bil: {} };
  let h = Z.hesap(P, 104); yk(h.brut, 8); yk(h.ucret, 204 * 2 * 5 / 1e4); yk(h.net, 8 - h.ucret); yk(h.R, 0.8); yk(h.teminat, 20); yk(h.tasfiye, 100 * (1 - 0.1 + 0.005)); yk(h.riskUsd, 10); assert.equal(h.tp.length, 2); yk(h.tp[0].usd, 10);
  h = Z.hesap({ ...P, yon: -1, stop: 105, stop0: 105 }, 104); yk(h.R, -0.8); yk(h.brut, -8); yk(h.tasfiye, 100 * (1 + 0.1 - 0.005));
  h = Z.hesap({ ...P, hedge: { adet: 1, giris: 104 } }, 100); yk(h.hedge, 4);
  const say = () => L.zil.liste().length, s0 = say(); Z.olay('a', P, 104); assert.equal(say(), s0); Z.olay('a', P, 105); assert.equal(say(), s0 + 2, 'hedef 1 ve 1R'); Z.olay('a', P, 106); assert.equal(say(), s0 + 2); Z.olay('a', P, 95.5); assert.equal(say(), s0 + 3, 'stopa yaklaştı'); Z.olay('a', P, 94.9); assert.equal(say(), s0 + 4); Z.olay('a', P, 94); assert.equal(say(), s0 + 4);
});

test('pozisyon okuması: duvar + emilim → ENGELDE ve hedge/kısmi önerisi; yapı ters → TEZ BOZULDU, stopu uzağa taşıma yok; uyumlu → sağlam; stopsuz → önce stop', (t) => {
  const L = yukle(t), Z = L.poz, P = { yon: 1, giris: 100, adet: 2, kal: 5, stop: 97, stop0: 97, tp: [110], tf: 300, bil: {} }, mk = (o = {}) => ({ lam: 1, t: 5, z: 0.5, net5: 1, dp5: 1, bek: 1, emilim: 0, sig: 2, ...o });
  const B = (o = {}) => ({ p: 103, atr: 1, tfAd: '5d', yapi: { durum: 1, ana: 1, ic: 1, icStop: 101.5, anaStop: 99 }, ust: { durum: 1, ana: 1, ad: '15d' }, mikro: mk(), duvarOn: null, duvarArka: null, oi15: NaN, dp15: NaN, fon: NaN, btc: NaN, ...o }), bak = (b, p = P) => { const h = Z.hesap(p, b.p), o = Z.oku(p, h, b); return { o, l: Z.secenek(p, h, o, b) }; };
  let r = bak(B()); assert.equal(r.o.durum, 'saglam'); assert.match(r.l.map((x) => x.ad).join('|'), /1R|Bekle/);
  const w = { p: 103.3, v: 5e6, tuttu: 3, uzAtr: 0.3, bekle: 0 }; r = bak(B({ duvarOn: w, duvarArka: { p: 101, v: 2e6, tuttu: 0 } })); assert.equal(r.o.durum, 'engel'); let m = r.l.map((x) => x.ad).join('|'); assert.match(m, /kısmi kâr/); assert.match(m, /Hedge/); const hd = r.l.find((x) => x.is && x.is.tip === 'hedge'); assert.ok(hd.is.adet >= 0.25 * P.adet && hd.is.adet <= 0.6 * P.adet + 1e-9); assert.match(hd.m, /hedge'siz 0\.50R, hedge'le 0\.3[34]R/); assert.ok(!bak(B({ duvarOn: w, yapi: { durum: 1, ana: 1, ic: 1, icStop: 102.5, anaStop: 99 } })).l.some((x) => /Hedge/.test(x.ad)), 'geri verilecek kâr küçükse hedge önerilmez');
  r = bak(B({ duvarOn: { ...w, tuttu: 0 } })); assert.notEqual(r.o.durum, 'engel', 'denenmemiş duvar tek başına engel değildir'); r = bak(B({ duvarOn: { ...w, tuttu: 0 }, mikro: mk({ emilim: -1 }) })); assert.equal(r.o.durum, 'engel');
  r = bak(B({ yapi: { durum: -1, ana: -1, ic: -1, icStop: NaN, anaStop: NaN }, ust: { durum: -1, ana: -1, ad: '15d' } })); assert.equal(r.o.durum, 'bozuk'); m = r.l.map((x) => x.ad + x.m).join('|'); assert.match(m, /Planına sadık kal/); assert.match(m, /UZAĞA taşımak yasak/); for (const x of r.l) if (x.is && x.is.tip === 'stop') assert.ok(x.is.p > P.stop, 'stop yalnız daralır');
  const bz = { durum: -1, ana: -1, ic: -1, anaStop: NaN }, us = { durum: -1, ana: -1, ad: '15d' }; r = bak(B({ yapi: { ...bz, icStop: 101.5 }, ust: us })); assert.ok(r.l.some((x) => /Stopu daralt/.test(x.ad) && x.is.p === 101.5)); r = bak(B({ yapi: { ...bz, icStop: 96 }, ust: us })); assert.ok(!r.l.some((x) => /Stopu daralt/.test(x.ad)), 'gevşeten stop önerilmez');
  r = bak(B({ yapi: { durum: -1, ana: -1, ic: -1, icStop: NaN, anaStop: NaN } })); assert.notEqual(r.o.durum, 'bozuk', 'üst dilim destekliyorsa tek dilim bozmaz');
  r = bak(B({ p: 96.9 })); assert.equal(r.o.durum, 'stop', 'stop geçildiyse başka hüküm yok'); assert.equal(r.l[0].is.tip, 'bitir'); assert.doesNotMatch(r.l.map((x) => x.ad + x.m).join('|'), /Bekle|çalışıyor/); r = bak(B({ p: 98 })); assert.notEqual(r.o.durum, 'saglam', '−0,67R iken sağlam denmez');
  r = bak(B(), { ...P, stop: 0, stop0: 0 }); assert.match(r.l[0].ad, /^Stopunu yaz/); r = bak(B(), { ...P, kal: 100 }); assert.match(r.l.map((x) => x.ad).join('|'), /tasfiye fiyatının ötesinde/);
  const K = { ...P, yon: -1, stop: 106, stop0: 106, giris: 103.5 }; r = bak(B({ yapi: { durum: 1, ana: 1, ic: 1, icStop: 104, anaStop: 105 }, ust: { durum: 1, ana: 1, ad: '15d' } }), K); assert.equal(r.o.durum, 'bozuk', 'kısa yönde ayna');
});

test('borsalar: 27 borsanın parite adları doğru çözülür, katlı coinler birleşir, mum kaynağı ya kendisi ya işaretli vekildir', (t) => {
  const L = yukle(t), o = (m) => L.borsa.oku(m), bek = [['OKEX:BTC-USDT-SWAP', 'BTC', 'USDT', 'perp'], ['OKEX:BTC-USDT', 'BTC', 'USDT', 'spot'], ['BINANCE_FUTURES:1000pepeusdt', 'PEPE', 'USDT', 'perp'], ['BINANCE_FUTURES:btcusd_perp', 'BTC', 'USD', 'perp'], ['BINANCE:ethbtc', 'ETH', 'BTC', 'spot'], ['BYBIT:SOLUSDT', 'SOL', 'USDT', 'perp'], ['BYBIT:SOLUSDT-SPOT', 'SOL', 'USDT', 'spot'], ['BITGET:BTCUSDT-SPOT', 'BTC', 'USDT', 'spot'], ['GATEIO:BTC_USDT', 'BTC', 'USDT', 'perp'], ['MEXC:SOL_USDT', 'SOL', 'USDT', 'perp'], ['MEXC:SOLUSDT', 'SOL', 'USDT', 'spot'], ['MEXC_FUTURES:SOL_USDT', 'SOL', 'USDT', 'perp'], ['KUCOIN:XBTUSDTM', 'BTC', 'USDT', 'perp'], ['KUCOIN:BTC-USDT', 'BTC', 'USDT', 'spot'], ['HYPERLIQUID:kPEPE', 'PEPE', 'USD', 'perp'], ['KRAKEN:PF_XBTUSD', 'BTC', 'USD', 'perp'], ['KRAKEN:XBT/USD', 'BTC', 'USD', 'spot'], ['BITMEX:XBTUSDT', 'BTC', 'USDT', 'perp'], ['DERIBIT:SOL_USDC-PERPETUAL', 'SOL', 'USDC', 'perp'], ['BITFINEX:BTCF0:USTF0', 'BTC', 'USDT', 'perp'], ['CRYPTOCOM:BTCUSD-PERP', 'BTC', 'USD', 'perp'], ['HUOBI:BTC-USDT', 'BTC', 'USDT', 'perp'], ['HUOBI:btcusdt', 'BTC', 'USDT', 'spot'], ['DYDX:BTC-USD', 'BTC', 'USD', 'perp'], ['PHEMEX:sBTCUSDT', 'BTC', 'USDT', 'spot'], ['WHITEBIT:BTC_PERP', 'BTC', 'USDT', 'perp'], ['POLONIEX:BTC_USDT', 'BTC', 'USDT', 'spot'], ['COINBASE:BTC-USD', 'BTC', 'USD', 'spot'], ['BITUNIX:BTCUSDT', 'BTC', 'USDT', 'perp'], ['ASTER:BTCUSDT', 'BTC', 'USDT', 'perp'], ['BITMART:BTCUSDT', 'BTC', 'USDT', 'perp'], ['BITSTAMP:dotusd', 'DOT', 'USD', 'spot'], ['BITSTAMP:arbusd', 'ARB', 'USD', 'spot'], ['BINANCE:btcfdusd', 'BTC', 'FDUSD', 'spot'], ['BITSTAMP:btcusd', 'BTC', 'USD', 'spot']];
  for (const [m, b, q, tur] of bek) { const x = o(m); assert.ok(x, m); assert.deepEqual([x.base, x.quote, x.tur], [b, q, tur], m); } assert.equal(o('BINANCE_FUTURES:1000pepeusdt').carpan, 1000); assert.equal(o('HYPERLIQUID:kPEPE').carpan, 1000); assert.equal(o('OKEX:PEPE-USDT-SWAP').carpan, 1); assert.equal(o('KUCOIN:KASUSDTM').base, 'KAS', 'k ile başlayan coin katlı sanılmaz'); assert.equal(o('OKEX:1INCH-USDT-SWAP').base, '1INCH'); assert.equal(o('saçma'), null);
  assert.equal(L.borsa.kaynak('BYBIT:SOLUSDT').vekil, false); assert.equal(L.borsa.kaynak('MEXC:SOL_USDT').vekil, true);
  L.borsa.urunler(['BINANCE_FUTURES:btcusdt', 'BINANCE_FUTURES:btcusdc', 'BINANCE_FUTURES:btcusd_perp', 'OKEX:BTC-USDT-SWAP', 'OKEX:BTC-USDT', 'OKEX:BTC-USDT-261225', 'MEXC:BTC_USDT', 'MEXC:ETH_USDT', 'COINBASE:BTC-USD', 'BINANCE:btctry'].map(o)); const l = L.borsa.hepsi('BTC'); assert.ok(l.includes('MEXC:BTC_USDT') && l.includes('COINBASE:BTC-USD')); assert.ok(!l.includes('MEXC:ETH_USDT') && !l.includes('OKEX:BTC-USDT-261225') && !l.includes('BINANCE:btctry')); assert.equal(l.filter((x) => /^BINANCE_FUTURES/.test(x)).length, 2);
});

test('mum kaynakları: her borsanın cevabı doğru okunur; vekil coin katsayısı uygulanır; kuyruk yalnız kapanmış mum verir', async (t) => {
  const s0 = Math.floor(Date.now() / 3600000) * 3600, ms = (k) => (s0 - k * 3600) * 1000; let son = '';
  const L = yukle(t, async (u, opt) => { son = String(u && u.url || u); const x = (k) => [1, 2, 0.5, 1.5]; let j;
    if (son.includes('fapi.binance')) j = [3, 2, 1, 0].map((k) => [ms(k), '1', '2', '0.5', '1.5', '10', 0, '100', 5, '6', '60', '0']);
    else if (son.includes('bybit')) j = { result: { category: 'linear', list: [0, 1, 2].map((k) => [ms(k), '1', '2', '0.5', '1.5', '10', '100']) } };
    else if (son.includes('bitget')) j = { data: [2, 1, 0].map((k) => [ms(k), '1', '2', '0.5', '1.5', '10', '100']) };
    else if (son.includes('gateio')) j = [2, 1, 0].map((k) => ({ t: ms(k) / 1000, o: '1', h: '2', l: '0.5', c: '1.5', v: 10, sum: '100' }));
    else if (son.includes('hyperliquid')) j = [2, 1, 0].map((k) => ({ t: ms(k), o: '1', h: '2', l: '0.5', c: '1.5', v: '10' }));
    else if (son.includes('coinbase')) j = [0, 1, 2].map((k) => [ms(k) / 1000, 0.5, 2, 1, 1.5, 10]);
    else if (son.includes('okx')) j = { code: '0', data: [0, 1, 2].map((k) => [String(ms(k)), '1', '2', '0.5', '1.5', '1', '1', '100', k ? '1' : '0']) };
    else j = {}; return { status: 200, json: async () => j }; });
  for (const m of ['BINANCE_FUTURES:solusdt', 'BYBIT:SOLUSDT', 'BITGET:SOLUSDT', 'GATEIO:SOL_USDT', 'HYPERLIQUID:SOL', 'COINBASE:SOL-USD', 'OKEX:SOL-USDT-SWAP']) { const l = await L.borsa.mumlar(m, 3600, s0 - 2 * 3600, s0 + 3600, 4); assert.ok(l.length >= 3, m + ' ' + l.length); const b = l[l.length - 1]; assert.deepEqual([b.o, b.h, b.l, b.c], [1, 2, 0.5, 1.5], m); assert.ok(b.v > 0, m); if (/BINANCE/.test(m)) assert.equal(b.tb, 60); const k = await L.borsa.kuyruk(m, 3600); assert.ok(k.l.every((x) => x.t < s0), m + ' açık mum kuyrukta olmamalı'); assert.equal(k.l[k.l.length - 1].t, s0 - 3600, m); }
  const v = await L.borsa.mumlar('KUCOIN:PEPEUSDTM', 3600, s0 - 2 * 3600, s0 + 3600, 4); assert.ok(v.length); const K = L.borsa.kaynak('KUCOIN:PEPEUSDTM'); assert.equal(K.vekil, true); assert.equal(K.borsa, 'BINANCE_FUTURES'); assert.equal(v[v.length - 1].c, 1.5); const v2 = await L.borsa.mumlar('BITUNIX:1000PEPEUSDT', 3600, s0 - 2 * 3600, s0 + 3600, 4); assert.equal(v2[v2.length - 1].c, 1.5, 'aynı katlı yazılış'); 
});

test('akış kapısı: bütün borsaların işlemi motora, mumlara yalnız seçili piyasa; kendi soketi olanlar ve başka coin iki kez sayılmaz', (t) => {
  const L = yukle(t), su = Date.now(), x = (ex, pair, price, size, side = 'buy', ek2 = {}) => ({ exchange: ex, pair, price, size, side, timestamp: su, count: 1, ...ek2 });
  const once = L.durum().akis5.al; const ana = L.tap([x('OKEX', 'BTC-USDT-SWAP', 100, 1), x('BINANCE_FUTURES', 'btcusdt', 100, 5), x('COINBASE', 'BTC-USD', 100, 2), x('MEXC', 'ETH_USDT', 100, 9), x('KRAKEN', 'PF_XBTUSD', 100, 3, 'sell'), x('BITMEX', 'XBTUSDT', 100, 7, 'sell', { liquidation: true })]);
  assert.deepEqual(ana.map((q) => q.exchange), ['OKEX']); const A = L.durum().akis5; yk(A.al - once, 200, 'yalnız Coinbase alımı'); yk(A.sat, 300, 'yalnız Kraken satımı'); assert.equal(Object.keys(L.borsa.say()).length, 6);
  assert.deepEqual(L.tap('bozuk'), 'bozuk');
  // yanlış birimle yollayan piyasa sayılmaz; düzgün olanlar sayılır
  L.tap([x('OKEX', 'BTC-USDT-SWAP', 100, 3000), x('BYBIT', 'BTCUSDT', 100, 3000)]); const b0 = L.durum().akis5.al; L.tap([x('BITUNIX', 'BTCUSDT', 100, 2000)]); yk(L.durum().akis5.al - b0, 200000); L.tap([x('BITUNIX', 'BTCUSDT', 100, 40000)]); yk(L.durum().akis5.al - b0, 200000, 'çekirdeğin iki katını aşan sayılmaz'); L.tap([x('COINBASE', 'BTC-USD', 100, 100), x('COINBASE', 'BTC-USD', 100, 9e6)]); yk(L.durum().akis5.al - b0, 210000, 'tek dev işlem sayılmaz');
});

test('mikro yapı: Kyle λ bilinen eğimi bulur, emilimi ve hafızayı ayırır; kademeli çıkış büyüdükçe uzar; müzayede gün tipini bulur', (t) => {
  const L = yukle(t), M = L.mikro; let z = 5; const r = () => (z = (z * 16807) % 2147483647) / 2147483647 - 0.5; const C = Array.from({ length: 180 }, () => { const x = r() * 4; return [2.5 * x + r() * 0.5, x, Math.abs(x)]; }), E = M.egim(C); yk(E.l, 2.5, 'λ', 0.05); assert.ok(E.t > 20); assert.equal(M.egim(C.slice(0, 5)), null);
  const kur = (son) => { const k1 = 1000, l = []; let p = 100; for (let k = 0; k < 180; k++) { const x = (k >= 150 && son ? 3 : 0) + r() * 4; l.push({ k: k1 + k, net: x * 1e6, top: Math.abs(x) * 1e6, p }); p *= Math.exp((k >= 149 && son ? 0 : 2 * x) / 1e4); } for (let k = 1; k < 180; k++) l[k].p = l[k - 1].p * Math.exp((k >= 150 && son === 'em' ? r() * 0.2 : 2 * l[k].net / 1e6) / 1e4); return M.ozet(l, k1 + 179); };
  assert.equal(kur('em').emilim, -1, 'alım var, fiyat gitmiyor → satıcı emiyor'); assert.equal(kur('git').emilim, 0); assert.equal(kur(null).emilim, 0);
  assert.ok(M.hafiza(Array.from({ length: 100 }, (_, i) => [0, i < 50 ? 1 : -1, 1])) > 0.9); assert.ok(M.hafiza(Array.from({ length: 100 }, (_, i) => [0, i % 2 ? 1 : -1, 1])) < -0.9);
  const a = M.cikis(1e5, 3, 1, 0.02), b = M.cikis(5e6, 3, 1, 0.02); assert.ok(b.dilim >= a.dilim && b.etki < b.tek && a.yari > 0); assert.equal(M.cikis(0, 1, 1), null); yk(M.etki(4e6, 300, 4e8), 30);
  const g = (f) => Array.from({ length: 600 }, (_, i) => { const c = f(i); return { t: i * 60000, o: c, h: c + 0.5, l: c - 0.5, c, q: 10, al: 5 }; }), P = { poc: 100, vah: 101, val: 99 }; assert.match(M.muzayede(g((i) => 100 + Math.sin(i / 9)), P, P, 100).tur, /Dengeli/); const tr = M.muzayede(g((i) => 100 + i * 0.05), P, P, 130); assert.match(tr.tur, /Trend günü ▲/); assert.equal(tr.yer.dis, 1); assert.equal(tr.yer.kabul, true); assert.equal(M.muzayede([], P, P, 1), null);
});

test('zil ve uyarı: aynı uyarı iki kez gelmez, görülene kadar kalır, süreli olan kendiliğinden kapanır; ses yokken hata vermez', (t) => {
  const L = yukle(t); assert.equal(L.zil.uyari({ anahtar: 'a', baslik: 'x', onem: 2 }), true); assert.equal(L.zil.uyari({ anahtar: 'a', baslik: 'x' }), false); assert.equal(L.zil.liste().length, 1); L.zil.tik(); assert.equal(L.zil.liste().length, 1, 'süresiz kalır'); L.zil.uyari({ anahtar: 'b', baslik: 'y', sn: 1 }); L.zil.liste()[1].t = Date.now() - 2000; L.zil.tik(); assert.deepEqual(L.zil.liste().map((u) => u.anahtar), ['a']); L.zil.kapat('a'); assert.equal(L.zil.liste().length, 0); for (let k = 0; k < 30; k++) L.zil.uyari({ anahtar: 'c' + k, baslik: 'z' }); assert.equal(L.zil.liste().length, 12); assert.equal(L.zil.cal(2), false);
});
