# Ön kayıt: kullanıcının "bar yapısı" trend kuralı (2026-11-22, test ÖNCESİ)

Kullanıcının tarifi (pürüzsüzleştirilmiş, simetrik):
- Yükseliş (+1): kapanış ≥ önceki mumun dibi → sürüyor. Kapanış < önceki mumun dibi → UYARI: R = son 3 mumun en yüksek tepesi,
  L = uyarı mumunun dibi. Uyarıda: kapanış > R → uyarı iptal (yükseliş sürer); önce kapanış < L → DÜŞÜŞE DÖNÜŞ.
- Düşüş (−1): aynası (kapanış > önceki mumun tepesi → uyarı; S = son 3 mumun en düşük dibi, U = uyarı mumunun tepesi;
  kapanış < S → iptal; önce kapanış > U → YÜKSELİŞE DÖNÜŞ).
- Başlangıç: kapanış son 3 mumun tepesinin üstünde → +1, dibinin altında → −1.
Ölçümler: 5m, 15m, 1H, 4H, 1D; 9 sembol. Dönüş sonrası sürüklenme (1–48 mum, ATR) ve kuralla sürekli pozisyon (her zaman içeride
long/short ve long/nakit), pozisyon değişimi başına 6 bp. Kıyas: 20 mumluk ortalamanın üstü/altı, al-tut.
Dönem: geliştirme 2023-11..2026-10 (tüm zaman dilimleri); kesin sınav 2020-01..2023-10 (1H, 4H, 1D).
Ölçüt (kesin sınav, her zaman dilimi ayrı): her-zaman-içeride türevi birleşik Sharpe > 0,5, 20 mum ortalama kıyasından yüksek,
en az 5/9 sembolde artı.

## EK — pürüzsüzleştirme türevleri (2026-11-22, test ÖNCESİ; §15 sonuçları görüldükten sonra)
Genel kural: geri alma seviyesi = son N mumun tepesi (dip); dönüş teyidi = son M mumun dibi (tepesi) − tampon × ATR(14).
- P0 kullanıcının kuralı: N 3, M 1, tampon 0 (§15 ile aynı)
- P1: N 3, M 3, tampon 0
- P2: N 3, M 5, tampon 0
- P3: N 3, M 3, tampon 0,5 ATR
Ölçüm ve ölçüt değişmedi (her zaman içeride Sharpe > 0,5, 20 mum ortalamasından iyi, ≥ 5/9 artı; kesin sınav 1H/4H/1D).
Gösterge: aggr-native/pine/bar_yapisi_trend.pine (aynı kural, N / M / tampon ayarlanabilir).

## EK 2 — kullanıcının netleştirilmiş kuralı "tek mum kararı" (2026-11-22, test ÖNCESİ; ayar yok, yumuşatma yok)
Yükseliş: kapanış > önceki mumun dibi → sürer; tepe > önceki tepe → GÜÇLÜ. Kapanış < önceki dip → UYARI (mum u).
Sonraki mumda karar: kapanış > u'nun dibi VE tepe > (u − 1)'in tepesi → sürer; değilse → DÜŞÜŞE DÖNÜŞ (o mumda).
Düşüş aynası: kapanış < önceki tepe → sürer; dip < önceki dip → GÜÇLÜ; kapanış > önceki tepe → uyarı; sonraki mum kapanış < u'nun
tepesi VE dip < (u − 1)'in dibi → sürer; değilse → YÜKSELİŞE DÖNÜŞ. Başlangıç: kapanış > önceki tepe → +1, < önceki dip → −1.
Ölçüm ve ölçüt §15 ile aynı. Ek ölçüm: trend içinde GÜÇLÜ mumlardan sonraki 1 / 3 / 12 mum sürüklenme (ATR, trend yönünde)
NORMAL mumlarla karşılaştırılır.
