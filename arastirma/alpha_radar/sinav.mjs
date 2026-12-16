// ALPHA RADAR — adayların ayrıntılı incelemesi ve TEK SINAV.
//   node arastirma/alpha_radar/sinav.mjs dogrulama → adaylar doğrulamada: sağlamlık (D11), dilimler, kırmızı takım (ayrılmış coinlere bakmaz)
//   node arastirma/alpha_radar/sinav.mjs sinav     → S-A (ayrılmış coinler, 2026-01-01 →), S-B (taze dönem), S-C (ikinci bakış). BİR KEZ:
//                                                    her koşu sonuc/sinav_kayit.json'a eklenir (silinmez).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { yukle, maske, taban, sinyaller, olc, satirYaz, BASLIK, bosModeller, haftaT, modelPuan, yuzdelik, tstat } from './sinav_motoru.mjs';
import { SK, K1, kosulYap } from './deney.mjs';
import { T0 } from './ozellik.mjs';
const KIP = process.argv[2] || 'dogrulama', AD = JSON.parse(readFileSync(join(SK, 'aday.json'), 'utf8'));
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), yz = (x, d = 1) => (isFinite(x) ? (100 * x).toFixed(d) + '%' : '-');
const ceyrek = (t) => { const d = new Date((t * 3600 + T0) * 1000); return d.getUTCFullYear() + '-Ç' + (Math.floor(d.getUTCMonth() / 3) + 1); };
/** bir sinyal kümesinin dilimleri ve kırmızı takım ölçüleri */
function ayrinti(S, I, m, tb) {
  const k = S.kol, T = [], J = {}, grup = (ad, f) => { const G = new Map(); for (const i of I) { const a = f(i); if (!G.has(a)) G.set(a, []); G.get(a).push(i); } const O = [...G.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([a, X]) => ({ ad: a, n: X.length, y: ort(X.map((i) => k.y[i])), E: ort(X.map((i) => k.E[i])), dd: ort(X.map((i) => k.dd[i])) })); J[ad] = O; T.push(`  ${ad}: ` + O.map((o) => `${o.ad} n=${o.n} ×2 ${yz(o.y)} E ${yz(o.E)}`).join(' · ')); };
  if (!I.length) return { T: ['  (sinyal yok)'], J };
  grup('çeyrek', (i) => ceyrek(k.t[i])); grup('BTC rejimi', (i) => (k.btc72[i] > 0.05 ? '1 yükseliş' : k.btc72[i] < -0.05 ? '3 düşüş' : '2 yatay'));
  const ls = I.map((i) => k.llik[i]).sort((a, b) => a - b), l1 = ls[Math.floor(ls.length / 3)], l2 = ls[Math.floor((2 * ls.length) / 3)]; grup('likidite', (i) => (k.llik[i] < l1 ? '1 sığ' : k.llik[i] < l2 ? '2 orta' : '3 derin'));
  if (S.parca === 'Z') grup('zincir', (i) => (S.coinler[k.coin[i]].zincir === 'BSC' ? 'BSC' : 'diğer')); grup('coin durumu', (i) => (S.coinler[k.coin[i]].kapali ? 'kapalı' : 'açık'));
  const sE = I.slice().sort((a, b) => k.E[b] - k.E[a]), kalan = sE.slice(5), sK = I.slice().sort((a, b) => k.kat[b] - k.kat[a]).slice(5); J.eniyi5 = { E: ort(kalan.map((i) => k.E[i])), Et: haftaT(S, kalan), y: ort(sK.map((i) => k.y[i])) };
  T.push(`  en iyi 5 olay çıkarılınca: ×2 ${yz(J.eniyi5.y)} (${(J.eniyi5.y / tb.y).toFixed(2)}×) · E ${yz(J.eniyi5.E)} · haftaT ${isFinite(J.eniyi5.Et) ? J.eniyi5.Et.toFixed(2) : '-'}`);
  const cs = new Map(); for (const i of I) cs.set(k.coin[i], (cs.get(k.coin[i]) || 0) + 1); const enCok = [...cs.entries()].sort((a, b) => b[1] - a[1])[0], kz = new Map(); for (const i of I) if (k.y[i]) kz.set(k.coin[i], (kz.get(k.coin[i]) || 0) + 1);
  J.yogunluk = { coin: cs.size, enCokPay: enCok[1] / I.length, kazananCoin: kz.size }; T.push(`  yoğunlaşma: ${cs.size} coin; en çok sinyal veren coinin payı ${yz(J.yogunluk.enCokPay, 0)}; ×2 olan sinyaller ${kz.size} ayrı coinde`);
  const ts = I.map((i) => k.t[i]).sort((a, b) => a - b); let es = 0; for (let j = 0; j < ts.length; j++) if ((j && ts[j] - ts[j - 1] <= 24) || (j + 1 < ts.length && ts[j + 1] - ts[j] <= 24)) es++; const hf = new Map(); for (const i of I) { const w = Math.floor(k.t[i] / 168); hf.set(w, (hf.get(w) || 0) + 1); }
  J.eszaman = { pay24: es / I.length, hafta: hf.size, enYogunHafta: Math.max(...hf.values()) / I.length }; T.push(`  eşzamanlılık: sinyallerin ${yz(J.eszaman.pay24, 0)}'ünün 24 saat içinde başka bir sinyali var; ${hf.size} ayrı hafta; en yoğun hafta sinyallerin ${yz(J.eszaman.enYogunHafta, 0)}'i`);
  J.maliyet = [0, 0.01, 0.03, 0.06].map((ek) => { const G = new Map(); for (const i of I) { const w = Math.floor(k.t[i] / 168), g = G.get(w) || [0, 0]; g[0] += k.E1[i] - ek; g[1]++; G.set(w, g); } return { ek, E: ort(I.map((i) => k.E1[i] - ek)), t: tstat([...G.values()].map((g) => g[0] / g[1])) }; });
  T.push('  uygulanabilirlik (1 saat gecikmeli giriş + ek gidiş-dönüş maliyet): ' + J.maliyet.map((o) => `+${yz(o.ek, 0)} → E ${yz(o.E)} t ${isFinite(o.t) ? o.t.toFixed(2) : '-'}`).join(' · '));
  const b = I.length >= 20 ? bosModeller(S, I, m) : null; J.bos = b; if (b) T.push(`  boş modeller (rastgele seçimin ×2 oranı; p = P(rastgele ≥ gözlenen ${yz(b.goz)})): aynı saat rastgele coin ${yz(b.ayniSaat.ort)} p=${b.ayniSaat.p.toFixed(3)} · aynı coin rastgele saat ${yz(b.ayniCoin.ort)} p=${b.ayniCoin.p.toFixed(3)} · aynı likidite×oynaklık ${yz(b.kesit.ort)} p=${b.kesit.p.toFixed(3)} · hafta içi karıştırma ${yz(b.haftaKar.ort)} p=${b.haftaKar.p.toFixed(3)}`);
  return { T, J };
}
const SV = { Z: yukle('Z'), V: yukle('V') }, CIK = [], JS = { kip: KIP, zaman: new Date().toISOString(), sonuc: [] };
/** adayların listesi (parça başına): K1, asıl aday, ikincil adaylar, aktarım */
const adaylar = (p) => [['K1', { ad: 'K1 Uyanan Alpha', K: K1 }], ['ADAY', AD[p]], ...(AD[p + '2'] ? [['ADAY2', AD[p + '2']]] : []), ...(AD[p + '3'] ? [['ADAY3', AD[p + '3']]] : []), ...(p === 'Z' && AD.MA ? [['MA', AD.MA]] : [])];
if (KIP === 'dogrulama') {
  for (const p of ['Z', 'V']) {
    const S = SV[p], mO = maske(S, 'ogr', 0), mD = maske(S, 'dog', 0), tD = taban(S, mD); CIK.push(`\n===== ${p} · DOĞRULAMA (ayrılmamış coinler) · taban ×2 ${yz(tD.y, 2)} · bıçak ${yz(tD.dd)} =====`, BASLIK);
    for (const [rol, A] of adaylar(p)) {
      const I = sinyaller(S, kosulYap(S, A.K), mD), o = olc(S, I, tD); CIK.push(satirYaz(`${rol}: ${A.ad}`.slice(0, 34), o)); const a = ayrinti(S, I, mD, tD); CIK.push(...a.T); JS.sonuc.push({ parca: p, rol, ad: A.ad, olc: o, ...a.J });
      // D11: eşik ±%20
      const D11 = []; if (A.K.tip === 'model') { const pu = modelPuan(S, A.K.model); let q0 = 0; for (let i = 0; i < S.n; i++) if (mO[i] && pu[i] >= A.K.esik) q0++; q0 /= mO.reduce((s, x) => s + x, 0); for (const c of [0.8, 1.2]) { const e = yuzdelik(pu, mO, 1 - q0 * c), II = sinyaller(S, (i) => pu[i] >= e, mD); D11.push([`üst dilim ×${c}`, olc(S, II, tD)]); } }
      else for (let j = 0; j < A.K.k.length; j++) for (const c of [0.8, 1.2]) { const K = { tip: 'esik', k: A.K.k.map((x, q) => (q === j ? [x[0], x[1], x[2] * c] : x)) }; D11.push([`${A.K.k[j][0]} ×${c}`, olc(S, sinyaller(S, kosulYap(S, K), mD), tD)]); }
      CIK.push('  sağlamlık (eşik ±%20): ' + D11.map(([ad, x]) => `${ad} → n=${x.n} kat ${x.n ? x.kat.toFixed(2) : '-'}× E ${yz(x.E)}`).join(' · ')); JS.sonuc[JS.sonuc.length - 1].d11 = D11.map(([ad, x]) => ({ ad, ...x }));
    }
  }
  writeFileSync(join(SK, 'dogrulama_ayrinti.txt'), CIK.join('\n') + '\n'); writeFileSync(join(SK, 'dogrulama_ayrinti.json'), JSON.stringify(JS)); console.log(CIK.join('\n'));
} else {
  const KF = join(SK, 'sinav_kayit.json'), KY = existsSync(KF) ? JSON.parse(readFileSync(KF, 'utf8')) : [];
  for (const p of ['Z', 'V']) {
    const S = SV[p];
    for (const [kume, m, acik] of [['S-A', maske(S, 'sonra', 1), 'ayrılmış coinler, 2026-01-01 → son (ASIL)'], ['S-B', maske(S, 'taze', null), 'taze dönem 2026-11-16 →, bütün coinler'], ['S-C', maske(S, 'iki', 0), 'ikinci bakış 2026-06-01 → 11-15, ayrılmamış coinler']]) {
      const tb = taban(S, m); CIK.push(`\n===== ${p} · ${kume} · ${acik} · ${tb.n} saat · taban ×2 ${yz(tb.y, 2)} · bıçak ${yz(tb.dd)} =====`, BASLIK);
      for (const [rol, A] of adaylar(p)) { const I = sinyaller(S, kosulYap(S, A.K), m), o = olc(S, I, tb); CIK.push(satirYaz(`${rol}: ${A.ad}`.slice(0, 34), o)); const a = ayrinti(S, I, m, tb); if (kume === 'S-A' || rol !== 'K1') CIK.push(...a.T); JS.sonuc.push({ parca: p, kume, rol, ad: A.ad, taban: tb, olc: o, ...a.J }); }
    }
  }
  KY.push({ zaman: JS.zaman, ozet: JS.sonuc.map((x) => ({ parca: x.parca, kume: x.kume, rol: x.rol, ad: x.ad, n: x.olc.n, kat: x.olc.kat, dd: x.olc.dd, E: x.olc.E, Et: x.olc.Et })) }); writeFileSync(KF, JSON.stringify(KY, null, 1));
  writeFileSync(join(SK, 'sinav.txt'), `ALPHA RADAR · TEK SINAV · ${JS.zaman} · koşu no ${KY.length}\n` + CIK.join('\n') + '\n'); writeFileSync(join(SK, 'sinav.json'), JSON.stringify(JS)); console.log(CIK.join('\n'));
}
