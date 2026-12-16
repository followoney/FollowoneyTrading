// ALPHA RADAR — görseller. Sınav ve deney sonuç dosyalarından (sonuc/*.json) ve satır dosyalarından (veri/alpha_radar) okunur
// grafikler üretir: arastirma/alpha_radar/gorseller/*.svg. `png` bağımsız değişkeniyle (Playwright kuruluysa) PNG'ye çevirir, SVG'yi siler.
//   node arastirma/alpha_radar/gorsel.mjs [png]
// Hiçbir şey seçmez ya da öğrenmez: yalnız dondurulmuş adayları (sonuc/aday.json) ve kayıtlı sonuçları çizer.
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { yukle, maske, taban, sinyaller, modelPuan, yuzdelik } from './sinav_motoru.mjs';
import { SK, K1, kosulYap } from './deney.mjs';
import { T0 } from './ozellik.mjs';
import { coinOku } from '../../tarama/alpha_evren.mjs';
const GK = join(dirname(fileURLToPath(import.meta.url)), 'gorseller'); mkdirSync(GK, { recursive: true });
const oku = (ad) => JSON.parse(readFileSync(join(SK, ad), 'utf8')), AD = oku('aday.json'), SN = oku('sinav.json').sonuc, DG = oku('dogrulama_ayrinti.json').sonuc, DN = { Z: oku('deney_Z.json'), V: oku('deney_V.json') };
// renkler: kimlik sabit (kural → renk), metin her zaman metin mürekkebiyle
const R = { k1: '#257de0', aday: '#f47230', uc: '#00b894', gri: '#9c9c9c', acikGri: '#e6e6e6', metin: '#191919', metin2: '#666666', yuzey: '#ffffff' };
const SIRA = ['#eef4fc', '#cce3fd', '#84b9f3', '#338ced', '#1757ac', '#0e3d7e'];
const ks = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const yaz = (x, y, s, o = {}) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.b || 13}" fill="${o.r || R.metin}" text-anchor="${o.a || 'start'}"${o.k ? ' font-weight="600"' : ''}${o.d ? ` transform="rotate(${o.d} ${x.toFixed(1)} ${y.toFixed(1)})"` : ''}>${ks(s)}</text>`;
const cizgi = (x1, y1, x2, y2, r = R.acikGri, w = 1, kesik) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${r}" stroke-width="${w}"${kesik ? ' stroke-dasharray="6 4"' : ''}/>`;
const kutu = (x, y, w, h, r, rx = 0) => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="${r}"${rx ? ` rx="${rx}"` : ''}/>`;
const nokta = (x, y, r, renk) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${renk}" stroke="${R.yuzey}" stroke-width="2"/>`;
const yol = (P, renk, w = 2) => `<path d="${P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('')}" fill="none" stroke="${renk}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const CIKTI = [];
function kaydet(ad, W, H, baslik, alt, govde, dip) {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="DejaVu Sans, Arial, sans-serif">${kutu(0, 0, W, H, R.yuzey)}${yaz(24, 34, baslik, { b: 18, k: 1 })}${yaz(24, 56, alt, { b: 13, r: R.metin2 })}${govde}${dip ? yaz(24, H - 14, dip, { b: 11, r: R.metin2 }) : ''}</svg>`;
  writeFileSync(join(GK, ad + '.svg'), s); CIKTI.push(ad);
}
const yz = (x, d = 1) => (isFinite(x) ? (x < 0 ? '−%' : '%') + Math.abs(100 * x).toFixed(d).replace('.', ',') : '–'), kt = (x) => (isFinite(x) ? x.toFixed(2).replace('.', ',') + '×' : '–');
const lejant = (x, y, K) => K.map(([ad, renk], j) => kutu(x + j * 0, y + j * 20 - 10, 12, 12, renk, 2) + yaz(x + 18, y + j * 20, ad, { b: 12 })).join('');
const lejantYatay = (x, y, K) => { let o = '', cx = x; for (const [ad, renk] of K) { o += kutu(cx, y - 10, 12, 12, renk, 2) + yaz(cx + 18, y, ad, { b: 12 }); cx += 30 + ad.length * 7.2; } return o; };
const sn = (p, kume, rol) => SN.find((x) => x.parca === p && x.kume === kume && x.rol === rol);
/** yatay çubuk paneli: satırlar [{ad, v, renk, not}], x ölçeği 0..enb, başvuru çizgisi */
function yatayPanel(x0, y0, w, baslik, satirlar, enb, bicim, ref, enk = 0) {
  const ad = 0, h = 26, X = (v) => x0 + ad + ((v - enk) / (enb - enk)) * (w - ad - 70); let o = yaz(x0, y0, baslik, { b: 13, k: 1 });
  o += cizgi(X(0), y0 + 10, X(0), y0 + 14 + satirlar.length * h, R.gri);
  if (ref) o += cizgi(X(ref.v), y0 + 8, X(ref.v), y0 + 14 + satirlar.length * h, R.metin2, 1.5, 1) + yaz(X(ref.v) + 4, y0 + 22 + satirlar.length * h, ref.ad, { b: 11, r: R.metin2 });
  satirlar.forEach((s, j) => { const y = y0 + 16 + j * h, a = Math.min(X(0), X(s.v)), b = Math.abs(X(s.v) - X(0)); o += kutu(a, y, b, 16, s.renk, 3) + yaz((s.v >= 0 ? X(s.v) : X(0)) + 6, y + 12.5, bicim(s.v) + (s.not ? '  ' + s.not : ''), { b: 12 }); });
  return o;
}
const ROL = { K1: ['K1 (bugünkü kural)', R.k1], ADAY: ['Aday', R.aday], ADAY2: ['Aday 2 (taban model, üst %0,5)', R.uc], ADAY3: ['Aday 3 (taban model, üst %1)', R.aday], MA: ['Vadeliden aktarılan model', R.gri] };

// ---------- 1 · hüküm özeti (S-A: ayrılmış coinler) ----------
{
  let g = ''; const W = 1240; let y = 92;
  for (const [p, bas, roller, esik] of [['Z', 'Zincir üstü Alpha (vadelisi yok) · hiç görülmemiş 84 coin · 2026-01-01 → 2026-12', ['K1', 'ADAY3', 'ADAY2', 'MA'], 2.5], ['V', 'Vadelisi olan Alpha · hiç görülmemiş 70 kontrat · 2026-01-01 → 2026-12', ['K1', 'ADAY', 'ADAY3'], 4]]) {
    const X = roller.map((r) => sn(p, 'S-A', r)), tb = X[0].taban, adlar = roller.map((r) => (p === 'V' && r === 'ADAY' ? ['Aday (taban model, üst %0,5)', R.uc] : ROL[r]));
    g += yaz(24, y, bas, { b: 14, k: 1 }) + yaz(24, y + 18, `Taban (dipte bekleyen bütün saatler): 14 günde ×2 ${yz(tb.y, 2)} · düşen bıçak ${yz(tb.dd)}`, { b: 12, r: R.metin2 });
    X.forEach((x, j) => { g += kutu(24, y + 50 + j * 26, 12, 12, adlar[j][1], 2) + yaz(42, y + 61 + j * 26, adlar[j][0], { b: 12 }) + yaz(292, y + 61 + j * 26, x.olc.n + ' sinyal', { b: 12, r: R.metin2, a: 'end' }); });
    const S = (f, nf) => X.map((x, j) => ({ v: f(x), renk: adlar[j][1], not: nf ? nf(x) : '' }));
    g += yatayPanel(310, y + 32, 300, '×2 isabeti ÷ taban', S((x) => x.olc.kat), 9, kt, { v: esik, ad: `eşik ${String(esik).replace('.', ',')}×` });
    g += yatayPanel(630, y + 32, 250, 'Düşen bıçak oranı', S((x) => x.olc.dd), 0.7, (v) => yz(v, 0), { v: tb.dd, ad: 'taban' });
    g += yatayPanel(900, y + 32, 310, 'E işlemi ortalaması (haftaya öbekli t)', S((x) => x.olc.E, (x) => `t ${x.olc.Et.toFixed(2).replace('.', ',').replace('-', '−')}`), 0.3, yz, null, -0.06);
    y += 78 + X.length * 26 + 44;
  }
  kaydet('01_hukum_ozeti', W, y + 10, 'Tek sınav: hiç görülmemiş coinlerde kurallar', 'Çubuklar: her kuralın sinyallerinin sonucu (aynı coinde 7 gün soğuma). E işlemi: +%100 hedef / −%30 zarar kes / 14 gün, maliyet %0,3.', g, 'Kaynak: sonuc/sinav.json (koşu no 1). Aday 2 Z\'de 27 sinyalle "örnek yetersiz" (<30). Asıl aday Z\'de ön kayıt kuralı gereği K1\'in kendisidir.');
}

// ---------- satır verisi gerektirenler ----------
const SV = { Z: yukle('Z'), V: yukle('V') };
const puanlar = (p) => { const S = SV[p], P = {}; for (const a of p === 'Z' ? ['Z3', 'MA'] : ['V', 'V3']) P[a] = modelPuan(S, AD[a].K.model); return P; };
const PU = { Z: puanlar('Z'), V: puanlar('V') };
/** satır düzeyinde eğri: puana göre azalan sırada; her noktada alarm payı, isabet, yakalama, yanlış alarm */
function egri(S, puan, m, ters = false) {
  const A = []; for (let i = 0; i < S.n; i++) if (m[i]) A.push([isFinite(puan[i]) ? (ters ? -puan[i] : puan[i]) : -Infinity, S.kol.y[i]]); A.sort((a, b) => b[0] - a[0]);
  const N = A.length, P = A.reduce((s, a) => s + a[1], 0), O = []; let tp = 0, j = 0;
  for (let q = 0; q <= 240; q++) { const pay = Math.min(1, 0.0005 * Math.pow(1 / 0.0005, q / 240)), n = Math.max(1, Math.round(pay * N)); while (j < n) tp += A[j++][1]; O.push({ pay: n / N, isabet: tp / n, yak: tp / P, fa: (n - tp) / (N - P) }); }
  let a = 0, tp2 = 0, fp = 0; for (const x of A) { if (x[1]) tp2++; else { fp++; a += tp2; } } return { O, taban: P / N, auc: a / (P * (N - P)) };
}
function kuralNokta(S, f, m) { let n = 0, tp = 0, N = 0, P = 0; for (let i = 0; i < S.n; i++) if (m[i]) { N++; P += S.kol.y[i]; if (f(i)) { n++; tp += S.kol.y[i]; } } return { pay: n / N, isabet: tp / n, yak: tp / P, fa: (n - tp) / (N - P) }; }

// ---------- 2 · isabet–yakalama ve ROC ----------
{
  let g = ''; const W = 1240, H = 800;
  ['Z', 'V'].forEach((p, pi) => {
    const S = SV[p], m = maske(S, 'sonra', 1), y0 = 100 + pi * 340, ph = 250;
    const E = p === 'Z' ? [['Taban model (Aday 3)', R.aday, egri(S, PU.Z.Z3, m)], ['OS-CFAR 72s (hacim)', R.uc, egri(S, S.kol.cfarOS72, m)], ['Vadeliden aktarılan model', R.gri, egri(S, PU.Z.MA, m)]] : [['Taban model (Aday)', R.aday, egri(S, PU.V.V, m)], ['OS-CFAR 72s (hacim)', R.uc, egri(S, S.kol.cfarOS72, m)]];
    const k1 = kuralNokta(S, kosulYap(S, K1), m), tb = E[0][2].taban;
    g += yaz(24, y0 - 14, (p === 'Z' ? 'Zincir üstü Alpha' : 'Vadelisi olan Alpha') + ' · hiç görülmemiş coinler · 2026-01-01 → · taban ' + yz(tb, 2), { b: 14, k: 1 });
    // sol: isabet ÷ taban, alarm payına göre (log x)
    const x0 = 70, w = 520, lx = (v) => x0 + (Math.log10(v / 0.0005) / Math.log10(1 / 0.0005)) * w, enb = p === 'Z' ? 10 : 20, ly = (v) => y0 + ph - (Math.min(v, enb) / enb) * ph;
    for (const v of p === 'Z' ? [0, 2, 4, 6, 8, 10] : [0, 4, 8, 12, 16, 20]) g += cizgi(x0, ly(v), x0 + w, ly(v)) + yaz(x0 - 8, ly(v) + 4, v + '×', { b: 11, r: R.metin2, a: 'end' });
    for (const v of [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1]) g += yaz(lx(v), y0 + ph + 16, '%' + String(v * 100).replace('.', ','), { b: 11, r: R.metin2, a: 'middle' }) + cizgi(lx(v), y0 + ph, lx(v), y0 + ph + 4, R.gri);
    g += cizgi(x0, ly(1), x0 + w, ly(1), R.metin2, 1.5, 1) + yaz(x0 + 4, ly(1) + 14, 'taban 1×', { b: 11, r: R.metin2 });
    for (const [ad, renk, e] of E) g += yol(e.O.map((o) => [lx(o.pay), ly(o.isabet / tb)]), renk);
    g += nokta(lx(k1.pay), ly(k1.isabet / tb), 5, R.k1) + yaz(lx(k1.pay) + 9, ly(k1.isabet / tb) - 7, `K1: saatlerin ${yz(k1.pay)} kadarı, ${kt(k1.isabet / tb)}`, { b: 12 });
    g += yaz(x0, y0 + ph + 36, 'İşaretlenen saatlerin payı (en yüksek puanlı dilim, log ölçek) →  ·  dikey: ×2 isabeti ÷ taban', { b: 11, r: R.metin2 });
    // sağ: ROC
    const rx = 700, rw = 250, X = (v) => rx + v * rw, Y = (v) => y0 + ph - v * ph;
    for (const v of [0, 0.25, 0.5, 0.75, 1]) g += cizgi(rx, Y(v), rx + rw, Y(v)) + yaz(rx - 8, Y(v) + 4, yz(v, 0), { b: 11, r: R.metin2, a: 'end' }) + yaz(X(v), y0 + ph + 16, yz(v, 0), { b: 11, r: R.metin2, a: 'middle' });
    g += cizgi(X(0), Y(0), X(1), Y(1), R.metin2, 1.5, 1);
    for (const [ad, renk, e] of E) g += yol([[X(0), Y(0)], ...e.O.map((o) => [X(o.fa), Y(o.yak)])], renk);
    g += nokta(X(k1.fa), Y(k1.yak), 5, R.k1) + yaz(rx, y0 + ph + 36, 'ROC: yanlış alarm oranı →  ·  dikey: yakalanan ×2 saatleri', { b: 11, r: R.metin2 });
    g += lejant(980, y0 + 20, [...E.map(([ad, renk, e]) => [`${ad} · AUC ${e.auc.toFixed(3).replace('.', ',')}`, renk]), ['K1 kuralı (tek nokta)', R.k1]]);
  });
  kaydet('02_isabet_yakalama_roc', W, H, 'Aynı yanlış alarmda kim daha çok patlama yakalıyor?', 'Satır (coin × saat) düzeyinde; sinyal soğuması yok. Sol: en yüksek puanlı dilim daraldıkça isabet. Sağ: ROC eğrisi (çapraz çizgi = bilgi yok).', g, 'Kaynak: veri/alpha_radar/satir_*.f32 + sonuc/aday.json (dondurulmuş modeller). Hesap: arastirma/alpha_radar/gorsel.mjs.');
}

// ---------- 3 · boş (null) modeller ----------
{
  const B = [['Z', 'K1', 'Zincir üstü · K1'], ['Z', 'ADAY3', 'Zincir üstü · Aday 3'], ['V', 'K1', 'Vadeli · K1'], ['V', 'ADAY', 'Vadeli · Aday'], ['V', 'ADAY3', 'Vadeli · Aday 3']], BM = [['ayniSaat', 'aynı saat, rastgele coin'], ['ayniCoin', 'aynı coin, rastgele saat'], ['kesit', 'aynı likidite × oynaklık'], ['haftaKar', 'hafta içi karıştırma']];
  const W = 1240, x0 = 250, w = 760, enb = 0.4, X = (v) => x0 + (v / enb) * w; let g = '', y = 110;
  for (const v of [0, 0.1, 0.2, 0.3, 0.4]) g += cizgi(X(v), 84, X(v), 84 + B.length * 118, R.acikGri) + yaz(X(v), 80, yz(v, 0), { b: 11, r: R.metin2, a: 'middle' });
  for (const [p, rol, ad] of B) {
    const x = sn(p, 'S-A', rol), b = x.bos, renk = rol === 'K1' ? R.k1 : rol === 'ADAY3' || (p === 'Z') ? R.aday : R.uc; g += yaz(24, y + 4, ad, { b: 13, k: 1 }) + yaz(24, y + 22, `${x.olc.n} sinyal`, { b: 12, r: R.metin2 });
    g += cizgi(X(b.goz), y - 14, X(b.goz), y + 84, renk, 2) + yaz(X(b.goz) + 6, y - 4, 'gözlenen ' + yz(b.goz), { b: 12, k: 1 });
    BM.forEach(([k, kad], j) => { const yy = y + 14 + j * 20, o = b[k]; g += cizgi(X(o.ort), yy, X(o.u95), yy, R.gri, 2) + cizgi(X(o.u95), yy - 4, X(o.u95), yy + 4, R.gri, 2) + nokta(X(o.ort), yy, 4, R.gri) + yaz(x0 - 8, yy + 4, kad, { b: 11, r: R.metin2, a: 'end' }) + yaz(X(Math.max(o.u95, b.goz)) + (o.u95 > b.goz ? 8 : 110), yy + 4, 'p = ' + o.p.toFixed(3).replace('.', ','), { b: 11, r: R.metin2 }); });
    y += 118;
  }
  kaydet('03_bos_modeller', W, y + 16, 'Rastgele seçim aynı isabeti verir miydi?', 'Gri nokta: 300 rastgele çekilişin ortalama ×2 oranı; gri çizgi ucu: %95 sınırı. Renkli dikey çizgi: kuralın gözlenen ×2 oranı. p = rastgelenin gözleneni yakalama olasılığı.', g, 'Hiç görülmemiş coinler, 2026-01-01 →. "Aynı coin, rastgele saat" en zor sınav: kural yalnız iyi coini mi seçiyor, yoksa zamanı da mı?');
}

// ---------- 4 · çeyrekler · 5 · likidite ----------
function grupGrafik(ad, alan, baslik, alt, dip, tabanHesap) {
  const W = 1240; let g = ''; const P = [['Z', 'K1', 'Zincir üstü · K1', R.k1], ['Z', 'ADAY3', 'Zincir üstü · Aday 3', R.aday], ['V', 'K1', 'Vadeli · K1', R.k1], ['V', 'ADAY', 'Vadeli · Aday', R.uc]];
  P.forEach(([p, rol, pad, renk], pi) => {
    const x = sn(p, 'S-A', rol), G = x[alan], x0 = 60 + (pi % 2) * 600, y0 = 110 + Math.floor(pi / 2) * 300, ph = 170, bw = 500 / G.length, tb = tabanHesap ? tabanHesap(p) : null;
    g += yaz(x0 - 36, y0 - 16, pad, { b: 13, k: 1 });
    for (const [k, etk, enb, enk, bic, dx] of [['y', '×2 isabeti', 0.75, 0, (v) => yz(v, 0), 0], ['E', 'E işlemi ort.', 0.65, -0.2, (v) => yz(v, 0), 270]]) {
      const Y = (v) => y0 + ph - ((Math.max(enk, Math.min(enb, v)) - enk) / (enb - enk)) * ph, xx = x0 + dx; g += yaz(xx, y0 + 2, etk, { b: 11, r: R.metin2 }) + cizgi(xx, Y(0), xx + 240, Y(0), R.gri);
      G.forEach((o, j) => { const bx = xx + 10 + j * (240 / G.length), w = Math.min(24, 240 / G.length - 14), v = o[k], top = Math.min(Y(v), Y(0)); g += kutu(bx, top, w, Math.abs(Y(v) - Y(0)), renk, 3) + yaz(bx + w / 2, (v >= 0 ? top - 5 : Y(v) + 14), bic(v), { b: 11, a: 'middle' }) + yaz(bx + w / 2, y0 + ph + 34, String(o.ad).replace(/^\d /, '').replace('2026-', ''), { b: 11, r: R.metin2, a: 'middle' }) + yaz(bx + w / 2, y0 + ph + 50, 'n=' + o.n, { b: 10, r: R.metin2, a: 'middle' }); if (tb && k === 'y' && tb[o.ad] != null) g += cizgi(bx - 5, Y(tb[o.ad]), bx + w + 5, Y(tb[o.ad]), R.metin, 2); });
    }
  });
  kaydet(ad, W, 720, baslik, alt, g, dip);
}
const ceyrekTaban = (p) => { const S = SV[p], m = maske(S, 'sonra', 1), G = {}; for (let i = 0; i < S.n; i++) if (m[i]) { const d = new Date((S.kol.t[i] * 3600 + T0) * 1000), a = d.getUTCFullYear() + '-Ç' + (Math.floor(d.getUTCMonth() / 3) + 1), g = (G[a] = G[a] || [0, 0]); g[0] += S.kol.y[i]; g[1]++; } return Object.fromEntries(Object.entries(G).map(([a, g]) => [a, g[0] / g[1]])); };
grupGrafik('04_ceyrekler', 'çeyrek', 'Sonuç tek bir dönemin eseri mi?', 'Hiç görülmemiş coinler, çeyrek çeyrek. Siyah kısa çizgi: o çeyreğin taban ×2 oranı. n = sinyal sayısı.', '2026-Ç4 eksik: son 14 günün etiketi henüz kapanmadı. Zincir üstünde kazancın büyük bölümü Ç1–Ç2\'den geliyor; Ç3–Ç4 zayıf.', ceyrekTaban);
grupGrafik('05_likidite_dilimleri', 'likidite', 'Sığ havuzda kâğıtta güzel, alınabilir mi?', 'Sinyaller likiditeye göre üç eşit dilim (sığ / orta / derin). Likidite vekili: o saatte bilinen, önceki 30 günün günlük hacim medyanı (havuz derinliğinin geçmişi yok).', 'Aday 3\'ün zincir üstü kazancı sığ dilimde yoğun (×2 %55, E +%47); orta ve derin dilimde K1\'e yakın. Sığ havuzda gerçek kayma bu kârı yiyebilir.');

// ---------- 6 · maliyet ve gecikme ----------
{
  const W = 1240, x0 = 80, w = 480, ph = 260; let g = '';
  [['Z', [['K1', R.k1, 'K1'], ['ADAY3', R.aday, 'Aday 3']], 'Zincir üstü Alpha'], ['V', [['K1', R.k1, 'K1'], ['ADAY', R.uc, 'Aday'], ['ADAY3', R.aday, 'Aday 3']], 'Vadelisi olan Alpha']].forEach(([p, L, ad], pi) => {
    const xx = x0 + pi * 600, y0 = 120, enb = 0.2, enk = -0.1, X = (v) => xx + (v / 0.06) * w, Y = (v) => y0 + ph - ((v - enk) / (enb - enk)) * ph; g += yaz(xx - 40, y0 - 22, ad, { b: 14, k: 1 });
    for (const v of [-0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2]) g += cizgi(xx, Y(v), xx + w, Y(v), v === 0 ? R.gri : R.acikGri) + yaz(xx - 8, Y(v) + 4, yz(v, 0), { b: 11, r: R.metin2, a: 'end' });
    for (const v of [0, 0.01, 0.03, 0.06]) g += yaz(X(v), y0 + ph + 18, '+' + yz(v, 0), { b: 11, r: R.metin2, a: 'middle' });
    g += yaz(xx, y0 + ph + 40, 'Ek gidiş-dönüş maliyet (kayma + vergi), 1 saat gecikmeli girişin üstüne →', { b: 11, r: R.metin2 });
    for (const [rol, renk, rad] of L) { const x = sn(p, 'S-A', rol), M = x.maliyet, alt = p === 'V' && rol === 'ADAY', dy = alt ? 18 : -9; g += yol(M.map((o) => [X(o.ek), Y(o.E)]), renk) + M.map((o) => nokta(X(o.ek), Y(o.E), 4, renk) + yaz(X(o.ek) + (o.ek === 0.06 ? -6 : 6), Y(o.E) + dy, 't ' + o.t.toFixed(2).replace('.', ',').replace('-', '−'), { b: 10, r: R.metin2, a: o.ek === 0.06 ? 'end' : 'start' })).join('') + yaz(X(0.06) + 10, Y(M[3].E) + (alt ? 14 : p === 'V' && rol === 'K1' ? -2 : 4), rad, { b: 12 }); }
  });
  kaydet('06_maliyet_gecikme', W, 480, 'Gecikme ve kayma eklenince E işleminden ne kalıyor?', 'Dikey: E işlemi ortalaması, giriş 1 saat gecikmeli. Yatay: üstüne eklenen gidiş-dönüş maliyet. Etiket: haftaya öbekli t (2 ve üstü aranıyor).', g, 'Hiç görülmemiş coinler, 2026-01-01 →. Gecikmesiz girişte zincir üstünde K1 %8,1 (t 2,28), Aday 3 %21,9 (t 2,29) idi; 1 saat gecikme t\'yi 2,09 ve 1,56\'ya indiriyor.');
}

// ---------- 7 · primitifler (doğrulama) ----------
{
  const AIL = [['taban', 'K1 (bugünkü kural)', R.k1], ['D2', 'CFAR (zaman + kesit)', R.uc], ['D3', 'M-of-N onayı', R.uc], ['D4', 'Wald SPRT', R.uc], ['D5', 'Gizli Markov rejimi', R.uc], ['D6', 'Uyumlu süzgeç', R.uc], ['D7', 'Hawkes dal oranı', R.uc], ['D8', 'Pencere uzunluğu (belirsizlik)', R.uc], ['D10', 'Primitif birleşimleri', R.uc], ['D9', 'Puan modelleri (en iyisi: taban model)', R.aday]];
  const W = 1240; let g = '';
  ['Z', 'V'].forEach((p, pi) => {
    const x0 = 290 + pi * 480, y0 = 110, enb = 5.5, w = 330, X = (v) => x0 + (v / enb) * w; g += yaz(x0, y0 - 12, (p === 'Z' ? 'Zincir üstü' : 'Vadeli') + ` · doğrulama · taban ${yz(DN[p].tabanDog.y, 2)}`, { b: 13, k: 1 });
    g += AIL.map((_, j) => cizgi(X(1), y0 + 4 + j * 34, X(1), y0 + 28 + j * 34, R.metin2, 1.5, 1)).join('') + yaz(X(1), y0 + AIL.length * 34 + 14, 'taban 1×', { b: 11, r: R.metin2, a: 'middle' }) + cizgi(X(0), y0, X(0), y0 + AIL.length * 34, R.gri);
    AIL.forEach(([gr, ad, renk], j) => { const K = DN[p].kurallar.filter((r) => r.grup === gr && r.dog.n >= 40).sort((a, b) => b.dog.kat - a.dog.kat)[0], y = y0 + 8 + j * 34; if (!pi) g += yaz(24, y + 13, ad, { b: 12 }); if (!K) return; g += kutu(X(0), y, X(K.dog.kat) - X(0), 16, renk, 3) + yaz(X(K.dog.kat) + 6, y + 12.5, `${kt(K.dog.kat)} · bıçak ${yz(K.dog.dd, 0)}`, { b: 12 }) + yaz(X(0) + 2, y + 29, K.ad.slice(0, 44) + ` · n=${K.dog.n}`, { b: 10, r: R.metin2 }); });
  });
  kaydet('07_primitifler_dogrulama', W, 110 + AIL.length * 34 + 60, 'Radar primitifleri tek başına ne kattı? (doğrulama, 2026-01 → 05)', 'Her aileden doğrulamada en yüksek ×2 isabetini veren kural (en az 40 sinyal). "En iyisini seçmek" iyimserdir; buna rağmen primitifler K1\'i belirgin geçemedi.', g, 'Kaynak: sonuc/deney_Z.json, deney_V.json (406 deneme). Küçük yazı: kuralın adı ve doğrulamadaki sinyal sayısı.');
}

// ---------- 8 · dönemler arası kararlılık ----------
{
  const W = 1240, ph = 240; let g = '';
  ['Z', 'V'].forEach((p, pi) => {
    const S = SV[p], x0 = 90 + pi * 600, y0 = 120, enb = 9, Y = (v) => y0 + ph - (Math.min(v, enb) / enb) * ph, D = [['Öğrenme', 'ogr', 0], ['Doğrulama', 'dog', 0], ['İkinci bakış', 'iki', 0], ['Görülmemiş coin', 'sonra', 1], ['Taze dönem', 'taze', null]];
    const L = p === 'Z' ? [['K1', { K: K1 }, R.k1], ['Aday 3', AD.Z3, R.aday]] : [['K1', { K: K1 }, R.k1], ['Aday', AD.V, R.uc], ['Aday 3', AD.V3, R.aday]];
    g += yaz(x0 - 50, y0 - 22, p === 'Z' ? 'Zincir üstü Alpha' : 'Vadelisi olan Alpha', { b: 14, k: 1 });
    for (const v of [0, 2, 4, 6, 8]) g += cizgi(x0, Y(v), x0 + 500, Y(v)) + yaz(x0 - 8, Y(v) + 4, v + '×', { b: 11, r: R.metin2, a: 'end' });
    g += cizgi(x0, Y(1), x0 + 500, Y(1), R.metin2, 1.5, 1);
    D.forEach(([dad, don, ay], j) => {
      const m = maske(S, don, ay), tb = taban(S, m), gx = x0 + 20 + j * 100; g += yaz(gx + 30, y0 + ph + 18, dad, { b: 11, r: R.metin2, a: 'middle' }) + yaz(gx + 30, y0 + ph + 34, 'taban ' + yz(tb.y), { b: 10, r: R.metin2, a: 'middle' });
      L.forEach(([lad, A, renk], q) => { const I = sinyaller(S, kosulYap(S, A.K), m), yy = I.reduce((s, i) => s + S.kol.y[i], 0) / I.length / tb.y, bx = gx + q * (L.length === 2 ? 30 : 22), bw = L.length === 2 ? 24 : 18; if (!I.length) return; g += kutu(bx, Y(yy), bw, Y(0) - Y(yy), renk, 3) + yaz(bx + bw / 2, Y(yy) - 5, yy.toFixed(1).replace('.', ','), { b: 10, a: 'middle' }) + yaz(bx + bw / 2, Y(0) - 4, String(I.length), { b: 9, r: R.yuzey, a: 'middle' }); });
    });
    g += lejantYatay(x0, y0 + ph + 60, L.map(([a, , r]) => [a, r]));
  });
  kaydet('08_donemler', W, 470, 'Kural dönemden döneme tutuyor mu? (×2 isabeti ÷ o dönemin tabanı)', 'Çubuk üstü: tabanın katı. Çubuk içi: sinyal sayısı. Öğrenme ≤ 2025-12 · doğrulama 2026-01→05 · ikinci bakış 2026-06→11 · görülmemiş coin 2026-01→ · taze 2026-11-16→.', g, 'Modeller öğrenme döneminde eğitildi; oradaki değer iyimserdir. Taze dönem 4 haftadır, etiketlerin çoğu kapanmamıştır: tek başına hüküm taşımaz.');
}

// ---------- 9 · radar ekranı: saat × coin ısı haritası ----------
{
  const S = SV.Z, k = S.kol, pu = PU.Z.Z3, mO = maske(S, 'ogr', 0), E = [0.5, 0.8, 0.95, 0.99].map((q) => yuzdelik(pu, mO, q)), sinif = (v) => { let s = 0; for (const e of E) if (v >= e) s++; return s + 1; };
  const m = maske(S, 'sonra', 1), I = sinyaller(S, kosulYap(S, AD.Z3.K), m), isb = I.filter((i) => k.y[i] === 1 && k.ates[i] >= 24).sort((a, b) => k.kat[b] - k.kat[a]);
  const sec = [isb[0], isb.find((i) => k.coin[i] !== k.coin[isb[0]] && Math.abs(k.t[i] - k.t[isb[0]]) > 24 * 30)].filter((x) => x != null);
  sec.forEach((hi, no) => {
    const tS = k.t[hi], a = tS - 240, b = tS + 168, nS = b - a + 1, hc = k.coin[hi], C = new Map();
    for (let i = 0; i < S.n; i++) if (S.ayri[i] && k.t[i] >= a && k.t[i] <= b) { let c = C.get(k.coin[i]); if (!c) C.set(k.coin[i], (c = { h: new Uint8Array(nS), enb: -Infinity })); c.h[k.t[i] - a] = sinif(pu[i]); if (k.t[i] <= tS && pu[i] > c.enb) c.enb = pu[i]; }
    const sat = [...C.entries()].sort((x, y) => (x[0] === hc ? -1 : y[0] === hc ? 1 : y[1].enb - x[1].enb)).slice(0, 36), sgn = new Map(); for (const i of sinyaller(S, kosulYap(S, AD.Z3.K), maske(S, 'sonra', 1))) if (k.t[i] >= a && k.t[i] <= b) { if (!sgn.has(k.coin[i])) sgn.set(k.coin[i], []); sgn.get(k.coin[i]).push(i); }
    const W = 1240, x0 = 110, cw = (W - x0 - 150) / nS, ch = 13, yF = 96, fh = 120, y0 = yF + fh + 54; let g = '';
    // üst: hedef coinin fiyatı (sinyal anı = 1)
    const D = coinOku(S.coinler[hc]), f = []; let c0 = null; for (let j = 0; j < D.say; j++) { const th = (D.t[j] - T0) / 3600; if (th >= a && th <= b) { f.push([th, D.c[j]]); if (th === tS) c0 = D.c[j]; } }
    if (f.length && c0) { const enb = Math.max(2.2, ...f.map((x) => x[1] / c0)), X = (t) => x0 + (t - a + 0.5) * cw, Y = (v) => yF + fh - (v / enb) * fh; for (const v of [1, 2]) g += cizgi(x0, Y(v), x0 + nS * cw, Y(v), v === 2 ? R.metin2 : R.acikGri, v === 2 ? 1.5 : 1, v === 2) + yaz(x0 - 8, Y(v) + 4, v + '×', { b: 11, r: R.metin2, a: 'end' }); g += yol(f.map((x) => [X(x[0]), Y(x[1] / c0)]), R.metin) + yaz(x0, yF - 8, `${S.coinler[hc].ad} fiyatı (sinyal anındaki kapanış = 1×)`, { b: 12, k: 1 }) + yaz(x0 + nS * cw + 6, Y(2) + 4, '×2 hedefi', { b: 11, r: R.metin2 }); }
    g += yaz(x0, y0 - 26, 'Radar ekranı: görülmemiş coinler × saat · renk = taban model puanının öğrenme dönemindeki yüzdelik dilimi', { b: 12, k: 1 });
    sat.forEach(([ci, c], r) => {
      const y = y0 + r * ch; g += yaz(x0 - 8, y + 10, S.coinler[ci].ad.slice(0, 11), { b: 10, a: 'end', k: ci === hc ? 1 : 0, r: ci === hc ? R.metin : R.metin2 });
      let j = 0; while (j < nS) { const v = c.h[j]; let e = j; while (e < nS && c.h[e] === v) e++; if (v) g += kutu(x0 + j * cw, y, (e - j) * cw + 0.3, ch - 2, SIRA[v]); j = e; }
      for (const i of sgn.get(ci) || []) g += nokta(x0 + (k.t[i] - a + 0.5) * cw, y + (ch - 2) / 2, 4.5, k.y[i] ? R.aday : R.metin);
    });
    const yb = y0 + sat.length * ch, xs = x0 + (tS - a + 0.5) * cw; g += cizgi(xs, yF, xs, yb, R.aday, 1.5) + yaz(xs + 5, yF + 12, 'sinyal', { b: 11 });
    if (isFinite(k.ates[hi]) && k.ates[hi] <= b - tS) { const xa = x0 + (tS + k.ates[hi] - a + 0.5) * cw; g += cizgi(xa, yF, xa, yb, R.metin2, 1.5, 1) + yaz(xa + 5, yF + 26, `×2'ye ulaştı (+${k.ates[hi]} saat)`, { b: 11 }); }
    for (let d = -10; d <= 7; d += 2) { const x = x0 + (tS + d * 24 - a + 0.5) * cw; g += cizgi(x, yb, x, yb + 4, R.gri) + yaz(x, yb + 17, (d > 0 ? '+' : '') + d + ' g', { b: 10, r: R.metin2, a: 'middle' }); }
    const lx = W - 136; g += yaz(lx, y0 + 4, 'Puan dilimi', { b: 11, k: 1 }); ['alt %50', '%50–80', '%80–95', '%95–99', 'üst %1 (eşik)'].forEach((ad, j) => { g += kutu(lx, y0 + 14 + j * 18, 14, 12, SIRA[j + 1]) + yaz(lx + 20, y0 + 24 + j * 18, ad, { b: 11 }); });
    g += nokta(lx + 7, y0 + 122, 4.5, R.aday) + yaz(lx + 20, y0 + 126, 'sinyal → ×2', { b: 11 }) + nokta(lx + 7, y0 + 142, 4.5, R.metin) + yaz(lx + 20, y0 + 146, 'sinyal → ×2 yok', { b: 11 }) + yaz(lx, y0 + 170, 'Boş hücre: coin o', { b: 10, r: R.metin2 }) + yaz(lx, y0 + 183, 'saatte "dipte', { b: 10, r: R.metin2 }) + yaz(lx, y0 + 196, 'bekleyen" değil.', { b: 10, r: R.metin2 });
    const tar = new Date((tS * 3600 + T0) * 1000).toISOString().slice(0, 16).replace('T', ' ');
    kaydet(`09_radar_ekrani_${no + 1}`, W, yb + 50, `Örnek ${no + 1}: ${S.coinler[hc].ad} · sinyal ${tar} UTC · 14 günde en yüksek ${kt(k.kat[hi])}`, 'Seçilmiş BAŞARILI örnek (kanıt değil, iz görseli). Satırlar: sinyal anına kadarki en yüksek puana göre sıralı ilk 36 görülmemiş coin; en üstte sinyali veren coin.', g, 'Aynı ekrandaki siyah noktalar yanlış alarmlardır (sinyal verdi, 14 günde ×2 olmadı). Zaman ekseni: sinyale göre gün.');
  });
}

// ---------- 10 · günlük hacim alt sınırı (sınav sonrası betimleme) ----------
{
  const HT = oku('hacim_tabani.json'), W = 1240, ph = 220; let g = ''; const ALT = [0, 1e3, 1e4, 1e5], AAD = ['hepsi', '≥ 1 bin $', '≥ 10 bin $', '≥ 100 bin $'];
  [['S-A görülmemiş', 'Görülmemiş coinler (2026-01 →)'], ['doğrulama', 'Doğrulama (2026-01 → 05)'], ['S-C ikinci bakış', 'İkinci bakış (2026-06 → 11)']].forEach(([kume, kad], pi) => {
    const x0 = 80 + pi * 390, y0 = 130, enb = 0.25, enk = -0.35, Y = (v) => y0 + ph - ((Math.max(enk, Math.min(enb, v)) - enk) / (enb - enk)) * ph; g += yaz(x0 - 40, y0 - 24, kad, { b: 13, k: 1 });
    for (const v of [-0.3, -0.2, -0.1, 0, 0.1, 0.2]) g += cizgi(x0, Y(v), x0 + 330, Y(v), v === 0 ? R.gri : R.acikGri) + (pi ? '' : yaz(x0 - 8, Y(v) + 4, yz(v, 0), { b: 11, r: R.metin2, a: 'end' }));
    ALT.forEach((alt, j) => {
      const gx = x0 + 14 + j * 80; g += yaz(gx + 27, y0 + ph + 18, AAD[j], { b: 11, r: R.metin2, a: 'middle' });
      [['K1', R.k1], ['ADAY3', R.aday]].forEach(([rol, renk], q) => { const o = HT.satir.find((r) => r.alt === alt && r.kume === kume && r.rol === rol), bx = gx + q * 30; if (!o || !o.n) return; const top = Math.min(Y(o.E), Y(0)); g += kutu(bx, top, 24, Math.abs(Y(o.E) - Y(0)), renk, 3) + yaz(bx + 12, o.E >= 0 ? top - 5 : Y(o.E) + 13, yz(o.E, 0), { b: 10, a: 'middle' }) + yaz(bx + 12, y0 + ph + 34, 'n=' + o.n, { b: 9, r: R.metin2, a: 'middle' }); });
    });
  });
  g += lejantYatay(80, 430, [['K1', R.k1], ['Aday 3', R.aday]]);
  kaydet('10_hacim_alt_siniri', W, 480, 'Kazanç hangi coinlerden geliyor? Günlük hacim alt sınırına göre E işlemi', `Zincir üstü Alpha. Yatay: coinin o saatte bilinen 30 günlük günlük hacim medyanı için alt sınır. Evrenin yarısında bu değer ${HT.yuzdelik[0.5]} $'ın altında; dörtte üçünde ${HT.yuzdelik[0.75]} $'ın altında.`, g, 'Sınav sonrası betimleme (seçimde kullanılmadı). Günde 10 bin $ üstü işlem gören coinlerde üç kümede de kâr yok ya da örnek çok küçük: kâğıttaki kazanç alınamayacak kadar sığ coinlerde.');
}

// ---------- PNG ----------
if (process.argv[2] === 'png') {
  const { createRequire } = await import('node:module'), { chromium } = createRequire(import.meta.url)('playwright'), t = await chromium.launch(), s = await t.newPage({ deviceScaleFactor: 2 });
  for (const ad of CIKTI) { const svg = readFileSync(join(GK, ad + '.svg'), 'utf8'), [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/); await s.setViewportSize({ width: +w, height: +h }); await s.setContent(`<body style="margin:0">${svg}</body>`); await s.screenshot({ path: join(GK, ad + '.png') }); unlinkSync(join(GK, ad + '.svg')); }
  await t.close();
}
console.log(CIKTI.map((a) => 'gorseller/' + a).join('\n'));
