// DUVAR KAYDI — Binance vadeli BTCUSDT ve SOLUSDT emir defteri, kademe kademe (yalnız herkese açık veri; emir verilmez).
// Soru (kullanıcı): defterde büyük bir alış duvarı (ör. SOL 70,00'de 2 M$) varsa, hemen önüne emir koyup duvarı kalkan olarak
// kullanarak kuruş toplanabilir mi? Bunun için tarihsel kademe verisi yok → canlı kaydediyoruz.
// Defter: diff derinlik akışı (100 ms) + REST anlık görüntü, Binance'in eşitleme kuralıyla (U / u / pu); boşlukta yeniden eşitlenir.
// Kayıt → data/history/duvar_kayit/<UTC gün>/<SEMBOL>.jsonl
//   her 250 ms: {t, b, a (en iyi alış/satış), lo, hi (bu aralıktaki işlem fiyatı en düşük/yüksek), al, sat (agresif alış/satış adet)}
//   her 1 sn  : + {d: [[fiyat, USD, yan(+1 alış/-1 satış)], ...]} orta fiyatın ±%0,5'i içindeki en büyük 10 alış + 10 satış kademesi
// ÖN KAYITLI ANALİZ (veri toplanmadan, 2026-11-23):
//   Duvar = ±%0,5 içinde, o anki ±%0,5 kademelerinin medyanının ≥ 10 katı VE BTC'de ≥ 1 M$, SOL'de ≥ 300 k$ kademe.
//   1) Duvarların ömrü: fiyat duvara 2 bp yaklaştığında duvarın yüzde kaçı hâlâ orada, yüzde kaçı çekildi (≥ %70 azaldı)?
//   2) Fiyat duvara değince: sekme (duvar tutar, fiyat 5 bp geri gider) / kırılma (duvar yenir) / çekilme oranları.
//   3) Öne geçme (penny jumping) kâğıt üstü: duvar varken fiyat 10 bp yakına gelince duvarın 1 kademe önüne limit emir;
//      dolum = o kademede işlem görülmesi; çıkış: +H bp limit (H = 2, 3, 5) ya da duvar çekilir / fiyat duvarın ötesinde işlem
//      görürse piyasa emri; en fazla 60 sn. Maliyet: Binance maker 2 bp + çıkış (limit 2 / piyasa 5+1 bp); Lighter'daki gibi 0 ücretle de.
//   EK (yalnız ilk 30 sn'lik kademe büyüklükleri görüldükten sonra, sonuç görülmeden): SOL'de ±%0,5 kademe medyanı ~260 k$,
//   en büyük ~600 k$ → 10× eşiği nadir olabilir; "≥ 5× medyan" duvarlar da ayrıca BİLGİ olarak raporlanır (karar 10× ile).
//   KARAR: "kuruş toplanabilir" = bir sembolde, ücret sonrası ort. net > 0 ve t > 3 (24 saatlik veride); geçerse daha uzun kayıt şart.
// DÜZELTME (2026-11-23 ~10:00 UTC, analiz sonucu görülmeden): Binance aggTrade akışını /market yoluna taşımış; eski yol
//   hiç işlem göndermediği için ilk ~10 saatte lo/hi/al/sat boş kaldı. O saatlerin işlemleri REST'ten indirildi
//   (replay/binance_islem_indir.mjs). Bundan sonra işlemler /market akışından gelir; kademe listesi 10'dan 20'ye çıkarıldı
//   (bir duvar küçülüp ilk 10'dan düşünce "çekildi" sanılmasın diye).
// Kullanım: node service/duvar_kayit.mjs [saat=24]
import { appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const SURE = (+process.argv[2] || 24) * 3600 * 1000, SEM = ['BTCUSDT', 'SOLUSDT'];
const yaz = (s, o) => { try { const d = join(KOK, 'data', 'history', 'duvar_kayit', new Date().toISOString().slice(0, 10)); mkdirSync(d, { recursive: true }); appendFileSync(join(d, s + '.jsonl'), JSON.stringify(o) + '\n'); } catch (e) { console.error('yazma', e.message); } };
const sayac = { satir: 0, esitle: 0, bosluk: 0, yeniden: 0, hata: 0, islem: 0, iYeniden: 0 };

const D = {}; for (const s of SEM) D[s] = { b: new Map(), a: new Map(), son: null, hazir: false, tampon: [], lo: Infinity, hi: -Infinity, al: 0, sat: 0 };
async function esitle(s) {
  const d = D[s]; d.hazir = false; sayac.esitle++;
  try {
    const r = await fetch(`https://fapi.binance.com/fapi/v1/depth?symbol=${s}&limit=1000`, { signal: AbortSignal.timeout(10000) }); const j = await r.json();
    d.b.clear(); d.a.clear(); for (const [p, q] of j.bids) d.b.set(+p, +q); for (const [p, q] of j.asks) d.a.set(+p, +q);
    const L = j.lastUpdateId; d.son = null;
    const bek = d.tampon.filter((e) => e.u >= L); d.tampon = [];
    for (const e of bek) { if (d.son === null && !(e.U <= L && e.u >= L)) continue; uygula(d, e); }
    d.hazir = true; d.ilkL = L;
  } catch { sayac.hata++; setTimeout(() => esitle(s), 3000); }
}
function uygula(d, e) { for (const [p, q] of e.b) { const x = +p, y = +q; if (y > 0) d.b.set(x, y); else d.b.delete(x); } for (const [p, q] of e.a) { const x = +p, y = +q; if (y > 0) d.a.set(x, y); else d.a.delete(x); } d.son = e.u; }
function islemBagla() {
  const ws = new WebSocket('wss://fstream.binance.com/market/stream?streams=' + SEM.map((s) => s.toLowerCase() + '@aggTrade').join('/'));
  ws.onmessage = (m) => {
    const { data: e } = JSON.parse(m.data), d = D[e.s]; if (!d || e.e !== 'aggTrade') return;
    const p = +e.p; if (p < d.lo) d.lo = p; if (p > d.hi) d.hi = p; if (e.m) d.sat += +e.q; else d.al += +e.q; sayac.islem++;
  };
  ws.onclose = () => { sayac.iYeniden++; setTimeout(islemBagla, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* */ } };
}
function bagla() {
  const akim = SEM.map((s) => s.toLowerCase() + '@depth@100ms').join('/');
  const ws = new WebSocket('wss://fstream.binance.com/stream?streams=' + akim);
  ws.onopen = () => { for (const s of SEM) setTimeout(() => esitle(s), 1500); };
  ws.onmessage = (m) => {
    const { data: e } = JSON.parse(m.data), s = e.s, d = D[s]; if (!d) return;
    if (e.e !== 'depthUpdate') return;
    if (!d.hazir) { d.tampon.push(e); if (d.tampon.length > 5000) d.tampon.shift(); return; }
    if (d.son !== null && e.pu !== d.son) { sayac.bosluk++; d.tampon = [e]; esitle(s); return; }
    uygula(d, e);
  };
  ws.onclose = () => { sayac.yeniden++; for (const s of SEM) D[s].hazir = false; setTimeout(bagla, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* */ } };
}
let tik = 0;
setInterval(() => {
  tik++;
  for (const s of SEM) {
    const d = D[s]; if (!d.hazir) continue;
    let bb = -Infinity, ba = Infinity; for (const p of d.b.keys()) if (p > bb) bb = p; for (const p of d.a.keys()) if (p < ba) ba = p;
    if (!(bb < ba)) continue;
    const r = { t: Date.now(), b: bb, a: ba, lo: isFinite(d.lo) ? d.lo : null, hi: isFinite(d.hi) ? d.hi : null, al: +d.al.toFixed(4), sat: +d.sat.toFixed(4) };
    d.lo = Infinity; d.hi = -Infinity; d.al = 0; d.sat = 0;
    if (tik % 4 === 0) {
      const m = (bb + ba) / 2, alt = m * 0.995, ust = m * 1.005, B = [], A = [];
      for (const [p, q] of d.b) if (p >= alt) B.push([p, Math.round(p * q), 1]);
      for (const [p, q] of d.a) if (p <= ust) A.push([p, Math.round(p * q), -1]);
      const tum = [...B, ...A].map((x) => x[1]).sort((x, y) => x - y); r.med = tum.length ? tum[Math.floor(tum.length / 2)] : 0;
      r.d = [...B.sort((x, y) => y[1] - x[1]).slice(0, 20), ...A.sort((x, y) => y[1] - x[1]).slice(0, 20)];
    }
    yaz(s, r); sayac.satir++;
  }
}, 250);
setInterval(() => console.log(new Date().toISOString().slice(11, 19), JSON.stringify(sayac)), 10 * 60000);
setTimeout(() => { console.log('KAYIT_BITTI', JSON.stringify(sayac)); process.exit(0); }, SURE);
bagla(); islemBagla();
console.log(`Duvar kaydı başladı: ${SEM.join(', ')}, ${SURE / 3600000} saat → data/history/duvar_kayit/`);
