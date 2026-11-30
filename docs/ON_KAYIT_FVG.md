# Ön kayıt: "Fiyat boşluk bırakmaz — FVG doldurulur" (2026-11-22, sonuçlardan ÖNCE)

Kullanıcının iddiası: fiyat FVG'leri doldurmak zorundadır; geri çekilmelerin büyük kısmının nedeni budur.
Matematik notu: yönsüz rastgele yürüyüş yakınındaki her seviyeye er geç döner. Bu yüzden "dolma oranı" tek başına kanıt değildir;
FVG seviyesi AYNI uzaklıktaki sıradan bir seviyeden daha sık / daha önce dolmalıdır.

## Tanım
- 3 mumluk FVG (ICT): boğa FVG mum i'de düşük(i) > yüksek(i−2) → bölge [yüksek(i−2), düşük(i)]; ayı FVG tersi.
- En küçük boyut 0,1 ATR(14). Boyut grupları: küçük < 0,5 ATR, orta 0,5–1, büyük ≥ 1.
- Zaman dilimleri: 5m, 15m, 1H, 4H. Veri: 9 sembol 2023-11..2026-10 (geliştirme BTC/ETH/SOL; kilitli 6 ayrı raporlanır).
  **Son sınav: 2020-01..2023-10 (hiçbir deneyde kullanılmadı).**

## İstatistik soruları
1. Dolma oranı: N = 48 ve 200 mum içinde yakın kenar / orta (CE %50) / tam dolum.
   Kıyas: TÜM mumlardan çıkarılan koşulsuz ters yön sapma dağılımı (ATR biriminde) → aynı uzaklıktaki sıradan seviyenin
   beklenen dokunulma oranı.
2. Yarış: fiyat önce CE'ye mi döner, yoksa aynı uzaklıkta ters yöne (devam) mı gider? Rastgele yürüyüşte %50.

## Stratejiler (24 türev)
- S1 "boşluğa dönüş": FVG oluşunca kapanışta piyasa emriyle boşluğa doğru; hedef CE ya da yakın kenar; stop aynı uzaklıkta
  ters yönde (1:1). 2 hedef × 4 zaman dilimi = 8.
- S2 "boşluktan devam" (ICT girişi): yakın kenar ya da CE'ye limit (48 mum geçerli); stop bölgenin uzak kenarı − 0,1 ATR;
  hedef 2R ya da boşluğu yaratan itişin tepesi/dibi. 2 giriş × 2 hedef × 4 zaman dilimi = 16.
- Maliyet: piyasa 6 bp, limit giriş 2 bp, hedef 2 bp, stop 6 bp. Aynı mumda stop + hedef → stop. En fazla 200 mum.
  Risk ≥ 20 bp. Sembol + türev başına aynı anda tek işlem.

## Aday ölçütü
Geliştirmede ortalama R > 0 ve t > 2, kilitli 6'da ortalama R > 0 ve en az 4/6 artı. Aday çıkarsa 2020–2023'te ortalama R > 0
ve t > 2 şartı. 24 türev denendiği için tek başına t ≈ 2 kanıt sayılmaz; asıl hüküm 2020–2023 sınavıdır.

## SONUÇ (2026-11-22): aday YOK (§10, docs/ARASTIRMA_SETUP_TR.md). Dolma oranı = sıradan seviye; yarış gün içinde %50, 4H'de %47.

## EK — 2020-01..2023-10 kesin sınavı için ön kayıt (bu veri henüz İNDİRİLMEDİ, hiç bakılmadı)
9 sembol (BTC, ETH, SOL, XRP, DOGE, BNB, ADA, LINK, AVAX; verisi olmayan ayrı belirtilir). Maliyet aynı.
- H1  4H OTE (grafikteki kural, değiştirilmeden; hedef = bacak tepesi).
- H2  4H FVG devam: 4H FVG (≥ 0,5 ATR) oluşunca kapanışta itiş yönünde piyasa emri; stop = FVG'nin CE'si; hedef 1:1
      (aynı uzaklık); en fazla 200 mum. (§10.2'deki 4H devam eğiliminden türetildi — BU YÜZDEN ancak 2020–2023'te tutarsa geçerli.)
- H3  Günlük trend (zaman serisi momentumu, Liu & Tsyvinski): her gün 00:00 UTC'de son 28 günün getirisinin işareti;
      pozisyon = işaret × min(1, %50 / yıllık 30 günlük oynaklık); long/short ve long/nakit iki türev. Pozisyon değişimi 6 bp.
Ölçüt: H1/H2 birleşik ortalama R > 0 ve t > 2 ve en az 5/9 sembolde artı. H3: birleşik yıllık log-büyüme > 0, Sharpe > 0,5 ve
al-tut'tan iyi risk-düzeltilmiş getiri (Sharpe), en az 5/9 sembolde artı.

## EK 2 — Genişletilmiş kesin sınav programı (2026-11-22, veriler İNDİRİLMEDEN)
Dönem A: 2020-01..2023-10 (hiç bakılmadı). Dönem B (bilgi): 2023-11..2026-10. Sembol yoksa (henüz listelenmemiş) atlanır.
- H4  Donchian trend topluluğu (Zarattini–Pagani–Barbon uyarlaması), yalnız long: günlük kapanış; geriye bakış L ∈ {5, 10, 20,
      30, 60, 90, 150, 250, 360} gün; her model L günlük en yüksek kapanış kırılınca long, L/2 günlük en düşük kapanış kırılınca
      nakit; topluluk = modellerin ortalaması (0..1); coin başına pozisyon = topluluk × min(1, %25 / 30 günlük yıllık oynaklık);
      eşit ağırlık. Pozisyon değişimi 6 bp. Not: makalenin örneklemi 2015–2025-03 → Dönem A onların gördüğü dönem; YAYIN
      SONRASI (2025-04..2026-10) ayrıca raporlanır.
- H5  Gün içi gürültü alanı (Concretum uyarlaması), BTC ve ETH: gün açılışı 00:00 UTC; σ(t) = son 14 günde aynı saatteki
      |fiyat / açılış − 1| ortalaması; her 30 dakikada fiyat açılış × (1 + σ) üstündeyse long, açılış × (1 − σ) altındaysa
      short, bant içine dönünce ya da 23:59 UTC'de kapat; 1 kat. Değişim başına 6 bp.
- H6  Fonlama taşıması (yönsüz): son 7 günün ortalama fonlaması yıllık > %10 iken spot long + vadeli short (1:1), değilse nakit;
      her giriş-çıkış 4 bacak × 6 bp; vade farkı değişimi yok sayılır (not edilir).
Ölçütler (Dönem A): H4 — Sharpe > 0,7 ve eşit ağırlıklı al-tut'tan yüksek Sharpe, maks düşüş < al-tut'unki. H5 — Sharpe > 0,5 ve
4 yılın en az 3'ünde artı (BTC ve ETH ayrı ayrı). H6 — yıllık net > %5 ve 4 yılın en az 3'ünde artı.
H1–H3 (EK) aynen geçerli. Toplam 6 hipotez; tek tek t ≈ 2 kanıt sayılmaz.
