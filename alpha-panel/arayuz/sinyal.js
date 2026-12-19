// ALPHA PANELİ · SİNYAL — "Yeni sinyaller" ve "Geçmiş sinyaller" bölümlerinin saf mantığı (DOM yok; testler/alpha_panel.test.mjs).
// Bir sinyal = bir kuralın, bir coinin saatlik mumu KAPANDIĞINDA sağlanması (kural başına aynı coinde 7 gün soğuma). Sunucudan gelen kayıt:
//   { id, s, ad, kod: 'AR-K1' | 'AR-M', t: sinyal mumunun açılışı (sn), c: giriş (o mumun kapanışı, emir defteri fiyatı),
//     tepe, dip, simdi: girişe oran, saat, is: kâğıt işlemin durumu, E: kâğıt sonuç, isSaat, tepe90, vk72, likit, vadeli, yol, giris, adim }
// Kâğıt işlem araştırmadaki tanımdır: kapanıştan giriş, +%100 hedef, −%30 stop, 14 gün, %0,3 maliyet. Gerçek emir değildir.
const SAAT = 3600, GUN = 86400;

export const YENI_SECENEK = [1, 6, 24, 72];          // "yeni" penceresi (saat)
export const GECMIS_SECENEK = [7, 14, 30, 45];       // geçmiş penceresi (gün)
/** Süzgeç açıkken dipnotlara eklenen açıklama (meta.borsa → metin; süzgeç kapalıysa boş) */
export function suzgecNotu(B) {
  if (!B || !B.suzgec || !(B.suzgec.borsa || B.suzgec.ince)) return '';
  const adlar = (B.borsalar || []).map((b) => b.ad), liste = adlar.length > 1 ? adlar.slice(0, -1).join(', ') + ' ya da ' + adlar[adlar.length - 1] : adlar[0] || 'büyük bir borsa';
  return `Süzgeç açık: yalnız ${liste} borsasında da listeli coinler taranır; olağan günlük hacmi ${Number(B.inceUsd).toLocaleString('tr-TR')} doların altındaki coinlerin sinyalleri gösterilmez. Borsa listesi bugünkü duruma göredir: geçmiş sinyaller de bugünkü listeyle süzülür.`;
}
export const INCE_USD = 10000;                        // olağan günlük hacmi bunun altındaki coin "ince": bu fiyattan alınıp satılamayabilir
export const YENI_BOS = { saat: 24, kural: 'hepsi' };
export const GECMIS_BOS = { gun: 45, kural: 'hepsi', durum: 'hepsi', vadeli: 'hepsi', likit: false, ara: '', sirala: ['t', -1] };
export const DURUM_AD = { acik: 'Açık', hedef: 'Hedef', stop: 'Stop', sure: 'Süre doldu', bitti: 'Veri bitti' };
export const KURAL_AD = { 'AR-K1': 'K1', 'AR-M': 'AR-M' };
export const KURAL_UZUN = { 'AR-K1': 'K1 · Uyanan Alpha', 'AR-M': 'AR-M · puan modeli' };
/** kuralın bir cümlelik düz anlatımı ("Neden AL" satırı, ipuçları, sözlük) */
export const KURAL_ACIK = { 'AR-K1': 'dipte bekleyen coinde hacim uyandı', 'AR-M': 'hacim, fiyat ve konum izlerinden hesaplanan puan eşiği aştı' };
/** hedef ve stop oranının yazımı: tam sayıysa ondalıksız (+%100, −%30), değilse en çok bir ondalık */
export function duzeyYuzde(v) { if (!Number.isFinite(v)) return '–'; const p = Math.round(Math.abs(v) * 1000) / 10; return (v < 0 ? '−' : '+') + '%' + String(p).replace('.', ','); }
/** Bu tarayıcının bütün sinyalleri AL (alım, yükseliş beklentisi) yönündedir; SAT (açığa satış) sinyali yoktur. */
export const YON = 'AL';
/** durumun cümle içindeki uzun adı */
export const DURUM_UZUN = { acik: 'Açık', hedef: 'Hedefe ulaştı', stop: 'Stop oldu', sure: 'Süre doldu', bitti: 'Veri bitti' };
/** kâğıt işlemin varsayılan düzeyleri (sunucudaki ISLEM ile aynı; arayüz meta.kural.islem'i kullanır, bu yalnız yedektir) */
export const ISLEM_BOS = { hedef: 1, stop: -0.3, maliyet: 0.003 };

export const sinyalAnahtar = (s) => s.id + '|' + s.kod + '|' + s.t;
/** sinyalin oluştuğu an: sinyal mumunun kapanışı (sn) */
export const kapanisAni = (s) => s.t + SAAT;
/** özet için dört grup: veri biten (emir defteri kapanan) işlem süre dolmuş sayılır */
export const grup = (s) => (s.is === 'bitti' ? 'sure' : s.is);
export const acikMi = (s) => s.is === 'acik';

/** kâğıt işlemin fiyat düzeyleri: giriş (sinyal mumunun kapanışı), hedef ve stop fiyatı */
export function duzeyler(s, islem = ISLEM_BOS) { const g = s.c > 0 ? s.c : null; return { giris: g, hedef: g === null ? null : g * (1 + islem.hedef), stop: g === null ? null : g * (1 + islem.stop) }; }
/** Tablo satırının sinyal durumu (r = satır; alanlar motor.mjs → satirYap: sT, sKod, sC, sIs, sE, evren, k1Kosul).
 *  tur: 'yeni' (son kapanan saatte AL verdi) · 'acik' (AL verdi, kâğıt işlem sürüyor) · 'hedef' | 'stop' | 'sure' (son 7 günde AL verdi, işlem bitti)
 *       · 'aday' (evrende, sinyal yok; kosul = K1'in tutan koşulları: 1 fiyat, 2 hacim) · 'yok' */
const SON_GUN = 7;   // biten işlemin tabloda kaldığı süre (kuralın soğuma süresiyle aynı)
export function satirDurum(r, sonSaat) {
  if (r && r.sT) {
    const ortak = { kod: r.sKod, t: r.sT, c: r.sC };
    if (r.sIs === 'acik') return { tur: r.sT === sonSaat ? 'yeni' : 'acik', ...ortak, getiri: r.defterFiyat > 0 && r.sC > 0 && !r.mumEski ? r.defterFiyat / r.sC - 1 : null };
    // biten işlem yalnız son 7 gündeyse satırda durur (mumu geride kalan coinde sunucunun ölçüsü son mumudur; burada saat esas alınır)
    if (!(sonSaat - r.sT >= SON_GUN * 86400)) return { tur: r.sIs === 'hedef' || r.sIs === 'stop' ? r.sIs : 'sure', ...ortak, E: typeof r.sE === 'number' ? r.sE : null };
  }
  if (r && r.evren) return { tur: 'aday', kosul: r.k1Kosul || 0 };
  return { tur: 'yok' };
}

/** girişten bu yana getiri. Açık işlemde emir defterindeki canlı fiyata göre (r = tablo satırı); satır yoksa son kapanışa göre. */
export function canliGetiri(s, r) { return r && r.defterFiyat > 0 && !r.mumEski && !(s.c <= 0) ? r.defterFiyat / s.c - 1 : s.simdi - 1; }
/** kâğıt işlemin ekrandaki sonucu: sonuçlandıysa kesin değer (E, maliyet düşülmüş); açıksa girişten bu yana değişim (canlı getiri).
 *  Açık işlemde maliyet düşülmez: her yerde aynı sayı görünür ("girişten beri"); maliyet işlem kapanınca sonuca girer. */
export function sonuc(s, r) { return acikMi(s) ? canliGetiri(s, r) : s.E; }
/** açık işlemde ufkun dolmasına kalan saat; sonuçlananlarda 0 */
export function kalanSaat(s, ufukSaat = 336) { return acikMi(s) ? Math.max(0, ufukSaat - s.saat) : 0; }

/** yeni sinyaller: son `saat` saatte kapanan mumlarda oluşanlar (saat = 1 → yalnız son kapanan mum) */
export function yeniSuz(G, F, sonSaat) {
  const alt = sonSaat - (F.saat - 1) * SAAT;
  return G.filter((s) => s.t >= alt && s.t <= sonSaat && (F.kural === 'hepsi' || s.kod === F.kural)).sort((a, b) => b.t - a.t || (a.s < b.s ? -1 : 1));
}
export const buSaat = (s, sonSaat) => s.t === sonSaat;

/** geçmiş sinyaller: son `gun` gün; kural, durum, vadeli, olağan hacim ve ada göre süzülür */
export function gecmisSuz(G, F, sonSaat) {
  const alt = sonSaat - F.gun * GUN, ara = String(F.ara || '').trim().toLocaleLowerCase('tr-TR');
  return G.filter((s) => {
    if (s.t < alt || s.t > sonSaat) return false;
    if (F.kural !== 'hepsi' && s.kod !== F.kural) return false;
    if (F.durum !== 'hepsi' && grup(s) !== F.durum) return false;
    if (F.vadeli === 'var' && s.vadeli !== 1) return false;
    if (F.vadeli === 'yok' && s.vadeli !== 0) return false;
    if (F.likit && !(s.likit >= INCE_USD)) return false;
    if (ara && !(String(s.s).toLocaleLowerCase('tr-TR').includes(ara) || String(s.ad || '').toLocaleLowerCase('tr-TR').includes(ara) || String(s.id).toLowerCase() === ara)) return false;
    return true;
  });
}
/** sıralama değeri; boş değer her yönde sonda kalsın diye null döner. kalite(s) → sinyalin kalite kaydı (arayuz/kalite.js → kaliteSec):
 *  "kalite" sütunu benzer sinyallerin ortalama sonucuna göre sıralanır; verisi yetmeyen (derece 'az') sonda kalır. */
export function siraDegeri(s, k, satir, kalite) {
  const r = satir ? satir.get(s.id) : null;
  if (k === 'kalite') { const q = kalite ? kalite(s) : null; return q && q.derece !== 'az' && Number.isFinite(q.ortE) ? q.ortE : null; }
  const v = k === 's' ? s.s : k === 'sonuc' ? sonuc(s, r) : k === 'simdi' ? canliGetiri(s, r) : k === 'is' ? ['hedef', 'acik', 'sure', 'stop'].indexOf(grup(s)) : k === 'sure' ? (acikMi(s) ? s.saat : s.isSaat) : s[k];
  return typeof v === 'number' ? (Number.isFinite(v) ? v : null) : v ?? null;
}
export function gecmisSirala(G, [k, yon], satir, kalite) {
  return [...G].sort((a, b) => {
    const x = siraDegeri(a, k, satir, kalite), y = siraDegeri(b, k, satir, kalite);
    if (x === null || y === null) return x === y ? b.t - a.t : x === null ? 1 : -1;
    if (typeof x === 'string') return yon * x.localeCompare(y, 'tr-TR') || b.t - a.t;
    return yon * (x - y) || b.t - a.t;
  });
}

const medyan = (A) => { const s = A.filter(Number.isFinite).sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const ortalama = (A) => (A.length ? A.reduce((t, v) => t + v, 0) / A.length : null);
/** süzülmüş sinyallerin özeti. Oranlar yalnız SONUÇLANAN işlemler üzerinden hesaplanır; açık işlemler ayrı sayılır. */
export function ozetle(G, satir) {
  const say = { acik: 0, hedef: 0, stop: 0, sure: 0 }; for (const s of G) say[grup(s)]++;
  const son = G.filter((s) => !acikMi(s)), acik = G.filter(acikMi), acikG = acik.map((s) => canliGetiri(s, satir ? satir.get(s.id) : null)), sureli = son.filter((s) => grup(s) === 'sure');
  return {
    n: G.length, k1: G.filter((s) => s.kod === 'AR-K1').length, arm: G.filter((s) => s.kod === 'AR-M').length, ...say,
    sonuclanan: son.length, isabet: son.length ? say.hedef / son.length : null, stopOran: son.length ? say.stop / son.length : null,
    ortE: ortalama(son.map((s) => s.E)), medE: medyan(son.map((s) => s.E)), sureArti: sureli.filter((s) => s.E > 0).length,
    acikArti: acikG.filter((v) => v > 0).length, acikOrt: ortalama(acikG), medTepe: medyan(G.map((s) => s.tepe - 1)),
    medLikit: medyan(G.map((s) => s.likit)), ince: G.filter((s) => s.likit < INCE_USD).length,
  };
}

/** Menzil çubuğu: −%30 stop solda, +%100 hedef sağda, doğrusal. Taşan değer uca sıkışır. Dönüş 0 … 1. */
export const MENZIL = { alt: -0.36, ust: 1.06, stop: -0.3, hedef: 1 };
export function menzilKonum(v) { return Number.isFinite(v) ? Math.min(1, Math.max(0, (v - MENZIL.alt) / (MENZIL.ust - MENZIL.alt))) : null; }

/** "3 g 4 sa", "5 sa" */
export function sureMetni(saat) { if (!Number.isFinite(saat)) return '–'; const s = Math.max(0, Math.round(saat)), g = Math.floor(s / 24); return g ? (s % 24 ? `${g} g ${s % 24} sa` : `${g} g`) : `${s} sa`; }

/** dağılım grafiğinin dikey ölçeği: en az stop ile hedefi kapsar; stopun altında açılan (boşluklu) işlemler varsa aşağı uzar */
export function dagilimOlcek(degerler) {
  const D = degerler.filter(Number.isFinite), alt = Math.min(-0.4, ...D.map((v) => v - 0.05)), ust = Math.max(1.1, ...D.map((v) => v + 0.05));
  return { alt: Math.max(-1, alt), ust: Math.min(1.6, ust) };
}

/** panoya kopya (sekmeli, Excel'e yapışır): ondalık virgül, yüzde yerine oran. kalite(s) verilirse sona dört sütun eklenir:
 *  derece, benzer sonuçlanmış işlem sayısı, hedef oranı ve ortalama sonuç (kalite = { derece, n, isabet, ortE } ya da null). */
export function gecmisPano(G, satir, tarih, islem = ISLEM_BOS, kalite = null, dereceAd = {}) {
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(+v.toPrecision(6)).replace('.', ',') : ''), temiz = (m) => String(m ?? '').replace(/[\t\r\n]+/g, ' ');
  const B = ['Coin', 'Ad', 'Kimlik', 'Yön', 'Kural', 'Sinyal kapanışı', 'Giriş', 'Hedef fiyatı', 'Stop fiyatı', 'Durum', 'Kâğıt sonuç', 'Şimdi', 'Tepe', 'Dip', 'Olağan günlük hacim (USD)', 'Zirveye oran', '72 saatlik hacim katı', 'Vadeli'];
  if (kalite) B.push('Kalite', 'Benzer sonuçlanan işlem', 'Benzerlerin hedef oranı', 'Benzerlerin ortalama sonucu');
  const kal = (s) => { if (!kalite) return []; const q = kalite(s); return q ? [dereceAd[q.derece] || q.derece, String(q.n), n(q.isabet), n(q.ortE)] : ['', '', '', '']; };
  const S = G.map((s) => { const r = satir ? satir.get(s.id) : null, d = duzeyler(s, islem); return [temiz(s.s), temiz(s.ad), s.id, YON, KURAL_AD[s.kod] || s.kod, tarih(kapanisAni(s)), n(s.c), n(d.hedef), n(d.stop), DURUM_AD[s.is] || s.is, n(sonuc(s, r)), n(canliGetiri(s, r)), n(s.tepe - 1), n(s.dip - 1), n(s.likit), n(s.tepe90), n(s.vk72), s.vadeli === 1 ? 'var' : s.vadeli === 0 ? 'yok' : '', ...kal(s)].join('\t'); });
  return [B.join('\t'), ...S].join('\n');
}
