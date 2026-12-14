// uufuk kütüphanesinden yalnız anlamlı indikatörler kalır.
// Elenen: geleceğe bakanlar (son mumlar yeniden çizilir), saate bağlı formüller, başka sembole / fonksiyona dayananlar,
// tarama (explorer) formülleri ve adı tanınmış bir yönteme karşılık gelmeyen genel formüller ("Fiyat formülü", "Kanal", "Saat" …).
// Aynı yöntemin kopyalarından (kesişim / iz sürümleri dahil) tek biri kalır.
export const TANINAN = /^(QQE|DMI|Bollinger|DEMA|WaveTrend|Squeeze|Sniper|OTT|SuperTrend|MOST açık formülü|MOST, oynaklığa uyan|Volatility Stop|AĞAÇORMAN|ARSI|Inverse Fisher RSI|CMO|StochRSI|Stokastik|ADX|CCI|ROC · ADX|Williams|UUFUK \/ MA Trend Filter|Elliott)\b/;
const ELE_KAT = new Set(['Security / çapraz sembol', 'Explorer / tarama', 'Fonksiyon taklidi']);
// motorda zaten yerleşik olanlar (Bollinger Bantları, Supertrend) ve iki yöntemi karıştıran formüller de elenir
const YERLESIK = /^(Bollinger|SuperTrend)\b/;
const kok = (ad) => ad.replace(/ (kesişimi|izi|fiyat üstünde)$/, '').trim();
const aile = (ad) => (/^(ROC · )?ADX/.test(ad) ? 'ADX' : ad.split(/[ ·]/)[0]);
export function anlamli(KUT) {
  const gor = new Set();
  return KUT.filter((x) => {
    if (x.ileri || x.saat || ELE_KAT.has(x.kat) || !TANINAN.test(x.ad) || YERLESIK.test(x.ad)) return false;
    const k = aile(x.ad); if (gor.has(k)) return false; gor.add(k); return true;
  }).map((x) => ({ ...x, ad: kok(x.ad.replace(/ · MA [\d/]+$/, '')) }));
}
