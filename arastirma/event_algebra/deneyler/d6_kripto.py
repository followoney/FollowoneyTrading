"""DENEY 6 — İmza + kriptografik akümülatör: maliyet ve SINIRLAR.

(a) Rₙ = SHA256(Rₙ₋₁ || Eₙ) tüm gün; MMR (paket yaprakları); kontrol noktası taahhüdü maliyeti.
(b) Çarpışma 1 (kesin, tüm seviyeler): dolum bölme — aynı (t,p,taraf) işlemi iki işleme bölmek yolu
    değiştirmez (yeniden parametrelendirme) → İMZA AYNI, hash FARKLI.
(c1) Çarpışma 2 (KESİN, tick-geçerli): +50 / -50 USD sahte tepe+dip, N≤2 imzası tamsayı aritmetikte aynı;
     N=3 farkı yakalar; MMR kanıtı düşer.
(c2) N=3'ü de korumaya yönelik sayısal Gauss–Newton denemesi (sonuç olduğu gibi raporlanır).
(d) mod-p "imza parmak izi" bir Cayley-tipi (birleşmeli) hash'tir: ağaç-benzeri sapma eklemek
    parmak izini değiştirmez (deneysel gösterim).
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import tensor as T
from ea import signature as SG
from ea import embed as EM
from ea import accumulator as AC

PACKET = 1000


def packet_sig(tr_sub, N):
    D, _ = EM.event_increments(tr_sub)
    return SG.sig_block(D, N)


def main():
    tr = trades()
    n = len(tr["id"])
    res = {}
    # (a) hash zinciri
    buf = AC.encode_events(tr, 0, n)
    with Timer() as th:
        head, kept = AC.hash_chain(buf, keep_every=PACKET)
    J = (n + PACKET - 1) // PACKET
    tb = np.minimum(np.arange(J + 1, dtype=np.int64) * PACKET, n)
    with Timer() as tm:
        mmr = AC.MMR()
        for j in range(J):
            mmr.append_leaf(AC.MMR.leaf_hash(buf[tb[j] * 33:tb[j + 1] * 33]))
        root = mmr.root()
    # kontrol noktası taahhüdü (paket başına; mod-p ve float imza ile)
    Df, idx = increments(tr)
    Di, _ = increments(tr, integer=True)
    sb = np.searchsorted(idx, tb)
    sb[-1] = Df.shape[0]
    N = 3
    with Timer() as tc:
        S = T.one(4, N)
        Sm = [np.ones(1, np.int64)] + [np.zeros(4 ** k, np.int64) for k in range(1, N + 1)]
        mm = AC.MMR()
        commits = []
        for j in range(0, J):
            S = T.mul(S, SG.sig_block(Df[sb[j]:sb[j + 1]], N))
            Sm = SG.chen_modp(Sm, SG.sig_block_modp(Di[sb[j]:sb[j + 1]], N))
            mm.append_leaf(AC.MMR.leaf_hash(buf[tb[j] * 33:tb[j + 1] * 33]))
            commits.append(AC.checkpoint_commitment(mm.root(), kept[j] if j < len(kept) else head, int(tb[j + 1]), Sm, S,
                                                    {"d": 4, "N": N, "channels": "t,p,V,F", "units": "us,cent,sat,sat",
                                                     "embedding": "wait|price|exec", "p": SG.P_DEFAULT}))
    res["a_costs"] = {"hash_chain_secs": th.s, "hash_chain_ns_per_event": th.s / n * 1e9, "chain_head": head.hex(),
                      "mmr_secs": tm.s, "mmr_root": root.hex(), "mmr_nodes": mmr.node_count(), "packets": J,
                      "checkpoint_pipeline_secs_total": tc.s, "checkpoint_us_per_packet": tc.s / J * 1e6,
                      "final_commitment": commits[-1].hex(),
                      "event_record_bytes": 33}
    print("a)", {k: v for k, v in res["a_costs"].items() if "secs" in k or "ns" in k or "us" in k})

    # (b) dolum bölme çarpışması (kesin)
    j = 1234
    a, b = int(tb[j]), int(tb[j + 1])
    sub = {k: tr[k][a:b].copy() for k in ("id", "time_us", "price_c", "qty_s", "side")}
    k = int(np.argmax(sub["qty_s"]))
    q = int(sub["qty_s"][k])
    q1 = (q // 2000) * 1000
    split = {kk: np.insert(v, k + 1, v[k]) for kk, v in sub.items()}
    split["qty_s"][k] = q1
    split["qty_s"][k + 1] = q - q1
    split["id"] = np.arange(len(split["id"])) + sub["id"][0]
    Ds, _ = EM.event_increments(split, integer=True)
    Do, _ = EM.event_increments(sub, integer=True)
    eq_modp = all(np.array_equal(x, y) for x, y in zip(SG.sig_block_modp(Ds, 4), SG.sig_block_modp(Do, 4)))
    h_orig = AC.MMR.leaf_hash(AC.encode_events(sub, 0, len(sub["id"])))
    h_split = AC.MMR.leaf_hash(AC.encode_events(split, 0, len(split["id"])))
    res["b_fill_split"] = {"packet": j, "trade_qty_btc": q / 1e8, "split_into": [q1 / 1e8, (q - q1) / 1e8],
                           "signature_equal_modp_N4_all_coords": eq_modp,
                           "hash_equal": h_orig == h_split,
                           "explanation": "İki ardışık, aynı doğrultulu yürütme parçası tek doğru parçasıdır; imza "
                                          "yeniden parametrelendirmeye değişmezdir. İşlem SAYISI imzada görünmez "
                                          "(sayım kanalı eklenmedikçe)."}
    print("b)", res["b_fill_split"])

    # (c1) KESİN, tick-geçerli N=2 sahteciliği: +50 USD sıçrama + aynı büyüklükte alıcı işlemde -50 USD
    #      N≤2'de fiyata bağlı koordinatlar fiyatlarda DOĞRUSALDIR (S^p, S^{pt}, S^{pV}, S^{pF}; diğerleri
    #      shuffle ile belirlenir). Ardından aynı µs'de işlem gelen iki eşit miktarlı alıcı işlem seçilirse
    #      δS^{pt}=Σ δp_i Δt_{i+1}=0, δS^{pV}=δS^{pF}=5000·q-5000·q=0 olur.
    found = None
    for j in range(2000, J):
        a, b = int(tb[j]), int(tb[j + 1])
        p, q, s, t = tr["price_c"][a:b], tr["qty_s"][a:b], tr["side"][a:b], tr["time_us"][a:b]
        ok_idx = [i for i in range(1, b - a - 1) if s[i] > 0 and t[i + 1] == t[i]]
        by_q = {}
        for i in ok_idx:
            by_q.setdefault(int(q[i]), []).append(i)
        pairs = [(v[0], v[-1]) for v in by_q.values() if len(v) >= 2 and v[-1] - v[0] > 50]
        if pairs:
            found = (j, a, b, *pairs[0])
            break
    j, a, b, k1, k2 = found
    orig = {kk: tr[kk][a:b].copy() for kk in ("id", "time_us", "price_c", "qty_s", "side")}
    forged = {kk: v.copy() for kk, v in orig.items()}
    forged["price_c"][k1] += 5000
    forged["price_c"][k2] -= 5000
    Do2, _ = EM.event_increments(orig, integer=True)
    Df2, _ = EM.event_increments(forged, integer=True)
    eq2 = all(np.array_equal(x_, y_) for x_, y_ in zip(SG.sig_block_modp(Df2, 2), SG.sig_block_modp(Do2, 2)))
    eq3 = all(np.array_equal(x_, y_) for x_, y_ in zip(SG.sig_block_modp(Df2, 3), SG.sig_block_modp(Do2, 3)))
    # kesin rasyonel teyit (tanımdan, seviye ≤ 2)
    ex_o = SG.sig_definition_exact([[int(x) for x in r] for r in Do2], 2)
    ex_f = SG.sig_definition_exact([[int(x) for x in r] for r in Df2], 2)
    eq2_rat = all(all(x_ == y_ for x_, y_ in zip(u, v)) for u, v in zip(ex_o, ex_f))
    proof = mmr.prove(j)
    leaf_f = AC.MMR.leaf_hash(AC.encode_events(forged, 0, b - a))
    res["c1_exact_N2_forgery"] = {
        "packet": j, "trade_qty_btc": float(orig["qty_s"][k1] / 1e8), "spike_trade": int(k1), "dip_trade": int(k2),
        "orig_high_usd": float(orig["price_c"].max() / 100), "forged_high_usd": float(forged["price_c"].max() / 100),
        "orig_low_usd": float(orig["price_c"].min() / 100), "forged_low_usd": float(forged["price_c"].min() / 100),
        "signature_equal_N2_modp": eq2, "signature_equal_N2_rational_from_definition": eq2_rat,
        "signature_equal_N3_modp": eq3, "mmr_verify_forged": AC.MMR.verify(leaf_f, proof, root),
        "note": "Tick-geçerli (tamsayı sent) sahte paket: yeni bir 'tepe' ve yeni bir 'dip' içerir, N≤2 imzası "
                "KESİN aynıdır; N=3 bunu yakalar; SHA-256/MMR reddeder.",
    }
    print("c1)", res["c1_exact_N2_forgery"])

    # (c2) N=3'ü de korumaya yönelik sayısal deneme (Gauss–Newton, satır-normalize, en küçük normlu adım)
    j = 2000
    a, b = int(tb[j]), int(tb[j + 1])
    base = {k: tr[k][a:b].copy() for k in ("time_us", "price_c", "qty_s", "side")}
    p0 = base["price_c"].astype(float)
    Nf = 3
    sig_of = lambda pr: T.flatten(SG.sig_block(_incr_float({**base, "price_c": pr}), Nf))
    target = sig_of(p0)
    spike_k, spike = 500, 5000.0
    free = np.array([i for i in np.linspace(5, 995, 120).astype(int) if abs(i - spike_k) > 3])

    def forged_prices(x):
        p = p0.copy()
        p[spike_k] += spike
        p[free] += x
        return p

    x = np.zeros(len(free))
    hist, ranks = [], []
    for it in range(40):
        r = sig_of(forged_prices(x)) - target
        Jm = np.empty((len(r), len(x)))
        for c in range(len(x)):
            e = np.zeros_like(x)
            e[c] = 1.0
            Jm[:, c] = (sig_of(forged_prices(x + e)) - sig_of(forged_prices(x - e))) / 2.0
        rn = np.linalg.norm(Jm, axis=1)
        keep = rn > 1e-12 * rn.max()
        A = Jm[keep] / rn[keep, None]
        hist.append(float(np.max(np.abs(r[keep]) / rn[keep])))
        ranks.append(int(np.linalg.matrix_rank(A)))
        if hist[-1] < 1e-9:
            break
        x = x + np.linalg.lstsq(A, -r[keep] / rn[keep], rcond=None)[0]
    s3f = SG.sig_block(_incr_float({**base, "price_c": forged_prices(x)}), Nf)
    s3o = SG.sig_block(_incr_float({**base, "price_c": p0}), Nf)
    res["c2_numeric_N3_attempt"] = {
        "packet": j, "spike_usd": spike / 100, "free_trades": int(len(free)), "iterations": len(hist),
        "residual_cents_history": hist, "jacobian_rank_history": ranks,
        "rel_diff_per_level_after": T.rel_err_levels(s3f, s3o),
        "converged": hist[-1] < 1e-9,
        "note": "Sonuç YAKINSAMADI: seviye 1-2 makine duyarlılığında korunurken seviye 3 farkı sıfırlanamadı. "
                "Bu kısıtlar altında (yalnız fiyatlar değişir, t/V/F sabit) N=3 çözümünün varlığı kanıtlanmadı.",
    }
    print("c2)", {k: v for k, v in res["c2_numeric_N3_attempt"].items() if "history" not in k})

    # (d) Cayley-tipi parmak izi: ağaç-benzeri sapma ekle (fiyat +h, hacimsiz, sonra -h)
    Dp = Di[sb[j]:sb[j + 1]].copy()
    ins = np.array([[0, 777, 0, 0], [0, -777, 0, 0]], dtype=np.int64)
    Dtl = np.vstack([Dp[:300], ins, Dp[300:]])
    fp_eq = all(np.array_equal(x_, y_) for x_, y_ in zip(SG.sig_block_modp(Dtl, 4), SG.sig_block_modp(Dp, 4)))
    res["d_treelike_fingerprint"] = {"fingerprint_equal_after_treelike_excursion": fp_eq,
                                     "note": "exp(h e_p)·exp(-h e_p) = 1 kesin; mod-p parmak izi bunu göremez. "
                                             "Birleşmeli (homomorfik) özet ⇒ çarpışma direnci yapısal olarak zayıf "
                                             "(Tillich–Zémor/Cayley hash kriptanalizi ile aynı ders)."}
    print("d)", res["d_treelike_fingerprint"])
    dump("d6_kripto.json", res)


def _incr_float(s):
    """Fiyatı float olabilen alt küme için olay artışları (float birimler)."""
    t = s["time_us"].astype(float)
    p = np.asarray(s["price_c"], float)
    q = s["qty_s"].astype(float)
    sd = s["side"].astype(float)
    n = len(t)
    seg = np.zeros((n, 3, 4))
    seg[:, 0, 0] = np.diff(t, prepend=t[0]) * 1e-6
    seg[:, 1, 1] = np.diff(p, prepend=p[0]) * 1e-2
    seg[:, 2, 2] = q * 1e-8
    seg[:, 2, 3] = sd * q * 1e-8
    D = seg.reshape(3 * n, 4)
    return D[np.any(D != 0, axis=1)]


if __name__ == "__main__":
    main()
