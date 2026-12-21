// ALPHA PANELİ · MANUEL TARAMA — süzgeç ve sıralama mantığı (saf; tarayıcıda ve Node testlerinde aynı dosya).
// Bir tarama = { hazir: hazır taramanın kimliği ya da null, hizli: hızlı süzgeçler, kosul: [{ k, op, v }], sirala: [sütun, yön] }.
// Koşullar VE ile birleşir. Koşul değerleri iç birimdedir (yüzdeler oran olarak: %5 → 0,05); kullanıcı girdisi girdiCoz ile çevrilir.
import { KOLON, KOLONLAR, sayisal, yuzdeYaz, usdYaz, katYaz, sayiYaz, zYaz, oranYaz, gunYaz, saatYaz, fonYaz } from './kolonlar.js';

export const ISLECLER = [['>=', '≥'], ['<=', '≤']];
export const HIZLI_BOS = { ara: '', zincir: [], tur: 'kripto', vadeli: 'hepsi', sinyal: 'hepsi', kapali: false };

/** Koşul kurulabilen sütunlar (sayısal olanlar) */
export const KOSUL_ALANLARI = KOLONLAR.filter((c) => !['kiv', 'sinyal', 'metin', 'evet', 'borsa'].includes(c.tip));

/** bir sütunun koşulda karşılaştırılan değeri: "dibe uzaklık" oran − 1 olarak (ekrandaki yüzdeyle aynı) */
export function kosulDegeri(c, r) { const v = sayisal(c, r); return v === null ? null : c.tip === 'dip' ? v - 1 : v; }
export function kosulTutar(r, ks) {
  const c = KOLON[ks.k]; if (!c) return true; const x = kosulDegeri(c, r); if (x === null) return false;
  return ks.op === '<=' ? x <= ks.v : x >= ks.v;
}
const YUZDELI = new Set(['yuzde', 'dip', 'oran', 'cubuk', 'fon']);
/** kullanıcı girdisi → iç birim. "5" (yüzde alanında) → 0,05 · "10k" → 10000 · "2,5m" → 2500000 · "1,2mr" → 1,2 milyar. Geçersizse null */
export function girdiCoz(c, metin) {
  let s = String(metin ?? '').trim().toLowerCase().replace(/[\s$×%]/g, '').replace(/−/g, '-'); if (!s) return null;
  let carp = 1; const m = /(milyar|mr|milyon|mn|m|bin|b|k)$/.exec(s);
  if (m) { carp = { milyar: 1e9, mr: 1e9, milyon: 1e6, mn: 1e6, m: 1e6, bin: 1e3, b: 1e3, k: 1e3 }[m[1]]; s = s.slice(0, -m[1].length); }
  // Türkçe yazım: nokta binlik, virgül ondalık. "10.000" ve "1.250.000" binliktir; "1.5" ve "0.25" gibi girdiler ondalık sayılır.
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^-?\d*\.?\d+$/.test(s)) return null; const v = +s * carp; if (!Number.isFinite(v)) return null;
  return YUZDELI.has(c.tip) ? v / 100 : v;
}
/** koşul değerinin ekranda yazımı */
export function degerYaz(c, v) {
  switch (c.tip) {
    case 'yuzde': case 'dip': return yuzdeYaz(v);
    case 'oran': case 'cubuk': return oranYaz(v);
    case 'fon': return fonYaz(v);
    case 'usd': case 'fiyat': return usdYaz(v);
    case 'kat': return katYaz(v);
    case 'z': return zYaz(v);
    case 'gun': return gunYaz(v);
    case 'saat': return saatYaz(v);
    default: return sayiYaz(v);
  }
}
/** giriş kutusunun yanındaki birim ipucu */
export function birim(c) { return YUZDELI.has(c.tip) ? '%' : c.tip === 'usd' || c.tip === 'fiyat' ? '$' : c.tip === 'kat' ? '×' : c.tip === 'gun' ? 'gün' : c.tip === 'saat' ? 'saat' : ''; }
/** değer kutusundaki örnek ("örn. 10k"): birime göre akla yatkın bir sayı */
export function ornekDeger(c) { return { '%': '5', '$': '10 bin', '×': '3', 'gün': '30', 'saat': '24' }[birim(c)] || '1'; }
/** Sütun tanımının koşul satırında gösterilen kısa hali: ilk cümle; araştırma kodundaki iz adlarını anan ayraçlar ("tarayıcının lv1g izi") atılır */
export function tanimKisa(c) { const m = String(c.tanim || ''), i = m.indexOf('. '); return (i < 0 ? m : m.slice(0, i + 1)).replace(/\s*\((?:tarayıcının|Uyanan Alpha PRO)[^)]*\)/g, ''); }
/** Bir sütunun işlem gören coinlerdeki dağılımı (koşul değerleriyle, iç birimde): eşik seçerken "değerler nerede toplanıyor" sorusunun yanıtı.
 *  { n, alt, orta, ust } = dolu coin sayısı, alt çeyrek, ortanca, üst çeyrek; hiç dolu değilse n = 0 ve ötekiler null */
export function dagilim(c, satirlar) {
  const D = satirlar.filter((r) => !r.kapali).map((r) => kosulDegeri(c, r)).filter((v) => v !== null).sort((a, b) => a - b), q = (o) => (D.length ? D[Math.min(D.length - 1, Math.floor(D.length * o))] : null);
  return { n: D.length, alt: q(0.25), orta: q(0.5), ust: q(0.75) };
}
/** Koşulda ve koşul seçiminde sütunun adı: tablo başlığındaki adın aynısı (seçilen ile eklenen aynı adı taşır). Fiyat değişimi
 *  sütunlarının başlığı yalnız bir süredir ("24 sa"); tablonun dışında anlaşılsın diye başına "Değişim" gelir. */
export const kosulAdi = (c) => (c.grup === 'Fiyat' && c.tip === 'yuzde' && c.k !== 'fark' ? 'Değişim ' + c.ad.charAt(0).toLocaleLowerCase('tr-TR') + c.ad.slice(1) : c.ad);
export const kosulMetni = (ks) => { const c = KOLON[ks.k]; return c ? `${kosulAdi(c)} ${ks.op === '<=' ? '≤' : '≥'} ${degerYaz(c, ks.v)}` : '?'; };

/** Hazır taramalar. f: koşullarla yazılamayan (VEYA içeren) ek süzgeç. */
export const HAZIR = [
  { id: 'tumu', ad: 'Tümü', acik: 'Taranan evrendeki işlem gören bütün coinler, 24 saatlik hacme göre.', kosul: [], sirala: ['hacim24', -1] },
  { id: 'al', ad: 'AL işlemi açık', acik: 'AL sinyali vermiş ve kâğıt işlemi süren coinler: henüz hedefe, stopa ya da 14 günlük süreye ulaşmadı. Sonradan işleme kapatılan coinler de listelenir (Özet bölümündeki coin sayısıyla aynı).', kosul: [], hizli: { sinyal: 'al', kapali: true }, sirala: ['d24', -1] },
  { id: 'evren', ad: 'Adaylar', acik: 'AL adayları (dipte bekleyen): en az 14 günlük, kapanış 30 günlük dibin en çok 1,25 katı, 72 saatlik getiri en çok +%15. Sinyal değildir; K1 koşulları tutunca AL verir.', kosul: [], hizli: { sinyal: 'evren' }, sirala: ['vk72', -1] },
  { id: 'hareket', ad: 'Şu an hareketli', acik: 'Son dakikalarda öne çıkanlar: 5 dakikalık hacim ivmesi ≥ ×3 ya da bu saatin hacim hızı ≥ ×3 ya da 5 dakikada en az %2 fiyat hareketi.', kosul: [], f: (r) => r.ivme5 >= 3 || r.hiz >= 3 || Math.abs(r.dk5 || 0) >= 0.02, sirala: ['ivme5', -1] },
  { id: 'uyanan', ad: 'Hacmi uyanan', acik: 'Son 24 saatin emir defteri hacmi olağanın en az 3 katı ve olağan günlük hacim en az 1.000 dolar.', kosul: [{ k: 'vk24', op: '>=', v: 3 }, { k: 'medHacim', op: '>=', v: 1000 }], sirala: ['vk24', -1] },
  { id: 'sikisma', ad: 'Dipte sıkışan', acik: 'Dar bantta ve dibe yakın: 7 günlük aralık 30 günlük aralığın en çok %30\'u, fiyat 30 günlük dibin en çok %15 üstünde, 72 saatlik hacim olağanın en çok 1,2 katı.', kosul: [{ k: 'sik', op: '<=', v: 0.3 }, { k: 'dipOran', op: '<=', v: 0.15 }, { k: 'vk72', op: '<=', v: 1.2 }], sirala: ['sik', 1] },
  { id: 'yukselen', ad: 'Hacimli yükselenler', acik: '24 saatte yükselenler, en çok yükselenden başlayarak; yalnız 24 saatlik hacmi en az 10 bin dolar olanlar.', kosul: [{ k: 'd24', op: '>=', v: 0.0001 }, { k: 'hacim24', op: '>=', v: 10000 }], sirala: ['d24', -1] },
  { id: 'dusen', ad: 'Hacimli düşenler', acik: '24 saatte düşenler, en çok düşenden başlayarak; yalnız 24 saatlik hacmi en az 10 bin dolar olanlar.', kosul: [{ k: 'd24', op: '<=', v: -0.0001 }, { k: 'hacim24', op: '>=', v: 10000 }], sirala: ['d24', 1] },
  { id: 'yeni', ad: 'Yeni listelenen', acik: 'Alpha\'ya son 90 günde listelenenler, en yeniden eskiye.', kosul: [{ k: 'yas', op: '<=', v: 90 }], sirala: ['yas', 1] },
  { id: 'k1', ad: 'K1 koşulu tutan', acik: 'Depodaki K1 kuralı (Uyanan Alpha) son kapanan saatte tutuyor: coin "dipte bekleyen" evreninde, kapanış 90 günlük zirvenin en çok %25\'i, 72 saatlik hacim olağanın en az 1,5 katı. Koşul ilk tuttuğunda AL sinyali oluşur; aynı coin 7 gün içinde yeniden sinyal vermez.', kosul: [], hizli: { sinyal: 'k1' }, sirala: ['vk72', -1] },
  { id: 'arm', ad: 'AR-M eşiği üstü', acik: 'AR-M kuralının puanı eşiğin (öğrenme döneminin üst %1\'i) üstünde. Kural deneme aşamasındadır; bağlam izleri yaklaşıktır.', kosul: [], hizli: { sinyal: 'arm' }, sirala: ['arm', -1] },
  { id: 'izleme', ad: 'İzleme listem', acik: 'Yıldızladığın coinler.', kosul: [], izleme: true, sirala: ['hacim24', -1] },
];
export const HAZIR_MAP = Object.fromEntries(HAZIR.map((h) => [h.id, h]));
export function hazirTarama(id) { const h = HAZIR_MAP[id] || HAZIR[0]; return { hazir: h.id, hizli: { ...HIZLI_BOS, ...(h.hizli || {}) }, kosul: h.kosul.map((k) => ({ ...k })), sirala: [...h.sirala] }; }

function hizliTutar(r, H) {
  if (!H.kapali && r.kapali) return false;
  if (H.tur !== 'hepsi' && r.tur !== H.tur) return false;
  if (H.zincir.length && !H.zincir.includes(r.zincir)) return false;
  if (H.vadeli === 'var' && r.vadeli !== 1) return false;
  if (H.vadeli === 'yok' && r.vadeli !== 0) return false;
  if (H.sinyal === 'al' && r.sIs !== 'acik') return false;
  if (H.sinyal === 'k1' && !r.k1) return false;
  if (H.sinyal === 'arm' && !r.armGecti) return false;
  if (H.sinyal === 'evren' && !r.evren) return false;
  if (H.sinyal === 'son7' && !(r.k1 || r.armGecti || r.k1T || r.armT)) return false;
  if (H.ara) { const a = H.ara.toLocaleLowerCase('tr-TR'); if (!(String(r.s).toLocaleLowerCase('tr-TR').includes(a) || String(r.ad).toLocaleLowerCase('tr-TR').includes(a) || String(r.adres).toLowerCase() === a || String(r.id).toLowerCase() === a)) return false; }
  return true;
}
/** taramayı uygular: süzülmüş ve sıralanmış satırlar. izleme = yıldızlı coin kimlikleri (Set) */
export function uygula(satirlar, T, izleme = new Set()) {
  const h = T.hazir ? HAZIR_MAP[T.hazir] : null, H = { ...HIZLI_BOS, ...(T.hizli || {}) };
  const S = satirlar.filter((r) => hizliTutar(r, H) && (!h || !h.f || h.f(r)) && (!h || !h.izleme || izleme.has(r.id)) && T.kosul.every((k) => kosulTutar(r, k)));
  return sirala(S, T.sirala);
}
export function sirala(S, [k, yon] = ['hacim24', -1]) {
  if (k === 's') return S.sort((a, b) => yon * String(a.s).localeCompare(String(b.s), 'tr-TR'));
  const c = KOLON[k]; if (!c) return S;
  const D = new Map(S.map((r) => [r, kosulDegeri(c, r)]));
  return S.sort((a, b) => { const x = D.get(a), y = D.get(b); if (x === null && y === null) return (b.hacim24 || 0) - (a.hacim24 || 0); if (x === null) return 1; if (y === null) return -1; return x === y ? (b.hacim24 || 0) - (a.hacim24 || 0) : yon * (x - y); });
}
/** tarama hazır tanımından saptı mı (kullanıcı koşul ekledi / sıralamayı değiştirdi) */
export function degismis(T) { if (!T.hazir) return true; const h = hazirTarama(T.hazir); return JSON.stringify([h.hizli, h.kosul]) !== JSON.stringify([{ ...HIZLI_BOS, ...T.hizli }, T.kosul]); }
/** Etkin taramanın adı, hazır tarama düğmesinde ve sonuç çubuğunda aynı yazılır: hazır taramanın adı; üstüne filtre ya da koşul
 *  eklendiyse "Tümü + 2 koşul", "Hacmi uyanan + filtre", "Tümü + filtre ve 1 koşul"; hazır taramanın kendi koşulu değiştiyse "… + koşul değişikliği". */
export function taramaAdi(T) {
  const h = T.hazir ? HAZIR_MAP[T.hazir] : null; if (!h) return 'Kendi taraman';
  const t = hazirTarama(h.id), ayni = (a, b) => a.k === b.k && a.op === b.op && a.v === b.v;
  const ek = T.kosul.filter((k) => !t.kosul.some((x) => ayni(x, k))).length, cikan = t.kosul.filter((k) => !T.kosul.some((x) => ayni(x, k))).length;
  const P = []; if (JSON.stringify(t.hizli) !== JSON.stringify({ ...HIZLI_BOS, ...T.hizli })) P.push('filtre');
  if (ek && !cikan) P.push(`${ek} koşul`); else if (ek || cikan) P.push('koşul değişikliği');
  return P.length ? `${h.ad} + ${P.join(' ve ')}` : h.ad;
}
/** panoya kopyalanacak tablo: sekmeyle ayrılmış, Türkçe ondalık virgülle (Excel'e yapıştırılabilir) */
export function panoMetni(satirlar, kolonlar) {
  const sy = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(+v.toPrecision(10)).replace('.', ',') : v === null || v === undefined ? '' : String(v).replace(/[\t\n\r]/g, ' '));
  const K = kolonlar.filter((c) => c.tip !== 'kiv');
  const bas = ['Coin', 'Ad', 'Kimlik', ...K.map((c) => c.uzun)].join('\t');
  return [bas, ...satirlar.map((r) => [r.s, r.ad, r.id, ...K.map((c) => (c.k === 'sinyal' ? [r.k1 ? 'K1' : '', r.armGecti ? 'AR-M' : '', r.evren ? 'evren' : ''].filter(Boolean).join(' ') : sy(c.tip === 'dip' && typeof r[c.k] === 'number' ? r[c.k] - 1 : r[c.k])))].join('\t'))].join('\n');
}
