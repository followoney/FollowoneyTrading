# Hücre Anatomisi ve Hücre Mikroskobu

Tarih: 2026-12-01 · Model: `hucre.js` · Ekran: `index.html` + `ekran.js` · Test: `testler/hucre.test.mjs` (5 test)

**Açmak için:** `node aggr/defter/servis.mjs` ve `python -m http.server 8766 --bind 127.0.0.1 --directory aggr` çalışırken
tarayıcıda `http://localhost:8766/hucre/index.html` adresine gidin.

## 1. DLC v0.1 incelemesi (ölçülerek)

`dlc_lab_v0_1.py` aynen çalıştırıldı ve iki şeye karşı sınandı: tek satırlık bir kural ve katman çıkarma (ablasyon).

| Model | Doğruluk (tohum 41) | 20 tohum ortalaması |
|---|---|---|
| DLC v0.1 (dosyadaki haliyle) | %80,8 | %79,4 |
| DLC, metabolizma yok | %80,8 (tıpatıp aynı) | — |
| DLC, komşu yok / bağışıklık yok | %75,8 / %74,6 | — |
| **Tek satır kural:** \|alış − satış\| / toplam > 0,3 | **%94,2** | **%93,9** |

**Okuma:**

- Hücre katmanları basit bir kuraldan daha kötü sonuç veriyor.
- Metabolizma (ATP/ROS/hasar) sonuca hiç dokunmuyor; ölü bir katman.
- Sentetik rejimler doğrusal olarak ayrılabilir; %80,8 bir piyasa kanıtı değil.
- Hücrelerde öğrenme yok: ağırlıklar sabit (1,8x + 0,65 komşu − 0,55 hasar).
- Fiyat kademesi, zaman, defter ve fiyat tepkisi yok.

**Değerli olan iki fikir:**

- Fiyat tepkisi (emilim): R_t = ΔP / saldırgan hacim.
- Her katman için ablasyon şartı.

İkisi de aşağıdaki tasarımın merkezinde.

## 2. Kademe hücresi (emir defterindeki doku)

Birleşik defterin her bp kutusu bir hücredir: satış 0–39 bp, alış 0–39 bp; 25 borsanın toplamı.

| Organel | Formül | Kaynak olay |
|---|---|---|
| Stok (zar içi) | q = o kutudaki bekleyen BTC | L2 derinlik |
| Tutunma (zar kalınlığı) | EW[1 − (iptal + dolum)/q_önceki] | iptal, dolum |
| Devir hızı | EW[(ekleme + iptal)/q] (1/sn) | ekleme, iptal |
| Gerçeklik (çekirdek parlaklığı) | EW[1 − hayalet/iptal] | hayalet = 2 sn içinde dolmadan çekilen |
| Tüketim | EW[dolum/sn] | işlemle eşlenen azalma |
| Yenilenme | EW[gizli likidite/sn] | dolduğu halde azalmayan seviye |
| Bağışıklık etiketi | gerçeklik < 0,35 ve devir > 2 → şüpheli | — |
| Etkin stok | q·(0,3 + 0,7·gerçeklik) | nöronlara giden derinlik |

## 3. Nöron hücresi (asistan): atom düzeyi

| Organel | Denklem | Ne işe yarar |
|---|---|---|
| **12 zar reseptörü** | o = L̂ⁿ/(1 + L̂ⁿ), L̂ = ligand / gürbüz ölçek; ρ' = (1−ρ)/10 − β·o·ρ (duyarsızlaşma); a = ρ·o·ifade | Ligandlar yalnız ölçülen olaylar: alış/satış saldırısı (işlem), kademe tüketimi (dolum), duvarlar (gerçeklik ağırlıklı derinlik), geri çekilme (hayalet olmayan iptal), yenilenme, hayalet gürültüsü, tasfiye |
| **İyon kanalları** | V* = (g↑ − g↓)/(g↑ + g↓ + gş + gL); τ dV/dt sürekli | Bölücü normalizasyon (Carandini & Heeger). Şant gş = 1,5·hayalet + 0,8·min(fazik↑, fazik↓) |
| **Fazik / tonik ayrımı** | Etkinlik G yalnız olay reseptörlerinden; duvarlar (stok) yalnız yönü etkiler | Durgun piyasada dolu defter "etkinlik" sayılmaz |
| **Mekanoreseptör** | λ = cov(ΔP, F)/var(F) (Kyle); A = 1 − ΔP·sgn(F)/\|λF\| | Akış gelir ama fiyat beklenen kadar gitmezse: emilim |
| **Kalsiyum** | dCa/dt = −Ca/τ_Ca + κ·V·G | Baskının sürekliliği |
| **Mitokondri** | ATP: üretim − (reseptör bakımı + etkinlik) + 0,5·ödül; ROS: olağan üstü hayalet + yanlış tahmin kaybı; hasar ROS > 0,3 iken birikir, ATP ile onarılır | Hasar p'yi 0,5'e doğru büzer: güvenilmez ortamda hücre alçakgönüllü olur |
| **Çekirdek (gen düzenleme)** | TF gürültü, TF trend, TF açlık → ifade: dolum reseptörü, derinlik reseptörü, kalsiyum kazancı, reseptör tavanı | Gürültülü ortamda gösterilen derinlik yerine gerçekleşen dolumlara güvenir |
| **Sinapslar** | Δw = η·kapı·(y − p)·iz; kapı = 0,5 + \|RPE\| ∈ [0,5; 2] | Sonuç H BTC hacim sonra gelir; şaşırtıcı sonuç öğrenmeyi açar |
| **Akson** | Durum (≥ 2 sn kararlı olmalı): BELİRSİZ (hasar > 0,6) → SAKİN (G/Ḡ < 0,45) → EMİLİM (A > 0,6 ve güçlü akış) → DENGE (\|V\| < 0,12) → YUKARI / AŞAĞI | Yapıştırılan tasarımdaki "SIDEWAYS"i denge / sakin / emilim olarak ayırır |

**Topluluk (8 nöron, farklı alıcı alanı ve ufuk):**

| Nöron | Alıcı alanı | Ufuk / özellik |
|---|---|---|
| Dokunuş | 0–2 bp | 10 BTC |
| Yakın | 0–5 bp | 20 BTC |
| Orta | 2–10 bp | 50 BTC |
| Derin | 10–40 bp | 200 BTC |
| Akış | yalnız işlem | — |
| Duvar | yalnız defter | — |
| Emilim | — | fiyat tepkisine odaklı |
| Bağışıklık | — | hayalete duyarlı |

## 4. Kanıtlar (testler)

1. İptal hiçbir zaman işlem sayılmaz: yalnız iptal olan akışta saldırgan akış ve dolum reseptörleri 0.
2. Aynı hücre dört koşulu ayrı durumlara koyar: düşük etkinlik → SAKİN; yüksek dengeli → DENGE; tek yönlü → YUKARI; yoğun alışa rağmen fiyat yerinde → EMİLİM.
3. Duyarsızlaşma: sürekli uyaranda ρ < 0,6; uyaran kalkınca geri döner.
4. Gürültü: olağan üstü hayalet maruziyeti gürültü TF'sini yükseltir, dolum reseptörünün ifadesi artar.
5. Sınırlar: uç, sıfır ve bozuk (NaN, sonsuz) girdiyle 3 000 adımda bütün değişkenler aralıkta kalır.

Testte bulunan ve düzeltilen tasarım hataları:

- Duvarlar (stok) etkinlik sayılıyordu; düşük etkinlik "sakin" olamıyordu.
- Olağan hayalet düzeyi (gerçek piyasada iptallerin ~%77'si) hücreyi "hasarlı" yapıyordu.
- Tahmin sürprizi ROS'u çok hızlı büyütüyordu.

## 5. Dürüst sınırlar

- Organel adları benzetmedir; her biri yukarıdaki denkleme ve ölçülen bir olaya karşılık gelir.
- Durumlar betimseldir. Önceki deneyde emir akışının yön öngörüsü yalnız ~1,5 saniye sürdü; bu hücrelerin öngörü gücü henüz ölçülmedi. Mikroskop her nöronun karnesini (ön-kayıtlı log-skor) gösterir.
- Kademe hücresi borsalar arası bp kutusudur. Tek tek emirler değil; "her emre bir hücre" için L3 akışı gerekir (Bitstamp, Lighter).
- Ablasyon yapıldı (§6). Sonuç: hiçbir organel ölçülebilir katkı vermiyor.

## 6. Ablasyon (gerçek kayıt üzerinde)

**Düzen**
- Kayıt: `kayit_2026-12-01T12-58-34` (45 dk, 27 borsa).
- `arastirma/orderflow/cerceve_uret.mjs` kaydı servisin aynı kodlarıyla (Kitap, Ayirici, cerceve) yeniden oynattı → 10 676 çerçeve.
- `arastirma/orderflow/ablasyon.mjs` her organeli `HUCRE.ayar` anahtarıyla tek tek kapatıp aynı çerçeveleri yeniden koşturdu. Sonuçlar: `arastirma/orderflow/sonuclar/ablasyon.json`.
- Hepsi geleceği görmeden ölçüldü; ilk %20 ısınma olarak atıldı.

**Ölçüler**
- **karne:** nöronun kendi ön-kayıtlı log-skoru (‰), kendi hacim ufkunda.
- **IC_öt:** tahmin ile ilk 20 BTC atıldıktan sonraki getirinin korelasyonu. Önceki deneyde görülen işlem→defter gecikmesi yapaylığını ayırır.
- **Durum bilgisi:** ortak ufuk 50 BTC (20 BTC ötelemeyle).
  - YUKARI/AŞAĞI sonrası yön işaretli getiri.
  - EMİLİM sonrası dönüş.
  - DENGE/SAKİN'de |getiri| ortalamaya oranı.

| Varyant | karne ‰ (8 nöron ort.) | IC_öt ort. |
|---|---|---|
| tam | 16.52 | −0.089 |
| gerçeklik yok | 16.80 | −0.087 |
| duyarsızlaşma yok | 17.23 | −0.073 |
| şant yok | 18.69 | −0.084 |
| mekanoreseptör yok | 17.38 | −0.092 |
| kalsiyum yok | 16.59 | −0.090 |
| mitokondri yok | 17.34 | −0.089 |
| gen ağı yok | 17.25 | −0.090 |
| öğrenme yok | 9.18 | −0.026 |
| **çıplak** (yalnız reseptör + sinaps öğrenmesi) | **26.57** | −0.058 |

| Durum (tam hücre) | zaman payı | sonraki getiri | okuma |
|---|---|---|---|
| YUKARI | %15 | −0,20 bp (t −1,0) | devam yok |
| AŞAĞI | %11 | +0,06 bp (t 0,3) | devam yok |
| EMİLİM | %0 | — | gerçek veride hiç oluşmadı |
| DENGE | %63 | \|r\| oranı 0,99 | sıradan oynaklık |
| SAKİN | %10 | \|r\| oranı 1,03 | daha sakin değil |

**Okuma**
1. **Hiçbir organel katkı vermiyor.**
   - Her organeli tek başına çıkarmak karneyi biraz artırıyor; hiçbiri düşürmüyor.
   - Hepsi birden çıkınca karne 16,5‰'den 26,6‰'ye çıkıyor.
   - Bu, organellerin bu veride yalnız gürültü eklediğini gösteriyor.
2. **Pozitif karne gerçek öngörü değil.**
   - Öteleme sonrası IC her varyantta ≤ 0.
   - Karneyi taşıyan, ilk ~20 BTC içindeki gecikme yapaylığı: uzlaşı medyanı hızlı borsaların bir adım gerisinde.
   - Öğrenme karneyi 9,2‰'den 16,5‰'ye çıkarıyor, ama IC_öt'yi −0,026'dan −0,089'a itiyor. Yani hücreler tam olarak bu yapaylığı öğreniyor.
3. **Durumlar bilgi taşımıyor.**
   - YUKARI'dan sonra fiyat yukarı gitmiyor; DENGE ve SAKİN oynaklığı ayırmıyor.
   - EMİLİM hiç tetiklenmedi.
4. **Tek tek nöronlarda bazı negatif IC_öt değerleri var.** Tam hücrede: Derin −0,25 (t −2,9), Duvar −0,11 (t −2,3), Orta ve Akış −0,10/−0,08 (t −2,0).
   - Bu, kısa dönüşe (ortalamaya dönüş) işaret edebilir.
   - Ama 8 nöron × 10 varyant içinde t ≈ 2–3 çoklu karşılaştırmada beklenebilir. Tek oturumdan sonuç çıkarılmaz.
5. **Sınır.** Tek 45 dakika, tek rejim; etkin örneklem küçük. Uzun kayıtta yinelenmeli.

**Karar ilkesi:** "Katkısı olmayan organel çıkarılır."
- Bu veriye göre öngörü yolunda organel kalmamalı.
- İki seçenek var:
  - (a) Organeller yalnız görselleştirmede betimsel gösterge olarak kalır; öngörü çıplak hücreden gelir.
  - (b) Hedef yeniden tanımlanır ve organeller ancak yeni hedefte katkı gösterirse geri gelir. Örnek hedef: yön yerine oynaklık rejimi ya da likidite çekilmesi.
