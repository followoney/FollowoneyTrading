// ALPHA PANELİ · SÜTUN KATALOĞU VE BİÇİMLER — tablonun, süzgeçlerin ve sözlüğün tek kaynağı. Tarayıcıda ve Node testlerinde aynı dosya.
// Her sütun: k (satırdaki alan), ad (başlık), uzun (tam ad), grup, tip (biçim), tanim (sözlükte ve başlık ipucunda görünen kesin tanım),
// kaynak: 'liste' (Binance Alpha listesi, canlı) · 'anlik' (panelin kendi anlık görüntü geçmişi) · 'mum' (son KAPANMIŞ saat, tarayıcı izleri)
//         · 'yarim' (içinde bulunulan saatin yarım mumu) · 'kural' · 'vadeli' · 'borsa' (OKX, Bybit ve Binance listeleri).  vars: ilk açılışta görünür mü.

export const GRUPLAR = ['Fiyat', 'Hacim · canlı', 'Hacim · mum izleri', 'Konum', 'Liste bilgisi', 'Sinyal', 'Vadeli', 'Kimlik ve veri'];

export const KOLONLAR = [
  // ── Fiyat ──
  { k: 'fiyat', ad: 'Fiyat', uzun: 'Fiyat (USD)', grup: 'Fiyat', tip: 'fiyat', kaynak: 'liste', vars: 1, tanim: 'Binance Alpha listesindeki anlık fiyat. Liste Binance tarafında en çok 60 saniye önbellekte tutulur.' },
  { k: 'dk1', ad: '1 dk', uzun: '1 dakikalık değişim', grup: 'Fiyat', tip: 'yuzde', kaynak: 'anlik', tanim: 'Panelin kaydettiği liste görüntülerinde, yaklaşık 1 dakika önceki fiyata göre değişim. Panel açıldıktan sonra birikir.' },
  { k: 'dk5', ad: '5 dk', uzun: '5 dakikalık değişim', grup: 'Fiyat', tip: 'yuzde', kaynak: 'anlik', vars: 1, tanim: 'Yaklaşık 5 dakika önceki liste fiyatına göre değişim. Panel en az 5 dakikadır açıksa dolar.' },
  { k: 'dk15', ad: '15 dk', uzun: '15 dakikalık değişim', grup: 'Fiyat', tip: 'yuzde', kaynak: 'anlik', tanim: 'Yaklaşık 15 dakika önceki liste fiyatına göre değişim.' },
  { k: 'dk60', ad: '60 dk', uzun: '60 dakikalık değişim', grup: 'Fiyat', tip: 'yuzde', kaynak: 'anlik', tanim: 'Yaklaşık 60 dakika önceki liste fiyatına göre değişim. Panel en az 1 saattir açıksa dolar.' },
  { k: 'saatIci', ad: 'Bu saat', uzun: 'Saat içi değişim (emir defteri)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'yarim', vars: 1, tanim: 'İçinde bulunulan saatin yarım mumunun son fiyatı ÷ son kapanan saatin kapanışı − 1. Emir defterinde bu saatin başından bu yana değişim; bu saatte işlem olmadıysa %0. Sıcak coinlerde dakikada bir, ötekilerde 10 dakikada bir yenilenir.' },
  { k: 'r1', ad: 'Son saat', uzun: 'Son kapanan saatin getirisi', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', tanim: 'Son kapanan saatlik mumun kapanışı ÷ bir önceki kapanış − 1.' },
  { k: 'r3', ad: '3 sa', uzun: '3 saatlik getiri (kapanış)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', tanim: 'Son kapanış ÷ 3 saat önceki kapanış − 1.' },
  { k: 'd24', ad: '24 sa', uzun: '24 saatlik değişim (Binance)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'liste', vars: 1, tanim: 'Binance Alpha listesinin verdiği 24 saatlik değişim.' },
  { k: 'r24', ad: '24 sa (mum)', uzun: '24 saatlik getiri (kapanış)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', tanim: 'Son kapanış ÷ 24 saat önceki kapanış − 1 (tarayıcının r24 izi).' },
  { k: 'r72', ad: '72 sa', uzun: '72 saatlik getiri (kapanış)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', tanim: 'Son kapanış ÷ 72 saat önceki kapanış − 1. "Dipte bekleyen" evreni için en çok +%15 olmalı.' },
  { k: 'r7g', ad: '7 gün', uzun: '7 günlük getiri (kapanış)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', vars: 1, tanim: 'Son kapanış ÷ 168 saat önceki kapanış − 1.' },
  { k: 'r30', ad: '30 gün', uzun: '30 günlük getiri (kapanış)', grup: 'Fiyat', tip: 'yuzde', kaynak: 'mum', tanim: 'Son kapanış ÷ 720 saat önceki kapanış − 1.' },
  { k: 'konum24', ad: '24 sa konum', uzun: '24 saatlik aralıktaki konum', grup: 'Fiyat', tip: 'oran', kaynak: 'liste', tanim: 'Canlı fiyatın 24 saatlik en düşük (%0) ile en yüksek (%100) arasındaki yeri.' },
  { k: 'defterFiyat', ad: 'Defter fiyatı', uzun: 'Emir defteri fiyatı', grup: 'Fiyat', tip: 'fiyat', kaynak: 'yarim', tanim: 'Alpha emir defterindeki son fiyat: yarım mumun son fiyatı, bu saat için mum henüz gelmediyse son kapanış. Kurallar ve mum izleri bu fiyat dizisinden hesaplanır.' },
  { k: 'fark', ad: 'Defter farkı', uzun: 'Liste fiyatı ÷ emir defteri fiyatı − 1', grup: 'Fiyat', tip: 'yuzde', kaynak: 'yarim', tanim: 'Liste fiyatının (zincir üstü işlemleri de yansıtır) emir defteri fiyatından sapması. Sıfırdan uzaksa emir defteri seyrek işlem görüyor ve fiyatı bayat demektir: kurallar emir defteri mumlarıyla hesaplandığı için o coinde sinyal fiyatı piyasadaki fiyat olmayabilir.' },
  { k: 'kiv', ad: '7 gün çizgi', uzun: '7 günlük fiyat çizgisi', grup: 'Fiyat', tip: 'kiv', kaynak: 'mum', vars: 1, siralanmaz: 1, tanim: 'Son 7 günün kapanışları (4 saatte bir nokta). Yalnız biçim gösterir; ölçek her coin için ayrıdır.' },
  // ── Hacim · canlı ──
  { k: 'hacim24', ad: '24 sa hacim', uzun: '24 saatlik hacim (liste, toplam)', grup: 'Hacim · canlı', tip: 'usd', kaynak: 'liste', vars: 1, tanim: 'Binance Alpha listesindeki 24 saatlik toplam hacim (USD). Zincir üstü işlemleri de içerir; emir defteri mumlarının hacminden büyüktür.' },
  { k: 'islem24', ad: '24 sa işlem', uzun: '24 saatlik işlem sayısı (liste)', grup: 'Hacim · canlı', tip: 'sayi', kaynak: 'liste', tanim: 'Listedeki 24 saatlik işlem sayısı.' },
  { k: 'islemBoy24', ad: 'Ort. işlem', uzun: 'Ortalama işlem büyüklüğü (24 sa)', grup: 'Hacim · canlı', tip: 'usd', kaynak: 'liste', tanim: '24 saatlik hacim ÷ 24 saatlik işlem sayısı (USD).' },
  { k: 'ivme5', ad: '5 dk hacim hızı', uzun: 'Hacim ivmesi (5 dk)', grup: 'Hacim · canlı', tip: 'kat', kaynak: 'anlik', tanim: 'Son 5 dakikada 24 saatlik hacme NET eklenen tutar ÷ ortalama 5 dakikalık hacim (24 sa hacim ÷ 288). Yaklaşıktır: 24 saat önceki hacim pencereden çıktıkça net tutar küçülür. 24 saatlik hacmi 1.000 doların altındaki coinlerde hesaplanmaz.' },
  { k: 'hacim5', ad: '5 dk hacim', uzun: 'Son 5 dakikada eklenen hacim', grup: 'Hacim · canlı', tip: 'usd', kaynak: 'anlik', tanim: 'Son 5 dakikada 24 saatlik hacme net eklenen tutar (USD, yaklaşık).' },
  { k: 'islemIvme5', ad: 'İşlem ivmesi', uzun: 'İşlem sayısı ivmesi (5 dk)', grup: 'Hacim · canlı', tip: 'kat', kaynak: 'anlik', tanim: 'Son 5 dakikada eklenen işlem sayısı ÷ ortalama 5 dakikalık işlem sayısı.' },
  { k: 'hiz', ad: 'Bu saat hacim hızı', uzun: 'Bu saatin hacim hızı', grup: 'Hacim · canlı', tip: 'kat', kaynak: 'yarim', tanim: 'İçinde bulunulan saatin şu ana kadarki emir defteri hacmi ÷ (olağan saatlik hacim × saatin geçen kısmı). 1 = olağan hız. İlk 10 dakikada pay 10 dakika sayılır. Sıcak coinlerde dakikada bir, ötekilerde 10 dakikada bir yenilenir.' },
  { k: 'hl', ad: 'Hacim/Likidite', uzun: '24 sa hacim ÷ likidite', grup: 'Hacim · canlı', tip: 'kat', kaynak: 'liste', tanim: 'Listedeki 24 saatlik hacmin havuz likiditesine oranı. Havuzun günde kaç kez döndüğü.' },
  { k: 'hm', ad: 'Hacim/PD', uzun: '24 sa hacim ÷ piyasa değeri', grup: 'Hacim · canlı', tip: 'oran', kaynak: 'liste', tanim: 'Listedeki 24 saatlik hacmin piyasa değerine oranı.' },
  // ── Hacim · mum izleri ──
  { k: 'vk1', ad: 'Hacim artışı son saat', uzun: 'Son saatin hacim katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son kapanan saatin hacmi ÷ olağan saatlik hacim. Olağan = önceki 30 tam günün günlük hacim medyanı ÷ 24.' },
  { k: 'vk3', ad: 'Hacim artışı 3 sa', uzun: '3 saatlik hacim katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son 3 saatin hacmi ÷ olağan 3 saatlik hacim.' },
  { k: 'vk24', ad: 'Hacim artışı 24 sa', uzun: '24 saatlik hacim katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', vars: 1, tanim: 'Son 24 saatin hacmi ÷ olağan günlük hacim (tarayıcının lv1g izinin katı).' },
  { k: 'vk72', ad: 'Hacim artışı 3 gün', uzun: '72 saatlik hacim katı (K1 izi)', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', vars: 1, tanim: 'Son 72 saatin hacmi ÷ olağan 72 saatlik hacim (tarayıcının lv3g izinin katı). K1 kuralı en az 1,5 ister.' },
  { k: 'vk7g', ad: 'Hacim artışı 7 gün', uzun: '7 günlük hacim katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son 168 saatin hacmi ÷ olağan 7 günlük hacim.' },
  { k: 'nk72', ad: 'İşlem 72 sa ×', uzun: '72 saatlik işlem sayısı katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son 72 saatin işlem sayısı ÷ olağan (30 günlük medyandan).' },
  { k: 'szKat', ad: 'İşlem boyu ×', uzun: 'Ortalama işlem büyüklüğü katı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son 72 saatin ortalama işlem büyüklüğü ÷ olağan büyüklük. 1 üstü: işlemler büyüyor.' },
  { k: 'vz72', ad: 'Hacim z', uzun: 'Sağlam hacim z değeri (72 sa)', grup: 'Hacim · mum izleri', tip: 'z', kaynak: 'mum', tanim: 'Son 72 saatin ortalama saatlik hacminin logaritması, 30 günlük log-medyan ve MAD ile ölçeklenmiş (Uyanan Alpha PRO izleri).' },
  { k: 'nz72', ad: 'İşlem z', uzun: 'Sağlam işlem z değeri (72 sa)', grup: 'Hacim · mum izleri', tip: 'z', kaynak: 'mum', tanim: 'Aynı ölçek, işlem sayısı için.' },
  { k: 'medHacim', ad: 'Olağan günlük hacim', uzun: 'Olağan günlük hacim (30 gün medyanı)', grup: 'Hacim · mum izleri', tip: 'usd', kaynak: 'mum', vars: 1, tanim: 'Önceki 30 tam günün günlük emir defteri hacminin medyanı (USD). Araştırmada kâğıt kazancı günde 10 bin doların altındaki coinlerden geldi; alınabilirlik için bu sütuna bakın.' },
  { k: 'mhacim24', ad: '24 sa parite', uzun: 'Son 24 saatin parite hacmi', grup: 'Hacim · mum izleri', tip: 'usd', kaynak: 'mum', tanim: 'Son 24 kapanmış saatin emir defteri hacmi (USD), mumların alındığı paritede.' },
  { k: 'sessiz', ad: '7g/30g', uzun: 'Son 7 gün ÷ 30 gün hacim medyanı', grup: 'Hacim · mum izleri', tip: 'kat', kaynak: 'mum', tanim: 'Son 7 günün günlük hacim medyanı ÷ 30 günün medyanı. 1 altı: son hafta sessiz.' },
  { k: 'hacimEgim', ad: 'Hacim eğimi', uzun: '14 günlük hacim eğimi', grup: 'Hacim · mum izleri', tip: 'z', kaynak: 'mum', tanim: 'Son 14 günün günlük log-hacmine uydurulan doğrunun eğimi. Artı: hacim günden güne artıyor.' },
  // ── Konum ──
  { k: 'zirveOran', ad: 'Zirveye oran', uzun: 'Emir defteri fiyatı ÷ 90 günlük zirve', grup: 'Konum', tip: 'cubuk', kaynak: 'yarim', vars: 1, tanim: 'Emir defterindeki son fiyatın son 90 günün en yükseğine oranı. %25 ve altı K1 kuralının fiyat koşuludur (kural, kapanışla ölçer). Çubuktaki çentik %25 sınırıdır.' },
  { k: 'tepe90', ad: 'Zirve (kapanış)', uzun: 'Kapanış ÷ 90 günlük zirve (K1 izi)', grup: 'Konum', tip: 'oran', kaynak: 'mum', tanim: 'Son kapanış ÷ son 2160 saatin en yükseği (tarayıcının tepe90 izi). K1 en çok 0,25 ister.' },
  { k: 'dipOran', ad: 'Dibe uzaklık', uzun: 'Emir defteri fiyatının 30 günlük dibe uzaklığı', grup: 'Konum', tip: 'dip', kaynak: 'yarim', vars: 1, tanim: 'Emir defterindeki son fiyat ÷ son 30 günün en düşüğü − 1. "Dipte bekleyen" evreni en çok +%25 ister (kapanışla ölçer).' },
  { k: 'dip30', ad: 'Dip (kapanış)', uzun: 'Kapanış ÷ 30 günlük dip', grup: 'Konum', tip: 'kat', kaynak: 'mum', tanim: 'Son kapanış ÷ son 720 saatin en düşüğü (tarayıcının dip30 izi).' },
  { k: 'dar7g', ad: '7g aralık', uzun: '7 günlük fiyat aralığı', grup: 'Konum', tip: 'oran', kaynak: 'mum', tanim: '(7 günün en yükseği − en düşüğü) ÷ kapanış.' },
  { k: 'sik', ad: 'Sıkışma', uzun: 'Sıkışma (7 gün ÷ 30 gün aralığı)', grup: 'Konum', tip: 'oran', kaynak: 'mum', tanim: '7 günlük fiyat aralığı ÷ 30 günlük aralık. Küçük değer: fiyat dar bir bantta.' },
  { k: 'tabanSaat', ad: 'Dipten beri', uzun: '30 günlük dipten bu yana geçen süre', grup: 'Konum', tip: 'saat', kaynak: 'mum', tanim: 'Son 30 günün en düşük fiyatının görüldüğü mumdan bu yana geçen saat.' },
  { k: 'yukDip', ad: 'Yükselen dip', uzun: 'Yükselen dip', grup: 'Konum', tip: 'yuzde', kaynak: 'mum', tanim: 'Son 72 saatin dibi ÷ son 240 saatin dibi − 1. Artı: dipler yükseliyor.' },
  { k: 'oyn', ad: 'Oynaklık ×', uzun: 'Oynaklık oranı (72 sa ÷ 30 gün)', grup: 'Konum', tip: 'kat', kaynak: 'mum', tanim: 'Son 72 saatin saatlik getiri oynaklığı ÷ son 30 günün oynaklığı.' },
  // ── Liste bilgisi ──
  { k: 'borsa', ad: 'Borsalar', uzun: 'Listeli olduğu büyük borsalar', grup: 'Liste bilgisi', tip: 'borsa', kaynak: 'borsa', vars: 1, siralanmaz: 1, tanim: 'Coinin Alpha dışında işlem gördüğü büyük borsalar: Binance (spot ya da vadeli), OKX, Bybit. OKX ve Bybit eşleşmesi ad ve fiyatla yapılır: aynı adlı USDT çiftinin fiyatı Alpha fiyatını %20 içinde tutmalıdır.' },
  { k: 'bHacim', ad: 'Borsa hacmi', uzun: 'Borsalardaki 24 saatlik hacim', grup: 'Liste bilgisi', tip: 'usd', kaynak: 'borsa', tanim: 'Coinin OKX, Bybit ve Binance vadelideki USDT çiftlerinin 24 saatlik hacim toplamı (USD). Binance spot hacmi dahil değildir.' },
  { k: 'likidite', ad: 'Likidite', uzun: 'Havuz likiditesi', grup: 'Liste bilgisi', tip: 'usd', kaynak: 'liste', tanim: 'Binance Alpha listesindeki havuz likiditesi (USD).' },
  { k: 'mcap', ad: 'Piyasa değeri', uzun: 'Piyasa değeri', grup: 'Liste bilgisi', tip: 'usd', kaynak: 'liste', tanim: 'Dolaşımdaki arz × fiyat (liste).' },
  { k: 'fdv', ad: 'TSD', uzun: 'Tam seyreltilmiş değer', grup: 'Liste bilgisi', tip: 'usd', kaynak: 'liste', tanim: 'Toplam arz × fiyat (liste).' },
  { k: 'dolasim', ad: 'Dolaşım', uzun: 'Dolaşım oranı', grup: 'Liste bilgisi', tip: 'oran', kaynak: 'liste', tanim: 'Dolaşımdaki arz ÷ toplam arz.' },
  { k: 'sahip', ad: 'Sahip', uzun: 'Sahip sayısı', grup: 'Liste bilgisi', tip: 'sayi', kaynak: 'liste', tanim: 'Listedeki cüzdan (sahip) sayısı.' },
  { k: 'lm', ad: 'Likidite/PD', uzun: 'Likidite ÷ piyasa değeri', grup: 'Liste bilgisi', tip: 'oran', kaynak: 'liste', tanim: 'Havuz likiditesinin piyasa değerine oranı.' },
  { k: 'carpan', ad: 'Puan ×', uzun: 'Alpha puan çarpanı', grup: 'Liste bilgisi', tip: 'sayi', kaynak: 'liste', tanim: 'Binance Alpha puanında işlem hacmine uygulanan çarpan (1, 2 ya da 4).' },
  { k: 'yas', ad: 'Yaş', uzun: 'Alpha\'ya listelenmeden bu yana', grup: 'Liste bilgisi', tip: 'gun', kaynak: 'liste', tanim: 'Alpha\'ya listelendiği andan bu yana geçen gün. "Dipte bekleyen" evreni en az 14 gün ister.' },
  // ── Sinyal ──
  { k: 'sinyal', ad: 'Sinyal', uzun: 'Sinyal durumu', grup: 'Sinyal', tip: 'sinyal', kaynak: 'kural', vars: 1, siralanmaz: 0, tanim: 'AL: coin bir AL (alım) sinyali verdi; yanındaki yazı kâğıt işlemin durumudur (yeni, açık ve şu anki getirisi, hedefe ulaştı, stop oldu, süre doldu). Aday: coin "dipte bekleyen" evreninde, henüz sinyal vermedi; yanındaki noktalar K1 kuralının iki koşulundan kaçının tuttuğunu gösterir. Bu tarayıcı yalnız AL sinyali üretir; SAT sinyali yoktur.' },
  { k: 'arm', ad: 'AR-M puanı', uzun: 'AR-M model puanı', grup: 'Sinyal', tip: 'z', kaynak: 'kural', tanim: 'Mühürlenmemiş öneri dosyasındaki lojistik modelin puanı (yalnız evrendeki coinlerde). Eşik −0,716 (öğrenme döneminin üst %1\'i). Bağlam izleri panelde Alpha mumlarından yaklaşık hesaplanır.' },
  { k: 'oncekiPompa', ad: 'Önceki pompa', uzun: 'Önceki pompa sayısı', grup: 'Sinyal', tip: 'sayi', kaynak: 'mum', tanim: 'Coinin geçmişinde kapanışın 14 günlük dibin 2 katına ilk kez çıktığı olay sayısı. Geçmişin tamamı inene kadar eksik olabilir.' },
  { k: 'sonPompaGun', ad: 'Son pompa', uzun: 'Son pompadan bu yana (gün)', grup: 'Sinyal', tip: 'gun', kaynak: 'mum', tanim: 'Coinin son pompa başlangıcından bu yana geçen gün (en çok 365; hiç yoksa 365).' },
  // ── Vadeli ──
  { k: 'vadeli', ad: 'Vadeli', uzun: 'USDT-M vadeli kontratı', grup: 'Vadeli', tip: 'evet', kaynak: 'vadeli', tanim: 'Coin adı Binance USDT-M vadeli listesinde var mı. Eşleşme adla yapılır. Vadeli ucu bu konumdan kapalıysa boş kalır.' },
  { k: 'vFon', ad: 'Fonlama', uzun: 'Son fonlama oranı', grup: 'Vadeli', tip: 'fon', kaynak: 'vadeli', tanim: 'Vadeli kontratın son fonlama oranı.' },
  { k: 'vHacim24', ad: 'Vadeli hacim', uzun: 'Vadeli 24 saatlik hacim', grup: 'Vadeli', tip: 'usd', kaynak: 'vadeli', tanim: 'Vadeli kontratın 24 saatlik hacmi (USD).' },
  { k: 'vBaz', ad: 'Baz', uzun: 'Vadeli işaret fiyatı ÷ Alpha fiyatı − 1', grup: 'Vadeli', tip: 'yuzde', kaynak: 'vadeli', tanim: 'Vadeli işaret fiyatının Alpha fiyatına göre farkı.' },
  // ── Kimlik ve veri ──
  { k: 'zincir', ad: 'Zincir', uzun: 'Zincir', grup: 'Kimlik ve veri', tip: 'metin', kaynak: 'liste', tanim: 'Tokenın bulunduğu zincir.' },
  { k: 'parite', ad: 'Parite', uzun: 'Mumların alındığı parite', grup: 'Kimlik ve veri', tip: 'metin', kaynak: 'mum', tanim: 'Tarayıcının tanımı USDT paritesidir. USDT işlem görmüyorsa USDC, o da yoksa U kullanılır.' },
  { k: 'mumGec', ad: 'Mum gecikmesi', uzun: 'Mum gecikmesi (saat)', grup: 'Kimlik ve veri', tip: 'sayi', kaynak: 'mum', tanim: 'İzlerin hesaplandığı mum, olması gereken son kapanmış saatten kaç saat geride. 0 = güncel.' },
  { k: 'mumSay', ad: 'Mum sayısı', uzun: 'Önbellekteki saatlik mum sayısı', grup: 'Kimlik ve veri', tip: 'sayi', kaynak: 'mum', tanim: 'Bu coin için eldeki kapanmış saatlik mum sayısı. 2160\'tan azsa 90 günlük zirve daha kısa pencereden hesaplanır.' },
];
export const KOLON = Object.fromEntries(KOLONLAR.map((c) => [c.k, c]));
/** tablo başlığının üstündeki grup adı: "Hacim · canlı" ve "Hacim · mum izleri" tek başlıkta (Hacim) toplanır */
export const ustGrup = (c) => c.grup.split(' · ')[0];
/** İşaretli yüzde ("−%30", "+%100") satır sonunda işaretinden ayrılmasın: işaret ile % arasına görünmez birleştirici (U+2060) koyar. Yalnız akan metinde kullanılır. */
export const bolunmez = (m) => String(m).replace(/([−+])%/g, '$1\u2060%');
/** borsa kodlarının ekrandaki adı (sunucudaki BORSALAR ile aynı sıra) */
export const BORSA_AD = { BN: 'Binance', OKX: 'OKX', BYBIT: 'Bybit' };

// ───────────────────────────── Biçimler (Türkçe) ─────────────────────────────
const TR = 'tr-TR', nf = (o) => new Intl.NumberFormat(TR, o);
const NF = { tam: nf({ maximumFractionDigits: 0 }), bir: nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 }), iki: nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }), enCok1: nf({ maximumFractionDigits: 1 }), enCok2: nf({ maximumFractionDigits: 2 }) };
/** Büyük sayıların kısa yazımı: 1 milyondan küçükler TAM yazılır (144.589); üstü Mn (milyon), Mr (milyar), Tr (trilyon).
 *  "B" (bin) kısaltması milyarla karıştığı için kullanılmaz. hane: en çok kaç ondalık (1 ya da 2). */
export function kisaYaz(a, hane = 2) {
  if (a < 999999.5) return NF.tam.format(a);
  const B = [[1e6, ' Mn'], [1e9, ' Mr'], [1e12, ' Tr']]; let q = a >= 999.95e9 ? 2 : a >= 999.95e6 ? 1 : 0;
  const x = a / B[q][0];
  return (hane >= 2 && x < 100 ? NF.enCok2 : NF.enCok1).format(x) + B[q][1];
}
const yok = (v) => v === null || v === undefined || !Number.isFinite(v);
const ALT = '₀₁₂₃₄₅₆₇₈₉';
export const BOS = '–';
/** Fiyat: büyüklüğe göre hane. Çok küçük fiyatlarda sıfırlar alt simgeyle sayılır: 0,0₈5938 = 0,000000005938 */
export function fiyatYaz(v) {
  if (yok(v)) return BOS; const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 1000) return nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  if (a >= 1) return nf({ minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(v);
  if (a >= 0.0001) return nf({ minimumSignificantDigits: 4, maximumSignificantDigits: 4 }).format(v);
  const us = Math.floor(Math.log10(a)), sifir = -us - 1, rakam = Math.round(a / 10 ** (us - 3)).toString().padEnd(4, '0').slice(0, 4);
  return (v < 0 ? '−' : '') + '0,0' + String(sifir).split('').map((d) => ALT[+d]).join('') + rakam;
}
/** Yüzde: Türkçe yazımla işaret + % + sayı: +%8,1 · −%3,0 */
export function yuzdeYaz(v, isaret = true) {
  if (yok(v)) return BOS; const p = 100 * v, a = Math.abs(p);
  const s = a >= 1000 ? NF.tam.format(a) : a >= 100 ? NF.tam.format(a) : a >= 10 ? NF.bir.format(a) : NF.iki.format(a);
  return (p < 0 ? '−' : isaret && p > 0 ? '+' : '') + '%' + s;
}
export function usdYaz(v) { if (yok(v)) return BOS; const a = Math.abs(v); return (v < 0 ? '−' : '') + '$' + (a >= 1 ? kisaYaz(a, 2) : a === 0 ? '0' : nf({ maximumSignificantDigits: 2 }).format(a)); }   // 1 doların üstünde kuruş yazılmaz: "$13,88" ile "$13.438" karışmasın
const ZINCIR_KISA = { solana: 'SOL', ethereum: 'ETH', base: 'BASE', arbitrum: 'ARB', bsc: 'BSC', sui: 'SUI', tron: 'TRON', linea: 'LINEA', sonic: 'SONIC', polygon: 'POL', optimism: 'OP', avalanche: 'AVAX', aptos: 'APT', ton: 'TON' };
/** zincir adının rozet yazımı: bilinenler alışılmış kısaltmayla, bilinmeyenler tam adıyla (en çok 10 harf) */
export const zincirKisa = (z) => { const a = String(z || '').trim(); return ZINCIR_KISA[a.toLowerCase()] || (a.length <= 5 ? a.toUpperCase() : a.slice(0, 10)); };
export function katYaz(v) { if (yok(v)) return BOS; const a = Math.abs(v); return (v < 0 ? '−' : '') + '×' + (a >= 1000 ? kisaYaz(a, 1) : a >= 100 ? NF.tam.format(v) : a >= 10 ? NF.bir.format(v) : NF.iki.format(v)); }
export function sayiYaz(v) { if (yok(v)) return BOS; return (v < 0 ? '−' : '') + kisaYaz(Math.abs(v), 1); }
export function zYaz(v) { if (yok(v)) return BOS; return (v < 0 ? '−' : v > 0 ? '+' : '') + NF.iki.format(Math.abs(v)); }
export function oranYaz(v) { if (yok(v)) return BOS; const p = 100 * v, a = Math.abs(p); return '%' + (a >= 100 ? NF.tam.format(p) : a >= 10 ? NF.bir.format(p) : NF.iki.format(p)); }
export function gunYaz(v) { if (yok(v)) return BOS; return v < 2 ? NF.tam.format(Math.max(0, v * 24)) + ' sa' : NF.tam.format(v) + ' g'; }
export function saatYaz(v) { if (yok(v)) return BOS; return v < 48 ? NF.tam.format(v) + ' sa' : NF.bir.format(v / 24) + ' g'; }
export function fonYaz(v) { if (yok(v)) return BOS; return (v < 0 ? '−' : v > 0 ? '+' : '') + '%' + nf({ minimumFractionDigits: 3, maximumFractionDigits: 4 }).format(Math.abs(100 * v)); }
/** sütun tipine göre hücre metni */
export function hucreYaz(c, r) {
  const v = r[c.k];
  switch (c.tip) {
    case 'fiyat': return fiyatYaz(v);
    case 'yuzde': return yuzdeYaz(v);
    case 'usd': return usdYaz(v);
    case 'kat': return katYaz(v);
    case 'sayi': return sayiYaz(v);
    case 'z': return zYaz(v);
    case 'oran': case 'cubuk': return oranYaz(v);
    case 'dip': return yok(v) ? BOS : yuzdeYaz(v - 1);
    case 'gun': return gunYaz(v);
    case 'saat': return saatYaz(v);
    case 'fon': return fonYaz(v);
    case 'evet': return v === 1 ? 'Var' : v === 0 ? 'Yok' : BOS;
    case 'borsa': return Array.isArray(v) && v.length ? v.map((k) => BORSA_AD[k] || k).join(' · ') : BOS;
    default: return v === null || v === undefined || v === '' ? BOS : String(v);
  }
}
/** sıralama ve süzme için sayısal değer (sinyal sütunu için sıra puanı) */
export function sayisal(c, r) {
  if (c.k === 'sinyal') return (r.sIs === 'acik' ? 8 : 0) + (r.k1 ? 4 : 0) + (r.armGecti ? 2 : 0) + (r.evren ? 1 : 0) + (r.sT || r.k1T || r.armT ? 0.5 : 0);
  const v = r[c.k]; return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
/** saat ve tarih: yerel saat dilimi */
const SAAT_B = new Intl.DateTimeFormat(TR, { hour: '2-digit', minute: '2-digit', second: '2-digit' }), DAKIKA_B = new Intl.DateTimeFormat(TR, { hour: '2-digit', minute: '2-digit' });
const GUN_B = new Intl.DateTimeFormat(TR, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }), GUN_YIL_B = new Intl.DateTimeFormat(TR, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), TARIH_B = new Intl.DateTimeFormat(TR, { day: '2-digit', month: 'short', year: 'numeric' });
export const saatMetni = (sn) => (sn ? SAAT_B.format(new Date(sn * 1000)) : BOS), dakikaMetni = (sn) => (sn ? DAKIKA_B.format(new Date(sn * 1000)) : BOS), tarihMetni = (sn) => (sn ? TARIH_B.format(new Date(sn * 1000)) : BOS);
/** gün, ay ve saat; içinde bulunulan yıldan değilse yıl da yazılır */
export function gunSaatMetni(sn) { if (!sn) return BOS; const d = new Date(sn * 1000); return (d.getFullYear() === new Date().getFullYear() ? GUN_B : GUN_YIL_B).format(d); }
export const utcSaat = (sn) => (sn ? new Date(sn * 1000).toISOString().slice(11, 16) : BOS);
/** "12 sn önce", "4 dk önce", "3 sa önce", "2 gün önce" */
export function onceMetni(sn) { if (!Number.isFinite(sn)) return BOS; const a = Math.max(0, Math.round(sn)); return a < 90 ? a + ' sn' : a < 5400 ? Math.round(a / 60) + ' dk' : a < 172800 ? Math.round(a / 3600) + ' sa' : Math.round(a / 86400) + ' gün'; }
