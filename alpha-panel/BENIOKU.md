# Alpha Tarama Paneli

Binance Alpha'daki bütün coinleri anlık gösteren, elle tarama yapmayı sağlayan ve kuralların sinyallerini izleyen yerel pano.
**Yalnız okur:** emir, API anahtarı ya da imza yoktur. Mühürlere ve defterlere dokunmaz.

Üç bölümü vardır; üstteki gezinmeden ya da `1` `2` `3` tuşlarıyla geçilir:

| Bölüm | Ne için |
| --- | --- |
| **Tarama** | Bütün coinlerin canlı tablosu, hazır ve elle taramalar, canlı akış. |
| **Yeni sinyaller** | Son saatlerde oluşan sinyaller, kart olarak: fiyatın seyri, şu anki durum, stop ile hedef arasındaki yer. |
| **Geçmiş sinyaller** | Son 45 günün sinyalleri ve kâğıt işlem sonuçları: özet, dağılım grafiği, sıralanabilir tablo. |

## Başlatma

```
npm run alpha:panel
```

Sonra tarayıcıda `http://127.0.0.1:8070` adresini açın. Windows'ta `alpha-panel\Alpha-Panel.cmd` dosyasına çift tıklamak da yeter:
sunucuyu küçültülmüş bir pencerede başlatır ve paneli açar. O pencereyi kapatmak (ya da `Ctrl+C`) paneli durdurur.

Gerekenler: Node.js 22.4 ya da daha yenisi. Ek paket kurulmaz (`npm install` gerekmez).

İlk açılışta liste hemen gelir; her coinin saatlik mum geçmişi birkaç dakikada iner (alttaki durum çubuğunda "Geçmiş iniyor 212/316" sayacı ilerler).
Geçmiş `veri/alpha_panel/` klasörüne kaydedilir, sonraki açılışlarda yalnız eksik saatler indirilir.

## Ekranda ne var

| Yer | İçerik |
| --- | --- |
| Üst şerit | Bölümler arası gezinme ("Yeni sinyaller"in yanında son 24 saatin sinyal sayısı; son kapanan saatte sinyal varsa mavi), bağlantı durumu, saat. |
| Alt çubuk | Verinin yaşı (liste kaç saniye önce üretildi), mum indirme durumu, istek hızı, vadeli bağlantısının durumu. Bir kaynak aksarsa burada sarı ya da kırmızı yazar. |
| Coin ayrıntısı | Her bölümden, bir satıra ya da karta tıklayınca sağdan açılır: mum grafiği (1 dk – 1 gün), emir defterinin en iyi alış ve satışı, son işlemler, bütün izler, kuralların koşul koşul dökümü, AR-M modelinin özellik katkıları, coinin sinyal geçmişi, sözleşme ve gezgin bağlantıları. |
| Sözlük | Her sütunun ve kuralın tanımı, sinyal bölümlerinin okunuşu, verinin kaynağı ve araştırmanın hükmü. |

### Tarama

| Parça | İçerik |
| --- | --- |
| Özet kutuları | İşlem gören coin sayısı, toplam 24 saatlik hacim, yükselen ve düşen sayısı, dipte bekleyen (evren), K1 ve AR-M sağlayan coin sayısı. |
| Hazır taramalar | Tümü · Şu an hareketli · K1 · AR-M eşiği · Dipte bekleyen · Hacmi uyanan · Dipte sıkışan · Yükselenler · Düşenler · Yeni listelenen · İzleme listem. |
| Süzgeç satırı | Arama (coin, ad, sözleşme adresi), zincir, tür, vadeli, sinyal, kapalıları göster, **+ Koşul ekle**. |
| Tablo | 68 sütunluk katalogdan seçilen sütunlar. Başlığa tıklamak sıralar; başlığın üstünde durmak sütunun tanımını gösterir. |
| Sağ sütun | Üstte son 24 saatin **yeni sinyalleri** (kısa liste), altında **canlı akış**: ani hacim ve fiyat hareketleri, kurala yeni giren coinler. |

### Yeni sinyaller

Bir **sinyal**, bir kuralın bir coinin saatlik mumu *kapandığında* sağlanmasıdır. Aynı coin aynı kuraldan 7 gün içinde yeniden sinyal vermez
(soğuma); bu yüzden "şu an kuralı sağlayan" coin sayısı yeni sinyal sayısından büyüktür.

- Pencere: **Bu saat** (yalnız son kapanan mum) · Son 6 · 24 · 72 saat. Kural: Tümü · K1 · AR-M.
- Üstteki kutular: bu saatin ve son 24 saatin sinyal sayısı, şu an kuralı sağlayan coinler, sonraki mum kapanışına geri sayım.
- Her kart: coin ve kural, sinyalin ne zaman oluştuğu, fiyatın seyri (sinyalden 24 saat öncesinden bugüne; kesikli çizgi giriş, halka sinyal anı),
  **Şimdi / Tepe / Dip** (girişe göre), kalan süre, **stop · hedef çubuğu** (sol uç −%30, sağ uç +%100, gri bant görülen aralık, nokta şimdiki yer)
  ve sinyal anındaki bağlam (zirveye oran, 72 saatlik hacim katı, olağan günlük hacim).
- **Sesli bildir** açıkken yeni bir sinyal oluşunca ses ve tarayıcı bildirimi gelir; kapalıyken de ekranın altında kısa bir ileti çıkar.
- **İNCE** rozeti: sinyal anında coinin olağan günlük emir defteri hacmi 10 bin doların altındadır; ekrandaki fiyattan alınıp satılamayabilir.

### Geçmiş sinyaller

Her sinyal için araştırmadaki **kâğıt işlem** hesaplanır: sinyal mumunun kapanışından giriş, **+%100 hedef**, **−%30 stop** (aynı mumda ikisi de
görülürse stop sayılır), 14 gün sonunda son kapanıştan çıkış, %0,3 maliyet. Bu hesap depodaki `islemE` ile aynı sonucu verir; gerçek emir değildir.

- Süzgeçler: dönem (7 · 14 · 30 · 45 gün), kural, durum (açık · hedef · stop · süre doldu), vadeli, "olağan hacim ≥ $10.000", coin arama.
- **Özet:** sinyal sayısı, sonuç dağılımı, hedefe ulaşanların payı, ortalama ve medyan sonuç, açık işlemler, olağan hacmin medyanı.
  Oranlar yalnız **sonuçlanan** işlemler üzerinden hesaplanır; açık işlemler ayrı sayılır.
- **Dağılım grafiği:** her işaret bir sinyaldir; yatayda sinyal zamanı, dikeyde sonuç. Üstüne gelince ayrıntı, tıklayınca coin açılır.
  Dikey kesikli çizgiden (14 gün) yeni sinyallerin işlemi hâlâ açık olabilir.
- **Tablo:** giriş, durum, sonuç, şimdi, tepe, dip, stop · hedef çubuğu, seyir, sinyal anındaki olağan hacim. Başlığa tıklamak sıralar;
  **Kopyala** görünen sinyalleri Excel'e yapıştırılacak biçimde panoya alır.
- Durum biçimleri: ▲ hedef · ▼ stop · □ süre doldu · ● açık. Renk yalnız durumu taşır; biçim, renk ayırt edilemese de okunur.
- Mumu 48 saatten eski (emir defteri kapanmış) coinde açık görünen işlem "veri bitti" sayılır ve süre dolanlarla birlikte gösterilir.

**Dürüstlük notu:** bu bölüm geriye dönük hesaptır ve kuralların geliştirildiği dönemi de içerir; ileriye dönük kanıt değildir. Fiyatlar Alpha emir
defterindendir; sinyallerin çoğu İNCE coinlerdedir ve o fiyatlardan alım satım yapılamayabilir. Bu liste mühürlü gölge defterin kendisi değildir.

### Elle tarama

1. Bir hazır taramayla başlayın ya da "Tümü"nde kalın.
2. **+ Koşul ekle** ile istediğiniz sütuna alt ya da üst sınır koyun (örnek: `24 sa hacim katı ≥ 3`, `Dibe uzaklık ≤ %20`, `24 sa hacim ≥ 10.000`).
   Koşullar VE ile birleşir. Yüzdeler ekranda göründüğü gibi yazılır (`5` = %5); `10k`, `2,5m`, `10.000` gibi yazımlar anlaşılır.
3. **Taramayı kaydet** süzgeçleri adıyla saklar (bu tarayıcıda kalır). **Bildir** açıkken taramaya yeni bir coin girince ses ve bildirim gelir.
4. **Sütunlar** ile tabloyu kurun, **Kopyala** ile görünen satırları Excel'e yapıştırılacak biçimde panoya alın.
5. Satırın başındaki yıldız coini izleme listesine ekler; izlenen ve ayrıntısı açık coinlerin mumları dakikada bir tazelenir.

Kısayollar: `1` `2` `3` bölüm değiştirir, `/` aramaya gider, `Esc` ayrıntıyı kapatır; grafikte `←` `→` mum seçer, `+` `−` yakınlaştırır.
Adres çubuğu bulunduğunuz yeri taşır (`#yeni`, `#gecmis`, `#gecmis:ALPHA_12`); tarayıcının Geri tuşu önceki bölüme döner.

## Veri nereden gelir, ne kadar taze

| Kaynak | Uç | Tazelik |
| --- | --- | --- |
| Coin listesi: fiyat, 24 saatlik değişim, hacim, işlem sayısı, likidite, piyasa değeri, tutan sayısı | `www.binance.com/bapi/defi/v1/public` · Alpha token listesi | Binance bu listeyi yaklaşık 60 saniyede bir yeniler; panel 20 saniyede bir sorar. Verinin gerçek yaşı alt çubukta yazar. |
| Saatlik mumlar (tarayıcının izleri ve kuralları) | aynı adres · `alpha-trade/klines` | Hacimde öndeki 30 coin, kural sağlayanlar, hareketliler ve izlenenler 60 saniyede; ötekiler 10 dakikada bir. Saat başında herkes yenilenir. |
| Seçili coinin emir defteri özeti, en iyi alış / satış, son işlemler, kısa aralıklı mumlar | aynı adres · `ticker`, `book-ticker`, `agg-trades`, `klines` | Ayrıntı açıkken 4 saniyede bir (grafik 15 saniyede bir). |
| Vadeli bağlam: kontrat var mı, fonlama, baz, BTC izleri | `fapi.binance.com` (resmi uç) | Dakikada bir. |

Panel saniyede en çok 2,5 istek gönderir. Binance "yavaşla" derse (HTTP 429) bütün istekler yanıttaki süre kadar durur ve bu alt çubukta görünür.

### İki fiyat kaynağı

Listedeki fiyat zincir üstündeki işlemleri de yansıtır; mumlar ise yalnız Alpha **emir defterindeki** işlemlerdir. Seyrek işlem gören coinlerde
ikisi ayrışır (canlı veride coinlerin yaklaşık yedide birinde fark %5'in üstündedir). Panel ikisini karıştırmaz:

- Liste sütunları (Fiyat, 24 sa, dakikalık değişimler, hacim ivmesi) liste fiyatıyla,
- mum sütunları (saat içi, zirveye ve dibe uzaklık, getiriler, hacim katları, kurallar) emir defteri fiyatıyla hesaplanır,
- aradaki fark **Defter farkı** sütununda yazar; fark %5'i geçerse satırda **FARK** rozeti çıkar.

Bir kural "sağlanıyor" görünürken FARK rozeti varsa, kuralın gördüğü fiyat ile coinin bugünkü gerçek fiyatı aynı değildir.

## Kurallar ve dürüst uyarı

Kurallar `belgeler/muhurler/on_kayit_v5_oneri.json` dosyasından **yalnız okunur** (öneri, mühürlenmemiş) ve depodaki tarayıcının
fonksiyonlarıyla (`tarama/dipten_oz.mjs`, `tarama/ileri_alpha_radar.mjs`) hesaplanır; panel kendi kural tanımı uydurmaz.

- **Evren · dipte bekleyen:** en az 14 günlük coin, kapanış 30 günlük dibin en çok 1,25 katı, 72 saatlik getiri en çok +%15.
- **AR-K1:** evrende, kapanış 90 günlük zirvenin en çok %25'i ve son 72 saatin hacmi olağanın en az 1,5 katı.
- **AR-M:** 25 özellikli lojistik model; puan öğrenme döneminin üst %1 eşiğini geçerse sağlanır.

Araştırmanın hükmü (`arastirma/alpha_radar/RAPOR.md`): K1 görülmemiş coinlerde tabanın 3,53 katı isabet verdi, ama kâğıt üstündeki kazancın
tamamı günlük hacmi 10 bin doların altındaki coinlerden geldi; vadelisi olan Alpha coinlerinde kâr kanıtı yoktur ve sinyallerin
%25–34'ü düşen bıçaktır. Panel bir izleme ve tarama aracıdır, al-sat önerisi vermez.

## Sınırlar

- **Vadeli sütunları boş kalabilir.** `fapi.binance.com` bazı konumlarda kapalıdır (HTTP 451). O durumda panel vadeli alanlarını boş bırakır ve
  alt çubukta nedenini yazar; başka adres denemez. `veri/patlama/liste.json` varsa "vadelisi var mı" bilgisi oradan okunur.
- **Hisse tokenlarının mumu yoktur** (Alpha'da emir defterleri yok); liste bilgileriyle görünürler, kurallar hesaplanmaz.
- **Emir defteri kapanmış coinler** "DEFTER YOK" rozetiyle görünür; bayat mumlardan iz, kural ya da çizgi üretilmez.
- Dakikalık değişimler (1, 5, 15, 60 dk) panel açıldıktan sonra birikir: 60 dakikalık değişim için panelin bir saattir açık olması gerekir.
- Alpha uçları son işlemlerde alıcı / satıcı yönünü vermez; panel de göstermez.
- Sinyal geçmişi 45 gündür ve mum önbelleğinden her açılışta yeniden hesaplanır; panelin ayrı bir sinyal defteri yoktur.
- AR-M puanındaki iki piyasa izi (Alpha ısısı, dipteki coin payı) panelde bütün coinlerin Alpha mumlarından hesaplanır; bu yüzden AR-M sinyalleri
  araştırmadakiyle yaklaşık, K1 sinyalleri birebir aynıdır.
- Panel yalnız bu bilgisayardan açılır (`127.0.0.1`); ağdaki başka cihazlara kapalıdır.

## Ayarlar (ortam değişkenleri)

| Değişken | Varsayılan | Anlamı |
| --- | --- | --- |
| `ALPHA_PANEL_PORT` | `8070` | Panelin kapısı. |
| `ALPHA_PANEL_VERI` | `veri/alpha_panel` | Mum önbelleğinin klasörü (panelin yazdığı tek yer). |
| `ALPHA_PANEL_TOHUM` | `veri/alpha` | Araştırma verisi varsa ilk açılışta buradan okunur; bu klasöre yazılmaz. |
| `ALPHA_PANEL_HIZ` | `2.5` | Saniyede en çok istek (üst sınır 5). |
| `ALPHA_PANEL_SICAK_SN` · `ALPHA_PANEL_ILIK_SN` | `60` · `600` | Sıcak ve öteki coinlerin mum tazeleme aralığı (saniye). |

## Dosyalar

| Dosya | Görev |
| --- | --- |
| `sunucu.mjs` | Yerel HTTP sunucusu ve zamanlayıcılar. Yalnız `GET`; yalnız `127.0.0.1`. |
| `kaynak.mjs` | Binance'in herkese açık uçlarını okuyan, sıralı ve hız sınırlı istemci. |
| `motor.mjs` | Saf hesap: izler, evren, kurallar, sinyaller ve kâğıt işlem, canlı farklar, olaylar. Depodaki tarayıcıyla aynı sayıyı verir. |
| `panel.mjs` | Durum: hangi coinin mumu ne zaman tazelenecek, satırlar, olay akışı, sinyal geçmişi ve fiyat yolları. |
| `depo.mjs` | Mumların disk önbelleği. |
| `arayuz/panel.js` | Sayfanın ana kodu: veri çekme, bölümler arası gezinme, tarama tablosu, coin ayrıntısı, sözlük. |
| `arayuz/sinyal.js` · `sinyalGor.js` | Sinyal bölümlerinin saf mantığı (süzme, sıralama, özet) ve çizimi (kartlar, grafik, tablo). |
| `arayuz/kolonlar.js` · `tarama.js` · `grafik.js` · `dom.js` | Sütun kataloğu ve sayı yazımı, elle tarama, mum grafiği, öğe kurucular (dış kütüphane yok). |

Testler: `node --test testler/alpha_panel.test.mjs` (ağ kullanmaz).
