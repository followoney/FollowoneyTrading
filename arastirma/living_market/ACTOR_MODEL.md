# ACTOR MODEL — Aktörler, roller ve sınırlar

Etiketler: **[G]** bilinen gerçek · **[V]** varsayım/tasarım · **[H]** hipotez.
Bağlam: [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md).

**İlke:** Hücrelere strateji öğretilmez. Hücrelere algılama, etkileşim, hafıza, adaptasyon ve evrim
**kapasiteleri** verilir. Rol, bu kapasitelerin kolektif davranışından **ortaya çıkar** ve sonradan
**ölçülür**.

---

## 1. Önce asgari yetenekler: her biri nerede yaşamalı?

Her yetenek için üç yerden biri seçildi:

* **Genom** (hücreler arasında değişen, kalıtılan, evrimleşen kapasite);
* **Sistem mekanizması** (herkes için aynı fizik kuralı);
* **Ayrı katman** (bağışıklık, grafik).

Kural: bir yetenek **yerel bilgiyle** yapılabiliyorsa hücrededir. **Küresel görüş** gerektiriyorsa
katmandadır. Çeşitlenmesi gerekmiyorsa sistem mekanizmasıdır.

| Yetenek | Yer | Gerekçe |
|---|---|---|
| Algılama (hangi kanallar) | **Genom** (sensör ağırlıkları $w$) | Farklı hücrelerin farklı şeylere duyarlı olması nişleri ve çeşitliliği doğurur [V] |
| Yerel gradyan analizi | **Sistem** (sabit kemotaksis kuralı) + **genom** (duyarlılık $\chi$, alıcı alan $r$) | Kural herkes için aynı fizik; şiddeti ve menzili kalıtsal |
| Zaman hafızası | **Genom** (zaman ölçeği $\tau$) + **hücre durumu** (EWMA izleri) | Hızlı/yavaş algılayıcılar arasındaki seçilim kendi başına bir gözlemdir (H4) |
| Komşuluk oluşturma | **Grafik katmanı** (L6) | Kenar, iki hücrenin ilişkisidir. Tek hücrenin kararı değildir, yeri grafik katmanıdır. Hücrenin "komşu seçmesi" yeni bir strateji kapısı açardı [V] |
| Komşuluk değişimini algılama | **Hücre durumu** (yerel yoğunluk ve kendi-tür oranı, algı girdisi olarak) | Yerel ve ucuz |
| Ortak iz bırakma | **Genom** (bırakma oranı $\delta$) + **sistem** (L8 feromon fiziği) | Kim ne kadar iz bırakır: kalıtsal. İzin fiziği: ortak |
| İzlere tepki | **Genom** (afinite vektörü $a$, ± işaretli) | Çekilme/itilme çeşitliliği tek sinyale çöküşü önler |
| Anomali tanıma | **Bağışıklık katmanı** (L5) | Venue'lar arası ve popülasyonlar arası küresel görüş gerekir. Her hücreye koymak $N$ kat maliyet ve ilişkili gürültü üretir [V] |
| Adaptasyon (ömür içi) | **Genom** (öğrenme hızı $\zeta$) + **sistem** (sınırlı Hebb tipi kural) | Kapatılabilir (ablasyon). Varsayılan küçük |
| Bilgi paylaşımı | **Yalnız stigmerji** (L8) | Doğrudan mesajlaşma yok: $O(1)$ maliyet, yerellik, doğal unutma [V] |
| Çoğalma | **Sistem** (enerji eşiği kuralı) + **genom** (eşik $\theta_b$) | |
| Mutasyon | **Evrim motoru** (L7) + **genom** (öz-uyarlamalı adım $\mu$) | Evrim stratejileri literatürü [G: Beyer & Schwefel 2002, doi:10.1023/A:1015059928466] |
| Enerji yönetimi | **Hücre durumu** ($E$) + **sistem** (maliyet fonksiyonu, tamsayı defter) | Enerji sınırlı hesap/yaşam bütçesidir. PnL değildir |

**Sonuç [V]: popülasyon başına tek hücre tipi**, kapasiteleri genomda. "Kâşif", "savunucu", "hızlı
algılayıcı" gibi roller **önceden tanımlanmaz**. Genom uzayında kümelenme (ekotip) olarak ortaya çıkarsa
ölçülür (§8).

---

## 2. Seviyeler

| Seviye | Tanım | Aktör mü? | Neden |
|---|---|---|---|
| **1. Cell** | Algılayan, hareket eden, beslenen, çoğalan, ölen temel birim | **Evet** | Bütün yaşam mekanikleri burada |
| **2. Organism** | Birden çok hücrenin ortak genomlu, ortak enerjili işlevsel birimi | **Hayır (şimdilik)** | İhtiyacı gösteren bir kanıt yok. Eklemek yeni parametreler ve hata yüzeyi getirir. §7'deki ölçüt sağlanırsa eklenir |
| **3. Population** | Aynı soydan (B veya S) bütün hücreler | Kolektif, aktör değil | Kaynak eşlemesi ve istatistik düzeyi |
| **4. Immune Layer** | Ekosistemi denetleyen katman: doğuştan dedektörler + adaptif prototip ajanları | **Evet** (adaptif kısmı) | §5'teki karşılaştırma |
| **5. Collective Structure** | Dinamik grafikte ortaya çıkan bileşen ve topluluklar | Gözlem, aktör değil | Genomu yok, enerjisi yok. Ölçülür, yönetilmez |

---

## 3. Cell — tanım kartı

| Alan | Tanım |
|---|---|
| **Görevi** | Kendi soyunun kaynağını (alıcı ya da satıcı akışı) bulmak ve tüketmek; yaşamak; iz bırakmak. Hücrenin "piyasa hakkında hüküm vermek" diye bir görevi yoktur. |
| **Algılayabildiği veriler** | Alıcı alanı $[x-r, x+r]$ içindeki alan kanalları $\bar\phi_c^{(\tau)}$ (genomun seçtiği ölçek), feromon alanları $M_m$, kendi-tür ve karşı-tür yerel yoğunluğu, kendi enerjisi ve gerilimi (son hasar). Fiyatın kendisini **mutlak** değer olarak görmez, yalnız yerel alanları görür. |
| **Etkileşebildiği hücreler** | Doğrudan: aynı bindeki kendi türüyle **kaynak paylaşımı**, aynı/komşu bindeki karşı türle **hasar alışverişi** (çapraz etki piyasa olaylarından gelir). Dolaylı: feromon üzerinden herkes. |
| **Genom** | §4 |
| **Enerji maliyeti** | $c(g) = c_0 + c_\eta\eta + c_r r + c_w\|w\|_1 + c_\chi\chi + c_\delta\delta + c_\zeta\zeta$ (tik başına) + hareket $c_v\lvert\Delta x\rvert$ |
| **Üreme koşulu** | $E\ge\theta_b(g)$ ve $N_\text{toplam}<K_\text{max}$ ⇒ ikiye bölünme (enerji yarıya, doğum maliyeti düşülür) |
| **Ölüm koşulu** | $E\le 0$ (açlık/hasar) · $\text{yaş}\ge A_\text{max}$ (yaşlanma) · bağışıklık **provenans karantinası** (yalnız bozuk veriden doğmuş/beslenmiş hücreler). Rastgele öldürme yok. |
| **Diğer hücrelerle sınırı** | Başka hücrenin durumunu okuyamaz/yazamaz. Mesaj göndermez. Yalnız ortak alanlar (kaynak, feromon) üzerinden etkileşir. |
| **Üretebildiği veri** | Konum, enerji, yaş, gerilim, bıraktığı izler, doğum/ölüm kayıtları, algı vektörü (grafik benzerliği için) |
| **Katkısının ölçümü** | Hasat verimi (hasat / maliyet); hayatta kalma süresi; yavru sayısı; Price denkleminde soyunun özellik kaymasına katkısı; bıraktığı izlerin sonradan **teyit oranı** (§MATHEMATICAL_MODEL 4.3); kenar ömrüne katkı. Bunlar **izlenir**, doğrudan ödül değildir (§MATHEMATICAL_MODEL 8). |

---

## 4. Genom — kapasiteler, strateji değil

| # | Gen | Aralık | Ne kapasitesi | Maliyeti var mı |
|---|---|---|---|---|
| 1 | soy $\ell$ | {B, S} | Hangi kaynağı yiyebilir. **Değişmez** (mutasyona uğramaz) | — |
| 2 | sensör ağırlıkları $w\in[-1,1]^C$ | | Hangi alan kanallarını, hangi işaretle algılar | $c_w\|w\|_1$ |
| 3 | alıcı alan $r$ | 0…5 bin | Ne kadar uzağı görür | $c_r r$ |
| 4 | zaman ölçeği $\tau$ | 0,2…120 s (log) | Ne kadar geçmişi hatırlar | $\tau$'ya bağlı EWMA kanalı seçimi |
| 5 | kemotaksis duyarlılığı $\chi$ | ≥ 0 | Gradyanı ne kadar izler | $c_\chi\chi$ |
| 6 | feromon afiniteleri $a\in[-1,1]^{3}$ | | Tutma / kırılma / cephe izlerine çekilme (+) ya da itilme (−) | — |
| 7 | iz bırakma $\delta$ | ≥ 0 | Ortak hafızaya ne kadar yazar | $c_\delta\delta$ |
| 8 | keşif gürültüsü $\sigma$ | ≥ 0 | Rastgele dolaşma | hareket maliyeti üzerinden |
| 9 | hasat verimi $\eta$ | (0, 1] | Kaynaktan ne kadar enerji çıkarır | $c_\eta\eta$ (pahalı) |
| 10 | üreme eşiği $\theta_b$ | $[E_\text{min}, E_\text{max}]$ | Erken/az enerjiyle mi, geç/çok enerjiyle mi çoğalır (r/K stratejisi) | dolaylı |
| 11 | plastisite $\zeta$ | ≥ 0 | Ömür içi sensör ağırlığı uyarlama hızı | $c_\zeta\zeta$ |
| 12 | mutasyon adımı $\mu$ | log-normal öz-uyarlama | Yavrularının ne kadar farklılaşacağı | — |

**Neden "strateji değil" [V].** Hareket kuralı (kemotaksis) ve beslenme kuralı herkes için aynı fiziktir.
Genom yalnız şunları ayarlar: neyi, ne kadar uzaktan, ne kadar geçmişle algıladığı; ne kadar güçlü
tepki verdiği; neye ne kadar yazdığı. Hiçbir gen "fiyat X ise şunu yap" biçiminde değildir. Maliyetler
her kapasiteye bir bedel koyar: "her şeyi algıla, çok hızlı tepki ver" genomu pahalıdır. Bu, niş
ayrışmasının ekonomik temelidir.

---

## 5. Popülasyonlar: Buyer (B) ve Seller (S)

Her popülasyon aynı hücre tipindedir. Fark yalnız **kaynak eşlemesindedir**. Bu eşleme
[G: Cont, Kukanov & Stoikov 2014, doi:10.1093/jjfinec/nbt003] emir defteri olay ayrışımına dayanır.

### 5.1 Kaynak, hasar ve iyileşme eşlemesi

| Piyasa gözlemi (bin $x$, tik $k$) | B hücreleri için | S hücreleri için | Kip |
|---|---|---|---|
| Agresif alış hacmi $a^+(x)$ (işlem fiyatı = ask seviyesi) | **besin** | $x$'teki S hücrelerine **saldırı** | TRADE_ONLY + L2 |
| Agresif satış hacmi $a^-(x)$ | $x$'teki B hücrelerine **saldırı** | **besin** | TRADE_ONLY + L2 |
| Saldırı sonrası seviye **tuttu** (fiyat $x$'i aşmadı) | — (B için harcanan saldırı) | **iyileşme** (emilen hacim kadar) | TRADE_ONLY (vekil) |
| Saldırı sonrası seviye **kırıldı** (tik içinde fiyat $x$'in ötesine geçti) | **bölge kazanımı** (ek besin) | **hasar** | TRADE_ONLY (vekil) |
| Bid ekleme $add^b(x)$ / bid yenilenmesi | **besin** (destek) | — | yalnız L2 |
| Ask ekleme $add^a(x)$ | — | **besin** / iyileşme | yalnız L2 |
| İptal $cnc^{b,a}(x)$ (açıklanamayan azalış) | kendi tarafında **çekilme gerilimi** (enerji kaybı yok, algı girdisi) | aynı | yalnız L2 |
| Tasfiye $liq^\pm$ | satış tasfiyesi B'ye saldırı, alış tasfiyesi S'ye saldırı | | varsa |

**Okuma.** Alıcılar satıcı duvarını yiyip geçerse satıcı hücreleri o seviyede ölür, alıcılar orada
çoğalır. Duvar yenilenip tutarsa (emilim) satıcı hücreleri beslenir, alıcılar boşuna enerji harcar. Bu,
"satıcı yayılmasının yavaşlaması" ve "satıcı yapısının bozulması" gibi brif senaryolarının **ölçülebilir**
karşılığıdır [H].

**TRADE_ONLY sınırı [G: FEED_CAPABILITIES.md].** Pasif taraf yalnız dolum olarak görünür. İptal ve
eklemeler görünmez. "Tuttu/kırıldı" vekili tik içi fiyat yolundan hesaplanır. FULL_L2 kipi canlı kayıt
gerektirir (Binance'in tarihsel artımlı L2'si yoktur).

### 5.2 Popülasyon düzeyi ürünler

$N_P(t)$, enerji toplamı, yoğunluk profili $\rho_P(x,t)$, büyüme hızı, genom dağılımı ve çeşitliliği,
soy ağacı, Price denklemi seçilim farkları (MATHEMATICAL_MODEL §7.3).

### 5.3 Yok oluşa karşı tohum bankası [V]

"Savaş" modelinin bir tarafı tamamen yok olursa ikinci taraf anlamını yitirir. $N_P<N_\text{min}$ olunca
popülasyonun **genom arşivinden** (geçmişte başarılı ve çeşitli genomlar) küçük bir göç verilir. Göç
**doğum sayılmaz**, ayrı kaydedilir (I13). Göç sırasında o popülasyonun gözlemleri "tohum bankası
etkin" bayrağı taşır.

---

## 6. Collective Structure (kolektif yapı)

* **Tanım.** Dinamik grafikte (L6) bağlantılı bileşenler ve topluluklar. Topluluklar etiket yayılımıyla
  çevrimiçi, Leiden ile çevrimdışı doğrulama için bulunur
  [G: Traag, Waltman & van Eck 2019, doi:10.1038/s41598-019-41695-z].
* **Kimlik izleme.** $t$ ve $t-\Delta$ toplulukları, hücre kümelerinin Jaccard örtüşmesiyle eşlenir.
  Bu sayede bir "koloninin" doğumu, bölünmesi, birleşmesi ve ölümü kaydedilir.
* **Ürettiği veri.** Topluluk boyutları, soy saflığı (B/S oranı), fiyat aralığı, ömür, bölünme/birleşme
  olayları, NMI geçişi.
* **Neden aktör değil [V].** Genomu yoktur, enerjisi yoktur, kararı yoktur. Aktör yapmak, hücrelerden
  bağımsız bir "yönetici" doğurur ve kolektif davranışın ortaya çıkış iddiasını bozar.

---

## 7. Organism ne zaman eklenir? (kanıt ölçütü)

Organizma seviyesi ancak şu üçü **birlikte** sağlanırsa tanımlanır:

1. Topluluk düzeyi gözlemler (§6), hücre-düzeyi toplamların açıklayamadığı ek bilgi taşır (ablasyonda
   anlamlı fark).
2. Aynı topluluk birden çok tik boyunca kimliğini korur (medyan ömür ≫ hücre ömrü).
3. Ortak bir işlev tanımlanabilir (ör. bir fiyat seviyesini birlikte "savunma") ve bu işlev için ortak
   kaynak/genom gerekçesi gösterilebilir.

Bu sağlanmadan eklemek, "gereksiz biyolojik benzetme" yasağına aykırıdır.

---

## 8. Bağışıklık sistemi: ayrı tür mü, dağıtık mı, ortak katman mı?

### 8.1 Seçeneklerin karşılaştırması

| Seçenek | Artı | Eksi | Ablasyon kolaylığı | Maliyet |
|---|---|---|---|---|
| **(a) Ayrı canlı tür** (fiyat kafesinde dolaşan bağışıklık hücreleri) | Biyolojik benzerlik; görsel | Fiyat kafesinde yaşayan bir ajan, venue kesintisi veya popülasyon topolojisi gibi **küresel** olguları göremez. Ayrıca kaynak/enerji tanımı zorlaşır: neyle beslenecek? | Orta | $O(N_I)$ |
| **(b) Dağıtık** (her hücrede anomali geni) | Yerel tepkiler | $N$ kat maliyet; hücreler aynı girdiyi gördüğü için **ilişkili** yanlış alarmlar; küresel tutarlılık yok; hücreleri karmaşıklaştırır | Zor (her hücrede) | $O(N)$ |
| **(c) Ortak katman** (merkezi gözlemci) | Küresel görüş, ucuz, kalibre edilebilir, tek anahtarla kapatılır | "Canlı" değil; uyarlanma ayrıca tasarlanmalı | **Kolay** | $O(p)$ |

### 8.2 Karar [V]: hibrit — ortak katman + adaptif repertuvar

* **Doğuştan bağışıklık (sabit, evrimleşmez):** veri bütünlüğü ve şok dedektörleri. Venue sessizliği
  (boşluk), sıra kırılması (Binance U/u/pu), saat kayması, yinelenen işlem kimliği, çapraz defter (bid ≥
  ask), olay hızı patlaması. Hızlı ve kural tabanlıdır.
* **Adaptif bağışıklık (ayrı "tür", ama gözlem uzayında yaşar):** bir **prototip repertuvarı**. Her
  prototip bir "hafıza hücresi"dir: popülasyon/grafik/alan gözlem vektörlerinin bir merkezi ve
  kovaryansı. Doğar (yeni ve kalıcı bir durum görüldüğünde), olgunlaşır (eşleşen durumlara doğru kayar,
  klonal seçilim), unutulur (kullanılmazsa söner) [G: de Castro & Von Zuben 2002,
  doi:10.1109/TEVC.2002.1011539; Forrest ve ark. 1994, doi:10.1109/RISP.1994.296580]. Fiyat kafesinde
  dolaşmaz, piyasa kaynağı yemez.
* **Hücrelerde yalnız "gerilim" algısı:** son hasar oranı, yerel ve ucuz. Anomali kararı hücrede
  değildir.

### 8.3 Bağışıklık aktörleri — tanım kartları

| Alan | Doğuştan dedektör | Adaptif prototip ajanı |
|---|---|---|
| **Görevi** | Bozuk/eksik veri ve ani şokları işaretlemek; etkilenen kanalları karantinaya almak | Olağan durumları öğrenmek (tolerans), yeni ve kalıcı durumları tanımak (antijen), geçmiş rejimleri hatırlamak (hafıza) |
| **Algıladığı veri** | `CanonicalEvent` provenansı, venue başına hız, sıra numaraları, zaman damgaları | Standartlaştırılmış gözlem vektörü $o(t)$ (TREND_DETECTION §3) |
| **Etkileşimi** | L1/L2'ye karantina bayrağı; L3'e "bu tikte bu venue'dan kaynak yok" | Diğer prototiplerle rekabet (en yakın prototip eşleşir); L7'ye hipermutasyon sinyali; L9'a alarm |
| **Genomu** | Yok (sabit eşikler; eğitim katında kalibre) | Merkez $\mu_j$, kovaryans $\Sigma_j$, yarıçap $\rho_j$, sönme hızı |
| **Enerji maliyeti** | Sabit, küçük | Repertuvar sınırı $R_\text{max}$=64; her prototip tik başına sabit değerlendirme maliyeti |
| **Üreme koşulu** | — | Yenilik skoru $\nu>\theta_\nu$, **kalıcı** biçimde ($\ge T_p$ süre) ⇒ yeni prototip (antijen teyidi) |
| **Ölüm** | — | Uzun süre eşleşmeme (unutma) ya da repertuvar dolunca en az kullanılan |
| **Sınırı** | Hücre öldürmez. Yalnız provenansı bozuk hücreleri karantinaya alır | Hücrelere doğrudan dokunmaz. Yalnız sinyal üretir |
| **Ürettiği veri** | Bayraklar, karantina aralıkları | Yenilik $\nu(t)$, CUSUM $g(t)$, alarmlar (tür, yön, güven, kanıt kanalları), hafıza eşleşmesi ("bu rejim daha önce görüldü mü?") |
| **Katkı ölçümü** | Sentetik bozulma senaryolarında tespit oranı (gerçek etiket var: biz enjekte ediyoruz) | Sıfır dönemlerde yanlış alarm oranı (ARL₀); alarm sonrası sapmanın **kalıcılık** oranı (nedensel, gecikmeli takas); ablasyon A3→A4 farkı |

**Bağışıklığın yapmadığı [V]:** alıcı ya da satıcı tarafını desteklemez. Rastgele hücre öldürmez.
Fiyat etiketiyle eğitilmez. Değerlendirmenin bağımsız kalması için, bağışıklığın uygunluğu fiyat
dönüşlerine değil, öz-denetimli kalıcılık ölçütüne bağlıdır.

### 8.4 Biyolojik kavram → matematiksel karşılık

| Kavram | Karşılık |
|---|---|
| Doğuştan bağışıklık | Sabit kurallı bütünlük dedektörleri + sağlam (robust) z-skor şok testi |
| Adaptif bağışıklık | Çevrimiçi prototip kümeleme (klonal seçilim ≈ öğrenme hızlı k-merkezler) |
| Antijen tanıma | Yenilik skoru $\nu(t)=\min_j d_{\Sigma_j}(o(t),\mu_j)$ (Mahalanobis) |
| Bağışıklık hafızası | Kalıcı prototipler + eşleşme sayaçları |
| Tolerans | "Kendi" kümesi: sakin dönemlerde öğrenilen prototipler; bunlara yakın durumlar alarm üretmez |
| Yanlış pozitif kontrolü | CUSUM eşiği hedef ARL₀'a kalibre [G: Page 1954, doi:10.1093/biomet/41.1-2.100] + **iki-sinyal kuralı** (alarm için yenilik **ve** farklı bir gözlem ailesinden "tehlike" teyidi) [G: Matzinger 1994 tehlike kuramı, doi:10.1146/annurev.iy.12.040194.005015] |

---

## 9. Katkıların ölçümü — özet

| Aktör/yapı | Birincil katkı ölçüsü | Ablasyon basamağı |
|---|---|---|
| Hücre yaşamı (B, S) | Popülasyon gözlemlerinin order-flow tabanına göre ek bilgisi | A1 → A3 |
| Dinamik komşuluk (cansız) | Fiyat-seviyesi etkinlik grafiği (CESA tipi) metriklerinin ek bilgisi | A1 → A2 |
| Bağışıklık | Aynı geri çağırmada yanlış alarm azalması | A3 → A4 |
| Yaşayan grafik + stigmerji + evrimsel gözlemler | Ek öncülük süresi / kesinlik | A4 → A5 |
| Evrimin kendisi | Dondurulmuş genom kontrolüne göre fark | A5 vs A5-donmuş |
| Zamansal yapı | Zamanı karıştırılmış kaynakla koşu (kontrol) tabana çökmeli | A5 vs A5-karışık |

## 10. Açık sorular

1. Çapraz hasar yalnız aynı binde mi, yoksa $\pm1$ bin çekirdekle mi? Başlangıç: aynı bin + %25 komşu [V].
2. Plastisite ($\zeta$) varsayılan olarak açık mı kalsın? Başlangıç: açık, küçük; ablasyonla sınanır.
3. Çok-venue durumunda soylar venue'ya göre mi ayrışsın (B_binance, B_hyperliquid)? İlk sürümde hayır,
   tek venue.
