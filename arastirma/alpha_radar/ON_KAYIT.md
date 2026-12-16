# Alpha Radar · Ön kayıt

**Tarih:** 2026-12-16 ≈ 21:40 UTC. Bu dosya, aşağıdaki kodla hiçbir doğrulama ya da sınav ölçümü yapılmadan önce işlendi (commit).
O ana kadar bakılanlar: veri envanteri (coin ve mum sayıları) ve 28 coinlik bir duman testi (yalnız "kod çalışıyor mu"; isabet
ölçülmedi). Sonradan yapılan her değişiklik bu dosyanın sonundaki "Değişiklikler" bölümüne eklenir; hiçbir satır silinmez.

## Kod parmak izleri (`kod`, sha256'nın ilk 16 hanesi)

| Dosya | İz |
| --- | --- |
| `tarama/radar_primitif.mjs` | `830f217619158277` |
| `tarama/alpha_evren.mjs` | `01c4ecf4631e1ddc` |
| `arastirma/alpha_radar/ozellik.mjs` | `220ba6ff94e068be` |
| `arastirma/alpha_radar/ogren.mjs` | `f572c1637a49029b` |
| `arastirma/alpha_radar/sinav_motoru.mjs` | `e4455a03460337a1` |
| `tarama/dipten_oz.mjs` (değişmedi; mühürlerdeki iz) | `e22f46cdd5620ef8` |

## Veri ve bilinen sınırlar

- Alpha mumları: `veri_alpha.mjs`, 2026-12-16 19:00 UTC'ye kadar; 690 coin, 547'sinin mumu var, en eski mum 2025-04-10.
- Vadeli mum ve fonlama: `veri_patlama_arsiv.mjs` ile `data.binance.vision` arşivinden (fapi bu konumdan kapalı). Kontrat listesi
  `veri_liste_arsiv.mjs` ile arşiv dizininden türetildi: **yaklaşık** liste (Meme ve sektör etiketi yok, `bas` = ilk mum).
- Sonuç: mühürlü v2 / v3 (A4) / PRO modelleri bu ortamda **birebir yeniden üretilemiyor** (sektör ve Meme izleri eksik). Kıyas tabanları:
  K1 kuralı (tanımı etiketsiz kurulabiliyor, birebir) ve `M0` (v3 ailesinin aktarılabilir izlerle yeniden öğrenilmiş hali).
  A4 ve PRO-A için proje sahibinin bildirdiği sayılar "bildirilen" notuyla yan yana yazılır.
- Alpha coininin vadeli kontratla eşleşmesi sembol adıyla yapılıyor (aynı adlı farklı coin riski var; rapora yazılır).

## Evren, parçalar, etiket

- Evren saati: `dipten_oz.mjs` "dipte bekleyen" tanımı, değiştirilmeden (≥ 14 günlük, kapanış ≤ 1,25 × 30 günlük dip, 72 s getiri ≤ +%15).
- **Z** (zincir üstü): coin adı vadeli listesinde olmayan Alpha coinleri, `veri/alpha` mumları. **V** (vadeli): Alpha coininin USDT-M
  kontratı, `veri/patlama` mumları; saat ancak coinin Alpha listelenme anından sonra sayılır.
- Kapalı coinler evrende. Verisi biten coinde son 14 günün etiketi eldeki mumlarla kapatılır ve `eksik` işaretlenir.
- Asıl hedef `y`: 14 günde en yüksek ≥ 2 × kapanış. Yan yana: `y7` (7 g ×1,5), `yk` (14 g kapanışla ×2), `dd` (düşen bıçak:
  +%50'den önce −%30), `E` (+%100 / −%30 / 14 gün, maliyet %0,3), `E1` (aynısı, 1 saat gecikmeli giriş), `ates` (ilk +%20 kapanışa saat).
- Soğuma: aynı coinde kural başına 7 gün.

## Dönemler ve ayrılmış coinler

| Ad | Aralık (UTC) | Kullanım |
| --- | --- | --- |
| öğrenme | ≤ 2025-12-17 | parametre ve ağırlık kestirimi |
| doğrulama | 2026-01-01 → 2026-05-17 | seçim |
| ikinci bakış | 2026-06-01 → 2026-11-15 | önceki sınavlarda kullanılmış dönem; yalnız en sonda, "ikinci bakış" notuyla |
| taze | 2026-11-16 → son tam etiketli saat | yalnız en sonda |

**Ayrılmış coinler:** `sha256("alpha-radar-v1|" + anahtar)` ilk 4 baytı mod 100 < 30 (Z'de anahtar = Alpha kimliği, V'de coin adı).
Listede: Z 409 coinin 120'si, V 272 kontratın 70'i. Ayrılmış coinler öğrenmeye, doğrulamaya, parametre kestirimine (SPRT kayması,
şablonlar, HMM) ve ölçek hesaplarına **girmez**; yalnız tek sınavda kullanılır. (Kesit ve Hawkes bağlamı, canlıda da olacağı gibi,
o saatte var olan bütün coinlerden hesaplanır; bu etiket taşımaz.)

## Denemeler (sayılır; bütçe 600 yapılandırma)

| Kod | Ne | Izgara | Sayı (Z + V) |
| --- | --- | --- | --- |
| D1 | Tek iz taraması: her `TABAN`, `VADELI`, `YENI` izinin AUC'si (öğrenme, doğrulama) | 76 iz (V'de 81) | 157 |
| D2 | CFAR ↔ sabit eşik: `tepe90 ≤ 0,25 ∧ X ≥ α` ve yalnız `X ≥ α`; X ∈ {cfarCA72, cfarOS72, cfarGO72, cfarSO72, kesitZ72}, α = Φ⁻¹(1−Pfa), Pfa ∈ {0,10; 0,05; 0,01} | 30 | 60 |
| D3 | M-of-N ROC: `mon{24,72,168}_{15,25} ≥ M/N`, M/N ∈ {0,1; 0,2; 0,3; 0,5} | 24 | 48 |
| D4 | SPRT: `sprtLam ≥ A`; son tespitten bu yana ≤ {24, 72, 168} saat | 4 | 8 |
| D5 | HMM: her durum için süzgeç olasılığı ≥ 0,5 | 5 | 10 |
| D6 | Uyumlu süzgeç: `mfOrt`, `mfEnb`, `mfFark` ≥ öğrenme %95 yüzdeliği | 3 | 6 |
| D7 | Hawkes sıcak dönem: K1'in isabeti `dalOran` ≥ öğrenme medyanı iken / değilken | 1 | 2 |
| D8 | Belirsizlik: `cfarOS{6,24,72,168,336}` AUC'si ve üst %5'in ateşe saat medyanı | 5 | 10 |
| D9 | Lojistik modeller (L2, λ ∈ {1, 5, 20}): M0 = TABAN; M1 = TABAN + YENI; M2 = M1 − VMŞ (`mf*`, `hmm*`); V'de ayrıca M3 = M1 + VADELI; aktarım MA = V'de öğrenilen M1, Z'de ölçülür | 3×3 + 4×3 + 3 | 24 |
| D10 | Birleşimler: B1 = `kesitZ72 ≥ α ∧ mon72_15 ≥ m` (α ∈ {1,28; 1,645; 2,326}, m ∈ {0,2; 0,3; 0,5}); B2 = B1 ∧ HMM(d*) ≥ 0,5 (d* = D5'te öğrenmede en yüksek isabetli durum); B3 = B2 ∧ kendi grubunun `hk…72`'si ≥ öğrenme medyanı; B4 (yalnız V) = B3 ∧ `fonMin7g` ≤ öğrenme %20 yüzdeliği | 27 + 36 | 63 |
| D11 | Sağlamlık: seçilen adayın eşikleri ±%20 | ≤ 12 | 24 |
| | **Toplam** | | **≈ 412** |

Model kurallarının eşiği: öğrenme dönemi (ayrılmamış coinler) puanlarının %99 / %99,5 / %99,9 yüzdeliği ("üst %1 / %0,5 / %0,1").

Çoklu test: D1'de her izin doğrulama AUC'si için coin bloklu önyükleme (200 tekrar) ile p; bütün izler üzerinde Benjamini–Hochberg
q = 0,10. D2–D10 kuralları için dört boş model (aynı saat rastgele coin, aynı coin rastgele saat, aynı likidite × oynaklık kesiti,
hafta içi etiket karıştırma; 300'er tekrar) ve BH. Seçilen aday için ayrıca: en iyi 5 olay çıkarılınca sonuç, çeyrek ve BTC rejimi dilimleri,
likidite üçte birlikleri, 1 saat gecikme (`E1`), ek maliyet senaryoları.

## Aday seçimi (yalnız doğrulama, ayrılmamış coinler)

Her parça için **bir** aday (ADAY-Z, ADAY-V): D9 ve D10 kuralları arasında, doğrulamada ≥ 40 sinyali olan ve bıçak oranı K1'inkinden
en çok 5 puan yüksek olanlar içinde ×2 oranı ÷ taban (`kat`) en yüksek olan. Koşulu sağlayan yoksa aday K1'in kendisidir ve
hüküm "iyileştirme bulunamadı" olur. Aday dondurulduktan sonra değiştirilmez.

## Tek sınav ve hipotezler

Sınav kümeleri: **S-A** = ayrılmış coinler, 2026-01-01 → son (asıl); **S-B** = taze dönem, bütün coinler; **S-C** = ikinci bakış,
ayrılmamış coinler (bilgi için). Hipotezler S-A'da, her parça için ayrı karara bağlanır:

- **H1 (tespit):** ADAY'ın ×2 oranı ≥ 2,5 × S-A tabanı (Z; K1'in mühürlü eşiği) / ≥ 4 × taban (V; PRO'nun mühürlü eşiği).
- **H2 (K1'den iyi):** ADAY'ın `kat` değeri, aynı kümede K1'inkinden büyük.
- **H3 (bıçak):** ADAY'ın düşen bıçak oranı ≤ K1'inki.
- **H4 (kâr):** `E` ortalaması > 0 VE haftaya öbekli t ≥ 2.
- **H5 (aktarım, yalnız Z):** MA (V'de öğrenilmiş, Z'yi hiç görmemiş) üst %1 kuralının ×2 oranı ≥ 2 × taban.
- **H6 (boş modeller):** "aynı saat rastgele coin" ve "aynı coin rastgele saat" için p < 0,05.

**Hüküm kuralı:** "İyileştirme var" yalnız H1 ∧ H2 ∧ H6 birlikte sağlanırsa yazılır; "kâr" yalnız H4 sağlanırsa. S-A'da ADAY < 30
sinyal verirse hüküm "örnek yetersiz"dir. Erkenlik (`ates` medyanı) raporlanır ama hipotez değildir (ölçünün yönü belgede iki
biçimde okunabiliyor). Beklentim: H1 ve H2 için orta, H4 için düşük (önceki bütün kâr hipotezleri geçmedi).

## V parçası ek izleri (koşullu)

Açık pozisyon ve likidasyon haritası izleri (`data.binance.vision` günlük `metrics`) ancak indirme tamamlanırsa D1'e ve V modellerine
eklenir; eklenirse "Değişiklikler"e yazılır ve deneme sayısına katılır.

## Değişiklikler

Aşağıdakilerin hepsi **tek sınavdan önce**, ayrılmış coinlere ve doğrulama sonrasındaki dönemlere hiç bakılmadan yazıldı.

1. **Saat düzeltmesi.** Baştaki "≈ 21:40 UTC" tahminiydi; ön kaydın gerçek zamanı commit damgasıdır (`a60295f`, 2026-12-16 ≈ 20:50 UTC).
2. **BTC verisi hatası ve yeniden koşu.** İlk D1–D10 koşusunda `BTCUSDT_1h.bin` yalnız son 120 günü içeriyordu (arşiv betiğinin deneme
   dosyası üstüne artımlı yazılmıştı); bu yüzden `btc72` ve `btcTepe30` izleri 2026-08'den önce sabit 0 idi. BTC 730 gün olarak yeniden
   indirildi, izler yeniden üretildi ve D1–D10 **baştan** koşuldu. İlk koşunun çıktıları geçersizdir ve üzerine yazıldı. İlk koşuda
   görülen: Z'de ön kayıtlı seçim kuralı yine K1'i veriyordu; V'de aday M2-λ1 üst %0,5 idi (kat 2,01×), düzeltmeden sonra M0-λ1 üst %0,5 oldu.
3. **İkincil adaylar.** Z'de ön kayıtlı seçim kuralı (bıçak oranı K1'inkinden en çok 5 puan yüksek) bütün modelleri eledi ve ADAY-Z = K1
   kaldı; oysa modellerin doğrulamadaki `kat` ve `E` değerleri K1'den belirgin yüksek, bıçak oranları da yüksek. Bu bilgiyi kaybetmemek
   için iki ikincil aday eklendi; **asıl hüküm kuralı değişmedi** (ADAY-Z = K1 olduğu için asıl hüküm "ön kayıtlı ölçütle iyileştirme
   bulunamadı"dır). İkincil adaylar ayrıca, "ikincil" etiketiyle raporlanır:
   - ADAY2 = bıçak kısıtı olmadan, doğrulamada ≥ 40 sinyalle en yüksek `kat` (Z: `M0-λ1 üst %0,5`; V'de asıl adayla aynı olduğu için yok).
   - ADAY3 = en yalın model, `M0-λ5 üst %1` (Z ve V).
   İkincil adaylara da H1, H2, H4, H6 uygulanır; H3'ün (bıçak) geçmemesi beklenir. S-A'da parça başına üç kurala bakıldığı için
   boş model p-değerleri 3 ile çarpılarak (Bonferroni) okunur.
4. **D11** `sinav.mjs dogrulama` içinde koşuldu (aday başına eşik ±%20: 2–4 yapılandırma). Toplam deneme: 388 + 18 = 406 (bütçe 600).
5. **V ek izleri denenmedi.** Günlük `metrics` arşivi indirilmedi (≈ 136 bin dosya); açık pozisyon ve likidasyon haritası izleri bu turda
   yok. `likidasyonHaritasi` primitifi yazıldı ve birim testi var, ama gerçek veride sınanmadı. Squeeze ailesi fonlama izleriyle sınırlı.
6. **Dondurulan adaylar** (`sonuc/aday.json`, model ağırlıkları ve eşikler içinde): Z: ADAY = K1 · ADAY2 = M0-λ1 üst %0,5 ·
   ADAY3 = M0-λ5 üst %1 · MA = MA-λ20 üst %1. V: ADAY = M0-λ1 üst %0,5 · ADAY3 = M0-λ5 üst %1.
   Kod izleri: `deney.mjs` `709483509078433f` · `sinav.mjs` `cb0a335242cabc61` · `sonuc/aday.json` `08684b941fcef76f`.

Aşağıdakiler **tek sınavdan sonra** yazıldı.

7. **Tek sınav** 2026-12-16 21:32 UTC'de bir kez koşuldu (`sonuc/sinav_kayit.json`, koşu no 1; commit `62c4957`). Sonuç ve hipotez
   kararları `RAPOR.md` bölüm 5.7'de. Asıl hüküm: Z'de aday K1'in kendisi olduğu için "ön kayıtlı ölçütle iyileştirme bulunamadı";
   V'de H4 ve H6 geçmedi.
8. **Saat düzeltmesi (madde 1'e ek).** Ön kayıt commit'inin (`a60295f`) damgası 2026-12-16 21:03 UTC'dir; madde 1'deki "≈ 20:50" yanlıştı.
9. **Sınav sonrası betimleme: hacim alt sınırı.** Sınavdan sonra, sinyallerin günlük hacim alt sınırına göre dökümüne bakıldı
   (`hacim_tabani.mjs`, `sonuc/hacim_tabani.txt`). Bu ön kayıtlı değildi, seçim için kullanılmadı ve hiçbir adayı değiştirmedi; yalnız
   "alınabilir mi" sorusunu yanıtlamak için raporlandı (RAPOR.md bölüm 5.4). Gölge defter önerisine hacim süzgeci **eklenmedi**,
   çünkü eklemek sınav verisine bakarak kural değiştirmek olurdu; defter kayıtlarında hacim ayrıca okunabilir.
10. **Öneri ve gölge defter** (`belgeler/muhurler/on_kayit_v5_oneri.json`, `tarama/ileri_alpha_radar.mjs`) sınavdan sonra yazıldı.
    Önerideki AR-M kuralı `sonuc/aday.json`'daki Z3 modelinin aynısıdır (testi var). Mühürlenmemiştir.
