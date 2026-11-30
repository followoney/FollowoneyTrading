# LIE V4 — Matematik (uygulanan biçimiyle)

Tüm getiriler baz puan (bp): `r_{t+1} = 1e4 · ln(C_{t+1} / C_t)`, `C` = 1 dk çubuğun son işlem fiyatı (borsa zamanı).

## 1. Emir defteri muhasebesi
`Q[v,s,p,t+] = Q[v,s,p,t−] + L − C − M` (ekleme − iptal − eşleşme). L2 akışı yalnız net değişimi verir;
`L`, `C`, `M` ayrı ayrı gözlenmez. Uygulama (`lib/features.mjs`):

- Bir seviyedeki azalış `ΔQ<0`, aynı mutlak fiyattaki ve borsa zamanı `|T−E| ≤ 500 ms` olan agresif işlemlerle eşleştirilir.
- **Tükenme** = eşleşen kısım. **Çekilme vekili** = `−ΔQ − tükenme` (≥0). "Kesin iptal" DEĞİLDİR.
- **Yeniden dolum** = aynı fiyatta 5 sn içinde gelen artışın, kalan tükenme miktarını aşmayan kısmı (`≤ artış`, `≤ tükenme`).
- Eşleşmeyen agresif hacim = **açıklanamayan agresif hacim** (aynı pakette dolum veya gizli likidite olasılığı → "olası emilim").
- Sonuçlar `knownAt = alınma + 500 ms`'de kesinleşir; karar anından önce kesinleşmeyen hiçbir şey kullanılmaz.

## 2. OFI
Cont–Kukanov–Stoikov (en iyi kotasyon):
`eBid_n = 1[Pb_n ≥ Pb_{n−1}]·Qb_n − 1[Pb_n ≤ Pb_{n−1}]·Qb_{n−1}`
`eAsk_n = −1[Pa_n ≤ Pa_{n−1}]·Qa_n + 1[Pa_n ≥ Pa_{n−1}]·Qa_{n−1}`
`OFI_w = Σ_{n∈w} (eBid_n + eAsk_n)` (USD için orta fiyatla çarpılır). Agresif işlem hacmi OFI'ye ayrıca EKLENMEZ.

**Çok seviyeli OFI (bu projenin tanımı):** yalnız gerçekten değişen *mutlak* fiyat seviyeleri:
`MLOFI = Σ_{bid} φ(d)·ΔQ·p − Σ_{ask} φ(d)·ΔQ·p`, `φ(d) = exp(−|d_bp| / τ)`, `τ = 10 bp`, `d` güncellemeden önceki ortaya göre.
Seviye *indeksiyle* hesaplanan OFI'de orta fiyat kayınca seviyeler yer değiştirir ve sahte ekleme/iptal oluşur;
mutlak fiyatla bu olmaz (test: `tests/features.test.mjs` "seviye değişmeden orta fiyat kayması…").

## 3. Derinlik ve baskı
`Dask = Σ_{p≥mid} φ(d)·Qask[p]·p`, `Dbid = Σ_{p≤mid} φ(d)·Qbid[p]·p`, `I_depth = (Dbid − Dask)/(Dbid + Dask + ε)`.
`NormalizedPressure_w = BuyTakerUSD_w / Dask_önce − SellTakerUSD_w / Dbid_önce`; payda pencerenin BAŞINDAKİ derinlik.
Mikrofiyat `(ask·Qbid + bid·Qask)/(Qbid + Qask)` — gelecek fiyat değil, L1 durum ağırlıklı kotasyon (test: 100,08 vs orta 100,05).
Kademe yürüyüşü: X$ piyasa emri görünen karşı taraf kademelerinde yürütülür; yetmezse `INSUFFICIENT_L2_DEPTH` (test B.4: VWAP 100,05).

## 4. LPE (Likidite Baskı Tahmini)
`u_t = clip(θᵀ·z_geçmiş(x_t), ±3)`, `α_t = 1 − exp(−Δt/τ)`, `LPE_t = (1−α_t)·LPE_{t−1} + α_t·u_t`.
`z_geçmiş`: son 30 dk örneklerin medyan/MAD'ı; o anki örnek z'den SONRA geçmişe eklenir. `θ` eşit ağırlık (veriyle öğrenilmedi; önceden sabit).
Bant: `2·sqrt(EMA_var(u − LPE)·α/(2−α))`. Merkezli yumuşatma, geçmişi yeniden boyama yok. Veri yokken boşluk (0 değil).
aggr şablonundaki `LPE_trade` aynı yapıda, yalnız `d = vbuy − vsell` ile.

## 5. Uzmanlar
Her uzman `StudentT(ν, μ_i(t), s_i(t))`:
`μ_i = vol_t · (b_0 + wᵀ z)`, `s_i = c_i · vol_t`; `z` eğitim medyan/MAD'ı ile ölçeklenmiş özellik, `vol_t` nedensel EWMA (λ=0,94).
`w` ridge (λ ∈ {0.01, 0.1, 1, 10}), `ν ∈ {3,5,8,30}` — ikisi de DOĞRULAMA log-skoru ile seçilir. `c_i` = eğitim kalıntılarının MAD ölçeği.

| Uzman | Özellikler | Tarihsel test |
|---|---|---|
| null | yok (sabit) | var (B0) |
| price | r_t/vol, r_{t−1}/vol, 5 dk momentum/vol | var (B1) |
| trade | NAD 60/30/15/5 sn, akış z, işlem yoğunluğu | var (B2) |
| depth | ±%1/2/5 dengesizlik, Δ±%1 | var (B4a, bookDepth) |
| ofi / queue / cross | L1 OFI; MLOFI + I_depth + dolum/çekilme asimetrisi; HL−Binance | yalnız canlı günlük (UNTESTED) |

## 6. Rejim geçişli Bayes karışımı
`önsel_i(t) = Σ_j T[j,i]·sonsal_j(t−1)`, `T[j,i] = (1−h)·1[j=i] + h·π_i` ⇒ `önsel_i = (1−h)·sonsal_i + h·π_i`.
`sonsal_i(t) ∝ önsel_i(t) · p_i(r_t | F_{t−1})^η` — **yalnız r_t olgunlaşınca**, `logsumexp` ile.
Tahmin vermeyen uzman: karışım yoğunluğu atanır (ödül/ceza yok).
`h ∈ {0, 0.001, 0.01, 0.05, 0.2}`, `η ∈ {0.5, 1}` doğrulamada seçilir. Bu, Kelly/log-skordan esinlenen Bayesçi uzman güncellemesidir; Kelly ile yön olasılığı üretilmez.
Karışım: `p(r|F_t) = Σ önsel_i·p_i(r|F_t)`; `P↑ = P(r>0)`, `P(net>0) = P(r > tur maliyeti)`, kuantiller ikiye bölme ile.
Üçlü bölüm: `P(r>+0,5) + P(|r|≤0,5) + P(r<−0,5) = 1`.

## 7. Kalibrasyon
Doğrulamanın 1. yarısında Platt / izotonik / yok uydurulur, 2. yarısında log-loss ile seçilir, seçilen tüm doğrulamada yeniden uydurulur ve TESTTE DONDURULUR.

## 8. Karar kapısı
`ExpectedExecutableLongBP = E[r] − (2·taker + 2·kayma + spread)`, short simetrik.
LONG/SHORT yalnız: veri OK, venue ≥ 1, bayatlık ≤ 3 sn, spread ≤ 2 bp, kalibre, anlaşmazlık ≤ 1, `q05 ≥ −60 bp`,
beklenen net > 0 ve `P(net>0) ≥ 0,55`. Aksi: `BEKLE` / `NO DATA` + neden kodu. Kelly KAPALI (eşit nominal, PAPER).

## 9. Değerlendirme
Brier, log-loss, ECE (10 kutu), doğruluk / dengeli doğruluk, ortalama log-skor, pinball (q05/q50/q95), MAE.
B1'e göre Brier farkı: gün blokları bootstrap (1000 tekrar, tohum 7) %95 GA. Kâğıt işlem: net ort., maks düşüş, CVaR(%5), ciro.
Negatif kontroller: 30 bar kaydırılmış hedef; test özellikleri karıştırılmış. Pozitif kontrol: hedefin kendisi özellik (sızıntı yakalanabilmeli).

## Kaynaklar ve farklar
Cont–Kukanov–Stoikov (arXiv:1011.6402): OFI tanımı birebir; çok seviyeli sürüm mutlak fiyat + φ ağırlığı (bizim tanımımız).
Huang–Lehalle–Rosenbaum (1312.0563) ve Gould–Bonart (1512.03492): kuyruk/derinlik tepkisi fikri; burada yalnız gözlenebilir vekiller.
Adams–MacKay BOCPD (0710.3742): uygulanmadı (sabit oranlı geçiş yeterli görüldü; iki rejim dedektörü üst üste eklenmedi).
Avellaneda–Stoikov: yalnız yorumlama; gözlenemeyen envanter `q_t` kamu L2'den çıkarılmaz.
