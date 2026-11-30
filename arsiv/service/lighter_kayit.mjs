// LIGHTER BTC HESAP DÜZEYİNDE KAYIT — yalnız herkese açık veri okunur; hesap açılmaz, emir verilmez.
// Amaç: Lighter'da kim, nasıl para kazanıyor? Yavaş (sıfır ücretli) bir piyasa yapıcı ya da Binance'i izleyen sıfır ücretli
// bir alıcı kazanabilir mi?
// Kaydedilenler → data/history/lighter_kayit/<UTC gün>/:
//   fiyat.jsonl  her 250 ms: Binance vadeli en iyi alış/satış + Lighter en iyi alış/satış (Lighter defteri akıştan tutulur)
//                (t = bizim saatimiz, bt = Binance sunucu zamanı; bizim saat Binance'ten ~0,2 sn geride ölçüldü)
//   islem.jsonl  Lighter BTC'nin TÜM işlemleri (ts = Lighter zamanı, al = bize ulaştığı an — analizde fiyatla bu hizalanır):
//                fiyat, miktar, alıcı/satıcı hesap, hangi taraf bekleyen (maker), ücretler,
//                tasfiye mi, maker / taker'ın işlem öncesi pozisyonu
//   defter.jsonl her 10 sn: Lighter defterinin en iyi 100 kademesi, emir başına hesap numarasıyla (kim nerede bekliyor)
//   hesap.jsonl  her 5 dk: en çok bekleyen emirle işlem yapan 40 + en çok alan 10 hesabın bakiyesi, pozisyonu, kâr/zararı
// ÖN KAYITLI ANALİZ (veri toplanmadan yazıldı, 2026-11-23):
//   A) Kazananlar: maker payı > %80 ve hacmi en yüksek hesaplar "piyasa yapıcı"; 24 saatte özsermaye değişimi, 1 milyon $ hacim başına.
//   B) Dolum sonrası kayma: her maker dolumunda Lighter ve Binance orta fiyatının +1 / +5 / +30 / +60 sn sonra maker ALEYHİNE
//      ne kadar gittiği; yakalanan yarım fark − 60 sn kayma = maker'ın dolum başı net kazancı.
//   C) Hızlı (ücret ödeyen, premium) ve yavaş (ücretsiz, standart) maker'lar ayrı: yavaş maker net kazanabiliyor mu?
//   D) Öncülük: Binance orta fiyatının son 0,25–1 sn'lik değişimi Lighter'ın sonraki 0,25–5 sn'lik değişimini gösteriyor mu?
//      300 ms gecikmeli sıfır ücretli bir alıcı, Lighter farkını (gidiş-dönüş) ödedikten sonra kazanır mı?
//   KARAR: "kurulabilir yapı" = C'de yavaş maker net > 0 ve t > 3, YA DA D'de 300 ms gecikme + fark sonrası > 0 ve t > 3.
//          Geçerse bile para yatırmadan önce 7 günlük ileriye kâğıt üstü sınav şart.
// Kullanım: node service/lighter_kayit.mjs [saat=24]
import { appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const SURE = (+process.argv[2] || 24) * 3600 * 1000, bas = Date.now();
const gunDir = () => { const d = join(KOK, 'data', 'history', 'lighter_kayit', new Date().toISOString().slice(0, 10)); mkdirSync(d, { recursive: true }); return d; };
const yaz = (dosya, o) => { try { appendFileSync(join(gunDir(), dosya), JSON.stringify(o) + '\n'); } catch (e) { console.error('yazma', e.message); } };
const sayac = { fiyat: 0, islem: 0, defter: 0, hesap: 0, lYeniden: 0, bYeniden: 0, hata: 0 };
const getir = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'arastirma/1.0' }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(r.status + ''); return r.json(); };

// ---------- Binance en iyi alış/satış ----------
let B = null;
function binanceBagla() {
  const ws = new WebSocket('wss://fstream.binance.com/ws/btcusdt@bookTicker');
  ws.onmessage = (e) => { const j = JSON.parse(e.data); B = { b: +j.b, a: +j.a, t: j.T }; };
  ws.onclose = () => { sayac.bYeniden++; setTimeout(binanceBagla, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* */ } };
}

// ---------- Lighter defter + işlemler ----------
const kitap = { b: new Map(), a: new Map() }; let lZaman = 0;
const hacim = new Map(); // hesap → { mUsd, tUsd }
function uygula(ob, tam) {
  if (tam) { kitap.b.clear(); kitap.a.clear(); }
  for (const [yan, liste] of [['b', ob.bids || []], ['a', ob.asks || []]]) for (const x of liste) { const p = +x.price, s = +x.size; if (s > 0) kitap[yan].set(p, s); else kitap[yan].delete(p); }
}
const enIyi = () => { let bb = -Infinity, ba = Infinity; for (const p of kitap.b.keys()) if (p > bb) bb = p; for (const p of kitap.a.keys()) if (p < ba) ba = p; return isFinite(bb) && isFinite(ba) && bb < ba ? { b: bb, a: ba } : null; };
function islemYaz(t) {
  const r = { id: t.trade_id, ts: t.timestamp, al: Date.now(), tur: t.type, p: +t.price, q: +t.size, usd: +t.usd_amount, satici: t.ask_account_id, alici: t.bid_account_id, makerSatici: t.is_maker_ask,
    mUcret: t.maker_fee ?? null, tUcret: t.taker_fee ?? null, mPoz: t.maker_position_size_before ?? null, tPoz: t.taker_position_size_before ?? null };
  yaz('islem.jsonl', r); sayac.islem++;
  const m = r.makerSatici ? r.satici : r.alici, k = r.makerSatici ? r.alici : r.satici;
  const hm = hacim.get(m) || { mUsd: 0, tUsd: 0 }; hm.mUsd += r.usd; hacim.set(m, hm);
  const hk = hacim.get(k) || { mUsd: 0, tUsd: 0 }; hk.tUsd += r.usd; hacim.set(k, hk);
}
const gorulen = new Set();
function lighterBagla() {
  const ws = new WebSocket('wss://mainnet.zklighter.elliot.ai/stream');
  ws.onopen = () => { ws.send(JSON.stringify({ type: 'subscribe', channel: 'order_book/1' })); ws.send(JSON.stringify({ type: 'subscribe', channel: 'trade/1' })); };
  ws.onmessage = (e) => {
    const j = JSON.parse(e.data);
    if (j.type === 'ping') { ws.send(JSON.stringify({ type: 'pong' })); return; }
    if (j.channel === 'order_book:1' && j.order_book) { uygula(j.order_book, j.type === 'subscribed/order_book'); lZaman = Date.now(); }
    if (j.channel === 'trade:1') for (const t of [...(j.trades || []), ...(j.liquidation_trades || [])]) { if (gorulen.has(t.trade_id)) continue; gorulen.add(t.trade_id); if (gorulen.size > 200000) gorulen.clear(); islemYaz(t); }
  };
  ws.onclose = () => { sayac.lYeniden++; setTimeout(lighterBagla, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* */ } };
}

// ---------- zamanlayıcılar ----------
setInterval(() => { const L = enIyi(); if (!B || !L) return; yaz('fiyat.jsonl', { t: Date.now(), bt: B.t, bb: B.b, ba: B.a, lb: L.b, la: L.a, lEski: Date.now() - lZaman }); sayac.fiyat++; }, 250);
setInterval(async () => {
  try {
    const j = await getir('https://mainnet.zklighter.elliot.ai/api/v1/orderBookOrders?market_id=1&limit=100');
    const k = (l) => l.map((x) => [+x.price, +x.remaining_base_amount, x.owner_account_index]);
    yaz('defter.jsonl', { t: Date.now(), b: k(j.bids), a: k(j.asks) }); sayac.defter++;
  } catch { sayac.hata++; }
}, 10000);
async function hesaplar() {
  const L = [...hacim.entries()], mk = L.sort((a, b) => b[1].mUsd - a[1].mUsd).slice(0, 40).map((x) => x[0]), tk = L.sort((a, b) => b[1].tUsd - a[1].tUsd).slice(0, 10).map((x) => x[0]);
  for (const id of new Set([...mk, ...tk])) {
    try {
      const j = await getir('https://mainnet.zklighter.elliot.ai/api/v1/account?by=index&value=' + id), a = j.accounts && j.accounts[0]; if (!a) continue;
      const poz = (a.positions || []).filter((p) => +p.position !== 0).map((p) => ({ s: p.symbol, yon: p.sign, q: +p.position, giris: +p.avg_entry_price, deger: +p.position_value, kz: +p.unrealized_pnl, fon: +p.total_funding_paid_out }));
      yaz('hesap.jsonl', { t: Date.now(), id, teminat: +a.collateral, serbest: +a.available_balance, tip: a.account_type, mod: a.account_trading_mode, emir: a.total_order_count, poz, hacim: hacim.get(id) }); sayac.hesap++;
    } catch { sayac.hata++; }
    await new Promise((r) => setTimeout(r, 300));
  }
}
setTimeout(hesaplar, 60000); setInterval(hesaplar, 5 * 60000);
setInterval(() => console.log(new Date().toISOString().slice(11, 19), JSON.stringify(sayac), 'hesap sayısı', hacim.size), 10 * 60000);
setTimeout(() => { console.log('KAYIT_BITTI', JSON.stringify(sayac)); process.exit(0); }, SURE);
binanceBagla(); lighterBagla();
console.log(`Lighter hesap kaydı başladı: ${SURE / 3600000} saat → data/history/lighter_kayit/`);
