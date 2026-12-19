// ALPHA PANELİ · KALİTE — bir AL sinyalinin "kalite oranı"nın saf mantığı (DOM yok; sunucu ve arayüz aynı dosyayı kullanır;
// testler/alpha_panel.test.mjs).
// Kalite uydurma bir puan DEĞİLDİR. Sinyale BENZEYEN geçmiş sinyallerin kâğıt işlemlerinin GERÇEKLEŞEN sonucudur:
//   benzer = aynı kural ve aynı olağan hacim grubu (araştırmada sonucu ayıran tek iz olağan hacimdi; başka ize bölmek veriye uydurma olur)
//   pencere = sunucudaki KARNE_GUN gün (meta.kalite.gun); yalnız SONUÇLANAN işlemler sayılır, açık işlemler paydada yoktur
//   en dar grupta EN_AZ işlemden azı varsa kuralın tamamına, o da azsa bütün sinyallere bakılır; hiçbiri yetmezse derece "veri az"dır
//   derece: ortalama sonuç ≤ 0 → zayıf · ortalama artıda ama güven aralığının alt ucu ≤ 0 → orta · alt uç > 0 → iyi
// Ölçü muhafazakârdır: bir sinyal türü "iyi" sayılmak için bunu kanıtlamak zorundadır. İşlemler bağımsız sayılır; gerçekte aynı günlerin
// sinyalleri birlikte kazanır ya da kaybeder, bu yüzden aralık %95 (GUVEN_Z = 1,96) tutulur ve "iyi" az çıkar.
import { KURAL_AD } from './sinyal.js';

export const EN_AZ = 20, GUVEN_Z = 1.96;
/** olağan günlük hacim (USD) bantlarının alt sınırları: 0 … 10 bin · 10 … 100 bin · 100 bin … 1 Mn · 1 Mn üstü */
export const BANTLAR = [1e4, 1e5, 1e6];
export const BANT_AD = ['10 bin $ altı', '10–100 bin $', '100 bin–1 Mn $', '1 Mn $ üstü'];
export const DERECE_AD = { iyi: 'İyi', orta: 'Orta', zayif: 'Zayıf', az: 'Veri az' };
/** dolu basamak sayısı (üç basamaklı çubuk) ve sıralama değeri */
export const DERECE_PUAN = { iyi: 3, orta: 2, zayif: 1, az: 0 };
export const DERECE_ACIK = {
  iyi: 'benzer sinyaller ortalamada kazandırdı ve bu fark şansla açıklanamayacak kadar büyük',
  orta: 'benzer sinyaller ortalamada artıda bitti, ama fark şansla da açıklanabilir',
  zayif: 'benzer sinyaller ortalamada kazandırmadı',
  az: 'karar vermeye yetecek kadar sonuçlanmış benzer işlem yok',
};

export function bantNo(likit) { if (!Number.isFinite(likit)) return null; let b = 0; while (b < BANTLAR.length && likit >= BANTLAR[b]) b++; return b; }
export const derece = (o, enAz = EN_AZ) => (!(o.n >= enAz) ? 'az' : !(o.ortE > 0) ? 'zayif' : o.alt > 0 ? 'iyi' : 'orta');

/** Bir grubun karnesi. A = [{ is, E }]; is 'acik' olanlar ayrı sayılır, öbürleri sonuçlanmıştır ('bitti' = veri bitti, süre dolmuş sayılır).
 *  Dönüş: { n: sonuçlanan, acik, hedef, stop, sure, arti: kârla biten, isabet: hedef / n, ortE, alt, ust: ortalamanın güven aralığı, derece } */
export function grupOzet(A, enAz = EN_AZ) {
  const o = { n: 0, acik: 0, hedef: 0, stop: 0, sure: 0, arti: 0, isabet: null, ortE: null, alt: null, ust: null };
  let t = 0, t2 = 0;
  for (const s of A) {
    if (s.is === 'acik') { o.acik++; continue; }
    if (!Number.isFinite(s.E)) continue;
    o.n++; o[s.is === 'hedef' || s.is === 'stop' ? s.is : 'sure']++; if (s.E > 0) o.arti++; t += s.E; t2 += s.E * s.E;
  }
  if (o.n) { o.isabet = o.hedef / o.n; o.ortE = t / o.n; }
  if (o.n > 1) { const sapma = Math.sqrt(Math.max(0, (t2 - (t * t) / o.n) / (o.n - 1)) / o.n); o.alt = o.ortE - GUVEN_Z * sapma; o.ust = o.ortE + GUVEN_Z * sapma; }
  o.derece = derece(o, enAz);
  return o;
}

/** Kalite tablosu. G = pencere içindeki bütün sinyaller [{ kod, likit, is, E }] (ekranda gösterilenlerle aynı süzgeçten geçmiş).
 *  Dönüş: { enAz, bantlar, gruplar: { 'AR-K1|1': …, 'AR-K1': …, '*': … } }; her grup = { anahtar, kod, bant, ...grupOzet } */
export function kaliteTablo(G, enAz = EN_AZ) {
  const K = new Map(), ekle = (a, s) => { const L = K.get(a); if (L) L.push(s); else K.set(a, [s]); };
  for (const s of G) { const b = bantNo(s.likit); ekle('*', s); ekle(s.kod, s); if (b !== null) ekle(s.kod + '|' + b, s); }
  const gruplar = {};
  for (const [a, L] of K) { const [kod, bant] = a === '*' ? [null, undefined] : a.split('|'); gruplar[a] = { anahtar: a, kod, bant: bant === undefined ? null : +bant, ...grupOzet(L, enAz) }; }
  return { enAz, bantlar: BANTLAR, gruplar };
}

/** Bir sinyalin kalitesi: en dar YETERLİ grubun karnesi. T = kaliteTablo çıktısı (sunucudan: meta.kalite).
 *  Dönüş: grup kaydı + { duzey: 2 kural ve hacim grubu · 1 kuralın tamamı · 0 bütün sinyaller, dar: en dar grubun kaydı (yetmediyse neden
 *  genişletildiği gösterilsin diye) }; tablo yoksa null. Hiçbir grup yetmiyorsa en geniş grup döner, derece 'az'. */
export function kaliteSec(T, kod, likit) {
  if (!T || !T.gruplar) return null;
  const b = bantNo(likit), A = [b === null ? null : kod + '|' + b, kod, '*'], dar = (A[0] && T.gruplar[A[0]]) || null, enAz = T.enAz || EN_AZ;
  for (let d = 0; d < 3; d++) { const g = A[d] && T.gruplar[A[d]]; if (g && g.n >= enAz) return { ...g, duzey: 2 - d, dar }; }
  const g = T.gruplar['*'] || { anahtar: '*', kod: null, bant: null, ...grupOzet([], enAz) };
  return { ...g, derece: 'az', duzey: 0, dar };
}

/** grubun adı: "K1 · hacim 10–100 bin $", "K1 sinyallerinin tamamı", "bütün sinyaller" */
export function grupAdi(g) {
  if (!g || !g.kod) return 'bütün sinyaller';
  const k = KURAL_AD[g.kod] || g.kod;
  return g.bant === null || g.bant === undefined ? `${k} sinyallerinin tamamı` : `${k} · hacim ${BANT_AD[g.bant] || '?'}`;
}

/** Özet'teki kalite tablosunun satırları: her kural için dolu hacim bantları, kuralın toplamı ve en sonda bütün sinyaller.
 *  Dönüş: [{ ...grup, tur: 'bant' | 'kural' | 'hepsi' }] */
export function kaliteSatirlari(T, kodlar = ['AR-K1', 'AR-M']) {
  if (!T || !T.gruplar) return [];
  const S = [];
  for (const kod of kodlar) {
    const k = T.gruplar[kod]; if (!k) continue;
    for (let b = 0; b <= BANTLAR.length; b++) { const g = T.gruplar[kod + '|' + b]; if (g) S.push({ ...g, tur: 'bant' }); }
    S.push({ ...k, tur: 'kural' });
  }
  if (T.gruplar['*']) S.push({ ...T.gruplar['*'], tur: 'hepsi' });
  return S;
}
