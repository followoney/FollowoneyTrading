# EVENT SCRIPT — Olay tabanlı grafik programlama dili (tasarım + çalışan alt küme)

Pine Script zaman çubukları (bar) üzerinde çalışır: `close[1]`, `ta.sma(close, 20)`, ...
EVENT SCRIPT ise **olay akışı** üzerinde çalışır. Dilin temel kuralı tektir:

> **Her durum bir monoiddir.** Bir `STATE`, birim elemanı ve birleşmeli birleştirmesi olan kayıtlı bir tipe
> ait olmalıdır. Derleyici bunu denetler.

Bu kural, şu üç özelliği **derleme zamanında** garanti eder: (1) artımlı güncelleme, (2) parçalara bölüp
paralel hesap + birleştirme, (3) $O(\log n)$ tarihsel aralık sorgusu. Bunların hepsi Chen özdeşliğinin ve
genel olarak monoid homomorfizmalarının sonucudur ([EVENT_ALGEBRA_RESEARCH.md §4](EVENT_ALGEBRA_RESEARCH.md)).

Bu belge iki şeyi ayırır:
* **Uygulanan alt küme**: `ea/eventscript.py`; gerçek BTC verisinde çalıştırıldı (§7).
* **Önerilen tam dil**: tasarım; henüz uygulanmadı.

---

## 1. Örnek program (gerçek veride çalışır)

`ornekler/btc_event_graph.es`:

```text
ENGINE "BTC_EVENT_GRAPH"
SOURCE BTCUSDT DAY 2026-11-29 LIMIT 600000

EVENTS:
    TRADE_EXECUTE

PATH:
    time, price, volume, signed_volume      # X = (t, p, V, F)

SIGNATURE:
    degree = 3

UPDATE:
    incremental = true                      # derleyici: tüm STATE'ler monoid olmalı

ACCUMULATOR:
    type = hash_chain                       # Rₙ = H(Rₙ₋₁ || Eₙ)  + paket MMR'ı
    leaf_events = 1000

STATE:
    sig  = signature(degree=3) per events(1000)
    bars = ohlc() per time(60s)
    tail = last(k=1000) per events(1000)

QUERY:
    vwap_all     = sig.vwap                               # = p0 + S^{pV}/S^{V}  (kesin)
    twap_all     = sig.twap                               # = p0 + S^{pt}/S^{t}  (kesin)
    flow_area    = levy(sig, "F", "p")                    # Lévy alanı A(F,p)
    high_all     = bars.high
    vol_last1000 = tail.volume
    sig_last40   = last("sig", 40)                        # segment ağacı: O(log n) Chen çarpımı
    vwap_last40  = sig_last40.vwap
    high_last60m = last("bars", 60).high

VERIFY:
    packet(150)

RENDER:
    type = event_graph
    threshold = 0.08%
    last_events = 200000
```

Derleyicinin **reddetmesi gereken** program (`ornekler/hatali_monoid_degil.es`):

```text
UPDATE:
    incremental = true
STATE:
    med = median(price) per events(1000)    # medyan birleşmeli birleştirilemez → RED
```

---

## 2. Sözdizimi (EBNF)

### 2.1 Uygulanan alt küme

```ebnf
program     = { line } ;
line        = engine | source | section_head | indented_item | comment ;
engine      = "ENGINE" STRING ;
source      = "SOURCE" IDENT { KEY VALUE } ;            (* DAY 2026-11-29 LIMIT 600000 *)
section_head= SECTION ":" ;
SECTION     = "EVENTS" | "PATH" | "SIGNATURE" | "UPDATE" | "ACCUMULATOR"
            | "STATE" | "QUERY" | "RENDER" | "VERIFY" ;
(* bölüme göre girintili öğeler *)
path_item   = channel { "," channel } ;
channel     = "time" | "price" | "volume" | "signed_volume" | "flow" | "cvd" | "t" | "p" | "V" | "F" ;
kv_item     = IDENT "=" literal ;                          (* SIGNATURE / UPDATE / ACCUMULATOR / RENDER *)
state_item  = IDENT "=" call [ "per" window ] ;
window      = "events" "(" INT ")" | "time" "(" DURATION ")" ;
query_item  = IDENT "=" expr ;
verify_item = expr ;
expr        = term { ("+" | "-") term } ;
term        = unary { ("*" | "/") unary } ;
unary       = "-" unary | postfix ;
postfix     = primary { "." IDENT | "[" expr "]" | "(" [ args ] ")" } ;
args        = arg { "," arg } ;   arg = [ IDENT "=" ] expr ;
primary     = NUMBER [ "%" | "s" | "m" | "h" ] | STRING | IDENT | "(" expr ")" ;
comment     = "#" { any } ;
```

### 2.2 Önerilen tam dilde ek yapılar (uygulanmadı)

```ebnf
handler     = "ON" event_kind [ "WHERE" expr ] ":" block ;      (* olay işleyici *)
event_kind  = "TRADE" | "QUOTE" | "BOOK_DELTA" | "LIQUIDATION" | "FUNDING" ;
window      = ... | "legs" "(" PERCENT ")"                        (* olay-tanımlı pencere: zigzag bacağı *)
            | "volume" "(" NUMBER ")"                            (* hacim saati *)
            | "sliding" "(" window ")" ;                         (* iki-yığın kayan pencere *)
type_decl   = "MONOID" IDENT "{" "identity" "=" expr ";" "merge" "(" IDENT "," IDENT ")" "=" expr ";" "}" ;
alert       = "ALERT" IDENT "WHEN" expr ;
plot        = "PLOT" expr [ "AS" style ] ;
```

---

## 3. Tip sistemi

### 3.1 Monoid tipleri (kayıtlı)

| Tip | Birim | Birleştirme | Uygulandı mı | Not |
|---|---|---|---|---|
| `signature(degree=N, path=...)` | $1\in T^{(N)}$ | Chen $\otimes$ | ✅ | `.vwap`, `.twap`, `["p V"]` kelime katsayısı |
| `ohlc()` | boş | ilk/maks/min/son/+ | ✅ | `.open .high .low .close .volume .buy_volume .count` |
| `last(k=K)` | boş | son$_K$(A ++ B) | ✅ | `.volume` |
| `signature_modp(degree, p)` | $1$ | ölçekli Chen mod p | öneri (çekirdek `ea/signature.py`'de var) | deterministik taahhüt |
| `sum(expr)`, `count()`, `max(expr)`, `min(expr)` | 0 / −∞ / +∞ | + / max / min | öneri | |
| `histogram(expr)` | {} | anahtar bazında + | öneri | fiyat seviyesi sayımı |
| `countmin(expr, w, d)` | 0 | hücre bazında + | öneri | yaklaşık, sınırlı hata |
| `affine(α)` | (1, 0) | $(a_1,b_1)\cdot(a_2,b_2) = (a_1a_2,\ a_2b_1+b_2)$ | öneri | **EMA birleşmeli hale gelir**: EMA güncellemesi $x\mapsto(1-\alpha)x+\alpha p$ afin bir dönüşümdür; afin dönüşümlerin bileşkesi birleşmelidir. |
| `hash_chain` | $R_0$ | **birleşmeli değil** | ✅ (ACCUMULATOR) | yalnız sıralı ekleme; birleştirme MMR ile |
| `mmr` | boş | kanonik ekleme | ✅ (ACCUMULATOR) | |

### 3.2 Reddedilen tipler

Medyan, mod (tepe değer), "son N dakikanın maksimumu"nun naif hâli gibi birleşmeli birleştirmesi olmayan
özetler `incremental = true` iken **derleme hatası** verir. Kullanıcı ya bir taslak (`quantile_sketch`,
yaklaşık) ya da ham pencere (`raw(window)`, $O(n)$ bellek) seçmek zorundadır. Bu, maliyeti görünür kılan
bilinçli bir tasarımdır.

### 3.3 Sorgu tipleri ve kesinlik

Her `QUERY` ifadesi, derleyicinin çıkardığı bir **kesinlik etiketi** taşır (öneri):
`exact` (monoid fonksiyoneli), `approx(ε)` (taslak), `unanswerable` (gerekli yapı bildirilmemiş). Bu etiket
[MATHEMATICAL_ARCHITECTURE.md §6](MATHEMATICAL_ARCHITECTURE.md)'daki sorgu planlayıcı tablosundan gelir.

---

## 4. Anlambilim

1. **Olay akışı** $E_1, E_2, \dots$ kimlik sırasıyla işlenir.
2. **Gömme** `PATH` kanallarına göre yapılır: işlem başına (bekleme, fiyat, yürütme) parçaları.
3. `STATE x = T(...) per W` iki şey üretir: (a) her pencere için $x_w = T.\mathrm{of}(\text{olaylar}_w)$,
   (b) **küresel** $x = x_1\odot x_2\odot\cdots$ (Chen/monoid katlaması, artımlı).
4. `last("x", k)` son $k$ pencerenin **sıralı** birleşimidir. Segment ağacıyla $O(\log n)$ birleştirme
   alır.
5. `ACCUMULATOR` ham olayların kanonik 33 baytlık kodlamasını hash zincirine ve paket MMR'ına ekler.
   `VERIFY packet(i)` bir MMR kapsama kanıtını doğrular.
6. `RENDER type=event_graph` olay bacaklarını çizer: zigzag eşiği, kalınlık ∝ hacim, renk ∝ akış
   dengesizliği.

---

## 5. Dil mimarisi

```
 kaynak .es ──► [1] Sözcükleyici + bölüm ayrıştırıcı ──► Program (AST)
                     (parse_program, tokenize)
                         │
                         ▼
                 [2] Denetleyici (Engine.check)
                     · her STATE kayıtlı monoid mi?          → değilse ESyntaxError
                     · kanallar PATH ile uyumlu mu?
                     · (öneri) sorgu kesinlik etiketleri, birim/derece uyumu
                         │
                         ▼
                 [3] Planlayıcı (öneri)
                     · aynı pencere tanımlı durumları tek geçişte birleştir
                     · sorgu → en ucuz kesin yapı (MATHEMATICAL_ARCHITECTURE §6)
                         │
                         ▼
 olay kaynağı ──► [4] Olay işlemcisi
 (Binance zip /       · kanonik kodlama (33 B) → hash zinciri, MMR
  canlı akış)         · gömme → artışlar (ea/embed.py)
                      · pencere sınırları (olay sayısı / zaman)
                         │
                         ▼
                 [5] Yürütme motoru (Engine.run)
                     · pencere durumları: T.of(a,b)  (sig_block, OHLCV, …)
                     · küresel katlama: acc ⊙ x_w  (Chen / monoid)
                     · segment ağaçları (aralık sorgusu)
                         │
                         ├──► [6] Sorgu değerlendirici (_eval): QUERY, VERIFY
                         └──► [7] Görselleştirme motoru (_render): event_graph PNG
                                (tam sürümde: TradingView Lightweight Charts eklentisi)
```

| Bileşen | Dosya / işlev | Durum |
|---|---|---|
| Sözcükleyici, bölüm ayrıştırıcı | `ea/eventscript.py: parse_program, tokenize` | ✅ |
| İfade ayrıştırıcı (özyinelemeli iniş) | `_P.expr/term/unary/postfix/primary` | ✅ |
| Monoid denetleyicisi | `Engine.check` | ✅ |
| Olay işlemcisi + akümülatör | `Engine.run, Engine._accumulate` | ✅ (tarihsel veri) |
| Yürütme motoru (pencere + Chen katlaması + segment ağacı) | `Engine.run`, `ea/monoid.py` | ✅ |
| Sorgu değerlendirici, VERIFY | `_eval`, `Engine._env` | ✅ |
| Görselleştirme motoru | `Engine._render` (matplotlib) | ✅ basit; tam sürüm öneri |
| Canlı akış kaynağı (websocket) | — | öneri |
| `ON` işleyicileri, `MONOID` kullanıcı tipleri, kesinlik etiketleri, planlayıcı | — | öneri |

---

## 6. Ek örnek programlar (önerilen tam dil)

**6.1 Akış öncülüğü uyarısı (olay-tanımlı pencere)**

```text
STATE:
    leg = signature(degree=2, path=[price, flow]) per legs(0.08%)
QUERY:
    rho = 2 * levy(leg, "F", "p") / (leg["F"] * leg["p"])
ALERT akis_oncu WHEN rho > 0.8 and leg.volume > 50
```

**6.2 EMA'nın birleştirilebilir hali**

```text
STATE:
    ema20 = affine(alpha = 2/21, on = price) per events(1)
    # paralel parçalarda hesaplanıp birleştirilebilir; sıralı EMA ile aynı sonucu verir
```

**6.3 Gerçekleşmiş varyans: imzanın lead-lag kanalından**

```text
PATH:
    leadlag(price)
STATE:
    ll = signature(degree=2) per time(60s)
QUERY:
    rv_1m = 2 * levy(ll, "lead", "lag")      # = Σ (Δp)²  (kesin özdeşlik)
```

**6.4 Hacim profili momentleri**

```text
STATE:
    s = signature(degree=4, path=[price, volume]) per time(15m)
QUERY:
    vp_mean = s["p V"] / s["V"]
    vp_var  = 2 * s["p p V"] / s["V"] - vp_mean * vp_mean   # ∫(p-p0)² dV / V - ortalama²
```

---

## 7. Gerçek veri üzerinde çalıştırma çıktısı

`python -I arastirma/event_algebra/deneyler/d7_eventscript.py`. Girdi: 2026-11-29 günün ilk 600.000
gerçek BTCUSDT işlemi. Her sorgu, betik dışında doğrudan (ham verinin taranmasıyla) hesaplanan değerle
karşılaştırıldı [D].

| QUERY | EVENT SCRIPT | Doğrudan | \|fark\| | Nasıl hesaplandı |
|---|---|---|---|---|
| `vwap_all` | 59.223,600452344 | 59.223,600452344 | 1,5×10⁻¹¹ | $p_0+S^{pV}/S^V$, 600 pencerenin Chen katlaması |
| `twap_all` | 59.350,375203576 | 59.350,375203576 | 1,8×10⁻¹⁰ | $p_0+S^{pt}/S^t$ |
| `high_all` | 59.647,05 | 59.647,05 | 0 | OHLC monoidi |
| `low_all` | 58.440,28 | 58.440,28 | 0 | OHLC monoidi |
| `vol_last1000` | 2,2773 BTC | 2,2773 BTC | 4×10⁻¹⁶ | son$_k$ monoidi |
| `vwap_last40` | 58.856,749011621 | 58.856,749011621 | 2,2×10⁻¹¹ | segment ağacında son 40 pencere (O(log n) Chen) |
| `high_last60m` | 59.594,98 | — | — | son 60 dakikalık OHLC penceresinin ağaç birleşimi |
| `flow_area` | −239.232,69 | — | — | Lévy alanı $A^{Fp}$ (BTC·USD) |
| `VERIFY packet(150)` | **True** | — | — | MMR kapsama kanıtı |

* Derleyici denetimi: "tüm STATE'ler monoid → artımlı/parçalı/aralık-sorgulu yürütme güvenli".
* Reddedilen program: `STATE med: 'median' kayıtlı bir monoid tipi değil; incremental=true yalnız monoid
  durumlara izin verir (['last', 'ohlc', 'signature'])`.
* Süre: durumlar 10,7 s; akümülatör (600.000 olay SHA-256 zinciri + 600 yapraklı MMR) 6,7 s; toplam
  20,5 s. Python, i5-5200U.
* Çizim: [sekiller/eventscript_render.png](sekiller/eventscript_render.png) (son 200.000 olay, 39 bacak).

**Dürüst durum özeti.** Çalışan kısım bir **kavram kanıtıdır**: ayrıştırıcı, monoid denetleyicisi,
yürütme, sorgu, doğrulama, basit çizim. Önerilen tam dil (olay işleyicileri, kullanıcı tanımlı monoidler,
kesinlik etiketleri, planlayıcı, canlı kaynak, TradingView Lightweight Charts eklentisi) uygulanmadı.
