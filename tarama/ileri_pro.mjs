// UYANAN ALPHA PRO · İLERİYE KAYIT (mühürlü defter, Ateşleme defterinden ayrı)
// Dondurulmuş PRO modeli (on_kayit_pro.json) mühürden SONRA kapanan saatlerde: dipte bekleyen bütün vadeli kontratlar puanlanır,
// PRO-A (öğrenme puanlarının üst %0,1'i) ve PRO-B (üst %0,5) sinyalleri, kural başına aynı kontratta 7 gün soğumayla deftere zincirli
// parmak iziyle eklenir. Eski kayıtlar her koşuda yeniden üretilmeli (tutmazsa silinmez, 'uyumsuz'). 14 gün dolunca sonuç yazılır:
// ×2 oldu mu, +%50'den önce −%30 (düşen bıçak), E işlemi (+%100 / −%30 / 14 gün, maliyet %0,3). Karar, eşik sayıya ilk ulaşınca BİR KEZ.
// Fonlama: adaylarda (puanı üst %1'e girenler) koşu başında tazelenir. Gerçek emir yok.
// Kullanım: node tarama/ileri_pro.mjs [--surekli]
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setPriority, constants } from 'node:os';
import { KOK, liste } from './ortak.mjs';
import { diptenBaglam, diptenSatirlar, islemE, okuHam } from './dipten_oz.mjs';
import { proHazirla, proIzler, proPuan } from './pro_oz.mjs';
// yalnız deneme için: ILERI_DIZIN başka klasöre yazdırır, ILERI_GERI_GUN mührü geriye alır
const GERI = +process.env.ILERI_GERI_GUN || 0;
const BU = dirname(fileURLToPath(import.meta.url)), IK = process.env.ILERI_DIZIN || join(KOK, '..', 'defterler', 'pro'), DF = join(IK, 'defter.json'), S1 = 3600, SOG = 7 * 86400;
mkdirSync(IK, { recursive: true });
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const OKham = readFileSync(join(BU, '..', 'belgeler', 'muhurler', 'on_kayit_pro.json'), 'utf8'), M = JSON.parse(OKham).model;
const KURAL = [{ kod: 'PRO-A', q: '0.999' }, { kod: 'PRO-B', q: '0.995' }];
const HIPOTEZ = {
  I1: { kural: 'PRO-A', n: 100, olcut: 'kar', metin: 'PRO-A sinyallerinde E işlemi (kapanıştan giriş, +%100 hedef / −%30 stop / 14 gün, maliyet %0,3) ortalaması > 0 VE haftaya öbekli t ≥ 2.' },
  I2: { kural: 'PRO-A', n: 60, olcut: 'isabet', metin: 'PRO-A sinyallerinde 14 günde ×2 oranı ≥ 4 × ileri taban (mühürden sonraki bütün dipte bekleyen saatler).' },
  I3: { kural: 'PRO-A', n: 60, olcut: 'bicak', metin: 'PRO-A sinyallerinde düşen bıçak (+%50\'den önce −%30) oranı ≤ %30 (ikinci bakışta %21).' },
  kural: 'Her hipotezin kararı, o kuralda zaman sırasıyla ilk n sinyal sonuçlandığında BİR KEZ verilir. Mühürden sonra model, eşik ve kurallar değişmez.',
};
const kodIzi = () => sha(['ortak.mjs', 'dipten_oz.mjs', 'pro_oz.mjs', 'ileri_pro.mjs'].map((f) => readFileSync(join(BU, f), 'utf8')).join('\n'));
const zincirIz = (r) => sha([r.onceki, r.kod, r.s, r.t, r.c, r.p, r.eklenme].join('|'));
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const tst = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
const haftaT = (S) => { const G = new Map(); for (const { t, v } of S) { const w = Math.floor(t / 604800), g = G.get(w) || [0, 0]; g[0] += v; g[1]++; G.set(w, g); } return tst([...G.values()].map((g) => g[0] / g[1])); };
async function fonTazele(S) {
  const al = async (u) => { for (let d = 0; d < 5; d++) { try { const r = await fetch(u); if (r.status === 429 || r.status === 418) { await bekle(70000); continue; } const j = await r.json(); return Array.isArray(j) ? j : []; } catch (e) { await bekle(3000); } } return []; };
  for (const s of S) {
    const f = join(KOK, 'fon', s + '.json'), F = new Map(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []); let bas = F.size ? Math.max(...F.keys()) * 1000 + 1 : Date.now() - 730 * 86400000;
    for (;;) { const j = await al(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${s}&startTime=${bas}&limit=1000`); await bekle(650); if (!j.length) break; for (const x of j) F.set(Math.floor(x.fundingTime / 1000), +x.fundingRate); if (j.length < 1000) break; bas = j[j.length - 1].fundingTime + 1; }
    writeFileSync(f, JSON.stringify([...F.entries()].sort((a, b) => a[0] - b[0])));
  }
}
/** bir kontratın mühürden bu yana saatleri: puan, sinyaller (soğumalı), sonuçlar; taban sayımı */
function kontrat(m, B, basT, simdi) {
  const D = okuHam(m.s); if (!D) return null; const ctx = proHazirla(D), sog = KURAL.map(() => -Infinity), SIN = [], taban = { n: 0, y: 0 }; let enY = 0;
  diptenSatirlar(m, D, B, (i, x, e) => {
    const yz = proIzler(m, D, ctx, B.POMPA, i); if (!yz) return; const p = proPuan(M, { ...x, ...yz }); enY = Math.max(enY, p);
    if (isFinite(e.y)) { taban.n++; taban.y += e.y; }
    KURAL.forEach((k, j) => {
      if (p < M.esik[k.q].up || D.t[i] - sog[j] < SOG) return; sog[j] = D.t[i];
      const son = D.say - 1, bitti = i + 336 <= son; let tp = -Infinity, dp = Infinity, dd = 0, ddK = false; for (let q = i + 1; q <= Math.min(son, i + 336); q++) { tp = Math.max(tp, D.h[q]); dp = Math.min(dp, D.l[q]); if (!ddK) { if (D.l[q] <= 0.7 * D.c[i]) { dd = 1; ddK = true; } else if (D.h[q] >= 1.5 * D.c[i]) ddK = true; } }
      const g = { tepe: isFinite(tp) ? tp / D.c[i] : NaN, dip: isFinite(dp) ? dp / D.c[i] : NaN, simdi: D.c[son] / D.c[i], saat: son - i };
      SIN.push({ kod: k.kod, s: m.s, t: D.t[i], c: D.c[i], p, ...(bitti ? { sonuc: { y: tp >= 2 * D.c[i] ? 1 : 0, dd, E: islemE(D, i), kat: tp / D.c[i], dip: g.dip } } : { acik: g }) });
    });
  }, (t) => t >= basT);
  return { SIN, enY, son: D.t[D.say - 1], taban };
}
async function kos() {
  const simdi = Math.floor(Date.now() / 1000), t0 = Date.now();
  try { execFileSync(process.execPath, [join(BU, 'veri_patlama.mjs')], { stdio: 'ignore', timeout: 25 * 60000 }); } catch (e) { console.log('uyarı: mumlar güncellenemedi'); }
  let D;
  if (existsSync(DF)) D = JSON.parse(readFileSync(DF, 'utf8'));
  else { const muhur = { zaman: simdi, basT: Math.floor(simdi / S1) * S1 - GERI * 86400, ...(GERI ? { deneme: true } : {}), proIz: sha(OKham), kodIz: kodIzi(), hipotezler: HIPOTEZ, not: 'Mühür: PRO modeli, eşikler, kurallar ve ileri hipotezler bu andan önce donduruldu; yalnız açılış saati basT ve sonrası sayılır.' }; D = { surum: 1, muhur, muhurIz: sha(JSON.stringify(muhur)), kayitlar: [], kararlar: {}, kosular: [], sonIslenen: 0 }; console.log('MÜHÜR vuruldu:', tarih(simdi), 'UTC'); }
  if (sha(JSON.stringify(D.muhur)) !== D.muhurIz || sha(OKham) !== D.muhur.proIz) { console.log('DUR: mühür ya da model dosyası değişmiş; defter korunuyor.'); return; }
  let b = D.muhurIz; for (const r of D.kayitlar) { if (r.onceki !== b || r.iz !== zincirIz(r)) { console.log('DUR: zincir bozuk (kayıt ' + r.no + ')'); return; } b = r.iz; }
  const L = liste(), B = diptenBaglam(L), basT = D.muhur.basT, taban = { n: 0, y: 0 }, aday = [];
  // 1. geçiş
  let R = new Map(); for (const m of L) { if (m.durum !== 'TRADING' && !D.kayitlar.some((r) => r.s === m.s)) continue; const k = kontrat(m, B, basT, simdi); if (!k) continue; R.set(m.s, k); if (k.enY >= M.esik['0.99'].up && k.son >= simdi - 7200) aday.push(m.s); }
  // adaylarda fonlama tazelenir, yeniden hesaplanır; taban son geçişte sayılır
  if (aday.length) await fonTazele(aday);
  const YM = new Map(); let enSon = 0;
  for (const m of L) { if (!R.has(m.s)) continue; const k = aday.includes(m.s) ? kontrat(m, B, basT, simdi) : R.get(m.s); taban.n += k.taban.n; taban.y += k.taban.y; enSon = Math.max(enSon, k.son); for (const x of k.SIN) YM.set(x.kod + '|' + x.s + '|' + x.t, x); }
  let kapanan = 0, uyumsuz = 0, eklenen = 0;
  for (const r of D.kayitlar) { if (r.uyumsuz) continue; const y = YM.get(r.kod + '|' + r.s + '|' + r.t); if (!y || Math.abs(y.c - r.c) > 1e-9 * r.c) { r.uyumsuz = { zaman: simdi, neden: y ? 'fiyat farklı' : 'yeniden üretilemedi' }; uyumsuz++; continue; } YM.delete(r.kod + '|' + r.s + '|' + r.t); if (r.sonuc) continue; if (y.sonuc) { r.sonuc = y.sonuc; delete r.acik; kapanan++; } else r.acik = y.acik; }
  for (const y of [...YM.values()].sort((a, b2) => a.t - b2.t || (a.kod < b2.kod ? -1 : 1) || (a.s < b2.s ? -1 : 1))) {
    const onceki = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz, r = { no: D.kayitlar.length + 1, kod: y.kod, s: y.s, t: y.t, c: y.c, p: +y.p.toFixed(6), eklenme: simdi, gecikmeDk: Math.round((simdi - (y.t + S1)) / 60), onceki };
    r.iz = zincirIz(r); if (y.sonuc) { r.sonuc = y.sonuc; kapanan++; } else r.acik = y.acik; D.kayitlar.push(r); eklenen++;
  }
  D.sonIslenen = Math.max(D.sonIslenen, enSon);
  const ileriTaban = taban.n ? taban.y / taban.n : NaN, G = D.kayitlar.filter((r) => !r.uyumsuz);
  for (const [id, h] of Object.entries(D.muhur.hipotezler)) {
    if (!h || !h.kural || D.kararlar[id]) continue; const S = G.filter((r) => r.kod === h.kural && r.sonuc).sort((a, b2) => a.t - b2.t); if (S.length < h.n) continue;
    const Q = S.slice(0, h.n), is = Q.filter((r) => r.sonuc.y).length / h.n, E = ort(Q.map((r) => r.sonuc.E)), Et = haftaT(Q.map((r) => ({ t: r.t, v: r.sonuc.E }))), bc = Q.filter((r) => r.sonuc.dd).length / h.n;
    const gecti = h.olcut === 'kar' ? E > 0 && Et >= 2 : h.olcut === 'isabet' ? is >= 4 * ileriTaban : bc <= 0.3;
    D.kararlar[id] = { zaman: simdi, n: h.n, isabet: is, taban: ileriTaban, E, Et, bicak: bc, sonuc: gecti ? 'GEÇTİ' : 'GEÇMEDİ' };
  }
  const bas = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz, sure = Math.round((Date.now() - t0) / 1000);
  D.kosular.push({ zaman: simdi, kodIz: kodIzi(), sure, eklenen, kapanan, uyumsuz, bas, aday: aday.length }); if (D.kosular.length > 2000) D.kosular.splice(0, D.kosular.length - 2000);
  writeFileSync(DF + '.yeni', JSON.stringify(D)); renameSync(DF + '.yeni', DF);
  appendFileSync(join(IK, 'zincir.txt'), `${new Date(simdi * 1000).toISOString()} kayıt ${D.kayitlar.length} baş ${bas}\n`);
  const T = [`UYANAN ALPHA PRO · İLERİYE KAYIT · mühür ${tarih(D.muhur.zaman)} UTC · son koşu ${tarih(simdi)} UTC · son kapanan saat ${tarih(D.sonIslenen + S1)} UTC`,
    `model izi ${D.muhur.proIz} · zincir başı ${bas} · bu koşu: ${eklenen} yeni, ${kapanan} sonuçlandı, ${uyumsuz} uyumsuz · ${aday.length} adayın fonlaması tazelendi · ${sure} sn`,
    taban.n ? `İleri taban (dipte bekleyen saatler): 14 günde ×2 %${(100 * ileriTaban).toFixed(2)} (${taban.n} saat)` : 'İleri taban: henüz 14 günü dolan saat yok.', '', 'kural   sinyal  sonuçlanan  ×2      bıçak   E ort    haftaT  açık'];
  for (const k of KURAL) { const K = G.filter((r) => r.kod === k.kod), S = K.filter((r) => r.sonuc), n = S.length; T.push(`${k.kod.padEnd(7)} ${String(K.length).padStart(6)} ${String(n).padStart(11)}  ${n ? '%' + (100 * S.filter((r) => r.sonuc.y).length / n).toFixed(1) : '-'}   ${n ? '%' + (100 * S.filter((r) => r.sonuc.dd).length / n).toFixed(0) : '-'}   ${n ? (100 * ort(S.map((r) => r.sonuc.E))).toFixed(1) + '%' : '-'}   ${n ? haftaT(S.map((r) => ({ t: r.t, v: r.sonuc.E }))).toFixed(2) : '-'}   ${K.filter((r) => r.acik).length}`); }
  T.push('', 'MÜHÜRLÜ İLERİ HİPOTEZLER:'); for (const [id, h] of Object.entries(D.muhur.hipotezler)) { if (!h || !h.kural) continue; const k = D.kararlar[id], n = G.filter((r) => r.kod === h.kural && r.sonuc).length; T.push(`  ${id} ${h.metin}`, `     ${k ? 'KARAR ' + tarih(k.zaman) + ': ' + k.sonuc : 'karar bekliyor: ' + Math.min(n, h.n) + '/' + h.n}`); }
  T.push('', 'AÇIK SİNYALLER:'); for (const r of G.filter((r) => r.acik).sort((a, b2) => b2.t - a.t).slice(0, 40)) T.push(`  ${tarih(r.t + S1)} ${r.kod} ${r.s.padEnd(16)} giriş ${r.c.toPrecision(5)} · şimdi ${(100 * (r.acik.simdi - 1)).toFixed(1)}% · tepe ${(100 * (r.acik.tepe - 1)).toFixed(1)}% · dip ${(100 * (r.acik.dip - 1)).toFixed(1)}% · ${r.acik.saat} sa · P↑ %${(100 * r.p).toFixed(1)}`);
  writeFileSync(join(IK, 'karne.txt'), T.join('\n') + '\n'); console.log(T.slice(0, 3).join('\n'));
  const yeni = D.kayitlar.slice(-eklenen).filter((r) => r.kod === 'PRO-A'); if (yeni.length) console.log('\x07YENİ PRO-A:', yeni.map((r) => `${r.s} @ ${r.c.toPrecision(5)} (${tarih(r.t + S1)})`).join(' · '));
}
if (process.argv.includes('--surekli')) {
  try { setPriority(constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* */ }
  console.log('sürekli kip: her saat başından 10 dakika sonra (Ateşleme defterinin indirmesiyle çakışmasın). Durdurmak: Ctrl+C');
  for (;;) { try { await kos(); } catch (e) { console.log('koşu hatası:', (e && e.stack) || e); } const ms = 3600000 - (Date.now() % 3600000) + 600000; console.log(`sonraki koşu ${new Date(Date.now() + ms).toISOString().slice(11, 16)} UTC\n`); await bekle(ms); }
} else await kos();
