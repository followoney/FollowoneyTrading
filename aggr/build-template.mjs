// Followoney aggr.trade şablonu (JSON) üretir.
// Biçim: aggr çalışma alanı JSON'u (version 7) — aggr.trade 3.8.3'ün kendi varsayılan çalışma alanıyla aynı yapı.
// İçe aktarma: aggr > ⋯ > Settings > Workspaces > New > Upload template file  (src/services/importService.ts)
// Kullanım: node aggr/build-template.mjs
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintScript } from './lint.mjs';
import { motorKaynagi } from './engine/birlestir.mjs';

const BURASI = dirname(fileURLToPath(import.meta.url));
const oku = (f) => readFileSync(join(BURASI, 'indicators', f), 'utf8').trimEnd();
export const OUT_FILE = 'Followoney.json';

// Grafik: yalnız OKX BTC-USDT-SWAP (kullanıcının işlem yaptığı piyasa)
export const MARKETS = ['OKEX:BTC-USDT-SWAP'];

// Tema: koyu lacivert zemin, açık mavi (yükseliş / alış) ve açık pembe (düşüş / satış)
const BLUE = '#29E7FF', PINK = '#FF3DA6'; // cyberpunk: neon camgöbeği / neon pembe
const A = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

// Fiyat alanı neredeyse tüm yükseklik (bölme yok)
const FIYAT = { top: 0.09, bottom: 0.045 }; // üstte lejant için boşluk

// Piyasa yapısı (LIE Yapı): salınım eşiği k×ATR(50); HH/HL/LH/LL adları
const YAPI = { yapiK: 2, salinimEtiket: true };
// Çoklu zaman dilimi bölgeleri ve OTE
const MTF = { mtfListe: 'otomatik', oteTf: '4H', oteHedef: 'tepe' };
// Birleşik emir defteri + işlem akışı + alarm eşikleri
const DEFTER = {
  defter: true, defterOkx: true, defterBinance: true, defterBybit: true, defterBitget: true, defterGate: true,
  defterHyperliquid: true, defterDydx: true, defterParadex: true, defterLighter: true, haber: true,
  defterSatir: 5, defterDuvar: 3, duvarMin: 3000000, balonMin: 300000, alarmIslem: 2000000, alarmCekilme: 5000000
};

/** Motoru gömmeden önce küçült: yalnız yorumdan ibaret satırlar ve girintiler atılır (kod değişmez). */
export function kucult(src) {
  return src.split(String.fromCharCode(10)).map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('/*') && !l.startsWith('*')).join(String.fromCharCode(10));
}
// ÖNEMLİ: aggr'ın betik çözümleyicisindeki option() düzenli ifadesi ( [\s\n]*(\w[\d\w]+)[\s\n]*=[\s\n]*option\( )
// kesintisiz uzun bir harf/rakam dizisinde ikinci dereceden (ve daha kötü) yavaşlar: 80 bin karakter ≈ 143 sn ölçüldü.
// Bu yüzden onaltılık metin HEX_PARCA karakterlik parçalara bölünür, araya boşluk konur; motor açılırken boşluklar atılır.
export const HEX_PARCA = 12;
function motorBetigi() {
  const motor = kucult(motorKaynagi());
  const surum = Number((motor.match(/var SURUM = (\d+);/) || [])[1]);
  if (!surum) throw new Error('motor içinde SURUM yok');
  // aggr betik çözümleyicisi "//", "bar", "time" vb. yeniden yazar; onaltılık metin bunlardan etkilenmez
  const hex = Buffer.from(motor, 'utf8').toString('hex').replace(new RegExp('(.{' + HEX_PARCA + '})', 'g'), '$1 ').trim();
  return oku('motor.txt').replace('__MOTOR_HEX__', () => hex).replaceAll('__SURUM__', String(surum));
}

function ind(id, name, description, script, options) {
  return { enabled: true, name, description, script, options, id, libraryId: id, createdAt: 0, updatedAt: null, series: [], optionsDefinitions: {} };
}

export function buildTemplate(now = Date.now()) {
  const indicators = {
    lie_motor: ind('lie_motor', 'LIE · Motor', 'Kabuk, indikatörler, defter ve çizim araçları', motorBetigi(), {
      priceScaleId: 'lie_gizli', scaleMargins: { top: 0.99, bottom: 0 }, lastValueVisible: false, priceLineVisible: false,
      ...YAPI, ...MTF, ...DEFTER
    }),
    price: ind('price', 'OKX · Fiyat', 'Seçili OKX vadeli piyasası: yükselen neon camgöbeği, düşen neon pembe', oku('fiyat.txt'), {
      priceScaleId: 'right', priceFormat: { auto: true, precision: 1 }, scaleMargins: FIYAT,
      priceLineVisible: true, lastValueVisible: true, borderVisible: true, priceLineColor: A('#E9F3FF', 0.4),
      upColor: A(BLUE, 0.88), downColor: A(PINK, 0.88), borderUpColor: BLUE, borderDownColor: PINK,
      wickUpColor: A(BLUE, 0.85), wickDownColor: A(PINK, 0.85), trendRenk: false
    })
  };
  // motor önce çalışır (mum boyama SMC trendini aynı mumda okuyabilsin)
  const order = ['lie_motor', 'price'];
  const priceScales = {};
  for (const k of order) priceScales[indicators[k].options.priceScaleId] = { scaleMargins: indicators[k].options.scaleMargins };
  return {
    version: 7,
    createdAt: now,
    updatedAt: now,
    name: 'Followoney',
    id: 'followoney',
    states: {
      settings: {
        _id: 'settings', theme: 'dark', backgroundColor: 'rgb(5,7,13)', textColor: 'rgba(214,226,244,0.85)',
        buyColor: 'rgb(41,231,255)', sellColor: 'rgb(255,61,166)', autoHideHeaders: true, autoHideNames: true
      },
      panes: {
        _id: 'panes', locked: false,
        // tek pano: grafik. Çubuklar, defter paneli ve indikatörler motorun kabuğundadır (engine/kabuk.js).
        layout: [{ i: 'chart', type: 'chart', x: 0, y: 0, w: 24, h: 24, moved: false }],
        panes: { chart: { id: 'chart', name: 'OKX · BTC-USDT-SWAP', type: 'chart', markets: MARKETS } },
        syncedWithParentFrame: []
      },
      chart: {
        _id: 'chart', indicatorsErrors: {}, indicators, indicatorOrder: order, priceScales,
        layouting: false, showIndicators: true, timeframe: '300', refreshRate: 100,
        showAlerts: true, showAlertsLabel: true, showLegend: false, fillGapsWithEmpty: false,
        showHorizontalGridlines: true, horizontalGridlinesColor: 'rgba(41,231,255,0.035)',
        showVerticalGridlines: true, verticalGridlinesColor: 'rgba(41,231,255,0.025)',
        showWatermark: false, watermarkColor: 'rgba(255,255,255,.02)', showBorder: false, borderColor: null, textColor: 'rgba(214,226,244,0.75)',
        showLeftScale: false, showRightScale: true, showTimeScale: true, hiddenMarkets: {}
      }
    }
  };
}

export function lintTemplate(t) {
  const errs = [];
  if (!t.id || !t.name || !t.states || !Object.keys(t.states).length) errs.push('importWorkspace koşulları: id, name, states zorunlu');
  for (const [id, i] of Object.entries(t.states.chart.indicators)) {
    for (const e of lintScript(i.script, { markets: t.states.panes.panes.chart.markets, tradeOnly: false })) errs.push(`${id}: ${e}`);
  }
  return errs;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t = buildTemplate();
  const errs = lintTemplate(t);
  if (errs.length) {
    console.error('DENETİM HATASI:\n' + errs.join('\n'));
    process.exit(1);
  }
  for (const eski of ['LIE_V4_TRADE_ONLY_aggr_template.txt', 'LIE_V4_TRADE_ONLY.json', 'LIE_V4.json']) {
    const p = join(BURASI, eski);
    if (existsSync(p)) unlinkSync(p);
  }
  const out = join(BURASI, OUT_FILE);
  writeFileSync(out, JSON.stringify(t, null, 2));
  console.log('Şablon yazıldı:', out, `(${(JSON.stringify(t).length / 1024).toFixed(0)} KB)`);
}
