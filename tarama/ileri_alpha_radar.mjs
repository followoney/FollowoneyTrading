// ALPHA RADAR · GÖLGE İLERİ KAYIT (zincir üstü Alpha coinleri; Ateşleme ve PRO defterlerinden AYRI, onlara dokunmaz)
// belgeler/muhurler/on_kayit_v5_oneri.json içindeki dondurulmuş kurallar, mühürden SONRA kapanan saatlerde vadelisi olmayan bütün
// "dipte bekleyen" Alpha coinlerine uygulanır:
//   AR-K1 : K1 Uyanan Alpha (tepe90 ≤ 0,25 ∧ 72 saatlik hacim ≥ 1,5 × 30 günlük medyan) — değiştirilmeden
//   AR-M  : taban izlerle lojistik puan (M0-λ5), öğrenme döneminin üst %1 eşiği
// Kural başına aynı coinde 7 gün soğuma; kayıtlar zincirli parmak iziyle eklenir; eski kayıtlar her koşuda yeniden üretilmeli
// (tutmazsa silinmez, 'uyumsuz'). 14 gün dolunca sonuç yazılır. Verisi biten (kapanan) coinin açık sinyali eldeki mumlarla kapatılır
// ve 'eksik' işaretlenir. Hipotez kararı, eşik sayıya ilk ulaşınca BİR KEZ. Gerçek emir yok; yalnız kamuya açık veri okunur.
// KENDİLİĞİNDEN BAŞLAMAZ: defter yoksa mühür ancak proje sahibinin açık komutuyla vurulur:
//   node tarama/ileri_alpha_radar.mjs --muhurle      (bir kez; öneri dosyası o andaki haliyle dondurulur)
//   node tarama/ileri_alpha_radar.mjs [--surekli]    (sonraki koşular)
// Gereken veri: veri/alpha (veri_alpha.mjs) ve veri/patlama (liste.json + BTCUSDT + Alpha kontratlarının mumları).
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { KOK } from './ortak.mjs';
import { diptenSatirlar, islemE } from './dipten_oz.mjs';
import { alphaCoinler, coinOku, metaYap, alphaBaglam } from './alpha_evren.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), S1 = 3600, SOG = 7 * 86400, GUN = 86400;
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
/** dondurulmuş lojistik modelin puanı: izler öğrenme yüzdeliklerine kırpılır, ölçeklenir (NaN → 0), ağırlıklarla toplanır */
export function modelPuanla(M, x) { let s = M.w[0]; for (let q = 0; q < M.AD.length; q++) { const o = M.olcek[M.AD[q]], v = x[M.AD[q]]; s += M.w[q + 1] * (o.bos || !isFinite(v) ? 0 : (Math.min(o.ust, Math.max(o.alt, v)) - o.mu) / o.sd); } return s; }
/** kural koşulu: { tip: 'esik', k: [[iz, '<=' | '>=', değer], …] } ya da { tip: 'model', model, esik } → { gecti, p } */
export function kuralBak(K, x) { if (K.tip === 'model') { const p = modelPuanla(K.model, x); return { gecti: p >= K.esik, p }; } for (const [a, op, v] of K.k) if (!(op === '>=' ? x[a] >= v : x[a] <= v)) return { gecti: false, p: NaN }; return { gecti: true, p: NaN }; }
/** bir sinyalin sonucu (yalnız i'den sonraki mumlar): 14 gün dolduysa ya da coinin verisi bittiyse 'sonuc', yoksa 'acik' */
export function sinyalSonucu(D, i, veriBitti) {
  const son = D.say - 1, tam = i + 336 <= son; let tp = -Infinity, dp = Infinity, dd = 0, ddK = false;
  for (let q = i + 1; q <= Math.min(son, i + 336); q++) { tp = Math.max(tp, D.h[q]); dp = Math.min(dp, D.l[q]); if (!ddK) { if (D.l[q] <= 0.7 * D.c[i]) { dd = 1; ddK = true; } else if (D.h[q] >= 1.5 * D.c[i]) ddK = true; } }
  const kat = isFinite(tp) ? tp / D.c[i] : 1, dip = isFinite(dp) ? dp / D.c[i] : 1;
  if (tam || veriBitti) return { sonuc: { y: kat >= 2 ? 1 : 0, dd, E: i + 1 <= son ? islemE(D, i) : -0.003, kat, dip, ...(tam ? {} : { eksik: true }) } };
  return { acik: { tepe: kat, dip, simdi: D.c[son] / D.c[i], saat: son - i } };
}
const zincirIz = (r) => sha([r.onceki, r.kod, r.s, r.t, r.c, r.p, r.eklenme].join('|'));
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const tst = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (S) => { const G = new Map(); for (const { t, v } of S) { const w = Math.floor(t / 604800), g = G.get(w) || [0, 0]; g[0] += v; g[1]++; G.set(w, g); } return tst([...G.values()].map((g) => g[0] / g[1])); };
const kodIzi = () => sha(['ortak.mjs', 'dipten_oz.mjs', 'alpha_evren.mjs', 'ileri_alpha_radar.mjs'].map((f) => readFileSync(join(BU, f), 'utf8')).join('\n'));

async function kos(muhurle) {
  // yalnız deneme için: ILERI_DIZIN başka klasöre yazdırır, ILERI_GERI_GUN mührü geriye alır, ILERI_VERISIZ veri indirmeyi atlar
  const GERI = +process.env.ILERI_GERI_GUN || 0, IK = process.env.ILERI_DIZIN || join(KOK, '..', 'defterler', 'alpha_radar'), DF = join(IK, 'defter.json');
  const OF = join(BU, '..', 'belgeler', 'muhurler', 'on_kayit_v5_oneri.json'), OKham = readFileSync(OF, 'utf8'), ON = JSON.parse(OKham), KURAL = ON.kurallar;
  const simdi = Math.floor(Date.now() / 1000), t0 = Date.now(); let D;
  if (existsSync(DF)) D = JSON.parse(readFileSync(DF, 'utf8'));
  else if (!muhurle) { console.log('Gölge defter henüz mühürlenmemiş. Öneri dosyası: belgeler/muhurler/on_kayit_v5_oneri.json\nProje sahibi onaylıyorsa bir kez: node tarama/ileri_alpha_radar.mjs --muhurle'); return; }
  if (!process.env.ILERI_VERISIZ) { try { execFileSync(process.execPath, [join(BU, 'veri_alpha.mjs')], { stdio: 'ignore', timeout: 50 * 60000 }); } catch (e) { console.log('uyarı: Alpha mumları güncellenemedi'); } }
  if (!D) { mkdirSync(IK, { recursive: true }); const muhur = { zaman: simdi, basT: Math.floor(simdi / S1) * S1 - GERI * GUN, ...(GERI ? { deneme: true } : {}), oneriIz: sha(OKham), kodIz: kodIzi(), hipotezler: ON.hipotezler, not: 'Mühür: kurallar, model, eşikler ve ileri hipotezler bu andan önce donduruldu; yalnız açılış saati basT ve sonrası sayılır.' }; D = { surum: 1, muhur, muhurIz: sha(JSON.stringify(muhur)), kayitlar: [], kararlar: {}, kosular: [], sonIslenen: 0 }; console.log('MÜHÜR vuruldu:', tarih(simdi), 'UTC'); }
  if (sha(JSON.stringify(D.muhur)) !== D.muhurIz || sha(OKham) !== D.muhur.oneriIz) { console.log('DUR: mühür ya da öneri dosyası değişmiş; defter korunuyor.'); return; }
  let b = D.muhurIz; for (const r of D.kayitlar) { if (r.onceki !== b || r.iz !== zincirIz(r)) { console.log('DUR: zincir bozuk (kayıt ' + r.no + ')'); return; } b = r.iz; }
  // evren: mumu olan bütün Alpha coinleri (bağlam için vadelisi olanlar dahil); sinyal yalnız zincir üstü (Z) coinlerde
  const C = []; for (const k of alphaCoinler()) { const X = coinOku(k); if (X && X.say >= 24 * 45) C.push({ k, D: X }); }
  const B = alphaBaglam(C), basT = D.muhur.basT, taban = { n: 0, y: 0 }, YM = new Map(); let enSon = 0, evren = 0;
  for (const { k, D: X } of C) {
    if (k.parca !== 'Z') continue; evren++; const m = metaYap(k, X), son = X.t[X.say - 1], veriBitti = k.kapali || son < simdi - 3 * GUN, sog = KURAL.map(() => -Infinity); enSon = Math.max(enSon, son);
    // soğuma mühürden önceki sinyalleri de sayar (dönem başından hemen önceki sinyal de soğutur); kayıt yalnız basT ve sonrası
    diptenSatirlar(m, X, B, (i, x, e) => {
      const t = X.t[i]; if (t >= basT && isFinite(e.y)) { taban.n++; taban.y += e.y; }
      KURAL.forEach((kr, j) => { if (t - sog[j] < SOG) return; const { gecti, p } = kuralBak(kr.K, x); if (!gecti) return; sog[j] = t; if (t < basT) return; YM.set(kr.kod + '|' + k.s + '|' + t, { kod: kr.kod, s: k.s, ad: k.ad, t, c: X.c[i], p, ...sinyalSonucu(X, i, veriBitti) }); });
    }, (t) => t >= basT - SOG);
  }
  let kapanan = 0, uyumsuz = 0, eklenen = 0;
  for (const r of D.kayitlar) { if (r.uyumsuz) continue; const y = YM.get(r.kod + '|' + r.s + '|' + r.t); if (!y || Math.abs(y.c - r.c) > 1e-9 * r.c) { r.uyumsuz = { zaman: simdi, neden: y ? 'fiyat farklı' : 'yeniden üretilemedi' }; uyumsuz++; continue; } YM.delete(r.kod + '|' + r.s + '|' + r.t); if (r.sonuc) continue; if (y.sonuc) { r.sonuc = y.sonuc; delete r.acik; kapanan++; } else r.acik = y.acik; }
  for (const y of [...YM.values()].sort((a, b2) => a.t - b2.t || (a.kod < b2.kod ? -1 : 1) || (a.s < b2.s ? -1 : 1))) {
    const onceki = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz, r = { no: D.kayitlar.length + 1, kod: y.kod, s: y.s, ad: y.ad, t: y.t, c: y.c, p: isFinite(y.p) ? +y.p.toFixed(6) : null, eklenme: simdi, gecikmeDk: Math.round((simdi - (y.t + S1)) / 60), onceki };
    r.iz = zincirIz(r); if (y.sonuc) { r.sonuc = y.sonuc; kapanan++; } else r.acik = y.acik; D.kayitlar.push(r); eklenen++;
  }
  D.sonIslenen = Math.max(D.sonIslenen, enSon);
  const ileriTaban = taban.n ? taban.y / taban.n : NaN, G = D.kayitlar.filter((r) => !r.uyumsuz);
  for (const [id, h] of Object.entries(D.muhur.hipotezler)) {
    if (!h || !h.kural || D.kararlar[id]) continue; const S = G.filter((r) => r.kod === h.kural && r.sonuc).sort((a, b2) => a.t - b2.t); if (S.length < h.n) continue;
    const Q = S.slice(0, h.n), is = Q.filter((r) => r.sonuc.y).length / h.n, E = ort(Q.map((r) => r.sonuc.E)), Et = haftaT(Q.map((r) => ({ t: r.t, v: r.sonuc.E }))), bc = Q.filter((r) => r.sonuc.dd).length / h.n;
    const gecti = h.olcut === 'kar' ? E > 0 && Et >= 2 : h.olcut === 'isabet' ? is >= h.esik * ileriTaban : bc <= h.esik;
    D.kararlar[id] = { zaman: simdi, n: h.n, isabet: is, taban: ileriTaban, E, Et, bicak: bc, sonuc: gecti ? 'GEÇTİ' : 'GEÇMEDİ' };
  }
  const bas = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz, sure = Math.round((Date.now() - t0) / 1000);
  D.kosular.push({ zaman: simdi, kodIz: kodIzi(), sure, eklenen, kapanan, uyumsuz, bas, evren }); if (D.kosular.length > 2000) D.kosular.splice(0, D.kosular.length - 2000);
  writeFileSync(DF + '.yeni', JSON.stringify(D)); renameSync(DF + '.yeni', DF);
  appendFileSync(join(IK, 'zincir.txt'), `${new Date(simdi * 1000).toISOString()} kayıt ${D.kayitlar.length} baş ${bas}\n`);
  const T = [`ALPHA RADAR · GÖLGE İLERİ KAYIT · mühür ${tarih(D.muhur.zaman)} UTC · son koşu ${tarih(simdi)} UTC · son kapanan saat ${tarih(D.sonIslenen + S1)} UTC`,
    `öneri izi ${D.muhur.oneriIz} · zincir başı ${bas} · bu koşu: ${eklenen} yeni, ${kapanan} sonuçlandı, ${uyumsuz} uyumsuz · ${evren} zincir üstü coin · ${sure} sn`,
    taban.n ? `İleri taban (dipte bekleyen saatler): 14 günde ×2 %${(100 * ileriTaban).toFixed(2)} (${taban.n} saat)` : 'İleri taban: henüz 14 günü dolan saat yok.', '', 'kural   sinyal  sonuçlanan  ×2      bıçak   E ort    haftaT  açık'];
  for (const k of KURAL) { const K = G.filter((r) => r.kod === k.kod), S = K.filter((r) => r.sonuc), n = S.length; T.push(`${k.kod.padEnd(7)} ${String(K.length).padStart(6)} ${String(n).padStart(11)}  ${n ? '%' + (100 * S.filter((r) => r.sonuc.y).length / n).toFixed(1) : '-'}   ${n ? '%' + (100 * S.filter((r) => r.sonuc.dd).length / n).toFixed(0) : '-'}   ${n ? (100 * ort(S.map((r) => r.sonuc.E))).toFixed(1) + '%' : '-'}   ${n ? haftaT(S.map((r) => ({ t: r.t, v: r.sonuc.E }))).toFixed(2) : '-'}   ${K.filter((r) => r.acik).length}`); }
  T.push('', 'ÖNERİLEN İLERİ HİPOTEZLER (mühürle birlikte donduruldu):'); for (const [id, h] of Object.entries(D.muhur.hipotezler)) { if (!h || !h.kural) continue; const k = D.kararlar[id], n = G.filter((r) => r.kod === h.kural && r.sonuc).length; T.push(`  ${id} ${h.metin}`, `     ${k ? 'KARAR ' + tarih(k.zaman) + ': ' + k.sonuc : 'karar bekliyor: ' + Math.min(n, h.n) + '/' + h.n}`); }
  T.push('', 'AÇIK SİNYALLER:'); for (const r of G.filter((r) => r.acik).sort((a, b2) => b2.t - a.t).slice(0, 40)) T.push(`  ${tarih(r.t + S1)} ${r.kod} ${String(r.ad).padEnd(12)} ${r.s.padEnd(11)} giriş ${r.c.toPrecision(5)} · şimdi ${(100 * (r.acik.simdi - 1)).toFixed(1)}% · tepe ${(100 * (r.acik.tepe - 1)).toFixed(1)}% · dip ${(100 * (r.acik.dip - 1)).toFixed(1)}% · ${r.acik.saat} sa`);
  writeFileSync(join(IK, 'karne.txt'), T.join('\n') + '\n'); console.log(T.slice(0, 3).join('\n'));
}
if (process.argv[1] && process.argv[1].endsWith('ileri_alpha_radar.mjs')) {
  if (process.argv.includes('--surekli')) {
    console.log('sürekli kip: her saat başından 20 dakika sonra (öteki defterlerin indirmesiyle çakışmasın). Durdurmak: Ctrl+C');
    for (;;) { try { await kos(false); } catch (e) { console.log('koşu hatası:', (e && e.stack) || e); } const ms = 3600000 - (Date.now() % 3600000) + 1200000; console.log(`sonraki koşu ${new Date(Date.now() + ms).toISOString().slice(11, 16)} UTC\n`); await bekle(ms); }
  } else await kos(process.argv.includes('--muhurle'));
}
