// BALİNA İZİ KEŞFİ — büyük patlamaların (×3+) dibinden önce emir defteri, büyük işlemler, alıcı farkı ve açık pozisyon,
// "dipte bekleyen ama patlamayan" kontrol anlarından farklı mı? Ölçüm anları: dipten 72 saat önce, 24 saat önce, dip anı (yalnız geçmiş pencereler).
// Her iz için: olay ortancası, kontrol ortancası, AUC (rastgele bir olayın rastgele bir kontrolden büyük olma olasılığı; %50 = bilgi yok).
// Kullanım: node arastirma/patlama/derinlik_kesif.mjs   (veri: veri_derinlik.mjs)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from '../../tarama/ortak.mjs';
import { okuHam } from '../../tarama/dipten_oz.mjs';
const DK = join(KOK, 'derinlik'), { olay, kont } = JSON.parse(readFileSync(join(DK, '_ornek.json'), 'utf8'));
const DB = new Map(), db = (s) => { if (!DB.has(s)) { const f = join(DK, s + '.json'); DB.set(s, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).h : null); } return DB.get(s); };
const FY = new Map(), fy = (s) => { if (!FY.has(s)) { const D = okuHam(s), M = new Map(); if (D) for (let i = 0; i < D.say; i++) M.set(D.t[i], D.c[i]); FY.set(s, M); } return FY.get(s); };
// sütunlar: 0 b02, 1 b1, 2 b2, 3 b5, 4 a02, 5 a1, 6 a2, 7 a5, 8 alQ, 9 satQ, 10 n, 11 buyukAlQ, 12 buyukSatQ, 13 buyukAlN, 14 buyukSatN, 15 oiUSD, 16 buyukPoz, 17 alSatOran
const ort = (H, t, w, k) => { let s = 0, n = 0; for (let q = 0; q < w; q++) { const r = H[t - q * 3600]; if (r && isFinite(r[k])) { s += r[k]; n++; } } return n >= w / 3 ? s / n : NaN; };
// işlem alanları (8–14) yalnız işlem dökümü inmiş saatlerde sayılır; pencerenin en az 2/3'ü dolu olmalı
const top = (H, t, w, k) => { let s = 0, n = 0; for (let q = 0; q < w; q++) { const r = H[t - q * 3600]; if (r && isFinite(r[k])) { s += r[k]; n++; } } return n >= (2 * w) / 3 ? s * w / n : NaN; };
const deger = (H, t, k) => { for (let q = 0; q < 3; q++) { const r = H[t - q * 3600]; if (r && isFinite(r[k])) return r[k]; } return NaN; };
function iz(s, A) {
  const H = db(s), F = fy(s); if (!H) return null; const p0 = F.get(A), p72 = F.get(A - 72 * 3600); if (!p0 || !p72) return null;
  const v72 = top(H, A, 72, 8) + top(H, A, 72, 9), v24 = top(H, A, 24, 8) + top(H, A, 24, 9), fiyat72 = p0 / p72 - 1, cvd72 = (top(H, A, 72, 8) - top(H, A, 72, 9)) / v72;
  return {
    'alış/satış derinliği %5': Math.log(ort(H, A, 24, 3) / ort(H, A, 24, 7)),
    'alış/satış derinliği %1': Math.log(ort(H, A, 24, 1) / ort(H, A, 24, 5)),
    'alış duvarı büyümesi %5 (3 gün)': Math.log(ort(H, A, 24, 3) / ort(H, A - 72 * 3600, 24, 3)),
    'satış duvarı büyümesi %5 (3 gün)': Math.log(ort(H, A, 24, 7) / ort(H, A - 72 * 3600, 24, 7)),
    'agresif alıcı payı 24s': top(H, A, 24, 8) / v24, 'agresif alıcı payı 72s': top(H, A, 72, 8) / v72,
    'alıcı farkı (CVD) 72s ÷ hacim': cvd72, 'sessiz toplama (CVD − fiyat) 72s': cvd72 - fiyat72,
    'büyük işlem net 72s ÷ hacim': (top(H, A, 72, 11) - top(H, A, 72, 12)) / v72, 'büyük alım payı 72s': top(H, A, 72, 11) / (top(H, A, 72, 11) + top(H, A, 72, 12)),
    'büyük alım adedi 72s ÷ önceki 72s': Math.log((top(H, A, 72, 13) + 1) / (top(H, A - 72 * 3600, 72, 13) + 1)),
    'açık pozisyon değişimi 72s': deger(H, A, 15) / deger(H, A - 72 * 3600, 15) - 1, 'açık poz. − fiyat 72s': deger(H, A, 15) / deger(H, A - 72 * 3600, 15) - 1 - fiyat72,
    'büyük hesap pozisyon oranı': deger(H, A, 16), 'büyük hesap oranı değişimi 72s': deger(H, A, 16) - deger(H, A - 72 * 3600, 16),
    'hacim 24s ÷ önceki 72s': Math.log(v24 / 24 / ((v72 - v24) / 48)), 'fiyat 72s': fiyat72,
  };
}
const auc = (a, b) => { let s = 0; const B = b.slice().sort((x, y) => x - y); for (const x of a) { let lo = 0, hi = B.length; while (lo < hi) { const q = (lo + hi) >> 1; if (B[q] < x) lo = q + 1; else hi = q; } let e = lo; while (e < B.length && B[e] === x) e++; s += lo + (e - lo) / 2; } return s / (a.length * B.length); };
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const T = [`BALİNA İZİ · ${olay.length} büyük patlama (×3+, dipten) · ${kont.length} dipte bekleyip patlamayan kontrol`];
for (const [ad, k] of [['dipten 72 saat önce', 72], ['dipten 24 saat önce', 24], ['dip anı', 0]]) {
  const O = olay.map((o) => iz(o.s, o.t - k * 3600)).filter(Boolean), K = kont.map((o) => iz(o.s, o.t - k * 3600)).filter(Boolean);
  T.push('', `== ${ad} · olay ${O.length} · kontrol ${K.length}`, 'iz'.padEnd(36) + 'olay md   kontrol md   AUC');
  if (!O.length || !K.length) continue;
  for (const z of Object.keys(O[0])) { const a = O.map((x) => x[z]).filter(isFinite), b = K.map((x) => x[z]).filter(isFinite); if (a.length < 20 || b.length < 20) continue; T.push(`${z.padEnd(36)}${md(a).toPrecision(3).padStart(8)} ${md(b).toPrecision(3).padStart(11)}   ${(100 * auc(a, b)).toFixed(1).padStart(5)}`); }
}
writeFileSync(join(KOK, 'derinlik_kesif.txt'), T.join('\n') + '\n'); console.log(T.join('\n'));
