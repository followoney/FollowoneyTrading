// FVG ARAŞTIRMASI — "fiyat boşluk bırakmaz, FVG doldurulur" (ön kayıt: docs/ON_KAYIT_FVG.md).
// 1) İstatistik: dolma oranı (yakın kenar / CE %50 / tam) vs aynı uzaklıktaki sıradan seviye (koşulsuz sapma dağılımı);
//    yarış: önce CE'ye dönüş mü, aynı uzaklıkta devam mı (rastgele yürüyüşte %50).
// 2) Strateji: S1 boşluğa dönüş (1:1), S2 boşluktan devam (ICT girişi) — maliyet sonrası R.
// Kullanım: node --max-old-space-size=4096 replay/fvg_arastirma.mjs [--donem gelistirme|eski]
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar, istat, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, v) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : v);
const DONEM = arg('--donem', 'gelistirme');
const BAS = DONEM === 'eski' ? Date.UTC(2020, 0, 1) / 1000 : Date.UTC(2023, 10, 1) / 1000;
const SON = DONEM === 'eski' ? Date.UTC(2023, 10, 1) / 1000 : Date.UTC(2026, 10, 1) / 1000;
const GEL = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'], KILIT = ['XRPUSDT', 'DOGEUSDT', 'BNBUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT'];
const dizin = (S) => (DONEM === 'eski' ? join(KOK, 'data', 'history', 'eski', S) : S === 'BTCUSDT' ? AKIS : join(KOK, 'data', 'history', 'sembol', S));
const TFS = [5, 15, 60, 240], NS = [48, 200], W = 200;
const tfAd = (dk) => (dk >= 60 ? dk / 60 + 'H' : dk + 'm');

function atrDizi(b, n = 14) {
  const A = new Float64Array(b.length); let a = NaN;
  for (let i = 0; i < b.length; i++) {
    const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l;
    a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a;
  }
  return A;
}
function fvgler(b, A) {
  const F = [];
  for (let i = 30; i < b.length; i++) {
    if (b[i].l > b[i - 2].h) { const alt = b[i - 2].h, ust = b[i].l, boy = (ust - alt) / A[i]; if (boy >= 0.1) F.push({ i, yon: 1, ust, alt, ce: (ust + alt) / 2, boy, itis: Math.max(b[i - 1].h, b[i].h) }); }
    else if (b[i].h < b[i - 2].l) { const ust = b[i - 2].l, alt = b[i].h, boy = (ust - alt) / A[i]; if (boy >= 0.1) F.push({ i, yon: -1, ust, alt, ce: (ust + alt) / 2, boy, itis: Math.min(b[i - 1].l, b[i].l) }); }
  }
  return F;
}
// koşulsuz sapma dağılımı: N mum içinde kapanıştan aşağı (dn) / yukarı (up) en uzak gidiş, ATR biriminde
function sapmalar(b, A, N) {
  const dn = [], up = [];
  for (let j = 30; j + N < b.length; j++) {
    let lo = Infinity, hi = -Infinity;
    for (let k = j + 1; k <= j + N; k++) { if (b[k].l < lo) lo = b[k].l; if (b[k].h > hi) hi = b[k].h; }
    dn.push((b[j].c - lo) / A[j]); up.push((hi - b[j].c) / A[j]);
  }
  return { dn: Float64Array.from(dn).sort(), up: Float64Array.from(up).sort() };
}
const olas = (arr, d) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < d) lo = m + 1; else hi = m; } return 1 - lo / arr.length; };

function inceleme(b, A, F, sap) {
  const out = [];
  for (const g of F) {
    const i = g.i, c = b[i].c, A0 = A[i], y = g.yon;
    const sev = { yakin: y > 0 ? g.ust : g.alt, ce: g.ce, tam: y > 0 ? g.alt : g.ust };
    const ilk = { yakin: Infinity, ce: Infinity, tam: Infinity };
    const m = 2 * c - g.ce; let yaris = null;
    for (let k = 1; k <= W && i + k < b.length; k++) {
      const x = b[i + k];
      for (const a of ['yakin', 'ce', 'tam']) if (ilk[a] === Infinity && (y > 0 ? x.l <= sev[a] : x.h >= sev[a])) ilk[a] = k;
      if (yaris === null) {
        const dol = y > 0 ? x.l <= g.ce : x.h >= g.ce, dev = y > 0 ? x.h >= m : x.l <= m;
        if (dol && dev) yaris = 0.5; else if (dol) yaris = 1; else if (dev) yaris = 0;
      }
    }
    const r = { boy: g.boy, yaris, dolum: {}, beklenen: {} };
    for (const N of NS) {
      const dag = y > 0 ? sap[N].dn : sap[N].up;
      r.dolum[N] = {}; r.beklenen[N] = {};
      for (const a of ['yakin', 'ce', 'tam']) { r.dolum[N][a] = ilk[a] <= N ? 1 : 0; r.beklenen[N][a] = olas(dag, Math.max(0, y * (c - sev[a]) / A0)); }
    }
    out.push(r);
  }
  return out;
}
function s1(b, F, hedef) {
  const out = []; let mesgul = -1;
  for (const g of F) {
    const i = g.i; if (i <= mesgul) continue;
    const c = b[i].c, yon = -g.yon, T = hedef === 'ce' ? g.ce : (g.yon > 0 ? g.ust : g.alt);
    const risk = Math.abs(c - T); if (risk / c * 1e4 < 20) continue;
    const S = c - yon * risk; let j = i + 1, cikis = null, bp = 6;
    for (; j < b.length; j++) {
      const x = b[j];
      if (yon > 0 ? x.l <= S : x.h >= S) { cikis = yon > 0 ? Math.min(S, x.o) : Math.max(S, x.o); bp = 6; break; }
      if (yon > 0 ? x.h >= T : x.l <= T) { cikis = T; bp = 2; break; }
      if (j - i >= W) { cikis = x.c; bp = 6; break; }
    }
    if (cikis === null) break;
    out.push({ t: b[i].t, R: ((cikis - c) * yon - ((6 + bp) / 1e4) * c) / risk }); mesgul = j;
  }
  return out;
}
function s2(b, A, F, giris, hedef) {
  const out = []; let mesgul = -1;
  for (const g of F) {
    const i = g.i; if (i <= mesgul) continue;
    const yon = g.yon, E = giris === 'ce' ? g.ce : (yon > 0 ? g.ust : g.alt), S = (yon > 0 ? g.alt : g.ust) - yon * 0.1 * A[i];
    const risk = Math.abs(E - S); if (!(risk > 0) || risk / E * 1e4 < 20) continue;
    const T = hedef === '2R' ? E + yon * 2 * risk : g.itis; if ((T - E) * yon <= 0) continue;
    let j = i + 1, dolum = -1;
    for (; j < b.length && j <= i + 48; j++) {
      const x = b[j];
      if (yon > 0 ? x.l <= E : x.h >= E) { dolum = j; break; }
      if (yon > 0 ? x.h >= T : x.l <= T) break; // dolmadan hedefe gitti
    }
    if (dolum < 0) { mesgul = Math.min(j, b.length - 1); continue; }
    let cikis = null, bp = 6;
    for (j = dolum; j < b.length; j++) {
      const x = b[j];
      if (yon > 0 ? x.l <= S : x.h >= S) { cikis = j > dolum ? (yon > 0 ? Math.min(S, x.o) : Math.max(S, x.o)) : S; bp = 6; break; }
      if (j > dolum && (yon > 0 ? x.h >= T : x.l <= T)) { cikis = T; bp = 2; break; }
      if (j - dolum >= W) { cikis = x.c; bp = 6; break; }
    }
    if (cikis === null) break;
    out.push({ t: b[dolum].t, R: ((cikis - E) * yon - ((2 + bp) / 1e4) * E) / risk }); mesgul = j;
  }
  return out;
}
const STRATEJI = [];
for (const h of ['ce', 'yakin']) STRATEJI.push({ ad: `S1 dönüş → ${h === 'ce' ? 'CE' : 'yakın kenar'}`, f: (b, A, F) => s1(b, F, h) });
for (const g of ['yakin', 'ce']) for (const h of ['2R', 'itis']) STRATEJI.push({ ad: `S2 devam giriş ${g === 'ce' ? 'CE' : 'yakın kenar'} → ${h === '2R' ? '2R' : 'itiş ucu'}`, f: (b, A, F) => s2(b, A, F, g, h) });

const kayit = {}, gunler = (SON - BAS) / 86400;
const semboller = DONEM === 'eski' ? arg('--semboller', [...GEL, ...KILIT].join(',')).split(',') : [...GEL, ...KILIT];
for (const S of semboller) {
  let D; try { D = veri3({ bas: BAS, son: SON, dir: dizin(S) }); } catch (e) { console.log(S, 'veri yok'); continue; }
  for (const dk of TFS) {
    const b = mumlar(D, dk), A = atrDizi(b), F = fvgler(b, A);
    const sap = {}; for (const N of NS) sap[N] = sapmalar(b, A, N);
    const k = (kayit[dk] = kayit[dk] || {})[S] = { yil: (b.length * dk) / 1440 / 365, inc: inceleme(b, A, F, sap), str: {} };
    for (const st of STRATEJI) k.str[st.ad] = st.f(b, A, F);
  }
  console.log(S, 'bitti');
}

const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const yz = (x) => (100 * x).toFixed(0) + '%';
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const rapor = { donem: DONEM, tf: {} };
const adaylar = [];
const gruplar = DONEM === 'eski' ? [['ESKİ DÖNEM (2020–2023)', semboller]] : [['GELİŞTİRME (BTC+ETH+SOL)', GEL], ['KİLİTLİ 6', KILIT]];
for (const dk of TFS) {
  console.log(`\n================ ${tfAd(dk)} ================`);
  rapor.tf[dk] = {};
  for (const [gad, liste] of gruplar) {
    const L = liste.filter((S) => kayit[dk] && kayit[dk][S]);
    const inc = L.flatMap((S) => kayit[dk][S].inc), yil = L.reduce((s, S) => s + kayit[dk][S].yil, 0);
    console.log(`${gad}: ${inc.length} FVG (sembol başına yılda ${(inc.length / Math.max(1e-9, yil)).toFixed(0)})`);
    for (const N of NS) {
      const s = ['yakin', 'ce', 'tam'].map((a) => `${a === 'yakin' ? 'yakın kenar' : a === 'ce' ? 'CE %50' : 'tam'} ${yz(ort(inc.map((r) => r.dolum[N][a])))} (sıradan seviye ${yz(ort(inc.map((r) => r.beklenen[N][a])))})`).join(' · ');
      console.log(`  ${N} mum içinde dolma: ${s}`);
    }
    for (const [bad, lo, hi] of [['küçük', 0.1, 0.5], ['orta', 0.5, 1], ['büyük', 1, 1e9]]) {
      const q = inc.filter((r) => r.boy >= lo && r.boy < hi);
      console.log(`    ${bad.padEnd(6)} (${String(q.length).padStart(5)}): CE ${W} mumda ${yz(ort(q.map((r) => r.dolum[200].ce)))} (sıradan ${yz(ort(q.map((r) => r.beklenen[200].ce)))}) · yarış önce CE ${yz(ort(q.filter((r) => r.yaris !== null).map((r) => r.yaris)))}`);
    }
    const yr = inc.filter((r) => r.yaris !== null).map((r) => r.yaris), p = ort(yr), se = Math.sqrt(0.25 / Math.max(1, yr.length));
    console.log(`  YARIŞ: önce CE'ye dönüş ${yz(p)} (rastgele %50; z ${((p - 0.5) / se).toFixed(1)}) · devam ${yz(1 - p)}`);
    rapor.tf[dk][gad] = { nFvg: inc.length, yaris: p, str: {} };
    for (const st of STRATEJI) {
      const tr = L.flatMap((S) => kayit[dk][S].str[st.ad]), s = istat(tr);
      const artı = L.filter((S) => istat(kayit[dk][S].str[st.ad]).ort > 0).length;
      rapor.tf[dk][gad].str[st.ad] = { n: s.n, ort: s.ort, t: s.t, isabet: s.isabet, arti: artı, sembol: L.length };
      console.log(`  ${st.ad.padEnd(38)} n ${String(s.n).padStart(5)} isabet ${yz(s.isabet || 0).padStart(4)} ortR ${f(s.ort)} t ${f(s.t, 2)} artı sembol ${artı}/${L.length}`);
    }
  }
  if (DONEM !== 'eski') for (const st of STRATEJI) {
    const g = rapor.tf[dk]['GELİŞTİRME (BTC+ETH+SOL)'].str[st.ad], k = rapor.tf[dk]['KİLİTLİ 6'].str[st.ad];
    if (g.ort > 0 && g.t > 2 && k.ort > 0 && k.arti >= 4) adaylar.push(`${tfAd(dk)} ${st.ad}`);
  }
}
if (DONEM !== 'eski') console.log(`\nADAY (ön kayıtlı ölçüt): ${adaylar.length ? adaylar.join(' | ') : 'YOK'}`);
writeFileSync(join(KOK, 'data', 'results', `fvg-${DONEM}-latest.json`), JSON.stringify({ ...rapor, adaylar }, null, 1));
