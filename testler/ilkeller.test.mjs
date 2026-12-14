// Hücre v3 ilkelleri (aggr/hucre/ilkeller.js): her ilkel bilinen matematiksel davranışına karşı sınanır.
// Çalıştır: node --test testler/ilkeller.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const I = new Function(readFileSync(new URL('../aggr/hucre/ilkeller.js', import.meta.url), 'utf8') + ';return ILKEL;')();
function rng(s) { let x = s >>> 0 || 1; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; r.n = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.283185307 * r()); return r; }

/** üstel çekirdekli Hawkes süreci, Ogata inceltmesi: λ(t) = μ + Σ α e^{−β(t−tᵢ)}, dallanma oranı n = α/β */
function hawkes(mu, n, beta, T, r) {
  const alfa = n * beta, t = []; let s = 0, iz = 0, son = 0;
  while (s < T) {
    const ust = mu + iz * Math.exp(-beta * (s - son)) + alfa; // üst sınır (sıçrama dahil)
    s += -Math.log(r() + 1e-12) / ust; if (s >= T) break;
    const l = mu + iz * Math.exp(-beta * (s - son));
    if (r() * ust <= l) { iz = iz * Math.exp(-beta * (s - son)) + alfa; son = s; t.push(s); }
  }
  return t;
}
function endojenlikOlc(olaylar) {
  const h = I.HawkesIz({ kova: 10, ewa: 0.004 }); let onceki = 0;
  for (const t of olaylar) { I.hawkesGuncelle(h, 1, 1, t - onceki); onceki = t; }
  return I.endojenlik(h);
}

test('Hawkes: endojenlik Poisson’da ≈ 0, n = 0,6 olan süreçte ≈ 0,6', () => {
  const r = rng(3);
  const p = endojenlikOlc(hawkes(2, 0, 2, 8000, r)), h = endojenlikOlc(hawkes(1, 0.6, 2, 8000, r));
  assert.ok(p < 0.12, 'Poisson n̂ ' + p);
  assert.ok(h > 0.45 && h < 0.75, 'Hawkes n̂ ' + h);
});

test('Hawkes: patlama kümelenme sırasında pozitif, sessizlikte negatif', () => {
  const h = I.HawkesIz({ tf: 2, ts: 60 });
  for (let i = 0; i < 600; i++) I.hawkesGuncelle(h, 1, 1, 1); // 10 dk olağan: saniyede bir olay
  for (let i = 0; i < 40; i++) I.hawkesGuncelle(h, 1, 1, 0.05); // 2 sn içinde 40 olay
  assert.ok(I.patlama(h) > 1, 'patlama ' + I.patlama(h));
  for (let i = 0; i < 30; i++) I.hawkesGuncelle(h, 0, 0, 1);
  assert.ok(I.patlama(h) < 0, 'sessizlik ' + I.patlama(h));
});

test('kinetik düzeltme: kalıcı likidite doğrulanır, hayalet likidite aşama sayısıyla geometrik olarak elenir', () => {
  const hayaletPayi = (N) => {
    const d = I.Duzeltme(N, 1); let top = 0, dog = 0;
    for (let s = 0; s < 3000; s++) { for (let k = 0; k < 10; k++) I.duzeltmeGuncelle(d, k === 0 ? 1 : 0, k === 0 && s > 0 ? 1 : 0, 0, 0.1); top += I.toplam(d); dog += I.dogrulanmis(d); }
    return dog / top;
  };
  const h1 = hayaletPayi(1), h2 = hayaletPayi(2), h3 = hayaletPayi(3);
  assert.ok(h2 < h1 * 0.75 && h3 < h2 * 0.75, `hayalet doğrulanmış payı N=1 ${h1.toFixed(3)} N=2 ${h2.toFixed(3)} N=3 ${h3.toFixed(3)}`);
  const g = I.Duzeltme(3, 1); I.duzeltmeGuncelle(g, 10, 0, 0, 0.1);
  for (let s = 0; s < 100; s++) I.duzeltmeGuncelle(g, 0, 0, 0, 0.1);
  assert.ok(I.dogrulanmis(g) > 9, 'kalıcı likidite 10 sn sonra doğrulanmış: ' + I.dogrulanmis(g));
  assert.ok(g.enerji > 25, 'doğrulama enerji harcar (her aşama geçişi): ' + g.enerji);
});

test('C1-FFL: kısa darbeyi süzer, kalıcı sinyali gecikmeyle geçirir, kapanışı hemen iletir', () => {
  const f = I.FFL(2, 0.5); let enKisa = 0;
  for (let i = 0; i < 10; i++) enKisa = Math.max(enKisa, I.fflGuncelle(f, 1, 0.1)); // 1 sn darbe
  for (let i = 0; i < 100; i++) I.fflGuncelle(f, 0, 0.1);
  assert.ok(enKisa < 0.2, 'kısa darbe çıktısı ' + enKisa);
  let gecikme = null;
  for (let i = 0; i < 100; i++) { if (I.fflGuncelle(f, 1, 0.1) > 0.5 && gecikme === null) gecikme = (i + 1) * 0.1; }
  assert.ok(gecikme > 1 && gecikme < 2, 'açılış gecikmesi ' + gecikme);
  assert.ok(I.fflGuncelle(f, 0, 0.1) === 0, 'kapanış anında');
});

test('iki durumlu anahtar: eşik altı girdiyi yok sayar, güçlü girdiyle döner, girdi kalkınca durumunu korur, ters girdiyle sıfırlanır', () => {
  const s = I.Anahtar();
  for (let i = 0; i < 100; i++) I.anahtarGuncelle(s, 0.1, 0.1);
  assert.ok(s.z < 0.3, 'eşik altı ' + s.z);
  for (let i = 0; i < 50; i++) I.anahtarGuncelle(s, 0.5, 0.1);
  assert.ok(s.z > 0.9, 'açıldı ' + s.z);
  for (let i = 0; i < 600; i++) I.anahtarGuncelle(s, 0, 0.1);
  assert.ok(s.z > 0.9, 'bellek: 60 sn sonra da açık ' + s.z);
  for (let i = 0; i < 50; i++) I.anahtarGuncelle(s, -0.5, 0.1);
  for (let i = 0; i < 100; i++) I.anahtarGuncelle(s, 0, 0.1);
  assert.ok(s.z < 0.1, 'sıfırlandı ' + s.z);
});

test('Goldbeter–Koshland: Michaelis sabitleri küçüldükçe tepki keskinleşir (sıfırıncı derece aşırı duyarlılık)', () => {
  const R = (J) => { const bul = (hedef) => { let a = 1e-4, b = 1e4; for (let i = 0; i < 200; i++) { const m = Math.sqrt(a * b); if (I.gk(m, 1, J, J) < hedef) a = m; else b = m; } return Math.sqrt(a * b); }; return bul(0.9) / bul(0.1); };
  const r10 = R(10), r1 = R(1), r01 = R(0.1), r001 = R(0.01);
  assert.ok(r10 > 40 && r10 < 100, 'birinci derece (Michaelis benzeri) R ' + r10);
  assert.ok(r001 < r01 && r01 < r1 && r1 < r10, `R sırası ${r001} ${r01} ${r1} ${r10}`);
  assert.ok(r001 < 1.6, 'sıfırıncı derece R ' + r001);
});

test('ikili süzgeç, saklı Markov zincirinin tam ileri algoritmasıyla aynı sonsalı verir ve durumu bilmeyenleri geçer', () => {
  const r = rng(9), q = 0.02; let h = 0, L = 0, p0 = 0.5, skor = { suzgec: 0, durgun: 0, belleksiz: 0 }, Ld = 0;
  for (let t = 0; t < 20000; t++) {
    if (r() < q) h = 1 - h;
    const x = (h ? 0.5 : -0.5) + r.n(), llr = x; // N(±0,5; 1) için log-olabilirlik oranı = x
    L = I.ikiliSuzgec(L, q, llr); Ld += llr;
    // tam ileri algoritma (olasılık uzayında)
    const pr = p0 * (1 - q) + (1 - p0) * q, l1 = Math.exp(-((x - 0.5) ** 2) / 2), l0 = Math.exp(-((x + 0.5) ** 2) / 2);
    p0 = pr * l1 / (pr * l1 + (1 - pr) * l0);
    assert.ok(Math.abs(I.sig(L) - p0) < 1e-9, 'tam sonsal ile fark');
    const py = (p) => Math.log(h ? p : 1 - p);
    skor.suzgec += py(I.sig(L)); skor.durgun += py(I.kirp(I.sig(Ld), 1e-6, 1 - 1e-6)); skor.belleksiz += py(I.sig(llr));
  }
  assert.ok(skor.suzgec > skor.belleksiz && skor.suzgec > skor.durgun, JSON.stringify(skor));
});

test('iki katmanlı dendrit, tek noktalı nöronun öğrenemediği XOR’u öğrenir', () => {
  const r = rng(5), D = I.Dendrit([[0, 1, 2], [0, 1, 2], [0, 1, 2], [0, 1, 2]], 11);
  let w = [0, 0, 0]; // nokta nöron: lojistik
  for (let t = 0; t < 60000; t++) {
    const a = r() < 0.5 ? 1 : 0, b = r() < 0.5 ? 1 : 0, y = (a ^ b) ^ (r() < 0.05 ? 1 : 0), x = [a, b, 1];
    const p = I.sig(I.dendritIleri(D, x)); I.dendritOgren(D, x, y, p, 0.3);
    const pn = I.sig(w[0] * a + w[1] * b + w[2]); w = w.map((v, i) => v + 0.05 * (y - pn) * x[i]);
  }
  let dd = 0, nd = 0;
  for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const x = [a, b, 1], y = a ^ b; if ((I.sig(I.dendritIleri(D, x)) > 0.5 ? 1 : 0) === y) dd++; if ((I.sig(w[0] * a + w[1] * b + w[2]) > 0.5 ? 1 : 0) === y) nd++; }
  assert.equal(dd, 4, 'dendrit XOR doğruluğu ' + dd + '/4');
  assert.ok(nd <= 3, 'nokta nöron XOR’u çözemez: ' + nd + '/4');
});

test('sinaps: etiketleme ve yakalama — protein yoksa iz söner, varsa kalıcılaşır', () => {
  const calis = (protein) => {
    const s = I.Sinaps(); let w = 0, tepe = 0;
    for (let t = 0; t < 1200; t++) { w = I.sinapsGuncelle(s, t === 0 ? 1 : 0, t < 5 ? 1 : 0, protein && t < 30 ? 1 : 0, 1, 1); tepe = Math.max(tepe, w); }
    return { w, tepe };
  };
  const yok = calis(false), var_ = calis(true);
  assert.ok(Math.abs(yok.w) < 0.01 * yok.tepe, 'proteinsiz 20 dk sonra ' + yok.w + ' (tepe ' + yok.tepe + ')');
  assert.ok(var_.w > 0.8 * var_.tepe, 'proteinli 20 dk sonra ' + var_.w + ' (tepe ' + var_.tepe + ')');
});

test('homeostaz: girdi 10 katına çıkınca kazanç etkinliği hedefe geri getirir', () => {
  const h = I.Homeostaz(1, 60); let etk = 0;
  for (let t = 0; t < 6000; t++) { etk = 10 * h.kazanc; I.homeostazGuncelle(h, etk, 0.5); }
  assert.ok(Math.abs(etk - 1) < 0.1, 'etkinlik ' + etk);
});

test('sırt regresyonu ve grup katkısı: bilgili grup katkı verir, gürültü grubu ~0', () => {
  const r = rng(17), S = I.Sirt(3, 1);
  for (let t = 0; t < 3000; t++) { const x = [r.n(), r.n(), r.n()]; I.sirtGuncelle(S, x, 2 * x[0] + 0.5 * r.n()); }
  assert.ok(Math.abs(S.beta[0] - 2) < 0.05 && Math.abs(S.beta[1]) < 0.05);
  const k = I.grupKatkisi(S, { sinyal: [0], gurultu: [1, 2] });
  assert.ok(k.sinyal > 0.8, 'sinyal katkısı ' + k.sinyal);
  assert.ok(Math.abs(k.gurultu) < 0.005, 'gürültü katkısı ' + k.gurultu);
});

test('sağlık: kalibrasyon hatası kalibreli tahminde küçük, bozukta büyük; Page–Hinkley kaymayı yakalar, durgunda susar', () => {
  const r = rng(23), iyi = I.Saglik(), kotu = I.Saglik();
  for (let t = 0; t < 20000; t++) { const p = r(), y1 = r() < p ? 1 : 0, y2 = r() < p * p ? 1 : 0; I.saglikGuncelle(iyi, p, y1, -Math.log(y1 ? p : 1 - p)); I.saglikGuncelle(kotu, p, y2, -Math.log(y2 ? p : 1 - p)); }
  assert.ok(I.ece(iyi) < 0.04, 'kalibreli ECE ' + I.ece(iyi));
  assert.ok(I.ece(kotu) > 0.1, 'bozuk ECE ' + I.ece(kotu));
  const H = I.Saglik(); let ilkAlarm = null;
  for (let t = 0; t < 4000; t++) { const kayip = 0.69 + 0.3 * r.n() + (t >= 3000 ? 0.4 : 0); I.saglikGuncelle(H, 0.5, 1, kayip); if (H.ph.alarm && ilkAlarm === null) ilkAlarm = t; }
  assert.ok(ilkAlarm !== null && ilkAlarm >= 3000 && ilkAlarm < 3200, 'ilk alarm adımı ' + ilkAlarm);
  H.sonsuz = 0; I.saglikGuncelle(H, NaN, 1, 1); assert.equal(H.sonsuz, 1, 'sonsuz/NaN sayılır');
});
