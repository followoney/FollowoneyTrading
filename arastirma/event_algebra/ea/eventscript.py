"""EVENT SCRIPT — asgari çalışan yorumlayıcı (dil tasarımı: EVENT_SCRIPT.md).

Katmanlar:
  1. Sözcükleyici + bölüm ayrıştırıcı  (ENGINE/SOURCE tek satır; EVENTS/PATH/SIGNATURE/UPDATE/
     ACCUMULATOR/STATE/QUERY/RENDER/VERIFY girintili bölümler)
  2. İfade ayrıştırıcı (özyinelemeli iniş) → AST
  3. Denetleyici: her STATE bir MONOİD tipi olmalı (birim + birleşmeli birleştirme) → artımlılık,
     parçalara bölme ve O(log n) aralık sorgusu derleme zamanında garanti edilir.
  4. Yürütme motoru: olay akışını paketler halinde işler; pencere durumları + Chen/monoid birleştirme
  5. Sorgu değerlendirici, doğrulayıcı (MMR), görselleştirici (olay grafiği)
"""
from __future__ import annotations

import re
import time
from dataclasses import dataclass, field

import numpy as np

from . import accumulator as AC
from . import embed as EM
from . import signature as SG
from . import tensor as T
from .monoid import OHLCV, SegmentTree

CHANNEL_ALIASES = {"time": "t", "t": "t", "price": "p", "p": "p", "volume": "V", "V": "V",
                   "signed_volume": "F", "flow": "F", "cvd": "F", "F": "F"}


class ESyntaxError(Exception):
    pass


# =============================================================== 1) bölüm ayrıştırıcı
@dataclass
class Program:
    engine: str = ""
    source: dict = field(default_factory=dict)
    events: list = field(default_factory=list)
    path: list = field(default_factory=list)
    signature: dict = field(default_factory=dict)
    update: dict = field(default_factory=dict)
    accumulator: dict = field(default_factory=dict)
    states: list = field(default_factory=list)      # (ad, çağrı-AST, pencere)
    queries: list = field(default_factory=list)     # (ad, AST)
    render: dict = field(default_factory=dict)
    verify: list = field(default_factory=list)


SECTIONS = {"EVENTS", "PATH", "SIGNATURE", "UPDATE", "ACCUMULATOR", "STATE", "QUERY", "RENDER", "VERIFY"}


def parse_program(src: str) -> Program:
    prog = Program()
    cur = None
    for lineno, raw in enumerate(src.splitlines(), 1):
        line = raw.split("#", 1)[0].rstrip()
        if not line.strip():
            continue
        indented = line[0] in " \t"
        s = line.strip()
        if not indented:
            m = re.fullmatch(r"ENGINE\s+\"([^\"]*)\"", s)
            if m:
                prog.engine, cur = m.group(1), None
                continue
            m = re.fullmatch(r"SOURCE\s+(\w+)((?:\s+\w+\s+[\w\-.]+)*)", s)
            if m:
                prog.source = {"symbol": m.group(1)}
                toks = m.group(2).split()
                for k, v in zip(toks[0::2], toks[1::2]):
                    prog.source[k.lower()] = v
                cur = None
                continue
            m = re.fullmatch(r"(\w+):", s)
            if m and m.group(1) in SECTIONS:
                cur = m.group(1)
                continue
            raise ESyntaxError(f"{lineno}. satır: beklenmeyen '{s}'")
        if cur is None:
            raise ESyntaxError(f"{lineno}. satır: bölüm dışında girintili satır")
        if cur == "EVENTS":
            prog.events.append(s)
        elif cur == "PATH":
            for c in s.split(","):
                c = c.strip()
                if c not in CHANNEL_ALIASES:
                    raise ESyntaxError(f"{lineno}. satır: bilinmeyen kanal '{c}' (izinli: {sorted(CHANNEL_ALIASES)})")
                prog.path.append(CHANNEL_ALIASES[c])
        elif cur in ("SIGNATURE", "UPDATE", "ACCUMULATOR", "RENDER"):
            k, v = _kv(s, lineno)
            getattr(prog, cur.lower())[k] = v
        elif cur == "STATE":
            m = re.fullmatch(r"(\w+)\s*=\s*(.+?)(?:\s+per\s+(\w+)\(([^)]*)\))?", s)
            if not m:
                raise ESyntaxError(f"{lineno}. satır: STATE sözdizimi: ad = tip(arg) [per events(n)|per time(60s)]")
            win = (m.group(3), m.group(4)) if m.group(3) else None
            prog.states.append((m.group(1), parse_expr(m.group(2)), win))
        elif cur == "QUERY":
            k, v = s.split("=", 1)
            prog.queries.append((k.strip(), parse_expr(v.strip())))
        elif cur == "VERIFY":
            prog.verify.append(parse_expr(s))
    return prog


def _kv(s, lineno):
    if "=" not in s:
        raise ESyntaxError(f"{lineno}. satır: 'anahtar = değer' bekleniyordu")
    k, v = (x.strip() for x in s.split("=", 1))
    if v.lower() in ("true", "false"):
        return k, v.lower() == "true"
    try:
        return k, int(v)
    except ValueError:
        pass
    try:
        return k, float(v)
    except ValueError:
        return k, v.strip('"')


# =============================================================== 2) ifade ayrıştırıcı
TOK = re.compile(r"\s*(?:(\d+\.\d*|\d*\.\d+|\d+)(%|s|m|h)?|(\"[^\"]*\")|([A-Za-z_]\w*)|(.))")


def tokenize(s):
    out = []
    for m in TOK.finditer(s):
        num, unit, string, ident, op = m.groups()
        if num is not None:
            out.append(("num", float(num) * {None: 1, "%": 0.01, "s": 1, "m": 60, "h": 3600}[unit]))
        elif string is not None:
            out.append(("str", string[1:-1]))
        elif ident is not None:
            out.append(("id", ident))
        elif op is not None and op.strip():
            out.append(("op", op))
    out.append(("end", None))
    return out


class _P:
    def __init__(self, toks):
        self.t, self.i = toks, 0

    def peek(self):
        return self.t[self.i]

    def eat(self, kind=None, val=None):
        k, v = self.t[self.i]
        if (kind and k != kind) or (val is not None and v != val):
            raise ESyntaxError(f"beklenen {val or kind}, bulunan {v!r}")
        self.i += 1
        return v

    def expr(self):
        node = self.term()
        while self.peek() in (("op", "+"), ("op", "-")):
            op = self.eat()
            node = ("bin", op, node, self.term())
        return node

    def term(self):
        node = self.unary()
        while self.peek() in (("op", "*"), ("op", "/")):
            op = self.eat()
            node = ("bin", op, node, self.unary())
        return node

    def unary(self):
        if self.peek() == ("op", "-"):
            self.eat()
            return ("neg", self.unary())
        return self.postfix()

    def postfix(self):
        node = self.primary()
        while True:
            k, v = self.peek()
            if (k, v) == ("op", "."):
                self.eat()
                node = ("attr", node, self.eat("id"))
            elif (k, v) == ("op", "["):
                self.eat()
                idx = self.expr()
                self.eat("op", "]")
                node = ("index", node, idx)
            elif (k, v) == ("op", "("):
                self.eat()
                args, kwargs = [], {}
                while self.peek() != ("op", ")"):
                    if self.peek()[0] == "id" and self.t[self.i + 1] == ("op", "="):
                        key = self.eat("id")
                        self.eat("op", "=")
                        kwargs[key] = self.expr()
                    else:
                        args.append(self.expr())
                    if self.peek() == ("op", ","):
                        self.eat()
                self.eat("op", ")")
                node = ("call", node, args, kwargs)
            else:
                return node

    def primary(self):
        k, v = self.peek()
        if k == "num":
            self.eat()
            return ("num", v)
        if k == "str":
            self.eat()
            return ("str", v)
        if k == "id":
            self.eat()
            return ("name", v)
        if (k, v) == ("op", "("):
            self.eat()
            e = self.expr()
            self.eat("op", ")")
            return e
        raise ESyntaxError(f"beklenmeyen {v!r}")


def parse_expr(s):
    p = _P(tokenize(s))
    e = p.expr()
    if p.peek()[0] != "end":
        raise ESyntaxError(f"ifade sonunda fazlalık: {p.peek()[1]!r}")
    return e


# =============================================================== 3) monoid tipleri
class SigState:
    monoid = True

    def __init__(self, channels, N, S=None, p0=None):
        self.channels, self.N = channels, N
        self.d = len(channels)
        self.S = S if S is not None else T.one(self.d, N)
        self.p0 = p0          # pencere başlangıcındaki fiyat (yol orijini); birim eleman için None

    def identity(self):
        return SigState(self.channels, self.N)

    def of(self, ctx, a, b):
        D = ctx.increments(a, b, self.channels)
        p0 = float(ctx.tr["price_c"][a - 1 if a > 0 else 0] / 100)
        return SigState(self.channels, self.N, SG.sig_block(D, self.N), p0)

    def merge(self, o):
        return SigState(self.channels, self.N, T.mul(self.S, o.S), self.p0 if self.p0 is not None else o.p0)

    @property
    def vwap(self):
        return self.p0 + self.coeff("p V") / self.coeff("V")

    @property
    def twap(self):
        return self.p0 + self.coeff("p t") / self.coeff("t")

    def coeff(self, word):
        letters = word.split() if " " in word else list(word)
        w = tuple(self.channels.index(CHANNEL_ALIASES.get(c, c)) for c in letters)
        return float(T.coeff(self.S, w, self.d))

    def __getitem__(self, word):
        return self.coeff(word)


class OHLCState:
    monoid = True

    def __init__(self, o=None):
        self.o = o or OHLCV()

    def identity(self):
        return OHLCState()

    def of(self, ctx, a, b):
        tr = ctx.tr
        return OHLCState(OHLCV.of_trades(tr["price_c"][a:b] / 100, tr["qty_s"][a:b] / 1e8, tr["side"][a:b], tr["time_us"][a:b]))

    def merge(self, other):
        return OHLCState(self.o.merge(other.o))

    def __getattr__(self, k):
        m = {"open": "o", "high": "h", "low": "l", "close": "c", "volume": "v", "buy_volume": "bv", "count": "n"}
        if k in m:
            return getattr(self.o, m[k])
        raise AttributeError(k)


class LastK:
    """Son k olay: merge(A,B) = son_k(A ++ B) — birleşmeli."""
    monoid = True

    def __init__(self, k, rows=None):
        self.k = k
        self.rows = rows if rows is not None else np.zeros((0, 4))

    def identity(self):
        return LastK(self.k)

    def of(self, ctx, a, b):
        tr = ctx.tr
        a2 = max(a, b - self.k)
        rows = np.stack([tr["time_us"][a2:b], tr["price_c"][a2:b], tr["qty_s"][a2:b], tr["side"][a2:b]], 1)
        return LastK(self.k, rows)

    def merge(self, o):
        return LastK(self.k, np.vstack([self.rows, o.rows])[-self.k:])

    @property
    def volume(self):
        return float(self.rows[:, 2].sum() / 1e8)


STATE_TYPES = {"signature": "SigState", "ohlc": "OHLCState", "last": "LastK"}


# =============================================================== 4) yürütme
class Context:
    def __init__(self, tr):
        self.tr = tr
        self._inc = {}

    def increments(self, a, b, channels):
        D, _ = EM.event_increments(self.tr, a, b)
        cols = [EM.CHANNELS.index(c) for c in channels]
        D = D[:, cols]
        return D[np.any(D != 0, axis=1)]


class Engine:
    def __init__(self, prog: Program, tr, log=print):
        self.prog, self.tr, self.log = prog, tr, log
        self.ctx = Context(tr)
        self.states, self.windows, self.trees = {}, {}, {}
        self.report = {"engine": prog.engine, "checks": [], "queries": {}, "verify": {}, "timing": {}}

    # ---- denetleyici
    def check(self):
        p = self.prog
        if not p.path:
            raise ESyntaxError("PATH boş")
        if p.update.get("incremental", True):
            for name, call, _ in p.states:
                tname = call[1][1] if call[0] == "call" else None
                if tname not in STATE_TYPES:
                    raise ESyntaxError(f"STATE {name}: '{tname}' kayıtlı bir monoid tipi değil; incremental=true "
                                       f"yalnız monoid durumlara izin verir ({sorted(STATE_TYPES)})")
            self.report["checks"].append("tüm STATE'ler monoid → artımlı/parçalı/aralık-sorgulu yürütme güvenli")

    def _make(self, call):
        tname = call[1][1]
        kw = {k: _const(v) for k, v in call[3].items()}
        if tname == "signature":
            chans = [CHANNEL_ALIASES[c] for c in kw.get("path", ",".join(self.prog.path)).split(",")] \
                if "path" in kw else self.prog.path
            return SigState(chans, int(kw.get("degree", self.prog.signature.get("degree", 2))))
        if tname == "ohlc":
            return OHLCState()
        if tname == "last":
            return LastK(int(kw.get("k", _const(call[2][0]) if call[2] else 1000)))
        raise ESyntaxError(tname)

    def run(self):
        self.check()
        tr = self.tr
        n = len(tr["id"]) if "limit" not in self.prog.source else min(len(tr["id"]), int(self.prog.source["limit"]))
        self.n = n
        t0 = time.perf_counter()
        for name, call, win in self.prog.states:
            proto = self._make(call)
            if win is None:
                win = ("events", "1000")
            kind, arg = win
            if kind == "events":
                size = int(float(arg))
                bounds = np.arange(0, n + size, size, dtype=np.int64).clip(max=n)
                bounds = np.unique(bounds)
            elif kind == "time":
                sec = _const(parse_expr(arg))
                t = tr["time_us"][:n]
                edges = np.arange(t[0] - t[0] % int(sec * 1e6), t[-1] + int(sec * 1e6), int(sec * 1e6))
                bounds = np.unique(np.concatenate([np.searchsorted(t, edges), [n]]))
            else:
                raise ESyntaxError(f"bilinmeyen pencere {kind}")
            wins = [proto.of(self.ctx, int(bounds[i]), int(bounds[i + 1])) for i in range(len(bounds) - 1)]
            acc = proto.identity()
            for w in wins:                   # artımlı güncelleme (Chen / monoid birleştirme)
                acc = acc.merge(w)
            self.states[name] = acc
            self.windows[name] = (bounds, wins)
            self.trees[name] = SegmentTree(wins, proto.identity())
        self.report["timing"]["states_secs"] = time.perf_counter() - t0
        if self.prog.accumulator:
            self._accumulate(n)
        env = self._env()
        for name, ast in self.prog.queries:
            v = _eval(ast, env)
            env[name] = v
            self.report["queries"][name] = v if isinstance(v, (int, float, str, bool)) else repr(v)
            self.log(f"  QUERY {name} = {v}")
        for ast in self.prog.verify:
            v = _eval(ast, env)
            self.report["verify"][_show(ast)] = v
            self.log(f"  VERIFY {_show(ast)} → {v}")
        if self.prog.render:
            self._render()
        return self.report

    def _accumulate(self, n):
        kind = self.prog.accumulator.get("type", "hash_chain")
        t0 = time.perf_counter()
        buf = AC.encode_events(self.tr, 0, n)
        if kind in ("hash_chain", "both"):
            head, _ = AC.hash_chain(buf)
            self.report["chain_head"] = head.hex()
        if kind in ("mmr", "both", "hash_chain"):
            size = int(self.prog.accumulator.get("leaf_events", 1000))
            self.mmr = AC.MMR()
            self.mmr_bounds = np.unique(np.arange(0, n + size, size, dtype=np.int64).clip(max=n))
            for i in range(len(self.mmr_bounds) - 1):
                self.mmr.append_leaf(AC.MMR.leaf_hash(buf[self.mmr_bounds[i] * 33:self.mmr_bounds[i + 1] * 33]))
            self.report["mmr_root"] = self.mmr.root().hex()
        self.report["timing"]["accumulator_secs"] = time.perf_counter() - t0

    def _env(self):
        tr = self.tr
        eng = self
        env = dict(self.states)
        env["price0"] = float(tr["price_c"][0] / 100)
        env["n_events"] = self.n

        def last(state_name_or_obj, k):
            name = state_name_or_obj if isinstance(state_name_or_obj, str) else next(
                kk for kk, vv in eng.states.items() if vv is state_name_or_obj)
            bounds, wins = eng.windows[name]
            k = int(k)
            return eng.trees[name].query(len(wins) - k, len(wins))[0]

        def levy(state, a, b):
            return 0.5 * (state.coeff(f"{a} {b}") - state.coeff(f"{b} {a}"))

        def packet(i):
            i = int(i)
            data = AC.encode_events(tr, int(eng.mmr_bounds[i]), int(eng.mmr_bounds[i + 1]))
            return AC.MMR.verify(AC.MMR.leaf_hash(data), eng.mmr.prove(i), eng.mmr.root())

        env.update(last=last, levy=levy, packet=packet, abs=abs, max=max, min=min)
        return env

    def _render(self):
        r = self.prog.render
        if r.get("type") != "event_graph":
            return
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        from matplotlib.collections import LineCollection
        from matplotlib.colors import LinearSegmentedColormap
        from . import reconstruct as RC
        thr = float(_const(parse_expr(str(r.get("threshold", "0.1%")))))
        tr = self.tr
        n = min(self.n, int(r.get("last_events", self.n)))
        a = self.n - n
        p = tr["price_c"][a:self.n] / 100
        t = (tr["time_us"][a:self.n] - tr["time_us"][a]) / 3.6e9
        _, piv = RC.zigzag_reversals(p, thr * p[0])
        cmap = LinearSegmentedColormap.from_list("f", ["#e34948", "#c9c8c3", "#2a78d6"])
        segs, cols, lws = [], [], []
        for i in range(len(piv) - 1):
            x, y = piv[i], piv[i + 1]
            q = tr["qty_s"][a + x:a + y + 1] / 1e8
            f = (tr["side"][a + x:a + y + 1] * q).sum()
            imb = f / q.sum()
            segs.append([(t[x], p[x]), (t[y], p[y])])
            cols.append(cmap((np.clip(imb, -.6, .6) + .6) / 1.2))
            lws.append(0.8 + 4 * np.sqrt(q.sum()))
        lws = np.array(lws)
        lws = 0.8 + 4 * (lws - lws.min()) / max(lws.max() - lws.min(), 1e-9)
        fig, ax = plt.subplots(figsize=(11, 4.5), dpi=130, facecolor="#fcfcfb")
        ax.set_facecolor("#fcfcfb")
        ax.plot(t, p, color="#c9c8c3", lw=0.4)
        ax.add_collection(LineCollection(segs, colors=cols, linewidths=lws))
        ax.set_title(f"EVENT SCRIPT RENDER event_graph — {self.prog.engine} ({len(segs)} bacak, θ={thr*100:.2f}%)",
                     loc="left", fontsize=10)
        ax.set_xlabel("saat (penceredeki ilk olaydan)")
        ax.set_ylabel("USD")
        ax.grid(color="#e6e5e1", lw=0.6)
        for s in ("top", "right"):
            ax.spines[s].set_visible(False)
        out = r.get("out", "eventscript_render.png")
        fig.tight_layout()
        fig.savefig(out)
        self.report["render"] = {"out": out, "legs": len(segs)}


def _const(ast):
    if ast[0] in ("num", "str"):
        return ast[1]
    if ast[0] == "name":
        return ast[1]
    if ast[0] == "neg":
        return -_const(ast[1])
    raise ESyntaxError(f"sabit bekleniyordu: {ast}")


def _eval(ast, env):
    k = ast[0]
    if k == "num" or k == "str":
        return ast[1]
    if k == "name":
        if ast[1] not in env:
            raise ESyntaxError(f"tanımsız ad '{ast[1]}'")
        return env[ast[1]]
    if k == "neg":
        return -_eval(ast[1], env)
    if k == "bin":
        a, b = _eval(ast[2], env), _eval(ast[3], env)
        return {"+": a + b, "-": a - b, "*": a * b, "/": a / b if b else float("nan")}[ast[1]]
    if k == "attr":
        return getattr(_eval(ast[1], env), ast[2])
    if k == "index":
        return _eval(ast[1], env)[_eval(ast[2], env)]
    if k == "call":
        f = _eval(ast[1], env)
        return f(*[_eval(a, env) for a in ast[2]], **{kk: _eval(v, env) for kk, v in ast[3].items()})
    raise ESyntaxError(str(ast))


def _show(ast):
    k = ast[0]
    if k in ("num",):
        return f"{ast[1]:g}"
    if k == "str":
        return f'"{ast[1]}"'
    if k == "name":
        return ast[1]
    if k == "call":
        return f"{_show(ast[1])}({', '.join(_show(a) for a in ast[2])})"
    return str(ast)
