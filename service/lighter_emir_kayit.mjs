// LIGHTER EMİR ÖMRÜ KAYDI — sahte emir (spoofing) taraması için. Yalnız herkese açık veri; hesap açılmaz, emir verilmez.
// Her 1 sn Lighter BTC defterinin her iki yanında 250'şer emir (orta fiyatın ~±20 bp'si) emir numarası ve hesap numarasıyla okunur.
// Kayıt → data/history/lighter_emir/<UTC gün>/
//   emir.jsonl  yalnız ≥ 25 k$ emirlerin olayları: y = yeni (yan, fiyat, adet, hesap) · d = adet değişti · k = kayboldu (görüş
//               alanının içindeyken: iptal ya da dolum) · g = görüş alanının dışına çıktı (fiyat uzaklaştı) · her olayda o anki en iyi alış/satış
//   islem.jsonl tüm işlemler, EMİR NUMARALARIYLA (ask_id / bid_id) → kaybolan emir doldu mu, iptal mi, kesin ayrılır
// ÖN KAYITLI ÖLÇÜTLER (veri toplanmadan, 2026-11-23):
//   Büyük emir = ≥ 100 k$. Akıbet: DOLDU (emir numarasıyla işlemlerin toplamı ≥ adetin %50'si) / İPTAL (görüş alanında kayboldu,
//   dolum < %50) / UZAKLAŞTI. Fiyata yakınlık = yaşarken en iyi fiyata en kısa uzaklık (bp).
//   NOT: piyasa yapıcılar da emirlerinin çoğunu iptal eder — yüksek iptal oranı TEK BAŞINA kanıt değildir.
//   Şüphe ölçütleri (hesap başına, 24 saat):
//     S1 büyük emir hacminin ≥ %95'i iptal, dolum ≤ %2;
//     S2 iptallerin çoğu fiyat yaklaşınca (iptal anında en iyi fiyata ≤ 3 bp);
//     S3 TERS TARAF: büyük alış emri dururken ve iptalden sonraki 30 sn içinde hesabın gerçekleşen işlem hacminin ≥ %70'i SATIŞ
//        (satış emrinde aynası) — klasik sahte emir: bir yanda duvar göster, öbür yanda sat;
//     S4 ETKİ: hesabın büyük emri belirdikten sonraki 10 sn'de Lighter orta fiyatı emrin "itmek istediği" yöne (alış duvarı → yukarı)
//        tüm zamanların ortalamasından anlamlı fazla gidiyor mu (t > 3)?
//   ŞÜPHELİ = S1 VE S3 (S2 destekleyici). "İŞE YARIYOR" = S4 anlamlı VE şüphelinin ters taraf işlemleri 60 sn sonra kârda (t > 2).
// Kullanım: node service/lighter_emir_kayit.mjs [saat=24]
import { appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const SURE = (+process.argv[2] || 24) * 3600 * 1000, ESIK = 25000;
const yaz = (f, o) => { try { const d = join(KOK, 'data', 'history', 'lighter_emir', new Date().toISOString().slice(0, 10)); mkdirSync(d, { recursive: true }); appendFileSync(join(d, f), JSON.stringify(o) + '\n'); } catch (e) { console.error('yazma', e.message); } };
const sayac = { okuma: 0, y: 0, d: 0, k: 0, g: 0, islem: 0, hata: 0, yeniden: 0 };
let onceki = new Map(); // emir no → {s, p, q, h}

async function oku() {
  try {
    const r = await fetch('https://mainnet.zklighter.elliot.ai/api/v1/orderBookOrders?market_id=1&limit=250', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) { sayac.hata++; return; } const j = await r.json(); sayac.okuma++;
    const t = Date.now(), simdi = new Map();
    for (const [liste, s] of [[j.bids, 1], [j.asks, -1]]) for (const x of liste) simdi.set(x.order_index, { s, p: +x.price, q: +x.remaining_base_amount, h: x.owner_account_index });
    const bb = +j.bids[0].price, ba = +j.asks[0].price, altSinir = +j.bids[j.bids.length - 1].price, ustSinir = +j.asks[j.asks.length - 1].price;
    for (const [o, e] of simdi) {
      if (e.p * e.q < ESIK && !onceki.has(o)) continue;
      const eski = onceki.get(o);
      if (!eski) { yaz('emir.jsonl', { t, x: 'y', o, s: e.s, p: e.p, q: e.q, h: e.h, bb, ba }); sayac.y++; }
      else if (Math.abs(eski.q - e.q) > 1e-9) { yaz('emir.jsonl', { t, x: 'd', o, q: e.q, bb, ba }); sayac.d++; }
    }
    for (const [o, e] of onceki) {
      if (simdi.has(o)) continue;
      const disarida = e.s > 0 ? e.p < altSinir : e.p > ustSinir;
      yaz('emir.jsonl', { t, x: disarida ? 'g' : 'k', o, bb, ba }); sayac[disarida ? 'g' : 'k']++;
    }
    onceki = new Map([...simdi].filter(([o, e]) => e.p * e.q >= ESIK || onceki.has(o)));
  } catch { sayac.hata++; }
}
function islemBagla() {
  const ws = new WebSocket('wss://mainnet.zklighter.elliot.ai/stream'); const gor = new Set();
  ws.onopen = () => ws.send(JSON.stringify({ type: 'subscribe', channel: 'trade/1' }));
  ws.onmessage = (m) => {
    const j = JSON.parse(m.data); if (j.type === 'ping') { ws.send(JSON.stringify({ type: 'pong' })); return; }
    if (j.channel !== 'trade:1') return;
    for (const x of [...(j.trades || []), ...(j.liquidation_trades || [])]) {
      if (gor.has(x.trade_id)) continue; gor.add(x.trade_id); if (gor.size > 100000) gor.clear();
      yaz('islem.jsonl', { ts: x.timestamp, al: Date.now(), tur: x.type, p: +x.price, q: +x.size, ao: x.ask_id, bo: x.bid_id, ah: x.ask_account_id, bh: x.bid_account_id, ma: x.is_maker_ask }); sayac.islem++;
    }
  };
  ws.onclose = () => { sayac.yeniden++; setTimeout(islemBagla, 2000); };
  ws.onerror = () => { try { ws.close(); } catch { /* */ } };
}
let mesgul = false;
setInterval(async () => { if (mesgul) return; mesgul = true; await oku(); mesgul = false; }, 1000);
setInterval(() => console.log(new Date().toISOString().slice(11, 19), JSON.stringify(sayac)), 10 * 60000);
setTimeout(() => { console.log('KAYIT_BITTI', JSON.stringify(sayac)); process.exit(0); }, SURE);
islemBagla();
console.log(`Lighter emir ömrü kaydı başladı: ${SURE / 3600000} saat → data/history/lighter_emir/`);
