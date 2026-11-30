// VERİ BESLEME HATTI — örüntü makinesinin sınav havuzu.
// Binance USDT-M vadelide son 24 saat hacmi en yüksek N coin (sabit paralar hariç), 5d / 15d / 1s mumlar, D gün geriye.
// Her seri ikili dosya: data/havuz/<SEMBOL>_<dilim>.bin = Float64 [t(sn), o, h, l, c, hacim(USD), alıcı hacmi(USD)] × mum.
// Yeniden çalıştırınca yalnız eksik kuyruk iner (artımlı). Liste data/havuz/liste.json'a yazılır (sonraki koşular aynı listeyi kullanır).
// Kullanım: node replay/oruntu/veri_havuzu.mjs [coinSayisi=30] [gun=730]
import { existsSync, readFileSync, writeFileSync, mkdirSync, statSync, appendFileSync, truncateSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'havuz');
const SAYI = +process.argv[2] || 30, GUN = +process.argv[3] || 730, DILIM = { '5m': 300, '15m': 900, '1h': 3600 }, ALAN = 7;
mkdirSync(KOK, { recursive: true });
// Kilit: aynı anda iki indirme aynı dosyalara yazmasın (yazarsa mumlar çiftlenir).
const KILIT = join(KOK, '.kilit');
if (existsSync(KILIT)) { const p = +readFileSync(KILIT, 'utf8'); let canli = false; try { process.kill(p, 0); canli = p !== process.pid; } catch (e) { canli = false; } if (canli) { console.log('başka indirme çalışıyor (pid ' + p + '), çıkıyorum'); process.exit(0); } }
writeFileSync(KILIT, String(process.pid));
process.on('exit', () => { try { if (+readFileSync(KILIT, 'utf8') === process.pid) unlinkSync(KILIT); } catch (e) {} });
// Onarım: dosya baştan taranır; zaman sırası bozulan, dilime oturmayan ya da tutarsız (h < l) ilk mumdan sonrası kesilir.
function onar(f, sn) {
  const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); let son = -Infinity, k = 0;
  for (; k < n; k++) { const o = k * ALAN * 8, t = b.readDoubleLE(o), h = b.readDoubleLE(o + 16), l = b.readDoubleLE(o + 24); if (!(t > son) || t % sn !== 0 || !(h >= l)) break; son = t; }
  if (k < n || b.length !== n * ALAN * 8) { truncateSync(f, k * ALAN * 8); console.log('onarıldı', f.split(/[\\/]/).pop(), n, '→', k, 'mum'); }
}
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
async function al(u) { for (let d = 0; d < 5; d++) { try { const r = await fetch(u); if (r.status === 429 || r.status === 418) { await bekle(60000); continue; } const j = await r.json(); if (Array.isArray(j)) return j; await bekle(2000); } catch (e) { await bekle(3000); } } return null; }
let liste;
const lf = join(KOK, 'liste.json');
if (existsSync(lf)) liste = JSON.parse(readFileSync(lf, 'utf8'));
else {
  // Yalnız kripto sürekli vadeli (hisse / emtia / ön piyasa yok), işlemde, en az 1 yıllık geçmişi olanlar; sabit paralar hariç.
  const bilgi = await fetch('https://fapi.binance.com/fapi/v1/exchangeInfo').then((r) => r.json()), esik = Date.now() - 365 * 86400000;
  const uygun = new Set(bilgi.symbols.filter((x) => x.contractType === 'PERPETUAL' && x.underlyingType === 'COIN' && x.quoteAsset === 'USDT' && x.status === 'TRADING' && x.onboardDate <= esik).map((x) => x.symbol));
  const t = await al('https://fapi.binance.com/fapi/v1/ticker/24hr');
  liste = t.filter((x) => uygun.has(x.symbol) && !/^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|EUR|XUSD|USD1|RLUSD)USDT$/.test(x.symbol)).sort((a, b) => +b.quoteVolume - +a.quoteVolume).slice(0, SAYI).map((x) => x.symbol);
  writeFileSync(lf, JSON.stringify(liste));
}
console.log('havuz:', liste.length, 'coin →', liste.join(' '));
const su = Date.now();
for (const sem of liste) for (const [d, sn] of Object.entries(DILIM)) {
  const f = join(KOK, `${sem}_${d}.bin`); let bas = su - GUN * 86400000;
  if (existsSync(f)) { onar(f, sn); const boy = statSync(f).size; if (boy >= ALAN * 8) { const b = readFileSync(f), son = b.readDoubleLE(boy - ALAN * 8); bas = (son + sn) * 1000; } }
  let yeni = 0;
  while (bas < su - sn * 1000) {
    const j = await al(`https://fapi.binance.com/fapi/v1/klines?symbol=${sem}&interval=${d}&startTime=${bas}&limit=1500`);
    if (!j || !j.length) break;
    const kapali = j.filter((x) => x[6] < su); if (!kapali.length) break;
    const buf = Buffer.alloc(kapali.length * ALAN * 8);
    kapali.forEach((x, k) => { const v = [x[0] / 1000, +x[1], +x[2], +x[3], +x[4], +x[7], +x[10]]; v.forEach((y, q) => buf.writeDoubleLE(y, (k * ALAN + q) * 8)); });
    appendFileSync(f, buf); yeni += kapali.length; bas = j[j.length - 1][0] + sn * 1000;
    await bekle(300);
  }
  console.log(sem, d, '+' + yeni, 'mum');
}
console.log('bitti');
