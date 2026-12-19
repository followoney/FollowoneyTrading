// ALPHA PANELİ · KAYNAK — Binance'in herkese açık uçlarını YALNIZ OKUYAN, sıralı ve hız sınırlı istemci. Anahtar, imza, emir yok.
//   Alpha  : www.binance.com/bapi/defi/v1/public  → coin listesi, işlem çiftleri, mumlar, 24 saatlik özet, en iyi alış / satış, son işlemler
//   Vadeli : fapi.binance.com                      → kontrat listesi, fonlama, 24 saatlik özet, BTC mumları (isteğe bağlı bağlam)
// Vadeli ucu bazı konumlarda kapalıdır (HTTP 451). O durumda panel vadeli alanlarını boş bırakır; başka adres DENENMEZ.
// Hız: Alpha için saniyede en çok `hiz` istek (varsayılan 2,5; depodaki indirme betikleri ≈ 3 kullanır). 429 / 418 gelirse bütün
// istekler yanıttaki süre kadar (yoksa 60 sn, yinelenirse iki katı, en çok 15 dk) durur. Öncelik: 0 en acil … 4 arka plan.
// Aralık ve durak süreleri TEKDÜZE saatle (performance.now) ölçülür: bilgisayarın saati geri ya da ileri alınırsa kuyruk ne takılır
// ne de sınırı aşar. Duvar saati (`simdi`) yalnız "ne zaman oldu" bilgisini yazmak içindir.
import { listeCoz, pariteCoz, mumCoz, coinAdi } from './motor.mjs';

export const ALPHA = 'https://www.binance.com/bapi/defi/v1/public';
export const VADELI = 'https://fapi.binance.com';
const bekle = (ms) => new Promise((s) => setTimeout(s, ms));

/** Bir sunucuya giden isteklerin kuyruğu: sabit aralıkla gönderir, hız sınırı yanıtında herkesi durdurur, sayaç tutar. */
export class Kuyruk {
  constructor({ ad, hiz = 2.5, esZaman = 4, getir = globalThis.fetch, simdi = Date.now, tik = () => performance.now() } = {}) {
    Object.assign(this, { ad, aralik: 1000 / hiz, esZaman, getir, simdi, tik });
    this.sira = [[], [], [], [], []]; this.ucan = 0; this.sonGonderim = -Infinity; this.durakT = 0; this.durakSay = 0; this.engel = null; this.calisiyor = false;
    this.sayac = { istek: 0, hata: 0, sinir: 0, sonHata: null, sonHataAn: 0, dakika: [] };
  }
  get bekleyen() { return this.sira.reduce((s, q) => s + q.length, 0); }
  /** JSON ister. Dönüş: { ok, veri, durum, baslik } — hiçbir zaman fırlatmaz. */
  istek(url, { oncelik = 2, zamanAsimi = 15000, baslik = {}, deneme = 2 } = {}) {
    if (this.engel) return Promise.resolve({ ok: false, durum: this.engel.durum, hata: this.engel.neden });
    return new Promise((coz) => { this.sira[oncelik].push({ url, zamanAsimi, baslik, deneme, coz }); this._dondur(); });
  }
  /** kuyruktaki, önceliği verilen değerden düşük (sayıca büyük) işleri boşaltır — panel kapanırken ya da yeniden planlarken */
  bosalt(oncelikten = 0) { for (let p = oncelikten; p < 5; p++) for (const is of this.sira[p].splice(0)) is.coz({ ok: false, durum: 0, hata: 'iptal' }); }
  async _dondur() {
    if (this.calisiyor) return; this.calisiyor = true;
    try {
      for (;;) {
        const dolu = this.sira.find((q) => q.length); if (!dolu) break;
        const su = this.tik(), bek = Math.max(this.durakT - su, this.sonGonderim + this.aralik - su, this.ucan >= this.esZaman ? 25 : 0);
        if (bek > 0) { await bekle(Math.min(bek, 1000)); continue; }
        const is = dolu.shift(); if (!is) continue;
        this.sonGonderim = this.tik(); this.ucan++;
        this._gonder(is).catch((e) => is.coz({ ok: false, durum: 0, hata: String((e && e.message) || e) })).finally(() => { this.ucan--; });
      }
    } finally { this.calisiyor = false; }
  }
  async _gonder(is) {
    const su = this.tik(); this.sayac.istek++; this.sayac.dakika.push(su); while (this.sayac.dakika.length && this.sayac.dakika[0] < su - 60000) this.sayac.dakika.shift();
    let r;
    try { r = await this.getir(is.url, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json', ...is.baslik }, signal: AbortSignal.timeout(is.zamanAsimi) }); }
    catch (e) { return this._hata(is, 0, (e && (e.cause && e.cause.code || e.name || e.message)) || 'ağ hatası'); }
    if (r.status === 429 || r.status === 418) {
      const ra = +r.headers.get('retry-after'), sure = Math.min(900, ra > 0 ? ra : 60 * 2 ** Math.min(4, this.durakSay)); this.durakSay++; this.sayac.sinir++;
      this.durakT = this.tik() + sure * 1000; this._not('hız sınırı (HTTP ' + r.status + '): ' + sure + ' sn duruluyor');
      try { await r.arrayBuffer(); } catch (e) { /* gövde önemsiz */ }
      if (is.deneme > 0) { is.deneme--; this.sira[0].unshift(is); this._dondur(); return; }
      return is.coz({ ok: false, durum: r.status, hata: 'hız sınırı' });
    }
    if (r.status === 451 || r.status === 403) {
      // konum ya da erişim engeli: bu sunucu için 6 saat boyunca yeniden denenmez, başka adres aranmaz
      const neden = r.status === 451 ? 'bu konumdan erişime kapalı (HTTP 451)' : 'erişim reddedildi (HTTP 403)';
      this.engel = { durum: r.status, neden, an: this.simdi() }; setTimeout(() => { this.engel = null; }, 6 * 3600 * 1000).unref?.();
      this._not(neden); try { await r.arrayBuffer(); } catch (e) { /* gövde önemsiz */ }
      this.bosalt(0); return is.coz({ ok: false, durum: r.status, hata: neden });
    }
    if (r.status === 304) { this.durakSay = 0; return is.coz({ ok: true, durum: 304, veri: null, baslik: r.headers }); }
    let j; try { j = await r.json(); } catch (e) { return this._hata(is, r.status, 'yanıt JSON değil (HTTP ' + r.status + ')'); }
    if (r.status >= 500) return this._hata(is, r.status, 'sunucu hatası (HTTP ' + r.status + ')');
    this.durakSay = 0;
    is.coz({ ok: r.status >= 200 && r.status < 300, durum: r.status, veri: j, baslik: r.headers, hata: r.status >= 400 ? (j && (j.message || j.msg)) || 'HTTP ' + r.status : undefined });
  }
  async _hata(is, durum, neden) {
    this.sayac.hata++; this._not(neden);
    if (is.deneme > 0) { is.deneme--; await bekle(1500 + 2500 * Math.random()); this.sira[1].push(is); this._dondur(); return; }
    is.coz({ ok: false, durum, hata: String(neden) });
  }
  _not(m) { this.sayac.sonHata = String(m); this.sayac.sonHataAn = this.simdi(); }
  durum() {
    const su = this.tik();
    return { ad: this.ad, dakikada: this.sayac.dakika.filter((t) => t >= su - 60000).length, bekleyen: this.bekleyen, toplam: this.sayac.istek, hata: this.sayac.hata, sinir: this.sayac.sinir,
      durak: this.durakT > su ? Math.ceil((this.durakT - su) / 1000) : 0, engel: this.engel ? this.engel.neden : null, sonHata: this.sayac.sonHata, sonHataAn: this.sayac.sonHataAn ? Math.floor(this.sayac.sonHataAn / 1000) : 0 };
  }
}

/** Binance uçlarının anlamlı sarmalayıcıları. Hepsi { ok, … } döndürür, hata fırlatmaz. */
export class Binance {
  constructor(o = {}) {
    this.simdi = o.simdi || Date.now;
    this.alpha = o.alpha || new Kuyruk({ ad: 'Alpha', hiz: o.hiz || 2.5, getir: o.getir, simdi: this.simdi });
    this.vadeli = o.vadeli || new Kuyruk({ ad: 'Vadeli', hiz: 2, getir: o.getir, simdi: this.simdi });
    this.etag = null;
  }
  _alpha(yol, o) { return this.alpha.istek(ALPHA + yol, o).then((r) => (r.ok && r.durum !== 304 && !(r.veri && (r.veri.code === '000000' || r.veri.success === true)) ? { ...r, ok: false, hata: (r.veri && r.veri.message) || 'beklenmeyen yanıt', kod: r.veri && r.veri.code } : r)); }
  /** Coin listesi. Değişmediyse (ETag aynı) { ok, degismedi: true }. veriAn = verinin üretildiği an (sn, bu bilgisayarın saatiyle):
   *  yanıtın alındığı an − CDN'in bildirdiği yaş (Age başlığı). Date başlığı kullanılmaz: önbellekten gelen yanıtta o başlık zaten
   *  üretim anını taşır ve yaş iki kez düşülmüş olur; ayrıca bu bilgisayarın saati kaymışsa "kaç saniye önce" hesabı bozulurdu. */
  async liste(o = {}) {
    const r = await this._alpha('/wallet-direct/buw/wallet/cex/alpha/all/token/list', { oncelik: 0, zamanAsimi: 30000, baslik: this.etag ? { 'If-None-Match': this.etag } : {}, ...o });
    if (!r.ok) return r; if (r.durum === 304) return { ok: true, degismedi: true };
    const coinler = listeCoz(r.veri.data); if (!coinler.length) return { ok: false, hata: 'liste boş geldi' };
    this.etag = r.baslik.get('etag') || null;
    const yas = Math.max(0, Math.min(3600, +r.baslik.get('age') || 0));
    return { ok: true, coinler, veriAn: Math.floor(this.simdi() / 1000) - yas };
  }
  async pariteler() { const r = await this._alpha('/alpha-trade/get-exchange-info', { oncelik: 1, zamanAsimi: 30000 }); return r.ok ? { ok: true, pariteler: pariteCoz(r.veri.data) } : r; }
  /** Mumlar. aralik: 1m 5m 15m 1h 4h 1d. bas / bit: ms. Dönüş: { ok, kapali, acik, an (sn) } ; sembol yoksa { ok: false, yok: true } */
  async mumlar(id, parite, { aralik = '1h', limit = 1500, bas, bit, oncelik = 2 } = {}) {
    const q = new URLSearchParams({ symbol: id + parite, interval: aralik, limit: String(limit) }); if (bas) q.set('startTime', String(bas)); if (bit) q.set('endTime', String(bit));
    const su = this.simdi(), r = await this._alpha('/alpha-trade/klines?' + q, { oncelik });
    if (!r.ok) return { ...r, yok: r.kod === '-1121' || (r.veri && r.veri.code === '-1121') };
    return { ok: true, ...mumCoz(r.veri.data, su, ARALIK_SN[aralik] || 3600), an: Math.floor(su / 1000), adet: Array.isArray(r.veri.data) ? r.veri.data.length : 0 };
  }
  /** Paritenin 24 saatlik özeti (emir defteri işlemleri; listedeki toplam hacimden farklıdır) */
  async ozet24(id, parite, o = {}) {
    const r = await this._alpha('/alpha-trade/ticker?symbol=' + id + parite, { oncelik: 0, ...o }); if (!r.ok) return r; const d = r.veri.data || {};
    const n = (v) => (Number.isFinite(+v) ? +v : null);
    return { ok: true, ozet: { son: n(d.lastPrice), acilis: n(d.openPrice), yuksek: n(d.highPrice), dusuk: n(d.lowPrice), degisim: n(d.priceChangePercent) === null ? null : n(d.priceChangePercent) / 100, hacim: n(d.quoteVolume), adet: n(d.volume), islem: n(d.count), ortFiyat: n(d.weightedAvgPrice), an: n(d.closeTime) ? Math.floor(d.closeTime / 1000) : null } };
  }
  /** En iyi alış ve satış */
  async tahta(id, parite, o = {}) {
    const r = await this._alpha('/alpha-trade/book-ticker?symbol=' + id + parite, { oncelik: 0, ...o }); if (!r.ok) return r; const d = r.veri.data || {}, a = +d.bidPrice, s = +d.askPrice;
    return { ok: true, tahta: { alis: a > 0 ? a : null, alisAdet: +d.bidQty || null, satis: s > 0 ? s : null, satisAdet: +d.askQty || null, makas: a > 0 && s > 0 ? (s - a) / ((s + a) / 2) : null, an: d.time ? Math.floor(d.time / 1000) : null } };
  }
  /** Son işlemler (yön bilgisi bu uçta yok): [{ t (ms), fiyat, adet, usd }] yeniden eskiye */
  async islemler(id, parite, limit = 40, o = {}) {
    const r = await this._alpha('/alpha-trade/agg-trades?symbol=' + id + parite + '&limit=' + limit, { oncelik: 0, ...o }); if (!r.ok) return r;
    return { ok: true, islemler: (r.veri.data || []).map((x) => ({ t: +x.T, fiyat: +x.p, adet: +x.q, usd: +x.p * +x.q })).filter((x) => x.fiyat > 0).reverse() };
  }
  // ── vadeli (isteğe bağlı bağlam) ──
  _vadeli(yol, o) { return this.vadeli.istek(VADELI + yol, { oncelik: 1, zamanAsimi: 20000, deneme: 1, ...o }); }
  /** USDT-M sürekli kontratlar: Map(coin adı → { s, durum, bas }) — süzgeç tarama/veri_patlama.mjs ile aynı */
  async vadeliListe() {
    const r = await this._vadeli('/fapi/v1/exchangeInfo'); if (!r.ok) return r;
    const M = vadeliListeCoz(r.veri); return M.size ? { ok: true, kontratlar: M } : { ok: false, hata: 'vadeli liste boş geldi' };
  }
  /** Bütün kontratların fonlama oranı ve 24 saatlik özeti: Map(sembol → { fon, sonrakiFon, isaret, hacim24, d24 }) */
  async vadeliOzet() {
    const [a, b] = await Promise.all([this._vadeli('/fapi/v1/premiumIndex'), this._vadeli('/fapi/v1/ticker/24hr')]);
    if (!a.ok && !b.ok) return a; return { ok: true, ozet: vadeliOzetCoz(a.ok ? a.veri : [], b.ok ? b.veri : []) };
  }
  /** BTCUSDT vadeli saatlik mumları (btc72 ve btcTepe30 izleri için ≥ 792 kapanmış mum gerekir). sayfa > 1: yeniden eskiye o kadar
   *  istek (her biri 1500 mum ≈ 62 gün); kalite penceresindeki eski sinyallerin BTC izleri için. Eski bir sayfa gelmezse eldekiyle yetinilir. */
  async btcMum(sayfa = 1) {
    const su = this.simdi(); let K = [], bit = 0;
    for (let p = 0; p < Math.max(1, sayfa); p++) {
      const r = await this._vadeli('/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=' + (sayfa > 1 ? 1500 : 1000) + (bit ? '&endTime=' + bit : ''));
      if (!r.ok) { if (!p) return r; break; }
      const { kapali } = mumCoz(r.veri, su), eski = K.length ? kapali.filter((m) => m[0] < K[0][0]) : kapali; if (!eski.length) break;
      K = eski.concat(K); bit = K[0][0] * 1000 - 1;
    }
    return K.length >= 792 ? { ok: true, kapali: K } : { ok: false, hata: 'BTC mumları eksik geldi (' + K.length + ')' };
  }
}
export const ARALIK_SN = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
const SABIT = /^(USDC|FDUSD|TUSD|BUSD|USDP|DAI|EUR|XUSD|USD1|RLUSD|USDE)USDT$/;
export function vadeliListeCoz(bilgi) {
  const M = new Map();
  for (const x of (bilgi && bilgi.symbols) || []) {
    if (x.contractType !== 'PERPETUAL' || x.quoteAsset !== 'USDT' || x.underlyingType !== 'COIN' || SABIT.test(x.symbol)) continue;
    const ad = coinAdi(x.symbol), e = M.get(ad), y = { s: x.symbol, durum: x.status, bas: Math.floor((+x.onboardDate || 0) / 1000) };
    if (!e || (e.durum !== 'TRADING' && y.durum === 'TRADING')) M.set(ad, y);
  }
  return M;
}
/** depodaki veri/patlama/liste.json ([{ s, durum, bas }]) → aynı biçim (vadeli ucuna ulaşılamayan konumlar için yedek) */
export function vadeliYerelCoz(L) {
  const M = new Map();
  for (const x of Array.isArray(L) ? L : []) { if (!x || !x.s) continue; const ad = coinAdi(x.s), e = M.get(ad), y = { s: x.s, durum: x.durum, bas: x.bas || 0 }; if (!e || (e.durum !== 'TRADING' && y.durum === 'TRADING')) M.set(ad, y); }
  return M;
}
export function vadeliOzetCoz(prim, ozet) {
  const M = new Map(), n = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v), al = (s) => { if (!M.has(s)) M.set(s, { fon: null, sonrakiFon: null, isaret: null, hacim24: null, d24: null }); return M.get(s); };
  for (const x of Array.isArray(prim) ? prim : []) { if (!x || !x.symbol) continue; const e = al(x.symbol); e.fon = n(x.lastFundingRate); e.isaret = n(x.markPrice); e.sonrakiFon = n(x.nextFundingTime) ? Math.floor(x.nextFundingTime / 1000) : null; }
  for (const x of Array.isArray(ozet) ? ozet : []) { if (!x || !x.symbol) continue; const e = al(x.symbol); e.hacim24 = n(x.quoteVolume); e.d24 = n(x.priceChangePercent) === null ? null : n(x.priceChangePercent) / 100; }
  return M;
}
