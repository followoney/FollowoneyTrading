// ALPHA PANELİ · SUNUCU — Binance Alpha'yı anlık izleyen yerel tarama panosu. Sıfır bağımlılık (yalnız Node yerleşik modülleri).
// Kullanım:  npm run alpha:panel      →  http://127.0.0.1:8070
// YALNIZ OKUR: Binance'in (ve borsa listeleri için OKX ile Bybit'in) herkese açık uçlarından veri çeker; anahtar, imza, emir yok. Mühürlere ve defterlere dokunmaz
// (belgeler/muhurler/on_kayit_v5_oneri.json'u yalnız okur). Yazdığı tek yer mum önbelleğidir: veri/alpha_panel/.
// Yalnız 127.0.0.1'e bağlanır: ağdaki başka cihazlara açık değildir. Ayarlar (ortam değişkeni):
//   ALPHA_PANEL_PORT (8070) · ALPHA_PANEL_VERI (veri/alpha_panel) · ALPHA_PANEL_TOHUM (veri/alpha) · ALPHA_PANEL_HIZ (saniyede istek, 2.5; en çok 5)
//   ALPHA_PANEL_SICAK_SN (60) · ALPHA_PANEL_ILIK_SN (600): sıcak ve öteki coinlerin mum tazeleme aralığı
//   ALPHA_PANEL_EVREN (listeli | tum): açılıştaki tarama evreni. listeli (varsayılan) = yalnız Binance, OKX ya da Bybit'te de listeli
//   coinler taranır ve hacimsiz coine AL sinyali verilmez. Panelin üstündeki "Evren" düğmesi çalışırken değiştirir.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Binance, vadeliYerelCoz } from './kaynak.mjs';
import { Depo } from './depo.mjs';
import { Panel } from './panel.mjs';
import { Borsalar } from './borsa.mjs';

const BU = dirname(fileURLToPath(import.meta.url)), KOK = join(BU, '..'), ARAYUZ = join(BU, 'arayuz');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.png': 'image/png' };
const ID = /^ALPHA_\d{1,7}$/;

/** depodaki dondurulmuş kurallar (salt okunur). Dosya yoksa yalnız K1 (alpha_kayit.json'daki mühürlü kural) kullanılır. */
export function kurallariOku(kok = KOK) {
  const f = join(kok, 'belgeler', 'muhurler', 'on_kayit_v5_oneri.json');
  try { const j = JSON.parse(readFileSync(f, 'utf8')); if (Array.isArray(j.kurallar) && j.kurallar.length) return { kurallar: j.kurallar, durum: String(j.durum || '').split('.')[0] }; } catch (e) { /* aşağıdaki yedek */ }
  return { kurallar: [{ kod: 'AR-K1', ad: 'K1 Uyanan Alpha', K: { tip: 'esik', k: [['tepe90', '<=', 0.25], ['lv3g', '>=', Math.log(1.5)]] } }], durum: 'öneri dosyası bulunamadı; yalnız K1' };
}

/** HTTP isteklerini panelden yanıtlar. Yalnız GET (iki istisna: evren düğmesinin ve "Taramayı başlat"ın POST'u); yalnız yerel Host; coin kimliği ve aralık doğrulanır. */
export function istekIsle(panel, port) {
  // null alanlar gönderilmez (istemci eksik alanı null sayar): durum yanıtı üçte bir küçülür
  const json = (res, kod, veri) => { const b = Buffer.from(JSON.stringify(veri, (k, v) => (v === null ? undefined : v))); res.writeHead(kod, { 'Content-Type': MIME['.json'], 'Content-Length': b.length, 'Cache-Control': 'no-store' }); res.end(b); };
  return async (req, res) => {
    try {
      const host = String(req.headers.host || '');
      if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) { res.writeHead(403); return res.end('yalnız yerel erişim'); }
      const u = new URL(req.url, 'http://x'), yol = u.pathname, q = u.searchParams;
      // Durum değiştiren iki uç: Evren düğmesi ve "Taramayı başlat". Yalnız panelin kendi sayfası çağırabilsin diye özel başlık isterler
      // (başka bir siteden gelen istek bu başlığı ön denetimsiz gönderemez; sunucu ön denetime izin vermez).
      if (req.method === 'POST' && (yol === '/api/evren' || yol === '/api/tara')) {
        if (req.headers['x-alpha-panel'] !== '1') { res.writeHead(403); return res.end('yalnız panelin kendi sayfası'); }
        if (yol === '/api/tara') {
          // manuel tarama: taranan bütün coinlerin verisi şimdi yeniden istenir (emir yok; yalnız okuma sırasını öne alır)
          if (!panel.sira.length) return json(res, 409, { hata: 'Coin listesi henüz inmedi; birkaç saniye sonra yeniden deneyin.' });
          panel.sonIstemci = panel.simdi(); panel.taraBaslat(); return json(res, 200, { tara: panel.taraJson() });
        }
        const mod = q.get('mod'); if (mod !== 'listeli' && mod !== 'tum') return json(res, 400, { hata: 'mod listeli ya da tum olmalı' });
        return json(res, 200, { suzgec: panel.suzgecAyarla({ borsa: mod === 'listeli', ince: mod === 'listeli' }), surum: panel.surum });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET' }); return res.end(); }
      if (yol.startsWith('/api/')) {
        const id = q.get('id') || '';
        if (yol === '/api/durum') {
          panel.sonIstemci = panel.simdi();
          const izle = (q.get('izle') || '').split(',').filter((x) => ID.test(x)).slice(0, 60); if (izle.length) panel.izle(izle);
          if (+q.get('v') === panel.surum) return json(res, 200, { degismedi: true, meta: panel.meta() });
          return json(res, 200, panel.durumJson());
        }
        if (yol === '/api/tara') return json(res, 200, { tara: panel.taraJson() });
        if (yol === '/api/kivilcim') return json(res, 200, panel.kivilcimJson());
        if (yol === '/api/saglik') return json(res, 200, { ok: true, meta: panel.meta() });
        if (yol === '/api/sinyaller') { panel.sonIstemci = panel.simdi(); return json(res, 200, panel.sinyallerJson()); }
        if (!ID.test(id) || !panel.coin.has(id)) return json(res, 404, { hata: 'coin bulunamadı' });
        if (yol === '/api/coin') return json(res, 200, panel.coinJson(id));
        if (yol === '/api/canli') { panel.sonIstemci = panel.simdi(); return json(res, 200, await panel.canliJson(id)); }
        if (yol === '/api/mum') { const r = await panel.mumJson(id, q.get('aralik') || '1h', +q.get('adet') || 500); return r ? json(res, 200, r) : json(res, 400, { hata: 'geçersiz aralık' }); }
        return json(res, 404, { hata: 'bilinmeyen uç' });
      }
      // arayüz dosyaları
      const ad = yol === '/' ? 'index.html' : decodeURIComponent(yol.slice(1)), f = normalize(join(ARAYUZ, ad));
      if (!f.startsWith(ARAYUZ + sep) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('bulunamadı'); }
      const b = readFileSync(f); res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(req.method === 'HEAD' ? undefined : b);
    } catch (e) {
      try { json(res, 500, { hata: String((e && e.message) || e) }); } catch (e2) { res.destroy(); }
    }
  };
}

/** paneli kurar ve döngüleri başlatır. Dönüş: { panel, sunucu, dur } */
export async function basla(o = {}) {
  const port = o.port ?? (+process.env.ALPHA_PANEL_PORT || 8070), veri = o.veri || process.env.ALPHA_PANEL_VERI || join(KOK, 'veri', 'alpha_panel'), tohum = o.tohum || process.env.ALPHA_PANEL_TOHUM || join(KOK, 'veri', 'alpha');
  const K = kurallariOku(), bn = o.bn || new Binance({ hiz: Math.min(5, Math.max(0.2, +process.env.ALPHA_PANEL_HIZ || 2.5)) }), depo = new Depo(veri, existsSync(tohum) ? tohum : null);
  const yerelListe = join(KOK, 'veri', 'patlama', 'liste.json');
  const evren = o.evren || (process.env.ALPHA_PANEL_EVREN === 'tum' ? 'tum' : 'listeli'), borsalar = o.borsalar === undefined ? new Borsalar() : o.borsalar;
  const panel = new Panel({ bn, depo, kurallar: K.kurallar, oneriDurum: K.durum, borsalar, suzgec: { borsa: evren === 'listeli', ince: evren === 'listeli' }, vadeliYerel: () => (existsSync(yerelListe) ? vadeliYerelCoz(JSON.parse(readFileSync(yerelListe, 'utf8'))) : null),
    ayar: { ...(+process.env.ALPHA_PANEL_SICAK_SN ? { sicakSn: +process.env.ALPHA_PANEL_SICAK_SN } : {}), ...(+process.env.ALPHA_PANEL_ILIK_SN ? { ilikSn: +process.env.ALPHA_PANEL_ILIK_SN } : {}), ...(o.ayar || {}) } });
  const sunucu = http.createServer(istekIsle(panel, port));
  await new Promise((coz, red) => { sunucu.once('error', red); sunucu.listen(port, '127.0.0.1', coz); });
  const sayaclar = [], tekrar = (ms, is, hemen = true) => { let calisiyor = false; const kos = async () => { if (calisiyor || panel.durdu) return; calisiyor = true; try { await is(); } catch (e) { panel.sonHata = String((e && e.stack) || e); } finally { calisiyor = false; } }; sayaclar.push(setInterval(kos, ms)); if (hemen) kos(); };
  // sıra önemli: önce işlem çiftleri (hangi paritenin mumu alınacak), sonra liste
  // borsa listeleri ilk ekrandan önce gelsin diye en çok 8 sn beklenir; gelmezse panel Binance bilgisiyle açılır, listeler gelince genişler
  const ilkBorsa = panel.borsaTur().catch(() => false);
  await panel.pariteTur().catch(() => false); await Promise.race([ilkBorsa, new Promise((s) => setTimeout(s, 8000))]); await panel.listeTur().catch(() => false);
  tekrar(20000, async () => { if (!panel.pariteler) await panel.pariteTur(); await panel.listeTur(); }, false);
  tekrar(1800000, () => panel.pariteTur(), false);
  tekrar(60000, () => panel.vadeliTur());
  tekrar(300000, () => panel.borsaTur(), false);
  tekrar(30000, () => depo.durumYaz(), false);
  let hesapSayac; const hesap = () => { if (panel.durdu) return; let kalan = false; try { kalan = panel.hesapTur(80); } catch (e) { panel.sonHata = String((e && e.stack) || e); } hesapSayac = setTimeout(hesap, kalan ? 15 : 500); }; hesap();
  for (let i = 0; i < 3; i++) panel.isci();
  const dur = () => { panel.dur(); for (const s of sayaclar) clearInterval(s); clearTimeout(hesapSayac); return new Promise((coz) => sunucu.close(() => coz())); };
  return { panel, sunucu, dur, port };
}

if (process.argv[1] && process.argv[1].endsWith('sunucu.mjs')) {
  const port = +process.env.ALPHA_PANEL_PORT || 8070;
  try {
    const { panel, dur } = await basla({ port });
    console.log(`Alpha Tarama Paneli  →  http://127.0.0.1:${port}`);
    console.log(`Yalnız okur; emir yok. ${panel.coin.size} coin listelendi. Mum önbelleği: veri/alpha_panel (ilk açılışta geçmiş birkaç dakikada iner).`);
    if (!panel.coin.size) console.log('UYARI: Binance Alpha listesi alınamadı (' + (panel.listeHata || 'bağlantı yok') + '). İnternet bağlantısını denetleyin; panel 20 saniyede bir yeniden dener.');
    console.log('Durdurmak: Ctrl+C');
    let kapaniyor = false; const kapat = () => { if (kapaniyor) return; kapaniyor = true; dur().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); };
    process.on('SIGINT', kapat); process.on('SIGTERM', kapat);
  } catch (e) {
    if (e && e.code === 'EADDRINUSE') console.log(`${port} numaralı kapı kullanımda. Panel zaten açık olabilir: http://127.0.0.1:${port}\nBaşka bir kapı için: ALPHA_PANEL_PORT=8071 npm run alpha:panel`);
    else console.log('Panel başlatılamadı:', (e && e.message) || e);
    process.exit(1);
  }
}
