// ALPHA PANELİ · ÖZET — "Özet" bölümündeki kutuların saf mantığı (DOM yok; testler/alpha_panel.test.mjs). Çizim ozetGor.js'tedir.
// Girdi olarak tablo satırlarını (motor.mjs → satirYap) ve sinyal kayıtlarını (sinyal.js'in başındaki biçim) alır; yeni bir veri
// kaynağı yoktur: buradaki her sayı Manuel tarama tablosundaki ya da sinyal bölümlerindeki sayıların sıralanmış ya da sayılmış hâlidir.
import { acikMi, canliGetiri, grup, kapanisAni, ozetle } from './sinyal.js';

const GUN = 86400;
const sayi = (v) => typeof v === 'number' && Number.isFinite(v);

/** işlem gören kripto coinler: kapalı olmayan, hisse tokenı olmayan (sunucudaki özet şeridiyle aynı küme) */
export const islemGoren = (S) => S.filter((r) => !r.kapali && r.tur === 'kripto');

/** sıralı liste: `alan` değeri sayı olan satırlardan en büyük (yon = −1) ya da en küçük (yon = 1) n tanesi; eşitlikte hacmi büyük olan önde */
export function enCok(S, alan, yon = -1, n = 8, kosul = null) {
  return S.filter((r) => sayi(r[alan]) && (!kosul || kosul(r))).sort((a, b) => yon * (a[alan] - b[alan]) || (b.hacim24 || 0) - (a.hacim24 || 0)).slice(0, n);
}

/** 24 saatlik değişimin dağılımı (piyasa genişliği). Kutular soldan sağa: en çok düşenden en çok yükselene; mutlak değerin sınırları
 *  %2, %5, %10, %20. Tam sıfır değişim hiçbir kutuya girmez, ayrı sayılır: düşen kutuların toplamı = düşen coin sayısı. */
export const DAGILIM_SINIR = [0.02, 0.05, 0.1, 0.2];
export function degisimDagilimi(S, alan = 'd24') {
  const B = DAGILIM_SINIR, n = B.length + 1, eksi = new Array(n).fill(0), arti = new Array(n).fill(0); let sifir = 0, dolu = 0, buyuk = 0; const D = [];
  for (const r of S) {
    const v = r[alan]; if (!sayi(v)) continue; dolu++; D.push(v); if (Math.abs(v) >= 0.1) buyuk++;
    if (v === 0) { sifir++; continue; }
    let k = 0; while (k < B.length && Math.abs(v) >= B[k]) k++;
    (v < 0 ? eksi : arti)[k]++;
  }
  const kutu = (k, yon) => ({ yon, alt: k ? B[k - 1] : 0, ust: k < B.length ? B[k] : null, n: (yon < 0 ? eksi : arti)[k] });
  const kutular = [...Array.from({ length: n }, (_, i) => kutu(n - 1 - i, -1)), ...Array.from({ length: n }, (_, i) => kutu(i, 1))];
  return { kutular, sifir, dolu, dusen: eksi.reduce((a, b) => a + b, 0), yukselen: arti.reduce((a, b) => a + b, 0), enCok: Math.max(1, ...kutular.map((k) => k.n)), medyan: medyan(D), buyuk };
}
function medyan(D) { if (!D.length) return null; const A = [...D].sort((a, b) => a - b), k = A.length >> 1; return A.length % 2 ? A[k] : (A[k - 1] + A[k]) / 2; }

/** Aynı coinde aynı mumda iki kural birden sinyal verdiyse (giriş, hedef, stop ve sonuç birebir aynıdır) listede tek satır gösterilir.
 *  Sıra korunur; ilk görülen kalır ve `kodlar` alanında bütün kuralları taşır (K1 önde). Sayımlar bu işlevden geçmez. */
export function tekille(L, al = (x) => x) {
  const M = new Map(), C = [];
  for (const x of L) { const s = al(x), k = s.id + ':' + s.t, o = M.get(k); if (o) { if (!o.includes(s.kod)) o.push(s.kod); o.sort(); continue; } const kodlar = [s.kod]; M.set(k, kodlar); C.push({ x, kodlar }); }
  return C;
}

/** K1'e en yakın adaylar: evrende (dipte bekleyen) olup K1'i henüz sağlamayan ve açık AL işlemi olmayan coinler. K1'in evren üstüne iki
 *  koşulu vardır: kapanış ÷ 90 günlük zirve ≤ K.tepe ve 72 saatlik hacim katı ≥ K.hacim. Her koşulun "tutma oranı" 0 … 1 arasındadır
 *  (tutuyorsa 1); yakinlik ikisinin çarpımıdır. Dönüş: [{ r, fiyat, hacim, yakinlik, fiyatTamam, hacimTamam }] yakından uzağa. */
export const K1_ESIK = { tepe: 0.25, hacim: 1.5 };
export function adaylar(S, n = 8, K = K1_ESIK) {
  return islemGoren(S).filter((r) => r.evren && !r.k1 && r.sIs !== 'acik' && sayi(r.tepe90) && r.tepe90 > 0 && sayi(r.vk72))
    .map((r) => { const fiyat = Math.min(1, K.tepe / r.tepe90), hacim = Math.min(1, Math.max(0, r.vk72) / K.hacim); return { r, fiyat, hacim, yakinlik: fiyat * hacim, fiyatTamam: r.tepe90 <= K.tepe, hacimTamam: r.vk72 >= K.hacim }; })
    .sort((a, b) => b.yakinlik - a.yakinlik || (b.r.hacim24 || 0) - (a.r.hacim24 || 0)).slice(0, n);
}
/** öneri dosyasındaki K1 koşullarından eşikler (meta.kural.k1 = [['tepe90', '<=', 0.25], ['lv3g', '>=', ln 1,5]]); okunamazsa varsayılan */
export function k1Esik(k1) {
  const K = { ...K1_ESIK }; if (!Array.isArray(k1)) return K;
  for (const [iz, , esik] of k1) { if (iz === 'tepe90' && sayi(esik)) K.tepe = esik; if (iz === 'lv3g' && sayi(esik)) K.hacim = +Math.exp(esik).toPrecision(6); }
  return K;
}

/** açık AL işlemleri, şu anki getiriye göre (yon = −1: en çok kazandıran üstte). satir = Map(coin kimliği → tablo satırı) */
export function acikIslemler(G, satir, yon = -1) {
  return G.filter(acikMi).map((s) => ({ s, getiri: canliGetiri(s, satir ? satir.get(s.id) : null) })).sort((a, b) => yon * (a.getiri - b.getiri) || b.s.t - a.s.t);
}

/** Sinyallerin haftalık dökümü (karne grafiği). t1 = son kapanışın anı; hafta k, [t1 − (k+1)·7 gün, t1 − k·7 gün) aralığıdır.
 *  Dönüş eskiden yeniye: [{ bas, bit, gun: aralığın dönem içindeki gün sayısı, n, hedef, stop, sure, acik }]. Sütunların toplamı dönemin
 *  toplamına eşittir: en eski sütun dönemin başına denk geldiği için 7 günden kısa olabilir (gun < 7). */
export function haftalik(G, sonSaat, donemGun = 45) {
  const t1 = sonSaat + 3600, adet = Math.ceil(donemGun / 7), H = Array.from({ length: adet }, (_, k) => ({ bas: Math.max(t1 - donemGun * GUN, t1 - (k + 1) * 7 * GUN), bit: t1 - k * 7 * GUN, gun: Math.min(7, donemGun - 7 * k), n: 0, hedef: 0, stop: 0, sure: 0, acik: 0 }));
  for (const s of G) { const yas = t1 - kapanisAni(s); if (yas < 0 || yas > donemGun * GUN) continue; const k = Math.min(adet - 1, Math.floor(yas / (7 * GUN))); H[k].n++; H[k][grup(s)]++; }
  return H.reverse();
}

/** kural başına karne (tablo): [{ kod, ad, ...ozetle }] ve en sonda toplam (kod = null) */
export function kuralKarne(G, satir) {
  return [['AR-K1', 'K1 · Uyanan Alpha'], ['AR-M', 'AR-M · puan modeli'], [null, 'Toplam']].map(([kod, ad]) => ({ kod, ad, ...ozetle(kod ? G.filter((s) => s.kod === kod) : G, satir) }));
}

/** Pompa başlangıçlarının günlük dökümü. pompalar = [[coin kimliği, zaman (sn)], …] (sunucudan, yeniden eskiye). gunBasi(t) bir anın
 *  ait olduğu günün başını (sn) verir: arayüz yerel takvim gününü, testler UTC gününü kullanır. Dönüş eskiden yeniye, bugün dahil
 *  `gun` sütun: [{ t: günün başı, n, idler: o gün başlayanlar (yeniden eskiye) }]. */
export const utcGunBasi = (t) => Math.floor(t / GUN) * GUN;
export function pompaGunleri(pompalar, simdi, gun = 14, gunBasi = utcGunBasi) {
  const G = []; let t = gunBasi(simdi);
  for (let k = 0; k < gun; k++) { G.push({ t, n: 0, idler: [] }); t = gunBasi(t - 3600); }      // bir önceki günün başı (yaz saati geçişinde gün 23 ya da 25 saat sürebilir)
  const yer = new Map(G.map((g, i) => [g.t, i]));
  for (const [id, pt] of pompalar || []) { const i = yer.get(gunBasi(pt)); if (i === undefined) continue; G[i].n++; G[i].idler.push(id); }
  return G.reverse();
}

/** Canlı akış: sunucu olayları + bu tarayıcıdaki tarama olayları + AL sinyalleri (sinyal mumunun kapanış anıyla), yeniden eskiye.
 *  Sunucunun "K1 koşulu sağlandı" ve "AR-M eşiği geçti" olayları akışa alınmaz: soğuma süresindeki coinde yeni bir sinyal anlamına
 *  gelmezler ve AL sinyaliyle karışırlar; gerçek sinyaller zaten 'al' türüyle girer. */
export function akisBirlestir(olaylar, yerel, sinyaller, n = 120) {
  const O = [...(olaylar || []).filter((o) => o.tur !== 'k1' && o.tur !== 'arm'), ...(yerel || []),
    ...(sinyaller || []).map((s) => ({ tur: 'al', id: s.id, s: s.s, an: kapanisAni(s), fiyat: s.c, kod: s.kod, anahtar: s.id + '|' + s.kod + '|' + s.t }))];
  return O.sort((a, b) => b.an - a.an || (a.tur === 'al' ? -1 : 0) - (b.tur === 'al' ? -1 : 0) || (b.no || 0) - (a.no || 0)).slice(0, n);
}

/** Son kapanan kâğıt işlemler: sonuçlanan sinyaller, bitiş anına göre yeniden eskiye. bitis = sinyal mumunun kapanışı + sonuca kadar
 *  geçen saat. Aynı coinde aynı mumda iki kuralın verdiği sinyal tek satırdır (tekille). Dönüş: [{ s, bitis, kodlar }]. */
export function sonKapananlar(G, n = 8) {
  const L = G.filter((s) => !acikMi(s) && Number.isFinite(s.isSaat)).map((s) => ({ s, bitis: kapanisAni(s) + s.isSaat * 3600 })).sort((a, b) => b.bitis - a.bitis || b.s.t - a.s.t);
  return tekille(L, (x) => x.s).slice(0, n).map((t) => ({ ...t.x, kodlar: t.kodlar }));
}

/** Grafik ekseninin üst sınırı ve çizgi adımı: en çok 4 aralık; adımlar 1, 2, 5, 10, 20, 25, 50, 100 … (64 → adım 20, üst 80). */
export function eksen(v) {
  const m = Math.max(1, Number.isFinite(v) ? v : 1);
  for (let us = 1; ; us *= 10) for (const k of [1, 2, 2.5, 5]) { const adim = k * us; if (adim === Math.round(adim) && m / adim <= 4) return { adim, ust: Math.ceil(m / adim) * adim }; }
}
