# Sınırlar ve yanlışlanabilirlik

## Bilinemeyenler (kamu L2 ile)
- Bireysel emir, sıra konumu, gizli/iceberg emir, piyasa yapıcı kimliği ve envanteri.
- Bir seviyedeki azalışın ne kadarının iptal olduğu (yalnız "açıklanamayan azalış" vekili).
- Borsalar arası gecikmelerin nedenselliği.

## Bu sürümün sınırları
1. **Tarihsel L1/L2 yok.** L1 OFI (B3), kuyruk tepkisi (B5), borsalar arası (B6) gerçek veriyle TEST EDİLMEDİ (`UNTESTED`).
   Canlı günlük birikiyor; ≥ 3 bağımsız gün (tercihen farklı oynaklık rejimleri) olunca walk-forward'a eklenecek.
2. **Tarihsel giriş/çıkış fiyatı**: kotasyon olmadığından karar anından sonraki ilk İŞLEM fiyatı kullanıldı; bid/ask zıplaması gürültü katar. Spread maliyet senaryolarına dahildir.
3. **45 gün**, tek piyasa (BTCUSDT), 3 kat × 5 test günü = 15 bağımsız test günü. Rejim çeşitliliği sınırlı.
4. **Sabit varsayımlar**: işlem T+50 ms'de, bookDepth T+1 s'de bilinir. Gerçek gecikme ölçülmedi (canlıda ölçülüyor).
5. **Hyperliquid l2Book** yalnız ilk 20 seviye; seviye değişimleri düşük güvenli (`TOP20_SNAPSHOT`).
6. **OKX / Bybit** adaptörleri yok (`NOT CONNECTED`).
7. **aggr fork'u çalıştırılmadı** (bkz. ARCHITECTURE_TR.md). Native şablonun içe aktarımı aggr.trade üzerinde elle doğrulanmalı.
8. **Finansman / teminat / likidasyon** 1 dakikalık kâğıt işlemlerde ihmal edildi.

## Hipotez ve nasıl yanlışlanır
**H1:** Derinlik + işlem akışı + Bayes karışımı (B7), fiyat-only modele (B1) göre hiç görülmemiş gerçek veride
sonraki 1 dk yönü için daha iyi olasılık verir.
- Ölçüt: Brier farkı (B1 − B7) > 0 ve gün-blok bootstrap %95 GA alt sınırı > 0.
- Yanlışlanma: GA sıfırı içerir veya negatif → `FAILED TO BEAT PRICE-ONLY`.

**H2:** Maliyet sonrası kâğıt işlem beklentisi pozitif.
- Ölçüt: 4/8/12/16 bp tur maliyetinde net ortalama > 0 ve GA alt sınırı > 0.
- Yanlışlanma: herhangi bir gerçekçi maliyette GA ≤ 0 veya hiç işlem üretilmemesi (karar kapısı hep BEKLE).

**Kontroller:** 30 bar kaydırılmış hedef ve karıştırılmış özellikler taban orana yakın sonuç vermeli; vermezse sızıntı vardır.
Pozitif kontrol (hedefin kendisi özellik) neredeyse %100 doğruluk vermeli; vermezse boru hattı bilgiyi kaçırıyordur.

## Uydurma yok
Raporlanan her sayı `data/results/backtest-latest.json` içinde, veri SHA256'sı ve kod SHA256'sı ile birlikte durur.
Sentetik (DEMO) çıktılar hiçbir sonuç tablosunda kullanılmaz; arayüzde "SIMULATED ONLY" filigranı taşır.
