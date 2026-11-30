// COIN HİKÂYESİ → aggr şablonu: veri/patlama/hikaye.json'daki (CoinGecko) ad, sektör, ağ, piyasa değeri, sıra ve dolaşım oranı
// Tarama Merkezi'nin "Hikâyesi" kutusu için motora gömülür (aggr/engine/merkez-hikaye.js). Sektör adları Türkçeleştirilir,
// fon / endeks / "portföy" gibi sektör olmayan etiketler atılır. Kullanım: node tarama/hikaye_sablona.mjs  (sonra npm run template)
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KOK } from './ortak.mjs';

const BU = dirname(fileURLToPath(import.meta.url)), F = join(KOK, 'hikaye.json'), CIKTI = join(BU, '..', 'aggr', 'engine', 'merkez-hikaye.js');
const KAT = {
  'Gaming (GameFi)': 'Oyun (GameFi)', 'Gaming Platform': 'Oyun platformu', 'Play To Earn': 'Oyna-kazan', 'Gaming Guild': 'Oyun loncası', 'Solana Ecosystem': 'Solana', 'Ethereum Ecosystem': 'Ethereum',
  'Base Ecosystem': 'Base', 'BNB Chain Ecosystem': 'BNB Chain', 'Arbitrum Ecosystem': 'Arbitrum', 'Sui Ecosystem': 'Sui', 'TON Ecosystem': 'TON', 'Bitcoin Ecosystem': 'Bitcoin', 'Avalanche Ecosystem': 'Avalanche',
  'Polygon Ecosystem': 'Polygon', 'Cosmos Ecosystem': 'Cosmos', 'Aptos Ecosystem': 'Aptos', 'Tron Ecosystem': 'Tron', 'Hyperliquid Ecosystem': 'Hyperliquid', 'Sonic Ecosystem': 'Sonic', 'Berachain Ecosystem': 'Berachain',
  Meme: 'Meme', 'Artificial Intelligence (AI)': 'Yapay zekâ', 'AI Agents': 'YZ ajanları', 'AI Applications': 'YZ uygulaması', 'AI Framework': 'YZ altyapısı', 'AI Agent Launchpad': 'YZ ajan rampası',
  'Decentralized Finance (DeFi)': 'DeFi', 'Layer 1 (L1)': 'Katman 1', 'Layer 2 (L2)': 'Katman 2', 'Layer 0 (L0)': 'Katman 0', 'Telegram Apps': 'Telegram uygulaması', 'Real World Assets (RWA)': 'Gerçek varlık (RWA)',
  Infrastructure: 'Altyapı', Sports: 'Spor', 'Fan Token': 'Taraftar tokeni', 'Decentralized Exchange (DEX)': 'Merkeziyetsiz borsa', 'Smart Contract Platform': 'Akıllı sözleşme', 'Zero Knowledge (ZK)': 'Sıfır bilgi (ZK)',
  'Payment Solutions': 'Ödeme', 'Prediction Markets': 'Tahmin piyasası', 'Social Money': 'Sosyal', SocialFi: 'Sosyal', NFT: 'NFT', Metaverse: 'Metaverse', DePIN: 'DePIN', 'Lending/Borrowing Protocols': 'Borç verme',
  'Yield Farming': 'Getiri', 'Data Availability': 'Veri erişimi', Oracle: 'Kâhin (oracle)', Storage: 'Depolama', 'Privacy Coins': 'Gizlilik', 'Privacy Blockchain': 'Gizlilik', 'Liquid Staking': 'Likit stake',
  'Liquid Restaking Tokens': 'Likit yeniden stake', Restaking: 'Yeniden stake', 'Perpetuals': 'Vadeli işlem', 'Derivatives': 'Türev', Stablecoins: 'Stabil coin', 'Interoperability': 'Zincirler arası', 'Cross-chain Communication': 'Zincirler arası',
  'Modular Blockchain': 'Modüler zincir', 'Rollup': 'Rollup', 'Identity': 'Kimlik', 'Governance': 'Yönetişim', 'Music': 'Müzik', 'Entertainment': 'Eğlence', 'Education': 'Eğitim', 'Health': 'Sağlık',
  'Chinese Meme': 'Çin meme', 'Made in China': 'Çin', 'Cat-Themed': 'Kedi', 'Dog-Themed': 'Köpek', 'Frog-Themed': 'Kurbağa', 'Political Meme': 'Siyasi meme', 'Celebrity-Themed': 'Ünlü', 'Pump.fun Ecosystem': 'Pump.fun',
  'Binance Alpha Spotlight': 'Binance Alpha', 'Binance Launchpool': 'Binance Launchpool', 'Binance HODLer Airdrops': 'Binance HODLer', 'Binance Launchpad': 'Binance Launchpad', 'Exchange-based Tokens': 'Borsa tokeni'
};
const AT = /Portfolio|Index|Alleged|Coinbase|GMCI|Ventures|Capital|Holdings|Labs\b|Investment|Backed|Proof of|FTX|Animoca|Delphi|a16z|Multicoin|Pantera|Paradigm|DWF|Galaxy/;
const H = JSON.parse(readFileSync(F, 'utf8')), o = {};
for (const [s, h] of Object.entries(H)) {
  if (!h || !h.ad) continue;
  const kat = []; for (const k of h.kat || []) { if (AT.test(k)) continue; const t = KAT[k] || k; if (!kat.includes(t) && kat.length < 5) kat.push(t); }
  o[s] = [h.ad, kat, h.ag || '', h.mcap ? +h.mcap.toPrecision(3) : 0, h.sira || 0, h.dolasim ? +h.dolasim.toFixed(2) : 0];
}
const tarih = statSync(F).mtime.toISOString().slice(0, 10);
const govde = '  /* =========================== COIN HİKÂYESİ (CoinGecko, ' + tarih + '): tarama/hikaye_sablona.mjs üretir, elle düzenlenmez =========================== */\n' +
  '  // s → [ad, sektörler, ağ, piyasa değeri $, sıra, dolaşım oranı]\n' +
  "  var TM_HIK_T = '" + tarih + "', TM_HIK = " + JSON.stringify(o) + ';\n';
writeFileSync(CIKTI, govde);
console.log(`hikâye: ${Object.keys(o).length} coin · ${(govde.length / 1024).toFixed(0)} KB · ${tarih} → ${CIKTI}`);
