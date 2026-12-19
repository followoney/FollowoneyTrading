// ALPHA PANELİ · MOTOR — saf hesaplar. Dosya, ağ ve saat okumaz; aynı girdi her zaman aynı çıktıyı verir (testler/alpha_panel.test.mjs).
//
// Panelin gösterdiği her sayı buradan çıkar ve iki sınıfa ayrılır:
//   1) KAPANIŞ izleri: son KAPANMIŞ saatlik mumda, depodaki tarayıcının kendi tanımlarıyla (tarama/dipten_oz.mjs, ortak.mjs, pro_oz.mjs).
//      "Dipte bekleyen" evreni ve kurallar (AR-K1, AR-M) için depodaki fonksiyonların KENDİSİ çağrılır (diptenSatirlar, kuralBak,
//      sinyalSonucu); burada ikinci bir tanım yazılmaz. Evren dışındaki coinler için aynı formüller izlerGenel() içinde yinelenir ve
//      bir test, evrendeki her satırda iki hesabın aynı sayıyı verdiğini denetler.
//   2) CANLI değerler: Binance Alpha listesinin o anki alanları, panelin kendi anlık görüntü geçmişi ve içinde bulunulan saatin yarım mumu.
// Geleceğe bakan tek şey geçmiş sinyallerin "şimdiye kadarki" sonucudur (sinyalSonucu, kagitIslem); o da yalnız sinyalden SONRAKİ mumları okur.
import { uc, diptenSatirlar } from '../tarama/dipten_oz.mjs';
import { pompaZamanlari } from '../tarama/alpha_evren.mjs';
import { kuralBak, sinyalSonucu } from '../tarama/ileri_alpha_radar.mjs';

/** SINYAL_GUN: geçmiş sinyallerin tutulduğu pencere (gün). Sonuç ufku 14 gün (UFUK_SAAT) olduğundan 14 günden eski sinyallerin sonucu kesindir. */
export const GUN = 86400, SAAT = 3600, SOGUMA = 7 * GUN, SINYAL_GUN = 45, UFUK_SAAT = 336;
/** KARNE_GUN: sinyal kalitesinin (benzer sinyallerin gerçekleşen sonucu; arayuz/kalite.js) ölçüldüğü pencere (gün). Ekranda listelenen
 *  sinyaller SINYAL_GUN günlüktür; kalite için daha uzun geçmiş gerekir, yoksa gruplarda sayılacak işlem kalmaz. */
export const KARNE_GUN = 120;
/** Kâğıt işlemin sayıları: depodaki islemE ile aynı (tarama/dipten_oz.mjs): +%100 hedef, −%30 stop, 14 gün, %0,3 maliyet */
export const ISLEM = { hedef: 1, stop: -0.3, maliyet: 0.003 };
/** "İnce" (hacimsiz) eşiği: olağan günlük emir defteri hacmi bunun altındaki coinde ekrandaki fiyattan alınıp satılamayabilir (USD) */
export const INCE_USD = 10000;
/** Evrenin (dipte bekleyen) eşikleri: dipten_oz.mjs içindeki koşulun sayıları; yalnız ekranda "neden evrende değil" demek için. */
export const EVREN = { mum: 720, yas: 14, dip: 1.25, r72: 0.15 };

const sayi = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
const son = (v) => (Number.isFinite(v) ? v : null);
export function medyan(a) {
  const s = Float64Array.from(a).sort(), n = s.length;
  return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN;
}

// ───────────────────────────── Mum dizisi ─────────────────────────────
/** Büyüyebilen saatlik mum deposu. gorunum() → depodaki fonksiyonların beklediği D = { say, t (sn), o, h, l, c, v (USD), n, a (hep 0) }. */
export class MumDizi {
  constructor(kapasite = 2048) { this.say = 0; this._ayir(kapasite); this._g = null; }
  _ayir(k) {
    const eski = this.say ? this : null;
    for (const a of ['t', 'o', 'h', 'l', 'c', 'v', 'n']) { const y = new Float64Array(k); if (eski) y.set(this['_' + a].subarray(0, this.say)); this['_' + a] = y; }
    this._a = new Float64Array(k); this._kap = k;
  }
  get ilkT() { return this.say ? this._t[0] : NaN; }
  get sonT() { return this.say ? this._t[this.say - 1] : NaN; }
  /** açılış zamanı t olan mumun sırası; yoksa −1 (ikili arama) */
  bul(t) { let a = 0, b = this.say - 1; while (a <= b) { const q = (a + b) >> 1, v = this._t[q]; if (v === t) return q; if (v < t) a = q + 1; else b = q - 1; } return -1; }
  /** kapanmış mumları sona ekler; yalnız sonT'den büyük ve artan zamanlılar alınır. Dönüş: eklenen sayı */
  ekle(mumlar) {
    let n = 0;
    for (const m of mumlar) {
      if (!mumGecerli(m) || (this.say && m[0] <= this._t[this.say - 1])) continue;
      if (this.say === this._kap) this._ayir(this._kap * 2);
      const i = this.say++; this._t[i] = m[0]; this._o[i] = m[1]; this._h[i] = m[2]; this._l[i] = m[3]; this._c[i] = m[4]; this._v[i] = m[5]; this._n[i] = m[6]; n++;
    }
    if (n) this._g = null;
    return n;
  }
  /** daha eski mumları başa ekler (geçmişi geriye doğru tamamlama); yalnız ilkT'den küçük olanlar alınır */
  basaEkle(mumlar) {
    const y = mumlar.filter((m) => mumGecerli(m) && (!this.say || m[0] < this._t[0])).sort((a, b) => a[0] - b[0]);
    const temiz = y.filter((m, i) => !i || m[0] > y[i - 1][0]);
    if (!temiz.length) return 0;
    const eski = this.satirlar(); this.say = 0; this._g = null;
    if (temiz.length + eski.length > this._kap) this._ayir(2 ** Math.ceil(Math.log2(temiz.length + eski.length + 64)));
    this.ekle(temiz); this.ekle(eski);
    return temiz.length;
  }
  satirlar(bas = 0) { const R = []; for (let i = bas; i < this.say; i++) R.push([this._t[i], this._o[i], this._h[i], this._l[i], this._c[i], this._v[i], this._n[i]]); return R; }
  gorunum() {
    if (this._g) return this._g;
    const k = this.say, D = { say: k };
    for (const a of ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a']) D[a] = this['_' + a].subarray(0, k);
    return (this._g = D);
  }
}
/** mum = [t (sn, saat başı), o, h, l, c, hacim USD, işlem sayısı]; bozuk satırlar (NaN, h < l, sıfır ya da eksi fiyat) alınmaz —
 *  depodaki onarım kuralıyla (veri_patlama.mjs) aynı ölçüt */
export function mumGecerli(m) {
  return Array.isArray(m) && m.length >= 7 && m.every((x) => Number.isFinite(x)) && m[0] > 0 && m[0] % SAAT === 0 && m[1] > 0 && m[3] > 0 && m[4] > 0 && m[2] >= m[3] && m[5] >= 0 && m[6] >= 0;
}
/** Binance Alpha kline yanıtı → { kapali: [mum…], acik: içinde bulunulan saatin yarım mumu ya da null }. simdiMs: isteğin yapıldığı an */
export function mumCoz(satirlar, simdiMs, adim = SAAT) {
  const kapali = []; let acik = null;
  for (const r of Array.isArray(satirlar) ? satirlar : []) {
    const m = [Math.floor(+r[0] / 1000), +r[1], +r[2], +r[3], +r[4], +r[7], +r[8]];
    if (!m.every((x) => Number.isFinite(x)) || m[0] % adim !== 0 || !(m[3] > 0) || m[2] < m[3]) continue;
    if (+r[6] < simdiMs) kapali.push(m); else acik = m;
  }
  kapali.sort((a, b) => a[0] - b[0]);
  return { kapali, acik };
}

// ───────────────────────────── Liste ─────────────────────────────
/** Coin adı: vadeli kontrat adından çarpan öneki ve USDT atılır (alpha_evren.mjs ile aynı kural) */
export const coinAdi = (s) => String(s).replace(/USDT$/, '').replace(/^(1000000|100000|10000|1000|1M)/, '').toUpperCase();
/** Liste ucunun ham yanıtı → coin kayıtları (yalnız alphaId'si olanlar). Bütün sayılar sonlu sayı ya da null. */
export function listeCoz(ham) {
  const R = [];
  for (const x of Array.isArray(ham) ? ham : []) {
    if (!x || !x.alphaId) continue;
    const arz = sayi(x.totalSupply), dol = sayi(x.circulatingSupply);
    R.push({
      id: String(x.alphaId), s: String(x.symbol || ''), ad: String(x.name || ''), zincir: String(x.chainName || ''), zincirNo: String(x.chainId || ''), adres: String(x.contractAddress || ''),
      bas: sayi(x.listingTime) ? Math.floor(+x.listingTime / 1000) : null,
      fiyat: sayi(x.price), d24: sayi(x.percentChange24h), yuksek24: sayi(x.priceHigh24h), dusuk24: sayi(x.priceLow24h),
      hacim24: sayi(x.volume24h), islem24: sayi(x.count24h), likidite: sayi(x.liquidity), mcap: sayi(x.marketCap), fdv: sayi(x.fdv),
      toplamArz: arz, dolasimArz: dol, dolasim: arz > 0 && dol !== null ? dol / arz : null, sahip: sayi(x.holders),
      kapali: x.offline || x.fullyDelisted ? 1 : 0, tamKapali: x.fullyDelisted ? 1 : 0, satisKapali: x.offsell ? 1 : 0, cex: x.listingCex ? 1 : 0, cexAd: String(x.cexCoinName || ''),
      hisse: x.stockState || x.rwaInfo ? 1 : 0, sicak: x.hotTag ? 1 : 0, carpan: sayi(x.mulPoint), airdrop: x.onlineAirdrop ? 1 : 0, tge: x.onlineTge ? 1 : 0, skor: sayi(x.score),
    });
  }
  return R;
}
/** İşlem çifti uçundan (get-exchange-info) coin başına pariteler: Map(alphaId → { USDT: 'TRADING' | 'DELISTED', USDC: …, U: … }) */
export function pariteCoz(exinfo) {
  const M = new Map();
  for (const s of (exinfo && exinfo.symbols) || []) { if (!M.has(s.baseAsset)) M.set(s.baseAsset, {}); M.get(s.baseAsset)[s.quoteAsset] = s.status; }
  return M;
}
/** Mumların alınacağı parite: tarayıcının tanımı USDT'dir; USDT işlem görmüyorsa USDC, o da yoksa U. Hiçbiri yoksa null. */
export function pariteSec(p) {
  if (!p) return null;
  for (const q of ['USDT', 'USDC', 'U']) if (p[q] === 'TRADING') return q;
  for (const q of ['USDT', 'USDC', 'U']) if (p[q]) return q;      // hepsi kapalı: geçmiş mumlar için
  return null;
}

// ───────────────────────────── Piyasa bağlamı ─────────────────────────────
/** Alpha çapında bağlam: alpha_evren.mjs → alphaBaglam ile aynı alanlar, dosya okumadan. coinler = [{ id, D, pompa? }].
 *  pompa verilmezse pompaZamanlari(D) ile hesaplanır. DIPTE / KONT yalnız tAlt ve sonrası için doldurulur (panel son haftalara bakar).
 *  BTC = BTCUSDT vadeli saatlik mumları (D biçiminde) ya da null: yoksa depodaki varsayılan geçerli olur (btc72 = 0, btcTepe30 = 1). */
export function baglamKur(coinler, BTC, tAlt = 0) {
  const POMPA = [], DIPTE = new Map(), KONT = new Map(), kendi = new Map();
  for (const { id, D, pompa } of coinler) {
    const T = pompa || pompaZamanlari(D); kendi.set(id, T);
    for (const t of T) POMPA.push({ s: id, t, sek: [], alpha: true });
    if (D.say <= 720) continue;
    let b = 720; if (tAlt) { let a = 720, z = D.say; while (a < z) { const q = (a + z) >> 1; if (D.t[q] < tAlt) a = q + 1; else z = q; } b = a; }
    if (b >= D.say) continue;
    const kay = b - 719, d30 = uc(D.l.subarray(kay), 720, false);       // i. mumun 30 günlük dibi = d30[i − kay]
    for (let i = b; i < D.say; i++) { const t = D.t[i]; KONT.set(t, (KONT.get(t) || 0) + 1); if (D.c[i] <= 1.05 * d30[i - kay]) DIPTE.set(t, (DIPTE.get(t) || 0) + 1); }
  }
  POMPA.sort((a, b) => a.t - b.t);
  const btcT = new Map();
  if (BTC && BTC.say > 72) { const yk = uc(BTC.h, 720, true); for (let i = 72; i < BTC.say; i++) btcT.set(BTC.t[i], [BTC.c[i] / BTC.c[i - 72] - 1, BTC.c[i] / yk[i]]); }
  const pompaSay = (t, w, f) => { let a = 0, b = POMPA.length - 1; while (a <= b) { const q = (a + b) >> 1; if (POMPA[q].t <= t) a = q + 1; else b = q - 1; } let n = 0; for (let j = b; j >= 0 && POMPA[j].t > t - w; j--) if (f(POMPA[j])) n++; return n; };
  return { POMPA, DIPTE, KONT, btcT, pompaSay, kendi };
}

// ───────────────────────────── Kapanış izleri ─────────────────────────────
/** i. (kapanmış) mumda bir coinin izleri — evrende olsun olmasın. Tanımlar dipten_oz.mjs (diptenSatirlar), ortak.mjs (hesapla) ve
 *  pro_oz.mjs (sağlam z) ile aynıdır; pencere yetmiyorsa o iz NaN olur. bas = Alpha'ya listelenme (sn) ya da 0. */
export function izlerGenel(D, i, bas, B, id) {
  const { t, h, l, c, v, n } = D, T = t[i], C = c[i];
  const topla = (x, w) => { if (i + 1 < w) return NaN; let s = 0; for (let k = i - w + 1; k <= i; k++) s += x[k]; return s; };
  const enB = (x, w) => { let m = -Infinity; for (let k = Math.max(0, i - w + 1); k <= i; k++) if (x[k] > m) m = x[k]; return m; };
  const enK = (x, w) => { let m = Infinity; for (let k = Math.max(0, i - w + 1); k <= i; k++) if (x[k] < m) m = x[k]; return m; };
  const getiri = (w) => (i >= w && c[i - w] > 0 ? C / c[i - w] - 1 : NaN);
  // günlük toplamlar: mumun UTC günü g; önceki 30 TAM gün (bugün hariç) → medyanlar
  const g0 = Math.floor(t[0] / GUN), g = Math.floor(T / GUN) - g0;
  let mV = NaN, mN = NaN, mV7 = NaN, hacimEgim = NaN, zV = null, zN = null;
  if (g >= 30) {
    const GV = new Float64Array(30), GN = new Float64Array(30);
    for (let k = i; k >= 0; k--) { const d = Math.floor(t[k] / GUN) - g0; if (d < g - 30) break; if (d < g) { GV[d - (g - 30)] += v[k]; GN[d - (g - 30)] += n[k]; } }
    mV = medyan(GV); mN = medyan(GN); mV7 = medyan(GV.subarray(23));
    let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = 0; k < 14; k++) { const y = Math.log(1 + GV[16 + k]); sx += k; sy += y; sxy += k * y; sxx += k * k; }
    hacimEgim = (14 * sxy - sx * sy) / (14 * sxx - sx * sx);
    const saglam = (A) => { const x = []; for (const y of A) if (y > 0) x.push(Math.log(y)); if (x.length < 20) return null; const m0 = medyan(x), mad = 1.4826 * medyan(x.map((y) => Math.abs(y - m0))); return { m: m0 - Math.log(24), s: Math.max(0.15, mad) }; };
    zV = saglam(GV); zN = saglam(GN);
  }
  const dV = mV / 24, dN = mN / 24, v3 = topla(v, 3), v24 = topla(v, 24), v72 = topla(v, 72), v168 = topla(v, 168), n24 = topla(n, 24), n72 = topla(n, 72);
  const d30 = enK(l, 720), y90 = enB(h, 2160), y7 = enB(h, 168), d7 = enK(l, 168), y30 = enB(h, 720), d72 = enK(l, 72), d240 = enK(l, 240);
  let am = i; { let m = Infinity; for (let k = Math.max(0, i - 719); k <= i; k++) if (l[k] <= m) { m = l[k]; am = k; } }      // eşitlikte EN SON dip (dipten_oz argMin ile aynı)
  let oyn = NaN;
  if (i >= 719) { let s72 = 0, s720 = 0; for (let k = i - 719; k <= i; k++) { const lr = k > 0 ? Math.log(c[k] / c[k - 1]) : 0, q = lr * lr; s720 += q; if (k > i - 72) s72 += q; } oyn = Math.sqrt(s72 / 72) / Math.sqrt(s720 / 720); }
  const yas = (T - (bas || t[0])) / GUN, kendi = (B && B.kendi.get(id)) || [];
  let oc = 0; while (oc < kendi.length && kendi[oc] < T) oc++;
  const bt = B ? B.btcT.get(T) : null, kont = B ? B.KONT.get(T) || 0 : 0;
  const oran = (a, b) => (b > 0 && Number.isFinite(a) ? a / b : NaN);
  return {
    t: T, c: C, mumSay: i + 1, yas, d30, y90,
    r1: getiri(1), r3: getiri(3), r24: getiri(24), r72: getiri(72), r7g: getiri(168), r30: getiri(720),
    medHacim: mV, medIslem: mN, mhacim24: v24, mislem24: n24,
    vk1: oran(v[i], dV), vk3: oran(v3, 3 * dV), vk24: oran(v24, 24 * dV), vk72: oran(v72, 72 * dV), vk7g: oran(v168, 168 * dV), nk1: oran(n[i], dN), nk72: oran(n72, 72 * dN),
    islemBoy: n72 > 0 ? v72 / n72 : NaN, szKat: mV > 0 && mN > 0 && Number.isFinite(v72) ? (v72 / Math.max(1, n72)) / (mV / mN) : NaN,
    sessiz: oran(mV7, mV), hacimEgim,
    vz72: zV && v72 > 0 ? (Math.log(v72 / 72) - zV.m) / zV.s : NaN, nz72: zN && n72 > 0 ? (Math.log(n72 / 72) - zN.m) / zN.s : NaN,
    tepe90: C / y90, dip30: C / d30, dar7g: (y7 - d7) / C, sik: (y7 - d7) / Math.max(1e-12, y30 - d30), tabanSaat: i - am, yukDip: d72 / d240 - 1, oyn,
    oncekiPompa: oc, sonPompaGun: oc ? Math.min(365, (T - kendi[oc - 1]) / GUN) : 365, sonPompaT: oc ? kendi[oc - 1] : null,
    alphaIsi: B ? B.pompaSay(T, 7 * GUN, (p) => p.s !== id) : NaN, piyasaDip: kont ? (B.DIPTE.get(T) || 0) / kont : NaN,
    btc72: bt ? bt[0] : NaN, btcTepe30: bt ? bt[1] : NaN,
    evrenKosul: { mum: i >= EVREN.mum, yas: yas >= EVREN.yas, hacim: dV > 0 && dN > 0, dip: C <= EVREN.dip * d30, r72: getiri(72) <= EVREN.r72 },
  };
}

/** Bir sinyalin KÂĞIT işlemi, depodaki islemE tanımıyla (sonuç her zaman islemE'ye eşittir; bir test bunu denetler): sinyal mumunun
 *  kapanışından giriş, sonraki mumlarda önce −%30 stop (aynı mumda ikisi de görülürse stop), sonra +%100 hedef, 14 günde süre biter.
 *  Dönüş: { durum: 'hedef' | 'stop' | 'sure' | 'acik', E: maliyet düşülmüş sonuç (açıksa son kapanışa göre), saat: girişten sonuca }.
 *  Yalnız i'den SONRAKİ mumları okur. */
export function kagitIslem(D, i) {
  const g = D.c[i], hed = (1 + ISLEM.hedef) * g, stp = (1 + ISLEM.stop) * g, son = Math.min(i + UFUK_SAAT, D.say - 1);
  for (let q = i + 1; q <= son; q++) {
    if (D.l[q] <= stp) return { durum: 'stop', E: Math.min(D.o[q], stp) / g - 1 - ISLEM.maliyet, saat: q - i };
    if (D.h[q] >= hed) return { durum: 'hedef', E: ISLEM.hedef - ISLEM.maliyet, saat: q - i };
  }
  return { durum: i + UFUK_SAAT <= D.say - 1 ? 'sure' : 'acik', E: D.c[son] / g - 1 - ISLEM.maliyet, saat: son - i };
}

/** Bir coinin bütün kapanış hesabı. meta = { id, bas }, KURAL = on_kayit_v5_oneri.json içindeki kurallar dizisi.
 *  Dönüş: { g: izlerGenel (son mum), evren, x: depodaki evren satırı (evrendeyse), kural: { kod: { gecti, p } } (son mum, soğumasız),
 *           sinyal: son SINYAL_GUN günün sinyalleri (kural başına 7 gün soğuma; gölge defterle aynı sıra ve aynı sonuç hesabı). Her biri:
 *             { kod, t, c: giriş (sinyal mumunun kapanışı), p: model puanı, tepe, dip, simdi: girişe oran (14 günlük ufukta), saat, bitti,
 *               is: kâğıt işlemin durumu, E: kâğıt sonuç, isSaat, tepe90 / vk72 / likit: sinyal anındaki zirveye oran, hacim katı, olağan günlük hacim }
 *           karne: son KARNE_GUN günün sinyalleri (sinyal'in üst kümesi, aynı kayıtlar): kalite ölçüsü bundan hesaplanır.
 *  Soğuma zinciri KARNE_GUN + 7 gün geriden başlar: zincir ne kadar geriden kurulursa gölge defterin sırasına o kadar yakın olur. } */
export function coinHesapla(meta, D, B, KURAL) {
  const i = D.say - 1; if (i < 1) return null;
  const g = izlerGenel(D, i, meta.bas, B, meta.id), R = { g, evren: false, x: null, kural: {}, sinyal: [], karne: [] };
  if (i < EVREN.mum) return R;
  const m = { s: meta.id, bas: meta.bas || D.t[0], etiket: ['Alpha'] }, basT = D.t[i] - SINYAL_GUN * GUN, basK = D.t[i] - KARNE_GUN * GUN, sog = KURAL.map(() => -Infinity);
  diptenSatirlar(m, D, B, (q, x) => {
    const t = D.t[q];
    if (q === i) { R.evren = true; R.x = x; }
    KURAL.forEach((kr, j) => {
      const { gecti, p } = kuralBak(kr.K, x);
      if (q === i) R.kural[kr.kod] = { gecti, p: son(p) };
      if (!gecti || t - sog[j] < SOGUMA) return;
      sog[j] = t; if (t < basK) return;
      const s = sinyalSonucu(D, q, false), a = s.acik || { tepe: s.sonuc.kat, dip: s.sonuc.dip, simdi: D.c[i] / D.c[q], saat: i - q }, k = kagitIslem(D, q);
      const kayit = { kod: kr.kod, t, c: D.c[q], p: son(p), tepe: a.tepe, dip: a.dip, simdi: a.simdi, saat: a.saat, bitti: s.sonuc ? 1 : 0,
        is: k.durum, E: yuvarla(k.E, 5), isSaat: k.saat, tepe90: yuvarla(x.tepe90, 4), vk72: yuvarla(Math.exp(x.lv3g), 4), likit: yuvarla(Math.exp(x.llik), 5) };
      R.karne.push(kayit); if (t >= basT) R.sinyal.push(kayit);
    });
  }, (t) => t >= basK - SOGUMA);
  return R;
}
/** AR-M puanının döküm tablosu: iz başına ham değer, ölçeklenmiş değer ve puana katkısı (ağırlık × ölçekli). Toplam = puan. */
export function modelDokum(M, x) {
  const S = [{ ad: 'sabit', deger: null, z: null, katki: M.w[0] }];
  M.AD.forEach((a, q) => { const o = M.olcek[a], v = x[a], bos = o.bos || !Number.isFinite(v), z = bos ? 0 : (Math.min(o.ust, Math.max(o.alt, v)) - o.mu) / o.sd; S.push({ ad: a, deger: son(v), z, katki: M.w[q + 1] * z, bos }); });
  return S;
}

// ───────────────────────────── Anlık görüntü geçmişi ─────────────────────────────
/** Liste anlık görüntülerinin halkası: dakikalar ölçeğinde fiyat değişimi ve hacim ivmesi için. Görüntü = { an (sn), F: Map(id → [fiyat, hacim24, islem24]) } */
export class Halka {
  constructor(sure = 2 * SAAT + 600) { this.sure = sure; this.G = []; }
  ekle(an, coinler) {
    if (this.G.length && an <= this.G[this.G.length - 1].an) return false;
    const F = new Map(); for (const x of coinler) F.set(x.id, [x.fiyat, x.hacim24, x.islem24]);
    this.G.push({ an, F }); while (this.G.length > 2 && this.G[0].an < an - this.sure) this.G.shift();
    return true;
  }
  get sonAn() { return this.G.length ? this.G[this.G.length - 1].an : 0; }
  /** en son görüntüden yaklaşık `sn` saniye önceki görüntü: istenen ana EN YAKIN görüntü (en son görüntünün kendisi olamaz).
   *  Liste Binance tarafında ≈ 60 saniyede bir yenilendiği için görüntüler seyrek gelir; sapma en çok max(25 sn, sn'nin %20'si). Yoksa null */
  onceki(sn) {
    const G = this.G; if (G.length < 2) return null; const hedef = G[G.length - 1].an - sn, pay = Math.max(25, 0.2 * sn);
    let a = 0, b = G.length - 2; while (a <= b) { const q = (a + b) >> 1; if (G[q].an <= hedef) a = q + 1; else b = q - 1; }
    let en = null; for (const q of [b, b + 1]) { if (q < 0 || q > G.length - 2) continue; if (!en || Math.abs(G[q].an - hedef) < Math.abs(en.an - hedef)) en = G[q]; }
    return en && Math.abs(en.an - hedef) <= pay ? en : null;
  }
  /** bir coinin canlı farkları: dkN = N dakikalık fiyat değişimi (oran); ivme5 = son 5 dakikada 24s hacme NET eklenen ÷ ortalama 5 dakikalık hacim */
  farklar(id) {
    const G = this.G, R = { dk1: null, dk5: null, dk15: null, dk60: null, ivme5: null, islemIvme5: null, hacim5: null }; if (!G.length) return R;
    const s = G[G.length - 1].F.get(id); if (!s) return R;
    for (const [ad, sn] of [['dk1', 60], ['dk5', 300], ['dk15', 900], ['dk60', 3600]]) { const e = this.onceki(sn), o = e && e.F.get(id); if (o && o[0] > 0 && s[0] > 0) R[ad] = s[0] / o[0] - 1; }
    const e = this.onceki(300), o = e && e.F.get(id);
    if (o && s[1] !== null && o[1] !== null) { const sure = G[G.length - 1].an - e.an, net = Math.max(0, s[1] - o[1]) * (300 / sure); R.hacim5 = net; if (s[1] >= 1000) R.ivme5 = net / (s[1] / 288); if (s[2] >= 100 && o[2] !== null) R.islemIvme5 = (Math.max(0, s[2] - o[2]) * (300 / sure)) / (s[2] / 288); }
    return R;
  }
}

// ───────────────────────────── Satır ─────────────────────────────
const yuvarla = (v, hane = 6) => (v === null || v === undefined || !Number.isFinite(v) ? null : v === 0 ? 0 : +v.toPrecision(hane));
/** Tablonun bir satırı: liste alanları + canlı farklar + kapanış izleri + kurallar. Bütün sayılar sonlu ya da null (JSON'a güvenle gider).
 *  L = listeCoz kaydı, o = { parite, vadeli (1 / 0 / null), H: coinHesapla çıktısı, acik: yarım mum, F: Halka.farklar, simdi (sn), mumAn (sn),
 *  sonSaat: son kapanmış saatin açılışı (sn; verilirse bayat mum denetimi yapılır) } */
export function satirYap(L, o) {
  const H = o.H, g = H && H.g, f = o.F || {}, fiyat = L.fiyat;
  const R = {
    id: L.id, s: L.s, ad: L.ad, zincir: L.zincir, adres: L.adres, bas: L.bas, yas: L.bas ? yuvarla((o.simdi - L.bas) / GUN, 5) : null,
    tur: L.hisse ? 'hisse' : 'kripto', kapali: L.kapali, cex: L.cex, vadeli: o.vadeli ?? null, carpan: L.carpan, sicak: L.sicak, airdrop: L.airdrop, tge: L.tge, skor: L.skor,
    parite: o.parite || null,
    fiyat, d24: L.d24 === null ? null : L.d24 / 100, yuksek24: L.yuksek24, dusuk24: L.dusuk24, hacim24: yuvarla(L.hacim24, 8), islem24: L.islem24,
    likidite: yuvarla(L.likidite, 8), mcap: yuvarla(L.mcap, 8), fdv: yuvarla(L.fdv, 8), dolasim: yuvarla(L.dolasim, 4), sahip: L.sahip,
    hl: L.hacim24 !== null && L.likidite > 0 ? yuvarla(L.hacim24 / L.likidite, 4) : null, hm: L.hacim24 !== null && L.mcap > 0 ? yuvarla(L.hacim24 / L.mcap, 4) : null,
    lm: L.likidite !== null && L.mcap > 0 ? yuvarla(L.likidite / L.mcap, 4) : null, islemBoy24: L.hacim24 > 0 && L.islem24 > 0 ? yuvarla(L.hacim24 / L.islem24, 4) : null,
    konum24: fiyat !== null && L.yuksek24 > L.dusuk24 ? yuvarla(Math.min(1, Math.max(0, (fiyat - L.dusuk24) / (L.yuksek24 - L.dusuk24))), 4) : null,
    dk1: yuvarla(f.dk1, 5), dk5: yuvarla(f.dk5, 5), dk15: yuvarla(f.dk15, 5), dk60: yuvarla(f.dk60, 5), ivme5: yuvarla(f.ivme5, 4), islemIvme5: yuvarla(f.islemIvme5, 4), hacim5: yuvarla(f.hacim5, 6),
    mum: g ? 1 : 0,
  };
  if (!g) return R;
  // mumlar bayatsa (emir defteri kapanmış, son mum 48 saatten eski) izler "şimdi"yi anlatmaz: gösterilmez, yalnız bayat olduğu söylenir
  if (o.sonSaat && o.sonSaat - g.t > 48 * SAAT) { R.mum = 0; R.mumEski = 1; R.mumT = g.t; return R; }
  for (const a of ['r1', 'r3', 'r24', 'r72', 'r7g', 'r30', 'vk1', 'vk3', 'vk24', 'vk72', 'vk7g', 'nk1', 'nk72', 'szKat', 'sessiz', 'hacimEgim', 'vz72', 'nz72', 'tepe90', 'dip30', 'dar7g', 'sik', 'yukDip', 'oyn', 'btc72', 'btcTepe30', 'piyasaDip']) R[a] = yuvarla(g[a], 5);
  for (const a of ['medHacim', 'medIslem', 'mhacim24', 'mislem24', 'islemBoy', 'd30', 'y90']) R[a] = yuvarla(g[a], 7);
  R.mumSay = g.mumSay; R.mumT = g.t; R.mumC = g.c; R.tabanSaat = g.tabanSaat; R.oncekiPompa = g.oncekiPompa; R.sonPompaGun = yuvarla(g.sonPompaGun, 4); R.alphaIsi = son(g.alphaIsi);
  // Emir defterinin canlı fiyatı: içinde bulunulan saatin yarım mumu tazeyse onun kapanışı, değilse son kapanış. Mum izleriyle AYNI
  // kaynaktır; saat içi değişim ile zirveye ve dibe oran bu fiyatla ölçülür (yarım mumun uçları da sayılır). Liste fiyatı zincir üstü
  // işlemleri de yansıtır ve seyrek işlem gören coinlerde emir defterinden sapar: iki kaynak karıştırılmaz, aradaki fark ayrıca verilir.
  const acikTaze = !!o.acik && o.acik[0] === g.t + SAAT, df = acikTaze ? o.acik[4] : g.c;
  R.defterFiyat = df; R.defterCanli = acikTaze ? 1 : 0;
  if (acikTaze) R.saatIci = yuvarla(df / g.c - 1, 5);
  R.zirveOran = yuvarla(df / Math.max(g.y90, acikTaze ? o.acik[2] : 0), 5); R.dipOran = yuvarla(df / Math.min(g.d30, acikTaze ? o.acik[3] : Infinity), 5);
  if (fiyat > 0 && df > 0) R.fark = yuvarla(fiyat / df - 1, 5);
  // içinde bulunulan saatin hacim hızı: yarım mumun hacmi ÷ (olağan saatlik hacim × saatin geçen kısmı); ilk 10 dakikada pay 10 dakika sayılır
  if (acikTaze && g.medHacim > 0 && o.mumAn) {
    const gecen = Math.min(1, Math.max(1 / 6, (o.mumAn - o.acik[0]) / SAAT));
    R.hiz = yuvarla(o.acik[5] / ((g.medHacim / 24) * gecen), 4); R.acikHacim = yuvarla(o.acik[5], 6); R.acikIslem = o.acik[6]; R.mumAn = o.mumAn;
  }
  R.evren = H.evren ? 1 : 0;
  const K = g.evrenKosul; R.evrenEksik = H.evren ? '' : ['mum', 'yas', 'hacim', 'dip', 'r72'].filter((k) => !K[k]).join(',');
  const k1 = H.kural['AR-K1'], km = H.kural['AR-M'];
  R.k1 = k1 && k1.gecti ? 1 : 0; R.arm = km ? yuvarla(km.p, 5) : null; R.armGecti = km && km.gecti ? 1 : 0;
  // K1'in iki koşulu evren dışında da okunabilsin (ekranda "evrende olsaydı" diye ayrı gösterilir)
  R.k1Kosul = (g.tepe90 <= 0.25 ? 1 : 0) + (g.vk72 >= 1.5 ? 2 : 0);
  // k1T / armT: kuralın SON 7 GÜNDEKİ (soğuma süresi) sinyali; daha eskisi "Geçmiş sinyaller"dedir, satırda iz bırakmaz
  const sonSinyal = (kod) => { const S = H.sinyal.filter((s) => s.kod === kod), s = S.length ? S[S.length - 1] : null; return s && g.t - s.t < SOGUMA ? s : null; };
  const s1 = sonSinyal('AR-K1'), sm = sonSinyal('AR-M');
  if (s1) { R.k1T = s1.t; R.k1C = s1.c; }
  if (sm) { R.armT = sm.t; R.armC = sm.c; }
  // sT / sKod / sC / sIs / sE / sL: coinin satırda gösterilen sinyali, kâğıt işleminin durumu ve sinyal anındaki olağan hacim (kalite için). Açık işlem varsa en yenisi; yoksa en son
  // sinyal (hangi kuraldan olursa olsun; aynı mumda ikisi de varsa ilki). Kâğıt işlem hâlâ açıksa ya da sinyal son 7 gündeyse satırda
  // görünür: tablodaki "AL" rozeti ve işlemin durumu bundan okunur. sAcik: coinin açık kâğıt işlem sayısı.
  let ss = null, sAcik = 0;
  for (const s of H.sinyal) { const a = s.is === 'acik'; if (a) sAcik++; if (!ss || (a && ss.is !== 'acik') || (a === (ss.is === 'acik') && s.t > ss.t)) ss = s; }
  if (sAcik) R.sAcik = sAcik;
  if (ss && (ss.is === 'acik' || g.t - ss.t < SOGUMA)) { R.sT = ss.t; R.sKod = ss.kod; R.sC = ss.c; R.sIs = ss.is; R.sE = ss.E; R.sL = ss.likit; }
  return R;
}

// ───────────────────────────── Olaylar ─────────────────────────────
/** Varsayılan olay eşikleri (panelde "Canlı akış"). Hepsi betimleyicidir; alım satım önerisi değildir. */
export const OLAY_ESIK = { ivme: 8, ivmeUsd: 5000, ivmeSog: 1800, fiyat5: 0.06, fiyatSog: 900, hacimKat: 5, hacimUsd: 2000, hacimSog: 3 * SAAT };
/** Bir coinin önceki ve yeni satırından olaylar. durum = coin başına soğuma belleği (çağıran saklar). ilk = panel yeni açıldıysa true
 *  (o zaman "yeni sağlandı" türü olaylar üretilmez: geçmişi bilmiyoruz). */
export function olayUret(onceki, yeni, durum, an, ilk = false, E = OLAY_ESIK) {
  const O = [], ekle = (tur, metin, deger) => O.push({ tur, id: yeni.id, s: yeni.s, an, fiyat: yeni.fiyat, metin, deger: deger ?? null });
  const sog = (ad, sure) => { if (durum[ad] && an - durum[ad] < sure) return false; durum[ad] = an; return true; };
  if (!onceki) { if (!ilk) ekle('yeni', 'Listeye yeni girdi'); return O; }
  // "yeni sağlandı" türü olaylar yalnız ardışık iki kapanış karşılaştırılabiliyorsa üretilir (ilk yüklemede ya da mum yeni geldiyse üretilmez)
  const yeniMum = onceki.mumT && yeni.mumT && yeni.mumT > onceki.mumT;
  if (!ilk) {
    if (yeniMum && yeni.k1 && !onceki.k1) ekle('k1', 'K1 koşulu sağlandı (Uyanan Alpha)', yeni.vk72);
    if (yeniMum && yeni.armGecti && !onceki.armGecti) ekle('arm', 'AR-M puanı eşiği geçti', yeni.arm);
    if (yeniMum && yeni.vk1 >= E.hacimKat && yeni.mhacim24 >= E.hacimUsd && sog('hacim', E.hacimSog)) ekle('hacim', 'Son saatin hacmi olağanın ' + yeni.vk1.toFixed(1).replace('.', ',') + ' katı', yeni.vk1);
    if (yeni.kapali && !onceki.kapali) ekle('kapandi', 'Alpha listesinde kapalı olarak işaretlendi');
    if (yeni.cex && !onceki.cex) ekle('cex', 'Binance borsasında listelendi olarak işaretlendi');
    if (yeni.sicak && !onceki.sicak) ekle('sicak', 'Binance "sıcak" etiketi verdi');
    if (yeni.carpan !== onceki.carpan && yeni.carpan !== null && onceki.carpan !== null) ekle('carpan', 'Alpha puan çarpanı ' + onceki.carpan + ' → ' + yeni.carpan, yeni.carpan);
  }
  if (yeni.ivme5 >= E.ivme && yeni.hacim5 >= E.ivmeUsd && sog('ivme', E.ivmeSog)) ekle('ivme', 'Son 5 dakikada hacim olağanın ' + yeni.ivme5.toFixed(0) + ' katı hızda', yeni.ivme5);
  if (yeni.dk5 !== null && Math.abs(yeni.dk5) >= E.fiyat5 && sog('fiyat', E.fiyatSog)) ekle(yeni.dk5 > 0 ? 'yukari' : 'asagi', '5 dakikada ' + (yeni.dk5 > 0 ? '+' : '−') + '%' + Math.abs(100 * yeni.dk5).toFixed(1).replace('.', ','), yeni.dk5);
  return O;
}

// ───────────────────────────── Özet ─────────────────────────────
/** Üst şeritteki piyasa özeti: yalnız işlem gören (kapalı olmayan) kripto coinler sayılır. */
export function ozetYap(satirlar) {
  const A = satirlar.filter((r) => !r.kapali && r.tur === 'kripto'), say = (f) => A.filter(f).length, top = (a) => A.reduce((s, r) => s + (r[a] || 0), 0);
  const d = A.filter((r) => r.d24 !== null);
  return {
    coin: A.length, mumlu: say((r) => r.mum), hacim24: top('hacim24'), yukselen: d.filter((r) => r.d24 > 0).length, dusen: d.filter((r) => r.d24 < 0).length,
    medyan24: d.length ? medyan(d.map((r) => r.d24)) : null, evren: say((r) => r.evren), k1: say((r) => r.k1), arm: say((r) => r.armGecti),
    uyanan: say((r) => r.vk72 >= 1.5), hizli: say((r) => r.ivme5 >= 4), dipte: say((r) => r.dipOran !== undefined && r.dipOran !== null && r.dipOran <= 1.05),
    kapali: satirlar.filter((r) => r.kapali).length, hisse: satirlar.filter((r) => !r.kapali && r.tur === 'hisse').length,
  };
}
/** 7 günlük kıvılcım çizgisi: son 168 kapanıştan 4 saatte bir (42 nokta), 4 anlamlı haneyle */
export function kivilcim(D, adim = 4, nokta = 42) {
  const R = []; for (let i = D.say - 1; i >= 0 && R.length < nokta; i -= adim) R.push(+D.c[i].toPrecision(4));
  return R.reverse();
}
