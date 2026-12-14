# uufuk formül dizini → Followoney kütüphanesi

Üretildi: 2026-12-06 · `node aggr/kutuphane/uufuk-derle.mjs` · Çekirdek: `aggr/engine/formul-cekirdek.js`

| | Kayıt |
|---|---|
| Dizindeki formül | 539 |
| Derlenip gerçek veride çalışan | 389 |
| Sistemde zaten olan (eklenmedi) | 8 |
| Birebir aynı çıktı veren, birleştirilen | 22 |
| Aynı formül, yalnız sayı / ayar farkı (varyant olarak birleştirilen) | 11 |
| **Kütüphaneye giren indikatör** | **348** (245 grafik üstü, 103 osilatör) |
| Sinyal (AL/SAT etiketi) üreten | 154 |
| Geleceğe bakan (son mumlar yeniden çizilir) | 39 |
| Elenen | 150 |

## Elenme nedenleri

| Neden | Kayıt |
|---|---|
| formül değil / derlenemedi | 85 |
| çıktı boş ya da sabit (BTC 1s) | 45 |
| başka sembol (Security) | 12 |
| başka formüle başvuru (Fml) | 8 |

## Kategoriler

| Kategori | İndikatör |
|---|---|
| Diğer | 38 |
| Explorer / tarama | 12 |
| Fonksiyon taklidi | 8 |
| MTF / zaman | 48 |
| Ortalama / trend | 59 |
| Osilatör | 62 |
| Otomatik çizim / kanal | 8 |
| Pivot / gün içi seviye | 11 |
| Security / çapraz sembol | 3 |
| Sistem / sinyal | 50 |
| Stop / kâr al / overall | 28 |
| ZigZag / tepe-dip | 21 |

## Zaman dilimi uyumu

Her indikatör BTC 15d, 1s, 4s ve 1G mumlarında çalıştırıldı (sonlu, sabit değil). Yüzde girdili 6 sinyal formülünde eşik, grafiğin ortanca mum boyuna (yüzde) göre ölçeklenir: 15d 0.28%, 1s 0.72%, 4s 1.03%, 1G 2.88% (referans %1).
Sinyal sıklığının dilimler arası değişim katsayısı: ölçeksiz 0.67, ölçekli 0.24 (küçük = dilimden bağımsız).
Saat işlevli (Hour, Minute) 47 formül yalnız gün içi dilimlerde anlamlıdır.

## Sistemdekiyle aynı çıkanlar

No 46 → Yüksek · No 110 → Kapanış · No 225 → RSI 14 · No 349 → RSI 14 · No 363 → Kapanış · No 370 → EMA 21 · No 427 → EMA 9 · No 429 → Açılış

## Birleştirilenler (asıl ← aynı çıktı · ayar farkı)

- No 74 Fiyat formülü ← No 75
- No 377 MA 9/18 kesişimi ←  · varyant: No 197
- No 405 UUFUK / MA Trend Filter ←  · varyant: No 409
- No 191 RSI 15 kesişimi ← No 364
- No 73 Saat ← No 297, No 53
- No 150 Saat · Kanal ← No 159
- No 423 Saat · MOST izi ← No 457
- No 102 MA 100/10 ← No 281
- No 9 RSI 14 ← No 10
- No 176 MACD · MA 9/13 ← No 212
- No 302 MA 9/18 · RSI · MACD ← No 301
- No 340 MACD ← No 16
- No 394 MA 5/10 · RSI 14 kesişimi ← No 395
- No 432 Inverse Fisher RSI ←  · varyant: No 461
- No 520 QQE ←  · varyant: No 220
- No 290 OtoTrend ← No 307
- No 379 Son değer ← No 472
- No 214 Saat · Son değer · Kanal ← No 332
- No 213 MA 13/50 kesişimi ← No 249
- No 453 MA 100 ← No 337
- No 175 SuperTrend ←  · varyant: No 391, No 121, No 122, No 123
- No 442 MOST açık formülü ← No 483, No 491, No 163 · varyant: No 289
- No 7 OtoFibo ← No 8
- No 245 Zigzagson ←  · varyant: No 325, No 330
- No 446 Zmost ← No 486

## Elenenler

- No 2: çıktı boş ya da sabit (BTC 1s)
- No 13: formül değil / derlenemedi
- No 14: formül değil / derlenemedi
- No 18: formül değil / derlenemedi
- No 22: çıktı boş ya da sabit (BTC 1s)
- No 23: formül değil / derlenemedi
- No 24: başka sembol (Security)
- No 26: çıktı boş ya da sabit (BTC 1s)
- No 31: formül değil / derlenemedi
- No 34: formül değil / derlenemedi
- No 37: formül değil / derlenemedi
- No 38: başka sembol (Security)
- No 39: çıktı boş ya da sabit (BTC 1s)
- No 40: formül değil / derlenemedi
- No 43: formül değil / derlenemedi
- No 44: formül değil / derlenemedi
- No 50: formül değil / derlenemedi
- No 51: çıktı boş ya da sabit (BTC 1s)
- No 58: çıktı boş ya da sabit (BTC 1s)
- No 59: başka sembol (Security)
- No 60: başka sembol (Security)
- No 62: çıktı boş ya da sabit (BTC 1s)
- No 65: başka sembol (Security)
- No 83: formül değil / derlenemedi
- No 87: çıktı boş ya da sabit (BTC 1s)
- No 89: formül değil / derlenemedi
- No 94: formül değil / derlenemedi
- No 96: formül değil / derlenemedi
- No 97: başka formüle başvuru (Fml)
- No 101: başka sembol (Security)
- No 103: çıktı boş ya da sabit (BTC 1s)
- No 106: formül değil / derlenemedi
- No 111: formül değil / derlenemedi
- No 112: formül değil / derlenemedi
- No 113: başka formüle başvuru (Fml)
- No 116: çıktı boş ya da sabit (BTC 1s)
- No 118: formül değil / derlenemedi
- No 124: formül değil / derlenemedi
- No 126: başka formüle başvuru (Fml)
- No 137: çıktı boş ya da sabit (BTC 1s)
- No 141: başka sembol (Security)
- No 142: çıktı boş ya da sabit (BTC 1s)
- No 143: formül değil / derlenemedi
- No 148: başka formüle başvuru (Fml)
- No 149: başka formüle başvuru (Fml)
- No 151: başka sembol (Security)
- No 154: çıktı boş ya da sabit (BTC 1s)
- No 156: çıktı boş ya da sabit (BTC 1s)
- No 161: formül değil / derlenemedi
- No 162: çıktı boş ya da sabit (BTC 1s)
- No 164: formül değil / derlenemedi
- No 165: formül değil / derlenemedi
- No 168: formül değil / derlenemedi
- No 172: formül değil / derlenemedi
- No 174: formül değil / derlenemedi
- No 178: çıktı boş ya da sabit (BTC 1s)
- No 181: formül değil / derlenemedi
- No 188: çıktı boş ya da sabit (BTC 1s)
- No 196: formül değil / derlenemedi
- No 199: formül değil / derlenemedi
- No 203: formül değil / derlenemedi
- No 204: formül değil / derlenemedi
- No 206: formül değil / derlenemedi
- No 209: çıktı boş ya da sabit (BTC 1s)
- No 215: formül değil / derlenemedi
- No 217: başka sembol (Security)
- No 219: formül değil / derlenemedi
- No 223: çıktı boş ya da sabit (BTC 1s)
- No 224: çıktı boş ya da sabit (BTC 1s)
- No 227: formül değil / derlenemedi
- No 233: formül değil / derlenemedi
- No 235: formül değil / derlenemedi
- No 241: formül değil / derlenemedi
- No 250: çıktı boş ya da sabit (BTC 1s)
- No 253: formül değil / derlenemedi
- No 254: çıktı boş ya da sabit (BTC 1s)
- No 255: çıktı boş ya da sabit (BTC 1s)
- No 256: çıktı boş ya da sabit (BTC 1s)
- No 259: başka formüle başvuru (Fml)
- No 260: çıktı boş ya da sabit (BTC 1s)
- No 262: formül değil / derlenemedi
- No 264: formül değil / derlenemedi
- No 273: çıktı boş ya da sabit (BTC 1s)
- No 275: başka sembol (Security)
- No 279: formül değil / derlenemedi
- No 280: formül değil / derlenemedi
- No 282: çıktı boş ya da sabit (BTC 1s)
- No 292: formül değil / derlenemedi
- No 293: formül değil / derlenemedi
- No 296: formül değil / derlenemedi
- No 300: çıktı boş ya da sabit (BTC 1s)
- No 305: çıktı boş ya da sabit (BTC 1s)
- No 309: formül değil / derlenemedi
- No 310: formül değil / derlenemedi
- No 314: başka sembol (Security)
- No 318: formül değil / derlenemedi
- No 324: formül değil / derlenemedi
- No 328: formül değil / derlenemedi
- No 331: çıktı boş ya da sabit (BTC 1s)
- No 333: formül değil / derlenemedi
- No 341: formül değil / derlenemedi
- No 345: formül değil / derlenemedi
- No 347: formül değil / derlenemedi
- No 354: çıktı boş ya da sabit (BTC 1s)
- No 357: formül değil / derlenemedi
- No 358: formül değil / derlenemedi
- No 362: çıktı boş ya da sabit (BTC 1s)
- No 366: formül değil / derlenemedi
- No 367: çıktı boş ya da sabit (BTC 1s)
- No 374: formül değil / derlenemedi
- No 381: çıktı boş ya da sabit (BTC 1s)
- No 383: formül değil / derlenemedi
- No 384: formül değil / derlenemedi
- No 385: formül değil / derlenemedi
- No 393: formül değil / derlenemedi
- No 400: formül değil / derlenemedi
- No 410: formül değil / derlenemedi
- No 413: çıktı boş ya da sabit (BTC 1s)
- No 418: formül değil / derlenemedi
- No 434: formül değil / derlenemedi
- No 436: formül değil / derlenemedi
- No 437: başka formüle başvuru (Fml)
- No 438: formül değil / derlenemedi
- No 448: çıktı boş ya da sabit (BTC 1s)
- No 452: çıktı boş ya da sabit (BTC 1s)
- No 456: formül değil / derlenemedi
- No 464: çıktı boş ya da sabit (BTC 1s)
- No 466: çıktı boş ya da sabit (BTC 1s)
- No 468: formül değil / derlenemedi
- No 470: çıktı boş ya da sabit (BTC 1s)
- No 477: formül değil / derlenemedi
- No 480: çıktı boş ya da sabit (BTC 1s)
- No 484: başka formüle başvuru (Fml)
- No 485: formül değil / derlenemedi
- No 490: formül değil / derlenemedi
- No 496: çıktı boş ya da sabit (BTC 1s)
- No 499: formül değil / derlenemedi
- No 500: çıktı boş ya da sabit (BTC 1s)
- No 504: başka sembol (Security)
- No 505: formül değil / derlenemedi
- No 506: formül değil / derlenemedi
- No 507: formül değil / derlenemedi
- No 508: formül değil / derlenemedi
- No 509: çıktı boş ya da sabit (BTC 1s)
- No 513: formül değil / derlenemedi
- No 514: formül değil / derlenemedi
- No 515: formül değil / derlenemedi
- No 518: formül değil / derlenemedi
- No 523: formül değil / derlenemedi
- No 535: çıktı boş ya da sabit (BTC 1s)
