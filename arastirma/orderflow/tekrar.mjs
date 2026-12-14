// Birleşik defter kaydını yeniden oynatır: her borsanın defteri ve emir olayları (ekleme/iptal/dolum/hayalet/yenilenme)
// kayıttaki sırayla yeniden kurulur. Saat yerine HACİM saati: birleşik işlem hacmi her ADIM_BTC arttığında bir satır üretilir.
// Satır = o aralıktaki emir akışı özellikleri + o anki birleşik orta fiyat. Gelecek hedefler sonradan hacim ufkunda eklenir.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import zlib from 'node:zlib';
import { Kitap, Ayirici } from '../../aggr/defter/kitap.mjs';
import { BORSALAR } from '../../aggr/defter/borsalar.mjs';

export const OZELLIKLER = [
  'akis',          // işaretli işlem hacmi / toplam (aralık)
  'balina',        // ≥ 100 bin $ işlemlerin işaretli hacmi (BTC, ölçekli)
  'tasfiye',       // işaretli tasfiye hacmi (BTC, ölçekli)
  'ofi_0_2',       // çok kademeli emir akışı dengesizliği (Cont 2014; Xu 2018): 0–2 bp
  'ofi_2_10',      // 2–10 bp
  'ofi_10_50',     // 10–50 bp
  'iptal_yakin',   // (satış iptali − alış iptali)/toplam, 0–10 bp
  'hayalet',       // (alış hayaleti − satış hayaleti)/toplam
  'yenile',        // (alış yenilenmesi − satış yenilenmesi)/toplam (gizli likidite)
  'derinlik_0_5',  // (alış − satış)/(alış + satış), 0–5 bp birleşik derinlik
  'derinlik_5_25',
  'i0',            // en yakın kutudaki dengesizlik (mikrofiyatın girdisi, Stoikov 2018)
  'momentum',      // son 20 BTC'lik orta fiyat değişimi (bp)
  'oynaklik'       // son 20 satırın |Δorta| ortalaması (bp)
];

export async function tekrarOynat(yol, o = {}) {
  const ADIM = o.adim || 2, BUDA_BP = 150, cfg = Object.fromEntries(BORSALAR.map((b) => [b.id, b]));
  const V = {}; // borsa durumu
  const borsa = (id) => V[id] || (V[id] = { mid: NaN, midT: -1e15, kitap: new Kitap(cfg[id] ? cfg[id].kap || Infinity : Infinity), ay: new Ayirici({ yenileme: cfg[id] && cfg[id].mod === 'artimli' }), t: 0, taze: (cfg[id] && cfg[id].mod === 'rest') ? 9000 : (cfg[id] && cfg[id].tazeMs) || 5000 });
  const satirlar = [], olaylar = [];
  let birik = yeniBirikim(), hacim = 0, sonrakiEsik = ADIM, sonT = 0, satir = 0, okunan = 0;
  const gecmisOrta = []; // [V, mid]
  function yeniBirikim() { return { al: 0, sat: 0, bal: 0, tas: 0, ofi: [0, 0, 0], ipB: 0, ipA: 0, hyB: 0, hyA: 0, ynB: 0, ynA: 0 }; }
  // HIZLI: yalnız artımlı (≤100 ms) akışlı borsalar; yavaş REST/anlık borsalar medyanı geciktirebilir (yapaylık sınaması)
  const HIZLI = new Set(BORSALAR.filter((b) => b.mod === 'artimli').map((b) => b.id));
  function birlesikOrta(t, kume) {
    const m = [];
    for (const id in V) { if (kume && !kume.has(id)) continue; const B = V[id], e = B.kitap.enIyi(); if (B.kitap.ok && t - B.t <= B.taze && e.mid > 0 && !e.capraz) m.push(e.mid); }
    if (!m.length) return NaN; m.sort((a, b) => a - b); const k = m.length >> 1; const med = m.length % 2 ? m[k] : (m[k - 1] + m[k]) / 2;
    const iyi = m.filter((x) => Math.abs(Math.log(x / med)) * 1e4 < 50); iyi.sort((a, b) => a - b); const j = iyi.length >> 1;
    return iyi.length % 2 ? iyi[j] : (iyi[j - 1] + iyi[j]) / 2;
  }
  function derinlik(t) {
    const b = [0, 0, 0], a = [0, 0, 0];
    for (const id in V) {
      const B = V[id], e = B.kitap.enIyi(); if (!B.kitap.ok || t - B.t > B.taze || !(e.mid > 0) || e.capraz) continue;
      const u = Math.min(25, B.kitap.ufukBp()), m = e.mid;
      for (const [p, q] of B.kitap.b) { const d = (m - p) / m * 1e4; if (d < 1 && d < u) b[0] += q; if (d < 5 && d < u) b[1] += q; else if (d < 25 && d < u) b[2] += q; }
      for (const [p, q] of B.kitap.a) { const d = (p - m) / m * 1e4; if (d < 1 && d < u) a[0] += q; if (d < 5 && d < u) a[1] += q; else if (d < 25 && d < u) a[2] += q; }
    }
    const r = (x, y) => x + y > 0 ? (x - y) / (x + y) : 0;
    return { i0: r(b[0], a[0]), d05: r(b[1], a[1]), d525: r(b[2], a[2]) };
  }
  /** borsa orta fiyatı en çok 200 ms'de bir yeniden hesaplanır (büyük defterlerde her seviye değişiminde hesaplamak çok pahalı) */
  function vOrta(B, t) { if (t - B.midT > 200 || !(B.mid > 0)) { B.mid = B.kitap.enIyi().mid; B.midT = t; } return B.mid; }
  function olayIsle(id, evs, t) {
    const B = V[id], m = vOrta(B, t); if (!(m > 0)) return;
    for (const x of evs) {
      const d = (x.yan === 'b' ? m - x.p : x.p - m) / m * 1e4; if (d < 0 || d >= 50) continue;
      const k = d < 2 ? 0 : d < 10 ? 1 : 2, s = x.yan === 'b' ? 1 : -1;
      if (x.tip === 'ekle') birik.ofi[k] += s * x.q;
      else if (x.tip === 'iptal' || x.tip === 'dolum') birik.ofi[k] -= s * x.q;
      if (d < 10) {
        if (x.tip === 'iptal') { if (s > 0) birik.ipB += x.q; else birik.ipA += x.q; }
        else if (x.tip === 'hayalet') { if (s > 0) birik.hyB += x.q; else birik.hyA += x.q; }
        else if (x.tip === 'yenile') { if (s > 0) birik.ynB += x.q; else birik.ynA += x.q; }
      }
      if (o.olaySay) olaylar.push(x.tip);
    }
  }
  function satirUret(t) {
    const mid = birlesikOrta(t); if (!(mid > 0)) { birik = yeniBirikim(); return; }
    const dn = derinlik(t), r = (x, y) => x + y > 1e-12 ? (x - y) / (x + y) : 0, top = birik.al + birik.sat;
    gecmisOrta.push([hacim, Math.log(mid) * 1e4]);
    let mom = 0; for (let i = gecmisOrta.length - 1; i >= 0; i--) if (hacim - gecmisOrta[i][0] >= 20) { mom = gecmisOrta[gecmisOrta.length - 1][1] - gecmisOrta[i][1]; break; }
    let oyn = 0, k = 0; for (let i = Math.max(1, gecmisOrta.length - 20); i < gecmisOrta.length; i++) { oyn += Math.abs(gecmisOrta[i][1] - gecmisOrta[i - 1][1]); k++; }
    const midH = birlesikOrta(t, HIZLI), bn = V.binance_f && V.binance_f.kitap.ok ? V.binance_f.kitap.enIyi().mid : NaN;
    satirlar.push({ t, V: hacim, lm: Math.log(mid) * 1e4, lmH: midH > 0 ? Math.log(midH) * 1e4 : NaN, lmB: bn > 0 ? Math.log(bn) * 1e4 : NaN, x: [
      top > 0 ? (birik.al - birik.sat) / top : 0, birik.bal, birik.tas, birik.ofi[0], birik.ofi[1], birik.ofi[2],
      r(birik.ipA, birik.ipB), r(birik.hyB, birik.hyA), r(birik.ynB, birik.ynA), dn.d05, dn.d525, dn.i0, mom, k ? oyn / k : 0] });
    if (gecmisOrta.length > 400) gecmisOrta.splice(0, 200);
    birik = yeniBirikim(); satir++;
  }
  const gz = zlib.createGunzip({ finishFlush: zlib.constants.Z_SYNC_FLUSH });
  gz.on('error', () => { /* yarım kalan kayıt: okunabildiği kadar */ });
  const rl = createInterface({ input: createReadStream(yol).pipe(gz), crlfDelay: Infinity });
  for await (const line of rl) {
    let L; try { L = JSON.parse(line); } catch { continue; }
    okunan++;
    const tip = L[0], t = L[1];
    if (tip === 's') {
      const B = borsa(L[2]); B.kitap.temizle();
      const ham = [...L[3], ...L[4]]; let m0 = NaN;
      const bb = Math.max(...L[3].map((x) => x[0])), ba = Math.min(...L[4].map((x) => x[0])); if (isFinite(bb) && isFinite(ba)) m0 = (bb + ba) / 2;
      for (const [p, q] of L[3]) if (!(m0 > 0) || (m0 - p) / m0 * 1e4 < BUDA_BP) B.kitap.b.set(p, q);
      for (const [p, q] of L[4]) if (!(m0 > 0) || (p - m0) / m0 * 1e4 < BUDA_BP) B.kitap.a.set(p, q);
      B.kitap._en = null; B.kitap.ok = true; B.t = t; B.midT = -1e15; void ham;
    } else if (tip === 'd') {
      const B = borsa(L[2]); if (!B.kitap.ok) continue;
      const m = vOrta(B, t), p = L[4]; if (m > 0 && Math.abs(p - m) / m * 1e4 > BUDA_BP) continue;
      const eski = B.kitap.ayarla(L[3], p, L[5]), evs = B.ay.degisim(L[3], p, eski, L[5], t, []);
      B.t = t; olayIsle(L[2], evs, t);
    } else if (tip === 'T') {
      const B = borsa(L[2]), p = L[3], q = L[4], liq = L[5];
      if (liq) { birik.tas += q; continue; }
      B.ay.islem(q > 0 ? 1 : -1, p, Math.abs(q), t);
      if (q > 0) birik.al += q; else birik.sat -= q;
      if (Math.abs(q) * p >= 100000) birik.bal += q;
      hacim += Math.abs(q);
      if (hacim >= sonrakiEsik) { satirUret(t); sonrakiEsik = (Math.floor(hacim / ADIM) + 1) * ADIM; }
    }
    if (t - sonT > 500) { sonT = t; for (const id in V) { const evs = V[id].ay.tik(t, []); if (evs.length) olayIsle(id, evs, t); } }
    if (o.sinir && okunan >= o.sinir) break;
  }
  return { satirlar, okunan, hacim, olaylar };
}

/** hedefler: her satır için hacim ufku H BTC sonra birleşik orta fiyat değişimi (bp); ufuk dolmamışsa NaN */
export function hedefEkle(satirlar, ufuklar, alan = 'lm', onek = 'y') {
  for (const H of ufuklar) {
    let j = 0;
    for (let i = 0; i < satirlar.length; i++) {
      while (j < satirlar.length && satirlar[j].V < satirlar[i].V + H) j++;
      satirlar[i][onek + H] = j < satirlar.length ? satirlar[j][alan] - satirlar[i][alan] : NaN;
    }
  }
  return satirlar;
}
