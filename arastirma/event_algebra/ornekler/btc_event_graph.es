# EVENT SCRIPT — örnek 1: BTC olay grafiği motoru (gerçek veri üzerinde çalışır)
ENGINE "BTC_EVENT_GRAPH"
SOURCE BTCUSDT DAY 2026-11-29 LIMIT 600000

EVENTS:
    TRADE_EXECUTE

PATH:
    time, price, volume, signed_volume      # X = (t, p, V, F)

SIGNATURE:
    degree = 3

UPDATE:
    incremental = true                      # derleyici: tüm STATE'ler monoid olmalı

ACCUMULATOR:
    type = hash_chain                       # Rₙ = H(Rₙ₋₁ || Eₙ)  + paket MMR'ı
    leaf_events = 1000

STATE:
    sig  = signature(degree=3) per events(1000)
    bars = ohlc() per time(60s)
    tail = last(k=1000) per events(1000)

QUERY:
    vwap_all     = sig.vwap                               # = p0 + S^{pV}/S^{V}  (kesin)
    twap_all     = sig.twap                               # = p0 + S^{pt}/S^{t}  (kesin)
    flow_area    = levy(sig, "F", "p")                    # Lévy alanı A(F,p)
    high_all     = bars.high
    low_all      = bars.low
    vol_last1000 = tail.volume
    sig_last40   = last("sig", 40)                        # segment ağacı: O(log n) Chen çarpımı
    vwap_last40  = sig_last40.vwap
    bars_last60  = last("bars", 60)
    high_last60m = bars_last60.high

VERIFY:
    packet(150)

RENDER:
    type = event_graph
    threshold = 0.08%
    last_events = 200000
