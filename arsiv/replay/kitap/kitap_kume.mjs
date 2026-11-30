const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export const kume = (R) => { const mm = m(R.map((r) => r.R)), g = new Map(); R.forEach((r) => { const k = Math.floor(r.t / 604800); g.set(k, (g.get(k) || 0) + r.R - mm); }); return mm / (Math.sqrt([...g.values()].reduce((a, v) => a + v * v, 0)) / R.length); };
