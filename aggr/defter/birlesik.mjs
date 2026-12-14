// Birleşik defter çerçevesi (saf hesap): bütün borsaların L2 defterleri tek merdivende.
// Her borsa kendi orta fiyatına göre bp kutularına yerleşir (baz farkı ve USD/USDT farkı defteri kaydırmaz);
// birleşik orta fiyat = taze ve tutarlı borsaların orta fiyat medyanı. Sapık borsa (medyandan > SAPMA_BP) dışarıda kalır.

export function medyan(a) {
  if (!a.length) return NaN;
  const b = a.slice().sort((x, y) => x - y), m = b.length >> 1;
  return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
}
export const OLAY_TIPLERI = ['ekle', 'iptal', 'dolum', 'hayalet', 'yenile'];

/**
 * @param borsalar [{id, kitap, mod, tazeMs, olaylar: [{tip, yan, p, q}], islemler: [{t, p, q, yon, tasfiye}]}]
 * @param o {D: bp yarı genişlik (50), sapmaBp (50)}
 * @returns çerçeve: {mid, borsa:{id:{mid, bid, ask, taze, sapik, ufuk}}, D, H:{b, a}, olay:{tip:{b,a}}, islem, kapsam}
 */
export function cerceve(borsalar, su, o = {}) {
  const D = o.D || 50, SAPMA = o.sapmaBp || 50, n = D;
  const durum = {}, mids = [];
  for (const B of borsalar) {
    const e = B.kitap.enIyi(), taze = B.kitap.ok && su - B.kitap.t <= (B.tazeMs || 5000) && e.mid > 0 && !e.capraz;
    durum[B.id] = { mid: e.mid, bid: e.bid, ask: e.ask, taze, capraz: e.capraz, ufuk: B.kitap.ufukBp() };
    if (taze) mids.push(e.mid);
  }
  const m0 = medyan(mids);
  const kullan = [];
  for (const B of borsalar) {
    const d = durum[B.id];
    d.sapik = d.taze && Math.abs(Math.log(d.mid / m0)) * 1e4 > SAPMA;
    if (d.taze && !d.sapik) kullan.push(B);
  }
  const mid = medyan(kullan.map((B) => durum[B.id].mid));
  const H = { b: new Float64Array(n), a: new Float64Array(n) }, olay = {};
  for (const t of OLAY_TIPLERI) olay[t] = { b: new Float64Array(n), a: new Float64Array(n) };
  const islem = [];
  let kapsamB = 0, kapsamA = 0;
  for (const B of borsalar) {
    const d = durum[B.id], vm = d.mid, ufuk = Math.min(D, d.ufuk);
    if (kullan.includes(B)) {
      // kutu: alış tarafında k = ⌊(mid − p)/mid·10⁴⌋, satışta k = ⌊(p − mid)/mid·10⁴⌋ (0 = en yakın bp)
      for (const [p, q] of B.kitap.b) { const k = Math.floor((vm - p) / vm * 1e4); if (k >= 0 && k < n && k < ufuk) H.b[k] += q; }
      for (const [p, q] of B.kitap.a) { const k = Math.floor((p - vm) / vm * 1e4); if (k >= 0 && k < n && k < ufuk) H.a[k] += q; }
      for (const x of B.olaylar) {
        const k = Math.floor((x.yan === 'b' ? vm - x.p : x.p - vm) / vm * 1e4);
        if (k >= 0 && k < n && k < ufuk && olay[x.tip]) olay[x.tip][x.yan][k] += x.q;
      }
      kapsamB += 1; kapsamA += 1;
    }
    const olcek = vm > 0 && mid > 0 ? mid / vm : 1;
    for (const x of B.islemler) islem.push([x.t, B.id, x.p * olcek, x.yon * x.q, x.tasfiye ? 1 : 0]);
  }
  islem.sort((x, y) => x[0] - y[0]);
  return { t: su, mid, D, borsa: durum, kullanilan: kullan.map((B) => B.id), H: { b: Array.from(H.b), a: Array.from(H.a) },
    olay: Object.fromEntries(Object.entries(olay).map(([k, v]) => [k, { b: Array.from(v.b), a: Array.from(v.a) }])), islem };
}
