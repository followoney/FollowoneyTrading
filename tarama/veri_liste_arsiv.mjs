// KONTRAT LİSTESİ · ARŞİVDEN (yaklaşık) — fapi.binance.com kapalıyken veri/patlama/liste.json'ı Binance arşivinin klasör dizininden türetir.
// exchangeInfo'nun verdiği alanların YAKLAŞIĞIDIR; farklar:
//   bas    : listelenme günü yerine ilk 1 saatlik mumun zamanı (ilk tur: ilk aylık dosyanın ayı; `kesinlestir` turu: ilk mum).
//   durum  : son mumu son 3 gün içindeyse 'TRADING', değilse 'YOK' (kesinlestir turunda; önce hepsi 'TRADING').
//   etiket : yalnız 'Alpha' türetilir = kontratın coini (1000… önekleri atılmış) veri/alpha/liste.json'da aynı sembolle var.
//            Meme ve sektör etiketleri arşivde YOK → boş. Sektöre dayanan izler (sektorIsi, hkSek, meme) bu listeyle 0 çıkar;
//            mühürlü v2 / v3 / PRO modelleri bu listeyle BİREBİR yeniden üretilemez.
// Her kayıt kaynak: 'arsiv' taşır. exchangeInfo'dan yazılmış gerçek bir liste.json varsa bu betik ona dokunmaz.
// Dizin: https://s3-ap-northeast-1.amazonaws.com/data.binance.vision (data.binance.vision sayfasının kendi kullandığı açık dizin).
// Kullanım: node tarama/veri_liste_arsiv.mjs            → liste.json (mum inmeden önce)
//           node tarama/veri_liste_arsiv.mjs kesinlestir → mumlar indikten sonra bas ve durum mumlardan düzeltilir
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', 'veri', 'patlama'), LF = join(KOK, 'liste.json'), AF = join(KOK, '..', 'alpha', 'liste.json');
const DIZIN = 'https://s3-ap-northeast-1.amazonaws.com/data.binance.vision', SABIT = /^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|EUR|XUSD|USD1|RLUSD|USDE)USDT$/;
export const coinAdi = (s) => s.replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase();
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));
async function dizin(onek) { // onek altındaki alt klasörler ve dosya anahtarları (sayfalı)
  const K = [], D = []; let isaret = '';
  for (;;) {
    let x = null; for (let d = 0; d < 5 && x === null; d++) { try { const r = await fetch(`${DIZIN}?delimiter=/&prefix=${encodeURIComponent(onek)}${isaret ? '&marker=' + encodeURIComponent(isaret) : ''}`); if (r.ok) x = await r.text(); else await bekle(2000); } catch (e) { await bekle(2000); } }
    if (x === null) throw new Error('dizin okunamadı: ' + onek);
    for (const m of x.matchAll(/<CommonPrefixes><Prefix>([^<]+)<\/Prefix>/g)) K.push(m[1]);
    for (const m of x.matchAll(/<Key>([^<]+)<\/Key>/g)) D.push(m[1]);
    const n = x.match(/<NextMarker>([^<]+)<\/NextMarker>/); if (!/<IsTruncated>true/.test(x) || !n) break; isaret = n[1].replace(/&amp;/g, '&');
  }
  return { K, D };
}
const eski = existsSync(LF) ? JSON.parse(readFileSync(LF, 'utf8')) : [];
if (eski.length && !eski.every((x) => x.kaynak === 'arsiv')) { console.log('liste.json exchangeInfo kaynaklı: dokunulmadı.'); process.exit(0); }
if (process.argv[2] === 'kesinlestir') {
  const su = Date.now() / 1000; let n = 0;
  for (const m of eski) { const f = join(KOK, `${m.s}_1h.bin`); if (!existsSync(f)) { m.durum = 'YOK'; continue; } const b = readFileSync(f); if (b.length < 64) { m.durum = 'YOK'; continue; } m.bas = b.readDoubleLE(0); m.durum = b.readDoubleLE(b.length - 64) >= su - 3 * 86400 ? 'TRADING' : 'YOK'; n++; }
  writeFileSync(LF, JSON.stringify(eski)); console.log('kesinleşti', n, '· işlemde', eski.filter((x) => x.durum === 'TRADING').length, '· Alpha', eski.filter((x) => x.etiket.includes('Alpha')).length);
} else {
  mkdirSync(KOK, { recursive: true });
  const ALPHA = new Set(existsSync(AF) ? JSON.parse(readFileSync(AF, 'utf8')).map((x) => String(x.s).toUpperCase()) : []);
  const ad = (p) => p.split('/').filter(Boolean).pop(), S = new Set();
  for (const tur of ['monthly', 'daily']) for (const p of (await dizin(`data/futures/um/${tur}/klines/`)).K) { const s = ad(p); if (/USDT$/.test(s) && !SABIT.test(s)) S.add(s); }
  const L = [], sira = [...S].sort();
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (sira.length) {
      const s = sira.shift(); let ilk = null;
      for (const tur of ['monthly', 'daily']) { const { D } = await dizin(`data/futures/um/${tur}/klines/${s}/1h/`); const t = D.map((k) => (k.match(/-1h-(\d{4}-\d{2}(?:-\d{2})?)\.zip$/) || [])[1]).filter(Boolean).sort()[0]; if (t) { const z = Date.parse(t.length === 7 ? t + '-01' : t) / 1000; ilk = ilk === null ? z : Math.min(ilk, z); } }
      if (ilk !== null) L.push({ s, durum: 'TRADING', bas: ilk, etiket: ALPHA.has(coinAdi(s)) ? ['Alpha'] : [], kaynak: 'arsiv' });
    }
  }));
  L.sort((a, b) => (a.s < b.s ? -1 : 1)); writeFileSync(LF, JSON.stringify(L));
  console.log('kontrat', L.length, '· Alpha', L.filter((x) => x.etiket.includes('Alpha')).length, '· Alpha listesi', ALPHA.size ? 'var' : 'YOK (etiketsiz)');
}
