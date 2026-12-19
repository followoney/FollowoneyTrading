// ALPHA PANELİ · KALİTE — bir AL sinyalinin "kalite oranı"nın saf mantığı (DOM yok; sunucu ve arayüz aynı dosyayı kullanır;
// testler/alpha_panel.test.mjs).
// Kalite uydurma bir puan DEĞİLDİR. Sinyale BENZEYEN geçmiş sinyallerin kâğıt işlemlerinin GERÇEKLEŞEN sonucudur:
//   benzer = aynı kural ve aynı olağan hacim grubu (araştırmada sonucu ayıran tek iz olağan hacimdi; başka ize bölmek veriye uydurma olur)
//   pencere = sunucudaki KARNE_GUN gün (meta.kalite.gun); yalnız SONUÇLANAN işlemler sayılır, açık işlemler paydada yoktur
//   en dar grupta EN_AZ işlemden azı varsa grup genişletilir, ama hacimli / hacimsiz çizgisi aşılmaz: hacimli sinyalde önce kuralın hacimli
//   sinyallerine, sonra bütün kuralların hacimli sinyallerine bakılır (hacimsizde de kendi yanına); hiçbiri yetmezse derece "veri az"dır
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

/** Hacmin iki yanı: araştırmada kâğıt kazancının geldiği hacimsiz coinler ('-': olağan hacim < BANTLAR[0]) ile alınıp satılabilen hacimli
 *  coinler ('+'). Bir sinyalin grubu genişletilirken bu çizgi AŞILMAZ: hacimli bir sinyale hacimsiz coinlerin sonucuyla derece verilmez. */
export const YAN_AD = { '-': BANT_AD[0], '+': '10 bin $ üstü' };
const yanNo = (b) => (b === null ? null : b === 0 ? '-' : '+');

/** Kalite tablosu. G = pencere içindeki bütün sinyaller [{ kod, likit, is, E }] (ekranda gösterilenlerle aynı süzgeçten geçmiş).
 *  Dönüş: { enAz, bantlar, gruplar }; anahtarlar: 'AR-K1|1' kural × hacim bandı · 'AR-K1|+' kuralın hacimli sinyalleri · 'AR-K1' kuralın
 *  tamamı · '*|+' ve '*|-' bütün kuralların hacimli / hacimsiz sinyalleri · '*' hepsi. Her grup = { anahtar, kod, bant, yan, ...grupOzet } */
export function kaliteTablo(G, enAz = EN_AZ) {
  const K = new Map(), ekle = (a, s) => { const L = K.get(a); if (L) L.push(s); else K.set(a, [s]); };
  for (const s of G) {
    const b = bantNo(s.likit), y = yanNo(b); ekle('*', s); ekle(s.kod, s);
    if (b !== null) { ekle(s.kod + '|' + b, s); ekle('*|' + y, s); if (y === '+') ekle(s.kod + '|+', s); }
  }
  const gruplar = {};
  for (const [a, L] of K) {
    const [k, ek] = a.split('|'), yan = ek === '+' || ek === '-' ? ek : ek === undefined ? null : yanNo(+ek);
    gruplar[a] = { anahtar: a, kod: k === '*' ? null : k, bant: ek === undefined || ek === '+' || ek === '-' ? null : +ek, yan, ...grupOzet(L, enAz) };
  }
  return { enAz, bantlar: BANTLAR, gruplar };
}

/** Bir sinyalin kalitesi: en dar YETERLİ grubun karnesi. T = kaliteTablo çıktısı (sunucudan: meta.kalite). Bakılan gruplar sırayla:
 *    hacimli sinyal  → kural × hacim bandı · kuralın hacimli sinyalleri · bütün kuralların hacimli sinyalleri
 *    hacimsiz sinyal → kural × "10 bin $ altı" · bütün kuralların hacimsiz sinyalleri
 *    hacmi bilinmeyen → kuralın tamamı · bütün sinyaller
 *  Dönüş: grup kaydı + { duzey: 2 kural ve hacim bandı · 1 kuralın o yandaki sinyalleri · 0 bütün kurallar, dar: en dar grubun kaydı (yetmediyse
 *  neden genişletildiği gösterilsin diye) }; tablo yoksa null. Hiçbir grup yetmiyorsa bakılan en geniş grup döner, derece 'az'. */
export function kaliteSec(T, kod, likit) {
  if (!T || !T.gruplar) return null;
  const b = bantNo(likit), enAz = T.enAz || EN_AZ;
  const A = b === null ? [[kod, 1], ['*', 0]] : b === 0 ? [[kod + '|0', 2], ['*|-', 0]] : [[kod + '|' + b, 2], [kod + '|+', 1], ['*|+', 0]];
  const dar = (b !== null && T.gruplar[A[0][0]]) || null;
  for (const [a, duzey] of A) { const g = T.gruplar[a]; if (g && g.n >= enAz) return { ...g, duzey, dar }; }
  const son = A[A.length - 1][0], [k, ek] = son.split('|');
  const g = T.gruplar[son] || { anahtar: son, kod: k === '*' ? null : k, bant: null, yan: ek || null, ...grupOzet([], enAz) };
  return { ...g, derece: 'az', duzey: 0, dar };
}

/** grubun adı: "K1 · hacim 10–100 bin $", "K1 · hacmi 10 bin $ üstü", "K1 sinyallerinin tamamı", "bütün kurallar · hacmi 10 bin $ üstü", "bütün sinyaller" */
export function grupAdi(g) {
  if (!g) return 'bütün sinyaller';
  const bantli = g.bant !== null && g.bant !== undefined, yan = !bantli && (g.yan === '+' || g.yan === '-') ? g.yan : null;
  if (!g.kod) return yan ? `bütün kurallar · hacmi ${YAN_AD[yan]}` : 'bütün sinyaller';
  const k = KURAL_AD[g.kod] || g.kod;
  return bantli ? `${k} · hacim ${BANT_AD[g.bant] || '?'}` : yan ? `${k} · hacmi ${YAN_AD[yan]}` : `${k} sinyallerinin tamamı`;
}

/** Özet'teki kalite tablosunun satırları: her kural için dolu hacim bantları, (birden çok hacimli bant varsa) hacimli toplamı, (kuralda iki
 *  yan da varsa) kuralın tamamı; en sonda bütün kurallar (iki yan da varsa önce yan yan, sonra hepsi). Aynı sayıları yineleyen satır konmaz.
 *  Dönüş: [{ ...grup, tur: 'bant' | 'yan' | 'kural' | 'hepsi' }] */
export function kaliteSatirlari(T, kodlar = ['AR-K1', 'AR-M']) {
  if (!T || !T.gruplar) return [];
  const S = [], G = T.gruplar;
  for (const kod of kodlar) {
    if (!G[kod]) continue;
    const bas = S.length; let hacimli = 0;
    for (let b = 0; b <= BANTLAR.length; b++) { const g = G[kod + '|' + b]; if (g) { S.push({ ...g, tur: 'bant' }); if (b > 0) hacimli++; } }
    const ikiYan = !!G[kod + '|0'] && !!G[kod + '|+'];
    if (hacimli > 1) S.push({ ...G[kod + '|+'], tur: 'yan' });
    const son = S.length > bas ? S[S.length - 1] : null;
    if (ikiYan || !son || son.n + son.acik !== G[kod].n + G[kod].acik) S.push({ ...G[kod], tur: 'kural' });
  }
  if (G['*|-'] && G['*|+']) S.push({ ...G['*|-'], tur: 'yan' }, { ...G['*|+'], tur: 'yan' });
  if (G['*']) S.push({ ...G['*'], tur: 'hepsi' });
  return S;
}
