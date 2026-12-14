# Organizma v2 — Hücrelerin Biyolojisi, Anatomisi ve Anayasası

Tarih: 2026-12-01 · Kod: `aggr/organizma/cekirdek.js` · Testler: `testler/organizma.test.mjs` (13 test)

Bu belge, v1'in yerine geçen ikinci tasarımın araştırma temelidir. v1'deki zaman dilimleri, Matruşka kafesi
ve "omurga" çizgisi kaldırıldı. Kullanıcının istekleri ve tasarımın karşılığı:

| İstek | v2'deki karşılığı |
|---|---|
| Zaman dilimi olmasın | Organizmanın saati **işlem hacmidir** (BTC). Hacim yoksa hiçbir hücre karar vermez, öğrenmez, acıkmaz. Test: "piyasa uyursa organizma uyur". |
| Çizgi ya da mum olmasın, görüntü yönlendirilmesin | Görüntü bir **izdüşümdür**. Hücrelerin yeri yalnız yerel kurallardan çıkar: temas itmesi, damar yayları, soy yapışması, inanç kemotaksisi. Fiyat geçmişi hiç çizilmez. |
| Öğrenen, evrimleşen, kendini geliştiren hücreler | Her nöron iki katmanlı dendritik bir hücredir. Sonuç gelince üç etkenli kuralla öğrenir; başarılıysa mutasyonla bölünür, başarısızsa ölür. İyi genomlar kök hücre arşivinde saklanır. |
| Emir tipleri doğru yansısın | L2 defter farkı işlemlerle eşlenip olaylara ayrılır: ekleme, iptal, dolum, yenilenme (gizli likidite), hayalet (hızlı ekle-çek) ve tasfiye. |
| Oynak olmasın, sağlıklı trend gösterilsin | Karar, hacim zamanında birikimli kanıt sınırına (drift-diffusion) ve histerezise bağlıdır. "Sağlıklı" etiketi yalnız uyum, berraklık, ölçülmüş isabet ve gerçekleşen göç birlikte yüksekse verilir. |
| Kontrolden çıkmasın, isyan olmasın | Anayasa her çekirdek adımında denetlenir: enerji korunumu; nüfus, tek hücre ve tek soy oy tavanları; p53 denetimi; Hayflick sınırı. Hücrelerin girdiyi, ödülü ya da kuralları değiştirecek hiçbir eylemi yoktur. |
| Doğru trend için ödül, enerjiyle beslensin | Ödül, uygun (proper) puanlama kuralıdır: log puanı. Doğru tahmin, sınırlı bir astrosit havuzundan enerji getirir. Yanlış ve emin tahmin enerji kaybettirir. |

---

## 1. Primitifler: biyolojiden hücreye

Her primitif doğrulanmış bir kaynağa dayanır (DOI'ler `kaynak_dogrulama.json` içinde Crossref ile denetlendi).
"Kullanılan biçim" sütunu, primitifin kodda tam olarak neye dönüştüğünü söyler. Biyolojinin kendisi taklit edilmez; yalnız
işe yarayan hesap alınır.

| # | Biyolojik primitif | Kaynak | Kullanılan biçim | Neden |
|---|---|---|---|---|
| B1 | Piramidal nöron = iki katmanlı ağ (dendrit dalları doğrusal olmayan alt birimlerdir) | Poirazi, Brannon, Mel 2003 · 10.1016/S0896-6273(03)00149-1; London & Häusser 2005 · 10.1146/annurev.neuro.28.061604.135703 | Her dal kendi alıcı alt kümesini toplar, `tanh` ile kıvrılır; soma dal çıktılarını ağırlıklı toplar, olasılığa çevirir | Tek hücre "VE/VEYA" etkileşimlerini öğrenebilir: akış ancak derinlik destekliyorsa |
| B2 | Uyarlanır eşik, ateşleme sıklığı uyumu | Brette & Gerstner 2005 · 10.1152/jn.00686.2005; Izhikevich 2003 · 10.1109/TNN.2003.820440 | Hücre yalnız \|z\| ≥ eşik + uyum ise **ateşler** (oy verir, ödül alır). Her ateşte uyum artar, sonra söner | Kanıtı olmayan hücre susar. Seyrek ve sakin bir organizma çıkar |
| B3 | Dopamin ödül tahmin hatası (RPE) | Schultz, Dayan, Montague 1997 · 10.1126/science.275.5306.1593; Sutton 1988 · 10.1007/BF00115009 | δ = r − r̄ (hücrenin beklediği ödül). \|δ\| öğrenme kapısını açar: 0,5 + \|δ\|, [0,5; 2] aralığında | Şaşırtıcı sonuçtan daha çok öğrenilir |
| B4 | Üç etkenli öğrenme + uygunluk izi (uzak ödül sorunu) | Frémaux & Gerstner 2016 · 10.3389/fncir.2015.00085; Izhikevich 2007 · 10.1093/cercor/bhl152 | Karar anında ∂z/∂θ iz olarak saklanır. Sonuç hacim ufku dolunca gelir: Δθ = η · kapı · (y − p) · iz | Sonuç, karardan yüzlerce BTC sonra gelir; iz bu boşluğu köprüler |
| B5 | Öngörücü kodlama (hata sinyaliyle öğrenme) | Rao & Ballard 1999 · 10.1038/4580; Friston 2010 · 10.1038/nrn2787 | Öğrenme işareti tahmin hatasıdır (y − p). Sessiz (ateşlemeyen) kararlar da yarım hızla öğrenir | Hücre konuşmadan da dünyayı öğrenir |
| B6 | Kısa süreli sinaptik depresyon | Tsodyks & Markram 1997 · 10.1073/pnas.94.2.719 | İşaretli alıcılar kaynak R ile çarpılır; sürekli doygun girdi R'yi düşürür (en az 0,2), 5 sn'de toparlanır | Uzun süren aşırı uyaran organizmayı kilitlemez |
| B7 | Eşleşmeyen (homeostatik) sinaptik ölçekleme | Turrigiano 2008 · 10.1016/j.cell.2008.10.008 | Ortalama güven (\|p − 0,5\|) tavanı aşarsa soma ağırlıkları %3 küçülür | Aşırı emin hücre kendiliğinden yatışır |
| B8 | Beyin enerji bütçesi (sinyal pahalıdır) | Attwell & Laughlin 2001 · 10.1097/00004647-200110000-00001 | Metabolizma = taban + sinaps başına maliyet (hacimle). Her ateşleme ayrıca enerji harcar | Gereksiz sinaps ve gevezelik bedel ödetir |
| B9 | Astrosit–nöron laktat mekiği | Pellerin & Magistretti 1994 · 10.1073/pnas.91.22.10625 | Enerji, işlem hacmiyle dolan sınırlı bir havuzdan gelir. Ödeme havuzla doyar (Michaelis–Menten) ve tek seferde havuzun yarısını aşamaz | Sınırlı besin → rekabet → taşıma kapasitesi |
| B10 | Mikroglia budaması | Paolicelli et al. 2011 · 10.1126/science.1202529 | Olgun hücrede \|w\| < 0,015 olan sinaps budanır. Sürekli zararlı hücre (beceri < −0,01) mikroglia ile ortadan kaldırılır | Kullanılmayan bağlantı söner, kötü hücre temizlenir |
| B11 | Apoptoz | Kerr, Wyllie, Currie 1972 · 10.1038/bjc.1972.33 | Enerjisi biten hücre ölür. Kalan enerjisi havuza döner (geri dönüşüm) | Kaynak kaybolmaz, yeniden dağılır |
| B12 | p53 bütünlük denetimi | Vousden & Lane 2007 · 10.1038/nrm2147 | Sayısal bozulma (NaN/sonsuz ağırlık ya da potansiyel) öğrenmeden sonra ve karar anında denetlenir; bozuk hücre ölür | Bozuk hücre karar vermeden yok edilir |
| B13 | Hayflick sınırı (telomer) | Hayflick 1965 · 10.1016/0014-4827(65)90211-9 | Her bölünmede telomer 1 azalır (başta 6). 0 olan soy bölünemez | Sonsuz kopyalanma yok |
| B14 | Kanserin ayırt edici özellikleri (sınırsız çoğalma, denetimden kaçış) | Hanahan & Weinberg 2011 · 10.1016/j.cell.2011.02.013 | Anayasa maddeleri bu özelliklerin her birine karşı yazıldı (bölüm 4) | "İsyan" tanımı budur |
| B15 | Physarum uyarlanır taşıma ağı | Tero, Kobayashi, Nakagaki 2007 · 10.1016/j.jtbi.2006.07.015; Tero et al. 2010 · 10.1126/science.1177894; Bonifaci, Mehlhorn, Varma 2012 · 10.1016/j.jtbi.2012.06.017 | Kılcallar: oylar kaynak, karar çekirdeği batan. Kirchhoff çözülür; dD/dt = f(\|Q\|) − γD | Kullanılan damar kalınlaşır, kullanılmayan söner. Kısa yol kazanır (test) |
| B16 | Karar = kanıt birikimi sınıra kadar | Gold & Shadlen 2007 · 10.1146/annurev.neuro.29.051605.113038; Ratcliff 1978 · 10.1037/0033-295X.85.2.59; Wang 2002 · 10.1016/S0896-6273(02)01092-9 | Ortak kanıt A, hacim zamanında sızıntılı biriktirilir. Durum yalnız sınır (z ≥ 1,2) aşılınca değişir, z ≤ 0,5'te dengeye döner, en az Hm/3 BTC bekler | Sakin, titremeyen karar |
| B17 | Çoğunluk algılama (quorum) | Miller & Bassler 2001 · 10.1146/annurev.micro.55.1.165 | En az 3 oy veren hücre ve %25 uyum yoksa organizma "belirsiz" kalır | Az sayıda hücre organizma adına konuşamaz |
| B18 | Dengeli uyarım/ketleme | van Vreeswijk & Sompolinsky 1996 · 10.1126/science.274.5293.1724 | Payda = max(OY0 + Σoy, kırpılmamış toplam): tek hücre en çok %6, tek soy en çok %30 | Kaotik baskınlık yok |
| B19 | Uygun puanlama kuralları | Gneiting & Raftery 2007 · 10.1198/016214506000001437 | Ödül r = ln(p_y / 0,5). Yalnız gerçek olasılığı söylemek ödüllendirilir | Ödül hilesi yapılamaz (bölüm 3) |
| B20 | İçsel zaman (olay/hacim saati) | Ané & Geman 2000 · 10.1111/0022-1082.00286; Glattfelder et al. 2011 · 10.1080/14697688.2010.481632 | Ufuklar ve ölçekler BTC hacmidir; saat dilimi yoktur | Piyasa hızlanınca organizma da hızlanır |
| B21 | Doğal seçilim / Price denklemi | Price 1970 · 10.1038/227520a0 | Bölünme (enerji + beceri + olgunluk) ve ölüm ile genom sıklıkları değişir | Kendini geliştiren nüfus |

**Bilerek alınmayanlar:**

| Primitif | Neden alınmadı |
|---|---|
| BCM kayan eşiği (10.1523/JNEUROSCI.02-01-00032.1982) | Denetimsiz özellik seçiciliği için uygundur, ama buradaki öğrenme işareti gözetimli (sonuçtan). Eklense ölçülmemiş bir serbestlik getirirdi. |
| Turing morfogenezi (10.1098/rstb.1952.0012) | Desen dayatırdı. Kullanıcı "biçimi yönlendirme" dedi. |
| Biyoelektrik desen belleği (Levin 2014) | Hücreler arası gerilim haritası ölçülebilir bir katkı sağlamadan karmaşıklık ekler; aday olarak duruyor. |

## 2. Hücre anatomisi (atom düzeyi)

```
            alıcılar x (22; hacim zamanında, kısa süreli depresyonla uyumlu)
                 │ seçilmiş alt kümeler (genom: dal başına 3-5 alıcı + sabit)
     ┌───────────┼───────────┐
   dal 1       dal 2  …    dal K (2-4)      u_k = Σ_j w_kj x_j ,  h_k = tanh(u_k)       ← dendritler
     └───────────┼───────────┘
               soma            z = b + Σ_k a_k h_k ,  p = clip(σ(z), 0.03, 0.97)            ← çekirdek
                 │
      eşik: |z| ≥ esik + uyum ?  ── evet → ATEŞ (oy + ödül hakkı)    hayır → SESSİZ (yalnız öğrenir)
                 │
      iz (∂z/∂θ) saklanır ── hacim ufku H dolunca ── y = 1[Δ > ζ·σ] ── öğrenme + enerji
```

**Genom** (kalıtılır, mutasyonla değişir; sınırlar anayasadır):

| Gen | Anlam | Aralık | Mutasyon |
|---|---|---|---|
| H | Tahmin ufku (BTC hacmi) | 20 – 4000 | × e^{0,25 N(0,1)} |
| adim | Kararlar arası hacim / H | 0,15 – 0,5 | + 0,05 N |
| zeta | Ölü bölge (σ'nın katı; küçük hareket puanlanmaz) | 0 – 0,8 | + 0,08 N |
| eta | Öğrenme hızı | 0,004 – 0,08 | × e^{0,25 N} |
| esik | Ateşleme eşiği | 0 – 0,6 | + 0,06 N |
| dal | Dal başına alıcı listesi | 2-4 dal, 3-5 alıcı + sabit | %30 olasılıkla bir sinapsın alıcısı değişir (yeni sinaps sıfırdan başlar) |

**Epigenetik bellek:** Bölünmede ağırlıklar küçük gürültüyle kopyalanır. Ölen başarılı hücrelerin genomu ve
ağırlıkları kök hücre arşivinde saklanır (en iyi 12). Yeni kök hücrelerin yarısı bu arşivden türer.

**Alıcılar (22):**

| Alıcılar | Anlam |
|---|---|
| akış ×5 | 8, 40, 200, 1000, 5000 BTC ölçeklerinde işaretli işlem akışı / toplam akış |
| sapma ×5 | Aynı ölçeklerde log fiyatın hacim-üstel ortalamasından sapması (gürbüz z) |
| derinlik yakın, derinlik uzak | ±5 bp ve 5–25 bp alış/satış derinliği dengesizliği |
| emir akışı | ±10 bp içinde (ekleme − iptal − dolum) alış eksi satış (OFI benzeri) |
| iptal | Satıştaki iptal eksi alıştaki iptal (satıcı geri çekiliyorsa +) |
| hayalet | Hayalet likidite dengesizliği |
| yenilenme | Gizli likidite dengesizliği |
| tasfiye | Zorunlu kapanış akışı |
| DEX akışı | Hyperliquid, dYdX, Aster işaretli akışı |
| borsa dağılımı, etkinlik | İşaretsiz bağlam alıcıları (dal içinde kapı görevi görür) |
| OKX sapması | Dış alıcı (yalnız BTC Terminal besler): OKX'in birleşik fiyattan geçici sapmasının z/3 değeri; 3 sn tazelenmezse 0. Hücreler bu farkın yönü öngörüp öngörmediğini kendi karneleriyle sınar |
| sabit | Önyargı girdisi |

## 3. Ödül ve enerji (metabolizma)

Ödül yalnız sonuçtan gelir. Hücre ödülü göremez, değiştiremez ve kendine yazamaz.

- **Puan.** Ateşlemiş bir kararın ufku dolunca: Δ = (ln P_son − ln P_karar)·10⁴ bp. \|Δ\| ≤ ζ·σ ise sonuç nötrdür (puan yok).
  Değilse y = 1[Δ > 0] ve r = ln(p_y / 0,5).
  - r > 0 yalnız gerçekten doğru ve dürüst olasılık için beklenir (uygun puanlama kuralı).
  - 0,5 söyleyen hücre 0 alır.
  - Aşırı emin ve yanlış hücre büyük kaybeder.
- **Gelir.** istek = ÖDÜL · r · kapsama; kapsama = adim·H/100 BTC. Böylece kısa ve uzun ufuklu hücreler hacim başına
  eşit muamele görür.
  - istek > 0 ise havuzdan ödenir: ver = min(istek · h/(h+K), h/2).
  - istek < 0 ise enerji ısı olarak kaybolur.
- **Gider.**
  - Metabolizma: (0,003 + 0,0003 · sinaps sayısı) · ΔV/100. Yalnız hacim akarken işler.
  - Ateş: 0,002 · kapsama.
- **Havuz.** Hacimle dolar (1,6 / 100 BTC), en çok 8. Tavanı aşan enerji taşma olarak kaybolur.
- **Defter (muhasebe), test edilir:**
  Σ E + havuz = başlangıç + giriş + harici (kök hücreler) − metabolizma − ateş − kayıp − bölünme − taşma.

**Ödül hilesi neden yapılamaz?**

| Olası hile | Neden işe yaramaz |
|---|---|
| Hep 0,5 söylemek | Ödül 0, metabolizma sürer, hücre ölür |
| Hep emin olmak | Yanlış çıkınca ln(0,03/0,5) = −2,8 kayıp |
| Yalnız kolay anlarda konuşmak | Bu hile değil, istenen davranıştır. Yine de gelir yalnız doğru yön ve dürüst olasılıkla gelir |
| Sonucu görmek (sızıntı) | Karar anındaki fiyat saklanır; sonuç ancak hacim ufku dolunca gelir |
| Girdiyi değiştirmek | Hücrenin girdiye, fiyata ya da havuza yazma yolu yoktur. Çekirdek onları dışarıdan çağırır |

Bu tasarım, yapay zekâ güvenliğindeki "ödül hilesi" sorununun bilinen çaresidir: ödül, ölçülen gerçek
sonuca bağlı uygun bir puanlama kuralıdır (Amodei et al. 2016, arXiv:1606.06565).

## 4. Anayasa (isyan yok)

Her çekirdek adımında `anayasa()` denetlenir. İhlal sayacı sıfır kalmalıdır; testler bunu ister.

| Madde | Kural | Karşı koyduğu "kanser" özelliği | Test |
|---|---|---|---|
| A1 Enerji korunumu | Muhasebe eşitliği 1e-6 içinde | Yoktan enerji (sınırsız büyüme sinyali) | yoktan enerji verilince yakalanır |
| A2 Nüfus tavanı | N ≤ 112. Doluyken bölünme yok (temas ketlemesi) | Sınırsız çoğalma | ✓ |
| A3 Soy kopyalama tavanı | Bir soy nüfusun %25'ini aşacaksa bölünemez | Klonal genişleme | tek soy saldırısında bölünme yok |
| A4 Oy tekeli | Karardaki pay tek hücre ≤ %6, tek soy ≤ %30 | Diktatör hücre | ✓ |
| A5 Olasılık sınırı | p ∈ [0,03; 0,97] | Sonsuz güven | ✓ |
| A6 Ağırlık sınırı | \|w\|, \|a\|, \|b\| ≤ 3; zayıf sönüm | Patlayan sinaps | ✓ |
| A7 p53 | NaN/sonsuz → ölüm (karar anında ve öğrenmeden sonra) | Genom bozulması | bozuk hücre ölür |
| A8 Hayflick | Telomer 6, her bölünmede −1 | Ölümsüzlük | ✓ |
| A9 Mikroglia | Olgun ve sürekli zararlı hücre temizlenir | Denetimden kaçış | — |
| A10 Görev sınırı | Hücrenin tek eylemi bir olasılık söylemektir. Görünüm katmanı çekirdeği yalnız okur | Görev dışı davranış | betik denetimi (emir gönderme kodu yok) |
| A11 Sessizlik | Hacim yoksa hiçbir şey olmaz | Saatle sürüklenme | piyasa uyursa organizma uyur |
| A12 Belirlenimcilik | Tohumlu rastgelelik, saatsiz çekirdek | Tekrarlanamayan davranış | aynı tohum = aynı organizma |

## 5. Emir tipleri → hücre olayları

L2 defter, borsaya göre 100–500 ms aralıklı görüntüdür; tek tek emirleri göstermez. Her borsada, mutlak 1 bp
kutularda ardışık iki görüntünün farkı (Δ), o borsanın aynı kutudaki işlemleriyle (F) eşlenir:

| Emir olayı | Nasıl çıkarılır | Hücre karşılığı | Görüntü |
|---|---|---|---|
| Limit ekleme | Δ > 0 | Doku hücresi doğar | Toz belirir (alış alt yarı, nane; satış üst yarı, gül) |
| Dolum (gerçekleşen) | Δ < 0, bekleyen işlem kredisiyle karşılanan kısım | Fagositoz: piyasa emri dokuyu yer | Toz merkeze çekilip kehribarlaşır |
| İptal | Δ < 0, krediyle karşılanmayan kısım | Apoptoz | Toz söner, genişleyip kaybolur |
| Hayalet | Eklendikten ≤ 2 sn sonra hiç dolmadan iptal | Güvenilmez hücre | Halka (içi boş) |
| Yenilenme (buzdağı/gizli) | İşlem oldu ama seviye 3 adım boyunca azalmadı | Rejenerasyon | Çift halkalı toz |
| Piyasa emri | İşlem akışı (saldırgan taraf) | Besin akışı; hücrelerin alıcıları | Hücrelerin ateşlemesi |
| Tasfiye | aggr `liquidation` işaretli işlem / Binance forceOrder | Nekroz dalgası | Yarım dalga (üst: kısa kapanışı, alt: uzun kapanışı) |
| Emir değiştirme | L2'de ayırt edilemez (iptal + ekleme olarak görünür) | — | Dürüst sınır |

**Sınırlar (dürüstçe):**

- Aynı adımda aynı kutuda hem ekleme hem iptal olursa yalnız net fark görülür. Bu yüzden sayılar alt sınırdır.
- İşlem ve defter akışları farklı soketlerden gelir. Eşleme 3 adımlık (≈750 ms) kredi penceresiyle yapılır; geç
  gelen defter güncellemesi az da olsa yanlış "yenilenme + iptal" çifti üretebilir.
- Seviye sayısı sınırlı defterlerde (OKX 400, Bybit 200, Hyperliquid 20 seviye) ufuk, iki görüntünün en yakın
  sınırıdır. Ufuk dışındaki değişim olay sayılmaz.
- "Hayalet" bir davranış imzasıdır, manipülasyon kanıtı değildir. Piyasa yapıcıların teklif güncellemesi de böyle görünür.
- Tek tek emirleri görmek için L3 akışı gerekir; bu, sonraki adaylar arasındadır.

## 6. Organizmanın kararı

1. **Oy.** Oy hakkı için üç koşul var:
   - son kararında ateşlemiş olmak;
   - en az 5 puanlı sonuç;
   - beceri > 0 (ateşli kararların r'sinin üstel ortalaması).

   Ağırlık: beceri × min(1, yaş/30). Ardından tek hücre ve tek soy tavanı uygulanır (A4).
2. **Ortak inanç.** L = Σ oy·logit(p) / payda. Bu logaritmik görüş havuzudur; log puanı için doğal birleştiricidir.
3. **Birikim.** Hacim zamanında, ağırlıklı ufuk ortalaması Hm ile sızıntılı biriktirilir:
   A ← A + (L − A)(1 − e^{−ΔV/Hm}). zA = gürbüz ölçekli A.
4. **Durum (histerezisli).** Durum değişikliği için en az Hm/3 BTC beklenir.

   | Koşul | Durum |
   |---|---|
   | Oy veren < 3 | belirsiz · öğreniyor |
   | Uyum κ < 0,25 | belirsiz · çatışma |
   | \|zA\| ≥ 1,2 | yükseliş ya da düşüş |
   | \|zA\| ≤ 0,5 | denge |
   | Arada | önceki durum korunur |

5. **Sağlık** = κ × min(1, \|zA\|/2) × güven × göç.
   - güven: organizmanın kendi ön-kayıtlı log puanına bağlıdır, (0,5 + ew/0,02) ∈ [0, 1]. 30 sınamadan önce 0,3.
   - göç: son Hm BTC'de fiyat inanç yönünde gittiyse 1, gitmediyse 0,5.

   Panelde "Sağlıklı" yazması için sağlık ≥ 0,45 gerekir; altında "Kırılgan" yazar.
6. **Karne.** Organizma her Hm/4 BTC'de bir olasılık söyler; ufuk dolunca puanlanır. Ortalama log puanı, Brier ve
   duruma göre sonraki getiri hesaplanır. Bu ön-kayıtlı (prequential) değerlendirmedir: her tahmin sonucu
   bilinmeden verilir.
