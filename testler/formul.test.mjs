// Formül çekirdeği (MetaStock / Matriks dili), JSON indikatör motoru ve uufuk / seçkin kütüphanesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

function mumlar(n, tohum = 7) {
  let z = tohum, p = 60000; const r = () => (z = (z * 16807) % 2147483647) / 2147483647, t0 = Date.UTC(2026, 9, 1) / 1000, o = [];
  for (let i = 0; i < n; i++) { const a = p; p += (r() - 0.5) * 140 + Math.sin(i / 35) * 15; o.push({ t: t0 + i * 3600, o: a, h: Math.max(a, p) + r() * 40, l: Math.min(a, p) - r() * 40, c: p, va: r() * 1e3, vt: r() * 1e3 }); }
  return o;
}
function motor(l) {
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async () => { throw new Error('ağ yok'); };
  const L = motoruYukle();
  l.forEach((b, i) => L.mum({ ...b, ts: b.t, tf: 3600, kapali: i < l.length - 1, opt: {} }));
  return L;
}
const M = mumlar(600), K = M.map((x) => x.c);
const yakin = (a, b, m, tol = 1e-9) => { assert.equal(a.length, b.length, m + ' uzunluk'); for (let i = 0; i < a.length; i++) { if (Number.isNaN(b[i])) { assert.ok(Number.isNaN(a[i]), m + ' ' + i + ' boş olmalı, ' + a[i]); continue; } assert.ok(Math.abs(a[i] - b[i]) <= tol * Math.max(1, Math.abs(b[i])), m + ' ' + i + ': ' + a[i] + ' ≠ ' + b[i]); } };
const L0 = motor(M); L0.durdur(); const F = L0.FORMUL;
const calis = (kod, lehce = 'metastock', B = M, g) => F.derle(kod, { lehce }).hesapla(B, g).ciktilar;

test('çekirdek: hareketli ortalamalar, Ref, HHV/LLV, Sum, Cum bağımsız hesapla aynı', () => {
  const sma = (d, n) => d.map((_, i) => (i < n - 1 ? NaN : d.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));
  const ema = (d, n) => { const a = 2 / (n + 1); let e = NaN; return d.map((v, i) => { if (i < n - 1) return NaN; if (i === n - 1) return (e = d.slice(0, n).reduce((x, y) => x + y, 0) / n); return (e = v * a + e * (1 - a)); }); };
  const wma = (d, n) => d.map((_, i) => { if (i < n - 1) return NaN; let s = 0, w = 0; for (let k = 0; k < n; k++) { s += d[i - k] * (n - k); w += n - k; } return s / w; });
  yakin(Array.from(calis('Mov(C,20,S)')[0].d), sma(K, 20), 'SMA');
  yakin(Array.from(calis('Mov(C,20,E)')[0].d), ema(K, 20), 'EMA (SMA tohumlu)');
  yakin(Array.from(calis('Mov(C,10,W)')[0].d), wma(K, 10), 'WMA');
  yakin(Array.from(calis('Ref(C,-3)')[0].d), K.map((_, i) => (i < 3 ? NaN : K[i - 3])), 'Ref');
  yakin(Array.from(calis('HHV(H,14)')[0].d), M.map((_, i) => (i < 13 ? NaN : Math.max(...M.slice(i - 13, i + 1).map((x) => x.h)))), 'HHV');
  yakin(Array.from(calis('LLV(L,14)')[0].d), M.map((_, i) => (i < 13 ? NaN : Math.min(...M.slice(i - 13, i + 1).map((x) => x.l)))), 'LLV');
  yakin(Array.from(calis('Sum(C,5)')[0].d), K.map((_, i) => (i < 4 ? NaN : K.slice(i - 4, i + 1).reduce((a, b) => a + b, 0))), 'Sum');
  yakin(Array.from(calis('Cum(1)')[0].d), K.map((_, i) => i + 1), 'Cum');
  // RSI: motorun kendi RSI'ıyla (Wilder) aynı
  yakin(Array.from(calis('RSI(14)')[0].d), Array.from(L0.gosterge.hesap('rsi', { n: 14 }).c), 'RSI = motor RSI', 1e-9);
});

test('çekirdek: PREV, Cross, ValueWhen, BarsSince, If; yorum, satır sonu, Input; Matriks karşılaştırması −1', () => {
  const sayac = Array.from(calis('a := If(C > Ref(C,-1), PREV+1, PREV-1); a')[0].d);
  let s = 0; const bek = K.map((v, i) => { if (i === 0) return NaN; s += v > K[i - 1] ? 1 : -1; return s; }); // ilk mumda Ref yok: değer yok, PREV 0'dan başlar
  yakin(sayac.slice(1), bek.slice(1), 'PREV sayaç');
  const [kes] = calis('Cross(C, Mov(C,20,S))'); const m20 = Array.from(calis('Mov(C,20,S)')[0].d);
  K.forEach((v, i) => { if (i < 21) return; assert.equal(kes.d[i], v > m20[i] && K[i - 1] <= m20[i - 1] ? 1 : 0, 'Cross ' + i); });
  const vw = Array.from(calis('ValueWhen(2, Cross(C, Mov(C,20,S)), C)')[0].d), idx = []; K.forEach((v, i) => { if (kes.d[i] === 1) idx.push(i); });
  K.forEach((_, i) => { const l = idx.filter((j) => j <= i); assert.ok(l.length < 2 ? Number.isNaN(vw[i]) : vw[i] === K[l[l.length - 2]], 'ValueWhen ' + i); });
  const bs = Array.from(calis('BarsSince(Cross(C, Mov(C,20,S)))')[0].d); K.forEach((_, i) => { const l = idx.filter((j) => j <= i); assert.ok(l.length ? bs[i] === i - l[l.length - 1] : Number.isNaN(bs[i]), 'BarsSince ' + i); });
  // yorum, çok satırlı ifade, Input ve girdi değeri
  const P = F.derle('{ açıklama } n := Input("Uzunluk", 2, 100, 10);\nx := Mov(C, n, S)\n  + 0;\nx; 0; 70', { lehce: 'metastock' });
  assert.equal(P.girdiler.length, 1); assert.equal(P.girdiler[0].ad, 'Uzunluk'); assert.equal(P.ciktilar.length, 3); assert.equal(P.ciktilar[2].sabit, 70);
  yakin(Array.from(P.hesapla(M, { [P.girdiler[0].k]: 20 }).ciktilar[0].d), m20, 'Input değeri');
  // lehçe: doğru karşılaştırma MetaStock'ta 1, Matriks'te −1 (forumdaki MOST "s1 = −1" yazar)
  assert.ok(Array.from(calis('C > 0', 'metastock')[0].d).every((v) => v === 1));
  assert.ok(Array.from(calis('C > 0', 'matriks')[0].d).every((v) => v === -1));
  assert.ok(Array.from(calis('Cross(C, 0) + 1', 'matriks')[0].d).every((v) => v === 1 || v === 2), 'Cross lehçeden bağımsız 1');
});

test('çekirdek: MOST işlevi forumdaki açık formülle birebir; Belkhayate Timing bağımsız hesapla aynı', () => {
  const acik = 'yuzde:=Input("% stop",0,10,1); per:=Input("period",1,100,10);\na1:=Mov(C,per,E); a2:=a1-(a1*yuzde/100); a3:=a1+(a1*yuzde/100);\nb1:=If(a1<PREV,a2,if(a2>PREV,a2,PREV)); b2:=If(a1>PREV,a3,if(a3<PREV,a3,PREV));\nk1:=Cross(a1,Ref(b2,-1)); k2:=Cross(Ref(b1,-1),a1);\ns1:=BarsSince(k1) < BarsSince(k2);\ns2:=If(s1=-1,b1,b2);\ns2';
  const a = Array.from(calis(acik, 'matriks')[0].d), b = Array.from(calis('MOST(C,10,1)', 'matriks')[0].d);
  let n = 0; for (let i = 60; i < a.length; i++) { if (Number.isNaN(a[i])) continue; n++; assert.ok(Math.abs(a[i] - b[i]) < 1e-6 * a[i], 'MOST ' + i + ': ' + a[i] + ' ≠ ' + b[i]); } // açık formül iki kesişim de olana kadar tanımsız
  assert.ok(n > 400, 'karşılaştırılan mum ' + n);
  const L = motor(M); L.json.kaydet('s_belkhayate'); const D = L.gosterge.hesap('s_belkhayate', {}); L.durdur();
  M.forEach((x, i) => { if (i < 4) return; const w = M.slice(i - 4, i + 1), m = w.reduce((s, y) => s + (y.h + y.l) / 2, 0) / 5, r = w.reduce((s, y) => s + (y.h - y.l), 0) / 5 * 0.2; assert.ok(Math.abs(D.mum.c[i] - (x.c - m) / r) < 1e-9 && Math.abs(D.mum.h[i] - (x.h - m) / r) < 1e-9, 'Belkhayate ' + i); });
});

test('kütüphane: 12 seçkin + seçilmiş uufuk indikatörleri hatasız çalışır; geleceğe bakmayanlar geçmişi değiştirmez', () => {
  const kisa = M.slice(0, 400), L1 = motor(kisa), L2 = motor(M);
  const liste = L1.json.liste().filter((x) => x.grup !== 'json');
  assert.equal(liste.filter((x) => x.grup === 'seckin').length, 12);
  const uu = liste.filter((x) => x.grup === 'uufuk');
  assert.ok(uu.length >= 15 && uu.length <= 30, 'uufuk kütüphanesi seçilmiş: ' + uu.length);
  assert.ok(uu.every((x) => !x.ileri), 'geleceğe bakan uufuk formülü kalmadı');
  let ileri = 0, cizgi = 0;
  for (const x of liste) {
    assert.ok(L1.json.kaydet(x.k) && L2.json.kaydet(x.k), x.k + ' kaydı');
    // "yüzde eşiğini uyarla" ölçeği son 500 mumun ortancası: zamanla çok yavaş kayar; geleceğe bakma sınamasında kapalı
    const a = L1.gosterge.hesap(x.k, { olcek: false }), b = L2.gosterge.hesap(x.k, { olcek: false });
    assert.ok(a && !a.hata, x.k + ' hata: ' + (a && a.hata)); assert.ok(b && !b.hata, x.k + ' hata: ' + (b && b.hata));
    if (x.ileri || (x.k === 's_gravity')) { ileri++; continue; }
    // geleceğe bakmaz: ilk 380 mum, 200 mum daha gelince aynı kalır (son 20 mum canlı sayılır)
    const seriler = (D) => [...D.cizgi.map((c) => c.d), ...D.sinyal.map((c) => c.d), ...(D.mum ? [D.mum.c] : [])];
    const sa = seriler(a), sb = seriler(b); assert.equal(sa.length, sb.length, x.k);
    sa.forEach((d, j) => { cizgi++; for (let i = 0; i < 380; i++) { const p = d[i], q = sb[j][i]; assert.ok((Number.isNaN(p) && Number.isNaN(q)) || Math.abs(p - q) <= 1e-7 * Math.max(1, Math.abs(q)), x.k + ' (' + x.ad + ') çıktı ' + j + ' mum ' + i + ' değişti: ' + p + ' → ' + q); } });
  }
  assert.ok(cizgi > 40, 'karşılaştırılan çıktı ' + cizgi);
  L1.durdur(); L2.durdur();
});

test('JSON motoru: JSON ya da çıplak formül; hata satırı; grafiğe ekler, ayarlar girdiyi değiştirir', () => {
  const L = motor(M);
  assert.equal(L.json.dene('{"ad":"x","formul":"RSI(14)"}').hata, null);
  assert.match(L.json.dene('{"ad":"x", formul:1}').hata, /JSON hatası \(satır 1\)/);
  assert.match(L.json.dene('{"ad":"x","formul":"Mov(C,10"}').hata, /bekleniyordu/);
  // forumdan kopyalanan metin: düzyazı satırı ayıklanır
  const d = L.json.dene('Dostum bunu dene...\nn:=10;\nMov(C,n,E)   ---> ortalama');
  assert.equal(d.hata, null); assert.match(d.ozet, /ayıklandı/);
  const r = L.json.uygula('{"ad":"İki EMA","tur":"fiyat","girdiler":[{"k":"n","ad":"Uzunluk","v":10,"min":2,"max":200}],"formul":"a := Mov(C,n,E);","cizgiler":[{"f":"a","ad":"EMA"}],"sinyaller":[{"f":"Cross(C,a)","yon":1,"metin":"AL"}]}');
  assert.ok(r.anahtar && !r.hata);
  assert.deepEqual(L.gosterge.ekli(), [r.anahtar]);
  const D10 = L.gosterge.hesap(r.anahtar, {}), D30 = L.gosterge.hesap(r.anahtar, { g_n: 30 });
  assert.equal(D10.cizgi.length, 1); assert.equal(D10.sinyal.length, 1);
  yakin(Array.from(D30.cizgi[0].d), Array.from(calis('Mov(C,30,E)')[0].d), 'girdi ayarı');
  L.json.sil(r.anahtar.slice(2)); assert.deepEqual(L.gosterge.ekli(), []);
  L.durdur();
});

test('çöp kutusu: kütüphane indikatörü listeden, favoriden ve grafikten kalkar, kalıcıdır; Silinenler\'den geri gelir', () => {
  const L = motor(M);
  const n = L.json.liste().length;
  L.json.kaydet('u533'); L.gosterge.ekle('u533'); assert.ok(L.gosterge.ekli().includes('u533'));
  L.json.copeAt('u533');
  assert.ok(!L.gosterge.ekli().includes('u533'), 'grafikten kalktı');
  assert.equal(L.json.liste().length, n - 1); assert.ok(L.json.liste(true).some((x) => x.k === 'u533'), 'silinenler listesinde');
  assert.ok(L.durum().ui.silGst.u533, 'kalıcı (ui saklanır)');
  L.json.geriGetir('u533'); assert.equal(L.json.liste().length, n);
  L.durdur();
});
