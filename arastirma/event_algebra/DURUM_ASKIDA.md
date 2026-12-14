# Event Algebra — DURUM: ASKIYA ALINDI (2026-12-01)

Proje yön değiştirdi: yeni yol haritası **Living Market** (`arastirma/living_market/`). Bu klasör silinmedi;
aşağıdaki varlıklar yeni projede yeniden kullanılacak.

## Yeniden kullanılacak varlıklar

| Varlık | Yer | Living Market'te kullanımı |
|---|---|---|
| 3.860.454 gerçek BTCUSDT spot işlemi (2026-11-29, SHA-256 doğrulandı) | `veri/btc_trades/` (git dışı) + önbellek `veri/btc_trades/cache/trades-2026-11-29.npz` | Aşama 4a: TRADE_ONLY gerçek veri deneyleri |
| Veri yükleyici + doğrulama | `ea/data.py` | Aynen |
| Olay gömmesi (bekleme → fiyat → yürütme) | `ea/embed.py` | Taban özellikleri, akış-fiyat Lévy alanı (ρ) |
| Kesilmiş imza, Chen birleştirme, mod-p kesin imza | `ea/tensor.py`, `ea/signature.py`, `rust/ea_kernel.rs` | Popülasyon yörüngeleri arasındaki öncülük (Lévy alanı) ölçümü; taban özellik kümesi |
| Monoid özetler, segment ağacı, iki-yığın kayan pencere | `ea/monoid.py` | Gözlemevi için kayan pencere istatistikleri |
| SHA-256 zincir / MMR / kontrol noktası taahhüdü | `ea/accumulator.py` | Belirlenimci yeniden oynatma testi (aynı tohum + aynı günlük ⇒ aynı durum hash'i) |
| delta+varint+LZMA kayıpsız kodek (6,43 bit/işlem) | `ea/storage.py` | Yeniden oynatma arşivleri |
| Zigzag, polinom geri kurulum | `ea/reconstruct.py` | Yön değişimi (DC) olay etiketlemesi |

## Tamamlananlar (doğrulanmış)
- 23 kesin cebir testi (`tests/test_cebir.py`)
- D0 veri, D1 Chen (float 3,4e-12; mod-p bit-bit; rasyonel kesin), D6 kripto (tick-geçerli N=2 sahteciliği,
  dolum bölme çarpışması), D7 EVENT SCRIPT, `EVENT_GRAPH.png`
- D3 ve D4 tam koşuldu (int32 taşması düzeltildikten sonra yeniden)

## Yarım kalanlar (askıda)
- D2 (artımlı vs yeniden hesap, kayan pencereler), D5 (sorgular), D8 (donanım gecikmesi) koşulmadı
- D3-B regresyonu, test özelliklerini eğitim aralığına kırpma düzeltmesiyle yeniden koşulmalı
- `sekiller.py`, `benchmark.py` çalıştırılmadı; `benchmark_results.csv` yok
- Belgelerde `{{...}}` yer tutucuları duruyor (özet, 10 soru, D2/D3/D5/D6/D7-D8 bölümleri)

## Ana bulgular (Living Market için ders)
1. İmza bir sıkıştırma değil, sorgu hızlandırıcısıdır; ince taneli özetler kayıpsız arşivden büyük olabilir.
2. Sabit boyutlu tek bir kök keyfî tarihsel sorguyu cevaplayamaz (güvercin yuvası).
3. Windows'ta NumPy `np.arange` varsayılanı int32'dir; µs zaman damgalarıyla çarpımda taşar → her yerde `dtype=np.int64`.
4. float32 bir günlük birikimde %0,5 hata verir.
