# MATHEMATICAL ARCHITECTURE — Event Algebra sisteminin matematiksel mimarisi

Bu belge, [EVENT_ALGEBRA_RESEARCH.md](EVENT_ALGEBRA_RESEARCH.md)'deki teoremleri bir sistem tasarımına
çevirir. Tasarım şu deneylerle sınanmıştır: D1–D8, [BTC_EXPERIMENT.md](BTC_EXPERIMENT.md). Etiketler
araştırma belgesindekiyle aynıdır: [L] literatür, [B] burada ispat/tasarım, [D] ölçüm, [T] tahmin.

---

## 1. Tasarım ilkesi: tek kök değil, **çarpım monoidi + kanıt katmanı**

Araştırmanın en önemli olumsuz sonucu şudur: **tek bir sabit boyutlu matematiksel kök, keyfî tarihsel
sorguları cevaplayamaz** (Teorem 6.1, güvercin yuvası) [B]. Bu yüzden mimari tek bir "sihirli kök" yerine şu
yapıyı kurar.

$$
\mathfrak E \;=\; \underbrace{G^{(N)}(\mathbb R^d)}_{\text{Chen imzası}}\;\times\;\underbrace{\mathrm{OHLCV}}_{\text{uç değerler}}\;\times\;\underbrace{(\mathbb N,+)^r}_{\text{sayımlar}}\;\times\;\underbrace{\mathrm{Son}_k}_{\text{kuyruk}}\;\times\;\underbrace{\mathrm{Hist}}_{\text{fiyat→sayı}}
$$

Bu, **birleşmeli ve birim elemanlı** bileşenlerin çarpımıdır, yani bir monoiddir [B]. Bunun üstünde iki
katman daha vardır: (i) kayıpsız ham olay arşivi ve (ii) arşivi taahhüt eden kriptografik katman (hash
zinciri + MMR). Her sorgu, bu bileşenlerden **kesin** cevap verebilen en ucuz bileşene yönlendirilir (§6).

```
           ┌──────────────────────────────────────────────────────────────────┐
 olaylar → │ L1 Gömme  E_i ↦ (bekleme, fiyat, yürütme) artışları  [ea/embed.py]  │
           └───────────────┬──────────────────────────────────────────────────┘
                           ▼
           ┌──────────────────────────────────────────────────────────────────┐
           │ L2 Durum monoidi 𝔈 (paket başına; Chen ⊗ + max/min + toplam)       │
           │    akış: S ← S ⊗ exp(Δ)  O(d^N)/parça     [ea/signature.py]         │
           └───────┬────────────────────────────┬─────────────────────────────┘
                   ▼                            ▼
 ┌──────────────────────────────┐  ┌─────────────────────────────────────────┐
 │ L3 Çok çözünürlüklü indeks    │  │ L4 Kanıt katmanı                         │
 │  paket özetleri (1000 işlem)  │  │  R_n = H(R_{n-1} ‖ E_n)   hash zinciri   │
 │  segment ağacı O(log J)       │  │  MMR(paket yaprakları)   O(log J) kanıt   │
 │  iki-yığın kayan pencere O(1) │  │  C_k = H(MMR‖R‖n‖sig_p‖sig_f‖params)     │
 └───────────────┬──────────────┘  └───────────────────┬─────────────────────┘
                 ▼                                     ▼
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ L0 Kayıpsız arşiv: delta+zigzag+varint+LZMA (sütun başına)  [ea/storage.py]│
 └──────────────────────────────────────────────────────────────────────────┘
                 ▼
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ L5 Sorgu planlayıcı  → kesin / yaklaşık / cevaplanamaz       (EVENT SCRIPT) │
 │ L6 Görselleştirme   → olay bacakları + ρ (Lévy alanı)        (EVENT_GRAPH)  │
 └──────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Event Algebra modeli (biçimsel)

### 2.1 Olay alfabesi ve olay monoidi

* Olay kümesi $\mathcal E = \{(t, P, q, s, \text{id})\}$. Kanonik ikili kodlama 33 bayttır:
  `<i8 id, <i8 t_µs, <i8 fiyat_sent, <i8 miktar_satoshi, i1 taraf`.
* Olay dizileri $\mathcal E^*$ birleştirme altında **serbest monoid** oluşturur.
* **Gömme** $\iota:\mathcal E^*\to \mathrm{Yol}(\mathbb R^4)$, $\iota(E_1\cdots E_n) = \iota(E_1)\ast\cdots\ast\iota(E_n)$
  biçiminde bir monoid homomorfizmasıdır (yol birleştirmesi). Her olay en çok üç eksen-hizalı parçaya
  açılır [B].
* **İmza** $S:\mathrm{Yol}\to G^{(N)}$, Chen'e göre bir homomorfizmadır [L]. Dolayısıyla $S\circ\iota$,
  serbest olay monoidinden Chen grubuna giden bir **monoid homomorfizmasıdır**. Sistemin bütün artımlılığı
  bu tek cümleden gelir.

### 2.2 Kanallar ve birimler (protokol sabitleri)

| Kanal | Anlam | float birimi | tamsayı birimi | Not |
|---|---|---|---|---|
| $t$ | zaman | s | µs | Aynı µs'deki işlemlerde hareket etmez (bu günde ardışık çiftlerin %90'ı [D]) |
| $p$ | fiyat − $P_{\text{ref}}$ | USD | sent (0,01) | Doğrusal fiyat (log değil). Tamsayılık ve Lemma 4.3 için seçildi |
| $V$ | kümülatif hacim | BTC | satoshi | Kesin artan; ağaç-indirgenmişliği sağlar (Önerme 3.9) |
| $F$ | kümülatif işaretli akış | BTC | satoshi | CVD |

Birimler ve $P_{\text{ref}}$ **protokol parametresidir**. Doğrusal birim değişikliği sonradan bedavadır
(Önerme 3.2). Ama doğrusal olmayan değişiklik (ör. log-fiyat) yeniden hesap ister. Derece $N$ de önceden
sabitlenir: N→N+1 ham veri gerektirir [L].

### 2.3 Durum, birleştirme, birim

```
Durum  𝔈 = ( S ∈ T^(N)(R^4)   : float64[Σ4^k]          # imza
             T ∈ (Z/pZ)^(Σ4^k) : uint64                 # k!·S mod p (deterministik parmak izi)
             o,h,l,c           : int64 (sent)           # OHLC monoidi
             v, bv, n          : int64                  # hacim, alış hacmi, sayım
             t0, t1, p_anchor  : int64                  # çapa: imza yalnız artış görür
           )
birim     e = (1, 1, −, −∞, +∞, −, 0, 0, 0, −, −, −)
birleştir (A ⊙ B) = (A.S ⊗ B.S,  A.T ⊗_p B.T,  A.o, max, min, B.c,  +, +, +,  A.t0, B.t1, A.p_anchor)
```

**Birleşmelilik [B].** Her bileşen birleşmelidir: Chen çarpımı, $\mathbb F_p$'de ölçekli Chen çarpımı
(Lemma 4.3), max/min, toplama, ilk/son. Bileşen bileşen çarpım da birleşmelidir.

**Kayan nokta uyarısı [D].** Float Chen çarpımı yalnız yuvarlama düzeyinde birleşmelidir. Bu yüzden
deterministik taahhüt için $T$ (mod p) bileşeni vardır.

---

## 3. Veri yapıları

### 3.1 Paket (blok) özeti

* Paket = sabit sayıda işlem (varsayılan 1000). Zaman penceresi değil, **olay sayısı** tanımlar.
* Paket kaydı: `𝔈` (N=3 için: 84×8 B imza + 84×8 B mod-p + 80 B skaler) + sınır olayı (33 B) +
  MMR yaprak hash'i (32 B).
* [D] 3.861 paketlik gün için N=3 imza katmanı ~2,6 MB (D4).

### 3.2 Segment ağacı (aralık sorgusu)

Paket özetleri üzerinde bir ikili ağaçtır. Her iç düğüm, çocuklarının **sıralı** birleşimidir (Chen
değişmeli değildir, sol⊗sağ). Hizalı $[a,b)$ aralığı $\le 2\lceil\log_2 J\rceil$ birleştirmeyle elde edilir.
Bellek 2× yaprak sayısıdır. Geç gelen / düzeltilen işlem için güncelleme $O(\log J)$'dir.

### 3.3 Kayan pencere

| Yöntem | Birleştirme/kaydırma | Ters gerekir mi | Sayısal kararlılık [D] |
|---|---|---|---|
| Önek tersi $S_a^{-1}\otimes S_b$ | 2 (antipod + çarpım) | evet (grup) | **Kararsız**: gün içinde hata büyür (D2-c) |
| Segment ağacı | $O(\log J)$ | hayır | Kararlı |
| İki-yığın (FIFO toplayıcı) [L: Tangwongsan ve ark. 2015] | amortize ~3 | hayır | Kararlı, çıkarma yok |

**Karar.** Canlı kayan göstergeler için iki-yığın, tarihsel aralık sorguları için segment ağacı kullanılır.
Önek tersi yalnız **kesin aritmetikte** (mod p veya rasyonel) güvenlidir.

### 3.4 Kayıpsız arşiv (L0)

Sütun başına: kimlik farkı − 1 (hep 0), zaman farkı (µs, varint), fiyat farkı (zigzag varint), miktar
(lot = 1e-5 BTC, varint), taraf (bit paketli). Ardından LZMA uygulanır. [D] Gidiş-dönüş bit-bit
doğrulandı. Boyut ve bit/işlem değerleri D4'tedir.

### 3.5 Kanıt katmanı (L4)

* **Hash zinciri.** $R_n = \mathrm{SHA256}(R_{n-1}\,\|\,E_n)$, $R_0 = 0^{32}$. Sıra ve bütünlük taahhüdüdür.
  Eklemesi $O(1)$, kanıtı $O(n)$'dir.
* **MMR.** Yaprak $= H(\texttt{0x00}\|\text{paket baytları})$, iç düğüm $= H(\texttt{0x01}\|L\|R)$, tepe
  torbalama $= H(\texttt{0x02}\|\cdot\|\cdot)$. Kapsama kanıtı $O(\log J)$'dir. [D] 3.861 paket
  ($3861 = 2^{11}+2^{10}+2^9+2^8+2^4+2^2+2^0$, 7 tepe) için en kötü kanıt 11 kardeş + 7 tepe = 18 hash
  ≈ 584 B'dir. Paket 2000 için ölçüm D5-Q5'tedir.
* **Kontrol noktası taahhüdü.**
  $C_k = \mathrm{SHA256}(\texttt{"EA/1"}\,\|\,\text{MMR}_k\,\|\,R_k\,\|\,n_k\,\|\,T_k\ (\text{mod }p)\,\|\,S_k\ (\text{f64})\,\|\,\text{params})$.
  `params` = {d, N, kanallar, birimler, gömme sırası, p}. Bu alan olmadan iki farklı gömmenin taahhütleri
  karışabilir.

---

## 4. İmza ve akümülatör entegrasyonu: ne neyi garanti eder?

| Bileşen | Garanti ettiği | Garanti ETMEDİĞİ |
|---|---|---|
| SHA-256 hash zinciri / MMR | Hangi olayların hangi sırada taahhüt edildiği (çarpışma direnci varsayımıyla) [L] | Olayların gerçekten borsada olduğu; veri geri getirme |
| Float imza $S$ | Olaylardan hesaplanan integral özet (TWAP, VWAP, alanlar...) | Bit düzeyinde tekrarlanabilirlik (float); çarpışma direnci |
| Mod-p imza $T$ | Platformdan bağımsız, Chen ile kesin birleşen parmak izi [B, D] | Kriptografik çarpışma direnci (Cayley-tipi; ağaç-benzeri sapmaya kör [D]) |
| $C_k$ taahhüdü | Arşiv kökü ile hesaplanan özetin **aynı belgede** bağlanması | Özetin arşivden **doğru hesaplandığı** (bunun için yeniden hesap veya IVC gerekir) |
| IVC (öneri, uygulanmadı) | "$T_k$ = arşivdeki olaylara Chen katlaması" kanıtı [T] | Kaynak doğruluğu |

**Doğrulama protokolü (bir paket için) [D: D5-Q5].**

1. Doğrulayıcı paket baytlarını ve MMR kanıtını alır.
2. $H(\texttt{0x00}\|\text{baytlar})$ değerinden başlayarak kardeşlerle tepeye çıkar.
3. Tepeleri torbalayıp yayınlanmış kökle karşılaştırır.
4. İsterse paketi gömüp imzasını hesaplar ve paket özetindeki imzayla karşılaştırır.

[D] Gerçek paketlerde sonuçlar şöyle:

* 1 sentlik değişiklik 2. adımda reddedildi.
* Tick-geçerli +50/−50 USD sahte tepe/dip paketi, N=2 imzasıyla yapılan 4. adımı **geçti** (imza kesin
  aynı), ama 2. adımda reddedildi (D6-c1). N=3 imzası ise sahteyi yakaladı.
* Dolum bölme 4. adımı **her derecede** geçer (D6-b).

Bu yüzden 4. adım bir tutarlılık kontrolüdür, kanıt 2. adımdır.

---

## 5. Algoritmalar ve karmaşıklık

| İşlem | Zaman | Bellek | Not |
|---|---|---|---|
| Olay güncellemesi $S\leftarrow S\otimes\exp(\Delta)$ | $O(d^N)$ (Horner) | $\sum_{k\le N} d^k$ float | [D] Rust ölçümleri D8 |
| Eksen-hizalı parça güncellemesi | $\sum_{k}\sum_{m\le k} 2d^{k-m}$ | aynı | Olay gömmesinin bütün parçaları eksen-hizalı (yürütme: 2 eksen) |
| Paket imzası (vektörel) | $O(N\,m\,d^N)$ | $O(m\,d^N)$ | `sig_block` |
| Chen çarpımı | $\sum_k (k+1)d^k$ çarpma | 2 durum | |
| Aralık sorgusu (hizalı) | $O(\log J)$ Chen | $2J$ durum | |
| Kayan pencere (iki-yığın) | amortize $O(1)$ Chen | $W$ durum | |
| Hash zinciri | $O(1)$ SHA-256 / olay | 32 B | |
| MMR ekleme / kanıt | amortize $O(1)$ / $O(\log J)$ | $<2J$ hash | |
| log-imza | $O(N^2 d^N)$ | Witt boyutu | saklama için |

---

## 6. Sorgu planlayıcı: hangi soru hangi yapıdan **kesin** cevaplanır?

| Sorgu sınıfı | Kesin cevaplayan en ucuz yapı | İmza tek başına? |
|---|---|---|
| Net değişim, toplam hacim, CVD (hizalı aralık) | İmza seviye 1 (veya sayaçlar) | Evet |
| TWAP / VWAP / akış ağırlıklı fiyat (hizalı) | İmza seviye 2 (Önerme 2.1) | Evet |
| Hacim profili momentleri, zaman momentleri | İmza seviye ≥3 (Önerme 3.4) | Evet (sonlu moment kadar) |
| Akış-fiyat öncülüğü (lead-lag) | İmza Lévy alanı $A^{Fp}$ | Evet |
| Gerçekleşmiş varyans | Lead-lag gömmesi seviye 2 **veya** basit toplam sayacı | Yalnız lead-lag kanalıyla |
| Maks/min (hizalı) | OHLC monoidi + segment ağacı | **Hayır** |
| Maks/min (hizasız) | Ağaç + kenar paketlerin ham olayları | Hayır |
| Son K işlemin hacmi | Son$_k$ halka tamponu | Hayır (hizasız) |
| Fiyat seviyesindeki işlem sayısı | Fiyat→sayı haritası (kesin) / Count-Min (yaklaşık) | **Hayır** |
| Son 100 hareketin sırası | Hareket halka tamponu | **Hayır** (sırayı ayırt eder, geri vermez) |
| Tarihsel hareketin doğrulanması | MMR kanıtı + ham paket | **Hayır** (çarpışma üretilebilir) |

---

## 7. Doğruluk koşulları (değişmezler)

1. **Homomorfizma.** $\mathrm{özet}(A\,B) = \mathrm{özet}(A)\odot\mathrm{özet}(B)$; kesin kipte bit-bit, float
   kipte yuvarlama içinde [D: D1].
2. **Çapa.** Her özet $(t_0, P_0)$ çapasını taşır. İmza yalnız artış görür (öteleme değişmezliği).
3. **Sıra.** Segment ağacı ve iki-yığın, birleştirme sırasını korur. Değişmeli olmayan çarpımda sıra
   hatası sessiz yanlış sonuç üretir.
4. **Parametre bağlama.** $C_k$ içine {d, N, kanallar, birimler, gömme sırası, p} girer.
5. **Gömme determinizmi.** Aynı µs'deki işlemler kimlik sırasıyla işlenir. Sıfır artışlı parçalar atılır
   (imzayı değiştirmez: $\exp(0)=1$).
6. **Kesinlik sınırı.** Önek tersi yalnız kesin aritmetikte kullanılır.

---

## 8. Hata/saldırı modelleri

| Tehdit | Etki | Karşı önlem |
|---|---|---|
| Kaynak (borsa) yanlış veri yayınlar | Taahhüt yanlış veriyi bütünlükle taahhüt eder | Çoklu borsa çapraz kontrolü, borsa imzaları (kapsam dışı) |
| Arşivden paket silinir | Doğrulama imkânsız, ama eksiklik **tespit edilir** (MMR) | Çoklu arşiv düğümü |
| Sahte paket, imzası korunmuş | İmza kontrolü geçer | MMR/SHA-256 doğrulaması zorunlu |
| İşlem bölme/birleştirme | İmza değişmez | Sayım kanalı veya hash |
| Float farklılıkları (platform) | Farklı $S$ baytları | $T$ (mod p) taahhüdü |
| Geç gelen işlem | Önek imzaları geçersiz | Segment ağacında $O(\log J)$ güncelleme; zincirde yeni olay olarak kayıt |

---

## 9. Ölçeklenme ve dağıtım

* **Parçalama (sharding)** [B]. Monoid homomorfizması sayesinde gün N parçaya bölünüp paralel işlenebilir.
  Sonuç Chen ile birleştirilir. [D] 3.861 parçanın sıralı birleşimi ile tek geçiş arasındaki fark yuvarlama
  düzeyindedir (D1).
* **Çoklu borsa.** Her borsa kendi zincirini ve imzasını tutar. Birleşik "küresel yol" için olaylar zaman
  damgasıyla birleştirilmelidir. Bu, saat senkronizasyonu gerektirir ve imza cebirinin çözemeyeceği bir
  sıralama problemidir [A].
* **Hafif istemci.** Yalnız $C_k$ ve MMR tepelerini (birkaç yüz bayt) tutar. İstediği paketi kanıtıyla
  çeker.
