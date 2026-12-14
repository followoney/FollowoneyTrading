# TREND DETECTION — Erken rejim değişimi hipotezleri ve doğrulama yöntemi

Etiketler: **[G]** bilinen gerçek · **[V]** varsayım/tasarım · **[H]** hipotez.
**Başarı iddiası yoktur.** Bu belge neyin, nasıl ölçüleceğini ve hangi sonucun hipotezi **çürüteceğini**
önceden yazar.

---

## 1. Yer gerçeği: "trend değişimi" ne demek?

Tanım ölçülebilir ve önceden sabit olmalı. Yönlü değişim (directional change, DC) çerçevesi kullanılır
[G: Glattfelder, Dupuis & Olsen 2011, doi:10.1080/14697688.2010.481632].

* Eşik $\theta\in\{0{,}3\%,\ 0{,}5\%,\ 1{,}0\%\}$. Birincil eşik: **0,5 %** [V].
* Fiyat son uç noktadan (tepe/dip) $\theta$ kadar ters yönde hareket ettiğinde bir **DC olayı** onaylanır.
  * $t_c$ = **onay anı**. Nedenseldir: yalnız fiyatla, o anda bilinir.
  * $t_e$ = **uç nokta anı** (dönüşün gerçek başladığı tepe/dip). **Sonradan** bilinir.
* **Olay sınıfları** (değerlendirmede ayrı raporlanır):

| Sınıf | Tanım |
|---|---|
| **Gerçek dönüş** | $\theta$ DC'sinin ardından yeni yönde en az $\theta$ daha ilerleme (aşma/overshoot) |
| **Geçici geri çekilme** | $\theta_s=\theta/2$ kadar ters hareket, sonra $\theta$'ya ulaşmadan eski yöne dönüş |
| **Oynaklık patlaması** | Pencere aralığı, nedensel normalin ≥ 3 katı, ama $\theta$ DC'si yok |

Sistem hem **yön** ($\uparrow/\downarrow$), hem de **güvenilirlik** üretmelidir. Sahte sinyali (geçici geri
çekilme), oynaklığı ve gerçek dönüşü ayırması beklenir.

---

## 2. Hipotezler

Her hipotez için gözlem, beklenen yön ve **yanlışlanma ölçütü** önceden yazılır. Karşılaştırmalar aynı
karar katmanıyla yapılır (§5).

| # | Hipotez | Gözlem | Beklenen | Yanlışlanır, eğer |
|---|---|---|---|---|
| **H1** | Baskın popülasyonun büyümesi yavaşlar ve dengesizlik döner. Bu, **aynı zaman ölçekli OFI tabanından önce** olur. | $g_B, g_S, I$ | $t_e$ civarında $g_\text{baskın}\downarrow$; OFI'den önce | A3'ün A1'e göre geri çağırma veya öncülük farkının %95 GA alt sınırı ≤ 0. Not: ortalama-alanda $I\approx$ süzülmüş OFI'dir (MATHEMATICAL_MODEL Sonuç 5.2), bu yüzden **çürümesi beklenebilir**. |
| **H2** | Dönüşten önce cephe yavaşlar ve temas yoğunluğu artar (yorulma/emilim). | $v_f$, $BC$, $\chi$ | $v_f\to0$, $BC\uparrow$, $t_c$'den önce | Olay-çalışması ortalaması plasebo zamanlarından ayrışmaz; ya da A5−A4 farkı GA'sı ≤ 0 |
| **H3** | Baskın soyun ortak yapısı dönüşten önce bozulur. | baskın soy alt grafiğinde $\lambda_2\downarrow$, $J\downarrow$, topluluk NMI↓, yoğunluk tepe sayısı↑ | $t_c$'den önce | Aynı |
| **H4** | Algılayıcı zaman ölçeği üzerindeki seçilim farkının işareti, trend→yatay→dönüş geçişlerinde değişir. | $\mathcal S_{\ln\tau}(t)$ (Price) | Trendde yavaş algılayıcılar, dönüşte hızlılar kazanır | İşaret değişimi DC olaylarına rastgele zamanlardan daha yakın değil (permütasyon testi) |
| **H5** | İki-sinyal bağışıklık kuralı, aynı geri çağırmada yanlış alarmı azaltır. Önceden görülmüş rejime dönüş daha hızlı tanınır (hafıza). | Alarm akışı | FPR↓ (geri çağırma kaybı ≤ %10); ikinci oluşta gecikme↓ | A4'ün A3'e göre FPR farkı GA'sı 0'ı içerir; ya da tekrarlayan rejimde gecikme farkı yok (S11) |
| **H0** (kontroller) | (a) Sıfır piyasada alarm hızı kalibre ARL₀'a uyar. (b) Akış-tabanlı rejim değişiminde (CESA tipi) sistem OFI'den **kötü değildir**. | | | (a) FPR > hedefin 2 katı; (b) eşdeğerlik testinde aşağılık |

**Ön kayıt kuralı:** Bu tablo test günlerine bakılmadan **dondurulur**. Sonradan eklenen her hipotez
"keşifsel" olarak etiketlenir. Teyit için **yeni** test günleri gerekir.

---

## 3. Gözlemler (ayrı ayrı ölçülür, tek skora bağlanmaz)

Hepsi tik $k$'de yalnız $\le k$ bilgisiyle hesaplanır (I8). Standardizasyon kayan medyan/MAD ile yapılır
(nedensel).

| # | Gözlem | Tanım | Aile |
|---|---|---|---|
| 1 | Alıcı popülasyon büyümesi | $g_B=\text{EWMA}_{\tau_g}[\Delta\ln N_B/\Delta]$ | popülasyon |
| 2 | Satıcı popülasyon büyümesi | $g_S$ | popülasyon |
| 3 | Popülasyon dengesizliği | $I=\frac{N_B-N_S}{N_B+N_S}$; enerji ağırlıklı $I_E$ | popülasyon |
| 4 | Yerel etkileşim baskısı | $BC=\sum_x\sqrt{p_Bp_S}$; temas kenar oranı $\chi$; cephe konumu $x_f-x_\text{mid}$ ve hızı $v_f$ | uzamsal |
| 5 | Topoloji bozulması | $D=1-J(E_t,E_{t-\Delta})$; $\lvert\Delta\lambda_2\rvert/\lambda_2$ (soy alt grafikleri ayrı) | topoloji |
| 6 | Topluluk geçişi | $1-\text{NMI}(C_t,C_{t-\Delta})$; büyük toplulukların soy saflığı değişimi | topoloji |
| 7 | Bağışıklık yanıt şiddeti | $\Psi(t)$, yenilik $\nu(t)$, etkin alarm sayısı | bağışıklık |
| 8 | Sinyal kalıcılığı | $\Pi(t)$: işaret ($I$) ya da alarm koşulunun kesintisiz süresi (s) | zaman |
| 9 | Yapısal belirsizlik | $U(t)$: $R$ tohumlu topluluk üzerinde $I$ ve $p$'nin standart sapması + rejim sonsalının entropisi | belirsizlik |
| 10 | Rejim geçiş olasılığı | $p_\uparrow(t),p_\downarrow(t)$: ortak dedektörün kalibre çıktısı (§5) | çıktı |
| + | Evrimsel | $\mathcal S_{\ln\tau},\mathcal S_r,\mathcal S_\chi$ (Price seçilim farkları), genom entropisi | evrim |
| + | Stigmerji | HOLD/BREAK kütlesi orta fiyat çevresinde; iz teyit oranı | hafıza |
| + | Öncülük | Popülasyon dengesizliği ile fiyat arasındaki Lévy alanı (pencereli; Event Algebra kodu) | yol |

---

## 4. Brif senaryosu → ölçülebilir imza

Brifteki "satıcı baskısı tükeniyor" senaryosu (düşüş trendinde dönüş) bir **olay dizisi** olarak test
edilir.

| Adım (brif) | Ölçülebilir karşılık |
|---|---|
| Satıcı popülasyonu belirli bölgede yoğunlaşıyor | $\rho_S$'nin 1-B kalıcılık tepe belirginliği ↑ |
| Alıcı hücreleri bu baskıyla karşılaşıyor | $\chi\uparrow$, $BC\uparrow$ |
| Satıcı yayılma hızı azalıyor | $g_S\downarrow$, $v_f\to0$ |
| Alıcılar yeni komşuluklar kuruyor | Alıcı kenar doğum hızı ↑, alıcı kümelenme ↑ |
| Satıcı ortak yapısı bozuluyor | Satıcı alt grafiği $\lambda_2\downarrow$, $J_S\downarrow$, NMI↓ |
| Bağışıklık geçici mi kalıcı mı değerlendiriyor | İki-sinyal kuralı + kalıcılık $\Pi$ |
| Rejim değişimi olasılığı | $p_\uparrow(t)$ ve $U(t)$ |

**Önce keşif (yalnız eğitim günleri):** olay-çalışması (superposed epoch). Bütün DC olaylarını $t_c$'ye
hizala, her gözlemin $[-30\text{ dk},+10\text{ dk}]$ ortalamasını ve güven bandını çiz. Aynı sayıda
**rastgele plasebo zamanıyla** karşılaştır. Öncülük ancak eğri plasebodan **$t_c$'den önce** ayrışıyorsa
vardır.

---

## 5. Çıktı: yön ve güvenilirlik — ortak karar katmanı

Ablasyon basamakları arasındaki farkın **özelliklerden** geldiğinden emin olmak için bütün basamaklar
**aynı** karar katmanını kullanır:

1. Nedensel standardize edilmiş gözlem vektörü $o(t)$ (basamağın erişebildiği özellikler).
2. **Model:** iki yönlü düzenlileştirilmiş lojistik regresyon. Hedef: "$(t,t+h]$ içinde $\theta$ yönlü DC
   onayı". Ufuk $h\in\{60,300\}$ s. **Yalnız eğitim katında** öğrenilir. Ek olarak Bayesçi çevrimiçi
   değişim noktası tespiti (BOCPD) ikinci bir kıyas çıktısı olarak üretilir
   [G: Adams & MacKay 2007, arXiv:0710.3742].
3. **Kalibrasyon:** eğitim katının son bölümünde izotonik regresyon.
4. **Alarm:** $p_d(t)>\pi_d$ ve kalıcılık $\Pi\ge\pi_t$. Eşikler, eğitim katında hedef FPR'ye (ör. 0,5/saat)
   göre seçilir.
5. **Belirsizlik:** $R\ge10$ tohumun $p$ dağılımı. Raporlanan $p$, tohum ortalamasıdır. $U$ ise yayılım.

---

## 6. Ablasyon merdiveni (brif §12)

| Basamak | İçerik | Ne sınanır |
|---|---|---|
| **A1** | Klasik order-flow: çok ölçekli OFI (işlem dengesizliği; L2 varsa derinlik OFI'si), CVD eğimi, hacim yoğunluğu, gerçekleşmiş oynaklık, DC durum değişkenleri | Taban |
| **A2** | A1 + **cansız** dinamik komşuluk: fiyat-seviyesi etkinlik grafiği (CESA Lab 0.1 tipi; düğüm = bin), aynı metrikler (§MATHEMATICAL_MODEL 6.2) | Komşuluk yaşamdan bağımsız bilgi taşıyor mu? |
| **A3** | A1 + hücresel yaşam (popülasyon gözlemleri 1–4, 8; grafik ve bağışıklık yok) | Yaşam katmanı |
| **A4** | A3 + bağışıklık (7, iki-sinyal kapısı) | Bağışıklık |
| **A5** | Tam sistem: A4 + yaşayan grafik (5, 6) + stigmerji + evrimsel gözlemler + öncülük | Bütün katmanlar |

**Kontroller:**

* **A5-karışık:** kaynak akışı zamanda blok-karıştırılır. Tabana çökmeli; çökmezse sızıntı var demektir.
* **A5-donmuş:** evrim kapalı (genomlar sabit). Evrimin katkısını gösterir.
* **A5-cansız-tohum:** tek tohum ile topluluk karşılaştırması.
* **Pozitif kontrol:** hedefin kendisi özellik olarak verilir; ≈ %100 olmalı (boru hattı denetimi).

---

## 7. Değerlendirme ölçütleri

**Eşleştirme kuralı.** $d_a$ yönlü bir alarm $t_a$ anında olsun. Alarm, aynı yönlü DC olayı $j$ ile
$t_e(j)-W_\text{ön}\le t_a\le t_c(j)$ ise eşleşir ($W_\text{ön}$ = 10 dk). Her olay en çok bir kez
eşleşir: ilk alarm. Aynı penceredeki diğer alarmlar "yineleme" sayılır. $t_c$'den sonraki alarmlar "geç"
olarak ayrı raporlanır. Eşleşmeyen alarmlar yanlış pozitiftir.

| Ölçüt | Tanım |
|---|---|
| Kesinlik | $TP/(TP+FP)$ |
| Geri çağırma | $TP/\#\text{olay}$ |
| Yanlış alarm hızı | $FP$/saat |
| Öncülük süresi | $L=t_c-t_a>0$ (fiyat onayına göre ne kadar önce) |
| Öngörü payı | $A=t_e-t_a$ (negatifse uç noktadan sonra, onaydan önce) |
| Tespit gecikmesi | $\delta=t_a-t_e$ (uç noktaya göre) |
| Kalibrasyon | Brier skoru, güvenilirlik diyagramı, ECE (10 kutu) [G: Gneiting & Raftery 2007, doi:10.1198/016214506000001437] |
| Rejimler arası kararlılık | Ölçütlerin oynaklık tercillerine, trend/yatay günlere ve güne göre dağılımı; en kötü gün; varyasyon katsayısı |
| Sınıf ayrımı | Gerçek dönüş / geçici geri çekilme / oynaklık patlaması karışıklık matrisi |

**Birincil uç nokta (ön kayıt) [V].** FPR = 0,5/saat'te $\Delta$geri çağırma(A5 − A1). İkincil uç nokta:
eşleşen olaylarda medyan $\Delta L$. Her ikisi gün-blok bootstrap %95 GA ile raporlanır.

---

## 8. Sızıntı, aşırı uyum ve "uygunluk hilesi" önlemleri

| Risk | Örnek | Önlem |
|---|---|---|
| İleri bakış (ölçek/bin) | CESA Lab 0.1: bin kenarları tüm verinin `pmin/pmax`'ından, ölçek tüm verinin %95 kantilinden | Çapa ilk olaydan; ölçekler kayan geçmişten (I8). "Sızıntı ajanı" testi: gelecekteki veriyi rastgele boz, geçmiş çıktılar değişmemeli |
| Etiket sızıntısı | Hedef penceresi ile özellik penceresinin örtüşmesi | Eğitimde **arındırma + ambargo** (≥ ufuk $h$ + 30 dk) [López de Prado 2018, *Advances in Financial ML*, Wiley; DOI yok] |
| Tohum seçimi | En iyi tohumu raporlamak | Bütün $R$ tohum raporlanır; tohum listesi ön kayıtta |
| Tasarım iterasyonu (çatallanan yollar) | Test günlerine bakıp parametre değiştirmek | **Dokunulmamış son test günleri** yalnız bir kez açılır; parametreler ortalama-alan analizinden (MATHEMATICAL_MODEL §5) ve eğitim katından gelir |
| Geri test aşırı uyumu | Birçok yapılandırmadan en iyisini seçmek | Denenen yapılandırma sayısı kaydedilir; PBO tahmini [G: Bailey, Borwein, López de Prado & Zhu, doi:10.21314/JCF.2016.322] |
| Çoklu karşılaştırma | 5 hipotez × 3 eşik × 2 ufuk | Holm–Bonferroni; birincil uç nokta tek |
| Uygunluk hilesi | Hücrelerin veri bozukluğundan sahte besin alması | Karantina, tik başına enerji sınırı, provenans (MATHEMATICAL_MODEL §8) |
| Hayatta kalma yanlılığı | Yalnız "ilginç" günleri seçmek | Gün listesi takvimden ardışık seçilir, ön kayıtta |

---

## 9. Doğrulama protokolü

1. **Veri bölümü:** $D$ ardışık gün. Walk-forward: eğitim günleri $[1..m]$, ambargo, test günü $m+1$;
   kaydırarak. Son $D_h$ gün (≥ %20) **tamamen dokunulmamış** tutulur.
2. **Evrim çevrimiçi çalışır.** Popülasyon durumu eğitimden teste taşınır (canlı sistemde de böyle olur).
   Hiperparametreler test başlamadan dondurulur.
3. **Tohumlar:** $R\ge10$, her yapılandırma için aynı tohum listesi.
4. **İstatistik:** gün-blok bootstrap (≥ 2.000 yeniden örnekleme) ile fark GA'ları. Holm düzeltmesi.
5. **Karar kuralları:** bir hipotez yalnız birincil uç noktada GA alt sınırı > 0 **ve** ≥ 2 eşikte ($\theta$)
   aynı yönde sonuçla "destek gördü" sayılır. Aksi hâlde "desteklenmedi" yazılır. Sonuç ne olursa olsun
   raporlanır.

### Veri planı ve test edilebilirlik

| Veri | Durum | Test edilebilen |
|---|---|---|
| Binance spot işlemleri, 1 gün (3,86 M; elde) | Hazır | Aşama 4a duman testi, olay-çalışması keşfi (istatistiksel güç yok) |
| Binance USDⓈ-M `aggTrades`, ≥ 60 gün (`data.binance.vision`, ~24 MB/gün) | **İndirme onayı gerekir** | H1–H4 (TRADE_ONLY kipi), H5 |
| Canlı L2 günlüğü (`arsiv/service/recorder.mjs`, ~1,7 GB/gün) | **Kaydedilmedi** | L2 özellikleri, S2/S3 tipi gerçek olaylar. En az 14 gün önerilir |
| Binance `bookDepth` (30 s kümülatif derinlik) | Tarihsel var | Kaba derinlik dengesizliği (A1'e ek) |

Güç kabası [V]: θ = 0,5 % için günde ~10–30 DC olayı varsayılırsa, 60 gün ≈ 600–1.800 olay eder. Kesin sayı
Aşama 4'te ölçülür.

---

## 10. Sentetik senaryolar (Aşama 3) [G: Farmer, Patelli & Zovko 2005, doi:10.1073/pnas.0409157102; Cont, Stoikov & Talreja 2010, doi:10.1287/opre.1090.0780; Huang, Lehalle & Rosenbaum 2015, doi:10.1080/01621459.2014.982278]

Simülatör: sıfır-zekâlı (ZI) limit emir defteri. Limit, piyasa ve iptal emirleri seviye başına Poisson
yoğunluklarıyla gelir. Yoğunluklar rejim takvimine bağlıdır. İsteğe bağlı olarak kuyruk-tepkili
uzantı kullanılır. Yer gerçeği (rejim etiketleri) bilinir.

| # | Senaryo | Yer gerçeği | Beklenen taban davranışı | Ne sınanır |
|---|---|---|---|---|
| S0 | Sıfır: durağan, dengeli akış | rejim yok | Alarm ≈ ARL₀ | H0a, kalibrasyon |
| S1 | Akış rejimi değişimi (alış olasılığı 0,62 → 0,38; CESA tipi) | anlık değişim | OFI kolayca yakalar | H0b: aşağılık olmamalı |
| S2 | **Gizli likidite rejimi:** akış dengeli, ask yenilenmesi azalıyor, sonra fiyat yükseliyor | yenilenme değişim anı | OFI geç yakalar | L2'de yaşayan sistemin olası avantajı (H2, H3) |
| S3 | Emilim → kırılım: alışlar artar, ask yenilenir (fiyat düz), sonra yenilenme durur | kırılım anı | Fiyat ve OFI geç | H2 |
| S4 | Yüksek oynaklık, sürüklenme yok | dönüş yok | Yön alarmı olmamalı | Sahte sinyal |
| S5 | Düşük likidite (derinlik ÷5, yoğunluk ÷3) | — | — | Yok oluş, tohum bankası, kararlılık |
| S6 | Ani akış dönüşü | anlık | — | Tespit gecikmesi |
| S7 | Geçici akış patlamaları (5–20 s) | rejim yok | Yanlış alarm riski | H5 |
| S8 | **Borsa kesintisi:** 30 s boşluk, sıra kırılması, 1.000 işlemin yinelenmesi, sıra dışı zaman damgaları | bozulma aralıkları | — | Doğuştan bağışıklık; nüfus patlaması/çöküşü olmamalı (I6, karantina) |
| S9 | Düşmanca gürültü: uzak seviyelerde ekle-iptal patlamaları (spoofing benzeri) | rejim yok | — | Kemotaksisin yemlenmeye dayanıklılığı |
| S10 | Yavaş kayan rejim | kademeli | CUSUM | Yenilik/kalıcılık |
| S11 | Tekrarlayan rejim (A→B→A→B) | bilinen geçişler | — | H5 hafıza: ikinci B geçişinde gecikme↓ |

**Uyarı [G: CESA Lab 0.1 deneyimi].** Sentetik başarı gerçek piyasa başarısı değildir. Yalnız boru hattının
doğru çalıştığını ve değişmezlerin tuttuğunu gösterir.

---

## 11. Ön kayıt şablonu (`ON_KAYIT_LIVING.md`, test öncesi doldurulur)

```
Tarih / commit / veri SHA-256:
Veri günleri (eğitim / ambargo / test / dokunulmamış):
Sistem yapılandırması (A1..A5, parametre dosyası SHA-256):
Tohum listesi:
Birincil uç nokta: ΔRecall@FPR=0,5/saat (A5 − A1), θ = 0,5 %, h = 300 s
İkincil uç noktalar: medyan ΔL, Brier, sınıf karışıklığı
Hipotezler ve yanlışlanma ölçütleri: (§2 tablosu, değiştirilmeden)
Çoklu test düzeltmesi: Holm
Denenen yapılandırma sayısı (bu ana kadar):
İmza: bu kayıttan sonra test günleri bir kez açılır.
```
