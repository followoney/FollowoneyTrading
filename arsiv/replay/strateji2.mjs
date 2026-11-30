// STRATEJİ 2.0 — 3 yıl (2023-11 .. 2026-10) Binance BTCUSDT vadeli 1m, resmî arşiv. ÖNCEDEN KAYITLI deney:
// bu dosyadaki tüm varyantlar ve seçim kuralı sonuçlara bakılmadan yazıldı (2026-11-22).
//
// DÖNEMLER: Y1 = 2023-11..2024-10, Y2 = 2024-11..2025-10, Y3 = 2025-11..2026-10.
//   DÜRÜSTLÜK NOTU: temel strateji Y3 üzerinde geliştirildi (Y3 "görülmüş" veri). Y1 + Y2 hiç görülmedi.
//   Bu yüzden seçim Y1+Y2'de yapılır, Y3 ikinci sınama olarak raporlanır; ayrıca yıl yıl ileri yürüyüş.
//
// AİLE A — kullanıcının stratejisi (motor çekirdeği LIE.mtfKurulum, grafikteki kodla aynı):
//   1H+4H trend yönündeki OB'ye değme → 5m CHoCH ('son') → bacak geri çekilmesine limit → stop bacak dibi − 0,1 ATR.
//   Giriş: 0.5 / 0.618 / 0.705.  Yönetim: 2R / 3R / kismi (1R'de yarı, kalan 2,5R, stop başa-baş) /
//   izleyen (+nR → stop +(n−1)R, hedef 3R).  Filtre:
//     yok   — filtre yok
//     oi    — tetik mumunda açık pozisyon 1 saat öncesinden düşük (stoplar / likidasyonlar temizlenmiş)
//     ucuz  — LONG giriş POI zaman diliminin aralık ortasının altında (ucuz bölge), SHORT üstünde (pahalı bölge)
//     seans — tetik 07:00–17:00 UTC (Londra + New York)
//     taze  — POI OB'ye İLK dokunuş
//     uyum  — 1H ve 4H trendi ikisi de işlem yönünde
//   3 × 4 × 6 = 72 varyant.
// AİLE B — New York açılış aralığı kırılımı (Zarattini–Aziz uyarlaması): ABD borsa açılışı (09:30 New York) sonrası
//   ilk 30 dk aralık; sonraki 4 saatte ilk 5m kapanış aralık dışına → piyasa emri. Stop: karşı uç ya da aralık ortası.
//   Hedef 2R, en fazla 96 mum. Trend filtresi: 4H trend aynı yönde ya da yok. 4 varyant.
// AİLE C — gün içi zaman serisi momentumu (Shen–Urquhart–Wang 2022 uyarlaması): 23:30–24:00 UTC son yarım saat,
//   işaret = ilk yarım saat getirisi (00:00–00:30) ya da gün getirisi (00:00–23:30); "yüksek hacim" = sinyal
//   penceresindeki hacim son 20 günün ortancasından büyük. Piyasa giriş-çıkış (6 + 6 bp). 4 varyant (bp ile ölçülür).
// AİLE D — açık pozisyon boşalması tersine dönüşü: son 1 saatte açık pozisyon ≥ %e düşmüş ve fiyat ≥ %e düşmüş →
//   LONG (uzun likidasyonu bitti); fiyat ≥ %e yükselmiş → SHORT (kısa sıkışması bitti). Kapanışta piyasa; stop son
//   1 saatin ucu − 0,1 ATR; hedef 2R; 12 mum bekleme. e ∈ {%1, %2} × 4H trend filtresi {yok, aynı}. 4 varyant.
// MALİYET (OKX VIP0): limit 2 bp, piyasa 5 + 1 bp kayma, hedef limit 2 bp, stop/zaman 5 + 1 bp. Aynı mumda stop ve
//   hedef → stop. R = giriş riskine göre.
// SEÇİM: Aile A'da Y1+Y2'de ≥ 40 işlemli varyantlar arasında Y1+Y2 t-istatistiği en yüksek olan; Y3'te raporlanır.
// ÇOKLU TEST: 84 varyant → Bonferroni tek yönlü %5 ≈ t > 3,0. PBO (CSCV, 12 çeyrek blok, 924 bölünme) Aile A için.
// Kullanım: node --max-old-space-size=6144 replay/strateji2.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { Yapi, mtfKurulum } = motoruYukle();
const BP = { limit: 2, piyasa: 6, hedef: 2, stop: 6 };
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const yil = (t) => (t < Y[1] ? 0 : t < Y[2] ? 1 : 2);

/* ---------- yardımcılar ---------- */
class Akim {
  constructor(bars, sec) { this.bars = bars; this.sec = sec; this.y = new Yapi({ k: 2 }); this.j = 0; }
  ilerle(T) { while (this.j < this.bars.length && this.bars[this.j].t + this.sec <= T) { this.y.step(this.bars[this.j]); this.j++; } return this.y; }
}
function atrDizi(b, n = 50) {
  const out = new Float64Array(b.length); let a = NaN;
  for (let i = 0; i < b.length; i++) {
    const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l;
    a = isNaN(a) ? tr : a + (tr - a) / n; out[i] = a;
  }
  return out;
}
/** Piyasa girişli genel pozisyon yöneticisi (Aile B ve D): sinyaller [{i, yon, stop}] → işlemler */
function piyasaIslemleri(b5, sinyaller, kat = 2, tutma = 96) {
  const out = []; let son = -1;
  for (const s of sinyaller) {
    if (s.i <= son) continue; // aynı anda tek işlem
    const giris = b5[s.i].c, risk = Math.abs(giris - s.stop), yon = s.yon;
    if (!(risk > 0) || (risk / giris) * 1e4 < 20 || (yon > 0 ? s.stop >= giris : s.stop <= giris)) continue;
    const hedef = giris + yon * kat * risk;
    let cikis = null, tur = null, j = s.i + 1;
    for (; j < b5.length; j++) {
      const b = b5[j], uz = yon > 0;
      if (uz ? b.l <= s.stop : b.h >= s.stop) { cikis = uz ? Math.min(s.stop, b.o) : Math.max(s.stop, b.o); tur = 'stop'; break; }
      if (uz ? b.h >= hedef : b.l <= hedef) { cikis = hedef; tur = 'hedef'; break; }
      if (j - s.i >= tutma) { cikis = b.c; tur = 'zaman'; break; }
    }
    if (cikis === null) break;
    const bp = BP.piyasa + (tur === 'hedef' ? BP.hedef : BP.stop);
    out.push({ t: b5[s.i].t, yon, R: ((yon > 0 ? cikis - giris : giris - cikis) - (bp / 1e4) * giris) / risk, tur, riskBp: (risk / giris) * 1e4 });
    son = j;
  }
  return out;
}

/* ---------- veri ---------- */
const t0 = Date.now();
const D = veri3({ bas: Y[0], son: Y[3] });
const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
const b5 = T.b5, A5 = atrDizi(b5);
const P1 = { bars: T.b60, sec: 3600, ad: '1H' }, P4 = { bars: T.b240, sec: 14400, ad: '4H' };
// 4H trend, her 5m mumun kapanışında (yalnız kapanmış 4H mumlar)
const trend4 = new Int8Array(b5.length);
{ const a = new Akim(T.b240, 14400); for (let i = 0; i < b5.length; i++) trend4[i] = a.ilerle(b5[i].t + 300).trend; }
console.log(`Veri: ${new Date(b5[0].t * 1000).toISOString().slice(0, 10)} .. ${new Date(b5.at(-1).t * 1000).toISOString().slice(0, 10)}, ${b5.length} 5m mum, ${((Date.now() - t0) / 1000).toFixed(0)} sn`);

const sonuc = [];
const f = (x, d = 3) => (x === undefined || x === null || !isFinite(x) ? '   -  ' : (x >= 0 ? '+' : '') + x.toFixed(d));
function kaydet(aile, ad, tr, birim = 'R') {
  const yy = [0, 1, 2].map((k) => istat(tr.filter((x) => yil(x.t) === k)));
  const egit = istat(tr.filter((x) => yil(x.t) < 2)), tum = istat(tr);
  const r = { aile, ad, birim, yillar: yy, egitim: egit, sinama: yy[2], tum, islemler: tr.map((x) => ({ t: x.t, R: x.R })) };
  sonuc.push(r);
  console.log(`${ad.padEnd(34)}| ${String(tum.n).padStart(4)} ${f(tum.ort)} t${f(tum.t, 2).padStart(6)} isb ${(100 * tum.isabet || 0).toFixed(0).padStart(2)}% | Y1 ${f(yy[0].ort)} (${String(yy[0].n).padStart(3)}) Y2 ${f(yy[1].ort)} (${String(yy[1].n).padStart(3)}) Y3 ${f(yy[2].ort)} (${String(yy[2].n).padStart(3)}) | Y1+2 t ${f(egit.t, 2)}`);
  return r;
}

/* ---------- AİLE A ---------- */
const FILTRE = {
  yok: null,
  oi: (x) => { const a = b5[x.i].oi, o = b5[x.i - 12] && b5[x.i - 12].oi; return a > 0 && o > 0 && a < o; },
  ucuz: (x) => x.eq !== null && isFinite(x.eq) && (x.yon > 0 ? x.giris < x.eq : x.giris > x.eq),
  seans: (x) => { const s = new Date(x.kap * 1000).getUTCHours(); return s >= 7 && s < 17; },
  taze: (x) => x.poi.dokunus === 1,
  uyum: (x) => x.trendler['1H'] === x.yon && x.trendler['4H'] === x.yon
};
console.log('\n— AİLE A: senin stratejin (1H+4H OB → 5m CHoCH → geri çekilme limit) —   birim R');
console.log('varyant                           |    n   ortR       t   isabet | yıl yıl ortR (n)                                  |');
const A = [];
for (const giris of ['0.5', '0.618', '0.705']) for (const hedef of ['2R', '3R', 'kismi', 'izleyen']) for (const fl of Object.keys(FILTRE)) {
  const r = mtfKurulum({ b5, b15: T.b15, b30: T.b30, poi: [P1, P4] }, { choch: 'son', poiTur: 'OB', giris, hedef, filtre: FILTRE[fl] || undefined });
  A.push(kaydet('A', `A ${giris} ${hedef} ${fl}`, r.islemler));
}

/* ---------- AİLE B: NY açılış aralığı ---------- */
const nyAcilis = (gunBas) => { // 09:30 New York = 13:30 UTC (yaz saati) ya da 14:30 UTC
  const s = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date((gunBas + 13.5 * 3600) * 1000)));
  return gunBas + (s === 9 ? 13.5 : 14.5) * 3600;
};
const idx = (t) => Math.round((t - b5[0].t) / 300);
console.log('\n— AİLE B: New York açılış aralığı kırılımı (ilk 30 dk) —   birim R');
for (const durak of ['karsi', 'orta']) for (const tf of ['yok', 'trend']) {
  const sin = [];
  for (let g = Math.ceil(b5[0].t / 86400) * 86400; g < b5.at(-1).t; g += 86400) {
    const ac = nyAcilis(g), i0 = idx(ac); if (i0 < 0 || i0 + 54 >= b5.length) continue;
    const gd = new Date(g * 1000).getUTCDay(); if (gd === 0 || gd === 6) continue; // hafta içi (borsa açık)
    let ust = -Infinity, alt = Infinity; for (let k = i0; k < i0 + 6; k++) { ust = Math.max(ust, b5[k].h); alt = Math.min(alt, b5[k].l); }
    for (let k = i0 + 6; k < i0 + 54; k++) {
      const yon = b5[k].c > ust ? 1 : b5[k].c < alt ? -1 : 0; if (!yon) continue;
      if (tf === 'trend' && trend4[k] !== yon) break;
      sin.push({ i: k, yon, stop: durak === 'karsi' ? (yon > 0 ? alt : ust) : (ust + alt) / 2 }); break;
    }
  }
  kaydet('B', `B ORB durak ${durak} trend ${tf}`, piyasaIslemleri(b5, sin));
}

/* ---------- AİLE C: gün içi momentum (son yarım saat) ---------- */
console.log('\n— AİLE C: gün içi momentum, 23:30–24:00 UTC —   birim bp (net, 12 bp maliyet sonrası)');
for (const isaret of ['ilk30', 'gun']) for (const hac of ['hepsi', 'yuksek']) {
  const tr = [], hacGecmis = [];
  for (let g = Math.ceil(b5[0].t / 86400) * 86400; g + 86400 <= b5.at(-1).t + 300; g += 86400) {
    const i0 = idx(g); if (i0 < 0 || i0 + 288 > b5.length) continue;
    const p0 = b5[i0].o, p30 = b5[i0 + 5].c, p2330 = b5[i0 + 281].c, p24 = b5[i0 + 287].c;
    const sinyal = isaret === 'ilk30' ? p30 / p0 - 1 : p2330 / p0 - 1;
    let q = 0; for (let k = i0; k < i0 + (isaret === 'ilk30' ? 6 : 282); k++) q += b5[k].q;
    const ort = hacGecmis.length >= 20 ? [...hacGecmis.slice(-20)].sort((a, b) => a - b)[10] : null;
    hacGecmis.push(q);
    if (hac === 'yuksek' && !(ort !== null && q > ort)) continue;
    if (!sinyal) continue;
    const yon = sinyal > 0 ? 1 : -1, brut = yon * (p24 / p2330 - 1) * 1e4;
    tr.push({ t: b5[i0 + 281].t, R: brut - 12, brut });
  }
  const r = kaydet('C', `C ${isaret} hacim ${hac}`, tr, 'bp');
  r.brutOrt = tr.reduce((s, x) => s + x.brut, 0) / Math.max(1, tr.length);
  console.log(`   brüt (maliyetsiz) ort ${r.brutOrt.toFixed(2)} bp / işlem`);
}

/* ---------- AİLE D: açık pozisyon boşalması tersine dönüş ---------- */
console.log('\n— AİLE D: açık pozisyon boşalması → tersine dönüş —   birim R');
for (const e of [0.01, 0.02]) for (const tf of ['yok', 'trend']) {
  const sin = []; let bekle = -1;
  for (let i = 12; i < b5.length; i++) {
    if (i <= bekle) continue;
    const a = b5[i].oi, o = b5[i - 12].oi; if (!(a > 0 && o > 0)) continue;
    const dOi = a / o - 1, dP = b5[i].c / b5[i - 12].c - 1;
    if (dOi > -e || Math.abs(dP) < e) continue;
    const yon = dP < 0 ? 1 : -1;
    if (tf === 'trend' && trend4[i] !== yon) continue;
    let uc = yon > 0 ? Infinity : -Infinity; for (let k = i - 11; k <= i; k++) uc = yon > 0 ? Math.min(uc, b5[k].l) : Math.max(uc, b5[k].h);
    sin.push({ i, yon, stop: uc - yon * 0.1 * A5[i] }); bekle = i + 12;
  }
  kaydet('D', `D OI boşalma %${e * 100} trend ${tf}`, piyasaIslemleri(b5, sin));
}

/* ---------- SEÇİM + İLERİ YÜRÜYÜŞ + PBO (Aile A) ---------- */
const enIyi = (liste, sec) => liste.filter((r) => sec(r).n >= 40).sort((a, b) => sec(b).t - sec(a).t)[0];
const s12 = enIyi(A, (r) => r.egitim), s1 = enIyi(A, (r) => r.yillar[0]);
console.log('\n— SEÇİM (önceden kayıtlı kural) —');
if (s12) console.log(`Y1+Y2'de en iyi: ${s12.ad}  Y1+Y2 ortR ${f(s12.egitim.ort)} t ${f(s12.egitim.t, 2)}  →  Y3 ortR ${f(s12.sinama.ort)} (n ${s12.sinama.n}) t ${f(s12.sinama.t, 2)}`);
if (s1) console.log(`İleri yürüyüş: Y1'de en iyi ${s1.ad} → Y2 ortR ${f(s1.yillar[1].ort)} (n ${s1.yillar[1].n})`);
const tabanR = A.find((r) => r.ad === 'A 0.618 2R yok');
// PBO — CSCV (Bailey, Borwein, López de Prado, Zhu 2017): 12 çeyrek blok, toplam R
const B = 12, blokSec = (Y[3] - Y[0]) / B;
const M = A.map((r) => { const m = new Float64Array(B); for (const x of r.islemler) m[Math.min(B - 1, Math.floor((x.t - Y[0]) / blokSec))] += x.R; return m; });
const kombin = []; (function g(bas, sec) { if (sec.length === B / 2) { kombin.push(sec.slice()); return; } for (let k = bas; k < B; k++) { sec.push(k); g(k + 1, sec); sec.pop(); } })(0, []);
let alti = 0; const logitler = [];
for (const IS of kombin) {
  const ici = new Set(IS);
  const isP = M.map((m) => m.reduce((s, x, k) => s + (ici.has(k) ? x : 0), 0)), oosP = M.map((m) => m.reduce((s, x, k) => s + (ici.has(k) ? 0 : x), 0));
  const best = isP.indexOf(Math.max(...isP));
  const sira = oosP.filter((x) => x < oosP[best]).length + 0.5 * (oosP.filter((x) => x === oosP[best]).length - 1);
  const w = (sira + 1) / (M.length + 1), lg = Math.log(w / (1 - w)); logitler.push(lg); if (lg <= 0) alti++;
}
const PBO = alti / kombin.length;
console.log(`PBO (Aile A, ${kombin.length} bölünme): ${(100 * PBO).toFixed(0)}%  (yüzde 50 ≈ seçim şanstan farksız; düşük iyidir)`);
const pozitif = A.filter((r) => r.yillar.every((y) => y.n >= 10 && y.ort > 0));
console.log(`Üç yılın HER BİRİNDE pozitif Aile A varyantı: ${pozitif.length} / ${A.length}${pozitif.length ? ' → ' + pozitif.map((r) => r.ad).join(', ') : ''}`);
const tumSirali = sonuc.filter((r) => r.birim === 'R' && r.tum.n >= 60).sort((a, b) => b.tum.t - a.tum.t).slice(0, 8);
console.log('3 yılın tamamında t en yüksek (bilgi için; seçim kuralı DEĞİL):');
for (const r of tumSirali) console.log(`  ${r.ad.padEnd(34)} n ${r.tum.n} ortR ${f(r.tum.ort)} t ${f(r.tum.t, 2)}`);
console.log(`\nToplam ${sonuc.length} varyant. Bonferroni eşiği ≈ t > 3,0. Temel strateji (A 0.618 2R yok): 3 yıl n ${tabanR.tum.n} ortR ${f(tabanR.tum.ort)} t ${f(tabanR.tum.t, 2)}`);
writeFileSync(join(KOK, 'data', 'results', 'strateji2-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), maliyet: BP, donemler: Y, PBO, secim: s12 && s12.ad, sonuc: sonuc.map((r) => ({ ...r, islemler: undefined })) }, null, 1));
writeFileSync(join(KOK, 'data', 'results', 'strateji2-islemler.json'), JSON.stringify(Object.fromEntries(sonuc.map((r) => [r.ad, r.islemler]))));
console.log(`Bitti: ${((Date.now() - t0) / 1000 / 60).toFixed(1)} dk`);
