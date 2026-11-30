Sen bu projede benim kıdemli kantitatif geliştiricim ve trading araştırmacımsın. Aşağıdaki proje bir başka yapay zekâyla (Claude) uzun bir süreçte geliştirildi. Görevin: bu metni dikkatle oku, projenin şu anki durumunu, alınan kararları ve nedenlerini öğren, sonra iyileştirme ve geliştirmeye benimle devam et. Bana her zaman TÜRKÇE cevap ver; teknik terimleri sade benzetmelerle açıkla (İngilizce bilmiyorum). Kodun tamamına erişimin yok; ihtiyaç duyduğun dosyayı adıyla iste, ben yapıştırırım. Okuduktan sonra önce kısa bir "anladığım durum" özeti ve bana TEK bir soru/öneri ile başla.

=====================================================================
1) AMAÇ VE BEN KİMİM
=====================================================================
- OKX borsasında BTC-USDT-SWAP (vadeli) işlem yapan, price action / SMC / ICT ile çalışan bir scalper'ım.
- Tarzım: Üst zaman diliminde (1H/4H) trend yönündeki bir OB'ye (emir bloğu) fiyat geri çekilince 5 dakikalığa iniyorum, 5m'de CHoCH (yapı kırılımı) bekliyorum, sonra geri çekilmede ya 5m OB'den ya da 0,618 (OTE) seviyesinden limitle giriyorum; stop 5m dibin altında; çıkışı 15m/30m'deki FVG, FTR ya da likidite bölgesinden yapıyorum. Trendin tersine ASLA işlem açmam (direnç bölgesinden long almak ölümcül). Fiyat fraktal dalgalarla ilerler; hangi zaman diliminin düzeltmesi olduğunu doğru okumak hedef koymak için şarttır.
- Hedef ürün: aggr.trade sitesine yüklediğim TEK bir çalışma alanı (workspace) JSON şablonu. Dashboard YOK. aggr'ın kendi grafiği kullanılıyor; her şey grafiğin üstüne/yanına çiziliyor.
- Ekran istekleri: grafik OKX BTC-USDT-SWAP; layout ile bölme YOK, osilatör YOK; emir defteri SAĞDA; grafik her zaman temiz ve okunaklı — mumların üstünü kapatan kutu/baloncuk İSTEMİYORUM; profesyonel, kurumsal, göz yormayan tasarım; animasyonlar hafif (yalnız vurgulamada); grafik benimle "konuşsun" (kayan anlatıcı şerit); alarm/ses.

=====================================================================
2) ÇALIŞMA KURALLARI (KESİN)
=====================================================================
- Türkçe, sade anlatım; bir seferde tek karar sor.
- Gerçek veriyle doğrulanmamış başarı oranı ASLA gösterilmez. Her strateji iddiası: eğitim/sınama ayrımı (ilk 8 ay / son 4 ay), maliyet dahil, çoklu test uyarısı (Bonferroni, PBO). "Kanıt değil" olan şey öyle etiketlenir.
- Yalnız paper/sinyal; gerçek emir, API anahtarı, hesap yok.
- Lisans: aggr kodu GPL-3.0 — kopyalanmaz. LuxAlgo SMC (CC BY-NC-SA 4.0) yalnız OTE stratejisinin kırılım kaynağı, atıf metniyle gömülü.
- Önerilerimi körü körüne kabul etme; mantık ve veri süzgecinden geçir, gerekirse karşı çık.
- Grafiği kirletecek hiçbir şey ekleme; her yeni özellik "neyi nereye koyacağız" sorusundan geçmeli.

=====================================================================
3) PROJE YAPISI (Windows, C:\Users\follo\Desktop\Trading\Followoney, Node ≥ 22, "type":"module")
=====================================================================
aggr-native/
  build-template.mjs   → şablonu üretir: `npm run template` → aggr-native/Followoney.json (~267 KB). İçinde denetleyici (lint) çalışır.
  lint.mjs             → aggr betik çözümleyici tuzaklarını yakalar (aşağıda).
  indicators/motor.txt → aggr göstergesi "LIE · Motor": başında Türkçe açıklama, motor ONALTILIK (hex) metin olarak gömülü,
                         her mumda window.LIE.mum({...}) çağırır; kendi çizgisi boş (priceScaleId 'lie_gizli').
  indicators/fiyat.txt → OKX mumları (açık mavi #7CC6FF yükselen, açık pembe #FF9CCB düşen).
  engine/lie-engine.js → ana motor (sürüm 10). Yer tutucular: /*__SMC_CEKIRDEK__*/, /*__YAPI_CEKIRDEK__*/, /*__MTF_CEKIRDEK__*/
  engine/smc-cekirdek.js  → LuxAlgo SMC aktarımı (yalnız OTE için).
  engine/yapi-cekirdek.js → LIE Yapı: kendi piyasa yapısı motorumuz.
  engine/mtf-cekirdek.js  → BENİM stratejim (grafik ve geçmiş testte AYNI kod).
  engine/birlestir.mjs    → motorKaynagi() (dosyaları birleştirir), motoruYukle() (Node'da test için).
replay/   (geçmiş veri ve araştırma betikleri)
  klines_indir.mjs     → 12 ay 1m mum (data/history/klines-1m)
  akis_indir.mjs       → 12 ay: 1m mum + agresif alış hacmi (taker buy), dakikalık defter derinliği ±%1/2/3/5 (bookDepth),
                         5 dk açık pozisyon (OI) — Binance resmî arşivi data.binance.vision → data/history/akis/
  smc_strateji_testi.mjs → OTE varyantları;  yapi_testi.mjs → yapı motoru karşılaştırması + dönüş modeli;
  setup_fabrikasi.mjs  → 720 setup varyantı fabrikası;  setup_skoru.mjs → kalite skoru (ridge);
  mtf_strateji.mjs     → benim stratejim + Wyckoff (sonuçlar data/results/*.json)
tests/  → `npm test` (node --test "tests/*.test.mjs"): 54 test geçiyor; tests/cizim.test.mjs sahte aggr ortamında gerçek veriyle
          tüm çizim katmanlarını çalıştırır (duman testi); tests/yapi.test.mjs yapı motoru (geleceğe bakmama, tepe/dip sırası).
docs/ARASTIRMA_SETUP_TR.md → literatür (market maker matematiği, emir defteri, manipülasyon), "zehir → panzehir" tablosu, tüm sonuçlar.
Eski/askıda: lib/, adapters/, service/ (recorder), demo/ (dashboard — İSTENMİYOR, askıda), birlesik-defter (bant genişliğini tüketip aggr'ı bozduğu için bırakıldı).

=====================================================================
4) aggr.trade TEKNİK BİLGİLERİ (zor öğrenildi, bozma!)
=====================================================================
- Yükleme: aggr ⋯ → Settings → Workspaces → New → "Upload template file". Eski "LIE V4" çalışma alanını önce SİL (aynı id 'lie-v4').
- Şablon = çalışma alanı JSON (version 7): {version, createdAt, updatedAt, name, id, states:{settings, panes, chart}}. Üst düzeyde "type" ya da
  "formatName" OLMAMALI (biri göstergeyi, diğeri tüm veritabanını ezer). Tek pano: layout [{i:'chart', w:24, h:24}], markets ['OKEX:BTC-USDT-SWAP'],
  timeframe '300'. Fiyat ölçek kenar boşluğu {top: 0.066, bottom: 0.03} (üstte anlatıcı şerit için yer).
- aggr gösterge betiği çözümleyicisi metni regex ile yeniden yazar → TUZAKLAR: satır içinde "//" yorum sayılır (URL'ler bozulur → motor bu yüzden hex);
  `bar`, `time`, `vbuy` vb. yeniden yazılır (obj.bar( bile); satır başında `ad =` kalıcı değişken olur; `$ad` seri referansıdır; tek harfli/ayrılmış adlar
  sorunludur; histogram/area/baseline'da `var` ile başlayan tek argüman ham nokta sanılır. lint.mjs bunları yakalar — her değişiklikten sonra çalıştır.
- Betik `new Function` ile sandbox'sız çalışır → window, fetch, WebSocket erişilebilir. Motor: `if (!window.LIE || window.LIE.surum !== N) new Function(decode(hex))()`.
- Grafik: Tucsky lightweight-charts fork v4.1.0. Bileşen: document.querySelector('.pane-chart').__vue__ ağacında loadedIndicators + chartInstance olan nesne.
  priceToCoordinate / coordinateToPrice / timeToCoordinate kullanılır; zaman dilimi değişirken fiyat ekseni bir an boş kalır (null) → her katman korumalı.
- Test sırasında zaman dilimi değiştirmek: document.querySelector('#app').__vue__.$store.commit('chart/SET_TIMEFRAME','900').
- Tarayıcıdan erişilebilen uç noktalar (CORS açık): OKX REST books (sz=400) / books-full (sz=5000) / candles / open-interest, OKX WS trades + liquidation-orders;
  Binance fapi depth (WS diff + REST snapshot), aggTrade WS, openInterest + openInterestHist (5m), klines (taker buy dahil); Bybit orderbook + publicTrade WS;
  Bitget merge-depth; Gate order_book; Hyperliquid POST /info l2Book (nSigFigs 4 ve 3) + WS trades; dYdX indexer orderbook + WS v4_trades;
  Paradex orderbook; Lighter orderBookOrders (market_id=1 BTC). ERİŞİLEMEYEN: KuCoin, MEXC, Aster, Kraken, Bitfinex, Deribit, BitMEX, Phemex, edgeX.
- Veri notu: dYdX kasası fiyattan uzakta tek seviyede 29M$ gibi dev emirler veriyor (gerçek). Hyperliquid en derin DEX (±%1 ≈ 180M$). Paradex ihmal edilebilir.

=====================================================================
5) MOTOR SÜRÜM 10 — EKRANDA NE VAR
=====================================================================
- YAPI (LIE Yapı, kendi motorumuz): tepe/dip, fiyat ondan k×ATR(50) (k=2) geri çekilince kesinleşir (LuxAlgo her salınımı TAM 50 mum geç kesinleştiriyordu
  → "trend yanlış" görünüyordu). Kırılım kapanışla: trend yönünde son kırılımdan sonraki en uç salınım aşılırsa BOS; "güçlü dip/tepe" (son kırılımı yapan
  hareketin kökü) kırılırsa CHoCH. Emir bloğu = kırılımı yapan hareketin kök mumu; FVG üç mum boşluğu; likidite = süpürülmemiş kesin tepe/dip (BSL/SSL, EQH/EQL).
  Ayar: choch 'guclu' (varsayılan, grafik) / 'son' (son alçalan tepe — stratejimde 5m tetik).
- ÇİZİM İLKESİ: mumların üstüne kutu yok. Grafikte yalnız: BOS/CHoCH ince çizgileri, küçük HH/HL/LH/LL, noktalı "güçlü dip/tepe · CHoCH", en yakın
  BSL ve SSL ince sarı kesikli çizgi, süpürme ✕, ince sabit genişlikli LONG/SHORT etiketleri (mumun dışında, altında +R sonucu).
- ŞERİT (son mum ile panel arası, ~90–124 px, rightOffset ile boş tutulur): bölgeler (OB/FVG; grafiğin TF + bir alt + üstler + 4H + 1D, otomatik seçim)
  renkli dikey bloklar + etiketler; fiyat yaklaşınca 0,35 sn'de belirir + ses; "●" = içinde. Kurulum/OTE seviye etiketleri de şeritte.
- ÜST ŞERİT: solda trend çipleri (5m ▲ 15m ▲ 1H ▼ …) + bağlam (1H/4H ucuz-pahalı bölge, OI değişimi); sağda KAYAN ANLATICI (Web Animations, sola akar,
  üzerine gelince durur): yapı kırılımları, stop avı, bölgeye giriş, duran/çekilen/yığılan duvarlar, ±%1 alıcı-satıcı baskınlığı, emilim (güçlü tek yönlü
  akış ama fiyat gitmiyor), büyük işlemler (≥2M$), likidasyonlar, OI, kurulum olayları, 3 dk'da bir ÖZET. Ses+kart yalnız kurulum/OTE/bölgeye girişte.
- SAĞ PANEL (genişlik ~%16, 150–230 px): araç çubuğu (Alarm · Ses · Bölgeler · Defter · Isı) → ±%1 ALICI/SATICI payı → [ISI sütunu: birleşik defterin son
  45 dakikası, fiyat eksenine hizalı, 2 sn'de örnek, sayfa açıkken birikir | DERİNLİK sütunu: CEX (OKX, Binance, Bybit, Bitget, Gate) + DEX (Hyperliquid,
  dYdX, Paradex, Lighter), yüzdelik ölçek, duvar = ortancanın ≥3 katı + borsa harfi O B Y G T H D P L] → 5 dk agresif akış + son büyük işlemler + canlı borsalar.
  Isı haritası grafiğe UYGULANMAZ (bilinçli karar).
- Çekilen/yığılan duvar tespiti: ±%0,6 içinde ≥3M$ duvar, iki ardışık ölçümde (~2 sn) sürerse; fiyat gelmeden %65+ azalırsa "çekildi" (spoofing vekili).
- Performans: çizim en fazla ~4 kare/sn; sürekli animasyon yok; profil önbelleği 0,5 sn.
- DURUM: sürüm 10 üretildi ve testlerden geçti ama tarayıcıda GÖRSEL OLARAK HENÜZ DOĞRULANMADI (sürüm 9 doğrulanmıştı).

=====================================================================
6) ARAŞTIRMA VE KANIT (12 ay gerçek veri, Binance BTCUSDT, 2025-11-01..2026-11-01; maliyet: limit/hedef 2 bp, piyasa/stop 5+1 bp)
=====================================================================
- Yapı motoru karşılaştırması (kırılımdan sonra 1 ATR ilerleme oranı = "sağlıklı"): 4H'de LIE %66 vs LuxAlgo %54; 15m/1H'de benzer (LIE %55–56, Lux %57–61
  ama 50 mum geç). "Son alçalan tepe = CHoCH" GENEL yapı için 2,3× fazla dönüş ve daha az sağlıklı (4H %56) → grafikte 'guclu'.
- OTE 4H (LuxAlgo iç yapı, %70,5 limit, hedef bacak tepesi): ~50 işlem/yıl, +0,35…+0,45R, t≈2 — zayıf olumlu, grafikte ikinci strateji (mor).
- 5m/15m/1H OTE ve "4H trend + LTF CHoCH (piyasa girişi)" dönüş modeli: zarar.
- SETUP FABRİKASI (720 varyant: süpürme+geri alım, süpürme+CHoCH, yeniden test, emilim × filtreler htf/imb/dlt/oi/seans/ind × piyasa/limit × 2R/likidite):
  görülmemiş 4 ayda GEÇEN YOK, PBO %17. Ama filtreler tutarlı yardımcı: süpürmede OI düşüşü +0,094R (11/14), ucuz/pahalı bölge +0,084R (13/15), limit giriş
  +0,059R. Kalite skoru (ridge) sınamada sıralamayı doğru yaptı (üst üçte bir −0,05R, alt −0,24R) ama en iyi grup bile başa baş.
- BENİM STRATEJİM (mtf-cekirdek.js; 1H/4H trend yönündeki delinmemiş OB'ye değme → 36 mum içinde 5m CHoCH 'son' → bacağın %61,8'ine limit (36 mum geçerli)
  → stop 5m dip −0,1 ATR (risk ≥20 bp) → hedef 2R; 96 mum en fazla; tek işlem):
    1H+4H OB · %61,8 · 2R  → yılda ~80 işlem, ort. +0,25R, t 1,49; ilk 8 ay +0,27R, son 4 ay +0,19R  ← GRAFİKTE BU
    1H OB · %61,8 · 2R     → 48 işlem, +0,30R (eğitim +0,35 / sınama +0,15)
    4H OB · 5m OB giriş · 2R → 50 işlem, +0,35R (eğitim +0,20 / sınama +0,94)
  Dersler: 15m/30m "ilk engel" hedefi 2R'den KÖTÜ; POI'ye FVG eklemek bozuyor; 'guclu' CHoCH tetikte çok seyrek. 56 varyant → kanıt değil (eşik t≈3).
- Wyckoff spring/upthrust (1H aralık, 5m süpürme+geri alım): 8 varyantın hepsi zarar → eklenmedi.
- Literatür (docs'ta, kaynaklı): Avellaneda–Stoikov (envanter/rezervasyon fiyatı), Kyle λ, VPIN, Cont–Kukanov–Stoikov OFI, çok seviyeli/integrated OFI,
  Gould–Bonart kuyruk dengesizliği, Stoikov mikro-fiyat, karekök etki/gizli likidite, Osler stop kümelenmesi ve zincirleri, Chung–Bellotti destek/direnç,
  Cartea–Jaimungal–Wang spoofing, kripto likidasyon zincirleri (OI yakıt, defter tetik), wash trading. SMC/ICT'yi doğrudan sınayan akademik çalışma YOK.

=====================================================================
7) AÇIK İŞLER / ÖNERİLEN SONRAKİ ADIMLAR
=====================================================================
1. Sürüm 10'u aggr'da görsel doğrula (1m, 5m, 15m, 1H, 4H): şerit okunaklılığı, panel (ısı + derinlik), anlatıcı cümle sıklığı/eşikleri, etiket çakışmaları, hız.
2. Stratejimi güçlendir (her denemeyi ÖNCEDEN tanımla, eğitim/sınama ayrı raporla): OI düşüşü ve ucuz/pahalı bölge filtrelerini stratejime ekleme; kısmi kâr
   (1R'de yarım + 2R/likidite), stopu başa çekme; seans; 3m tetik; kayan pencere (walk-forward) ve PBO; örnek büyütmek için daha uzun veri (2–3 yıl).
3. Canlı paper günlüğü: grafikteki kurulumların gerçek zamanlı kaydı (sonradan sınama için).
4. Defter verisi "sağlıklı birleştirme": DEX kasa emirlerinin (dYdX) ağırlığı, borsa hacmine göre ağırlıklandırma seçeneği.
5. Saniye ölçeğinde giriş zamanlaması (çok seviyeli OFI) — kayıtçı (service/recorder.mjs) verisi birikince.

Hazırsan: önce bu durumu kendi cümlelerinle 8–10 maddede özetle, sonra bana tek bir soru sor ya da ilk adım için tek bir öneri yap. Kod istersen dosya adını söyle.
