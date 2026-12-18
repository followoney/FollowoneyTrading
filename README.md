# Followoney

aggr.trade için grafik motoru (`aggr/Followoney.json`) ve erken yükseliş tarama sistemi. Yalnız okur ve kâğıt üstünde kayıt tutar: borsa emir uç noktası, API anahtarı ya da imza yoktur.

| Klasör | İçerik |
| --- | --- |
| `aggr/engine/` | Motorun kaynakları. `node aggr/build-template.mjs` hepsini `aggr/Followoney.json` şablonuna derler. |
| `aggr/defter/`, `aggr/evrim/`, `aggr/sunucu/` | Yerel servisler (birleşik defter, evrim, sohbet). |
| `aggr/hucre/`, `aggr/kutuphane/`, `aggr/pine/` | Hücre ekranı, strateji kütüphanesi, Pine kaynakları. |
| `aggr-uygulama/` | aggr'ı bilgisayarda çalıştıran yerel sunucu. |
| `tarama/` | Radar ve ileri kayıt betikleri (`npm run radar`, `npm run ileri`). |
| `alpha-panel/` | Binance Alpha'yı anlık izleyen yerel tarama panosu (`npm run alpha:panel`, ayrıntı `alpha-panel/BENIOKU.md`). |
| `arastirma/` | Deney ve araştırma kodları; ürün bunlara bağlı değildir. |
| `belgeler/` | Tasarım belgeleri (likidite zekâsı JSON, mühürler). |
| `testler/` | `npm test` ile çalışan testler. |
| `veri/` | Yerel veri (GitHub'a gitmez; yalnız `veri/defterler/` izlenir). `veri/lie_v4/` eski LIE V4 kayıtları. |

Eski LIE V4 kodu (`arsiv/`) çalışma ağacından kaldırıldı; git geçmişinde `37afd9a` ve öncesinde durur.
