// BALİNA İZİ GRAFİK VERİSİ — grafik örnekleri (en büyük 6 olay + AKE Tem 2026 + EVAA ilk patlama) ve 2 kontrol için,
// dipten 7 gün önce → 3 gün sonra saat saat: fiyat, alış ÷ satış derinliği (%5 ve %1 bandı), birikimli alıcı farkı (CVD) ve
// birikimli büyük işlem farkı (pencerenin ortalama saatlik hacmine bölünmüş), açık pozisyon (başlangıca göre).
// Çıktı: veri/patlama/balina_grafik.json. Kullanım: node arastirma/patlama/balina_grafik.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK } from '../../tarama/ortak.mjs';
import { okuHam } from '../../tarama/dipten_oz.mjs';
const DK = join(KOK, 'derinlik'), O = JSON.parse(readFileSync(join(DK, '_ornek.json'), 'utf8'));
const vakalar = [...O.grafik.map((x) => ({ ...x, tur: 'olay' })), ...O.kont.slice(0, 2).map((x) => ({ ...x, tur: 'kontrol' }))];
const OUT = [];
for (const v of vakalar) {
  const f = join(DK, v.s + '.json'); if (!existsSync(f)) continue; const H = JSON.parse(readFileSync(f, 'utf8')).h, D = okuHam(v.s); if (!D) continue;
  const fy = new Map(); for (let i = 0; i < D.say; i++) fy.set(D.t[i], D.c[i]);
  const son = v.tur === 'olay' ? 72 : 0, S = []; let hacim = 0, nH = 0;
  for (let k = -168; k <= son; k++) { const t = v.t + k * 3600, r = H[t]; if (r) { hacim += r[8] + r[9]; nH++; } }
  const birim = hacim / Math.max(1, nH); let cvd = 0, buyuk = 0, oi0 = NaN;
  for (let k = -168; k <= son; k++) {
    const t = v.t + k * 3600, r = H[t], p = fy.get(t); if (!r || !p) { S.push([k, p || null, null, null, null, null, null]); continue; }
    cvd += (r[8] - r[9]) / birim; buyuk += (r[11] - r[12]) / birim; if (!isFinite(oi0) && isFinite(r[15]) && r[15] > 0) oi0 = r[15];
    S.push([k, p, r[7] > 0 ? r[3] / r[7] : null, r[5] > 0 ? r[1] / r[5] : null, +cvd.toFixed(3), +buyuk.toFixed(3), isFinite(r[15]) && oi0 > 0 ? +(r[15] / oi0).toFixed(4) : null]);
  }
  OUT.push({ s: v.s, t: v.t, kat: v.kat, tur: v.tur, alan: ['saat', 'fiyat', 'derinlik5', 'derinlik1', 'cvd', 'buyukNet', 'oi'], S });
}
writeFileSync(join(KOK, 'balina_grafik.json'), JSON.stringify(OUT));
console.log(OUT.map((o) => `${o.s} ${o.tur} ${new Date(o.t * 1000).toISOString().slice(0, 10)} ×${o.kat.toFixed(1)} · ${o.S.filter((x) => x[2] !== null).length} saat dolu`).join('\n'));
