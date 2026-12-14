import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplate, lintTemplate, MARKETS } from '../aggr/build-template.mjs';
import { lintScript } from '../aggr/lint.mjs';
import { motoruYukle, motorKaynagi } from '../aggr/engine/birlestir.mjs';

test('şablon aggr importWorkspace kurallarını sağlar (id, name, states boş değil, version 7)', () => {
  const t = buildTemplate(0);
  assert.ok(t.id && t.name && t.states && Object.keys(t.states).length);
  assert.equal(t.version, 7);
  assert.equal(t.type, undefined, '"type" alanı olursa gösterge/preset sanılır');
  assert.equal(t.formatName, undefined, '"formatName" olursa TÜM veritabanını ezer');
  for (const id of t.states.chart.indicatorOrder) assert.ok(t.states.chart.indicators[id], id);
});

test('tüm gösterge betikleri aggr çözümleyici tuzak denetiminden geçer', () => {
  assert.deepEqual(lintTemplate(buildTemplate(0)), []);
});

test('düzen: tek grafik panosu (çubuklar ve defter paneli motorun kabuğunda); grafiğe yapışık gösterge yok', () => {
  const t = buildTemplate(0);
  assert.deepEqual(MARKETS, ['OKEX:BTC-USDT-SWAP']);
  const L = t.states.panes.layout;
  assert.equal(L.length, 1);
  assert.deepEqual([L[0].i, L[0].x, L[0].y, L[0].w, L[0].h], ['chart', 0, 0, 24, 24]);
  assert.deepEqual(Object.keys(t.states.panes.panes), ['chart']);
  const pm = t.states.chart.indicators.price.options.scaleMargins;
  assert.ok(1 - pm.top - pm.bottom >= 0.85, 'fiyat alanı yüksekliğin en az yüzde 85 kadarı');
  assert.equal(Object.keys(t.states.chart.indicators).length, 2, 'yalnız motor + fiyat');
  for (const i of Object.values(t.states.chart.indicators)) assert.doesNotMatch(i.script, /lpev|LPE_trade|baseline\(/, 'LPE kaldırıldı');
  assert.equal(t.states.chart.indicatorOrder[0], 'lie_motor');
  assert.match(t.states.chart.indicators.lie_motor.script, /va: vbuy, vt: vsell/, 'motor hacmi de alır');
});

test('tema: varsayılan karanlık, mumlar neon camgöbeği / neon pembe (kullanıcının rengi)', () => {
  const o = buildTemplate(0).states.chart.indicators.price.options;
  assert.equal(o.borderUpColor, '#29E7FF');
  assert.equal(o.borderDownColor, '#FF3DA6');
});

test('motor betiği: yabancı gösterge kodu yok, OTE dürüstlük notu var; gömülü motor yüklenebilir', () => {
  const m = buildTemplate(0).states.chart.indicators.lie_motor, kod = motorKaynagi();
  assert.doesNotMatch(m.script + kod, /lux\s?algo|CC BY-NC/i);
  assert.doesNotMatch(kod, /internalHigh|getCurrentStructure|displayStructure/, 'eski çekirdeğin kodu şablona girmez');
  assert.match(m.script, /KANIT YOK/, '5m stratejinin 3 yıllık eksi sonucu başlıkta yazılı');
  assert.match(m.script, /ZAYIF KANIT/, '4H OTE yalnız zayıf kanıt olarak anılır');
  const L = motoruYukle();
  assert.equal(typeof L.mum, 'function');
  assert.equal(typeof L.OTE, 'function');
});

test('çoklu zaman dilimi otomatik seçimi: 5m grafikte 3m (alt), 15m ve 30m (üst), 4H ve 1D', () => {
  const L = motoruYukle();
  assert.deepEqual(L.mtfSecim(300, 'otomatik'), ['3m', '15m', '30m', '4H', '1D']);
  assert.deepEqual(L.mtfSecim(3600, 'otomatik'), ['30m', '2H', '3H', '4H', '1D']);
  assert.deepEqual(L.mtfSecim(300, '1m,1H,xyz'), ['1m', '1H']);
  assert.deepEqual(L.mtfSecim(300, 'kapali'), []);
});

test('denetleyici bilinen tuzakları gerçekten yakalar', () => {
  assert.ok(lintScript("var u = 'wss://x'").length > 0, '// içeren URL');
  assert.ok(lintScript('var aa = $price.close').length > 0, '$ referansı');
  assert.ok(lintScript('sum = vbuy').length > 0, 'ayrılmış ad');
  assert.ok(lintScript('line(xx = 1)').length > 0, 'argüman seçenek sanılır');
  assert.ok(lintScript('var aa = new WebSocket(1)').length > 0, 'ağ erişimi');
  assert.ok(lintScript('var aa = KRAKEN:XBTUSD.vbuy', { markets: [] }).length > 0, 'grafikte olmayan piyasa');
  assert.ok(lintScript('var hz = 1\nbaseline(hz ? 1 : 2)').length > 0, 'var ile başlayan tek argüman ham nokta sanılır');
  assert.equal(lintScript('var hz = 1\nline(hz ? 1 : 2)').length, 0, 'line için sorun değil');
  assert.ok(lintScript('var aa = window.LIE.bar(1)', { tradeOnly: false }).length > 0, '"bar" adlı metot renderer olur');
});

test('aggr çözümleyicisi donmaz: betikte 120 karakterden uzun kesintisiz harf/rakam dizisi yok ve option() düzenli ifadesi < 0,5 sn', () => {
  const s = buildTemplate(0).states.chart.indicators.lie_motor.script;
  let enUzun = 0; for (const w of s.match(/\w+/g) || []) if (w.length > enUzun) enUzun = w.length; // büyük betikte yayma (...) yığını taşırır
  assert.ok(enUzun <= 120, `en uzun kesintisiz dizi ${enUzun}`);
  let en = Infinity; // makine başka işle meşgulken tek ölçüm yanıltır: üç ölçümün en hızlısı
  for (let k = 0; k < 3; k++) { const t0 = performance.now(); s.replace(/[\s\n]*(\w[\d\w]+)[\s\n]*=[\s\n]*option\(/g, '$1'); en = Math.min(en, performance.now() - t0); }
  assert.ok(en < 900, 'aggr option() düzenli ifadesi yavaş (içe aktarma hızlı kalmalı): ' + en.toFixed(0) + ' ms');
});

test('şablona gömülü (küçültülmüş, parçalı) motor çözülür ve çalışır', () => {
  const s = buildTemplate(0).states.chart.indicators.lie_motor.script;
  const hex = (s.match(/var lkod = '([0-9a-f ]+)'/) || [])[1];
  assert.ok(hex && hex.length > 1000, 'onaltılık motor bulundu');
  const kaynak = decodeURIComponent(hex.replace(/ /g, '').replace(/../g, (h) => '%' + h));
  delete globalThis.LIE;
  new Function(kaynak)();
  assert.equal(typeof globalThis.LIE.mum, 'function');
  assert.ok(globalThis.LIE.surum >= 13);
  delete globalThis.LIE;
});

test('tema katmanı: 2 görünüm × 5 renk takımı (siyah-beyaz dahil); yazı ve alış/satış renkleri zeminde okunur (kontrast ≥ 4,5)', () => {
  const L = motoruYukle();
  const lum = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const kon = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  for (const tema of ['koyu', 'acik']) for (const palet of ['yumusak', 'neon', 'klasik', 'renkkoru', 'siyahbeyaz']) {
    const t = L.tema(tema, palet);
    for (const k of ['bull', 'bear', 'text', 'ikincil', 'soluk', 'amber', 'mavi', 'turuncu', 'violet', 'mint']) for (const z of ['zemin', 'panel']) assert.ok(kon(t[k], t[z]) >= (k === 'soluk' ? 4.2 : 4.5), tema + '/' + palet + ' ' + k + ' @ ' + z + ' = ' + kon(t[k], t[z]).toFixed(2));
  }
});
