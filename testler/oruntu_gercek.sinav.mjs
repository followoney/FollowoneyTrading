// Örüntü makinesi · ağır gerçek veri ikiz sınavı (veri havuzu gerekir). Çalıştırma: npm run sinav:oruntu
// Çöküş kuralı ve göreli hacim eşiğindeki ince farklar ancak bu kadar veride görünür (mutant sınavında bunlar burada yakalanır).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { L, kos, seri } from './oruntu.test.mjs';
// ---- İKİZ UYGULAMA: modellerin kuralları ayrı, bağımsız kodla (eski sınav betikleri gibi: basamak başına ayrı yapı,
// yön başına tek aday) yeniden yazıldı. Makine bununla AYNI kurulumları ve AYNI sonuçları vermeli.
const orta = (a) => { const q = a.slice().sort((x, y) => x - y); return q.length ? q[Math.floor(q.length / 2)] : NaN; };
function ikizIslem(l, i0, P, S, X, d, omur, sure) { // makinenin emir kuralları, ayrı yazılmış
  const risk = Math.abs(P - S), rr = Math.abs(X - P) / risk; let dol = -1;
  for (let j = i0 + 1; j < l.length; j++) {
    const b = l[j], stp = d > 0 ? b.l <= S : b.h >= S, hdf = d > 0 ? b.h >= X : b.l <= X;
    if (dol < 0) { if (stp) return { kap: j, R: -1 }; if (hdf || j - i0 > omur) return null; if (d > 0 ? b.l <= P : b.h >= P) dol = j; continue; }
    if (stp) return { kap: j, R: -1 }; if (hdf) return { kap: j, R: rr }; if (j - dol >= sure) return { kap: j, R: (b.c - P) * d / risk };
  }
  return null;
}
function ikizSMC(l, ust) {
  const K = [], H = l.map((b) => b.h), Lo = l.map((b) => b.l);
  for (const n of [1, 2]) {
    const m = new (L().Merdiven)({ kirilim: 'kapanis', choch: 'son' });
    l.forEach((b, i) => {
      const o = m.ekle(b);
      o.kirilimlar.filter((k) => k.n === n && k.choch).forEach((k) => {
        const d = k.yon, O = o.uclar.find((u) => u.n === n + 1 && u.onay === i); if (!O || ust(i) !== d) return;
        const onc = m.b[n + 1].uclar.filter((u) => u.tur === d && u.i < O.i), hu = onc[onc.length - 1]; if (!hu) return;
        let f = null; for (let j = O.i + 2; j <= i; j++) if (d > 0 ? Lo[j] > H[j - 2] : H[j] < Lo[j - 2]) f = [d > 0 ? H[j - 2] : Lo[j - 2], d > 0 ? Lo[j] : H[j]];
        if (!f) return; const g = (f[0] + f[1]) / 2, risk = Math.abs(g - O.p);
        if (!(risk > 0) || (d > 0 ? g <= O.p : g >= O.p) || !((hu.p - g) * d / risk >= 2) || risk / g < 0.004) return;
        K.push({ i, d, P: g, S: O.p, X: hu.p });
      });
    });
  }
  return K;
}
function ikizWyckoff(l) {
  const K = [], V = l.map((b) => b.v), R0 = l.map((b) => b.h - b.l), rel = (A, j) => A[j] / orta(A.slice(Math.max(0, j - 100), j));
  for (const n of [1, 2]) {
    const m = new (L().Merdiven)({ kirilim: 'kapanis', choch: 'son' }), ad = [null, null];
    l.forEach((b, i) => {
      const o = m.ekle(b);
      for (const k of [0, 1]) {
        const d = k === 0 ? 1 : -1, A = ad[k]; if (!A) continue;
        if (A.dur === 'aralik' || A.dur === 'B') {
          if (d > 0 ? b.c > A.ust : b.c < A.ust) { ad[k] = null; continue; }
          if (d > 0 ? b.c < A.alt - 0.5 * A.h : b.c > A.alt + 0.5 * A.h) { ad[k] = null; continue; }
          if (A.dur === 'B') { const dip = d > 0 ? Math.min(A.alt, A.st) : Math.max(A.alt, A.st); if (d > 0 ? b.l < dip : b.h > dip) Object.assign(A, { dur: 'spring', sb: i, sDip: d > 0 ? b.l : b.h, sRef: dip }); }
        }
        if (A.dur === 'spring') { A.sDip = d > 0 ? Math.min(A.sDip, b.l) : Math.max(A.sDip, b.h); if (d > 0 ? b.c >= A.sRef : b.c <= A.sRef) A.dur = 'sos'; else if (i - A.sb >= 3) { ad[k] = null; continue; } }
        else if (A.dur === 'sos') {
          if (d > 0 ? b.l < A.sDip : b.h > A.sDip) { ad[k] = null; continue; }
          if (d > 0 ? b.c > A.ust : b.c < A.ust) { K.push({ i, d, P: A.ust, S: A.sDip, X: A.ust + d * 2 * A.h }); ad[k] = null; continue; }
          if (i - A.sb > 150) { ad[k] = null; continue; }
        }
        if (i - A.sc > 600) ad[k] = null;
      }
      for (const u of o.uclar) {
        if (u.n !== n) continue;
        for (const k of [0, 1]) { const d = k === 0 ? 1 : -1, A = ad[k]; if (!A) continue; if (A.dur === 'SC' && u.tur === d) Object.assign(A, { ust: u.p, h: Math.abs(u.p - A.alt), dur: 'aralik' }); else if (A.dur === 'aralik' && u.tur === -d) { const r = (u.p - A.alt) * d / A.h; if (r >= -0.1 && r <= 0.35) Object.assign(A, { st: u.p, dur: 'B' }); } }
        if ((u.tur < 0 && u.ad === 'LL') || (u.tur > 0 && u.ad === 'HH')) {
          const k = u.tur < 0 ? 0 : 1, A = ad[k]; if (A && (A.dur === 'B' || A.dur === 'spring' || A.dur === 'sos')) continue;
          let en = -1, ev = 0; for (let j = Math.max(1, u.i - 2); j <= u.i; j++) { const rv = rel(V, j); if (rv > ev) { ev = rv; en = j; } }
          if (ev >= 2 && rel(R0, en) >= 1.5) ad[k] = { dur: 'SC', sc: u.i, alt: u.p };
        }
      }
    });
  }
  return K;
}
function ikizSupurme(l, emilim) {
  const K = [], V = l.map((b) => b.v), DL = l.map((b) => (b.v > 0 && b.a >= 0 ? (2 * b.a - b.v) / b.v : NaN)), m = new (L().Merdiven)({ kirilim: 'kapanis', choch: 'son' });
  const rv = (j) => V[j] / orta(V.slice(Math.max(0, j - 100), j));
  const z = (j) => { if (!isFinite(DL[j])) return NaN; const g = DL.slice(Math.max(0, j - 100), j).filter((x) => isFinite(x)); if (g.length < 20) return NaN; let s1 = 0, s2 = 0; for (const x of g) { s1 += x; s2 += x * x; } const o = s1 / g.length, v = s2 / g.length - o * o; return v > 0 ? (DL[j] - o) / Math.sqrt(v) : NaN; };
  l.forEach((b, i) => {
    const sp = m.ekle(b).supurmeler.filter((x) => (x.n === 1 || x.n === 2) && x.i === i);
    for (const d of [1, -1]) {
      const a = sp.filter((x) => x.yon === d).sort((p, q) => q.n - p.n)[0]; if (!a) continue;
      const r = rv(i), zz = z(i); if (!isFinite(r) || !isFinite(zz)) continue;
      if ((r >= 1.5 && zz * d >= 1) !== emilim) continue;
      const risk = Math.abs(b.c - a.uc); if (!(risk > 0) || risk / b.c < 0.004) continue;
      K.push({ i, d: -d, n: a.n, P: b.c, S: a.uc, X: b.c - d * 2 * risk });
    }
  });
  return K;
}
function ikizPiyasa(l, i0, P, S, X, d, sure) { // piyasa girişi: kurulum mumunun kapanışında dolu
  const risk = Math.abs(P - S), rr = Math.abs(X - P) / risk;
  for (let j = i0 + 1; j < l.length; j++) { const b = l[j]; if (d > 0 ? b.l <= S : b.h >= S) return { kap: j, R: -1 }; if (d > 0 ? b.h >= X : b.l <= X) return { kap: j, R: rr }; if (j - i0 >= sure) return { kap: j, R: (b.c - P) * d / risk }; }
  return null;
}
const SUPURME = (l) => [['supurmeEmilim', ikizSupurme(l, true)], ['supurmeKontrol', ikizSupurme(l, false)]];
function supurmeKarsilastir(M, l, etiket) {
  const imza = (x) => [x.i, x.d, x.n, x.P, x.S, x.X].join(':'), say = {};
  for (const [kod, ikiz] of SUPURME(l)) {
    assert.deepEqual(M.kurulumlar.filter((k) => k.model === kod).map((k) => imza({ i: k.i, d: k.yon, n: k.n, P: k.giris, S: k.stop, X: k.hedef })).sort(), ikiz.map(imza).sort(), kod + ' kurulumları ' + etiket);
    const is = ikiz.map((k) => { const r = ikizPiyasa(l, k.i, k.P, k.S, k.X, k.d, 500); return r && [k.i, r.kap, r.R].join(':'); }).filter(Boolean).sort();
    assert.deepEqual(M.sonuclar.filter((x) => x.model === kod).map((x) => [x.kur, x.kap, x.R].join(':')).sort(), is, kod + ' sonuçları ' + etiket);
    say[kod] = ikiz.length;
  }
  return say;
}
test('örüntü: ikiz uygulamayla birebir — SMC ve Wyckoff kurulumları ve sonuçları aynı', () => {
  const ust = (j) => (Math.floor(j / 500) % 2 ? 1 : -1), say = { smcFVG: 0, wyckoff: 0, kisaStop: 0 };
  // rastgele yürüyüş tam Wyckoff şemasını seyrek üretir: 12 tohum (≈ 8 şema) + stop süzgeci için 4 sakin seri
  for (const [tohum, olcek] of [...Array(12).keys()].map((k) => [k + 1, 1]).concat([[1, 0.2], [5, 0.2], [6, 0.2], [12, 0.2]])) {
    const l = seri(12000, tohum, olcek), M = kos(l, undefined, ust);
    for (const [kod, ikiz] of [['smcFVG', ikizSMC(l, ust)], ['wyckoff', ikizWyckoff(l)]]) {
      const imza = (x) => [x.i, x.d, x.P, x.S, x.X].join(':');
      const mk = M.kurulumlar.filter((k) => k.model === kod).map((k) => imza({ i: k.i, d: k.yon, P: k.giris, S: k.stop, X: k.hedef })).sort();
      assert.deepEqual(mk, ikiz.map(imza).sort(), kod + ' kurulumları (tohum ' + tohum + ')');
      const ms = M.sonuclar.filter((x) => x.model === kod).map((x) => [x.kur, x.kap, x.R].join(':')).sort();
      const is = ikiz.map((k) => { const r = ikizIslem(l, k.i, k.P, k.S, k.X, k.d, 150, 500); return r && [k.i, r.kap, r.R].join(':'); }).filter(Boolean).sort();
      assert.deepEqual(ms, is, kod + ' sonuçları (tohum ' + tohum + ')');
      say[kod] += ikiz.length;
    }
    const ss = supurmeKarsilastir(M, l, '(tohum ' + tohum + ')'); say.supurme = (say.supurme || 0) + ss.supurmeEmilim;
    // süzgeç gerçekten iş görüyor mu: stop < %0,4 olduğu için elenen SMC adayı var mı (sakin seride olmalı)
    if (olcek < 1) { const k0 = kos(l, { modeller: L().oruntuModelleri.filter((x) => x.kod === 'smcFVG'), secenek: { smcFVG: { minStop: 0 } } }, ust); say.kisaStop += k0.kurulumlar.filter((k) => Math.abs(k.giris - k.stop) / k.giris < 0.004).length; }
  }
  assert.ok(say.smcFVG >= 20 && say.wyckoff >= 5 && say.kisaStop >= 5, 'yeterli örnek: ' + JSON.stringify(say));
});

// Gerçek veriyle ikiz sınavı (veri havuzu varsa): sentetik seride seyrek görülen durumlar (çöküş, göreli hacim eşiği) burada çok.
const HAVUZ_BTC = new URL('../veri/havuz/BTCUSDT_15m.bin', import.meta.url);
test('örüntü: gerçek veride (BTC 15d, son 30 bin mum) ikiz uygulamayla birebir', { skip: !existsSync(HAVUZ_BTC) && 'veri havuzu yok' }, () => {
  const b = readFileSync(HAVUZ_BTC), n = Math.floor(b.length / 56), bas = Math.max(0, n - 30000), l = [];
  for (let k = bas; k < n; k++) { const o = k * 56; l.push({ t: b.readDoubleLE(o), o: b.readDoubleLE(o + 8), h: b.readDoubleLE(o + 16), l: b.readDoubleLE(o + 24), c: b.readDoubleLE(o + 32), v: b.readDoubleLE(o + 40), a: b.readDoubleLE(o + 48) }); }
  const ust = (j) => (Math.floor(j / 500) % 2 ? 1 : -1), M = kos(l, undefined, ust);
  for (const [kod, ikiz] of [['smcFVG', ikizSMC(l, ust)], ['wyckoff', ikizWyckoff(l)]]) {
    const imza = (x) => [x.i, x.d, x.P, x.S, x.X].join(':');
    assert.deepEqual(M.kurulumlar.filter((k) => k.model === kod).map((k) => imza({ i: k.i, d: k.yon, P: k.giris, S: k.stop, X: k.hedef })).sort(), ikiz.map(imza).sort(), kod + ' kurulumları');
    const is = ikiz.map((k) => { const r = ikizIslem(l, k.i, k.P, k.S, k.X, k.d, 150, 500); return r && [k.i, r.kap, r.R].join(':'); }).filter(Boolean).sort();
    assert.deepEqual(M.sonuclar.filter((x) => x.model === kod).map((x) => [x.kur, x.kap, x.R].join(':')).sort(), is, kod + ' sonuçları');
    assert.ok(ikiz.length >= 10, kod + ' yeterli kurulum: ' + ikiz.length);
  }
  const ss = supurmeKarsilastir(M, l, 'BTC 15d'); assert.ok(ss.supurmeEmilim >= 10 && ss.supurmeKontrol >= 50, 'yeterli süpürme: ' + JSON.stringify(ss));
});
// 5 dakikalıkta Wyckoff (son ~1 yıl): çöküş kuralı ve göreli hacim eşiğindeki ince farklar ancak bu kadar veride görünür
const binOku = (u, adet) => { const b = readFileSync(u), n = Math.floor(b.length / 56), l = []; for (let k = Math.max(0, n - adet); k < n; k++) { const o = k * 56; l.push({ t: b.readDoubleLE(o), o: b.readDoubleLE(o + 8), h: b.readDoubleLE(o + 16), l: b.readDoubleLE(o + 24), c: b.readDoubleLE(o + 32), v: b.readDoubleLE(o + 40), a: b.readDoubleLE(o + 48) }); } return l; };
const HAVUZ_5 = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map((c) => new URL(`../veri/havuz/${c}_5m.bin`, import.meta.url)).filter((u) => existsSync(u));
test('örüntü: gerçek veride (5d, son ~1 yıl) Wyckoff ikiz uygulamayla birebir', { skip: !HAVUZ_5.length && 'veri havuzu yok' }, () => {
  let say = 0;
  for (const u of HAVUZ_5) {
    const l = binOku(u, 105000); if (l.length < 20000) continue;
    const M = kos(l, { modeller: L().oruntuModelleri.filter((x) => x.kod === 'wyckoff') }), ikiz = ikizWyckoff(l), imza = (x) => [x.i, x.d, x.P, x.S, x.X].join(':');
    assert.deepEqual(M.kurulumlar.map((k) => imza({ i: k.i, d: k.yon, P: k.giris, S: k.stop, X: k.hedef })).sort(), ikiz.map(imza).sort(), 'kurulumlar ' + u.pathname.split('/').pop());
    say += ikiz.length;
  }
  assert.ok(say >= 20, 'yeterli Wyckoff kurulumu: ' + say);
});

// Kalıcı akış: motordaki model, canlı taramanın kendi ölçüm kodu (LIE.tarama.olc = trOlc) ile birebir aynı sinyali vermeli.
// küçük hacimli coinler de var: günlük hacim süzgeci ve hacim katı eşiği ancak onlarda iş görür
const HAVUZ_1S = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BULLAUSDT', 'LABUSDT', 'PARTIUSDT', 'TAGUSDT'].map((c) => new URL(`../veri/havuz/${c}_1h.bin`, import.meta.url)).filter((u) => existsSync(u));
test('örüntü: kalıcı akış modelleri tarama çekirdeğiyle (trOlc) birebir — 1 saatlik gerçek veri', { skip: HAVUZ_1S.length < 7 && 'veri havuzu yok' }, () => {
  const B = binOku(HAVUZ_1S[0], 1e9), BT = new Map(); { let s0 = 0; B.forEach((b, i) => { s0 += b.c; if (i >= 1200) s0 -= B[i - 1200].c; BT.set(b.t, i >= 1199 ? (b.c > s0 / 1200 ? 1 : -1) : 0); }); }
  const MOD = L().oruntuModelleri.filter((x) => /^akis/.test(x.kod)), olc = L().tarama.olc, say = {};
  HAVUZ_1S.forEach((u, tuz) => {
    const l = binOku(u, 1e9), M = new (L().OruntuMakinesi)({ modeller: MOD });
    l.forEach((b) => M.ekle(b, { dilim: 3600, tuz, btc: { bt: BT.get(b.t) || 0 } }));
    const lt = l.map((b) => ({ ...b, tb: b.a })), hash = (t, k) => ((Math.round(t / 3600) * 2654435761 + tuz * 97) >>> 0) % 300 === k;
    const kural = {
      akisToplama: (m, i) => m.akis72 >= 0.03 && m.en72 <= 14 && m.c > m.h3 && m.kat > 1.5 && m.alici > 0 && BT.get(l[i].t) > 0 ? 1 : 0,
      akisDagitim: (m) => m.akis72 <= -0.06 && m.en72 <= 14 && m.c < m.l3 && m.kat > 1.5 && m.alici < 0 ? -1 : 0,
      akisRastgeleAL: (m, i) => hash(l[i].t, 0) ? 1 : 0, akisRastgeleSAT: (m, i) => hash(l[i].t, 7) ? -1 : 0,
    };
    for (const [kod, f] of Object.entries(kural)) {
      const K = []; let bos = -1;
      for (let i = 282; i < l.length; i++) {
        if (i <= bos) continue;
        const ucuz = kod.startsWith('akisRastgele') ? f(null, i) : (() => { let h = -Infinity, q = Infinity; for (let k = i - 72; k < i; k++) { h = Math.max(h, l[k].h); q = Math.min(q, l[k].l); } return l[i].c > h || l[i].c < q; })();
        if (!ucuz) continue;
        const m = olc(lt, i); if (!m || !(m.gun >= 2.5e7) || !(l[i].v > 0)) continue;
        const y = f(m, i); if (!y) continue; const r = 3 * m.atr; if (!(r >= 0.003 && r <= 0.4)) continue;
        const P = l[i].c, S = P * (1 - y * r), X = P * (1 + y * 2 * r), son = ikizPiyasa(l, i, P, S, X, y, 168);
        K.push({ i, y, S, X, son }); bos = son ? son.kap : Infinity;
      }
      const mk = M.kurulumlar.filter((k) => k.model === kod).map((k) => [k.i, k.yon, k.stop, k.hedef].join(':'));
      assert.deepEqual(mk, K.map((k) => [k.i, k.y, k.S, k.X].join(':')), kod + ' kurulumları ' + u.pathname.split('/').pop());
      assert.deepEqual(M.sonuclar.filter((x) => x.model === kod).map((x) => [x.kur, x.kap, x.R].join(':')), K.filter((k) => k.son).map((k) => [k.i, k.son.kap, k.son.R].join(':')), kod + ' sonuçları');
      say[kod] = (say[kod] || 0) + K.length;
    }
  });
  assert.ok(say.akisToplama >= 3 && say.akisDagitim >= 3 && say.akisRastgeleAL >= 20, 'yeterli örnek: ' + JSON.stringify(say));
});
