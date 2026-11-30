// HİKÂYE VERİSİ — CoinGecko (herkese açık API, anahtarsız): her Binance kontratının coini için kategoriler (ör. "TON Ecosystem",
// "Telegram Apps", "AI Agents"), kısa tanıtım, ana sayfa, ağ, piyasa değeri, tam seyreltilmiş değer, dolaşımdaki / toplam arz.
// Sembol birden çok coine denk gelirse piyasa değeri en büyük olan seçilir. İstekler arasında 4 sn (dakikada ≈ 15). Artımlı.
// Not: piyasa değeri ve arz BUGÜNÜN değeridir; geçmiş sınamada iz olarak kullanılamaz (geleceği sızdırır), yalnız ekranda bilgi.
// Çıktı: data/patlama/hikaye.json. Kullanım: node replay/patlama/veri_hikaye.mjs [--hepsi]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, liste } from './ortak.mjs';
const F = join(KOK, 'hikaye.json'), API = 'https://api.coingecko.com/api/v3', bekle = (ms) => new Promise((s) => setTimeout(s, ms));
const HK = existsSync(F) ? JSON.parse(readFileSync(F, 'utf8')) : {};
async function al(u) {
  for (let d = 0; d < 6; d++) {
    try { const r = await fetch(u, { headers: { accept: 'application/json' } }); if (r.status === 429) { await bekle(65000); continue; } if (!r.ok) { await bekle(5000); continue; } return await r.json(); } catch (e) { await bekle(5000); }
  }
  return null;
}
const sembol = (s) => s.replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toLowerCase();
const L = liste().filter((m) => process.argv.includes('--hepsi') || m.durum === 'TRADING');
const eksik = L.filter((m) => !HK[m.s] || !HK[m.s].kat);
console.log('kontrat', L.length, '· eksik', eksik.length);
// 1) sembol → coin kimliği (50'şer sembol, piyasa değerine göre sıralı gelir)
const ad = {}; for (const m of eksik) (ad[sembol(m.s)] = ad[sembol(m.s)] || []).push(m.s);
const S = Object.keys(ad);
for (let k = 0; k < S.length; k += 50) {
  const j = await al(`${API}/coins/markets?vs_currency=usd&per_page=250&symbols=${S.slice(k, k + 50).join(',')}`); await bekle(4000);
  for (const x of j || []) for (const s of ad[x.symbol] || []) if (!HK[s] || !HK[s].id) HK[s] = { id: x.id, ad: x.name, mcap: x.market_cap, fdv: x.fully_diluted_valuation, dolasim: x.circulating_supply && x.total_supply ? x.circulating_supply / x.total_supply : null, sira: x.market_cap_rank };
}
writeFileSync(F, JSON.stringify(HK));
// 2) kimlik → kategoriler ve tanıtım
let n = 0;
for (const m of eksik) {
  const h = HK[m.s]; if (!h || !h.id || h.kat) continue;
  const j = await al(`${API}/coins/${h.id}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`); await bekle(4000);
  if (!j) continue;
  const tan = ((j.description && j.description.en) || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  h.kat = j.categories || []; h.tanitim = tan.split(/(?<=\.)\s/)[0].slice(0, 240); h.ag = j.asset_platform_id || null; h.site = ((j.links && j.links.homepage) || []).filter(Boolean)[0] || null; h.dogum = j.genesis_date || null;
  if (++n % 10 === 0) { writeFileSync(F, JSON.stringify(HK)); console.log(n + '/' + eksik.length); }
}
writeFileSync(F, JSON.stringify(HK)); console.log('bitti', n);
