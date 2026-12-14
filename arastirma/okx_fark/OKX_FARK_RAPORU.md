# OKX ↔ Birleşik BTC: Fark, Sapma, Korelasyon ve Fırsat Sınaması

Tarih: 2026-12-01 · Kayıt: `veri/okx_fark/kayit_2026-12-01T10-57-52.jsonl` (29,8 dk, 1,75 M en iyi fiyat güncellemesi)
Kod: `kaydet.mjs` (kayıt) · `analiz.py` (çözümleme) · Sonuç: `sonuclar/analiz.json`, `sonuclar/okx_fark.png`
Canlı karşılığı: BTC Terminal (`aggr/terminal/`) "OKX ↔ Birleşik" ve "Fırsat ölçeri" kartları.

> Bu çalışma yalnız incelemedir. Emir gönderilmez. Yatırım tavsiyesi değildir.

## 1. Ne karşılaştırıldı?

| Taraf | Tanım |
|---|---|
| **OKX** | OKX BTC-USDT vadeli (takas) orta fiyatı: tick-by-tick en iyi alış/satış (`bbo-tbt`) |
| **Birleşik ("bizim grafik")** | OKX **hariç** taze borsaların orta fiyat medyanı: Binance vadeli, Bybit vadeli, Bitget vadeli, Coinbase spot, Hyperliquid (DEX). Ortalama 4,2 borsa. OKX'in kendisiyle mekanik korelasyonu olmasın diye OKX dışarıda bırakıldı |

İki saat ayrı incelendi:

| Saat | Ne gösterir |
|---|---|
| Borsa saati | Borsanın kendi zaman damgası: gerçek öncülük, ağ gecikmesi yok |
| Alım saati | Bu bilgisayarın mesajı aldığı an: buradan işlem yapan birinin gerçekte gördüğü |

## 2. Bulgular (borsa saati, 100 ms ızgara)

| Ölçüm | Değer | Anlamı |
|---|---|---|
| Fiyat farkı (OKX − birleşik) | ort **+0,80 bp**, sd 0,45 bp, %1–%99: −0,30…+1,83 bp | OKX vadeli birleşiğin hep çok az üstünde |
| Kalıcı fark (5 dk ortalama) | +0,6…+1,1 bp arasında yavaşça geziyor | Vadeli–vadeli baz ve kotasyon alışkanlığı |
| Geçici sapma | sd **0,43 bp**; \|sapma\| ≥ 2 bp zamanın %0,011'i; ≥ 5 bp hiç yok | Sapmalar komisyonun çok altında |
| Yarı ömür | **~1,4 sn** (AR(1) φ = 0,886 / 250 ms) | Sapma 1–2 saniyede kapanıyor |
| Korelasyon (getiri) | 100 ms **0,705** · 250 ms 0,777 · 1 sn 0,878 · 5 sn 0,959 · 30 sn **0,994** | Epps etkisi: kısa ufukta mikro gürültü korelasyonu düşürür; 30 sn'de neredeyse aynı fiyat |
| Oynaklık oranı (sapma farkı) | σ_OKX / σ_birleşik: 100 ms 1,11 · 1 sn 1,02 · 30 sn 1,01 | OKX mikro ölçekte %11 daha "titrek"; birleşik medyan olduğu için daha pürüzsüz |
| Öncülük | Tepe **0 ms** (kor 0,705). −100 ms: 0,20, +100 ms: 0,10 | Eşzamanlı. OKX 100 ms'nin altında hafifçe önde olabilir, ama toplamda simetrik (0,52 / 0,50) |
| Binance vadeli ile ikili | Tepe 0 ms (0,62) | Aynı şekilde eşzamanlı |

**Diğer kalıcı farklar** (birleşiğe göre, bp): OKX spot +4,9 · Hyperliquid +4,6 · Bybit +0,85 · Binance vadeli +0,30 · Bitget −0,38 · Coinbase −6,55.

Bu farklar arbitraj değildir:

- Coinbase dolar (USD) karşılığıdır; diğerleri USDT. Fark USDT/USD kurudur.
- Spot ile vadeli arasındaki fark fonlama ve vade yapısından gelir.

## 3. Fırsat sınaması (kâğıt üstü, lehte varsayımlarla)

**Varsayımlar:**

- Komisyon (taraf başına): OKX alıcı 5 bp / yapıcı 2 bp; karşı borsa alıcı 4,5 bp / yapıcı 2 bp.
- Kayma, kuyruk sırası ve gecikme hesaba **katılmadı**. Bu, sonuçları olduğundan iyi gösterir.

| Yaklaşım | Olay | Brüt yakalama (ort ± SE) | Gidiş-dönüş maliyet (alıcı / yapıcı) | Sonuç |
|---|---|---|---|---|
| Yakınsama, OKX tek bacak, 1 sn | 248 | **+0,24 ± 0,07 bp** | 10 / 4 bp | Etki gerçek (β = −0,31, t = −8,1), ama maliyetin **1/40'ı** |
| Yakınsama, OKX tek bacak, 5 sn | 97 | +0,43 ± 0,21 bp | 10 / 4 bp | Fırsat yok |
| Yakınsama, OKX tek bacak, 30 sn | 38 | +1,38 ± 0,89 bp | 10 / 4 bp | Fırsat yok |
| Fark kapanışı, iki bacak, 5 sn | 97 | +0,67 ± 0,07 bp | 19 / 8 bp | Fırsat yok |
| Öncü-izleyici, 1 sn | 0 | — | 10 / 4 bp | Sakin piyasada hiç olay çıkmadı |

**Alım saatiyle (bu bilgisayar):**

- Brüt değerler daha yüksek görünür: 1 sn +0,61, 5 sn +1,52, 30 sn +2,19 bp; öncü-izleyici 16 olay, +1,63 ± 0,75 bp.
- Bu artış gecikme yapaylığıdır. Binance vadeli akışı kayıt sırasında zaman zaman tıkandı (%90'lık dilimde +2,9 sn, %99'luk dilimde +21 sn). Bayat fiyat sahte "sapma" üretir; o fiyatla işlem yapılamaz.
- Yine de hiçbiri maliyete yaklaşmıyor.

## 4. Sonuç: fırsat çıkar mı?

**Bu ölçümde hayır.**

1. OKX ile birleşik fiyat arasındaki geçici fark tipik olarak **0,4 bp**, en uçta **~2 bp**. En ucuz gidiş-dönüş maliyet (iki tarafta yapıcı) **4 bp**, alıcıyla **10 bp**. Fark hiçbir zaman maliyeti aşmadı.
2. Ortalamaya dönüş istatistiksel olarak gerçek ama ekonomik olarak küçük: sinyal başına 0,2–1,4 bp. Bunu kullanmak için şunlar gerekir:
   - sıfıra yakın ya da negatif (iadeli) komisyon,
   - borsaya yakın sunucu,
   - kuyrukta önde yer alabilen yapıcı emirleri.

   Bu bir yüksek frekanslı piyasa yapıcı işidir.
3. Bilgi değeri olarak OKX farkı hâlâ yararlı:
   - 2σ üstü sapmalar 1–2 sn'de kapanıyor.
   - OKX, 100 ms'nin altında birleşikten çok az önce kıpırdıyor olabilir.

   Terminal bunu canlı gösterir. Hücreler de bunu "OKX sapması" alıcısıyla öğrenip öğrenemeyeceklerini sınıyor.

**Sınırlar:**

- Tek 30 dakikalık sakin dönem; büyük hareket (≥ 2 bp / 250 ms) yaşanmadı.
- Oynak dönemlerde, haber anlarında ve tasfiye dalgalarında fark açılabilir. Aynı kayıt bu tür anlarda tekrarlanmalı (`node arastirma/okx_fark/kaydet.mjs 60`).
- Komisyonlar standart seviye varsayıldı. VIP seviyelerde maliyet düşer, ama yine de 2 bp'lik sapmanın altına inmesi gerekir.

## 5. Yan bulgu: bilgisayar saati

Bütün borsalarda (alım zamanı − borsa zamanı) ≈ **−0,83…−0,87 sn**. Yani bu bilgisayarın saati borsalardan yaklaşık
**0,85 sn geride**. Zaman hassas her iş için Windows saat eşitlemesi önerilir (Ayarlar → Saat ve dil → Şimdi eşitle).
Terminal bu kaymayı alt çubukta gösterir ve tablodaki gecikmeyi kaymadan arındırılmış (göreli) verir.
