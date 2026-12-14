"""DENEY 2 — Artımlı güncelleme (1000 işlemlik paketler) ve kayan pencereler.

(a) Artımlı:  S ← S ⊗ S(paket)   vs   her pakette baştan yeniden hesap (örneklenmiş; toplam maliyet
    doğrusal uyumla tahmin edilir — TAHMİN olarak işaretlenir).
(b) Bellek: durum boyutu (bayt) ve tracemalloc tepe değeri.
(c) Kayan pencere (≈1 saat = 160 paket):
      önek tersi  S_[a,b] = S_a^{-1} ⊗ S_b          (O(1) birleştirme, sayısal kararsızlık?)
      segment ağacı                                 (O(log J) birleştirme)
      doğrudan (ham artışlardan)                    (referans)
"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
import tracemalloc
from ortak import *  # noqa: F403
from ea import tensor as T
from ea import signature as SG
from ea.monoid import SegmentTree, SigElem, TwoStackWindow

PACKET = 1000


def main():
    tr = trades()
    Df, idx = increments(tr)
    n = len(tr["id"])
    m = Df.shape[0]
    J = (n + PACKET - 1) // PACKET
    tb = np.minimum(np.arange(J + 1, dtype=np.int64) * PACKET, n)
    sb = np.searchsorted(idx, tb)
    sb[-1] = m
    res = {"packet_trades": PACKET, "packets": J, "incremental": {}, "recompute": {}, "sliding": {}}
    S_full4 = T.unflatten(np.load(os.path.join(CACHE, "S_full_N4.npy")), 4, 4)

    for N in (1, 2, 3, 4):
        # ---------------- artımlı
        S = T.one(4, N)
        per = np.zeros(J)
        tracemalloc.start()
        t_all = time.perf_counter()
        for j in range(J):
            t0 = time.perf_counter()
            Pk = SG.sig_block(Df[sb[j]:sb[j + 1]], N)
            S = T.mul(S, Pk)
            per[j] = time.perf_counter() - t0
        total = time.perf_counter() - t_all
        _, peak_inc = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        ref = [l[: 4 ** k] for k, l in enumerate(S_full4[: N + 1])]
        rel = T.rel_err_levels(S, ref) if N == 4 else T.rel_err_levels(S, [S_full4[k] for k in range(N + 1)])
        res["incremental"][N] = {
            "total_secs": total, "per_packet_us_median": float(np.median(per) * 1e6),
            "per_packet_us_p99": float(np.quantile(per, 0.99) * 1e6),
            "per_trade_us": total / n * 1e6,
            "state_floats": T.sig_size(4, N), "state_bytes": 8 * T.sig_size(4, N),
            "tracemalloc_peak_bytes": peak_inc,
            "rel_err_vs_rust_onepass": rel,
        }
        print(f"N={N} artımlı: toplam {total:.2f}s, paket medyan {np.median(per)*1e6:.0f} µs, "
              f"durum {8*T.sig_size(4, N)} B, tepe {peak_inc/1e6:.1f} MB, hata {max(rel):.1e}")

        # ---------------- yeniden hesap (örneklenmiş)
        samples = [1, 10, 100, 1000, J]
        times = []
        tracemalloc.start()
        for j in samples:
            t0 = time.perf_counter()
            SG.sig_blocked(Df[: sb[j]], N, block=20000 if N < 4 else 8000)
            times.append(time.perf_counter() - t0)
        _, peak_rec = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        x = np.array([sb[j] for j in samples], float)
        coef = np.polyfit(x, np.array(times), 1)
        est_total = float(np.sum(np.polyval(coef, sb[1:].astype(float))))
        res["recompute"][N] = {
            "sample_packets": samples, "sample_segments": x.tolist(), "sample_secs": times,
            "linear_fit_secs_per_segment": float(coef[0]), "linear_fit_intercept": float(coef[1]),
            "ESTIMATED_total_secs_all_packets": est_total,
            "tracemalloc_peak_bytes": peak_rec,
            "history_bytes_needed_raw33B": 33 * n,
            "speedup_estimated": est_total / total,
        }
        print(f"N={N} yeniden hesap: örnek {['%.2f' % t for t in times]} s → TAHMİNİ toplam {est_total/3600:.2f} saat "
              f"(×{est_total/total:.0f})")

    # ---------------- kayan pencereler
    W = 160
    for N in (2, 3, 4):
        packet_sigs = []
        for j in range(J):
            packet_sigs.append(SG.sig_block(Df[sb[j]:sb[j + 1]], N))
        pref = [T.one(4, N)]
        for P in packet_sigs:
            pref.append(T.mul(pref[-1], P))
        tree = SegmentTree([SigElem(P) for P in packet_sigs], SigElem(T.one(4, N)))
        ends = np.unique(np.linspace(W, J, 40).astype(int))
        # iki-yığın kayan pencere: baştan sona her pakette bir kaydırma
        tsw = TwoStackWindow(SigElem(T.one(4, N)))
        tsw_at = {}
        t0 = time.perf_counter()
        for j in range(J):
            tsw.push(SigElem(packet_sigs[j]))
            if j >= W:
                tsw.pop()
            if j + 1 in set(ends.tolist()):
                tsw_at[j + 1] = tsw.query().S
        t_tsw = time.perf_counter() - t0
        rows = []
        for e in ends:
            a = e - W
            direct = SG.sig_blocked(Df[sb[a]:sb[e]], N, block=8000)
            t0 = time.perf_counter()
            pinv = T.mul(T.antipode(pref[a], 4), pref[e])
            t_pinv = time.perf_counter() - t0
            t0 = time.perf_counter()
            st, nm = tree.query(a, e)
            t_st = time.perf_counter() - t0
            rows.append({
                "end_packet": int(e), "prefix_norm_top": float(np.max(np.abs(pref[a][N]))),
                "window_norm_top": float(np.max(np.abs(direct[N]))),
                "rel_err_prefix_inverse": T.rel_err_levels(pinv, direct),
                "rel_err_segment_tree": T.rel_err_levels(st.S, direct),
                "rel_err_two_stack": T.rel_err_levels(tsw_at[int(e)], direct),
                "t_prefix_inverse_us": t_pinv * 1e6, "t_segment_tree_us": t_st * 1e6, "tree_merges": nm,
            })
        res["sliding"][N] = {
            "window_packets": W, "rows": rows,
            "two_stack_total_secs_all_slides": t_tsw, "two_stack_merges_total": tsw.merges,
            "two_stack_merges_per_slide": tsw.merges / J,
            "max_rel_err_two_stack_top_level": max(r["rel_err_two_stack"][-1] for r in rows),
            "max_rel_err_prefix_inverse_top_level": max(r["rel_err_prefix_inverse"][-1] for r in rows),
            "max_rel_err_segment_tree_top_level": max(r["rel_err_segment_tree"][-1] for r in rows),
            "prefix_store_bytes": 8 * T.sig_size(4, N) * (J + 1),
            "tree_store_bytes": 8 * T.sig_size(4, N) * 2 * tree.n,
        }
        print(f"N={N} pencere: önek-tersi maks göreli hata (üst seviye) "
              f"{res['sliding'][N]['max_rel_err_prefix_inverse_top_level']:.2e}  | segment ağacı "
              f"{res['sliding'][N]['max_rel_err_segment_tree_top_level']:.2e}")
    dump("d2_artimli.json", res)


if __name__ == "__main__":
    main()
