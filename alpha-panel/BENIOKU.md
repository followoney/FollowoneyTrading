# Alpha Tarama Paneli

Binance Alpha'daki bütün coinleri anlık gösteren, kendi taramanızı kurmanızı sağlayan (**Manuel tarama**) ve kuralların sinyallerini izleyen yerel pano.
**Yalnız okur:** emir, API anahtarı ya da imza yoktur. Mühürlere ve defterlere dokunmaz.

Dört bölümü vardır; üstteki gezinmeden ya da `1` `2` `3` `4` tuşlarıyla geçilir. Panel **Özet** ile açılır:

| Bölüm | Ne için |
| --- | --- |
| **Özet** | Bütün panonun tek sayfası: AL sinyalleri, açık ve son kapanan işlemler, sinyal karnesi, adaylar, piyasanın durumu. |
| **Yeni sinyaller** | Son saatlerde oluşan AL sinyalleri, kart olarak: giriş, hedef ve stop fiyatı, fiyatın seyri, şu anki durum. |
| **Geçmiş sinyaller** | Son 45 günün AL sinyalleri ve kâğıt işlem sonuçları: özet, dağılım grafiği, sıralanabilir tablo. |
| **Manuel tarama** | Bütün coinlerin canlı tablosu ve kendi taramanız: hazır taramalar, filtreler, açıkta duran koşul satırı, canlı akış. |

**Neyi tarar:** panel varsayılan olarak yalnız büyük borsalarda (Binance, OKX, Bybit) da listeli coinleri tarar ve hacimsiz coine AL
sinyali vermez. Üstteki **Evren** düğmesi bunu gösterir ve tek tıkla bütün Alpha'ya döndürür. Ayrıntısı: [Evren ve süzgeç](#evren-ve-süzgeç).

## Sinyal nasıl okunur

Bu panel **yalnız AL (alım) sinyali** üretir: dibe yakın bekleyen bir coinde hacim uyandığında fiyatın yükselmesi beklenir. SAT (açığa satış)
sinyali yoktur. Her sinyalin yanında dolu yeşil **AL** rozeti durur ve üç fiyat birlikte yazılır:

| Fiyat | Anlamı |
| --- | --- |
| **Giriş** | AL fiyatı: sinyal saatinin kapanış fiyatı (Alpha emir defteri). |
| **Hedef** | Girişin 2 katı (+%100). Fiyat buraya çıkarsa işlem kârla kapanır. |
| **Stop** | Girişin %30 altı. Fiyat buraya inerse işlem zararla kapanır. |

14 günde ikisi de olmazsa süre dolar ve son fiyattan çıkılır. İşlemin durumu dört imle gösterilir: **✓** hedefe ulaştı · **✕** stop oldu ·
**□** süre doldu · **●** açık (işlem sürüyor). İmlerde yukarı ya da aşağı ok kullanılmaz; ok yön sanılabilir. Renk yalnız durumu taşır
(hedef yeşil, stop kırmızı, açık mavi, süre doldu içi boş gri); biçim, renk ayırt edilemese de okunur.

**Çubuk (stop · hedef arası):** sol uç stop, sağ uç hedef, uzun dikey çizgi giriş fiyatı, nokta şimdiki yer; gri bant sinyalden beri görülen en
düşük ve en yüksek arasıdır. Aynı anlatım her bölümün üstündeki "Nasıl okunur" satırında durur (✕ ile gizlenir, Sözlük'ten yeniden okunur). Satır tek satırdır:
ekran darsa ya da yazı tipi genişse sığmayan madde yarım kesilmez, bütün olarak düşer; "Bu panel SAT sinyali üretmez" notu hep görünür.

**Girişten beri:** açık işlemde emir defterindeki son fiyatın girişe göre değişimidir ve her bölümde aynı sayıdır. İşlem kapanınca yerini kâğıt
işlemin sonucu alır (%0,3 maliyet düşülmüş).

**Kalite:** her AL sinyalinin yanında üç basamaklı bir gösterge ve derecesi durur: ▮▮▮ İyi · ▮▮▯ Orta · ▮▯▯ Zayıf · ▯▯▯ Veri az. Sinyale benzeyen
geçmiş sinyallerin gerçekleşen sonucudur; ayrıntısı aşağıda, "Sinyal kalitesi" başlığında.

| Rozet | Anlamı |
| --- | --- |
| **K1** · **AR-M** | Sinyali veren kural. K1 (Uyanan Alpha): dipte bekleyen coinde hacim uyandı. AR-M (puan modeli): hacim, fiyat ve konum izlerinden hesaplanan puan eşiği aştı. |
| **Aday** | Henüz sinyal vermemiş, "dipte bekleyen" coin. "K1 1/2": K1'in fiyat ve hacim koşullarından biri tutuyor. Aday, sinyal değildir. |
| **İNCE** | Coinin olağan günlük hacmi 10 bin doların altında: ekrandaki fiyattan alınıp satılamayabilir. |
| **FİYAT FARKI** | Liste fiyatı ile emir defteri fiyatı en az %5 ayrışıyor. Sinyal, giriş, hedef, stop ve "girişten beri" emir defteri fiyatıyladır. |
| **YENİ LİSTE** · **İŞLEME KAPALI** · **VADELİ** | 14 günden yeni listelenmiş · Alpha listesinde kapatılmış · vadeli kontratı var. |

## Sinyal kalitesi

Her AL sinyalinin yanında bir **kalite** derecesi durur. Kalite uydurma bir puan değildir: o sinyale **benzeyen** geçmiş sinyallerin kâğıt
üstünde gerçekte nasıl sonuçlandığıdır. Tarayıcı SAT sinyali üretmediği için kalite yalnız AL sinyallerinde vardır.

- **Benzer sinyal:** aynı kuraldan (K1 ya da AR-M) çıkmış ve sinyal anındaki olağan günlük hacmi aynı grupta olan sinyaller. Hacim grupları:
  10 bin $ altı · 10–100 bin $ · 100 bin–1 Mn $ · 1 Mn $ üstü. Araştırmada sonuçları ayıran tek özellik hacimdi; grup bu yüzden hacme göredir.
- **Pencere:** son 120 gün (`KARNE_GUN`). Yalnız **sonuçlanan** işlemler sayılır (hedef, stop, süre doldu); açık işlemler ayrı yazılır.
- **Yeterli sayı:** bir grupta en az 20 sonuçlanmış işlem aranır. Yoksa grup genişletilir: önce aynı kuralın, sonra bütün kuralların **aynı
  yandaki** sinyallerine bakılır. İki yan vardır: hacmi 10 bin $ üstü (hacimli) ve altı (hacimsiz). Bu çizgi aşılmaz: hacimli bir sinyale,
  kâğıt üstünde iyi görünen hacimsiz coinlerin sonucuyla derece verilmez. Hangi gruba bakıldığı ipucunda yazar; hiçbiri 20'ye ulaşmıyorsa
  derece "Veri az"dır.
- **Yanında yazanlar:** benzer işlem sayısı, **hedef oranı** (hedefe ulaşanların payı) ve **ortalama sonuç** (%0,3 maliyet düşülmüş).

| Gösterge | Derece | Ne zaman |
| --- | --- | --- |
| ▮▮▮ | **İyi** | Benzerlerin ortalama sonucu artıda ve %95 güven aralığının alt ucu da sıfırın üstünde. |
| ▮▮▯ | **Orta** | Ortalama artıda, ama güven aralığı sıfırı içine alıyor: fark şansla da açıklanabilir. |
| ▮▯▯ | **Zayıf** | Ortalama sıfır ya da ekside: benzer sinyaller ortalamada kazandırmadı. |
| ▯▯▯ | **Veri az** | Karar verecek kadar (20) sonuçlanmış benzer işlem yok. |

Kural bilerek sıkıdır: bir sinyal türü "İyi" sayılmak için kendini kanıtlamak zorundadır. Göstergede ok ya da yükselen çubuk yoktur (yön
sanılmasın diye): üç basamak eşit boydadır, dolu basamak sayısı dereceyi verir ve yanında adı yazar.

**Nerede görünür:** Yeni sinyaller kartında (derece ve sayılar), Geçmiş sinyaller tablosunda (**Kalite** sütunu; başlığına tıklamak
benzerlerin ortalama sonucuna göre sıralar), Manuel tarama tablosunun Sinyal hücresinde ve Özet'in sinyal listelerinde (yalnız gösterge; üstüne
gelince açıklama), coin ayrıntısında (açık AL işleminin kalitesi; aday coinde "Şimdi AL verse kalitesi") ve Özet'teki **Sinyal kalitesi**
tablosunda (her grubun sayıları, ortalaması ve güven aralığı).

Tablo, ekrandaki sinyallerle aynı süzgeçten geçer: süzgeç açıkken yalnız borsada listeli ve hacimli coinlerin sinyalleri sayılır.

Ölçüm (2026-12-19, son 120 gün, canlı Binance, OKX ve Bybit listeleriyle, süzgeç açık): sonuçlanan 182 işlemin 15'i hedefe ulaştı
(%8,2), ortalama **−%0,74**: Zayıf. K1: 141 işlem, hedef oranı %5,7, ortalama −%2,33: Zayıf (10–100 bin $ grubunda 70 işlem, −%1,23;
100 bin–1 Mn $ grubunda 60 işlem, −%4,12). AR-M: 41 işlem, hedef oranı %17,1, ortalama +%4,74, güven aralığı −%10,0 … +%19,5: Orta.
Süzgeç kapalıyken hacmi 10 bin doların altındaki 281 işlemin ortalaması +%10,9 (kâğıt üstünde), üstündeki 223 işlemin ortalaması −%2,30.
Sayılar her gün değişir; güncelini Özet'teki tablo gösterir.

**Kalitenin sınırları (bilerek okuyun):**

- Geriye dönük **kâğıt** hesaptır; geleceği garanti etmez ve kuralların geliştirildiği dönemi de içerir.
- Bugünkü tabloyla okunur: eski bir sinyalin yanındaki kalite, o gün bilinen değil **bugün** bilinen sonuçlara dayanır.
- Aynı günlerde verilen sinyaller birbirinden bağımsız değildir (piyasa birlikte hareket eder); güven aralığı bunu hesaba katmaz ve olduğundan
  dar görünebilir. "İyi" derecesi bu yüzden kanıt değil, işarettir.
- Alpha'da işleme kapatılmış coinlerin sinyalleri de sayılır (işlemi açık kaldıysa "veri bitti" diye süre dolanlara katılır); ama mumu hiç
  indirilemeyen ya da listeden tamamen silinmiş coinler tabloda yoktur. Bu, sonuçları olduğundan iyi gösterebilir.
- "10 bin $ altı" grubunun sonucu kâğıt üstündedir: o coinlerde ekrandaki fiyattan alım satım yapılamayabilir. Böyle bir sinyalin kalite
  satırında derece ne olursa olsun bu uyarı açıkça yazar.
- Borsa listesi bugünkü durumdur; geçmiş sinyaller de bugünkü listeyle süzülür.
- Panel yeni açıldığında coinlerin geçmiş mumları tamamlanana kadar tablo eksik kalır; sayılar birkaç dakika içinde yerine oturur.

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
| Üst şerit | Bölümler arası gezinme ("Yeni sinyaller"in yanında son 24 saatin sinyal sayısı; son kapanan saatte sinyal varsa mavi), bağlantı durumu, saat. Altında "Nasıl okunur" satırı. |
| Alt çubuk | Verinin yaşı (liste kaç saniye önce üretildi), mum indirme durumu, istek hızı, vadeli bağlantısının durumu. Bir kaynak aksarsa burada sarı ya da kırmızı yazar. |
| Coin ayrıntısı | Her bölümden, bir satıra ya da karta tıklayınca sağdan açılır: en üstte **sinyal durumu** (açık AL işlemi varsa giriş, hedef, stop, girişten beri ve kalan süre; yoksa son sinyal ve adaylık), mum grafiği (1 dk – 1 gün; açık işlemin giriş, hedef ve stop çizgileriyle), emir defterinin en iyi alış ve satışı, son işlemler, bütün izler, kuralların koşul koşul dökümü, AR-M modelinin özellik katkıları, coinin sinyal geçmişi, sözleşme ve gezgin bağlantıları. |
| Sözlük | Her sütunun ve kuralın tanımı, sinyal bölümlerinin okunuşu, verinin kaynağı ve araştırmanın hükmü. |

### Özet

Üstte sekiz özet sayı: bu saatin ve son 24 saatin AL sinyalleri, açık AL işlemleri (kaç coinde, kaçı artıda, kaçı ekside), 45 günlük karne
(hedefe ulaşanların payı ve sonuç dağılımı), biten işlemlerin ortalama ve medyan sonucu, yükselen ve düşen coin sayısı, 24 saatlik hacim,
son 7 günde patlayan coin sayısı. Kutucuğa tıklamak ilgili bölümü açar.

| Kutu | İçerik |
| --- | --- |
| AL sinyalleri | Son 24 saatte AL veren coinler: giriş, şimdi, girişten beri, stop · hedef çubuğu, kalan süre. |
| Açık AL işlemleri | Henüz sonuçlanmamış kâğıt işlemler. Sıralama: en iyi · en kötü · süresi dolan. |
| Son kapanan işlemler | Hedefe, stopa ya da süre sonuna en son ulaşanlar ve sonuçları; son 7 günün dökümü. |
| Sinyal karnesi | Haftalara göre AL sinyali sayısı ve sonuçları (yığılmış sütun) ile kural başına tablo. **Tablo** düğmesi grafiğin sayılarını verir. |
| Sinyal kalitesi | Benzer sinyal gruplarının (kural × hacim) son 120 gündeki gerçek sonucu: derece, sonuçlanan işlem sayısı, hedef oranı, ortalama sonuç ve güven aralığı. Ayrıntı: "Sinyal kalitesi" başlığı. |
| AL'a en yakın adaylar | Dipte bekleyen coinlerden K1'e en yakın olanlar; iki çubuk iki koşulu gösterir, dolan çubuk tutan koşuldur. |
| Son patlamalar | Kapanışı 14 günlük dibinin 2 katına çıkan coinler: günlük sütunlar ve son başlayanlar. |
| En çok yükselenler · En çok düşenler · Hacmi en çok artanlar | 24 saatlik sıralı listeler (hacmi çok düşük coinler dışarıda). Açık AL işlemi olan coinde küçük AL rozeti durur. |
| Piyasa genişliği | Coinlerin 24 saatlik değişime göre dağılımı; medyan değişim, yükselenlerin payı, %10 ve üstü oynayanlar. |
| Şu an hareketli · En çok işlem görenler · Yeni listelenenler · Canlı akış | Son dakikaların öne çıkanları, hacim sıralaması, son 90 günün listelemeleri, olay günlüğü. |

Her kutunun sağ üstündeki bağlantı ilgili bölümü ya da hazır taramayı açar; bir satıra tıklamak coinin ayrıntısını açar. Özet'teki sayılar
öteki bölümlerle aynı kaynaktan hesaplanır (açık işlem sayısı, karne ve adaylar Geçmiş sinyaller ve Manuel tarama ile aynıdır).

### Manuel tarama

Dördüncü sekme (kısayol `4`). Bölüm yukarıdan aşağıya okunur: üç adlı satırla tarama kurulur, **Taramayı başlat** düğmesiyle veri o an
yenilenir, altındaki çubuk sonucu söyler, tablo gösterir.

| Parça | İçerik |
| --- | --- |
| Hazır tarama | Tümü · AL işlemi açık · Adaylar · Şu an hareketli · Hacmi uyanan · Dipte sıkışan · Hacimli yükselenler · Hacimli düşenler · Yeni listelenen · K1 koşulu tutan · AR-M eşiği üstü · İzleme listem. Yanlarındaki sayı o an uyan coin sayısıdır. Seçili olanın üstüne filtre ya da koşul eklerseniz adı "Tümü + 2 koşul" gibi olur ve sayı o anki sonucu gösterir. |
| Filtre | Arama (coin, ad, sözleşme adresi), zincir, tür, vadeli, sinyal, işleme kapalı coinleri göster. |
| Koşul ekle | Sayfada açıkta durur: **sütun** · **≥ en az / ≤ en çok** · **değer** · **Ekle** (değer kutusunda Enter da olur). Yanındaki satır seçilen sütunun ne olduğunu ve şu anki değerlerin nerede toplandığını söyler ("coinlerin yarısında ×0,16 ile ×1,75 arasında; tipik değer ×0,60"): eşik seçmeye yarar. Eklenen koşullar altta kaldırılabilir etiketler olarak durur. |
| Tara | **Taramayı başlat** düğmesi (bölümün tek dolu mavi düğmesi). Basınca taranan evrende emir defteri açık olan **bütün coinlerin** mumu, sırasını beklemeden o an Binance'ten yeniden çekilir; liste de hemen yenilenir. Yanında ilerleme çubuğu ("87 / 174 coin verisi yenilendi") ve bitince sonuç yazar: bitiş saati, kaç coinin verisinin yenilendiği ve ne kadar sürdüğü, verisi alınamayan coin varsa sayısı, taramadan önce olmayan **yeni AL sinyali** çıkıp çıkmadığı (çıktıysa adlarıyla) ve sıradaki saat kapanışı. İstek hızı değişmez (saniyede 2,5); yaklaşık 170 coin bir dakika kadar sürer. Tarama sürerken düğme "Taranıyor…" yazar; bittiğinde ekranın altında kısa bir ileti de çıkar. |
| Sonuç çubuğu | Tablonun hemen üstünde: **kaç coin uyuyor**, taramanın adı ve düz Türkçe tanımı. Sağında **Sıfırla** (bütün filtre ve koşulları kaldırır), **Taramayı kaydet**, **Sesli bildir**; ayraçtan sonra tablonun araçları: **Tabloyu duraklat**, **Sütunlar**, **Canlı akış**, **Tabloyu kopyala**. |
| Tablo | 68 sütunluk katalogdan seçilen sütunlar; açılışta 13 sade sütun, başlıkları gruplu (Fiyat · Hacim · Konum). Başlığa tıklamak sıralar; başlığın üstünde durmak sütunun tanımını gösterir. Koşul eklediğiniz sütun tabloda gizliyse kendiliğinden açılır. |
| Sinyal sütunu | Coinin sinyal durumu: **AL açık** (girişten beri değişimle), **AL yeni** (son kapanan saatte), son 7 günde biten işlem (✓ hedef · ✕ stop · □ süre doldu), **Aday** (yanında "K1 1/2": K1'in iki koşulundan kaçı tutuyor) ya da boş. |
| Canlı akış | **Canlı akış** düğmesiyle sağda açılır: yeni AL sinyalleri, ani hacim ve fiyat hareketleri, listeye giren ve kapanan coinler. |

### Yeni sinyaller

Bir **sinyal**, bir kuralın bir coinin saatlik mumu *kapandığında* sağlanmasıdır. Aynı coin aynı kuraldan 7 gün içinde yeniden sinyal vermez
(soğuma); bu yüzden "koşulu şu an tutan" coin sayısı yeni sinyal sayısından büyüktür. Bütün sinyaller AL yönündedir.

- Dönem: **Bu saat** (yalnız son kapanan mum) · Son 6 · 24 · 72 saat. Kural: Tümü · K1 · AR-M.
- Üstteki kutular: bu saatin ve son 24 saatin sinyal sayısı, koşulu şu an tutan coinler (kaçı son 7 günde AL verdiği için yeniden vermez), sonraki mum kapanışına geri sayım.
- Her kart: **AL** rozeti, coin ve kural, sinyalin ne zaman oluştuğu, **kalite** (derece, benzer işlem sayısı, hedef oranı, ortalama sonuç), dört kutu (**Girişten beri · Giriş · Hedef · Stop**, fiyatlarıyla),
  **stop · hedef çubuğu**, fiyatın seyri (sinyalden 24 saat öncesinden bugüne; kesikli çizgi giriş, halka sinyal anı), en yüksek ve en düşük
  (girişe göre), kalan süre, olağan günlük hacim ve bir satırlık **Neden AL** (kuralın düz anlatımı ve sinyal anındaki sayıları).
- **Sesli bildir** açıkken yeni bir sinyal oluşunca ses ve tarayıcı bildirimi gelir; kapalıyken de ekranın altında kısa bir ileti çıkar.
- **İNCE** rozeti: sinyal anında coinin olağan günlük emir defteri hacmi 10 bin doların altındadır; ekrandaki fiyattan alınıp satılamayabilir.

### Geçmiş sinyaller

Her sinyal için araştırmadaki **kâğıt işlem** hesaplanır: sinyal mumunun kapanışından giriş, **+%100 hedef**, **−%30 stop** (aynı mumda ikisi de
görülürse stop sayılır), 14 gün sonunda son kapanıştan çıkış, %0,3 maliyet. Bu hesap depodaki `islemE` ile aynı sonucu verir; gerçek emir değildir.

- Filtreler: dönem (7 · 14 · 30 · 45 gün; açılışta Özet ile aynı, 45 gün), kural, durum (açık · hedef · stop · süre doldu), vadeli, "olağan hacim ≥ $10.000", coin arama.
- **Özet:** sinyal sayısı, sonuç dağılımı, hedefe ulaşanların payı, ortalama ve medyan sonuç, açık işlemler, olağan hacmin medyanı.
  Oranlar yalnız **sonuçlanan** işlemler üzerinden hesaplanır; açık işlemler ayrı sayılır.
- **Dağılım grafiği:** her işaret bir sinyaldir; yatayda sinyal zamanı, dikeyde sonuç. Üstüne gelince ayrıntı, tıklayınca coin açılır.
  Dikey kesikli çizgiden (14 gün) yeni sinyallerin işlemi hâlâ açık olabilir.
- **Tablo:** AL rozeti ve coin, giriş fiyatı (altında hedef ve stop fiyatı), durum, sonuç (açık işlemde girişten beri değişim), **kalite**
  (derece ve benzerlerin ortalama sonucu), coinin bugünkü
  yeri, en yüksek, en düşük, stop · hedef çubuğu, seyir, sinyal anındaki olağan günlük hacim, zirveye oran ve 3 günlük hacim artışı. Başlığa tıklamak sıralar;
  **Kopyala** görünen sinyalleri (kalite sütunlarıyla) Excel'e yapıştırılacak biçimde panoya alır. Dar ekranda tablo yana taşmasın diye
  ikincil sütunlar sırayla gizlenir.
- Durum imleri: ✓ hedef · ✕ stop · □ süre doldu · ● açık. Renk yalnız durumu taşır; biçim, renk ayırt edilemese de okunur.
- Mumu 48 saatten eski (emir defteri kapanmış) coinde açık görünen işlem "veri bitti" sayılır ve süre dolanlarla birlikte gösterilir.

**Dürüstlük notu:** bu bölüm geriye dönük hesaptır ve kuralların geliştirildiği dönemi de içerir; ileriye dönük kanıt değildir. Fiyatlar Alpha emir
defterindendir; sinyallerin çoğu İNCE coinlerdedir ve o fiyatlardan alım satım yapılamayabilir. Bu liste mühürlü gölge defterin kendisi değildir.

### Kendi taramanı kurmak (adım adım)

1. **Manuel tarama** sekmesini açın. Bir hazır taramayla başlayın ya da "Tümü"nde kalın.
2. **Filtre** satırından daraltın (örnek: Vadeli = "Vadelisi yok").
3. **Koşul ekle** satırında sütunu seçin, "≥ en az" ya da "≤ en çok" deyin, değeri yazın, **Ekle**'ye basın
   (örnek: `Hacim artışı 24 sa ≥ 3`, `Dibe uzaklık ≤ 20`, `24 sa hacim ≥ 10 bin`). Koşulların hepsi birlikte uygulanır (VE).
   Yüzdeler ekranda göründüğü gibi yazılır (`5` = %5); `10 bin`, `10k`, `2,5 Mn`, `10.000` gibi yazımlar anlaşılır. Sayı olmayan bir değer
   yazarsanız satırın yanında kırmızı bir uyarı çıkar, tablo değişmez. Koşulda ve tabloda sütunun adı aynıdır; fiyat değişimi sütunları
   koşulda "Değişim 24 sa" gibi yazılır (tablo başlığı yalnız "24 sa"dır).
4. **Taramayı başlat**'a basın. Panel bütün coinlerin verisini o an yeniden çeker, ilerlemeyi gösterir ve bitince sonucu düğmenin yanına
   yazar. Bu adım zorunlu değildir: tablo zaten canlıdır, filtre ya da koşul değiştirdiğiniz an kendiliğinden süzülür ve panel veriyi
   arkada sürekli tazeler (hacimde öndeki coinler dakikada, ötekiler 10 dakikada bir). Düğme "hepsi şu an taze olsun" demektir.
   AL sinyali saatlik mumun kapanışında oluşur; tarama yeni bir sinyali ancak yeni bir saat kapandıysa bulabilir.
5. Tablonun üstündeki çubuk kaç coinin uyduğunu söyler. **Taramayı kaydet** filtreleri ve koşulları adıyla saklar (bu web tarayıcısında kalır,
   hazır taramaların yanında görünür). **Sesli bildir** açıkken taramaya yeni bir coin girince ses ve bildirim gelir. **Sıfırla** baştaki hale döner.
6. **Sütunlar** ile tabloyu kurun, **Tabloyu kopyala** ile görünen satırları Excel'e yapıştırılacak biçimde panoya alın. **Tabloyu duraklat**
   satırların yer değiştirmesini durdurur (veri arkada akmaya devam eder).
7. Satırın başındaki yıldız coini izleme listesine ekler; izlenen ve ayrıntısı açık coinlerin mumları dakikada bir tazelenir.

Kısayollar: `1` `2` `3` `4` bölüm değiştirir (Özet · Yeni sinyaller · Geçmiş sinyaller · Manuel tarama), `/` Manuel tarama'daki aramaya gider, `Esc` ayrıntıyı kapatır; grafikte `←` `→` mum seçer, `+` `−` yakınlaştırır.
Adres çubuğu bulunduğunuz yeri taşır (`#yeni`, `#gecmis`, `#tarama`, `#gecmis:ALPHA_12`; boş adres Özet'tir); tarayıcının Geri tuşu önceki bölüme döner.

## Evren ve süzgeç

Binance Alpha'daki coinlerin çoğu yalnız orada işlem görür ve emir defterleri çok incedir: ekrandaki fiyattan alınıp satılamazlar.
Bu yüzden panel iki şart uygular. İkisi birlikte açılıp kapanır; üstteki **Evren** düğmesi durumu ve taranan coin sayısını gösterir.

| Şart | Ne yapar |
| --- | --- |
| **Borsada listeli** | Yalnız Binance (spot ya da vadeli), OKX ya da Bybit'te de işlem gören coinler taranır. Ötekiler hiçbir bölümde görünmez: satır, sinyal, aday, olay ya da patlama olarak. |
| **Hacimli** | Olağan günlük hacmi (Alpha emir defteri, 30 günlük medyan) 10 bin doların altındaki coine AL sinyali verilmez; böyle coin aday da sayılmaz. Coin tabloda kalır, "Olağan günlük hacim" sütunundan görülür. |

- **Binance** bilgisi Alpha listesinin kendi işaretinden (`listingCex`) ve vadeli kontrat listesinden gelir.
- **OKX ve Bybit** için herkese açık fiyat listeleri 5 dakikada bir okunur. Eşleşme **ad ve fiyatla** yapılır: aynı adlı USDT çiftinin
  fiyatı Alpha fiyatını %20 içinde tutmalıdır. Yalnız ada bakmak yanıltır, çünkü farklı tokenler aynı kısaltmayı taşıyabilir.
- Tablodaki **Borsalar** sütunu ve coin ayrıntısındaki rozetler coinin nerede listeli olduğunu gösterir; **Borsa hacmi** sütunu
  (Sütunlar'dan açılır) OKX, Bybit ve Binance vadelideki 24 saatlik hacmin toplamıdır.
- Süzgeç **kuralları değiştirmez**: kuralın ürettiği sinyallerden hangilerinin gösterileceğini seçer. Soğuma süresi kuraldaki gibi işler,
  yani gizlenen bir sinyal de 7 günlük soğumayı başlatır.
- Hacim şartı **sinyalin verildiği andaki** olağan hacme bakar. Sinyalden sonra olağan hacmi 10 bin doların altına düşen coinin o
  sinyali görünür kalır; coin ayrıntısındaki not bunu yazar ve coine yeni sinyal verilmez. Olağan hacmi henüz ölçülemeyen (30 günden
  yeni) coin "hacimsiz" diye işaretlenmez; kural ona zaten sinyal vermez.
- Borsa listesi **bugünkü** durumdur. Geçmiş sinyaller de bugünkü listeyle süzülür: sonradan borsaya giren bir coinin eski sinyalleri
  görünür, borsadan çıkan bir coininkiler görünmez. Karne bu yüzden geçmişi olduğundan biraz iyi gösterebilir.
- Bir borsaya bu konumdan ulaşılamazsa alt çubukta "OKX verisi yok" gibi bir uyarı çıkar ve evren öteki borsalarla kurulur.
  Başka adres denenmez.
- **Evren** düğmesine tıklayınca süzgeç kapanır: bütün Alpha coinleri ve hacimsiz coinlerin sinyalleri de görünür (İNCE rozetiyle).
  Seçim panel yeniden başlayınca varsayılana döner; kalıcı kapatmak için `ALPHA_PANEL_EVREN=tum`.

## Veri nereden gelir, ne kadar taze

| Kaynak | Uç | Tazelik |
| --- | --- | --- |
| Coin listesi: fiyat, 24 saatlik değişim, hacim, işlem sayısı, likidite, piyasa değeri, tutan sayısı | `www.binance.com/bapi/defi/v1/public` · Alpha token listesi | Binance bu listeyi yaklaşık 60 saniyede bir yeniler; panel 20 saniyede bir sorar. Verinin gerçek yaşı alt çubukta yazar. |
| Saatlik mumlar (panelin izleri ve kuralları) | aynı adres · `alpha-trade/klines` | Hacimde öndeki 30 coin, kural sağlayanlar, hareketliler ve izlenenler 60 saniyede; ötekiler 10 dakikada bir. Saat başında herkes yenilenir. |
| Seçili coinin emir defteri özeti, en iyi alış / satış, son işlemler, kısa aralıklı mumlar | aynı adres · `ticker`, `book-ticker`, `agg-trades`, `klines` | Ayrıntı açıkken 4 saniyede bir (grafik 15 saniyede bir). |
| Vadeli bağlam: kontrat var mı, fonlama, baz, BTC izleri | `fapi.binance.com` (resmi uç) | Dakikada bir. |
| Borsa listeleri: coin OKX ya da Bybit'te de işlem görüyor mu, oradaki fiyatı ve 24 saatlik hacmi | `www.okx.com/api/v5/market/tickers` · `api.bybit.com/v5/market/tickers` (herkese açık, anahtarsız) | 5 dakikada bir, borsa başına iki istek. |

Panel saniyede en çok 2,5 istek gönderir. Binance "yavaşla" derse (HTTP 429) bütün istekler yanıttaki süre kadar durur ve bu alt çubukta görünür.

### İki fiyat kaynağı

Listedeki fiyat zincir üstündeki işlemleri de yansıtır; mumlar ise yalnız Alpha **emir defterindeki** işlemlerdir. Seyrek işlem gören coinlerde
ikisi ayrışır (canlı veride coinlerin yaklaşık yedide birinde fark %5'in üstündedir). Panel ikisini karıştırmaz:

- Liste sütunları (Fiyat, 24 sa, dakikalık değişimler, hacim ivmesi) liste fiyatıyla,
- mum sütunları (saat içi, zirveye ve dibe uzaklık, getiriler, hacim katları, kurallar) emir defteri fiyatıyla hesaplanır,
- aradaki fark **Defter farkı** sütununda yazar; fark %5'i geçerse satırda **FİYAT FARKI** rozeti çıkar ve coinin ayrıntısında iki fiyat
  adlarıyla birlikte yazılır.

Bir kural "sağlanıyor" görünürken FİYAT FARKI rozeti varsa, kuralın gördüğü fiyat ile coinin bugünkü gerçek fiyatı aynı değildir.

## Kurallar ve dürüst uyarı

Kurallar `belgeler/muhurler/on_kayit_v5_oneri.json` dosyasından **yalnız okunur** (öneri, mühürlenmemiş) ve depodaki tarayıcının
fonksiyonlarıyla (`tarama/dipten_oz.mjs`, `tarama/ileri_alpha_radar.mjs`) hesaplanır; panel kendi kural tanımı uydurmaz.

- **Evren · dipte bekleyen:** en az 14 günlük coin, kapanış 30 günlük dibin en çok 1,25 katı, 72 saatlik getiri en çok +%15.
- **AR-K1:** evrende, kapanış 90 günlük zirvenin en çok %25'i ve son 72 saatin hacmi olağanın en az 1,5 katı.
- **AR-M:** 25 özellikli lojistik model; puan öğrenme döneminin üst %1 eşiğini geçerse sağlanır.

Araştırmanın hükmü (`arastirma/alpha_radar/RAPOR.md`): K1 görülmemiş coinlerde tabanın 3,53 katı isabet verdi, ama kâğıt üstündeki kazancın
tamamı günlük hacmi 10 bin doların altındaki coinlerden geldi; vadelisi olan Alpha coinlerinde kâr kanıtı yoktur ve sinyallerin
%25–34'ü düşen bıçaktır. Panel bir izleme ve tarama aracıdır, al-sat önerisi vermez.

**Süzgeç açıkken bunu bilerek okuyun:** "borsada listeli ve hacimli" şartı, alınıp satılabilen coinleri seçer; ama araştırmada kâğıt
üstündeki kazancın geldiği sinyaller tam da süzgecin dışarıda bıraktığı hacimsiz coinlerdeydi. Kalan sinyaller için kâr kanıtı yoktur.
Özet'teki sinyal karnesi süzgeçten geçen sinyallerin gerçek sonucunu gösterir; karar verirken oraya bakın.

Ölçüm (2026-12-18, son 45 gün, canlı Binance, OKX ve Bybit listeleriyle): süzgeç açıkken 94 sinyal kaldı; sonuçlanan 66 işlemin
7'si hedefe, 33'ü stopa gitti, 26'sının süresi doldu, ortalama **−%2,30**. Süzgeç kapalıyken sonuçlanan 228 işlemin ortalaması
**+%2,06** idi; süzgecin elediği 162 işlemin ortalaması +%3,83. Elenen kazançlar çoğunlukla ekrandaki fiyattan alınıp satılamayacak
kadar ince coinlerdedir. Sayılar her gün değişir; güncelini Özet'teki karne gösterir.

## Sınırlar

- **Vadeli sütunları boş kalabilir.** `fapi.binance.com` bazı konumlarda kapalıdır (HTTP 451). O durumda panel vadeli alanlarını boş bırakır ve
  alt çubukta nedenini yazar; başka adres denemez. `veri/patlama/liste.json` varsa "vadelisi var mı" bilgisi oradan okunur.
- **Borsa listeleri eksik kalabilir.** OKX ya da Bybit bu konumdan kapalıysa o borsa evrene katılmaz ve alt çubukta uyarı çıkar; başka adres
  denenmez. Borsa eşleşmesi USDT çiftleriyle sınırlıdır; yalnız başka para birimiyle işlem gören coin listeli sayılmaz.
- **Hisse tokenlarının mumu yoktur** (Alpha'da emir defterleri yok); liste bilgileriyle görünürler, kurallar hesaplanmaz.
- **Emir defteri kapanmış coinler** "DEFTER YOK" rozetiyle görünür; bayat mumlardan iz, kural ya da çizgi üretilmez.
- Dakikalık değişimler (1, 5, 15, 60 dk) panel açıldıktan sonra birikir: 60 dakikalık değişim için panelin bir saattir açık olması gerekir.
- Alpha uçları son işlemlerde alıcı / satıcı yönünü vermez; panel de göstermez.
- Sinyal geçmişi 45 gündür, kalite tablosu 120 gündür; ikisi de mum önbelleğinden her açılışta yeniden hesaplanır; panelin ayrı bir sinyal
  defteri yoktur. 7 günlük soğuma zinciri kalite penceresinin başından (127 gün önce) başlatılır.
- AR-M'in BTC izleri için BTC'nin saatlik mumları ilk açılışta kalite penceresini kapsayacak kadar (yaklaşık 6 ay) indirilir. Vadeli ucu
  kapalıysa bu izler boş kalır ve AR-M sinyalleri de kalite tablosu da yaklaşık olur.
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
| `ALPHA_PANEL_EVREN` | `listeli` | Açılıştaki tarama evreni: `listeli` (yalnız borsada listeli, hacimli) ya da `tum` (bütün Alpha). |

## Dosyalar

| Dosya | Görev |
| --- | --- |
| `sunucu.mjs` | Yerel HTTP sunucusu ve zamanlayıcılar. Yalnız `GET` (tek istisna: Evren düğmesinin isteği); yalnız `127.0.0.1`. |
| `kaynak.mjs` | Binance'in herkese açık uçlarını okuyan, sıralı ve hız sınırlı istemci. |
| `borsa.mjs` | OKX ve Bybit'in herkese açık fiyat listelerini okur; Alpha coinlerini ad ve fiyatla eşleştirir. |
| `motor.mjs` | Saf hesap: izler, evren, kurallar, sinyaller ve kâğıt işlem, canlı farklar, olaylar. Depodaki tarayıcıyla aynı sayıyı verir. |
| `panel.mjs` | Durum: hangi coinin mumu ne zaman tazelenecek, satırlar, olay akışı, sinyal geçmişi ve fiyat yolları. |
| `depo.mjs` | Mumların disk önbelleği. |
| `arayuz/panel.js` | Sayfanın ana kodu: veri çekme, bölümler arası gezinme, tarama tablosu, coin ayrıntısı, sözlük. |
| `arayuz/sinyal.js` · `sinyalGor.js` | Sinyal bölümlerinin saf mantığı (süzme, sıralama, özet, düzeyler, satırın sinyal durumu) ve çizimi (AL rozeti, kartlar, grafik, tablo). |
| `arayuz/kalite.js` · `kaliteGor.js` | Sinyal kalitesinin saf mantığı (hacim grupları, grup özeti, derece kuralı, bir sinyalin grubunu seçme; sunucu da aynı dosyayı kullanır) ve çizimi (gösterge, rozet, açıklama). |
| `arayuz/ozet.js` · `ozetGor.js` | Özet bölümünün saf mantığı (sıralı listeler, piyasa genişliği, adaylar, karne, son kapananlar) ve çizimi (kutular, küçük grafikler). |
| `arayuz/kolonlar.js` · `tarama.js` · `grafik.js` · `dom.js` | Sütun kataloğu ve sayı yazımı, manuel taramanın saf mantığı, mum grafiği, öğe kurucular (dış kütüphane yok). |

Testler: `node --test testler/alpha_panel.test.mjs` (ağ kullanmaz).
