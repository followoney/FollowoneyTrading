// 3 yıllık hızlı veri yükleyici (yalnız mumlar + açık pozisyon). Derinlik ayrı (henüz iniyor olabilir).
// Mumlar: Binance BTCUSDT vadeli 1m (resmî arşiv, replay/akis_indir.mjs). Bozuk/yarım satırlar atlanır.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
export const AKIS = join(KOK, 'data', 'history', 'akis');

function satirlar(dir, cb) {
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const l of readFileSync(join(dir, f), 'utf8').split('\n')) { if (!l) continue; try { cb(JSON.parse(l)); } catch { /* yarım satır */ } }
  }
}

/** { t0, N, o,h,l,c,q,tb (Float64Array, dakika), oi (5 dk değer, t+5 dk'da bilinir; ileri doldurulur) } */
export function veri3({ bas = 0, son = Infinity, dir = AKIS } = {}) {
  // sütun dizileri (satır başına nesne tutmaz → 3 yıl 1m veride bellek ~10 kat az)
  const kt = [], ko = [], kh = [], kl = [], kc = [], kq = [], kb = [];
  satirlar(join(dir, 'klines'), (r) => { if (r.t >= bas && r.t < son) { kt.push(r.t); ko.push(r.o); kh.push(r.h); kl.push(r.l); kc.push(r.c); kq.push(r.q); kb.push(r.tb); } });
  let t0 = Infinity, tS = -Infinity; for (const t of kt) { if (t < t0) t0 = t; if (t > tS) tS = t; }
  const N = Math.round((tS - t0) / 60) + 1;
  const A = (v = NaN) => new Float64Array(N).fill(v);
  const D = { t0, N, o: A(), h: A(), l: A(), c: A(), q: A(0), tb: A(0), oi: A(), ls: A() };
  for (let j = 0; j < kt.length; j++) { const i = Math.round((kt[j] - t0) / 60); if (i < 0 || i >= N) continue; D.o[i] = ko[j]; D.h[i] = kh[j]; D.l[i] = kl[j]; D.c[i] = kc[j]; D.q[i] = kq[j]; D.tb[i] = kb[j]; }
  for (let i = 1; i < N; i++) if (!(D.c[i] > 0)) { D.o[i] = D.h[i] = D.l[i] = D.c[i] = D.c[i - 1]; }
  const oi = [];
  satirlar(join(dir, 'metrik'), (r) => { if (r.t >= bas - 86400 && r.t < son && r.oi > 0) oi.push(r); });
  oi.sort((a, b) => a.t - b.t);
  let j = 0, sonOi = NaN, sonLs = NaN;
  for (let i = 0; i < N; i++) {
    const tk = t0 + i * 60 + 60;
    while (j < oi.length && oi[j].t + 300 <= tk) { sonOi = oi[j].oi; sonLs = oi[j].ls_genel; j++; }
    D.oi[i] = sonOi; D.ls[i] = sonLs;
  }
  return D;
}

/** dk dakikalık mumlar (UTC hizalı): {t,o,h,l,c,q,delta,oi} */
export function mumlar(D, dk) {
  const out = [], s0 = (D.t0 % (dk * 60)) ? (dk * 60 - (D.t0 % (dk * 60))) / 60 : 0;
  for (let s = s0; s + dk <= D.N; s += dk) {
    let h = -Infinity, l = Infinity, q = 0, tb = 0;
    for (let i = s; i < s + dk; i++) { if (D.h[i] > h) h = D.h[i]; if (D.l[i] < l) l = D.l[i]; q += D.q[i]; tb += D.tb[i]; }
    const e = s + dk - 1;
    out.push({ t: D.t0 + s * 60, o: D.o[s], h, l, c: D.c[e], q, delta: 2 * tb - q, oi: D.oi[e], ls: D.ls[e] });
  }
  return out;
}

export function istat(tr) {
  const n = tr.length;
  if (!n) return { n: 0, ort: NaN, t: NaN, isabet: NaN, kf: null, maksDD: 0, top: 0 };
  const R = tr.map((x) => x.R), top = R.reduce((s, x) => s + x, 0), o = top / n;
  const sd = Math.sqrt(R.reduce((s, x) => s + (x - o) ** 2, 0) / Math.max(1, n - 1));
  const kaz = R.filter((x) => x > 0).reduce((s, x) => s + x, 0), kay = -R.filter((x) => x <= 0).reduce((s, x) => s + x, 0);
  let eq = 0, tepe = 0, dd = 0; for (const r of R) { eq += r; tepe = Math.max(tepe, eq); dd = Math.max(dd, tepe - eq); }
  return { n, ort: o, top, t: sd > 0 ? o / (sd / Math.sqrt(n)) : NaN, isabet: R.filter((x) => x > 0).length / n, kf: kay > 0 ? kaz / kay : null, maksDD: dd };
}
