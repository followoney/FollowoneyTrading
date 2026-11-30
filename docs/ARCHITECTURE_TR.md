# LIE V4 — Mimari

```
                 ┌──────────────── aggr.trade (tarayıcı) ────────────────┐
  A) NATIVE      │ LIE_V4_TRADE_ONLY_aggr_template.txt                    │
                 │ vbuy/vsell/liq → NAD, LPE_trade, eğim/ivme, ayrışma    │
                 │ dış bağlantı YOK, L2 YOK, "TRADE_ONLY" etiketli         │
                 └────────────────────────────────────────────────────────┘

  B) FULL L2 (yerel servis, Node 22, bağımlılık yok)
  ┌──────────────┐   ham mesaj + received_ts   ┌──────────────┐
  │ adapters/    │ ──────────────────────────► │ lib/journal  │  data/journal/*.jsonl.gz (append-only)
  │ binance_usdm │                             └──────┬───────┘
  │ hyperliquid  │                                    │ aynı kayıtlar
  └──────────────┘                                    ▼
                         ┌───────────────── lib/pipeline (canlı = replay, aynı kod) ─────────────────┐
                         │ Core adaptörler → BookState (tam sayı tick) → VenueFeatureEngine (5/15/30s)  │
                         │ BarBuilder (borsa zamanı aralık, alınma zamanı bilgi) → model-features        │
                         │ Uzmanlar + RegimeMixture → kalibrasyon → risk.gate → PAPER kayıt              │
                         └──────────────┬──────────────────────────────────────────────────────────────┘
                                        │ SSE (1 sn)
                                        ▼
                         demo/ (dashboard)  http://localhost:8787   REAL / REPLAY / DEMO

  Tarihsel: replay/binance_history (data.binance.vision) → data/history/bars → replay/walk_forward
            → data/results/backtest-latest.json + model-latest.json (dondurulmuş model)
```

## Neden aggr fork'u değil, yanında çalışan servis
- aggr GPL-3.0; fork ederek değiştirmek bu kodu da GPL yapar. Yanında çalışan servis aggr'a dokunmaz.
- aggr'ın L2 altyapısı yok; eklenecek her şey yeni koddur. Fork'un tek kazancı aynı ekranda olmaktı; bunu
  native TRADE_ONLY şablonu (aggr içinde) + ayrı terminal (L2) ile karşıladık.
- aggr'ı yerelde kurup çalıştırmak (npm install) bu oturumda güvenlik denetimince durduruldu (internetten indirilen kodu çalıştırma).

## Değiştirilen / eklenen dosyalar
Hepsi yeni (`Trading/Followoney/`). aggr deposunda hiçbir dosya değiştirilmedi.

| Klasör | İçerik |
|---|---|
| `aggr-native/` | şablon üretici, gösterge betikleri, aggr çözümleyici tuzak denetleyicisi |
| `adapters/` | Binance USDⓈ-M, Hyperliquid (çekirdek = saf mantık; Live = taşıma) |
| `lib/` | book-reconstruction, features, lpe, bars, model-features, bayesian, calibration, metrics, risk, journal, pipeline, util |
| `replay/` | binance_history, walk_forward, replay_runner |
| `service/` | server (dashboard + canlı/tekrar/demo), recorder (yalnız kayıt), demo_feed (sentetik) |
| `demo/` | dashboard (HTML/CSS/canvas, kütüphane yok) |
| `tests/` | book, features, forecast, risk, no_lookahead, template |

## Performans
- En iyi fiyat önbelleği; derinlik geçmişi 250 ms'de bir ve sıralamasız; eşleştirme 100 ms'de bir.
- Tekrar oynatma ≈ gerçek zamanın 10 katı (7 dk kayıt 43 sn).
- Günlük boyutu ≈ saatte 70 MB (gzip). 24 saat ≈ 1,7 GB.
