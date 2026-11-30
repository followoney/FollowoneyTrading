// aggr şablonundaki LONG/SHORT işaret kuralını GERÇEK geçmiş veride (Binance BTCUSDT 1m) sınar.
// Kural aggr betiğiyle birebir aynı formüllerdir (nedensel; işaret, kapanmış iki bara bakar).
// Not: aggr 4 USDT perpetual'ın (Binance+Bybit+OKX+Bitfinex) toplamını kullanır; burada yalnız Binance var.
//
// Kullanım: node replay/sinyal_testi.mjs [--esik 1] [--tau 300] [--ka 0.05] [--maliyet 10]
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? Number(process.argv[i + 1]) : d; };

export function lpeSeri(bars, { ka = 0.05, tau = 300 } = {}) {
  let ort = 0, ol = 0, lpe = 0, dOnce = 0;
  const out = [];
  for (const b of bars) {
    const d = b.ub - b.us;
    // aggr betiği: ort = ort[1] + ka*(dfark[1] - ort[1]); ol = ol[1] + ka*(|dfark[1]-ort[1]| - ol[1])
    const ortYeni = ort + ka * (dOnce - ort);
    const olYeni = ol + ka * (Math.abs(dOnce - ort) - ol);
    ort = ortYeni; ol = olYeni;
    const zz = ol > 0 ? Math.max(-3, Math.min(3, (d - ort) / (1.2533 * ol))) : 0;
    const alfa = 1 - Math.exp(-60 / tau);
    lpe = lpe + alfa * (zz - lpe);
    dOnce = d;
    out.push(lpe);
  }
  return out;
}

export function isaretler(bars, lpe, esik) {
  const s = new Array(bars.length).fill(0);
  for (let t = 2; t < bars.length; t++) {
    const l1 = lpe[t - 1], l2 = lpe[t - 2];
    if (l2 <= esik && l1 > esik) s[t] = 1;        // t barında LONG girişi (t-1 kapanışında oluştu)
    else if (l2 >= -esik && l1 < -esik) s[t] = -1;  // t barında SHORT girişi
  }
  return s;
}

function main() {
  const esik = arg('--esik', 1), tau = arg('--tau', 300), ka = arg('--ka', 0.05), maliyet = arg('--maliyet', 10);
  const dir = join(KOK, 'data', 'history', 'bars');
  const bars = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort()
    .flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
  const lpe = lpeSeri(bars, { ka, tau });
  const s = isaretler(bars, lpe, esik);
  const ufuk = [1, 5, 15, 30];
  const sonuc = { LONG: {}, SHORT: {} };
  for (const yon of ['LONG', 'SHORT']) {
    const k = yon === 'LONG' ? 1 : -1;
    for (const h of ufuk) {
      const r = [];
      for (let t = 0; t + h - 1 < bars.length; t++) {
        if (s[t] !== k) continue;
        const son = bars[t + h - 1];
        if (son.t - bars[t].t !== (h - 1) * 60000) continue; // aradaki eksik dakikaları atla
        r.push(k * 1e4 * Math.log(son.c / bars[t].o));
      }
      const ort = r.reduce((a, x) => a + x, 0) / (r.length || 1);
      const sd = Math.sqrt(r.reduce((a, x) => a + (x - ort) ** 2, 0) / Math.max(1, r.length - 1));
      sonuc[yon][h] = { n: r.length, isabet: r.filter((x) => x > 0).length / (r.length || 1), brutOrt: ort, netOrt: ort - maliyet, t: ort / (sd / Math.sqrt(r.length || 1)) };
    }
  }
  const gunler = new Set(bars.map((b) => new Date(b.t).toISOString().slice(0, 10))).size;
  console.log(`Gerçek veri: Binance BTCUSDT 1m, ${gunler} gün, ${bars.length} bar | kural: LPE eşiği ±${esik}, tau ${tau} sn, ka ${ka} | tur maliyeti ${maliyet} bp`);
  for (const yon of ['LONG', 'SHORT']) {
    for (const h of ufuk) {
      const x = sonuc[yon][h];
      console.log(`${yon.padEnd(5)} ${String(h).padStart(2)} dk: ${String(x.n).padStart(5)} işaret (günde ${(x.n / gunler).toFixed(1)}) · isabet %${(100 * x.isabet).toFixed(1)} · brüt ${x.brutOrt.toFixed(2)} bp (t=${x.t.toFixed(2)}) · maliyet sonrası ${x.netOrt.toFixed(2)} bp`);
    }
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
