// STOP ANALİZİ — "yön doğru ama stop dar: önce stop olup sonra hedefe mi gidiyor?" (kullanıcının sorusu, 2026-11-22)
// İki kural: (1) MTF 1H+4H OB → 5m CHoCH → %61,8 → 2R;  (2) TP1/TP2 kuralı (CHoCH+BOS, OB+FVG, %61,8) — hedef = TP1.
// Her dolan işlem için dolumdan sonra W mum boyunca fiyat yolu izlenir:
//   • hedefe ulaştı mı (stop yok sayılarak), • önce stop mu oldu, • stop olup SONRA hedefe gitti mi,
//   • hedefe ulaşanların yolda en fazla ne kadar ters gittiği (MAE, ilk risk R0 cinsinden).
// Geniş stop türevleri (giriş ve hedef FİYATI aynı; risk sabit tutulur → sonuç YENİ risk birimiyle):
//   k × R0 (k = 1, 1,5, 2, 3) ve "POI altı" (HTF bölgesinin uzak kenarı − 0,1 R0; yalnız daha genişse).
//   Maliyet: limit giriş 2 bp, hedef 2 bp, stop/zaman 5+1 bp. Aynı mumda stop + hedef → stop. Boşlukla geçilen stop açılıştan.
// ÖN SEÇİM KURALI (sonuçlardan önce): en iyi türev GELİŞTİRME sembollerinde (BTC, ETH, SOL) seçilir; kilitli 6 sembolde raporlanır.
// Kullanım: node --max-old-space-size=4096 replay/stop_analizi.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { mtfKurulum } = motoruYukle();
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const GEL = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
const KURALLAR = [
  { ad: 'MTF %61,8 → 2R', W: 96, v: { choch: 'son', poiTur: 'OB', giris: '0.618', hedef: '2R' }, H: (x) => x.hedef },
  { ad: 'TP1/TP2 kuralı (hedef = TP1)', W: 288, v: { choch: 'son', poiTur: 'OB+FVG', tetik: 'CHoCH+BOS', giris: '0.618', hedef: 'tp12', tp2Tf: '15m', tutma: 288 }, H: (x) => x.tp1 }
];
const TUREV = ['1', '1.5', '2', '3', 'poi'];
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const yuzde = (a, b) => (b ? (100 * a / b).toFixed(0) + '%' : '-');
const yuzdelik = (a, q) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

function benzet(b5, i0, yon, giris, stopP, H, W) {
  const risk = Math.abs(giris - stopP); let cikis = null, bp = 6;
  for (let j = i0; j < b5.length; j++) {
    const b = b5[j];
    if (yon > 0 ? b.l <= stopP : b.h >= stopP) { cikis = j > i0 ? (yon > 0 ? Math.min(stopP, b.o) : Math.max(stopP, b.o)) : stopP; bp = 6; break; }
    if (j > i0 && (yon > 0 ? b.h >= H : b.l <= H)) { cikis = H; bp = 2; break; }
    if (j - i0 >= W) { cikis = b.c; bp = 6; break; }
  }
  if (cikis === null) return null;
  return { R: ((cikis - giris) * yon - ((2 + bp) / 1e4) * giris) / risk, riskBp: (risk / giris) * 1e4 };
}

const kayit = {};
for (const S of [...GEL, ...KILIT]) {
  const D = veri3({ bas: Y[0], son: Y[1], dir: S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S) });
  const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
  const b5 = T.b5, t0 = b5[0].t, idx = (t) => Math.round((t - t0) / 300);
  const P1 = { bars: T.b60, sec: 3600, ad: '1H' }, P4 = { bars: T.b240, sec: 14400, ad: '4H' };
  for (const K of KURALLAR) {
    const tr = mtfKurulum({ b5, b15: T.b15, b30: T.b30, poi: [P1, P4] }, K.v).islemler;
    const out = (kayit[K.ad] = kayit[K.ad] || {})[S] = [];
    for (const x of tr) {
      const H = K.H(x); if (!isFinite(H)) continue;
      const i0 = idx(x.t), yon = x.yon, giris = x.giris, R0 = Math.abs(giris - x.stop);
      let mae = 0, hitJ = -1, stopJ = -1;
      for (let j = i0; j < Math.min(b5.length, i0 + K.W + 1); j++) {
        const b = b5[j];
        mae = Math.max(mae, (yon > 0 ? giris - b.l : b.h - giris) / R0);
        if (stopJ < 0 && (yon > 0 ? b.l <= x.stop : b.h >= x.stop)) stopJ = j;
        if (j > i0 && (yon > 0 ? b.h >= H : b.l <= H)) { hitJ = j; break; }
      }
      const r = { yon, mae, hedefeUlasti: hitJ >= 0, onceStop: stopJ >= 0 && (hitJ < 0 || stopJ <= hitJ), turev: {} };
      for (const k of TUREV) {
        let sp;
        if (k === 'poi') { const uzak = x.poi ? (yon > 0 ? x.poi.alt : x.poi.ust) - yon * 0.1 * R0 : x.stop; sp = (uzak - x.stop) * yon < 0 ? uzak : x.stop; }
        else sp = giris - yon * Number(k) * R0;
        r.turev[k] = benzet(b5, i0, yon, giris, sp, H, K.W);
      }
      out.push(r);
    }
  }
  console.log(S, 'bitti');
}

const rapor = {};
for (const K of KURALLAR) {
  console.log(`\n=== ${K.ad} (izleme ${K.W} mum) ===`);
  rapor[K.ad] = {};
  for (const [grup, liste] of [['GELİŞTİRME (BTC+ETH+SOL)', GEL], ['KİLİTLİ 6', KILIT]]) {
    const a = liste.flatMap((S) => kayit[K.ad][S]);
    const ul = a.filter((r) => r.hedefeUlasti), st = a.filter((r) => r.onceStop), stHedef = st.filter((r) => r.hedefeUlasti);
    const maeK = ul.map((r) => r.mae);
    console.log(`${grup}: ${a.length} işlem`);
    console.log(`  stop yok sayılınca hedefe ulaşan: ${yuzde(ul.length, a.length)} | önce stop olan: ${yuzde(st.length, a.length)} | stop olup SONRA hedefe giden: ${stHedef.length} (stop olanların ${yuzde(stHedef.length, st.length)})`);
    console.log(`  hedefe ulaşanların yolda en fazla ters gidişi (R0): ortanca ${yuzdelik(maeK, 0.5).toFixed(2)} · %75 ${yuzdelik(maeK, 0.75).toFixed(2)} · %90 ${yuzdelik(maeK, 0.9).toFixed(2)} | 1R'den fazla ters gidip hedefe ulaşan: ${yuzde(ul.filter((r) => r.mae >= 1).length, ul.length)}`);
    rapor[K.ad][grup] = {};
    for (const k of TUREV) {
      const rr = a.map((r) => r.turev[k]).filter(Boolean), s = istat(rr);
      const rb = rr.reduce((q, x) => q + x.riskBp, 0) / Math.max(1, rr.length);
      rapor[K.ad][grup][k] = { n: s.n, ort: s.ort, t: s.t, isabet: s.isabet, riskBp: rb };
      console.log(`  stop ${k === 'poi' ? 'POI altı' : '×' + k}`.padEnd(16) + ` n ${String(s.n).padStart(4)} isabet ${(100 * s.isabet).toFixed(0).padStart(2)}% ortR (yeni risk) ${f(s.ort)} t ${f(s.t, 2)} ortalama stop ${rb.toFixed(0)} bp`);
    }
  }
  const sec = TUREV.reduce((en, k) => (rapor[K.ad]['GELİŞTİRME (BTC+ETH+SOL)'][k].ort > rapor[K.ad]['GELİŞTİRME (BTC+ETH+SOL)'][en].ort ? k : en), '1');
  const kl = rapor[K.ad]['KİLİTLİ 6'][sec];
  console.log(`  ÖN SEÇİM: geliştirmede en iyi stop = ${sec === 'poi' ? 'POI altı' : '×' + sec} → KİLİTLİ 6: ortR ${f(kl.ort)} (n ${kl.n}, t ${f(kl.t, 2)})`);
}
writeFileSync(join(KOK, 'data', 'results', 'stop-analizi-latest.json'), JSON.stringify(rapor, null, 1));
