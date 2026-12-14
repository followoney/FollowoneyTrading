# TimesFM-fin sınaması (BTC tahmin motoru adayı)

Tarih: 2026-12-01.

**Kısa sonuç:** TimesFM-fin, BTC'de basit tabanlardan (rastgele yürüyüş, AR(1)) tutarlı biçimde daha iyi değil.
- Yön isabeti her aralıkta %50 ± 1 standart hata içinde.
- Hata (MSE) her yerde rastgele yürüyüşten kötü.
- Birkaç küçük pozitif IC var, ama hiçbiri 4 aralık × 3 ufuk × 4 yöntem içinde çoklu karşılaştırmaya dayanacak güçte değil.

Tahmin motoru olarak eklenmesini önermiyorum.

## 1. Ne denendi

- **Model:** `pfnet/timesfm-1.0-200m-fin`. Google TimesFM 1.0 (200M parametre, 20 katman) üzerine Preferred Networks'ün finans verisiyle ince ayarı.
  - Bağlam 512, ufuk 128.
  - Hugging Face'e yüklenme tarihi: 2024-08-02.
- **Lisans:** CC BY-NC-SA 4.0. Yalnız ticari olmayan kullanım.
- **Kod çözücü:** Google'ın resmî `pytorch_patched_decoder.py` dosyası (timesfm 1.3.0, Apache-2.0) → `veri/timesfm/tfm_kod/`.

## 2. Kurulum (Windows) ve ağırlık dönüşümü

Resmî JAX yolu (`timesfm[pax]`) `lingvo` paketini ister. lingvo'nun Windows sürümü yok, bu yüzden PyTorch yolu kullanıldı.

| Adım | Ne | Dosya |
|---|---|---|
| Ortam | Python 3.10.11 + torch 2.14.1 (CPU) + numpy | `veri/timesfm/venv` |
| İndirme | Denetim noktası tek bir flax-msgpack dosyası (1,63 GB). Yalnız model parametreleri akıştan okundu: 814,3 MB, 333 yaprak. Optimizer durumu indirilmedi. | `agirlik_indir.py` → `veri/timesfm/agirlik/timesfm_fin_params.npz` |
| Bütünlük | Her yaprağın şekli ve türü Hugging Face metadata ağacıyla tek tek eşleşti; eğitim adımı 6101 = denetim noktası adı | `agirlik_indir.py` |
| Dönüşüm | paxml adları → PyTorch adları (q/k/v birleştirme, çıkış izdüşümü, normalizasyon ölçeği) | `model.py` |

**Dönüşüm doğrulaması.** Tek belirsizlik, praxis normalizasyon ölçeğinin γ mı (1+γ) mı olduğuydu. Dört kombinasyon sentetik serilerde denendi; BTC verisine bakılmadı. Değer olarak MSE / naif son-değer verildi.

| RmsNorm | LayerNorm | sinüs | eğilim | sinüs+eğilim |
|---|---|---|---|---|
| γ | γ | 32,5 | 137,9 | 11,5 |
| **γ** | **1+γ** | **0,002** | **0,161** | **0,010** |
| 1+γ | γ | 19,1 | 152,0 | 19,0 |
| 1+γ | 1+γ | 0,18 | 11,8 | 0,27 |

Doğru dönüşüm kolay serileri neredeyse kusursuz sürdürüyor. Ağırlık istatistikleri de bunu destekliyor: RmsNorm ölçeği ortalaması 1,08 (doğrudan γ), LayerNorm ölçeği ortalaması 0,00 (1+γ kuralı).

## 3. Yöntem (`sinama.py`)

- **Veri:** Binance vadeli BTCUSDT kapanışları, herkese açık REST. Önbellek `veri/timesfm/`.
- **Tahmin kurulumu:**
  - Her başlangıçta bağlam = son 512 log kapanış (son değer çıkarılır).
  - Hedef = h mum sonraki log getiri.
  - Başlangıçlar h aralıklı, yani çakışmasız.
- **Sızıntı önlemi:** yalnız 2024-08-05'ten sonraki başlangıçlar değerlendirilir (model yayımından sonrası). Bu tarihten önceki veri ince ayar verisinde olabilir.
- **Yöntemler:**
  - rastgele yürüyüş (tahmin 0);
  - AR(1) (her bağlamda yeniden kestirilir);
  - momentum (son 16 mumun eğimi);
  - TimesFM-fin ortalama çıktısı;
  - TimesFM-fin %50 niceliği (medyan).
- **Ölçüler:**
  - yön isabeti ± SE;
  - IC = corr(tahmin, gerçek) ± SE;
  - MSE / rastgele yürüyüş MSE;
  - basit işaret pozisyonunun yıllık Sharpe'ı: pozisyon değişiminde taraf başına 4 bp maliyet düşülür.
- Sharpe yalnız karşılaştırma ölçüsüdür, strateji önerisi değildir.

## 4. Sonuçlar (yalnız yayım sonrası veri; `sonuclar/sinama_*.json`)

IC'nin SE'si yaklaşık 1/√n'dir: h=1'de ±0,014, h=4'te ±0,027, h=16'da ±0,055.

### 1 saat (2026-04-17 → 2026-12-01)

| h | yöntem | isabet | IC | MSE/RY | Sharpe (net) |
|---|---|---|---|---|---|
| 1 | AR(1) | 0,516 | 0,017 | 1,004 | 0,08 |
| 1 | TimesFM-fin | 0,512 | 0,028 | 1,685 | 0,26 |
| 1 | TimesFM-fin medyan | 0,510 | 0,029 | 1,649 | −0,11 |
| 4 | AR(1) | 0,508 | 0,045 | 1,004 | 2,15 |
| 4 | TimesFM-fin | 0,509 | 0,052 | 1,173 | 0,28 |
| 16 | AR(1) | 0,544 | 0,089 | 1,012 | 2,71 |
| 16 | TimesFM-fin | 0,500 | 0,024 | 1,087 | −0,49 |

### 4 saat (2024-08-05 → 2026-12-01)

| h | yöntem | isabet | IC | MSE/RY | Sharpe (net) |
|---|---|---|---|---|---|
| 1 | AR(1) | 0,495 | −0,012 | 1,010 | −1,60 |
| 1 | TimesFM-fin | 0,494 | 0,007 | 1,600 | −0,10 |
| 4 | AR(1) | 0,501 | −0,015 | 1,013 | −0,07 |
| 4 | TimesFM-fin | 0,490 | 0,037 | 1,145 | 0,16 |
| 4 | TimesFM-fin medyan | 0,503 | 0,048 | 1,128 | 0,41 |
| 16 | AR(1) | 0,475 | −0,020 | 1,045 | −0,29 |
| 16 | TimesFM-fin | 0,500 | 0,084 | 1,042 | 0,66 |

### 15 dakika (2026-10-05 → 2026-12-01)

| h | yöntem | isabet | IC | MSE/RY | Sharpe (net) |
|---|---|---|---|---|---|
| 1 | AR(1) | 0,506 | −0,016 | 1,006 | −18,5 |
| 1 | TimesFM-fin | 0,502 | −0,004 | 1,523 | −6,5 |
| 4 | AR(1) | 0,515 | −0,051 | 1,010 | −2,6 |
| 4 | TimesFM-fin | 0,508 | 0,017 | 1,123 | −1,7 |
| 16 | AR(1) | 0,523 | −0,051 | 1,022 | 1,0 |
| 16 | TimesFM-fin | 0,523 | 0,030 | 1,061 | 0,1 |

### 1 gün (2024-08-05 → 2026-12-01; örneklem küçük)

| h | yöntem | isabet | IC | MSE/RY | Sharpe (net) |
|---|---|---|---|---|---|
| 1 | AR(1) | 0,511 | 0,007 | 1,006 | 0,26 |
| 1 | TimesFM-fin | 0,498 | 0,031 | 1,592 | 0,34 |
| 4 (n=212) | AR(1) | 0,547 | 0,077 | 0,999 | 0,73 |
| 4 (n=212) | TimesFM-fin | 0,571 | 0,093 | 1,161 | 0,67 |
| 4 (n=212) | TimesFM-fin medyan | 0,561 | 0,104 | 1,158 | 1,00 |
| 16 (n=53) | AR(1) | 0,528 | 0,151 | 0,996 | 0,37 |
| 16 (n=53) | TimesFM-fin | 0,472 | 0,180 | 1,008 | 0,10 |

Momentum her aralıkta MSE'de en kötü (MSE/RY 1,05–2,2); isabeti çoğunlukla %50'nin altında.

## 5. Okuma

1. **Yön:** TimesFM-fin isabeti 0,472–0,571 arasında.
   - %50'den en uzak değer, günlük h=4'te 0,571 ± 0,034 (2,1 SE, n=212). AR(1) aynı yerde 0,547.
   - Saatlik, 4 saatlik ve 15 dakikalık aralıklarda (n = 340–5 500) en çok 1,7 SE.
   - Yön bilgisi gösterilemiyor.
2. **Hata:** MSE/RY her yerde > 1; h=1'de 1,5–1,7.
   - Model getiriyi sıfıra yakın tahmin etmek yerine, bağlamdaki desenleri sürdüren büyük hareketler öngörüyor.
   - Bu yüzden düz rastgele yürüyüşten daha çok yanılıyor.
3. **IC:** en büyük t değerleri 1s h=1'de 0,028 (t ≈ 2,0), 4s h=16'da 0,084 (t ≈ 1,5) ve 1g h=4'te 0,093 (t ≈ 1,3).
   - 48 kıyas içinde t ≈ 2 rastlantıyla beklenir.
   - Aynı model diğer aralıklarda ≈ 0 veriyor; tutarlılık yok.
4. **Sharpe:** işaretleri aralıktan aralığa değişiyor; maliyet sonrası anlamlı ve tutarlı pozitif bir değer yok.
   - AR(1) 1 saatte 2,15 ve 2,71 gösteriyor, ama 4 saatte negatif. Bu, tek dönemin rejimine bağlı.
5. **PFN'in bildirdiği sonuçlar** (ör. kripto günlük Sharpe 0,26, AR(1) 0,17) farklı bir kurguda: çok varlık, kendi değerlendirme dönemleri. Doğrudan kıyaslanamaz. Bu sınama tek varlıkta (BTC), yalnız yayım sonrası veride yapıldı.

## 6. Sınırlar

- Tek varlık. 15 dakikalık pencere yalnız 2 ay.
- `freq = 0` (yüksek frekans) kullanıldı. TimesFM'in kuralına göre saatlik ve günlük veri için doğrusu bu.
- BTC üzerine ek ince ayar yapılmadı. İnce ayar, sızıntısız ayrı bir doğrulama dönemi gerektirir.
- Dönüşüm Google'ın JAX çıktısıyla bit düzeyinde karşılaştırılmadı (Windows'ta JAX yolu yok). Sentetik sınama dönüşümün işlevsel olarak doğru olduğunu gösteriyor.

## 7. Çalıştırma

```
veri/timesfm/venv/Scripts/python.exe -I arastirma/timesfm/model.py                                   # dönüşüm öz sınaması
veri/timesfm/venv/Scripts/python.exe -I arastirma/timesfm/sinama.py --aralik 1h --bar 6000 --timesfm  # BTC kıyası
python -I arastirma/timesfm/agirlik_indir.py                                                          # ağırlıkları yeniden indir (814 MB)
```

`veri/` git dışında tutulur. Yeni bir makinede yeniden kurulum:
1. Python 3.10 venv + `torch` (CPU) + `numpy`.
2. `timesfm==1.3.0` wheel'inden `timesfm/pytorch_patched_decoder.py` → `veri/timesfm/tfm_kod/`.
3. `agirlik_indir.py`.

Disk: venv 673 MB, ağırlık 814 MB.
