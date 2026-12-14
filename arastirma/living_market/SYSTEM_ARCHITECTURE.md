# SYSTEM ARCHITECTURE — Living Market (Yaşayan Piyasa Grafiği)

**Durum:** Aşama 1 tasarım belgesi. Kod yok. Tarih: 2026-12-01.
**Kardeş belgeler:**
- [ACTOR_MODEL.md](ACTOR_MODEL.md)
- [CELL_LIFECYCLE.md](CELL_LIFECYCLE.md)
- [MATHEMATICAL_MODEL.md](MATHEMATICAL_MODEL.md)
- [TREND_DETECTION.md](TREND_DETECTION.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)

## Etiketler

Bütün belgelerde her önemli karar üç türden biriyle etiketlenir:

| Etiket | Anlamı |
|---|---|
| **[G]** | Bilinen gerçek: literatürde kanıtlı veya bizim verimizde ölçülmüş; kaynak verilir. |
| **[V]** | Varsayım: tasarım kararı. Gerekçesi yazılır, ileride değişebilir. |
| **[H]** | Araştırma hipotezi: henüz doğrulanmadı. Nasıl yanlışlanacağı [TREND_DETECTION.md](TREND_DETECTION.md)'de yazılıdır. |

---

## 1. Sistem nedir, ne değildir?

**Nedir.** Gerçek piyasa olay akışından beslenen, sınırlı kaynaklı, evrimleşen iki rakip hücre popülasyonu
(Alıcı / Satıcı) ve bunları izleyen bir bağışıklık katmanıdır. Bunların kolektif durumundan bir **yaşayan
grafik** üretilir.

**Ne değildir.**

* Emir göndermez.
* Al/sat sinyali, strateji, PnL, arbitraj, hazine veya gas mekaniği yoktur.
* Mum grafiğinin yeniden çizimi değildir. Mum yalnız karşılaştırma ve doğrulama içindir.

**Temel tez — dürüst çerçeve.**

* **[G]** Hücreler yalnız akıştan beslenir. Veri işleme eşitsizliği gereği ($I(f(X);Y)\le I(X;Y)$),
  hücre sistemi geleceğe dair akışta bulunmayan bir bilgi **yaratamaz**.
* Yapabileceği üç şey vardır:
  1. Uyarlanabilir, çok ölçekli bir **süzgeç** olmak;
  2. Akıştaki yapıyı (yer, cephe, kopma, topluluk) **ayrıştırıp görünür** kılmak;
  3. Klasik özelliklerin kaçırdığı bir yapıyı **daha erken** yakalamak.
* **[H]** Üçüncüsü bu projenin ana hipotezidir. Başarı ölçütü "güzel görünmek" değil, klasik order-flow
  tabanına göre **örneklem dışı ek bilgi**dir (ablasyon merdiveni, TREND_DETECTION §6).

**Ortalama-alan (mean-field) uyarısı [G: MATHEMATICAL_MODEL §5].** Popülasyon *sayıları* tek başına,
emir-akışı dengesizliğinin doğrusal olmayan bir hareketli ortalamasıdır. Bu yüzden yenilik ancak
**uzamsal, topolojik ve evrimsel** gözlemlerden gelebilir. Mimari bu gözlemleri ayrı ayrı ölçülebilir ve
kapatılabilir kılar.

---

## 2. Önceki çalışmalardan ne devralınıyor?

| Kaynak | Ne gördük | Korunan / dönüştürülen | Atılan |
|---|---|---|---|
| **Karınca Kolonisi MD** | **Diskte bulunamadı.** Mekanikler bu brifte tanımlandığı biçimiyle alındı. Dosya bulunursa Aşama 1 revizyonu yapılır. | Kemotaksis, stigmerji, genom, metabolizma, üreme, mutasyon, seçilim, kolektif davranış, gözlemevi (yeniden yorumlandı, bkz. ACTOR_MODEL) | Blockchain, MEV, arbitraj, backrun, hazine, gas, işlem gönderme |
| **CESA / Market Cellular Lab 0.1** (`Downloads/cesa_prototype.py`, `EXPERIMENT_REPORT.md`) | Seyrek zaman×fiyat hücreleri (1 s × 32 bin); hücre başına kesin hacim muhasebesi + 3 kanallı 2. seviye imza; Chen birleştirme; fiyat-komşu grafiği λ₂; SHA-256 durum kökü; sentetik rejim kayması OFI ile 556 olayda yakalandı | Hacim korunumu değişmezi; fiyat-seviyesi etkinlik grafiği → **cansız komşuluk tabanı** (ablasyon A2); durum hash'i → belirlenimcilik testi; çözünürlük–bellek dürüstlüğü | **İleri bakış hataları:** fiyat bin kenarları tüm verinin min/max'ından (`pmin/pmax`), miktar ölçeği tüm verinin %95 kantilinden (`qscale`) hesaplanıyor. Yeni sistemde yasak (I8). |
| **DADAS v3** (`cellular-automata-trading-bot.zip`) | 8×8 sabit ızgara; hücre durumu −1…+1, enerji, kısa hafıza; kenar hücreler veri alır; Ising komşu etkileşimi + sıcaklık gürültüsü; PnL uygunluklu genetik algoritma; sentetik GBM piyasa | Komşu etkileşimi ve "mıknatıslanma" fikri → bir **taban gözlem** (ablasyonda kontrol) | Ticaret, Kelly, PnL uygunluğu; sabit ızgara; görsel amaçlı süs mekanikler (ör. döngüyle değişen "keşfedilmiş formül"). **Ders:** ölçülebilir karşılığı ve ablasyonu olmayan mekanik eklenmez. |
| **LIE V4 servisi** (`D:\Followoney\arsiv\`, `Desktop\Trading\Followoney\`) | Binance USDⓈ-M `aggTrade` + `depth@100ms` (U/u/pu sürekliliği, boşlukta yeniden anlık görüntü), Hyperliquid `trades` + `l2Book`; ekleme-yalnız günlük `{v,c,r,m}` (alınma zamanıyla); canlı = replay aynı kod; tamsayı tick `BookState`; `no_lookahead` testleri | **L0–L1'in temeli. Yeniden yazılmaz**, okuyucu/sarmalayıcı eklenir. | Bayes uzman karışımı, risk kapısı, kâğıt işlem (trading katmanı) |
| **aggr şablonu** (`D:\Followoney\aggr\engine\`) | 27 borsa işlem akışı (`borsa.js`), 11 ek defter kaynağı (`ekdefter.js`), bağlantı bekçisi (`veri.js`), 10 s mikro yapı kovaları (`mikro.js`) | Canlı gözlemevi aşamasında çok-borsa TRADE_ONLY kaynağı (Aşama 6) | — (dokunulmaz) |
| **Event Algebra** (askıda; `arastirma/event_algebra/DURUM_ASKIDA.md`) | 3,86 M gerçek spot işlem; olay gömmesi; imza/Chen; kayıpsız kodek; SHA-256/MMR | Gerçek veri (Aşama 4a); akış–fiyat ve popülasyon–fiyat Lévy alanı (öncülük ölçüsü); belirlenimci yeniden oynatma hash'i | — |

---

## 3. Katmanlar (L0–L11)

```
 borsalar ─► L0 Ingestion ─► L1 Normalization ─► L2 Feature Field ─────────────────────────────┐
             (LIE V4 adaptörleri,  (kanonik olay,     (log-fiyat kafesi × kanal × zaman ölçeği;     │
              günlük, arşivler)     tekilleştirme,     kaynak arzı s_B, s_S; çapraz hasar/iyileşme)  │
                                    nedensellik)                                                     ▼
                                                   ┌──────────── L3 Living Cell Runtime ──────────────┐
                     L8 Collective Memory ◄───────►│  L4 Buyer & Seller Populations (SoA durum)        │
                     (feromon kafesleri)            │  L7 Evolutionary Engine (üreme, mutasyon, tohum)  │
                                                   └──────────────┬────────────────────────────────────┘
                                                                  ▼
                     L5 Immune System ◄──── gözlemler ──── L6 Dynamic Neighborhood Graph
                     (doğuştan + adaptif)                 (kNN komşuluk, metrikler)
                                │                                 │
                                └───────────────┬─────────────────┘
                                                ▼
                                  L9 Trend & Regime Analysis (ortak dedektör, belirsizlik)
                                                ▼
                     L10 Living Graph Renderer           L11 Replay, Validation & Observatory
                     (canlı panel; mum yalnız kıyas)     (belirlenimci replay, walk-forward, ablasyon)
```

Her katman **kapatılabilir**. Bu, ablasyon merdiveninin (TREND_DETECTION §6) mimari önkoşuludur.

### Katman sözleşmeleri

| Katman | Sorumluluk | Giriş | Çıkış | Sınır (yapmaz) | Sıklık |
|---|---|---|---|---|---|
| **L0 Ingestion** | Ham mesajları **alındığı zamanla** kaydetmek; tarihsel arşivleri okumak | WebSocket / REST / `data.binance.vision` / LIE günlüğü `{v,c,r,m}` | Ham kayıt akışı | Ayrıştırma, birleştirme | olay başına |
| **L1 Normalization** | Kanonik olay; tekilleştirme; sıra ve boşluk denetimi; nedensellik damgası | ham kayıt | `CanonicalEvent` (§4.1), `GapEvent` | Özellik hesabı | olay başına |
| **L2 Feature Field** | Log-fiyat kafesinde kanal alanları; çok ölçekli EWMA; kaynak arzı ve çapraz etki | `CanonicalEvent` (tik içinde) | `FieldFrame` (§4.2) | Hücre kararı | tik başına (Δ=100 ms) |
| **L3 Cell Runtime** | Tik faz sırası (CELL_LIFECYCLE §2); SoA durum; doğum tamponu; değişmez denetimi | `FieldFrame`, `MarkField`, bağışıklık bayrakları | `CellState` (§4.3), yaşam defteri | Gözlem istatistiği | tik |
| **L4 Populations** | Soy-özgü kaynak eşlemesi (B: alış, S: satış); popülasyon istatistiği | `CellState` | `PopulationStats` | — | tik |
| **L5 Immune** | Veri bütünlüğü (doğuştan); yenilik + CUSUM + iki-sinyal kuralı (adaptif); karantina; hipermutasyon sinyali | `CanonicalEvent` bayrakları, `Observables` | `ImmuneState` (§4.5) | Hücre öldürme kararı vermez (yalnız provenans karantinası) | tik / 1 s |
| **L6 Graph** | Dinamik kNN komşuluk; kenar yaşları; metrikler | `CellState` | `GraphSnapshot` (§4.4) | — | 1 s (ağır metrikler 10 s) |
| **L7 Evolution** | Üreme, mutasyon (öz-uyarlamalı), tohum bankası, Price denklemi ölçümü | `CellState`, enerji | yeni genomlar, seçilim ölçüleri | Uygunluğu doğrudan optimize etmez | tik |
| **L8 Memory / Stigmerji** | Feromon kafesleri (tutma, kırılma, cephe); buharlaşma, difüzyon, doyma, geçersizleştirme | bırakma olayları | `MarkField` | — | tik |
| **L9 Trend & Regime** | Gözlemlerin standardizasyonu (nedensel); ortak dedektör; olasılık + belirsizlik | `Observables` | `RegimeOutput` (§4.6) | Al/sat önerisi yok | 1 s |
| **L10 Renderer** | Yaşayan grafik (yoğunluk şeritleri, cephe, izler, hücre bulutu, ölçüm şeritleri) | anlık görüntüler | çizim | Hesap yapmaz (salt okuyucu) | 2–10 Hz |
| **L11 Replay / Observatory** | Belirlenimci yeniden oynatma, durum hash'i, deney kaydı, walk-forward, ablasyon, soy ağacı | günlük + yapılandırma + tohum | koşu kaydı, metrikler, raporlar | — | çevrimdışı / canlı |

---

## 4. Veri şemaları (sürüm `lm/0`)

Bütün tamsayı birimler açıktır. Fiyat tick tamsayısıdır (`BookState` ile aynı), miktar baz birimin tamsayı
katıdır. Enerji **tamsayı kuantumdur**. Bu sayede enerji defteri bit-bit kapanır ve platformlar arası
belirlenimcilik sağlanır [G: Event Algebra'da float birikiminin %0,5 sapma yaptığı ölçüldü].

### 4.1 `CanonicalEvent`

| Alan | Tip | Açıklama |
|---|---|---|
| `venue` | str | `binance_usdm`, `binance_spot`, `hyperliquid`, … |
| `instrument` | str | `BTCUSDT` … |
| `kind` | enum | `TRADE`, `BOOK_SNAPSHOT`, `BOOK_DELTA`, `LIQUIDATION`, `GAP`, `RESYNC` |
| `ex_ts_us`, `rx_ts_us` | int64 | borsa zamanı / bu makinenin alma zamanı (tarihsel veride `rx = ex + gecikme_varsayımı`, manifestte) |
| `seq` | int64 | borsa sıra numarası (trade id, `u`, …) |
| `price_tick` | int64 | fiyat × 10^priceDecimals |
| `qty_base` | int64 | miktar, baz birim tamsayısı (BTC için 1e-8) |
| `side` | int8 | `TRADE`: saldırgan (+1 alış, −1 satış); `BOOK_*`: +1 bid, −1 ask |
| `provenance` | bitset | `AGGREGATED_FEED`, `RECONSTRUCTED`, `AFTER_RESYNC`, `CLOCK_SUSPECT`, `DUPLICATE_DROPPED`… |
| `quote_basis_bp` | int32 | USDT/USD/USDC farkı düzeltmesi (venue orta fiyatına göre) |

**Tekilleştirme [V].** Birincil anahtar `(venue, instrument, kind, seq)`'tir. Aynı venue'nun aynı akışı tek
kanaldan alınır. Toplanmış akışlar (ör. aggr'ın birleşik akışı) `AGGREGATED_FEED` ile işaretlenir ve ham
akışlarla **karıştırılmaz**. Farklı venue'lardaki işlemler ayrı ekonomik olaylardır. Birbirine bağlı
olabilirler (ör. arbitraj), ama silinmezler, etiketlenirler.

**Nedensellik [V].** Tik $k$ yalnız `rx_ts ≤ son(k)` olan olayları görür. Tik içi sıralama:
`ex_ts`, sonra `venue`, sonra `seq`.

### 4.2 `FieldFrame` (tik başına)

* Kafes: mutlak log-fiyat binleri, $x=\lfloor(\ln P-\ln P_\text{çapa})/b\rfloor$. Bin genişliği
  $b = 1$ bp [V]. $P_\text{çapa}$ oturumun **ilk** olayından sabitlenir. Etkin pencere orta fiyatın
  ±200 bini (±%2) kadardır; dışarısı dondurulur.
* Kanallar $\phi_c(x,k)$: MATHEMATICAL_MODEL §2.1 (TRADE_ONLY) ve §2.2 (FULL_L2).
* Çok ölçekli izler $\bar\phi_c^{(\tau)}$, $\tau\in\{1, 10, 60\}$ s.
* Kaynak arzı $\hat s_B(x,k), \hat s_S(x,k)$ (nedensel ölçekle boyutsuz); hasar ve iyileşme alanları.
* Ölçek $\hat S(k)$ yalnız $<k$ tiklerinden hesaplanır (kayan medyan) [V, I8].

### 4.3 `CellState` (SoA — dizi yapısı)

`id:int64 · lineage:{B,S} · alive:bool · x:float32 (bin) · E:int64 (kuantum) · age:int32 · born_tick:int64 ·
parent:int64 · genome:float32[G] · memory:float32[M] · stress:float32 · prov:bitset`

Genomun alanları ACTOR_MODEL §4'te tanımlıdır ($G\approx 12+C$). Ölü hücre slotları bir **havuzda** geri
kullanılır, ama `id` asla yeniden kullanılmaz.

### 4.4 `GraphSnapshot`

Kenar listesi `(i, j, type∈{AFFINITY, CONTACT}, w, age)` ve metrik vektörü (ACTOR_MODEL §6,
MATHEMATICAL_MODEL §6).

### 4.5 `ImmuneState`

Doğuştan bayraklar (venue başına `GAP`, `SEQ_BREAK`, `CLOCK_SKEW`, `DUP`, `CROSSED_BOOK`, `BURST`),
karantina aralıkları, prototip repertuvarı (≤ 64), CUSUM istatistikleri, alarm listesi
`{t, tür, yön, güven, kanıt_kanalları}`, hipermutasyon çarpanı.

### 4.6 `RegimeOutput`

$p_\uparrow(t), p_\downarrow(t)$ (rejim geçiş olasılıkları), tohum topluluğu üzerindeki belirsizlik
$U(t)$, gözlem vektörü (TREND_DETECTION §3) ve kullanılan model sürümü.

### 4.7 Yaşam defteri (ledger)

`{tick, id, event∈{BIRTH, IMMIGRATE, DEATH, QUARANTINE}, parent, lineage, cause, E_önce, E_sonra, genome_hash}`.
Ekleme-yalnızdır. Değişmez denetimleri bu defterden yapılır.

---

## 5. Zaman modeli ve belirlenimcilik

* **Tik** $\Delta = 100$ ms borsa zamanıdır [V]. Bütün hücre fazları tik başına bir kez çalışır.
* **Rastgelelik**: tek bir tohumlu sayaç tabanlı üreteç (ör. Philox/PCG). Her tik ve her faz için alt akış
  `(seed, tick, faz)` ile türetilir. Faz sırası sabittir. Sonuç, aynı günlük + aynı tohum + aynı
  parametreler ⇒ her kontrol noktasında **aynı durum hash'i**dir [V, I9]. Bu, Event Algebra'nın
  SHA-256 durum taahhüdünün yeniden kullanımıdır.
* **Topluluk (ensemble)**: belirsizlik ölçümü için aynı veri $R\ge 10$ farklı tohumla koşulur. **Tohum
  seçmek yasaktır** (sızıntı, TREND_DETECTION §8).

## 6. Kontrol parametreleri (başlangıç değerleri [V])

| Parametre | Simge | Başlangıç | Not |
|---|---|---|---|
| Tik süresi | $\Delta$ | 100 ms | |
| Bin genişliği / etkin pencere | $b$, $X$ | 1 bp / ±200 bin | |
| Toplam hücre üst sınırı | $K_\text{max}$ | 4.000 | Güvenlik sınırı. Normal denge $N^*\ll K_\text{max}$ olacak şekilde maliyetler seçilir (Aşama 2) |
| Popülasyon alt sınırı (tohum bankası) | $N_\text{min}$ | 50 / popülasyon | |
| Enerji üst sınırı, üreme eşiği | $E_\text{max}$, $\theta_b$ | genomda sınırlı | |
| Komşu üst sınırı | $k_\text{max}$ | 8 | |
| Grafik metrik sıklığı | | 1 s / 10 s (λ₂, topluluk) | |
| Feromon buharlaşma / difüzyon / doyma | $\lambda_m, D_m, M_\text{max}$ | tür başına | $D_m\Delta\le 1/2$ (kararlılık) |
| Mutasyon adımı | $\mu$ | öz-uyarlamalı (log-normal) | bağışıklık hipermutasyon çarpanı |
| Bağışıklık repertuvarı | $R_\text{max}$ | 64 prototip | |
| Yanlış alarm hedefi | ARL₀ | ≥ 6 saat (sıfır dönemlerde) | eğitim katlarında kalibre |

## 7. Performans bütçesi [V; Aşama 3'te ölçülecek]

| Kalem | Kaba hesap | Hedef |
|---|---|---|
| Algı + hareket | $N\cdot(2r+1)\cdot C$ ≈ 4.000 × 11 × 10 ≈ 4,4×10⁵ işlem/tik | ≤ 20 ms/tik (NumPy vektörel) |
| Grafik (kNN, uzamsal hash) | $N\cdot k_\text{max}$ ≈ 3,2×10⁴ kenar | ≤ 30 ms / 1 s |
| λ₂ (Lanczos, 50 iterasyon) | ≈ 50 × 6,4×10⁴ | ≤ 50 ms / 10 s |
| Bellek | SoA ≈ 4.000 × ~64 float ≈ 1 MB; alanlar 401 bin × ~30 kanal | < 50 MB |
| Replay hızı | TRADE_ONLY | ≥ 10× gerçek zaman (i5-5200U) |

Hücre patlaması, bellek büyümesi ve hesap patlaması üç sınırla önlenir: (i) maliyet/kaynak dengesinden
gelen analitik denge, (ii) $K_\text{max}$ sert sınırı, (iii) $k_\text{max}$ ve metrik sıklığı.

## 8. Çalışma ortamı kararı [V]

* **Araştırma çekirdeği (Aşama 2–5): Python 3.11 + NumPy**, SoA vektörel hesap. Gerekçeler:
  * bilimsel doğrulama canlı arayüzden **önce** gelir;
  * Event Algebra araçlarının yeniden kullanımı;
  * LIE günlüğü (`jsonl.gz`) doğrudan okunabilir.
* **L0 canlı kayıt: mevcut Node 22 servisi** (`arsiv/service/recorder.mjs`), dokunulmadan.
* **Canlı gözlemevi (Aşama 6, koşullu)**: çekirdeğin TypeScript ya da Rust→WASM'a taşınması. Ancak
  Aşama 5 sonuçları gerekçelendirirse yapılır.

## 9. Bu belgedeki açık sorular

1. Bin genişliği sabit 1 bp mi, oynaklığa göre uyarlanır mı? İlk sürümde sabit [V], Aşama 4'te
   duyarlılık analizi yapılır.
2. Çok-borsa birleşik kafes mi, venue başına ayrı kafes + birleşik gözlem mi? İlk sürümde tek venue
   (Binance USDⓈ-M). Çok-venue Aşama 4c'de.
3. "Karınca Kolonisi" belgesi bulunursa §2 tablosu güncellenir.
