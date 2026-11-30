# Ön kayıt: öğrenen ajan + kullanıcının düzeltilmiş kuralı (2026-11-22)

Bu dosya, sonuçlar görülmeden ÖNCE yazıldı. Sonradan değiştirilirse değişiklik ayrıca not edilir.

## Veri ve bölümler
- Geliştirme sembolleri: BTC, ETH, SOL (Binance USDⓈ-M vadeli, 1m resmî arşiv, 2023-11-01 .. 2026-10-31).
- Y1 = 2023-11..2024-10 (eğitim), Y2 = 2024-11..2025-10 (doğrulama: ayar ve erken durdurma), Y3 = 2025-11..2026-10 (sınama).
- **Kilitli sınama sembolleri** (indirilmeden önce seçildi, hiçbir ayarda kullanılmaz): XRP, DOGE, BNB, ADA, LINK, AVAX.
  Asıl ölçü: bu 6 sembolde Y3; ek bilgi: bu 6 sembolde Y1–Y3 tamamı.
- Maliyet: pozisyon değişimi başına 6 bp (OKX VIP0 taker 5 bp + 1 bp kayma). Duyarlılık: 2 bp (limit emir) ve 10 bp.

## A) Öğrenen ajan (pekiştirmeli öğrenme, "doğrudan pekiştirme" — Moody & Saffell 2001; Deng ve ark. 2017)
- Hiçbir price action kuralı verilmez. Ajan her adımda pozisyonunu seçer: −1 (short) … 0 … +1 (long), 1 kat (kaldıraçsız).
- Ödül = log(1 + pozisyon × getiri − maliyet × |pozisyon değişimi|) → toplam ödül = **bileşik büyüme** (Kelly ölçütü).
- Durum (yalnız geçmiş veri): fraktal getiri z-skorları (5m … 4 gün), aralıktaki konum (1s / 4s / 1g / 4g, ucuz-pahalı),
  aralık ucuna uzaklık (likidite), oynaklık rejimi, hacim, agresif alış-satış dengesi (emir akışı) çok pencerede, saat,
  önceki pozisyon. İsteğe bağlı ek: LIE Yapı trendleri (15m / 1H / 4H) — yapının katkısını ölçmek için.
- Karar sıklığı: 15 dk ve 1 saat (ikisi de denenir). Model: doğrusal ve küçük sinir ağı (1 gizli katman, 32).
- Seçim: Y2 doğrulama log-büyümesi en yüksek ayar. Sonra Y1+Y2'de yeniden eğitilir, Y3 ve kilitli 6 sembolde ölçülür.
- Kıyas: hep nakit (0), al-tut, basit momentum (24 saat getirisinin işareti).
- **Başarı ölçütü:** kilitli 6 sembolün Y3'ünde maliyet sonrası ortalama log-büyüme > 0 VE al-tut ile momentumdan iyi,
  ve 6 sembolün en az 4'ünde > 0.

## B) Kullanıcının düzeltilmiş kuralı
- 1H / 4H trend yönündeki OB ya da FVG'ye (tepki bölgesi) değme → 5m CHoCH **ya da BOS** (trend yönünde).
- Fibonacci bacağın dibinden tepesine (short'ta tersi) → giriş %61,8 (ve %70,5), stop bacak dibi − 0,1 ATR.
- TP1 = girişin ötesindeki ilk 5m likidite (süpürülmemiş salınım tepesi / dibi), en az 1R. Yarısı kapanır, stop başa-başa.
- TP2 = TP1'in ötesindeki ilk 15m (ya da 1H) arz / talep bölgesi (ters OB ya da FVG), en az 2R; bulunamazsa işlem yok.
- En fazla 1 gün (288 × 5m). 4 varyant: giriş {%61,8, %70,5} × TP2 zaman dilimi {15m, 1H}.
- Ölçüt: BTC, ETH, SOL'da 3 yıl ve kilitli 6 sembolde aynı kural.

## C) Bayes olasılık süzgeci (meta-etiketleme, López de Prado 2018)
- B kuralının adayları için P(TP1, stoptan önce) ve P(TP2) lojistik modelle tahmin edilir (özellikler A ile aynı + kurulum
  geometrisi: risk bp, RR, POI zaman dilimi). Eğitim Y1+Y2, sınama Y3 ve kilitli 6 sembol.
- İşlem yalnız Kelly kesri f* = p − (1 − p) / b > 0 iken; boyut f*'ın yarısı (yarım Kelly).

## EK (2026-11-22, A'nın 1. denemesi sonuçlandıktan SONRA, 2. deneme sonuçlarından ÖNCE yazıldı)
1. deneme tutmadı (kilitli 6 sembol Y3: 0/6 artı, ortalama yıllık log −0,93; al-tut −0,72). Teşhis: eğitim yılları (Y1, Y2)
boğa piyasası → ajan net long eğilimi ezberledi (ort. pozisyon +0,2 … +0,3); Y3 düşüş yılında çöktü.
**2. deneme (tek deneme, ayar araması yok):** aynı ayar (15 dk karar, gizli 32, yapı yok, l2 1e-2, 130 epok) ve
- ayna veri: her eğitim dizisinin baş aşağı çevrilmiş kopyası da eklenir (yönlü özelliklerin işareti çevrilir, tepe↔dip ve
  üst↔alt fitil yer değiştirir, getiri −R/(1+R)) → net long/short eğilimi öğrenilemez, yalnız zamanlama öğrenilebilir;
- ileri yürüyüş: Y3'ün her ayı için son 12 ayla (BTC+ETH+SOL + aynaları) yeniden eğitim, 2 tohum ortalaması; o ay işlem.
Ölçüt aynı (kilitli 6 sembol Y3). İki deneme yapıldığı için kanıt eşiği daha yüksek sayılır.
