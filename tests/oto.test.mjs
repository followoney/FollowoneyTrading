// OtoTrend Pro: motor, pine/ototrend_pro.pine metninden BAĞIMSIZ ve kaba kuvvetle yazılmış karşılığıyla her mumda aynı mı;
// yeniden çiziyor mu; güven yüzdesi rastgele yürüyüşte doğru mu; derin geçmiş (OKX) doğru kuruluyor mu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const L = motoruYukle(), { OtoTrend } = L.oto;
function rast(tohum) { let z = tohum; return () => (z = (z * 48271) % 2147483647) / 2147483647; }
/** kanallı ve kanalsız dönemleri olan yapay fiyat (kilit, kırılım ve tuzak doğursun diye) */
export function seri(n, tohum, p0 = 100) {
  const r = rast(tohum), o = []; let lp = Math.log(p0), kal = 0, eg = 0, orta = lp, gen = 0.01, kanal = false;
  for (let i = 0; i < n; i++) {
    if (kal-- <= 0) { kal = 60 + Math.floor(r() * 160); kanal = r() < 0.7; eg = (r() - 0.5) * 0.0012; orta = lp; gen = 0.006 + r() * 0.012; }
    const a = Math.exp(lp); orta += eg;
    lp = kanal ? lp + (orta - lp) * 0.12 + (r() - 0.5) * gen : lp + (r() - 0.5) * gen * 1.4;
    const c = Math.exp(lp), u = Math.max(a, c), d = Math.min(a, c);
    o.push({ t: 1700000000 + i * 300, o: a, h: u * (1 + r() * gen * 0.4), l: d * (1 - r() * gen * 0.4), c });
  }
  return o;
}

/* ---------- bağımsız karşılık: Pine metninin kaba kuvvet hâli (önek toplamı yok, kod paylaşımı yok) ---------- */
const ZT = [-2.44, -2.307, -2.107, -1.92, -1.793, -1.688, -1.506, -1.346, -1.193, -0.866, -0.354], PT = [0.01, 0.02, 0.05, 0.10, 0.15, 0.20, 0.30, 0.40, 0.50, 0.70, 0.90];
const rGuven = (z) => { if (Number.isNaN(z)) return NaN; let p = 0.95; if (z <= ZT[0]) p = Math.max(0.002, 0.01 * Math.exp((z - ZT[0]) * 5)); else if (z < ZT.at(-1)) { const i = ZT.findIndex((x) => x > z), w = (z - ZT[i - 1]) / (ZT[i] - ZT[i - 1]); p = PT[i - 1] + w * (PT[i] - PT[i - 1]); } return 100 * (1 - p); };
const rYuz = (d, p) => { const s = [...d].sort((a, b) => a - b), k = p * s.length / 100 - 0.5; if (k <= 0) return s[0]; if (k >= s.length - 1) return s.at(-1); const i = Math.floor(k); return s[i] * (1 - (k - i)) + s[i + 1] * (k - i); };
const rMer = (a, b, m) => { const s = []; for (let i = 0; i < m; i++) { const x = Math.round(a * (b / a) ** (i / (m - 1))); if (!s.length || s.at(-1) < x) s.push(x); } return s; };
function rTara(y, i, lad) {
  let en = [NaN, 0, NaN, NaN, NaN];
  for (const B of lad) {
    if (i < B + 4) continue;
    const w = y.slice(i - B + 1, i + 1), ort = w.reduce((a, b) => a + b, 0) / B, xm = (B - 1) / 2;
    let sxy = 0, sxx = 0, sst = 0; w.forEach((v, x) => { sxy += (x - xm) * (v - ort); sxx += (x - xm) ** 2; sst += (v - ort) ** 2; });
    const b = sxy / sxx; let sse = 0; w.forEach((v, x) => { sse += (v - ort - b * (x - xm)) ** 2; });
    const d4 = []; for (let q = i - (B - 4) + 1; q <= i; q++) d4.push(q >= 4 ? y[q] - y[q - 4] : 0);
    const m1 = d4.reduce((a, c) => a + c, 0) / d4.length, s2 = d4.reduce((a, c) => a + (c - m1) ** 2, 0) / d4.length / 4;
    if (!(s2 > 1e-16 && sse > 1e-16)) continue;
    const V = (sse / B) / (s2 * B / 15), z = (Math.log(V) - (-0.16138 + 6.6804 / B + 29.2655 / B ** 2)) / (0.56097 - 9.7924 / B + 38.807 / B ** 2);
    if (Number.isNaN(en[0]) || z < en[0]) en = [z, B, b, ort + b * xm, Math.sign(b) * Math.sqrt(Math.max(1 - sse / sst, 0))];
  }
  return en;
}
function referans(m, P) {
  const f = P.olcek === 'log' ? Math.log : (x) => x, y = m.map((b) => f(b.c)), lad = rMer(Math.min(P.lMin, P.lMax - 10), P.lMax, 14), iz = [], say = { kanal: 0, kirilim: 0, tuzak: 0, dN: 0, dK: 0, kN: 0, kK: 0 };
  const tar = m.map((_, i) => rTara(y, i, lad)); let k = null, yar = [];
  m.forEach((b, i) => {
    const yC = f(b.c), yH = f(b.h), yL = f(b.l); let bitti = false;
    yar = yar.filter((w) => {
      const u = yH - w.ref >= w.h, a = w.ref - yL >= w.h;
      if (u && a) return false;
      if (u || a) { const ok = (u && w.yon > 0) || (a && w.yon < 0); if (w.donus) { say.dN++; if (ok) say.dK++; } else { say.kN++; if (ok) say.kK++; } return false; }
      return i < w.bitis;
    });
    if (k) {
      const W = k.u - k.d, or = k.a + k.b * (i - k.son), u = or + k.u, d = or + k.d, pay = P.buf / 100 * W;
      if (k.ky !== 0) {
        const ic = k.ky > 0 ? yC < u : yC > d;
        if (ic && i - k.kb <= P.tuzak) { say.tuzak++; k.ky = 0; k.cu = k.ca = false; }
        else if (i - k.kb >= P.tuzak) { k = null; bitti = true; }
      } else if (yC > u + pay || yC < d - pay) { k.ky = yC > u + pay ? 1 : -1; k.kb = i; say.kirilim++; yar.push({ ref: yC, h: W / 4, yon: k.ky, bitis: i + 4 * k.boy, donus: false }); }
      else {
        if (yH >= u && k.cu) { k.xu++; k.cu = false; yar.push({ ref: yC, h: W / 4, yon: -1, bitis: i + 4 * k.boy, donus: true }); }
        if (yL <= d && k.ca) { k.xa++; k.ca = false; yar.push({ ref: yC, h: W / 4, yon: 1, bitis: i + 4 * k.boy, donus: true }); }
        if (yC < u - 0.4 * W) k.cu = true;
        if (yC > d + 0.4 * W) k.ca = true;
        if (i - k.kilit >= Math.trunc(P.omur * k.boy)) { k = null; bitti = true; }
      }
    }
    const T = i - P.n >= 0 ? tar[i - P.n] : null;
    if (!k && !bitti && T && T[1] > 0 && rGuven(T[0]) >= P.guven) {
      const B = T[1], son = i - P.n, pen = m.slice(son - B + 1, son + 1), ln = (q) => T[3] + T[2] * (q - B + 1);
      const ru = pen.map((x, q) => f(x.h) - ln(q)), rd = pen.map((x, q) => f(x.l) - ln(q));
      const U = P.uc > 0 ? rYuz(ru, 100 - P.uc) : Math.max(...ru), D = P.uc > 0 ? rYuz(rd, P.uc) : Math.min(...rd), W = U - D;
      let tu = 0, ta = 0, ku = true, ka = true;
      for (let q = 0; q < B; q++) { if (ru[q] >= U - 0.12 * W) { if (ku) { tu++; ku = false; } } else if (ru[q] < U - 0.4 * W) ku = true; if (rd[q] <= D + 0.12 * W) { if (ka) { ta++; ka = false; } } else if (rd[q] > D + 0.4 * W) ka = true; }
      let gecti = W > 0; for (let q = 0; q < P.n; q++) { const o2 = T[3] + T[2] * (P.n - q), c = f(m[i - q].c); if (c > o2 + U + P.buf / 100 * W || c < o2 + D - P.buf / 100 * W) gecti = false; }
      if (gecti && tu >= P.dok && ta >= P.dok) { k = { son, kilit: i, boy: B, a: T[3], b: T[2], u: U, d: D, r: T[4], ku0: tu, ka0: ta, xu: 0, xa: 0, cu: true, ca: true, ky: 0, kb: 0 }; say.kanal++; }
    }
    iz.push({ k: k && { ...k }, say: { ...say }, yar: yar.length });
  });
  return iz;
}
const VARS = { olcek: 'log', lMin: 40, lMax: 400, n: 5, guven: 90, uc: 2.5, dok: 2, buf: 10, tuzak: 5, omur: 1 };
export function karsilastir(m, P) {
  const iz = referans(m, P), o = new OtoTrend({ ...P, motor: 'akilli' }), yk = (a, b, ad) => assert.ok(Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b)), ad + ': ' + a + ' ≠ ' + b);
  m.forEach((b, i) => {
    o.ekle(b); const R = iz[i], k = o.k;
    assert.deepEqual(o.say, R.say, 'sayaç ' + i); assert.equal(o.yarislar.length, R.yar, 'yarış ' + i); assert.equal(!!k, !!R.k, 'kanal var/yok ' + i);
    if (!k) return;
    assert.deepEqual([k.son, k.kilit, k.boy, k.icU, k.icA, k.disU, k.disA, k.kurU, k.kurA, k.kirYon], [R.k.son, R.k.kilit, R.k.boy, R.k.ku0, R.k.ka0, R.k.xu, R.k.xa, R.k.cu, R.k.ca, R.k.ky], 'kanal ' + i);
    for (const q of ['a', 'b', 'u', 'd', 'r']) yk(k[q], R.k[q], q + ' ' + i);
  });
  return o.say;
}

test('Akıllı motor: her mumda bağımsız karşılıkla aynı (kilit, kırılım, tuzak, dokunuş, yarış)', () => {
  const t = { kanal: 0, kirilim: 0, tuzak: 0, dN: 0, kN: 0 };
  const dene = (m, P) => { const s = karsilastir(m, { ...VARS, ...P }); for (const k in t) t[k] += s[k]; };
  dene(seri(1500, 11), {}); dene(seri(1500, 29), {}); dene(seri(1200, 71, 62000), { olcek: 'lin' });
  dene(seri(1200, 5), { n: 0, uc: 0, guven: 70, dok: 1 }); dene(seri(1200, 17), { lMin: 30, lMax: 200, n: 12, buf: 0, tuzak: 0, omur: 2.5, guven: 80 }); dene(seri(1200, 41), { tuzak: 20, buf: 3, guven: 60, omur: 0.5 });
  assert.ok(t.kanal >= 20 && t.kirilim >= 15 && t.tuzak >= 4 && t.dN >= 15 && t.kN >= 10, 'sınav boş kalmadı: ' + JSON.stringify(t));
});

test('yarış süresi: dokunuş ve kırılım yarışları 4 × boy mum sonra düşer, sayılmaz', () => {
  const o = new OtoTrend({}), m = seri(1500, 11); let gor = 0;
  for (const b of m) { const once = o.yarislar.length; o.ekle(b); const w = o.yarislar.at(-1); if (o.yarislar.length > once && o.k) { assert.equal(w.bitis - (o.N - 1), 4 * o.k.boy); assert.ok(Math.abs(w.hedef - (o.k.u - o.k.d) / 4) < 1e-12); gor |= w.donus ? 1 : 2; } }
  assert.equal(gor, 3, 'iki tür de görüldü');
});

test('yeniden çizmez: canlı mumlar durumu değiştirmez, kilitli çizgi ve eski olaylar sonradan oynamaz', () => {
  const m = seri(1600, 29), r = rast(99), duz = new OtoTrend({}), can = new OtoTrend({}); let kilit = null, kilitN = 0;
  m.forEach((b, i) => {
    for (let q = 0; q < 3; q++) { const x = b.c * (1 + (r() - 0.5) * 0.06); can.gorunum({ h: x * 1.02, l: x * 0.98, c: x }); }
    duz.ekle(b); can.ekle(b);
    assert.equal(JSON.stringify([duz.k, duz.say, duz.yarislar, duz.hayaletler.length]), JSON.stringify([can.k, can.say, can.yarislar, can.hayaletler.length]), 'mum ' + i);
    const s = can.k && [can.k.kilit, can.k.a, can.k.b, can.k.u, can.k.d].join();
    if (kilit && can.k && can.k.kilit === +kilit.split(',')[0]) { assert.equal(s, kilit, 'kilitli çizgi oynadı'); kilitN++; }
    kilit = s || null;
  });
  assert.ok(kilitN > 100, 'kilitli mum sayısı ' + kilitN);
  const kisa = new OtoTrend({}); m.slice(0, 1000).forEach((b) => kisa.ekle(b));
  const once = (o) => JSON.stringify(o.olaylar.filter((z) => z.i < 1000 && z.i > 700));
  const uzun = new OtoTrend({}); m.slice(0, 1150).forEach((b) => uzun.ekle(b));
  assert.equal(once(kisa), once(uzun));
});

test('kilitli kanal görünümü canlı mumda da aynı kanaldır; aday yalnız kilitli kanal yokken çıkar', () => {
  const m = seri(1500, 11), o = new OtoTrend({}); let kil = 0, ad = 0;
  m.forEach((b) => { o.ekle(b); const g = o.gorunum({ h: b.c * 1.001, l: b.c * 0.999, c: b.c }); assert.equal(g.i, o.N); if (o.k) { assert.equal(g.tur, 'kilitli'); assert.equal(g.kanal, o.k); kil++; } else if (g.kanal) { assert.equal(g.tur, 'aday'); assert.equal(g.kanal.son, o.N - 5); ad++; } });
  assert.ok(kil > 50 && ad > 50, kil + '/' + ad);
});

test('güven yüzdesi dürüst: rastgele yürüyüşte "%90 güven" zamanın yaklaşık %10\'unda, "%50" yarısında görülür', () => {
  const r = rast(12345); let n = 0, g90 = 0, g50 = 0;
  const normal = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
  for (let q = 0; q < 260; q++) {
    const o = new OtoTrend({ motor: 'canli' }); let lp = 5, egim = (r() - 0.5) * 0.0006;
    for (let i = 0; i < 430; i++) { const a = Math.exp(lp); lp += egim + normal() * 0.004; const c = Math.exp(lp); o.ekle({ h: Math.max(a, c), l: Math.min(a, c), c }); }
    const A = o.aday(429); n++; if (A.guven >= 90) g90++; if (A.guven >= 50) g50++;
  }
  assert.ok(g90 / n > 0.05 && g90 / n < 0.16, '%90 eşiği: ' + (100 * g90 / n).toFixed(1)); assert.ok(g50 / n > 0.42 && g50 / n < 0.58, '%50 eşiği: ' + (100 * g50 / n).toFixed(1));
});

test('Özgün motor Matriks formülüdür; yön mutabakatı korelasyon ortalamasıdır; Wilson aralığı doğrudur', () => {
  const m = seri(500, 3), o = new OtoTrend({ motor: 'ozgun', ozPe: 144, ozN: 5 }); m.slice(0, -1).forEach((b) => o.ekle(b));
  const g = o.gorunum(m.at(-1)), c = m.map((b) => b.c), N = c.length - 1, pen = c.slice(N - 5 - 143, N - 4), ort = pen.reduce((a, b) => a + b, 0) / 144, xm = 71.5;
  let sxy = 0, sxx = 0; pen.forEach((v, x) => { sxy += (x - xm) * (v - ort); sxx += (x - xm) ** 2; });
  const eg = sxy / sxx, uc = ort + eg * xm; let mu = -Infinity, ma = -Infinity; pen.forEach((v, x) => { const f = v - (ort + eg * (x - xm)); mu = Math.max(mu, f); ma = Math.max(ma, -f); });
  const yk = (a, b) => assert.ok(Math.abs(a - b) < 1e-8 * Math.max(1, Math.abs(b)), a + ' ≠ ' + b);
  assert.equal(g.tur, 'ozgun'); yk(g.kanal.b, eg); yk(g.kanal.a, uc); yk(g.kanal.u, mu); yk(g.kanal.d, -ma);
  // hizalı: uçtaki mum sınırı belirler; hizasız (Matriks ile birebir): kapanış n mum kayık çizgiyle karşılaştırılır
  const m2 = m.map((b) => ({ ...b })); m2[N - 5].c *= 1.2; const o2 = new OtoTrend({ motor: 'ozgun' }), o3 = new OtoTrend({ motor: 'ozgun', hiza: false });
  m2.slice(0, -1).forEach((b) => { o2.ekle(b); o3.ekle(b); }); const k2 = o2.gorunum(m2.at(-1)).kanal, k3 = o3.gorunum(m2.at(-1)).kanal;
  yk(k2.u, m2[N - 5].c - k2.a); let u3 = -Infinity; for (let i = 0; i <= 148; i++) u3 = Math.max(u3, m2[N - i - 5].c - (k3.a + k3.b * (5 - i))); yk(k3.u, u3); assert.ok(k3.u !== k2.u);
  const ly = c.map(Math.log), kor = rMer(20, 200, 8).map((B) => { const w = ly.slice(-B), o2 = w.reduce((a, b) => a + b, 0) / B, x2 = (B - 1) / 2; let p = 0, q = 0, s = 0; w.forEach((v, x) => { p += (x - x2) * (v - o2); q += (x - x2) ** 2; s += (v - o2) ** 2; }); return p / Math.sqrt(q * s); });
  yk(L.oto.mutabakat(c), kor.reduce((a, b) => a + b, 0) / 8);
  assert.ok(Number.isNaN(L.oto.mutabakat(c.slice(0, 40))));
  const w = L.oto.wilson(50, 100); yk(+w[0].toFixed(4), 0.4038); yk(+w[1].toFixed(4), 0.5962);
});

/* ---------- derin geçmiş: sahte OKX sunucusu ---------- */
async function sahne(sn, adet, su, dis = {}) {
  const taban = [1, 60, 180, 300, 900, 1800, 3600, 7200, 14400, 86400].filter((x) => sn % x === 0 && x <= sn).at(-1), ad = { 1: '1s', 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1H', 7200: '2H', 14400: '4H', 86400: '1Dutc' };
  const kat = sn / taban, ham = seri(adet * kat, 29, 60000), sonT = Math.floor((su + 4 * sn) / sn) * sn; ham.forEach((b, i) => { b.t = sonT - (ham.length - i) * taban; });
  const S = { su, cagri: [], onay: 0 }, satir = (b) => [String(b.t * 1000), String(b.o), String(b.h), String(b.l), String(b.c), '1', '1', '1000', b.t + taban + S.onay <= S.su ? '1' : '0'];
  globalThis.WebSocket = class { constructor() { this.readyState = 1; } send() {} close() {} };
  globalThis.fetch = async (u) => {
    if (!u.includes('/market/candles?') && !u.includes('/history-candles?')) throw new Error('ağ yok');
    const q = new URL(u).searchParams; if (q.get('bar') !== ad[taban] || u.includes('limit=300') === false) return { json: async () => ({ code: '0', data: [] }) };
    S.cagri.push(u); const uc = q.get('after') ? +q.get('after') / 1000 : Infinity, gec = u.includes('history');
    const l = ham.filter((b) => b.t < uc && b.t <= S.su && (!gec || b.t + taban + S.onay <= S.su)).slice(-300).reverse();
    return { json: async () => ({ code: '0', data: l.map(satir) }) };
  };
  const asil = Date.now; Date.now = () => S.su * 1000;
  const M = motoruYukle(), bekle = () => new Promise((r) => setTimeout(r, 30));
  S.ham = ham; S.M = M; S.bitir = () => { Date.now = asil; M.durdur(); }; S.bekle = bekle; S.taban = taban; S.sn = sn;
  return S;
}
test('derin geçmiş: önce 1500, sonra 6000 mum; kuyruk yalnız onaylı mumu ekler; geriye genişlemek kanalı değiştirmez', async () => {
  const su0 = 1795521630, S = await sahne(300, 7000, su0);
  try {
    S.M.derin(300); await S.bekle(); let d = S.M.derin(300);
    assert.ok(d.hazir); await S.bekle(); d = S.M.derin(300);
    const bas0 = Math.floor(su0 / 300) * 300; // sürmekte olan mum
    assert.equal(d.son, bas0 - 300, 'son KAPANMIŞ mum'); assert.equal(d.mum, 1500);
    const say = S.cagri.length; S.M.derin(300); await S.bekle(); assert.equal(S.cagri.length, say, 'yeni mum yokken ağa gidilmez');
    S.su += 6; S.M.derin(300); await S.bekle(); d = S.M.derin(300); assert.ok(d.tam); assert.equal(d.mum, 6000); assert.equal(d.son - d.ilk, 5999 * 300);
    // mum kapandı ama OKX henüz onaylamadı → eklenmez; onaylayınca eklenir
    S.su = bas0 + 301; S.onay = 3; S.M.derin(300); await S.bekle(); assert.equal(S.M.derin(300).son, bas0 - 300);
    S.su = bas0 + 305; S.M.derin(300); await S.bekle(); assert.equal(S.M.derin(300).son, bas0);
    // bilgisayar uyudu: 3 mum birden gelir, sırası ve değerleri doğru
    S.onay = 0; S.su = bas0 + 4 * 300 - 5; S.M.derin(300); await S.bekle(); assert.equal(S.M.derin(300).son, bas0 + 2 * 300);
    const gercek = S.ham.filter((b) => b.t + 300 <= S.su), o1 = new OtoTrend({}), o2 = new OtoTrend({}); gercek.slice(-1500).forEach((b) => o1.ekle(b)); gercek.slice(-6000).forEach((b) => o2.ekle(b));
    assert.equal(o1.k ? o1.k.boy + ':' + (o1.N - o1.k.kilit) : '-', o2.k ? o2.k.boy + ':' + (o2.N - o2.k.kilit) : '-', '1500 ve 6000 mum aynı kanalı verir');
  } finally { S.bitir(); }
});
test('derin geçmiş: 45 dakikalık mum 15 dakikalıklardan, eksik parçalı kova eklenmeden kurulur', async () => {
  const su0 = Math.floor(1795521630 / 2700) * 2700 + 1000, S = await sahne(2700, 2000, su0);
  try {
    S.su = Math.floor(su0 / 2700) * 2700 + 100; S.onay = 600; S.M.derin(2700); await S.bekle(); assert.equal(S.M.derin(2700).son, Math.floor(su0 / 2700) * 2700 - 5400, 'son parçası onaysız kova alınmaz'); S.su = su0; S.onay = 0;
    S.M.derin(2700); await S.bekle(); S.M.derin(2700); await S.bekle(); const d = S.M.derin(2700);
    assert.equal(d.son, Math.floor(su0 / 2700) * 2700 - 2700); assert.equal(d.mum, 1500);
    S.su = su0 + 2700; S.M.derin(2700); await S.bekle(); assert.equal(S.M.derin(2700).son, Math.floor(su0 / 2700) * 2700);
  } finally { S.bitir(); }
});

test('indikatör: eklenince geçmişi yükler, yalnız YENİ kapanan mumun olayını bildirir, gizlenince susar', async () => {
  const su0 = 1795521630, S = await sahne(300, 3000, su0);
  try {
    const M = S.M, can = () => { const b = S.ham.filter((x) => x.t <= S.su).at(-1); M.mum({ ...b, ts: b.t, tf: 300, va: 1, vt: 1, kapali: false, opt: {} }); };
    const ilk = S.ham.filter((x) => x.t <= S.su).slice(-200); ilk.forEach((b, i) => M.mum({ ...b, ts: b.t, tf: 300, va: 1, vt: 1, kapali: i < ilk.length - 1, opt: {} }));
    assert.ok(M.gosterge.liste().includes('oto')); const id = M.gosterge.ekle('oto'); assert.ok(id); assert.equal(M.gosterge.ekle('oto'), null, 'ikinci kez eklenmez');
    M.gosterge.hesap('oto', {}); await S.bekle(); await S.bekle();
    const D = M.gosterge.hesap('oto', {}); assert.ok(D.hazir); assert.ok(D.g.kanal, 'kanal ya da aday var'); assert.ok(Number.isFinite(D.mut));
    assert.equal(M.anlatim().filter((a) => a.metin.startsWith('OtoTrend')).length, 0, 'geçmiş olaylar bildirilmez');
    assert.equal(D.g.i, D.e.l.length, 'canlı mum, son kapanmış mumdan hemen sonra');
    // derin geçmiş 6000 muma genişlemeyi bitirsin (yoksa genişleme, sahte saat koşarken yeniden kurulup aynı olayı ikinci kez bildirebilir)
    for (let k = 0; k < 200 && !M.derin(300).tam; k++) await S.bekle();
    M.gosterge.hesap('oto', {}); await S.bekle();
    // zamanı mum mum ilerlet: yalnız yeni olaylar, her biri BİR kez
    const I = M.durum().ui.gst.find((x) => x.tur === 'oto'), oto = () => M.anlatim().filter((x) => x.metin.startsWith('OtoTrend'));
    const bek = new OtoTrend({}); D.e.l.forEach((b) => bek.ekle(b)); const N0 = bek.N; let gorulen = 0;
    S.ek = seri(400, 77, S.ham.at(-1).c); S.ek.forEach((b, i) => { b.t = S.ham.at(-1).t + 300; S.ham.push(b); });
    for (let q = 0; q < 260; q++) {
      S.su += 300; can(); M.gosterge.ayar(id, 'q', q); M.otoTik(); await new Promise((r) => setTimeout(r, 2)); M.otoTik(); await new Promise((r) => setTimeout(r, 2)); M.otoTik();
    }
    const l = M.gosterge.hesap('oto', {}).e.l; l.slice(N0).forEach((b) => bek.ekle(b));
    const olay = bek.olaylar.filter((z) => z.i >= N0 && z.tip !== 'dokunus'); gorulen = oto().length;
    assert.ok(olay.length >= 2, 'olay var: ' + olay.length); assert.equal(gorulen, olay.length, 'bildirim sayısı = olay sayısı: ' + JSON.stringify(oto().map((x) => x.metin.slice(0, 70))) + ' / ' + JSON.stringify(olay.map((z) => z.tip + z.i)));
    assert.ok(oto().every((x) => /kilitlendi|kırılım|tuzak/.test(x.metin)));
    I.gizli = true; for (let q = 0; q < 120; q++) { S.su += 300; can(); M.otoTik(); await new Promise((r) => setTimeout(r, 2)); M.otoTik(); }
    assert.equal(oto().length, gorulen, 'gizliyken susar');
  } finally { S.bitir(); }
});
