// OLAY İNCELEMESİ — EVAA ve FIGHT (ya da verilen kontratlar) için doğrulanabilir inceleme.
// Nesnel noktalar (son 30 günün en yüksek fiyatına göre): Z = zirve saati; D = Z'den önceki 14 gün içindeki en düşük KAPANIŞ;
// A (başlangıç) = D'den sonra kapanışın ilk kez ≥ 1,2 × D kapanışı olduğu saat.
// 1) A'dan 1 / 6 / 24 / 168 saat önce izler: fiyat, hacim (30 gün normuna), işlem sayısı, agresif alıcı payı (vadeli, gerçek yön),
//    fonlama, Alpha zincir üstü hacim ve işlem sayısı (yön yok), varsa emir defteri derinlik oranı, alıcı farkı, büyük işlem farkı, açık pozisyon.
// 2) Her tarayıcının bu coini İLK yakaladığı saat (A − 14 gün → Z): A'ya göre ne kadar önce, o anda yükselişin (log) yüzde kaçı olmuştu,
//    o fiyattan zirveye kaç kat kaldı, sinyalden sonra dibe ne kadar düştü.
// 3) Kontrol: aynı tarayıcı aynı günlerde (ilk sinyal ± 3 gün) başka hangi kontratları yakaladı ve onlar 24 saatte / 7 günde ne yaptı.
// Bütün izler o saatin kapanışında bilinenlerdir. Arşivler (emir defteri, işlem) bir gün gecikmeyle yayımlanır: canlıda REST/WebSocket gerekir.
// Kullanım: node arastirma/patlama/olay_incele.mjs [EVAAUSDT FIGHTUSDT]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KOK, liste, oku, hesapla, btcHarita, isiHazirla } from '../../tarama/ortak.mjs';
import { puanla } from '../../tarama/puan_oz.mjs';
import { okuHam, uc, diptenBaglam, diptenSatirlar, diptenPuan } from '../../tarama/dipten_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), SAAT = 3600;
const V2 = JSON.parse(readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v2.json'), 'utf8')).model, M2 = { AD: V2.AD, mu: V2.mu, sd: V2.sd, w: V2.w1 }, V3 = JSON.parse(readFileSync(join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v3.json'), 'utf8')).model;
const KOMBO = { K1: (x) => x.alpha === 1 && x.tepe90 <= 0.25 && x.lv3g >= Math.log(1.5), K2: (x) => x.alpha === 1 && x.r30 <= -0.3 && x.lv3g >= Math.log(1.5), K3: (x) => x.alpha === 1 && x.tepe90 <= 0.25 && x.oyn >= 1.0 };
const HEDEF = process.argv.slice(2).length ? process.argv.slice(2) : ['EVAAUSDT', 'FIGHTUSDT'];
const L = liste(), META = new Map(L.map((m) => [m.s, m])), B = diptenBaglam(L), BTC = btcHarita(), ISI = isiHazirla(false);
const AL = existsSync(join(KOK, '..', 'alpha', 'liste.json')) ? JSON.parse(readFileSync(join(KOK, '..', 'alpha', 'liste.json'), 'utf8')) : [];
const alphaOku = (s) => { const a = AL.find((x) => x.s.toUpperCase() === s.replace(/USDT$/, '').toUpperCase()); if (!a) return null; const f = join(KOK, '..', 'alpha', `${a.id}_1h.bin`); if (!existsSync(f)) return null; const b = readFileSync(f), n = Math.floor(b.length / 64), F = new Float64Array(b.buffer, b.byteOffset, n * 8), M = new Map(); for (let i = 0; i < n; i++) M.set(F[i * 8], [F[i * 8 + 4], F[i * 8 + 5], F[i * 8 + 6]]); return { id: a.id, M }; };
const derinlik = (s) => { const f = join(KOK, 'derinlik', s + '.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).h : null; };
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

/** bir kontratın penceredeki bütün saatleri için tarayıcı kararları: Map(t → {K1..K3, A1..A4, P1..P4, B1, B2}) */
function taramalar(s, D, bas, son) {
  const m = META.get(s), R = new Map(), al = (t) => R.get(t) || (R.set(t, {}), R.get(t));
  diptenSatirlar(m, D, B, (i, x) => { const r = al(D.t[i]), p = diptenPuan(V3, x); for (const k in KOMBO) if (KOMBO[k](x)) r[k] = 1; [['A1', '0.95'], ['A2', '0.99'], ['A3', '0.995'], ['A4', '0.999']].forEach(([k, q]) => { if (p >= V3.esik[q]) r[k] = 1; }); }, (t) => t >= bas && t <= son);
  const Dv = oku(s); if (Dv) for (const x of hesapla(Dv, m, BTC, ISI)) {
    if (x.t < bas || x.t > son) continue; const r = al(x.t);
    if ((x.alpha === 1 || x.yas < 250) && x.vk3 >= 2) { const p = puanla(M2, x); [['P1', '0.8'], ['P2', '0.95'], ['P3', '0.99'], ['P4', '0.995']].forEach(([k, q]) => { if (p >= V2.esik1[q]) r[k] = 1; }); }
    if (x.vk3 >= 5) r.B1 = 1;                         // temel: hacim patlaması (3 saatlik hacim ≥ 5 × norm)
    if (x.r24 >= 0.15 && x.vk24 >= 2) r.B2 = 1;       // temel: momentum (24 saatte ≥ +%15 ve hacim ≥ 2 kat)
  }
  return R;
}
const AD = { K1: 'K1 Uyanan Alpha', K2: 'K2 Çöküşe para girişi', K3: 'K3 Derin Alpha uyanışı', A1: 'Dipten A1 (üst %5)', A2: 'Dipten A2 (üst %1)', A3: 'Dipten A3 (üst %0,5)', A4: 'Dipten A4 (üst %0,1)', P1: 'Ateşleme P1', P2: 'Ateşleme P2', P3: 'Ateşleme P3', P4: 'Ateşleme P4', B1: 'Temel: hacim patlaması', B2: 'Temel: momentum' };
const RAPOR = [], JS = [];
for (const s of HEDEF) {
  const D = okuHam(s); if (!D) { RAPOR.push(s + ': veri yok'); continue; }
  const N = D.say; let z = N - 1; for (let i = N - 720; i < N; i++) if (D.h[i] > D.h[z]) z = i;
  let d = z; for (let i = Math.max(0, z - 336); i <= z; i++) if (D.c[i] < D.c[d]) d = i;
  let a = -1; for (let i = d + 1; i <= z; i++) if (D.c[i] >= 1.2 * D.c[d]) { a = i; break; }
  const tA = D.t[a], tD = D.t[d], tZ = D.t[z], cD = D.c[d], hZ = D.h[z], ALP = alphaOku(s), DR = derinlik(s);
  // 30 gün normu (önceki 30 tam gün medyanı) — hacim ve işlem sayısı
  const norm = (i, arr) => { const g = Math.floor(D.t[i] / 86400), gun = new Map(); for (let k = i; k >= 0 && D.t[k] >= (g - 30) * 86400; k--) { const gg = Math.floor(D.t[k] / 86400); if (gg >= g) continue; gun.set(gg, (gun.get(gg) || 0) + arr[k]); } return md([...gun.values()]) / 24; };
  const pen = (i, w) => { let v = 0, n = 0, al = 0; for (let k = i - w + 1; k <= i; k++) { v += D.v[k]; n += D.n[k]; al += D.a[k]; } return { v: v / w, n: n / w, al: al / Math.max(1e-9, v) }; };
  const izler = (i) => {
    const t = D.t[i], o = { fiyat: D.c[i] / cD - 1 };
    for (const [ad, w] of [['1s', 1], ['6s', 6], ['24s', 24], ['7g', 168]]) { const p = pen(i, w), nv = norm(i, D.v), nn = norm(i, D.n); o['hacim' + ad] = p.v / nv; o['islem' + ad] = p.n / nn; o['alici' + ad] = p.al; o['getiri' + ad] = D.c[i] / D.c[i - w] - 1;
      if (ALP) { let av = 0, an = 0, k2 = 0; for (let k = 0; k < w; k++) { const r = ALP.M.get(t - k * SAAT); if (r) { av += r[1]; an += r[2]; k2++; } } o['alphaHacim' + ad] = k2 ? av / k2 : NaN; o['alphaIslem' + ad] = k2 ? an / k2 : NaN; o['alphaPay' + ad] = k2 ? (av / k2) / (av / k2 + p.v) : NaN; }
      if (DR) { let b5 = 0, a5 = 0, al = 0, st = 0, ba = 0, bs = 0, nb = 0, ni = 0; for (let k = 0; k < w; k++) { const r = DR[t - k * SAAT]; if (!r) continue; if (isFinite(r[3]) && isFinite(r[7])) { b5 += r[3]; a5 += r[7]; nb++; } if (isFinite(r[8])) { al += r[8]; st += r[9]; ba += r[11]; bs += r[12]; ni++; } } o['derinlik' + ad] = nb ? b5 / a5 : NaN; o['cvd' + ad] = ni ? (al - st) / (al + st) : NaN; o['buyukNet' + ad] = ni ? (ba - bs) / (al + st) : NaN; }
    }
    if (DR) { const oi = (tt) => { for (let q = 0; q < 3; q++) { const r = DR[tt - q * SAAT]; if (r && isFinite(r[15])) return r[15]; } return NaN; }; o.oi24 = oi(t) / oi(t - 86400) - 1; o.oi7g = oi(t) / oi(t - 7 * 86400) - 1; }
    return o;
  };
  const once = {}; for (const [ad, k] of [['A−1s', 1], ['A−6s', 6], ['A−24s', 24], ['A−7g', 168]]) once[ad] = izler(a - k); once['A anı'] = izler(a);
  // tarayıcıların ilk yakalaması
  const R = taramalar(s, D, tA - 14 * 86400, tZ), ilk = {};
  for (const k of Object.keys(AD)) { for (let i = a - 336; i <= z; i++) { const r = R.get(D.t[i]); if (r && r[k]) { ilk[k] = i; break; } } }
  const satir = (k) => { const i = ilk[k]; if (i === undefined) return { k, ad: AD[k], yok: true }; const pay = Math.log(D.c[i] / cD) / Math.log(hZ / cD); let dip = Infinity; for (let q = i; q <= z; q++) dip = Math.min(dip, D.l[q]); return { k, ad: AD[k], t: D.t[i], once: (tA - D.t[i]) / SAAT, fiyat: D.c[i], pay: Math.max(0, pay), kalan: hZ / D.c[i], sonraDus: dip / D.c[i] - 1 }; };
  const TAR = Object.keys(AD).map(satir);
  JS.push({ s, tD, tA, tZ, cD, hZ, alpha: ALP ? ALP.id : null, emirDefteri: !!DR, once, TAR, KONT: {} });
}
// KONTROL: aynı tarayıcı, hedefin ilk sinyalinden ± 3 gün içinde başka hangi kontratları yakaladı (her kontrat tek geçişte hesaplanır)
const PEN = JS.flatMap((o) => o.TAR.filter((x) => !x.yok).map((x) => ({ o, x, bas: x.t - 3 * 86400, son: x.t + 3 * 86400 })));
if (PEN.length) {
  const BAS = Math.min(...PEN.map((p) => p.bas)), SON = Math.max(...PEN.map((p) => p.son));
  for (const p of PEN) p.o.KONT[p.x.k] = p.o.KONT[p.x.k] || [];
  for (const m of L) {
    if (m.durum !== 'TRADING' || HEDEF.includes(m.s)) continue; const Dk = okuHam(m.s); if (!Dk || Dk.t[Dk.say - 1] < BAS) continue;
    const Rk = taramalar(m.s, Dk, BAS, SON), idx = new Map(); for (let i = 0; i < Dk.say; i++) idx.set(Dk.t[i], i);
    for (const p of PEN) {
      let i0 = -1; for (let t = p.bas; t <= p.son; t += SAAT) { const r = Rk.get(t); if (r && r[p.x.k]) { i0 = idx.get(t); break; } }
      if (i0 === undefined || i0 < 0) continue; let u24 = 0, u7 = 0, dd = Infinity; for (let q = i0 + 1; q < Dk.say && q <= i0 + 168; q++) { if (q <= i0 + 24) u24 = Math.max(u24, Dk.h[q]); u7 = Math.max(u7, Dk.h[q]); dd = Math.min(dd, Dk.l[q]); }
      p.o.KONT[p.x.k].push({ s: m.s, t: Dk.t[i0], y24: u24 / Dk.c[i0], y7: u7 / Dk.c[i0], dus: dd / Dk.c[i0] - 1, tamam: i0 + 168 < Dk.say });
    }
  }
}
for (const o of JS) {
  const { s, tD, tA, tZ, cD, hZ, once, TAR, KONT } = o, ALP = o.alpha ? { id: o.alpha } : null, DR = o.emirDefteri;
  RAPOR.push(`\n==== ${s} · dip ${tarih(tD)} (${cD}) · başlangıç ${tarih(tA)} · zirve ${tarih(tZ)} (${hZ}) · ×${(hZ / cD).toFixed(1)} · dipte ${(tA - tD) / SAAT} saat · Alpha ${ALP ? ALP.id : 'yok'} · emir defteri ${DR ? 'var' : 'yok'}`);
  RAPOR.push('Başlangıçtan önce (hacim ve işlem: 30 gün normunun katı; alıcı: agresif alıcı payı; derinlik: %5 alış ÷ satış):');
  const keys = ['getiri24s', 'getiri7g', 'hacim1s', 'hacim6s', 'hacim24s', 'hacim7g', 'islem24s', 'alici6s', 'alici24s', 'alici7g', 'derinlik24s', 'cvd24s', 'buyukNet24s', 'oi24', 'oi7g'];
  RAPOR.push('an        ' + keys.map((k) => k.padStart(11)).join(''));
  for (const [ad, o] of Object.entries(once)) RAPOR.push(ad.padEnd(10) + keys.map((k) => (isFinite(o[k]) ? (+o[k].toPrecision(3)).toString() : '-').padStart(11)).join(''));
  RAPOR.push('Tarayıcıların ilk yakalaması (önce: başlangıçtan kaç saat önce; pay: o anda yükselişin log olarak yüzde kaçı olmuştu):');
  for (const x of TAR) RAPOR.push(x.yok ? `  ${x.ad.padEnd(26)} yakalamadı` : `  ${x.ad.padEnd(26)} ${tarih(x.t)} · ${x.once >= 0 ? x.once.toFixed(0) + ' sa önce' : (-x.once).toFixed(0) + ' sa SONRA'} · fiyat ${x.fiyat.toPrecision(4)} · yükselişin %${(100 * x.pay).toFixed(0)}'i olmuştu · zirveye ×${x.kalan.toFixed(1)} kaldı · sonra en dip ${(100 * x.sonraDus).toFixed(0)}% · kontrol: aynı günlerde ${KONT[x.k].length} kontrat daha, 7 günde ×1,5 olan ${KONT[x.k].filter((c) => c.tamam && c.y7 >= 1.5).length}/${KONT[x.k].filter((c) => c.tamam).length} (7 günü dolan)`);
}
writeFileSync(join(KOK, 'olay_incele.json'), JSON.stringify(JS)); writeFileSync(join(KOK, 'olay_incele.txt'), RAPOR.join('\n') + '\n'); console.log(RAPOR.join('\n'));
