# Emir Akışı → Fiyat: Birleşik Defter, Kademe Hücreleri ve Pekiştirmeli Öğrenme

Tarih: 2026-12-01 · Kod: `aggr/defter/` (servis), `arastirma/orderflow/` (tekrar oynatma, deney) · Testler: `testler/defter.test.mjs`

## 0. Amaç ve ilke

Hücrelerin emir akışının fiyata etkisini öğrenmesi ve sağlıklı trendleri daha doğru göstermesi hedefleniyor. Sıra
bilerek şöyle kuruldu:

1. **Veri sağlığı:** her borsanın defteri kanıtlanabilir biçimde doğru olmalı. Yanlış defterden öğrenilen her şey yanlıştır.
2. **Küçük sınamalar:** önce bilinen sonuçların yeniden üretilmesi, sonra öngörü, en son pekiştirme.
3. **Kanıt:** her iddia ön-kayıtlı (geleceği görmeyen) ölçümle desteklenir; çakışan ufuklar için etkin örneklem düzeltilir.

## 1. Birleşik defter (veri katmanı)

aggr.trade'in BTC için desteklediği 27 borsa bağlandı: 22 CEX, 5 DEX. BitMEX ve Deribit bu ağdan erişilemiyor;
SSL bağlantısı kurulamıyor, servis yeniden denemeye devam ediyor.

| Mod | Borsalar | Doğruluk denetimi |
|---|---|---|
| **Artımlı** (anlık görüntü + her değişiklik) | Binance vadeli/spot, Bybit vadeli/spot, OKX vadeli/spot, Coinbase, Kraken spot, Bitfinex, Bitget, WhiteBIT, dYdX (+ BitMEX, Deribit) | Sıra zinciri (Binance U/u/pu, OKX seqId, Bybit u, Bitget pseq, Deribit change_id); sağlama toplamı (Kraken CRC32) |
| **Anlık** (her mesaj ilk N seviye) | Crypto.com, Bitstamp, BingX, Bitunix, Hyperliquid, Aster | Ardışık görüntü farkı; yalnız iki görüntünün ortak ufkunda olay sayılır |
| **REST** (2–3 sn) | Gate, HTX, KuCoin, MEXC, Kraken vadeli, Paradex, Lighter | Aynı. Hızlı ekle-çek olaylarını kaçırır; bu sınır bilinçli olarak kabul edildi |

**Kanıtlar (2026-12-01, canlı):**

| Sınama | Sonuç |
|---|---|
| Akış defteri ↔ aynı anda alınan REST (ilk 20 seviye) | Binance vadeli %98, Binance spot %100, Bybit vadeli %100, OKX vadeli %100, Bybit spot %85, OKX spot %88, Coinbase %83 |
| Kraken akış defteri ↔ Kraken'in kendi CRC32 sağlaması | **4 579 / 4 579** tuttu (REST %38 eşleşti: REST'in kendisi geride) |
| Bitget akış en iyi fiyatı ↔ Bitget en iyi fiyat kanalı | 296 / 307 aynı; farkların hepsi 60–80 ms zamanlama |
| Sıra boşluğu / çapraz defter (45 sn yoklama) | 0 / 0 |
| Kontrat çevirisi | OKX ×0,01; Gate ×0,0001; HTX ×0,001; KuCoin ×0,001; MEXC ×0,0001; Deribit ve BitMEX dolar/fiyat. Birleşik fark tablosunda bütün borsalar ±12 bp içinde |

**Birleşik merdiven.**

- Her borsa kendi orta fiyatına göre bp kutularına yerleşir. Böylece vadeli–spot bazı ve USD–USDT farkı defteri kaydırmaz.
- Birleşik orta fiyat, taze borsaların medyanıdır. Medyandan 50 bp'den fazla sapan borsa dışarıda kalır.

**Başarım.**

- İlk sürüm ~10 dakika sonra işlemciye yetişemedi: 1 GB bellek, %70 çekirdek, çoğu borsa bayatladı.
- Düzeltmeler: Kraken vadeli seviye başına mesaj akışından REST'e alındı; en iyi fiyat denetimi 200 ms'ye seyreltildi; ±%3 dışındaki seviyeler budandı; kayıt kuyruğuna sınır kondu.
- Sonuç: 143 MB bellek, olay döngüsü gecikmesi ~19 ms.

## 2. Kademe hücreleri: emir olaylarının matematiği

L2 defterde bir borsanın p fiyatlı seviyesinin miktarı q_t(p) olsun. Her değişiklik Δ = q_t − q_{t−}, aynı fiyattaki
işlem kredisi C ile eşlenir (Ayirici, `aggr/defter/kitap.mjs`):

| Durum | Olay | Biyolojik karşılık |
|---|---|---|
| Δ > 0 | **ekleme** = Δ | doğum |
| Δ < 0 | **dolum** = min(−Δ, C), **iptal** = −Δ − dolum | fagositoz / apoptoz |
| 2 sn içinde eklenmiş, hiç dolmamış miktarın iptali | **hayalet** | titreyen, güvenilmez hücre |
| İşlem oldu ama seviye 1,5 sn içinde azalmadı (yalnız artımlı akışta) | **yenilenme** = kalan C | gizli/buzdağı likidite |

Bu ayrıştırmanın kökü Cont, Kukanov ve Stoikov'un (2014) emir defteri olayları ile fiyat değişimi arasındaki doğrusal
ilişkisidir. Çok kademeli genelleme Xu, Gould ve Howison'dandır (2018).

**L2'nin sınırı (dürüst):**

- Tek tek emirleri göremez.
- Aynı anda aynı seviyede yapılan ekleme ve iptal yalnız net fark olarak görünür; sayılar alt sınırdır.
- "Her emre bir hücre" ancak L3 akışıyla mümkündür; adaylar Bitstamp `live_orders` ve Lighter'ın emir listesi (§6).

**İlk gözlem (2 dk, 25 borsa):** 373 bin ekleme, 366 bin iptal; iptallerin %77'si hayalet; yalnız 6 bin dolum.
Defterdeki hareketin ezici çoğunluğu algoritmaların teklif güncellemesidir. İşleme dönüşen likidite binde bir
mertebesindedir. Bu oranın kendisi bir bilgidir: gerçek niyet, yerinde duran ve dolan seviyelerdedir.

## 3. Özellikler (her biri bir "duyu"), hacim saatinde

Örnekleme saatle değil **hacimle** yapılır: birleşik işlem hacmi her 2 BTC arttığında bir satır. Ané ve Geman (2000)
hacim ya da işlem saatinde getirilerin daha düzgün dağıldığını gösterir. Bir fiyat grafiğinin "sonsuz" olması burada
sabit zaman aralığının hiç kullanılmaması demektir.

| Özellik | Tanım (aralık içinde) | Kaynak |
|---|---|---|
| akış | (alış − satış saldırgan hacmi) / toplam | Kyle 1985; Hasbrouck 1991 |
| balina | ≥ 100 bin $ işlemlerin işaretli hacmi | — |
| tasfiye | işaretli zorunlu kapanış hacmi | — |
| ofi_0_2, ofi_2_10, ofi_10_50 | Σ alış(ekle − iptal − dolum) − Σ satış(ekle − iptal − dolum), kademe bandında | Cont et al. 2014; Xu et al. 2018 |
| iptal_yakın | (satış iptali − alış iptali) / toplam, 0–10 bp | — |
| hayalet | (alış hayaleti − satış hayaleti) / toplam | — |
| yenile | (alış gizli likiditesi − satış gizli likiditesi) / toplam | — |
| derinlik_0_5, derinlik_5_25 | (alış − satış)/(alış + satış), birleşik defter | Gould et al. 2013 |
| i0 | en yakın 1 bp'deki dengesizlik: mikrofiyatın girdisi | Stoikov 2018 |
| momentum, oynaklık | son 20 BTC'lik değişim, son 20 satırın \|Δ\| ortalaması | — |

## 4. Öğrenme çerçevesi

**Ön-kayıtlı değerlendirme.**

- Her tahmin, yalnız sonucu tamamen bilinen geçmiş satırlarla eğitilen modelle yapılır. Koşul: j < i ve V_j + H ≤ V_i.
- İlk %25 ısınmadır.
- Ufuklar örnekleme adımının H/2 katı çakıştığı için etkin örneklem n·2/H alınır; t-istatistikleri buna göre verilir.

**Pekiştirmeli öğrenme: neden ve nasıl.**

- *Dürüst not:* yalnız yön tahmini için, sonucun tamamı görüldüğünden, gözetimli öğrenme pekiştirmeden daha verimlidir
  (ödülle öğrenme, aynı bilginin bir kısmını atar).
- Pekiştirmenin gerçek katkısı iki yerdedir:
  1. **Sabit ufuk yok (TD(λ), Sutton 1988).** Hücre, hacim zamanında iskontolu sonsuz toplamı öğrenir:
     V(s_t) ≈ E[Σ_k γ^k r_{t+k+1}], γ = e^{−ΔV/τ}. Ardışık tahminlerden kendini düzeltir (bootstrapping).
     Farklı τ'lu hücreler farklı zaman ölçeklerini taşır; beyindeki dopamin nöronlarının çok ölçekli değer kodlamasına
     benzer (Dabney et al. 2020).
  2. **Eylem seçimi (bağlamsal kumar makinesi; Li et al. 2010).** Asistan hücre "yukarı / aşağı / bekle"
     eylemlerinden birini seçer. Ödül = işaretli getiri − eşik; "bekle" 0'dır. Böylece hücre yalnız işe yaradığı anlarda
     konuşmayı öğrenir.

**Tuzaklar ve önlemler:**

- Sızıntı: geleceği görmeme kuralı kodda zorlanır.
- Çakışma: etkin n ile düzeltilir.
- Rejim kayması: kısa kayıt tek bir rejimdir; sonuçlar genellenmez.
- Çoklu sınama: dört grup × üç ufuk.

## 5. Sonuçlar

Kayıt: `veri/defter_kayit/kayit_2026-12-01T12-58-34.jsonl.gz` · 45 dk · 22.225.408 ham satır · 36.183 BTC birleşik işlem · 14.428 satır (2 BTC adım). Hesap 205 sn. Ayrıntı: `sonuclar/deney1.json`.

### E1 · Eşzamanlı açıklama (veri sağlığı)

| Pencere | n | R² (hepsi) | R² akış | R² ofi 0–2 | R² ofi 2–10 | R² ofi 10–50 |
|---|---|---|---|---|---|---|
| 2 BTC | 14427 | **0.13** | 0.03 | 0.03 | 0.05 | 0.05 |
| 20 BTC | 1442 | **0.49** | 0.27 | 0.14 | 0.28 | 0.21 |
| 100 BTC | 288 | **0.68** | 0.42 | 0.15 | 0.50 | 0.38 |

Pencere büyüdükçe açıklanan pay artıyor: 100 BTC'de %68. Bu, Cont et al. (2014) ile uyumlu: emir akışı, aynı aralıktaki fiyat değişiminin büyük kısmını açıklar. En çok açıklayan bant 2–10 bp. Veri hattı gerçek bir fiyat oluşum ilişkisi yakalıyor.

### E2 · Ön-kayıtlı yön öngörüsü (IC = tahmin ile gerçekleşen arası korelasyon; t etkin örneklemle)

**Referans seçimi yapaylığı.** Birleşik medyanın hızlı borsaları ~1 adım geriden izlediği görüldü: corr(birleşik_t, hızlı_t−1) = 0.20. Bu yüzden asıl sınama yalnız Binance vadeli orta fiyatıyla yapıldı.

| Hedef (bütün özellikler, G3) | 10 BTC (~0,75 sn) | 50 BTC (~4 sn) | 200 BTC (~15 sn) |
|---|---|---|---|
| Birleşik medyan | IC 0.47 (t 24.4), isabet %75 | IC 0.40 (t 9.1), isabet %68 | IC 0.16 (t 1.7), isabet %60 |
| Hızlı borsaların medyanı | IC 0.47 (t 25.0), isabet %76 | IC 0.34 (t 7.4), isabet %64 | IC 0.11 (t 1.2), isabet %58 |
| Binance vadeli | IC 0.40 (t 20.4), isabet %77 | IC 0.27 (t 5.9), isabet %61 | IC 0.07 (t 0.7), isabet %56 |
| Binance, ilk 4 BTC atılınca | IC 0.25 (t 12.0), isabet %68 | IC 0.17 (t 3.6), isabet %57 | IC 0.01 (t 0.1), isabet %55 |
| Binance, ilk 20 BTC atılınca | IC 0.04 (t 1.9), isabet %53 | IC 0.04 (t 0.8), isabet %50 | IC -0.06 (t -0.6), isabet %54 |

**Özellik grupları (Binance vadeli, 10 BTC):**

| Grup | IC | isabet |
|---|---|---|
| G0 momentum | 0.130 | %61 |
| G1 + işlem akışı | 0.356 | %75 |
| G2 + kademe olayları (OFI, iptal, hayalet, yenilenme) | 0.367 | %76 |
| G3 + derinlik ve mikrofiyat dengesizliği | 0.403 | %77 |

### E3 · Pekiştirmeli hücreler

| Hücre | IC (gerçekleşen iskontolu getiriyle) | t |
|---|---|---|
| TD(λ) τ=20 BTC | 0.49 | 18.3 |
| TD(λ) τ=100 BTC | 0.30 | 4.6 |

| Asistan eşiği | konuştuğu pay | ödül/karar (eşik düşülmüş) |
|---|---|---|
| eşik 0.5 bp | %50 | 0.22 bp |
| eşik 1 bp | %10 | 0.07 bp |
| eşik 2 bp | %0 | — |
| eşik 4 bp | %0 | — |

### E4 · Hücre organellerinin ablasyonu (`ablasyon.mjs`, ayrıntı: `aggr/hucre/ANATOMI.md` §6)

| Varyant | karne ‰ | IC_öt (ilk 20 BTC atılarak) |
|---|---|---|
| tam hücre | 16.52 | −0.089 |
| tek organel çıkarılmış (7 varyant) | 16.59 – 18.69 | −0.073 – −0.092 |
| öğrenme yok | 9.18 | −0.026 |
| çıplak (organelsiz) | 26.57 | −0.058 |

- Hiçbir organel karneyi artırmıyor.
- Öteleme sonrası IC her yerde ≤ 0.
- Hücre durumları (YUKARI/AŞAĞI/DENGE/SAKİN) sonraki getiriyi ayırmıyor; EMİLİM gerçek veride hiç oluşmadı.
- Pozitif karne, E2'de görülen gecikme bileşeninden geliyor.

### Dürüst okuma

1. **Veri sağlıklı.** Emir akışı aynı anda olan fiyat değişiminin %13'ünü (2 BTC) ile %68'ini (100 BTC) açıklıyor. Literatürle uyumlu.
2. **Öngörü gerçek ama çok kısa ömürlü.**
   - Binance vadeli hedefinde 10 BTC (~0,75 sn) ufukta isabet %77, IC 0,40.
   - İlk ~0,3 saniye atılınca IC 0,25'e düşüyor; ilk ~1,5 saniye atılınca sıfıra iniyor.
   - Yani akış, olmakta olan hareketin son saniyesini yakalıyor: kuyruk tükenmesi, ve işlem akışının defter akışından önce gelmesi.
   - 1,5 saniyeden uzun ufukta bu 45 dakikada **yön öngörüsü yok**.
3. **Kademe olayları yön için az şey ekliyor.** Ekleme, iptal, hayalet ve yenilenme, işlem akışının üstüne IC'yi 0,356'dan 0,367'ye çıkarıyor. Asıl artış derinlik ve mikrofiyat dengesizliğinden geliyor (0,403).
4. **Pekiştirmeli hücreler öğreniyor**, ama öğrendikleri de aynı kısa ömürlü bileşen. τ = 20 BTC'de IC 0,49; τ = 100 BTC'de 0,30.
5. **Asistan katmanı** eşik 0,5 bp iken kararların yarısında konuşuyor; eşik düşülünce kararda ~0,2 bp kazanç bırakıyor. Bu, en ucuz işlem maliyetinin (4–10 bp) çok altında. Ticari bir fırsat değil.
6. **Sağlıklı trend için sonuç.**
   - Dakikalar ölçeğindeki bir trendi emir akışından önceden kestirmek bu veride mümkün görünmüyor.
   - Emir akışının gücü betimseldir: hareketi kimin, hangi kademede, ne kadar gerçek likiditeyle taşıdığını gösterir.
   - Bu yüzden "sağlıklı trend" göstergesi, hareketin akış ve derinlikle desteklenip desteklenmediğini ölçmeli; bir yön tahmini gibi sunulmamalı.
7. **Sınırlar.** Tek 45 dakika ve tek rejim. BitMEX ve Deribit yok. REST borsaları hızlı ekle-çek olaylarını kaçırıyor. Sonuçların uzun kayıtla yinelenmesi gerekir (§6, adım 1–2).


## 6. Sonraki adımlar (her biri bir öncekinin kanıtına bağlı)

| Adım | Ne | Kabul ölçütü |
|---|---|---|
| 1 | 24–72 saat kesintisiz birleşik defter kaydı (farklı rejimler) | Servis bayatlamadan çalışır; kayıp satır = 0 |
| 2 | E2'yi uzun kayıtta yinele; özellik grubu ablasyonu | Defter akışı grubu, işlem grubuna göre IC'yi anlamlı artırır (t > 3, etkin n ile) |
| 3 | L3 hücreleri: Bitstamp `live_orders`, Lighter emir listesi → gerçekten "her emre bir hücre" (ömür, iptal oranı, dolum olasılığı) | Emir ömrü dağılımı ve hayalet oranı, L2 tahminiyle karşılaştırılır |
| 4 | Hawkes yoğunlukları (Bacry et al. 2015): ekleme/iptal/işlem kendini uyaran süreçler | Yoğunluk özellikleri öngörüye katkı yapar mı (ablasyon) |
| 5 | Kuyruk tepki modeli (Huang, Lehalle, Rosenbaum 2015): en iyi seviyede kuyruk tükenme olasılığı | Tükenme olasılığı yönü öngörür mü |
| 6 | Hücreler: TD(λ) değerini ve eylem katmanını canlı Organizma çekirdeğine taşı (öğrenen hücrenin girdisi birleşik defter) | Canlı ön-kayıtlı karne pozitif ve kararlı |

## Kaynaklar (DOI'ler Crossref ile doğrulandı; `arastirma/living_market/kaynak_dogrulama.json`)

- Cont, Kukanov, Stoikov (2014) The Price Impact of Order Book Events. J. Financial Econometrics · 10.1093/jjfinec/nbt003
- Xu, Gould, Howison (2018) Multi-Level Order-Flow Imbalance in a Limit Order Book. Market Microstructure and Liquidity · 10.1142/S2382626619500114
- Stoikov (2018) The micro-price. Quantitative Finance · 10.1080/14697688.2018.1489139
- Huang, Lehalle, Rosenbaum (2015) The Queue-Reactive Model. JASA · 10.1080/01621459.2014.982278
- Bouchaud, Gefen, Potters, Wyart (2004) Fluctuations and response in financial markets. Quantitative Finance · 10.1080/14697680400000022
- Tóth et al. (2011) Anomalous Price Impact and the Critical Nature of Liquidity. Phys. Rev. X · 10.1103/PhysRevX.1.021006
- Kyle (1985) Continuous Auctions and Insider Trading. Econometrica · 10.2307/1913210
- Glosten, Milgrom (1985) J. Financial Economics · 10.1016/0304-405X(85)90044-3
- Hasbrouck (1991) Measuring the Information Content of Stock Trades. J. Finance · 10.1111/j.1540-6261.1991.tb03749.x
- Gould et al. (2013) Limit order books. Quantitative Finance · 10.1080/14697688.2013.803148
- Hawkes (1971) Biometrika · 10.1093/biomet/58.1.83; Bacry, Mastromatteo, Muzy (2015) Hawkes Processes in Finance · 10.1142/S2382626615500057
- Sirignano, Cont (2019) Universal features of price formation. Quantitative Finance · 10.1080/14697688.2019.1622295
- Zhang, Zohren, Roberts (2019) DeepLOB. IEEE TSP · 10.1109/TSP.2019.2907260
- Kolm, Turiel, Westray (2023) Deep order flow imbalance. Mathematical Finance · 10.1111/mafi.12413
- Ané, Geman (2000) Order Flow, Transaction Clock, and Normality of Asset Returns. J. Finance · 10.1111/0022-1082.00286
- Sutton (1988) TD learning · 10.1007/BF00115009; Watkins, Dayan (1992) Q-learning · 10.1007/BF00992698
- Li, Chu, Langford, Schapire (2010) Contextual bandit (LinUCB). WWW · 10.1145/1772690.1772758
- Dabney et al. (2020) A distributional code for value in dopamine-based RL. Nature · 10.1038/s41586-019-1924-6
- Epps (1979) Comovements in stock prices in the very short run. JASA 74(366) (DOI doğrulanamadı)
