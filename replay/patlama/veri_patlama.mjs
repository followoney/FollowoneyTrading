// PATLAMA VERİSİ — bütün Binance USDT-M sürekli vadeli kripto kontratları (işlemdeki VE listeden çıkarılmış olanlar: yalnız
// hayatta kalanlara bakmak "patlayıp sönenleri" saklar), 1 saatlik mum, son GUN gün (ya da listelenmeden bu yana).
// Dosya: data/patlama/<SEMBOL>_1h.bin = Float64 [t(sn), o, h, l, c, hacim(USD), işlem sayısı, alıcı hacmi(USD)] × mum.
// Liste ve etiketler (Alpha, Meme, listelenme günü, durum): data/patlama/liste.json. Artımlı: yeniden çalışınca yalnız kuyruk iner.
// İstek sınırı: yanıt başlığındaki dakikalık ağırlık izlenir, 1500'ü geçince dakika dolana dek beklenir.
// Kullanım: node replay/patlama/veri_patlama.mjs [gun=730]
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, appendFileSync, truncateSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'patlama');
const GUN = +process.argv[2] || 730, SN = 3600, ALAN = 8, API = 'https://fapi.binance.com';
mkdirSync(KOK, { recursive: true });
const KILIT = join(KOK, '.kilit');
if (existsSync(KILIT)) { const p = +readFileSync(KILIT, 'utf8'); let canli = false; try { process.kill(p, 0); canli = p !== process.pid; } catch (e) {} if (canli) { console.log('başka indirme çalışıyor (pid ' + p + ')'); process.exit(0); } }
writeFileSync(KILIT, String(process.pid));
process.on('exit', () => { try { if (+readFileSync(KILIT, 'utf8') === process.pid) unlinkSync(KILIT); } catch (e) {} });
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
let agirlik = 0;
async function al(u) {
  for (let d = 0; d < 6; d++) {
    if (agirlik > 1500) { await bekle(61000 - (Date.now() % 60000)); agirlik = 0; }
    try {
      const r = await fetch(u); agirlik = +r.headers.get('x-mbx-used-weight-1m') || agirlik;
      if (r.status === 429 || r.status === 418) { await bekle(65000); continue; }
      const j = await r.json(); if (Array.isArray(j)) return j; if (j && j.code === -1121) return []; await bekle(2000);
    } catch (e) { await bekle(3000); }
  }
  return null;
}
// onarım: zaman sırası bozulan / dilime oturmayan / h < l ilk mumdan sonrası kesilir
function onar(f) {
  const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); let son = -Infinity, k = 0;
  for (; k < n; k++) { const o = k * ALAN * 8, t = b.readDoubleLE(o), h = b.readDoubleLE(o + 16), l = b.readDoubleLE(o + 24); if (!(t > son) || t % SN !== 0 || !(h >= l)) break; son = t; }
  if (k < n || b.length !== n * ALAN * 8) { truncateSync(f, k * ALAN * 8); console.log('onarıldı', f.split(/[\\/]/).pop(), n, '→', k); }
}
const bilgi = await fetch(API + '/fapi/v1/exchangeInfo').then((r) => r.json());
const SABIT = /^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|EUR|XUSD|USD1|RLUSD|USDE)USDT$/;
const liste = bilgi.symbols.filter((x) => x.contractType === 'PERPETUAL' && x.quoteAsset === 'USDT' && x.underlyingType === 'COIN' && !SABIT.test(x.symbol))
  .map((x) => ({ s: x.symbol, durum: x.status, bas: Math.floor(x.onboardDate / 1000), etiket: x.underlyingSubType || [] }));
const lf = join(KOK, 'liste.json'), eski = existsSync(lf) ? JSON.parse(readFileSync(lf, 'utf8')) : [];
// eskiden listede olup artık exchangeInfo'da görünmeyenler de korunur (tam silinmiş kontratlar)
for (const e of eski) if (!liste.some((x) => x.s === e.s)) liste.push({ ...e, durum: 'YOK' });
writeFileSync(lf, JSON.stringify(liste));
console.log('kontrat:', liste.length, '· işlemde', liste.filter((x) => x.durum === 'TRADING').length, '· Alpha', liste.filter((x) => x.etiket.includes('Alpha')).length);
const su = Date.now(), alt = su - GUN * 86400000;
let bitti = 0, toplam = 0;
async function indir(c) {
  const f = join(KOK, `${c.s}_1h.bin`); let bas = Math.max(alt, c.bas * 1000 - SN * 1000);
  if (existsSync(f)) { onar(f); const boy = statSync(f).size; if (boy >= ALAN * 8) { const b = readFileSync(f); bas = (b.readDoubleLE(boy - ALAN * 8) + SN) * 1000; } }
  let yeni = 0;
  while (bas < su - SN * 1000) {
    const j = await al(`${API}/fapi/v1/klines?symbol=${c.s}&interval=1h&startTime=${bas}&limit=1000`);
    if (!j || !j.length) break;
    const kapali = j.filter((x) => x[6] < su); if (!kapali.length) break;
    const buf = Buffer.alloc(kapali.length * ALAN * 8);
    kapali.forEach((x, k) => { [x[0] / 1000, +x[1], +x[2], +x[3], +x[4], +x[7], +x[8], +x[10]].forEach((y, q) => buf.writeDoubleLE(y, (k * ALAN + q) * 8)); });
    appendFileSync(f, buf); yeni += kapali.length; bas = j[j.length - 1][0] + SN * 1000;
    if (j.length < 1000) break;
  }
  toplam += yeni; if (++bitti % 50 === 0) console.log(`${bitti}/${liste.length} kontrat · ${toplam} yeni mum`);
}
// 4 işçi paralel (ağırlık sınırı ortak sayaçla korunur)
const sira = [...liste]; await Promise.all([0, 1, 2, 3].map(async () => { while (sira.length) await indir(sira.shift()); }));
console.log('bitti ·', toplam, 'yeni mum');
