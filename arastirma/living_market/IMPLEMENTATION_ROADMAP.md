# IMPLEMENTATION ROADMAP — Aşamalı geliştirme planı

Etiketler: **[G]** bilinen gerçek · **[V]** varsayım/tasarım · **[H]** hipotez.
Her aşama **test edilebilir bir çıktı** ile biter. Bir sonraki aşamaya ancak **kabul ölçütü** sağlanınca
geçilir. Her aşamanın bir **durma ölçütü** vardır.

---

## 0. Başlangıç durumu (2026-12-01)

| Varlık | Yer | Durum |
|---|---|---|
| Event Algebra (askıda) | `arastirma/event_algebra/` (`DURUM_ASKIDA.md`) | Kod, testler, deney sonuçları korunuyor |
| Gerçek BTCUSDT spot işlemleri (1 gün, 3,86 M) | `veri/btc_trades/` (git dışı) | SHA-256 doğrulandı, hazır |
| LIE V4 L2 servisi (Binance USDⓈ-M + Hyperliquid adaptörleri, günlük, replay) | `arsiv/` (+ `Desktop\Trading\Followoney`) | Çalışır durumda; **canlı L2 günlüğü kaydedilmemiş** (`data/live` boş) |
| aggr şablonu (27 borsa akışı) | `aggr/` | Çalışıyor, dokunulmayacak |
| CESA Lab 0.1 | `Downloads/cesa_prototype.py`, `EXPERIMENT_REPORT.md` | Gözden geçirildi; ileri bakış hataları not edildi |
| DADAS v3 | `cellular-automata-trading-bot.zip` | Gözden geçirildi; yalnız Ising kontrolü olarak |
| "Karınca Kolonisi" MD | — | **Bulunamadı**; mekanikler briften alındı |

**Kural:** Çalışan veri akışı ve mevcut özellikler (aggr şablonu, LIE servisi, tarama/radar) yeniden
yazılmaz. Living Market bunları **okur**.

---

## Aşama 1 — Mimari ve aktör tanımı (BU TESLİM)

* **Çıktı:**
  [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md), [ACTOR_MODEL.md](ACTOR_MODEL.md),
  [CELL_LIFECYCLE.md](CELL_LIFECYCLE.md), [MATHEMATICAL_MODEL.md](MATHEMATICAL_MODEL.md),
  [TREND_DETECTION.md](TREND_DETECTION.md), bu belge.
* **Kabul:** Kullanıcı onayı. Açık soruların (her belgenin sonunda) cevaplanması ya da varsayılanların
  kabulü.
* **Kod:** yok.

## Aşama 2 — Matematiksel modelin doğrulanması (küçük sayısal çalışma, kod: yalnız analiz)

* **İşler**
  1. Ortalama-alan ODE'si (MATHEMATICAL_MODEL §5). Denge, kararlılık, gevşeme süresi $\tau_N$.
  2. Gerçek veriden **nedensel** arz dağılımının çıkarılması (elde olan 1 gün). Ardından
     $N^*\in[5N_\text{min},K_\text{max}/4]$ ve $\tau_N\in[5,60]$ s sağlayan **parametre bölgesi haritası**.
  3. 1-B kafeste feromon PDE'si: kararlılık ($D\Delta\le\frac12$) ve doyma.
  4. Hacim-doldurmalı kemotaksiste tek noktaya çöküş olmadığının sayısal gösterimi ($\kappa_c$ taraması).
  5. Enerji/kaynak defterinin tamsayı biçimde kapandığının küçük örneklerle kanıtı (I4, I5).
* **Çıktı:** `MATH_VALIDATION.md` + şekiller + seçilen başlangıç parametre dosyası (`params_v0.json`,
  SHA-256 ile).
* **Kabul:** Birlikte var olma bölgesi boş değil. Patlama/yok oluş analitik olarak dışlanmış. Seçilen
  parametreler eğitim verisinden geliyor.
* **Durma ölçütü:** Bütün makul arz aralığını kapsayan kararlı bir bölge bulunamıyorsa, model
  yeniden tasarlanır (ör. kaynak arzının logaritmik dönüşümü). Aşama 3'e geçilmez.

## Aşama 3 — Minimal çalışan prototip (sentetik veri)

**Modüller** (Python 3.11 + NumPy; dizin `arastirma/living_market/lm/`):

| Modül | İçerik |
|---|---|
| `events.py` | `CanonicalEvent` şeması, tekilleştirme, nedensellik damgası |
| `synth.py` | ZI limit emir defteri simülatörü + rejim takvimi. S0–S11 senaryoları (TREND_DETECTION §10) |
| `field.py` | Kafes, kanallar, EWMA, kaynak/hasar/iyileşme (TRADE_ONLY + L2) |
| `cells.py` | SoA durum, tik faz sırası F0–F13, doğum tamponu, tamsayı enerji defteri |
| `evolution.py` | Mutasyon, tohum bankası, Price denklemi |
| `stigmergy.py` | Feromon kafesleri |
| `graph.py` | kNN komşuluk, metrikler, 1-B kalıcılık |
| `immune.py` | Doğuştan dedektörler, prototip repertuvarı, CUSUM, iki-sinyal |
| `observe.py` | Gözlemler (TREND_DETECTION §3) |
| `replay.py` | Belirlenimci koşu, SHA-256 kontrol noktaları (Event Algebra `accumulator.py`'den) |
| `render_offline.py` | Gözlemevi v0 (statik PNG + HTML) |

**Testler:**

* I1–I13 değişmezleri, her tik (CELL_LIFECYCLE §6);
* belirlenimcilik (iki koşu → aynı hash);
* sızıntı ajanı testi (I8, I12);
* S8 (kesinti) altında nüfus kararlılığı;
* performans bütçesi (SYSTEM_ARCHITECTURE §7).

**Çıktı:** Sentetik senaryolarda koşu kayıtları, gözlemevi çizimleri, `PROTOTYPE_REPORT.md`.

**Kabul:**

1. Bütün değişmez testleri geçer.
2. S0'da alarm hızı hedefin 2 katının altındadır.
3. S1'de OFI'ye göre aşağılık yoktur.
4. S8'de patlama/çöküş olmaz.
5. Replay ≥ 10× gerçek zamandır.

**Durma ölçütü:** S1'de sistem OFI'den belirgin kötüyse (geri çağırma farkı GA'sı tamamen negatif) veya
değişmezler tasarım düzeyinde sağlanamıyorsa, Aşama 2'ye dönülür.

**Not [H].** S2/S3'te OFI'ye göre avantaj **beklenir ama şart değildir**. Sentetik avantaj, gerçek
piyasa iddiasına dönüştürülmez.

## Aşama 4 — Gerçek BTC verisi

* **4a TRADE_ONLY, elde olan veri.** 2026-11-29 spot günü ile duman testi. Ardından, kullanıcı
  onayıyla, Binance USDⓈ-M `aggTrades` ≥ 60 gün indirilir (`data.binance.vision`, ~24 MB/gün, ~1,4 GB
  toplam).
* **4b L2 kaydı.** Mevcut `arsiv/service/recorder.mjs` **değiştirilmeden** ≥ 14 gün çalıştırılır
  (~1,7 GB/gün gzip → ~24 GB). Disk alanı ve bilgisayarın açık kalması **kullanıcı kararıdır**.
  Kopmalar doğuştan bağışıklığın gerçek test verisidir.
* **4c Günlük okuyucu.** LIE günlüğünden (`{v,c,r,m}`) `CanonicalEvent` üretimi. Binance U/u/pu
  sürekliliği ve boşlukta yeniden anlık görüntü mantığı **mevcut** `BookState`/`BinanceDiffSync`'ten
  alınır (yeniden yazılmaz; gerekirse Node'da normalize edip dışa aktaran küçük bir köprü yazılır).
* **4d Klasik ölçümlerle karşılaştırma.**
  * Popülasyon gözlemleri ile OFI/CVD arasındaki korelasyon, farklı zaman ölçeklerinde (Sonuç 5.2'nin
    gerçek verideki sınaması);
  * OFI'ye koşullu kısmi korelasyon ve aktarım entropisi.
* **Çıktı:** `REAL_DATA_REPORT.md`, yaşam defterleri, gözlemevi çizimleri.
* **Kabul:** Gerçek veride 24+ saat kesintisiz koşu; değişmez ihlali yok; nüfus dengede; veri kesintileri
  karantinayla doğru işaretlenmiş.

## Aşama 5 — Trend değişimi deneyleri

1. **Keşif (yalnız eğitim günleri).** Olay-çalışması eğrileri, plaseboya karşı (TREND_DETECTION §4).
2. **Ön kayıt.** `ON_KAYIT_LIVING.md` (TREND_DETECTION §11). Depodaki mevcut "ön kayıt" pratiği izlenir.
3. **Walk-forward.** A1–A5 + kontroller, $R\ge10$ tohum.
4. **Dokunulmamış günlerin bir kez açılması.**
5. **Rapor.** `TREND_RESULTS.md`. Desteklenen ve desteklenmeyen hipotezler aynı ağırlıkla raporlanır.

* **Kabul:** Rapor, ön kayda uygun (sapmalar açıkça yazılmış).
* **Karar kapısı:**
  * **A5, A1'i birincil uç noktada geçerse:** Aşama 6'ya "öncülük bilgisi olan gözlemevi" olarak geçilir.
  * **Geçemezse:** öngörü iddiası **yoktur**. Proje ya "piyasa yapısı görselleştirme aracı" olarak (açık
    etiketle) sürer ya da durdurulur. Bu karar kullanıcınındır.

## Aşama 6 — (Koşullu) Canlı gözlemevi

* Çekirdeğin TypeScript (aggr/tarayıcı) veya Rust→WASM'a taşınması. Canlı L0 = LIE servisi veya aggr
  akışları.
* Yaşayan grafik görünümü (L10):
  * dikey eksen mutlak log-fiyat, yatay eksen zaman;
  * alıcı (mavi) ve satıcı (kırmızı) yoğunluk şeritleri;
  * cephe bandı, HOLD/BREAK izleri, anlık hücre bulutu ve kenarlar;
  * altta gözlem şeritleri ve bağışıklık alarmları;
  * mum grafiği yalnız "karşılaştırma" anahtarıyla.
* Her öngörü çıktısı yanında **belirsizlik** ve "hangi ablasyon basamağında doğrulandı" etiketi gösterilir.

---

## Riskler ve azaltma

| Risk | Olasılık | Etki | Azaltma |
|---|---|---|---|
| Yaşayan katman OFI'ye bilgi eklemez (Sonuç 5.2) | **Yüksek** (H1 için) | Ana hipotez çürür | Bu, kabul edilebilir bir bilimsel sonuçtur. Uzamsal/topolojik/evrimsel hipotezler (H2–H4) ayrıca sınanır. Görselleştirme değeri ayrı değerlendirilir |
| Çok parametre → aşırı uyum | Yüksek | Sahte başarı | Parametreler ortalama-alandan; ön kayıt; dokunulmamış günler; PBO |
| L2 verisi yetersiz | Orta | H2/H3 L2 kipinde test edilemez | TRADE_ONLY kipi önce; L2 kaydı erken başlatılır (Aşama 3 ile paralel) |
| Hesap bütçesi aşımı | Orta | Yavaş replay | SoA, $K_\text{max}$, metrik sıklığı; gerekirse Rust çekirdeği (Event Algebra'da Rust derleme zinciri hazır) |
| Stokastik varyans | Yüksek | Kararsız sonuçlar | Tohum topluluğu, belirsizlik raporu |
| Windows/NumPy int32 tuzağı | Bilinen | Sessiz yanlış sonuç | Her zaman ekseni `dtype=int64` [G: Event Algebra'da yaşandı] |
| Görselliğin matematiğin önüne geçmesi | Orta | Yanıltıcı ürün | Gözlemevi Aşama 6'ya kadar yalnız analiz aracı |

## Kullanıcıdan gereken kararlar

1. Bu altı belgenin onayı veya düzeltmeleri.
2. Aşama 4a: ≥ 60 günlük Binance `aggTrades` indirme onayı (~1,4 GB).
3. Aşama 4b: L2 kaydının ne zaman başlatılacağı, disk alanı (~24 GB / 14 gün) ve bilgisayarın açık kalması.
4. "Karınca Kolonisi" MD dosyası varsa paylaşılması (§0).
