# Alpha Radar · Çalışma planı

Tarih: 2026-12-16 · dal: `alpha-radar` (`main` @ `a9cf8d3`'ten açıldı; depoda `tarama-arastirma` ya da `tarama-iyilestirme-test`
dalı yok, üstüne kurulacak bir şey bulunmadı) · önce okunacak: [`DURUM.md`](DURUM.md).

**Bu plan onaylanmadan deney yapılmayacak.** Proje sahibi "devam" deyince sıra şöyle: veri → `ON_KAYIT.md` (işlenir) → deneyler.

> **Sonradan eklenen durum notu (2026-12-16, iş bittiğinde).** Proje sahibi veriyi indirmemi ve kararları bana bıraktığını yazdı; plan
> aşağıdaki önerilerle uygulandı. Sonuç [`RAPOR.md`](RAPOR.md)'de. Plandan sapmalar: (1) `fapi.binance.com` bu konumdan kapalı çıktı,
> vadeli veri `data.binance.vision` arşivinden ve arşivden türetilen yaklaşık listeyle alındı; (2) Alpha mumları 2025-04-10'da
> başlıyor, öğrenme dönemi planlanandan kısa; (3) vadeli `metrics` arşivi indirilmedi, açık pozisyon ve likidasyon haritası izleri
> sınanmadı; (4) yürüyen pencere ve arındırılmış çapraz doğrulama yerine "ayrılmış coinlerde tek sınav + dönem dilimleri" kullanıldı;
> (5) arayüz (`aggr/engine`) değiştirilmedi. Aşağıdaki metin planın ilk halidir ve değiştirilmedi.

## Özet

1. Amaç: bütün Alpha evreninde (vadelisi olan ≈ 121, olmayan ≈ 567, kapalılar dahil) patlamayı A4 / PRO-A / K1'den **daha erken,
   daha az yanlış alarmla, daha az düşen bıçakla** yakalamak; yoksa bunu dürüstçe "bulunamadı" diye yazmak.
2. Yol: radar mühendisliğinin 11 primitifini (CFAR, kargaşa haritası, MTI, uyumlu süzgeç, M-of-N, SPRT, IMM/HMM, çok değişkenli Hawkes,
   belirsizlik fonksiyonu, kesit radarı, likidasyon haritası) taramanın diline çevirmek; önce tek tek, sonra küçük, ön kayıtlı birleşimler.
3. Kanıt: ortak bir sınav motoru (aynı evren, aynı etiket, aynı soğuma, aynı null modeller) + C7'nin 11 süzgeci. Asıl kanıt yine gölge
   ileri defter olacak.
4. Engel: bu ortamda ham veri yok ve Binance alan adları kapalı (Karar 1).
5. Dürüstlük notu: "dokunulmamış sınav" dönemi (2026-06 → 11) daha önceki altı sınavda kullanıldı; yeni kural için gerçekten görülmemiş
   olan yalnız **ayrılmış coinler** ve **2026-11-16 sonrası** (Karar 2).

## Karar bekleyen noktalar

| # | Soru | Önerim | Onay gelmezse varsayımım |
| --- | --- | --- | --- |
| 1 | Veri nasıl gelecek? | Ortamın ağ iznine `fapi.binance.com`, `www.binance.com`, `data.binance.vision` eklenir; veriyi betiklerle ben üretirim (≈ 2–4 saat). | İzin yoksa proje sahibinden `veri/patlama` + `veri/alpha` arşivi (B3). İkisi de yoksa yalnız kod, test ve yapay veriyle sınama teslim edilir; RAPOR "sonuç üretilemedi" der. |
| 2 | Hangi dönem "dokunulmamış"? | Üç kat: (a) baştan ayrılan rastgele %30 Alpha coini (her iki parça için ayrı, tohum ON_KAYIT'ta); (b) taze dönem 2026-11-16 → son tam etiketli gün; (c) 2026-06-01 → 11-15, "ikinci bakış" diye etiketli. Hüküm (a)+(b)'ye dayanır, (c) yan yana raporlanır. | Belgedeki bölme aynen uygulanır, (c) "ikinci bakış" notuyla. |
| 3 | Dal adı | Belgedeki `alpha-radar`. | Aynı. |
| 4 | Deneme bütçesi | Toplam en çok 600 yapılandırma (primitif × parametre × birleşim), sayı ON_KAYIT'ta; aşılırsa nedeniyle yeni kayıt. | Aynı. |

---

## 1. Sistem mimarı

### Bugünkü hat

```
 Binance fapi ─► veri_patlama ─► veri/patlama/*.bin ─┐            ┌─► puan_oz (v2, 26 iz) ─► P1–P4, M2 ─► ileri_radar ─► radar/karne
 fapi funding ─► veri_fonlama ─► fon/*.json ─────────┤  ortak.mjs │                                                         │
 data.binance.vision ─► veri_metrik / derinlik ──────┤──────────► ├─► dipten_oz (34 iz) ─► v3 A1–A4, v4 K1–K3               │
 bapi Alpha ─► veri_alpha ─► veri/alpha/*.bin ───────┘  evren     └─► pro_oz (+7 iz, P↑) ─► PRO-A/B ─► ileri_pro ─► pro/karne
                                         (yalnız alpha_sinav K1)                                                          │
                                                                      aggr/engine/*-cekirdek.js (aynı hesap, tarayıcıda) ◄──┘
```

### Hedeflenen hat (bu çalışmanın ekleyecekleri kalın)

```
 veri (aynı betikler) + **veri_alpha_anlik (saatlik liste fotoğrafı)** + **veri_binance_arsiv (metrics/funding/klines aylık)**
   └─► **alpha_evren.mjs**: tek evren tanımı; vadeli/zincir üstü; kapalılar; zamana bağlı etiket; ayrılmış coinler
         └─► **radar_primitif.mjs** (saf fonksiyonlar: CFAR, MTI, kargaşa, SPRT, HMM, Hawkes-ÇD, …)
               └─► **sinav_motoru.mjs**: etiketler, soğuma, null modeller, BH, SPA, haftaT, arındırılmış CV, dilimler
                     └─► RAPOR + gorseller/ ─► **on_kayit_v5_oneri.json** ─► **ileri_alpha_radar.mjs (gölge defter)**
```

### Zayıf halkalar (ayrıntı DURUM.md §10)

| Halka | Sorun | Bu çalışmada ne yapılacak |
| --- | --- | --- |
| Etiket | `alpha`/`meme`/sektör bugünkü değer | Etkiyi ölç: Alpha etiketini yalnız ilk görüldüğü andan (Alpha listeleme zamanı `bas` ile eşleştirerek) geçerli say; fark raporlanır. Yeni izler bugünkü etikete dayanmaz. |
| Alpha listesi | Silinen coin kaybı; `vadeli` alanı aslında spot | Envanterde, ileri tarihli liste fotoğraflarıyla karşılaştırma; `vadeli` USDT-M listesinden yeniden türetilir. Eski dosyalara dokunulmaz. |
| CUSUM | Dizin tabanlı ölçek yenileme | Yeni primitifler zaman tabanlı (UTC gün sınırı). Mevcut PRO'ya dokunulmaz. |
| Ölçü birliği | 7g/14g, 72s/7g soğuma | Ortak sınav motoru: bütün kurallar 14g ×2 + 7 gün soğuma ile, ayrıca kendi tanımlarıyla. |
| Kesit bağlamı | Eksik saatle karar (PRO 11 uyumsuz) | Gölge defterde "saat tamam" kapısı: evrenin ≥ %95'i o saate ulaşmadan kesit izi hesaplanmaz. |
| Delist | PRO sinyali kapanmıyor | Gölge defterde veri kesilince sonuç "eksik" işaretiyle yazılır (radar gibi). Mevcut ileri betikler değiştirilmez. |

## 2. Alpha ekosistem analisti

**İşleyiş** (kamuya açık anlatımlardan; tarihleri ve sayıları veriyle ayrıca doğrulanacak, iz olarak yalnız zaman damgası belli
olan olgular kullanılacak):

- **Listeleme akışı**: Binance Wallet / Alpha'da erken aşama tokenleri, çoğunlukla BSC'de, zincir üstü havuz üzerinden işlem görür.
  Bir kısmı TGE / airdrop olaylarıyla gelir. Liste uçundaki `listingTime` her coinin Alpha'ya giriş zamanıdır (geçmiş için güvenilir).
- **Alpha Puanları**: 15 günlük kayan pencerede bakiye puanı + işlem hacmi puanı; airdrop ve TGE katılımı puan eşiğine ve puan
  harcamasına bağlı. Sonuç: **puan için yapılan, fiyattan bağımsız sürekli hacim**. Bu, hacim tabanlı izler için en büyük kargaşa
  kaynağı (bkz. primitif 2). [Binance SSS](https://www.binance.com/sl/support/faq/detail/12e7f2e555704f9c8e852d1c1afb032a),
  [CoinMarketCap rehberi](https://coinmarketcap.com/academy/article/ultimate-guide-to-binance-alpha-projects-2026),
  [blockchain.news](https://blockchain.news/flashnews/binance-alpha-points-mechanics-explained-15-day-rolling-calculations-fixed-airdrop-point-costs-and-two-phase-priority-access)
- **Alpha → spot / vadeli**: Başarılı tokenlerin bir kısmı USDT-M vadeli ya da spot listelemesi alır. Vadeli listeleme zamanı
  `onboardDate` ile geçmiş için biliniyor → "vadeli listelemesinden önceki/sonraki pencere" olay iz olarak kullanılabilir, ama yalnız
  listeleme **olduktan sonra** (duyuru zamanı bilinmiyor; duyuru ile fiyat tepkisi ayrılamaz → bu iz "zayıf, gecikmeli" sayılır).
- **Zincir üstü havuz**: Fiyat ve derinlik havuzdan gelir; sığ havuzda tek büyük alım fiyatı ikiye katlayabilir (likidite tuzağı).
  Listedeki `likidite` bugünkü değer → geçmişte kullanılamaz; yerine hacim medyanı (`likit`) vekil olarak kullanılır.
- **hotTag / etiketler**: bugünkü değer; yalnız `veri_alpha_anlik` ile bundan sonrası için kaydedilir.
- **Kapanma / delist**: Binance Alpha düzenli gözden geçirmelerle düşük performanslı tokenleri kaldırıyor
  ([Cointelegraph](https://cointelegraph.com/news/binance-alpha-review-mechanism-remove-unqualified-tokens),
  [Cryptonomist 2026-05](https://en.cryptonomist.ch/2026/05/14/binance-alpha-delisting-20-cryptos/)). Bu, düşüş tarafında bir
  kuyruk riski: dipte bekleyen evrenin bir kısmı aslında "silinmeyi bekleyen". Kapalı coinler evrende kalacak; son mumdan sonra veri
  kesilirse sinyal "eksik" ve en kötü durum (son kapanış) ile kapatılır.

**Patlamanın ekonomik nedenleri ve veride izi**

| Neden | Mekanizma | Gözlenebilir iz | Veri |
| --- | --- | --- | --- |
| Arz şoku | Kilit açılması ya da yakım; dolaşım oranı değişir | `dolasim` değişimi | Yalnız anlık kayıttan sonra |
| Listeleme haberi | Vadeli / spot listeleme beklentisi | Alpha coinin vadeli `onboardDate`'ine yakınlık | Geçmişte var (listeleme anı), duyuru yok |
| Balina birikimi | Büyük alıcı düşük oynaklıkta toplar | `lsz3g` ↑, hacim ↑ & `dar7g` ↓, sahip sayısı ↑ | Kısmen (sahip sayısı yalnız ileride) |
| Sosyal yayılma | Hikâye ve sektör bulaşması | Hawkes sektör/Alpha ısısı, işlem sayısı patlaması | Var |
| Short squeeze | Negatif fonlama + OI artışı + dipte sıkışma | `fonMin7g`, OI değişimi, likidasyon haritası | Yalnız vadeli |
| Likidite tuzağı | Sığ havuzda küçük para büyük hareket | düşük `likit`, büyük `r1` | Var; uygulanabilirlik süzgecinde cezalandırılır |

## 3. Radar sinyal işleme mühendisi: primitif eşlemesi

Genel sözlük: **hücre** = (coin, saat); **örnek** = o hücrenin bir ölçüsü (log hacim, log işlem sayısı, işlem büyüklüğü, getiri, oynaklık);
**kargaşa** = coinin olağan ve puan avı kaynaklı davranışı; **hedef** = 14 gün içinde ×2 olacak hücre; **Doppler** = ölçünün değişim
hızı. Bütün primitifler yalnız i. saatin kapanışına kadarki veriyle hesaplanır ve her biri için `testler/` altında önek testi yazılır.

| # | Primitif | Tanım (kısa) | Taramadaki karşılığı | Kıyas |
| --- | --- | --- | --- | --- |
| 1 | CFAR | Eşik T = α·Ẑ. CA: Ẑ = eğitim hücrelerinin ortalaması; OS: k'ıncı sıra istatistiği; GO/SO: iki yan pencerenin büyüğü/küçüğü. Koruma hücreleri hedefin kendini dışarıda tutar. α, istenen P_fa'dan: üstel gürültüde CA için α = N(P_fa^(−1/N) − 1); log-uzayda sağlam z için α = Φ⁻¹(1−P_fa). | **Zaman CFAR**: aynı coinin son N saati/günü (koruma 24 s). **Kesit CFAR**: aynı saatteki bütün Alpha coinlerinin (aynı parça içinde) sağlam z'leri. K1'deki sabit "1,5 kat" yerine coin ve saat başına uyarlanan eşik. | K1 (sabit 1,5×), PRO `vz72` |
| 2 | Kargaşa haritası | Her coin için gün içi saat × haftanın günü hücrelerinde log hacim / işlem sayısı / işlem büyüklüğünün yavaş güncellenen (EWMA, yarı ömür 14 gün) ortalama ve MAD'i. | Puan avı hacmi: yüksek işlem sayısı, küçük ve eşit işlem büyüklüğü, fiyatı oynatmayan hacim (|r|/hacim düşük). Haritadan sapma "gerçek talep" adayıdır. | ham hacim katı |
| 3 | MTI / Doppler | Kalıcı seviyeyi bastıran yüksek geçiren süzgeç: Δ₁x_t = x_t − x_{t−k}, Δ₂ = Δ₁x_t − Δ₁x_{t−k} (k = 24, 72 s). İki darbeli / üç darbeli iptalci. | Sürekli yüksek hacim ya da sürekli negatif fonlama iz üretmez; yalnız hızlanma üretir. | `hacimEgim`, `cusum` |
| 4 | Uyumlu süzgeç | Öğrenme dönemindeki patlamaların (ateşten önceki 7–14 gün) çok kanallı iz kalıplarından şablonlar; k-ortalamalarla 2–4 küme. Puan = kanallar üzerinden normalleştirilmiş çapraz korelasyonun en büyüğü. | Hedefin "imzası": birikim → uyanış kalıbı. Şablonlar yalnız ≤ 2025 olaylarından. | A4, PRO |
| 5 | M-of-N (izlemeden önce tespit) | Son N saatte zayıf eşiği geçen saat sayısı ≥ M ise tespit; N ∈ {24, 72, 168}, M ızgarası. ROC: P_fa, yakalama, gecikme. | Tek saatlik sıçrama yerine birkaç güne yayılan uyanış. | K1 (72 s ortalama) |
| 6 | Wald SPRT | Λ_t = Σ log f₁(x)/f₀(x); A = log((1−β)/α), B = log(β/(1−α)). Λ ≤ B'de sıfırlanır (CUSUM = SPRT'nin tekrarlı hâli). f₁, f₀: öğrenmede patlama öncesi ve normal saatlerin iz dağılımları (çekirdek yoğunluk ya da ayrık dilimler). | Her coin için birikimli kanıt; çok izli. | PRO `cusum` |
| 7 | Rejim takibi (HMM/IMM) | 5 durumlu gizli Markov (ölü, sessiz birikim, uyanış, ateşleme, dağıtım); gözlem: log hacim z, işlem z, getiri, oynaklık. Yalnız ileri (filtre) olasılıklar kullanılır, geriye düzeltme (smoothing) yok. Parametreler ≤ 2025 ile, Baum–Welch. | "Birikim → uyanış" geçiş olasılığı bir iz. | — |
| 8 | Çok değişkenli Hawkes | λ_k(t) = μ_k + Σ_j Σ_{t_i<t} α_kj e^{−β(t−t_i)}; k, j = sektör / zincir / Alpha-vadeli / Alpha-zincir üstü. Dal oranı n = ρ(α/β) (spektral yarıçap). | Bulaşma ısısı; n → 1 "sıcak dönem" mi? n, pencerelik en çok olabilirlikle, yalnız geçmiş olaylardan. | `hkSek`, `hkAlpha`, `hkTum` |
| 9 | Belirsizlik fonksiyonu | Aynı iz ailesini 1 s / 4 s / 1 g çözünürlükte ve 24–336 s pencerelerde hesapla; her (çözünürlük, pencere) için ayırma gücü (AUC) ile medyan "ateşe kalan saat" yüzeyi. | Erkenlik ↔ güvenilirlik ödünleşimi. | — |
| 10 | Kesit radarı | Her saat bütün Alpha coinlerinde iz sırası (yüzdelik) ve piyasa ortalamasından arındırılmış sapma; "herkes yükseliyor" saatlerinde eşik kendiliğinden yükselir. | Göreli hedef. | A4 (mutlak puan) |
| 11 | Likidasyon haritası | Her OI artışı ΔOI_t > 0, o saatin VWAP'ına (yaklaşık: (h+l+c)/3) yerleşir; kaldıraç karışımı {5, 10, 20, 50}× (ağırlıklar ON_KAYIT'ta) ile short likidasyon fiyatı p_s = p(1 + 1/L)/(1 + mmr + kom). Fiyat yukarı geçince küme silinir. İz: fiyatın %10/%20 üstündeki short kümesi ÷ OI. | Squeeze yakıtı. Gerçek likidasyon verisi yok: bu bir **yaklaşım**dır, raporda açıkça yazılacak. | `fonMin7g` |

**Birleşim** (ön kayıtlı, sınırlı): (i) kesit-CFAR tespiti + M-of-N onayı; (ii) (i) + HMM "uyanış" kapısı; (iii) (ii) + Hawkes ısı çarpanı;
(iv) vadeli için (iii) + squeeze ailesi. Birleşim seçimi yalnız doğrulama dönemine göre yapılır.

## 4. Piyasa mikro yapısı uzmanı

Her iz için "kim, neden, isteyerek mi zorla mı" sorusu. Mekanizması olmayan iz **veri madenciliği şüphelisi** (VMŞ) diye işaretlenir ve
yalnız VMŞ olmayanlarla kurulmuş bir modelle yan yana raporlanır.

| İz ailesi | Kim | Neden | İsteyerek / zorla | Etiket |
| --- | --- | --- | --- | --- |
| Hacim uyanışı (CFAR, MTI) | yeni alıcı, ekip, puan avcısı | bilgi, birikim, puan | isteyerek | mekanizmalı, ama puan avı kargaşası süzülmeli |
| İşlem büyüklüğü ↑ | balina | birikim | isteyerek | mekanizmalı |
| İşlem sayısı patlaması | perakende | FOMO | isteyerek | mekanizmalı (geç gelir) |
| Küçük ve eşit işlemler | puan avcısı | puan | isteyerek, fiyattan bağımsız | **negatif** iz (gürültü) |
| Negatif fonlama + OI ↑ | short kalabalık | yön bahsi | sonra **zorla** kapanır | mekanizmalı (squeeze) |
| OI ↓ + sert mum | likide olanlar | teminat | zorla | mekanizmalı (olay sonrası) |
| Bulaşma (Hawkes) | sektör takipçileri | anlatı | isteyerek | mekanizmalı, ama piyasa yönüyle karışır |
| Gün / saat etkisi | — | — | — | VMŞ (C8'de zaten elenmiş) |
| Şablon benzerliği (uyumlu süzgeç) | — | birleşik | — | şablon kanalları mekanizmalıysa mekanizmalı; aksi VMŞ |

## 5. İstatistikçi / yanlışlayıcı: doğrulama tasarımı

- **Bölme**: öğrenme ≤ 2025-12-31 (etiket taşmasın diye son 14 gün çıkarılır); doğrulama 2026-01-01 → 2026-05-17; ikinci bakış
  2026-06-01 → 2026-11-15; taze dönem 2026-11-16 → son tam etiketli gün. Ek olarak öğrenme+doğrulama içinde 6 katlı, olay
  çakışmasına karşı arındırılmış ve ≥ 14 gün ambargolu yürüyen pencere.
- **Ayrılmış coinler**: vadelisi olan ve olmayan Alpha coinlerinin her birinden %30, sabit tohumla, ham veriye bakmadan önce seçilir
  ve listesi ON_KAYIT'a yazılır. Bu coinler en sondaki tek sınava kadar hiçbir hesapta kullanılmaz. `GORULEN` ayrıca hariç tutularak raporlanır.
- **Aktarım**: yalnız vadeli Alpha coinlerinde (zincir üstüne taşınabilir izlerle) öğrenilen kural, hiç görmediği zincir üstü
  coinlerde sınanır. En güçlü kanıt adayı.
- **Null modeller**: evren tabanı; aynı saatte rastgele coin; etiket permütasyonu (haftalık bloklarla); aynı hacim × oynaklık
  kesitinden rastgele saat; mevcut v2 / A4 / PRO-A / K1 aynı ölçü tablosunda.
- **Çoklu test**: denenen her yapılandırma sayılır ve kaydedilir; Benjamini–Hochberg (q = 0,10) + Hansen SPA (blok bootstrap,
  haftalık bloklar). Deflated Sharpe yalnız E işlemi getirisi için.
- **Bağımsızlık**: aynı coinde 7 gün soğuma; haftaya öbekli t (projedeki `haftaT`); etkin örnek sayısı; en iyi 5 olay çıkarılınca sonuç.
- **Dilimler**: çeyrek, BTC rejimi (72 s getiri ve 30 g zirveye uzaklıkla yükseliş / düşüş / yatay), sektör, coin.
- **Sağlamlık**: her parametre ±%20; sonuç bir uçurum kenarındaysa ret.
- **Ölçüler**: üst %0,1 / %0,5 / %1 dilimlerinde 14g ×2 isabeti ve tabana oranı; hassasiyet–yakalama eğrisi; "ateşe kaç saat" medyanı
  (ilk +%20 kapanışına); düşen bıçak oranı; E işlemi ortalaması ve haftaT. 7g ×1,5 ve 7g ×2 yan yana.

## 6. Risk ve uygulama mühendisi

- **Vadeli**: komisyon gidiş-dönüş %0,1 (alıcı/yapıcı karışık) + kayma: hacim medyanına göre 3 dilim (%0,1 / %0,3 / %1). Mevcut
  %0,3 maliyet de ayrıca raporlanır.
- **Zincir üstü**: havuz derinliği geçmişte bilinmiyor; kayma, saatlik hacim medyanının bir fonksiyonu olarak kabaca (sabit ürün
  havuzu varsayımı, havuz büyüklüğü ≈ k × günlük hacim, k ∈ {0,5; 1; 2}) ve token vergisi için %0 / %3 / %5 senaryoları. Varsayım
  olarak yazılır; ileride `veri_alpha_anlik`'teki gerçek likidite ile kalibre edilir.
- **Gecikme**: giriş sinyal kapanışı yerine bir sonraki saatin kapanışında (1 s gecikme) ayrıca.
- **Likidite dilimleri**: sığ / orta / derin üçte birler; sığ dilim "kâğıtta güzel" diye ayrıca işaretlenir.
- **Eşzamanlılık**: aynı 24 saatte açılan sinyallerin ortak getirisi ve korelasyonu; "tek piyasa olayı" payı.
- **Delist**: sinyalden sonra kapanan coinler ayrı sayılır.

## 7. Kırmızı takım (önceden yazılan saldırılar)

1. **Yanlılık**: Alpha etiketi bugünden geriye taşınıyor → etiketsiz ve zamana bağlı etiketle yeniden ölç.
2. **Tesadüf**: en iyi yapılandırma 600 denemenin en iyisi → SPA p-değeri ve BH; ayrılmış coinlerde tek bakış.
3. **Tek rejim**: 2025 sonu / 2026 başı Alpha çılgınlığı → çeyrek dilimleri, rejim dilimleri, en iyi 5 olay çıkarma.
4. **Hayatta kalan**: listeden silinen Alpha coinleri yok → envanterde silinmiş coin sayısı tahmini; kapalı coinlerin payına göre
   duyarlılık (kapalıları çıkarınca sonuç ne kadar değişiyor).
5. **Geleceğe bakma**: her yeni iz için önek testi; ayrıca sinyal saatinden sonraki bütün veriyi silip puanı yeniden hesaplayan
   uçtan uca test.
6. **Mekanik etiket şişmesi**: sığ havuzda tek mum ×2 olur ama alınamaz → kapanışla ×2 (fitil değil) etiketi de raporlanır.

## Aktör – faktör tablosu

| Aktör | İz bıraktığı veri | Bugün kullanılabilir mi | İz adları (taslak) |
| --- | --- | --- | --- |
| Proje ekibi / piyasa yapıcı | dolaşım oranı, likidite ekleme/çekme, düşük oynaklıkta artan hacim | dolaşım ve likidite: yalnız ileride; sessiz birikim: evet | `birikimSkor` (CFAR hacim ↑ & `dar7g` ↓), `dolasimD` (ileride) |
| Balina | işlem büyüklüğü, sahip sayısı | `lsz3g` evet; sahip: ileride | `szCFAR`, `sahipD` (ileride) |
| Puan avcısı | yüksek işlem sayısı, küçük eşit işlem, fiyatsız hacim | evet | `avOran` (işlem sayısı z − hacim z), `fiyatsizHacim` (|r|/hacim) |
| Perakende / FOMO | işlem sayısı patlaması, bulaşma | evet | `nzCFAR`, Hawkes-ÇD |
| Kaldıraçlı kalabalık | fonlama, OI, L/S, taker | vadeli: evet (metrics arşivi) | `fonMin7g`, `oiD`, `lsD`, squeeze ailesi |
| Likide olanlar | OI ↓ + sert mum | vadeli: yaklaşım | `likKume` (likidasyon haritası) |
| Borsa | vadeli/spot listeleme, delist | listeleme anı: evet; duyuru: hayır | `vadeliYas` (vadeli listelemesinden bu yana saat) |
| Piyasa geneli | BTC, dipteki pay, pompa ısısı | evet | `btc72`, `btcTepe30`, `piyasaDip`, kesit radarı arındırması |

## Aşamalar

| Aşama | İş | Çıktı | Sonunda ara özet |
| --- | --- | --- | --- |
| F0 Veri | İndirme (Karar 1), envanter (coin, tarih aralığı, eksik saat, kapalı, silinmiş tahmini), `veri_alpha_anlik.mjs`, metrics arşivi (yalnız Alpha vadelileri) | `ENVANTER.md`, betikler | evet |
| F1 Ön kayıt | Ayrılmış coinler, hipotezler, ızgara, ölçüler | `ON_KAYIT.md` (işlenir, parmak izli) | evet |
| F2 Çerçeve | `alpha_evren.mjs`, `sinav_motoru.mjs`, null modeller; mevcut v2/A4/PRO/K1 ortak tabloda yeniden üretilir (DURUM'daki sayılar burada doğrulanır) | tablo + testler | evet |
| F3 Primitifler | 11 primitif tek tek; önce 40 coinlik alt küme, sonra tamamı; yalnız öğrenme + doğrulama | `radar_primitif.mjs`, önek testleri | evet |
| F4 Birleşim | 4 ön kayıtlı birleşim, sağlamlık ±%20, kırmızı takım | doğrulama tabloları | evet |
| F5 Tek sınav | Ayrılmış coinler + taze dönem (+ ikinci bakış), bir kez | `RAPOR.md`, `gorseller/` | evet |
| F6 Teslim | `on_kayit_v5_oneri.json` (yalnız sınavı geçen kural için), `ileri_alpha_radar.mjs` gölge defter (kendi klasöründe, mühürsüz), `PR_OZETI.md`, PR | PR | evet |

Ara sonuçlar `veri/alpha_radar/` altına (git dışı) yazılır; uzun hesaplar kaldığı yerden sürer.

## Dokunulmayacaklar

`belgeler/muhurler/*.json`, `veri/defterler/**`, `tarama/ileri_radar.mjs`, `tarama/ileri_pro.mjs`, mevcut çekirdekler ve dondurulmuş
modeller. `main`'e yazılmaz. Gerçek emir, API anahtarı, imza, cüzdan yok. Ücretli ya da anahtarlı kaynak yok.

## Varsayımlar

- Alpha klines ucu kapalı coinlerin geçmiş mumlarını da veriyor (F0'da doğrulanacak; vermiyorsa raporda sınır olarak yazılır).
- 14g ×2 asıl hedef; 7g ×1,5, 7g ×2 ve kapanışla ×2 yan yana.
- `aggr/engine` dosyalarına bu çalışmada dokunulmaz; arayüz önerisi yalnız RAPOR'da yazılır.
