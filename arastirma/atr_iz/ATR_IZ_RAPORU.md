# ATR İz Stop (Vervoort) — doğrulama ve kalibrasyon

Tarih: 2026-12-06 · Kod: `aggr/engine/gosterge.js` (`atrIz`, indikatör `atriz`) · Sınama: `kalibre.mjs` · Sonuç: `sonuc.json`

> Bu çalışma yalnız incelemedir. Emir gönderilmez. Yatırım tavsiyesi değildir.

## 1. Formül ve çeviri hataları

Kaynak: Sylvain Vervoort, "Modified ATR Trailing Stop" (MetaStock). Motor formülü birebir uygular; testte bağımsız yazılmış
MetaStock karşılığıyla (Ref, If, Mov S, Wilders / Mov E, PREV) her mumda aynı çıktığı doğrulanır (`testler/gosterge.test.mjs`).

Gönderilen C# çevirisinde bulunan hatalar:

| # | Satır | Hata | Doğrusu |
|---|---|---|---|
| 1 | `if ( H[i] <= L[i-1] ) Lref = C[i-1] - L[i]` | Koşul ters. MetaStock `H >= Ref(L,-1)` | `if (H[i] >= L[i-1])` |
| 2 | `diff1[i] = Lref[i]` (diff2 dalının `else`'i) | Yanlış değişkene yazıyor; diff2 boş kalıyor | `diff2[i] = Lref[i]` |
| 3 | Lref bloğu iki kez | Yinelenen kod | Tek blok |
| 4 | `else` anahtar sözcükleri yok | Her `if`'in ardındaki atama koşulsuz çalışıp sonucu eziyor | `if … else …` |
| 5 | `MA1`, `atrmod` tanımsız | SMA(H−L, n) ve Wilder(diff2, n) hesaplanmıyor | Eklendi |
| 6 | `trail[0]` başlangıcı yok | MetaStock'ta ilk PREV = 0 → ilk değer C − kayıp | Aynı kural |
| 7 | AL/SAT her mumda yeniden yazılıyor | Yalnız yön dönen mumda işaret | Dönüş mumunda üçgen + kapanışta bildirim |

İki sürüm arasındaki fark sanıldığından küçük: Wilder(n) = EMA(2n − 1). 1. sürüm (Wilder 5) üstel ortalamada 9'a,
2. sürüm (EMA 10) Wilder'da 5,5'e denk. 15 dakikalıkta BTC sonuçları neredeyse aynı çıkar (aşağıda).

## 2. Kalibrasyon

- Veri: Binance USDT-M, 30 coin (`veri/havuz`), 15 dk ve 1 saat, BTC 2024-11-29 → 2026-12-01.
- Kural: kapanmış mumda yön dönerse sonraki mumun açılışında ters pozisyona geçilir (hep piyasada).
- Maliyet: taraf başına 6 bp (5 bp alıcı ücreti + 1 bp kayma); dönüş 12 bp.
- Doğrulama: ilk yarıda seçilen ayar ikinci yarıda sınandı. Seçim tek coine değil, 30 coinin ortanca Sharpe'ına göre.
- Izgara: n ∈ {3, 5, 7, 10, 14, 20, 30} × k ∈ {1,5 … 6} × {Wilder, EMA} = 112 ayar.

| Dilim | Ayar | 1. yarı ortanca Sharpe | 2. yarı ortanca Sharpe | 2. yarıda artı coin |
|---|---|---|---|---|
| 15 dk | Wilder 5 × 3,5 (1. sürüm) | −0,14 | **−0,97** | — |
| 15 dk | EMA 10 × 3,5 (2. sürüm) | −0,25 | **−0,89** | — |
| 15 dk | 1. yarının en iyisi (EMA 7 × 5) | +0,48 | **−0,58** | %23 |
| 1 saat | Wilder 5 × 3,5 | −0,31 | −0,17 | — |
| 1 saat | 1. yarının en iyisi (Wilder 30 × 2) | +0,41 | +0,16 | %50 |
| 1 saat | En geniş plato (Wilder 30 × 2,5) | +0,39 | −0,06 | %47 |
| — | Al ve tut (karşılaştırma) | −0,70 / −0,74 | −0,63 / −0,65 | — |

BTC, 15 dk, 2. yarı: Wilder 5 × 3,5 → −%35, 690 işlem, işlem başı −6,3 bp.

## 3. Sonuç

1. **15 dakikada tek başına al-sat sistemi olarak kârlı değil.** 112 ayarın hiçbirinin 2. yarı ortancası artı değil.
   Dönüş başına 12 bp maliyet, 15 dakikalık ATR'nin taşıdığı kenarı yutuyor.
2. **1 saatte sıfıra yakın.** En iyi bölge (Wilder, n = 20–30, k = 2–3) 2. yarıda +0,1…+0,3 ortanca Sharpe ve coinlerin
   yarısında artı. Bu zayıf ve kararsız bir sinyal: bir ayarı "kalibre edilmiş" diye seçmek aşırı uydurma olur.
3. Bu yüzden varsayılan, formülün kendi ayarı (Wilder 5 × 3,5) bırakıldı; ayar penceresinde n, k ve yumuşatma seçilir.
   İndikatörün en sağlam kullanımı **takip eden stop ve yön süzgeci**: uzun pozisyonda çizgi asla inmez.
4. Bu sınama hep-piyasada dönüş kuralıdır. Stopu başka bir giriş sinyaliyle birlikte kullanmak ayrı sınanmalıdır.

Yeniden üretmek: `node arastirma/atr_iz/kalibre.mjs <ara-dizin> <süre-ms>` (uzun koşu parça parça biter; ara dizin proje dışında tutulur).
