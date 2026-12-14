# Living Market — Yaşayan Piyasa Grafiği

Gerçek kripto piyasa akışından beslenen iki rakip, evrimleşen hücre popülasyonu (Alıcı / Satıcı) ve onları
izleyen adaptif bir bağışıklık katmanı. Amaç trading değil. Amaç piyasa yapısını görünür kılmak ve yapısal
değişimin fiyattan **önce** görünüp görünmediğini bilimsel olarak sınamak.

**Durum:** Aşama 1 (mimari ve aktör tanımı) — yalnız belgeler, kod yok. Tarih: 2026-12-01.

| Belge | İçerik |
|---|---|
| [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | Uçtan uca mimari, L0–L11 katman sözleşmeleri, veri şemaları, belirlenimcilik, bütçeler; önceki çalışmalardan devralınanlar |
| [ACTOR_MODEL.md](ACTOR_MODEL.md) | Asgari yetenek envanteri, Cell / Population / Immune / Collective Structure, genom, bağışıklık tasarım karşılaştırması |
| [CELL_LIFECYCLE.md](CELL_LIFECYCLE.md) | Durum makinesi, tik faz sırası F0–F13, 10 yaşam aşaması, mutasyon, tohum bankası, değişmezler I1–I13 |
| [MATHEMATICAL_MODEL.md](MATHEMATICAL_MODEL.md) | Alan, kaynak/hasar, enerji, kemotaksis (Keller–Segel), stigmerji PDE'si, ortalama-alan analizi, grafik metrikleri, Price denklemi, bağışıklık (CUSUM, iki-sinyal) |
| [TREND_DETECTION.md](TREND_DETECTION.md) | Yer gerçeği (yönlü değişim), H0–H5 ve yanlışlanma ölçütleri, ablasyon A1–A5, sızıntı önlemleri, sentetik senaryolar S0–S11, ön kayıt şablonu |
| [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) | Aşama 1–6, her aşamanın çıktısı / kabul / durma ölçütü, riskler, kullanıcı kararları |
| `kaynak_dogrulama.json` | Kaynakların Crossref/arXiv doğrulama kaydı |

**En önemli dürüstlük notu.** Ortalama-alan analizi (MATHEMATICAL_MODEL Sonuç 5.2), popülasyon
**sayılarının** tek başına süzülmüş order-flow dengesizliğinden ibaret olduğunu gösterir. Yaşayan sistemin
gerçek katkısı ancak uzamsal, topolojik ve evrimsel gözlemlerden gelebilir. Bunun olup olmadığını
ablasyon merdiveni ölçer.

Önceki çalışma (askıda): [../event_algebra/DURUM_ASKIDA.md](../event_algebra/DURUM_ASKIDA.md)

## Organizma v2 (yaşayan organizma — aggr.trade şablonu)

Zaman dilimi yok, çizgi yok, mum yok. Öğrenen ve evrimleşen hücreler, emir olayı dokusu, Physarum kılcalları, anayasa.

| Belge | İçerik |
|---|---|
| [ORGANIZMA_HUCRELERI.md](ORGANIZMA_HUCRELERI.md) | 21 biyolojik primitif (kaynaklı), hücre anatomisi, genom, ödül ve enerji, anayasa (isyan yok), emir tipleri → hücre olayları |
| [ORGANIZMA_MATEMATIGI.md](ORGANIZMA_MATEMATIGI.md) | Denklemler (hacim saati, alıcılar, olay ayrıştırma, nöron, enerji, karar) ve ölçümler (13 test + gerçek BTC günü, 3 tohum) |
| [ORGANIZMA_TASARIMI.md](ORGANIZMA_TASARIMI.md) | Görüntünün izdüşüm ilkesi, ekrandaki öğeler, panel, renk dili, aggr'a yükleme, neyi göstermediği |
| `deneyler/organizma_replay.mjs` | Gerçek BTC günü üzerinde ön-kayıtlı tekrar oynatma (`sonuclar/organizma_replay_*.json`) |
| `../../aggr/Organizma.json` | aggr.trade çalışma alanı (üretici: `aggr/build-organizma.mjs`) |
| `../../aggr/organizma/` | Motor kaynağı (çekirdek, veri, çizim) ve önizleme sayfası |
| `../../testler/organizma.test.mjs` | 13 test (şablon kuralları, olay ayrıştırma, Physarum, öğrenme, gürültü, uyku, isyan denemesi, enerji muhasebesi) |
| `arsiv_v1/` | v1 belgeleri (zaman dilimleri ve Matruşka; kullanıcı geri bildirimiyle bırakıldı) |
