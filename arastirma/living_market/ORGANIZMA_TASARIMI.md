# Organizma v2 — Görünüm, Kurulum ve Okuma

Tarih: 2026-12-01 · Şablon: `aggr/Organizma.json` (üretici `aggr/build-organizma.mjs`) · Motor: `aggr/organizma/`

> v1 (zaman dilimleri, Matruşka halkaları, omurga çizgisi, renkli halkalar) kullanıcı geri bildirimiyle **kaldırıldı**;
> belgeleri `arsiv_v1/` klasöründe. Hücre biyolojisi ve anayasa: [ORGANIZMA_HUCRELERI.md](ORGANIZMA_HUCRELERI.md).
> Denklemler ve gerçek veri ölçümleri: [ORGANIZMA_MATEMATIGI.md](ORGANIZMA_MATEMATIGI.md).

## 1. İlke: görüntü bir izdüşümdür

Ekranda çizgi, mum, eksen, ızgara ya da zaman dilimi düğmesi yoktur. Hiçbir şekil elle çizilmez. Her öğe, hücrelerin
ya da emirlerin bir durumunun yansımasıdır ve yeri yalnız yerel kurallardan çıkar:

| Kural (yerel) | Ne yapar | Ortaya çıkan biçim |
|---|---|---|
| Temas itmesi | Hücreler üst üste binmez | Doku yoğunluğu |
| Damar yayları | Physarum iletkenliği yüksek iki hücreyi birbirine çeker | Kılcal ağın çevresinde kümelenme |
| Soy yapışması | Aynı soydan hücreler hafifçe birbirini çeker | Klon kolonileri |
| İnanç kemotaksisi | Ateşlemiş hücre inancı yönünde, oy gücü oranında itilir (yukarı / aşağı) | Organizmanın kutuplaşması: uyumlu güçlü inançta gövde uzar ve eğilir |
| Isıl kıpırtı | Oy hakkı olmayan çırak hücre daha çok kıpırdar | Kenarda arayışta olan genç hücreler |
| Zar | Hücre bulutunun destek fonksiyonu, yumuşatılmış | Hücrenin kendi zarı. Nefes hızı işlem hızıyla değişir |

Organizmanın bir yönü vardır: yukarı, fiyatın yükselmesidir. Bu dayatılmış bir biçim değildir; okunabilirlik için
seçilmiş tek koordinat anlaşmasıdır.

## 2. Ekrandaki öğeler

| Öğe | Kaynak (veri) | Görünüş |
|---|---|---|
| Nöron (soma) | Bir öğrenen hücre | Yumuşak ışık. Renk inancıdır (nane yukarı, gül aşağı, lavanta kararsız). Boy enerjidir, parlaklık kanıtlanmış beceridir. Sessiz hücre soluktur |
| Dendrit uzantıları | Hücrenin dalları | Kısa kıvrık çizgiler; uzunluk dalın o anki katkısıdır (\|a_k h_k\|) |
| Ateşleme | Hücre olasılık söyledi | Kısa, yumuşak parlama |
| Kehribar ışık | Doğru tahminden gelen enerji (ödül) | Hücrenin çevresinde sıcak hale |
| Solma | Yanlış tahmin (enerji kaybı) | Hücre kısa süre kararır |
| Mitoz | Başarılı hücre bölündü | İnce inci halka, iki hücre ayrılır |
| Apoptoz | Hücre öldü | Söner, 4 küçük kırıntı dağılır |
| Kök hücre | Nişten yeni hücre | Kenardan içeri süzülür |
| Kılcallar | Physarum ağı: oylar → karar çekirdeği | Kullanılan damar kalın ve parlak, kullanılmayan incelip söner. Damardaki renk taşıdığı inançtır |
| Akan parçacıklar | Damarlardaki akı | Çekirdeğe doğru akan küçük ışıklar |
| Karar çekirdeği | Oyların buluştuğu yer | Damarların birleştiği yumuşak ışık |
| Zar | Organizmanın sınırı | Rengi durumdur (nane / gül / lavanta / inci), parlaklığı sağlıktır |
| Tozlar (doku) | Birleşik defterdeki emirler (Binance, OKX, Bybit, Hyperliquid) | Üst yarı satış (gül), alt yarı alış (nane). Merkeze uzaklık fiyata uzaklıktır (0–40 bp) |
| İçeri çekilen toz | Dolum (gerçekleşen emir) | Kehribarlaşarak zara doğru çekilir |
| Sönen toz | İptal | Genişleyerek kaybolur |
| Halka | Hayalet: eklenip ≤ 2 sn içinde hiç dolmadan çekilen | İçi boş halka |
| Çift halka | Yenilenen (gizli/buzdağı) likidite | İki ince halka |
| Dalga | Tasfiye | Yarım ay dalgası (üst: kısa pozisyon kapanışı, alt: uzun pozisyon kapanışı) |

**Ortamın akışı.** Fiyat yükselirken satış tozları yaklaşır ve yenir, alış tozları aşağıda uzaklaşır. Ortam
organizmanın yanından aşağı doğru akar; organizma yukarı "göç eder". Bu akışı kimse çizmez: tozlar kendi fiyat
seviyelerinde durur, yalnız orta fiyat değişir.

## 3. Panel (sol üst)

```
ORGANİZMA · BTC
Sağlıklı yükseliş                               ← durum (göç) + sağlık eşiği (≥ 0,40 Sağlıklı, altı Kırılgan)
▬▬▬▬▬▬▭▭▭ sağlık %58
düzen %71 · destek %80 · temizlik %100 · hücre uyumu %66
hücre beklentisi: yukarı %53                    ← oy veren hücrelerin ortak olasılığı (öngörü)
86 hücre · 23 oy veren · kuşak 7
isabet (log-skor) +0.8‰ · 412 sınama            ← organizmanın ön-kayıtlı karnesi
BTC 60 412 · CEX 12 · DEX 2 · defter 4/4
araştırma görselleştirmesi · al/sat sinyali değildir
```

Panel iki ölçümü bilerek ayrı gösterir, biri öbürünün yerine geçmesin:

- **Durum (göç)** betimseldir: hacim zamanında gerçekleşen yön.
- **Hücre beklentisi** öngörüseldir.

"Sağlıklı" yazısı için göçün düzenli ve akış/defterle destekli olması gerekir. Tasfiyeyle sürüklenen hareket
temizlik puanını düşürür. Hücrelerin uyumu ve ölçülmüş isabet de sağlığa katılır. Sağ alttaki **nasıl okunur**
düğmesi bütün öğeleri kısaca açıklar.

## 4. Renk dili

Bütün renkler yumuşak ve düşük doygunluktadır. Ekran, koyu zeminde ışıyan sakin bir dokudur; doygun, dönen ya da
yanıp sönen öğe yoktur.

| Ad | RGB | Anlam |
|---|---|---|
| nane | 132, 222, 198 | yukarı inanç, alış likiditesi, yükseliş |
| gül | 238, 156, 176 | aşağı inanç, satış likiditesi, düşüş |
| lavanta | 178, 172, 228 | kararsız, denge |
| kehribar | 244, 212, 156 | ödül, besin |
| inci | 222, 226, 240 | metin, belirsiz, mitoz |

## 5. aggr.trade'e yükleme

1. aggr.trade → ⋯ → **Settings** → **Workspaces** → **New** → **Upload template file** → `aggr/Organizma.json`.
2. Çalışma alanı "Organizma" adıyla açılır. Followoney çalışma alanını ezmez (kimlik `organizma`).
3. Tek grafik bölmesi 18 BTC piyasasını dinler (15 CEX + 3 DEX).
   - İşlemler: motor bu piyasaların işlem kuyruğunu sarmalar ve her işlemi aggr'a değişmeden geri verir.
   - Defterler (Binance, OKX, Bybit, Hyperliquid): yalnız herkese açık soketlerden okunur.
4. aggr'ın kendi bölme başlığı (piyasa ve zaman ayarı) fare üzerine gelince görünür. Organizma bu ayarı
   kullanmaz; zaman dilimi seçmek görüntüyü değiştirmez.
5. **Acil durdurma:** adrese `?organizma=kapali` eklenirse motor hiç başlamaz. Gösterge kaldırılırsa motor kendini
   durdurur.

**Önizleme** (aggr olmadan, aynı motor; işlemleri doğrudan borsa soketlerinden alır: Binance, OKX, Bybit, Hyperliquid,
Coinbase ve Binance tasfiye akışı):

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory aggr/organizma
```

Ardından `http://localhost:8765/onizleme.html` açılır.

## 6. Neyi göstermez

- Al/sat sinyali, hedef fiyat, kâr ya da strateji yoktur. Emir gönderilmez.
- "Hücre beklentisi"nin öngörü gücü kanıtlanmış değildir. Panel organizmanın kendi karnesini canlı gösterir. Bir
  günlük gerçek BTC tekrar oynatmasının sonucu [ORGANIZMA_MATEMATIGI.md](ORGANIZMA_MATEMATIGI.md) §6'dadır.
- Görüntüdeki sağ/sol konumların anlamı yoktur. Yalnız yukarı/aşağı ve merkeze uzaklık anlamlıdır.
