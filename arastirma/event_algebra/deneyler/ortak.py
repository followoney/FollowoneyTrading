"""Deneyler için ortak yardımcılar (yollar, JSON, Rust çağrısı, ölçüm)."""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
sys.path.insert(0, PKG)

import numpy as np  # noqa: E402

from ea import data as DA  # noqa: E402

OUT = os.path.join(PKG, "sonuclar")
FIG = os.path.join(PKG, "sekiller")
CACHE = os.path.join(DA.DATA_DIR, "cache")
RUST = os.path.join(PKG, "rust", "ea_kernel.exe")
os.makedirs(OUT, exist_ok=True)
os.makedirs(FIG, exist_ok=True)
os.makedirs(CACHE, exist_ok=True)

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass


def dump(name, obj):
    path = os.path.join(OUT, name)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1, default=_jd)
    return path


def load(name):
    with open(os.path.join(OUT, name), encoding="utf-8") as f:
        return json.load(f)


def _jd(o):
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating,)):
        return float(o)
    if isinstance(o, np.ndarray):
        return o.tolist()
    return str(o)


def write_incr(path, D):
    D = np.ascontiguousarray(D)
    with open(path, "wb") as f:
        f.write(np.array([D.shape[0], D.shape[1]], dtype="<u8").tobytes())
        f.write(D.astype("<f8" if D.dtype.kind == "f" else "<i8").tobytes())


def rust(*args):
    r = subprocess.run([RUST, *map(str, args)], capture_output=True, text=True, check=True)
    return json.loads(r.stdout.strip().splitlines()[-1])


def read_f64(path):
    return np.fromfile(path, dtype="<f8")


def read_u64(path):
    return np.fromfile(path, dtype="<u8").astype(np.int64)


class Timer:
    def __enter__(self):
        self.t0 = time.perf_counter()
        return self

    def __exit__(self, *a):
        self.s = time.perf_counter() - self.t0


def trades():
    return DA.load_trades()


def increments(tr, integer=False):
    """Tüm gün için olay yolu artışları (önbellekli)."""
    from ea import embed as EM
    key = "int" if integer else "f64"
    p = os.path.join(CACHE, f"incr_{key}.npz")
    if os.path.exists(p):
        z = np.load(p)
        return z["D"], z["idx"]
    D, idx = EM.event_increments(tr, integer=integer)
    np.savez(p, D=D, idx=idx)
    return D, idx
