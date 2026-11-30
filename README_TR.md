# LIE V4 — Liquidity Intelligence Engine

BTCUSDT USDⓈ-M perpetual için **yalnız okuyan** (read-only) likidite analizi ve olasılıksal 1 dakikalık tahmin.
Canlı emir gönderimi **KAPALI**; kararlar yalnız **PAPER / SIGNAL**. API anahtarı gerekmez.

İki parça:
- **A) aggr.trade native şablonu** — `aggr-native/LIE_V4_TRADE_ONLY_aggr_template.txt`. Yalnız aggr'ın işlem
  verisiyle çalışır (`TRADE_ONLY`). Dış bağlantı yapmaz, L2 iddiası yoktur.
- **B) Yerel L2 servisi + terminal** — Binance + Hyperliquid emir defteri, kuyruk tepkisi, LPE, Bayes karışımı,
  maliyetli karar kapısı, kayıt / tekrar oynatma, gerçek veriyle walk-forward backtest.

Gereksinim: Node.js ≥ 22.4. Hiçbir npm paketi yok (`npm install` gerekmez).

## Hızlı başlangıç
```bash
cd Followoney
npm test                     # 37 otomatik test
npm run history              # Binance resmî arşivinden son 45 gün (gerçek veri) -> data/history
npm run backtest             # walk-forward + ablation -> data/results (model-latest.json dahil)
npm run live                 # canlı terminal: http://localhost:8787  (kayıt da tutar)
```
Diğer modlar:
```bash
node service/server.mjs --mode replay --speed 30 --port 8789   # kayıtlı GERÇEK günlüğü tekrar oynat
node service/server.mjs --mode demo --port 8788                # SENTETİK (SIMULATED ONLY filigranlı)
node service/recorder.mjs                                      # yalnız kayıt (ekransız)
node replay/replay_runner.mjs                                  # günlüğü işle + tekrar üretilebilirlik SHA256
node aggr-native/build-template.mjs                            # aggr şablonunu yeniden üret
```

## aggr.trade şablonunu içe aktarma (ANA ÜRÜN)
Ayrı bir dashboard kullanılmaz; her şey aggr.trade'in kendi grafiğinde görünür.
1. aggr.trade → sağ alttaki **⋯** → **Settings** → **Workspaces** → **New** → **Upload template file**
2. `aggr-native/LIE_V4_TRADE_ONLY.json` dosyasını seçin, güvenlik uyarısını ve içe aktarmayı onaylayın.
3. Grafik başlığı: **"LIE V4 · TRADE_ONLY · BTCUSDT perp (L2 yok)"**.

Yerleşim: tek pano, grafik tüm ekran. Dikeyde:
- %3–%76 fiyat mumları + **LONG (yeşil blok, mum altında) / SHORT (kırmızı blok, mum üstünde)** işaretleri
- %78–%92 LPE_trade (+ belirsizlik bandı, ±eşik kesikli çizgileri)
- %93–%100 Akış (NAD). Likidasyon, LPE eğim/ivme, borsalar arası ayrışma aynı şeritte, varsayılan gizli (göstergeden açılır).

İşaret kuralı **TASLAK**: LPE bir önceki kapanmış barda ±eşiği kesince sonraki barda işaret. 45 günlük gerçek veride
maliyet sonrası kârlı çıkmadı: `node replay/sinyal_testi.mjs`. Ayarlar (eşik, tau, ka) LPE ve işaret göstergelerinde aynı tutulmalı.
Piyasalar: yalnız USDT teminatlı perpetual'lar (Binance, Bybit, OKX, Bitfinex). Spot / inverse / USDC karıştırılmaz.

## Gerçek veri toplama
- Canlı servis veya `service/recorder.mjs` ham mesajları `data/journal/*.jsonl.gz` içine ekler (saatte ~70 MB).
- 24–72 saat kesintisiz kayıt hedeflenir; bilgisayar uykuya geçmemeli.
- Kayıt birikince L1 OFI / kuyruk tepkisi / borsalar arası uzmanlar (B3/B5/B6) eğitilebilir; şu an `UNTESTED`.

## Klasörler
| Klasör | İçerik |
|---|---|
| `aggr-native/` | şablon, gösterge betikleri, aggr çözümleyici denetimi |
| `adapters/` | `binance_usdm.mjs`, `hyperliquid.mjs` |
| `lib/` | defter, özellikler, LPE, Bayes, kalibrasyon, ölçütler, risk, günlük, işlem hattı |
| `replay/` | `binance_history.mjs`, `walk_forward.mjs`, `replay_runner.mjs` |
| `service/` | `server.mjs`, `recorder.mjs`, `demo_feed.mjs` |
| `demo/` | terminal arayüzü |
| `tests/` | `book`, `features`, `forecast`, `risk`, `no_lookahead`, `template` |
| `docs/` | mimari, matematik, veri yetenekleri, gerçek veri sonuçları, sınırlar |

## Veri kökeni etiketleri
`REAL` canlı gerçek veri · `REPLAY` kaydedilmiş gerçek verinin tekrarı · `DEMO` sentetik (sonuç tablolarında asla kullanılmaz).
