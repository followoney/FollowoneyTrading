// LIGHTER HESAP KAYDI ANALİZİ — plan service/lighter_kayit.mjs başlığında, veri toplanmadan önce yazıldı (A–D, karar ölçütü).
// Birimler: bp = %0,01. Ücret alanları 1e-6 biriminde (10000 = %1, tasfiye ücreti ile doğrulandı) → bp = değer / 100.
// Kullanım: node --max-old-space-size=6144 replay/lighter_analiz.mjs
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(KOK, 'data', 'history', 'lighter_kayit');
const gunler = readdirSync(DIR).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
const oku = (ad) => { const o = []; for (const g of gunler) { const f = join(DIR, g, ad); if (!existsSync(f)) continue; for (const l of readFileSync(f, 'utf8').split('\n')) { if (!l) continue; try { o.push(JSON.parse(l)); } catch { /* yarım satır */ } } } return o; };

const F = oku('fiyat.jsonl').filter((r) => r.lb > 0 && r.la > r.lb && r.bb > 0 && r.ba >= r.bb && r.lEski < 5000).sort((a, b) => a.t - b.t);
if (F.length < 100) { console.log('yetersiz veri', F.length); process.exit(0); }
const T = Float64Array.from(F.map((r) => r.t)), LM = Float64Array.from(F.map((r) => (r.lb + r.la) / 2)), BM = Float64Array.from(F.map((r) => (r.bb + r.ba) / 2));
const LB = Float64Array.from(F.map((r) => r.lb)), LA = Float64Array.from(F.map((r) => r.la));
const t0 = T[0], t1 = T[T.length - 1], saat = (t1 - t0) / 3.6e6;
const idx = (t) => { let lo = 0, hi = T.length - 1; if (t < T[0]) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= t) lo = m; else hi = m - 1; } return lo; }; // t'de bilinen son kayıt
// işlemler fiyatla aynı saate (bize ulaştığı an, "al") hizalanır; eski kayıtlarda yoksa Lighter zamanı kullanılır
const I = oku('islem.jsonl').map((r) => ({ ...r, ts: r.al ?? r.ts })).filter((r) => r.ts >= t0 && r.ts <= t1 - 61000 && r.tur === 'trade');
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const f2 = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
console.log(`Kayıt: ${new Date(t0).toISOString()} → ${new Date(t1).toISOString()} (${saat.toFixed(1)} saat), ${F.length} fiyat kaydı, ${I.length} işlem`);

// ---------- B / C: maker dolumu başına yakalanan fark ve sonrasında kayma ----------
const TAU = [1000, 5000, 30000, 60000];
const hesap = new Map(); const grup = { hizli: [], yavas: [] };
for (const r of I) {
  const i = idx(r.ts); if (i < 0) continue; const m = LM[i];
  const yon = r.makerSatici ? -1 : 1, maker = r.makerSatici ? r.satici : r.alici, taker = r.makerSatici ? r.alici : r.satici;
  const yakala = (yon * (m - r.p) / m) * 1e4;
  const kay = TAU.map((d) => { const j = idx(r.ts + d); return (yon * (LM[j] - m) / m) * 1e4; });
  const kayB = TAU.map((d) => { const j = idx(r.ts + d); return (yon * (BM[j] - BM[i]) / BM[i]) * 1e4; });
  const ucret = r.mUcret ? r.mUcret / 100 : 0, hizli = ucret > 0;
  const net = yakala + kay[3] - ucret;
  const h = hesap.get(maker) || { mUsd: 0, mN: 0, tUsd: 0, tN: 0, net$: 0, yak: [], k1: [], k60: [], net: [], hizli: 0 };
  h.mUsd += r.usd; h.mN++; h.net$ += (r.usd * net) / 1e4; h.yak.push(yakala); h.k1.push(kay[0]); h.k60.push(kay[3]); h.net.push(net); if (hizli) h.hizli++; hesap.set(maker, h);
  const k = hesap.get(taker) || { mUsd: 0, mN: 0, tUsd: 0, tN: 0, net$: 0, yak: [], k1: [], k60: [], net: [], hizli: 0 }; k.tUsd += r.usd; k.tN++; hesap.set(taker, k);
  (hizli ? grup.hizli : grup.yavas).push({ yakala, kay, kayB, net, usd: r.usd });
}
console.log('\n=== B/C) Maker dolumu: yakalanan yarım fark ve sonrasında fiyatın maker aleyhine gitmesi (bp; + maker lehine) ===');
for (const [ad, L] of [['Hızlı (ücret ödeyen) maker', grup.hizli], ['Yavaş (ücretsiz, standart) maker', grup.yavas]]) {
  if (!L.length) { console.log(ad, ': dolum yok'); continue; }
  const net = L.map((x) => x.net), usdTop = L.reduce((s, x) => s + x.usd, 0), net$ = L.reduce((s, x) => s + (x.usd * x.net) / 1e4, 0);
  console.log(`${ad}: ${L.length} dolum, ${(usdTop / 1e6).toFixed(1)} M$ · yakalanan ${f2(ort(L.map((x) => x.yakala)))} · kayma 1s ${TAU.map((_, k) => f2(ort(L.map((x) => x.kay[k])))).join(' / ')} (1/5/30/60 sn) · Binance'e göre 60 sn ${f2(ort(L.map((x) => x.kayB[3])))} · NET (60 sn, ücret sonrası) ${f2(ort(net))} bp (t ${f2(tst(net), 1)}) ≈ ${net$.toFixed(0)} $ (${(net$ / saat * 24).toFixed(0)} $/gün)`);
}

// ---------- A: en çok bekleyen emirle işlem yapan hesaplar + bakiye değişimi ----------
const H = oku('hesap.jsonl'); const ilkSon = new Map();
for (const r of H) { const oz = r.teminat + (r.poz || []).reduce((s, p) => s + (p.kz || 0), 0); const x = ilkSon.get(r.id) || { ilk: null, son: null }; if (!x.ilk) x.ilk = { t: r.t, oz }; x.son = { t: r.t, oz }; ilkSon.set(r.id, x); }
console.log('\n=== A) En büyük 15 maker hesap (hacme göre) ===');
console.log('hesap            | maker hacim M$ | dolum | maker payı | hızlı payı | yakalanan | kayma 1s / 60s | net bp (t)     | dolum hesabı $ | özsermaye değişimi $ (süre)');
const L = [...hesap.entries()].filter(([, h]) => h.mN > 20).sort((a, b) => b[1].mUsd - a[1].mUsd).slice(0, 15);
for (const [id, h] of L) {
  const e = ilkSon.get(id), oz = e && e.ilk && e.son && e.son.t > e.ilk.t ? `${f2(e.son.oz - e.ilk.oz, 0)} (${((e.son.t - e.ilk.t) / 3.6e6).toFixed(1)} sa)` : '-';
  console.log(`${String(id).padEnd(16)} | ${(h.mUsd / 1e6).toFixed(2).padStart(13)}  | ${String(h.mN).padStart(5)} | ${(100 * h.mUsd / (h.mUsd + h.tUsd)).toFixed(0).padStart(4)}%      | ${(100 * h.hizli / h.mN).toFixed(0).padStart(4)}%      | ${f2(ort(h.yak)).padStart(6)}    | ${f2(ort(h.k1))} / ${f2(ort(h.k60))}  | ${f2(ort(h.net))} (${f2(tst(h.net), 1)})  | ${h.net$.toFixed(0).padStart(8)}      | ${oz}`);
}

// ---------- D: Binance öncülüğü ve 300 ms gecikmeli sıfır ücretli alıcı ----------
console.log('\n=== D) Binance önden gidiyor mu? (250 ms ızgara) ===');
const adim = 250, ileri = [2, 4, 8, 20]; // 0,5 / 1 / 2 / 5 sn
for (const geri of [2, 4]) { // son 0,5 / 1 sn Binance hareketi
  const sat = [];
  for (const h of ileri) {
    const X = [], Y = [];
    for (let i = geri; i + h < T.length; i += h) { if (T[i] - T[i - geri] > geri * adim * 1.5 || T[i + h] - T[i] > h * adim * 1.5) continue; X.push((BM[i] / BM[i - geri] - 1) * 1e4); Y.push((LM[i + h] / LM[i] - 1) * 1e4); }
    const mx = ort(X), my = ort(Y); let sxy = 0, sxx = 0, syy = 0; for (let k = 0; k < X.length; k++) { sxy += (X[k] - mx) * (Y[k] - my); sxx += (X[k] - mx) ** 2; syy += (Y[k] - my) ** 2; }
    sat.push(`sonraki ${(h * adim) / 1000} sn: korelasyon ${f2(sxy / Math.sqrt(sxx * syy), 3)}, eğim ${f2(sxy / sxx, 2)}`);
  }
  console.log(`Binance'in son ${(geri * adim) / 1000} sn hareketi → Lighter'ın ` + sat.join(' · '));
}
console.log('Strateji: Binance son 1 sn\'de en az E bp oynadıysa Lighter\'da aynı yöne 300→500 ms gecikmeyle PİYASA emri (karşı fiyattan), Z sn sonra karşı fiyattan çık (fark iki kez ödenir, ücret 0):');
for (const E of [1, 2, 3, 5]) {
  const satir = [];
  for (const Z of [1, 2, 5, 10]) {
    const r = []; const zs = Z * 4;
    for (let i = 4; i + 2 + zs < T.length; i++) {
      const hb = (BM[i] / BM[i - 4] - 1) * 1e4; if (Math.abs(hb) < E || T[i] - T[i - 4] > 1500) continue; const y = Math.sign(hb), g = i + 2, c = g + zs;
      if (T[c] - T[i] > (zs + 2) * adim * 1.5) continue;
      const gir = y > 0 ? LA[g] : LB[g], cik = y > 0 ? LB[c] : LA[c]; r.push((y * (cik - gir) / gir) * 1e4); i = c;
    }
    satir.push(`${Z} sn: ${r.length} işlem, ${f2(ort(r))} bp (t ${f2(tst(r), 1)})`);
  }
  console.log(`  E ${E} bp → ` + satir.join(' · '));
}
writeFileSync(join(KOK, 'data', 'results', 'lighter-analiz-latest.json'), JSON.stringify({ saat, islem: I.length, hizli: grup.hizli.length, yavas: grup.yavas.length }, null, 1));
