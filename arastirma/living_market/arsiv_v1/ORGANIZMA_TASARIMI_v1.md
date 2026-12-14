# ORGANİZMA TASARIMI — Yaşayan grafiğin anatomisi, aktörleri ve senaryosu

**Uygulama:** `aggr/organizma/` (çekirdek, veri, çizim, motor) → `aggr/Organizma.json` (aggr.trade çalışma
alanı) · **Matematik:** [ORGANIZMA_MATEMATIGI.md](ORGANIZMA_MATEMATIGI.md) · **Testler:**
`testler/organizma.test.mjs` (13 test) · **Önizleme:** `aggr/organizma/onizleme.html`.

Etiketler: **[L]** literatür · **[B]** burada türetildi · **[D]** ölçüldü · **[V]** tasarım varsayımı ·
**[H]** hipotez.

---

## 1. Ana fikir

* Bir mumun kapanışı bir sonrakinin açılışıdır. Fiyat grafiği bir **zincirdir**.
* Zincir **iç içe** geçer: 1 saniyelik halkalar 5 saniyelik halkaları, onlar dakikalık halkaları doğurur
  (Matruşka).
* Bütün halkaların kökü emirlerdir: alıcı ve satıcı emirlerinin fiyata yansıması.

Organizma bu yüzden üç parçadan kurulur:

1. **Tek bir defterde toplanmış bütün BTC akışı** (CEX + DEX);
2. Bu akışı algılayan, ateşleyen, ölen ve çoğalan **atom-hücreler**;
3. Hücrelerin kolektif durumundan rejim kararı veren bir **beyin**.

Organizma iki şey "yapar": **yükselen ya da düşen trend**, veya **yatay piyasa**. Bunlar üç rejimin
süperpozisyonu olarak tutulur ve kanıt yettiğinde çöker.

Sinir benzetmesinin matematiksel karşılığı da yapının kendisidir. Kolu kaldırma sinyali (alt ölçek) gelmeden
kol (üst ölçek) kalkmaz. Bu **Önerme 1.1**'dir ve kesindir. Ama bu bir öngörü garantisi değildir.

---

## 2. Anatomi

| Organ | Matematik | Ne yapar | Uygulama |
|---|---|---|---|
| **Reseptörler** | Olay akışı | Her işlem ve her defter güncellemesi bir uyarıdır | `veri.js` |
| **Tekrar kodu (uzlaşı)** | Medyan oyu + Hampel reddi + baz farkı öğrenimi | Onlarca borsanın fiyatından tek ve gürültüsüz fiyat; kötü baskı reddi; karantina | `OrgUzlasi` |
| **Omurga (sinir lifi)** | Kalman yerel seviye | Verimli fiyat yolu | `OrgKalman` |
| **Zar** | Birleşik defter (1 bp ince histogram, her borsa kendi ortasına göre) | Fiyatın altında alış, üstünde satış duvarları | `defterTopla` |
| **Doku (Matruşka kafesi)** | 7 ölçek × 20 bant = 140 von Neumann hücresi; diyadik bantlar $2^\ell$ bp | Yaşayan hücreler: algılar, ateşler, ölür, komşusundan çoğalır | `OrgAlan`, `OrgOrgu` |
| **Sinir sistemi** | LIF ateşlemeleri, von Neumann komşuluğu boyunca yayılım | Sinyalin ince ölçekten kaba ölçeğe tırmanması | `OrgOrgu.seviye` |
| **Beyin** | Ölçek başına sağlam Wonham süzgeci + histerezisli çöküş | Her ölçekte rejim süperpozisyonu ve kararı; berraklık | `OrgWonham` |
| **Refleks yayı** | Hızlı döngü: 400 ms penceresinde akış yönünde sıçrama | Büyük süpürmede beyni beklemeden tepki (flaş + kayıt) | `refleksAra` |
| **Bağışıklık** | Hampel reddi, karantina, bekçi (bayat soket), Binance sıra sürekliliği, birim/aşırı işlem reddi | Veriyi gürültüden ve bozukluktan korur | `OrgUzlasi`, `OrgVeri.bekci` |

---

## 3. Aktörler ve roller

### 3.1 Hücre (Cell) — tek aktör tipi, iki soy

| Alan | Tanım |
|---|---|
| **Görevi** | Kafesteki alanında (ölçek $\ell$, bant $j$) kendi soyunun baskısını algılamak, yaşamak, ateşlemek; ölünce yerini en uygun komşunun kopyasına bırakmak |
| **Algıladığı** | $u_{\ell,j}$: bandındaki imzalı akış dengesizliği (etkinlik ağırlıklı) ile ayna bant defter dengesizliğinin genom karışımı (`karisim` geni); komşu ateşlemeleri |
| **Etkileşimi** | Yalnız von Neumann komşuları (§4): sinaptik uyarı/baskı, sinaptik saldırı/destek, ölüm sonrası yerine kurulma, istila |
| **Genom (şerit Φ)** | $\tau$ (zar sabiti), $\theta$ (eşik), $g_\text{in}$, $g_\uparrow$ (aşağıdan), $g_\leftrightarrow$ (yanal), $g_\downarrow$ (yukarıdan), `karisim`, refrakter; **soy** (Alıcı/Satıcı) |
| **Enerji** | $\Delta E=\Delta t\,[1{,}1\max(0,s u)-1{,}4\max(0,-s u)+0{,}07-\text{maliyet}(g)]+\text{ateş ödülü}+\text{sinaps}$; $0\le E\le10$ |
| **Üreme** | $E\ge8$ → enerjisi < 1,2 olan zayıf komşuya bölünür (kendi tarafı orada karşı kanıt görmüyorsa) |
| **Ölüm** | $E\le0$ → alan, uygunluğu en yüksek komşunun mutasyonlu kopyasıyla yeniden kurulur. Ayrıca istila: belirgin güçlü karşı soy komşu, yerel kanıt ona karşı değilse alanı alır |
| **Sınırı** | Başka hücrenin durumunu yazamaz. Alana hep **tam bir** hücre düşer (boş alan yok, patlama yok: $N=140$ sabit) |
| **Ürettiği veri** | Ateşlemeler (zaman, ölçek, bant, soy), bölge payları, doğum/ölüm/çevirme/istila sayaçları, Price seçilim terimi |
| **Katkısının ölçümü** | Yavru sayısı; Price denkleminde genlerin seçilim terimi; ablasyonda katmanın ek bilgisi (TREND_DETECTION A3–A5) |

**Neden tek tip [V]?** Alıcı ve satıcı popülasyonları aynı fiziğe tabidir. Fark yalnız soy işaretidir ve o
da şeridin bir genidir (stres altında mutasyona uğrayabilir). "Kâşif" ya da "savunucu" gibi roller önceden
verilmez. Genom kümelenmesinden çıkarsa ölçülür.

### 3.2 Beyin (Wonham çekirdekleri) — ölçek başına bir tane

| Alan | Tanım |
|---|---|
| Görevi | Ölçeğin kapanan mumundan rejim olasılıklarını güncellemek; eşik aşılınca çökmek (karar) |
| Gözlem | $z_r$ (getiri / sağlam ölçek), $z_f$ (mum içi akış dengesizliği), $z_b$ (dokunuşa yakın defter dengesizliği) |
| Çıktı | $\pi_\ell$ (süperpozisyon), karar ▲/▼/◆, berraklık, çöküş olayları |
| Sınır | Hücrelere doğrudan dokunmaz. Yalnız çöküşte o ölçeğe **hipermutasyon** sinyali gönderir (60 s, mutasyon ×3) |

### 3.3 Bağışıklık — ayrı tür değil, ortak katman

Gerekçe: `ACTOR_MODEL.md` §8. Uzlaşı katmanında Hampel reddi ve karantina vardır. Veri katmanında bekçi,
Binance `pu` sürekliliği, çapraz defter reddi ($bid\ge ask$ ise borsa defteri dışlanır) ve tek işlem
$>50$ M$ reddi bulunur.

### 3.4 Organlar — borsalar

* **İşlem:** aggr grafiğindeki 18 piyasa.
  * CEX vadeli: Binance, Bybit, OKX, Bitget, Gate, KuCoin, HTX, Kraken, BitMEX, Deribit, MEXC, Crypto.com.
  * CEX spot: Binance, Coinbase, Bitstamp.
  * DEX: Hyperliquid, dYdX, Aster.
* **Defter:** Binance vadeli, OKX takas, Bybit lineer, Hyperliquid (DEX).
* aggr akışı alınamazsa yedek soketler açılır: Binance, OKX, Bybit, Hyperliquid, Coinbase.

---

## 4. Komşuluk (von Neumann) ve sinyal yolu

```
                 ölçek ℓ+1  (j)        ← geri besleme g↓ (yukarıdan)
                      ▲
   (ℓ, j-1) ◄── yanal g↔ ──  (ℓ, j)  ── yanal g↔ ──► (ℓ, j+1)
                      ▼
                 ölçek ℓ-1  (j)        → aşağıdan yukarı g↑ (duyu → beyin)
```

* Aynı soydan komşunun ateşlemesi uyarır ve az besler.
* Karşı soydan komşunun ateşlemesi baskılar ve enerji yakar.
* Sinyal ancak komşuluk üzerinden, ölçek ölçek yukarı çıkabilir. Bu, Matruşka nedenselliğinin kafes
  karşılığıdır.

---

## 5. Tik başına yaşam döngüsü (100 ms)

1. **Uzlaşı:** etkin borsaların baz-düzeltilmiş fiyat medyanı; baz farkı öğrenimi.
2. **Omurga:** Kalman adımı. Matruşka mumlarında önce sınır işlenir, sonra fiyat yazılır (sınırdan sonra
   gelen veri eski muma girmez).
3. **Alan:** bant alanları sönümlenir (ölçek $\ell$ için $\tau=$ ölçek süresi) ve biriken işlemler
   eklenir.
4. **Kafes:** zamanı gelen ölçekler güncellenir. Tempo 100 ms (1 s ölçeği) ile 8 s (1 sa ölçeği)
   arasındadır. Algılama → LIF → ateşleme → enerji → ölüm/bölünme → istila. Sıra tohumlu karıştırmayla
   belirlenimcidir.
5. **Beyin:** kapanan mumlar Wonham'a verilir. Açık mumlar için kısmi önizleme yapılır (olabilirlik üssü
   = geçen süre oranı).
6. **Refleks:** 400 ms penceresinde akış yönünde sıçrama → olay.
7. **Çizim** (ayrı döngü, ≤ 30 fps): geçmiş kaydı (250 ms omurga, 1 s doku ve süperpozisyon), doku
   önbelleği 500 ms'de bir.

---

## 6. Senaryo: yükselişten dönüşe (organizmada nasıl görünür?)

| Evre | Piyasa | Organizmada beklenen (ölçülebilir) |
|---|---|---|
| 1 | Alış akışı baskın | İnce ölçeklerde alıcı ateşlemesi. Omurga camgöbeğine döner. 1s→5s→15s→1dk ▲ çöküşleri sırayla gelir. Alıcı dokusu omurgayı sarar |
| 2 | Alış yorulur, satış duvarı emer | Merkez bantlarda satıcı hücreleri iyileşir (tutma). Alıcı ateşlemesi seyrekleşir. İnce ölçek süperpozisyonu ◆'ya kayar |
| 3 | Satış saldırısı başlar | 1s ve 5s ▼'e çöker. Satıcı ateşlemeleri sinir şeridinde alttan yukarı tırmanır. **ÖNCÜ SİNYAL**: "alt ölçekler ▼ düşüşe çöktü (1s, 5s, 15s) — 1dk henüz dönmedi" |
| 4 | Fiyat döner | Satıcı dokusu yayılır (istila). 1dk ▼ çöker. Omurga pembeye döner. Refleks halkaları (süpürmeler) |
| 5 | Gürültü (tek büyük baskı, kısa sıçrama) | Hampel tek borsanın kötü baskısını reddeder. Student-t Wonham tek mumda çökmez. Taraflı seçmen dinamiği kısa süreli baskıda bölge değiştirmez (Moran sabitlenme ≈ $1/N$) |

Sentetik sınamada (testler 10–11) evre 1 ve 3'ün yapısal kısmı doğrulandı:

* ateşleme akış yönünü izler (> 5×);
* çöküş inceden kabaya tırmanır.

**Gerçek piyasada öncü sinyalin öngörü gücü test edilmedi [H-ORG1]**.

---

## 7. Görsel dil (mum yok)

| Öğe | Kodlama |
|---|---|
| Omurga | Uzlaşı fiyatı (Kalman). Koyu kontur + renk: bilinç ölçeğinin süperpozisyonu (camgöbeği yükseliş, pembe düşüş, mor yatay; karışım). Kalınlık ∝ √(etkinlik) |
| Doku | Her saniye 4 ince ölçeğin 20 bandı. Renk = soy, saydamlık = enerji × omurgaya yakınlık. Hafif bulanık; ateşleyen hücreler parlar |
| Zar | Başın sağında 4 bp bantlarda birleşik defter: altta alış, üstte satış |
| Kalp | Başta nabız atan parıltı |
| Refleks | Süpürme anında genişleyen halka |
| Sinir şeridi | Satır = ölçek (alt 1s → üst 1sa). Arka plan = o ölçeğin süperpozisyonu. Nokta = ateşleme. ▲▼◆ = çöküş |
| Beyin | Matruşka halkaları (iç 1s → dış 1sa). Açı = fiyat bandı (üst taraf fiyatın üstü). Nabızlar dışa yayılır. Çekirdek = bilinç ölçeğinin kararı ve yüzdesi; berraklık |
| Üst çubuk | Durum; bilinç ölçeği; zaman penceresi; mum kıyası (soluk, isteğe bağlı); zar; organlar (CEX/DEX sayısı, işlem/s, defter, akış kaynağı) |

---

## 8. aggr.trade'e yükleme

1. `node aggr/build-organizma.mjs` (dosya hazır: `aggr/Organizma.json`, ~124 KB).
2. aggr.trade → sağ alttaki **⋯** → **Settings** → **Workspaces** → **New** → **Upload template file** →
   `Organizma.json`.
3. aggr, özel betik içe aktarma uyarısı gösterir. Bu beklenir: motor borsaların herkese açık defter
   akışlarına bağlanır. Kodun okunur hâli `aggr/organizma/` klasöründedir. Emir gönderme kodu yoktur (test
   3 bunu denetler).
4. **Acil durdurma:** adrese `?organizma=kapali` eklenirse motor başlamaz.
5. **Followoney çalışma alanı etkilenmez:** ayrı kimlik (`organizma`), ayrı global (`window.ORGANIZMA`).

**aggr dışında önizleme:** `.claude/launch.json` → `organizma-onizleme` (yerel Python sunucusu), ardından
`http://localhost:8765/onizleme.html`. İşlemler doğrudan soketlerden gelir.

---

## 9. Ölçülenler [D] ve sınırlar

* **Çekirdek maliyeti:** 40 işlem/s'de tik başına < 1,5 ms (Node; i5-5200U). Durum ~140 hücre × 20 sayı.
* **Canlı önizleme (2026-12-01):**
  * 4 CEX + 1 DEX işlem akışı, 35–78 işlem/s;
  * 4/4 defter senkron (Binance artımlı + anlık görüntü);
  * hata yok.
  * İlk dakikada 1s ölçeği ▲ ve ◆ çöktü, fiyat sıçramasıyla eşzamanlı.
* **aggr.trade içinde canlı deneme bu oturumda yapılmadı.** Şablon içe aktarma kuralları ve aggr
  çözümleyici tuzakları test edildi (testler 1–3). Grafik bileşenine bağlanma ve işlem kuyruğu sarmalama,
  Followoney'de çalışan yöntemin aynısıdır. Kullanıcının aggr.trade'de içe aktarıp doğrulaması gerekir.
* **Öngörü gücü kanıtlanmadı.** Doğrulama: `TREND_DETECTION.md` (walk-forward, ablasyon, ön kayıt).
  Önce gerçek veriyle olay-çalışması yapılmalıdır. Araçlar: `ORGANIZMA.kayit()` (çöküş/refleks dökümü)
  ve `veri/btc_trades`.
* **Parametreler [V]:** enerji katsayıları, eşikler ve Wonham ortalamaları sentetik testlerle seçildi.
  Gerçek veride duyarlılık analizi yapılmadı.
