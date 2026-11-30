// LIGHTER BTC GERÇEK İŞLEM MALİYETİ ÖLÇÜMÜ — hesap açmadan, işlem yapmadan, yalnız herkese açık emir defteri okunur.
// Her ~5 sn: Lighter BTC (market 1) ve Binance BTCUSDT vadeli defteri. Ölçülenler:
//   · alış-satış farkı (bp) · 5k / 10k / 25k / 50k / 125k $ piyasa emriyle gidiş-dönüş maliyeti (al + sat, ortalamaya göre bp)
//   · Lighter orta fiyatı − Binance orta fiyatı (bp): sinyal Binance'ten, işlem Lighter'da olacağı için iki fiyatın beraber gitmesi
// Çıktı: data/history/lighter_olcum/<gün>.jsonl ; bitince özet yazar.
// Kullanım: node service/lighter_olcum.mjs [dakika=60]
import { appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(KOK, 'data', 'history', 'lighter_olcum'); mkdirSync(DIR, { recursive: true });
const SURE = (+process.argv[2] || 60) * 60 * 1000, ARALIK = 5000, BOYUT = [5000, 10000, 25000, 50000, 125000];
const getir = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'olcum/1.0' }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return r.json(); };

function topla(liste, artan) { const m = new Map(); for (const [p, q] of liste) m.set(p, (m.get(p) || 0) + q); return [...m.entries()].sort((a, b) => (artan ? a[0] - b[0] : b[0] - a[0])); }
/** usd tutarında piyasa emrinin ortalama dolum fiyatı (yetmezse null) */
function vwap(seviyeler, usd) { let kalan = usd, adet = 0, harcanan = 0; for (const [p, q] of seviyeler) { const al = Math.min(kalan, p * q); adet += al / p; harcanan += al; kalan -= al; if (kalan <= 1e-9) return harcanan / adet; } return null; }
function olc(bid, ask) {
  const bb = bid[0][0], ba = ask[0][0], orta = (bb + ba) / 2, o = { orta, fark: ((ba - bb) / orta) * 1e4, gd: {} };
  for (const u of BOYUT) { const a = vwap(ask, u), s = vwap(bid, u); o.gd[u] = a && s ? ((a - s) / orta) * 1e4 : null; }
  return o;
}
async function lighter() {
  const j = await getir('https://mainnet.zklighter.elliot.ai/api/v1/orderBookOrders?market_id=1&limit=250');
  const b = topla(j.bids.map((x) => [+x.price, +x.remaining_base_amount]), false), a = topla(j.asks.map((x) => [+x.price, +x.remaining_base_amount]), true);
  return olc(b, a);
}
async function binance() {
  const j = await getir('https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT&limit=100');
  return olc(j.bids.map((x) => [+x[0], +x[1]]), j.asks.map((x) => [+x[0], +x[1]]));
}

const kayit = [], bas = Date.now();
async function tur() {
  try {
    const [L, B] = await Promise.all([lighter(), binance()]);
    const r = { t: Math.round(Date.now() / 1000), L, B, makas: ((L.orta - B.orta) / B.orta) * 1e4 };
    kayit.push(r); appendFileSync(join(DIR, new Date().toISOString().slice(0, 10) + '.jsonl'), JSON.stringify(r) + '\n');
  } catch (e) { console.error('hata', e.message); }
}
const medyan = (a) => { const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const yuzde = (a, p) => { const s = a.filter((x) => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
function ozet() {
  console.log(`\n${kayit.length} ölçüm, ${((Date.now() - bas) / 60000).toFixed(0)} dk`);
  for (const [ad, k] of [['Lighter', 'L'], ['Binance', 'B']]) {
    console.log(`${ad}: alış-satış farkı medyan ${medyan(kayit.map((r) => r[k].fark)).toFixed(3)} bp (%90'lık ${yuzde(kayit.map((r) => r[k].fark), 0.9).toFixed(3)})`);
    console.log('   piyasa emriyle gidiş-dönüş maliyeti (medyan / %90): ' + BOYUT.map((u) => `${u / 1000}k $ ${medyan(kayit.map((r) => r[k].gd[u])).toFixed(2)} / ${yuzde(kayit.map((r) => r[k].gd[u]), 0.9).toFixed(2)} bp`).join(' · '));
  }
  const m = kayit.map((r) => r.makas), dm = []; for (let i = 1; i < m.length; i++) dm.push(m[i] - m[i - 1]);
  const sd = (a) => { const o = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - o) ** 2, 0) / a.length); };
  console.log(`Lighter − Binance orta fiyat farkı: medyan ${medyan(m).toFixed(2)} bp, oynaklık (sapma) ${sd(m).toFixed(2)} bp, 5 sn'lik değişim sapması ${sd(dm).toFixed(2)} bp`);
}
console.log(`Lighter ölçümü başladı: ${SURE / 60000} dk, her ${ARALIK / 1000} sn → ${DIR}`);
await tur(); const z = setInterval(async () => { await tur(); if (Date.now() - bas >= SURE) { clearInterval(z); ozet(); console.log('OLCUM_BITTI'); } else if (kayit.length % 60 === 0) ozet(); }, ARALIK);
