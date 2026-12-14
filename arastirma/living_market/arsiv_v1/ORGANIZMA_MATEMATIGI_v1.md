# ORGANİZMA MATEMATİĞİ — von Neumann hücreleri, operatör cebirleri, süperpozisyon ve gürültü

**Amaç.** Yaşayan grafik organizmasının dayandığı matematiği seçmek. Her primitif için şunlar verilir:

* matematiksel tanım;
* sağladığı **kanıtlı** özellik;
* organizmadaki görevi;
* hesap maliyeti;
* sınırı.

Etiketler: **[L]** literatürde kanıtlı (DOI'ler Crossref ile 2026-12-01'de doğrulandı,
`kaynak_dogrulama.json`) · **[B]** burada türetildi/ispatlandı · **[H]** test edilmemiş hipotez ·
**[V]** tasarım varsayımı.

> **Dürüstlük çerçevesi.** Piyasa verisi klasiktir: kuantum etkisi yoktur. "Süperpozisyon", "von Neumann
> cebiri", "kuantum gürültü temizleme" kavramları burada **ortak bir matematik dili** olarak kullanılır.
> Değişmeli (klasik) özel durumları, bilinen ve ispatlı klasik algoritmalara indirgenir (Wonham süzgeci,
> medyan oylaması, Kalman). Bu indirgeme açıkça gösterilir. Kuantum hesaplama ya da kuantum üstünlüğü
> iddiası yoktur.

---

## 1. Ana tez: fiyat grafiği iç içe geçmiş bir zincirdir (Matruşka)

### 1.1 Zincir

$k$. mumun kapanışı, $k+1$. mumun açılışıdır: $C_k=O_{k+1}$. Bu, fiyat yolunun **birleştirilmesidir**
($X=X_1\ast X_2\ast\cdots$). Event Algebra çalışmasında gösterildiği gibi, OHLCV bu birleştirme altında
bir **monoiddir** [B, `event_algebra/EVENT_ALGEBRA_RESEARCH.md` §1.2]:

$$(O_1,H_1,L_1,C_1,V_1)\odot(O_2,H_2,L_2,C_2,V_2)=(O_1,\max(H_1,H_2),\min(L_1,L_2),C_2,V_1+V_2).$$

### 1.2 Matruşka: küçük zaman dilimi büyüğü doğurur

$\ell$ ölçek seviyesi (1 s, 5 s, 15 s, 1 dk, 5 dk, 15 dk, 1 sa) olsun. Her üst seviye mumu, alt seviye
mumlarının sıralı katlamasıdır:

$$\text{Mum}_{\ell+1}[n]=\bigodot_{k\in n}\text{Mum}_\ell[k].$$

**Önerme 1.1 (Matruşka nedenselliği) [B].** $\mathcal F_\ell(t)$, $t$'ye kadar $\ell$ seviyesindeki
mumların ürettiği bilgi (σ-cebiri) olsun. O zaman $\mathcal F_{\ell+1}(t)\subseteq\mathcal F_\ell(t)$ olur.
Yani üst seviyede **hiçbir şey**, alt seviyede bir şey olmadan değişemez.

*İspat.* Üst seviye mumu, alt seviye mumlarının deterministik bir fonksiyonudur (monoid katlaması). ∎

**Kolu kaldırma benzetmesinin matematiksel karşılığı.** Kol (üst ölçek) sinyal (alt ölçek) olmadan
kalkmaz. Bu **kesindir**.

**Dürüst sınır [B].** Tersi doğru değildir. Alt ölçek sürekli "kıpırdar" ve bunların çoğu üst ölçeğe
ulaşmaz. Önerme bir **öngörü garantisi değildir**. Asıl soru şudur: alt ölçekte "çöken" rejim, üst
ölçekteki dönüşü yanlış alarm maliyetine değecek kadar erken ve sık mı haber veriyor? Bu **[H-ORG1]**'dir
(§9).

### 1.3 Fiyat bantlarında da iç içelik

Seviye $\ell$'de bant genişliği $w_\ell=2^\ell$ baz puan seçilir [V]. Böylece her üst bant tam iki alt
bandın birleşimidir: **ikili (diyadik) iç içelik**. Bu, Haar çok-çözünürlüklü analizinin yapısıdır
[L: Mallat 1989, doi:10.1109/34.192463].

Sonuç: bant toplamları (likidite, akış) bir **önek toplamıyla** $O(1)$'de, kesin olarak elde edilir.
Zaman ekseni ile fiyat ekseni **aynı Matruşka yapısını** paylaşır.

### 1.4 Renormalizasyon görüşü

Alt ölçekten üst ölçeğe geçiş, Kadanoff'un blok dönüşümünün bir örneğidir
[L: Kadanoff 1966, doi:10.1103/PhysicsPhysiqueFizika.2.263; Wilson 1971, doi:10.1103/PhysRevB.4.3174].

* Gürültü ve ayrıntı kaba taneleme ile söner.
* Kalıcı yapı (trend) seviyeler arasında **sabit nokta** gibi davranır.

Bu bir yorum çerçevesidir. Kanıt iddiası değildir.

---

## 2. Von Neumann cebirleri: ortak dil

### 2.1 Tanım [L: Murray & von Neumann 1936, doi:10.2307/1968693]

$\mathcal H$ bir Hilbert uzayı, $B(\mathcal H)$ sınırlı operatörler olsun. $\mathcal M\subseteq B(\mathcal H)$
eşlenik altında kapalı, birim içeren bir cebirdir. Von Neumann'ın çift değiştirici (bicommutant) teoremi
gereği şu iki koşul denktir:

* $\mathcal M=\mathcal M''$;
* $\mathcal M$ zayıf operatör topolojisinde kapalıdır.

Böyle cebirlere **von Neumann cebiri** denir. Cebir üzerindeki pozitif, normlu doğrusal fonksiyonele
**durum** (state) denir.

### 2.2 Klasik ve kuantum aynı çatıda

* **Değişmeli** von Neumann cebirleri tam olarak $L^\infty(\Omega,\mu)$ biçimindedir: klasik olasılık.
  Durum, bir olasılık ölçüsüdür.
* **Değişmeli olmayan** örnek $M_n(\mathbb C)$'dir (kuantum). Durum bir yoğunluk matrisi $\rho$'dur.

### 2.3 Organizmada üç kullanım [B]

1. **Matruşka = alt cebirlerin filtrasyonu.**
   $\mathcal A_{1sa}\subset\mathcal A_{15dk}\subset\cdots\subset\mathcal A_{1s}$ (değişmeli). Üst ölçeğe
   geçiş, bir **koşullu beklentidir**: $E_\ell:\mathcal A_{\text{ince}}\to\mathcal A_\ell$. Kule özelliği
   $E_{\ell+1}E_\ell=E_{\ell+1}$ geçerlidir. Bu, §1.2'nin cebirsel ifadesidir.
2. **Rejim durumu.** Rejim gözlemleri $\{\uparrow,\downarrow,\leftrightarrow\}$, $M_3(\mathbb C)$'nin köşegen
   (değişmeli) alt cebirini üretir. Organizmanın her ölçekteki rejim inancı bir **durumdur**:
   $\rho_\ell=\operatorname{diag}(\pi_\ell)$.
   * Klasik veride köşegen dışı terimlerin (tutarlılıkların) fiziksel bir anlamı yoktur. Bu yüzden
     sıfırdırlar.
   * "Süperpozisyon" burada, karar verilene kadar **üç rejimin olasılıklı karışımıdır**.
3. **Değişmezlik nerede kırılır?** Piyasanın değişmeli olmayan yapısı kuantum durumda değil, **olay
   sırasındadır**: BUY→SELL ≠ SELL→BUY. Bu, Event Algebra'daki tensör cebiri ve Chen çarpımıyla zaten
   modellenmiştir: $S(X)\otimes S(Y)\ne S(Y)\otimes S(X)$. Organizma bu yapıyı akış–fiyat öncülüğünde
   (Lévy alanı) kullanır.

**Von Neumann entropisi.** $S(\rho)=-\operatorname{Tr}\rho\log\rho$. Köşegen $\rho$ için Shannon
entropisine eşittir. Organizmada **berraklık** $=1-S(\rho_\ell)/\log 3$ olarak gösterilir:

* 0: tam belirsiz;
* 1: tek rejime çökmüş.

---

## 3. Süperpozisyon, ölçüm ve gürültü temizleme

### 3.1 Kuantum süzgeci → klasik Wonham süzgeci [L]

**Kuantum süzgeci.** Sürekli ölçülen bir kuantum sistemi için en iyi durum kestirimi, Belavkin'in
kuantum süzgeç denklemidir
[L: Belavkin 1992, doi:10.1016/0047-259X(92)90042-E; Bouten, van Handel & James 2007,
doi:10.1137/060651239]. Sistemin gözlenen büyüklükleri **değişmeli** ise (klasik durum) bu denklem tam
olarak **Wonham süzgecine** indirgenir.

**Wonham süzgeci.** Bir sonlu-durumlu Markov zinciri, Gauss gürültüsü içinde gözlemlenirken, zincirin
durumunun en iyi (en küçük ortalama kare hatalı) kestirimini verir [L: Wonham 1964,
doi:10.1137/0302028]:

$$d\pi_t=Q^\top\pi_t\,dt+\big(\operatorname{diag}(h)-h^\top\pi_t\big)\pi_t\,\sigma^{-2}\big(dY_t-h^\top\pi_t\,dt\big).$$

**Ayrık biçim (gizli Markov modeli ileri adımı)**
[L: Rabiner 1989, doi:10.1109/5.18626; Hamilton 1989 rejim değişimi, doi:10.2307/1912559]:

$$\pi_{k+1}\propto\operatorname{diag}\big(p(y_{k+1}\mid i)\big)\,P^\top\pi_k.$$

**Neden bu, "süperpozisyon ile gürültü temizleme"dir?**

* Tek bir gürültülü gözlem durumu çökertmez. Kanıt, olabilirlik oranları aracılığıyla **birikir**.
* Markov geçişi $P$ eski inancı yavaşça "söndürür" (kuantum dilinde: Lindblad tipi yarı-grup
  [L: Lindblad 1976, doi:10.1007/BF01608499]; klasikte: unutma).
* Süzgeç, model doğruysa **ispatlı olarak en iyidir**. Daha iyisi yoktur.

**Maliyet.** Ölçek başına güncellemede $3\times3$ matris-vektör çarpımı ve 3 olabilirlik: yaklaşık 30
kayan nokta işlemi. 7 ölçek ≈ 210 işlem. **Hesap makinesi sınıfında.**

**Sağlam salınım: testin ortaya çıkardığı düzeltme [B, D].** İlk sürümde Gauss olabilirliği kullanıldı.
Test, 25 tutarlı yükseliş mumundan sonra **tek bir** aykırı mumun kararı düşüşe çevirdiğini gösterdi:
$y=(-2{,}5,-1,-0{,}5)$ için olabilirlik oranı ≈ 446:1'di. Gauss kuyrukları incedir, bu yüzden tek gözlemin
etkisi sınırsızdır. Çözüm, Student-t salınımıdır ($\nu=4$):

$$\log p(y_d\mid i)=-\tfrac{\nu+1}{2}\log\!\Big(1+\tfrac{(y_d-\mu_{i,d})^2}{\nu\,\sigma^2_{i,d}}\Big)-\tfrac12\log\sigma^2_{i,d}.$$

Tek gözlemin log-olabilirlik katkısı artık **logaritmik** büyür. Bu, Hampel'in sınırlı etki ilkesinin
süzgecin içindeki karşılığıdır. HMM ileri adımı t-salınımıyla da kesindir. Düzeltilmiş süzgeçte tek aykırı
gözlem kararı değiştirmez, gerçek dönüş ise ≤ 8 mumda (testte 3) karar değiştirir
(`testler/organizma.test.mjs`, test 7).

### 3.2 Çöküş = ardışık karar (SPRT) [L: Wald 1945, doi:10.1214/aoms/1177731118]

Organizma bir rejime **karar verdiğinde** (çöküş), log-olabilirlik oranı bir eşiği aşmış demektir. Wald'ın
ardışık olasılık oranı testi, verilen hata oranları için **beklenen gözlem sayısını en aza indirir**:
"refleks kadar hızlı" demenin istatistiksel karşılığı budur. Uygulamada sonsal olasılık eşiği **histerezis**
ile kullanılır: $\max\pi\ge0{,}7$ ile çöküş olur, karşı rejim $0{,}7$'yi geçene kadar karar korunur. Bu,
tek gözleme dayalı titreşimi (chatter) engeller.

### 3.3 Kuantum hata düzeltme ↔ borsalar arası tekrar kodu [B, L]

En basit kuantum hata düzeltme kodu, bilgiyi birden çok kopyaya yayar ve çoğunluk oyuyla düzeltir
[L: Shor 1995, doi:10.1103/PhysRevA.52.R2493; Nielsen & Chuang, doi:10.1017/CBO9780511976667].

Aynı ekonomik fiyat onlarca borsada **eşzamanlı kopyalar** olarak görünür (CEX + DEX). Bunlar bir
**tekrar kodudur**:

* **Uzlaşı fiyatı:** baz farkı düzeltilmiş borsa fiyatlarının **medyanı**. Tek bir borsanın hatası
  (kötü baskı, gecikme, birim hatası) medyanı değiştiremez. Medyanın kırılma noktası %50'dir.
* **Sapan baskı reddi:** $|p_m-P|>\max(5\text{ bp},\,6\,\text{MAD})$ ise baskı atılır. Bu, Hampel'in
  etki-fonksiyonu sağlamlığıdır [L: Hampel 1974, doi:10.1080/01621459.1974.10482962].
* **Ortak mod / farklı mod:** bütün borsalarda görülen hareket sinyaldir (ortak mod). Tek borsaya ait
  hareket o borsanın gürültüsüdür (farklı mod). Bu, kuantumdaki "eşevrelilikten arınmış alt uzay"
  fikrinin klasik karşılığıdır [B, yorum].

### 3.4 Verimli fiyat: Kalman yerel-seviye süzgeci [L: Kalman 1960, doi:10.1115/1.3662552]

$x_k=x_{k-1}+w_k$ (verimli fiyat), $y_k=x_k+v_k$ (mikro yapı gürültülü gözlem) olsun. Kazanç
$K=P/(P+R)$'dir. Mikro yapı gürültüsü literatürü [L: Zhang, Mykland & Aït-Sahalia 2005,
doi:10.1198/016214505000000169] bu ayrımın gerekçesidir. Organizmanın omurgası (fiyat lifi) Kalman
çıktısıyla çizilir. Mumlar ise ham uzlaşı fiyatından kurulur, böylece OHLC kesin kalır.

---

## 4. Von Neumann akıllı hücreleri

### 4.1 Kendini çoğaltan otomat [L: von Neumann 1966, *Theory of Self-Reproducing Automata*, ed. A. W. Burks, Univ. of Illinois Press (DOI yok); Langton 1984, doi:10.1016/0167-2789(84)90256-2]

Von Neumann'ın mimarisinde dört parça vardır:

* **A** evrensel yapıcı;
* **B** kopyalayıcı;
* **C** denetleyici;
* **Φ** tanım şeridi.

Şerit **iki farklı biçimde** kullanılır:

* A tarafından **yorumlanır**: yavrunun gövdesi kurulur.
* B tarafından **yorumlanmadan kopyalanır**: yavruya kendi şeridi verilir.

Bu ikilik sonsuz geri gidişi önler ve evrimin (şeritte mutasyon) önünü açar.

**Organizmadaki karşılık [B].**

| Von Neumann | Hücre |
|---|---|
| Φ (şerit) | Genom: $(\tau_m,\theta,g_\text{in},g_\uparrow,g_\leftrightarrow,g_\downarrow,\text{karışım},\text{refrakter})$ ve soy işareti (Alıcı/Satıcı) |
| A (yapıcı) | Genomu yorumlayıp nöron parametrelerini kuran işlev |
| B (kopyalayıcı) | Genomu mutasyonla kopyalayan işlev |
| C (denetleyici) | Yaşam döngüsü (enerji, ölüm, bölünme) |
| Yapıcı kol | Ölen komşu hücrenin **yerine** yavru kurulması (kafes sabit boyutludur) |

### 4.2 Von Neumann komşuluğu ve iki boyutlu Matruşka kafesi

Kafes $\Lambda=\{0,\dots,6\}\times\{-10,\dots,10\}$ (ölçek × fiyat bandı) = 147 alandır. Her alanda tam
bir hücre bulunur. Von Neumann komşuluğu dört komşudan oluşur:

* $(\ell,j\pm1)$: aynı ölçekte üst/alt fiyat bandı (**yanal**);
* $(\ell-1,j)$: bir alt ölçek, aynı göreli bant (**afferent**, aşağıdan yukarı: duyu → beyin);
* $(\ell+1,j)$: bir üst ölçek (**geri besleme**, yukarıdan aşağı).

Bu seçim Matruşka yapısının kendisidir: sinyal yalnız komşuluk üzerinden, **ölçek ölçek** yukarı
tırmanabilir.

### 4.3 Sinir hücresi: sızıntılı topla-ve-ateşle (LIF) [L: Gerstner & Kistler 2002, doi:10.1017/CBO9780511815706; ayrıntılı model Hodgkin & Huxley 1952, doi:10.1113/jphysiol.1952.sp004764]

$$V_i\leftarrow V_i\,e^{-\Delta/\tau_i}+g_{\text{in},i}\,s_i\,u_i+\sum_{n\in\mathcal N(i)}w_{n\to i}\,s_i s_n\,\text{ateş}_n,
\qquad V_i\ge\theta_i\Rightarrow\text{ateş},\ V_i\leftarrow0,\ \text{refrakter}.$$

* $s_i=\pm1$ soydur. $u_i$, hücrenin bandında ve ölçeğinde gürültüden arındırılmış **imzalı baskıdır**
  (akış + defter).
* Aynı soydan komşunun ateşlemesi uyarır, karşı soydan komşununki baskılar: **yanal inhibisyon**.
* LIF, Hodgkin–Huxley'in hesap makinesi sınıfına indirgenmiş biçimidir: hücre başına güncellemede ~10
  işlem.

### 4.4 Bölge savaşı: taraflı seçmen ve Moran süreci [L]

Ölen hücrenin yerine **en güçlü komşunun** kopyası gelir. Bu, kafes üzerindeki taraflı seçmen
(biased voter) dinamiğinin enerji ağırlıklı bir türüdür
[L: Clifford & Sudbury 1973, doi:10.1093/biomet/60.3.581; Holley & Liggett 1975,
doi:10.1214/aop/1176996306; Williams & Bjerknes 1972, doi:10.1038/236019a0; Liggett 1985,
doi:10.1007/978-1-4613-8542-4].

**Evrimsel grafik kuramı [L: Lieberman, Hauert & Nowak 2005, doi:10.1038/nature03204].** Düzenli
grafikler "izotermaldir". Göreli uygunluğu $r$ olan bir mutantın sabitlenme olasılığı, iyi karışmış Moran
sürecindekiyle aynıdır [L: Moran 1958, doi:10.1017/S0305004100033193]:

$$\rho(r)=\frac{1-1/r}{1-1/r^N}.$$

**Organizmada anlamı [B].** Kalıcı alıcı baskısı (alıcı hücrelerin enerji kazancı yüksek, yani $r>1$)
alıcı bölgesinin kafesi ele geçirme olasılığını ve hızını belirler. Kısa süreli gürültü ($r\approx1$)
bölge değiştiremez: sabitlenme olasılığı ≈ $1/N$. Bu, popülasyon dinamiğinin kendisinin bir **gürültü
süzgeci** olduğunun kanıtıdır.

**Kafes kenarı uyarısı.** Kafes sınırları (en alt/üst bant, en ince/kaba ölçek) daha az komşuya sahiptir.
Bu yüzden grafik tam düzenli değildir. Formül yaklaşıktır.

**Uygulamada üç düzeltme (sentetik testlerin ortaya çıkardığı) [B, D].**

1. **İlk-giren kilidi.** Ölen hücrenin yerine "en enerjik komşu" konunca bir sorun çıktı. Alış baskısı
   altındaki bir bantta ölen satıcının yerine, yan bantta beslenen başka bir satıcı geçiyordu. O da
   ölüyordu, ve her kopya vericinin enerjisini yarıya indiriyordu. Alan hiç alıcıya geçemiyordu. Dengeli
   akışta bile tek taraf kazanıyordu: satıcı ateşlemesi alıcının ~300 katı.

   Çözüm, gerçek taraflı seçmen kuralıdır. Adayın uygunluğu **yerel ortamla** çarpılır:
   $f_n=E_n\,\max\big(0,1+1{,}5\,s_n u_i\big)$. Ayrıca komşu tarama sırası rastgeledir.
2. **Stres kaynaklı soy mutasyonu.** Soy işareti de şeridin bir genidir. Yavru, ebeveyninin tarafına karşı
   bir baskı içinde doğarsa, tarafı $0{,}02+0{,}6\max(0,-s_p u_i)$ olasılıkla değişir. Bu, bakterilerdeki
   SOS yanıtına benzer: stres altında mutasyon hızı artar. Seçilim sonucu sonra sınar.
3. **Sinaptik saldırı ve destek.** Akış yalnız fiyata en yakın iki banda düşer. Bu yüzden bölge, sinir
   sinyali olmadan yayılamıyordu. Karşı soyun ateşlemesi alan hücreden $0{,}3\,w$ enerji yakar, kendi
   soyununki $0{,}12\,w$ besler. Ateşleme ödülü ise yalnız yerel kanıt varken verilir. Bu, boş bölgelerde
   kendiliğinden yayılan uyarılmayı önler.

Bu üçünden sonra sentetik sınamanın sonuçları şunlardır (iki tohum):

* Dengeli akışta bölge paylaşımı yaklaşık 0,35–0,65 arasında kalır.
* Alış evresinde alıcı ateşlemesi baskındır (> 5×), satış evresinde satıcı.
* Wonham çöküşü inceden kabaya tırmanır.

Bu bir **yapı sınamasıdır**, öngörü kanıtı değildir.

### 4.5 Mutasyon ve plastisite

* **Mutasyon (şerit kopyalama hatası).** Her gen $\mu$ olasılıkla log-normal sarsılır, sınırlar içine
  kırpılır. Rejim çöküşünden sonra o ölçekte kısa süreli **hipermutasyon** uygulanır (bağışıklık sinyali).
* **Plastisite (v2, şimdilik kapalı).** Oja kuralı (kararlı Hebb)
  [L: Oja 1982, doi:10.1007/BF00275687] ve ateşleme zamanına bağlı plastisite
  [L: Bi & Poo 1998, doi:10.1523/JNEUROSCI.18-24-10464.1998]. Ablasyonla açılacak.

### 4.6 Refleks yayı = iki zaman ölçekli sistem [B]

**Hızlı döngü (omurilik).** İnce ölçekli hücreler her 100 ms tikte güncellenir. Büyük bir süpürme
(defter duvarının yenmesi) olunca organizma "beyni" (kaba ölçek) beklemeden tepki verir: refleks flaşı ve
ince ölçek çöküşü.

**Yavaş döngü (korteks).** Kaba ölçekler kendi tempolarında güncellenir ($\ell=6$ için 8 s'de bir).

Matematikte bu, tekil pertürbasyonla ayrışan hızlı/yavaş alt sistemlerdir.

---

## 5. Seçilen primitifler (uygulamadaki karşılıkları)

| # | Primitif | Tanım | Kanıtlı özellik | Organizmadaki görevi | Maliyet | Motor modülü |
|---|---|---|---|---|---|---|
| P1 | OHLCV monoidi + zincir | §1.1 | Birleşmeli; üst ölçek = alt ölçek katlaması [B] | Matruşka mumları; $C_k=O_{k+1}$ zorunlu | $O(1)$/olay/seviye | `cekirdek.js: Matruska` |
| P2 | Diyadik bant iç içeliği | $w_\ell=2^\ell$ bp | Üst bant = iki alt bandın birleşimi [B] | Defter/akış alanları; önek toplamı | $O(1)$/bant | `cekirdek.js: bantla` |
| P3 | Medyan uzlaşısı (tekrar kodu) + Hampel | §3.3 | %50 kırılma noktası [L] | Çok borsalı tek fiyat; kötü baskı reddi | $O(m\log m)$ | `cekirdek.js: Uzlasi` |
| P4 | Kalman yerel seviye | §3.4 | Doğrusal-Gauss en iyi [L] | Omurga (verimli fiyat) | ~10 işlem/tik | `cekirdek.js: Kalman` |
| P5 | Sağlam Wonham / HMM rejim süzgeci (Student-t salınımı) | §3.1 | MMSE en iyi (model altında) [L]; tek gözlemin etkisi sınırlı [B] | Ölçek başına süperpozisyon $\pi_\ell$ | ~30 işlem/güncelleme | `cekirdek.js: Wonham` |
| P6 | SPRT-histerezis çöküşü | §3.2 | Beklenen örneklem en az [L] | Karar ve olay kaydı | $O(1)$ | `Wonham.karar` |
| P7 | Von Neumann entropisi | §2.3 | Köşegende Shannon [L] | Berraklık göstergesi | $O(1)$ | `Wonham.berraklik` |
| P8 | LIF nöron + von Neumann komşuluğu | §4.2–4.3 | Hesap makinesi sınıfı [L] | Ateşleme, yanal inhibisyon, ölçek ölçek yayılım | ~10 işlem/hücre | `cekirdek.js: Orgu` |
| P9 | Von Neumann kendini çoğaltma | §4.1 | Şerit yorumla + kopyala ikiliği [L] | Ölüm → komşudan yavru; mutasyon | $O(1)$/ölüm | `Orgu.cogal` |
| P10 | Taraflı seçmen / Moran | §4.4 | Sabitlenme formülü (düzenli grafik) [L] | Alıcı/satıcı bölge savaşı; gürültüye direnç | $O(1)$ | `Orgu` |
| P11 | Price denklemi | `MATHEMATICAL_MODEL.md` §7.3 | Seçilim / aktarım ayrışımı [L] | Hangi genlerin kazandığı (araştırma) | $O(N)$ | `Orgu.secilim` |

**Bilinçli olarak dışarıda bırakılanlar** (gerekçe: maliyet/fayda veya etiket sızıntısı):

* Grafik sinir ağları;
* Yüksek boyutlu kalıcı homoloji;
* Gerçek kuantum devreleri;
* Serbest olasılık (değişmeli olmayan rastgele matrisler): bu veri için doğal bir gözlem karşılığı yok.

---

## 6. "Hesap makinesi kadar hafif, refleks kadar hızlı"

| Bileşen | Tik (100 ms) başına işlem [B] | Bellek |
|---|---|---|
| Kafes (147 hücre, ince ölçek her tik, kaba seyrek) | ≤ 147 × ~15 ≈ 2.200 | 147 × ~20 sayı ≈ 12 KB |
| Wonham (7 ölçek) | ≤ 7 × 30 = 210 (yalnız mum kapanışında) | 21 sayı |
| Kalman + uzlaşı | ≈ $m\log m$ (m ≤ 25 borsa) | birkaç yüz bayt |
| Bant alanları (önek toplamı) | 7 × 21 = 147 | ≈ 10 KB |
| **Toplam** | **≈ 3.000 işlem/tik** | **< 50 KB çekirdek durumu** |

Asıl maliyet veri alımı (WebSocket mesajlarının ayrıştırılması) ve çizimdir, çekirdek değildir. Ölçümler
`testler/organizma.test.mjs` içindedir.

---

## 7. Hipotezler (doğrulama protokolü: `TREND_DETECTION.md`)

| # | Hipotez | Yanlışlanır, eğer |
|---|---|---|
| **H-ORG1** | İnce ölçeklerde ters yöne çöken rejimler (≥ 2 seviye), bilinç ölçeğindeki DC dönüşünü, aynı yanlış alarm hızında yalnız-bilinç-ölçeği Wonham'dan daha erken haber verir | Walk-forward'da öncülük farkı GA'sı ≤ 0 |
| **H-ORG2** | Alıcı/satıcı bölge sınırının ölçek ekseninde yukarı tırmanması (bulaşma cephesi), kaba ölçek dönüşünden önce gelir | Olay-çalışması eğrisi plasebodan ayrışmıyor |
| **H-ORG3** | Borsalar arası medyan uzlaşısı, tek-borsa fiyatına göre yanlış çöküş sayısını azaltır | Fark GA'sı 0'ı içeriyor |
| **H-ORG4** | Taraflı seçmen dinamiği, aynı geri çağırmada ham OFI eşiğinden daha az bölge değişimi (titreşim) üretir | Fark yok |

Matruşka nedenselliği (Önerme 1.1) bir **yapı özelliğidir**. Bu hipotezlerin hiçbirini kendiliğinden
doğrulamaz.
