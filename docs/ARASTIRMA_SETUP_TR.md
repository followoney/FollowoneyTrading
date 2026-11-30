# Setup Araştırması — Market Maker Mantığı, Emir Defteri ve "Zehire Karşı Panzehir"

Tarih: 21.11.2026. Kapsam: arXiv ve hakemli yayınlar.

**Dürüstlük notu:** SMC/ICT terimlerini (order block, FVG, liquidity sweep) doğrudan sınayan hakemli ya da arXiv çalışması **bulunamadı**. Bu kavramlar akademide başka adlarla incelenmiştir:

- stop kümelenmesi
- emir akışı dengesizliği
- destek/direnç ile defter yığılması
- sahte emir (spoofing)
- likidasyon zinciri

Aşağıda her kavramın akademik karşılığı, matematiği ve bizim veride nasıl ölçüldüğü yer alıyor.

## 1. Market maker nasıl düşünür?

### 1.1 Avellaneda–Stoikov (2008): envanter riski
Market maker'ın "rezervasyon fiyatı" (kendine göre adil fiyat):

  r = s − q·γ·σ²·(T − t)

Toplam alış–satış aralığı:

  δᵃ + δᵇ = γ·σ²·(T − t) + (2/γ)·ln(1 + γ/k)

Semboller:

| Sembol | Anlamı |
|---|---|
| s | orta fiyat |
| q | envanter (+ uzun) |
| γ | risk iştahı |
| σ | oynaklık |
| k | emir gelme yoğunluğunun mesafeye duyarlılığı |

Anlamı: market maker uzun envanter biriktirdiyse (q > 0) fiyatlarını aşağı kaydırır, yani malı satmak için fiyatı aşağı iter. Tek yönlü agresif akıştan sonra fiyat bir süre o yöne kayar. Envanter boşaltıldığında geri döner.

Kaynaklar:
- [Avellaneda & Stoikov 2008](https://math.nyu.edu/%7Eavellane/HighFrequencyTrading.pdf)
- Devamları: [Guéant vd.](https://ar5iv.labs.arxiv.org/html/1106.5040), [arXiv 2101.03086](https://pdf.arxiv.org/pdf/2101.03086), [arXiv 2405.11444](https://arxiv.org/pdf/2405.11444)

### 1.2 Ters seçim (Glosten–Milgrom, Kyle)
Bilgili akış market maker'ı zarara sokar; market maker bu yüzden aralığı açar ve derinliği çeker.

Kyle modeli: Δp = λ·(net akış). λ defter derinliğiyle ters orantılıdır. İnce defterde aynı akış fiyatı daha çok iter; stop avlamak ince defterde ucuzdur.

### 1.3 Akış zehirliliği (VPIN — Easley, López de Prado, O'Hara)
Tek yönlü ve zehirli akışta market maker likiditeyi geri çeker ve ani çöküşler buradan doğar. Eleştiri: VPIN'in öngörü gücünün büyük kısmı işlem yoğunluğundan gelir (Andersen & Bondarenko 2014).

Kaynak: [SSRN 1695041](https://papers.ssrn.com/abstract=1695041)

## 2. Emir defteri fiyatı nasıl taşır?

| Bulgu | Denklem / içerik | Kaynak |
|---|---|---|
| Emir akışı dengesizliği (OFI) kısa vadede fiyatı açıklar | ΔP ≈ β·OFI, β ≈ c / derinlik | [Cont, Kukanov, Stoikov](https://ar5iv.labs.arxiv.org/html/1011.6402) |
| Derin seviyelerdeki akış da fiyatı etkiler (çok seviyeli OFI) | OFI vektörü, seviye seviye | [Xu, Gould, Howison 1907.06230](https://www.arxiv.org/pdf/1907.06230) |
| Seviyelerin birleşik OFI'si (PCA) en iyi açıklayıcı | "integrated OFI" | [Cont, Cucuringu, Zhang 2112.13213](https://arxiv.org/abs/2112.13213v2) |
| Kuyruk dengesizliği bir sonraki tik yönünü öngörür | I = (b − a)/(b + a), lojistik model | [Gould & Bonart 1512.03492](https://ar5iv.arxiv.org/html/1512.03492) |
| Mikro-fiyat: dengesizliğe göre düzeltilmiş adil fiyat | p_mikro = orta + g(I, aralık) | Stoikov 2018; [2507.09734](https://arxiv.org/html/2507.09734v1) |
| Etki karekök yasası; görünmeyen (gizli) likidite V şeklinde | ΔP ≈ Y·σ·√(Q/V) | [Tóth vd. 1105.1694](https://www.arxiv.org/pdf/1105.1694), [2311.18283](https://arxiv.org/pdf/2311.18283) |
| Bitcoin'de piyasalar arası öncü–izleyen ilişkisi; ücret yapısı kimin önde olduğunu belirler | 500 ms getirilerin %10–37'si açıklanır | [Albers vd. 2108.09750](https://arxiv.org/pdf/2108.09750) |
| Binance vadeli 1 sn verisinde mikroyapı özellikleri varlıklar arasında kararlı | OFI, aralık, ters seçim | [Bieganowski & Ślepaczuk 2602.00776](https://arxiv.org/abs/2602.00776) |

Sonuç: emir defteri **çok kısa vadede** (saniyeler–dakikalar) yön söyler. Saatler ölçeğinde tek başına zayıftır. Bu yüzden setupta defteri **yer seçimi ve teyit** için kullanırız, tek başına sinyal olarak değil.

## 3. Manipülasyon ve likidite avı

### 3.1 Stop kümelenmesi ve zincirleme (Osler)
- Stoplar yuvarlak sayıların **hemen ötesinde**, kâr al emirleri yuvarlak sayının **üstünde** kümelenir.
- Stoplar tetiklenince fiyat hızlanır ve yeni stopları tetikler (zincir).
- Kâr al kümeleri ise fiyatı döndürür.

Kaynak: [Osler, NY Fed SR125](https://www.newyorkfed.org/medialibrary/media/research/staff_reports/sr125.pdf), J. Finance 2003

### 3.2 Destek/direnç ile defter yığılması
- Seviyeler fiyatı istatistiksel olarak anlamlı oranda döndürür.
- Daha çok sekmiş seviye yine seker.
- Etki zamanla azalır.
- Seviyeler defterdeki derinlik tepeleriyle çakışır (Kavajecz & Odders-White 2004).

Kaynak: [Chung & Bellotti 2101.07410](https://arxiv.org/abs/2101.07410v1)

### 3.3 Sahte emir (spoofing)
Manipülatör, satmak istediği tarafın karşısına büyük **sahte** emir koyar ve dengesizliği bozar. Fiyat ona doğru gelince emri **iptal eder**. Yoğun dönemlerde daha sık görülür.

Kaynaklar:
- [Cartea, Jaimungal, Wang 2020](https://ora.ox.ac.uk/objects/uuid:d9c00831-6233-4f98-99dc-956c6a171282)
- [Fabre & Challet 2504.15908](https://arxiv.org/pdf/2504.15908)
- [2009.14818](https://arxiv.org/pdf/2009.14818)

### 3.4 Likidasyon zincirleri (kripto vadeli)
- Kaldıraç (açık pozisyon, OI) "yakıt", emir defteri "tetik"tir.
- Zincirin habercisi fiyatta değil defterin likiditesindedir.
- Fonlama oranı gün içi uyarı için çok kaba kalır.

Kaynaklar: [2607.27070](https://arxiv.org/pdf/2607.27070), [2608.03616](https://arxiv.org/pdf/2608.03616), [2102.04591](https://arxiv.org/pdf/2102.04591)

### 3.5 Sahte hacim (wash trading)
Düzenlenmemiş borsalarda ve küçük tokenlarda yaygındır, büyük varlıklarda büyük ölçüde yoktur. Bu yüzden BTC'de büyük borsaların akışı daha güvenilirdir.

Kaynaklar: [2411.05803](https://arxiv.org/pdf/2411.05803v1), [2411.08720](https://arxiv.org/pdf/2411.08720)

## 4. ZEHİR → PANZEHİR tablosu

Ölçüm sütunu, bu taktiği bizim verimizde gördüğümüz yerdir.

| Zehir (market maker / manipülasyon taktiği) | Verideki izi (ölçüm) | Panzehir (setup kuralı) |
|---|---|---|
| **Stop avı**: fiyat belirgin bir dibin/tepenin hemen ötesine itilir, stoplar tetiklenir | LIE Yapı "SSL/BSL alındı" olayı; süpürme mumunda agresif hacim | Süpürülen seviyenin **gerisinde kapanış** = av bitti → ters yönde giriş (**SR**). Süpürmeden sonra yapı da dönerse daha güçlü teyit (**SC**) |
| **Tuzak akış**: süpürmede geç kalan agresif satıcılar dibe satar | Tetik mumunda delta < 0 (LONG için) | **dlt** filtresi: tuzağa düşen taraf sonra kapatmak zorunda (yakıt) |
| **Likidasyon/stop zinciri** ile pozisyon temizliği | Süpürme sırasında OI düşer | **oi** filtresi: OI düştüyse kaldıraç boşaldı, dönüş daha güvenli. OI artarak kırılıyorsa dönüş ARANMAZ (zincir sürebilir) |
| **Sahte duvar (spoofing)**: büyük emir görünür, fiyat gelince çekilir | Panelde "✕ çekilen duvar": fiyat gelmeden ≥3M$ kayboldu | Çekilen duvarın **yönüne güvenme**. Çekilen alış duvarı = sahte destek. Duvar gerçekse fiyat değince **emilir** ve durur |
| **Emilim (absorption)**: büyük pasif alıcı agresif satışı yutar | Çok güçlü negatif delta (z < −2) ama mum yukarı/yatay kapanır, likidite yakınında | **AB** tetiği: pasif büyük taraf yanında işleme gir |
| **Envanter boşaltma** (Avellaneda–Stoikov): tek yönlü akıştan sonra market maker ters yönde fiyatlar | Uzun süre tek yönlü delta + derinliğin karşı tarafta incelmesi | Uzamış hareketin sonunda kovalama yok. Geri çekilmede (OTE / yeniden test) giriş (**RT**) |
| **Zehirli akış** (VPIN): market maker defteri çeker, fiyat boşluğa düşer | ±%1 derinlik (dep1) ani düşer, tek yönlü akış yüksek | Limit emirle bıçak tutma yok. Derinlik geri dolunca gir |
| **Yuvarlak sayı / eşit tepe-dip** stop kümeleri (Osler) | EQH/EQL, yuvarlak 1.000$ seviyeleri | Hedef = karşı taraftaki süpürülmemiş likidite (**lik** hedefi). Stop asla eşit dip/tepenin hemen ötesine konmaz (ATR payı) |
| **Yanlış kırılım** (fake breakout) | Kapanış seviyenin gerisine döner | Kırılım fitille değil **kapanışla** sayılır. Yeniden test kapanışla tutarsa giriş (**RT**) |
| **Defterdeki dengesizlikle yönlendirme** | ±%2 derinlik dengesi (imb) | **imb** filtresi göreli kullanılır: dengesizliği son 500 mumun ortancasıyla karşılaştır |

## 5. Setup fabrikası — nasıl çalışıyor?

Kod: `replay/setup_fabrikasi.mjs`

1. **Üretim:** 3 zaman dilimi × 4 tetik × 10 filtre birleşimi × 2 hedef = 240 varyant. Hepsi kapanmış mumda hesaplanır, geleceğe bakmaz.
2. **Eğitim (ilk 8 ay):** en az 30 işlemli ve pozitif varyantlar t-istatistiğine göre sıralanır, ilk 10 seçilir.
3. **Sınama (son 4 ay, hiç görülmemiş):** seçilen 10 varyant yalnız burada ölçülür. Geçme şartı: ortalama R > 0 ve t > 2,6 (10 aday için Bonferroni).
4. **PBO** (aşırı uyum olasılığı, CSCV yöntemi): 12 ay 8 bloğa bölünür; 70 eğitim/sınama birleşiminde "en iyi" varyantın sınamada ortancanın altında kalma oranı ölçülür.
   - Kaynak: [Bailey vd., Probability of Backtest Overfitting](https://papers.ssrn.com/abstract=2326253)
   - Seçim yanlılığı düzeltmesi için: [Deflated Sharpe](https://papers.ssrn.com/abstract=2460551)
5. **Filtre katkısı:** her veri filtresinin (htf, imb, dlt, oi) aynı tetikte ortalama R'yi ne kadar değiştirdiği raporlanır. Bu, "verinin işe yarayıp yaramadığı" sorusunun doğrudan cevabıdır.

Kural: **yalnız sınamayı geçen setup grafikte LONG/SHORT olarak gösterilir.** Geçmeyen setup "izleme" bile olsa sinyal gibi çizilmez.

## 6. SONUÇLAR (12 ay gerçek veri: 2025-11-01 .. 2026-11-01, derinlik kapsamı %92)

### 6.1 Fabrika, 1. koşu: 240 varyant, piyasa girişi
- Eğitimde pozitif olan: 6 varyant.
- Görülmemiş sınamayı geçen (t > 2,6): **yok**.
- PBO %20.

### 6.2 Fabrika, 2. koşu: 720 varyant
Eklenenler: limit giriş, seans filtresi, ucuz/pahalı bölge. Not: bu ikinci bakıştır.
- Eğitimde pozitif olan: 33 varyant.
- Görülmemiş sınamayı geçen: **yok**.
- PBO %17.
- Sınamada en iyi: "60m SR htf+ind limit → lik", +0,44R, n = 20, t = 0,66. Anlamlı değil.

Filtre katkısı (aynı tetikte, filtresize göre ortalama fark):

| Filtre | Ortalama fark | İyileştirdiği varyant |
|---|---|---|
| oi (süpürmede açık pozisyon düşüşü) | **+0,094 R** | 11/14 |
| ind (ucuz/pahalı bölge) | **+0,084 R** | 13/15 |
| limit giriş (piyasa yerine) | +0,059 R | 56/93 |
| imb (defter dengesi) | +0,023 R | 8/14 |
| htf | +0,012 R | 7/13 |
| seans | +0,005 R | 7/13 |
| dlt | +0,007 R | 5/15 |

### 6.3 Kalite skoru
Kod: `replay/setup_skoru.mjs`. Ridge regresyon; ilk 8 ayda kuruldu, son 4 ayda sınandı.

Ağırlıklar (R birimi):

| Özellik | Ağırlık |
|---|---|
| oi | +0,29 |
| SC tetiği (süpürme + CHoCH) | +0,26 |
| AB tetiği (emilim) | +0,14 |
| ind | +0,11 |
| htf | +0,07 |
| imb | −0,08 |

Görülmemiş dönemde skor sıralaması **doğru çıktı**:

| Skor grubu | Ortalama R |
|---|---|
| üst üçte bir | −0,05 |
| orta üçte bir | −0,08 |
| alt üçte bir | −0,24 |

En iyi grup bile maliyet sonrası başa baş kaldı.

### 6.4 Yorum
- Veri (OI, defter, bölge) setupları **doğru sıralıyor**. Bu, teoriyle uyumlu: kaldıraç temizlenince dönüş daha sağlıklı (Bölüm 3.4).
- Ama 5m–1H süpürme/dönüş setupları maliyet sonrası para kazandırmıyor.
- **Grafikte yalnız sınanmış olan gösterilir:** LONG/SHORT = 4H OTE (zayıf ama olumlu). Kanıtlı bağlam bilgileri araç çubuğunda.
- Sonraki adım:
  - daha yüksek zaman dilimi (4H) süpürme setupları;
  - çok seviyeli OFI ile saniye ölçeğinde giriş zamanlaması. Bunun için kaydedici verisinin birikmesi gerekir.

## 7. Kullanıcının MTF scalp stratejisi ve Wyckoff

Kod: `replay/mtf_strateji.mjs`; grafikte aynı kod `aggr-native/engine/mtf-cekirdek.js`.

### 7.1 Kural (kullanıcının tarifi)
1. 1H/4H trend yönündeki delinmemiş OB'ye geri çekilme.
2. 3 saat içinde 5m CHoCH.
3. CHoCH bacağının %61,8'ine limit giriş.
4. Stop: 5m dibin 0,1 ATR altı.
5. Hedef: 2R. Trendin tersine işlem yok.

### 7.2 Sonuçlar (12 ay, maliyet sonrası)

| Varyant | İşlem/yıl | Ortalama R | t | İlk 8 ay | Son 4 ay |
|---|---|---|---|---|---|
| 1H OB · CHoCH "son" · %61,8 · 2R | 48 | +0,30 | 1,32 | +0,35 | +0,15 |
| 4H OB · CHoCH "son" · 5m OB giriş · 2R | 50 | +0,35 | 1,64 | +0,20 | +0,94 |
| **1H+4H OB · CHoCH "son" · %61,8 · 2R (grafikte bu)** | **80** | **+0,25** | **1,49** | **+0,27** | **+0,19** |
| 1H+4H OB · CHoCH "son" · 5m OB giriş · 2R | 84 | +0,24 | 1,50 | +0,10 | +0,68 |

Ayrıntılar:
- **CHoCH tanımı:** 5m'de LIE Yapı'nın "güçlü tepe" CHoCH'u çok seyrek kaldı; kurulum yılda 2–25'e düştü. Kullanıcının/ICT'nin "son alçalan tepe kırılımı" tanımı doğru tetik çıktı.
- **Hedef:** 15m/30m'deki ilk engelde (FVG / OB / BSL) çıkmak çoğu varyantta zarar etti; 2R daha iyi.
- **POI türü:** FVG'yi POI olarak eklemek sonucu bozdu; yalnız OB daha iyi.
- **Kanıt durumu:** 56 varyant denendi. Tek varyant için t ≈ 1,5 kanıt sayılmaz (eşik ≈ 3).

### 7.3 Wyckoff spring / upthrust
Kural: 1H aralık dibinin/tepesinin 5m'de süpürülüp geri alınması. 8 varyantın **hepsi zarar etti**. Limit girişte isabet %0 çıktı: fiyat %50'ye döndüğünde spring çoğu zaman başarısız oluyor.

Bu yüzden şablona eklenmedi.

## 8. Strateji 2.0 — 3 yıl BTC + bağımsız ETH/SOL sınaması (2026-11-22)

Kod: `replay/strateji2.mjs` (84 varyant), `replay/gelistirme_btc.mjs` (24 varyant), `replay/sinama_eth_sol.mjs` (4 hipotez), `replay/maliyet_analizi.mjs`.
Veri: Binance vadeli 1m resmî arşiv, 2023-11-01 .. 2026-10-31 (BTC, ETH, SOL; 3'er yıl). Maliyet: OKX VIP0 (limit 2 bp, hedef 2 bp, stop 5 + 1 bp).
Tüm varyantlar ve seçim kuralları sonuçlara bakılmadan dosyaların başına yazıldı.

### 8.1 Asıl strateji 3 yılda
| Dönem | İşlem | Ortalama R |
|---|---|---|
| Y1 2023-11..2024-10 (hiç bakılmamıştı) | 92 | −0,44 |
| Y2 2024-11..2025-10 (hiç bakılmamıştı) | 100 | −0,03 |
| Y3 2025-11..2026-10 (stratejinin geliştirildiği yıl) | 86 | +0,18 |
| **3 yıl** | **278** | **−0,10 (t −1,08)** |

Son 12 aydaki +0,25R o döneme özgü çıktı.

### 8.2 72 varyant (giriş × yönetim × filtre)
- Giriş: %50 / %61,8 / %70,5. Yönetim: 2R / 3R / kısmi kâr (1R'de yarı, kalan 2,5R, stop başa-baş) / izleyen stop (+nR → stop +(n−1)R, hedef 3R). Filtre: yok / açık pozisyon düşüşü / ucuz-pahalı bölge / seans 07–17 UTC / taze OB / 1H+4H uyumu.
- **Üç yılın her birinde artı olan varyant: 0 / 72.**
- Önceden kayıtlı seçim (Y1+Y2'de en iyi t): %70,5 · kısmi · OI → Y1+Y2 +0,02R (t 0,10), Y3 +0,20R (n 26, t 0,87). Kanıt değil.
- **PBO %53**: "eğitimde en iyi" seçmek yazı-tura kadar işe yarıyor.
- %70,5 giriş + 2R bozuk bir birleşim: 2R hedef CHoCH bacağının tepesinin altında kalıyor, emir hemen "kaçtı" sayılıyor (yalnız 34 işlem).
- "1H ve 4H ikisi aynı yönde" filtresi 12 kombinasyonun 12'sinde en kötüsü oldu (t −1,7 … −3,8). Ancak bunun tersi ETH/SOL'da tutmadı (8.4).

### 8.3 Araştırma aileleri (BTC 3 yıl)
| Aile | Sonuç |
|---|---|
| New York açılış aralığı kırılımı (4 varyant) | −0,04 … −0,08R, kâr yok |
| Gün içi momentum, son yarım saat (Shen–Urquhart–Wang uyarlaması) | brüt −0,3 … +1,7 bp, maliyet 12 bp → net −10 … −13 bp |
| Açık pozisyon boşalması → tersine dönüş (4 varyant) | −0,20 … −0,36R |

### 8.4 Maliyet duvarı ve bağımsız sınama
- Asıl strateji **maliyetsiz** +0,11R kazanıyor (BTC). Ama ortalama stop 37 bp, maliyet ≈ 8 bp → her işlemde ≈ 0,20R masraf. Sonuç eksi.
- BTC'de bulunan en iyi düzeltmeler (geniş stop ≥ 40 bp, "4H trendde / 1H düzeltmede", "1H+4H ikisi birden değil") önceden kayıt edilip **hiç bakılmamış ETH ve SOL'da** sınandı:

| Hipotez | ETH ortR (n) | SOL ortR (n) | Birleşik t | Karar |
|---|---|---|---|---|
| H0 asıl strateji (%61,8 · 2R) | −0,08 (374) | −0,07 (371) | −1,32 | tutmadı |
| H1 %50 · kısmi · stop ≥ 40 bp · düzeltme | −0,09 (120) | −0,10 (174) | −1,52 | tutmadı |
| H2 %61,8 · 2R · uyumsuz | −0,21 (170) | +0,01 (208) | −1,12 | tutmadı |
| H3 %50 · kısmi · uyumsuz | −0,14 (315) | −0,11 (343) | −2,86 | tutmadı |

### 8.5 Sonuç (dürüst)
- Bu kurulum (üst TF OB → 5m CHoCH → Fibonacci geri çekilme), kurallı ve otomatik hâliyle BTC, ETH ve SOL'da 3 yılda **maliyet sonrası para kazandırmıyor**. Toplam ≈ 1.000 işlemde ortalama −0,07 … −0,10R.
- Maliyetsiz küçük bir avantaj var gibi (+0,05 … +0,11R), ama işlem ücretinden küçük ve istatistik olarak kesin değil.
- Grafikteki kurulum işaretleri bu yüzden **"kanıt yok"** etiketiyle gösterilir. Gerçek parayla otomatik olarak uygulanması önerilmez.

### 8.6 Grafikteki 4H OTE (mor) — kural değiştirilmeden 3 yıl, 3 sembol
Kod: `replay/ote3.mjs`. Kural 12 ay BTC'de seçilmişti; BTC Y1, Y2 ve ETH / SOL hiç bakılmamış veri.

| Sembol | Zaman dilimi | İşlem | Ortalama R | Y1 | Y2 | Y3 |
|---|---|---|---|---|---|---|
| BTC | 4H | 126 | **+0,28** (t 2,08) | +0,28 | +0,21 | +0,35 |
| ETH | 4H | 112 | +0,06 | +0,04 | +0,29 | −0,14 |
| SOL | 4H | 115 | +0,13 | −0,23 | +0,14 | +0,37 |

Komşu zaman dilimleri (aynı kural, hedef = bacak tepesi), ortalama R:

| | 2H | 3H | 4H | 6H | 12H | 1D |
|---|---|---|---|---|---|---|
| BTC | −0,08 | +0,09 | +0,28 | −0,04 | −0,08 | −0,33 (22) |
| ETH | −0,06 | +0,06 | +0,06 | +0,11 | −0,50 (35) | +0,95 (14) |
| SOL | −0,11 | +0,03 | +0,13 | +0,24 | +0,29 (35) | −0,78 (13) |

- 1H ve 2H üç sembolde de eksi. 3H–6H üç sembolde çoğunlukla artı (≈ +0,1R / işlem). 12H ve 1D'de işlem sayısı çok az, sonuç gürültü.
- Yalnız hiç bakılmamış veri (BTC Y1+Y2, ETH, SOL; 305 işlem): ≈ +0,13R, t ≈ 1,5. **Zayıf kanıt**: işaret tutarlı ama istatistik eşiği geçmiyor.
- Yorum: aynı "yapı kırılımı → %62–79 geri çekilme" fikri dar stoplu 5m'de maliyete yeniliyor, geniş stoplu 3H–6H'de küçük bir avantaj bırakıyor. En umut veren yön bu, ama garanti değil.

## 9. Düzeltilmiş kural, Bayes süzgeci ve öğrenen ajan (2026-11-22)

Ön kayıt: `docs/ON_KAYIT_OGRENME.md` (sonuçlardan önce yazıldı). Veri 9 sembol × 3 yıl: geliştirme BTC, ETH, SOL;
**kilitli** (indirilmeden önce seçildi, hiçbir ayarda kullanılmadı) XRP, DOGE, BNB, ADA, LINK, AVAX.

### 9.1 Kullanıcının düzeltilmiş kuralı (`replay/kural_tp12.mjs`)
1H/4H trend yönündeki OB ya da FVG → 5m CHoCH **ya da BOS** → bacak fibosu (dipten tepeye) %61,8 / %70,5 limit →
TP1 ilk 5m likidite (≥ 1R, yarısı kapanır, stop başa-baş) → TP2 ilk 15m / 1H arz-talep bölgesi (≥ 2R). En fazla 1 gün.

| Varyant | Geliştirme (3 sembol) | Kilitli 6 sembol | Artı kilitli sembol |
|---|---|---|---|
| %61,8 · TP2 15m | −0,18R (n 902, t −3,8) | −0,24R (n 1.807, t −7,4) | 0/6 |
| %61,8 · TP2 1H | −0,16R (n 835) | −0,23R (n 1.765) | 0/6 |
| %70,5 · TP2 15m | −0,19R (n 665) | −0,27R (n 1.493) | 0/6 |
| %70,5 · TP2 1H | −0,22R (n 615) | −0,29R (n 1.448) | 0/6 |

Ortalama ödül/risk 4–9 olmasına rağmen isabet %26–43 ve kayıp kesin (t −6 … −7). Yorum: kırılım sonrası geri çekilmeye
bırakılan limit emir, en çok hareket BAŞARISIZ olurken doluyor (ters seçim — Glosten–Milgrom; bkz. §1.2). Fiyat girişe
dönüp emri doldurduğunda dönüş çoğu zaman devam ediyor.

### 9.2 Bayes olasılık süzgeci (`replay/meta_bayes.py`)
Lojistik model (log-olasılık oranlarının toplanması = Bayes güncellemesinin doğrusal hâli), 36 özellik + stop genişliği + RR.
Kelly kesri > 0 ise işlem.

| | Eğitim (Y1+Y2) | Sınama Y3 | Kilitli 6 sembol |
|---|---|---|---|
| AUC (0,5 = yazı-tura) | 0,65–0,67 | 0,50–0,55 | 0,50–0,51 |
| Süzülmüş işlem ortalama R | +0,32 … +0,46 | −0,15 … −0,25 | −0,18 … −0,30 |

Eğitimdeki ayırt etme gücü görülmemiş veride kayboldu: **aşırı uyum**. Tutarlı tek ipucu: tetik mumunda işlem yönünde güçlü
agresif akış (d1) kâr olasılığını düşürüyor (patlamaya binmek kötü) — ama tek başına kâr üretecek kadar güçlü değil.

### 9.3 Öğrenen ajan, 1. deneme (`replay/ajan_egit.py`, `replay/ajan_sina.py`)
Doğrudan pekiştirme (Moody & Saffell), ödül = ücret sonrası log servet (bileşik büyüme). 16 ayarın hepsi Y2 doğrulamada al-tut'u
geçti (en iyisi: 15 dk karar, gizli 32, yapı özelliksiz). Ama Y3'te (görülmemiş zaman):

| | Ajan | Al-tut |
|---|---|---|
| BTC / ETH / SOL Y3 | ×0,46 / ×0,25 / ×0,47 | ×0,71 / ×0,59 / ×0,51 |
| Kilitli 6 sembol Y3, ortalama yıllık log | −0,93 (0/6 artı) | −0,72 |
| Kilitli 6 sembol, 3 yıl (EĞİTİM ZAMANINI İÇERİR — tuzak) | AVAX ×54, DOGE ×7,7 … 6/6 artı | |

Karar: **tutmadı.** Kilitli sembollerde 3 yılın "harika" görünmesi zaman sızıntısıdır: altcoinler eğitim yıllarında BTC ile birlikte
hareket etti, ajan o dönemi ezberledi. Teşhis: boğa yıllarından net long eğilimi öğrendi. 2. deneme (ayna veri + ileri yürüyüş)
ön kayda eklendi, henüz çalıştırılmadı.

### 9.4 "Yön doğru ama stop dar mı?" (`replay/stop_analizi.mjs`, kullanıcının sorusu)
Her dolan işlemde dolumdan sonraki fiyat yolu izlendi (MTF: 8 saat, TP1/TP2 kuralı: 1 gün). Giriş ve hedef fiyatı sabit,
stop genişletildi; işlem başı risk sabit tutuldu (stop genişleyince pozisyon küçülür) → sonuç yeni risk birimiyle.

| | MTF geliştirme | MTF kilitli 6 | TP1 kuralı geliştirme | TP1 kuralı kilitli 6 |
|---|---|---|---|---|
| Stop yok sayılınca hedefe ulaşan | %63 | %59 | %81 | %80 |
| Stop olup SONRA hedefe giden (stop olanların) | %46 | %42 | %68 | %68 |
| Hedefe ulaşanlardan önce 1R'den fazla ters giden | %45 | %48 | %50 | %54 |

Stop genişletilince (MTF, hedef 2R sabit):

| Stop | İsabet (geliştirme / kilitli) | Rastgele yürüyüşte beklenen k/(k+2) | Ortalama R (geliştirme / kilitli) |
|---|---|---|---|
| ×1 | %37 / %32 | %33 | −0,08 / −0,20 |
| ×1,5 | %45 / %41 | %43 | −0,09 / −0,16 |
| ×2 | %51 / %46 | %50 | −0,06 / −0,14 |
| ×3 | %59 / %55 | %60 | −0,03 / −0,10 |
| POI altı | %65 / %61 | — | +0,01 / −0,05 |

- Kullanıcının gözlemi doğru: stop olanların yarısına yakını sonra hedefe gidiyor.
- Ama isabet oranları **yazı-turadaki fiyatın** (yönsüz rastgele yürüyüş) verdiği orana neredeyse eşit. Kumarbazın iflası
  formülü: +a uzaklıktaki hedefe −k uzaklıktaki stoptan önce varma olasılığı = k / (k + a). Kurulumun yön avantajı ≈ 0;
  "stop olup sonra hedefe gitmek", fiyatın rastgele dolaşmasının doğal sonucu. Stop genişleyince isabet artıyor ama kazanç/kayıp
  oranı aynı ölçüde düşüyor, beklenti yalnız ücretin payı azaldığı için sıfıra yaklaşıyor.
- Ön seçim (geliştirmede en iyi = POI altı stop) kilitli 6 sembolde −0,05R (t −3,8): artıya geçmiyor.

### 9.5 Öğrenen ajan, 2. deneme — ayna veri + aylık ileri yürüyüş (`replay/ajan_ileri.py`)
Aynı ayar (ayar araması yok). Her eğitim grafiğinin baş aşağı kopyası eklendi; Y3'ün her ayı için son 12 ayla yeniden eğitim.

| Kilitli 6 sembol, Y3 | Ortalama yıllık log | Artı sembol |
|---|---|---|
| Ajan, 1. deneme | −0,93 | 0/6 |
| **Ajan, 2. deneme** | **−0,16** | 1/6 (yalnız AVAX +0,03) |
| Al-tut | −0,72 | 0/6 |
| Sabit maruziyet (ajanın ortalama pozisyonu, hiç değişmeden) | −0,10 | |
| Günlük momentum | −0,06 | |

- Karar (önceden kayıtlı ölçüt): **tutmadı.**
- 2. deneme 1.'den çok daha iyi ve al-tut'u geçiyor, ama bu yalnız daha az pozisyon taşımasından (ortalama +0,2). Aynı ortalama
  pozisyonu hiç değiştirmeden tutmak (−0,10) ajandan iyi: ajanın **zamanlama becerisi yok**.
- Ayna veriye rağmen düşüş yılında net long kaldı: 15 dakikada "düşüşte al" (ortalamaya dönüş) öğrenmiş; süren düşüş
  trendinde bu kaybettiriyor.
- Genel sonuç (§8–§9, yaklaşık 300 türev, 9 sembol): gün içi zaman dilimlerinde maliyet sonrası, görülmemiş veride tutan bir
  kural, süzgeç ya da öğrenen ajan bulunamadı. Tek zayıf artı: 4H OTE (§8.6).

## 10. "Fiyat boşluk bırakmaz — FVG doldurulur" (2026-11-22)

Ön kayıt: `docs/ON_KAYIT_FVG.md`. Kod: `replay/fvg_arastirma.mjs`. 9 sembol × 3 yıl, 5m / 15m / 1H / 4H, ~730 bin FVG.
Literatür: FVG üzerine hakemli çalışma yok; hisse senedi boşluk çalışmaları (Caporale & Plastun 2017 ve sonrası) "boşluklar
doldurulur" inancını desteklemiyor; TradingView göstergeleri "BTC 1H'de ~%80 dolar" diyor ama sıradan seviyeyle kıyaslamıyor.

### 10.1 Dolma oranı: FVG vs aynı uzaklıktaki sıradan seviye (200 mum içinde, CE %50)
| | 5m | 15m | 1H | 4H |
|---|---|---|---|---|
| FVG doldu | %93 | %92 | %92 | %91–92 |
| Aynı uzaklıktaki sıradan seviyeye dokunuldu | %93 | %93 | %92 | %92–93 |

Kullanıcının gözlemi doğru: FVG'lerin %85–95'i doluyor. Ama **aynı uzaklıktaki herhangi bir seviye de aynı oranda** dokunuluyor.
FVG'nin fiyatı "çeken" bir gücü yok; dolma, fiyatın sağa sola dolaşmasının sonucu.

### 10.2 Yarış: önce boşluğa (CE) dönüş mü, aynı uzaklıkta devam mı? (rastgele %50)
| | 5m | 15m | 1H | 4H |
|---|---|---|---|---|
| Geliştirme (BTC, ETH, SOL) | %50 | %50 | %49 | **%47** (z −3,1) |
| Kilitli 6 | %51 | %50 | %49 | **%47** (z −5,0) |

Gün içinde tam yazı-tura. 4H'de tersi bile var: büyük zaman diliminde boşluktan sonra fiyat **devam etmeye** biraz daha yatkın
(momentum) — iddianın tersi.

### 10.3 Stratejiler (24 türev, maliyet sonrası)
- S1 boşluğa dönüş (1:1): isabet %38–50, −0,22 … −0,38R; 24'ün 24'ü eksi, hiçbir sembolde artı yok.
- S2 boşluktan devam (FVG'ye limit, ICT girişi): −0,12 … −0,42R.
- Ön kayıtlı aday: **YOK.**

### 10.4 Sonuç
FVG dolması gerçek bir gözlem ama bir avantaj değil: rastgele bir fiyat da yakınındaki her seviyeye aynı oranda döner.
Geri çekilmeler boşluk yüzünden değil, fiyat zaten her zaman salındığı için oluyor. Tek ipucu ters yönde: 4H'de büyük itişten
sonra fiyat devam etmeye hafifçe yatkın (%53) — bu, akademik literatürdeki "büyük zaman diliminde trend sürer" bulgusuyla uyumlu.

## 11. Kriptoda kâr nereden gelir? Strateji aileleri araştırması (2026-11-22)

Bizim bulgularımız (§6–§10): 5m–1H kuralları, Bayes süzgeci, öğrenen ajan ve FVG — maliyet sonrası görülmemiş veride hiçbiri tutmadı.
Gün içi fiyat yazı-turaya yakın; dar stopta ücret avantajı yiyor. Tek zayıf ışık büyük zaman diliminde (4H OTE, 4H devam eğilimi).

| Aile | Kanıt (kaynak) | Bize uygunluk | Sınanabilir mi |
|---|---|---|---|
| **Günlük/çok vadeli trend takibi** (oynaklık hedeflemeli, coin sepeti) | Güçlü: zaman serisi momentumu günlük-haftalık (Liu & Tsyvinski, RFS 2021; Han, Kang & Ryu); Donchian topluluğu 2015–2025, net ~%18 yıllık, BTC'ye karşı alfa (Zarattini, Pagani & Barbon 2025) | Ücret önemsiz, bileşik büyümeye uygun; düşüşler derin, scalping değil | Evet (günlük mum) |
| **Gün içi trend (gürültü alanı kırılımı)** | Orta: BTC gün içi trend topluluğu 2018–2025 brüt Sharpe ~1,6 (Concretum); ücret öncesi | Kullanıcının tarzına en yakın | Evet (1m/5m) |
| **Fonlama / vade farkı taşıması** (spot al + vadeli sat) | Güçlü ama azalıyor: ortalama > %10/yıl (Schmeling, Schrimpf & Todorov, BIS WP 1087); 2024'ten beri sıkıştı; yüksek taşıma çöküşleri önceden haber verir | Yönsüz, düşük oynaklık; borsa riski, iki bacak | Evet (Binance fundingRate arşivi) |
| **Olay: borsa listelemesi** | Listeleme günü +%23 (Binance) / +%33 (Coinbase), sonrasında eksi sürüklenme (çalışma notları, tezler) | Hız gerekir; motorda duyuru akışı zaten var | Kısmen |
| **Olay: token kilit açılımı** | Endüstri: açılımların ~%90'ından sonra düşüş, 30 güne yayılır (Keyrock, 16 bin olay) — hakemli değil | Takvim verisi gerekir (çoğu ücretli) | Zor |
| Kesitsel momentum (güçlü coini al, zayıfı sat) | Zayıf: ücret sonrası çoğu kayboluyor, düşüş %55 (Han ve ark.) | Düşük | Evet |
| Çift işlem / istatistiksel arbitraj | Kırılgan: ücret ve ayar duyarlı (Fil & Kristoufek 2020) | Düşük | Evet |
| Piyasa yapıcılığı / saniyelik akış | Gerçek etki ama ücretten küçük; düşük ücret + hız ister | VIP0'da yok | — |

Ders: ölçülebilir kâr, (1) **ücretin önemsiz kaldığı** büyük zaman dilimlerinde (trend), (2) **ekonomik bir nedeni olan** primlerde
(kaldıraç talebinin ödediği fonlama) ve (3) **bilgi olaylarında** (listeleme) çıkıyor. Grafik deseni tek başına bunlardan değil.
Yayımlanmış stratejiler yayın sonrası zayıflar (McLean & Pontiff); bu yüzden asıl ölçü, yayın sonrası dönem ve bizim hiç
bakmadığımız veri.

## 12. Kesin sınav: hiç bakılmamış 2020-01..2023-10 (2026-11-22)

Ön kayıt: `docs/ON_KAYIT_FVG.md` (EK, EK 2) — veriler indirilmeden yazıldı. Kod: `replay/arsiv_indir.py`, `replay/sinav_4h.mjs`,
`replay/sinav_gunluk.py`. Veri: Binance resmî arşivi (vadeli 1 saat / 30 dk, spot günlük, fonlama), 9 sembol.

| Aday | Dönem A 2020–2023 (KARAR) | Dönem B 2023–2026 (bilgi) | Karar |
|---|---|---|---|
| H1 4H OTE | −0,01R (n 1.218), 3/9 artı | +0,12R (9/9) — geliştirildiği dönem | **tutmadı** |
| H2 4H FVG devam (1:1) | +0,05R, t 2,95, isabet %55, 7/9 | +0,00R (4/9) | geçti, ama çok zayıf ve son dönemde sıfır |
| H3 günlük trend, long/nakit | Sharpe 2,06 (al-tut 1,44), maks düşüş %30 (al-tut %80) | Sharpe 1,03 (al-tut 0,64), düşüş %27 (al-tut %69) | **geçti** |
| H3 günlük trend, long/short | Sharpe 1,66, düşüş %29 | Sharpe 0,61 (al-tut 0,64) | geçti (B'de al-tut kadar) |
| H4 Donchian topluluğu | Sharpe 1,90, düşüş %12 | Sharpe 1,08, düşüş %11; yayın sonrası (2025-04..) Sharpe 0,15, al-tut −%19/yıl iken ≈ 0 | **geçti** |
| H5 gün içi gürültü alanı | BTC −%55…−79/yıl, ETH benzer | aynı | **tutmadı** (bant içi-dışı gidip gelme → ücret) |
| H6 fonlama taşıması | yıllık net +%13,5 (2020 +%18, 2021 +%34, 2022 ≈ 0, 2023 ≈ 0) | +%3,7/yıl | ölçütü kaçırdı (2/4 yıl artı); hiç zarar etmedi |

Yorum:
- **Kanıtı olan tek aile: büyük zaman diliminde (günlük) trend takibi, oynaklığa göre pozisyon boyutuyla.** Akademik literatürle
  (Liu & Tsyvinski; Zarattini ve ark.) ve bizim §8.6 / §10.2 bulgularımızla (büyük zaman diliminde devam eğilimi) aynı yönde.
  Getirisini çılgın boğa yıllarında al-tut'tan az kazanarak, düşüş yıllarında çok az kaybederek sağlıyor (2022: al-tut −%73,
  H3 long/nakit −%23, H4 −%7).
- Uyarılar: (1) Yayın sonrası dönemde (2025-04..2026-10) H4 ≈ yatay — yayımlanmış avantajlar zayıflar. 2026'da H3 −%8/−9.
  (2) Testte SPOT getiri kullanıldı; vadeli long tutulursa boğa dönemlerinde fonlama ödenir (yılda %10–30'a varabilir) →
  trend long'ları spotta tutulmalı ya da fonlama hesaba katılmalı. (3) Scalping değil: ayda birkaç pozisyon değişikliği.
- 4H OTE'nin 2023–2026'daki artısı o döneme özgüydü: grafikteki "zayıf kanıt" etiketi "kanıt yok" olarak güncellenmeli.

## 13. "Yılda birkaç işlem zengin etmez" itirazı — rakamlar (`replay/kaldirac_olcek.py`, bilgi amaçlı)
- **Trend kazancı süreyle büyür, ücret sabit:** Dönem A'da güçlü trend günlerinde ortalama sürüklenme saatte ~6,8 bp; bir işlemin
  ücreti ~8 bp. Doğru yönde bile 5 dakikalık işlemin beklentisi ≈ 0,6 − 8 = −7,4 bp; 1 saatlik ≈ −1,3 bp; 4 saatlik ≈ +19 bp.
  (Bu sürüklenme 2020–21 boğasından; sakin dönemlerde daha düşük.)
- **Az işlem değil:** H4 topluluğu 9 coinde yılda 750–950 pozisyon ayarı yapıyor (coin başına ~80–105).
- **Boyut ölçekleme** (vadelide, ücret + long fonlaması düşülmüş, 9 coin eşit ağırlık; ortalama kaldıraç 1'in altında):

| H3 günlük trend long/nakit | A 2020–2023 | B 2023–2026 | Yayın sonrası 2025-04..2026-10 |
|---|---|---|---|
| oynaklık hedefi %25 | %+31/yıl, düşüş %16, 1.000$→2.842$ | %+14, düşüş %16, →1.477$ | %+3 |
| oynaklık hedefi %50 | %+69, düşüş %31, →7.399$ | %+27, düşüş %30, →2.049$ | %+5 |
| oynaklık hedefi %100 | %+155, düşüş %55, →36.055$ | %+46, düşüş %53, →3.119$ | %−1 |
| al-tut sepet | %+141, düşüş %80, →28.972$ | %+23, düşüş %69, →1.860$ | %−18 |

Sonuç: zenginliği işlem sayısı değil, işlem başına avantaj × boyut × zaman belirler. Avantajı olmayan işlemi çoğaltmak kaybı
hızlandırır. Uyarı: yayın sonrası dönem yatay; 2020–21 rakamları olağanüstü bir boğadan; düşüşler %30–55.

## 14. CHoCH / BOS olay çalışması — kırılımdan sonra ne oluyor? (`replay/kirilim_olay.mjs`)
9 sembol × 3 yıl (2023-11..2026-10), 6 yapı tanımı (LIE ana k2 güçlü, LIE k2 son, LIE iç k1 son, klasik fraktal 3/3, LuxAlgo iç,
LuxAlgo salınım) + kıyas (20 mumluk yeni tepe/dip), ~1,2 milyon kırılım. Ölçüler ATR (ortalama mum boyu) cinsinden.

**A) Kırılım yönünde sürüklenme (12 mum sonra) vs ücret:**
| | 5m | 15m | 1H | 4H |
|---|---|---|---|---|
| LIE ana (k2 güçlü) | +0,00 | +0,01 | **+0,16** (t 3,5) | **+0,34** (t 3,3) |
| LIE iç / fraktal / LuxAlgo iç | −0,01 … 0,00 | −0,02 … −0,01 | +0,03 … +0,06 | +0,13 … +0,14 |
| 20 mumluk yeni tepe/dip (basit momentum) | −0,01 | −0,01 | +0,05 | +0,16 |
| Ücret (12 bp) | **0,45–0,56** | 0,24–0,30 | 0,11–0,14 | 0,05–0,06 |
5m–15m'de kırılımın hiçbir tanımla yön bilgisi yok; ücret ortalama mum boyunun yarısı. 1H–4H'de kırılımdan sonra trend yönünde
gerçek bir sürüklenme var (48 mumda 4H +0,44, 1H +0,37 ATR) — basit momentumla benzer, "ana yapı" biraz daha güçlü.

**B) Vurkaç (kırılımda piyasa emri, stop bacak başı):** 5m −0,09 … −0,20R (t −25 … −98), 15m −0,05 … −0,11R, 1H ≈ 0,
4H +0,02 … +0,06R (anlamlı değil).

**C) Geri çekilme sağlığı (seviyeye dokunduktan sonra yeni uç yapma; rastgele = 1 − seviye):** her zaman diliminde ve
tanımda %61,8 → %38–40 (rastgele %38), %50 → %48–51 (rastgele %50). Yalnız %78,6'da +3…+6 puan, 4H ana yapıda %61,8 → %45
(az örnek). Kırılımların %71–81'i %38,2 geri çekilme bile yapmadan yeni uç yapıyor (çoğu, kırılım mumu ucuna yakın kapandığı
için rastgele yürüyüşün de verdiği sonuç).

**D) Güçlü hareketin nedenleri (12 mum sürüklenme, tüm tanımlar):**
- 1H: büyük gövdeli kırılım mumu +0,15 (küçük ≈ 0), yüksek hacim +0,19 (düşük ≈ 0), BOS +0,08 / CHoCH +0,02.
- 4H: büyük gövde **+0,40** (küçük +0,03), yüksek hacim **+0,31** (düşük −0,03), BOS +0,22 / CHoCH +0,10.
- Likidite süpürmesi ve üst zaman dilimi uyumu belirgin katkı vermiyor; 5m–15m'de hiçbir koşul anlamlı değil.

Sonuç: sorun yapı tanımında değil — 6 tanımın hepsi 5m'de aynı (yön bilgisi yok). Kırılımdan sonraki güçlü hareketleri
yaratan, büyük zaman diliminde **katılımın** (büyük gövde = itiş, yüksek hacim = gerçek alıcı/satıcı) olduğu kırılımlar.
Ekran görüntüsündeki gibi tek bir 5m örneği, binlerce benzer kırılımın ortalamasını temsil etmiyor (geriye bakınca kazananlar
hatırlanır).

## 15. Kullanıcının "bar yapısı" trend kuralı (`replay/bar_trend.mjs`, ön kayıt `docs/ON_KAYIT_BARTREND.md`)
Kural: kapanış önceki mumun dibinin üstünde → yükseliş sürer; altında → son 3 mumun tepesi geri alınamadan uyarı mumunun dibi de
kırılırsa düşüşe dönüş (düşüş aynası). Görsel: `docs/gorseller/bar_trend_200.png` (OKX BTC son 200 mum, 5m/15m/1H/4H).

| | 5m | 15m | 1H | 4H | 1D |
|---|---|---|---|---|---|
| Coin başına yılda dönüş | 9.152 | 2.891 | 671 | 168 | 26 |
| Ortalama trend uzunluğu (mum) | 11,5 | 12,1 | 13,0 | 13,0 | 13,7 |
| Dönüş sonrası 12 mum sürüklenme (ATR) | −0,01 | −0,02 | −0,04 | +0,14 | −0,06 |
| Kural her zaman içeride (geliştirme) | −%100 | −%98 | −%64 | −%13 | −%14 |
| Kesin sınav 2020–2023, her zaman içeride | — | — | −%76 (Sharpe −1,8) | −%23 | **+%68 (Sharpe 1,08; 20 gün ort. 1,06)** |
| Kesin sınav, long/nakit | — | — | −%12 | +%55 (Sharpe 1,12; al-tut 1,37) | +%138 (Sharpe 1,82; al-tut 1,44, düşüş %46 / %80) |

- Kural her zaman diliminde ~12–15 mumda bir dönüyor: "sağlıklı trend" değil, kısa salınım dedektörü. 5m'de coin başına günde
  ~25 dönüş → ücret hesabı sıfırlıyor. Dönüşten sonra fiyat 5m–4H'de yeni yönde gitmiyor.
- Ön kayıtlı ölçütü yalnız 1D'de, 20 günlük ortalamayı kıl payı geçerek tuttu; geliştirme döneminde 1D'de eksi (−%14).
  Günlük trend aileleri (§12: H3 Sharpe 2,06 / 1,03, H4 1,90 / 1,08) bu kuraldan daha güçlü ve daha tutarlı.
- 200 mumluk görselde 4H'deki büyük düşüşü güzel yakalıyor; ama binlerce mumda gün içi dönüşlerin ortalaması yazı-tura.

## 16. Bar Yapısı OTT — OTT yumuşatması + mum düzeyinde HH/HL yapısı (`replay/ott_yapi.mjs`, ön kayıt `docs/ON_KAYIT_OTT.md`)
OTT'nin sahte salınım süzgeci: (1) 9 mumluk CMO ile uyarlanır ortalama — kararsız piyasada çizgi donar; (2) yalnız trend
yönünde ilerleyen yüzde bantlı stop; (3) bant geçilmeden yön değişmez. Bar Yapısı OTT'de CMO, kapanış farkı yerine mum
yapısından (HH+HL yukarı, LH+LL aşağı, iç/dış mum = yatay = 0) hesaplanır. Görsel: `docs/gorseller/bar_yapisi_ott_200.png`.

| | 5m | 15m | 1H | 4H | 1D |
|---|---|---|---|---|---|
| Ortalama trend uzunluğu (mum): ham yapı → Bar Yapısı OTT → OTT orijinal | 3,2 → 8,4 → 11,2 | 3,1 → 8,5 → 11,4 | 3,1 → 8,6 → 11,3 | 3,3 → 8,4 → 10,9 | 3,2 → 8,3 → 10,2 |
| Bar Yapısı OTT her zaman içeride, geliştirme | −%100 | −%100 | −%76 | −%12 | +%10 |
| Kesin sınav 2020–23, her zaman içeride | — | — | −%92 | −%36 | +%13 (Sharpe 0,54; 20 gün ort. 1,06) |

- Ön kayıtlı 12 sınamanın **hiçbiri** tutmadı (her zaman içeride long/short türevi 20 mum ortalamasını geçemedi).
- Yumuşatma sahte dönüşleri ~3 kat azaltıyor (görselde son 200 mumda 62–72 → 18–27 dönüş), ama gün içinde yine 8–11 mumda bir
  dönüş var ve dönüşten sonra fiyat yeni yönde gitmiyor → ücret hesabı eritiyor.
- Tutarlı tek olumlu gözlem (ölçüt dışı): **günlükte long/nakit** Bar Yapısı OTT — Sharpe 1,77 (A; al-tut 1,45, düşüş %52 / %80) ve
  0,77 (B; al-tut 0,63, düşüş %45 / %69); her iki dönemde orijinal OTT'den iyi (1,62 / 0,40). Yine de §12'deki 4 haftalık trend
  (2,06 / 1,03) ve Donchian topluluğundan (1,90 / 1,08) zayıf. Short tarafı her yerde zarar ettiriyor.

## 17. Bar yapısı trend kuralının pürüzsüzleştirilmesi (`replay/bar_trend_p.mjs`; gösterge `aggr-native/pine/bar_yapisi_trend.pine`)
Geri alma seviyesi = son N mumun tepesi; dönüş teyidi = son M mumun dibi − tampon × ATR. P0 = kullanıcının kuralı (§15).

| Türev | Ortalama trend (mum) 5m / 1H / 4H | 5m sürekli işlem | 1H (geliştirme / 2020–23) | 4H long/nakit Sharpe (geliştirme / 2020–23) | 1D her zaman içeride (2020–23) |
|---|---|---|---|---|---|
| P0 N3 M1 | 11,5 / 13,1 / 13,0 | −%100 | −%64 / −%76 | 0,53 / 1,12 | Sharpe 1,08 → **geçti** |
| P1 N3 M3 | 13,0 / 14,6 / 14,6 | −%100 | −%61 / −%70 | 0,43 / 1,28 | 1,07 (20 gün ort. 1,06 eşit değil, artı 3/9) |
| P2 N3 M5 | 21,4 / 24,4 / 24,1 | −%100 | −%31 / −%58 | 0,53 / 1,28 | 1,03 |
| P3 N3 M3 + 0,5 ATR | 19,6 / 23,2 / 23,1 | −%100 | −%37 / −%38 | **0,64 / 1,56** (al-tut 0,65 / 1,37; düşüş %48 / %58 vs %69 / %81) | **1,16 → geçti** |

- Pürüzsüzleştirme sahte dönüşleri yaklaşık yarıya indiriyor ve 4H/1D sonuçlarını iyileştiriyor; ama gün içinde dönüşten sonra
  fiyat yine yeni yönde gitmiyor ve ücret sonucu eritiyor (5m'de her türev −%100).
- 1D'de P0 ve P3 ölçütü geçti, ama 20 günlük ortalamayı kıl payı (0,02–0,10) aşarak ve geliştirme döneminde 1D sürekli işlem eksi.
- En iyi bulgu: P3 4H long/nakit — iki dönemde de al-tut'a yakın / üstünde Sharpe, çok daha küçük düşüş. Yine de §12'deki
  4 haftalık trendin (2,06 / 1,03) gerisinde.

## 18. Pivot merdiveni (`replay/pivot_merdiven.mjs`, ön kayıt `docs/ON_KAYIT_PIVOT.md`, gösterge `aggr-native/pine/pivot_merdiveni.pine`)
Bar yapısı kuralının basamakları onaylı pivot dip/tepe. Görsel: `docs/gorseller/pivot_merdiveni_200.png` (son 200 mumda 1–4 dönüş;
mum merdiveni 10–13).

| | Ortalama trend (mum) 5m / 1H / 4H | 5m long/nakit | 1H long/nakit Sharpe (gel. / 2020–23) | 4H long/nakit Sharpe (gel. / 2020–23) | 1D her zaman içeride (2020–23) |
|---|---|---|---|---|---|
| Mum merdiveni P3 (§17) | 20 / 23 / 23 | −%97 | 0,14 / 0,99 | 0,64 / 1,56 | Sharpe 1,16 (geçti) |
| K2 pivot 2 | 36 / 38 / 38 | −%85 | 0,29 / 0,90 | 0,51 / 1,59 | 0,49 |
| K3 pivot 3 | 46 / 49 / 48 | −%79 | 0,33 / 0,96 | 0,46 / 1,51 | 0,89 |
| K5 pivot 5 | 64 / 69 / 67 | −%66 | 0,49 / 1,08 | 0,45 / 1,53 | 0,91 |
| K3+ (M3, 0,5 ATR) | 58 / 61 / 60 | −%68 | 0,26 / 1,02 | 0,34 / 1,52 | 1,15 (geçti) |
| al-tut | | +%26 | 0,65 / 1,36 | 0,65 / 1,37 | 1,45 |

- Pivotlar merdiveni çok daha temiz yapıyor: 3–5 kat daha az dönüş, görselde trendler tek parça.
- Daha az dönüş = daha az ücret → gün içi kayıplar küçüldü (5m −%100 → −%66…−%85) ama hâlâ eksi; dönüşten sonra fiyat
  5m–1H'de yine yeni yönde gitmiyor (sürüklenme ≈ 0).
- 4H/1D'de mum merdiveninin pürüzsüz hâlinden (P3) daha iyi değil; geliştirme döneminde biraz daha kötü. Ön kayıtlı ölçütü
  yalnız K3+ 1D'de kıl payı geçti (20 gün ortalaması 1,06).
- Sonuç: "Daha sağlıklı görünen" trend ile "para kazandıran" trend aynı şey değil. Pivot onayı geriye dönük çizilen yapıyı
  güzelleştiriyor; karar anında ise gelecek hâlâ belirsiz.

## 19. Kullanıcının netleştirilmiş bar kuralı — "tek mum kararı" (`replay/bar_kurali.mjs`, gösterge `aggr-native/pine/bar_kurali.pine`)
Yükseliş: kapanış > önceki dip → sürer; tepe > önceki tepe → güçlü. Kapanış < önceki dip → uyarı; sonraki mum kapanış > uyarı mumunun
dibi VE tepe > 2 mum önceki tepe → sürer, değilse düşüşe döner (aynası düşüş). Ayar ve yumuşatma yok. Görsel: `docs/gorseller/bar_kurali_200.png`.

| | 5m | 15m | 1H | 4H | 1D |
|---|---|---|---|---|---|
| Ortalama trend (mum) | 5,9 | 6,0 | 6,2 | 6,5 | 6,2 |
| Sürekli işlem, geliştirme | −%100 | −%100 | −%89 | **+%15 (Sharpe 0,52)** | −%16 |
| Long/nakit, geliştirme (al-tut Sharpe 0,63–0,68) | −%100 | −%97 | −%59 | **+%30 (Sharpe 0,87)** | +%11 (0,45) |
| Kesin sınav 2020–23, sürekli işlem | — | — | −%93 | −%21 | +%37 (Sharpe 0,81; 20 gün ort. 1,06) |
| Kesin sınav, long/nakit (al-tut 1,36–1,45) | — | — | −%52 | +%58 (1,16) | **+%124 (1,85, düşüş %47 / %80)** |

- Karar mumunda devam şartı (uyarı dibinin üstünde kapanış VE 2 mum önceki tepeyi geçmek) sıkı olduğu için uyarıların ~%90'ı
  dönüşle sonuçlanıyor (dönüş sayılarından hesap; ilk çıktıdaki "dönüş 0" sayım hatasıydı, kodda düzeltildi) → en hızlı türev:
  ~6 mumda bir dönüş, son 200 mumda 23–35 dönüş (pivot merdiveni 1–4).
- Gün içinde yine ücret sonucu sıfırlıyor. 4H geliştirmede şimdiye kadarki bar kurallarının en iyisi, ama kesin sınavda sürekli işlem
  eksi; 1D long/nakit kesin sınavda güçlü, geliştirmede zayıf. Ön kayıtlı ölçüt: 0/3.
- "Güçlü" mumlar (tepe > önceki tepe): gün içinde sonraki hareket normal mumlardan farksız; 4H'de 12 mumda +0,12 vs +0,07 ATR (zayıf).

## 20. Bar dili atlası — A / B / C mumları ve Fibonacci bölgeleri (`replay/bar_dili.mjs`, ön kayıt `docs/ON_KAYIT_BAR_DILI.md`)
9 sembol; geliştirme 2023-11..2026-10 (5m–1D, ~4 milyon mum) ve tutarlılık 2020-01..2023-10 (1H/4H/1D). Trend bakışı: A'nın
kapanışı 5 mum öncesinden yüksekse yükseliş. Fibonacci: A'nın tepesi 0, dibi 1 (tepeden geri çekilme derinliği).
Getiriler ATR biriminde, trend yönünde; ücret 5m 0,55 · 15m 0,29 · 1H 0,11–0,13 · 4H 0,05–0,06 · 1D 0,02 ATR.

**1) Bir sonraki mum: her yerde hafif ters tepki.** Sonraki mumun trend yönünde kapanma olasılığı tüm mumlarda %47,5–49,7.
B, A'nın tepesinin üstünde kapanınca (güçlü) sonraki mum trend yönünde yalnız %43–47; B, A'nın dibinin altında kapanınca
%51–56. Yani tek mumluk tepki ortalamaya dönüş yönünde; büyüklüğü ücretten çok küçük (±0,01 ATR).

**2) 12 mum sonrası — 4H ve 1D'de, İKİ dönemde de aynı yönde olanlar:**
| Durum | 4H geliştirme | 4H 2020–23 | 1D geliştirme | 1D 2020–23 |
|---|---|---|---|---|
| B, A'nın tepesinin üstünde kapandı | +0,12 (t 5,5) | +0,11 (t 4,2) | +0,11 | +0,60 (t 7,9) |
| B, A'nın 0,705–0,786 bölgesinde kapandı | −0,08 | −0,05 | +0,32 | +0,09 |
| Uyarı + C < B dibi (K1 "düşüş başladı") | **−0,16 (t −3,8)** | **−0,09 (t −2,2)** | −0,14 | **−0,59 (t −5,0)** |
| Uyarı + C < B kapanışı (K2) | −0,11 | −0,11 | +0,04 | −0,21 |
| Uyarı + C B kapanışı–tepesi (K3) | +0,01 | +0,05 | +0,04 | +0,05 |
| Uyarı + C > B tepesi + C tepesi > A tepesi (K4 + puan) | +0,17 | **+0,29 (t 2,6)** | +0,23 | +0,46 (t 2,1) |
| Uyarısız + C > B tepesi | +0,14 (t 5,4) | +0,15 (t 4,9) | +0,18 | +0,65 (t 7,1) |
- K1 ilk mumda genelde geri tepiyor (sonraki mum %52–56 eski trend yönünde) ama 12 mumda trend değişimini taşıyor.
- Fibonacci 0,5 / 0,618 bölgesinde özel bir "sıçrama" yok; derin kapanışlar (≥ 0,705) en zayıf devam, üst bölge en güçlü devam.

**3) 5m / 15m / 1H:** aynı durumların etkisi ≤ 0,05–0,10 ATR, ücretin (0,11–0,55 ATR) altında; 1H dönemler arasında tutarsız.

Sonuç: kullanıcının 3 mum puanları 4H ve 1D'de gerçek bilgi taşıyor (K1 → dönüş, K4 + puan → devam, üst bölge kapanış → devam,
derin kapanış → zayıflama). Gün içinde etki ücretten küçük. Bu bulgular iki dönem kullanılarak çıkarıldığı için puan formülü
yeni (hiç kullanılmamış) coinlerde ya da ileri testte sınanmalı.

## 21. Trend Puanı — A/B/C puanlarından formül, hiç kullanılmamış 10 coinde kesin sınav (`replay/trend_puani.mjs`)
Ön kayıt `docs/ON_KAYIT_PUAN.md` (yeni coinlerin verisi indirilmeden). Gösterge `aggr-native/pine/trend_puani.pine`,
görsel `docs/gorseller/trend_puani_200.png`. Coinler: LTC, DOT, TRX, ATOM, ETC, BCH, NEAR, FIL, UNI, XLM (2020-01..2026-10).

| 10 yeni coin, tüm dönem | 4H her zaman içeride | 4H long/nakit | 1D her zaman içeride | 1D long/nakit | dönüş/yıl (4H / 1D) |
|---|---|---|---|---|---|
| Trend Puanı eşik 2 | Sharpe −0,08 | 0,55 | 0,08 | 0,65 | 179 / 31 |
| Trend Puanı eşik 3 | 0,30 | **0,77** | 0,45 | **0,84** | 110 / 18 |
| Trend Puanı eşik 4 | 0,28 | 0,73 | **0,70** (artı 3/10) | **0,87** | 60 / 9 |
| Kıyas: 4 haftalık momentum | 0,45 | 0,76 | 0,52 | 0,90 | 73 / 30 |
| Kıyas: 20 mum ortalaması | −0,02 | — | 0,46 | — | |
| Al-tut | | 0,70 | | 0,69 | |

- Ön kayıtlı ölçüt (her zaman içeride Sharpe > 0,5, 20 mum ortalamasından iyi, ≥ 6/10 artı): **0/6**. Short tarafı yine taşımıyor.
- Long/nakit olarak eşik 3–4, yeni coinlerde al-tut'tan biraz daha iyi risk/getiri veriyor (düşüş %61–67 vs %82–83) ve
  4 haftalık momentumla aynı düzeyde — bilinen trend ailesinden ne iyi ne kötü.
- Sonuç: kullanıcının A/B/C mantığı, puanlarla kurulunca sağlıklı bir büyük zaman dilimi trend filtresi oluyor (görselde son 200
  mumda 7–10 dönüş); gün içinde ya da short tarafında ek bir avantaj yaratmıyor.

## 22. Trend Puanı — gecikme ve yatay piyasa (`replay/puan_gecikme.mjs`, keşif `replay/puan_yatay_kesif.mjs`)
Gerçek dönüşler geriye bakarak 3 × ATR zigzag ile belirlendi (yalnız ölçüm için).
| (30m / 1H / 4H benzer) | 200 mumda sinyal | gecikme medyan | kaçırılan | sahte (8 mumda geri) | 4H long/nakit Sharpe |
|---|---|---|---|---|---|
| Eşik 3 (şimdiki) | ~10 | 5 mum | %10–12 | %30–33 | **1,01** (al-tut 0,89) |
| Eşik 2 (daha erken) | ~17 | 4 mum | %3–4 | %47–50 | 0,79 |
| Eşik 3 + yatay süzgeci (ER < 0,3 dönüş yok) | ~5 | 13 mum | %26–27 | **%12** | 0,89 |
| Eşik 2 + yatay süzgeci | ~7 | 11 mum | %19–20 | %22–23 | 0,82 |
| Erken uyarı (ilk uyarı mumu) | — | **2 mum** | %12–14 | %62–65 yanlış alarm | — |
- Erken sinyal ile az sahte sinyal arasında kaçınılmaz bir terazi var: dönüş anında piyasa da "yatay gibi" davrandığı için süzgeç
  gerçek dönüşleri de geciktiriyor. Gün içinde (30m, 1H) hiçbir türev ücret sonrası artı değil; 1H'de yatay süzgeci long/nakit
  Sharpe'ı −0,02'den 0,43'e çıkarıyor ama al-tut'un (0,65) altında.
- Keşif: sinyali geciktirmeden "yatayda nakitte dur" → çok daha kötü (ER eşik çevresinde gidip geldiği için sürekli giriş-çıkış).
- Gösterge güncellendi: varsayılan eşik 3; erken uyarı noktaları (turuncu, ~%35 güvenilir); isteğe bağlı yatay süzgeci (kapalı).

## 23. Hızlı Trend Puanı (1, 1) + yapı süzgeci (`replay/yapi_suzgeci.mjs`, gösterge `aggr-native/pine/trend_puani_yapi.pine`)
Hızlı sinyal (eşik 1, pencere 1) ancak piyasa yapısı da dönünce kabul: yükselişte kapanış son HL pivotunun (k mum) altına
(CHoCH), düşüşte son LH pivotunun üstüne; dönüşten sonra henüz HL / LH yoksa eski uç. Görsel: `docs/gorseller/trend_puani_yapi_200.png`.
| | 200 mumda sinyal | gecikme medyan | kaçırılan | sahte (8 mumda geri) | 1D long/nakit Sharpe | 4H long/nakit | 1H long/nakit |
|---|---|---|---|---|---|---|---|
| Hızlı 1,1 süzgeçsiz | 37–39 | 2 | %0 | %82–84 | 0,91 | 0,31 | −2,81 |
| Önceki varsayılan (3, 4) | 10 | 5–6 | %10–13 | %30–33 | 1,18 | 1,01 | −0,02 |
| + yapı k2 | 8,5 | 9 | %12–13 | %14–16 | 0,94 | 0,96 | 0,22 |
| + yapı k3 | 6,4 | 11–12 | %18 | %7–9 | 1,11 | 0,99 | 0,15 |
| + yapı k5 | 4,2 | 15–16 | %25–27 | **%3–4** | **1,30** (her zaman içeride 0,83; düşüş %48) | 1,02 | 0,52 |
(al-tut: 1D 0,93 · 4H 0,89 · 1H 0,65; 30m'de her türev eksi.)
- Yapı süzgeci ara sinyalleri neredeyse tamamen temizliyor (sahte %84 → %4), ama ilk dönüş sinyali de yapının kırılmasını beklediği
  için gecikiyor (2 → 9–16 mum). Gerçek zamanda "dönüşün ilk sinyali" ile "trend içi geri çekilme sinyali" ayırt edilemiyor.
- Günlükte k5 bu kural ailesinin en iyi sonucu (k seçimi 3 türev arasından yapıldı; ileri testle doğrulanmalı).

## 24. "Sinyal bir mum önce gelsin" — tetik atomları (`replay/erken_tetik.mjs`, ön kayıt EK 3)
1,1 ayarında Trend Puanı tek atoma iner: yükselişte kapanış < önceki dip (düşüşte > önceki tepe). Sinyali bir mum geriye ÇİZMEK
geleceğe bakmaktır (canlıda yine bir mum sonra çıkar, geçmiş testler sahte kâr gösterir) → yapılmadı. Bir mum önce var olan atomlar:
| (30m / 1H / 4H / 1D benzer) | 1,1 sinyalinden 1 mum önce | 200 mumda sinyal | gerçek dönüşe gecikme medyan | sahte | 1D long/nakit Sharpe |
|---|---|---|---|---|---|
| Standart 1,1 | — | 37–39 | 2 | %82–84 | 0,91 |
| + derin kapanış (0,705) = eşik 0,5 | %18 (+%9–10 daha önce) | 58–61 | 1 | %94–96 | 0,98 |
| + ret mumu (fitil) | %20–23 | 59–61 | 1 | %94–95 | 0,57 |
| + kırmızı kapanış | %43–45 | 103–105 | 1 | %100 | 0,21 |
Sonuç: bir mum önce yakalamak ancak daha zayıf kanıtla mümkün → sinyal sayısı 1,5–2,7 kat, sahte oranı %95–100. Gösterge
(`aggr-native/pine/trend_puani.pine`) kullanıcının sade sürümü üzerine "Erken tetik" seçeneğiyle güncellendi (varsayılan 1,1, Standart).

## 25. Kırılım Sinyali + sinyal azaltan filtreler (`replay/kirilim_filtre.mjs`, ön kayıt `docs/ON_KAYIT_FILTRE.md`)
Kullanıcının kuralı: kapanış önceki mumun hem kapanışının hem tepesinin üstünde → LONG, hem kapanışının hem dibinin altında → SHORT.
Tepe ≥ kapanış olduğundan kural "kapanış önceki tepenin üstünde / dibinin altında"ya iner (= Trend Puanı 1,1 = §24 standart).
Gerçek hareket (yalnız puanlama): 3 × ATR zigzag bacağı. "Doğru ok" = bir gerçek hareketi yakalayan ok; "kaçırılan pay" = ok
geldiğinde hareketin gitmiş kısmı. Geliştirme 9 coin 2023-11..2026-10; sınav 9 coin 2020-01..2023-10 + yeni 10 coin.
| 1H (30m / 4H / 1D benzer) | 200 mumda ok | doğru ok | kaçan hareket | gecikme | kaçırılan pay | sahte | Sharpe her / long-nakit |
|---|---|---|---|---|---|---|---|
| F0 temel | 38,7 | %19 | %0 | 2 | %30 | %84 | −4,96 / −2,81 |
| F1 güçlü kapanış | 30,0 | %24 | %1 | 2 | %32 | %74 | −4,53 / −2,38 |
| **F2 net kırılım (0,25 ATR)** | 21,8 | %33 | %2 | 3 | %37 | %60 | −2,76 / −1,29 |
| F3 hacim | 16,7 | %41 | %6 | 3 | %39 | %51 | −1,40 / −0,40 |
| **F4 üç mum kırılımı** | 19,8 | %36 | %2 | 3 | %39 | %54 | −2,67 / −1,27 |
| F5 yatay kilidi ER | 13,3 | %43 | %15 | 3 | %39 | %48 | −1,92 / −0,56 |
| F6 dönüş noktası | 16,9 | %40 | %7 | 2 | %33 | %49 | −2,89 / −1,14 |
| **F7 onay mumu** | 24,0 | %30 | %2 | 3 | %36 | %64 | −2,83 / −1,32 |
| F8 büyük resim 50 | 10,3 | %52 | %16 | 5 | %44 | %52 | −0,52 / 0,18 |
| F4 + F2 (ön kayıtlı birleşim) | 14,9 | %47 | %4 | 4 | %42 | %43 | −2,00 / −0,80 |
- Ön kayıt ölçütünü (30m ve 1H) F2, F4, F7 geçti. Sınavda F2 ve F7 tuttu; F4'ün gecikmesi sınavda 4 mum (+2) → sınırda.
  F3 / F5 / F6 / F8 daha çok süzüyor ama gerçek hareketlerin %6–17'sini hiç yakalamıyor.
- Birleşim F4 + F2: ok sayısı %61 az, doğru ok %19 → %46–48 (sınavda 1H %46, 4H %48, 1D %38); bedeli 2 mum gecikme ve
  hareketin %42'sinin kaçması → tekli ölçütlerin gecikme (+1) ve kaçırılan pay (+10 puan) sınırını aşıyor.
- Filtreler okları ERKENE çekemez: yalnız ok siler. Kalan oklar ortalamada daha geç (kaçırılan pay %30 → %36–44).
- Para: 30m / 1H'de hiçbir filtre maliyet sonrası zararı kâra çevirmedi (zarar küçüldü, çünkü daha az işlem = daha az ücret).
  1D'de F3 / F6 / F8 her zaman içeride Sharpe'ı iki dönemde de 0'ın üstüne çıkardı ama al-tut'un (0,63 / 0,89) altında.
- Gösterge `aggr-native/pine/kirilim_sinyali.pine`: 8 filtre onay kutusu, varsayılan F2; Python kopyasıyla 12 filtre kümesinde
  test koduyla %100 aynı (`replay/kirilim_pine_kontrol.py`). Pine'da hacim adet cinsinden, testte USDT cinsinden (F3 için küçük fark).
