"""D7 — EVENT SCRIPT örnek programlarını gerçek veride çalıştır ve sonuçları doğrudan hesapla karşılaştır."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # noqa: E401,E702
from ortak import *  # noqa: F403
from ea import eventscript as ES


def main():
    tr = trades()
    ex = os.path.join(PKG, "ornekler")
    src = open(os.path.join(ex, "btc_event_graph.es"), encoding="utf-8").read()
    prog = ES.parse_program(src)
    prog.render["out"] = os.path.join(FIG, "eventscript_render.png")
    with Timer() as tm:
        rep = ES.Engine(prog, tr).run()
    rep["timing"]["total_secs"] = tm.s
    n = int(prog.source["limit"])
    p = tr["price_c"][:n] / 100
    q = tr["qty_s"][:n] / 1e8
    t = tr["time_us"][:n] / 1e6
    direct = {
        "vwap_all": float(np.sum(p * q) / q.sum()),
        "twap_all": float(np.sum(p[:-1] * np.diff(t)) / (t[-1] - t[0])),
        "high_all": float(p.max()), "low_all": float(p.min()),
        "vol_last1000": float(q[-1000:].sum()),
    }
    a40 = (n // 1000 - 40) * 1000 if n % 1000 == 0 else None
    if a40 is not None:
        direct["vwap_last40"] = float(np.sum(p[a40:] * q[a40:]) / q[a40:].sum())
    rep["direct_check"] = {k: {"script": rep["queries"].get(k), "direct": v,
                               "abs_err": abs(float(rep["queries"].get(k)) - v)} for k, v in direct.items()}
    for k, v in rep["direct_check"].items():
        print(f"  kontrol {k:14s} script={v['script']}  doğrudan={v['direct']}  |fark|={v['abs_err']:.2e}")
    # reddedilmesi gereken program
    bad = open(os.path.join(ex, "hatali_monoid_degil.es"), encoding="utf-8").read()
    try:
        ES.Engine(ES.parse_program(bad), tr).run()
        rep["reject_demo"] = "HATA: reddedilmedi"
    except ES.ESyntaxError as e:
        rep["reject_demo"] = f"reddedildi: {e}"
    print(" ", rep["reject_demo"])
    dump("d7_eventscript.json", rep)


if __name__ == "__main__":
    main()
