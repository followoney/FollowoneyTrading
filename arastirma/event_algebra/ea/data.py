"""Binance spot BTCUSDT işlem (trades) verisi.

Kaynak: https://data.binance.vision/data/spot/daily/trades/BTCUSDT/BTCUSDT-trades-YYYY-MM-DD.zip
Sütunlar (başlıksız CSV): id, price, qty, quoteQty, time(µs), isBuyerMaker, isBestMatch
isBuyerMaker=True  ⇒ alıcı pasif (maker) ⇒ saldırgan taraf SATICI ⇒ side = -1
"""
from __future__ import annotations

import hashlib
import os
import zipfile

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
DATA_DIR = os.path.join(ROOT, "veri", "btc_trades")
DEFAULT_DAY = "2026-11-29"


def zip_path(day=DEFAULT_DAY):
    return os.path.join(DATA_DIR, f"BTCUSDT-trades-{day}.zip")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_trades(day=DEFAULT_DAY, verbose=True):
    """Ham işlemleri tamsayı birimlerde döndürür (dict of numpy arrays). Önbellek: .npz"""
    cache = os.path.join(DATA_DIR, "cache", f"trades-{day}.npz")
    if os.path.exists(cache):
        z = np.load(cache)
        return {k: z[k] for k in z.files}
    import pandas as pd
    zp = zip_path(day)
    with zipfile.ZipFile(zp) as z:
        name = z.namelist()[0]
        with z.open(name) as f:
            df = pd.read_csv(f, header=None,
                             names=["id", "price", "qty", "quote", "time", "buyer_maker", "best"],
                             dtype={"id": np.int64, "price": str, "qty": str, "quote": np.float64,
                                    "time": np.int64, "buyer_maker": str, "best": str})
    # Fiyat/miktar ondalık dizgelerinden kesin tamsayıya (kayan nokta yuvarlaması olmadan)
    def dec_to_int(col, scale_digits):
        s = df[col].str.split(".", expand=True)
        ip = s[0].astype(np.int64)
        fp = s[1].fillna("").str.ljust(8, "0").str[:8].astype(np.int64)
        return ip * 10 ** 8 + fp, scale_digits

    p8, _ = dec_to_int("price", 8)
    q8, _ = dec_to_int("qty", 8)
    assert np.all(p8 % 10 ** 6 == 0), "fiyat 0.01 adımına oturmuyor"
    out = {
        "id": df["id"].to_numpy(np.int64),
        "time_us": df["time"].to_numpy(np.int64),
        "price_c": (p8 // 10 ** 6).to_numpy(np.int64),     # sent (0.01 USD)
        "qty_s": q8.to_numpy(np.int64),                    # satoshi (1e-8 BTC)
        "side": np.where(df["buyer_maker"].str.lower() == "true", -1, 1).astype(np.int8),
        "quote": df["quote"].to_numpy(np.float64),
        "best": (df["best"].str.lower() == "true").to_numpy(np.int8),
    }
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    np.savez(cache, **out)
    return out


def validate(tr):
    n = len(tr["id"])
    did = np.diff(tr["id"])
    dt = np.diff(tr["time_us"])
    price = tr["price_c"] / 100.0
    qty = tr["qty_s"] / 1e8
    quote_err = np.abs(price * qty - tr["quote"])
    return {
        "n_trades": int(n),
        "first_id": int(tr["id"][0]), "last_id": int(tr["id"][-1]),
        "id_gaps": int(np.sum(did != 1)), "id_contiguous": bool(np.all(did == 1)),
        "time_nondecreasing": bool(np.all(dt >= 0)),
        "same_microsecond_pairs": int(np.sum(dt == 0)),
        "first_time_us": int(tr["time_us"][0]), "last_time_us": int(tr["time_us"][-1]),
        "duration_hours": float((tr["time_us"][-1] - tr["time_us"][0]) / 3.6e9),
        "price_min": float(price.min()), "price_max": float(price.max()),
        "price_open": float(price[0]), "price_close": float(price[-1]),
        "volume_btc": float(qty.sum()),
        "buy_aggressor_volume_btc": float(qty[tr["side"] > 0].sum()),
        "sell_aggressor_volume_btc": float(qty[tr["side"] < 0].sum()),
        "notional_usd": float(tr["quote"].sum()),
        "quote_consistency_max_abs_err": float(quote_err.max()),
        "qty_lot_1e-5_all": bool(np.all(tr["qty_s"] % 1000 == 0)),
        "distinct_prices": int(len(np.unique(tr["price_c"]))),
        "price_change_events": int(np.sum(np.diff(tr["price_c"]) != 0)),
        "best_match_all": bool(np.all(tr["best"] == 1)),
    }
