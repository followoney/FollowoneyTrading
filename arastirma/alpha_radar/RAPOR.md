**Hüküm: Ön kayıtlı ölçütle iyileştirme bulunamadı. Radar primitifleri (CFAR, M-of-N, SPRT, gizli Markov, uyumlu süzgeç, Hawkes) mevcut K1 kuralına bir şey katmadı; K1'in kendisi hiç görülmemiş zincir üstü Alpha coinlerinde tabanın 3,5 katı isabet verdi, ama kâğıttaki kazancın tamamı günde 10 bin doların altında işlem gören coinlerden geliyor.**

# Alpha Radar · Rapor

Tarih: 2026-12-16 · dal: `alpha-radar` · ön kayıt: [`ON_KAYIT.md`](ON_KAYIT.md) · mevcut sistem: [`DURUM.md`](DURUM.md) · plan: [`PLAN.md`](PLAN.md)
· ham sonuçlar: [`sonuc/`](sonuc/) · grafikler: [`gorseller/`](gorseller/)

![Tek sınav özeti](gorseller/01_hukum_ozeti.png)

## 1. Özet

1. **Radar primitifleri işe yaramadı.** On bir primitifin onu kodlandı ve doğrulamada (2026-01 → 05) sınandı. Tek başına hiçbiri K1'i
   güvenilir biçimde geçemedi; modele eklendiklerinde sonucu bozdular (zincir üstünde doğrulama AUC'si 0,733'ten 0,659'a düştü).
   Öğrenmede iyi görünüp doğrulamada çöken şey yine "daha çok iz" oldu.
2. **K1 zincir üstünde beklenenden iyi tuttu.** Geliştirme sırasında hiç bakılmayan 84 coinde (2026-01-01 →): 314 sinyal, 14 günde ×2
   %20,1, taban %5,69, yani **3,53 kat** (mühürlü eşik 2,5). E işlemi ortalaması +%8,1, haftaya öbekli t 2,28. Rastgele seçim dört boş
   modelde de bunu yakalayamadı (p < 0,004).
3. **En iyi aday yeni bir şey değil, eski taban izlerin zincir üstü veride yeniden öğrenilmiş hali** (v3 ailesi, 25 iz, lojistik; raporda
   "Aday 3"). Görülmemiş coinlerde 61 sinyal, ×2 %34,4 (**6,05 kat**), E +%21,9, t 2,29. Ama bu ön kaydın asıl adayı değil, sınavdan
   önce eklenen ikincil adaydır; düşen bıçağı K1'den fazladır (%34'e karşı %25); 1 saat gecikmeli girişte t 1,56'ya iner.
4. **Kâğıttaki kazanç alınamayacak kadar sığ coinlerde.** Zincir üstü evrendeki saatlerin yarısında coinin günlük hacmi 1.100 doların
   altında. Günde 10 bin dolar üstü işlem gören coinlerle sınırlanınca K1'in de Aday 3'ün de E işlemi üç ayrı kümede sıfırın altında
   ya da örnek çok küçük (bölüm 5.4). Bu, sonucun en önemli sınırıdır.
5. **Vadelisi olan Alpha coinlerinde kâr kanıtı yok.** İsabet tabanın 4–5,5 katı, ama E işlemi sıfıra yakın (K1 −%2,1; aday +%2,5,
   t 0,14) ve "aynı coin, rastgele saat" boş modeli geçilemedi (p 0,06). Kurallar iyi coini buluyor, zamanı bulamıyor.
6. **Vadeliden zincir üstüne aktarım çalışmadı.** Vadeli kontratlarda öğrenilen model, zincir üstü coinlerde tabanın 1,6 katında kaldı
   ve E işlemi eksi çıktı.
7. **Taze dönem (2026-11-16 →) kötü ve küçük.** Zincir üstünde K1'in 44 sinyali E −%3,0; vadelide bütün kurallar eksi. Dört haftalık,
   etiketleri çoğunlukla kapanmamış bir dilim olduğu için tek başına hüküm taşımaz, ama iyimserliği de desteklemez.

Önerim: hiçbir mühür ya da canlı kural değişmesin. K1 ve Aday 3, hacim alt sınırıyla birlikte, ayrı bir **gölge defterde** ileriye
doğru izlensin (hazır: `tarama/ileri_alpha_radar.mjs`, mühürlenmemiş öneri `belgeler/muhurler/on_kayit_v5_oneri.json`). Ayrıca Alpha
listesinin saatlik anlık görüntüsü bugünden kaydedilmeye başlansın (`tarama/veri_alpha_anlik.mjs`); gerçek havuz likiditesi ve sahip
sayısı olmadan "alınabilir mi" sorusu yanıtlanamıyor.

## 2. Hedeflere göre karne (C9)

Ölçüm yeri: tek sınav, hiç görülmemiş coinler, 2026-01-01 →. Kıyas K1'dir; A4 ve PRO-A bu ortamda birebir kurulamadı (bölüm 8).

| Hedef | Zincir üstü Alpha | Vadelisi olan Alpha |
| --- | --- | --- |
| 1. Aynı yanlış alarmda daha çok patlama | **Hayır.** Satır düzeyinde taban modelin üst %1 dilimi 3,6 kat, K1 3,4 kat (K1 saatlerin %7,4'ünü işaretliyor). Fark, sinyal sayısı azaltılınca çıkıyor (6,05 kat, 61 sinyal). | Kısmen. Modelin üst %1 dilimi 6,4 kat, K1 5,1 kat; ama kâra dönmüyor. |
| 2. Daha erken yakalamak | **Hayır.** Sinyalden ilk +%20 kapanışa medyan: K1 59 saat, Aday 3 15 saat. Aday 3 ateşlemeye daha yakın sinyal veriyor; bu "erken" değil "geç ama isabetli" demek. | Aday 94 saat, K1 33 saat. Anlamlı fark yok. |
| 3. Düşen bıçağı azaltmak | **Hayır.** K1 %25, Aday 3 %34 (taban %14). | Hayır. K1 %34, aday %33, Aday 3 %28 (taban %13). |
| 4. E işlemi, haftaya öbekli t ≥ 2 | Kâğıtta evet: K1 2,28, Aday 3 2,29. 1 saat gecikmeyle 2,09 ve 1,56. Günlük hacmi 10 bin dolar üstü coinlerde hayır. | **Hayır.** En iyisi 0,92. |
| 5. K1 ≥ 2,5 × taban (mühürlü eşik) | Görülmemiş coinlerde 3,53; ikinci bakışta 2,66; doğrulamada 2,23; öğrenmede 1,67. Dönemden döneme oynuyor. | Tanımlı değil (eşik zincir üstü içindi). |

## 3. Yöntem

Ayrıntı ve bütün sayılar ön kayıtta; burada yalnız iskelet.

- **Evren:** projenin "dipte bekleyen" tanımı, değiştirilmeden (≥ 14 günlük, kapanış ≤ 1,25 × 30 günlük dip, 72 saatlik getiri
  ≤ +%15). İki parça: **Z** zincir üstü (adı vadeli listesinde olmayan Alpha coini, 291 coin) ve **V** vadeli (Alpha coininin USDT-M
  kontratı, 272 kontrat, yalnız Alpha'ya listelendikten sonraki saatler). Kapanan coinler evrende.
- **Etiketler:** projenin etiketleri, değiştirilmeden: 14 günde ×2 (asıl), 7 günde ×1,5, düşen bıçak, E işlemi (+%100 / −%30 / 14 gün,
  maliyet %0,3). Ek: 1 saat gecikmeli E. Aynı coinde 7 gün soğuma.
- **Bölme:** öğrenme ≤ 2025-12-17 · doğrulama 2026-01-01 → 05-17 · ikinci bakış 2026-06-01 → 11-15 (önceki altı sınavda kullanılmış
  dönem) · taze 2026-11-16 →. Coinlerin %30'u (Z'de 84, V'de 70) kimlik özetiyle baştan ayrıldı ve yalnız en sonda, bir kez açıldı.
- **Seçim:** bütün seçim öğrenme + doğrulamada, ayrılmamış coinlerde yapıldı: 406 deneme (bütçe 600). Aday kuralı ön kayıtlıydı:
  doğrulamada ≥ 40 sinyal, bıçak oranı K1'inkinden en çok 5 puan yüksek, bunlar içinde en yüksek isabet katı.
- **Tek sınav:** adaylar donduruldu (`sonuc/aday.json`), ön kayda değişiklik notları işlendi (commit `a0c6acb`, 21:31 UTC), sonra sınav
  bir kez koşuldu (21:32 UTC, `sonuc/sinav_kayit.json` koşu no 1).
- **Boş modeller:** aynı saatte rastgele coin · aynı coinde rastgele saat · aynı likidite × oynaklık kesitinden rastgele saat · hafta
  içinde etiket karıştırma (300'er çekiliş).
- **Geleceğe bakma denetimi:** her yeni iz için önek testi (`testler/primitif.test.mjs`): veri sondan kesilince geçmiş değer değişmiyor.
  Alpha listesindeki bugünkü alanlar (sahip, likidite, piyasa değeri, dolaşım) hiçbir ize girmedi.

Ön kayıttan sapmalar (hepsi `ON_KAYIT.md` "Değişiklikler" bölümünde): BTC verisindeki bir hata yüzünden deneylerin baştan koşulması;
iki ikincil adayın sınavdan önce eklenmesi; vadeli ek izlerinin (açık pozisyon, likidasyon haritası) denenmemesi; sınavdan sonra yapılan
hacim betimlemesi.

## 4. Veri envanteri

| Kaynak | Kapsam | Not |
| --- | --- | --- |
| Alpha mumları (`veri_alpha.mjs`) | 690 coin listede, 311'i kapalı. 547'sinin mumu var (263'ü kapalı), 3,94 milyon saatlik mum, 2025-04-10 → 2026-12-16. 233 eksik saat. | 143 coinin mumu uçtan gelmiyor ("Invalid symbol" ya da boş); çoğu kapalı. Bunlar evrende **yok**: hayatta kalan yanlılığının kalan kısmı. |
| Vadeli mum ve fonlama (`veri_patlama_arsiv.mjs`) | 272 Alpha kontratı + BTC, 730 gün, 3,15 milyon mum, 18 eksik saat. Fonlama Kasım sonuna kadar. | `fapi.binance.com` bu ortamdan Binance tarafından kapalı (HTTP 451). Dolanılmadı; veri `data.binance.vision` arşivinden alındı. |
| Kontrat listesi (`veri_liste_arsiv.mjs`) | Arşiv dizininden türetilen **yaklaşık** liste. | Meme ve sektör etiketi yok; bu yüzden A4 / PRO birebir kurulamadı. |

Öğrenme dönemi kısa: Alpha mumları 2025-04'te başlıyor, yani zincir üstünde öğrenme yaklaşık sekiz ay.

## 5. Sonuçlar

### 5.1 Primitifler tek tek (doğrulama)

![Primitifler](gorseller/07_primitifler_dogrulama.png)

Her aileden doğrulamada en iyi kural (en az 40 sinyal). "En iyiyi seçmek" iyimserdir; yine de tablo şöyle:

| Primitif | Zincir üstü: en iyi kural, kat (öğrenmede) | Vadeli: kat (öğrenmede) | Hüküm |
| --- | --- | --- | --- |
| K1 (kıyas) | 2,23 (1,67) | 1,96 (2,16) | kıyas |
| CFAR (CA / OS / GO / SO, zaman ve kesit) | `tepe90 ≤ 0,25 ∧ cfarOS72 ≥ 2,326`: 3,23 (2,34), 87 sinyal, E +%7,6, t 0,84 | 2,90 (0,99) | **Elendi.** Zincir üstünde K1'deki sabit 1,5 kat eşiğin yerine geçince isabet biraz artıyor ama E'nin t değeri 1'in altında; vadelide öğrenmede 0,99 kat, yani tesadüf. Kesit CFAR'ı zaman CFAR'ından iyi değil. |
| M-of-N onayı | 1,75 (2,29) | 1,62 (2,14) | **Elendi.** K1'in altında. Bıçağı düşürüyor (%19) ama isabeti de düşürüyor. |
| Wald SPRT | 1,40 (1,30) | 1,02 (1,08) | **Elendi.** Öğrenilen kayma alt sınıra dayandı (0,10 / 0,10): patlama öncesi saatlerin hacim ve işlem z'si normal saatlerden neredeyse ayrılmıyor. |
| Gizli Markov rejimi (5 durum) | "ateşleme" durumu ≥ 0,5: 1,86 (1,66), E +%4,9, t 1,80 | 1,31 (1,92) | **Elendi.** Tek iz olarak zincir üstünde bilgi taşıyor (AUC 0,63) ama K1'i geçmiyor; vadelide tutmuyor. |
| Uyumlu süzgeç (14 günlük şablon) | 1,56 (1,14) | 1,42 (1,49) | **Elendi.** Patlama öncesi 14 günün ortalama şekli, patlamayanlarınkinden ayırt edilemiyor. |
| Hawkes dal oranı | K1 ∧ dal oranı düşük: 2,12 (1,15) | 2,14 (1,23) | **Elendi.** "Sıcak dönem" K1'e bir şey katmıyor. |
| Pencere uzunluğu (belirsizlik) | 6 saat → 14 gün pencerelerin hiçbiri 1,25 katı geçmedi | 1,47 | **Elendi.** Hacim sıçramasının penceresi ne olursa olsun, tek başına hacim işareti zayıf. |
| Primitif birleşimleri (kesit CFAR + M-of-N + rejim + Hawkes) | 1,71 (1,61) | 1,63 (1,30) | **Elendi.** Kapılar üst üste binince sinyal azalıyor, isabet artmıyor. |
| Kargaşa haritası, MTI (hız / ivme) | tek iz AUC 0,47–0,49 (ters yönde, zayıf) | anlamsız | **Elendi.** |
| Likidasyon haritası | kodlandı, birim testi var | gerçek veride **sınanmadı** | Açık pozisyon arşivi indirilmedi (bölüm 8). |
| Puan modeli, yalnız taban izler (M0) | üst %0,5: 5,02 (4,98); üst %1: 4,29 (5,06) | üst %0,5: 3,23 (4,93) | **Ayakta kalan tek şey**; radar primitifi değil. |
| Puan modeli, taban + primitifler (M1, M2) | AUC öğrenme 0,751 → doğrulama 0,659 (M0: 0,716 → 0,733) | 0,802 → 0,522 (M0: 0,744 → 0,574) | **Elendi.** Primitif eklemek ezberi artırıp doğrulamayı bozuyor. |

Tek iz taramasında (D1) doğrulamada çoklu test düzeltmesinden sonra ayakta kalan yeni izler zincir üstünde 12 tane (göreli 72 saatlik
getiri, MTI farkları, SPRT, şablon farkı, HMM durumları, vadeli grubunun Hawkes ısısı), vadelide 3 tane. Hepsinin tek başına gücü
taban izlerin gerisinde: en güçlü taban izler `tepe90` (zirveden uzaklık, AUC 0,26, yani ters yönde güçlü) ve `dar7g` (7 günlük
aralık, 0,72).

D2–D10 kurallarının hiçbiri, iki zor boş modelin ikisinde birden Benjamini–Hochberg q = 0,10 eşiğini geçemedi. Bu test 300 çekilişin
çözünürlüğüyle (en küçük p ≈ 0,003) tutucudur; yine de "126 kuraldan şu geçti" diyebileceğim bir kural yok.

### 5.2 Tek sınav: zincir üstü Alpha, görülmemiş 84 coin

Taban: 288.207 saat, ×2 %5,69, bıçak %14,3.

| Kural | Sinyal | Coin | Hafta | ×2 | Kat | Bıçak | E ort. | Haftaya t | E (1 saat gecikme) | En iyi 5 olay çıkınca |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K1 (asıl aday da bu) | 314 | 52 | 49 | %20,1 | 3,53 | %25 | +%8,1 | 2,28 | +%7,3 (t 2,09) | 3,30 kat, E +%6,7, t 1,86 |
| Aday 3: taban model, üst %1 (ikincil) | 61 | 33 | 31 | %34,4 | 6,05 | %34 | +%21,9 | 2,29 | +%16,6 (t 1,56) | 5,02 kat, E +%15,0, t 1,78 |
| Aday 2: taban model, üst %0,5 (ikincil) | 27 | 20 | 20 | %29,6 | 5,21 | %44 | +%0,9 | −0,18 | +%0,6 | örnek yetersiz (< 30) |
| Vadeliden aktarılan model | 216 | 50 | 45 | %9,3 | 1,63 | %20 | −%2,5 | −0,14 | −%2,6 | 1,25 kat |

![İsabet–yakalama ve ROC](gorseller/02_isabet_yakalama_roc.png)

Satır düzeyinde (soğumasız) taban modelin eğrisi K1 noktasının tam üstünden geçiyor: aynı alarm payında aynı isabet. Model K1'den
"daha iyi sıralamıyor"; yalnız daha dar bir dilim seçmeye izin veriyor ve sinyal, puanın eşiği ilk geçtiği saate düşüyor.

![Boş modeller](gorseller/03_bos_modeller.png)

Zincir üstünde hem K1 hem Aday 3 dört boş modeli de geçiyor (üç kurala bakıldığı için p'ler 3 ile çarpılsa da ≤ 0,01). "Aynı coin,
rastgele saat" çizgisinin öbürlerinden yüksek olması (K1 için %12,7) şunu söylüyor: isabetin kabaca yarısı coin seçiminden, yarısı
zamanlamadan geliyor.

### 5.3 Tek sınav: vadelisi olan Alpha, görülmemiş 70 kontrat

Taban: 298.227 saat, ×2 %3,46, bıçak %12,9.

| Kural | Sinyal | ×2 | Kat | Bıçak | E ort. | Haftaya t | "Aynı coin, rastgele saat" p |
| --- | --- | --- | --- | --- | --- | --- | --- |
| K1 | 94 | %13,8 | 4,00 | %34 | −%2,1 | −1,36 | 0,093 |
| Aday: taban model, üst %0,5 | 63 | %19,0 | 5,51 | %33 | +%2,5 | 0,14 | 0,060 |
| Aday 3: taban model, üst %1 | 108 | %15,7 | 4,55 | %28 | +%4,9 | 0,92 | 0,073 |

İsabet katı yüksek ama E işlemi kâr vermiyor: ×2'ye değen sinyallerin kazancını, −%30'a düşenler (üçte bir) götürüyor. Kullanıcının
örnek coinleri (EVAAUSDT, FIGHTUSDT) ayrılmış kümeye düşmedi; hariç tutmak bu tabloyu değiştirmiyor.

### 5.4 Kazanç hangi coinlerden geliyor? (sınav sonrası betimleme)

![Hacim alt sınırı](gorseller/10_hacim_alt_siniri.png)

Sınavdan sonra, seçim amacı olmadan baktım (`hacim_tabani.mjs`, `sonuc/hacim_tabani.txt`). Zincir üstü evren saatlerinde coinin o
saatte bilinen 30 günlük günlük hacim medyanı: %25'lik dilimde 70 $, medyanda 1.094 $, %75'lik dilimde 5.576 $, %90'lık dilimde
34.264 $. Yani "dipte bekleyen zincir üstü Alpha coini" çoğunlukla **neredeyse ölü** bir coin.

| Günlük hacim alt sınırı | Küme | K1: sinyal, kat, E, t | Aday 3: sinyal, kat, E, t |
| --- | --- | --- | --- |
| yok | görülmemiş coinler | 314 · 3,53 · +%8,1 · 2,28 | 61 · 6,05 · +%21,9 · 2,29 |
| ≥ 1.000 $ | görülmemiş coinler | 146 · 3,76 · +%6,2 · 1,77 | 32 · 5,52 · +%13,2 · 1,07 |
| ≥ 10.000 $ | görülmemiş coinler | 24 · 3,22 · **−%8,3** · −1,35 | 11 · 3,51 · **−%15,6** · −1,09 |
| ≥ 10.000 $ | doğrulama | 34 · 2,77 · −%6,1 · 0,13 | 14 · 5,60 · −%0,9 · −0,26 |
| ≥ 10.000 $ | ikinci bakış | 21 · 0,00 · −%14,4 · −3,59 | 5 · örnek yok |

Okuma: isabet katı hacim sınırıyla pek değişmiyor, ama bıçak oranı %50'nin üstüne çıkıyor ve E eksiye dönüyor. Kâğıttaki kârın
tamamı, 100 dolarlık bir alımın bile fiyatı oynatacağı coinlerde. Hacim burada Alpha mumlarındaki hacimdir; zincirdeki toplam DEX
hacmi daha yüksek olabilir (bir coinde liste ucundaki 24 saatlik hacim mum toplamının 10 katıydı), bu yüzden eşikler kesin değil,
ama yön açık. Örnek 2'deki fiyat çizgisinin basamak basamak olması da aynı şeyi gösteriyor: saatlerce tek işlem yok.

### 5.5 Dönem, likidite ve maliyet dilimleri

![Dönemler](gorseller/08_donemler.png)
![Çeyrekler](gorseller/04_ceyrekler.png)

- Zincir üstünde kazancın çoğu 2026'nın ilk iki çeyreğinden: K1'in E'si Ç1 +%3,0, Ç2 +%23,0, Ç3 +%4,3, Ç4 +%0,1. Aday 3'te Ç3 −%3,4
  (6 sinyal), Ç4 +%5,7 (10 sinyal). Tek bir aya ya da tek bir coine bağlı değil (en çok sinyal veren coinin payı K1'de %7, Aday 3'te
  %10; ×2 olan sinyaller sırasıyla 27 ve 16 ayrı coinde), ama ikinci yarıda belirgin zayıflıyor.
- BTC rejimi: Aday 3 yatay piyasada iyi (45 sinyal, E +%29), BTC düşerken kötü (11 sinyal, E −%2,5). K1 rejime daha az duyarlı.
- Sinyallerin %85'inin (K1) 24 saat içinde başka bir sinyali var: aynı anda açılan sinyaller birbirinden bağımsız değil. Haftaya öbekli
  t bu yüzden kullanıldı; 314 sinyalin etkin örnek sayısı 49 haftadır.

![Likidite dilimleri](gorseller/05_likidite_dilimleri.png)
![Maliyet ve gecikme](gorseller/06_maliyet_gecikme.png)

- Aday 3'ün zincir üstü kazancı en sığ üçte birde yoğun (×2 %55, E +%47); o dilim çıkarılınca 41 sinyal, E +%9,8, t 0,80.
- Sağlamlık (doğrulamada eşikler ±%20): K1'de zirveden uzaklık eşiği 0,20 → 0,30 arasında isabet 2,56 → 1,89 kat (düzgün eğim,
  uçurum yok); hacim eşiği 2,22 → 2,31. Aday 3'te üst dilim ±%20: 4,57 → 4,05 kat. Sonuçlar eşik kenarında değil.
- 1 saat gecikme + %3 ek gidiş-dönüş maliyetle zincir üstünde K1'in E'si +%4,3 (t 1,35), Aday 3'ün +%13,6 (t 1,22). Sığ havuzda
  gerçek kayma %3'ün çok üstünde olabilir.

### 5.6 İkinci bakış ve taze dönem

| Küme | K1 | Aday 3 |
| --- | --- | --- |
| Zincir üstü, ikinci bakış (2026-06 → 11, ayrılmamış coinler) | 192 sinyal · 2,66 kat · E +%5,9 · t 1,16 | 26 sinyal · 3,93 kat · E +%10,3 · t 0,87; en iyi 5 olay çıkınca E −%11 |
| Zincir üstü, taze (2026-11-16 →, bütün coinler) | 44 sinyal · 5,88 kat · E −%3,0 · "aynı coin" p 0,92 | 12 sinyal · E −%0,5 |
| Vadeli, ikinci bakış | 160 sinyal · 3,68 kat · E +%0,6 | aday 2,94 kat · E +%1,5; Aday 3 2,91 kat · E +%2,5, t 0,88 |
| Vadeli, taze | 24 sinyal · 1,18 kat · E −%9,3 | aday E −%7,9; Aday 3 E −%6,7 |

### 5.7 Ön kayıtlı hipotezlerin kararı

| Hipotez (görülmemiş coinler) | Z · asıl aday (K1) | Z · Aday 3 (ikincil) | V · aday |
| --- | --- | --- | --- |
| H1: isabet ≥ 2,5 × taban (V: ≥ 4) | geçti (3,53) | geçti (6,05) | geçti (5,51) |
| H2: isabet katı K1'den yüksek | aday K1'in kendisi: **iyileştirme yok** | geçti | geçti (5,51 > 4,00) |
| H3: bıçak ≤ K1 | eşit | **geçmedi** (%34 > %25) | geçti (%33 ≤ %34) |
| H4: E > 0 ve haftaya t ≥ 2 | geçti (2,28) | geçti (2,29) | **geçmedi** (0,14) |
| H5: vadeliden aktarım ≥ 2 × taban | **geçmedi** (1,63) | | |
| H6: iki boş model p < 0,05 | geçti | geçti | **geçmedi** (0,060) |
| **Ön kayıtlı hüküm** | iyileştirme bulunamadı | ikincil; asıl hükmü değiştirmez | iyileştirme iddiası yok |

## 6. Rollerin çıktıları

**Sistem mimarı.** Hat artık Alpha için uçtan uca var: `veri_alpha` / `veri_patlama_arsiv` → `alpha_evren` → `dipten_oz` izleri +
`radar_primitif` → `ozellik` (satır dosyaları) → `sinav_motoru` (tek ölçüm dili: aynı evren, etiket, soğuma, boş modeller) → `deney` /
`sinav` → `ileri_alpha_radar` (gölge defter). Ortak ölçüm motoru, DURUM.md'de sayılan "her sınav betiği kendi ölçüsünü yazıyor"
zayıflığını bu iş için kapatıyor. Gölge defter, sınav hattından bağımsız bir kod yoluyla aynı sayıları üretti (geriye alınmış deneme
mührüyle Aday 3: 61 sinyal, %34,4, E +%21,9; K1: 313 sinyal). Kapanan coinin açık sinyali eldeki mumlarla kapatılıyor (`ileri_pro`'daki
eksik burada yok).

**Alpha ekosistem analisti.** Zincir üstü Alpha coinlerinin çoğu listelendikten birkaç ay sonra işlem görmez hale geliyor (690 coinin
311'i kapalı; evren saatlerinin yarısında günlük hacim 1.100 doların altında). K1'in ve taban modelin yakaladığı şey büyük olasılıkla
"ölü coine yeniden gelen ilgi": zirveden çok uzak, genç, düşük hacimli, daha önce en az bir kez pompalanmış coin. Model ağırlıkları
bunu doğruluyor: en güçlü izler zirveden uzaklık (−0,37), Alpha genel ısısının düşük olması (−0,28), önceki pompa (+0,22), geniş 7
günlük aralık (+0,21), genç yaş (−0,21), düşük hacim (−0,18). Alpha puanı, airdrop ve spot / vadeli geçiş duyuruları zaman damgalı
olarak hiçbir açık uçta yok; bu yüzden en güçlü olması beklenen "borsa kararı" izi sınanamadı. `veri_alpha_anlik.mjs` puan çarpanı,
airdrop ve TGE bayraklarını da bundan sonrası için kaydediyor.

**Radar sinyal işleme mühendisi.** Primitifler `tarama/radar_primitif.mjs` içinde saf fonksiyonlar olarak duruyor ve önek testlerini
geçiyor. Eşleme (hücre = coin × saat; kargaşa = coinin kendi hacim / işlem geçmişi; hedef = 14 günde ×2; Doppler = hacmin hızı ve
ivmesi) PLAN.md'de. Sonuç olumsuz: bu veride "gürültüye göre uyarlanan eşik" sabit 1,5 kat eşikten belirgin iyi değil, ardışık testler
ve rejim süzgeci de K1'in altında.

**Piyasa mikro yapısı uzmanı.** Neden işe yaramadı: radar primitifleri sinyalin gürültüden **istatistiksel** olarak ayrıldığı yerde
güçlüdür. Burada hacim sıçramalarının çoğu gerçek talep değil (puan avcılığı, tek cüzdan, sığ havuzda tek işlem); hacmi daha hassas
ölçmek, yanlış şeyi daha hassas ölçmek oluyor. Bilgi taşıyan izler yapısal olanlar: zirveden uzaklık, yaş, önceki pompa. Bunların
mekanizması var (arzı elinde tutan ekip ya da piyasa yapıcının ölü coini yeniden hareketlendirmesi), ama aynı mekanizma likidite
tuzağının da tarifi. Vadelide fonlama izleri tek iz olarak ayakta (negatif fonlama → daha çok patlama), fakat modele eklenince
doğrulamayı düzeltmedi.

**İstatistikçi / yanlışlayıcı.** 406 deneme yapıldı; seçim yalnız doğrulamada, hüküm yalnız ayrılmış coinlerde, bir kez. Çoklu test:
tek izlerde Benjamini–Hochberg, kurallarda boş modeller + BH, sınavda üç kural için Bonferroni. White / Hansen SPA ve Deflated Sharpe
**uygulanmadı**; onların yerine "görülmemiş coinlerde tek sınav" kullanıldı. Veto: Aday 3 "kanıtlandı" denemez, çünkü (a) asıl aday
değil, (b) satır düzeyinde K1'den iyi sıralamıyor, (c) ikinci bakışta en iyi 5 olay çıkınca kâr kalmıyor, (d) t değeri 1 saat
gecikmeyle 2'nin altına iniyor.

**Risk ve uygulama mühendisi.** Zincir üstünde işlenebilirlik en zayıf halka (bölüm 5.4). Havuz derinliği, token vergisi ve transfer
kısıtı geçmişe dönük bilinmiyor; kayma modeli kurulamadı, yalnız ek maliyet senaryoları ve hacim alt sınırı var. Eşzamanlı sinyaller
yüksek oranda aynı günlere düşüyor (K1'de %85); portföy olarak bakıldığında bağımsız bahis sayısı sinyal sayısının çok altında. Vadelide
işlenebilirlik sorun değil ama kâr da yok.

**Kırmızı takım.** En güçlü karşı savlar ve sınamaları:

| Sav | Sınama | Sonuç |
| --- | --- | --- |
| Hayatta kalan yanlılığı: mumu olmayan 143 coin evrende yok. | Sinyaller açık / kapalı coine göre ayrıldı. | K1'de kapalı coinlerde de isabet var (%18,9, E +%4,9); ama 143 coin hiç ölçülemedi. **Açık kalan risk.** |
| ×2 "en yüksek fiyat" tek bir ince mumla oluşuyor, alınamaz. | Kapanışla ×2 (`yk`) ve hacim alt sınırı. | Kapanışla ×2 oranı düşüyor (K1 %20,1 → %13,1; Aday 3 %34,4 → %27,9). Hacim sınırıyla kâr siliniyor. **Sav büyük ölçüde doğru.** |
| Tesadüf: 406 denemenin en iyisi. | Asıl aday zaten K1; ikincil adaylar için Bonferroni ve boş modeller. | Aday 3 boş modelleri geçiyor ama bölüm 6'daki dört çekince duruyor. |
| Bir kez olan rejim: 2026'nın ilk yarısı. | Çeyrekler, ikinci bakış, taze dönem. | İkinci yarıda belirgin zayıflama; taze dönemde E eksi. **Sav kısmen doğru.** |
| Geleceğe bakma. | Önek testleri; liste alanları kullanılmadı; etiketler yalnız i+1 sonrası. | Bulgu yok. Kalan risk: "vadelisi var mı" ayrımı bugünkü / arşiv listesine göre yapılıyor. |
| Sızıntı: ayrılmış coinler bağlam izlerine giriyor (Alpha ısısı, kesit). | Bağlam izleri yalnız geçmiş saatlerden; etiket taşımıyor. | Etiket sızıntısı yok; ama aynı haftanın piyasa olayı hem geliştirme hem ayrılmış coinleri etkiliyor, bu yüzden taze dönem ayrıca raporlandı. |
| K1'in 3,53 katı da şans olabilir. | Doğrulamada 2,23, öğrenmede 1,67, ikinci bakışta 2,66. | Mühürlü 2,5 eşiği dört kümenin ikisinde geçiliyor. "K1 eşiği geçti" denemez; "geçtiği dönemler var" denebilir. |

## 7. Örnek radar ekranları

![Örnek 1](gorseller/09_radar_ekrani_1.png)
![Örnek 2](gorseller/09_radar_ekrani_2.png)

Bunlar seçilmiş başarılı örneklerdir, kanıt değil. İkisinde de puan sinyalden günler önce yüksek dilimde bekliyor; aynı ekranda yanlış
alarmlar (siyah noktalar) da görülüyor. Örnek 2'de fiyatın saatlerce hiç değişmemesi, coinin o günlerde neredeyse hiç işlem görmediğini
gösteriyor.

## 8. Sınırlar

- **A4 ve PRO-A yeniden kurulamadı.** Sektör ve Meme etiketleri bu ortamdaki yaklaşık listede yok. DURUM.md'deki A4 / PRO sayıları proje
  sahibinin bildirdiği sayılardır; bu raporda onlarla kıyas yapılmadı. Proje sahibinin bilgisayarındaki `veri/patlama/liste.json` ile
  aynı betikler birebir kıyas verir.
- **Vadeli / zincir üstü ayrımı sembol adıyla.** Arşivden türetilen listede 272 Alpha kontratı çıktı; proje sahibinin saydığı 121.
  Fark, arşivin kapanmış kontratları da içermesinden ve aynı adlı farklı coin olasılığından. Bazı coinler yanlış parçaya düşmüş olabilir.
- **Proje dosyalarında hazır bir `liste.json` vardı; kullanmadım.** O dosya başka bir iş parçacığında, bu konumdan kapalı olan vadeli
  ucunun başka bir alan adı üzerinden çağrılmasıyla üretilmişti. Belgedeki "çevresinden dolanma" kuralına aykırı bulduğum için veriyi
  yalnız resmi arşivden aldım.
- **Vadeli ek izleri yok.** Açık pozisyon, long/short oranları ve likidasyon haritası gerçek veride sınanmadı (günlük `metrics` arşivi
  ≈ 136 bin dosya; bu turda indirilmedi). Squeeze ailesi fonlama izleriyle sınırlı kaldı.
- **Alpha geçmişi kısa** (2025-04 →) ve 143 coinin mumu yok.
- **Havuz likiditesi, sahip sayısı, vergi, duyurular** geçmişe dönük yok; işlenebilirlik yalnız hacim vekiliyle ölçüldü.
- **Zincir üstü veri** (BSC transferleri, büyük cüzdanlar, havuz ekleme / çekme) anahtarsız ve ücretsiz bir kaynakla toplanamadı; denenmedi.
- **Taze dönem** dört hafta; hüküm için yetersiz.
- **Yürüyen pencere ve arındırılmış çapraz doğrulama yapılmadı.** Onların yerine dört ayrı dönem dilimi ve ayrılmış coinlerde tek
  sınav var; öğrenme ile doğrulama arasında 14 günlük boşluk bırakıldı. White / Hansen SPA ve Deflated Sharpe de uygulanmadı.
- `main`'de `npm test` zaten bir testte kırık (`testler/oto.test.mjs`, "indikatör: eklenince…"); bu işle ilgisi yok, dokunulmadı.

## 9. Öneriler

1. **Mühürlere ve canlı kurallara dokunmayın.** Bu çalışma değişiklik için kanıt üretmedi.
2. **Anlık görüntü kaydını bugün başlatın:** `npm run alpha:anlik:surekli`. Birkaç hafta sonra gerçek likidite, sahip sayısı değişimi,
   puan çarpanı ve kapanma anı zaman damgalı olur. Sonraki denemenin en değerli verisi bu.
3. **Gölge defteri onaylarsanız mühürleyin:** `npm run alpha:ileri -- --muhurle`, sonra `npm run alpha:surekli`. K1 ve Aday 3 zincir
   üstünde ileriye doğru, beş ön yazılı hipotezle izlenir; mevcut radar ve PRO defterlerine dokunmaz. Karar ancak 60–100 sonuçlanmış
   sinyalden sonra verilir (geçmişteki sinyal sıklığıyla K1 için 1–2 ay, Aday 3 için 3–4 ay).
4. **Mevcut defterleri yeniden çalıştırın.** Radar ve PRO defterleri 2026-12-01'den beri koşmuyor; PRO defterinde 11 kayıt "uyumsuz"
   (DURUM.md §8, §10). Mühürlü I1–I3 hipotezleri bu yüzden sonuçlanamıyor.
5. **Sonraki deneme için veri:** (a) anlık görüntülerden gerçek havuz likiditesi ve hacim alt sınırı ön kayıtlı bir evren süzgeci
   olarak; (b) Binance duyurularının zaman damgalı arşivi (spot / vadeli listeleme, kapanma); (c) vadeli için `metrics` arşivi ve
   likidasyon haritasının sınanması; (d) proje sahibinin listesiyle A4 / PRO-A'nın aynı motorla ölçülmesi.
6. **Radar primitiflerine bu veriyle yeniden yatırım yapmayın.** Saatlik mum + hacim + işlem sayısı ile yapılabilecek olan yapıldı;
   sınırlayan şey yöntem değil veri.

## 10. Yeniden üretim

```
node tarama/veri_alpha.mjs                         # Alpha mumları ve liste
node tarama/veri_liste_arsiv.mjs                   # yalnız liste.json yoksa: arşivden yaklaşık kontrat listesi
node tarama/veri_patlama_arsiv.mjs 730 12 hepsi alpha
node arastirma/alpha_radar/ozellik.mjs             # satır dosyaları (≈ 4 dk)
node arastirma/alpha_radar/deney.mjs               # D1–D10, adayları dondurur (≈ 6 dk)
node arastirma/alpha_radar/sinav.mjs dogrulama     # aday ayrıntısı, D11
node arastirma/alpha_radar/sinav.mjs sinav         # TEK SINAV; her koşu sinav_kayit.json'a eklenir
node arastirma/alpha_radar/hacim_tabani.mjs        # bölüm 5.4
node arastirma/alpha_radar/gorsel.mjs png          # grafikler
```

Veri farklı bir günde indirilirse sayılar birebir tutmaz (yeni mumlar, yeni kapanan etiketler); bu rapordaki sayılar 2026-12-16
19:00 UTC'ye kadar olan veriyle üretildi.
