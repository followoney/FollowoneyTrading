# Hücre koloni sistemi: ana plan

Sürüm: 2026-12-02, araştırma sonrası. Bu belge önceki v4 taslağının yerini alır.

**Amaç:** İşlem yaparken size ışık tutan bir yardımcı katman (ko-plot). Hücreler ham emir defterinden kendi yollarını bulur. Biz yalnız veriyi sağlarız; hazır yön göstergesi (CVD vb.) vermeyiz. Al-sat stratejisi değildir, emir yoktur.

## 1. Araştırmanın kararları (kaynaklı)

| Konu | Bulgu | Kararımız |
|---|---|---|
| Girdi | Kolm, Turiel, Westray (Math. Finance 2023): seviye seviye emir akışı (durağan) girdileri ham defter durumundan daha iyi tahmin eder. Sirignano ve Cont (QF 2019): defter dinamiği ile fiyat arasında evrensel, durağan bir mekanizma var. DeepLOB (Zhang, Zohren, Roberts 2019): kademe (uzamsal) ve zaman yapısı birlikte. | Hücreye yalnız **ham kademe akışı** gider: taraf × kademe × olay (ekleme, iptal, dolum, işlem). Hazır gösterge yok. |
| Hücrenin beyni | Hasani ve ark., sıvı zaman sabitli (LTC) ağlar: C. elegans'tan (302 nöron), Hodgkin–Huxley iletkenlik modeli, kararlı ve sınırlı dinamik. Rezervuar hesaplama (Jaeger ESN 2001, Maass LSM 2002): rastgele iç dinamik + yalnız okuma eğitilir; yankı durumu özelliği gerekir. | Her hücre küçük bir **LTC rezervuar devresidir** (nano anatomi). İç bağlantılar genomdan gelir, okuma öğrenilir. |
| Kurallar ve ekonomi | Holland öğrenen sınıflandırıcı sistemleri (1976): koşul→eylem kuralları, kova zinciri ekonomisi. Wilson XCS (1995): uygunluk ödülden değil **tahmin doğruluğundan**; niş genetik algoritma. | Zengin/fakir ekonominin kurucu modeli kova zinciri. Uygunluk doğruluk tabanlı; şanslı hücre böylece seçilmez. Üreme **niş içinde**: aynı durumu gören hücreler arasında, adil. |
| Aktörler | Holland Echo: etiketler, kaynak ticareti, görünen etiketlerle taklit ve tanıma. | Balina, piyasa yapıcı, akıllı para gibi aktörleri **biz tanımlamayız**; hücreler akıştaki imzaları etiket olarak kendileri öğrenir. |
| Koloni | Karınca kolonisi (Dorigo): feromon ve buharlaşma. Bonabeau eşik modeli: P = s²/(s²+θ²). | Feromon yalnız "nereye bak" bilgisidir. Katılım hücrenin **kendi kanıtıyla** olur; sürü yok. |
| Veri cebiri | Kanerva hiperboyutlu hesaplama (VSA): bağlama ⊗ (çarpma, tersinir) ve demetleme ⊕ (toplama, birleşmeli ve değişmeli = monoid). Anahtar-değer belleği tek vektörde. | Her olay bir hipervektör: taraf ⊗ kademe ⊗ olay. Çerçeve = ⊕ (monoid). Veri kendi özetini taşır; benzerlik "anı" demektir. `monoid.js` bunun temeli. |
| Gelecek | AlChemy (Fontana): kurallar birbirini üretir. Büyüyen sinirsel hücresel otomat (Mordvintsev 2020): kendini onaran yerel kurallar. | Sonraki aşama: kural kimyası ve kendini onaran iç ağ. |

## 2. Mimari ve dosyalar (tek dosya ilkesi: üzerine yazılır, kopya açılmaz)

| Katman | Dosya | İçerik |
|---|---|---|
| Veri | `aggr/defter/*` (değişmez) | Birleşik defter, çerçeve kaydı |
| Veri cebiri | `aggr/hucre/monoid.js` (genişler) | Monoid özet + hipervektör kodlaması (⊗, ⊕, benzerlik) |
| İlkeller | `aggr/hucre/ilkeller.js` (sadeleşir) | Yalnız kullanılanlar: Hawkes, kinetik düzeltme, HMM süzgeci, sağlık, LTC adımı |
| Hücre | `aggr/hucre/hucre.js` (**yeniden yazılır**) | LTC rezervuar devresi, Bayesçi okuma, Wald kararı, tekilleştirme |
| Koloni ve evrim | `aggr/hucre/evrim.js` (**yeniden yazılır**) | XCS niş seçilimi, kova zinciri ekonomisi, feromon, etiketler |
| Servis | `aggr/evrim/servis.mjs` | Canlı koloni + çerçeve kaydı |
| Ekran | `aggr/hucre/index.html` + `ekran.js` | Ko-plot: yön dağılımı, kanıt gücü, feromon haritası. Yeni sayfa açılmaz. |
| Testler | `testler/hucre.test.mjs`, `testler/evrim.test.mjs`, `testler/monoid.test.mjs` | Var olanların üzerine |

**Sökülecekler (onayınızla):**
- `aggr/hucre/duyular.js`: CVD tabanlı, yanlış yaklaşım.
- `aggr/hucre/hucre3.js`: v3, yeni hücreye birleşir.
- `testler/duyular.test.mjs`, `testler/hucre3.test.mjs`.
- `arastirma/hucre3/`.
- `arastirma/evrim/` içindeki geçici çıktılar.
- Reddedilmiş eski ekranlar `aggr/organizma/` ve `aggr/terminal/`, ayrıca `aggr/Organizma.json`.
- TimesFM köprüsü `aggr/tahmin/`: yeni tasarımda yeri yok.

## 3. Hücre (nano → karar), formüller

- **Girdi tensörü:** X_t ∈ ℝ^{2×40×4}. Taraf × kademe (0–39 bp) × olay (ekleme, iptal, dolum, işlem). Durağanlaştırma: x̃ = log(1 + x/s_k), s_k = kademenin üstel ortalama ölçeği.
- **Hipervektör kodu:** h_t = ⊕_{taraf,k,olay} x̃ · (T_taraf ⊗ K_k ⊗ O_olay), d = 1024 boyut.
- **LTC rezervuar (N = 32 nöron):** dvᵢ/dt = −[1/τᵢ + fᵢ(v, I)]·vᵢ + fᵢ(v, I)·Aᵢ, fᵢ = σ(Wᵢ·v + Uᵢ·h_t + bᵢ). Zaman sabiti girdiye bağlıdır (sıvı). W, U, b ve τ genomdan gelir; kararlılık için W'nin spektral yarıçapı < 1.
- **Okuma:** p_t = σ(w·v_t). w, genişletilmiş Kalman lojistik ile öğrenilir (öncel 0: hücre hiçbir yönü önceden bilmez).
- **Karar (Wald SPRT):** L ← L + logit(p_t) − logit(taban). L ≥ A ise YUKARI, L ≤ B ise AŞAĞI. A = ln((1−β)/α), B = ln(β/(1−α)).
- **Tekilleştirme:** Hedef başına tek karar; karar dokunuşa ya da süre dolumuna dek kilitli kalır.
- **Gürültü bağışıklığı:** Kinetik düzeltmeden geçmemiş likidite, hedef seçiminde yok sayılır. Girdide gürültü ayıklanmaz: hücre gürültüyü görür ve onu önemsememeyi kendisi öğrenir.

## 4. Koloni, ekonomi, yaşam döngüsü

- **Görev:** Fiyat önce üstteki mi alttaki gerçek likiditeye mi gidecek?
- **Ödül:** ±%0,001 × L$; bireysel.
- **XCS uygunluğu:** F = κ(ε) = (ε₀/ε)^ν (ε = kazanç tahmin hatası). Üreme olasılığı ∝ F, yalnız aynı niş içinde. Niş = aynı hipervektör kümesi; benzerlik > θ.
- **Kova zinciri:** Karar veren hücre servetinin bir payını "teklif" olarak yatırır; sonuç gelince öder ya da alır. Vergi pasif hücreleri sönümler.
- **Hücre döngüsü:** G1 (öğrenme) → kontrol noktası (doğruluk ve servet) → S (genom kopyası + onarım) → M (bölünme).
- **Feromon:** φ_b' = −ρφ_b + Σ kâşif bırakımı. Katılım P = s²/(s²+θ²); s = φ_b × kendi kanıtı. Ters kanıtta s = 0.

## 5. Doğrulama protokolü

- Çok günlük kayıt; bir günde öğren, başka günde sına.
- Takas şans kontrolü ile eşleşmiş karşılaştırma.
- Kalibrasyon (ECE).
- Taban oranı ve tek eğilim kontrolü: yön ödülü eğilimden arındırılarak ölçülür.

## 6. Uygulama sırası (her adım testli, mevcut dosyanın üzerine)

1. Klasör temizliği (onaylı liste).
2. Girdi tensörü ve hipervektör kodu (`monoid.js`).
3. LTC rezervuar hücresi (`hucre.js`).
4. XCS ekonomisi ve niş seçilimi (`evrim.js`).
5. Feromon ve etiketler.
6. Ko-plot ekranı.
7. Çok günlük doğrulama.

## Kaynaklar

- [Bull — LCS tarihi, CS-1'den XCS'ye](https://arxiv.org/pdf/1401.3607)
- [Wilson — accuracy-based fitness (XCS)](https://typeset.io/pdf/classifier-fitness-based-on-accuracy-2xkfr7ankf.pdf)
- [Holland Echo](https://www.cs.unm.edu/~forrest/publications/echo-97.pdf)
- [Kolm, Turiel, Westray — Deep OFI](https://ideas.repec.org/a/bla/mathfi/v33y2023i4p1044-1081.html)
- [Sirignano, Cont — universal features](https://arxiv.org/abs/1803.06917v1)
- [DeepLOB](https://arxiv.org/abs/1808.03668)
- [Liquid time-constant networks](https://arxiv.org/pdf/1811.00321)
- [Reservoir computing — Lukoševičius & Jaeger](https://www.ai.rug.nl/minds/uploads/2261_LukoseviciusJaeger09.pdf)
- [Growing NCA](https://distill.pub/2020/growing-ca)
- [Hyperdimensional computing survey](https://arxiv.org/pdf/2111.06077v1)
- [AlChemy yeniden](https://arxiv.org/abs/2408.12137v2)
