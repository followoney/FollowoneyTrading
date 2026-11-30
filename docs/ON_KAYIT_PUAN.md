# Ön kayıt: Trend Puanı formülü (2026-11-22; yeni coinlerin verisi İNDİRİLMEDEN yazıldı)

Kaynak: §20 bar dili atlası (9 coin, iki dönem). Puanlar atlasın 4H/1D bulgularından türetildi ve SABİT.
Trend yönü s (+1 / −1); düşüşte her şey aynalanır (tepe ↔ dip). Fibonacci derinliği: önceki mumun tepesi 0, dibi 1.

Her mum kapanışında puan p:
- Önceki mum UYARI değilse (iki mum, X = şimdiki, P = önceki):
  X kapanış > P tepesi → +1 · derinlik 0–0,382 → +0,5 · 0,382–0,705 → 0 · 0,705–1 → −0,5 · X kapanış < P dibi → −1 (UYARI)
- Önceki mum UYARI ise (üç mum, A = iki önceki, B = uyarı mumu, C = şimdiki):
  C kapanış < B dibi → −2 · < B kapanışı → −1 · B kapanışı–B tepesi → 0 · > B tepesi → +1, ayrıca C tepesi > A tepesi → +1 daha
Trend puanı S = son 4 mumun p toplamı (yalnız mevcut trend süresince). S ≤ −θ → trend döner, S sıfırlanır.
Başlangıç: kapanış önceki tepenin üstünde → +1, dibinin altında → −1.
Türevler: θ = 2, 3, 4 (θ 3 = "uyarı + C < B dibi" tek başına dönüş).

Kesin sınav: HİÇ kullanılmamış 10 coin — LTC, DOT, TRX, ATOM, ETC, BCH, NEAR, FIL, UNI, XLM (Binance vadeli 1 saat → 4H;
spot günlük → 1D), 2020-01..2026-10 (her coinin listelendiği tarihten). Ayrıca 2020–23 ve 2023–26 ayrı raporlanır.
Kıyas: 20 mum ortalaması, al-tut, 4 haftalık momentum (1D 28 gün, 4H 168 mum; §12 H3'ün aynısı, boyutsuz).
Ölçüt (4H ve 1D ayrı, tüm dönem): her zaman içeride Sharpe > 0,5 VE 20 mum ortalamasından yüksek VE en az 6/10 coin artı;
ek olarak long/nakit Sharpe > al-tut Sharpe. 3 türev × 2 zaman dilimi = 6 sınama. Ücret: pozisyon değişimi başına 6 bp.

## EK — gecikme ve yatay piyasa optimizasyonu (2026-11-22, ölçüm ÖNCESİ)
Kullanıcının gözlemi: sinyaller dönüşten birkaç mum sonra geliyor; yatayda çok sahte sinyal var.
Gerçek dönüş noktaları (yalnız ÖLÇÜM için, geriye bakarak): 3 × ATR(14) geri dönüşlü zigzag; dönüş mumu = salınım ucu.
Ölçüler: gecikme = salınım ucundan o yöndeki ilk sinyale kadar mum (bacak içinde); kaçırma = bacak bitene kadar sinyal yok;
sahte = 8 mum içinde ters sinyalle geri dönen sinyal oranı; 200 mumda sinyal; ücret sonrası her zaman içeride / long-nakit Sharpe.
Türevler: V0 eşik 3 (şimdiki) · V1 eşik 2 · V2 eşik 3 + verimlilik süzgeci · V3 eşik 2 + verimlilik süzgeci.
Verimlilik oranı ER(14) = |kapanış − 14 mum önceki kapanış| / son 14 kapanış farkının mutlak toplamı; süzgeç: ER < 0,3 iken
dönüşe izin verilmez (puan bekler, ER yükselince döner). Ayrıca "erken uyarı" (trend içindeki ilk uyarı mumu) ayrı ölçülür:
gerçek dönüşe gecikmesi ve 3 mum içinde dönüşe varma oranı.
Zaman dilimi ve veri: 30m ve 1H — 9 geliştirme coini 2023-11..2026-10; 4H — 19 coin (9 + 10 yeni) 2020-01..2026-10.

## EK 2 — yapı süzgeci (2026-11-22, ölçüm ÖNCESİ)
Kullanıcı: hızlı ayarda (eşik 1, pencere 1) ilk sinyaller dönüşü yakalıyor; trend içindeki ara sinyaller piyasa yapısıyla ayıklansın.
Kural: hızlı Trend Puanı (eşik 1, pencere 1) durumu f. Gösterilen durum o:
- o = +1 iken satışa dönüş için f = −1 VE kapanış < referans dip. Referans dip = o yükselişe döndükten sonra onaylanan EN SON pivot dip
  (HL; k mum sol/sağ, kesin); hiç yoksa dönüşten bu yana en düşük dip (eski dip).
- o = −1 iken aynası (referans tepe = düşüşe dönüşten sonraki en son pivot tepe (LH); yoksa dönüşten bu yana en yüksek tepe).
Türevler: k = 2, 3, 5. Kıyas: hızlı 1,1 süzgeçsiz; eşik 3 / pencere 4 (önceki varsayılan).
Ölçüler §22 ile aynı (3 × ATR zigzag gerçek dönüşler; gecikme, kaçırma, 8 mumda sahte, 200 mumda sinyal, ücret sonrası Sharpe).
Veri: 30m / 1H 9 geliştirme coini 2023-11..2026-10; 4H ve 1D 19 coin 2020-01..2026-10.

## EK 3 — "bir mum önce" tetik atomları (2026-11-22, ölçüm ÖNCESİ)
1,1 ayarında Trend Puanı tek atoma iner: yükselişte kapanış < önceki dip (düşüşte kapanış > önceki tepe) → dönüş.
Sinyali bir mum geriye ÇİZMEK geleceğe bakmaktır (canlıda yine bir mum sonra çıkar) → yapılmaz. Bunun yerine bir mum önce var olan atomlar
(her biri R0'a EK tetik; düşüşte aynası):
- R0 1,1 (kapanış < önceki dip)
- R1 derin kapanış: kapanış önceki mumun 0,705–1 bölgesinde (= Trend Puanı eşik 0,5, pencere 1)
- R2 kırmızı kapanış: kapanış < önceki kapanış
- R3 ret mumu: tepe > önceki tepe VE kapanış kendi aralığının alt üçte birinde
Ölçüler: R0 dönüşlerinin yüzde kaçında aday aynı yöne 1 mum ÖNCE dönmüştü (öncülük); §22 ölçüleri (3 × ATR zigzag gecikme,
kaçırma, 8 mumda sahte, 200 mumda sinyal, ücret sonrası Sharpe). 30m / 1H 9 coin 2023-11..2026-10; 4H / 1D 19 coin 2020-01..2026-10.
