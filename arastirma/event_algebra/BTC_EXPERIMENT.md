# BTC_EXPERIMENT — Gerçek BTCUSDT verisi üzerinde Event Algebra deneyleri

Bu belgedeki bütün sayılar `sonuclar/*.json` dosyalarından gelir ve [benchmark_results.csv](benchmark_results.csv)
ile aynıdır. Etiketler: **[D]** ölçüldü, **[K]** kesin (bit/rasyonel) doğrulama, **[T]** tahmin.
Teori: [EVENT_ALGEBRA_RESEARCH.md](EVENT_ALGEBRA_RESEARCH.md). Mimari:
[MATHEMATICAL_ARCHITECTURE.md](MATHEMATICAL_ARCHITECTURE.md).

---

## 0. Veri

| Özellik | Değer |
|---|---|
| Kaynak | Binance spot **BTCUSDT işlem (trades)** dökümü: `data.binance.vision/data/spot/daily/trades/BTCUSDT/BTCUSDT-trades-2026-11-29.zip` |
| Neden bu kaynak | Öncelik 1 (aggr.trade) canlı websocket toplayıcısıdır. Tarihsel işlem dökümü sunmaz, 1 M+ işlemi canlı toplamak saatler alırdı. Öncelik 2 (Binance) kullanıldı. **Canlı veri kullanılmadı.** |
| Tarih / kapsam | 2026-11-29 00:00:00.379 – 23:59:59.918 UTC (23,9999 saat) |
| İndirme ve bütünlük | 23.706.866 B ZIP; SHA-256 `5954a49a…985a`, Binance'in `.CHECKSUM` dosyasıyla **eşleşti** |
| İşlem sayısı | **3.860.454** (hedef ≥ 1 M) |
| Alanlar | trade id, fiyat, miktar, quoteQty (= işlem değeri), zaman (µs), isBuyerMaker (→ saldırgan taraf), isBestMatch |
| Kimlik sürekliliği | 6.925.256.959 → 6.929.117.412, **boşluk yok** |
| Zaman sırası | azalmayan; **3.463.320** ardışık çift **aynı µs**'de (%89,7: tek taker emri, çok maker dolumu) |
| Fiyat | açılış 59.373,34 · kapanış 60.013,02 · min 58.237,00 · maks 61.000,00 USD |
| Hacim | 18.292,16 BTC (alıcı saldırgan 9.180,48 · satıcı saldırgan 9.111,68) · 1,0876 milyar USD |
| Tutarlılık | maks \|fiyat×miktar − quoteQty\| = 1,2×10⁻¹⁰ USD; tüm miktarlar 1e-5 BTC lotunda |
| Fiyat değişim olayı | 638.745 (işlemlerin %16,5'i) · 173.985 farklı fiyat |
| Emir defteri | **Kullanılmadı.** Binance spot günlük dökümleri defter verisi içermez. Canlı defter toplanmadı. §9'a bakınız. |

**Olay gömmesi** (`ea/embed.py`): her işlem şu parçalara açılır: bekleme ($\Delta t\,e_t$) → fiyat
($\Delta p\,e_p$) → yürütme ($q\,e_V + s q\,e_F$). Sıfır parçalar atılır. Sonuç **4.896.332 parça**dır
(1,27 / işlem): 397.133 bekleme, 638.745 fiyat, 3.860.454 yürütme.

**Gömmenin finansal anlamı [K, D]** (ilk 100.000 işlem):

| Büyüklük | Doğrudan | İmzadan | \|fark\| |
|---|---|---|---|
| VWAP | 59.214,955549648 | $p_0 + S^{pV}/S^{V}$ = 59.214,955549648 | 7,3×10⁻¹² USD |
| TWAP | 59.229,150410993 | $p_0 + S^{pt}/S^{t}$ = 59.229,150410994 | 7,0×10⁻¹⁰ USD |
| Hacim | 281,74124 BTC | $S^{V}$ | 1,3×10⁻¹¹ |
| CVD | −36,29636 BTC | $S^{F}$ | ~10⁻¹³ |
| $\sum (p-p_0)\,s\,q$ | 5.295,66299 | $S^{pF}$ | 4×10⁻¹¹ |

**Donanım/yazılım.** Intel Core i5-5200U (2 çekirdek, 2,2 GHz, 2015 dizüstü), 16 GB RAM, Windows 10.
Python 3.11.8, NumPy 1.26.3, Rust 1.92 (`-O -C target-cpu=native`, yalnız std).

---

## 1. Üç temsil

| Model | Tanım | Kurulum | Boyut (gün) |
|---|---|---|---|
| **A — Mum** | OHLCV + alış hacmi + sayı; 1/5/15 dk | {{A_BUILD}} | 46.336 / 9.280 / 3.136 B |
| **B — Olay tabanlı** | Her işlem: zaman, fiyat, miktar, taraf (mum yok) | yok (ham) | 127,4 MB ikili; 3,10 MB kayıpsız sıkıştırılmış |
| **C — Event Algebra** | 4-B olay yolu $(t,p,V,F)$; kesilmiş imza N=1..4, paket (1000 işlem) ve gün düzeyinde; Chen ile birleştirme | Tablo 2.1 | Tablo 4.1 |

Görseller: [sekiller/model_A_B.png](sekiller/model_A_B.png) (A: 1/5/15 dk mum, B: tüm işlemler) ve
[EVENT_GRAPH.png](EVENT_GRAPH.png) (A ve C yan yana).

---

## 2. Deney 1 — Chen özdeşliği

### 2.1 Float64: bütün gün, tek geçiş vs iki yarı + Chen [D]

Tek geçiş Rust'ta sıralı Horner katlamasıyla yapıldı: $S\leftarrow S\otimes\exp(\Delta)$, 4.896.332 parça.
Gün, işlem 1.930.227'de ikiye bölündü.

| N | imza boyutu | Rust tek geçiş | ns/parça | Python blok-vektörel | Chen birleştirme | göreli hata Chen vs tek geçiş (seviye 1…N) | koordinat göreli hata medyan / maks |
|---|---|---|---|---|---|---|---|
| 1 | 4 | 0,41 s | 85 | 1,4 s | 0,19 ms | 2,9e-12 | 9,6e-13 / 1,4e-11 |
| 2 | 20 | 1,11 s | 227 | 6,4 s | 0,23 ms | 2,9e-12, 3,4e-12 | 8,7e-13 / 4,7e-11 |
| 3 | 84 | 3,33 s | 680 | 30,9 s | 0,29 ms | 2,9e-12, 3,4e-12, 3,2e-12 | 3,4e-12 / 1,1e-10 |
| 4 | 340 | 12,80 s | 2.615 | 212,2 s | 0,38 ms | 2,9e-12, 3,4e-12, 3,2e-12, 2,5e-12 | 4,2e-12 / 2,1e-10 |

Göreli hata = $\|S_{\text{Chen}}-S_{\text{tek}}\|_\infty / \|S_{\text{tek}}\|_\infty$ (seviye başına).

**Çok parçalı birleştirme (N=4)** [D]. Gün K eşit parçaya bölündü. Parçalar Python'da hesaplanıp sırayla
Chen ile birleştirildi:

| K | 2 | 8 | 64 | 512 | 3.861 |
|---|---|---|---|---|---|
| maks göreli hata (seviye 1..4) | 7,8e-12 | 7,8e-12 | 7,8e-12 | 7,8e-12 | 7,8e-12 |
| Chen çarpımı başına (Python) | 286 µs | 267 µs | 337 µs | 304 µs | 294 µs |

**Okuma.** Hata, birleştirme sayısından **bağımsızdır**. Fark, 4,9 milyon terimin iki uygulamada farklı
sırayla toplanmasından gelir (Rust sıralı, NumPy blok). Chen birleştirmesi ölçülebilir ek hata katmaz.
Grafik: [sekiller/chen_ve_pencere_hatasi.png](sekiller/chen_ve_pencere_hatasi.png).

**float32 (düşük donanım senaryosu)** [D]. Aynı tek geçiş f32 aritmetikle yapıldığında, f64'e göre seviye
başına göreli hata **3,5e-3 … 4,7e-3** çıktı (N=2,3,4). Bir günlük akış boyunca tek duyarlıklı birikim
**kabul edilemez** (%0,5). Düşük donanımda (a) f64 yazılım aritmetiği, (b) periyodik paket-sıfırlama + üst
düzeyde f64/kesin birleştirme ya da (c) tamsayı (Lemma 4.3) gerekir.

### 2.2 Kesin mod-p: iki bağımsız uygulama, iki dil, bit-bit [K]

$T_k = k!\,S_k \bmod p$, $p = 2^{31}-1$, tamsayı birimler (µs, sent, satoshi):

| N | Rust sıralı tek geçiş | Python blok-vektörel iki yarı + `chen_modp` | bit-bit eşit |
|---|---|---|---|
| 2 | 6,7 s | 23,7 s | **evet** (21/21 koordinat) |
| 3 | 28,0 s | 121,6 s | **evet** (85/85) |
| 4 | 146,1 s | 715,0 s | **evet** (341/341) |

Mod-p çekirdekleri, kalan (%) işlemleri yüzünden float'tan 10–20 kat yavaştır. Optimize edilmedi
(Barrett/Montgomery indirgemesi uygulanmadı).

### 2.3 Kesin rasyonel, tanımdan (Chen kullanmadan), gerçek işlemler [K]

İlk 1.500 gerçek işlem (1.906 parça) kullanıldı, d=4, N=4. Üç imza `sig_definition_exact` ile
hesaplandı: ilk yarı, ikinci yarı ve bütün. Bu fonksiyon yinelenmiş integrali tanımından, parça parça
polinom integrali olarak, **Chen'i hiç kullanmadan** hesaplar.

* $S(A)\otimes S(B) = S(A\cdot B)$: **kesin rasyonel eşitlik, 340/340 koordinat**.
* Float64 blok algoritmasının kesin değere göre seviye başına göreli hatası: 1,5e-15 / 8,5e-16 / 1,1e-15 /
  1,3e-15.
* Lemma 4.3 doğrulandı: $k!\,S_k$ tamsayıdır, en büyüğü **35 ondalık basamak**. Kesin tam değerli imza
  64-bit'e sığmaz; büyük tamsayı ya da mod-p gerekir.
* Süre: 126,7 s (Python `Fraction`).

---

{{D2}}

---

{{D3}}

---

## 5. Deney 4 — Bellek ve sıkıştırma (aynı gün, gerçek bayt)

### 5.1 Biçimler [D]

| Biçim | Bayt | CSV'ye göre | 33 B ikiliye göre | Kayıpsız? | Neyi korur / neyi kaybeder |
|---|---|---|---|---|---|
| Ham CSV (Binance) | 292.595.739 | 1× | 0,44× | ✅ | her şey |
| Ham CSV ZIP (dağıtım) | 23.706.866 | 12,3× | 5,4× | ✅ | her şey |
| Ham ikili 33 B/işlem | 127.394.982 | 2,3× | 1× | ✅ | her şey |
| OHLCV 1 dk (8×int64) | 46.336 | 6.315× | 2.749× | ❌ | pencere O/H/L/C/V; **sıra, yol, işlemler kaybolur** |
| OHLCV 5 dk | 9.280 | 31.530× | 13.728× | ❌ | aynı |
| OHLCV 15 dk | 3.136 | 93.302× | 40.623× | ❌ | aynı |
| Gorilla (makale kuralları, bit sayımı) | 17.115.144 | 17,1× | 7,4× | ✅ | her şey (bit akışı yazılmadı, boyut kurala göre sayıldı) |
| Delta+zigzag+varint (gerçek, gidiş-dönüş ✅) | 16.902.598 | 17,3× | 7,5× | ✅ | her şey |
| **Delta+varint + LZMA (sütun başına)** | **3.102.140** | **94,3×** | **41,1×** | ✅ | **her şey — 6,43 bit/işlem** |
| Delta+varint + zlib-9 | 3.488.637 | 83,9× | 36,5× | ✅ | her şey |
| Tek gün imzası N=1 / 2 / 3 / 4 | 32 / 160 / 672 / 2.720 | 9,1 M× … 108 bin× | | ❌ | yalnız küresel integraller (VWAP, TWAP, alanlar…) |
| Paket (1000 işlem) imzaları N=2 | 617.760 | 474× | 206× | ❌ | paket düzeyi integraller + hizalı aralıklar |
| Paket log-imzaları N=2 (Lyndon) | 308.880 | 947× | 412× | ❌ | aynı bilgi |
| Paket imzaları N=3 | 2.594.592 | 113× | 49× | ❌ | |
| Paket log-imzaları N=3 | 926.640 | 316× | 138× | ❌ | |
| Paket imzaları N=4 | **10.501.920** | 28× | 12× | ❌ | |
| Paket log-imzaları N=4 | 2.779.920 | 105× | 46× | ❌ | |
| İmza N=2 + olay kontrol noktaları | 741.344 | 395× | 172× | ❌ | + paket sınırlarında kesin durum |
| İmza N=2 + kontrol noktası + MMR/hash | 1.111.808 | 263× | 115× | ❌ | + bütünlük taahhüdü (ham veri ayrıca gerekir) |
| İmza N=3 + kontrol noktaları | 2.718.176 | 108× | 47× | ❌ | |
| İmza N=3 + kontrol noktası + MMR/hash | 3.088.640 | 95× | 41× | ❌ | |
| **Hibrit**: delta+LZMA ham + paket imzası N=3 + MMR | 5.943.868 | 49× | 21× | ✅ | her şey + O(log n) aralık sorgusu + doğrulama |

Grafik: [sekiller/depolama.png](sekiller/depolama.png).

### 5.2 En önemli bulgu [D]

**İnce taneli imza özetleri, kayıpsız sıkıştırılmış ham veriden daha pahalıdır.**

* 1000 işlemlik paketlerde N=3 imzaları (2,59 MB) **kayıplıdır** ve kayıpsız arşivin (3,10 MB) %84'ü kadar
  yer tutar.
* N=4 imzaları (10,5 MB) arşivin **3,4 katıdır**.
* Log-imza saklama boyutunu 2–3,8 kat düşürür ama tabloyu değiştirmez.

**Sonuç.** İmza bir **sıkıştırma yöntemi değildir**. Bir *sorgu/indeks hızlandırıcısıdır*. Asıl
"bellek" kazancı, iyi bir kayıpsız kodlamadan gelir: 6,43 bit/işlem. İmzayı yalnız kaba ölçeklerde (gün,
saat, dakika; N=2–3) ya da sorgulara gereken yerde tutmak mantıklıdır.

### 5.3 Entropi tahminleri [T: eklenti tahmini]

| Büyüklük | bit |
|---|---|
| $H_0(\Delta t)$ | 2,04 |
| $H_0(\Delta p)$ | 1,75 |
| $H_0(\text{miktar})$ | 2,65 |
| $H_0(\text{taraf})$ | 1,00 |
| $H(\text{taraf}_i\mid\text{taraf}_{i-1})$ | **0,137** (taker patlamaları: taraf çok kalıcı) |
| $H(\mathbb 1[\Delta t=0]\mid\text{önceki})$ | 0,386 |
| $H(\mathrm{sign}\,\Delta p\mid\text{önceki})$ | 0,667 |
| Sütun-bağımsız $\sum H_0$ | **7,43 bit/işlem** (≈3,59 MB) |
| Taraf koşullu toplam | 6,57 bit/işlem |
| Gerçek LZMA kodu | **6,43 bit/işlem** (3,10 MB) |

LZMA'nın basit sıfırıncı mertebe modelin altına inmesi, sütunlar arası ve zamansal bağımlılığın
kullanıldığını gösterir (taraf kalıcılığı, aynı µs patlamaları). Bu tahminler gerçek entropi oranı
için **kesin alt sınır değildir**. Daha iyi bir model (ör. bağlam karıştırma) muhtemelen 5 bit/işlemin
altına iner [T]. Ama Teorem 6.1'e göre keyfî tarihsel sorgu için gereken bilgi **bu düzeydedir**: günde
birkaç MB. Sabit boyutlu bir kökle yetinilemez.

---

{{D5}}

---

{{D6}}

---

{{D7D8}}

---

## 9. Emir defteri katmanı (yapılmadı — neden)

İstenen ikinci deney (bid/ask fiyat-miktar, defter dengesizliği) **çalıştırılmadı**.

* Binance spot günlük dökümleri yalnız işlem içerir.
* Canlı defter akışı toplamak bu oturumun kapsamını aştı.

Tasarım hazırdır. Defter olayları **hacimsiz fiyat hareketleri** (kotasyon olayları) olarak aynı gömmeye
girer. Ek kanallar şunlardır: $b$ (en iyi alış), $a$ (en iyi satış), $I=(Q_b-Q_a)/(Q_b+Q_a)$
(dengesizlik). Lévy alanı $A^{I p}$, "dengesizlik mi fiyattan önce" sorusunu ρ'ya benzer biçimde ölçer.
Önerme 3.9'un ağaç-indirgenmişlik argümanı bu durumda **bozulur**: art arda iki kotasyon parçası hacimsiz
olabilir ve iptal edilen kotasyonlar ağaç-benzeri sapma üretir. Tam imza bu durumda bile kotasyon
titreşimlerini göremez. Bu bir veri/doğrulama riskidir ve ayrıca sınanmalıdır [A].

---

## 10. Sınırlamalar ve geçerlilik tehditleri

1. **Tek gün, tek borsa, tek enstrüman.** Bütün sayısal bulgular 2026-11-29 Binance BTCUSDT spot gününe
   aittir. R², ρ dağılımı, sıkıştırma oranı gibi büyüklükler başka gün/borsa/enstrümanda farklı olabilir.
   Cebirsel sonuçlar (Chen, mod-p eşitliği, rasyonel eşitlik, lead-lag özdeşliği) ise veri bağımsızdır.
2. **Binance işlem akışına özgü yapı.** Ardışık çiftlerin %89,7'si aynı µs'dedir. "İşlem" burada tek bir
   maker–taker dolumudur. aggTrades veya başka borsalarda olay tanımı değişir.
3. **Zaman ölçümleri** 2015 model bir dizüstü bilgisayarda alındı. Python kodu okunabilirlik için yazıldı.
   Rust çekirdeği genel (yoğun) Horner'dır: SIMD, eksen-hizalı seyrek yol ve mod-p için Montgomery
   indirgemesi uygulanmadı. Mutlak süreler üst sınır niteliğindedir.
4. **Gorilla satırı** makale kurallarına göre **bit sayımıdır**. Gerçek bit akışı yazılıp çözülmedi. Delta
   kodeki ise gerçek ve gidiş-dönüş doğrulamalıdır.
5. **Bilgi ölçümü (D3-B)** doğrusal ridge + sabit bir doğrusal olmayan dönüşümle yapıldı. Daha güçlü
   (doğrusal olmayan) bir okuyucu hem imzadan hem OHLC'den daha fazla bilgi çıkarabilir. R² bir alt sınır
   göstergesidir.
6. **Sahtecilik deneyi (D6-c).** N≤2 sahteciliği kesin ve tick-geçerlidir, ama tek bir yapı
   (eşit miktarlı iki alıcı işlem) kullanır. N=3 için yalnız sayısal bir deneme yapıldı ve yakınsamadı.
   Daha güçlü bir arama (cebirsel, tamsayı programlama) denenmedi. "N=3 sahteciliği yoktur" **iddia
   edilmez**.
7. **Düşük donanım tahminleri (D8)** ölçüm değil, işlem sayısı × varsayılan çevrim maliyetidir.
8. **Emir defteri** katmanı uygulanmadı (§9).
9. **Yeni grafiğin trader'lar için faydası** kullanıcı çalışmasıyla sınanmadı. ρ göstergesinin
   **öngörü gücü test edilmedi**. Yalnız tanımı ve hesaplanabilirliği gösterildi.
10. **Olay gömmesinin sırası** (bekleme→fiyat→yürütme) bir modelleme seçimidir. Başka sıra, 2. seviye
    koordinatların finansal anlamını değiştirir (bkz. araştırma §2.1).

---

## 11. Yeniden üretim

[README.md](README.md)'deki komutlar. Deneyler deterministiktir. Rastgele tohumlar sabittir (CV katları,
Count-Min, permütasyonlar). Süreler bu dizüstü bilgisayara özgüdür.
