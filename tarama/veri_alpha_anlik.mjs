// BINANCE ALPHA · ZAMAN DAMGALI ANLIK GÖRÜNTÜ — Alpha listesindeki sahip sayısı, likidite, piyasa değeri, dolaşım, 24 saatlik hacim ve
// işlem, hotTag, Alpha puan çarpanı, airdrop/TGE bayrakları, kapalı mı, borsada (spot) listeli mi alanları YALNIZ bugünkü değerdir; geçmişi hiçbir uçta yoktur. Bu betik listeyi her
// saat bir kez kaydeder; böylece bundan SONRASI için bu alanlar geleceğe bakmadan iz olarak kullanılabilir (sahip artışı, likidite
// ekleme/çekme, etiket değişimi, kapanma anı). Geçmiş saatler için bu dosyalardan değer TÜRETİLMEZ.
// Dosya: veri/alpha_anlik/<YYYY-MM>.jsonl — satır başına bir görüntü: { an (sn, isteğin yapıldığı an), saat (sn, saat başı), kolon, satir }.
// Aynı saat ikinci kez kaydedilmez (artımlı, yalnız ekler). Kaynak: herkese açık Alpha liste ucu; anahtar yok, emir yok.
// Kullanım: node tarama/veri_alpha_anlik.mjs [--surekli]
import { existsSync, readFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from './ortak.mjs';
export const ANLIK_KOLON = ['id', 'sahip', 'likidite', 'mcap', 'fdv', 'dolasimArz', 'toplamArz', 'fiyat', 'hacim24', 'islem24', 'etiket', 'kapali', 'cex', 'vadeli', 'puanCarpani', 'airdrop', 'tge', 'satisKapali'];
const sayi = (v) => (v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v);
/** ham liste yanıtı → kayıt satırı (saf). vadeliAdlar: USDT-M vadeli listesindeki coin adları kümesi (yoksa vadeli alanı null) */
export function anlikKayit(T, an, vadeliAdlar) {
  const satir = T.filter((x) => x.alphaId).map((x) => [x.alphaId, sayi(x.holders), sayi(x.liquidity), sayi(x.marketCap), sayi(x.fdv), sayi(x.circulatingSupply), sayi(x.totalSupply), sayi(x.price), sayi(x.volume24h), sayi(x.count24h), x.hotTag || null, x.offline || x.fullyDelisted ? 1 : 0, x.listingCex ? 1 : 0, vadeliAdlar ? (vadeliAdlar.has(String(x.symbol).toUpperCase()) ? 1 : 0) : null, sayi(x.mulPoint), x.onlineAirdrop ? 1 : 0, x.onlineTge ? 1 : 0, x.offsell ? 1 : 0]);
  return { an, saat: Math.floor(an / 3600) * 3600, kolon: ANLIK_KOLON, satir };
}
/** dosyadaki son görüntünün saati (yoksa 0) */
export function sonSaat(dosya) { if (!existsSync(dosya)) return 0; const s = readFileSync(dosya, 'utf8').trimEnd(), i = s.lastIndexOf('\n'); try { return JSON.parse(s.slice(i + 1)).saat || 0; } catch (e) { return 0; } }
/** görüntüyü ekler; aynı saat zaten kayıtlıysa eklemez. Dönüş: eklendi mi */
export function anlikEkle(dizin, kayit) { mkdirSync(dizin, { recursive: true }); const f = join(dizin, new Date(kayit.saat * 1000).toISOString().slice(0, 7) + '.jsonl'); if (sonSaat(f) >= kayit.saat) return false; appendFileSync(f, JSON.stringify(kayit) + '\n'); return true; }
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
async function kos() {
  const API = 'https://www.binance.com/bapi/defi/v1/public/wallet-direct/buw/wallet/cex/alpha/all/token/list'; let T = null;
  for (let d = 0; d < 5 && !T; d++) { try { const r = await fetch(API, { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (r.status === 429 || r.status === 418) { await bekle(60000); continue; } const j = await r.json(); if (j && Array.isArray(j.data)) T = j.data; else await bekle(2000); } catch (e) { await bekle(3000); } }
  if (!T) { console.log('liste alınamadı'); return false; }
  const lf = join(KOK, 'liste.json'); let vad = null; if (existsSync(lf)) vad = new Set(JSON.parse(readFileSync(lf, 'utf8')).filter((m) => m.durum === 'TRADING').map((m) => String(m.s).replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase()));
  const k = anlikKayit(T, Math.floor(Date.now() / 1000), vad), eklendi = anlikEkle(join(KOK, '..', 'alpha_anlik'), k);
  console.log(new Date(k.an * 1000).toISOString().slice(0, 16), 'UTC ·', k.satir.length, 'coin ·', eklendi ? 'kaydedildi' : 'bu saat zaten kayıtlı'); return true;
}
if (process.argv[1] && process.argv[1].endsWith('veri_alpha_anlik.mjs')) {
  if (process.argv.includes('--surekli')) { console.log('sürekli kip: her saat başından 2 dakika sonra. Durdurmak: Ctrl+C'); for (;;) { try { await kos(); } catch (e) { console.log('hata:', (e && e.message) || e); } await bekle(3600000 - (Date.now() % 3600000) + 120000); } }
  else if (!(await kos())) process.exit(1);
}
