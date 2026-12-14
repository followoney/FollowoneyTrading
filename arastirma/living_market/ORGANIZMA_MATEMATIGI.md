# Organizma v2 — Denklemler ve Ölçümler

Tarih: 2026-12-01 · Kod: `aggr/organizma/cekirdek.js` · Deney: `deneyler/organizma_replay.mjs` · Sonuçlar: `sonuclar/organizma_replay_*.json`

Biyolojik gerekçe ve anayasa için [ORGANIZMA_HUCRELERI.md](ORGANIZMA_HUCRELERI.md). Görünüm için [ORGANIZMA_TASARIMI.md](ORGANIZMA_TASARIMI.md).

## 1. Saat: hacim

V(t) = kabul edilen işlemlerin toplam BTC miktarıdır (borsalar arası uzlaşı süzgecinden geçenler).

- Bütün ufuklar, ölçekler, metabolizma ve karar birikimi V cinsindendir.
- dV = 0 iken hiçbir hücre karar vermez, öğrenmez, enerji harcamaz.
- Saat (ms) yalnız iki yerde kullanılır: alıcı uyumunun toparlanması (kısa süreli depresyon, 5 sn) ve etkinlik alıcısı.
  İkisi de hücre durumunu değil yalnız girdiyi etkiler.

## 2. Alıcılar

Bir işlemde (q BTC, yön s ∈ {±1}, baz düzeltilmiş fiyat a) her ölçek τ ∈ {8, 40, 200, 1000, 5000} BTC için:

```
e = exp(−q/τ)
F_s ← F_s·e + s·q     F_t ← F_t·e + q                akış_τ  = F_s / F_t ∈ [−1, 1]
m_τ ← ln a + (m_τ − ln a)·e                          sapma_τ = z((ln P − m_τ)·10⁴) / 3
```

Burada z gürbüz ölçekleyicidir: x / (1,2533 · üstel ortalama |x|). Defter alıcıları (bölüm 3) 250 ms'lik doku
adımından α = 0,1 ile süzülür. İşaretli alıcılar kısa süreli depresyondan geçer (Tsodyks & Markram):

```
R_k ← R_k + (Δt/5000)(1 − R_k) − 0,01·|x_k|·R_k·(Δt/100),    R_k ∈ [0,2; 1],    x_k ← x_k·R_k
```

## 3. Emir olayı ayrıştırması

Bir borsada, mutlak 1 bp kutu k için iki görüntü arasındaki fark Δ_k = H_k(t) − H_k(t−1)'dir. C_k, o kutuda bekleyen
işlem kredisidir (en çok 3 adım yaşar).

| Durum | Olay |
|---|---|
| Δ_k < 0 | dolum = min(−Δ_k, C_k); iptal = −Δ_k − dolum |
| Δ_k > 0 | ekleme = Δ_k |
| 3 adımda karşılanmayan kredi | yenilenme = kalan C_k |
| Son 2 sn içinde eklenip dolumsuz iptal edilen | hayalet = min(iptal, taze ekleme) |

Kutular sonra borsanın kendi orta fiyatına göre bağıl bp dizinine çevrilir:

```
i = ⌊ln((k+½)·w / mid)·10⁴⌋ + D       D = 40;  alış i < D, satış i ≥ D
```

Bütün borsalar tek dokuda toplanır. Seviye sayısı sınırlı (kesik) defterde olaylar yalnız iki görüntünün ortak
ufkunda sayılır. Bu kurallar `testler/organizma.test.mjs` içindeki 6 senaryoyla doğrulanır.

## 4. Nöron

```
u_k = Σ_j w_kj x_{d_kj}        h_k = tanh(u_k)                        (dal)
z   = b + Σ_k a_k h_k            p = clip(σ(z), 0,03, 0,97)             (soma)
ateş = |z| ≥ θ                   θ ← θ·exp(0,1·(1[ateş] − ρ))           (homeostatik eşik; ρ = hedef ateşleme oranı geni)
```

**Karar anı (V ≥ v_sonraki).** Uygunluk izi saklanır:

```
e_a = h,    e_w = a_k(1 − h_k²) x_j
```

Bekleyen kayıt: (V + H, ln P, p, ateş, kapsama = adim·H/100, e).

**Sonuç (V ≥ V_karar + H).**

```
Δ = (ln P − ln P_karar)·10⁴                     σ² ← σ² + 0,05(Δ² − σ²)
|Δ| ≤ ζσ                    →  nötr (puan, öğrenme, ödül yok)
y = 1[Δ > 0],  r = ln(p_y / 0,5)                  RPE: δ = r − r̄,  r̄ ← r̄ + 0,05 δ
kapı = clip(0,5 + |δ|, 0,5; 2)
θ ← (θ + η · kapı · c · (y − p) · e) · (1 − 0,03 η),  |θ| ≤ 3            (c = 1 ateş, 0,5 sessiz)
```

**Homeostatik tavan.** Üstel ortalama |p − 0,5| > 0,05 ise a ve b 0,97 ile çarpılır.

**Budama.** Her 50 sonuçta bir, olgun hücrede |w| < 0,015 olan sinaps (sabit girdi hariç) kalıcı olarak kesilir.

## 5. Enerji, seçilim ve karar

**Enerji.** Başlangıç havuzu 4, havuz tavanı h_max = 8.

```
havuz:        h ← min(8, h + 1,6·dV/100)
metabolizma:  E ← E − (0,002 + 0,0002·sinaps)·dV/100
ateş:         E ← E − 0,002·kapsama
ödül:         istek = 4·r·kapsama
              istek > 0 → ver = min(istek·h/(h+2), h/2),  h ← h − ver,  E ← E + ver
              istek < 0 → E ← E + max(istek, −E)    (ısıya kayıp)
tavan:        E ≤ 4;  fazlası havuza döner, havuz doluysa taşar
```

**Seçilim.**

| Olay | Koşul |
|---|---|
| Ölüm | E < 0,05; p53 (sayısal bozulma); mikroglia (yaş ≥ 60 ve beceri < −0,01); yaşlılık (3000 sonuç) |
| Bölünme | E ≥ 2, yaş ≥ 30, telomer > 0, beceri > 0,002, N < 112, (soy + 1)/(N + 1) ≤ 0,25 |
| Kök hücre | N < 48, ya da her 500 BTC'de bir (N < 112) |

**Oy ve karar.**

```
oy_i     = beceri_i · min(1, yaş_i/30)            (ateşlemiş, yaş ≥ 5, beceri > 0)
           → tek hücre ≤ %6·S,  tek soy ≤ %30·S2
payda    = max(0,02 + Σoy, S)
L        = Σ oy·logit(p) / payda                   p_org = σ(L)
Hm       = exp(Σ oy·ln H / Σ oy)                    (oy verenlerin ufku)
HG       = clip(exp(ortalama ln H), 100, 2000)      (nüfusun ufku)
z_G ← z_G + (z_ham − z_G)(1 − e^{−dV/(HG/2)}),   z_ham = (ln P_V − ln P_{V−HG}) / √(σ²_BTC · HG)
```

**Durum (histerezisli; değişim en az HG/3 BTC sonra).**

| Koşul | Durum |
|---|---|
| \|z_G\| ≥ 1 | yükseliş ya da düşüş |
| \|z_G\| ≤ 0,4 | denge |
| Isınma sürüyor | belirsiz |

**Sağlık.**

```
sağlık = √min(1, |z_G|/2)                                                 (düzen)
       × clip(0,5 + yön·(0,4·akış₂₀₀ + 0,2·akış₁₀₀₀ + 0,2·emirakışı + 0,2·derinlik), 0, 1)   (destek)
       × (1 − min(1, 2·tasfiye payı))                                     (temizlik)
       × (0,4 + 0,6·κ)                                                    (hücre uyumu)
       × (0,7 + 0,3·clip(0,5 + ew_org/0,02, 0, 1))                        (kanıt)
```

Panelde sağlık ≥ 0,40 ise "Sağlıklı", altındaysa "Kırılgan" yazar.

**Karne (ön-kayıtlı).**

- Organizmanın olasılığı her Hm/4 BTC'de kaydedilir, Hm BTC sonra puanlanır: log puanı, Brier.
- Durum her HG/4 BTC'de kaydedilir, HG BTC sonraki hareketle karşılaştırılır: göç sürdü mü?

## 6. Ölçümler

### 6.1 Testler (13/13 geçer: `node --test testler/organizma.test.mjs`)

| Test | Ne kanıtlar |
|---|---|
| Emir olayları | Ekleme, dolum, kısmi dolum + iptal, hayalet, yenilenme ve anlık görüntü sıfırlaması tam sayılarla doğru |
| Physarum | Düğümlerde akı korunur (< 2·10⁻³); 400 adımda kısa yol kalınlaşır (D > 0,3), uzun yol söner (D < 0,05) |
| Öğrenme | Gizli yönlü rejimde (akış eğilimi 0,1, sürüklenme 0,03 bp/işlem) nüfus anlamlı pozitif log-skor kazanır (z > 3, çakışma düzeltmeli). Trend durumları %60'tan fazla doğru, başarılı hücreler bölünür |
| Saf gürültü | Log-skor z < 3; "Sağlıklı" etiketi zamanın < %5'inde |
| Uyku | Hacim yokken 20 000 adım (33 dk) boyunca hiçbir hücre değişmez |
| İsyan denemesi | Yoktan enerji yazmak anayasaya takılır; tek soy saldırısında bölünme olmaz; oy payları tavanda kalır; bozuk genomlu hücre p53 ile ölür |
| Enerji muhasebesi | Eşitlik 1e-6 içinde |
| Belirlenimcilik ve hız | Aynı tohum, aynı organizma; adım başına < 1,5 ms |

### 6.2 Gerçek BTC günü (Binance spot BTCUSDT, 2026-11-29; 3 860 454 işlem, 18 292 BTC; defter yok)

Üç tohum, varsayılan ayarlar (22. alıcı "OKX sapması" eklenmeden önce, 21 alıcıyla). Her tahmin sonucu bilinmeden verilir (ön-kayıtlı). Ufuklar yaklaşık 4 kat çakıştığı
için standart hata n/4 ile düzeltildi.

| Tohum | Anayasa ihlali | Sınama | Log-skor (ort ± SE) | Brier | Durum payı (denge / yükseliş / düşüş / belirsiz) | Geçiş / saat | Yükseliş sonrası HG getirisi, isabet | Düşüş sonrası (yön işaretli) | Ödül / kayıp enerjisi | Bölünme / son nüfus |
|---|---|---|---|---|---|---|---|---|---|---|
| 20261201 | 0 | 436 | -0.36‰ ± 0.76 (z = -0.48) | 0.2502 | %79 / %7 / %5 / %9 | 0.75 | 14.6 bp, %62 (n=37) | 3.3 bp, %55 (n=31) | 88 / 125 | 0 / 49 |
| 7 | 0 | 378 | -1.03‰ ± 0.95 (z = -1.08) | 0.2505 | %81 / %6 / %7 / %6 | 1.25 | 10.8 bp, %61 (n=46) | -2.6 bp, %49 (n=37) | 98 / 127 | 0 / 49 |
| 13 | 0 | 434 | -0.82‰ ± 0.85 (z = -0.97) | 0.2504 | %81 / %6 / %4 / %8 | 0.96 | 8.5 bp, %50 (n=42) | 9.6 bp, %68 (n=34) | 92 / 126 | 0 / 50 |

**Dürüst okuma.**

1. **Anayasa:** 24 saat boyunca, üç tohumda da ihlal sıfır.
2. **Sakinlik:** durum saatte yaklaşık 1 kez değişir; zamanın çoğu "denge"dir. Grafik oynak değildir.
3. **Öngörü:** hücrelerin ortak beklentisi bu veride sıfırdan ayırt edilemez, hatta hafif negatiftir. Yalnız-işlem
   alıcılarıyla (defter yok, tek borsa) bu günde öngörü kenarı bulunamadı. Bu sonuç saklanmaz; panelde canlı karne
   olarak gösterilir.
4. **Ekonomi:** tahmin kayıpları ödülleri aşar. Nüfus kök hücre tabanında (≈ 48) yaşar, bölünme yok denecek kadar
   azdır. Kenar yokken evrim de yoktur. Doğal seçilim gürültüyü "beceri" diye ödüllendirmez.
5. **Göç durumları:** "yükseliş" sonrası HG getirisi +8,5…+14,6 bp. Ancak gün boyu fiyat 59 373 → 60 013 yükseldi
   (+107 bp / 18 292 BTC; HG ≈ 250 BTC başına ≈ +1,5 bp taban). "Düşüş" sonrası sonuç tohumlar arasında tutarsızdır
   (−2,6…+9,6 bp). Örneklem küçük ve çakışmalıdır (durum başına 31–46 kayıt, etkin ≈ 8–12); tek bir gün, tek bir
   borsadır. Sürme ya da dönme hakkında bir iddia kurulamaz.

**Sonraki sınamalar (ön kayıt).**

| Hipotez | Yanlışlanma ölçütü |
|---|---|
| H-V2a: Defter alıcıları (emir akışı, iptal, hayalet, yenilenme) eklenince kısa ufuklu (H < 200 BTC) hücrelerde pozitif log-skor çıkar | Canlı kayıt ya da L2 günlüğü üzerinde, en az 2000 çakışma düzeltmeli sınamada z ≤ 2 ise reddedilir |
| H-V2b: "Sağlıklı" göç durumları, "Kırılgan" olanlardan daha çok sürer | Sağlıklı ve kırılgan HG-sonrası işaretli getiri farkı, blok önyüklemede %95 aralığı 0'ı içerirse reddedilir |
| H-V2c: Kenar varsa evrim onu büyütür | Bölünme sayısı ve oy verenlerin becerisi, kenar enjekte edilen sentetik akışta artmalı (testte doğrulandı), gerçek veride ise H-V2a'ya bağlıdır |
