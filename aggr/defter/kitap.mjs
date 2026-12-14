// Tek borsanın L2 emir defteri + emir olayı ayırıcı (saf hesap; ağ yok).
// Fiyatlar borsanın kendi biriminde (USD / USDT / USDC), miktarlar BTC (kontrat çevirisi bağlantıda yapılır).

/** CRC32 (IEEE): OKX defter sağlama toplamı için */
const CRC_TABLO = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
export function crc32(s) { let c = -1; for (let i = 0; i < s.length; i++) c = CRC_TABLO[(c ^ s.charCodeAt(i)) & 255] ^ (c >>> 8); return (c ^ -1) | 0; }

/** OKX sağlama toplamı: ilk 25 alış ve satış, ham metinleriyle "alışFiyat:alışMiktar:satışFiyat:satışMiktar:…" */
export function okxSaglama(hamB, hamA) {
  const b = [...hamB.values()].sort((x, y) => y[2] - x[2]).slice(0, 25), a = [...hamA.values()].sort((x, y) => x[2] - y[2]).slice(0, 25), p = [];
  for (let i = 0; i < Math.max(b.length, a.length); i++) { if (b[i]) p.push(b[i][0], b[i][1]); if (a[i]) p.push(a[i][0], a[i][1]); }
  return crc32(p.join(':'));
}

export class Kitap {
  constructor(kap = Infinity) { this.b = new Map(); this.a = new Map(); this.kap = kap; this.t = 0; this.ok = false; this._en = null; }
  temizle() { this.b.clear(); this.a.clear(); this.ok = false; this._en = null; }
  /** seviyeyi q'ya ayarla (q ≤ 0 siler); eski miktarı döndürür */
  ayarla(yan, p, q) {
    const m = yan === 'b' ? this.b : this.a, eski = m.get(p) || 0;
    if (q > 0) m.set(p, q); else m.delete(p);
    if (eski !== q) this._en = null;
    return eski;
  }
  enIyi() {
    if (this._en) return this._en;
    let bb = -Infinity, ba = Infinity;
    for (const p of this.b.keys()) if (p > bb) bb = p;
    for (const p of this.a.keys()) if (p < ba) ba = p;
    this._en = { bid: bb, ask: ba, mid: isFinite(bb) && isFinite(ba) ? (bb + ba) / 2 : NaN, capraz: bb >= ba };
    return this._en;
  }
  /** kesik (seviye sınırına ulaşmış) defterde kapsanan en uzak bp; tam defterde Infinity */
  ufukBp() {
    const e = this.enIyi(); if (!(e.mid > 0)) return 0;
    if (this.b.size < this.kap && this.a.size < this.kap) return Infinity;
    let lo = Infinity, hi = -Infinity;
    for (const p of this.b.keys()) if (p < lo) lo = p;
    for (const p of this.a.keys()) if (p > hi) hi = p;
    return Math.min((e.mid - lo) / e.mid, (hi - e.mid) / e.mid) * 1e4;
  }
}

/**
 * Emir olayı ayırıcı (borsa başına). Her seviye değişimi (eski → yeni) işlemlerle eşlenir:
 *   azalma: önce aynı fiyattaki bekleyen işlem kredisiyle karşılanır (DOLUM), kalan İPTAL;
 *           son TAZE ms içinde eklenmiş ve hiç dolmamış miktarın iptali HAYALET (titreyen likidite; manipülasyon kanıtı değil)
 *   artış : EKLEME
 *   işlem oldu ama seviye KREDI_MS içinde azalmadı: YENİLENME (gizli/buzdağı likidite; yalnız artımlı akışta güvenilir)
 * L2 tek tek emirleri göstermez: aynı anda aynı seviyede ekleme+iptal net fark olarak görünür (alt sınır).
 */
export class Ayirici {
  constructor(o = {}) { this.kredi = new Map(); this.taze = new Map(); this.KREDI_MS = o.krediMs || 1500; this.TAZE_MS = o.tazeMs || 2000; this.yenileme = o.yenileme !== false; }
  /** işlem: alıcı saldırgan (yon > 0) satış tarafını tüketir */
  islem(yon, p, q, t) {
    const k = (yon > 0 ? 'a' : 'b') + p, c = this.kredi.get(k);
    if (c) { c.q += q; c.t = t; } else this.kredi.set(k, { q, t, yan: yon > 0 ? 'a' : 'b', p });
  }
  /** seviye değişimi → olay listesi [{tip, yan, p, q}] */
  degisim(yan, p, eski, yeni, t, out = []) {
    const d = yeni - eski; if (!d) return out;
    const k = yan + p;
    if (d > 0) {
      out.push({ tip: 'ekle', yan, p, q: d });
      const z = this.taze.get(k); if (z && t - z.t <= this.TAZE_MS) { z.q += d; z.t = t; } else this.taze.set(k, { q: d, t });
      return out;
    }
    let kalan = -d;
    const c = this.kredi.get(k);
    if (c && c.q > 0) { const e = Math.min(kalan, c.q); c.q -= e; kalan -= e; out.push({ tip: 'dolum', yan, p, q: e }); if (c.q <= 1e-12) this.kredi.delete(k); }
    if (kalan > 1e-12) {
      out.push({ tip: 'iptal', yan, p, q: kalan });
      const z = this.taze.get(k);
      if (z && t - z.t <= this.TAZE_MS && !(c && c.t >= z.t)) { const h = Math.min(kalan, z.q); if (h > 0) { out.push({ tip: 'hayalet', yan, p, q: h }); z.q -= h; } }
    }
    return out;
  }
  /** süresi dolan krediler: yenilenme olayları (seviye hiç azalmadıysa gizli likidite) */
  tik(t, out = []) {
    for (const [k, c] of this.kredi) if (t - c.t > this.KREDI_MS) { if (this.yenileme && c.q > 1e-12) out.push({ tip: 'yenile', yan: c.yan, p: c.p, q: c.q }); this.kredi.delete(k); }
    for (const [k, z] of this.taze) if (t - z.t > this.TAZE_MS) this.taze.delete(k);
    return out;
  }
}

/** anlık görüntü farkı: eski defteri yeni seviyelere getirir, değişen seviyeleri [{yan, p, eski, yeni}] olarak döndürür */
export function goruntuFarki(kitap, bids, asks) {
  const out = [];
  for (const [yan, liste, m] of [['b', bids, kitap.b], ['a', asks, kitap.a]]) {
    const yeni = new Map();
    for (const [p, q] of liste) if (p > 0 && q > 0) yeni.set(p, (yeni.get(p) || 0) + q);
    for (const [p, q] of m) if (!yeni.has(p)) out.push({ yan, p, eski: q, yeni: 0 });
    for (const [p, q] of yeni) { const e = m.get(p) || 0; if (e !== q) out.push({ yan, p, eski: e, yeni: q }); }
    m.clear(); for (const [p, q] of yeni) m.set(p, q);
  }
  kitap._en = null;
  return out;
}
