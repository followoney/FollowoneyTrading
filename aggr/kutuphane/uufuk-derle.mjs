// uufuk formül dizini → Followoney indikatör kütüphanesi (aggr/kutuphane/uufuk.json)
// 1) 539 kaydı formül çekirdeğiyle (engine/formul-cekirdek.js) derler; düzyazı satırları ayıklanır, kod anlamı değişmez.
// 2) Gerçek veride çalıştırır (BTC 1s, 1.500 mum): boş / sabit çıktılar ve başka sembol / başka formül isteyenler elenir.
// 3) AYNI OLANLAR BİRLEŞİR: çıktıları (6 anlamlı basamak) birebir aynı olan kayıtlar tek indikatör olur; diğerleri "eşdeğer" listesine.
//    Sistemde zaten olan göstergeye (EMA, SMA, RSI, MACD, Bollinger, ATR…) eşit çıkanlar kütüphaneye girmez (çakışma olmasın).
// 4) TÜR: çıktı fiyat ölçeğindeyse (ortanca |x / kapanış| 0,5–2) grafik üstü; değilse osilatör (alt bölme). 0 / ±1 çıktılar sinyal.
// 5) ZAMAN DİLİMİ SINAMASI: 15d, 1s, 4s, 1G mumlarında sağlıklı mı (sonlu, sabit değil, sinyal sıklığı makul). Yüzde girdili
//    formüllerde (zigzag %, MOST %, stop %) eşik, grafiğin tipik mum boyuna göre ölçeklenir; bu ölçeğin sinyal sıklığını dilimler
//    arasında ne kadar dengelediği raporlanır.
// Kullanım: node aggr/kutuphane/uufuk-derle.mjs ["D:/indikator uufuk/uufuk_formul_dizini.html"]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { anlamli } from './secim.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BURASI = dirname(fileURLToPath(import.meta.url)), KOK = join(BURASI, '..', '..');
const FORMUL = new Function(readFileSync(join(KOK, 'aggr', 'engine', 'formul-cekirdek.js'), 'utf8') + '; return FORMUL;')();
const HTML = process.argv[2] || join(KOK, '..', 'indikator uufuk', 'uufuk_formul_dizini.html');
if (!existsSync(HTML)) { console.error('Formül dizini bulunamadı: ' + HTML); process.exit(1); }
const ham = readFileSync(HTML, 'utf8'), bas = ham.indexOf('const E=') + 8;
const E = new Function('return ' + ham.slice(bas, ham.indexOf(';const $=', bas)))();

// ---- veri: Binance BTC/ETH vadeli (veri/havuz), 1s ve 15d; 4s ve 1G 1s'ten toplanır ----
function oku(f, n) {
  const b = readFileSync(join(KOK, 'veri', 'havuz', f)), N = Math.floor(b.length / 56), o = [];
  for (let k = Math.max(0, N - n); k < N; k++) { const q = k * 56, c = b.readDoubleLE(q + 32), usd = b.readDoubleLE(q + 40), al = b.readDoubleLE(q + 48); o.push({ t: b.readDoubleLE(q), o: b.readDoubleLE(q + 8), h: b.readDoubleLE(q + 16), l: b.readDoubleLE(q + 24), c, va: al / c, vt: (usd - al) / c }); }
  return o;
}
function topla(l, sn) { const o = []; let s = null; for (const x of l) { const t = Math.floor(x.t / sn) * sn; if (!s || s.t !== t) { s = { ...x, t }; o.push(s); } else { s.h = Math.max(s.h, x.h); s.l = Math.min(s.l, x.l); s.c = x.c; s.va += x.va; s.vt += x.vt; } } return o; }
const H1 = oku('BTCUSDT_1h.bin', 17000);
const DILIM = { '15d': oku('BTCUSDT_15m.bin', 1500), '1s': H1.slice(-1500), '4s': topla(H1, 14400).slice(-1500), '1G': topla(H1, 86400).slice(-700) };
const ANA = DILIM['1s'];
const medBoy = (l) => { const a = l.slice(-500).map((x) => (x.h - x.l) / x.c * 100).sort((p, q) => p - q); return a[a.length >> 1]; };

const sonlu = Number.isFinite;
const isaret = (d, bas) => { const v = []; for (let i = bas; i < d.length; i++) if (sonlu(d[i])) v.push(d[i]); return v; };
function parmakIzi(d) { const v = isaret(d, d.length - 800); return v.length < 50 ? null : v.map((x) => +x.toPrecision(6)).join(','); }
function mantikMi(d) { const v = isaret(d, 0); return v.length > 0 && v.every((x) => x === 0 || x === 1 || x === -1); }
function fiyatOlcegi(d, B) { const r = []; for (let i = B.length - 500; i < B.length; i++) if (sonlu(d[i]) && d[i] !== 0) r.push(Math.abs(d[i] / B[i].c)); r.sort((a, b) => a - b); const m = r[r.length >> 1]; return m > 0.5 && m < 2; }

// ---- sistemdeki göstergeler (çakışma denetimi): aynı tanımla formül çekirdeğinde ----
const YERLESIK = [];
const yer = (ad, kod) => { const R = FORMUL.derle(kod, { lehce: 'metastock' }).hesapla(ANA); YERLESIK.push({ ad, d: R.ciktilar[0].d }); };
for (const n of [2, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15, 20, 21, 25, 26, 30, 34, 40, 50, 55, 60, 89, 100, 144, 150, 200]) { yer('EMA ' + n, `Mov(C,${n},E)`); yer('SMA ' + n, `Mov(C,${n},S)`); }
for (const n of [2, 3, 5, 7, 9, 10, 14, 21, 28]) yer('RSI ' + n, `RSI(${n})`);
for (const n of [5, 10, 14, 20, 21]) yer('ATR ' + n, `ATR(${n})`);
yer('MACD', 'MACD()'); yer('MACD sinyal', 'MACDTrigger()'); yer('Bollinger üst', 'BBandTop(C,20,S,2)'); yer('Bollinger alt', 'BBandBot(C,20,S,2)');
yer('Kapanış', 'C'); yer('Açılış', 'O'); yer('Yüksek', 'H'); yer('Düşük', 'L');
function yerlesikEs(d) {
  const v = isaret(d, d.length - 300); if (v.length < 200) return null;
  for (const Y of YERLESIK) { let ok = true; for (let i = d.length - 300; i < d.length; i++) { const a = d[i], b = Y.d[i]; if (!sonlu(a) || !sonlu(b) || Math.abs(a - b) > 1e-4 * Math.max(1, Math.abs(b))) { ok = false; break; } } if (ok) return Y.ad; }
  return null;
}

// ---- adlandırma: kayıt adı yoksa koddaki ana işlevlerden (forum sohbeti açıklamaya gider) ----
const ISLEV_AD = { mov: 'MA', ema: 'EMA', sma: 'SMA', wilders: 'Wilder', rsi: 'RSI', macd: 'MACD', macdtrigger: 'MACD', stofk: 'Stokastik', stofd: 'Stokastik', stoch: 'Stokastik', stochrsi: 'StochRSI', cci: 'CCI', adx: 'ADX', pdi: 'DMI', mdi: 'DMI', atr: 'ATR', zig: 'ZigZag', peak: 'Tepe', trough: 'Dip', hhv: 'Kanal', llv: 'Kanal', highestsince: 'Kanal', lowestsince: 'Kanal', stdev: 'Sapma', bbandtop: 'Bollinger', bbandbot: 'Bollinger', linearreg: 'Regresyon', linregslope: 'Regresyon eğimi', tsf: 'Regresyon', most: 'MOST', qqef: 'QQE', qqes: 'QQE', roc: 'ROC', mo: 'Momentum', willr: 'Williams %R', mfi: 'MFI', obv: 'OBV', cmo: 'CMO', sar: 'SAR', hour: 'Saat', minute: 'Saat', dayofweek: 'Gün', dayofmonth: 'Gün', month: 'Ay', tenkansen: 'Ichimoku', kijunsen: 'Ichimoku', senkouspana: 'Ichimoku', senkouspanb: 'Ichimoku', correl: 'Korelasyon', dema: 'DEMA', tema: 'TEMA', ewo: 'Elliott', arsi: 'ARSI', proc: 'ROC', dis: 'Uzaklık', sum: 'Toplam', lastvalue: 'Son değer' };
function koddanAd(kod) {
  const l = [], per = {};
  (kod.match(/\b([a-z]\w*)\s*\(/gi) || []).forEach((x) => { const a = ISLEV_AD[x.replace(/\s*\($/, '').toLowerCase()]; if (a && !l.includes(a)) l.push(a); });
  const ek = (a, n) => { if (!n) return; (per[a] = per[a] || []); if (!per[a].includes(n) && per[a].length < 3) per[a].push(n); };
  const tara = (re, a, f) => { let m; re.lastIndex = 0; while ((m = re.exec(kod))) ek(a, f ? f(m) : m[1]); };
  tara(/\bmov\s*\(\s*(?:[^,()]|\([^()]*\))+,\s*(\d+)\s*,/gi, 'MA'); tara(/\b(?:ema|sma)\s*\(\s*(?:[^,()]|\([^()]*\))+,\s*(\d+)/gi, 'MA');
  tara(/\brsi\s*\(\s*(?:[a-z][^,()]*,\s*)?(\d+)\s*\)/gi, 'RSI'); tara(/\batr\s*\(\s*(\d+)/gi, 'ATR'); tara(/\bcci\s*\(\s*(\d+)/gi, 'CCI');
  tara(/\b(?:hhv|llv)\s*\(\s*(?:[^,()]|\([^()]*\))+,\s*(\d+)/gi, 'Kanal'); tara(/\bzig\s*\(\s*(?:[^,()]|\([^()]*\))+,\s*([\d.]+)/gi, 'ZigZag', (m) => m[1] + '%');
  tara(/\bmost\s*\(\s*(?:[^,()]|\([^()]*\))+,\s*(\d+)\s*,\s*([\d.]+)/gi, 'MOST', (m) => m[1] + ' %' + m[2]);
  if (l.includes('Saat')) { l.splice(l.indexOf('Saat'), 1); l.unshift('Saat'); const r = l.indexOf('ROC'); if (r >= 0 && /roc\s*\(\s*hour/i.test(kod)) l.splice(r, 1); }
  let ad = l.slice(0, 3).map((a) => a + (per[a] ? ' ' + per[a].join('/') : '')).join(' · ') || 'Fiyat formülü';
  if (/\bcross\s*\(/i.test(kod)) ad += ' kesişimi'; else if (/\bprev\b/i.test(kod)) ad += ' izi';
  return ad;
}
function adUret(e, P) {
  if (e.ad) return e.ad;
  if (P) return koddanAd(e.c);
  let t = String(e.t || '').replace(/\[[^\]]*\]/g, ' ').replace(/https?:\S+/g, ' ').replace(/[:;]\w+[:;]?/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(dostum|hocam|arkadaşlar|merhaba|selam|sayın \S+|üstadım)[,.!\s]*/i, '');
  const cumle = t.split(/(?<=[.!?…])\s/)[0] || t;
  let ad = cumle.length > 46 ? cumle.slice(0, 46).replace(/\s+\S*$/, '') + '…' : cumle;
  if (ad.length < 6) { const f = (e.c.match(/\b(RSI|MACD|MOST|OTT|Zig|ATR|Stoch|CCI|ADX|Mov|BBand\w*|LinearReg|ValueWhen|HHV|LLV|Cross)\b/gi) || []).map((x) => x.toUpperCase()); ad = [...new Set(f)].slice(0, 3).join(' + ') || 'Formül'; }
  return ad.charAt(0).toLocaleUpperCase('tr') + ad.slice(1);
}
const KARS = { '>': 1, '<': 1, '>=': 1, '<=': 1, '=': 1, '<>': 1, and: 1, or: 1, not: 1 };
const karsMi = (P, i) => { const d = P.ciktilar[i] && P.ciktilar[i].dugum; return !!d && d.t === 'islem' && !!KARS[d.o]; };
const yonAd = (ad) => /^(al|buy|long|alis|alış|giris|giriş|alsinyal|alsin)/i.test(ad || '') ? 1 : /^(sat|sell|short|satis|satış|cikis|çıkış|acigasat|açığasat|satsinyal)/i.test(ad || '') ? -1 : 0;

// ---- 1. derle ve çalıştır ----
const kayit = [], elenen = [];
for (const e of E) {
  const o = FORMUL.onar(e.c, { lehce: 'matriks' });
  if (!o.P) { elenen.push({ no: e.no, neden: /Security|sembol/.test(o.notlar.join(' ')) ? 'başka sembol (Security)' : /Fml|formüle/.test(o.notlar.join(' ')) ? 'başka formüle başvuru (Fml)' : /AmiBroker|ThinkScript|Matriks veri/.test(o.notlar.join(' ')) ? 'başka platform söz dizimi' : 'formül değil / derlenemedi', not: o.notlar.slice(-2).join(' | ') }); continue; }
  let R; const t0 = Date.now();
  try { R = o.P.hesapla(ANA); } catch (x) { elenen.push({ no: e.no, neden: 'çalışma hatası', not: x.message }); continue; }
  const ms = Date.now() - t0;
  const cik = R.ciktilar.map((c, i) => ({ i, ad: c.ad, d: c.d, sabit: c.sabit, seviye: c.seviye }));
  const canli = cik.filter((c) => c.sabit === null && new Set(isaret(c.d, c.d.length - 500).map((x) => +x.toPrecision(8))).size > 1);
  if (!canli.length) { elenen.push({ no: e.no, neden: 'çıktı boş ya da sabit (BTC 1s)' }); continue; }
  kayit.push({ e, o, R, cik, canli, ms });
}

// ---- 2. aynı olanları birleştir; sistemdekilerle çakışanları ayır ----
const gruplar = new Map(), sistemde = [];
for (const k of kayit) {
  const iz = k.canli.map((c) => parmakIzi(c.d)).filter(Boolean).sort().join('|');
  const ys = k.canli.map((c) => mantikMi(c.d) ? null : yerlesikEs(c.d));
  if (k.canli.every((c, i) => ys[i] || mantikMi(c.d)) && ys.some(Boolean)) { sistemde.push({ no: k.e.no, es: [...new Set(ys.filter(Boolean))].join(', ') }); continue; }
  if (!gruplar.has(iz)) gruplar.set(iz, []); gruplar.get(iz).push(k);
}
const puan = (k) => (k.o.P.girdiler.filter((g) => !g.opt).length * 3) + (k.e.ad ? 4 : 0) - k.o.notlar.length * 2 - (k.o.P.ileri ? 1 : 0) + (k.e.d > '2017' ? 1 : 0);

// AİLE: sayılar ve değişken adları dışında aynı koda sahip gruplar (aynı formül, yalnız ayar farkı) tek indikatörde birleşir
function yapiIzi(kod) {
  let tk; try { tk = FORMUL.sozcukle(kod); } catch (x) { return null; }
  const ad = new Map(); let n = 0;
  return tk.map((t) => t.tip === 'sayi' ? '#' : t.tip === 'ad' ? (/^[a-z]+$/i.test(t.v) && (t.k in KILIT) ? t.k : (ad.has(t.k) ? ad.get(t.k) : (ad.set(t.k, 'v' + (++n)), ad.get(t.k)))) : t.tip === 'metin' ? '"' : t.v || '').join(' ');
}
const KILIT = Object.fromEntries(FORMUL.islevler().concat(['c', 'o', 'h', 'l', 'v', 'close', 'open', 'high', 'low', 'volume', 'and', 'or', 'not', 'prev', 's', 'e', 'w', 't', 'tri', 'var', 'ww', 'zl', 'input']).map((k) => [k, 1]));
// dizinde aynı adı taşıyan kayıtlar da bir aile (SuperTrend, MOST, QQE…): sürümler indikatörün "Sürüm" seçeneğinde durur
const aileler = new Map();
for (const [iz, l] of gruplar) { l.sort((a, b) => puan(b) - puan(a)); const y = l[0].e.ad ? 'ad:' + l[0].e.ad.toLocaleLowerCase('tr') : yapiIzi(l[0].o.kod) || iz; if (!aileler.has(y)) aileler.set(y, []); aileler.get(y).push(l); }
gruplar.clear();
let ayarFarki = 0;
for (const [, gl] of aileler) { gl.sort((a, b) => puan(b[0]) - puan(a[0])); const bir = gl[0].slice(), t0 = surumOzet(gl[0][0]).tur; gl.slice(1).forEach((g) => { if (surumOzet(g[0]).tur !== t0) { gruplar.set(g[0].e.no, g); return; } g.forEach((x) => { x.ayarFarki = true; ayarFarki++; }); bir.push(...g); }); gruplar.set(gl[0][0].e.no, bir); }

// ---- 3. tür, sinyal, zaman dilimi sınaması ----
const girdiDeger = (P, olcek) => { const o = {}; P.girdiler.forEach((g) => { o[g.k] = g.yuzde ? g.v * olcek : g.v; }); return o; };
function saglik(P, kanallar) {
  const sonuc = {};
  for (const [ad, B] of Object.entries(DILIM)) {
    const ham = (olcek) => { let R; try { R = P.hesapla(B, girdiDeger(P, olcek)); } catch (x) { return { ok: false }; } const r = { ok: true, sinyal: 0 }; for (const c of kanallar) { const d = R.ciktilar[c.i].d, v = isaret(d, d.length - 400); if (c.tip === 'sinyal') r.sinyal += v.filter((x) => x !== 0).length; else if (v.length < 100 || new Set(v.map((x) => +x.toPrecision(8))).size < 3) r.ok = false; } return r; };
    const olcek = medBoy(B) / 1;
    sonuc[ad] = { duz: ham(1), olcekli: P.girdiler.some((g) => g.yuzde) ? ham(olcek) : null, olcek: +olcek.toFixed(3) };
  }
  return sonuc;
}
function surumOzet(x) {
  const P = x.o.P, kn = x.canli.map((c) => { const m = mantikMi(c.d); return { i: c.i, ad: c.ad || null, tip: m ? 'sinyal' : 'cizgi', fiyat: !m && fiyatOlcegi(c.d, ANA), yon: m ? yonAd(c.ad) : 0 }; });
  const ciz = kn.filter((c) => c.tip === 'cizgi'), tur = ciz.length && !ciz.every((c) => c.fiyat) ? 'osilator' : 'fiyat';
  const sk = kn.filter((c) => c.tip === 'sinyal'); sk.forEach((c, j) => { if (!c.yon && sk.length === 2) c.yon = j === 0 ? 1 : -1; });
  return { no: x.e.no, tarih: x.e.d, tur, kod: x.o.kod, girdiler: P.girdiler.map((g) => ({ k: g.k, ad: g.ad, v: g.v, min: g.min, max: g.max, yuzde: !!g.yuzde })), kanal: (tur === 'fiyat' ? kn.filter((c) => c.tip === 'sinyal' || c.fiyat) : kn.filter((c) => c.tip === 'sinyal' || !c.fiyat)).map((c) => ({ i: c.i, ad: c.ad, tip: c.tip, yon: c.yon })), ileri: !!P.ileri };
}
const KUT = [];
for (const [iz, l] of gruplar) {
  const k = l[0], P = k.o.P;
  const kanal = k.canli.map((c) => { const m = mantikMi(c.d); return { i: c.i, ad: c.ad || null, tip: m ? 'sinyal' : 'cizgi', fiyat: !m && fiyatOlcegi(c.d, ANA), yon: m ? yonAd(c.ad) : 0, eksi: m && !karsMi(P, c.i) && isaret(c.d, 0).some((x) => x < 0) && !isaret(c.d, 0).some((x) => x > 0) }; });
  const cizgi = kanal.filter((c) => c.tip === 'cizgi');
  const tur = cizgi.length && cizgi.every((c) => c.fiyat) ? 'fiyat' : cizgi.length ? 'osilator' : 'fiyat';
  // sinyal yönü: ad > ikili sıra (1. AL, 2. SAT) > işaret (yalnız eksi değer: SAT)
  const sk = kanal.filter((c) => c.tip === 'sinyal');
  sk.forEach((c, j) => { if (!c.yon) c.yon = sk.length === 2 && !sk.some((z) => z.yon) ? (j === 0 ? 1 : -1) : c.eksi ? -1 : 0; delete c.eksi; });
  const gorunen = tur === 'fiyat' ? kanal.filter((c) => c.tip === 'sinyal' || c.fiyat) : kanal.filter((c) => c.tip === 'sinyal' || !c.fiyat);
  const seviye = [...new Set(k.cik.filter((c) => c.sabit !== null).map((c) => c.sabit).concat(...k.cik.map((c) => c.seviye || [])))].filter(sonlu).sort((a, b) => a - b);
  const sg = saglik(P, gorunen);
  const uyum = Object.keys(sg).filter((d) => (sg[d].olcekli || sg[d].duz).ok);
  const saat = /\b(hour|minute|timenum)\s*\(/i.test(k.o.kod), gun = /\b(dayofweek|dayofmonth|month)\s*\(/i.test(k.o.kod);
  KUT.push({
    id: 'u' + k.e.no, no: k.e.no, ad: adUret(k.e, P), kat: k.e.k, tur, kod: k.o.kod, lehce: 'matriks',
    girdiler: P.girdiler.map((g) => ({ k: g.k, ad: g.ad, v: g.v, min: g.min, max: g.max, yuzde: !!g.yuzde, opt: !!g.opt })),
    kanal: gorunen.map((c) => ({ i: c.i, ad: c.ad, tip: c.tip, yon: c.yon })), seviye,
    ileri: !!P.ileri, saat, gun, uyum, olcekSinyal: Object.fromEntries(Object.entries(sg).map(([d, v]) => [d, [v.duz.sinyal || 0, v.olcekli ? v.olcekli.sinyal : null]])),
    esler: l.slice(1).filter((x) => !x.ayarFarki).map((x) => x.e.no), varyant: l.slice(1).filter((x) => x.ayarFarki).map((x) => x.e.no),
    surumler: l.filter((x, j) => j === 0 || x.ayarFarki).length > 1 ? l.filter((x, j) => j === 0 || x.ayarFarki).map((x) => surumOzet(x)) : undefined, notlar: k.o.notlar.length, ms: k.ms,
    kaynak: { s: k.e.s, d: k.e.d, n: k.e.n, l: k.e.l, aciklama: String(k.e.t || '').slice(0, 240) }
  });
}
KUT.sort((a, b) => a.kat.localeCompare(b.kat, 'tr') || a.no - b.no);
const SECIM = anlamli(KUT);
writeFileSync(join(BURASI, 'uufuk.json'), JSON.stringify(SECIM));

// ---- rapor ----
const kat = {}; KUT.forEach((x) => { kat[x.kat] = (kat[x.kat] || 0) + 1; });
const nedenSay = {}; elenen.forEach((x) => { nedenSay[x.neden] = (nedenSay[x.neden] || 0) + 1; });
// yüzde ölçeğinin etkisi: sinyal sıklığının dilimler arası değişim katsayısı (ölçeksiz vs ölçekli)
const cv = (a) => { const m = a.reduce((p, q) => p + q, 0) / a.length; return m > 0 ? Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length) / m : NaN; };
const ol = KUT.filter((x) => x.girdiler.some((g) => g.yuzde) && x.kanal.some((c) => c.tip === 'sinyal'));
const cvD = ol.map((x) => cv(Object.values(x.olcekSinyal).map((v) => v[0]))).filter(sonlu), cvO = ol.map((x) => cv(Object.values(x.olcekSinyal).map((v) => v[1]))).filter(sonlu);
const ort = (a) => a.length ? (a.reduce((p, q) => p + q, 0) / a.length).toFixed(2) : '—';
let md = `# uufuk formül dizini → Followoney kütüphanesi\n\nÜretildi: ${new Date().toISOString().slice(0, 10)} · \`node aggr/kutuphane/uufuk-derle.mjs\` · Çekirdek: \`aggr/engine/formul-cekirdek.js\`\n\n`;
md += `| | Kayıt |\n|---|---|\n| Dizindeki formül | ${E.length} |\n| Derlenip gerçek veride çalışan | ${kayit.length} |\n| Sistemde zaten olan (eklenmedi) | ${sistemde.length} |\n| Birebir aynı çıktı veren, birleştirilen | ${kayit.length - sistemde.length - KUT.length - ayarFarki} |\n| Aynı formül, yalnız sayı / ayar farkı (varyant olarak birleştirilen) | ${ayarFarki} |\n| **Kütüphaneye giren indikatör** | **${KUT.length}** (${KUT.filter((x) => x.tur === 'fiyat').length} grafik üstü, ${KUT.filter((x) => x.tur === 'osilator').length} osilatör) |\n| Sinyal (AL/SAT etiketi) üreten | ${KUT.filter((x) => x.kanal.some((c) => c.tip === 'sinyal')).length} |\n| Geleceğe bakan (son mumlar yeniden çizilir) | ${KUT.filter((x) => x.ileri).length} |\n| Elenen | ${elenen.length} |\n\n`;
md += `## Elenme nedenleri\n\n| Neden | Kayıt |\n|---|---|\n` + Object.entries(nedenSay).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`).join('\n') + '\n\n';
md += `## Kategoriler\n\n| Kategori | İndikatör |\n|---|---|\n` + Object.entries(kat).map(([k, v]) => `| ${k} | ${v} |`).join('\n') + '\n\n';
md += `## Zaman dilimi uyumu\n\nHer indikatör BTC 15d, 1s, 4s ve 1G mumlarında çalıştırıldı (sonlu, sabit değil). Yüzde girdili ${ol.length} sinyal formülünde eşik, grafiğin ortanca mum boyuna (yüzde) göre ölçeklenir: 15d ${DILIM['15d'] && medBoy(DILIM['15d']).toFixed(2)}%, 1s ${medBoy(DILIM['1s']).toFixed(2)}%, 4s ${medBoy(DILIM['4s']).toFixed(2)}%, 1G ${medBoy(DILIM['1G']).toFixed(2)}% (referans %1).\nSinyal sıklığının dilimler arası değişim katsayısı: ölçeksiz ${ort(cvD)}, ölçekli ${ort(cvO)} (küçük = dilimden bağımsız).\nSaat işlevli (Hour, Minute) ${KUT.filter((x) => x.saat).length} formül yalnız gün içi dilimlerde anlamlıdır.\n\n`;
md += `## Sistemdekiyle aynı çıkanlar\n\n` + sistemde.map((x) => `No ${x.no} → ${x.es}`).join(' · ') + '\n\n';
md += `## Birleştirilenler (asıl ← aynı çıktı · ayar farkı)\n\n` + KUT.filter((x) => x.esler.length || x.varyant.length).map((x) => `- No ${x.no} ${x.ad} ← ${x.esler.map((n) => 'No ' + n).join(', ')}${x.varyant.length ? ' · varyant: ' + x.varyant.map((n) => 'No ' + n).join(', ') : ''}`).join('\n') + '\n\n';
md += `## Elenenler\n\n` + elenen.map((x) => `- No ${x.no}: ${x.neden}`).join('\n') + '\n';
writeFileSync(join(BURASI, 'UUFUK_RAPORU.md'), md);
console.log(`kütüphane: ${KUT.length} indikatör · çalışan ${kayit.length} · sistemde ${sistemde.length} · elenen ${elenen.length} · ölçek CV ${ort(cvD)} → ${ort(cvO)}`);
