import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const { Yapi } = motoruYukle();
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

function calistir(seri, k = 2) {
  const y = new Yapi({ k });
  seri.forEach((c, i) => y.step(typeof c === 'number' ? { t: i, o: c, h: c + 0.2, l: c - 0.2, c } : { t: i, ...c }));
  return y;
}
// 100→110 yükseliş, 104'e geri çekilme, 112'ye çıkış (tepe kırılır), 98'e düşüş (güçlü dip kırılır)
function seri1() {
  const s = [];
  for (let k = 0; k <= 10; k++) s.push(100 + k);
  for (let k = 1; k <= 6; k++) s.push(110 - k);
  for (let k = 1; k <= 8; k++) s.push(104 + k);
  for (let k = 1; k <= 14; k++) s.push(112 - k);
  return s;
}

test('LIE Yapı: tepe 2×ATR geri çekilmede kesinleşir (50 mum beklemez)', () => {
  const y = calistir(seri1());
  const t0 = y.tepeler[0];
  assert.ok(Math.abs(t0.p - 110.2) < 1e-9);
  assert.equal(t0.i, 10);
  assert.ok(t0.onayI - t0.i <= 3, `gecikme ${t0.onayI - t0.i} mum`);
});

test('LIE Yapı: kapanışla tepe kırılımı BOS, güçlü dip kırılımı CHoCH; güçlü dip = hareketin kökü', () => {
  const y = calistir(seri1());
  assert.deepEqual(y.kirilimlar.map((k) => [k.tag, k.yon]), [['BOS', 1], ['CHoCH', -1]]);
  assert.ok(Math.abs(y.kirilimlar[0].p - 110.2) < 1e-9, 'kırılan seviye kesin tepe');
  assert.ok(Math.abs(y.kirilimlar[1].p - 103.8) < 1e-9, 'CHoCH seviyesi geri çekilmenin dibi (güçlü dip)');
  assert.equal(y.trend, -1);
  assert.equal(y.korunan.yon, -1, 'düşüşte güçlü TEPE korunur');
  assert.ok(Math.abs(y.korunan.p - 112.2) < 1e-9);
});

test('LIE Yapı: fitil güçlü dibin altına inip kapanış üstünde kalırsa CHoCH yok, SSL süpürülür', () => {
  const s = seri1().slice(0, 25); // BOS sonrası yükselişte
  // güçlü dip 103.8: fitil 103.0'a iner ama kapanış 106
  s.push({ o: 108, h: 108.2, l: 103.0, c: 106 });
  const y = calistir(s);
  assert.equal(y.trend, 1);
  assert.equal(y.kirilimlar.at(-1).tag, 'BOS');
  assert.ok(y.olaylar.some((e) => e.tip === 'supurme' && e.tur === -1 && Math.abs(e.p - 103.8) < 1e-9), 'dip likiditesi alındı');
});

test('LIE Yapı: emir bloğu kırılımı yapan hareketin kök mumu; FVG üç mum boşluğu', () => {
  const y = calistir(seri1().slice(0, 25));
  const ob = y.obs.find((o) => o.yon > 0);
  assert.ok(ob, 'boğa OB var');
  assert.ok(Math.abs(ob.alt - 103.8) < 1e-9 && Math.abs(ob.ust - 104.2) < 1e-9);
  const g = calistir([100, 100, 100, 100, 100, { o: 100, h: 101, l: 99.9, c: 100.9 }, { o: 101, h: 104, l: 101, c: 103.8 }, { o: 103.8, h: 105, l: 103, c: 104.5 }], 2);
  const f = g.fvgs.find((x) => x.yon > 0);
  assert.ok(f, 'boğa FVG');
  assert.ok(Math.abs(f.alt - 101) < 1e-9 && Math.abs(f.ust - 103) < 1e-9);
});

function gercek15m(gun = 90) {
  const kd = join(KOK, 'data', 'history', 'klines-1m');
  if (!existsSync(kd)) return null;
  const dosya = readdirSync(kd).filter((x) => x.endsWith('.jsonl')).sort().slice(0, Math.ceil(gun / 30));
  const b1 = [];
  for (const f of dosya) for (const l of readFileSync(join(kd, f), 'utf8').split('\n')) if (l) b1.push(JSON.parse(l));
  const out = []; let cur = null;
  for (const b of b1) {
    const t = b.t - (b.t % 900);
    if (!cur || cur.t !== t) { if (cur) out.push(cur); cur = { t, o: b.o, h: b.h, l: b.l, c: b.c }; }
    cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c;
  }
  return out;
}

test('LIE Yapı gerçek veride: geleceğe bakmaz (önek ile tam çalıştırma aynı olayları verir)', { skip: !existsSync(join(KOK, 'data', 'history', 'klines-1m')) }, () => {
  const bars = gercek15m(60);
  const tam = new Yapi({ k: 2 });
  bars.forEach((b) => tam.step(b));
  for (const n of [500, 1700, 3100]) {
    const on = new Yapi({ k: 2 });
    bars.slice(0, n).forEach((b) => on.step(b));
    const a = on.kirilimlar.map((k) => `${k.i}:${k.tag}:${k.yon}:${k.p}`);
    const b = tam.kirilimlar.filter((k) => k.i < n).map((k) => `${k.i}:${k.tag}:${k.yon}:${k.p}`);
    assert.deepEqual(a, b.slice(-a.length), `önek ${n}`);
  }
});

test('LIE Yapı gerçek veride: tepe/dip sırayla gelir, her tepe iki komşu dip arasındaki en yüksek fiyattır', { skip: !existsSync(join(KOK, 'data', 'history', 'klines-1m')) }, () => {
  const bars = gercek15m(30);
  const y = new Yapi({ k: 2 });
  bars.forEach((b) => y.step(b));
  const s = y.tepeler.concat(y.dipler).sort((a, b) => a.sira - b.sira);
  assert.ok(s.length > 40, `salınım sayısı ${s.length}`);
  for (let k = 1; k < s.length; k++) assert.notEqual(s[k].tur, s[k - 1].tur, `ardışık iki ${s[k].tur > 0 ? 'tepe' : 'dip'} (i=${s[k].i})`);
  for (let k = 1; k < s.length - 1; k++) {
    const a = s[k - 1].i, b = s[k + 1].i, z = s[k];
    for (let j = a + 1; j < b; j++) {
      if (z.tur > 0) assert.ok(bars[j].h <= z.p, `tepe ${z.p} aşıldı (j=${j})`);
      else assert.ok(bars[j].l >= z.p, `dip ${z.p} aşıldı (j=${j})`);
    }
  }
  for (const k of y.kirilimlar) assert.ok(k.yon > 0 ? bars[k.i].c > k.p : bars[k.i].c < k.p, 'kırılım kapanışla');
});
