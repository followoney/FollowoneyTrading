// DUVAR ANALİZİ — plan service/duvar_kayit.mjs başlığında, veri toplanmadan yazıldı (1–3 ve karar ölçütü).
// Ön kayıtta açık kalan ayrıntılar (sonuç görülmeden burada sabitlendi, 2026-11-23):
//   dolum = emrimizin fiyatında ya da ötesinde işlem görülmesi (İYİMSER: kuyruktaki yerimiz bilinmiyor);
//   duvarı 1 sn'lik anlık görüntüden görüyoruz, emir o anda konmuş sayılır (İYİMSER: gerçekte daha hızlılar önde olur);
//   aynı 250 ms içinde hem hedef hem duvarın geçilmesi görülürse kötü olan (duvarın geçilmesi) sayılır;
//   sembol başına aynı anda tek emir/pozisyon; bekleyen emir 60 sn'de dolmazsa ya da duvar biterse iptal edilir;
//   piyasa çıkışı o anki en iyi karşı fiyattan + 1 bp kayma.
// VERİ DÜZELTMESİ (2026-11-23, ilk çalıştırmada işlem alanlarının boş olduğu görülünce):
//   - İlk ~10 saatin işlemleri REST'ten indirildi (data/history/duvar_kayit/islem/). Binance zamanı bizim saate, Lighter
//     kaydındaki Binance damgalarından ölçülen kaymayla çevrilir (bizim saat 30 dk'da ~37 ms geri kayıyor; ölçüm = 30 dk'lık
//     pencerede en küçük (bizim saat − Binance damgası), yani en kısa ulaşma süresi dahil). Canlı akışla REST'in çakıştığı
//     ~10 dakikada en iyi eşleşme bu kaymanın +150 ms ötesinde (işlem akışının ek ulaşma gecikmesi) → +150 ms eklenir.
//   - Kayıt her yanda yalnız en büyük 10 (düzeltmeden sonra 20) kademeyi tutuyor. Listeden düşen bir duvar gerçekten mi
//     çekildi, yoksa küçülüp listenin altına mı indi, bilinemiyor (listenin en küçüğü tepe büyüklüğün %30'undan büyükse).
//     Bu yüzden iki uç varsayım birlikte raporlanır: TEMKİNLİ = listeden düşen duvar gitmiştir; İYİMSER = hâlâ oradadır.
//     Dokunuş sonuçları yalnız son 1,25 sn içinde GÖRÜNEN duvarlar için sayılır.
// Kullanım: node --max-old-space-size=6144 replay/duvar_analiz.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(KOK, 'data', 'history', 'duvar_kayit');
const gunler = readdirSync(DIR).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
const AYAR = { BTCUSDT: { tick: 0.1, min: 1e6 }, SOLUSDT: { tick: 0.01, min: 3e5 } };
const HS = [2, 3, 5], VAR = ['temkinli', 'iyimser'];
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)); };
const f2 = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
const yuz = (a, b) => (b ? ((100 * a) / b).toFixed(0) + '%' : '-');
const medyan = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

// bizim saat − Binance zamanı, 30 dk'lık pencerelerde (Lighter kaydının bt alanından)
const KAYMA = (() => {
  const LD = join(KOK, 'data', 'history', 'lighter_kayit'), m = new Map();
  for (const g of readdirSync(LD).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { const f = join(LD, g, 'fiyat.jsonl'); if (!existsSync(f)) continue; for (const l of readFileSync(f, 'utf8').split('\n')) { if (!l) continue; let r; try { r = JSON.parse(l); } catch { continue; } const k = Math.floor(r.t / 1.8e6), d = r.t - r.bt; if (!m.has(k) || d < m.get(k)) m.set(k, d); } }
  const K = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, d]) => [k * 1.8e6 + 9e5, d]);
  return (t) => { if (!K.length) return 0; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return x + ((y - x) * (t - a)) / (b - a); } return K[K.length - 1][1]; };
})();
function oku(s) {
  const R = [];
  for (const g of gunler) { const f = join(DIR, g, s + '.jsonl'); if (!existsSync(f)) continue; for (const l of readFileSync(f, 'utf8').split('\n')) { if (!l) continue; try { R.push(JSON.parse(l)); } catch { /* yarım satır */ } } }
  R.sort((a, b) => a.t - b.t);
  const canli = R.find((r) => r.al > 0 || r.sat > 0), tCanli = canli ? canli.t - 1000 : Infinity;
  const f = join(DIR, 'islem', s + '.jsonl');
  if (existsSync(f)) {
    const I = []; for (const l of readFileSync(f, 'utf8').split('\n')) { if (!l) continue; const x = JSON.parse(l); I.push([x[0] + KAYMA(x[0]) + 150, x[1]]); }
    I.sort((a, b) => a[0] - b[0]);
    let j = 0, dolu = 0; const kapsam = I.length ? I[I.length - 1][0] : -Infinity;
    for (const r of R) {
      if (r.t >= tCanli || r.t > kapsam) break;
      let lo = Infinity, hi = -Infinity;
      while (j < I.length && I[j][0] <= r.t) { if (I[j][1] < lo) lo = I[j][1]; if (I[j][1] > hi) hi = I[j][1]; j++; }
      r.lo = isFinite(lo) ? lo : null; r.hi = isFinite(hi) ? hi : null; r.rest = true; if (isFinite(lo)) dolu++;
    }
    console.log(`${s}: REST'ten ${I.length} işlem canlı akıştan önceki satırlara yerleştirildi (${dolu} satırda işlem var; canlı akış ${isFinite(tCanli) ? new Date(tCanli).toISOString() : 'yok'})`);
  }
  return R.filter((r) => r.t >= tCanli || r.rest);
}

function analiz(s, R, kat) {
  const { tick, min } = AYAR[s];
  const yuv = (x) => +(Math.round(x / tick) * tick).toFixed(6);
  const duvarlar = new Map(), biten = [], olaylar = [], acikOlay = [];
  const S = {}; for (const v of VAR) for (const H of HS) S[v + H] = { v, H, poz: null, isl: [], emir: 0 };
  const taze = (w, t) => w.gorunur && t - w.tGor <= 1250;
  const bitir = (w, neden, t) => {
    if (w.bitti) return; w.bitti = true; w.son = neden; w.t1 = t; biten.push(w); duvarlar.delete(w.k);
    if (w.olay && !w.olay.sonuc) w.olay.sonuc = { kırıldı: 'kırılma', yendi: 'kırılma', çekildi: 'çekilme', 'görünmezken geçildi': 'listeden düştü', görünmez: 'listeden düştü', uzaklaştı: 'sekme' }[neden] || 'belirsiz';
  };
  const kapat = (X, fiyat, tip, t) => { const P = X.poz, brut = (P.y * (fiyat - P.fiyat) / P.fiyat) * 1e4; X.isl.push({ brut, bin: brut - 2 - (tip === 'limit' ? 2 : 6), sifir: brut - (tip === 'limit' ? 0 : 1), tip }); X.poz = null; };
  let onceki = null; const t0 = R[0].t, t1 = R[R.length - 1].t;
  for (const r of R) {
    if (onceki && r.t - onceki.t > 5000) { for (const w of [...duvarlar.values()]) bitir(w, 'boşluk', r.t); for (const X of Object.values(S)) X.poz = null; }
    onceki = r;
    const mid = (r.b + r.a) / 2;
    // 1) bu 250 ms'deki işlemler duvara değdi mi, geçti mi?
    if (r.lo != null) for (const w of [...duvarlar.values()]) {
      const deg = w.s > 0 ? r.lo <= w.p : r.hi >= w.p, gec = w.s > 0 ? r.lo < w.p : r.hi > w.p;
      if (deg) { w.deg = true; w.degSon = true; if (!w.olay && taze(w, r.t)) { w.olay = { t: r.t, s: w.s, p: w.p, sonuc: null }; olaylar.push(w.olay); acikOlay.push(w.olay); } }
      if (gec) bitir(w, taze(w, r.t) ? 'kırıldı' : 'görünmezken geçildi', r.t);
    }
    // 2) anlık görüntü (her 1 sn)
    if (r.d) {
      const esik = Math.max(kat * r.med, min), m = new Map(), kes = { 1: Infinity, '-1': Infinity }, adet = { 1: 0, '-1': 0 };
      for (const [p, usd, sd] of r.d) { m.set(sd + ':' + p, usd); adet[sd]++; if (usd < kes[sd]) kes[sd] = usd; }
      for (const sd of [1, -1]) if (adet[sd] < 10) kes[sd] = 0;
      for (const w of [...duvarlar.values()]) {
        const u = m.get(w.k);
        if (u !== undefined) { w.gorunur = true; w.tGor = r.t; if (u > w.tepe) w.tepe = u; if (u < 0.3 * w.tepe) bitir(w, w.degSon ? 'yendi' : 'çekildi', r.t); else w.degSon = false; }
        else if (!(w.p >= mid * 0.995 && w.p <= mid * 1.005)) bitir(w, 'uzaklaştı', r.t);
        else if (kes[w.s] < 0.3 * w.tepe) bitir(w, w.degSon ? 'yendi' : 'çekildi', r.t);
        else { w.gorunur = false; if (w.olay && !w.olay.sonuc) w.olay.sonuc = 'listeden düştü'; if (r.t - w.tGor > 60000) bitir(w, 'görünmez', r.t); }
      }
      for (const [k, u] of m) if (u >= esik && !duvarlar.has(k)) { const i = k.indexOf(':'); duvarlar.set(k, { k, s: +k.slice(0, i), p: +k.slice(i + 1), t0: r.t, tGor: r.t, gorunur: true, tepe: u, yaklasT: null, deg: false, degSon: false, olay: null, bitti: false }); }
    }
    // 3) fiyatın duvara uzaklığı (yalnız görünen duvar)
    for (const w of duvarlar.values()) { const mes = w.s > 0 ? ((r.b - w.p) / w.p) * 1e4 : ((w.p - r.a) / w.p) * 1e4; if (mes <= 2 && w.yaklasT === null && taze(w, r.t)) { w.yaklasT = r.t; w.degOnce = w.deg; } }
    // 4) dokunuş sonrası: sekme (5 bp geri) / 60 sn'de karar yok
    for (let i = acikOlay.length - 1; i >= 0; i--) { const o = acikOlay[i]; if (o.sonuc) { acikOlay.splice(i, 1); continue; } if (r.t <= o.t) continue; if (o.s > 0 ? mid >= o.p * 1.0005 : mid <= o.p * 0.9995) o.sonuc = 'sekme'; else if (r.t - o.t > 60000) o.sonuc = 'belirsiz'; }
    // 5) öne geçme kâğıt üstü, iki varsayımla
    for (const X of Object.values(S)) {
      const P = X.poz, H = X.H, gitti = (w) => w.bitti || (X.v === 'temkinli' && !w.gorunur);
      const cik = (fiyat, tip) => kapat(X, fiyat, tip, r.t);
      if (P && P.faz === 'bekle' && r.t > P.t0) {
        if (r.lo != null && (P.y > 0 ? r.lo <= P.fiyat : r.hi >= P.fiyat)) {
          P.faz = 'acik'; P.tF = r.t; P.hedef = P.y > 0 ? yuv(Math.ceil((P.fiyat * (1 + H / 1e4)) / tick - 1e-9) * tick) : yuv(Math.floor((P.fiyat * (1 - H / 1e4)) / tick + 1e-9) * tick);
          if (P.y > 0 ? r.lo < P.duvar : r.hi > P.duvar) cik(P.y > 0 ? r.b * (1 - 1e-4) : r.a * (1 + 1e-4), 'piyasa');
        } else if (gitti(P.w) || r.t - P.t0 > 60000) X.poz = null;
      } else if (P && P.faz === 'acik' && r.t > P.tF) {
        const gecti = r.lo != null && (P.y > 0 ? r.lo < P.duvar : r.hi > P.duvar), hedef = r.hi != null && (P.y > 0 ? r.hi >= P.hedef : r.lo <= P.hedef);
        if (gecti || gitti(P.w)) cik(P.y > 0 ? r.b * (1 - 1e-4) : r.a * (1 + 1e-4), 'piyasa');
        else if (hedef) cik(P.hedef, 'limit');
        else if (r.t - P.tF >= 60000) cik(P.y > 0 ? r.b * (1 - 1e-4) : r.a * (1 + 1e-4), 'piyasa');
      }
      if (!X.poz && r.d) {
        let en = null;
        for (const w of duvarlar.values()) { if (!taze(w, r.t)) continue; const mes = w.s > 0 ? ((r.b - w.p) / w.p) * 1e4 : ((w.p - r.a) / w.p) * 1e4; if (mes > 0 && mes <= 10 && (!en || mes < en.mes)) en = { w, mes }; }
        if (en) { X.poz = { faz: 'bekle', w: en.w, y: en.w.s, duvar: en.w.p, fiyat: yuv(en.w.p + en.w.s * tick), t0: r.t }; X.emir++; }
      }
    }
  }
  return { saat: (t1 - t0) / 3.6e6, biten, olaylar, S };
}

const OZET = {};
for (const s of Object.keys(AYAR)) {
  const R = oku(s);
  if (R.length < 1000) { console.log(s, 'yetersiz veri'); continue; }
  const snap = R.filter((r) => r.d);
  console.log(`\n################ ${s} — ${new Date(R[0].t).toISOString()} → ${new Date(R[R.length - 1].t).toISOString()} · ${R.length} satır (${((R[R.length - 1].t - R[0].t) / 3.6e6).toFixed(1)} sa) · ±%0,5 kademe medyanı ${medyan(snap.map((r) => r.med)).toFixed(0)} $ · en büyük kademe medyanı ${medyan(snap.map((r) => Math.max(...r.d.map((x) => x[1])))).toFixed(0)} $`);
  let oncekiSay = -1;
  for (const kat of [10, 5]) {
    const A = analiz(s, R, kat), B = A.biten.filter((w) => w.son !== 'boşluk');
    if (B.length === oncekiSay) { console.log(`(≥5× medyan ile aynı duvarlar — ${s}'de alt sınır ${AYAR[s].min / 1e6} M$ belirleyici)`); continue; }
    oncekiSay = B.length;
    console.log(`\n=== ${kat === 10 ? 'ANA (≥10× medyan)' : 'EK BİLGİ (≥5× medyan)'} · ${B.length} duvar (${(B.length / A.saat).toFixed(1)}/saat) · tepe büyüklük medyanı ${(medyan(B.map((w) => w.tepe)) / 1e6).toFixed(2)} M$ ===`);
    const say = (f) => B.filter(f).length;
    console.log(`1) Nasıl bitti: uzaklaştı ${yuz(say((w) => w.son === 'uzaklaştı'), B.length)} · görünürken çekildi ${yuz(say((w) => w.son === 'çekildi'), B.length)} · görünürken yendi/kırıldı ${yuz(say((w) => w.son === 'yendi' || w.son === 'kırıldı'), B.length)} · listeden düşüp geri gelmedi ${yuz(say((w) => w.son === 'görünmez'), B.length)} · listede yokken fiyat geçti ${yuz(say((w) => w.son === 'görünmezken geçildi'), B.length)}`);
    const om = (f) => (medyan(B.filter(f).map((w) => (w.son === 'görünmez' || w.son === 'görünmezken geçildi' ? w.tGor : w.t1) - w.t0)) / 1000).toFixed(0);
    console.log(`   Görünür kalma süresi medyanı ${om(() => true)} sn`);
    const Y = B.filter((w) => w.yaklasT !== null);
    console.log(`   Fiyat 2 bp yaklaştı (duvar görünürken): ${Y.length} duvar → sonra dokunuldu ${yuz(Y.filter((w) => w.deg).length, Y.length)} · dokunulmadan görünürken çekildi ${yuz(Y.filter((w) => !w.deg && w.son === 'çekildi').length, Y.length)} · dokunulmadan listeden düştü ${yuz(Y.filter((w) => !w.deg && (w.son === 'görünmez' || w.son === 'görünmezken geçildi')).length, Y.length)} · fiyat geri döndü ${yuz(Y.filter((w) => !w.deg && w.son === 'uzaklaştı').length, Y.length)}`);
    const O = A.olaylar.filter((o) => o.sonuc), os = (x) => O.filter((o) => o.sonuc === x).length;
    console.log(`2) Fiyat GÖRÜNEN duvara değince (${O.length} olay, 60 sn): sekme (5 bp geri) ${yuz(os('sekme'), O.length)} · kırılma ${yuz(os('kırılma'), O.length)} · görünürken çekilme ${yuz(os('çekilme'), O.length)} · listeden düştü (bilinmiyor) ${yuz(os('listeden düştü'), O.length)} · karar yok ${yuz(os('belirsiz'), O.length)}`);
    console.log('3) Öne geçme kâğıt üstü (görünen duvar 10 bp içindeyken 1 kademe önüne limit; iyimser dolum):');
    for (const v of VAR) for (const H of HS) {
      const X = A.S[v + H], L = X.isl; if (!L.length) { console.log(`   ${v} H ${H} bp: ${X.emir} emir, dolum yok`); continue; }
      const bin = L.map((x) => x.bin), sif = L.map((x) => x.sifir), gun = (L.length / A.saat) * 24;
      console.log(`   ${v.padEnd(8)} H ${H} bp: ${X.emir} emir → ${L.length} dolum (${yuz(L.length, X.emir)}) · hedefe ulaşan ${yuz(L.filter((x) => x.tip === 'limit').length, L.length)} · brüt ${f2(ort(L.map((x) => x.brut)))} bp · Binance ücretiyle NET ${f2(ort(bin))} bp (t ${f2(tst(bin), 1)}) · sıfır ücretle ${f2(ort(sif))} bp (t ${f2(tst(sif), 1)}) · günde ~${gun.toFixed(0)} işlem`);
      if (kat === 10) OZET[`${s} ${v} H${H}`] = { n: L.length, brut: ort(L.map((x) => x.brut)), bin: ort(bin), tb: tst(bin), sif: ort(sif), ts: tst(sif), gun };
    }
  }
}
console.log('\nÖZET_JSON ' + JSON.stringify(OZET));
