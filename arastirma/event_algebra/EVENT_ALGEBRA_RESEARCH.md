# EVENT ALGEBRA — Finansal Grafikler İçin Yeni Bir Matematiksel Temel Araştırması

**Rough Path Theory · Yol İmzaları · Chen Özdeşliği · Cebirsel Birikim · Kriptografik Olay Zincirleri**

Veri: Binance BTCUSDT spot, 2026-11-29, **3.860.454 gerçek işlem** (ayrıntı: [BTC_EXPERIMENT.md](BTC_EXPERIMENT.md)).
Mimari: [MATHEMATICAL_ARCHITECTURE.md](MATHEMATICAL_ARCHITECTURE.md) · Dil: [EVENT_SCRIPT.md](EVENT_SCRIPT.md) ·
Grafik: [EVENT_GRAPH.png](EVENT_GRAPH.png) · Ölçümler: [benchmark_results.csv](benchmark_results.csv)

---

## İddia etiketleri

Bu belgede her önemli ifade şu etiketlerden birini taşır. Literatürde kanıtlanmış sonuçlar, bu çalışmada
türetilenler ve deneysel gözlemler birbirine karıştırılmamıştır.

| Etiket | Anlamı |
|---|---|
| **[L]** | Literatürde kanıtlanmış; kaynak verilir (DOI/arXiv Crossref ve arXiv API ile doğrulandı). |
| **[B]** | Bu çalışmada ifade edildi ve **burada ispatlandı** (çoğu kısa/standart; yenilik iddiası ayrıca tartışılır). |
| **[D]** | Bu çalışmanın gerçek BTC verisi üzerindeki **ölçümü**; genelleme iddiası taşımaz. |
| **[T]** | Tahmin veya varsayıma dayalı hesap; ölçülmedi. |
| **[A]** | Açık soru; çözülmedi. |

---

## 0. Yönetici özeti

<!-- ÖZET: deney sonuçlarından sonra dolduruldu -->
{{OZET}}

---

## 1. Mum grafikleri neden var? Tarih, matematik ve gerçek eksikleri

### 1.1 Tarihsel köken

Japon mum grafiklerinin kökeni geleneksel anlatımda 18. yüzyıl Osaka'sındaki Dojima pirinç piyasasına ve
Homma Munehisa'ya bağlanır. Batı'ya geniş biçimde Steve Nison'un *Japanese Candlestick Charting Techniques*
(1991) kitabıyla tanıtılmıştır [L: Nison 1991; DOI yok]. Batı'daki OHLC çubuk grafiklerinin ve nokta-şekil
grafiklerin 19. yüzyıl sonu–20. yüzyıl başında yaygınlaştığı teknik analiz tarihinde genel kabul görür.
Bu ayrıntı için burada birincil kaynak doğrulanmadı, yalnız bağlam olarak verilmiştir.

Ortak nokta şudur: Bu temsiller **kâğıt, telgraf ve gazete** çağının veri kısıtları altında doğdu. Fiyat
belirli zamanlarda okunur, insan elle çizer. Bu yüzden her zaman aralığından **sabit sayıda sayı** (4 veya 5)
saklamak doğal seçimdi.

### 1.2 Mumların matematiksel gerekçesi (hak ettikleri kredi)

Mum grafiği keyfî bir alışkanlık değildir. Üç sağlam matematiksel özelliği vardır.

1. **Oynaklık için verimli istatistik** [L]. Sürüklenmesiz Brown hareketi varsayımı altında (H, L) aralığı,
   kapanıştan-kapanışa varyans tahmincisinden kat kat verimlidir. Parkinson (1980) tahmincisi
   $\hat\sigma^2 = (\ln H/L)^2/(4\ln 2)$ yaklaşık 5,2 kat, Garman–Klass (1980) tahmincisi yaklaşık 7,4 kat daha
   verimlidir (doi:10.1086/296071, doi:10.1086/296072).
2. **Birleştirilebilirlik** [B, önemsiz]. OHLCV bir **monoiddir**:
   $(O_1,H_1,L_1,C_1,V_1)\cdot(O_2,H_2,L_2,C_2,V_2) = (O_1, \max(H_1,H_2), \min(L_1,L_2), C_2, V_1+V_2)$.
   Bu işlem birleşmelidir. 1 dakikalık mumlardan 5 dakikalık mum **kesin** olarak üretilir. Bu özellik
   genellikle "Chen özdeşliğinin avantajı" diye sunulur, ama mumlarda da vardır. Fark başka yerdedir (§4.4).
3. **İnsan algısı**. Aralık ve yön, bir gövde ve fitille tek bakışta okunur.

### 1.3 Mumların gerçek eksikleri

| Eksik | Açıklama | Bu çalışmada ölçüldü mü? |
|---|---|---|
| Pencere içi sıra | H önce mi L önce mi? Yol nasıldı? | Evet, D3/D5 |
| Zaman örneklemesi | Sakin ve yoğun dakikalar aynı genişlikte. Hacim/işlem saati literatürü [L: Mandelbrot & Taylor 1967; Clark 1973; Ané & Geman 2000; Easley, López de Prado & O'Hara 2012] | Evet, EVENT_GRAPH |
| Akış bilgisi | Saldırgan tarafı, akışın fiyattan önce mi sonra mı geldiği | Evet, ρ göstergesi |
| İntegral büyüklükler | VWAP, TWAP, hacim profili momentleri mumdan kesin elde edilemez | Evet, D0/D3 |
| Doğrulanabilirlik | Bir mumun hangi işlemlerden üretildiği kanıtlanamaz | Evet, D5/D6 |

---

## 2. Piyasa hareketi bir yol olarak

### 2.1 Tanım: olay yolu

İşlem akışı $E_i = (t_i, P_i, q_i, s_i)$ olsun: zaman, fiyat, miktar ve saldırgan taraf ($s_i=+1$ alıcı,
$-1$ satıcı). Kanallar $X = (t, p, V, F)$ şöyle tanımlanır.

* $t$: zaman
* $p = P - P_{\text{ref}}$: fiyat
* $V = \sum q$: kümülatif hacim
* $F = \sum s\,q$: kümülatif işaretli akış (CVD)

İşlem fiyatı iki işlem arasında **sabittir** (adım fonksiyonu, càdlàg). Sürekli bir yol elde etmek için her
işlemi üç temel harekete açan **olay gömmesi** önerilir:

$$
\underbrace{(t_i - t_{i-1})\,e_t}_{\text{bekleme}} \;\to\; \underbrace{(p_i - p_{i-1})\,e_p}_{\text{fiyat keşfi}} \;\to\; \underbrace{q_i\,e_V + s_i q_i\,e_F}_{\text{yürütme}}
$$

Bu, literatürdeki "rectilinear" ve lead-lag gömmelerinin [L: Chevyrev & Kormilitzin 2016, arXiv:1603.03788;
Flint, Hambly & Lyons 2016, doi:10.1016/j.spa.2016.02.011] dört kanallı, işlem-olayına uyarlanmış biçimidir
[B: tasarım].

Sıçramaların eksen yönünde doğrusal parçalarla bağlanması, Marcus'un kanonik bağlantısıyla aynı fikirdir
[L: Marcus 1981, doi:10.1080/17442508108833165; Chevyrev & Friz 2019, doi:10.1214/18-AOP1264].

**Önerme 2.1 (olay gömmesinin finansal anlamı) [B].** Yukarıdaki gömmede, $S^{ab} = \int (X^a - X^a_0)\,dX^b$
olmak üzere şunlar geçerlidir.

$$
\begin{aligned}
S^{pt} &= \textstyle\sum_i (p_{i-1}-p_0)(t_i-t_{i-1}) = (\text{TWAP} - p_0)\cdot T \\
S^{pV} &= \textstyle\sum_i (p_i - p_0)\,q_i = (\text{VWAP} - p_0)\cdot V \\
S^{pF} &= \textstyle\sum_i (p_i - p_0)\,s_i q_i \\
S^{Fp} &= \textstyle\sum_i (F_{i-1}-F_0)(p_i - p_{i-1}) \\
S^{tV} &= \textstyle\sum_i (t_i - t_0)\,q_i \quad(\text{hacmin zaman ağırlık merkezi}\times V)
\end{aligned}
$$

*İspat.* $S^{ab}$ yalnız $X^b$'nin hareket ettiği parçalardan katkı alır. Bu gömmede her parça tek bir
kanalı (ya da yürütmede $V$ ve $F$'yi birlikte) hareket ettirir. Örneğin $b = V$ ise katkı yalnız yürütme
parçalarından gelir. O parça boyunca $p$ sabittir ve $p_i$ değerindedir (fiyat hareketi yürütmeden önce
yapılmıştır). Katkı bu yüzden $(p_i - p_0)q_i$ olur. $b=t$ için katkı bekleme parçalarındandır ve o sırada
fiyat $p_{i-1}$'dir. Diğerleri aynı şekilde gösterilir. ∎

[D] İlk 100.000 işlemde $p_0 + S^{pV}/S^{V}$ ile doğrudan VWAP farkı $7{,}3\times10^{-12}$ USD, TWAP farkı
$7\times10^{-10}$ USD çıktı. Fark yalnız float yuvarlamasından gelir.

**Sıra seçimi bir cebir seçimidir.** "Önce yürütme, sonra fiyat" sırası seçilseydi $S^{pV}$,
$\sum (p_{i-1}-p_0)q_i$ olurdu, yani bir önceki fiyatla ağırlıklandırılırdı. Bu, değişmeli olmayan
yapının (§5.A) doğrudan sonucudur.

### 2.2 Kullanıcının örneği: Akış A ve Akış B

A: 100→110→105→115 ve B: 100→105→110→115 akışlarını, birim zaman adımlarıyla $(t,p)$ yolu olarak düşünelim.
Kesin rasyonel hesap (`tests/test_cebir.py`) şunu gösterdi [B, D].

* **Seviye 1 aynı**: $\Delta t = 3$, $\Delta p = 15$.
* **Seviye 2 de aynı.** Lévy alanı her iki yolda da **0**'dır. A'nın kirişten sapması $+5$ ve $-5$'tir;
  simetrik olduğu için işaretli alan sıfırlanır.
* **Seviye 3'te ayrışırlar**: $S^{tpp}_A = 100$, $S^{tpp}_B = 112{,}5$; $S^{ptp}_A = 137{,}5$,
  $S^{ptp}_B = 112{,}5$; vb.
* **Zaman kanalı olmasaydı** iki yol hiçbir seviyede ayırt edilemezdi. 1 boyutlu yolda
  $S^k = (\Delta p)^k/k!$ olur [B, testte doğrulandı].

Ders: "Yolu korumak" için hem **doğru kanallar** (zaman artırımı), hem de **yeterli derece** gerekir.
Seviye 2, simetrik dalgalanmaları göremez.

---

## 3. Yol imzası: sıfırdan

### 3.1 Sınırlı değişimli yollar ve yinelenmiş integraller

$X:[0,T]\to\mathbb R^d$ sürekli ve sınırlı değişimli (BV) olsun, yani
$\|X\|_{1\text{-var}} = \sup_{\mathcal P}\sum |X_{t_{j+1}}-X_{t_j}| < \infty$. Riemann–Stieltjes anlamında,
$w = (i_1,\dots,i_k)$ kelimesi için şu tanımlanır.

$$
S^{w}(X)_{0,T} = \int_{0<t_1<\dots<t_k<T} dX^{i_1}_{t_1}\cdots dX^{i_k}_{t_k},\qquad
S^{w a}(X)_{0,t} = \int_0^t S^{w}(X)_{0,u}\,dX^{a}_u .
$$

### 3.2 Tensör cebiri

$T((\mathbb R^d)) = \prod_{k\ge0}(\mathbb R^d)^{\otimes k}$ biçimsel seriler cebiridir. $N$'de kesilmiş
cebir $T^{(N)}$'in boyutu $\sum_{k=0}^N d^k$'dir. Çarpım şöyledir:
$(A\otimes B)_k = \sum_{i=0}^k A_i\otimes B_{k-i}$.

İmza $S(X) = (1, S^1, S^2, \dots)$ bu cebirin bir elemanıdır. $S^k$ ise $d^k$ bileşenli tensördür.

### 3.3 Seviye seviye anlam (istenen beş başlık)

Aşağıdaki tabloda **anlam [L]**, **finans karşılığı [B/D]** ve **maliyet [B]** sütunları ayrıdır.
Maliyetler $d$ kanal ve $m$ parça içindir.

| Seviye | Matematiksel anlam | Geometrik anlam | Finansal karşılık (olay gömmesinde) | Hesap maliyeti | Bilgi kaybı |
|---|---|---|---|---|---|
| $S^1=\int dX$ | Artış $X_T-X_0$ | Yer değiştirme vektörü | $\Delta p$ (net getiri), $\Delta t$, toplam hacim $V$, net akış $\Delta F$ (CVD) | $O(md)$ | Yol tamamen kaybolur; yalnız uç noktalar kalır |
| $S^2=\int dX\otimes dX$ | Simetrik kısım $\tfrac12 (S^1)^{\otimes 2}$ (shuffle), antisimetrik kısım **Lévy alanı** $A^{ab}=\tfrac12(S^{ab}-S^{ba})$ | $(a,b)$ düzlemine izdüşen yolun kirişle arasındaki işaretli alan | TWAP, VWAP, akış ağırlıklı fiyat (Önerme 2.1). $A^{Fp}$: akış mı fiyat mı önde (ρ göstergesi). Lead-lag gömmesinde $A=\tfrac12$ RV | $O(m d^2)$ | Simetrik dalgalanma (A/B örneği), uç değerler, sıra ayrıntısı |
| $S^3$ | Üçlü yinelenmiş integral; $d^3$ bileşenden bağımsız olanlar Witt boyutu kadar (d=4: 20) | "Alanın alanı": eğrilik / burulma türü bilgi | $\int (p-p_0)^2 dt$ (zaman ağırlıklı ikinci moment), $\int (p-p_0)^2 dV$ (hacim profili genişliği), $S^{ptt}$: zamana göre doğrusal eğilim | $O(m d^3)$ | Daha yüksek momentler, ince sıra |
| $S^n$ | $\int_{\Delta^n} dX^{\otimes n}$ | Yolun $n$. dereceden "momentleri" | $\int (T-s)^{n-2}(p_s-p_0)\,ds$ (Önerme 3.4); $\int (p-p_0)^{n-1}dV$ (hacim profili momentleri) | $O(m\,n\,d^n)$ toplu, $O(d^n)$ akışta | $\|S^n\|\le \|X\|_{1\text{-var}}^n/n!$ [L]: büyüklük faktöriyel azalır, ama boyut $d^n$ üstel artar |

**Önerme 3.1 (doğrusal parça) [L, standart].** $X_t = X_0 + t\Delta$, $t\in[0,1]$ ise
$S^{i_1\dots i_k} = \Delta^{i_1}\cdots\Delta^{i_k}/k!$, yani $S(X) = \exp_\otimes(\Delta)$ olur.

*İspat.* $dX^{i}_t = \Delta^{i}\,dt$ ve $\int_{0<t_1<\dots<t_k<1} dt_1\cdots dt_k = 1/k!$ (simpleks hacmi). ∎

**Önerme 3.2 (doğrusal dönüşüm) [B, standart].** $L:\mathbb R^d\to\mathbb R^e$ doğrusal ise
$S^k(LX) = L^{\otimes k}S^k(X)$.

*İspat.* Yinelenmiş integral $dX$'te çok-doğrusaldır. ∎

Sonuç: birim değişikliği (USD→sent, BTC→satoshi) veya kanalların doğrusal birleşimi (alış hacmi
$=(V+F)/2$, satış hacmi $=(V-F)/2$) **yeniden hesap gerektirmez**. [D] Testte göreli hata $3\times10^{-16}$.

**Önerme 3.3 (faktöriyel azalma) [L: Lyons, Caruana & Lévy 2007, doi:10.1007/978-3-540-71285-5].**
$\|S^k(X)\| \le \|X\|_{1\text{-var}}^k / k!$.

**Önerme 3.4 (zaman momentleri) [B].** $X=(t,p)$ ve $dt = ds$ ise, her $k\ge1$ için
$$S^{p\,t^k}(X)_{0,T} = \int_0^T \frac{(T-s)^{k-1}}{(k-1)!}\,(p_s - p_0)\,ds.$$

*İspat.* $k=1$ için $S^{pt}=\int_0^T (p_s-p_0)ds$ olur. Tümevarım adımında Fubini kullanılır:
$S^{pt^{k+1}}(T)=\int_0^T S^{pt^k}(u)\,du=\int_0^T\!\!\int_0^u \frac{(u-s)^{k-1}}{(k-1)!}(p_s-p_0)\,ds\,du
=\int_0^T (p_s-p_0)\frac{(T-s)^{k}}{k!}ds$. Olay gömmesinde fiyat sıçramaları $dt=0$ iken olduğundan
$dt$-integralini etkilemez. ∎

**Sonuç 3.5 [B].** $N$. dereceye kesilmiş imza, $p-p_0$'ın $[0,T]$ üzerinde derecesi $\le N-2$ olan
polinomlarla iç çarpımlarını **kesin** içerir. Bu kelimelerden elde edilebilecek en iyi $L^2$ geri kurulum,
dik izdüşümdür. Diğer kelimeler doğrusal olmayan momentler taşır. Bu yüzden bu yöntem kurtarılabilir
bilginin bir **alt sınırıdır**. Deney 3 bunu ölçer.

### 3.4 Kesilmiş imza ve log-imza

* **Kesilmiş imza** $S^{(N)}$ yalnız ilk $N$ seviyeyi saklar. Boyutu $\sum_{k=1}^N d^k$'dir
  (d=4: 4, 20, 84, 340).
* **Log-imza** $\log S^{(N)}$ serbest nilpotent Lie cebirinin bir elemanıdır [L: Ree 1958,
  doi:10.2307/1970243; Chen 1957, doi:10.2307/1969671]. Boyutu Witt formülüyle verilir:
  $\dim_k = \frac1k\sum_{m\mid k}\mu(m)\,d^{k/m}$ (d=4: 4, 6, 20, 60 → kümülatif 4, 10, 30, 90). Bu sayı,
  $N$. derece imzanın taşıyabileceği **bağımsız gerçek sayı** miktarıdır. Imza bu boyutta bir manifold
  üzerinde yaşar.
* **Lyndon tabanı** [L: Chen, Fox & Lyndon 1958, doi:10.2307/1970044; Lyndon 1954; Reutenauer, *Free Lie
  Algebras*, 1993]. Lyndon parantezleri $P_w$, $w$ + (sözlükte büyük kelimeler) biçimindedir. Bu üçgensel
  yapı sayesinde katsayılar bir üçgen sistemle çözülür (`ea/tensor.py: logsig_lyndon`). [D] Gerçek bir
  yolda $\log S$'nin Lyndon tabanında yeniden kurulum artığı / ölçeği $1{,}3\times10^{-15}$ çıktı. Bu,
  log-imzanın gerçekten bir Lie elemanı olduğunun (Ree teoremi) sayısal doğrulamasıdır.

### 3.5 Karıştırma (shuffle) özdeşliği

**Teorem 3.6 [L: Ree 1958].** $S^u S^v = \sum_{w\in u ⧢ v} S^w$.

*İspat taslağı.* İki simpleks üzerindeki integrallerin çarpımı, çarpım bölgesi üzerindeki integraldir. Bu
bölge (ölçüsü sıfır kümeler dışında) $u$ ile $v$'nin tüm sıra-koruyan serpiştirmelerine karşılık gelen
simplekslerin ayrık birleşimidir. ∎

[D] d=3, N=4 rastgele yolda 306 kelime çifti için **kesin rasyonel eşitlik** sağlandı.

Sonuç: imza koordinatlarının polinomları, imzanın **doğrusal** fonksiyonlarıdır. "Evrensellik" bu
özelliğe dayanır: tıkız yol kümeleri üzerindeki sürekli fonksiyonlar, imzanın doğrusal fonksiyonelleriyle
yaklaştırılabilir [L: Lyons & McLeod 2022, arXiv:2206.14674; Chevyrev & Kormilitzin 2016]. **Uyarı:**
yaklaştırma için gereken derece ve katsayı sayısı fonksiyona bağlıdır. Maksimum gibi pürüzlü fonksiyoneller
yüksek derece ister (§6, D3).

### 3.6 Ters, ağaç-benzeri denklik ve benzersizlik

**Önerme 3.7 [L: Chen 1954; B: parçalı doğrusal için ispat].** Ters yönde dolaşılan yolun imzası
$S(\overleftarrow X) = S(X)^{-1} = \alpha(S(X))$'tir. Burada antipod
$\alpha(e_{i_1}\cdots e_{i_k}) = (-1)^k e_{i_k}\cdots e_{i_1}$ şeklindedir.

*İspat (parçalı doğrusal).* $\alpha(\exp\Delta)=\exp(-\Delta)$ doğrudan görülür. $\alpha$ bir
anti-homomorfizmdir. Dolayısıyla
$\alpha(\prod_i \exp\Delta_i)=\prod_{i\ \text{ters}}\exp(-\Delta_i)$ olur ve bu
$\overleftarrow X$'in imzasıdır. $\exp(\Delta)\exp(-\Delta)=1$ olduğundan bu aynı zamanda tersidir. ∎

**Ağaç-benzeri denklik.** $X\ast\overleftarrow X$ yolunun imzası **tam 1**'dir: bütün seviyelerde sıfır,
bütün yol bilgisi kaybolur. [D] Bu, testte kesin olarak doğrulandı.

**Teorem 3.8 (benzersizlik) [L: Hambly & Lyons 2010, doi:10.4007/annals.2010.171.109].** BV yollar için
$S(X)=S(Y)$ olması, ancak ve ancak $X\ast\overleftarrow Y$ ağaç-benzeri olduğunda geçerlidir. Her BV yolun
tek bir "ağaç-indirgenmiş" temsilcisi vardır. Kaba yollara genelleme:
[L: Boedihardjo, Geng, Lyons & Yang 2016, doi:10.1016/j.aim.2016.02.011]. Parçalı düzgün ve indirgenemez
yollar için daha eski sonuç: [L: Chen 1958, doi:10.1090/S0002-9947-1958-0106258-0].

**Önerme 3.9 (olay yolu ağaç-indirgenmiştir) [B].** Olay gömmesindeki yol ağaç-benzeri bir alt parça
içermez. Dolayısıyla **tam** imza, olay hareketleri dizisini yeniden parametrelendirmeye kadar (ardışık eş
doğrultulu parçaların birleşmesine kadar) belirler.

*İspat taslağı.* $\varphi = t + V$ azalmayan bir fonksiyoneldir. Yalnız fiyat parçalarında sabittir. Bir
ağaç-benzeri döngü başladığı noktaya döner, bu yüzden $\varphi$ döngü boyunca sabit olmalıdır. Döngü
yalnızca ardışık fiyat parçalarından oluşmalıdır. Ama gömmede iki fiyat parçası arasında her zaman $q_i>0$
olan bir yürütme parçası vardır. Tek bir doğru parçası da kendi üzerine dönemez. ∎

**Sonuç [B, D].** Tam imza bile iki şeyi göremez:

1. **İşlem bölünmesi.** Aynı (t, p, taraf) dolumu iki işleme bölmek yolu değiştirmez. [D] mod-p
   imza N=4'te tüm koordinatlarda eşit, SHA-256 farklı.
2. **Mutlak başlangıç** ($t_0, P_0$). İmza yalnız artışları görür. "Çapa" ayrıca saklanmalıdır.

Sayım kanalı ($n$, her işlemde +1) eklenirse 1. madde de görünür hale gelir.

### 3.7 Kesme neyi korur, neyi kaybeder?

* **Kesilmiş imza enjektif değildir** [B, örnek]. Birim kare döngüsü + doğru ile doğru + birim kare
  döngüsü (sıra değişik) **seviye ≤ 2'de aynı**, seviye 3'te farklıdır. [D] Testte kesin olarak gösterildi.
* **Seviye N+1, seviye ≤ N'nin fonksiyonu değildir** [L, Chow–Rashevskii; Friz & Victoir 2010,
  doi:10.1017/CBO9780511845079, Böl. 7]. Serbest nilpotent grubun $N+1$. katmanındaki her eleman, bir
  parçalı doğrusal yolla gerçekleştirilebilir. Böyle bir döngü eklemek ilk $N$ seviyeyi değiştirmez.
  **Sonuç: derece önceden seçilmelidir. Sonradan yükseltmek ham veri gerektirir.**
* **Sabit boyutlu kayıpsızlık imkânsızdır** [B, güvercin yuvası]. Teorem 6.1'e bakınız.

---

## 4. Chen özdeşliği — araştırmanın merkezi

### 4.1 İfade ve ispat

**Teorem 4.1 (Chen 1954) [L: doi:10.1112/plms/s3-4.1.502].** $X:[0,T]\to\mathbb R^d$ BV ve $0<u<T$ ise
$$S(X)_{0,T} = S(X)_{0,u}\otimes S(X)_{u,T}.$$

*İspat.* $w=(i_1,\dots,i_k)$ sabitlensin. Simpleks $\{0<t_1<\dots<t_k<T\}$, $j=0,\dots,k$ için
$\{t_1<\dots<t_j<u<t_{j+1}<\dots<t_k\}$ bölgelerine ayrılır. Sınırlar sürekli yollar için ölçüsü sıfır
kümelerdir. $j$. bölgedeki integral Fubini ile şöyle çarpanlarına ayrılır:
$S^{i_1\dots i_j}_{0,u}\cdot S^{i_{j+1}\dots i_k}_{u,T}$. Toplamak,
$(S_{0,u}\otimes S_{u,T})^{w}$'yi verir. ∎

**Sonuç 4.2.** Parçalı doğrusal bir yol için
$S = \exp(\Delta_1)\otimes\cdots\otimes\exp(\Delta_n)$. Bu, akış güncellemesinin temelidir:
$S_{n+1} = S_n\otimes\exp(\Delta_{n+1})$.

**Bağımsız doğrulama [B, D].** `ea/signature.py: sig_definition_exact`, imzayı **Chen kullanmadan**,
yinelenmiş integralin tanımından hesaplar. Her parçada $S^{wa}(s) = S^{wa}(0) + \Delta^a\int_0^s S^w$ bir
polinom integralidir ve kesin rasyonel aritmetikle yürütülür. Bu yolla Chen özdeşliği hem rastgele yollarda,
hem de **gerçek BTC işlemlerinde** kesin olarak doğrulandı (D1-c).

### 4.2 Kullanıcının sayısal örneği (kesin)

Birinci parça 58.000→58.100→58.050, ikinci parça 58.050→58.200→58.300. Zaman adımları 1'dir ve kanallar
$(t,p)$'dir.

Artışlar şunlardır: A için $\Delta_1=(1,100)$, $\Delta_2=(1,-50)$; B için $\Delta_3=(1,150)$, $\Delta_4=(1,100)$.
Her değer, **Chen kullanılmadan** yinelenmiş integralin tanımından kesin rasyonel aritmetikle hesaplandı
(`tests/test_cebir.py`). Son iki sütun **kesin olarak** eşittir.

| kelime | S(A) | S(B) | S(A)⊗S(B) | S(A·B) doğrudan (tanımdan) |
|---|---|---|---|---|
| $S^{t}$ | 2 | 2 | 4 | 4 |
| $S^{p}$ | 50 | 250 | 300 | 300 |
| $S^{tt}$ | 2 | 2 | 8 | 8 |
| $S^{tp}$ | −25 | 225 | 700 | 700 |
| $S^{pt}$ | 125 | 275 | 500 | 500 |
| $S^{pp}$ | 1250 | 31250 | 45000 | 45000 |
| $S^{ttt}$ | 4/3 | 4/3 | 32/3 | 32/3 |
| $S^{ttp}$ | −125/3 | 425/3 | 1050 | 1050 |
| $S^{tpt}$ | 100/3 | 500/3 | 700 | 700 |
| $S^{tpp}$ | 2500/3 | 53750/3 | 75000 | 75000 |
| $S^{ptt}$ | 325/3 | 575/3 | 650 | 650 |
| $S^{ptp}$ | −8750/3 | 61250/3 | 60000 | 60000 |
| $S^{ppt}$ | 13750/3 | 72500/3 | 45000 | 45000 |
| $S^{ppp}$ | 62500/3 | 7812500/3 | 4500000 | 4500000 |

**El ile kontrol (bir koordinat).** Chen'in 2. seviye bileşeni
$S^{tp}(A\cdot B) = S^{tp}(A) + S^{t}(A)\,S^{p}(B) + S^{tp}(B) = -25 + 2\cdot250 + 225 = 700$ verir.
Tanımdan doğrudan hesap da aynı sonucu verir:
$\sum_{i<j}\Delta t_i\Delta p_j + \tfrac12\sum_i\Delta t_i\Delta p_i = (1\cdot(-50) + 1\cdot150 + 1\cdot100
+ 1\cdot150 + 1\cdot100 + 1\cdot100) + \tfrac12(100-50+150+100) = 550 + 150 = 700$ ✓.

**Okuma.** A parçasının Lévy alanı $\tfrac12(S^{tp}-S^{pt}) = -75$'tir. Negatif alan, fiyatın parçanın
**başında** yükseldiği anlamına gelir (yukarı, sonra geri). B'ninki −25'tir. Ortalama fiyatın zamana göre
konumu da $S^{pt}$'de durur: A'da $\int(p-p_0)\,dt = 125$.

**Gerçek veride [D].** Bütün gün (4.896.332 parça, d=4) için sonuçlar:

* N=1..4'te iki yarı + Chen ile Rust tek geçiş arasındaki maksimum göreli fark $3{,}4\times10^{-12}$'dir.
* Bu fark 2'den 3.861 parçaya kadar **sabittir** ($7{,}8\times10^{-12}$). Hata birleştirme sayısından değil,
  iki uygulamanın farklı toplama sırasından gelir.
* Mod-p kipte iki bağımsız uygulama **bit-bit aynıdır**.
* İlk 1.500 gerçek işlemde (1.906 parça) Chen özdeşliği, tanımdan yapılan rasyonel hesapta **kesin**
  sağlanır. $k!S_k$ tamsayıdır (en çok 35 basamak).

### 4.3 Akış güncellemesi ve Horner şeması

$S\leftarrow S\otimes\exp(\Delta)$ işlemi, Horner biçiminde seviye $k$ için
$T\leftarrow S_0\Delta/k$, sonra $j=1..k-1$ için $T\leftarrow(T+S_j)\otimes\Delta/(k-j)$, en sonda
$S_k \mathrel{+}= T$ olarak hesaplanır. Bu, Signatory'nin "fused multiply-exponentiate" işlemidir
[L: Kidger & Lyons 2021, arXiv:2001.00706].

Maliyet $O(d^N)$'dir: d=4, N=4 için güncelleme başına yoğun ~1.500, eksen-hizalı seyrek ~450 kayan nokta
işlemi (`d8_donanim.py`).

**Lemma 4.3 (tamsayı imza) [B].** Tüm artışlar $\Delta_j\in\mathbb Z^d$ ise $k!\,S^k\in\mathbb Z^{d^k}$.
Ölçeklenmiş Chen çarpımı da tamsayılarda kapalıdır:
$$T^k(XY) = \sum_{a=0}^k \binom{k}{a}\,T^a(X)\otimes T^{k-a}(Y),\qquad T^k := k!\,S^k.$$

*İspat.* Sonuç 4.2'yi açalım:
$S^k=\sum_{m_1+\dots+m_n=k}\Delta_1^{\otimes m_1}\otimes\cdots\otimes\Delta_n^{\otimes m_n}/(m_1!\cdots m_n!)$.
$k!/(m_1!\cdots m_n!)$ bir multinom katsayısıdır, dolayısıyla tamsayıdır. Ölçekli Chen formülü,
$k!\,S^a\otimes S^{k-a} = \binom{k}{a}(a!S^a)\otimes((k-a)!S^{k-a})$ eşitliğinden gelir. ∎

**Sonuçlar [B].**

* (i) İmza **kesin** ve **platformdan bağımsız** hesaplanabilir. Tam değer için büyük tamsayılar, sabit
  boyutlu deterministik parmak izi için $\mathbb F_p$ kullanılır ($p>N$ ise $k!$ terslenebilir kalır).
* (ii) Float imzayı hash'leyip taahhüt etmek, kayan noktanın birleşmeli olmaması yüzünden kırılgandır.
  Tamsayı imza bu sorunu çözer.
* (iii) İmza hesabı $\mathbb F_p$ üzerinde bir aritmetik devre olarak **kesin** ifade edilebilir. Bu,
  özyinelemeli kanıt (IVC) için gereken biçimdir (§5.D).

[D] Bütün gün için mod-p imza, iki bağımsız uygulamayla bit-bit aynı çıktı: Rust sıralı tek geçiş ile Python
blok-vektörel iki yarı + Chen. Ayrıntı D1-b'dedir.

### 4.4 Ne zaman yeniden işleme GEREKMEZ, ne zaman GEREKİR?

| Durum | Yeniden işleme? | Gerekçe |
|---|---|---|
| Yeni olaylar (aynı N, aynı gömme, aynı kanallar) | **Hayır** | Teorem 4.1: $S\leftarrow S\otimes S(\text{yeni})$ [L] |
| Birim/kanal **doğrusal** dönüşümü (USD→bps sabit ölçekle, alış/satış hacmi) | **Hayır** | Önerme 3.2 [B] |
| Saklanan kontrol noktalarına **hizalı** pencere | **Hayır** | $S_{[a,b]}=S_a^{-1}\otimes S_b$ veya segment ağacı / iki-yığın [B] |
| Hizalı olmayan pencere | **Kısmen**: kenar parçaların ham olayları gerekir | Paket içi bilgi imzada yok |
| **Dereceyi** yükseltmek (N→N+1) | **Evet** | §3.7 [L] |
| Doğrusal **olmayan** kanal değişikliği (log fiyat, yeni özellik) | **Evet** | İmza doğrusal dönüşümlerle değişmeli; doğrusal olmayanlarla değil |
| Gömme değişikliği (sıra, lead-lag ekleme) | **Evet** | Farklı yol, farklı imza |
| Maks/min, sayım, sıra gibi sorgular | **İmza cevaplayamaz** | Polinom fonksiyonel değiller (§6, D5) |
| Geç gelen / düzeltilen işlem (geçmişte bir noktada) | **Segment ağacı varsa $O(\log n)$ Chen** | $S = S_{\text{önek}}\otimes S_{\text{düzeltilmiş}}\otimes S_{\text{sonek}}$ |

**Mumlarla dürüst karşılaştırma.** OHLCV de birleştirilebilir (§1.2). İmzanın ayırt edici özelliği Chen
değildir. Ayırt edici olan şunlardır:

* (a) **sıraya duyarlı** integral büyüklükleri taşıması (TWAP, VWAP, Lévy alanları, momentler);
* (b) **tam** imzanın yolu ağaç-indirgemeye kadar belirlemesi (Teorem 3.8);
* (c) evrensel doğrusal özellik uzayı olması (§3.5).

### 4.5 Tensör boyutu, kesme ve karmaşıklık

| d | N | imza boyutu $\sum d^k$ | log-imza boyutu | durum (f64) | Chen çarpımı ≈ $\sum_k (k+1)d^k$ çarpma |
|---|---|---|---|---|---|
| 2 | 4 | 30 | 8 | 240 B | 128 |
| 3 | 4 | 120 | 32 | 960 B | 546 |
| 4 | 2 | 20 | 10 | 160 B | 56 |
| 4 | 3 | 84 | 30 | 672 B | 312 |
| 4 | 4 | 340 | 90 | 2,7 KB | 1.592 |
| 4 | 6 | 5.460 | 964 | 43,7 KB | 36.408 |
| 5 | 4 | 780 | 205 | 6,2 KB | 3.710 |

Boyut $d^N$ ile **üsteldir**. Log-imza saklamayı yaklaşık 3–4 kat küçültür, ama Chen çarpımı log-imzada
doğrudan yapılamaz. BCH serisi gerekir [L: Magnus 1954, doi:10.1002/cpa.3160070404]. Pratikte birleştirme
imzada, saklama log-imzada yapılır.

### 4.6 Sayısal davranış

* Float çarpımı birleşmeli değildir. Chen ile birleştirme ve tek geçiş arasındaki fark yuvarlama
  düzeyindedir [D: D1-a].
* **Önek tersi kararsızdır** [B, D]. $S_a^{-1}\otimes S_b$'de büyük terimler birbirini götürür. Göreli hata
  kabaca $\varepsilon\,\|S_a\|\|S_b\|/\|S_{[a,b]}\|$ ile büyür. [D] 1 saatlik pencerelerde seviye-4 hata gün
  boyunca büyür (D2-c).
* **Kararlı alternatifler** [L]: segment ağacı ($O(\log n)$ birleştirme) ve **iki-yığın kayan pencere**
  (amortize $O(1)$, ters gerektirmez) [L: Tangwongsan, Hirzel, Schneider & Wu 2015,
  doi:10.14778/2752939.2752940].

---

## 5. Event Algebra için diğer matematik alanları

### 5.A Değişmeli olmayan cebir

**Neden sıra?** BUY→SELL ile SELL→BUY aynı toplam hacmi ve aynı net akışı üretir. $(V, F)$ düzleminde iki
farklı yol oluşur:

* BUY(q₁)→SELL(q₂): önce $(q_1, q_1)$, sonra $(q_2, -q_2)$.
* SELL(q₂)→BUY(q₁): önce $(q_2,-q_2)$, sonra $(q_1,q_1)$.

Lévy alanları $A^{VF}$ zıt işaretlidir: $\exp(a)\exp(b)\neq\exp(b)\exp(a)$. Fark, BCH'ye göre
$\tfrac12[a,b]$ komütatörüdür [L: Magnus 1954].

| Yapı | Tanım | Rolü | Maliyet |
|---|---|---|---|
| Tensör cebiri $T((\mathbb R^d))$ | Serbest birleşmeli cebir, çarpım $\otimes$ | İmzanın yaşadığı yer; Chen çarpımı | $O(N d^N)$ çarpım |
| Shuffle cebiri | Kelimeler üzerinde ⧢ çarpımı | İmzanın "karakter" olması; doğrusallaştırma (Teorem 3.6) | — |
| Lie cebiri / serbest Lie cebiri | $[a,b]=a\otimes b-b\otimes a$ ile üretilen alt uzay | log-imzanın yaşadığı yer (Ree) | boyut: Witt |
| Log-imza | $\log S\in\mathfrak g^{(N)}$ | Asgari koordinatlar; saklama | log: $O(N^2 d^N)$ |
| Grup $G^{(N)}=\exp\mathfrak g^{(N)}$ | Serbest nilpotent grup | İmzaların kümesi; ters = antipod | — |

**Gözlem [B].** Kriptografik hash'ler bilinçli olarak **birleşmeli değildir**:
$H(H(a\|b)\|c)\ne H(a\|H(b\|c))$. Chen çarpımı ise birleşmelidir. Merkle yapıları bu yüzden **kanonik bir
ağaç şekli** (MMR) dayatır (§5.D).

### 5.B Bilgi kuramı

* **Entropi, koşullu entropi** [L: Shannon 1948, doi:10.1002/j.1538-7305.1948.tb01338.x; Cover & Thomas
  2006, doi:10.1002/047174882X]. [D] Gerçek akış için sütun başına eklenti tahminleri ve LZMA bit/işlem
  D4-e'dedir.
* **Veri işleme eşitsizliği** [L]. Her özet $f$ için $I(f(X);Y)\le I(X;Y)$. İmza bilgi yaratamaz, yalnız
  seçer.
* **Yeterli istatistik ve Pitman–Koopman–Darmois** [L: Fisher 1922, doi:10.1098/rsta.1922.0009; Koopman
  1936, doi:10.1090/S0002-9947-1936-1501854-3]. Sabit destekli i.i.d. ailelerde sabit boyutlu yeterli
  istatistik yalnız üstel ailelerde vardır. Genel bir piyasa modeli için **hiçbir sabit boyutlu özet**
  bütün parametreler için yeterli değildir.
* **Olumlu durum [B, standart likelihood'dan].** Ornstein–Uhlenbeck sürecinin sürekli gözlem altındaki
  Girsanov log-olabilirliği şu büyüklüklere bağlıdır: $\int X\,dX$, $\int X^2\,dt$, $\int X\,dt$, $X_T$
  (ve difüzyon katsayısı için karesel değişim). Bunların hepsi, zaman-artırımlı yolun **seviye ≤ 3**
  imza koordinatlarıdır (artı lead-lag alanı). Bu tür parametrik difüzyon modellerinde kesilmiş imza
  **sabit boyutlu yeterli istatistiktir**. (OU likelihood'u için standart kaynak: Liptser & Shiryaev,
  *Statistics of Random Processes*; DOI verilmedi.)
* **Asgari tanım uzunluğu (MDL)** [L: Rissanen 1978, doi:10.1016/0005-1098(78)90005-5]. En iyi model, verinin
  kod uzunluğunu enküçükleyendir. Bizim kayıpsız kodlarımız (delta+varint+LZMA) MDL anlamında **ulaşılabilir
  üst sınırlar**dır.
* **Oran–bozulma** $R(D)=\min_{p(\hat x|x):\,\mathbb E d\le D} I(X;\hat X)$. [D] D3-C, mum ve imza
  özetlerinin bayt–RMSE eğrilerini **ulaşılabilir noktalar** olarak ölçer. Bunlar $R(D)$ için üst
  sınırlardır.
* **Bilgi darboğazı** [L: Tishby, Pereira & Bialek 1999, arXiv:physics/0004057]. Hedef sorgulara göre
  öğrenilen sıkıştırma. Kesilmiş imza ise **hedeften bağımsız, sabit** bir özettir.

**Teorem 6.1 (sabit boyut imkânsızlığı) [B, güvercin yuvası].** Bir özet $\sigma$, $s$ bitlik durumla
çevrimiçi güncellensin. $\mathcal Q$ sorgu ailesinin $n$ uzunluklu geçmişler üzerindeki cevap fonksiyonu
$h\mapsto(q(h))_{q\in\mathcal Q}$, $2^s$'den fazla farklı değer alıyorsa, $\sigma$ $\mathcal Q$'yu her
geçmiş için kesin cevaplayamaz.

*İspat.* İki farklı cevaplı geçmiş aynı duruma eşlenir. ∎

**Sonuç.** "Son $n$ olaydan herhangi birini geri ver" sorgusu $s\ge \log_2|\mathcal E|^n$ bit ister.
Olasılıksal kaynaklar için Shannon kaynak kodlaması ortalama $nH$ bit verir. 32 baytlık bir hash
*doğrulayabilir* ama *cevaplayamaz*.

**Asgari bilgi sorusunun cevabı üç kademelidir [B].**

1. Sabit ve sonlu bir monoid-homomorfik sorgu kümesi için **sabit boyut** yeter (ör. 340 float).
2. Parametrik model çıkarımı için, üstel aile durumunda, **sabit boyutlu yeterli istatistik** yeter.
3. Keyfî tarihsel sorgu için **≈ akışın entropisi** gerekir. Bu sınır aşılamaz.

### 5.C Akış algoritmaları

| Teknik | Kaynak | Birleştirilebilir mi? | İmza ile ilişki |
|---|---|---|---|
| Çevrimiçi ortalama/varyans | Welford 1962 (doi:10.1080/00401706.1962.10490022); Chan, Golub & LeVeque 1983 (doi:10.1080/00031305.1983.10483115) | Evet (paralel formül) | Seviye ≤ 2 imza, ortalama/kovaryansın Chen biçimidir |
| Kayan pencere (DGIM) | Datar ve ark. 2002 (doi:10.1137/S0097539701398363) | Yaklaşık | İmza, grup tersi veya iki-yığın ile kesin |
| Genel kayan pencere toplama | Tangwongsan ve ark. 2015 (doi:10.14778/2752939.2752940) | Monoidler için | Chen monoidine doğrudan uygulanır (D2) |
| Count-Min taslağı | Cormode & Muthukrishnan 2005 (doi:10.1016/j.jalgor.2003.12.001) | Evet (toplama) | Fiyat seviyesi sayımı (D5-Q3); imza bunu yapamaz |
| Kantil özeti | Greenwald & Khanna 2001 (doi:10.1145/375663.375670) | Yaklaşık | Maks/min/medyan gibi sıra istatistikleri |
| Birleştirilebilir özetler | Agarwal ve ark. 2013 (doi:10.1145/2500128) | Tanım gereği | İmza: **kesin** birleştirilebilir, değişmeli olmayan özet |
| Önek toplamı / Fenwick | Fenwick 1994 (doi:10.1002/spe.4380240306) | Grup gerektirir | Önek tersi (kararsız, D2) |

**Gözlem [B].** İmza, bir **değişmeli olmayan, kesin birleştirilebilir özettir**. Literatürdeki
birleştirilebilir özetlerin çoğu değişmeli ve yaklaşıktır. Sıraya duyarlılık burada bedava gelmez: maliyeti
$d^N$'dir.

### 5.D Kriptografik akümülatörler

| Yapı | Kaynak | Ekleme | Kapsama kanıtı | Ne garanti eder |
|---|---|---|---|---|
| Hash zinciri $R_n=H(R_{n-1}\|E_n)$ | Lamport 1981 (doi:10.1145/358790.358797); Haber & Stornetta 1991 (doi:10.1007/BF00196791) | $O(1)$ | $O(n)$ (yeniden hesap) | Sıra + bütünlük |
| Merkle ağacı | Merkle 1987 (doi:10.1007/3-540-48184-2_32); Bayer, Haber & Stornetta 1993 (doi:10.1007/978-1-4613-9323-8_24) | — | $O(\log n)$ | Küme/dizi bütünlüğü |
| Merkle Mountain Range | P. Todd (OpenTimestamps); FlyClient: Bünz ve ark. 2020 (doi:10.1109/SP40000.2020.00049) | amortize $O(1)$ | $O(\log n)$ | Eklemeli günlük |
| Şeffaflık günlüğü | RFC 6962 (doi:10.17487/RFC6962) | $O(\log n)$ | $O(\log n)$ + tutarlılık kanıtı | Günlüğün yalnız eklendiği |
| Vektör taahhüdü | Catalano & Fiore 2013 (doi:10.1007/978-3-642-36362-7_5) | değişir | $O(1)$ | Konum-değer |
| Polinom taahhüdü (KZG) | Kate, Zaverucha & Goldberg 2010 (doi:10.1007/978-3-642-17373-8_11) | — | $O(1)$, eşleme | Polinom değerlendirme |
| RSA/tek yönlü akümülatör | Benaloh & de Mare 1993 (doi:10.1007/3-540-48285-7_24) | $O(1)$ | $O(1)$ tanık | Küme üyeliği |
| IVC / özyinelemeli kanıt | Valiant 2008 (doi:10.1007/978-3-540-78524-8_1); Bitansky ve ark. 2013 (doi:10.1145/2488608.2488623); Nova 2022 (doi:10.1007/978-3-031-15985-5_13) | adım başına kanıt | $O(1)$ doğrulama | "Bu durum, bu girdilere bu fonksiyonun uygulanmasıdır" |

**$R_n=H(R_{n-1}\|E_n)$ ile imzanın birlikteliği [B, D].**

* *Avantaj.* Hash zinciri **hangi olayların, hangi sırayla** işlendiğini taahhüt eder. İmza, **bu olaylardan
  ne hesaplandığını** taşır. Kontrol noktası taahhüdü
  $C_k = H(\text{MMR kökü}\|R_k\|n\|\text{mod-}p\text{ imza}\|\text{float imza}\|\text{parametreler})$
  ikisini birbirine bağlar. [D] Maliyet: paket başına ~ms düzeyi (D6-a).
* *Sınırlama 1.* Hash'ten fiyat geri gelmez. Doğrulama için ham olay arşivde durmalıdır.
* *Sınırlama 2.* Taahhüt, verinin **kaynağının doğru** olduğunu kanıtlamaz. Borsa yanlış veri yayınlarsa
  zincir yanlış veriyi bütünlükle taahhüt eder. Kaynak doğruluğu ayrı bir güven sorunudur (borsa imzası,
  çoklu borsa çapraz kontrolü).
* *Sınırlama 3 — imza bir taahhüt DEĞİLDİR* [B, D]. Gerçek veride üç ayrı sınama yapıldı.
  * (i) **Tam imza** bile işlem bölmeyi görmez: bir dolum ikiye bölünür, tüm seviyeler kesin aynı kalır
    (D6-b).
  * (ii) N≤2'de fiyata bağlı koordinatlar fiyatlarda **doğrusaldır**. Bu yüzden tick-geçerli (tamsayı
    sent) bir sahte paket kolayca kurulur: bir alıcı işleme +50 USD, aynı büyüklükte başka bir alıcı
    işleme −50 USD (ikisinin de ardından aynı µs'de işlem gelir). Paket yeni bir sahte tepe ve dip içerir,
    ama N≤2 imzası **kesin** aynıdır. N=3 farkı yakalar (D6-c1).
  * (iii) N=3'ü de koruyan bir sahtecilik, 119 serbest fiyatla Gauss–Newton denemesinde **bulunamadı**.
    Seviye 1–2 korundu, seviye 3 farkı sıfırlanamadı (D6-c2). Yalnız fiyatlar değiştirilebiliyorken
    (t, V, F sabit) böyle bir çözümün **varlığı açık sorudur [A]**.

  Her üç durumda da SHA-256/MMR doğrulaması sahte paketi reddetti. Ders: imzanın **daha yüksek derecesi**
  daha fazla sahteciliği yakalar, ama hiçbir sonlu derece bir kriptografik garanti vermez. (i) zaten tüm
  derecelerde çarpışmadır.
* *Gözlem — mod-p imza bir Cayley-tipi hash'tir* [B]. $\mathbb F_p$ üzerindeki imza, yol birleştirmesinden
  bir gruba giden bir **homomorfizmdir**. Bu yapı, SL₂ tabanlı Tillich–Zémor hash'ine benzer
  [L: Tillich & Zémor 1994, doi:10.1007/3-540-48658-5_5], ve o hash'in çarpışmaları bulunmuştur
  [L: Grassl, Ilić, Magliveras & Steinwandt 2011, doi:10.1007/s00145-010-9063-0]. Bizim parmak izimizde
  çarpışma daha da kolaydır: ağaç-benzeri her sapma parmak izini değiştirmez [D: D6-d]. **Birleşmeli özet
  ile çarpışma direnci arasında yapısal bir gerilim vardır.**
* *Fırsat — doğrulanabilir imza hesabı* [B: öneri; uygulanmadı]. Lemma 4.3 sayesinde $S_{n+1} =
  S_n\otimes\exp(\Delta_{n+1})$ adımı $\mathbb F_p$'de kesin bir aritmetik devredir: adım başına $O(d^N)$
  çarpma kısıtı. Bir IVC şeması (ör. Nova) şunu kanıtlayabilir: "$C_k$'deki imza, MMR kökündeki olaylara
  bu gömme ve bu Chen katlamasının uygulanmasıdır." Böylece doğrulayıcı, ham veriyi indirmeden
  **hesaplamanın** doğruluğunu kontrol eder (kaynağın doğruluğunu değil). Maliyet tahmini [T]: N=3, d=4 için
  olay başına birkaç yüz kısıt. Gerçek prova süresi ölçülmedi.

### 5.E Rough path teorisi ve yüksek frekans verisi

* **p-değişim ve kaba yollar** [L: Lyons 1998, doi:10.4171/RMI/240; Friz & Hairer 2020,
  doi:10.1007/978-3-030-41556-3]. $p<2$ ise Young integrali yeter. $2\le p<3$ ise (Brown hareketi gibi)
  yolun ikinci seviyesi (Lévy alanı) **ek veri** olarak verilmelidir. Ayrık işlem verisi her zaman BV'dir
  (sonlu parça). Ancak örnekleme inceldikçe toplam değişim patlar ve ikinci seviye belirsizleşir. Itô
  yorumu ile Stratonovich/geometrik yorum ayrışır.
* **Lead-lag ve karesel değişim** [L: Flint, Hambly & Lyons 2016, doi:10.1016/j.spa.2016.02.011; Gyurkó ve
  ark. 2013, arXiv:1307.7244]. Lead-lag gömmesinde Lévy alanı $=\tfrac12\sum(\Delta x)^2$ olur. [D] Her 1 dk
  penceresinde kesin özdeşlik sağlandı (D3-D).
* **Mikro yapı gürültüsü** [L: Zhang, Mykland & Aït-Sahalia 2005, doi:10.1198/016214505000000169;
  Barndorff-Nielsen & Shephard 2002, doi:10.1111/1467-9868.00336]. [D] Gerçekleşmiş varyansın örnekleme
  ölçeğine bağımlılığı D3-E'de ölçüldü.
* **Sıçramalar** [L: Marcus 1981; Friz & Shekhar 2017, doi:10.1214/16-AOP1123; Chevyrev & Friz 2019]. Olay
  gömmesi sıçramaları eksen-hizalı doğrularla bağlar (Marcus tipi). Sıçrama sırası bir modelleme
  seçimidir (§2.1).
* **Düzensiz örnekleme / zaman artırımı** [L]. İmza yeniden parametrelendirmeye değişmezdir. "Ne zaman"
  bilgisi ancak $t$ bir kanal olursa görünür. Hacim saati ($V$) "ne kadar işlem" bilgisini taşır. İkisini
  birden kanal yapmak, saat seçimini sorgu zamanına bırakır.
* **Lead-lag etkileri** [L: Chevyrev & Kormilitzin 2016]. İki kanal arasındaki Lévy alanı hangisinin önde
  gittiğini ölçer. Bizim ρ göstergemiz bunun akış–fiyat çiftine uygulanmasıdır [B].
* **Kripto 7/24.** Seans boşluğu yoktur, bu yüzden gece/hafta sonu sıçraması sorunu yoktur. Ama yoğun
  patlamalar vardır. [D] Bu günde ardışık işlem çiftlerinin %90'ı **aynı mikrosaniyede**dir: tek bir taker
  emri birden çok maker ile dolar. Bu, $t$ kanalının çoğu işlemde hareket etmediği anlamına gelir. Zaman
  saati, işlem saatinden kat kat "seyrektir".
* **Pürüzlü oynaklık** [L: Gatheral, Jaisson & Rosenbaum 2018, doi:10.1080/14697688.2017.1393551].
  Oynaklık sürecinin kendisi de Hurst < ½ ile pürüzlüdür. Bu, kaba yol çerçevesinin finansta doğal
  olmasının bir gerekçesidir.

---

## 6. Deney bulgularının teoriyle bağlantısı

{{DENEY_OZET}}

---

## 7. On araştırma sorusuna cevaplar

{{SORULAR}}

---

## 8. Sonuç: yeni bir teknolojik primitive geliştirilebilir mi?

### 8.1 Bileştirme ile primitive arasındaki fark

Bir **primitive**, kesin bir arayüzü ve doğruluk/güvenlik tanımı olan asgari yapı taşıdır (hash fonksiyonu,
taahhüt şeması, imza şeması, monoid özeti). Yeni bir primitive iki şeyden birini yapmalıdır: ya mevcut
primitive'lerin hiçbir **bileşiminin** sağlayamadığı bir özelliği sağlamalı, ya da aynı özelliği
**asimptotik olarak** daha ucuza sağlamalıdır. Mevcut primitive'leri bir veri akışında bağlamak ise bir
**protokoldür**. Protokol değerli olabilir, ama yeni matematik değildir.

### 8.2 Üç ihtimalin değerlendirilmesi

**A. "Mevcut Path Signature + akış algoritmaları yeterlidir."** Kısmen doğru, ama hedefler için yetersiz
[B, D]. İmza akışı literatürde ve açık kaynakta zaten var (iisignature, Signatory, esig/RoughPy). Biz de
gerçek veride çalıştırdık. Ama imza tek başına:

* maks/min, sayım ve sıra sorgularını kesin cevaplayamaz (D5);
* bir doğrulama aracı değildir: tam imzada bile çarpışma vardır (D6-b), N≤2'de tick-geçerli sahte tepe/dip
  kesin olarak gizlenebilir (D6-c1);
* dereceyi sonradan yükseltemez (§3.7).

Hedef 6 (doğrulanabilirlik) ve hedef 1/9 (asgari saklama + doğruluk) için A yetmez.

**B. "Path Signature + Kriptografik Akümülatör + Artımlı hesap → yeni protokol."** **Bu çalışmanın
vardığı sınıflandırma budur** [B, D]. Kurulan protokolün bileşenleri şunlardır:

1. Monoid homomorfizması $S\circ\iota$ (olay gömmesi + Chen);
2. Çarpım monoidi (imza × OHLCV × sayaçlar × son$_k$);
3. Kanonik olay kodlaması üzerine hash zinciri + MMR;
4. Kesin mod-p imza parmak izi ile bağlanmış kontrol noktası taahhüdü $C_k$.

Her biri ölçüldü. Uçtan uca çalıştığı gösterildi: artımlı, birleştirilebilir, sorgu planlı, doğrulanabilir
(D1–D7).

**C. "Mevcut yöntemlerin çözemediği, yeni bir primitive gerektiren bir problem var mı?"** İki "sert kenar"
bulundu.

1. **Sabit boyutlu durumla keyfî tarihsel sorgu.** *Hiçbir* primitive bunu çözemez. Teorem 6.1
   (güvercin yuvası) ve kaynak kodlama sınırı bunu yasaklar. Bu, yeni bir primitive için bir fırsat değil,
   **kanıtlanmış bir imkânsızlıktır** [B].
2. **Hem birleşmeli hem çarpışmaya dirençli dizi hash'i.** İstenen, $h(x\,\|\,y) = h(x)\star h(y)$ özelliği
   ve ⋆ ile $O(1)$ birleştirmedir. Böyle bir hash, imza gibi Chen-tarzı birleşen **kriptografik** bir yol
   taahhüdü verirdi. Bilinen adaylar (Cayley hash'leri: Tillich–Zémor, LPS) birleşmelidir ama çarpışma
   saldırılarıyla kırılmıştır [L: doi:10.1007/s00145-010-9063-0]. Bizim mod-p imza parmak izimiz aynı aileye
   girer ve daha da zayıftır (ağaç-benzeri sapmaya kör, D6-d). Güvenli bir birleşmeli dizi hash'inin
   varlığı **kriptografide açık bir sorudur [A]**. Bu çalışma onu çözmez.

### 8.3 Aday yapı: "Doğrulanabilir Olay Akümülatörü" (DOA) — biçimsel tanım

Yeni bir isim vermek yeni bir primitive üretmez. Bu tanım, B'deki protokolü **sınanabilir** kılmak için
yazılmıştır.

* **Parametreler.** $\pi = (d, N, \text{kanallar}, \text{birimler}, \text{gömme sırası}, p, H)$.
* **Durum.** $\sigma = (T, S, \mathcal M, R, n, \alpha)$. Burada $T\in G^{(N)}(\mathbb F_p^d)$ kesin ölçekli
  imza, $S$ float imza, $\mathcal M$ MMR tepeleri, $R$ hash zinciri başı, $n$ olay sayısı, $\alpha$ çapa
  $(t_0, P_0)$'dır.
* **Girdi.** Olay $E$ (kanonik 33 B).
* **Temel işlem `Append`.**
  $(T,S,\mathcal M,R,n,\alpha)\mapsto(T\otimes_p e^{\Delta(E)},\ S\otimes e^{\Delta(E)},\ \mathcal M,\ H(R\|E),\ n+1,\ \alpha)$.
  Paket sınırında $\mathcal M\leftarrow\mathrm{MMR.append}(H(0\|\text{paket}))$.
* **Çıktılar.** $C=H(\texttt{"EA/1"}\|\mathrm{root}(\mathcal M)\|R\|n\|T\|S\|\pi)$ taahhüdü; imza
  fonksiyonelleri (kesin sorgular); MMR kapsama kanıtları.
* **Birleştirme özelliği.** $(T,S)$ bileşeni Chen ile $O(N d^N)$'de birleşir (monoid homomorfizması,
  Teorem 4.1, Lemma 4.3). $\mathcal M$ yalnız **eklemeli**dir. Bağımsız kurulmuş iki günlüğü birleştirmek
  sağdakinin yaprak hash'lerinin yeniden eklenmesini gerektirir ($O(m)$). $R$ birleştirilemez. Bu asimetri,
  8.2-C2'deki açık sorunun ta kendisidir.
* **Doğruluk koşulları.**
  * (i) *Homomorfizma:* $T(\text{AB}) = T(\text{A})\otimes_p T(\text{B})$ kesin (Lemma 4.3) [D: bit-bit].
  * (ii) *Bağlayıcılık:* $H$ çarpışmaya dirençliyse, aynı $C$ için farklı olay dizisi bulmak $H$'de
    çarpışma bulmayı gerektirir (MMR/zincir standart indirgemesi) [L].
  * (iii) *Sorgu sağlamlığı:* İmzadan cevaplanan sorgular, imzanın kesin fonksiyonelleridir (Önerme 2.1,
    3.4). Diğerleri açma (opening) + kanıt gerektirir.
  * (iv) *Kaynak doğruluğu garanti edilmez* (kapsam dışı).
* **Karmaşıklık.**
  * `Append`: $O(d^N)$ + $O(1)$ SHA-256 + amortize $O(1)$ MMR.
  * Kanıt: $O(\log J)$ hash.
  * Doğrulama: $O(\log J)$ hash + paketin yeniden gömülmesi $O(m\,d^N)$.
  * Durum: $2\sum d^k$ sayı + $O(\log J)$ hash.
  * [D] N=3, d=4: durum ~1,3 KB + tepeler; ölçülen maliyetler D6/D8.
* **Mevcut algoritmalardan farkı.** Bileşenlerin hiçbiri yeni değildir. Yeni olan ve küçük ölçekli
  katkılar şunlardır:
  * (a) olay gömmesinin finansal özdeşlikleri (Önerme 2.1);
  * (b) imzanın $k!$-ölçekli tamsayı biçiminin deterministik taahhüt ve IVC için kullanılması (Lemma
    4.3). Lemma temel düzeydedir. İncelediğimiz literatürde açıkça bulamadık, ama muhtemelen bilinen
    (folklor) bir gözlemdir. Yenilik iddia edilmez;
  * (c) Lévy alanından türetilen akış-öncülük katsayısı ρ'nun grafik öğesi olarak kullanılması;
  * (d) birleşmeli özet ile çarpışma direnci arasındaki gerilimin bu bağlamda açıkça konması.

### 8.4 Hüküm

**B: bir protokol, yeni bir matematiksel primitive değil.** Gerçek matematiksel yenilik ancak 8.2-C2'deki
açık soru çözülürse mümkündür: birleşmeli ve çarpışmaya dirençli, değişmeli olmayan bir yol hash'i. Bu
çözülürse, Chen özdeşliğinin kriptografik karşılığı olurdu. O zamana kadar en sağlam mimari şudur:
**kesin cebir (imza, monoidler) + değişmez kanıt (SHA-256/MMR) + gerektiğinde IVC**. Hepsi ölçülebilir,
hiçbiri sihirli değildir.

---

## 9. Kaynakça

Aşağıdaki DOI ve arXiv kimlikleri 2026-12-01'de Crossref API ve arXiv API ile **doğrulandı**
(`sonuclar/kaynak_dogrulama.json`). DOI'si olmayan kitaplar ayrıca belirtilmiştir.

**Yol imzası ve kaba yollar**
1. K.-T. Chen (1954). Iterated integrals and exponential homomorphisms. *Proc. London Math. Soc.* — doi:10.1112/plms/s3-4.1.502
2. K.-T. Chen (1957). Integration of paths, geometric invariants and a generalized Baker–Hausdorff formula. *Annals of Math.* — doi:10.2307/1969671
3. K.-T. Chen (1958). Integration of paths — a faithful representation of paths by non-commutative formal power series. *Trans. AMS* — doi:10.1090/S0002-9947-1958-0106258-0
4. R. Ree (1958). Lie elements and an algebra associated with shuffles. *Annals of Math.* — doi:10.2307/1970243
5. K.-T. Chen, R. Fox, R. Lyndon (1958). Free differential calculus IV. *Annals of Math.* — doi:10.2307/1970044
6. R. Lyndon (1954). On Burnside's problem. *Trans. AMS* — doi:10.1090/S0002-9947-1954-0064049-X
7. W. Magnus (1954). On the exponential solution of differential equations for a linear operator. *CPAM* — doi:10.1002/cpa.3160070404
8. T. Lyons (1998). Differential equations driven by rough signals. *Rev. Mat. Iberoam.* — doi:10.4171/RMI/240
9. T. Lyons, M. Caruana, T. Lévy (2007). *Differential Equations Driven by Rough Paths*. LNM 1908, Springer — doi:10.1007/978-3-540-71285-5
10. P. Friz, N. Victoir (2010). *Multidimensional Stochastic Processes as Rough Paths*. CUP — doi:10.1017/CBO9780511845079
11. P. Friz, M. Hairer (2014; 2. bs. 2020). *A Course on Rough Paths*. Springer — doi:10.1007/978-3-319-08332-2 ; doi:10.1007/978-3-030-41556-3
12. B. Hambly, T. Lyons (2010). Uniqueness for the signature of a path of bounded variation and the reduced path group. *Annals of Math.* — doi:10.4007/annals.2010.171.109
13. H. Boedihardjo, X. Geng, T. Lyons, D. Yang (2016). The signature of a rough path: uniqueness. *Adv. Math.* — doi:10.1016/j.aim.2016.02.011
14. T. Lyons, W. Xu (2018). Inverting the signature of a path. *JEMS* — doi:10.4171/JEMS/796
15. J. Chang, T. Lyons (2019). Insertion algorithm for inverting the signature of a path. arXiv:1907.08423
16. I. Chevyrev, A. Kormilitzin (2016). A primer on the signature method in machine learning. arXiv:1603.03788
17. T. Lyons, A. McLeod (2022). Signature methods in machine learning. arXiv:2206.14674
18. G. Flint, B. Hambly, T. Lyons (2016). Discretely sampled signals and the rough Hoff process. *SPA* — doi:10.1016/j.spa.2016.02.011 (arXiv:1310.4054)
19. P. Friz, A. Shekhar (2017). General rough integration, Lévy rough paths and a Lévy–Kintchine-type formula. *Ann. Probab.* — doi:10.1214/16-AOP1123
20. I. Chevyrev, P. Friz (2019). Canonical RDEs and general semimartingales as rough paths. *Ann. Probab.* — doi:10.1214/18-AOP1264
21. S. Marcus (1981). Modeling and approximation of SDEs driven by semimartingales. *Stochastics* — doi:10.1080/17442508108833165
22. C. Reutenauer (1993). *Free Lie Algebras*. Oxford Univ. Press (DOI yok)

**Hesaplama ve uygulamalar (GitHub dahil)**
23. J. Reizenstein, B. Graham (2020). Algorithm 1004: The iisignature library. *ACM TOMS* — doi:10.1145/3371237 — github.com/bottler/iisignature
24. P. Kidger, T. Lyons (2021). Signatory. ICLR — arXiv:2001.00706 — github.com/patrick-kidger/signatory
25. P. Bonnier, P. Kidger, I. Perez Arribas, C. Salvi, T. Lyons (2019). Deep signature transforms. arXiv:1905.08494
26. J. Morrill, A. Fermanian, P. Kidger, T. Lyons (2020). A generalised signature method for multivariate time series feature extraction. arXiv:2006.00873
27. A. Fermanian (2021). Embedding and learning with signatures. *CSDA* — doi:10.1016/j.csda.2020.107148
28. C. Salvi, T. Cass, J. Foster, T. Lyons, W. Yang (2021). The signature kernel is the solution of a Goursat PDE. *SIMODS* — doi:10.1137/20M1366794
29. RoughPy / esig (DataSig, Alan Turing Institute) — github.com/datasig-ac-uk/RoughPy (yalnız referans; bu çalışmada kullanılmadı)

**Finansta imzalar**
30. L. G. Gyurkó, T. Lyons, M. Kontkowski, J. Field (2013). Extracting information from the signature of a financial data stream. arXiv:1307.7244
31. J. Kalsi, T. Lyons, I. Perez Arribas (2020). Optimal execution with rough path signatures. *SIFIN* — doi:10.1137/19M1259778
32. I. Perez Arribas (2018). Derivatives pricing using signature payoffs. arXiv:1809.09466
33. O. Futter, B. Horvath, M. Wiese (2023). Signature trading. arXiv:2308.15135

**Piyasa mikro yapısı ve oynaklık**
34. M. Parkinson (1980). *J. Business* — doi:10.1086/296071
35. M. Garman, M. Klass (1980). *J. Business* — doi:10.1086/296072
36. B. Mandelbrot, H. Taylor (1967). *Operations Research* — doi:10.1287/opre.15.6.1057
37. P. Clark (1973). *Econometrica* — doi:10.2307/1913889
38. T. Ané, H. Geman (2000). *J. Finance* — doi:10.1111/0022-1082.00286
39. D. Easley, M. López de Prado, M. O'Hara (2012). *RFS* — doi:10.1093/rfs/hhs053
40. C. Lee, M. Ready (1991). *J. Finance* — doi:10.1111/j.1540-6261.1991.tb02683.x
41. L. Zhang, P. Mykland, Y. Aït-Sahalia (2005). A tale of two time scales. *JASA* — doi:10.1198/016214505000000169
42. O. Barndorff-Nielsen, N. Shephard (2002). *JRSS-B* — doi:10.1111/1467-9868.00336
43. J. Gatheral, T. Jaisson, M. Rosenbaum (2018). Volatility is rough. *Quant. Finance* — doi:10.1080/14697688.2017.1393551
44. S. Nison (1991). *Japanese Candlestick Charting Techniques*. NYIF (DOI yok)

**Bilgi kuramı ve istatistik**
45. C. Shannon (1948). *BSTJ* — doi:10.1002/j.1538-7305.1948.tb01338.x
46. T. Cover, J. Thomas (2006). *Elements of Information Theory*, 2. bs. Wiley — doi:10.1002/047174882X
47. J. Rissanen (1978). Modeling by shortest data description. *Automatica* — doi:10.1016/0005-1098(78)90005-5
48. R. A. Fisher (1922). *Phil. Trans. R. Soc. A* — doi:10.1098/rsta.1922.0009
49. B. Koopman (1936). On distributions admitting a sufficient statistic. *Trans. AMS* — doi:10.1090/S0002-9947-1936-1501854-3
50. N. Tishby, F. Pereira, W. Bialek (1999). The information bottleneck method. arXiv:physics/0004057

**Akış algoritmaları ve zaman serisi depolama**
51. S. Muthukrishnan (2005). Data streams. *FnT TCS* — doi:10.1561/0400000002
52. P. Agarwal ve ark. (2013). Mergeable summaries. *ACM TODS* — doi:10.1145/2500128
53. M. Datar, A. Gionis, P. Indyk, R. Motwani (2002). *SIAM J. Comput.* — doi:10.1137/S0097539701398363
54. K. Tangwongsan, M. Hirzel, S. Schneider, K.-L. Wu (2015). General incremental sliding-window aggregation. *PVLDB* — doi:10.14778/2752939.2752940
55. G. Cormode, S. Muthukrishnan (2005). Count-Min sketch. *J. Algorithms* — doi:10.1016/j.jalgor.2003.12.001
56. M. Greenwald, S. Khanna (2001). SIGMOD — doi:10.1145/375663.375670
57. B. Welford (1962). *Technometrics* — doi:10.1080/00401706.1962.10490022
58. T. Chan, G. Golub, R. LeVeque (1983). *Am. Statistician* — doi:10.1080/00031305.1983.10483115
59. P. Fenwick (1994). *SPE* — doi:10.1002/spe.4380240306
60. T. Pelkonen ve ark. (2015). Gorilla. *PVLDB* — doi:10.14778/2824032.2824078

**Kriptografi**
61. L. Lamport (1981). *CACM* — doi:10.1145/358790.358797
62. S. Haber, W. S. Stornetta (1991). How to time-stamp a digital document. *J. Cryptology* — doi:10.1007/BF00196791
63. D. Bayer, S. Haber, W. S. Stornetta (1993). *Sequences II* — doi:10.1007/978-1-4613-9323-8_24
64. R. Merkle (1987/1988). CRYPTO '87, LNCS 293 — doi:10.1007/3-540-48184-2_32
65. B. Laurie, A. Langley, E. Kasper (2013). Certificate Transparency, RFC 6962 — doi:10.17487/RFC6962
66. B. Bünz, L. Kiffer, L. Luu, M. Zamani (2020). FlyClient. IEEE S&P — doi:10.1109/SP40000.2020.00049
67. P. Todd. Merkle Mountain Ranges — github.com/opentimestamps/opentimestamps-server/blob/master/doc/merkle-mountain-range.md
68. J. Benaloh, M. de Mare (1993/1994). One-way accumulators. EUROCRYPT '93 — doi:10.1007/3-540-48285-7_24
69. D. Catalano, D. Fiore (2013). Vector commitments. PKC — doi:10.1007/978-3-642-36362-7_5
70. A. Kate, G. Zaverucha, I. Goldberg (2010). ASIACRYPT — doi:10.1007/978-3-642-17373-8_11
71. P. Valiant (2008). Incrementally verifiable computation. TCC — doi:10.1007/978-3-540-78524-8_1
72. N. Bitansky, R. Canetti, A. Chiesa, E. Tromer (2013). STOC — doi:10.1145/2488608.2488623
73. A. Kothapalli, S. Setty, I. Tzialla (2022). Nova. CRYPTO — doi:10.1007/978-3-031-15985-5_13
74. J.-P. Tillich, G. Zémor (1994). Hashing with SL₂. CRYPTO '94 — doi:10.1007/3-540-48658-5_5
75. M. Grassl, I. Ilić, S. Magliveras, R. Steinwandt (2011). Cryptanalysis of the Tillich–Zémor hash function. *J. Cryptology* — doi:10.1007/s00145-010-9063-0

**Veri ve grafik**
76. Binance Public Data — github.com/binance/binance-public-data ; data.binance.vision
77. aggr.trade — github.com/Tucsky/aggr (canlı işlem toplayıcı; bu çalışmada tarihsel işlem dökümü sunmadığı için kullanılmadı)
78. TradingView Lightweight Charts — github.com/tradingview/lightweight-charts
