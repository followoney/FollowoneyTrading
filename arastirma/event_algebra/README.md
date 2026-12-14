# Event Algebra — prototip ve deneyler

> **DURUM: ASKIYA ALINDI (2026-12-01).** Yeni yön: `arastirma/living_market/`. Ayrıntı ve yeniden kullanılacak varlıklar: [DURUM_ASKIDA.md](DURUM_ASKIDA.md).

Mumlar yerine olay yolunun cebirsel yapısından (yol imzası + Chen özdeşliği + monoid özetler + kriptografik
taahhüt) bir finansal grafik protokolü araştırması. Gerçek veri: Binance BTCUSDT spot işlemleri, 2026-11-29
(3.860.454 işlem).

| Teslim | Dosya |
|---|---|
| Akademik araştırma, teoremler, ispatlar, kaynaklar | [EVENT_ALGEBRA_RESEARCH.md](EVENT_ALGEBRA_RESEARCH.md) |
| Matematiksel mimari | [MATHEMATICAL_ARCHITECTURE.md](MATHEMATICAL_ARCHITECTURE.md) |
| BTC deneyi ve sonuçları | [BTC_EXPERIMENT.md](BTC_EXPERIMENT.md) |
| Yeni grafik | [EVENT_GRAPH.png](EVENT_GRAPH.png) |
| Ölçümler | [benchmark_results.csv](benchmark_results.csv) |
| Dil tasarımı | [EVENT_SCRIPT.md](EVENT_SCRIPT.md) |
| Prototip | `ea/` (Python), `rust/ea_kernel.rs` (Rust akış çekirdeği), `deneyler/`, `tests/`, `ornekler/` |

## Yeniden üretme

Gereken: Python 3.11 + numpy, pandas, matplotlib, scipy; Rust (yalnız `std`). Ham veri `veri/btc_trades/`
altına iner. Klasör `.gitignore` kapsamındadır ve depoya girmez.

```powershell
# 1) veri (23,7 MB) + SHA-256 doğrulaması
curl.exe -o veri/btc_trades/BTCUSDT-trades-2026-11-29.zip https://data.binance.vision/data/spot/daily/trades/BTCUSDT/BTCUSDT-trades-2026-11-29.zip
curl.exe -o veri/btc_trades/BTCUSDT-trades-2026-11-29.zip.CHECKSUM https://data.binance.vision/data/spot/daily/trades/BTCUSDT/BTCUSDT-trades-2026-11-29.zip.CHECKSUM
```

```powershell
# 2) Rust çekirdeği
rustc --edition 2021 -O -C target-cpu=native arastirma/event_algebra/rust/ea_kernel.rs -o arastirma/event_algebra/rust/ea_kernel.exe
```

```powershell
# 3) kesin cebir testleri, sonra deneyler (sırayla)
python -I arastirma/event_algebra/tests/test_cebir.py
python -I arastirma/event_algebra/deneyler/d0_veri.py
python -I arastirma/event_algebra/deneyler/d1_chen.py
python -I arastirma/event_algebra/deneyler/d2_artimli.py
python -I arastirma/event_algebra/deneyler/d3_bilgi.py
python -I arastirma/event_algebra/deneyler/d4_bellek.py
python -I arastirma/event_algebra/deneyler/d5_sorgu.py
python -I arastirma/event_algebra/deneyler/d6_kripto.py
python -I arastirma/event_algebra/deneyler/d7_eventscript.py
python -I arastirma/event_algebra/deneyler/d8_donanim.py
python -I arastirma/event_algebra/deneyler/grafik.py
python -I arastirma/event_algebra/deneyler/sekiller.py
python -I arastirma/event_algebra/deneyler/benchmark.py
```

Ölçüm donanımı: Intel Core i5-5200U (2 çekirdek / 4 iş parçacığı, 2,2 GHz), 16 GB RAM, Windows 10.
Bütün süreler bu dizüstü bilgisayara aittir.

## Kod haritası

| Modül | İçerik |
|---|---|
| `ea/tensor.py` | Kesilmiş tensör cebiri: Chen çarpımı, exp, log, antipod, Lyndon tabanı, Witt boyutu |
| `ea/signature.py` | 4 bağımsız imza algoritması: Horner akışı, blok-vektörel, **tanımdan kesin (Chen'siz)**, mod-p tamsayı |
| `ea/embed.py` | Olay gömmesi (bekleme → fiyat → yürütme), lead-lag |
| `ea/accumulator.py` | Kanonik 33 B olay kodlaması, SHA-256 hash zinciri, MMR + kanıt, kontrol noktası taahhüdü |
| `ea/monoid.py` | OHLCV monoidi, çarpım monoidi, segment ağacı, iki-yığın kayan pencere |
| `ea/storage.py` | delta+zigzag+varint kodeki (gidiş-dönüş), LZMA, Gorilla bit sayımı |
| `ea/reconstruct.py` | İmzadan polinom-moment geri kurulumu, zigzag |
| `ea/eventscript.py` | EVENT SCRIPT ayrıştırıcı, monoid denetleyici, yürütme motoru, sorgu, doğrulama, çizim |
| `rust/ea_kernel.rs` | f64/f32 Horner katlama, mod-p katlama, gecikme ve Chen çarpımı ölçümü |
