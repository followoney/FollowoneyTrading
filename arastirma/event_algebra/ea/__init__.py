"""Event Algebra prototipi.

Modüller:
  tensor      – kesilmiş tensör cebiri T^(N)(R^d): Chen çarpımı, exp, log, antipod, Lyndon tabanı
  signature   – imza hesapları: Horner katlama, blok-vektörel, tanımdan kesin (Fraction), mod-p kesin
  embed       – piyasa olaylarını yol artışlarına gömme (olay gömmesi, lead-lag)
  data        – Binance BTCUSDT işlem verisini yükleme / doğrulama
  accumulator – SHA-256 hash zinciri, Merkle Mountain Range, kontrol noktası taahhüdü
  storage     – depolama biçimleri (ham, OHLC, delta/varint, Gorilla bit sayımı)
  reconstruct – imzadan polinom-moment yeniden kurulumu
  monoid      – birleştirilebilir özetler (OHLC, sayım, ...) ve çarpım monoidi
  eventscript – EVENT SCRIPT ayrıştırıcı + yorumlayıcı (asgari çalışan alt küme)
"""
