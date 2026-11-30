// KULLANICININ NETLEŞTİRİLMİŞ BAR KURALI — "tek mum kararı" (ön kayıt: docs/ON_KAYIT_BARTREND.md, EK 2). Ayar ve yumuşatma yok.
//   Yükseliş: kapanış > önceki dip → sürer (tepe > önceki tepe → güçlü). Kapanış < önceki dip → uyarı;
//   sonraki mum: kapanış > uyarı mumunun dibi VE tepe > uyarıdan önceki mumun tepesi → sürer, değilse düşüşe döner. Düşüş aynası.
// Kullanım: node --max-old-space-size=4096 replay/bar_kurali.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { incele, arsivBar, DOKUZ, dizin } from './bar_trend.mjs';
import { yeniBirikim, katla, raporla } from './ott_yapi.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Dönüş: { st: Int8Array (+1/−1/0), guclu: Uint8Array, uyari: Uint8Array } */
export function barKurali(b) {
  const n = b.length, st = new Int8Array(n), guclu = new Uint8Array(n), uyari = new Uint8Array(n);
  let s = 0, u = -1;
  for (let i = 2; i < n; i++) {
    const x = b[i], p = b[i - 1];
    if (s === 0) { if (x.c > p.h) s = 1; else if (x.c < p.l) s = -1; st[i] = s; continue; }
    if (u >= 0) {
      const w = b[u], once = b[u - 1];
      if (s === 1) s = x.c > w.l && x.h > once.h ? 1 : -1;
      else s = x.c < w.h && x.l < once.l ? -1 : 1;
      u = -1;
    } else if (s === 1) { if (x.c < p.l) u = i; else if (x.h > p.h) guclu[i] = 1; }
    else { if (x.c > p.h) u = i; else if (x.l < p.l) guclu[i] = 1; }
    st[i] = s; uyari[i] = u >= 0 ? 1 : 0;
  }
  return { st, guclu, uyari };
}
function atrDizi(b, n = 14) { const A = new Float64Array(b.length); let a = NaN; for (let i = 0; i < b.length; i++) { const tr = i ? Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c)) : b[i].h - b[i].l; a = isNaN(a) ? tr : a + (tr - a) / Math.min(n, i + 1); A[i] = a; } return A; }

if (process.argv[1] && process.argv[1].endsWith('bar_kurali.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const TF = [5, 15, 60, 240, 1440], dev = {}, sin = {}, gu = {};
  for (const dk of TF) { dev[dk] = yeniBirikim(dk, G0, G1); gu[dk] = { guclu: [[], [], []], normal: [[], [], []], uyariSonrasi: { devam: 0, donus: 0 } }; }
  for (const dk of [60, 240, 1440]) sin[dk] = yeniBirikim(dk, A0, G0);
  let kontrol = null;
  for (const S of DOKUZ) {
    const D = veri3({ bas: G0, son: G1, dir: dizin(S) });
    for (const dk of TF) {
      const b = mumlar(D, dk), r = barKurali(b), A = atrDizi(b);
      katla(dev[dk], incele(b, G0, G1, r.st));
      // güçlü vs normal mumlardan sonra trend yönünde sürüklenme
      for (let i = 20; i + 12 < b.length; i++) {
        if (r.uyari[i - 1] && r.st[i - 1]) gu[dk].uyariSonrasi[r.st[i] === r.st[i - 1] ? 'devam' : 'donus']++; // karar mumu (dönüş dahil)
        const s = r.st[i]; if (!s || r.uyari[i] || r.st[i - 1] !== s || !(A[i] > 0)) continue;
        const g = r.guclu[i] ? gu[dk].guclu : gu[dk].normal;
        [1, 3, 12].forEach((h, k) => g[k].push((s * (b[i + h].c - b[i].c)) / A[i]));
      }
      if (S === 'BTCUSDT' && dk === 60) kontrol = { bars: b.slice(-600).map((x) => [x.t, x.o, x.h, x.l, x.c]), st: Array.from(barKurali(b.slice(-600)).st) };
    }
    for (const dk of [60, 240, 1440]) { const b = arsivBar(S, dk); if (b && b.length > 100) katla(sin[dk], incele(b, A0, G0, barKurali(b).st)); }
    console.error(S, 'bitti');
  }
  writeFileSync(join(KOK, 'data', 'results', 'bar-kurali-kontrol.json'), JSON.stringify(kontrol));
  const sonuc = { gelistirme: {}, sinav: {}, guclu: {} };
  const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN), f = (x) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(3) : '-');
  console.log('=== GELİŞTİRME 2023-11..2026-10 ===');
  for (const dk of TF) sonuc.gelistirme[dk] = raporla(dev[dk], false);
  console.log('=== KESİN SINAV 2020-01..2023-10 ===');
  for (const dk of [60, 240, 1440]) sonuc.sinav[dk] = raporla(sin[dk], true);
  console.log('\n=== GÜÇLÜ TREND MUMLARI: trend yönünde sonraki sürüklenme (ATR), geliştirme ===');
  for (const dk of TF) {
    const G = gu[dk], tf = dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm';
    sonuc.guclu[dk] = { guclu: G.guclu.map(ort), normal: G.normal.map(ort), oran: G.guclu[0].length / (G.guclu[0].length + G.normal[0].length) };
    console.log(` ${tf}: güçlü mum %${(100 * sonuc.guclu[dk].oran).toFixed(0)} | sonra 1 / 3 / 12 mum → güçlü ${G.guclu.map((a) => f(ort(a))).join(' / ')} · normal ${G.normal.map((a) => f(ort(a))).join(' / ')} | uyarı sonrası karar: devam ${G.uyariSonrasi.devam}, dönüş ${G.uyariSonrasi.donus} (%${(100 * G.uyariSonrasi.donus / Math.max(1, G.uyariSonrasi.devam + G.uyariSonrasi.donus)).toFixed(0)} dönüş)`);
  }
  writeFileSync(join(KOK, 'data', 'results', 'bar-kurali-latest.json'), JSON.stringify(sonuc, null, 1));
}
