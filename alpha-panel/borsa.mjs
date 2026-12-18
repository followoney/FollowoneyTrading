// ALPHA PANELİ · BORSA LİSTELERİ — bir Alpha coini büyük borsalarda da işlem görüyor mu? Yalnız okur: anahtar, imza, emir yok.
//   Binance : Alpha listesinin kendi alanı (listingCex) ve vadeli kontrat listesi → panel.mjs içinde okunur, burada istek atılmaz
//   OKX     : www.okx.com/api/v5/market/tickers   (instType=SPOT ve SWAP)   → USDT çiftleri: son fiyat ve 24 saatlik hacim
//   Bybit   : api.bybit.com/v5/market/tickers     (category=spot ve linear) → USDT çiftleri: son fiyat ve 24 saatlik hacim
// Eşleştirme AD + FİYAT iledir: borsadaki "ABC-USDT" çifti, Alpha'daki ABC coiniyle ancak fiyatları birbirini tutuyorsa (±%20) aynı
// sayılır. Yalnız ada bakmak yanıltır: farklı tokenler aynı kısaltmayı taşıyabilir.
// Bir borsa bu konumdan kapalıysa (HTTP 403 / 451) o borsa "yok" sayılır; başka adres, vekil ya da dolanma DENENMEZ (kaynak.mjs kuralı).
import { Kuyruk } from './kaynak.mjs';

export const OKX = 'https://www.okx.com', BYBIT = 'https://api.bybit.com';
/** panelin tanıdığı borsalar (sırayla gösterilir). BN'nin verisi Alpha listesinden ve vadeli listesinden gelir. */
export const BORSALAR = [{ kod: 'BN', ad: 'Binance' }, { kod: 'OKX', ad: 'OKX' }, { kod: 'BYBIT', ad: 'Bybit' }];
/** aynı adlı borsa çifti ile Alpha fiyatı en çok bu kadar ayrışabilir (oran olarak); fazlası "başka token" sayılır */
export const FIYAT_PAYI = 0.2;
/** borsa verisi bu kadar saniyeden eskiyse "eski" diye bildirilir (liste yine kullanılır: listeler dakikalar içinde değişmez) */
export const ESKI_SN = 1800;
const KAT = /^(1000000|100000|10000|1000|1M)(?=[A-Z0-9])/;
const sayi = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);

/** OKX "tickers" yanıtı → [{ ad, tur, fiyat, hacim }]. tur: 'spot' | 'vadeli'. Yalnız USDT çiftleri.
 *  Hacim (USD): spotta volCcy24h zaten USDT'dir; sürekli kontratta volCcy24h coin adedidir, son fiyatla çarpılır. */
export function okxCoz(veri, tur) {
  const R = [];
  for (const x of veri && Array.isArray(veri.data) ? veri.data : []) {
    const p = String((x && x.instId) || '').split('-');
    if (p[1] !== 'USDT' || (tur === 'spot' ? p.length !== 2 : p.length !== 3 || p[2] !== 'SWAP')) continue;
    const fiyat = sayi(x.last), v = sayi(x.volCcy24h); if (!(fiyat > 0) || !p[0]) continue;
    R.push({ ad: p[0].toUpperCase(), tur, fiyat, hacim: v === null ? null : tur === 'spot' ? v : v * fiyat });
  }
  return R;
}
/** Bybit "tickers" yanıtı → [{ ad, tur, fiyat, hacim }]. Yalnız USDT ile biten semboller (tarihli vadeliler ve USDC "PERP"ler dışarıda).
 *  Vadelide "1000PEPEUSDT" gibi çarpanlı adlar sadeleşir ve fiyat çarpana bölünür. turnover24h USDT'dir. */
export function bybitCoz(veri, tur) {
  const R = [];
  for (const x of veri && veri.result && Array.isArray(veri.result.list) ? veri.result.list : []) {
    const s = String((x && x.symbol) || '').toUpperCase(); if (!s.endsWith('USDT') || s.length < 5) continue;
    let ad = s.slice(0, -4), kat = 1;
    if (tur === 'vadeli') { const m = KAT.exec(ad); if (m) { kat = m[1] === '1M' ? 1e6 : +m[1]; ad = ad.slice(m[1].length); } }
    const f = sayi(x.lastPrice); if (!(f > 0) || !ad) continue;
    R.push({ ad, tur, fiyat: f / kat, hacim: sayi(x.turnover24h) });
  }
  return R;
}
/** { OKX: [öğe…], BYBIT: [öğe…] } → Map(AD → [{ kod, tur, fiyat, hacim }]) */
export function borsaDizin(ogeler) {
  const M = new Map();
  for (const [kod, L] of Object.entries(ogeler || {})) for (const e of L || []) { if (!M.has(e.ad)) M.set(e.ad, []); M.get(e.ad).push({ kod, tur: e.tur, fiyat: e.fiyat, hacim: e.hacim }); }
  return M;
}
/** Bir Alpha coininin (ad, fiyat) borsa dizinindeki karşılıkları: adı aynı VE fiyatı ±pay içinde olan çiftler. Fiyat bilinmiyorsa eşleşme yok. */
export function borsaEsle(ad, fiyat, dizin, pay = FIYAT_PAYI) {
  if (!dizin || !(fiyat > 0)) return [];
  const L = dizin.get(String(ad || '').toUpperCase()); if (!L) return [];
  const sinir = Math.log(1 + pay);
  return L.filter((e) => e.fiyat > 0 && Math.abs(Math.log(e.fiyat / fiyat)) <= sinir);
}

/** OKX ve Bybit listelerini tutan istemci. tur() dört isteği atar; başarısız olan parça eski verisini korur. Hata fırlatmaz. */
export class Borsalar {
  constructor(o = {}) {
    this.simdi = o.simdi || Date.now;
    this.kuyruk = { OKX: new Kuyruk({ ad: 'OKX', hiz: 1, getir: o.getir, simdi: this.simdi }), BYBIT: new Kuyruk({ ad: 'Bybit', hiz: 1, getir: o.getir, simdi: this.simdi }) };
    this.parca = { OKX: { spot: [], vadeli: [] }, BYBIT: { spot: [], vadeli: [] } };
    this.hal = { OKX: { durum: 'bekliyor', an: 0, neden: null }, BYBIT: { durum: 'bekliyor', an: 0, neden: null } };
    this.dizin = new Map(); this.surum = 0;
  }
  async _al(kod, url, coz, tur, gecerli) {
    const r = await this.kuyruk[kod].istek(url, { oncelik: 1, zamanAsimi: 20000, deneme: 1 });
    if (!r.ok) return { ok: false, hata: !r.hata || /^(TypeError|Error|AbortError|TimeoutError)$/.test(r.hata) ? (r.hata === 'TimeoutError' || r.hata === 'AbortError' ? 'zaman aşımı' : 'bağlantı kurulamadı') : r.hata };
    if (!gecerli(r.veri)) return { ok: false, hata: 'beklenmeyen yanıt' };
    const L = coz(r.veri, tur); return L.length ? { ok: true, L } : { ok: false, hata: 'liste boş geldi' };
  }
  /** Bütün listeleri yeniler. Dönüş: değişiklik olduysa true. */
  async tur() {
    const okxOk = (v) => v && v.code === '0', bybitOk = (v) => v && v.retCode === 0;
    const [os, ov, bs, bv] = await Promise.all([
      this._al('OKX', OKX + '/api/v5/market/tickers?instType=SPOT', okxCoz, 'spot', okxOk), this._al('OKX', OKX + '/api/v5/market/tickers?instType=SWAP', okxCoz, 'vadeli', okxOk),
      this._al('BYBIT', BYBIT + '/v5/market/tickers?category=spot', bybitCoz, 'spot', bybitOk), this._al('BYBIT', BYBIT + '/v5/market/tickers?category=linear', bybitCoz, 'vadeli', bybitOk),
    ]);
    const su = Math.floor(this.simdi() / 1000); let degisti = false;
    for (const [kod, s, v] of [['OKX', os, ov], ['BYBIT', bs, bv]]) {
      const H = this.hal[kod], P = this.parca[kod];
      if (s.ok) { P.spot = s.L; degisti = true; } if (v.ok) { P.vadeli = v.L; degisti = true; }
      if (s.ok || v.ok) { H.durum = 'canli'; H.an = su; H.neden = s.ok && v.ok ? null : (s.ok ? 'vadeli listesi' : 'spot listesi') + ' alınamadı: ' + (s.ok ? v.hata : s.hata); }
      else { H.neden = s.hata || v.hata; if (!H.an) H.durum = 'yok'; }
    }
    if (degisti) { this.dizin = borsaDizin({ OKX: [...this.parca.OKX.spot, ...this.parca.OKX.vadeli], BYBIT: [...this.parca.BYBIT.spot, ...this.parca.BYBIT.vadeli] }); this.surum++; }
    return degisti;
  }
  /** ekrana gidecek durum: [{ kod, ad, durum: 'bekliyor' | 'canli' | 'eski' | 'yok', an, neden, adet }] */
  durum() {
    const su = Math.floor(this.simdi() / 1000);
    return ['OKX', 'BYBIT'].map((kod) => { const H = this.hal[kod], P = this.parca[kod]; return { kod, ad: BORSALAR.find((b) => b.kod === kod).ad, durum: H.durum === 'canli' && su - H.an > ESKI_SN ? 'eski' : H.durum, an: H.an, neden: H.neden, adet: P.spot.length + P.vadeli.length }; });
  }
}
