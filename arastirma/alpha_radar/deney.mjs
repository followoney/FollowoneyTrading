// ALPHA RADAR — ön kayıtlı denemeler D1–D10 (ON_KAYIT.md). YALNIZ öğrenme ve doğrulama dönemi, YALNIZ ayrılmamış coinler.
// Her kural serileştirilebilir bir tanımdır: { tip: 'esik', k: [[kolon, '>=' | '<=', değer], …] } ya da { tip: 'model', model, esik }.
// Çıktı: arastirma/alpha_radar/sonuc/deney_<Z|V>.{txt,json} ve aday.json (dondurulan adaylar). Kullanım: node arastirma/alpha_radar/deney.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TABAN, VADELI, YENI, CFARW } from './ozellik.mjs';
import { yukle, maske, taban, sinyaller, olc, satirYaz, BASLIK, auc, yuzdelik, bosModeller, modelOgren, modelPuan, bh, say } from './sinav_motoru.mjs';
import { cfarAlfa } from '../../tarama/radar_primitif.mjs';
import { ureteç } from './ogren.mjs';
export const SK = join(dirname(fileURLToPath(import.meta.url)), 'sonuc');
export const K1 = { tip: 'esik', k: [['tepe90', '<=', 0.25], ['lv3g', '>=', Math.log(1.5)]] };
/** kural tanımı → kosul(i). model kuralında puan bir kez hesaplanıp saklanır. */
export function kosulYap(S, K) {
  if (K.tip === 'model') { const p = modelPuan(S, K.model); return (i) => p[i] >= K.esik; }
  const C = K.k.map(([a, op, v]) => [S.kol[a], op === '>=', v]); return (i) => { for (const [x, b, v] of C) if (!(b ? x[i] >= v : x[i] <= v)) return false; return true; };
}
/** coin bloklu önyükleme ile AUC'nin 0,5'ten farkı için iki yönlü p (pozitiflerin tamamı + negatiflerin %5'i üzerinde) */
function aucP(S, x, m, tekrar = 200, tohum = 3) {
  const r = ureteç(tohum), A = []; for (let i = 0; i < S.n; i++) if (m[i] && isFinite(x[i]) && (S.kol.y[i] === 1 || r() < 0.05)) A.push([x[i], S.kol.y[i], S.kol.coin[i]]); A.sort((a, b) => a[0] - b[0]);
  const coinler = [...new Set(A.map((a) => a[2]))], nc = coinler.length, yer = new Map(coinler.map((c, j) => [c, j])); let alt = 0, ust = 0;
  for (let q = 0; q < tekrar; q++) {
    const w = new Float64Array(nc); for (let j = 0; j < nc; j++) w[Math.floor(r() * nc)]++;
    let cn = 0, u = 0, wp = 0, i = 0; while (i < A.length) { let j = i, bp = 0, bn = 0; while (j < A.length && A[j][0] === A[i][0]) { const ww = w[yer.get(A[j][2])]; if (A[j][1] === 1) bp += ww; else bn += ww; j++; } u += bp * (cn + bn / 2); cn += bn; wp += bp; i = j; }
    const a = wp && cn ? u / (wp * cn) : 0.5; if (a <= 0.5) alt++; if (a >= 0.5) ust++;
  }
  return Math.min(1, (2 * (Math.min(alt, ust) + 1)) / (tekrar + 1));
}

if (process.argv[1] && process.argv[1].endsWith('deney.mjs')) {
  mkdirSync(SK, { recursive: true }); const ADAY = {}, SV = { Z: yukle('Z'), V: yukle('V') }; let deneme = 0;
  for (const parca of ['Z', 'V']) {
    const S = SV[parca], mO = maske(S, 'ogr', 0), mD = maske(S, 'dog', 0), tO = taban(S, mO), tD = taban(S, mD), T = [], J = { parca, tabanOgr: tO, tabanDog: tD, d1: [], kurallar: [] };
    T.push(`ALPHA RADAR DENEMELERİ · parça ${parca} · coin ${S.coinler.length} (ayrılmış ${S.coinler.filter((c) => c.ayri).length}) · satır ${S.n}`, `öğrenme: ${tO.n} saat, taban ×2 %${(100 * tO.y).toFixed(2)} · doğrulama: ${tD.n} saat, taban ×2 %${(100 * tD.y).toFixed(2)} (bıçak %${(100 * tD.dd).toFixed(1)})`, '');
    // ---------- D1: tek iz taraması
    const IZ = [...TABAN, ...(parca === 'V' ? VADELI : []), ...YENI];
    for (const a of IZ) { const aO = auc(S, S.kol[a], mO), aD = auc(S, S.kol[a], mD); J.d1.push({ iz: a, yeni: YENI.includes(a), aucOgr: aO, aucDog: aD, p: isFinite(aD) ? aucP(S, S.kol[a], mD) : 1 }); deneme++; }
    const red = new Set(bh(J.d1.map((x) => x.p), 0.1)); J.d1.forEach((x, j) => { x.bh = red.has(j); x.ayakta = x.bh && isFinite(x.aucOgr) && (x.aucOgr - 0.5) * (x.aucDog - 0.5) > 0; });
    T.push('D1 · TEK İZ TARAMASI (AUC: %50 = bilgi yok; ayakta = doğrulamada BH q=0,10 ile anlamlı VE öğrenmeyle aynı yönde)', 'iz             tür    AUC öğr  AUC doğ      p  ayakta');
    for (const x of J.d1.slice().sort((a, b) => Math.abs(b.aucDog - 0.5) - Math.abs(a.aucDog - 0.5))) T.push(`${x.iz.padEnd(14)} ${(x.yeni ? 'yeni' : 'taban').padEnd(5)}  %${(100 * x.aucOgr).toFixed(1).padStart(5)}   %${(100 * x.aucDog).toFixed(1).padStart(5)}  ${x.p.toFixed(3)}  ${x.ayakta ? 'evet' : '-'}`);
    // ---------- kurallar
    const kural = (grup, ad, K, bos = true) => {
      const f = kosulYap(S, K), IO = sinyaller(S, f, mO), ID = sinyaller(S, f, mD), o = { grup, ad, K: K.tip === 'model' ? { tip: 'model', esik: K.esik, modelAd: K.modelAd } : K, ogr: olc(S, IO, tO), dog: olc(S, ID, tD) };
      let n = 0, p = 0; for (let i = 0; i < S.n; i++) if (mD[i]) { if (f(i)) { n++; p += S.kol.y[i]; } } o.dog.alarm = n / tD.n; o.dog.yakalama = p / (tD.y * tD.n);
      if (bos && ID.length >= 20) o.bos = bosModeller(S, ID, mD); J.kurallar.push(o); deneme++; return o;
    };
    kural('taban', 'K1 Uyanan Alpha (sabit 1,5×)', K1);
    for (const pfa of [0.1, 0.05, 0.01]) { const al = +cfarAlfa(pfa).toFixed(3); for (const x of ['cfarCA72', 'cfarOS72', 'cfarGO72', 'cfarSO72', 'kesitZ72']) { kural('D2', `tepe90≤.25 ∧ ${x}≥${al}`, { tip: 'esik', k: [['tepe90', '<=', 0.25], [x, '>=', al]] }); kural('D2', `${x}≥${al}`, { tip: 'esik', k: [[x, '>=', al]] }); } }
    for (const w of [24, 72, 168]) for (const e of ['15', '25']) for (const mn of [0.1, 0.2, 0.3, 0.5]) kural('D3', `mon${w}_${e}≥${mn}`, { tip: 'esik', k: [[`mon${w}_${e}`, '>=', mn]] });
    const A_ = Math.log(0.8 / 0.01); kural('D4', 'sprtLam≥A', { tip: 'esik', k: [['sprtLam', '>=', A_]] }); for (const h of [24, 72, 168]) kural('D4', `SPRT tespiti son ${h} saatte`, { tip: 'esik', k: [['sprtGec', '<=', Math.log1p(h)]] });
    const hm = []; for (let q = 0; q < 5; q++) hm.push(kural('D5', `hmm${q}≥0,5`, { tip: 'esik', k: [['hmm' + q, '>=', 0.5]] }));
    const dYildiz = hm.map((o, q) => [o.ogr.n >= 30 ? o.ogr.kat : -1, q]).sort((a, b) => b[0] - a[0])[0][1]; J.hmmDurum = dYildiz;
    for (const a of ['mfOrt', 'mfEnb', 'mfFark']) kural('D6', `${a}≥öğr%95`, { tip: 'esik', k: [[a, '>=', yuzdelik(S.kol[a], mO, 0.95)]] });
    const dm = yuzdelik(S.kol.dalOran, mO, 0.5); kural('D7', 'K1 ∧ dal oranı yüksek', { tip: 'esik', k: [...K1.k, ['dalOran', '>=', dm]] }); kural('D7', 'K1 ∧ dal oranı düşük', { tip: 'esik', k: [...K1.k, ['dalOran', '<=', dm]] }); deneme--;
    for (const w of CFARW) kural('D8', `cfarOS${w}≥öğr%95`, { tip: 'esik', k: [['cfarOS' + w, '>=', yuzdelik(S.kol['cfarOS' + w], mO, 0.95)]] });
    // ---------- D9: modeller
    const VMS = new Set(['mfOrt', 'mfEnb', 'mfFark', 'hmm0', 'hmm1', 'hmm2', 'hmm3', 'hmm4']), MODELLER = {};
    const takim = { M0: TABAN, M1: [...TABAN, ...YENI], M2: [...TABAN, ...YENI.filter((a) => !VMS.has(a))], ...(parca === 'V' ? { M3: [...TABAN, ...YENI, ...VADELI] } : {}) };
    for (const [ad, AD] of Object.entries(takim)) for (const lam of [1, 5, 20]) {
      const M = modelOgren(S, AD, mO, lam), p = modelPuan(S, M), mad = `${ad}-λ${lam}`; MODELLER[mad] = M; M.aucDog = auc(S, p, mD); M.aucOgr = auc(S, p, mO);
      for (const [q, et] of [[0.99, 'üst %1'], [0.995, 'üst %0,5'], [0.999, 'üst %0,1']]) kural('D9', `${mad} ${et}`, { tip: 'model', model: M, modelAd: mad, esik: yuzdelik(p, mO, q) }); deneme -= 2;
    }
    if (parca === 'Z') { // aktarım: V'de öğrenilen M1 (VADELI izleri olmadan), Z'yi hiç görmeden
      const V = SV.V, mVO = maske(V, 'ogr', 0); for (const lam of [1, 5, 20]) { const M = modelOgren(V, [...TABAN, ...YENI], mVO, lam), p = modelPuan(S, M), mad = `MA-λ${lam}`; MODELLER[mad] = M; M.aucDog = auc(S, p, mD); kural('D9', `${mad} (V→Z aktarım) üst %1`, { tip: 'model', model: M, modelAd: mad, esik: yuzdelik(p, mO, 0.99) }); }
    }
    J.modeller = Object.fromEntries(Object.entries(MODELLER).map(([k, M]) => [k, { AD: M.AD, w: M.w, aucOgr: M.aucOgr, aucDog: M.aucDog, n: M.n, poz: M.poz }]));
    // ---------- D10: birleşimler
    const hkKendi = parca === 'V' ? 'hkV72' : 'hkZB72', hkMd = yuzdelik(S.kol[hkKendi], mO, 0.5), fonE = parca === 'V' ? yuzdelik(S.kol.fonMin7g, mO, 0.2) : NaN;
    for (const pfa of [0.1, 0.05, 0.01]) for (const mn of [0.2, 0.3, 0.5]) {
      const al = +cfarAlfa(pfa).toFixed(3), b1 = [['kesitZ72', '>=', al], ['mon72_15', '>=', mn]], b2 = [...b1, ['hmm' + dYildiz, '>=', 0.5]], b3 = [...b2, [hkKendi, '>=', hkMd]];
      kural('D10', `B1 kesitZ≥${al} ∧ M/N≥${mn}`, { tip: 'esik', k: b1 }); kural('D10', `B2 = B1(${al},${mn}) ∧ hmm${dYildiz}`, { tip: 'esik', k: b2 }); kural('D10', `B3 = B2(${al},${mn}) ∧ ısı`, { tip: 'esik', k: b3 });
      if (parca === 'V') kural('D10', `B4 = B3(${al},${mn}) ∧ fonMin7g düşük`, { tip: 'esik', k: [...b3, ['fonMin7g', '<=', fonE]] });
    }
    // ---------- çoklu test (boş model p'leri üzerinde BH) ve aday seçimi
    const pl = J.kurallar.filter((o) => o.bos).map((o) => Math.max(o.bos.ayniSaat.p, o.bos.ayniCoin.p, 1 / 301)), rd = new Set(bh(pl, 0.1)); J.kurallar.filter((o) => o.bos).forEach((o, j) => { o.bhGecti = rd.has(j); });
    const k1 = J.kurallar[0], uygun = J.kurallar.filter((o) => (o.grup === 'D9' || o.grup === 'D10') && !/^MA-/.test(o.ad) && o.dog.n >= 40 && o.dog.dd <= k1.dog.dd + 0.05).sort((a, b) => b.dog.kat - a.dog.kat), sec = uygun.length && uygun[0].dog.kat > k1.dog.kat ? uygun[0] : k1;
    J.aday = { ad: sec.ad, grup: sec.grup, dog: sec.dog }; ADAY[parca] = { ad: sec.ad, K: sec.K.tip === 'model' ? { tip: 'model', esik: sec.K.esik, modelAd: sec.K.modelAd, model: MODELLER[sec.K.modelAd] } : sec.K };
    // ikincil adaylar (ON_KAYIT · Değişiklik 1; sınavdan ÖNCE eklendi): 2 = bıçak kısıtı olmadan doğrulamada en yüksek kat; 3 = en yalın model (M0-λ5 üst %1)
    const tam = (o) => ({ ad: o.ad, K: o.K.tip === 'model' ? { tip: 'model', esik: o.K.esik, modelAd: o.K.modelAd, model: MODELLER[o.K.modelAd] } : o.K });
    const serbest = J.kurallar.filter((o) => (o.grup === 'D9' || o.grup === 'D10') && !/^MA-/.test(o.ad) && o.dog.n >= 40).sort((a, b) => b.dog.kat - a.dog.kat)[0]; if (serbest && serbest.ad !== sec.ad) ADAY[parca + '2'] = tam(serbest);
    const yalin = J.kurallar.find((o) => o.ad === 'M0-λ5 üst %1'); if (yalin && yalin.ad !== sec.ad && (!serbest || yalin.ad !== serbest.ad)) ADAY[parca + '3'] = tam(yalin);
    J.ikincil = { 2: ADAY[parca + '2'] ? ADAY[parca + '2'].ad : null, 3: ADAY[parca + '3'] ? ADAY[parca + '3'].ad : null };
    if (parca === 'Z') { const ma = J.kurallar.filter((o) => /^MA-/.test(o.ad)).sort((a, b) => b.dog.kat - a.dog.kat)[0]; ADAY.MA = { ad: ma.ad, K: { tip: 'model', esik: ma.K.esik, modelAd: ma.K.modelAd, model: MODELLER[ma.K.modelAd] } }; }
    for (const g of ['taban', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10']) {
      T.push('', `${g} · ÖĞRENME | DOĞRULAMA (boş modeller doğrulamada: p = P(rastgele ≥ gözlenen))`, BASLIK + '   p aynıSaat p aynıCoin  p kesit  alarm%  yakalama%');
      for (const o of J.kurallar.filter((x) => x.grup === g)) { T.push('öğr ' + satirYaz(o.ad, o.ogr)); T.push('DOĞ ' + satirYaz(o.ad, o.dog) + (o.bos ? `   ${o.bos.ayniSaat.p.toFixed(3)}     ${o.bos.ayniCoin.p.toFixed(3)}     ${o.bos.kesit.p.toFixed(3)}` : '                               ') + `  ${(100 * o.dog.alarm).toFixed(2).padStart(6)}  ${(100 * o.dog.yakalama).toFixed(1).padStart(6)}${o.bhGecti ? '  BH✓' : ''}`); }
    }
    T.push('', `İkincil adaylar: 2 = ${J.ikincil[2] || '-'} · 3 = ${J.ikincil[3] || '-'}`);
    T.push('', `HMM d* = ${dYildiz} · ADAY-${parca}: ${sec.ad} (doğrulama: ${sec.dog.n} sinyal, kat ${sec.dog.kat.toFixed(2)}×, bıçak %${(100 * sec.dog.dd).toFixed(0)}; K1: ${k1.dog.n} sinyal, kat ${k1.dog.kat.toFixed(2)}×, bıçak %${(100 * k1.dog.dd).toFixed(0)})`);
    writeFileSync(join(SK, `deney_${parca}.txt`), T.join('\n') + '\n'); writeFileSync(join(SK, `deney_${parca}.json`), JSON.stringify(J)); console.log(T.slice(0, 2).join('\n')); console.log(T[T.length - 1]);
  }
  writeFileSync(join(SK, 'aday.json'), JSON.stringify({ zaman: new Date().toISOString(), deneme, ...ADAY })); console.log('deneme sayısı', deneme);
}
