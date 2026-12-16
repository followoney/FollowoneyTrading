**Hüküm: Ön kayıtlı ölçütle iyileştirme bulunamadı. Radar primitifleri K1'e bir şey katmadı; K1 hiç görülmemiş zincir üstü Alpha coinlerinde tabanın 3,5 katı isabet verdi, ama kâğıttaki kazanç günde 10 bin doların altında işlem gören coinlerden geliyor. Hiçbir mühür, defter ya da canlı kural değişmiyor.**

Ayrıntı: [`arastirma/alpha_radar/RAPOR.md`](https://github.com/followoney/FollowoneyTrading/blob/alpha-radar/arastirma/alpha_radar/RAPOR.md)

![Tek sınav özeti](https://github.com/followoney/FollowoneyTrading/blob/alpha-radar/arastirma/alpha_radar/gorseller/01_hukum_ozeti.png?raw=true)

## Ne bulundu

- **Radar primitifleri elendi.** CFAR, M-of-N, SPRT, gizli Markov, uyumlu süzgeç, Hawkes dal oranı ve birleşimleri doğrulamada K1'i güvenilir biçimde geçemedi; modele eklenince doğrulamayı bozdular.
- **K1 zincir üstünde tuttu.** Hiç bakılmayan 84 coinde 314 sinyal, 14 günde ×2 %20,1 (taban %5,69, 3,53 kat), E işlemi +%8,1, haftaya öbekli t 2,28.
- **İkincil aday (eski taban izlerin zincir üstünde yeniden öğrenilmiş hali):** 61 sinyal, 6,05 kat, E +%21,9, t 2,29. Asıl aday değil; bıçağı K1'den fazla (%34); 1 saat gecikmeyle t 1,56.
- **Alınabilirlik sorunu:** zincir üstü evrendeki saatlerin yarısında günlük hacim 1.100 doların altında. Günde 10 bin dolar üstü işlem gören coinlerde iki kuralın da E işlemi eksi.
- **Vadelisi olan Alpha:** isabet 4–5,5 kat ama kâr yok (en iyi t 0,92).
- **Taze dönem (2026-11-16 →):** küçük ve eksi.

## Değişen dosyalar (hepsi yeni; mevcut dosyalardan yalnız `package.json`'a dört komut satırı eklendi)

| Dosya | Ne |
| --- | --- |
| `arastirma/alpha_radar/DURUM.md`, `PLAN.md`, `ON_KAYIT.md`, `RAPOR.md`, `PR_OZETI.md` | Mevcut sistemin özeti, plan, ön kayıt (değişiklik notlarıyla), rapor |
| `arastirma/alpha_radar/gorseller/*.png` | 11 grafik |
| `arastirma/alpha_radar/sonuc/*` | Deney ve sınav çıktıları, dondurulan adaylar |
| `arastirma/alpha_radar/{ozellik,ogren,sinav_motoru,deney,sinav,hacim_tabani,gorsel}.mjs` | İz üretimi, ortak sınav motoru, deneyler, tek sınav, grafikler |
| `tarama/radar_primitif.mjs`, `tarama/alpha_evren.mjs` | Radar primitifleri (saf fonksiyonlar), Alpha evreni |
| `tarama/veri_patlama_arsiv.mjs`, `tarama/veri_liste_arsiv.mjs` | Vadeli mum ve fonlamayı `data.binance.vision` arşivinden indirir (vadeli ucunun kapalı olduğu konumlar için) |
| `tarama/veri_alpha_anlik.mjs` | Alpha listesinin saatlik, zaman damgalı anlık görüntüsü |
| `tarama/ileri_alpha_radar.mjs` | Gölge ileri defter; `--muhurle` denmeden hiçbir şey açmaz |
| `belgeler/muhurler/on_kayit_v5_oneri.json` | **Mühürlenmemiş** öneri: AR-K1 ve AR-M kuralları, beş ileri hipotez |
| `testler/arsiv.test.mjs`, `primitif.test.mjs`, `alpha_ileri.test.mjs` | 13 yeni test (önek / geleceğe bakmama, defterin yeniden üretilebilirliği) |

Dokunulmayanlar: `belgeler/muhurler/` içindeki mevcut dosyalar, `veri/defterler/**`, `aggr/engine/*`, mevcut tarama ve ileri kayıt betikleri.

## Onaylanırsa ne değişir

- Canlı tarama, mühürler ve mevcut defterler **aynı kalır**.
- Depoya araştırma klasörü, yeni saf fonksiyonlar, testler ve dört `npm` komutu girer: `alpha:ileri`, `alpha:surekli`, `alpha:anlik`, `alpha:anlik:surekli`.
- Gölge defter kendiliğinden başlamaz; aşağıdaki 3. adımı siz atarsanız başlar.

## Proje sahibinin yapması gerekenler

1. Raporu ve grafikleri okuyun (önce `01`, `07`, `10`).
2. Birleştirdikten sonra bilgisayarınızda: `git checkout main && git pull && npm test`. Beklenen: yalnız zaten kırık olan `testler/oto.test.mjs` testi düşer.
3. İsteğe bağlı, önerilen: anlık görüntü kaydını başlatın: `npm run alpha:anlik:surekli`.
4. İsteğe bağlı: gölge defteri mühürleyin: `npm run alpha:ileri -- --muhurle`, sonra `npm run alpha:surekli`. `veri/defterler/alpha_radar/` altında ayrı bir defter açılır.
5. Bu işten bağımsız: radar ve PRO defterleri 2026-12-01'den beri koşmuyor (`npm run radar:surekli`, `npm run pro:surekli`); PRO defterinde 11 "uyumsuz" kayıt var (DURUM.md §10).

## Bilinen sınırlar

- A4 ve PRO-A bu ortamda birebir kurulamadı (sektör ve Meme etiketleri yok); kıyas K1 ile yapıldı.
- Vadeli / zincir üstü ayrımı sembol adıyla ve arşivden türetilen yaklaşık listeyle yapıldı.
- Açık pozisyon ve likidasyon haritası izleri sınanmadı.
- Mumu olmayan 143 Alpha coini evrende yok.
- `npm test` (verinin bulunduğu ortamda): 229 testin 223'ü geçiyor, 5'i atlanıyor, 1'i `main`'de de kırık (`oto.test.mjs`, bu işle ilgisiz).
