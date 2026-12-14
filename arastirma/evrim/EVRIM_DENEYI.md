# Hücre evrimi: Avida + Tierra

Tarih: 2026-12-02.

Hücreler aynen kaldı: `aggr/hucre/hucre.js`, bütün organeller açık. Evrim katmanı (`aggr/hucre/evrim.js`) onları bir popülasyon yapar ve doğal seçilime sokar.

## 1. Kurallar

**Tierra (yer ve ekonomi)**
- En çok 64 hücre yaşar.
- Her tahmin enerji harcar (0,0015 bit).
- Enerjisi biten ölür.
- Enerjisi 2'ye ulaşan bölünür. Çocuk, ebeveynin fizyolojisinin kopyası ve mutasyonlu genomla doğar.
  - Değişen genler: alıcı alan, ufuk, zaman sabitleri, öğrenme/unutma hızı.
  - Çocuk %5 olasılıkla başka göreve geçer.
- Yer dolunca en az enerjili hücre biçilir.
- 16'nın altına düşülürse göçmen gelir.

**Avida (enerji nereden gelir)**
- Enerji yalnız doğrulanabilir görevden gelir: sonucu defterin kendisinden kesin ölçülen bir olay.
- Ödül = tabana göre bilgi kazancı: log₂(p_gerçekleşen / taban_gerçekleşen).
- Taban, o olayın son dönemdeki görülme sıklığıdır. Güçlü bir tabandır: oynaklık kümelenmesi gibi sürekliliği zaten içerir.

| Görev | Soru (20 BTC ötelemeden sonra, hücrenin ufku H içinde) |
|---|---|
| yön | Fiyat yükselir mi? |
| oynaklık | \|Δfiyat\| hücrenin geçmiş medyanından büyük mü? |
| hız | Sonraki H BTC işlem medyandan kısa sürede mi gelir? |
| çekilme | Alıcı alandaki etkin derinlik %20'den çok azalır mı? |

**Geleceğe bakış yok**
- Tahmin, yapıldığı an kaydedilir.
- Etiket, ancak hacim pencerenin sonuna ulaşınca hesaplanır.
- Medyan eşikler ve taban, etiketten sonra güncellenir.
- 20 BTC öteleme, bilinen uzlaşı gecikmesi yapaylığını atar.
- Akış kesintisinde bekleyen tahminler puanlanmadan silinir.

**Öğrenme (görev sinapsları)**
- Unutmalı sırt regresyonu kullanılır: az kanıtla tahmin ≈ taban, kanıt biriktikçe sapar.
- Unutma hızı bir gendir.

## 2. Testler

`node --test testler/evrim.test.mjs`, 6/6 geçti. Sentetik dünyada:
- genom sınırları korunuyor;
- pencereler tahminden sonra başlıyor;
- seçilim popülasyonu sınırda tutuyor;
- öğrenilebilir oynaklık pozitif bilgi kazancı veriyor;
- rastgele yön ≈ 0, kayıpsız;
- karışık seçilim gerçek ödülden kopuk;
- takas (adil şans kontrolü) seçilim ödülü, gerçek ödüllerle aynı dağılımda ama hücrenin kendi becerisinden kopuk.

Testlerin yakaladığı üç tasarım hatası:
1. Medyan eşik hızlı uyuyordu. Görev "son birkaç saniyeden oynak mı" sorusuna dönüşüyordu; bu soru tanım gereği öğrenilemez.
2. Ölçeksiz SGD, gürültü görevinde −0,07 bit kaybettiriyordu.
3. Popülasyon sınırı en az sınırının altına düşerse biçici ile göçmen kuralı birbirini döndürüyordu.

## 3. Kontrollü deney, 2. sürüm: adil şans kontrolüyle (`deney.mjs`, 45 dk gerçek kayıt, 5 tohum)

Dört popülasyon aynı başlangıç genomlarıyla kuruldu (aynı tohum = aynı başlangıç):

| Kip | Seçilim ödülü |
|---|---|
| **evrim** | Hücrenin kendi gerçek ödülü |
| **takas** (adil şans kontrolü) | Popülasyonun son 2 000 gerçek ödülünden rastgele biri. Ödül dağılımı ve ortalaması aynı, ama hücrenin kendi becerisinden tamamen kopuk. Testte kendi ödülüyle ilişkisi \|r\| < 0,1. |
| **seçilimsiz** | Yok. Aynı öğrenme, doğum ve ölüm yok. |
| **karışık** (eski, yanlı kontrol) | Rastgele etiket. Beklenen ödül KL kadar negatif, popülasyon hep çöküyor. |

Ölçü hepsinde aynı: gerçek etiketlere göre bit/tahmin, kaydın ikinci yarısı, 5 tohumun ortalaması.

| | yön | oynaklık | hız | çekilme | hepsi | son çekilme payı |
|---|---|---|---|---|---|---|
| evrim | −0,067 | −0,033 | −0,017 | +0,039 | **+0,016** | **%67–97** |
| takas | −0,027 | −0,025 | +0,010 | +0,035 | −0,003 | %23–37 |
| seçilimsiz | −0,015 | −0,014 | +0,010 | +0,016 | +0,001 | %22–34 |
| karışık | −0,037 | −0,016 | −0,020 | −0,002 | −0,014 | %12–50 |

Eşleşmiş karşılaştırma (aynı tohum, fark tohum tohum):

| Karşılaştırma | fark (bit/tahmin) | t (5 tohum) | pozitif tohum |
|---|---|---|---|
| evrim − takas, hepsi | +0,018 | 1,8 | 3/5 |
| evrim − takas, **çekilme içinde** | **+0,004** | **0,5** | 4/5 |
| evrim − takas, hız içinde | −0,027 | −2,4 | 0/5 |
| takas − seçilimsiz, çekilme içinde | +0,019 | 1,8 | 4/5 |

Popülasyonun ≥ %80'inin tek göreve yakınsaması: evrim 3/5 tohum, takas 0/5, seçilimsiz 0/5, karışık 0/5.

## 4. Okuma (düzeltilmiş)

1. **Evrimin sağlam etkisi görev seçimi.**
   - Beş tohumun hepsinde popülasyon çekilme görevine kaydı (%67–97); kontrollerde %22–50.
   - Seçilim, hangi sorunun bu veride cevaplanabildiğini buluyor ve yön ile oynaklığı bırakıyor. Avida'daki "ödüllendirilen görevi yapan çoğalır" davranışının karşılığı.
2. **Görevin içinde evrim şanstan iyi değil.**
   - Çekilme hücrelerinin becerisi evrimde +0,039, şansla seçilen popülasyonda +0,035 (t 0,5).
   - İlk sürümdeki "evrim beceriyi ~3 katına çıkardı" yorumu, yanlı karışık kontrole ve 3 tohuma dayanıyordu; adil kontrolle **geçersiz**.
   - Tohum 2 ve 3'teki +0,08, şansla seçilen popülasyonda da görüldü (+0,055 / +0,068).
3. **Genel kazanç küçük ve henüz anlamlı değil:** evrim − takas = +0,018 bit, t 1,8, 5 tohumdan 3'ünde pozitif. Bu kazancın kaynağı görev karışımı: daha çok hücre öğrenilebilir göreve geçiyor.
4. **Açıklanamayan bulgu:** Şansla seçilim bile çekilme becerisini seçilimsizden yüksek gösteriyor (+0,019, t 1,8). Olası sebepler:
   - doğum/ölüm döngüsünde kalıtılan öğrenme istatistikleri;
   - küçülen popülasyonun bileşimi.

   Henüz incelenmedi.
5. **Hız:** Evrimde zayıf kaldı (−0,017; seçilimsizde +0,010). Hücreler çekilmeye kaçarken hız kolonisi küçük ve genç kaldı.

## 5. Sınırlar ve sonraki adım

- **Tek kayıt:** 45 dakika, tek piyasa rejimi; 5 tohum az. Uzun ufuklu çekilme pencereleri üst üste biniyor, bağımsız pencere sayısı az (ikinci yarıda ≈ 120). Canlı evrim servisi saatler boyunca ölçüyor; asıl sınav orada.
- **Görev içi seçilim zayıf.** Sebebi ekonomide olabilir: ödül gürültüsü, hücreler arası beceri farkından büyük; seçilim şansı ayıklayamıyor. Denenebilecekler:
  - ödülü daha uzun dönemde biriktirmek, yani bölünme için daha yüksek eşik;
  - daha büyük popülasyon;
  - ebeveyn seçiminde turnuva.

  Her biri yine takas kontrolüne karşı ölçülmeli.
- **Neden çekilme öğrenilebilir, bilinmiyor:** Evrilmiş hücrelerin sinaps katsayıları canlı ekranda görülüyor; hangi organel sinyalinin taşıdığı incelenecek.
- **Maliyet:** İlk denemedeki 0,02 bit/tahmin ulaşılabilir becerinin üstündeydi; herkes ölüyordu (`sonuclar/deney_1_maliyet002.json`). Maliyet sonuca bakılarak değil, önceden konmuş bir kuralla 0,0015'e indirildi: becerisiz hücre olağan hızda ~45 dakikada ölür.
- **Sonuç dosyaları:** `sonuclar/deney_1-2-3.json` (ilk sürüm, 3 tohum) ve `sonuclar/deney_1-2-3-4-5.json` (adil kontrollü, 5 tohum, çıktı `deney_1-5_cikti.txt`).

## 6. Çalıştırma

```
node --test testler/evrim.test.mjs
node arastirma/evrim/deney.mjs --tohum 1,2,3,4,5      # kendini "normalin altı" önceliğe alır; kipler: evrim,secilimsiz,takas,karisik
node aggr/evrim/servis.mjs                            # canlı evrim, http://127.0.0.1:8771 ; durum veri/evrim_kayit/
http://127.0.0.1:8766/hucre/evrim.html                # petri kabı ekranı (mikroskop başlığında "EVRİM →")
```
