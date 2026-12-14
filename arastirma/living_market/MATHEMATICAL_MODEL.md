# MATHEMATICAL MODEL — Durum denklemleri, popülasyon dinamikleri, komşuluk, bağışıklık, uygunluk

Etiketler: **[G]** bilinen gerçek (kaynaklı) · **[V]** varsayım/tasarım · **[H]** hipotez · **[B]** burada
türetildi. Kaynakların DOI'leri 2026-12-01'de Crossref ile doğrulandı (`kaynak_dogrulama.json`).

---

## 1. Notasyon

| Simge | Anlam |
|---|---|
| $k$ | tik (Δ = 100 ms) |
| $x\in\mathbb Z$ | mutlak log-fiyat bini: $x=\lfloor(\ln P-\ln P_\text{çapa})/b\rfloor$, $b$ = 1 bp |
| $P\in\{B,S\}$ | popülasyon (soy) |
| $i$ | hücre; $\ell_i$ soy, $x_i$ konum, $E_i$ enerji (tamsayı kuantum), $g_i$ genom |
| $\phi_c(x,k)$ | alan kanalı $c$ |
| $\bar\phi_c^{(\tau)}$ | zaman ölçeği $\tau$'lu EWMA, $\alpha_\tau=1-e^{-\Delta/\tau}$ |
| $\hat S(k)$ | nedensel ölçek (yalnız $<k$ tiklerinden) |
| $R_P(x,k)$ | soy $P$'nin bin $x$'teki kaynak havuzu |
| $M_m(x,k)$ | feromon türü $m\in\{\text{HOLD},\text{BREAK},\text{FRONT}\}$ |
| $\rho_P(x,k)$ | soy $P$ hücre yoğunluğu (bin başına sayı) |

---

## 2. Alan (L2)

### 2.1 Kanallar — TRADE_ONLY kipi

Tik $k$'deki işlemler için:

$$a^\pm(x,k)=\sum_{\text{işlem }e\in k,\ s_e=\pm1,\ x_e=x} q_e,\qquad n(x,k)=\#\{e\in k: x_e=x\}.$$

**Tutma / kırılma vekili [V].** $x^{\max}_+(k)$, tik $k$'deki alış işlemlerinin en yüksek bini,
$x^{\min}_-(k)$ satış işlemlerinin en düşük binidir.

$$\text{break}^+(x,k)=\mathbb 1[a^+(x,k)>0\ \wedge\ x<x^{\max}_+(k)],\qquad
\text{hold}^+(x,k)=\mathbb 1[a^+(x,k)>0\ \wedge\ x=x^{\max}_+(k)]$$

Yani alıcılar $x$'i geçtiyse satıcı savunması $x$'te kırılmıştır. Saldırının tepesi olan bin ise (şimdilik)
tutmuştur. Satış tarafı simetriktir. Bütün büyüklükler tik $k$'nin kendi olaylarından hesaplanır, dolayısıyla
nedenseldir.

### 2.2 Kanallar — FULL_L2 kipi (ek)

Tik sonu derinlik $q^{b,a}(x,k)$. Pasif dolum $f^{b,a}(x,k)$ işlemlerden bilinir. Net değişim
$\Delta q=q(k)-q(k-1)$. **Ekleme/iptal ayrışımı** [G: kamu L2'de bireysel emir görünmez,
`LIMITATIONS_AND_FALSIFIABILITY.md`; ayrışım Cont, Kukanov & Stoikov 2014, doi:10.1093/jjfinec/nbt003]:

$$add=\max(0,\ \Delta q+f),\qquad cnc=\max(0,\ -(\Delta q+f)).$$

Tik içi ekleme ve iptal birbirini götürebildiği için bunlar **net** büyüklüklerdir. "İptal" gerçekte
"açıklanamayan azalış"tır. L2'de break/hold doğrudan tanımlanır: break, seviyenin sıfırlanıp en iyi
fiyatın ötesine geçmesidir; hold, dolumlara rağmen derinliğin pozitif kalmasıdır.

### 2.3 Nedensel ölçek ve kuantumlama

$$\hat S(k)=\operatorname{med}\Big\{\textstyle\sum_x a^+(x,j)+a^-(x,j):\ k-W_S\le j<k\Big\},\quad W_S=1\text{ saat}$$

$$\hat s=\frac{s}{\max(\hat S,\ s_\text{taban})},\qquad s^{\mathbb Z}=\lfloor Q\,\hat s\rfloor,\quad Q=10^4\ \text{kuantum}.$$

**Yasak [V, I8]:** tüm verinin min/max/kantil'inden ölçek ya da bin kenarı. CESA Lab 0.1'deki
`pmin/pmax` ve `qscale` bu nedenle yeniden kullanılmaz.

### 2.4 Kaynak arzı, saldırı ve iyileşme (soy başına)

| | Alıcı (B) | Satıcı (S) |
|---|---|---|
| **Besin** $s_P$ | $a^+(x)+\psi\,a^-(x)\,\text{hold}^-(x)+\omega\,a^+(x)\,\text{break}^+(x)\ [+\,w_{add}\,add^b(x)]$ | $a^-(x)+\psi\,a^+(x)\,\text{hold}^+(x)+\omega\,a^-(x)\,\text{break}^-(x)\ [+\,w_{add}\,add^a(x)]$ |
| **Hasar** $\mathcal D_P$ | $\gamma\,a^-(x)\,\text{break}^-(x)$ | $\gamma\,a^+(x)\,\text{break}^+(x)$ |
| **Gerilim** (enerji yok, algı) | $cnc^b(x)$ | $cnc^a(x)$ |

$\psi$: savunma başarısının besin değeri (emilim). $\omega$: bölge kazanımının ek besini (varsayılan
küçük). $\gamma$: hasar katsayısı. Hepsi [V] ve Aşama 2'de ortalama-alan analizinden seçilir.

---

## 3. Hücre dinamiği

### 3.1 Kaynak havuzu

$$R_P(x,k+1)=\big\lfloor(1-\lambda_R)\,R_P(x,k)\big\rfloor+s^{\mathbb Z}_P(x,k)-H_P(x,k)+\text{iade}_P(x,k)\quad(\ge0,\ \text{I5})$$

### 3.2 Paylaşımlı hasat (Holling tip II benzeri tüketici yanıtı)

$A_P(x)$, binde (yuvarlanmış konum) bulunan $P$ soyundan canlı hücrelerin kümesidir.

$$H_P(x)=\min\Big(R_P(x),\ \Big\lfloor u\,R_P(x)\,\frac{\sum_{i\in A}\eta_i}{\sum_{i\in A}\eta_i+\kappa_h}\Big\rfloor\Big),\qquad
h_i=\Big\lfloor H_P(x)\,\frac{\eta_i}{\sum_{j\in A}\eta_j}\Big\rfloor\ (+\ \text{kalan, id sırasıyla}).$$

**Kişi başı hasat** $\approx u R\,\eta_i/(\sum\eta+\kappa_h)$, kalabalıkla **azalır**. Bu negatif frekans
bağımlılığı nişleri ve çeşitliliği korur [G: MacArthur 1970 tür paketlemesi,
doi:10.1016/0040-5809(70)90039-0].

### 3.3 Hasar ve iyileşme

Bin $x$'teki hasar, oradaki karşı-saldırıya maruz kalan hücrelere enerji ağırlıksız eşit bölünür:
$d_i=\lfloor\mathcal D_P(x)/(|A_P(x)|+\kappa_d)\rfloor$. İyileşme besin yoluyla gelir (hold terimi).

### 3.4 Enerji denklemi (tamsayı, tik başına)

$$E_i(k+1)=\operatorname{kırp}_{[0,E_\text{max}]}\Big(E_i(k)+h_i-d_i-c(g_i)-c_v|\Delta x_i|\Big)\ -\ \text{doğum bölünmesi}.$$

Kırpmanın üst taşması (enerji $E_\text{max}$'ı aşarsa) kaynağa iade edilir. Böylece defter kapanır (I4).

---

## 4. Kemotaksis ve stigmerji

### 4.1 Algılanan sinyal

$$\Sigma_i(y)=\sum_c w_{i,c}\,z_c^{(\tau_i)}(y)+\sum_m a_{i,m}\,\frac{M_m(y)}{M_\text{max}},\qquad z_c=\frac{\bar\phi_c-\operatorname{med}_{<k}}{1{,}4826\,\operatorname{MAD}_{<k}}$$

Ardından alıcı alan çekirdeği $K_{r_i}$ (üçgen) ile yumuşatılır. Kemotaksis artık "kâr/av" alanına değil,
**piyasa yapısı değişimlerine** duyarlıdır. Kanallar akış yoğunluğu, likidite gradyanı, alıcı-satıcı temas
yoğunluğu, derinlik değişimi, akış–fiyat uyumsuzluğu ve yerel yoğunluktur. Hangisine ne kadar duyarlı
olunacağı genomdadır.

### 4.2 Hareket (ayrık stokastik diferansiyel)

$$\Delta x_i=\operatorname{kırp}_{\pm v_\text{max}}\Big(\chi_i\,\partial_x\Sigma_i(x_i)-\kappa_c\,\partial_x\rho_{\ell_i}(x_i)\Big)+\sigma_i\,\xi_i,\qquad \xi_i\sim\mathcal N(0,1)$$

Burada $\partial_x f(x)=\tfrac12[f(x+1)-f(x-1)]$'dir.

**Süreklilik limiti [G].** Bu, hacim-doldurmalı Keller–Segel denklemidir:

$$\partial_t\rho=\partial_x\Big(D\,\partial_x\rho-\chi\,\rho\big(1-\rho/\rho_\text{max}\big)\partial_x\Sigma\Big).$$

Klasik Keller–Segel'de kendi kendini güçlendiren toplanma **sonlu zamanda patlamaya** (tek noktaya
çöküş) gidebilir [G: Keller & Segel 1970, doi:10.1016/0022-5193(70)90092-5]. Hacim-doldurma terimi
$(1-\rho/\rho_\text{max})$ bunu önler (Painter & Hillen 2002, *Can. Appl. Math. Q.* 10(4); DOI
doğrulanmadı). Bizim $-\kappa_c\partial_x\rho$ terimi ve feromon doyması bu rolü üstlenir.

### 4.3 Stigmerji: ortak piyasa hafızası

[G: Grassé 1959, doi:10.1007/BF02223791; Theraulaz & Bonabeau 1999, doi:10.1162/106454699568700;
Dorigo, Maniezzo & Colorni 1996, doi:10.1109/3477.484436]

| Tür $m$ | Kim, ne zaman bırakır | Anlamı |
|---|---|---|
| HOLD | Saldırıya uğrayıp savunması tutan hücreler (hold-iyileşmesi alanlar), $\propto\delta_i\cdot$iyileşme | "Bu seviye savunuldu" |
| BREAK | `KILLED` ölen hücreler (ölüm bininde) ve kırılma anındaki saldıranlar | "Bu seviye düştü" |
| FRONT | $\pm1$ binde karşı soy bulunan hücreler, $\propto\delta_i\cdot\rho_\text{karşı}$ | "Cephe burada" |

**Güncelleme (açık şema):**

$$M_m(x,k{+}1)=(1-\lambda_m)M_m+D_m\big[M_m(x{+}1)-2M_m(x)+M_m(x{-}1)\big]+\Big(1-\frac{M_m(x)}{M_\text{max}}\Big)\sum_{i:\lfloor x_i\rceil=x}\delta_i\,e_{i,m}.$$

* **Kararlılık [G]:** açık difüzyon şeması $D_m\Delta\le\tfrac12$ (bin² / tik biriminde) ve
  $0<\lambda_m<1$ ise $M$ sınırlı ve negatif olmayandır (I10).
* **Geçersizleştirme [V]:** $x$'te BREAK olursa $M_\text{HOLD}(x)\leftarrow(1-\epsilon_\text{inv})M_\text{HOLD}(x)$.
  $x$'te yeni HOLD olursa $M_\text{BREAK}(x)$ aynı biçimde söner. İz, **çelişen kanıtla** silinir, yalnız
  zamanla değil.
* **Hafıza kalitesi (teyit oranı):** $x$'teki HOLD kütlesinin, $T_c$ içinde yeni HOLD ile mi yoksa BREAK
  ile mi karşılandığının kütle ağırlıklı oranı. Nedensel olarak $T_c$ sonra hesaplanır.

### 4.4 Tek sinyale çöküşü önleyen mekanizmalar

1. Feromon doyması $(1-M/M_\text{max})$;
2. Buharlaşma $\lambda_m$;
3. Kalabalık itmesi $\kappa_c$ (hacim-doldurma);
4. Paylaşımlı hasat (kalabalık bin daha az besler);
5. Afinite işaretlerinin çeşitliliği: $a\in[-1,1]$, mutasyonla korunur;
6. Keşif gürültüsü $\sigma$;
7. Geçersizleştirme.

Bunlar ölçülür: genom entropisi ve konum dağılımı entropisi → 0 ise uyarı.

---

## 5. Popülasyon dinamikleri — ortalama-alan analizi [B]

Uzamsal yapı ve genom çeşitliliği göz ardı edilir. Kaynak hızlı varsayılır ($\lambda_R=1$, taşınma yok).
Toplam arz hızı $S_P(t)$, ortalama verim $\bar\eta$, etkin dönüşüm katsayısı $\tilde\theta$ (enerji →
yavru) ve maliyet $\bar c$ ile:

$$\frac{dN_P}{dt}=\frac{N_P}{\tilde\theta}\Big[\frac{u\,S_P\,\bar\eta}{N_P\bar\eta+\kappa_h}-\bar c-\frac{\gamma\,A_{\bar P}}{N_P+\kappa_d}\Big]-\frac{N_P}{A_\text{max}}.$$

Burada $A_{\bar P}$, karşı soyun kırılma saldırısı hızıdır.

**Önerme 5.1 (denge ve doğrusal yanıt) [B].** Hasar ihmal edilirse tek pozitif denge şudur:

$$N_P^*=\frac{u\,S_P}{\bar c+\tilde\theta/A_\text{max}}-\frac{\kappa_h}{\bar\eta},\qquad \text{varlık eşiği } S_P>S_\text{min}=\frac{\kappa_h(\bar c+\tilde\theta/A_\text{max})}{u\,\bar\eta}.$$

Kişi başı büyüme $N_P$'de azalan olduğundan denge **kararlıdır**. Doğrusallaştırılmış gevşeme süresi
$\tau_N\approx\tilde\theta\,(N^*\bar\eta+\kappa_h)/(u S_P\bar\eta)$ mertebesindedir.

*İspat taslağı.* Köşeli parantez $N$'de kesin azalan bir fonksiyondur. Sıfırı tektir. Türevi negatiftir. ∎

**Sonuç 5.2 (dürüstlük kısıtı) [B].** Ortalama-alanda $N_B^*-N_S^*\propto S_B-S_S$ olur, yani popülasyon
dengesizliği $I=(N_B-N_S)/(N_B+N_S)$, **zaman ölçeği $\tau_N$ olan üstel ağırlıklı order-flow
dengesizliğinin** monoton bir dönüşümüdür. Bu nedenle:

* **[H1]** (popülasyon büyümesi/dengesizliği öncü mü?) **aynı zaman ölçekli OFI tabanına** karşı
  sınanmalıdır;
* hücresel sistemin gerçek yeniliği ancak ortalama-alanda **kaybolan** şeylerden gelebilir:
  * uzamsal dağılım (nerede yoğunlaştıkları, cephe);
  * topoloji (komşuluk, topluluk, kopma);
  * genom/seçilim dinamikleri (hangi algılayıcılar kazanıyor).

  Bunlar H2–H4'tür.

**Parametre seçimi (Aşama 2) [V].** $\bar c,\kappa_h,u,\tilde\theta,A_\text{max}$, eğitim verisindeki
nedensel arz kantilleri $S_{10\%}\ldots S_{90\%}$ için $N^*\in[5N_\text{min},K_\text{max}/4]$ ve
$\tau_N\in[5,60]$ s olacak biçimde seçilir. Böylece patlama ve yok oluş, normal işleyişte **analitik olarak**
dışlanır. Bu seçim test verisine bakmadan yapılır.

**Çapraz etkileşim.** $\gamma A_{\bar P}/(N_P+\kappa_d)$ terimi, piyasa olayları aracılığıyla bir
Lotka–Volterra rekabet bağlaşımıdır [G: Volterra 1926, doi:10.1038/118558a0]. Kişi başı hasar $N_P$'de
azaldığı için de dengeyi bozmaz. Salınım beklenmez. Salınım görülürse, bu bir **veri olgusu** (piyasa
dalgalanması) olarak yorumlanır, model olgusu olarak değil. Bu, sentetik sıfır senaryosunda sınanır.

---

## 6. Dinamik komşuluk grafiği (L6)

### 6.1 Kenarlar

* **Afinite kenarı** (aynı soy): $|x_i-x_j|\le\epsilon_x$ ve $\cos(\bar p_i,\bar p_j)\ge\theta_s$.
  Ağırlık $w_{ij}=e^{-|x_i-x_j|/\epsilon_x}\cos^+(\bar p_i,\bar p_j)$. Düğüm başına en büyük $k_\text{max}$
  ağırlık tutulur, birleşimle simetrikleştirilir.
* **Temas kenarı** (karşı soy): $|x_i-x_j|\le\epsilon_c$. Düğüm başına en yakın $k_c$ kenar.
* Aday arama uzamsal karma ile yapılır (bin kovaları): $O(N\,k_\text{max})$.
* Kenar yaşı, $(i,j)$ anahtarlı sözlükte tutulur.

### 6.2 Metrikler [G: Albert & Barabási 2002, doi:10.1103/RevModPhys.74.47; Holme & Saramäki 2012, doi:10.1016/j.physrep.2012.03.001]

| Ölçü | Tanım | Maliyet |
|---|---|---|
| Derece dağılımı | ortalama, varyans, Gini | $O(E)$ |
| Kümelenme katsayısı | $C=\frac1N\sum_i\frac{2T_i}{k_i(k_i-1)}$ | $O(N k^2)$ |
| Kenar kalıcılığı | $J_t=\frac{|E_t\cap E_{t-\Delta}|}{|E_t\cup E_{t-\Delta}|}$, ortalama kenar yaşı | $O(E)$ |
| Bağlantılılık | bileşen sayısı, dev bileşen oranı (birleşim-bul) | $O(E\,\alpha(N))$ |
| Spektral boşluk | dev bileşende normalize Laplasyenin $\lambda_2$'si (Lanczos) [G: Fiedler 1973, doi:10.21136/CMJ.1973.101168] | $O(E\cdot\text{iter})$, 10 s'de bir |
| Topluluk | etiket yayılımı (çevrimiçi), modülerlik $Q$; Leiden (çevrimdışı) [G: Blondel ve ark. 2008, doi:10.1088/1742-5468/2008/10/P10008; Fortunato 2010, doi:10.1016/j.physrep.2009.11.002] | $O(E)$ / iter |
| Topluluk geçişi | $1-\text{NMI}(C_t,C_{t-\Delta})$ (her iki anda canlı hücreler üzerinde) | $O(N)$ |
| Yerel yoğunluk | $\rho_P(x)$ çekirdek yoğunluğu | $O(N)$ |
| Popülasyonlar arası etkileşim | $\chi_t=|E^\text{con}|/|E|$; Bhattacharyya örtüşmesi $BC_t=\sum_x\sqrt{p_B(x)p_S(x)}$; cephe konumu $x_f=\frac{\sum_x x\rho_B\rho_S}{\sum_x\rho_B\rho_S}-x_\text{mid}$, hızı $v_f$ | $O(X)$ |
| Yoğunlaşma (1-B kalıcılık) | $\rho_P$'nin üst-seviye kümesi 0-boyutlu kalıcılığı (tepe sayısı ve belirginlikleri). 1-B'de birleşim-bul ile hesaplanır | $O(X\log X)$ |

---

## 7. Evrim (L7)

### 7.1 Seçilim = ekoloji

Doğrudan bir uygunluk fonksiyonu **optimize edilmez**. Hayatta kalma ve üreme yalnız enerji
ekolojisinden doğar (§3). Gerekçe: tek metriğe aşırı uyumu (Goodhart) ve uygunluk hilesini yapısal
olarak zorlaştırmak [V].

### 7.2 Mutasyon

Öz-uyarlamalı evrim stratejisi. Ayrıntı [CELL_LIFECYCLE.md](CELL_LIFECYCLE.md) §4'tedir.

### 7.3 Seçilimin ölçümü: Price denklemi [G: Price 1970, doi:10.1038/227520a0]

$[t,t+T]$ aralığında, $t$'de canlı her hücre $i$ için $W_i$ = $t+T$'de canlı torun sayısıdır (kendisi
dahil). $z_i$ bir özelliktir (ör. $\ln\tau_i$, $r_i$, $\chi_i$):

$$\Delta\bar z=\underbrace{\frac{\operatorname{Cov}(W_i,z_i)}{\bar W}}_{\text{seçilim}}+\underbrace{\frac{\mathbb E[W_i\,\Delta z_i]}{\bar W}}_{\text{aktarım (mutasyon)}}.$$

Seçilim farkı $\mathcal S_z(t)=\operatorname{Cov}(W,z)/\bar W$ bir **evrimsel gözlemdir**: örneğin "şu an yavaş
mı, hızlı mı algılayıcılar kazanıyor". **[H4]** Bu farkın işaret değiştirmesi rejim geçişlerine eşlik
eder.

### 7.4 Çeşitlilik ölçüleri

* Genom genelleştirilmiş varyansı $\log\det\hat\Sigma_g$;
* Marjinal genom entropileri;
* Ekotip sayısı (genom uzayında kümeleme);
* Etkin soy sayısı $1/\sum_l p_l^2$ (Simpson).

### 7.5 Niş koruma

Paylaşımlı hasat (§3.2). İsteğe bağlı olarak nadir genomlara küçük üreme eşiği indirimi uygulanır:
$\theta_b'=\theta_b(1-\nu_\text{div}\cdot\text{nadirlik sırası})$. Ablasyonla sınanır.

---

## 8. Uygunluk: çok amaçlı ölçüm (izleme amaçlı)

Uygunluk vektörü **hayatta kalmayı doğrudan belirlemez**. Ekosistemin sağlığını ve hücre/soy katkısını
**ölçer**. Ekolojik mekanizmalar (§3, §7.5) bu amaçları dolaylı olarak destekler.

| Amaç | Tanım (nedensel) | Hesap anı |
|---|---|---|
| Algı kalitesi | yaşam boyu hasat / maliyet | ölüm ya da pencere sonu |
| Yapısal değişimi tanıma | (yalnız bağışıklık prototipleri) alarm sonrası sapmanın $H$ içinde kalıcı olma oranı | $t+H$ |
| Bilgi kazancı | hücrenin kendi iz-tabanlı bir-adım besin öngörüsünün, saf süreklilik öngörüsüne göre log-skor iyileşmesi (bit) [G: Dawid 1984 prequential, doi:10.2307/2981683; Gneiting & Raftery 2007, doi:10.1198/016214506000001437] | her tik, ertesi tikte skorlanır |
| Tahmin kalibrasyonu | (sistem düzeyi, L9) güvenilirlik eğrisi, Brier, ECE | test katı sonu |
| Hafıza kalitesi | bıraktığı izlerin teyit oranı (§4.3) | $+T_c$ |
| Komşuluk katkısı | bağlı olduğu kenarların ortalama ömrü | pencere sonu |
| Hesaplama verimliliği | hasat / genom maliyeti | |
| Gürültüye dayanıklılık | gürültü enjekte edilmiş yeniden oynatmada soy performans farkı | çevrimdışı |
| Çeşitliliğe katkı | genomun popülasyon merkezine Mahalanobis uzaklığı | |

**Sızıntı ve hile kuralları [V]:**

1. Hiçbir enerji akışı ve hiçbir uygunluk bileşeni, hesap anında henüz alınmamış veriye dayanamaz.
   "Gecikmeli takas": öngörü $t$'de yapılır, $t+h$'de skorlanır.
2. Fiyat dönüşü etiketleri (TREND_DETECTION) **hiçbir** hücre ya da bağışıklık uygunluğunda kullanılmaz.
   Yalnız değerlendirmededir.
3. Enerji tik başına üstten sınırlıdır. Veri bozukluğundan doğan sahte besin karantinayla kesilir.
4. Uygunluk bileşenleri yalnız izlenir. Optimize edilen tek şey (dolaylı) enerji ekolojisidir. Bu, tek
   metriğe aşırı uyumu engeller.

---

## 9. Bağışıklık matematiği (L5)

**Sağlam standardizasyon:**
$z_j(t)=\dfrac{o_j(t)-\operatorname{med}_j[t-W_s,t)}{1{,}4826\,\operatorname{MAD}_j[t-W_s,t)}$, $W_s$ = 6 saat.

**Yenilik (antijen tanıma):**
$\nu(t)=\min_{j\le R}\sqrt{(o-\mu_j)^\top\Sigma_j^{-1}(o-\mu_j)}$. Repertuvar boşsa $\nu=\|z\|$.

**Prototip olgunlaşması (klonal seçilim)** [G: de Castro & Von Zuben 2002, doi:10.1109/TEVC.2002.1011539].
Eşleşen $j^*$ ($\nu<\rho_{j^*}$) için:

* $\mu_{j^*}\leftarrow\mu_{j^*}+\alpha(o-\mu_{j^*})$
* $\Sigma_{j^*}\leftarrow(1-\alpha)\Sigma_{j^*}+\alpha(o-\mu)(o-\mu)^\top+\varepsilon I$
* sayaç artar.

$\nu>\theta_\nu$ en az $T_p$ boyunca sürerse yeni prototip doğar. Uzun süre eşleşmeyen prototip söner.
$R_\text{max}$ dolarsa en eski eşleşen silinir.

**CUSUM (her gözlem ailesi $f$ için)** [G: Page 1954, doi:10.1093/biomet/41.1-2.100]:

$$g_f^+(t)=\max\big(0,\ g_f^+(t-1)+z_f(t)-\kappa\big),\qquad g_f^-(t)=\max\big(0,\ g_f^-(t-1)-z_f(t)-\kappa\big).$$

Eşik $h_f$, **eğitim katlarının** sıfır dönemlerinde hedef ARL₀'ı (≥ 6 saat) sağlayacak biçimde
kalibre edilir.

**Bağışıklık yanıt şiddeti:** $\Psi(t)=\max_f\max(g_f^+,g_f^-)/h_f$.

**İki-sinyal (tehlike) kuralı [V; G: Matzinger 1994, doi:10.1146/annurev.iy.12.040194.005015].**
Gözlem aileleri şunlardır:

* $\mathcal F$ = {popülasyon (I, büyüme), uzamsal (BC, cephe), topoloji (J, λ₂, NMI), evrimsel ($\mathcal S_z$), akış (OFI)}.

$$\text{Alarm}(t)=\Big[\nu(t)>\theta_\nu\ \vee\ \Psi_{f^*}(t)>1\Big]\ \wedge\ \Big[\exists f'\ne f^*:\ \Psi_{f'}(t')>\eta_d,\ t'\in[t-W,t]\Big].$$

Tek aileden gelen sapma alarm üretmez, **farklı bir aileden teyit** gerekir. Bu, ilişkili gürültüden gelen
yanlış alarmları azaltma hipotezidir (H5).

**Tolerans.** Sakin dönemlerde doğan ve alarmları $H$ içinde hep sönen (kalıcı olmayan) prototipler
"kendi" olarak işaretlenir. Bunlara yakın durumlar alarm üretmez.

**Hipermutasyon tetikleyicisi.** Alarm, $t+H$'de kalıcılık teyidi alırsa L7'ye $T_h$ süreli mutasyon
çarpanı gönderilir. Teyit nedenseldir: $t+H$'deki veriyle verilir.

---

## 10. Matematik çerçevelerinin değerlendirmesi (brif §8)

| Çerçeve | Çözdüğü problem | Maliyet | Gerekli mi? | Karar |
|---|---|---|---|---|
| Dinamik grafik / zamansal ağlar | Değişen komşulukların ölçümü | $O(Nk)$ | **Evet** | L6 çekirdeği |
| Karmaşık ağ metrikleri (derece, kümelenme) | Yapının ucuz özeti | düşük | **Evet** | §6.2 |
| Grafik spektral kuram ($\lambda_2$) | Bütünlük/kopma | orta (seyrek Lanczos) | **Evet**, seyrek aralıklarla | 10 s'de bir |
| Hücresel otomata | Kafes alanları ve feromon güncellemesi (eşlenmiş harita kafesi) | düşük | **Evet**, PDE ayrıklaştırması olarak | L2/L8 |
| Ising tipi bağlaşım (DADAS) | "Mıknatıslanma" | düşük | Hayır, yalnız **kontrol** | ablasyon |
| Kalıcı homoloji / TDA | Şekil özetleri | yüksek boyutta pahalı | **1-B yoğunluk profillerinde evet** (ucuz), yüksek boyutta hayır | §6.2 son satır |
| Grafik sinir ağları | Grafik dizilerinden öğrenme | yüksek, etiket ister | **Hayır (şimdilik)**: etiket sızıntısı riski, çalışma sorusuna gerekmez | Aşama 5 sonrası isteğe bağlı taban |
| Kaba yol / imza | Sıra-duyarlı pencere özetleri, öncülük (Lévy alanı) | orta | **Evet**, değerlendirmede | Event Algebra kodu: popülasyon–fiyat ve akış–fiyat Lévy alanı; taban özellik kümesi |
| Bilgi kuramı | Ek bilgi ölçümü | orta | **Evet**, değerlendirmede | Aktarım entropisi [G: Schreiber 2000, doi:10.1103/PhysRevLett.85.461], karşılıklı bilgi, genom entropisi |

---

## 11. Kaynaklar (bu belge)

Keller & Segel 1970 (doi:10.1016/0022-5193(70)90092-5) · Grassé 1959 (doi:10.1007/BF02223791) ·
Theraulaz & Bonabeau 1999 (doi:10.1162/106454699568700) · Dorigo, Maniezzo & Colorni 1996
(doi:10.1109/3477.484436) · MacArthur 1970 (doi:10.1016/0040-5809(70)90039-0) · Volterra 1926
(doi:10.1038/118558a0) · Price 1970 (doi:10.1038/227520a0) · Beyer & Schwefel 2002
(doi:10.1023/A:1015059928466) · Forrest, Perelson, Allen & Cherukuri 1994 (doi:10.1109/RISP.1994.296580) ·
de Castro & Von Zuben 2002 (doi:10.1109/TEVC.2002.1011539) · Matzinger 1994
(doi:10.1146/annurev.iy.12.040194.005015) · Page 1954 (doi:10.1093/biomet/41.1-2.100) · Cont, Kukanov &
Stoikov 2014 (doi:10.1093/jjfinec/nbt003) · Fiedler 1973 (doi:10.21136/CMJ.1973.101168) · Blondel ve ark.
2008 (doi:10.1088/1742-5468/2008/10/P10008) · Traag, Waltman & van Eck 2019 (doi:10.1038/s41598-019-41695-z) ·
Fortunato 2010 (doi:10.1016/j.physrep.2009.11.002) · Albert & Barabási 2002 (doi:10.1103/RevModPhys.74.47) ·
Holme & Saramäki 2012 (doi:10.1016/j.physrep.2012.03.001) · Schreiber 2000 (doi:10.1103/PhysRevLett.85.461) ·
Dawid 1984 (doi:10.2307/2981683) · Gneiting & Raftery 2007 (doi:10.1198/016214506000001437) ·
Painter & Hillen 2002 (*Can. Appl. Math. Q.* 10(4); DOI doğrulanmadı).
