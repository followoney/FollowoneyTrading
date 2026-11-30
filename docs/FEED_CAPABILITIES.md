# Veri akışı yetenekleri (FEED_CAPABILITIES)

Doğrulama tarihi: 21 Kasım 2026. aggr kaynak sürümü: `Tucsky/aggr@41c1609` (3 Mayıs 2026, aggr.trade 3.8.3).

## aggr.trade içinde ne var, ne yok

| Veri | aggr'da var mı | Kanıt |
|---|---|---|
| İşlemler (`vbuy`, `vsell`, `cbuy`, `csell`) | Var | `src/components/chart/buildUtils.ts` → `DATA_PROPS` |
| Likidasyonlar (`lbuy`, `lsell`) | Var | aynı yer; adaptörler `emitLiquidations` |
| Piyasa bazında OHLC/hacim (`BORSA:çift.close` vb.) | Var | `parseMarkets` |
| **L2 emir defteri / derinlik** | **Yok** | `src/worker/exchange.ts` yalnız `emitTrades` / `emitLiquidations`; Binance/Bybit/Hyperliquid adaptörleri yalnız trade + liquidation aboneliği açar |
| Bireysel emir iptali (L3) | Yok | Hiçbir adaptörde yok; ayrıca hiçbir halka açık BTC perp akışı L3 vermez |

Not: aggr gösterge betikleri `new Function(...)` ile **kum havuzu olmadan** çalışır; teknik olarak bir betik
kendi WebSocket'ini açabilir (bunu ilk "Birleşik Defter" denemesinde kanıtladık). Ancak bu yol aggr sayfasında
bant genişliği ve kararlılık sorunu yarattı; şartnamenin A/B ayrımı bu yüzden korunmuştur:
**A) native şablon yalnız TRADE_ONLY**, **B) L2 analizi ayrı yerel serviste**.

## Bu projede bağlanan venue'lar

| Venue / piyasa | Sözleşme | Kotasyon | Akış | Durum |
|---|---|---|---|---|
| Binance USDⓈ-M `BTCUSDT` | lineer perpetual, çarpan 1 (BTC) | USDT | `aggTrade` (`/market/ws`), `depth@100ms` (`/public/ws`), REST `fapi/v1/depth?limit=1000` | **BAĞLI** — U/u/pu sürekliliği, boşlukta yeniden anlık görüntü |
| Hyperliquid `BTC` | lineer perpetual | USDC | `trades`, `l2Book` (her mesaj TAM görüntü, taraf başına ≤ 20 seviye) | **BAĞLI** — ayrı venue; Binance ile tek defter gibi toplanmaz |
| OKX `BTC-USDT-SWAP` | lineer, 1 kontrat = 0,01 BTC | USDT | `books` (400 seviye) | NOT CONNECTED (adaptör sonraki aşama) |
| Bybit `BTCUSDT` | lineer | USDT | `orderbook.1000` | NOT CONNECTED (adaptör sonraki aşama) |

Bu ağdan bağlanamayanlar (ilk "Birleşik Defter" testinde): Deribit, BitMEX, Phemex, edgeX, Paradex (WebSocket 1006).

## Tarihsel (gerçek) veri

Kaynak: `https://data.binance.vision/data/futures/um/daily/` (Binance resmî arşivi).

| Dosya | Var mı | Kullanım |
|---|---|---|
| `aggTrades` | Var (günde ~24 MB zip, 0,3–3,3 milyon işlem) | 1 dk çubuk, 5/15/30 sn işlem pencereleri, gecikmeli giriş fiyatı |
| `bookDepth` | Var (30 sn'de bir ±%0,2…±%5 kümülatif derinlik) | `B4a` derinlik dengesizliği (±%1/2/5) |
| `klines 1m` | Var | OHLC çapraz kontrolü (45 günde gün başına 3–9 çubuk farkı; muhtemelen RPI işlemleri) |
| `bookTicker` (L1 kotasyon) | **Yok** (HTTP 404) | L1 OFI tarihsel olarak test EDİLEMEZ → `B3 UNTESTED` |
| Artımlı L2 (`depthUpdate`) | **Yok** | Kuyruk tepkisi (tükenme/dolum/çekilme) tarihsel test EDİLEMEZ → `B5 UNTESTED`; yalnız canlı günlükle birikir |

## Zaman damgaları

- Canlı: her olayda `exchange_ts` (borsa) ve `received_ts` (bu bilgisayarın aldığı an) ayrı tutulur. Karar verisi `received_ts <= forecast_emit_ts`.
- Tarihsel: alınma zamanı yoktur. Varsayım: işlem `T + 50 ms`'de, `bookDepth` görüntüsü zaman damgasından `1 s` sonra bilinir (manifest'te kayıtlı).
