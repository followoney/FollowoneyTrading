// FOLLOWONEY (Yapı Merdiveni) ile smartmoneyconcepts (SMC) kıyası — 30 coin, 1 saatlik mum, ~2 yıl (veri/havuz).
// Ölçütler sonuçlardan ÖNCE yazıldı. Karar kuralı: bir SMC parçası ancak (1) geleceğe bakmadan çalışabiliyorsa, (2) aynı ölçüde
// Followoney'den haftaya öbekli t ≥ 2 ile daha iyiyse ve (3) grafiğe daha fazla kalabalık getirmiyorsa alınır. Yoksa Followoney'e dokunulmaz.
//  A) Geçmişi değiştirme: SMC son 3000 mumun önekleri üzerinde yeniden koşulur; bir önekte gösterilip sonunda olmayan etiket oranı.
//     Gecikme: etiketin mumundan, kalıcı olarak göründüğü mumun kapanışına kadar geçen mum (Followoney: onay − uç).
//  B) SMC BOS/CHoCH: grafikte kırılım mumunda (BrokenIndex) gösterilir; ama dördüncü uç onaylanmadan bilinemez. Gerçekte bilindiği an
//     = max(kırılım, 4. uç + salınım uzunluğu). Fark = "sonradan bilinen" mum sayısı.
//  C) Kalabalık: 1000 mumda etiket / kutu sayısı.
//  D) Yön: kırılımdan sonra 24 ve 72 mumda kırılım yönündeki getiri (log, %), haftaya öbekli t. SMC iki kez ölçülür: bilindiği anda
//     (dürüst) ve grafikte göründüğü kırılım mumunda (geriye dönük bakış: gerçekte yapılamaz).
//  E) Bölgeler (OB, FVG): bölge BİLİNDİĞİ mumdan sonra ilk dokunuş; tutma = uzak kenarın ötesinde kapanış olmadan bölge boyu kadar
//     karşı yöne gidiş (200 mum içinde). Rastgele yürüyüşte ≈ %50.
// Kullanım: node arastirma/smc_kiyas/kiyas.mjs [coin sayısı]   → arastirma/smc_kiyas/sonuc.txt
import { readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAVUZ, oku } from '../../tarama/oruntu/ortak.mjs';
import { motoruYukle } from '../../aggr/engine/birlestir.mjs';
import { swingHighsLows, bosChoch, ob, fvg } from './smc_port.mjs';

const BU = dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis; globalThis.fetch = async () => ({ status: 200, json: async () => ({}) });
const depo = new Map(); globalThis.localStorage = { getItem: (k) => (depo.has(k) ? depo.get(k) : null), setItem: (k, v) => depo.set(k, String(v)), removeItem: (k) => depo.delete(k) };
const LIE = motoruYukle(); try { LIE.durdur(); } catch (e) { /* */ }
const { Merdiven, Followoney } = LIE;

const COIN = readdirSync(HAVUZ).filter((f) => f.endsWith('_1h.bin')).map((f) => f.replace('_1h.bin', '')).sort().slice(0, +process.argv[2] || 99);
const SL = [10, 50], HZ = [24, 72], ONEK = 3000, ADIM = 25;
const dizi = (l) => { const n = l.length, D = { say: n }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v']) D[k] = Float64Array.from(l, (b) => b[k]); return D; };
const kes = (D, a, b) => { const o = { say: b - a }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v']) o[k] = D[k].subarray(a, b); return o; };
const orta = (x) => { if (!x.length) return NaN; const y = x.slice().sort((a, b) => a - b); return y[y.length >> 1]; };
// haftaya öbekli toplayıcı: anahtar → [x...]
const Toplam = () => ({ x: [], ob: new Map(), ekle(v, anah) { if (!Number.isFinite(v)) return; this.x.push(v); const o = this.ob.get(anah) || [0, 0]; o[0] += v; o[1]++; this.ob.set(anah, o); },
  ozet(m = 0) { const n = this.x.length, s = this.x.reduce((a, v) => a + v - m, 0); let q = 0; for (const [t, c] of this.ob.values()) q += (t - m * c) ** 2; return { n, ort: n ? s / n + m : NaN, t: q > 0 ? s / Math.sqrt(q) : NaN }; } });
let tohum = 20261201; const rnd = () => { tohum |= 0; tohum = (tohum + 0x6d2b79f5) | 0; let z = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
const T = {}, al = (k) => (T[k] ||= Toplam());
const hafta = (t) => Math.floor(t / (7 * 86400));
const sayac = {}, say = (k, v = 1) => { sayac[k] = (sayac[k] || 0) + v; };
const liste = {}, it = (k, v) => { (liste[k] ||= []).push(v); };

/** bölge tutma: yon 1 (destek) bölge [alt, ust], c mumunun kapanışında biliniyor */
/** plasebo: aynı bölge (fiyata göre aynı uzaklık ve boy), rastgele bir zamanda */
function plasebo(D, c, yon, alt, ust) { const c2 = 300 + Math.floor(rnd() * (D.say - 800)), k = D.c[c2] / D.c[c]; return tut(D, c2, yon, alt * k, ust * k); }
/** bir bölge ölçümü: gerçek ve plasebo eşi aynı anahtar altında */
function bolge(ad, D, c, yon, alt, ust, anah) { const r = tut(D, c, yon, alt, ust); if (r === null) return; al(ad).ekle(r * 100, anah); const p = plasebo(D, c, yon, alt, ust); if (p !== null) al(ad + ' · plasebo').ekle(p * 100, anah); }
function tut(D, c, yon, alt, ust) {
  const boy = ust - alt; if (!(boy > 0)) return null; let dok = -1;
  for (let k = c + 1; k < Math.min(D.say, c + 400); k++) { if (yon > 0 ? D.l[k] <= ust : D.h[k] >= alt) { dok = k; break; } }
  if (dok < 0) return null;
  for (let k = dok; k < Math.min(D.say, dok + 200); k++) {
    if (yon > 0 ? D.c[k] < alt : D.c[k] > ust) return 0;
    if (k > dok && (yon > 0 ? D.h[k] >= ust + boy : D.l[k] <= alt - boy)) return 1;
  }
  return null;
}

for (const s of COIN) {
  const l = oku(s, '1h'); if (!l || l.length < 4000) continue; const D = dizi(l), n = D.say, anah = (i) => s + ':' + hafta(D.t[i]);
  say('coin'); say('mum', n);
  // ---- Followoney: Yapı Merdiveni (indikatörün ayarı: kapanışla kırılım, Dow CHoCH) ve otomatik basamaklar
  const M = new Merdiven({ kirilim: 'kapanis', choch: 'son' }); l.forEach((b) => M.ekle(b));
  const oz = M.ozet(), sec = (hedef, en) => { let b = -1, bd = Infinity; oz.forEach((z) => { if (z.n < en || !(z.uc >= 8) || !isFinite(z.bacak)) return; const d = Math.abs(Math.log(z.bacak / hedef)); if (d < bd) { bd = d; b = z.n; } }); return b; };
  const ic = Math.max(1, sec(7, 1)), ana = Math.max(ic + 1, sec(29, ic + 1));
  for (const [ad, bs] of [['FY ana', ana], ['FY iç', ic]]) {
    const B = M.b[bs]; say(ad + ' uç', B.uclar.length); say(ad + ' kırılım', B.kirilimlar.length);
    B.uclar.forEach((u) => it(ad + ' gecikme', u.onay - u.i));
    for (const k of B.kirilimlar) for (const H of HZ) { if (k.i + H >= n) continue; const r = k.yon * Math.log(D.c[k.i + H] / D.c[k.i]) * 100; al(`${ad} ${k.choch ? 'CHoCH' : 'BOS'} ${H}`).ekle(r, anah(k.i)); }
  }
  // Followoney bölgeleri (doğdukları mumda yakalanır)
  const F = new Followoney({ motor: 'merdiven', kirilim: 'kapanis', anaB: ana, icB: ic }), gor = new Set();
  l.forEach((b, i) => { F.ekle(b); for (const w of F.bolgeler) if (!gor.has(w)) { gor.add(w); say(`FY ${w.tur} bölge`); bolge(`FY ${w.tur} tutma`, D, i, w.yon, w.alt, w.ust, anah(i)); } });
  // ---- SMC
  for (const L of SL) {
    const S = swingHighsLows(D, L), P = []; for (let i = 0; i < n; i++) if (!Number.isNaN(S.HighLow[i])) P.push(i);
    say(`SMC${L} uç`, P.length - 2);
    const BC = bosChoch(D, S);
    for (let i = 0; i < n; i++) {
      const d = BC.BOS[i] || BC.CHOCH[i]; if (!d) continue; const tur = BC.BOS[i] ? 'BOS' : 'CHoCH', kir = BC.BrokenIndex[i];
      const q = P.indexOf(i), p4 = P[q + 2], bil = Math.max(kir, (p4 ?? n) + L); say(`SMC${L} kırılım`); it(`SMC${L} sonradan`, bil - kir);
      for (const H of HZ) {
        if (kir + H < n) al(`SMC${L} ${tur} ${H} grafikte`).ekle(d * Math.log(D.c[kir + H] / D.c[kir]) * 100, anah(kir));
        if (bil + H < n) al(`SMC${L} ${tur} ${H} dürüst`).ekle(d * Math.log(D.c[bil + H] / D.c[bil]) * 100, anah(bil));
      }
    }
    // emir blokları: grafikte kalanlar (sonradan silinenler düşülmüş) ve doğan HER blok; ayrıca salınımı o an onaylı olanlar
    const kay = [], O = ob(D, S, false, kay);
    for (let i = 0; i < n; i++) if (!Number.isNaN(O.OB[i])) { say(`SMC${L} OB grafikte`); const k = kay.find((x) => x.obI === i); if (k) bolge(`SMC${L} OB tutma · grafikte kalanlar`, D, k.i, k.yon, k.btm, k.top, anah(k.i)); }
    for (const k of kay) {
      say(`SMC${L} OB doğan`); bolge(`SMC${L} OB tutma · doğan hepsi`, D, k.i, k.yon, k.btm, k.top, anah(k.i)); const r = tut(D, k.i, k.yon, k.btm, k.top); if (r === null) continue;
      if (k.swing + L <= k.i) al(`SMC${L} OB tutma · salınımı onaylı`).ekle(r * 100, anah(k.i)); else say(`SMC${L} OB salınımı onaysız`);
      const g = k.pct >= 66 ? 'güçlü' : k.pct >= 33 ? 'orta' : 'zayıf'; al(`SMC${L} OB tutma · hacim ${g}`).ekle(r * 100, anah(k.i));
    }
    if (L === SL[0]) {
      const G = fvg(D); for (let i = 0; i < n - 1; i++) { if (Number.isNaN(G.FVG[i])) continue; say('SMC FVG'); bolge('SMC FVG tutma', D, i + 1, G.FVG[i], G.Bottom[i], G.Top[i], anah(i + 1)); }
    }
    // A) önek testi: son ONEK mum, her ADIM mumda bir yeniden
    const a0 = n - ONEK, Dk = kes(D, a0, n), son = swingHighsLows(Dk, L), sonK = new Set(); for (let i = 1; i < ONEK - 1; i++) if (!Number.isNaN(son.HighLow[i])) sonK.add(i + ':' + son.HighLow[i]);
    const gorulen = new Map(), ilkKalici = new Map(); let zorla = 0, onekSay = 0;
    for (let E = 600; E <= ONEK; E += ADIM) {
      const S2 = swingHighsLows(kes(Dk, 0, E), L); onekSay++; if (!Number.isNaN(S2.HighLow[E - 1])) zorla++;
      const bu = new Set(); for (let i = 1; i < E - 1; i++) if (!Number.isNaN(S2.HighLow[i])) bu.add(i + ':' + S2.HighLow[i]);
      for (const k of bu) if (!gorulen.has(k)) gorulen.set(k, E);
      for (const k of sonK) { const i = +k.split(':')[0]; if (i >= E - 1) continue; if (bu.has(k)) { if (!ilkKalici.has(k)) ilkKalici.set(k, E); } else ilkKalici.delete(k); }
    }
    let sil = 0; for (const k of gorulen.keys()) if (!sonK.has(k)) sil++;
    say(`SMC${L} önekte görülen`, gorulen.size); say(`SMC${L} sonradan silinen`, sil); say(`SMC${L} son mum zorla uç`, zorla); say(`SMC${L} önek`, onekSay);
    for (const [k, E] of ilkKalici) { const i = +k.split(':')[0]; if (i >= 600) it(`SMC${L} gecikme`, E - 1 - i); }
  }
  // Followoney geçmişi değiştirmiyor mu? (aynı son 3000 mum, 5 önek)
  const a0 = n - ONEK, tam = new Merdiven({ kirilim: 'kapanis', choch: 'son' }); l.slice(a0).forEach((b) => tam.ekle(b));
  const imza = (m, E) => m.b[ana].uclar.filter((u) => u.onay < E).map((u) => [u.i, u.tur, u.p].join()).join('|');
  for (const E of [900, 1500, 2100, 2700]) { const p = new Merdiven({ kirilim: 'kapanis', choch: 'son' }); l.slice(a0, a0 + E).forEach((b) => p.ekle(b)); say('FY önek'); if (imza(p, E) !== imza(tam, E)) say('FY önek farklı'); }
  process.stdout.write('.');
}

// ---- rapor
const N = sayac.mum, k1 = (x) => ((x || 0) / N * 1000).toFixed(1), y = (o) => `${o.n.toString().padStart(6)} · ort ${o.ort >= 0 ? '+' : ''}${o.ort.toFixed(3)}% · t ${o.t.toFixed(2)}`;
const R = [];
R.push(`FOLLOWONEY ve SMC (smartmoneyconcepts 0.0.27) KIYASI · ${sayac.coin} coin · ${N} mum (1 saatlik, ~2 yıl) · ${new Date().toISOString().slice(0, 16)} UTC`);
R.push('', 'A) GEÇMİŞİ DEĞİŞTİRME VE GECİKME (son 3000 mum, ' + ADIM + ' mumda bir yeniden hesap)');
for (const L of SL) R.push(`  SMC uzunluk ${L}: önekte gösterilen ${sayac[`SMC${L} önekte görülen`]} uçtan ${sayac[`SMC${L} sonradan silinen`]} sonradan silindi (%${(100 * sayac[`SMC${L} sonradan silinen`] / sayac[`SMC${L} önekte görülen`]).toFixed(1)}) · son muma zorla uç: ${sayac[`SMC${L} son mum zorla uç`]}/${sayac[`SMC${L} önek`]} önek · kalıcı görünme gecikmesi ortanca ${orta(liste[`SMC${L} gecikme`])} mum`);
R.push(`  Followoney: ${sayac['FY önek']} önekte ${sayac['FY önek farklı'] || 0} farklı (geçmiş değişmiyor) · onay gecikmesi ortanca: ana ${orta(liste['FY ana gecikme'])} mum, iç ${orta(liste['FY iç gecikme'])} mum`);
R.push('', 'B) SMC BOS/CHoCH: grafikte kırılım mumunda görünür; dördüncü uç onaylanmadan bilinemez');
for (const L of SL) { const g = liste[`SMC${L} sonradan`] || []; R.push(`  uzunluk ${L}: ${g.length} kırılım · ${g.filter((x) => x > 0).length} tanesi (%${(100 * g.filter((x) => x > 0).length / g.length).toFixed(0)}) kırılım mumundan SONRA bilinebiliyor · ortanca ${orta(g)} mum sonra`); }
R.push('', 'C) KALABALIK (1000 mumda)');
R.push(`  Followoney: ana uç ${k1(sayac['FY ana uç'])} · ana kırılım ${k1(sayac['FY ana kırılım'])} · iç kırılım ${k1(sayac['FY iç kırılım'])} · OB ${k1(sayac['FY ob bölge'])} · FVG ${k1(sayac['FY fvg bölge'])}`);
for (const L of SL) R.push(`  SMC ${L}: uç ${k1(sayac[`SMC${L} uç`])} · BOS+CHoCH ${k1(sayac[`SMC${L} kırılım`])} · OB grafikte ${k1(sayac[`SMC${L} OB grafikte`])} (doğan ${k1(sayac[`SMC${L} OB doğan`])})` + (L === SL[0] ? ` · FVG ${k1(sayac['SMC FVG'])}` : ''));
R.push('', 'D) KIRILIMDAN SONRA KIRILIM YÖNÜNDE GETİRİ (log %, haftaya öbekli t)');
for (const H of HZ) {
  R.push(`  ${H} mum:`);
  for (const ad of ['FY ana', 'FY iç']) for (const tur of ['BOS', 'CHoCH']) if (T[`${ad} ${tur} ${H}`]) R.push(`    ${(ad + ' ' + tur).padEnd(26)} ${y(T[`${ad} ${tur} ${H}`].ozet())}`);
  for (const L of SL) for (const tur of ['BOS', 'CHoCH']) for (const z of ['dürüst', 'grafikte']) if (T[`SMC${L} ${tur} ${H} ${z}`]) R.push(`    ${(`SMC${L} ${tur} ${z}`).padEnd(26)} ${y(T[`SMC${L} ${tur} ${H} ${z}`].ozet())}${z === 'grafikte' ? '  ← geriye dönük, gerçekte yapılamaz' : ''}`);
}
R.push('', 'E) BÖLGE TUTMA (%; bölge bilindikten sonraki ilk dokunuş · t: plasebo eşine göre fark, haftaya öbekli)');
for (const k of Object.keys(T).filter((x) => /tutma/.test(x) && !/plasebo/.test(x)).sort()) { const g = T[k].ozet(), p = T[k + ' · plasebo'] ? T[k + ' · plasebo'].ozet() : null; R.push(`  ${k.padEnd(40)} ${g.n.toString().padStart(6)} · %${g.ort.toFixed(1)}` + (p ? ` · plasebo %${p.ort.toFixed(1)} (n ${p.n}) · fark ${(g.ort - p.ort >= 0 ? '+' : '') + (g.ort - p.ort).toFixed(1)} · t ${T[k].ozet(p.ort).t.toFixed(2)}` : '')); }
for (const L of SL) R.push(`  SMC${L}: doğan ${sayac[`SMC${L} OB doğan`]} bloğun ${sayac[`SMC${L} OB salınımı onaysız`] || 0} tanesi, dayandığı salınım henüz onaylanmadan doğdu (geleceğe bakma)`);
const metin = R.join('\n'); writeFileSync(join(BU, 'sonuc.txt'), metin + '\n'); console.log('\n' + metin);
