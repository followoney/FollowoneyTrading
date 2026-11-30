// SMC stratejilerini (OTE) GERÇEK geçmiş veride sınar. Parametreler önceden sabittir (bu veride ARANMADI).
// Veri: Binance BTCUSDT USDⓈ-M 1m (data/history/bars), istenen zaman dilimlerine yeniden örneklenir.
// SMC çekirdeği: aggr-native/engine/lie-engine.js (grafikteki ile AYNI kod).
//
// OTE (Optimal Trade Entry, ICT):
//   Tetik: seçilen yapıda (iç / salınım) kırılım (BOS veya CHoCH).
//   Bacak: boğa için kırılımdan önceki dip (yapının dip pivotu) -> kırılımdan sonraki en yüksek tepe.
//   Giriş: bacağın %70,5 geri çekilmesine LİMİT emir (OTE bölgesi %62–%79).
//   Zarar durdur: bacak dibinin %5 bacak altında.  Hedef: bacak tepesi (%0) veya -%27 uzantı.
//   İptal: giriş gelmeden dip kırılırsa ya da 40 mum içinde dolmazsa. En fazla 120 mum tutulur.
//   Belirsiz mum (aynı mumda hem durdur hem hedef): durdur sayılır (temkinli).
// Maliyet (OKX VIP0): limit giriş/hedef 2 bp (maker), durdur/zaman aşımı 5 bp (taker) + 1 bp kayma.
//
// Kullanım: node replay/smc_strateji_testi.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SMC, OTE } = await import('./eski/smc.mjs');

export function bir1m() {
  // 1) aylık arşiv mumları (12 ay), 2) arşivin bittiği yerden sonrası için günlük işlem çubukları
  const kd = join(KOK, 'data', 'history', 'klines-1m');
  let out = [];
  try {
    for (const f of readdirSync(kd).filter((x) => x.endsWith('.jsonl')).sort()) {
      for (const l of readFileSync(join(kd, f), 'utf8').split('\n')) if (l) out.push(JSON.parse(l));
    }
  } catch { /* arşiv yok */ }
  const son = out.length ? out[out.length - 1].t : 0;
  const dir = join(KOK, 'data', 'history', 'bars');
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const l of readFileSync(join(dir, f), 'utf8').split('\n')) {
      if (!l) continue;
      const b = JSON.parse(l);
      if (b.t / 1000 > son) out.push({ t: b.t / 1000, o: b.o, h: b.h, l: b.l, c: b.c });
    }
  }
  return out;
}

export function ornekle(b1, dk) {
  const tf = dk * 60, out = [];
  let cur = null, n = 0;
  for (const b of b1) {
    const t = b.t - (b.t % tf);
    if (!cur || cur.t !== t) {
      if (cur && n === dk) out.push(cur);
      cur = { t, o: b.o, h: b.h, l: b.l, c: b.c, tf };
      n = 0;
    }
    cur.h = Math.max(cur.h, b.h); cur.l = Math.min(cur.l, b.l); cur.c = b.c; n++;
  }
  if (cur && n === dk) out.push(cur);
  return out;
}

/** Üst zaman dilimi salınım trendi: t anında BİTMİŞ son HTF mumunun trendi */
function htfTrend(bars, dk) {
  const s = new SMC(), o = s.opts({});
  const m = new Map();
  for (const b of bars) { s.step(b, o); m.set(b.t + dk * 60, s.swingTrend); }
  return m;
}

const MALIYET = { maker: 2, taker: 5, kayma: 1 };

export function oteEski(bars, o) { return ote(bars, o); }
function ote(bars, { yapi, hedef, htf, supurme = false }) {
  const s = new SMC();
  const o = s.opts({ smcSwingUzunluk: 50 });
  const islemler = [];
  let kurulum = null, poz = null, olaySay = 0;
  const htfAt = (t) => {
    if (!htf) return 0;
    let best = 0;
    for (const [tc, tr] of htf.map) { if (tc <= t) best = tr; else break; }
    return best;
  };
  // htf map'i sıralı dizi olarak hızlı arama
  let htfArr = null, hi = 0;
  if (htf) htfArr = [...htf.map.entries()];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    // 1) açık pozisyon yönetimi
    if (poz) {
      const uzun = poz.yon > 0;
      const durdu = uzun ? b.l <= poz.stop : b.h >= poz.stop;
      const hedefte = uzun ? b.h >= poz.hedef : b.l <= poz.hedef;
      let cikis = null, tur = null;
      if (durdu) { cikis = poz.stop; tur = 'durdur'; }
      else if (hedefte && i > poz.giris_i) { cikis = poz.hedef; tur = 'hedef'; }
      else if (i - poz.giris_i >= 120) { cikis = b.c; tur = 'zaman'; }
      if (cikis !== null) {
        const risk = Math.abs(poz.giris - poz.stop);
        const brut = (uzun ? cikis - poz.giris : poz.giris - cikis);
        const maliyetBp = MALIYET.maker + (tur === 'hedef' ? MALIYET.maker : MALIYET.taker + MALIYET.kayma);
        const maliyet = (maliyetBp / 1e4) * poz.giris;
        islemler.push({ t: poz.giris_t, yon: poz.yon, R: brut / risk, Rnet: (brut - maliyet) / risk, riskBp: (risk / poz.giris) * 1e4, tur, gun: new Date(poz.giris_t * 1000).toISOString().slice(0, 10) });
        poz = null;
      }
    }
    // 2) bekleyen kurulum: dolum / uzama / iptal
    if (!poz && kurulum) {
      const k = kurulum;
      const uzun = k.yon > 0;
      const bacak = Math.abs(k.uc - k.koken);
      const giris = uzun ? k.uc - 0.705 * bacak : k.uc + 0.705 * bacak;
      const stop = uzun ? k.koken - 0.05 * bacak : k.koken + 0.05 * bacak;
      const hdf = hedef === 'tepe' ? k.uc : uzun ? k.uc + 0.27 * bacak : k.uc - 0.27 * bacak;
      const kirildi = uzun ? b.l <= k.koken : b.h >= k.koken;
      const yeniUc = uzun ? b.h > k.uc : b.l < k.uc;
      const doldu = uzun ? b.l <= giris : b.h >= giris;
      if (i > k.bitis) kurulum = null;
      else if (yeniUc && doldu) { kurulum.uc = uzun ? b.h : b.l; } // sıra belirsiz: dolum sayılmaz, bacak uzar
      else if (doldu && !kirildi) {
        poz = { yon: k.yon, giris, stop, hedef: hdf, giris_i: i, giris_t: b.t };
        kurulum = null;
        // aynı mumda durdur: temkinli olarak hemen kontrol
        if (uzun ? b.l <= stop : b.h >= stop) {
          const risk = Math.abs(giris - stop);
          const maliyet = ((MALIYET.maker + MALIYET.taker + MALIYET.kayma) / 1e4) * giris;
          islemler.push({ t: b.t, yon: k.yon, R: -1, Rnet: (-risk - maliyet) / risk, riskBp: (risk / giris) * 1e4, tur: 'durdur', gun: new Date(b.t * 1000).toISOString().slice(0, 10) });
          poz = null;
        }
      } else if (kirildi) kurulum = null;
      else if (yeniUc) kurulum.uc = uzun ? b.h : b.l;
    }
    // 3) SMC adımı ve yeni kırılım olayları
    s.step(b, o);
    while (olaySay < s.events.length) {
      const e = s.events[olaySay++];
      if (e.internal !== (yapi === 'ic')) continue;
      if (poz) continue;
      if (htf) {
        while (hi + 1 < htfArr.length && htfArr[hi + 1][0] <= b.t) hi++;
        const tr = htfArr[hi] && htfArr[hi][0] <= b.t ? htfArr[hi][1] : 0;
        if (tr !== (e.bull ? 1 : -1)) continue; // üst zaman dilimi trendine ters
      }
      const p = e.bull ? (yapi === 'ic' ? s.internalLow : s.swingLow) : (yapi === 'ic' ? s.internalHigh : s.swingHigh);
      if (p.cur === null) continue;
      // likidite süpürmesi: bacağın kökü bir önceki pivotun ötesine geçmiş olmalı (eski dip/tepe likiditesi alındı)
      if (supurme && (p.last === null || (e.bull ? !(p.cur < p.last) : !(p.cur > p.last)))) continue;
      const uc = e.bull ? b.h : b.l;
      if (e.bull ? p.cur >= uc : p.cur <= uc) continue;
      kurulum = { yon: e.bull ? 1 : -1, koken: p.cur, uc, bitis: i + 40, tag: e.tag };
    }
    if (s.events.length > 40) { s.events.splice(0, s.events.length - 10); olaySay = Math.min(olaySay, s.events.length); }
  }
  void htfAt;
  return islemler;
}

function ozet(tr, gunSay) {
  const n = tr.length;
  if (!n) return { n: 0 };
  const kaz = tr.filter((x) => x.Rnet > 0);
  const top = (a) => a.reduce((s, x) => s + x, 0);
  const Rn = tr.map((x) => x.Rnet);
  let eq = 0, tepe = 0, dd = 0;
  for (const r of Rn) { eq += r; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  const ort = top(Rn) / n;
  const sd = Math.sqrt(top(Rn.map((r) => (r - ort) ** 2)) / Math.max(1, n - 1));
  const pozitif = top(kaz.map((x) => x.Rnet)), negatif = -top(tr.filter((x) => x.Rnet <= 0).map((x) => x.Rnet));
  return {
    n, gunde: n / gunSay, isabet: kaz.length / n, ortR_brut: top(tr.map((x) => x.R)) / n, ortR_net: ort,
    t: ort / (sd / Math.sqrt(n)), kar_faktoru: negatif > 0 ? pozitif / negatif : null, toplamR_net: top(Rn), maksDD_R: dd,
    ortRiskBp: top(tr.map((x) => x.riskBp)) / n, ortNet_bp: top(tr.map((x) => x.Rnet * x.riskBp)) / n
  };
}

function main() {
  const b1 = bir1m();
  const gunler = [...new Set(b1.map((b) => new Date(b.t * 1000).toISOString().slice(0, 10)))];
  const bolGun = Math.round(gunler.length * 0.62); // ilk ~8 ay / son ~4,5 ay
  const bolme = Date.parse(gunler[bolGun] + 'T00:00:00Z') / 1000;
  const tfler = [[5, 60], [15, 240], [60, 240], [240, 1440]];
  const sonuc = [];
  const f = (x, d = 2) => (x === null || x === undefined || !isFinite(x) ? '  -  ' : x.toFixed(d));
  console.log(`Gerçek veri: Binance BTCUSDT 1m, ${gunler.length} gün (${gunler[0]} .. ${gunler.at(-1)}), bölme ${gunler[bolGun]} | maliyet maker ${MALIYET.maker} / taker ${MALIYET.taker}+${MALIYET.kayma} bp`);
  console.log('TF   yapı     hedef  filtre      |  işlem  günde  isabet  ortR(net)    t     KF   topR  maksDD | 1.dönem ortR (n) | 2.dönem ortR (n)');
  for (const [dk, hdk] of tfler) {
    const bars = ornekle(b1, dk);
    const htf = { map: htfTrend(ornekle(b1, hdk), hdk) };
    for (const yapi of ['ic', 'salinim']) for (const hedef of ['tepe', 'uzanti']) for (const filtre of ['yok', 'HTF', 'süpürme', 'HTF+süpürme']) {
      const tr = ote(bars, { yapi, hedef, htf: filtre.includes('HTF') ? htf : null, supurme: filtre.includes('süpürme') });
      const a = ozet(tr, gunler.length);
      const i1 = ozet(tr.filter((x) => x.t < bolme), bolGun), i2 = ozet(tr.filter((x) => x.t >= bolme), gunler.length - bolGun);
      sonuc.push({ tf: dk, yapi, hedef, filtre, htf: `${hdk}dk`, ...a, donem1: i1, donem2: i2 });
      console.log(`${String(dk).padStart(3)}m ${yapi.padEnd(8)} ${hedef.padEnd(6)} ${filtre.padEnd(11)} | ${String(a.n).padStart(5)} ${f(a.gunde, 1).padStart(6)} ${a.n ? (100 * a.isabet).toFixed(1).padStart(5) + '%' : '   - '} ${f(a.ortR_net, 3).padStart(9)} ${f(a.t).padStart(6)} ${f(a.kar_faktoru).padStart(5)} ${f(a.toplamR_net, 1).padStart(6)} ${f(a.maksDD_R, 1).padStart(6)} | ${f(i1.ortR_net, 3).padStart(7)} (${String(i1.n ?? 0).padStart(4)}) | ${f(i2.ortR_net, 3).padStart(7)} (${String(i2.n ?? 0).padStart(4)})`);
    }
  }
  console.log(`\nNot: ${sonuc.length} varyant sınandı. Çoklu test nedeniyle tek bir |t| ≈ 2 şans eseri çıkabilir; güvenilir eşik yaklaşık |t| > 3,2 (Bonferroni, %5).`);
  mkdirSync(join(KOK, 'data', 'results'), { recursive: true });
  writeFileSync(join(KOK, 'data', 'results', 'smc-strateji-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), kaynak: 'Binance BTCUSDT 1m (gerçek, resmî arşiv)', gunler: [gunler[0], gunler.at(-1)], bolme: gunler[bolGun], maliyet: MALIYET, sonuc }, null, 2));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
