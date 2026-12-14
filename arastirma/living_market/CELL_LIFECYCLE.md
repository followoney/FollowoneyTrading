# CELL LIFECYCLE — Hücre yaşam döngüsü

Etiketler: **[G]** bilinen gerçek · **[V]** varsayım/tasarım · **[H]** hipotez.
Bağlam: [ACTOR_MODEL.md](ACTOR_MODEL.md) · denklemler: [MATHEMATICAL_MODEL.md](MATHEMATICAL_MODEL.md).

Yaşam ve ölüm görsel animasyon değildir. **Durum geçişleridir**: her biri yaşam defterine yazılır, her
biri bir değişmezle denetlenir.

---

## 1. Durum makinesi

```
              (doğum tamponu)            (tik sonu taahhüdü)
  ┌──────────┐   F8    ┌──────────┐   F11   ┌─────────┐   F9: E≤0 | yaş≥A_max | karantina   ┌────────┐   F9   ┌───────────┐
  │ YOK      │───────► │ TAMPON   │───────► │ CANLI   │───────────────────────────────────► │ ÖLÜ    │──────► │ GERİ      │
  └──────────┘         └──────────┘         └─────────┘                                      └────────┘        │ DÖNÜŞTÜ   │
       ▲  F10 (tohum bankası göçü, N_P < N_min)  │                                                             └───────────┘
       └──────────────────────────────────────── ┘ (göç de TAMPON'a girer; doğum sayılmaz)
```

* **TAMPON** durumundaki hücre o tikte **hiçbir fazda işlenmez**. Bu, "aynı tikte doğan hücrenin tekrar
  işlenmesi" hatasını yapısal olarak imkânsız kılar [V, I3].
* **ÖLÜ → GERİ DÖNÜŞTÜ** aynı tikte gerçekleşir. Slot havuza iade edilir. `id` asla yeniden kullanılmaz.

---

## 2. Tik içi faz sırası (sabit, belirlenimci)

Her tik $k$ (Δ = 100 ms) şu sırayla çalışır. Her faz bir önceki fazın **tamamlanmış** çıktısını okur.
Hücreler bir faz içinde birbirlerinin o fazdaki yazılarını görmez (eşzamanlı güncelleme).

| Faz | Ad | Okur | Yazar | Not |
|---|---|---|---|---|
| F0 | **Alım ve bütünlük** | `rx_ts ≤ son(k)` olayları | `CanonicalEvent`, doğuştan bağışıklık bayrakları | Karantinadaki venue'nun olayları alana **girmez** |
| F1 | **Alan güncellemesi** | olaylar, $\hat S(<k)$ | $\phi$, $\bar\phi^{(\tau)}$, $\hat s_B,\hat s_S$, saldırı/iyileşme alanları | Ölçek yalnız geçmiş tiklerden (I8) |
| F2 | **Algılama** | alanlar, feromonlar, yoğunluklar | hücre algı vektörü, hafıza izleri | Vektörel |
| F3 | **Etkileşim** | algı, kaynak havuzları | hasat, hasar, iyileşme (enerji değişimi, tamsayı) | Kaynak paylaşımı burada |
| F4 | **Adaptasyon** | hasat, algı | sensör ağırlıkları $w$ (sınırlı) | Kapatılabilir |
| F5 | **Hareket** | algılanan gradyan, kalabalık | konum $x$ | Hız sınırı $v_\text{max}$ |
| F6 | **Stigmerji** | hücre olayları (hasar, ölüm nedeni, hayatta kalma) | feromon kafesleri | Buharlaşma, difüzyon, doyma, geçersizleştirme |
| F7 | **Metabolizma** | genom | $E\mathrel{-}=c(g)+c_v\lvert\Delta x\rvert$ | |
| F8 | **Üreme + mutasyon** | $E$, $\theta_b$, $K_\text{max}$ | **doğum tamponu** | Ebeveyn enerjisi bölünür |
| F9 | **Ölüm + geri dönüşüm** | $E$, yaş, karantina | ölü listesi, slot havuzu, kaynak iadesi | Neden kodu zorunlu |
| F10 | **Tohum bankası** | $N_P$ | göç tamponu | Yalnız $N_P<N_\text{min}$ ise |
| F11 | **Taahhüt** | tamponlar | canlı küme, `id` ataması, yaşam defteri | **Değişmez denetimi burada** |
| F12 | **Gözlem** (her 10 tikte) | canlı küme | grafik (L6), popülasyon istatistiği, bağışıklık adaptif katmanı, L9 | Ağır metrikler 100 tikte bir |
| F13 | **Anlık görüntü** (her 600 tikte) | tüm durum | SHA-256 durum hash'i, çizim karesi | Belirlenimcilik testi (I9) |

**Neden F3 hareketten önce? [V]** Hücre önce **bulunduğu yerde** beslenir ya da hasar görür, sonra
hareket eder. Tersi, "geleceği görüp oraya gitmek" gibi davranırdı: tik $k$'nin olaylarına göre
taşınıp aynı tikin kaynağını yemek, bir tiklik ileri bakış olurdu.

---

## 3. Yaşam aşamaları (brifteki 10 aşama)

### 3.1 Birth — doğum (F8 → F11)
* **Koşul:** $E_i\ge\theta_b(g_i)$, hücre `CANLI` ve karantinasız, ve $N_\text{toplam}+|\text{tampon}|<K_\text{max}$.
* **Enerji bölünmesi (tamsayı):** $E_\text{çocuk}=\lfloor(E_i-c_\text{doğum})/2\rfloor$,
  $E_i\leftarrow E_i-c_\text{doğum}-E_\text{çocuk}$. Toplam korunur, doğum maliyeti defterde ayrı satırdır.
* **Sınır doluysa:** doğum yapılmaz, enerji ebeveynde kalır, sayaç `birth_rejected_cap` artar. Gözlemler
  "doygun" bayrağı taşır. Doygunluk normal işleyişte görülmemelidir (Aşama 2 parametre seçimi).

### 3.2 Initialization — başlatma (F11)
* `id` = global sayaç (monoton). Atama sırası: ebeveyn `id` sırası, sonra göç sırası. Bu sayede belirlenimcidir.
* Genom = ebeveyn genomu + mutasyon (§4). Soy kalıtılır.
* Konum = ebeveyn konumu + $\mathcal N(0, 0{,}5\text{ bin})$, etkin pencereye kırpılır.
* Hafıza = ebeveynin izlerinin kopyası (kültürel kalıtım değil, başlangıç koşulu). Yaş = 0.

### 3.3 Perception — algılama (F2)
$p_i=\big[\,K_{r_i}\ast\bar\phi_c^{(\tau_i)}(x_i)\,\big]_c\cup\big[\,K_{r_i}\ast M_m(x_i)\,\big]_m\cup[\rho_\text{kendi}(x_i),\rho_\text{karşı}(x_i),\text{gerilim}_i]$.
$K_r$ üçgen çekirdektir. Algı vektörü hafızaya EWMA ile işlenir ($\tau_i$ ölçeğinde).

### 3.4 Interaction — etkileşim (F3)
* **Hasat:** binindeki kendi soy kaynağından, aynı bindeki kendi-tür hücrelerle **paylaşarak** yer
  (MATHEMATICAL_MODEL §3.2).
* **Rekabet (çapraz):** karşı soyun saldırısı binine düştüyse hasar, savunma tuttuysa iyileşme.
* **Kalabalık:** bin kapasitesini aşan yoğunluk, hasat payını düşürür (doğal negatif frekans bağımlılığı).

### 3.5 Adaptation — adaptasyon (F4)
Ömür içi, sınırlı: $w_{i,c}\leftarrow\text{kırp}\big(w_{i,c}+\zeta_i\,(h_i-\bar h_i)\,\tilde p_{i,c}\big)$.
Burada $\bar h_i$ hücrenin kendi hasat ortalaması (EWMA), $\tilde p$ standartlaştırılmış algıdır. Kalıtılmaz
(Lamarckçı değil). Yavru ebeveynin **doğuştan** genomunu alır.

### 3.6 Reproduction — üreme (F8)
§3.1. İkili bölünme. Eşeyli çaprazlama yok [V: ilk sürümde gereksiz karmaşıklık; ölçülebilir bir ihtiyaç
doğarsa eklenir].

### 3.7 Mutation — mutasyon (F8)
§4.

### 3.8 Competition — rekabet (F3, F8)
Üç kanal: (i) aynı kaynak için kendi türüyle paylaşım; (ii) karşı türle saldırı/savunma; (iii)
$K_\text{max}$ altında doğum sıraları. Hücreler birbirine doğrudan zarar vermez. Rekabet **kaynak ve piyasa
olayları üzerinden** yürür.

### 3.9 Senescence / Death — yaşlanma ve ölüm (F9)

| Neden kodu | Koşul | Defterde |
|---|---|---|
| `STARVE` | $E\le0$, son tikte hasar yok | açlık |
| `KILLED` | $E\le0$, son tikte hasar var | karşı soy saldırısı (cephe ölümü). **Kırılma feromonu** bırakır |
| `AGE` | yaş $\ge A_\text{max}$ | yaşlanma. Ölümsüz yerleşik hücreleri ve evrimin durmasını önler |
| `QUARANTINE` | hücrenin besinlerinin ≥ %50'si karantinaya alınmış veriden gelmiş | bağışıklık provenans kararı |

### 3.10 Recycling — geri dönüşüm (F9)
* Kalan pozitif enerjinin $\epsilon_r$ kesri (ör. %50) **ölüm binine kaynak olarak iade** edilir. Kalanı
  ısı olarak sistemden çıkar (defterde `E_dead`).
* SoA slotu havuza döner. Grafik kenarları F12'de temizlenir (ölü hücreye kenar kalmaz, I11).

---

## 4. Mutasyon operatörleri [V; G: Beyer & Schwefel 2002, doi:10.1023/A:1015059928466]

* **Öz-uyarlamalı adım:** $\mu'=\mu\,\exp(\tau_0\,\xi_0)$, $\xi_0\sim\mathcal N(0,1)$, $\tau_0=1/\sqrt{2G}$.
* **Sürekli genler:** $g'_j=\text{kırp}(g_j+\mu' s_j\,\xi_j)$. $s_j$ genin doğal ölçeğidir. $\tau$ ve
  $\eta$ log-ölçekte mutasyona uğrar.
* **Seyreklik:** $w$'nin her bileşeni küçük olasılıkla ($p_0$) sıfırlanır ya da sıfırdan açılır (sensör
  kazanma/kaybetme).
* **Soy değişmez.**
* **Hipermutasyon:** bağışıklık "teyitli rejim değişimi" sinyali verdiğinde $T_h$ süresince
  $\mu'\leftarrow\kappa_h\mu'$. Değişen ortama hızlı yeniden uyum içindir. Ablasyonla sınanır.

---

## 5. Tohum bankası (F10)

* Her popülasyon için **genom arşivi**: her 10 dakikada, hayatta kalma × hasat verimi en yüksek ve genom
  uzayında birbirinden en uzak $A$ genom (çeşitlilik koruyan seçim) saklanır.
* $N_P<N_\text{min}$ ise bu arşivden $\min(N_\text{min}-N_P, g_\text{max})$ göçmen tampona alınır.
  Konum, o soyun son 60 saniyelik kaynağının ağırlık merkezi ± gürültüdür. Enerji $E_0$'dır ve
  `E_imm` satırıyla deftere girer.
* Göçmenler **doğum sayılmaz**. Gözlemlerde "göç etkin" bayrağı yanar. Analizde bu dönemler ayrıca
  işaretlenir.

---

## 6. Değişmezler ve testleri

Her değişmez F11'de (araştırma kipinde **her tik**, canlı kipte örnekleyerek) denetlenir. İhlal araştırma
kipinde koşuyu **durdurur** ve tanı dökümü üretir. Canlı kipte sayaç + gözlemevi uyarısı verir.

| # | Değişmez | Test yöntemi |
|---|---|---|
| **I1** | Nüfus muhasebesi: $N_P(k{+}1)=N_P(k)+B_P(k)+\text{Imm}_P(k)-D_P(k)$ | Defterden yeniden sayım = canlı küme boyutu |
| **I2** | Kimlik: `id` tekil ve monoton. Bir `id` en çok bir kez doğar, en çok bir kez ölür. Ölü `id` hiçbir fazda işlenmez | Defter taraması; özellik tabanlı test (rastgele senaryolar) |
| **I3** | Faz başına tek işlem: her canlı hücre her fazda tam bir kez işlenir. Tampondakiler hiç işlenmez | Faz sayaçları = canlı sayısı |
| **I4** | **Enerji defteri (tamsayı, kesin):** $\sum E(k{+}1)-\sum E(k)=H-C_\text{met}-C_\text{hareket}-\text{Hasar}+\text{İyileşme}-C_\text{doğum}-E_\text{ölü}+E_\text{göç}$ | Bit-bit eşitlik (tamsayı kuantum) |
| **I5** | Kaynak korunumu: $R_P(x,k{+}1)=R_P(x,k)(1-\lambda_R)+\hat s_P(x,k)-H_P(x,k)+\text{iade}\ \ge0$ | Bin bazında kesin eşitlik (tamsayı) |
| **I6** | Girdi hacim korunumu: $\sum_x a^+(x,k)+a^-(x,k)=$ tikteki toplam normalize işlem hacmi (karantina hariç) | CESA Lab 0.1'den devralındı |
| **I7** | Sınırlar: $0\le E\le E_\text{max}$, $x\in$ etkin pencere, genom sınırlar içinde, $N\le K_\text{max}$ | Aralık denetimi |
| **I8** | **Nedensellik:** tik $k$ yalnız `rx_ts ≤ son(k)` olaylarını ve $<k$ tiklerinden türetilmiş ölçekleri kullanır. Bin çapası **ilk** olaydan | (a) Gelecek verisini rastgele bozan "sızıntı ajanı" testi: tik $\le k$ çıktısı değişmemeli. (b) Kod incelemesi: tüm-veri min/max/kantil yasak |
| **I9** | Belirlenimcilik: aynı günlük + aynı tohum + aynı parametreler ⇒ her kontrol noktasında aynı SHA-256 durum hash'i | İki bağımsız koşu, hash karşılaştırması |
| **I10** | Stigmerji kararlılığı: $D_m\Delta\le\tfrac12$, $0\le M\le M_\text{max}$ | Parametre doğrulaması + aralık denetimi |
| **I11** | Grafik: kendine kenar yok, simetrik, derece $\le 2k_\text{max}$, kenarlar yalnız canlı hücreler arasında | Komşuluk denetimi |
| **I12** | Bağışıklık nedenselliği: $t$ anındaki alarm yalnız $\le t$ verisine dayanır. Karantina aralıkları provenanslıdır | Sızıntı ajanı testi |
| **I13** | Göç ≠ doğum: göçmenler `IMMIGRATE` olarak ayrı kaydedilir | Defter |

**Neden tamsayı enerji? [V]** Paylaşımda tamsayı bölümün kalanları, hücre `id` sırasına göre
belirlenimci olarak dağıtılır. Böylece I4/I5 yuvarlama toleransıyla değil, **tam eşitlikle** sınanır ve
platformlar arası aynı sonucu verir [G: Event Algebra'da float kipte birikim farkları ölçüldü,
`arastirma/event_algebra/DURUM_ASKIDA.md`].

---

## 7. Hata koşulları

| Hata | Belirti | Önlem |
|---|---|---|
| Popülasyon patlaması | $N\to K_\text{max}$ | Maliyet/kaynak dengesinin analitik seçimi (MATHEMATICAL_MODEL §5); doygunluk bayrağı; Aşama 2 parametre haritası |
| Yok oluş | $N_P\to0$ | Tohum bankası; bayraklı analiz |
| Tek noktaya çöküş (Keller–Segel patlaması) | Bütün hücreler tek binde | Hacim-doldurma (kalabalık itmesi), feromon doyması, keşif gürültüsü, afinite işaret çeşitliliği (MATHEMATICAL_MODEL §4.4) |
| Çeşitlilik kaybı | Genom entropisi → 0 | Paylaşımlı hasat (niş), mutasyon tabanı, arşivden göç |
| Veri kesintisinden yapay ölüm/doğum dalgası | Venue sessizliğinde kaynak sıfıra düşer | Doğuştan bağışıklık: karantina sırasında metabolizma ve hasat **dondurulur** (o venue'ya bağlı kısım) |
| Yinelenen olaydan sahte besin | Yeniden bağlanmada aynı işlemler | L1 tekilleştirme (`seq`); `DUP` bayrağı; I6 |
