// PATLAMA RADARI · İLERİYE KAYIT (mühürlü defter)
// v2 puan formülü (on_kayit_v2.json) geçmiş veride sınandı. Asıl kanıt, MÜHÜRDEN SONRA kapanan saatlerde verilen sinyallerin
// kâğıt üstünde birikmesidir. Her koşuda:
//   1. yeni kapanan 1 saatlik mumlar iner (veri_patlama.mjs, artımlı);
//   2. piyasa ısısı son 72 saat için yeniden sayılır; evrendeki kontratların fonlama geçmişi tazelenir;
//   3. mühürden sonra kapanan her saat, sınavdaki kurallarla (kural başına, aynı kontratta 72 saat soğuma) BAŞTAN taranır.
//      Yeni sinyaller deftere zincirli parmak iziyle EKLENİR. Eski kayıtlar yeniden üretilmelidir; tutmazsa silinmez, 'uyumsuz' işaretlenir;
//   4. 7 günü dolan sinyallerin sonucu yazılır. Mühürlü ileri hipotezlerin kararı, eşik sayıya ilk ulaşıldığında BİR KEZ verilir;
//   5. karne veri/defterler/radar/karne.txt'ye, zincir başları veri/defterler/radar/zincir.txt'ye yazılır (zincir dosyasına yalnız eklenir).
// Alpha/Meme etiketleri zamana bağlı saklanır: sonradan değişen bir etiket eski saatlerin hesabını değiştirmez.
// Gerçek emir yok, yalnız kâğıt üstünde kayıt. Kullanım: node tarama/ileri_radar.mjs [--surekli]
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setPriority, constants } from 'node:os';
import { KOK, liste, oku, hesapla, btcHarita, isiHazirla, isiOranEkle, islemD, yaris } from './ortak.mjs';
import { puanla } from './puan_oz.mjs';

// yalnız deneme için: ILERI_DIZIN başka bir klasöre yazdırır, ILERI_GERI_GUN mührü geriye alır (gerçek defter bunlarsız çalışır)
const GERI = +process.env.ILERI_GERI_GUN || 0;
const BU = dirname(fileURLToPath(import.meta.url)), IK = process.env.ILERI_DIZIN || join(KOK, '..', 'defterler', 'radar'), DF = join(IK, 'defter.json'), S1 = 3600, SOG = 72 * S1;
mkdirSync(IK, { recursive: true });
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const OKham = readFileSync(join(BU, '..', 'belgeler', 'muhurler', 'on_kayit_v2.json'), 'utf8'), OK = JSON.parse(OKham), Mo = OK.model;
const M1 = { AD: Mo.AD, mu: Mo.mu, sd: Mo.sd, w: Mo.w1 }, M2 = { AD: Mo.AD, mu: Mo.mu, sd: Mo.sd, w: Mo.w2 };
const H = (x) => x.alpha === 1 || x.yas < 250, E = (x) => H(x) && x.vk3 >= 2;
// kurallar sınavdakiyle aynı tanımdır ('herşey' hariç; o, karnede taban olarak veriden hesaplanır)
const KURAL = OK.kurallar.filter((k) => k.tip !== 'hep').map((k) => ({
  kod: k.ad.split(' ')[0], ad: k.ad,
  f: k.tip === 'r2' ? (x) => H(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15 : k.tip === 'p1' ? (x) => x.e && x.p1 >= Mo.esik1[k.q] : (x) => x.e && x.p2 >= Mo.esik2[k.q],
}));
const SIRA = ['P4', 'P3', 'P2', 'P1', 'M2', 'R2'];
// İLERİ HİPOTEZLER — mühürle birlikte deftere yazılır; karar defterdeki metne göre verilir, koddaki bu nesneye göre değil
const HIPOTEZ = {
  I1: { kural: 'P3', n: 40, olcut: 'isabet', metin: 'P3 sinyallerinde 7 günde ×2 isabeti ≥ %10 VE ≥ 5 × ileri taban (mühürden sonraki bütün kontrat-saatleri).' },
  I2: { kural: 'P3', n: 60, olcut: 'kar', metin: 'P3 sinyallerinde D işlemi (kapanıştan giriş, +%50 hedef / −%33 stop / 7 gün, maliyet %0,3) ortalaması > 0 VE haftaya öbekli t ≥ 2.' },
  I3: { kural: 'P4', n: 40, olcut: 'kar', metin: 'P4 sinyallerinde aynı kâr ölçütü (ortalama > 0 VE haftaya öbekli t ≥ 2).' },
  kural: 'Her hipotezin kararı, o kuralda zaman sırasıyla ilk n sinyal sonuçlandığında BİR KEZ verilir ve deftere yazılır. Ara bakışlar karar değildir. Mühürden sonra formül, eşik ve kurallar değişmez. İki kâr hipotezi var: ikisinin birden şansla geçme olasılığı küçük, birinin geçmesi ≈ %5.',
};
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const yuz = (x, d = 1) => (isFinite(x) ? (x >= 0 ? '+' : '') + (100 * x).toFixed(d) + '%' : '-');
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };
// haftaya öbekli t: aynı haftadaki sinyaller tek gözlem (piyasa çapındaki dalgalar güveni şişirmesin)
const haftaT = (S) => { const G = new Map(); for (const { t, v } of S) { const w = Math.floor(t / 604800), g = G.get(w) || [0, 0]; g[0] += v; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); };
const kodIzi = () => sha(['ortak.mjs', 'puan_oz.mjs', 'ileri_radar.mjs'].map((f) => readFileSync(join(BU, f), 'utf8')).join('\n'));
const zincirIz = (r) => sha([r.onceki, r.kod, r.s, r.t, r.c, r.p1, r.eklenme].join('|'));
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));

async function fonTazele(semboller) {
  const al = async (u) => { for (let d = 0; d < 5; d++) { try { const r = await fetch(u); if (r.status === 429 || r.status === 418) { await bekle(70000); continue; } const j = await r.json(); return Array.isArray(j) ? j : []; } catch (e) { await bekle(3000); } } return []; };
  mkdirSync(join(KOK, 'fon'), { recursive: true });
  for (const s of semboller) {
    const f = join(KOK, 'fon', s + '.json'), M = new Map(existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []);
    let bas = M.size ? Math.max(...M.keys()) * 1000 + 1 : Date.now() - 730 * 86400000;
    for (;;) {
      const j = await al(`https://fapi.binance.com/fapi/v1/fundingRate?symbol=${s}&startTime=${bas}&limit=1000`); await bekle(650);
      if (!j.length) break; for (const x of j) M.set(Math.floor(x.fundingTime / 1000), +x.fundingRate);
      if (j.length < 1000) break; bas = j[j.length - 1].fundingTime + 1;
    }
    writeFileSync(f, JSON.stringify([...M.entries()].sort((a, b) => a[0] - b[0])));
  }
}

/** sinyalin sonucu: 7 gün dolduysa (ya da kontrat listeden çıkıp veri kesildiyse) kesin sonuç, yoksa şimdiye kadarki durum */
function sonucHesapla(V, x, m, simdi) {
  const i = x.i, c = x.c, son = V.say - 1, bitti = i + 168 <= son, kesildi = m.durum !== 'TRADING' && V.t[son] < simdi - 86400;
  let tepe = -Infinity, dip = Infinity; for (let k = i + 1; k <= Math.min(i + 168, son); k++) { tepe = Math.max(tepe, V.h[k]); dip = Math.min(dip, V.l[k]); }
  const tp = isFinite(tepe) ? tepe / c : NaN, dp = isFinite(dip) ? dip / c : NaN;
  if (bitti || kesildi) return { sonuc: { y168: tp, Dx: islemD(V, i), yr: yaris(V, i), dip: dp, k168: V.c[Math.min(i + 168, son)] / c, ...(bitti ? {} : { eksik: true }) } };
  return { acik: { tepe: tp, dip: dp, simdi: V.c[son] / c, saat: son - i } };
}

async function kos() {
  const simdi = Math.floor(Date.now() / 1000), t0 = Date.now();
  try { execFileSync(process.execPath, [join(BU, 'veri_patlama.mjs')], { stdio: 'ignore', timeout: 25 * 60000 }); } catch (e) { console.log('uyarı: mumlar güncellenemedi, eldeki veriyle sürüyor'); }
  const L = liste(), kodIz = kodIzi();
  let D;
  if (existsSync(DF)) D = JSON.parse(readFileSync(DF, 'utf8'));
  else {
    const muhur = { zaman: simdi, basT: Math.floor(simdi / S1) * S1 - GERI * 86400, ...(GERI ? { deneme: true } : {}), okIz: sha(OKham), kodIz, hipotezler: HIPOTEZ,
      not: 'Mühür: puan formülü, eşikler, kurallar ve ileri hipotezler bu andan önce donduruldu. Yalnız açılış saati basT ve sonrası olan (mühürden sonra kapanan) saatler sayılır.' };
    D = { surum: 1, muhur, muhurIz: sha(JSON.stringify(muhur)), etiket: {}, kayitlar: [], kararlar: {}, kosular: [], sonIslenen: 0 };
    console.log('MÜHÜR vuruldu:', tarih(simdi), 'UTC · bundan sonra kapanan saatler sayılır');
  }
  if (sha(JSON.stringify(D.muhur)) !== D.muhurIz) { console.log('DUR: mühür kaydı (hipotezler, başlangıç) değiştirilmiş. Defter korunuyor, kayıt yapılmadı.'); return; }
  if (sha(OKham) !== D.muhur.okIz) { console.log('DUR: on_kayit_v2.json mühürden sonra değişmiş. Defter korunuyor, kayıt yapılmadı.'); return; }
  let bas = D.muhurIz;
  for (const r of D.kayitlar) { if (r.onceki !== bas || r.iz !== zincirIz(r)) { console.log('DUR: zincir bozuk (kayıt ' + r.no + '). Defter korunuyor, kayıt yapılmadı.'); return; } bas = r.iz; }
  // etiket geçmişi: değişen etiket yalnız henüz işlenmemiş saatlerden itibaren geçerli
  const yeniBas = D.sonIslenen ? D.sonIslenen + S1 : 0;
  for (const m of L) {
    if (m.durum !== 'TRADING') continue;
    const a = m.etiket.includes('Alpha') ? 1 : 0, me = m.etiket.includes('Meme') ? 1 : 0, G = D.etiket[m.s] || (D.etiket[m.s] = []), s = G[G.length - 1];
    if (!s || s[1] !== a || s[2] !== me) G.push([G.length ? yeniBas : 0, a, me]);
  }
  const etiketUygula = (x, s) => { const G = D.etiket[s]; if (!G || !G.length) return; let e = G[0]; for (const g of G) if (g[0] <= x.t) e = g; x.alpha = e[1]; x.meme = e[2]; };

  // GEÇİŞ 1: son 72 saatin ısı sayımı ve fonlaması tazelenecek evren kontratları
  // ısı, son işlenen saatten 72 saat geriye kadar yeniden sayılır: bilgisayar günlerce kapalı kalsa da boşluk kalmaz
  // (mumlar yalnız eklendiği için daha önce sayılmış saatlerin sayısı değişmez)
  const BTC = btcHarita(), ISI = isiHazirla(false), sonSaat = Math.floor(simdi / S1) * S1 - S1, W0 = Math.min(sonSaat, D.sonIslenen || sonSaat) - 72 * S1;
  const A = Math.max(D.muhur.basT, yeniBas) - 3 * S1, kayitliS = new Set(D.kayitlar.map((r) => r.s)), ilgili = [], sayim = new Map(), evrenS = new Set();
  for (const m of L) {
    const V = oku(m.s); if (!V) continue;
    if (V.t[V.say - 1] < simdi - 10 * 86400 && !kayitliS.has(m.s)) continue;
    ilgili.push(m);
    for (const x of hesapla(V, m, BTC, null)) {
      if (x.t < Math.min(W0, A)) continue; etiketUygula(x, m.s);
      if (x.t >= W0 && H(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15) sayim.set(x.t, (sayim.get(x.t) || 0) + 1);
      if (x.t >= A && m.durum === 'TRADING' && E(x)) evrenS.add(m.s);
    }
  }
  for (let h = W0; h <= sonSaat; h += S1) { const v = sayim.get(h); if (v) ISI.set(h, v); else ISI.delete(h); }
  isiOranEkle(ISI); writeFileSync(join(KOK, 'isi.json.yeni'), JSON.stringify([...ISI.entries()])); renameSync(join(KOK, 'isi.json.yeni'), join(KOK, 'isi.json'));
  await fonTazele([...evrenS]);

  // GEÇİŞ 2: mühürden bu yana her saat, kurallar ve soğuma; sinyallerin sonucu; ileri taban
  const yeniden = [], taban = { saat: 0, poz: 0, esaat: 0, epoz: 0, gD: [] }, simdiL = [], ilgiliS = new Set(ilgili.map((m) => m.s));
  let enSon = 0;
  for (const m of ilgili) {
    const V = oku(m.s), X = hesapla(V, m, BTC, ISI), sog = Object.fromEntries(KURAL.map((k) => [k.kod, -Infinity]));
    enSon = Math.max(enSon, V.t[V.say - 1]);
    const isle = (x) => { etiketUygula(x, m.s); x.e = E(x); x.p1 = x.e ? puanla(M1, x) : NaN; x.p2 = x.e ? puanla(M2, x) : NaN; };
    for (const x of X) {
      if (x.t < D.muhur.basT) continue;
      isle(x);
      if (isFinite(x.y168)) { taban.saat++; if (x.y168 >= 2) taban.poz++; if (x.e) { taban.esaat++; if (x.y168 >= 2) taban.epoz++; } if (x.t % 86400 === 0) taban.gD.push({ t: x.t, v: islemD(V, x.i) }); }
      for (const k of KURAL) { if (!k.f(x) || x.t - sog[k.kod] < SOG) continue; sog[k.kod] = x.t; yeniden.push({ kod: k.kod, s: m.s, t: x.t, c: x.c, p1: x.p1, ...sonucHesapla(V, x, m, simdi) }); }
    }
    // şu anki görünüm (kayıt değil): son kapanan saat, mühürden önce de olsa
    const z = X[X.length - 1]; if (z && m.durum === 'TRADING') { if (z.e === undefined) isle(z); if (z.e) simdiL.push({ s: m.s, x: z }); }
  }

  // defterle uzlaştırma: eski kayıt yeniden üretilmeli; yeniler zincire eklenir
  const anahtar = (r) => r.kod + '|' + r.s + '|' + r.t, YM = new Map(yeniden.map((r) => [anahtar(r), r]));
  let kapanan = 0, uyumsuz = 0, eklenen = 0, gec = 0; const yeniler = [];
  for (const r of D.kayitlar) {
    if (r.uyumsuz) continue;
    const y = YM.get(anahtar(r));
    if (!y || Math.abs(y.c - r.c) > 1e-9 * r.c) { if (ilgiliS.has(r.s)) { r.uyumsuz = { zaman: simdi, neden: y ? 'fiyat farklı' : 'yeniden üretilemedi' }; uyumsuz++; } continue; }
    YM.delete(anahtar(r));
    if (r.sonuc) continue;
    if (y.sonuc) { r.sonuc = y.sonuc; delete r.acik; kapanan++; } else r.acik = y.acik;
  }
  for (const y of [...YM.values()].sort((a, b) => a.t - b.t || SIRA.indexOf(a.kod) - SIRA.indexOf(b.kod) || (a.s < b.s ? -1 : 1))) {
    const onceki = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz;
    const r = { no: D.kayitlar.length + 1, kod: y.kod, s: y.s, t: y.t, c: y.c, p1: isFinite(y.p1) ? +y.p1.toFixed(6) : null, eklenme: simdi, gecikmeDk: Math.round((simdi - (y.t + S1)) / 60), onceki };
    r.iz = zincirIz(r); if (y.sonuc) { r.sonuc = y.sonuc; kapanan++; } else r.acik = y.acik;
    D.kayitlar.push(r); yeniler.push(r); eklenen++; if (r.gecikmeDk > 60) gec++;
  }
  D.sonIslenen = Math.max(D.sonIslenen, enSon);

  // mühürlü hipotezlerin kararı (bir kez)
  const ileriTaban = taban.saat ? taban.poz / taban.saat : NaN, gecerli = D.kayitlar.filter((r) => !r.uyumsuz);
  for (const [id, h] of Object.entries(D.muhur.hipotezler)) {
    if (!h || !h.kural || D.kararlar[id]) continue;
    const S = gecerli.filter((r) => r.kod === h.kural && r.sonuc).sort((a, b) => a.t - b.t); if (S.length < h.n) continue;
    const Q = S.slice(0, h.n), isabet = Q.filter((r) => r.sonuc.y168 >= 2).length / h.n, Dort = ort(Q.map((r) => r.sonuc.Dx)), Dt = haftaT(Q.map((r) => ({ t: r.t, v: r.sonuc.Dx })));
    const gecti = h.olcut === 'isabet' ? isabet >= 0.1 && isabet >= 5 * ileriTaban : Dort > 0 && Dt >= 2;
    D.kararlar[id] = { zaman: simdi, n: h.n, isabet, taban: ileriTaban, kat: isabet / ileriTaban, Dort, Dt, sonuc: gecti ? 'GEÇTİ' : 'GEÇMEDİ' };
  }
  const sure = Math.round((Date.now() - t0) / 1000), basIz = D.kayitlar.length ? D.kayitlar[D.kayitlar.length - 1].iz : D.muhurIz;
  D.kosular.push({ zaman: simdi, kodIz, sure, eklenen, kapanan, uyumsuz, bas: basIz }); if (D.kosular.length > 2000) D.kosular.splice(0, D.kosular.length - 2000);
  writeFileSync(DF + '.yeni', JSON.stringify(D)); renameSync(DF + '.yeni', DF);
  appendFileSync(join(IK, 'zincir.txt'), `${new Date(simdi * 1000).toISOString()} kayıt ${D.kayitlar.length} baş ${basIz} kod ${kodIz}\n`);

  // KARNE
  const T = [`PATLAMA RADARI · İLERİYE KAYIT · mühür ${tarih(D.muhur.zaman)} UTC · son koşu ${tarih(simdi)} UTC · son kapanan saat ${tarih(D.sonIslenen + S1)} UTC`,
    `kural izi ${D.muhur.okIz} · kod izi ${kodIz}${kodIz !== D.muhur.kodIz ? ' (mühürden sonra değişti; eski kayıtlar yeniden üretildikçe sorun yok, "uyumsuz" sayısına bakın)' : ''} · zincir başı ${basIz}`,
    `Bu koşu: ${eklenen} yeni sinyal${gec ? ` (${gec} tanesi 1 saatten geç kaydedildi)` : ''}, ${kapanan} sinyal sonuçlandı, ${uyumsuz} uyumsuz · ${sure} sn`, '',
    taban.saat ? `İleri taban: rastgele kontrat-saatinde 7 günde ×2 = %${(100 * ileriTaban).toFixed(2)} (${taban.saat} saat) · evren saatlerinde %${(100 * taban.epoz / Math.max(1, taban.esaat)).toFixed(2)} · her gün 00:00'da rastgele D işlemi ort ${yuz(ort(taban.gD.map((g) => g.v)))}`
      : 'İleri taban: henüz 7 günü dolan saat yok (ilk sonuçlar mühürden 7 gün sonra).', '',
    'kural  sinyal  sonuçlanan  ×2 isabet  kaç kat  önce×1,5  D ort    haftaT  D kazanan  en derin düşüş (medyan)  açık'];
  for (const kod of SIRA) {
    const K = gecerli.filter((r) => r.kod === kod), S = K.filter((r) => r.sonuc), n = S.length;
    const is = n ? S.filter((r) => r.sonuc.y168 >= 2).length / n : NaN, yu = S.filter((r) => r.sonuc.yr === 1).length, ya = S.filter((r) => r.sonuc.yr === -1).length;
    T.push(`${kod.padEnd(5)} ${String(K.length).padStart(7)} ${String(n).padStart(11)} ${(n ? (100 * is).toFixed(1) + '%' : '-').padStart(10)} ${(n && ileriTaban > 0 ? (is / ileriTaban).toFixed(1) + '×' : '-').padStart(8)} ${(yu + ya ? (100 * yu / (yu + ya)).toFixed(0) + '%' : '-').padStart(9)} ${yuz(ort(S.map((r) => r.sonuc.Dx))).padStart(7)} ${(isFinite(haftaT(S.map((r) => ({ t: r.t, v: r.sonuc.Dx })))) ? haftaT(S.map((r) => ({ t: r.t, v: r.sonuc.Dx }))).toFixed(2) : '-').padStart(8)} ${(n ? (100 * S.filter((r) => r.sonuc.Dx > 0).length / n).toFixed(0) + '%' : '-').padStart(10)} ${yuz(md(S.map((r) => r.sonuc.dip - 1)), 0).padStart(24)} ${String(K.filter((r) => r.acik).length).padStart(5)}`);
  }
  T.push('', 'MÜHÜRLÜ İLERİ HİPOTEZLER:');
  for (const [id, h] of Object.entries(D.muhur.hipotezler)) {
    if (!h || !h.kural) continue;
    const k = D.kararlar[id], n = gecerli.filter((r) => r.kod === h.kural && r.sonuc).length;
    T.push(`  ${id} ${h.metin}`, `     ${k ? `KARAR ${tarih(k.zaman)}: ${k.sonuc} · isabet %${(100 * k.isabet).toFixed(1)} (${k.kat.toFixed(1)}× taban) · D ort ${yuz(k.Dort)} · haftaT ${isFinite(k.Dt) ? k.Dt.toFixed(2) : '-'}` : `karar bekliyor: ${Math.min(n, h.n)}/${h.n} sinyal sonuçlandı`}`);
  }
  T.push('  ' + D.muhur.hipotezler.kural);
  // açık sinyaller: aynı kontrat-saatindeki kurallar tek satırda, en yüksek sınıf önce
  const AC = new Map(); for (const r of gecerli.filter((r) => r.acik)) { const k = r.s + '|' + r.t, g = AC.get(k) || { ...r, kodlar: [] }; g.kodlar.push(r.kod); AC.set(k, g); }
  const enIyi = (g) => Math.min(...g.kodlar.map((k) => SIRA.indexOf(k)));
  T.push('', `AÇIK SİNYALLER (7 günü dolmamış, ${AC.size}):`, 'mum kapanışı (UTC) kontrat         kurallar        giriş       şimdi    tepe     dip    geçen saat');
  for (const g of [...AC.values()].sort((a, b) => enIyi(a) - enIyi(b) || b.t - a.t).slice(0, 40))
    T.push(`${tarih(g.t + S1).padEnd(19)} ${g.s.padEnd(16)} ${g.kodlar.sort((a, b) => SIRA.indexOf(a) - SIRA.indexOf(b)).join(',').padEnd(15)} ${g.c.toPrecision(5).padStart(10)} ${yuz(g.acik.simdi - 1).padStart(8)} ${yuz(g.acik.tepe - 1).padStart(8)} ${yuz(g.acik.dip - 1).padStart(8)} ${String(g.acik.saat).padStart(6)}`);
  const sinif = (p) => (p >= Mo.esik1['0.995'] ? 'P4' : p >= Mo.esik1['0.99'] ? 'P3' : p >= Mo.esik1['0.95'] ? 'P2' : p >= Mo.esik1['0.8'] ? 'P1' : '');
  T.push('', `ŞU AN (son kapanan saat ${tarih(D.sonIslenen + S1)} UTC) · evrende ${simdiL.filter((r) => r.x.t === D.sonIslenen).length} kontrat · en yüksek puanlı 10:`, 'kontrat          sınıf   puan    3s%    24s%   hacim3s×  Alpha');
  for (const { s, x } of simdiL.filter((r) => r.x.t === D.sonIslenen).sort((a, b) => b.x.p1 - a.x.p1).slice(0, 10))
    T.push(`${s.padEnd(16)} ${sinif(x.p1).padEnd(5)} ${x.p1.toFixed(2).padStart(6)} ${yuz(x.r3).padStart(7)} ${yuz(x.r24).padStart(8)} ${x.vk3.toFixed(1).padStart(9)}  ${x.alpha ? 'evet' : '-'}`);
  T.push('', 'Not: kâğıt üstünde kayıt; al-sat önerisi değildir. En yüksek dilimlerde sınavda sinyallerin %44\'ünde fiyat önce üçte bir düştü.');
  writeFileSync(join(IK, 'karne.txt'), T.join('\n') + '\n');
  console.log(T.slice(0, 6).join('\n'));
  const ust = yeniler.filter((r) => ['P2', 'P3', 'P4'].includes(r.kod));
  if (ust.length) console.log('\x07YENİ ÜST SINIF SİNYAL:', ust.map((r) => `${r.s} ${r.kod} @ ${r.c.toPrecision(5)} (${tarih(r.t + S1)})`).join(' · '));
  return { eklenen, kapanan, uyumsuz };
}

if (process.argv.includes('--surekli')) {
  try { setPriority(constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) {}
  console.log('sürekli kip: her saat başından 2 dakika sonra (mum kapanışı + indirme payı). Durdurmak: Ctrl+C');
  for (;;) {
    try { await kos(); } catch (e) { console.log('koşu hatası:', (e && e.stack) || e); }
    const ms = 3600000 - (Date.now() % 3600000) + 120000;
    console.log(`sonraki koşu ${new Date(Date.now() + ms).toISOString().slice(11, 16)} UTC\n`);
    await bekle(ms);
  }
} else await kos();
