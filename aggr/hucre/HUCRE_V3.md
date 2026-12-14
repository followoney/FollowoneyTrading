# Hücre v3: ilkellerden kurulan hücre

Tarih: 2026-12-02. İlke: her organel, yayımlanmış bir matematiksel modelin küçük ve sınanmış uygulaması olsun. Her biri defterde ölçülebilir bir şeye karşılık gelsin. Katkısı hücrenin içinde sürekli ölçülsün.

v2 (`hucre.js`) aynen duruyor. v3 (`hucre3.js`) onun yanına kuruldu, aynı birleşik defter çerçevesiyle beslenir. İlkeller `ilkeller.js` dosyasındadır; her biri ayrıca sınanır.

## 1. Atomlar (ilkeller) ve kanıtları

| İlkel | Matematik | Kaynak | Test: bilinen davranış |
|---|---|---|---|
| Hawkes izi | λ(t) = μ + Σ α e^{−β(t−tᵢ)}. Duyu = log(hızlı oran / yavaş oran). Endojenlik n̂ = 1 − √(ort/var) | Bacry, Mastromatteo, Muzy 2015; Large 2007; Hardiman, Bercot, Bouchaud 2013 | Poisson'da n̂ < 0,12; n = 0,6 olan simüle Hawkes'te n̂ ∈ (0,45; 0,75). Patlamada > 0, sessizlikte < 0. |
| Kinetik düzeltme | Likidite N aşamadan m hızıyla geçer. Hızlı iptal edilen son aşamaya ~(m/(m+k))^N olasılıkla ulaşır. Her geçiş enerji harcar. | Hopfield 1974 | Hayalet payı N=1→2→3'te her aşamada ≥ %25 düşer. Kalıcı likidite 10 sn'de doğrulanır. Enerji harcanır. |
| C1-FFL (VE kapısı) | Y' = (X − Y)/τ; Z = X · σ((Y − K)/s) | Mangan, Zaslaver, Alon 2003 | 1 sn darbe geçmez (< 0,2). Kalıcı sinyal 1–2 sn gecikmeyle geçer. Kapanış anında iletilir. |
| İki durumlu anahtar | z' = −k z(z−a)(z−1) + g u (çift kuyu) | CaMKII anahtar modeli (Lisman 1985). Biyolojide tartışmalı; burada bellek ilkeli olarak kullanılıyor. | Eşik altı girdi yok sayılır. Güçlü girdi döndürür, girdi kalkınca 60 sn korunur, ters girdi sıfırlar. |
| Goldbeter–Koshland | G(u,v,J,K) = 2uK / (B + √(B² − 4(v−u)uK)) | Goldbeter, Koshland 1981 | J=K=10'da R = u₉₀/u₁₀ ≈ 81 (Michaelis). J küçüldükçe R tekdüze azalır; J=0,01'de < 1,6. |
| İkili saklı Markov süzgeci | L ← log(((1−q)eᴸ + q)/(q eᴸ + (1−q))) + llr | Deneve 2004/2008; Wald SPRT | Tam ileri algoritmayla fark < 1e−9. Belleksiz ve durgun birikimciden daha iyi log-skor. |
| İki katmanlı dendrit | Dal aₖ = σ(wₖ·x + bₖ); soma = Σ vₖ aₖ. Öğrenme: yerel dendritik tahmin hatası. | Poirazi, Brannon, Mel 2003; Urbanczik, Senn 2014 | XOR 4/4 öğrenilir; tek noktalı (doğrusal) nöron ≤ 3/4. |
| Sinaps: üç etken + etiketleme/yakalama | Uygunluk izi × üçüncü etken → hızlı iz. Etiket + protein → kalıcıya aktarım. | Gerstner ve ark. 2018; Clopath ve ark. 2008 | Proteinsiz iz 20 dk'da söner (< %1). Proteinli kalıcılaşır (> %80 kalır). |
| Homeostaz | İçsel kazanç: ln g' ∝ (hedef − ⟨a⟩); BCM eşiği = ⟨a²⟩ | Turrigiano (ölçekleme); BCM | Girdi 10 kat artınca etkinlik hedefe döner (±%10). |
| Sırt + grup katkısı | β = (A + λI)⁻¹ b; katkı = (bᵀβ_tam − bᵀβ_grupsuz)/Σy² | — | Bilgili grup > %80; gürültü grubu \|katkı\| < %0,5. |
| Sağlık | ECE (10 kova); Page–Hinkley (kendi σ'sıyla ölçekli, δ = 0,1σ, λ = 30σ); NaN sayacı | — | Kalibreli tahminde ECE < 0,04, bozukta > 0,1. Kaymayı 200 adım içinde yakalar, durgunda susar. NaN sayılır. |

`node --test testler/ilkeller.test.mjs` → 12/12.

Testlerin yakaladığı iki tasarım hatası:
1. Kinetik düzeltmede aynı adımda iptal, yeni eklenen likiditeyi siliyordu. Sıra artık iptal → dolum → ekleme.
2. Ölçeksiz Page–Hinkley durgun gürültüde yanlış alarm veriyordu.

## 2. Hücre v3 anatomisi (defterdeki anlamıyla)

| Organel | İlkel | Defterde ne yapar |
|---|---|---|
| Kademe dokusu | Kinetik düzeltme (N=3, aşama başına ~2 sn) | Her bp kutusundaki likidite doğrulama aşamalarından geçer. Hayalet (hızla iptal edilen) likidite son aşamaya nadiren ulaşır. Orta fiyat kayınca aşamalar kutularla taşınır: kayan likidite "yeni" sayılmaz. L2'de emir kimliği olmadığı için aşama toplamı ham derinliğe uzlaştırılır. |
| Reseptörler (9) | Hawkes izi | Alış/satış işlemi, ekleme, hayalet olmayan iptal, dolum ve hayalet. Her biri için kümelenme (patlama), işlem akışı için endojenlik. |
| Mikroyapı | OFI (Cont, Kukanov, Stoikov 2014) + düzeltme | Alıcı alandaki emir akışı dengesizliği; doğrulanmış derinlik dengesizliği; hayalet payı; derinliğin kendi ortalamasına oranı. |
| Rejim çekirdeği | İkili HMM süzgeci + çevrimiçi EM | "Etkin / sakin" rejim. İşlem sayısı Poisson, iki oran canlı öğrenilir. Zar = rejimin log-odds'u. |
| Bellek | İki durumlu anahtar | Kalıcı işlem patlaması anahtarı açar, sessizlik kapatır. Rejim hafızası. |
| Gen düzenlemesi | C1-FFL | Kalıcı derinlik dengesizliğini geçirir, kısa titremeyi süzer. |
| Dendritler (4 dal) | İki katmanlı alt birim | Dallar: alış tarafı, satış tarafı, işlem, gerçeklik. Dal ağırlıkları görev sonucundan yerel hatayla öğrenilir. Dal çıktıları ayrıca soma okumasına girer. |
| Homeostaz | İçsel kazanç | Her duyu kendi geçmişine göre birim varyansa ölçeklenir. |
| Karar | Goldbeter–Koshland + FFL kapısı | Görüntülenen durum (YUKARI / AŞAĞI / DENGE / SAKİN), aşırı duyarlı anahtar ve kalıcılık kapısıyla belirlenir. |
| Görev öğrenmesi | Unutmalı sırt (evrim katmanı) | Avida görevleri: yön, oynaklık, hız, çekilme. |
| Sağlık | ECE, Page–Hinkley, NaN, organel katkısı | Her hücre kendi kalibrasyonunu, sapmasını, bozuk duyusunu ve organel gruplarının katkısını sürekli ölçer. Bu, sürekli çalışan çevrimiçi ablasyondur. |

`node --test testler/hucre3.test.mjs` → 5/5:
- uç ve bozuk girdide bütün duyular sonlu kalıyor;
- olgun likidite fiyat kaymasında taşınıyor;
- hayalet ağırlıklı defter ayırt ediliyor;
- rejim çekirdeği fırtınayı ve sakinliği tanıyor, bellek anahtarı açılıyor;
- evrim katmanıyla bütünleşme çalışıyor (22 boyutlu özellik, dendrit öğrenmesi, organel katkısı, sağlık).

## 3. Evrim katmanına etkisi

- **Takılabilir hücre türü:** `evrim.js` artık hücre türünden bağımsız. `Populasyon(HUCRE3, …)` v3 hücreleriyle çalışır; hücrenin `ozellik` ve `ogren` kancaları kullanılır.
- **Çekilme etiketi ham derinlikten:** Etiket artık hücrenin kendi "gerçeklik" yorumundan bağımsız. v2 ve v3 aynı soruyu cevaplar. Önceki evrim deneyleri v2'nin gerçeklik ağırlıklı derinliğini kullanıyordu.

## 4. İlk karşılaştırma: v3 ve v2 (`arastirma/hucre3/kiyas.mjs`)

**Düzen**
- 45 dk gerçek kayıt, 3 tohum, yalnız öğrenme (seçilim yok).
- Aynı görevler, aynı başlangıç genomları. Tek fark hücrenin iç yapısı: v2'de 10 duyu, v3'te 21 duyu + 4 dendrit dalı.
- Ölçü: kaydın ikinci yarısında gerçek etiketlere göre bit/tahmin.

**a) Doğrusal (sırt) okumayla** (`kiyas_cikti_dogrusal_okuma.txt`):
- v3 − v2, hepsi: +0,005 bit; 3/3 tohumda pozitif; t 1,9.
- Hız görevinde net fark: +0,014 bit, t 5,5, 3/3 tohum.

**b) Sağlık denetçisinin bulgusu.** v3'ün sağlık organeli kalibrasyon hatasını ECE ≈ 0,12–0,13 ölçtü: "%70" dediği olaylar %70 sıklıkta olmuyordu. Bu, iki hücre türünün ortak okuma katmanından geliyordu.
- **İlk düzeltme denemesi:** Çevrimiçi Platt ölçeklemesi sentetik sınamada işe yaramadı (ECE 0,06 → 0,10).
- **Bayesçi okumaya geçildi:**
  - lojistik nöron;
  - ağırlıklar genişletilmiş Kalman süzgeciyle öğreniliyor;
  - MacKay ılımlaştırmasıyla emin olmadığında 0,5'e yaklaşıyor;
  - tabanın logit'i öğrenilen bir özellik.
- **Testte takas kontrolü de yeniden tanımlandı.** Ödüller artık "aynı anda puanlanan başka bir hücreden" geliyor: güçlü okumayla hücrelerin ortak piyasa bileşeni belirginleşmişti.

**c) Bayesçi okumayla** (3 tohum ortalaması):

| | yön | oynaklık | hız | çekilme | hepsi | ECE |
|---|---|---|---|---|---|---|
| v2, doğrusal okuma | −0,014 | −0,012 | +0,011 | +0,024 | +0,004 | — |
| v2, Bayesçi okuma | +0,044* | +0,014 | +0,038 | −0,002 | +0,019 | — |
| v3, doğrusal okuma | −0,010 | −0,012 | +0,024 | +0,024 | +0,009 | 0,129 |
| v3, Bayesçi okuma | +0,056* | +0,013 | +0,025 | +0,008 | +0,021 | 0,105 |

Eşleşmiş v3 − v2 (Bayesçi okuma): hepsi +0,003 bit, t 8,1, 3/3 tohum.

| Görev | v3 − v2 | t | Pozitif tohum |
|---|---|---|---|
| yön | +0,012 | 6,4 | 3/3 |
| çekilme | +0,010 | 2,4 | 3/3 |
| hız | −0,013 | −2,1 | 0/3 |
| oynaklık | ≈ 0 | — | — |

**\* Dürüst okuma**
- **Yöndeki büyük kazanç eğilim kaynaklı.** Kayıttaki fiyat 45 dakika boyunca istikrarlı düştü: her çeyrek negatif, toplam −77 bp. Bayesçi okumanın öğrenilen sabit terimi bu tek eğilimi yakalıyor. Bu, geçerli bir yön becerisi değil.
- **Bayesçi okuma her görevde iyi değil:** Çekilmede doğrusal okumadan kötü.
- **ECE hâlâ ~0,1.** Kalibrasyon gerçek veride çözülmedi.
- **Organel katkısı** (sırt istatistiğinden, okumadan bağımsız):
  - her grup bir miktar katkı veriyor, ~0 olan yok;
  - çekilmede en büyüğü mikroyapı (OFI + kinetik düzeltme, %2,3–3,8);
  - hızda Hawkes ve mikroyapı (%1–2).
- **Bütün sonuçların ortak darboğazı:** tek bir 45 dakikalık, tek eğilimli kayıt.

**Sonraki adım (kuruldu):** Evrim servisi artık her çerçeveyi saatlik dosyalara yazıyor (`veri/defter_kayit/cerceveler_canli_*.jsonl.gz`, ~0,5 GB/gün). Farklı günlerin ve rejimlerin kaydı birikiyor. Sonuçlar bu kayıtlarda, gün gün ayrı doğrulanacak: bir günde öğren, başka günde sına.

## 5. Canlıda

`aggr/evrim/servis.mjs` varsayılan olarak v3 hücreleriyle çalışır. Durum dosyası: `veri/evrim_kayit/populasyon_v3.json`.

Evrim ekranında (`evrim.html`) her hücrenin paneli şunları gösterir:
- Bayesçi okuma ağırlıkları;
- sağlık: ECE, sapma alarmı, bozuk duyu, okuma sıfırlama;
- organel katkısı (çevrimiçi ablasyon);
- organellerin anlık durumu: rejim, bellek, FFL, hayalet payı, OFI, endojenlik, dendrit dalları.

`node --test` → 42/42:
- ilkeller 12;
- hücre v3 5;
- evrim 7;
- hücre v2 5;
- tahmin köprüsü 6;
- defter 7.

## Kaynaklar

- [Bacry, Mastromatteo, Muzy — Hawkes processes in finance (2015) ve LOB uygulamaları (inceleme)](https://arxiv.org/pdf/2402.17359)
- [Huang, Lehalle, Rosenbaum — queue-reactive model (JASA 2015)](https://arxiv.org/abs/1312.0563)
- [Cont, Kukanov, Stoikov — The price impact of order book events](https://arxiv.org/abs/1011.6402)
- [Stoikov — The micro-price (Quantitative Finance 2018)](https://ideas.repec.org/a/taf/quantf/v18y2018i12p1959-1966.html)
- [Hopfield — Kinetic proofreading (PNAS 1974)](https://pmc.ncbi.nlm.nih.gov/articles/PMC434344)
- [Mangan, Zaslaver, Alon — coherent FFL as sign-sensitive delay (2003)](https://cris.huji.ac.il/en/publications/the-coherent-feedforward-loop-serves-as-a-sign-sensitive-delay-el/)
- [Goldbeter, Koshland — zero-order ultrasensitivity (PNAS 1981)](https://utc.ulb.be/ARTICLES/1981_Goldbeter_PNAS.pdf)
- [CaMKII bistabilitesi ve tartışması](https://pubmed.ncbi.nlm.nih.gov/23931327/)
- [Deneve — Bayesian inference in spiking neurons (NIPS 2004)](https://proceedings.neurips.cc/paper/2004/hash/cdd96eedd7f695f4d61802f8105ba2b0-Abstract.html)
- [Poirazi, Brannon, Mel — pyramidal neuron as two-layer network](https://pubmed.ncbi.nlm.nih.gov/24357611/)
- [Urbanczik, Senn — dendritic prediction of somatic spiking (Neuron 2014)](https://boris.unibe.ch/42829)
- [Gerstner ve ark. — eligibility traces, three-factor rules (2018)](https://www.frontiersin.org/articles/10.3389/fncir.2018.00053/full)
- [Clopath ve ark. — tag-trigger-consolidation (2008)](https://lcnwww.epfl.ch/gerstner/PUBLICATIONS/Clopath08.pdf)
- [Homeostaz: sinaptik ölçekleme ve BCM kayan eşik](https://pmc.ncbi.nlm.nih.gov/articles/PMC6901705)
