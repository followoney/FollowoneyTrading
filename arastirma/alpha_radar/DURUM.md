# Alpha Radar · Mevcut sistemin durumu (C1 okuması)

Tarih: 2026-12-16. Okunan sürüm: `main` @ `a9cf8d3`. Bu belge, yeni bir şey denemeden önce sistemin bugün ne yaptığını kendi
cümlelerimle özetler. Sayılar mühür dosyalarından ve karnelerden alındı; ham veriye dayanan sayılar (taban oranları, sinyal sayıları)
**henüz doğrulanmadı**, çünkü bu çalışma ortamında `veri/patlama` ve `veri/alpha` yok ve Binance alan adlarına ağ erişimi kapalı
(aşağıda "Doğrulama durumu").

## 1. Veri hattı

| Betik | Kaynak | Çıktı | Not |
| --- | --- | --- | --- |
| `tarama/veri_patlama.mjs` | `fapi.binance.com` klines + exchangeInfo | `veri/patlama/<SEMBOL>_1h.bin`, `liste.json` | Bütün USDT-M sürekli kontratlar, listeden çıkanlar dahil (`durum: 'YOK'` ile korunur). Mum: t, o, h, l, c, hacim USD, işlem sayısı, alıcı hacmi USD. Varsayılan 730 gün. Artımlı, onarımlı, 4 işçi. |
| `tarama/veri_alpha.mjs` | `www.binance.com/bapi/defi/...` Alpha token listesi + `alpha-trade/klines` | `veri/alpha/<ALPHA_n>_1h.bin`, `liste.json` | Bütün Alpha coinleri (kapalılar dahil). Mumda alıcı/satıcı ayrımı yok (8. alan 0). En erken 2024-01-01. Listedeki sahip, likidite, mcap, dolaşım **bugünkü** değerler. |
| `tarama/veri_fonlama.mjs` | `fapi` fundingRate | `veri/patlama/fon/<S>.json` | 730 gün, artımlı. |
| `tarama/veri_oi.mjs` | `fapi` openInterestHist | `veri/patlama/oi/<S>.json` | Binance yalnız son 30 günü verir; koştukça birikir. |
| `tarama/veri_metrik.mjs` | `data.binance.vision` günlük metrics | `veri/patlama/metrik/<S>.json` | 5 dk OI, büyük hesap ve genel L/S, taker oranı; hasta–kontrol örneği ya da tam kip. |
| `tarama/veri_derinlik.mjs` | `data.binance.vision` bookDepth, aggTrades, metrics | `veri/patlama/derinlik/<S>.json` | Balina izi; yalnız iş listesindeki gün/coinler. |
| `tarama/veri_hikaye.mjs` | `api.coingecko.com` | `veri/patlama/hikaye.json` | Kategori, tanıtım; mcap/arz bugünkü → yalnız ekranda bilgi. |
| `ortak.mjs: isiHazirla` | türetilmiş | `veri/patlama/isi.json` | Piyasa ısısı (hazırlık katmanında ateşlenen kontrat sayısı). |

Saklama biçimi her yerde aynı: kayıt başına 8 × Float64. `.gitignore` yalnız `veri/defterler/` klasörünü içeri alıyor.

## 2. Evren tanımları

Projede üç ayrı evren var; karşılaştırma yaparken bu fark önemli:

1. **Radar (v1/v2) evreni** (`ortak.mjs: hesapla`, `ileri_radar.mjs`): hazırlık katmanı H = Alpha etiketli VEYA 250 günden genç
   kontrat; puanlanan saatler ayrıca son 3 saat hacmi ≥ 2 × normal (`vk3 ≥ 2`). "Bir şey oluyor" saatleri.
2. **Dipte bekleyen evren** (`dipten_oz.mjs: diptenSatirlar`; v3, v4, PRO, K1): kontrat ≥ 14 günlük, kapanış ≤ 1,25 × 30 günlük dip,
   72 saatlik getiri ≤ +%15, önceki 30 günün hacim medyanı > 0. Zaten koşmuş olan girmez.
3. **Alpha zincir üstü evreni** (`alpha_sinav.mjs`): dipte bekleyen evrenin aynısı, ama `veri/alpha` mumlarıyla ve yalnız sembolü
   USDT-M vadeli listesinde olmayan Alpha coinleri.

Normal hacim = önceki 30 **tam** günün günlük hacim medyanı ÷ 24 (bugün hariç). Kapanmış kontratlar evrenden atılmıyor.

## 3. Hedef (etiket) tanımları

| Etiket | Tanım | Nerede | Neden |
| --- | --- | --- | --- |
| y168 (7g ×2) | 168 saat içindeki en yüksek ≥ 2 × kapanış | radar v1/v2 | İlk ön kayıtlı patlama tanımı. |
| y (14g ×2) | 336 saat içindeki en yüksek ≥ 2 × kapanış | dipten, K1, PRO | Dipten başlayan hareketler daha yavaş; 14 gün daha çok olayı yakalıyor. |
| y7 (7g ×1,5) | 168 saatte ≥ 1,5 × | dipten | Daha sık olay, daha düşük gürültü. |
| dus / dd (düşen bıçak) | 14 gün içinde +%50'den önce −%30 | PRO, ileri PRO | Yakalanabilir mi, önce stop mu yenir. |
| yarış | 7 günde önce ×1,5 mi ÷1,5 mi | v1 | Yön bilgisi var mı (simetrik, taban ≈ %50). |
| İşlem D | +%50 / −%33 / 7 gün, maliyet %0,3 | radar | Kâr hipotezleri. |
| İşlem E | +%100 / −%30 / 14 gün, maliyet %0,3, aynı mumda ikisi → stop | dipten, PRO | Kâr hipotezleri. |

Bütün etiketler yalnız i+1 ve sonrasından hesaplanıyor (`gelecekUc`, `uc(..., ileri=true)`); giriş i. mumun kapanışı.

## 4. İzler

**v2 radar izleri (26)** (`puan_oz.mjs: OZ`): hacim katları (lv1, lv3, lv24), işlem sayısı katı (ln1), işlem büyüklüğü (lsz), getiriler
(r1, r3, r24, r72, r7g), alıcı payı (buy3, buy24), sessizlik (lses), 90 gün zirveye oran (tepe90), 30 gün dibe uzaklık (ldip),
72 saat aralık (ldar), yaş, likidite, Alpha/Meme, BTC 24s, uyku (önceki haftanın en büyük hacim katı), göreli piyasa ısısı, fonlama ×3.

**Dipten 34 iz** (`dipten_oz.mjs: OZ`):
- fiyat yapısı: `dar7g`, `sik` (7g aralık ÷ 30g aralık), `tabanSaat` (30 günlük dipten bu yana saat), `yukDip` (yükselen dip), `tepe90`, `dip30`,
  `r24`, `r72`, `r7g`, `r30`;
- hacim / işlem: `lv1g`, `lv3g`, `lv7g`, `ln3g`, `hacimEgim` (14 günlük log hacim eğimi);
- işlem büyüklüğü: `lsz3g`;
- akış: `buy72`, `buy7g` (yalnız vadelide anlamlı);
- oynaklık: `oyn` (72s ÷ 720s);
- vadeli: `fon`, `fon7g`, `fonMin7g`;
- kimlik: `alpha`, `meme`, `lyas`, `llik`;
- geçmiş ve bulaşma: `oncekiPompa`, `sonPompaGun`, `sektorIsi`, `alphaIsi`, `piyasaIsi` (son 7 günde pompa başlangıcı sayısı);
- piyasa: `piyasaDip` (dipte kontrat payı), `btc72`, `btcTepe30`.

"Pompa başlangıcı" = kapanışın 14 günlük dibin ilk kez 2 katına çıktığı saat (1,5 katın altına inince sıfırlanır).

**PRO ek izleri (7)** (`pro_oz.mjs`): `vz72`, `nz72` (son 72 saatin log hacim / işlem sayısının, önceki 30 günün log medyanından
sağlam sapma cinsinden uzaklığı), `cusum`, `cusum24` (saatlik log hacmin sağlam z'si üzerinde tek yönlü CUSUM, k = 0,5),
`hkSek`, `hkAlpha`, `hkTum` (pompa başlangıçları üzerinde τ = 72 saatlik üstel Hawkes çekirdeği, kendi coini hariç).

## 5. Puan modelleri

| Model | Dosya | Biçim | Öğrenme |
| --- | --- | --- | --- |
| v2 radar | `on_kayit_v2.json` | 26 iz, lojistik (w1, 7g ×2) + doğrusal (w2, D getirisi) | ≤ 2026-05-25 (bütün geliştirme) |
| v3 Dipten Avcı | `on_kayit_v3.json` | 34 iz, ağırlıklı lojistik λ=5 | ≤ 2025-12-31 |
| PRO | `on_kayit_pro.json` | 41 iz + 16 izde 3'er menteşe = 89 terim, ağırlıklı L2 lojistik λ=8, P↑ = P(14g ×2) | ≤ 2025-12-17 |
| K1–K3 | `on_kayit_v4.json` | Kural (kombinasyon madenciliğinden) | arama ≤ 2025, seçim 2026-01→05 |

Eşikler, öğrenme puanlarının yüzdelikleridir (üst %5 / %1 / %0,5 / %0,1).

## 6. Mühürlü kurallar ve hipotezler

| Mühür | Tarih (UTC) | Kurallar | Hipotezler |
| --- | --- | --- | --- |
| `on_kayit.json` (v1) | 2026-11-30 | R1–R5, BIST taramaları | H1 tespit ≥ 2×, H2 yön, H3 kâr (beklenmiyor), H4 BIST < 2× |
| `on_kayit_v2.json` | 2026-11-30 | P1–P4, M2, R2 | P3 ≥ %10 ve ≥ 5×; P1/M2 kâr t ≥ 2 |
| `on_kayit_v3.json` | 2026-11-30 14:38 | A1–A4 | A2 ≥ %6 ve ≥ 2,5×; erken (≥ 24 saat, düşüş ≥ −%25); E kâr t ≥ 2 |
| `on_kayit_v4.json` | 2026-11-30 15:21 | K1, K2, K3 | her biri ≥ %6 ve ≥ 2,5×; K2 E kâr |
| `alpha_kayit.json` | 2026-11-30 15:24 (düzeltme 16:04, sınavdan önce) | K1 aynen, vadelisi olmayan Alpha | K1 ≥ 2,5 × taban |
| `on_kayit_pro.json` | 2026-11-30 17:46 | PRO üst %0,1 / %0,5 / %1, K1, K1∩PRO | ≥ %10 ve ≥ 4×; K1'den iyi; E kâr |

PRO mührünün kendi uyarısı: sınav dönemi daha önce K1 için kullanıldığından PRO sonucu "ikinci bakış"tır.

## 7. Sınav sonuçları (proje sahibinin bildirdiği; bu ortamda yeniden üretilemedi)

- **Dipten sınavı** (2026-06-01 → 11-15): ≈ 1,45 milyon dipte bekleyen saat, taban 14g ×2 %2,02. A4: 90 sinyal, ×2 %15,6 (7,7×),
  E ort. +%9,5, haftaya öbekli t = 1,79 (kâr eşiği 2'nin altında). A1–A3'te E t < 1.
- **v2 radar sınavı** (`radar_simdi.mjs` içindeki not): üst %1 → 7g ×2 %29 (taban %1,5), üst %0,5 → %33. Kâr hipotezleri P1, M2
  GEÇMEDİ; en üst dilimlerde sinyallerin %44'ünde fiyat önce −%33 düştü.
- **Alpha zincir üstü** (vadelisi olmayan 293 coin, bütün geçmiş): taban %6,78; K1 1.531 sinyal, ×2 %16,5 (2,4×) → mühürlü ≥ 2,5×
  hipotezi GEÇMEDİ. Sığ/orta likiditede ≈ %17,5, derinde %14,3.

## 8. İleri kayıt durumu (`veri/defterler/`)

- **Radar** (`radar/`): mühür 2026-11-30 12:30 UTC; kurallar P1–P4, M2, R2 (72 saat soğuma); son koşu 2026-12-01 23:02. 83 kayıt,
  68 açık sinyal, sonuçlanan 0. Hipotezler I1 (P3 isabet ≥ %10 ve ≥ 5×, n=40), I2 (P3 D kâr, n=60), I3 (P4 D kâr, n=40): hepsi
  "karar bekliyor". Karnede kod izi `a66aaa41…` mühürdeki `1d642c1c…` ile aynı değil ("mühürden sonra değişti"); eski kayıtlar
  yeniden üretildiği sürece sorun sayılmıyor, uyumsuz 0.
- **PRO** (`pro/`): mühür 2026-11-30 18:20 UTC; PRO-A (üst %0,1), PRO-B (üst %0,5), 7 gün soğuma; 17 kayıt, sonuçlanan 0.
  Bunların 11'i "uyumsuz": 2026-12-01 04:10 koşusu, 04:00 saati için aynı anda 11 sinyal yazdı (3 PRO-A, 8 PRO-B), 06:10 koşusu
  hiçbirini yeniden üretemedi. Karnede görünen geçerli kayıt 2 PRO-A + 4 PRO-B. Kod izi de mühürden 2 saat sonra değişmiş
  (`e319b80e…` → `be91dfbf…`). I1 E kâr (n=100), I2 ≥ 4× taban (n=60), I3 bıçak ≤ %30 (n=60): karar bekliyor.
- **Önemli**: 2026-12-01'den sonra koşu yok. Açık sinyallerin 7/14 günü çoktan doldu ama sonuçları deftere yazılmadı. Defterler bu
  dalda değiştirilmeyecek; güncellemek proje sahibinin bilgisayarında `npm run radar:ileri` ve `npm run pro:ileri` ile olur.

## 9. Arayüz

`aggr/engine/radar-cekirdek.js` ve `pro-cekirdek.js`, Node kodunun (ortak/puan_oz, dipten_oz/pro_oz) tarayıcıdaki birebir
kopyaları; `testler/radar.test.mjs` ve `pro.test.mjs` aynı veride aynı puanı verdiklerini denetliyor (gerçek veri yoksa bu testler
atlanıyor). `radar.js` ve `pro.js` saatlik tarama, sinyal listesi ve görünüm; tarayıcı yaklaşık 2.450 saatlik pencereyle çalışıyor.

## 10. Bulduğum zayıf halkalar ve tutarsızlıklar

1. **Etiket geleceğe bakması**: Geçmiş sınavlarda `alpha`, `meme` ve sektör (`SEKTOR`) kontratın **bugünkü** `underlyingSubType`
   alanından geliyor. Sonradan Alpha etiketi alan bir kontrat, geçmiş saatlerde de Alpha sayılıyor. `ileri_radar.mjs` etiketleri
   zamana bağlı saklıyor; `ileri_pro.mjs`, `isiHazirla` ve bütün `arastirma/patlama` sınavları saklamıyor. Etkisi ölçülmeli.
2. **Alpha listesindeki `vadeli` alanı yanlış adlandırılmış**: `veri_alpha.mjs` `listingCex` alanını `vadeli` diye kaydediyor;
   bu alan spot listelemesi. `alpha_sinav.mjs` düzeltmiş (vadeli = USDT-M listesinde sembol var), ama liste dosyasındaki ad yanıltıcı.
3. **Hayatta kalan riski (Alpha)**: `veri_alpha.mjs` yalnız bugünkü token listesini alıyor. Listeden tamamen silinen coinler hiç
   inmez. Kapalı coinlerin (`offline`) mumlarının hâlâ verilip verilmediği de doğrulanmalı.
4. **CUSUM ölçeği dizin tabanlı**: `proHazirla` saatlik ölçeği `i % 24 === 0` olunca yeniliyor; mum dizisi gece yarısında başlamıyorsa
   ya da boşluk varsa yenileme günü kayıyor. Sonuç geleceğe bakmıyor ama tanım veri başlangıcına bağlı.
5. **Delist edilen PRO sinyali**: `ileri_radar.mjs` verisi kesilen kontratın sinyalini kapatıyor (`kesildi`), `ileri_pro.mjs`
   kapatmıyor; delist olan PRO sinyali sonsuza dek "açık" kalır ve I1–I3'ün n sayısına hiç ulaşmayabilir.
6. **Ölçü birliği yok**: radar 7g ×2 + 72 saat soğuma, dipten/PRO/K1 14g ×2 + 7 gün soğuma, K1 zincir üstü sınavı "bütün geçmiş"
   üzerinden. Yeni karşılaştırmalar ortak bir ölçü tablosuyla (aynı evren, aynı etiket, aynı soğuma) yapılmalı.
7. **"Dokunulmamış sınav" artık dokunulmuş**: 2026-06-01 → 11-15 dönemi v1, v2, v3, v4, PRO ve K1 sınavlarında kullanıldı. Yeni
   kurallar için bu dönem en iyi ihtimalle "ikinci bakış"tır (bkz. PLAN.md, Karar 2).
8. **Zincir üstünde akış izi yok**: Alpha mumlarında alıcı payı 0; `buy72`, `buy7g` ve fonlama izleri zincir üstü coinlere taşınamaz.
   Vadeli → zincir üstü aktarımında iz kümesi buna göre daraltılmalı.
9. **Defterler 15 gündür koşmuyor** (bkz. §8).
10. **`npm test` main'de bir testte kırık**: `testler/oto.test.mjs` "indikatör: eklenince geçmişi yükler…" (beklenen 2 bildirim,
    gelen 4; her olay iki kez bildiriliyor). Tarama koduyla ilgisi yok; bu dalda dokunmadım, ayrıca bildirildi.
11. **Canlı kararın kesit bağlamı eksik veriyle hesaplanabiliyor**: PRO defterindeki 11 uyumsuz kaydın en olası nedeni, 04:10 koşusunda
    bazı kontratların son mumunun henüz inmemiş olması (indirme 25 dakikada kesiliyor ya da başarısız olunca "eldeki veriyle" sürülüyor).
    `piyasaDip`, pompa sayıları ve Hawkes izleri bütün kontratlara bağlı olduğu için eksik bir saat, başka coinlerin puanını da değiştirir.
    Bu bir tür "repaint": karar, saat tamamlanmadan verildi. Yeni gölge defterde kesit bağlamı ancak evrenin yeterli payı o saate
    ulaştığında hesaplanmalı. (Neden tahmindir; ham veri olmadan doğrulanamadı.)

## Doğrulama durumu

| Bilinen sonuç | Durum |
| --- | --- |
| Dipten sınavı, A4, A1–A3 | Doğrulanamadı: `veri/patlama` yok. Kod okundu, tanımlar belgeyle tutarlı. |
| Alpha K1 sınavı | Doğrulanamadı: `veri/alpha` yok. Kod okundu, evren ve kural `alpha_kayit.json` ile tutarlı. |
| Mühür zamanları, kurallar, ileri hipotezler | Doğrulandı (mühür dosyaları ve defterler). |
| Son koşu 2026-12-01 | Doğrulandı (`zincir.txt`, `karne.txt`). |

Ağ: `fapi.binance.com`, `www.binance.com`, `data.binance.vision`, `api.binance.com` ve `api.coingecko.com` bu ortamda engelli
(vekil sunucu 403). Veriyi yeniden üretmek için bu alan adlarına izin gerekiyor ya da proje sahibinden sıkıştırılmış veri (B3).
