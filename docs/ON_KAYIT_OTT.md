# Ön kayıt: Bar Yapısı OTT (2026-11-22, test ÖNCESİ)

Kullanıcının istediği: HH/HL – LH/LL – EQ (yatay) yapısını TEPE-DİP yerine her MUMUN yüksek/düşük değerine uygulamak ve OTT'nin
(Optimized Trend Tracker, Anıl Özekşi) sahte salınım yumuşatmasını bu yapıya eklemek.

OTT'nin yumuşatma mantığı (incelenen Pine v4 kodu):
1. VAR (uyarlanır ortalama, VIDYA): α = 2/(uzunluk+1); her mumda α·|CMO9|·kaynak + (1 − α·|CMO9|)·VAR_önceki.
   CMO9 = 9 mumluk (yukarı − aşağı) / (yukarı + aşağı). Kararsız piyasada |CMO| ≈ 0 → çizgi donar.
2. Yüzde bant: uzunStop = VAR·(1 − %p) yalnız yukarı ilerler; kısaStop = VAR·(1 + %p) yalnız aşağı ilerler (cırcır).
3. Yön: VAR önceki kısaStop'u geçerse +1, önceki uzunStop'un altına inerse −1 (histerezis).
   OTT = MT·(1 ± p/200). Sinyal: VAR > OTT → long, değilse short. (Koddaki vwap parametresi kullanılmıyor.)

Türevler (uzunluk 2; p zaman dilimine göre ölçeklenir: p = 1,4 × √(dakika / 1440) → 1D %1,4, 4H %0,57, 1H %0,29,
15m %0,14, 5m %0,08):
- T1 OTT orijinal: CMO kapanış farklarından.
- T2 Bar Yapısı OTT: CMO bar yapısından — yukarı = (Δtepe + Δdip) yalnız HH ve HL birlikteyse; aşağı = −(Δtepe + Δdip) yalnız
  LH ve LL birlikteyse; iç / dış / karışık mumlar (yatay) = 0. Kaynak kapanış.
- T3 Bar Yapısı OTT, bant × 2.
- T4 Ham bar yapısı: HH+HL mumundan sonra +1, LH+LL mumundan sonra −1, yatay mumlar yönü değiştirmez (yumuşatmasız).
Ölçüm ve ölçüt `docs/ON_KAYIT_BARTREND.md` ile aynı: 9 sembol; geliştirme 2023-11..2026-10 (5m–1D), kesin sınav 2020-01..2023-10
(1H, 4H, 1D). Ölçüt (her türev ve zaman dilimi): her-zaman-içeride birleşik Sharpe > 0,5, 20 mum ortalama kıyasından yüksek,
en az 5/9 sembolde artı. 4 türev × 3 zaman dilimi = 12 sınama; tek tek geçen kıl payı sonuçlar kanıt sayılmaz.
