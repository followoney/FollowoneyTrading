// ALPHA PANELİ · DURUM VE DÖNGÜLER — canlı listeyi, mum önbelleğini ve hesapları bir arada tutar; HTTP katmanı (sunucu.mjs) buradan okur.
// Ağ (kaynak.mjs) ve disk (depo.mjs) dışarıdan verilir: testler sahte kaynakla aynı kodu sürer.
//
// Mum planı (öncelik sırasıyla; Binance'e giden istek hızı kaynak.mjs'te sınırlıdır):
//   1) mumu hiç olmayan açık coin → son 1500 saat          4) dönemsel tazeleme: sıcak coinler 60 sn, ötekiler 10 dk (yalnız panel açıkken)
//   2) saat devri: yeni kapanan mumu eksik olan coin        5) geçmişi listelemeye kadar tamamlama (AR-M'in "önceki pompa" izleri için)
//   3) 3000 saate (≈ 125 gün) tamamlama: 90 günlük zirve    6) kapalı coinler: son mumu kalite penceresinin (KARNE_GUN) içindeyse geçmişi
//                                                              tamamlanır (bağlam ve kalite tablosu: kapanan coinin sinyali de sayılsın)
import { pompaZamanlari } from '../tarama/alpha_evren.mjs';
import { MumDizi, Halka, baglamKur, coinHesapla, modelDokum, satirYap, olayUret, ozetYap, kivilcim, pariteSec, GUN, SAAT, SINYAL_GUN, KARNE_GUN, UFUK_SAAT, ISLEM, EVREN, INCE_USD } from './motor.mjs';
import { ARALIK_SN } from './kaynak.mjs';
import { borsaEsle, BORSALAR, FIYAT_PAYI } from './borsa.mjs';
import { kaliteTablo } from './arayuz/kalite.js';

const SAYFA = 1500, PENCERE = 3000;
/** BTC mumlarının ilk indirilişindeki sayfa sayısı (1500 saatlik): kalite penceresinin en eski sinyalinde de btc72 ve btcTepe30 (30 günlük
 *  zirve) tam hesaplansın diye KARNE_GUN + soğuma + bağlam payı + 30 gün + 3 gün kadar geçmiş gerekir. */
const BTC_SAYFA = Math.ceil(((KARNE_GUN + 7 + 14 + 30 + 3) * 24) / 1500);
/** "yeni sinyal" penceresi (saat): durum yanıtı bu kadar geriye bakar; arayüz 1 / 6 / 24 / 72 saat seçenekleri sunar */
export const YENI_SAAT = 72;
/** "Son patlamalar" kutusunun penceresi (gün) */
export const POMPA_GUN = 14;
/** Manuel tarama ("Taramayı başlat"): veri çekimi en çok bu kadar sürer; sonra eldekiyle bitirilir. Ardından hesap en çok TARA_HESAP_MS beklenir. */
export const TARA_SINIR_MS = 300000, TARA_HESAP_MS = 30000;
export const VARSAYILAN = { sicakSn: 60, ilikSn: 600, sicakAdet: 30, istemciSn: 90, baglamMs: 20000, olayAdet: 300, kapaliGun: KARNE_GUN };

export class Panel {
  /** o = { bn: Binance, depo: Depo, kurallar: [...], oneriDurum, simdi?, ayar?, vadeliYerel?: () => Map | null, borsalar?: Borsalar, suzgec?: { borsa, ince } }
   *  suzgec (varsayılan kapalı; sunucu.mjs açık başlatır):
   *    borsa: yalnız büyük borsalarda (Binance, OKX, Bybit) da listeli coinler taranır; ötekiler satır, sinyal ve olay olarak hiç gönderilmez
   *    ince : olağan günlük hacmi INCE_USD altındaki coine AL sinyali verilmez; böyle coin "aday" da sayılmaz
   *  Süzgeç kuralları DEĞİŞTİRMEZ: kuralın ürettiği sinyallerden hangilerinin gösterileceğini seçer (soğuma süresi kuraldaki gibi işler). */
  constructor(o) {
    this.bn = o.bn; this.depo = o.depo; this.KURAL = o.kurallar || []; this.oneriDurum = o.oneriDurum || ''; this.simdi = o.simdi || Date.now; this.ayar = { ...VARSAYILAN, ...(o.ayar || {}) };
    this.vadeliYerel = o.vadeliYerel || (() => null);
    this.borsalar = o.borsalar || null; this.suzgec = { borsa: false, ince: false, ...(o.suzgec || {}) };
    this.coin = new Map(); this.sira = []; this.halka = new Halka(); this.pariteler = null; this.pariteAn = 0;
    this.listeAn = 0; this.listeKontrol = 0; this.listeHata = null; this.ilkListe = true;
    this.vadeli = { durum: 'bekliyor', kontratlar: null, ozet: null, an: 0, ozetAn: 0, neden: null }; this.btc = { D: null, an: 0, sonT: 0 };
    this.B = baglamKur([], null); this.baglamAn = 0; this.baglamKirli = false; this.kirli = new Set();
    this.satir = new Map(); this.olaylar = []; this.olayNo = 0; this.olayDurum = new Map(); this.surum = 1; this.kivSurum = 1;
    this.tara = null; this.cekimSay = 0;                                                  // cekimSay: mum isteklerinin sıra numarası (tarama "bu coin benden sonra istendi mi" diye buna bakar; saat çözünürlüğüne bağlı kalmaz)
    this.izlenen = new Map(); this.sonIstemci = 0; this.sicak = new Set(); this.baslangic = this.simdi(); this.onbellek = new Map(); this.ilkHesap = false;
  }
  get sn() { return Math.floor(this.simdi() / 1000); }
  /** son KAPANMIŞ saatin açılış zamanı (sn) */
  get sonSaat() { return Math.floor(this.sn / SAAT) * SAAT - SAAT; }

  // ───────────── liste ─────────────
  async listeTur() {
    const r = await this.bn.liste(); this.listeKontrol = this.sn;
    if (!r.ok) { this.listeHata = r.hata || 'liste alınamadı'; return false; }
    this.listeHata = null; if (r.degismedi) { this._sicakGuncelle(); return false; }      // liste aynı kalsa da sıcak küme güncellenir (mumlar bu arada inmiş olabilir)
    this.listeAn = r.veriAn; this.halka.ekle(r.veriAn, r.coinler);
    for (const L of r.coinler) {
      let c = this.coin.get(L.id);
      if (!c) { c = { id: L.id, L, parite: null, M: null, tam: false, acik: null, mumAn: 0, sonCekim: 0, yok: false, hata: 0, bekleT: 0, ileriBos: 0, H: null, yeni: !this.ilkListe }; this.coin.set(L.id, c); this._pariteAta(c); }
      c.L = L;
    }
    this.sira = [...this.coin.values()].sort((a, b) => (b.L.hacim24 || 0) - (a.L.hacim24 || 0));
    for (const c of this.coin.values()) this.satirGuncelle(c);
    this._sicakGuncelle(); this.ilkListe = false; this.surum++;
    return true;
  }
  async pariteTur() {
    const r = await this.bn.pariteler(); if (!r.ok) return false;
    this.pariteler = r.pariteler; this.pariteAn = this.sn;
    for (const c of this.coin.values()) this._pariteAta(c);
    return true;
  }
  _pariteAta(c) {
    if (!this.pariteler) return; const P = this.pariteler.get(c.id), p = pariteSec(P);
    c.pariteAcik = !!(p && P[p] === 'TRADING');            // emir defteri kapalıysa mumlar yalnız geçmiştir: bir kez indirilir, tazelenmez
    if (p === c.parite) return;
    // parite değişti (ör. USDT kapandı, USDC kaldı): o paritenin önbelleğinden baştan başla
    c.parite = p; c.M = null; c.tam = false; c.acik = null; c.yok = !p; c.H = null; c.hata = 0; c.bekleT = 0; c.yuklendi = false;
    if (p) { const y = this.depo.yukle(c.id, p); if (y) { c.M = y.M; c.tam = y.tam; c.kaynak = y.kaynak; this.kirli.add(c.id); this.baglamKirli = true; } }
  }
  _sicakGuncelle() {
    const S = new Set(), su = this.simdi(); let n = 0;
    const kume = this._gorunurKume();                                                      // süzgeç açıkken sıcak küme taranan coinlerden seçilir
    for (const c of this.sira) { if (c.L.kapali || !c.M || !c.pariteAcik || (kume && !kume.has(c.id))) continue; if (n++ < this.ayar.sicakAdet) S.add(c.id); const r = this.satir.get(c.id); if (r && (r.ivme5 >= 4 || Math.abs(r.dk5 || 0) >= 0.03 || r.k1 || r.armGecti)) S.add(c.id); }
    for (const [id, t] of this.izlenen) { if (su - t > 180000) this.izlenen.delete(id); else S.add(id); }
    this.sicak = S;
  }
  /** arayüzde açık ya da izleme listesindeki coinler: hemen sıcak kümeye girer (bir sonraki liste turunu beklemez) */
  izle(idler) { const su = this.simdi(); for (const id of idler) if (this.coin.has(id)) { this.izlenen.set(id, su); this.sicak.add(id); } }

  // ───────────── vadeli bağlam (isteğe bağlı) ─────────────
  async vadeliTur() {
    const su = this.sn, V = this.vadeli;
    if (su - V.an > 1800 || !V.kontratlar) {
      const r = await this.bn.vadeliListe();
      if (r.ok) { V.kontratlar = r.kontratlar; V.durum = 'canli'; V.an = su; V.neden = null; }
      else {
        V.neden = r.hata || 'vadeli ucuna ulaşılamadı'; V.an = su;
        if (V.durum !== 'canli') { let Y = null; try { Y = this.vadeliYerel(); } catch (e) { Y = null; } if (Y && Y.size) { V.kontratlar = Y; V.durum = 'yerel'; } else if (!V.kontratlar) V.durum = 'yok'; }
      }
      for (const c of this.coin.values()) this.satirGuncelle(c); this.surum++;
    }
    if (V.durum === 'canli' && su - V.ozetAn > 240) { const r = await this.bn.vadeliOzet(); V.ozetAn = su; if (r.ok) { V.ozet = r.ozet; for (const c of this.coin.values()) if (this._vadeli(c.L).var) this.satirGuncelle(c); this.surum++; } }
    if (V.durum === 'canli' && this.btc.sonT < this.sonSaat && su - this.btc.an > 120) {
      // elde yakın geçmiş varsa yalnız son sayfa istenir ve sona eklenir; yoksa (ilk açılış, uzun kesinti) bütün sayfalar indirilir
      const surer = !!this.btc.M && this.btc.M.sonT >= this.sonSaat - 900 * SAAT, r = await this.bn.btcMum(surer ? 1 : BTC_SAYFA); this.btc.an = su;
      if (r.ok) { const M = surer ? this.btc.M : new MumDizi(r.kapali.length + 64); M.ekle(r.kapali); this.btc.M = M; this.btc.D = M.gorunum(); this.btc.sonT = M.sonT; this.baglamKirli = true; }
    }
  }
  // ───────────── borsa listeleri ve süzgeç ─────────────
  /** OKX ve Bybit listelerini yeniler; değiştiyse bütün satırlar yeniden kurulur (hangi coinin nerede listeli olduğu değişmiş olabilir) */
  async borsaTur() {
    if (!this.borsalar) return false; const d = await this.borsalar.tur();
    if (d) { for (const c of this.coin.values()) this.satirGuncelle(c); this.surum++; }
    return d;
  }
  /** Coinin büyük borsalardaki karşılıkları: { kodlar: ['BN','OKX',…], hacim: borsalardaki 24 sa hacim toplamı (USD) | null, ayrinti: [{ kod, tur, fiyat, hacim }] }
   *  Binance: Alpha listesinin kendi işareti (listingCex) ya da fiyatı tutan USDT-M sürekli kontrat. OKX / Bybit: adı aynı ve fiyatı tutan USDT çifti. */
  _borsa(L, v) {
    const A = [];
    if (L.cex) A.push({ kod: 'BN', tur: 'liste', fiyat: null, hacim: null });
    if (v && v.var) {
      const k = /^(1000000|100000|10000|1000|1M)/.exec(v.k.s), kat = k ? (k[1] === '1M' ? 1e6 : +k[1]) : 1, f = v.ozet && v.ozet.isaret > 0 ? v.ozet.isaret / kat : null;
      // kontratın fiyatı biliniyorsa Alpha fiyatını tutmalı; bilinmiyorsa (yalnız liste indiyse) ad eşleşmesi yeter
      if (f === null || !(L.fiyat > 0) || Math.abs(Math.log(f / L.fiyat)) <= Math.log(1 + FIYAT_PAYI)) A.push({ kod: 'BN', tur: 'vadeli', fiyat: f, hacim: v.ozet ? v.ozet.hacim24 : null });
    }
    if (this.borsalar) for (const e of borsaEsle(L.s, L.fiyat, this.borsalar.dizin)) A.push(e);
    const kodlar = BORSALAR.map((b) => b.kod).filter((kod) => A.some((e) => e.kod === kod)), H = A.filter((e) => e.hacim > 0);
    return { kodlar, hacim: H.length ? H.reduce((s, e) => s + e.hacim, 0) : null, ayrinti: A };
  }
  /** Coinin hesabı, süzgeçten geçen sinyalleriyle. Süzgeç kapalıysa hesabın kendisi. Borsa şartını tutmayan coinin sinyali yoktur. */
  _suzH(c) {
    const H = c.H, suz = this.suzgec; if (!H || (!suz.borsa && !suz.ince)) return H;
    if (suz.borsa && !(c.borsa && c.borsa.kodlar.length)) return { ...H, sinyal: [] };
    return suz.ince ? { ...H, sinyal: H.sinyal.filter((s) => s.likit >= INCE_USD) } : H;
  }
  /** Kalite tablosu (arayuz/kalite.js): son KARNE_GUN günün sinyallerinin, kural ve olağan hacim grubuna göre gerçekleşen sonucu.
   *  Ekrandaki sinyallerle AYNI süzgeçten geçer (borsa listesi, hacim) ve aynı sayım kuralını kullanır (mumu biten coinde açık görünen
   *  işlem "veri bitti" sayılır), böylece sayılar karneyle tutar. Sürüm değişince yeniden kurulur. */
  _kalite() {
    if (this._kal && this._kal.surum === this.surum) return this._kal.T;
    const G = [], suz = this.suzgec, tAlt = this.sonSaat - KARNE_GUN * GUN;
    for (const c of this.coin.values()) {
      const H = c.H; if (!H || !H.karne || !H.karne.length || !c.M) continue;
      if (suz.borsa && !(c.borsa && c.borsa.kodlar.length)) continue;
      const bayat = this.sonSaat - c.M.sonT > 48 * SAAT;
      for (const k of H.karne) { if (k.t < tAlt || (suz.ince && !(k.likit >= INCE_USD))) continue; G.push({ kod: k.kod, likit: k.likit, E: k.E, is: k.is === 'acik' && bayat ? 'bitti' : k.is }); }
    }
    const T = { gun: KARNE_GUN, ...kaliteTablo(G) }; this._kal = { surum: this.surum, T };
    return T;
  }
  /** Süzgeç açıkken ekrana gidecek coin kimlikleri (borsada listeli olanlar); kapalıyken null (hepsi) */
  _gorunurKume() {
    if (!this.suzgec.borsa) return null; const S = new Set();
    for (const c of this.coin.values()) if (c.borsa && c.borsa.kodlar.length) S.add(c.id);
    return S;
  }
  /** Süzgeci değiştirir ve bütün satırları yeniden kurar. y = { borsa?, ince? } */
  suzgecAyarla(y) {
    const s = { ...this.suzgec }; for (const k of ['borsa', 'ince']) if (typeof y[k] === 'boolean') s[k] = y[k];
    if (s.borsa === this.suzgec.borsa && s.ince === this.suzgec.ince) return this.suzgec;
    this.suzgec = s; for (const c of this.coin.values()) this.satirGuncelle(c); this.onbellek.clear(); this.surum++;
    return this.suzgec;
  }

  _vadeli(L) {
    const K = this.vadeli.kontratlar; if (!K) return { var: null };
    const k = K.get(String(L.s).toUpperCase()); if (!k) return { var: 0 };
    return { var: 1, k, ozet: (this.vadeli.ozet && this.vadeli.ozet.get(k.s)) || null };
  }

  // ───────────── mum planı ─────────────
  /** sıradaki iş: () => Promise ya da null (yapacak bir şey yok) */
  sonrakiIs() {
    const su = this.simdi(), sonSaat = this.sonSaat, uygun = (c) => !c.mesgul && c.parite && !c.yok && su >= c.bekleT;
    const canli = (c) => !c.L.kapali && c.pariteAcik, acik = this.sira.filter((c) => canli(c) && uygun(c));
    for (const c of acik) if (!c.M) return () => this._ilk(c, 2);
    const T = this.tara;                                                                   // manuel tarama: sırasını beklemeden, hacim sırasıyla
    if (T && !T.veriBitis) for (const c of acik) if (!(c.cekimNo > T.sayac) && T.kume.has(c.id)) return () => this._ileri(c, 1);
    for (const c of acik) if (c.M.sonT < sonSaat && (!c.ileriBos || su - c.sonCekim > 1000 * Math.min(600, 10 * 2 ** c.ileriBos))) return () => this._ileri(c, this.sicak.has(c.id) ? 1 : 2);
    for (const c of acik) if (!c.tam && c.M.say < PENCERE) return () => this._geri(c, 2);
    if (su - this.sonIstemci < this.ayar.istemciSn * 1000) {
      let en = null, enGec = 0;
      for (const c of acik) { const gec = (su - c.sonCekim) / 1000 / (this.sicak.has(c.id) ? this.ayar.sicakSn : this.ayar.ilikSn); if (gec > 1 && gec > enGec) { en = c; enGec = gec; } }
      if (en) return () => this._ileri(en, 3);
    }
    for (const c of acik) if (!c.tam) return () => this._geri(c, 4);
    const esik = su / 1000 - this.ayar.kapaliGun * GUN;
    for (const c of this.sira) {
      if (canli(c) || !uygun(c)) continue;
      if (!c.M) return () => this._ilk(c, 4);
      if (!c.tam && c.M.sonT >= esik) return () => this._geri(c, 4);
    }
    return null;
  }
  _basarisiz(c, r) {
    if (r.yok) { c.yok = true; return; }
    if (r.hata === 'iptal') return;
    c.hata++; c.bekleT = this.simdi() + 1000 * Math.min(600, 15 * 2 ** Math.min(6, c.hata));
  }
  _kaydet(c, yeni) {
    try { if (!yeni || !this.depo.sonaYaz(c.id, c.parite, yeni)) this.depo.tumYaz(c.id, c.parite, c.M); this.depo.isaretle(c.id, c.parite, c.tam); }
    catch (e) { this.diskHata = String((e && e.message) || e); }
  }
  _degisti(c) { this.kirli.add(c.id); this.baglamKirli = true; c.kivEski = true; this.kivSurum++; }
  async _ilk(c, oncelik) {
    c.mesgul = true;
    try {
      const r = await this.bn.mumlar(c.id, c.parite, { limit: SAYFA, oncelik }); c.sonCekim = this.simdi(); c.cekimNo = ++this.cekimSay;
      if (!r.ok) return this._basarisiz(c, r);
      c.hata = 0; c.M = new MumDizi(Math.max(2048, r.kapali.length + 512)); c.M.ekle(r.kapali); c.acik = r.acik; c.mumAn = r.an; c.tam = r.adet < SAYFA;
      if (!c.M.say && !r.acik) { c.M = null; c.yok = true; return; }                     // sembol var ama hiç mum yok
      this._kaydet(c, null); this._degisti(c); this.satirGuncelle(c); this.surum++;
    } finally { c.mesgul = false; }
  }
  /** sonT'den ileri: yeni kapanan mumlar + içinde bulunulan saatin yarım mumu (dönemsel tazeleme de budur) */
  async _ileri(c, oncelik) {
    c.mesgul = true;
    try {
      const r = await this.bn.mumlar(c.id, c.parite, { bas: (c.M.sonT + SAAT) * 1000, limit: SAYFA, oncelik }); c.sonCekim = this.simdi(); c.cekimNo = ++this.cekimSay;
      if (!r.ok) return this._basarisiz(c, r);
      c.hata = 0; const once = c.M.say, n = c.M.ekle(r.kapali); c.mumAn = r.an;
      c.acik = r.acik && r.acik[0] === c.M.sonT + SAAT ? r.acik : null;
      if (n) { c.ileriBos = 0; this._kaydet(c, c.M.satirlar(once)); this._degisti(c); } else if (c.M.sonT < this.sonSaat) c.ileriBos = Math.min(6, c.ileriBos + 1);
      this.satirGuncelle(c); this.surum++;
    } finally { c.mesgul = false; }
  }
  /** ilkT'den geriye bir sayfa; daha eski mum kalmadıysa geçmiş tamdır */
  async _geri(c, oncelik) {
    c.mesgul = true;
    try {
      const r = await this.bn.mumlar(c.id, c.parite, { bit: c.M.ilkT * 1000 - 1, limit: SAYFA, oncelik });
      if (!r.ok) return this._basarisiz(c, r);
      c.hata = 0; const n = c.M.basaEkle(r.kapali); if (r.adet < SAYFA || !n) c.tam = true;
      this._kaydet(c, null); if (n) this._degisti(c); else { this.kirli.add(c.id); } this.surum++;
    } finally { c.mesgul = false; }
  }
  /** bir işçi: iş oldukça çalışır. dur() çağrılınca biter. */
  async isci() {
    while (!this.durdu) {
      const is = this.sonrakiIs();
      if (!is) { await new Promise((s) => setTimeout(s, 400)); continue; }
      try { await is(); } catch (e) { this.sonHata = String((e && e.stack) || e); await new Promise((s) => setTimeout(s, 1000)); }
    }
  }
  dur() { this.durdu = true; this.bn.alpha.bosalt(0); this.depo.durumYaz(); }

  // ───────────── hesap ─────────────
  _baglamKur() {
    const C = []; let tSon = 0;
    for (const c of this.coin.values()) {
      if (!c.M || c.M.say < 2) continue; const D = c.M.gorunum();
      if (c.pompaSay !== D.say || c.pompaIlk !== D.t[0]) { c.pompa = pompaZamanlari(D); c.pompaSay = D.say; c.pompaIlk = D.t[0]; }
      C.push({ id: c.id, D, pompa: c.pompa }); if (D.t[D.say - 1] > tSon) tSon = D.t[D.say - 1];
    }
    this.B = baglamKur(C, this.btc.D, tSon - (KARNE_GUN + 7 + 14) * GUN); this.baglamAn = this.simdi(); this.baglamKirli = false;
    for (const c of C) this.kirli.add(c.id);
  }
  /** kirli coinleri yeniden hesaplar; butce (ms) dolunca bırakır. Dönüş: kalan iş var mı */
  hesapTur(butce = 80) {
    const su = this.simdi(); this._taraIlerle();
    if (this.baglamKirli && (su - this.baglamAn > this.ayar.baglamMs || !this.baglamAn)) this._baglamKur();
    if (!this.kirli.size) { if (this.baglamAn && !this.baglamKirli) this.ilkHesap = true; return false; }
    const bit = Date.now() + butce; let n = 0;
    for (const id of this.kirli) {
      this.kirli.delete(id); const c = this.coin.get(id); if (!c || !c.M || c.M.say < 2) continue;
      c.H = coinHesapla({ id: c.id, bas: c.L.bas }, c.M.gorunum(), this.B, this.KURAL); c.hesapAn = su;
      this.satirGuncelle(c); n++;
      if (Date.now() > bit) break;
    }
    if (n) this.surum++;
    return this.kirli.size > 0;
  }
  /** bütün bekleyen hesabı bitirir (testler ve ilk açılış için) */
  hesapHepsi() { if (this.baglamKirli) this._baglamKur(); while (this.kirli.size) this.hesapTur(1e9); this.ilkHesap = true; this._taraIlerle(); }

  // ───────────── manuel tarama ("Taramayı başlat") ─────────────
  /** Taranan coinlerin (süzgeç açıkken borsada listeli olanların) ekrana giden yakın sinyalleri: [{ a: anahtar, id, s, kod, t }] */
  _sinyalAnahtar() {
    const G = [], tAlt = this.sonSaat - YENI_SAAT * SAAT, kume = this._gorunurKume();
    for (const c of this.coin.values()) { if (kume && !kume.has(c.id)) continue; const H = this._suzH(c); if (!H) continue; for (const s of H.sinyal) if (s.t >= tAlt) G.push({ a: c.id + '|' + s.kod + '|' + s.t, id: c.id, s: c.L.s, kod: s.kod, t: s.t }); }
    return G;
  }
  /** Manuel taramayı başlatır: taranan her coinin mumu sıradaki dönemsel tazelemeyi beklemeden ŞİMDİ yeniden istenir (istek hızı aynı kalır),
   *  liste de hemen yenilenir; veri gelince kurallar yeniden hesaplanır ve tarama "bitti" olur. Süren tarama varken yenisi başlamaz.
   *  Kuralları ve süzgeci DEĞİŞTİRMEZ: yalnız verinin tazelenme zamanını öne alır. Dönüş: tarama kaydı. */
  taraBaslat() {
    const T0 = this.tara; if (T0 && !T0.bitis) return T0;
    const su = this.simdi(), kume = this._gorunurKume(), K = new Set();
    for (const c of this.sira) { if (c.L.kapali || !c.pariteAcik || !c.parite || c.yok || !c.M || (kume && !kume.has(c.id))) continue; K.add(c.id); c.bekleT = 0; }   // hata beklemesindeki coin de bir kez denenir
    this.tara = { no: (T0 ? T0.no : 0) + 1, bas: su, sayac: this.cekimSay, kume: K, toplam: K.size, biten: 0, hata: 0, veriBitis: 0, bitis: 0, once: new Set(this._sinyalAnahtar().map((x) => x.a)), yeni: [] };
    this.listeTur().catch(() => false);
    this._taraIlerle();
    return this.tara;
  }
  /** Süren taramanın sayacını günceller; bütün coinler denendiyse hesabın bitmesini bekler ve taramayı kapatır. */
  _taraIlerle() {
    const T = this.tara; if (!T || T.bitis) return; const su = this.simdi();
    if (!T.veriBitis) {
      let biten = 0, hata = 0;
      for (const id of T.kume) { const c = this.coin.get(id); if (!c || c.cekimNo > T.sayac || c.L.kapali || !c.pariteAcik || c.yok || !c.parite || !c.M) { biten++; if (c && c.hata) hata++; } }
      T.biten = biten; T.hata = hata;
      if (biten < T.toplam && su - T.bas < TARA_SINIR_MS) return;
      T.veriBitis = su; if (this.baglamKirli) this.baglamAn = 0;                           // veri tamam: bağlam beklemeden yeniden kurulsun
    }
    if ((this.kirli.size || this.baglamKirli) && su - T.veriBitis < TARA_HESAP_MS) return;
    T.yeni = this._sinyalAnahtar().filter((x) => !T.once.has(x.a)).map(({ id, s, kod, t }) => ({ id, s, kod, t })).slice(0, 12);
    T.once = null; T.bitis = su; this.surum++;
  }
  /** Son (ya da süren) taramanın özeti: { no, bas, bitis (0 = sürüyor), toplam, biten, hata, yeni: [{ id, s, kod, t }] }; hiç tarama yoksa null */
  taraJson() {
    const T = this.tara; if (!T) return null;
    return { no: T.no, bas: Math.floor(T.bas / 1000), bitis: T.bitis ? Math.max(1, Math.floor(T.bitis / 1000)) : 0, toplam: T.toplam, biten: T.biten, hata: T.hata, yeni: T.yeni };
  }

  satirGuncelle(c) {
    const L = c.L, v = this._vadeli(L), su = this.sn, B = this._borsa(L, v), suz = this.suzgec;
    c.borsa = B;
    const r = satirYap(L, { parite: c.parite, vadeli: v.var, H: this._suzH(c), acik: c.acik, F: this.halka.farklar(L.id), simdi: su, mumAn: c.mumAn, sonSaat: this.sonSaat });
    r.borsa = B.kodlar; if (B.hacim !== null) r.bHacim = +B.hacim.toPrecision(8);
    // hacimsiz coin süzgeç açıkken aday da sayılmaz: AL sinyali verilmeyecek coini "koşulu tutuyor" diye göstermek yanıltır.
    // Olağan hacmi henüz ölçülemeyen (30 günden yeni) coin "hacimsiz" sayılmaz: kural ona zaten sinyal vermez.
    if (r.mum && Number.isFinite(r.medHacim) && r.medHacim < INCE_USD) { r.ince = 1; if (suz.ince) { if (r.evren) { r.evren = 0; r.evrenEksik = 'likit'; } r.k1 = 0; r.armGecti = 0; } }
    if (c.parite && !c.pariteAcik) r.pariteKapali = 1;
    r.gecmisTam = c.tam ? 1 : 0; r.mumYok = c.yok || !c.parite ? 1 : 0; r.yeni = c.yeni ? 1 : 0;
    if (r.mumT) r.mumGec = Math.max(0, Math.round((this.sonSaat - r.mumT) / SAAT));
    if (v.var) { r.vSembol = v.k.s; r.vDurum = v.k.durum; if (v.ozet) { r.vFon = v.ozet.fon; r.vHacim24 = v.ozet.hacim24; r.vD24 = v.ozet.d24; if (v.ozet.isaret > 0 && L.fiyat > 0) { const carp = /^(1000000|100000|10000|1000|1M)/.exec(v.k.s); const kat = carp ? (carp[1] === '1M' ? 1e6 : +carp[1]) : 1; r.vBaz = +((v.ozet.isaret / kat) / L.fiyat - 1).toFixed(5); } } }
    const once = this.satir.get(L.id); let d = this.olayDurum.get(L.id); if (!d) { d = {}; this.olayDurum.set(L.id, d); }
    if (!L.kapali || (once && !once.kapali)) for (const o of olayUret(once, r, d, su, this.ilkListe || !this.ilkHesap)) { o.no = ++this.olayNo; this.olaylar.push(o); }
    if (this.olaylar.length > this.ayar.olayAdet) this.olaylar.splice(0, this.olaylar.length - this.ayar.olayAdet);
    this.satir.set(L.id, r);
    return r;
  }

  // ───────────── dışarıya ─────────────
  meta() {
    const su = this.sn, sonSaat = this.sonSaat; let ciftli = 0, hazir = 0, guncel = 0, tam = 0, mumsuz = 0, acik = 0;
    for (const c of this.coin.values()) { if (c.L.kapali) continue; acik++; if (!c.parite || c.yok || !c.pariteAcik) { mumsuz++; continue; } ciftli++; if (c.M) { hazir++; if (c.M.sonT >= sonSaat) guncel++; if (c.tam) tam++; } }
    const K1 = this.KURAL.find((k) => k.kod === 'AR-K1'), KM = this.KURAL.find((k) => k.kod === 'AR-M');
    // son POMPA_GUN günün pompa başlangıçları (yeniden eskiye): Özet bölümündeki "Son patlamalar" kutusu için [coin kimliği, mumun açılışı]
    const P = this.B.POMPA, pAlt = sonSaat - POMPA_GUN * GUN, pompalar = [];
    const kume = this._gorunurKume(), gor = (p) => !kume || kume.has(p.s);
    for (let j = P.length - 1; j >= 0 && P[j].t > pAlt && pompalar.length < 200; j--) if (P[j].t <= sonSaat && gor(P[j])) pompalar.push([P[j].s, P[j].t]);
    let listeli = 0; for (const c of this.coin.values()) if (!c.L.kapali && c.borsa && c.borsa.kodlar.length) listeli++;
    return {
      an: su, baslangic: Math.floor(this.baslangic / 1000), surum: this.surum, kivSurum: this.kivSurum, listeAn: this.listeAn, listeKontrol: this.listeKontrol, listeHata: this.listeHata,
      sonSaat, mum: { acik, ciftli, hazir, guncel, tam, mumsuz, hesapBekleyen: this.kirli.size, ilkHesap: this.ilkHesap },
      kaynak: [this.bn.alpha.durum(), this.bn.vadeli.durum(), ...(this.borsalar ? Object.values(this.borsalar.kuyruk).map((k) => k.durum()) : [])],
      borsa: { suzgec: { ...this.suzgec }, inceUsd: INCE_USD, fiyatPayi: FIYAT_PAYI, borsalar: BORSALAR, kaynak: this.borsalar ? this.borsalar.durum() : [], listeli, acik },
      vadeli: { durum: this.vadeli.durum, an: this.vadeli.an, neden: this.vadeli.neden, kontrat: this.vadeli.kontratlar ? this.vadeli.kontratlar.size : 0, ozet: !!this.vadeli.ozet },
      btc: { var: !!this.btc.D, sonT: this.btc.sonT || null, ilkT: this.btc.D ? this.btc.D.t[0] : null }, kalite: this._kalite(), baglam: { pompa7g: this.B.pompaSay(sonSaat, 7 * GUN, gor), pompaGun: POMPA_GUN, pompalar, an: Math.floor(this.baglamAn / 1000) },
      kural: { k1: K1 ? K1.K.k : null, armEsik: KM ? KM.K.esik : null, oneri: this.oneriDurum, sogumaGun: 7, sinyalGun: SINYAL_GUN, ufukGun: UFUK_SAAT / 24, yeniSaat: YENI_SAAT, islem: ISLEM, evren: EVREN },
      tara: this.taraJson(),
      anlikGecmis: this.halka.G.length > 1 ? this.halka.sonAn - this.halka.G[0].an : 0, diskHata: this.diskHata || null, sonHata: this.sonHata || null,
    };
  }
  /** Bir coinin sinyalleri, ekrana gidecek biçimde. Mumu bayat coinde (emir defteri kapanmış) açık görünen işlem "veri bitti" sayılır. */
  _sinyaller(c, tAlt) {
    const H = this._suzH(c); if (!H || !H.sinyal.length) return []; const r = this.satir.get(c.id), bayat = c.M && this.sonSaat - c.M.sonT > 48 * SAAT;
    return H.sinyal.filter((s) => s.t >= tAlt).map((s) => ({ ...s, is: s.is === 'acik' && bayat ? 'bitti' : s.is, id: c.id, s: c.L.s, ad: c.L.ad, zincir: c.L.zincir, vadeli: r ? r.vadeli : null, parite: c.parite, kapali: c.L.kapali }));
  }
  /** durum: tablo satırları, olaylar ve YENİ sinyaller (son YENI_SAAT saat). Bütün geçmiş için sinyallerJson. */
  durumJson() {
    const kume = this._gorunurKume(), satirlar = kume ? [...this.satir.values()].filter((r) => kume.has(r.id)) : [...this.satir.values()], sinyaller = [], tAlt = this.sonSaat - YENI_SAAT * SAAT;
    for (const c of this.coin.values()) sinyaller.push(...this._sinyaller(c, tAlt));
    sinyaller.sort((a, b) => b.t - a.t || (a.s < b.s ? -1 : 1));
    return { meta: this.meta(), ozet: ozetYap(satirlar), satirlar, olaylar: (kume ? this.olaylar.filter((o) => kume.has(o.id)) : this.olaylar).slice(-150).reverse(), sinyaller };
  }
  /** Sinyal mumundan 24 saat öncesinden sonuç ufkunun sonuna (ya da son muma) kadar kapanışlar, girişe oranla; en çok ~66 nokta.
   *  giris: sinyal mumunun dizideki yeri (değeri 1), adim: noktalar arası saat. Son mum her zaman dizinin son noktasıdır. */
  _yol(D, q) {
    const bas = Math.max(0, q - 24), bit = Math.min(D.say - 1, q + UFUK_SAAT), adim = Math.max(1, Math.ceil((bit - bas) / 64)), ilk = q - Math.floor((q - bas) / adim) * adim, Y = [];
    let giris = 0, k = ilk; for (; k <= bit; k += adim) { if (k === q) giris = Y.length; Y.push(+(D.c[k] / D.c[q]).toPrecision(4)); }
    if (k - adim < bit) Y.push(+(D.c[bit] / D.c[q]).toPrecision(4));
    return { yol: Y, giris, adim };
  }
  /** Son SINYAL_GUN günün bütün sinyalleri (yeniden eskiye), her biri fiyat yoluyla. 10 saniye önbellekte tutulur. */
  sinyallerJson() {
    return this._taze('sinyaller|' + this.surum, 10000, () => {
      const G = [], tAlt = this.sonSaat - SINYAL_GUN * GUN;
      for (const c of this.coin.values()) { if (!c.M) continue; const D = c.M.gorunum(); for (const s of this._sinyaller(c, tAlt)) { const q = c.M.bul(s.t); if (q >= 0) G.push({ ...s, ...this._yol(D, q) }); } }
      G.sort((a, b) => b.t - a.t || (a.s < b.s ? -1 : 1));
      return { an: this.sn, sonSaat: this.sonSaat, gun: SINYAL_GUN, ufukGun: UFUK_SAAT / 24, islem: ISLEM, sinyaller: G };
    });
  }
  kivilcimJson() {
    const K = {};
    for (const c of this.coin.values()) {
      if (!c.M || c.L.kapali || this.sonSaat - c.M.sonT > 48 * SAAT) continue;          // bayat mum "son 7 gün" diye çizilmez (satirYap ile aynı eşik)
      if (c.kivEski || !c.kiv) { c.kiv = kivilcim(c.M.gorunum()); c.kivEski = false; } K[c.id] = c.kiv;
    }
    return { surum: this.kivSurum, K };
  }
  coinJson(id) {
    const c = this.coin.get(id); if (!c) return null; const r = this.satir.get(id), H = c.H, v = this._vadeli(c.L);
    const kural = this.KURAL.map((kr) => {
      const s = H && H.kural[kr.kod], o = { kod: kr.kod, ad: kr.ad, tip: kr.K.tip, gecti: !!(s && s.gecti), p: s ? s.p : null };
      if (kr.K.tip === 'esik') o.kosul = kr.K.k.map(([iz, op, esik]) => { const d = H && H.x ? H.x[iz] : NaN; return { iz, op, esik, deger: Number.isFinite(d) ? d : null, gecti: H && H.x ? (op === '>=' ? d >= esik : d <= esik) : null }; });
      else { o.esik = kr.K.esik; if (H && H.x) o.dokum = modelDokum(kr.K.model, H.x); }
      return o;
    });
    return {
      an: this.sn, satir: r || null, liste: c.L, pariteler: (this.pariteler && this.pariteler.get(id)) || null, parite: c.parite,
      gecmis: c.M ? { mumSay: c.M.say, ilkT: c.M.ilkT, sonT: c.M.sonT, tam: c.tam, kaynak: c.kaynak || 'panel' } : null, mumYok: c.yok || !c.parite,
      izler: H ? H.g : null, x: H ? H.x : null, evren: !!(H && H.evren), kural, sinyal: this._sinyaller(c, 0),
      borsa: (c.borsa || this._borsa(c.L, v)).ayrinti, suzgec: { ...this.suzgec, inceUsd: INCE_USD, likit: H && H.g ? H.g.medHacim : null, gizlenen: H ? H.sinyal.length - (this._suzH(c) || { sinyal: [] }).sinyal.length : 0 },
      vadeli: v.var ? { sembol: v.k.s, durum: v.k.durum, bas: v.k.bas, ...(v.ozet || {}) } : v.var === 0 ? { yok: true } : null, vadeliKaynak: this.vadeli.durum,
      baglam: { btc: !!this.btc.D },
    };
  }
  _taze(anahtar, sureMs, uret) {
    const su = this.simdi(), e = this.onbellek.get(anahtar);
    if (e && su - e.an < sureMs) return e.soz;
    const soz = uret(); this.onbellek.set(anahtar, { an: su, soz });
    if (this.onbellek.size > 200) for (const [k, v] of this.onbellek) if (su - v.an > 120000) this.onbellek.delete(k);
    return soz;
  }
  /** Seçili coinin canlı emir defteri bilgileri: 24 saatlik parite özeti, en iyi alış / satış, son işlemler (4 sn önbellek) */
  canliJson(id) {
    const c = this.coin.get(id); if (!c || !c.parite || c.yok) return Promise.resolve({ an: this.sn, yok: true });
    this.izlenen.set(id, this.simdi());
    return this._taze('canli|' + id, 4000, async () => {
      const [a, b, d] = await Promise.all([this.bn.ozet24(id, c.parite), this.bn.tahta(id, c.parite), this.bn.islemler(id, c.parite, 40)]);
      return { an: this.sn, parite: c.parite, ozet: a.ok ? a.ozet : null, tahta: b.ok ? b.tahta : null, islemler: d.ok ? d.islemler : null, hata: [a, b, d].filter((x) => !x.ok).map((x) => x.hata)[0] || null };
    });
  }
  /** Grafik mumları. 1h → önbellekten (son `adet` kapanmış + yarım mum); öteki aralıklar Binance'ten istenir ve kısa süre saklanır. */
  mumJson(id, aralik = '1h', adet = 500) {
    const c = this.coin.get(id); if (!c || !ARALIK_SN[aralik]) return Promise.resolve(null);
    adet = Math.max(50, Math.min(1500, adet | 0));
    if (aralik === '1h') {
      if (!c.M) return Promise.resolve({ an: this.sn, aralik, parite: c.parite, mum: [], acik: null, yok: c.yok || !c.parite });
      this.izlenen.set(id, this.simdi());
      return Promise.resolve({ an: this.sn, aralik, parite: c.parite, mum: c.M.satirlar(Math.max(0, c.M.say - adet)), acik: c.acik, mumAn: c.mumAn });
    }
    if (!c.parite || c.yok) return Promise.resolve({ an: this.sn, aralik, parite: c.parite, mum: [], acik: null, yok: true });
    const sure = { '1m': 5000, '5m': 10000, '15m': 20000, '4h': 60000, '1d': 120000 }[aralik];
    return this._taze(`mum|${id}|${aralik}|${adet}`, sure, async () => {
      const r = await this.bn.mumlar(id, c.parite, { aralik, limit: adet, oncelik: 0 });
      return r.ok ? { an: this.sn, aralik, parite: c.parite, mum: r.kapali, acik: r.acik, mumAn: r.an } : { an: this.sn, aralik, parite: c.parite, mum: [], acik: null, hata: r.hata || 'mumlar alınamadı' };
    });
  }
}
