# Ön kayıt: Kırılım Sinyali + sinyal azaltan filtreler (2026-11-22, ölçüm ÖNCESİ yazıldı)

## Temel kural (kullanıcının kuralı)
- LONG adayı: kapanış > önceki mumun kapanışı VE > önceki mumun tepesi.
- SHORT adayı: kapanış < önceki mumun kapanışı VE < önceki mumun dibi.
- Not: tepe her zaman kapanışın üstünde ya da ona eşit olduğu için "tepenin üstünde kapanış" zaten "kapanışın üstünde" demektir;
  kural pratikte "kapanış önceki tepenin üstünde / dibinin altında" kuralıdır (Trend Puanı 1,1 ve erken_tetik 'standart' ile aynı).
- Yön değişince ok (sinyal), aynı yönde tekrar kırılım = "trend devam" işareti.
- Filtreli sürümde yön yalnız filtreden GEÇEN aday ile değişir; geçemeyen aday yok sayılır (sonraki mumlarda yeni aday beklenir).

## Filtreler (her biri tek başına; parametreler SABİT, ayarlanmayacak)
Aday mum i, yön y; ATR = son 14 mumun ortalama boyu (ilk mumlarda birikerek; replay/erken_tetik.mjs atrDizi ile aynı).
- F1 güçlü kapanış: sinyal mumu kendi boyunun dış üçte birinde kapanır (long: (kapanış − dip) / boy ≥ 2/3; short aynası).
- F2 net kırılım: kapanış önceki tepeyi (dibi) en az 0,25 × ATR (bir önceki mumdaki ATR) kadar geçer.
- F3 hacim: sinyal mumunun hacmi önceki 20 mumun ortalama hacminden büyük.
- F4 üç mum kırılımı: kapanış önceki 3 mumun en yüksek tepesinin üstünde (short: en düşük dibinin altında).
- F5 yatay piyasa kilidi: ER(14) ≥ 0,30 (ER = |kapanış − 14 mum önceki kapanış| / son 14 kapanış farkının mutlak toplamı).
- F6 dönüş noktası: short için son 20 mumun en yüksek tepesi son 5 mum içinde oluşmuş olmalı, YA DA kapanış önceki 20 mumun
  en düşük dibinin altında (takılı kalmayı önleyen yedek). Long aynası.
- F7 onay mumu: aday mumdan SONRAKİ mum da kırılan seviyenin ötesinde kapanırsa sinyal o mumda verilir (yapısı gereği 1 mum geç).
- F8 büyük resim: long yalnız kapanış son 50 mumun (en yüksek + en düşük) / 2 orta çizgisinin üstündeyken; short altındayken.

## Ölçüm (gerçek dönüş noktaları yalnız PUANLAMA için geriye bakarak bulunur, sinyal üretiminde kullanılmaz)
Gerçek hareket: 3 × ATR(14) geri dönüşlü zigzag bacağı (en az 6 mum).
- 200 mumda sinyal sayısı.
- Doğru sinyal payı: bir gerçek hareketi yakalayan oklar / tüm oklar (her hareketi en fazla bir ok yakalar).
- Kaçan hareket: bacak boyunca hiç doğru yöne dönmeyen bacak oranı.
- Gecikme: dönüş noktasından doğru yöne geçişe kadar mum (medyan).
- Kaçırılan pay: yakalayan okun kapanışında hareketin yüzde kaçı zaten gitmişti (medyan).
- Sahte: 8 mum içinde ters okla geri dönen ok oranı.
- Para: pozisyon değişimi başına 6 bp maliyet sonrası her zaman içeride ve long/nakit Sharpe (al-tut kıyas).

## Veri
- Geliştirme: 9 coin (BTC, ETH, SOL, XRP, DOGE, BNB, ADA, LINK, AVAX), 2023-11..2026-10; 30m, 1H, 4H, 1D.
- Sınav (seçim burada YAPILMAZ): aynı 9 coin 2020-01..2023-10 + hiç kullanılmamış 10 coin (LTC, DOT, TRX, ATOM, ETC, BCH,
  NEAR, FIL, UNI, XLM) 2020-01..2026-10; 1H, 4H, 1D (30m arşivde yok).

## Karar ölçütü (geliştirme verisinde, 30m ve 1H ayrı ayrı; ikisinde de geçmeli)
Bir filtre "işe yarar" sayılır, temele göre:
1. sinyal sayısı en az %30 azalır,
2. doğru sinyal payı en az %25 (göreli) artar,
3. kaçan hareket ≤ %5,
4. medyan gecikme en fazla 1 mum artar,
5. medyan kaçırılan pay en fazla 10 puan artar.
İşe yarayanlar doğru sinyal payına göre sıralanır; en iyi ikisi VE ile birleştirilir ve birleşim ile tekli filtreler sınav
verisinde TEK SEFER ölçülür. Hiçbiri geçmezse bu açıkça yazılır.
Para ölçütü ayrı: "para kazandırır" = maliyet sonrası her zaman içeride Sharpe > 0 hem geliştirmede hem sınavda.
