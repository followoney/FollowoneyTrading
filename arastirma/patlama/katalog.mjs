// SERT YÜKSELİŞ KATALOĞU — bütün kontratlarda (listeden çıkanlar dahil) "dipten ikiye katlanma" olayları. Geriye bakarak (betimleme):
// olay = bir dipten (D) 14 gün içinde en az ×2 tepeye çıkış. Aynı kontratta 30 günden yakın olaylar tek bölüm sayılır.
// Her olay için: dip ve tepe zamanı/fiyatı, kaç kat, kaç günde, ATEŞ anı (dipten sonra fiyatın ilk kez +%20 kapandığı saat), dipte kalma süresi,
// kontratın o andaki yaşı, kontratın İLK sert yükselişi mi, Binance etiketleri ve dipten önceki 30 günün durumu.
// Çıktı: veri/patlama/katalog.json ve katalog.txt. Kullanım: node arastirma/patlama/katalog.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, ALAN, liste } from '../../tarama/ortak.mjs';

const H = 3600, GUN = 86400, W = 336, KAT = 2, AYRI = 30 * 24;
function okuHam(s) {
  const f = join(KOK, `${s}_1h.bin`); if (!existsSync(f)) return null;
  const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)); if (n < 24 * 10) return null;
  const F = new Float64Array(b.buffer, b.byteOffset, n * ALAN), D = { say: n };
  ['t', 'o', 'h', 'l', 'c', 'v', 'n', 'a'].forEach((k, q) => { const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = F[i * ALAN + q]; D[k] = x; });
  return D;
}
function gelecekEnb(x, w) { const n = x.length, r = new Float64Array(n).fill(NaN), q = new Int32Array(n); let a = 0, b = 0; for (let i = n - 1; i >= 0; i--) { const j = i + 1; if (j < n) { while (b > a && x[q[b - 1]] <= x[j]) b--; q[b++] = j; } while (b > a && q[a] > i + w) a++; if (b > a) r[i] = x[q[a]]; } return r; }
function gecmisUc(x, w, buyuk) { const n = x.length, r = new Float64Array(n), q = new Int32Array(n); let a = 0, b = 0; for (let i = 0; i < n; i++) { while (b > a && (buyuk ? x[q[b - 1]] <= x[i] : x[q[b - 1]] >= x[i])) b--; q[b++] = i; while (q[a] <= i - w) a++; r[i] = x[q[a]]; } return r; }
const ETK = (m) => m.etiket.filter((e) => e !== 'Crypto');

const L = liste(), OL = [];
let kontrat = 0;
for (const m of L) {
  const D = okuHam(m.s); if (!D) continue; kontrat++;
  const { t, h, l, c, v } = D, N = D.say, ileri = gelecekEnb(h, W), dus30 = gecmisUc(l, 720, false), yuk90 = gecmisUc(h, 2160, true);
  // ×2 olabilen saatler → ardışık öbekler → öbekteki en düşük kapanış = dip
  const bolum = []; let ob = null;
  for (let i = 0; i < N; i++) {
    const ok = ileri[i] >= KAT * c[i];
    if (ok) { if (ob && i - ob.son <= 24) { ob.son = i; if (c[i] < c[ob.dip]) ob.dip = i; } else { if (ob) bolum.push(ob); ob = { bas: i, son: i, dip: i }; } }
  }
  if (ob) bolum.push(ob);
  const birlesik = []; for (const b of bolum) { const s = birlesik[birlesik.length - 1]; if (s && b.dip - s.dip < AYRI) continue; birlesik.push(b); }
  birlesik.forEach((b, sira) => {
    const i = b.dip, son = Math.min(N - 1, i + W); let tp = i + 1; for (let k = i + 1; k <= son; k++) if (h[k] > h[tp]) tp = k;
    let ates = -1; for (let k = i + 1; k <= son; k++) if (c[k] >= 1.2 * c[i]) { ates = k; break; }
    const gun0 = Math.max(0, i - 720), v30 = [...v.slice(gun0, i + 1)].reduce((a, x) => a + x, 0) / Math.max(1, i + 1 - gun0);
    OL.push({
      s: m.s, etiket: ETK(m), durum: m.durum, sira: sira + 1, ilk: sira === 0,
      dipT: t[i], dip: c[i], tepeT: t[tp], tepe: h[tp], kat: h[tp] / c[i], gunTepe: (t[tp] - t[i]) / GUN,
      atesT: ates >= 0 ? t[ates] : null, dipteSaat: ates >= 0 ? ates - i : null,
      yasGun: (t[i] - m.bas) / GUN, listelemeMi: (t[i] - m.bas) / GUN < 7,
      r30: i >= 720 ? c[i] / c[i - 720] - 1 : NaN, tepe90: c[i] / yuk90[i], dip30: c[i] / dus30[i], hacimUSD30: v30 * 24,
    });
  });
}
OL.sort((a, b) => a.dipT - b.dipT);
writeFileSync(join(KOK, 'katalog.json'), JSON.stringify(OL));
const tarih = (x) => new Date(x * 1000).toISOString().slice(0, 16).replace('T', ' ');
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const S = [`SERT YÜKSELİŞ KATALOĞU · ${kontrat} kontrat · dipten 14 gün içinde ×${KAT} · ${OL.length} olay (aynı kontratta 30 günden yakın olaylar tek)`];
const ilk = OL.filter((o) => o.ilk), list = OL.filter((o) => o.listelemeMi), dip = OL.filter((o) => !o.listelemeMi);
S.push(`İlk sert yükseliş: ${ilk.length} · listelemenin ilk 7 gününde: ${list.length} · listelemeden sonra: ${dip.length}`);
S.push(`Medyan: ×${md(OL.map((o) => o.kat)).toFixed(2)} · dipten tepeye ${md(OL.map((o) => o.gunTepe)).toFixed(1)} gün · dipten ateşe (+%20) ${md(OL.map((o) => o.dipteSaat)).toFixed(0)} saat · dipte 90 günlük zirvenin %${(100 * md(dip.map((o) => o.tepe90))).toFixed(0)}'i`);
const EK = {}; dip.forEach((o) => (o.etiket.length ? o.etiket : ['(etiketsiz)']).forEach((e) => (EK[e] = (EK[e] || 0) + 1)));
S.push('Etiketlere göre (listeleme hariç): ' + Object.entries(EK).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · '));
const AY = {}; dip.forEach((o) => { const k = tarih(o.dipT).slice(0, 7); AY[k] = (AY[k] || 0) + 1; }); S.push('Aylara göre: ' + Object.entries(AY).map(([k, n]) => `${k.slice(2)}:${n}`).join(' '));
S.push('', 'EN SERT 60 (listeleme hariç) · dip tarihi · kontrat · etiket · kat · gün · dipte kaç saat bekledi · yaş · ilk mi · dipte 90g zirvenin %');
for (const o of dip.slice().sort((a, b) => b.kat - a.kat).slice(0, 60)) S.push(`${tarih(o.dipT)}  ${o.s.padEnd(16)} ${o.etiket.join(',').padEnd(22)} ×${o.kat.toFixed(1).padStart(5)} ${o.gunTepe.toFixed(1).padStart(5)}g ${String(o.dipteSaat ?? '-').padStart(4)}s ${o.yasGun.toFixed(0).padStart(4)}g ${o.ilk ? 'İLK' : '   '} %${(100 * o.tepe90).toFixed(0)}`);
writeFileSync(join(KOK, 'katalog.txt'), S.join('\n') + '\n');
console.log(S.slice(0, 6).join('\n'));
