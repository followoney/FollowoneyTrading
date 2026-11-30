// aggr gösterge betiği denetimi. aggr'ın çözümleyicisi (src/components/chart/buildUtils.ts @ 41c1609)
// gerçek bir AST değil, düzenli ifade ile metin yeniden yazımıdır. Bilinen tuzakları burada yakalarız:
//  - "//" ile başlayan her şey satır sonuna kadar silinir (metin içindeki URL'ler dahil)
//  - "$kelime" başka göstergenin serisine referans sayılır
//  - bar, time, vbuy... kelimeleri renderer ifadelerine çevrilir; yardımcı fonksiyon adları (sum, ema...) yeniden yazılır
//  - "ad = ..." ile başlayan satır KALICI değişken olur ve o ad betikte BÜYÜK/KÜÇÜK HARF DUYARSIZ her yerde değiştirilir
//  - çizim fonksiyonunun ilk argümanı "kelime = ..." ile başlarsa seçenek sanılır
const RESERVED = new Set(['bar', 'time', 'vbuy', 'vsell', 'cbuy', 'csell', 'lbuy', 'lsell', 'options', 'renderer', 'utils', 'fns', 'vars', 'series', 'math', 'indicatorid', 'source', 'option',
  'avg_ohlc', 'heikinashi', 'avg_heikinashi', 'avg_ohlc_with_gaps', 'avg_close', 'ohlc', 'cum_ohlc', 'cum', 'pivot_high', 'pivot_low', 'highest', 'lowest', 'linreg', 'avg', 'sum', 'sma', 'cma', 'ema', 'last', 'rma', 'merge_overlapping_intervals', 'stoch', 'na', 'interpolate',
  'line', 'histogram', 'area', 'baseline', 'cloudarea', 'brokenarea', 'candlestick', 'plotline', 'plothistogram', 'plotarea', 'plotbaseline', 'plotcloudarea', 'plotbrokenarea', 'plotcandlestick', 'plotbar', 'var', 'if', 'else', 'for', 'return', 'true', 'false', 'null']);
const FORBIDDEN_TRADE_ONLY = [/\bWebSocket\b/, /\bfetch\s*\(/, /XMLHttpRequest/, /new\s+Function/, /\beval\s*\(/, /\bwindow\b/, /\bdocument\b/, /localStorage/];
const PLOT = /\b(?:plot)?(line|histogram|area|baseline|cloudarea|brokenarea|candlestick)\s*\(/g;

/** Çizim çağrısının argümanlarını üst düzey virgüllerden böler (key=value seçenekler hariç) */
function topArgs(rest) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of rest) {
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    if (ch === ')' || ch === '}' || ch === ']') {
      if (depth === 0) break;
      depth--;
    }
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((a) => a.trim()).filter((a) => a && !/^[A-Za-z_]\w*\s*=[^=]/.test(a));
}

export function lintScript(script, { markets = [], tradeOnly = true } = {}) {
  const errors = [];
  const code = script.split('\n').map((l) => l.replace(/\/\/.*/, '')).join('\n');
  if (/\/\//.test(code)) errors.push('kodda "//" var (aggr bunu yorum sanıp siler)');
  if (/\$/.test(code)) errors.push('kodda "$" var (seri referansı sanılır)');
  if (/\bsource\s*\(/.test(code)) errors.push('source() kullanımı bu şablonda beklenmiyor');
  // aggr "bar" kelimesini (önünde nokta olsa bile) "renderer" yapar: obj.bar(...) bozulur; yalnız "bar." erişimi güvenli
  if (/\.bar\b|\bbar\s*\(/.test(code)) errors.push('"bar" metot/fonksiyon adı olarak kullanılamaz (renderer olur)');
  if (tradeOnly) for (const re of FORBIDDEN_TRADE_ONLY) if (re.test(code)) errors.push(`TRADE_ONLY betiğinde ağ/genel erişim: ${re}`);
  const names = [];
  for (const line of code.split('\n')) {
    const m = line.match(/^\s*(var\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)/);
    if (m) names.push({ name: m[2], persistent: !m[1] });
  }
  for (const { name } of names) {
    if (RESERVED.has(name.toLowerCase())) errors.push(`değişken adı ayrılmış kelimeyle çakışıyor: ${name}`);
    if (name.length < 2) errors.push(`tek harfli değişken adı riskli: ${name}`);
  }
  const lower = names.map((n) => n.name.toLowerCase());
  if (new Set(lower).size !== lower.length) errors.push('aynı değişken adı (büyük/küçük harf duyarsız) birden fazla tanımlı');
  const varNames = names.filter((n) => !n.persistent).map((n) => n.name);
  let m;
  while ((m = PLOT.exec(code))) {
    const rest = code.slice(m.index + m[0].length);
    if (/^\s*[A-Za-z_]\w*\s*=[^=]/.test(rest)) errors.push(`çizim argümanı seçenek sanılır: ${rest.slice(0, 30)}`);
    // aggr: tek argümanlı histogram/area/baseline çizimlerinde argüman bir "var" adıyla başlarsa (ad$ olur)
    // HAM nokta nesnesi sanılır (buildUtils.parseSerie: argContainSpecialChars). candlestick/bar'da bu bilinçli kullanım
    // (OHLC nesnesi), "{...}" içeren argüman da nesne olarak işlenir.
    const args = topArgs(rest);
    if (['histogram', 'area', 'baseline'].includes(m[1]) && args.length === 1 && !/[{}]/.test(args[0])) {
      const first = args[0].match(/^\s*([A-Za-z_]\w*)\b/);
      if (first && varNames.includes(first[1])) errors.push(`${m[1]}(${first[1]} ...) ham nokta sanılır; argümanı kalıcı değişken veya parantezle başlatın`);
    }
  }
  const mk = code.match(/\b[A-Z_]{3,}:[a-zA-Z0-9/_-]+(?::[\w]{3,})?(?=\.[a-z]{3,})/g) || [];
  for (const x of new Set(mk)) if (!markets.includes(x)) errors.push(`betikteki piyasa grafikte yok: ${x}`);
  return errors;
}
