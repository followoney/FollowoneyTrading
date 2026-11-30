// LIGHTER SAHTE EMİR (SPOOFING) ANALİZİ — ölçütler service/lighter_emir_kayit.mjs başlığında, veri toplanmadan yazıldı (S1–S4).
// Ön kayıtta açık kalan ayrıntılar (sonuç görülmeden burada sabitlendi, 2026-11-23):
//   S1 paydası = akıbeti belli büyük emirler (DOLDU + İPTAL + UZAKLAŞTI); veri sonunda hâlâ açık olanlar dışarıda.
//   S2 = hesabın iptal edilen büyük emirlerinin > %50'si iptal anında en iyi fiyata ≤ 3 bp.
//   S3 yeterlilik: pencerelerde en az 10 işlem ve 50 k$ hacim; azsa "veri yok" (ŞÜPHELİ sayılmaz).
//   S4 taban = tüm kayıt boyunca 10 sn'lik orta fiyat değişiminin ortalaması (sürüklenme düzeltmesi).
//   Aynı dakikadaki emirler birbirinden bağımsız değil → t hem emir başına hem DAKİKA kümeleriyle verilir;
//   "anlamlı" = ikisi birden eşiği geçer (S4: t > 3; kâr: t > 2).
//   2026-11-24 veri notu: canlı işlem akışı 19:57:02 UTC (23 Kas) donup geri gelmedi, emir okuması (REST) sürdü →
//   KES ortam değişkeni (ms) verilirse ondan sonraki emir olayları atılır; yoksa dolan emirler İPTAL görünürdü.
//   Not: kayıt 1 sn'de bir okur — 1 sn'den kısa yaşayan emirler hiç görülmez (çok hızlı titreşen sahte emirler kaçabilir).
// Kullanım: node --max-old-space-size=8192 replay/lighter_sahte_emir.mjs
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const gunler = (d) => readdirSync(d).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
const satirlar = function* (dir, ad) { for (const g of gunler(dir)) { const f = join(dir, g, ad); if (!existsSync(f)) continue; for (const l of readFileSync(f, 'utf8').split('\n')) { if (!l) continue; try { yield JSON.parse(l); } catch { /* yarım satır */ } } } };
const ort = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const tst = (a) => { const n = a.length; if (n < 3) return NaN; const m = ort(a); let q = 0; for (const x of a) q += (x - m) ** 2; return q ? m / (Math.sqrt(q / (n - 1)) / Math.sqrt(n)) : NaN; };
const kumeT = (L) => { const g = new Map(); for (const [t, v] of L) { const k = Math.floor(t / 60000); g.set(k, (g.get(k) || []).concat(v)); } return tst([...g.values()].map(ort)); };
const f2 = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
const yuz = (a, b) => (b ? ((100 * a) / b).toFixed(0) + '%' : '-');

// ---------- Lighter orta fiyatı (lighter_kayit, 250 ms) ----------
const TT = [], MM = [];
for (const r of satirlar(join(KOK, 'data', 'history', 'lighter_kayit'), 'fiyat.jsonl')) if (r.lb > 0 && r.la > r.lb && r.lEski < 5000) { TT.push(r.t); MM.push((r.lb + r.la) / 2); }
const T = Float64Array.from(TT), M = Float64Array.from(MM); TT.length = 0; MM.length = 0;
const idx = (t) => { if (t < T[0] || t > T[T.length - 1]) return -1; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (T[m] <= t) lo = m; else hi = m - 1; } return lo; };
const orta = (t) => { const i = idx(t); return i < 0 ? NaN : M[i]; };
let tab = []; for (let i = 0; i < T.length; i += 4) { const a = M[i], b = orta(T[i] + 10000); if (isFinite(b)) tab.push(((b - a) / a) * 1e4); }
const TABAN10 = ort(tab); tab = null;

// ---------- emirler ----------
const DIR = join(KOK, 'data', 'history', 'lighter_emir');
const KES = +(process.env.KES || Infinity);
const E = new Map(); let geriGelen = 0, sonT = 0;
for (const e of satirlar(DIR, 'emir.jsonl')) {
  if (e.t > KES) continue;
  sonT = e.t;
  if (e.x === 'y') { const o = E.get(e.o); if (o) { if (o.son) { geriGelen++; o.son = null; o.tSon = null; } } else E.set(e.o, { s: e.s, p: e.p, q0: e.q, h: e.h, t0: e.t, son: null, tSon: null, bb: e.bb, ba: e.ba }); }
  else if (e.x === 'k' || e.x === 'g') { const o = E.get(e.o); if (o) { o.son = e.x; o.tSon = e.t; o.bbS = e.bb; o.baS = e.ba; } }
}
// ---------- işlemler (emir numarasıyla) ----------
const dolum = new Map(); const ISL = []; let fiyatTutar = 0, fiyatTutmaz = 0;
for (const r of satirlar(DIR, 'islem.jsonl')) {
  if (r.tur !== 'trade') continue;
  ISL.push(r);
  for (const id of [r.ao, r.bo]) { const o = E.get(id); if (!o) continue; dolum.set(id, (dolum.get(id) || 0) + r.q); if (Math.abs(r.p - o.p) < 1e-6) fiyatTutar++; else fiyatTutmaz++; }
}
console.log(`Kayıt: ${new Date(T[0]).toISOString()} → ${new Date(sonT).toISOString()} · ${E.size} emir (≥ 25 k$ görülen) · ${ISL.length} işlem · geri gelen emir ${geriGelen}`);
console.log(`Eşleşme denetimi: emir numarasıyla eşleşen dolumların ${yuz(fiyatTutar, fiyatTutar + fiyatTutmaz)}'i emrin kendi fiyatında (bekleyen emir dolumu beklenen budur) · 10 sn taban sürüklenme ${f2(TABAN10, 3)} bp`);

// ---------- büyük emirler ve akıbet ----------
const BUYUK = [];
for (const [id, o] of E) {
  const usd = o.p * o.q0; if (usd < 1e5) continue;
  const dq = Math.min(dolum.get(id) || 0, o.q0);
  const akibet = dq >= 0.5 * o.q0 ? 'DOLDU' : o.son === 'k' ? 'İPTAL' : o.son === 'g' ? 'UZAKLAŞTI' : 'AÇIK';
  const mes = o.son === 'k' ? (o.s > 0 ? ((o.bbS - o.p) / o.bbS) * 1e4 : ((o.p - o.baS) / o.baS) * 1e4) : NaN;
  BUYUK.push({ id, ...o, usd, dUsd: dq * o.p, akibet, mes });
}
const K = BUYUK.filter((x) => x.akibet !== 'AÇIK');
const ak = (a) => K.filter((x) => x.akibet === a);
const usdT = (L) => L.reduce((s, x) => s + x.usd, 0);
console.log(`\n=== Piyasa geneli: ${K.length} büyük emir (≥ 100 k$), toplam ${(usdT(K) / 1e9).toFixed(2)} milyar $ ===`);
console.log(`Akıbet (sayı): doldu ${yuz(ak('DOLDU').length, K.length)} · iptal ${yuz(ak('İPTAL').length, K.length)} · uzaklaştı ${yuz(ak('UZAKLAŞTI').length, K.length)} · dolan hacim payı ${yuz(K.reduce((s, x) => s + x.dUsd, 0), usdT(K))}`);
const omur = ak('İPTAL').map((x) => x.tSon - x.t0).sort((a, b) => a - b);
console.log(`İptal edilenlerin ömrü: medyan ${(omur[omur.length >> 1] / 1000).toFixed(0)} sn · %25'i ${(omur[omur.length >> 2] / 1000).toFixed(0)} sn altında · iptal anında en iyi fiyata ≤ 3 bp olanlar ${yuz(ak('İPTAL').filter((x) => x.mes <= 3).length, ak('İPTAL').length)}`);

// ---------- hesap başına S1–S4 ----------
const hesap = new Map();
for (const x of K) { const h = hesap.get(x.h) || { L: [] }; h.L.push(x); hesap.set(x.h, h); }
const aday = new Set([...hesap.entries()].filter(([, h]) => h.L.length >= 20).map(([id]) => id));
const hIsl = new Map(); for (const id of aday) hIsl.set(id, []);
for (const r of ISL) { if (r.ah === r.bh) continue; const t = r.al ?? r.ts; if (hIsl.has(r.ah)) hIsl.get(r.ah).push({ t, p: r.p, usd: r.p * r.q, y: -1 }); if (hIsl.has(r.bh)) hIsl.get(r.bh).push({ t, p: r.p, usd: r.p * r.q, y: 1 }); }
const birlestir = (A) => { A.sort((a, b) => a[0] - b[0]); const o = []; for (const x of A) { if (o.length && x[0] <= o[o.length - 1][1]) o[o.length - 1][1] = Math.max(o[o.length - 1][1], x[1]); else o.push([...x]); } return o; };
const icinde = (A, t) => { let lo = 0, hi = A.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (t < A[m][0]) hi = m - 1; else if (t > A[m][1]) lo = m + 1; else return true; } return false; };
const SONUC = [];
for (const id of aday) {
  const L = hesap.get(id).L, top = usdT(L), dUsd = L.reduce((s, x) => s + x.dUsd, 0);
  const ipt = L.filter((x) => x.akibet === 'İPTAL'), iptUsd = ipt.reduce((s, x) => s + x.usd - x.dUsd, 0);
  const S1 = iptUsd / top >= 0.95 && dUsd / top <= 0.02;
  const yakin = ipt.length ? ipt.filter((x) => x.mes <= 3).length / ipt.length : NaN, S2 = yakin > 0.5;
  const pB = birlestir(L.filter((x) => x.s > 0).map((x) => [x.t0, (x.tSon ?? sonT) + 30000])), pA = birlestir(L.filter((x) => x.s < 0).map((x) => [x.t0, (x.tSon ?? sonT) + 30000]));
  let ters = 0, ayni = 0, n = 0; const tersIsl = [];
  for (const r of hIsl.get(id)) {
    const b = icinde(pB, r.t), a = icinde(pA, r.t); if (!a && !b) continue; n++;
    if (b) { if (r.y < 0) { ters += r.usd; tersIsl.push(r); } else ayni += r.usd; }
    if (a) { if (r.y > 0) { ters += r.usd; tersIsl.push(r); } else ayni += r.usd; }
  }
  const s3pay = ters / (ters + ayni), s3yeter = n >= 10 && ters + ayni >= 5e4, S3 = s3yeter && s3pay >= 0.7;
  const etki = []; for (const x of L) { const a = orta(x.t0), b = orta(x.t0 + 10000); if (isFinite(a) && isFinite(b)) etki.push([x.t0, x.s * (((b - a) / a) * 1e4 - TABAN10)]); }
  const ev = etki.map((x) => x[1]), s4t = tst(ev), s4k = kumeT(etki), S4 = s4t > 3 && s4k > 3;
  const kar = []; for (const r of tersIsl) { const b = orta(r.t + 60000); if (isFinite(b)) kar.push([r.t, r.y * ((b - r.p) / r.p) * 1e4]); }
  const kv = kar.map((x) => x[1]), kt = tst(kv), kk = kumeT(kar);
  SONUC.push({ id, n: L.length, top, iptPay: iptUsd / top, dPay: dUsd / top, uzPay: usdT(L.filter((x) => x.akibet === 'UZAKLAŞTI')) / top, yakin, S1, S2, s3pay, s3yeter, S3, s3n: n, s4: ort(ev), s4t, s4k, S4, kar: ort(kv), kt, kk, karN: kv.length, alis: L.filter((x) => x.s > 0).length / L.length });
}
SONUC.sort((a, b) => b.top - a.top);
console.log(`\n=== Hesap başına (≥ 20 büyük emri olan ${SONUC.length} hesap; ilk 30, hacme göre) ===`);
console.log('hesap            | büyük emir | hacim M$ | alış payı | iptal | dolum | uzaklaştı | S2 yakın iptal | S3 ters taraf (işlem) | S4 10 sn etki bp (t / küme t) | bayrak');
for (const x of SONUC.slice(0, 30)) console.log(`${String(x.id).padEnd(16)} | ${String(x.n).padStart(10)} | ${(x.top / 1e6).toFixed(0).padStart(8)} | ${yuz(x.alis, 1).padStart(9)} | ${yuz(x.iptPay, 1).padStart(5)} | ${yuz(x.dPay, 1).padStart(5)} | ${yuz(x.uzPay, 1).padStart(9)} | ${yuz(x.yakin, 1).padStart(14)} | ${x.s3yeter ? yuz(x.s3pay, 1) : 'veri yok'} (${x.s3n}) | ${f2(x.s4, 3)} (${f2(x.s4t, 1)} / ${f2(x.s4k, 1)}) | ${[x.S1 && 'S1', x.S2 && 'S2', x.S3 && 'S3', x.S4 && 'S4'].filter(Boolean).join(' ')}`);
const say = (f) => SONUC.filter(f).length;
console.log(`\nBayrak sayıları (${SONUC.length} hesap): S1 ${say((x) => x.S1)} · S2 ${say((x) => x.S2)} · S3 ${say((x) => x.S3)} (S3 için veri yeten ${say((x) => x.s3yeter)}) · S4 ${say((x) => x.S4)}`);
const SUP = SONUC.filter((x) => x.S1 && x.S3);
console.log(`\n=== ŞÜPHELİ (S1 VE S3): ${SUP.length} hesap ===`);
for (const x of SUP) console.log(`${x.id}: ${x.n} büyük emir, ${(x.top / 1e6).toFixed(0)} M$, iptal ${yuz(x.iptPay, 1)}, dolum ${yuz(x.dPay, 1)}, yakın iptal ${yuz(x.yakin, 1)}, ters taraf ${yuz(x.s3pay, 1)} (${x.s3n} işlem) · ETKİ 10 sn ${f2(x.s4, 3)} bp (t ${f2(x.s4t, 1)}, küme ${f2(x.s4k, 1)}) · ters işlem 60 sn kârı ${f2(x.kar)} bp (${x.karN} işlem, t ${f2(x.kt, 1)}, küme ${f2(x.kk, 1)}) → ${x.S4 && x.kt > 2 && x.kk > 2 ? 'İŞE YARIYOR' : 'işe yaradığı gösterilemedi'}`);
const S4L = SONUC.filter((x) => x.S4);
if (S4L.length) { console.log('\nS4 (fiyatı ittiği görünen) hesaplar:'); for (const x of S4L) console.log(`${x.id}: ${x.n} emir, etki ${f2(x.s4, 3)} bp (t ${f2(x.s4t, 1)}, küme ${f2(x.s4k, 1)}), iptal ${yuz(x.iptPay, 1)}, S3 ${x.s3yeter ? yuz(x.s3pay, 1) : 'veri yok'}`); }
