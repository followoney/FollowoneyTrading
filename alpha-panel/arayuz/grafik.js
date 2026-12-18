// ALPHA PANELİ · GRAFİK — bağımlılıksız mum grafiği (canvas) ve tablo satırları için kıvılcım çizgisi (SVG).
// Fiyat ve hacim AYRI panellerde, her biri kendi ekseninde çizilir (tek panelde iki ölçek yok). Renkler CSS değişkenlerinden okunur.
import { fiyatYaz, usdYaz, yuzdeYaz, sayiYaz } from './kolonlar.js';

const TR = 'tr-TR';
const B_GUN = new Intl.DateTimeFormat(TR, { day: '2-digit', month: 'short' }), B_SAAT = new Intl.DateTimeFormat(TR, { hour: '2-digit', minute: '2-digit' });
const B_TAM = new Intl.DateTimeFormat(TR, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), B_AY = new Intl.DateTimeFormat(TR, { month: 'short', year: '2-digit' });

/** "güzel" eksen adımı: 1, 2, 2.5, 5 × 10ⁿ */
function adim(aralik, hedef) { const ham = aralik / Math.max(1, hedef), us = 10 ** Math.floor(Math.log10(ham)), k = ham / us; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * us; }

export class MumGrafik {
  /** kap: içine çizilecek öğe (yüksekliği CSS ile verilir). ipucu: fare ile gezinirken dolan öğe. */
  constructor(kap, ipucu) {
    this.kap = kap; this.ipucu = ipucu; this.M = []; this.aralik = 3600; this.cizgiler = []; this.isaretler = []; this.gor = null; this.fare = null; this.sec = -1;
    this.tuval = document.createElement('canvas'); this.tuval.tabIndex = 0; this.tuval.setAttribute('role', 'img'); kap.appendChild(this.tuval);
    this._boyut = new ResizeObserver(() => this.ciz()); this._boyut.observe(kap);
    const t = this.tuval;
    t.addEventListener('pointermove', (e) => { const r = t.getBoundingClientRect(); this.fare = { x: e.clientX - r.left, y: e.clientY - r.top }; if (this._surukle) this._kaydir(e); this.ciz(); });
    t.addEventListener('pointerleave', () => { this.fare = null; this._surukle = null; this.ciz(); });
    t.addEventListener('pointerdown', (e) => { this._surukle = { x: e.clientX, gor: [...this._gorAl()] }; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointerup', (e) => { this._surukle = null; try { t.releasePointerCapture(e.pointerId); } catch (err) { /* yakalanmamış olabilir */ } });
    t.addEventListener('dblclick', () => { this.gor = null; this.ciz(); });
    t.addEventListener('wheel', (e) => { e.preventDefault(); this._yakinlas(e.deltaY > 0 ? 1.18 : 1 / 1.18, this.fare ? this.fare.x : null); }, { passive: false });
    t.addEventListener('keydown', (e) => {
      const [a, b] = this._gorAl(); if (!this.M.length) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const s = this.sec < 0 ? b - 1 : this.sec; this.sec = Math.max(a, Math.min(b - 1, s + (e.key === 'ArrowLeft' ? -1 : 1))); this.fare = null; this.ciz(); }
      else if (e.key === '+' || e.key === '=') this._yakinlas(1 / 1.3, null); else if (e.key === '-') this._yakinlas(1.3, null); else if (e.key === 'Escape') { this.sec = -1; this.ciz(); }
    });
    t.addEventListener('blur', () => { this.sec = -1; this.ciz(); });
  }
  /** mumlar: [[t (sn), o, h, l, c, hacim, işlem], …] eskiden yeniye; son öğe yarım mum olabilir (yarim = true). */
  veri(mumlar, { aralik = 3600, cizgiler = [], isaretler = [], yarim = false, koru = false } = {}) {
    const ayniDizi = koru && this.M.length && mumlar.length && this.M[0][0] === mumlar[0][0];
    this.M = mumlar; this.aralik = aralik; this.cizgiler = cizgiler.filter((c) => c.deger > 0); this.isaretler = isaretler; this.yarim = yarim;
    if (!ayniDizi) { this.gor = null; this.sec = -1; } else if (this.gor && this.gor[1] >= this._oncekiN) this.gor = [this.gor[0] + (mumlar.length - this._oncekiN), mumlar.length];
    this._oncekiN = mumlar.length; this.ciz();
  }
  _gorAl() { const n = this.M.length; if (!this.gor) { const g = Math.min(n, 160); return [n - g, n]; } const [a, b] = this.gor; return [Math.max(0, Math.min(a, n - 5)), Math.max(Math.min(n, 5), Math.min(b, n))]; }
  _yakinlas(k, x) {
    const n = this.M.length; if (n < 10) return; const [a, b] = this._gorAl(), g = b - a, yeni = Math.max(20, Math.min(n, Math.round(g * k))); if (yeni === g) return;
    const oran = x === null || !this._alan ? 1 : Math.max(0, Math.min(1, (x - this._alan.x0) / this._alan.w)), merkez = a + g * oran;
    let ya = Math.round(merkez - yeni * oran), yb = ya + yeni; if (yb > n) { yb = n; ya = n - yeni; } if (ya < 0) { ya = 0; yb = Math.min(n, yeni); }
    this.gor = [ya, yb]; this.ciz();
  }
  _kaydir(e) {
    if (!this._alan) return; const [a0, b0] = this._surukle.gor, g = b0 - a0, kay = Math.round(((this._surukle.x - e.clientX) / this._alan.w) * g), n = this.M.length;
    let a = a0 + kay, b = b0 + kay; if (a < 0) { a = 0; b = g; } if (b > n) { b = n; a = n - g; } this.gor = [a, b];
  }
  yokEt() { this._boyut.disconnect(); this.tuval.remove(); }

  ciz() {
    const t = this.tuval, W = this.kap.clientWidth, H = this.kap.clientHeight; if (!W || !H) return;
    const dpr = window.devicePixelRatio || 1; if (t.width !== Math.round(W * dpr) || t.height !== Math.round(H * dpr)) { t.width = Math.round(W * dpr); t.height = Math.round(H * dpr); t.style.width = W + 'px'; t.style.height = H + 'px'; }
    const g = t.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const cs = getComputedStyle(this.kap), renk = (ad) => cs.getPropertyValue(ad).trim();
    const R = { metin: renk('--metin-2'), soluk: renk('--metin-3'), izgara: renk('--izgara'), eksen: renk('--eksen'), art: renk('--art'), eks: renk('--eks'), vurgu: renk('--vurgu'), yuzey: renk('--yuzey'), metin1: renk('--metin') };
    g.font = '11px ' + cs.fontFamily; g.textBaseline = 'middle';
    const M = this.M;
    if (!M.length) { g.fillStyle = R.metin; g.textAlign = 'center'; g.fillText(this.bosMetin || 'Bu aralıkta mum yok', W / 2, H / 2); this.ipucu.textContent = ''; t.setAttribute('aria-label', 'Mum grafiği: veri yok'); return; }
    const [a, b] = this._gorAl(), n = b - a, sagEksen = 66, altEksen = 20, ust = 8, x0 = 6, w = W - sagEksen - x0, hacimH = Math.max(34, Math.round((H - altEksen - ust) * 0.2)), fiyatH = H - altEksen - ust - hacimH - 10, hacimY = ust + fiyatH + 10;
    this._alan = { x0, w };
    let enY = -Infinity, enD = Infinity, enV = 0; for (let i = a; i < b; i++) { if (M[i][2] > enY) enY = M[i][2]; if (M[i][3] < enD) enD = M[i][3]; if (M[i][5] > enV) enV = M[i][5]; }
    // referans çizgileri görünür aralığa yakınsa (aralığın yarısı kadar) ölçeğe katılır; uzaksa kenarda adıyla anılır
    const ar0 = enY - enD || enY * 0.02 || 1; for (const c of this.cizgiler) { if (c.deger > enY && c.deger < enY + 0.5 * ar0) enY = c.deger; if (c.deger < enD && c.deger > enD - 0.5 * ar0) enD = c.deger; }
    const pay = (enY - enD || enY * 0.02 || 1) * 0.07; enY += pay; enD = Math.max(enD - pay, enD > 0 ? enD * 0.5 : 0);
    const bw = w / n, X = (i) => x0 + (i - a + 0.5) * bw, Y = (p) => ust + ((enY - p) / (enY - enD)) * fiyatH, VY = (v) => hacimY + hacimH - (enV > 0 ? (v / enV) * (hacimH - 2) : 0);
    // ızgara ve fiyat ekseni
    g.lineWidth = 1; g.strokeStyle = R.izgara; g.fillStyle = R.metin; g.textAlign = 'left';
    const pa = adim(enY - enD, Math.max(2, Math.floor(fiyatH / 46)));
    for (let p = Math.ceil(enD / pa) * pa; p <= enY; p += pa) { const y = Math.round(Y(p)) + 0.5; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); g.fillText(fiyatYaz(p), x0 + w + 6, y); }
    // zaman ekseni
    const sure = n * this.aralik, hedef = Math.max(2, Math.floor(w / 92)), adaylar = [300, 900, 1800, 3600, 7200, 14400, 21600, 43200, 86400, 172800, 604800, 1209600, 2592000], za = adaylar.find((s) => sure / s <= hedef) || 2592000;
    g.textAlign = 'center'; const kay = new Date().getTimezoneOffset() * 60; let oncekiGun = '';
    for (let i = a; i < b; i++) {
      const ts = M[i][0]; if ((ts - kay) % za !== 0) continue; const x = Math.round(X(i)) + 0.5, d = new Date(ts * 1000);
      g.strokeStyle = R.izgara; g.beginPath(); g.moveTo(x, ust); g.lineTo(x, hacimY + hacimH); g.stroke();
      const gun = B_GUN.format(d), yazi = za >= 2592000 ? B_AY.format(d) : za >= 86400 ? gun : gun !== oncekiGun ? gun : B_SAAT.format(d); oncekiGun = gun;
      if (x > x0 + 18 && x < x0 + w - 18) { g.fillStyle = R.metin; g.fillText(yazi, x, H - altEksen / 2); }
    }
    g.strokeStyle = R.eksen; g.beginPath(); g.moveTo(x0, hacimY + hacimH + 0.5); g.lineTo(x0 + w, hacimY + hacimH + 0.5); g.stroke();
    // mumlar ve hacim
    const govde = Math.max(1, Math.min(14, Math.floor(bw * 0.68)));
    for (let i = a; i < b; i++) {
      const m = M[i], x = X(i), yukari = m[4] >= m[1], c = yukari ? R.art : R.eks, yarim = this.yarim && i === M.length - 1;
      g.globalAlpha = yarim ? 0.55 : 1; g.strokeStyle = c; g.fillStyle = c;
      const xs = Math.round(x) + 0.5; g.beginPath(); g.moveTo(xs, Y(m[2])); g.lineTo(xs, Y(m[3])); g.stroke();
      const y1 = Y(Math.max(m[1], m[4])), y2 = Y(Math.min(m[1], m[4])); g.fillRect(Math.round(x - govde / 2), Math.round(y1), govde, Math.max(1, Math.round(y2 - y1)));
      g.globalAlpha = yarim ? 0.3 : 0.5; const vy = VY(m[5]); g.fillRect(Math.round(x - govde / 2), vy, govde, hacimY + hacimH - vy);
    }
    g.globalAlpha = 1;
    // referans çizgileri (kesikli, ikincil metin renginde; adı ve değeri solda)
    g.setLineDash([6, 4]); g.lineWidth = 1.5; g.textAlign = 'left';
    const kenar = [], yerler = [];
    for (const c of this.cizgiler) {
      if (c.deger > enY || c.deger < enD) { kenar.push(c); continue; }
      const y = Math.round(Y(c.deger)) + 0.5; g.strokeStyle = R.metin; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke();
      const yazi = c.ad + ' ' + fiyatYaz(c.deger), tw = g.measureText(yazi).width; g.fillStyle = R.yuzey; g.fillRect(x0 + 4, y - 8, tw + 8, 16); g.fillStyle = R.metin; g.fillText(yazi, x0 + 8, y); yerler.push({ y, sag: x0 + 12 + tw });
    }
    g.setLineDash([]); g.lineWidth = 1;
    kenar.forEach((c, k) => { const ustte = c.deger > enY, yazi = (ustte ? '↑ ' : '↓ ') + c.ad + ' ' + fiyatYaz(c.deger); g.fillStyle = R.soluk; g.textAlign = 'left'; const sira = kenar.filter((z, q) => q < k && (z.deger > enY) === ustte).length; const y = ustte ? ust + 8 + 14 * sira : ust + fiyatH - 8 - 14 * sira; let x = x0 + 8; for (const z of yerler) if (Math.abs(z.y - y) < 15) x = Math.max(x, z.sag + 10); // ölçekteki bir çizginin adıyla üst üste binmesin: yanına yazılır
      const tw = g.measureText(yazi).width; g.fillStyle = R.yuzey; g.fillRect(x - 4, y - 8, tw + 8, 16); g.fillStyle = R.soluk; g.fillText(yazi, x, y); });
    // sinyal işaretleri: mumun altında yukarı bakan yeşil üçgen ve kısa ad ("AL")
    g.textAlign = 'center';
    for (const s of this.isaretler) { const i = M.findIndex((m) => m[0] <= s.t && s.t < m[0] + this.aralik); if (i < a || i >= b) continue; const x = X(i), y = Math.min(ust + fiyatH - 12, Y(M[i][3]) + 7); g.fillStyle = R.art; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 8); g.lineTo(x + 5, y + 8); g.closePath(); g.fill(); g.fillStyle = R.metin1; g.fillText(s.ad, x, y + 16); }
    // son fiyat etiketi
    const son = M[M.length - 1]; if (b === M.length && son[4] <= enY && son[4] >= enD) { const y = Math.round(Y(son[4])) + 0.5, c = son[4] >= son[1] ? R.art : R.eks; g.strokeStyle = c; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); g.setLineDash([]); g.fillStyle = R.yuzey; g.fillRect(x0 + w + 1.5, y - 9, sagEksen - 3, 18); g.lineWidth = 1.5; g.strokeRect(x0 + w + 1.5, y - 9, sagEksen - 3, 18); g.lineWidth = 1; g.fillStyle = R.metin1; g.textAlign = 'left'; g.fillText(fiyatYaz(son[4]), x0 + w + 6, y); }
    g.fillStyle = R.soluk; g.textAlign = 'left'; g.fillText('Hacim', x0 + 2, hacimY + 6); g.textAlign = 'right'; g.fillText(usdYaz(enV), x0 + w - 2, hacimY + 6);
    // imleç: fare ya da klavye
    let i = -1; if (this.fare && this.fare.x >= x0 && this.fare.x <= x0 + w) i = Math.max(a, Math.min(b - 1, a + Math.floor((this.fare.x - x0) / bw))); else if (this.sec >= a && this.sec < b) i = this.sec;
    if (i >= 0) {
      const x = Math.round(X(i)) + 0.5; g.strokeStyle = R.eksen; g.beginPath(); g.moveTo(x, ust); g.lineTo(x, hacimY + hacimH); g.stroke();
      if (this.fare && this.fare.y >= ust && this.fare.y <= ust + fiyatH) { const y = Math.round(this.fare.y) + 0.5, p = enY - ((this.fare.y - ust) / fiyatH) * (enY - enD); g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke(); g.fillStyle = R.eksen; g.fillRect(x0 + w + 1, y - 9, sagEksen - 2, 18); g.fillStyle = R.metin1; g.textAlign = 'left'; g.fillText(fiyatYaz(p), x0 + w + 6, y); }
    }
    this._ipucuYaz(i >= 0 ? i : M.length - 1, i >= 0);
    t.setAttribute('aria-label', `Mum grafiği: ${n} mum, son kapanış ${fiyatYaz(son[4])}. Ok tuşlarıyla mumlar arasında gezilir.`);
  }
  _ipucuYaz(i, secili) {
    const m = this.M[i], el = this.ipucu; if (!m) { el.textContent = ''; return; }
    const yarim = this.yarim && i === this.M.length - 1, parca = (ad, deger, sinif) => { const s = document.createElement('span'); s.className = 'ip'; const a = document.createElement('i'); a.textContent = ad; const d = document.createElement('b'); d.textContent = deger; if (sinif) d.className = sinif; s.append(a, d); return s; };
    const deg = m[1] > 0 ? m[4] / m[1] - 1 : null; el.textContent = '';
    const zaman = document.createElement('span'); zaman.className = 'ip-zaman'; zaman.textContent = B_TAM.format(new Date(m[0] * 1000)) + (yarim ? ' · sürüyor' : secili ? '' : ' · son mum'); el.append(zaman, parca('A', fiyatYaz(m[1])), parca('Y', fiyatYaz(m[2])), parca('D', fiyatYaz(m[3])), parca('K', fiyatYaz(m[4])), parca('Değişim', yuzdeYaz(deg), deg > 0 ? 'art' : deg < 0 ? 'eks' : ''), parca('Hacim', usdYaz(m[5])), parca('İşlem', sayiYaz(m[6])));
  }
}

/** 7 günlük kıvılcım çizgisi: yön rengi (ilk noktaya göre), son noktada dolu nokta. Yalnız biçim; değerler satırdaki sütunlarda. */
export function kivilcimSvg(N, w = 86, h = 22) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('aria-hidden', 'true');
  if (!N || N.length < 2) return svg;
  let en = -Infinity, dus = Infinity; for (const v of N) { if (v > en) en = v; if (v < dus) dus = v; }
  const ar = en - dus || 1, X = (i) => 2 + (i / (N.length - 1)) * (w - 7), Y = (v) => 3 + ((en - v) / ar) * (h - 6);
  const yol = document.createElementNS(NS, 'polyline'); yol.setAttribute('points', N.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')); yol.setAttribute('fill', 'none'); yol.setAttribute('stroke-width', '1.5'); yol.setAttribute('stroke-linejoin', 'round'); yol.setAttribute('stroke-linecap', 'round');
  const nokta = document.createElementNS(NS, 'circle'); nokta.setAttribute('cx', X(N.length - 1).toFixed(1)); nokta.setAttribute('cy', Y(N[N.length - 1]).toFixed(1)); nokta.setAttribute('r', '2.2');
  svg.classList.add(N[N.length - 1] >= N[0] ? 'kv-art' : 'kv-eks'); svg.append(yol, nokta); return svg;
}
