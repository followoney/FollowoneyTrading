// GELİŞTİRME (BTC, 3 yıl) — strateji2 sonuçlarına BAKILARAK türetilen hipotezlerin ön taraması. KANIT DEĞİL:
// bu veri seçimde kullanıldı. Kanıt için seçilenler ETH ve SOL'da (hiç bakılmamış) sınanır: replay/sinama_eth_sol.mjs
//   uyumsuz  : 1H ve 4H trendi İKİSİ BİRDEN işlem yönünde DEĞİL (strateji2'de "uyum" 12/12 kombinasyonda en kötüydü)
//   duzeltme : 4H trend işlem yönünde, 1H trendi değil (1H düzeltmede — kullanıcının "fraktal düzeltme" tarifi)
//   risk40   : en küçük risk 40 bp (maliyet ≈ riskin %20'si; strateji2'de dar stoplar maliyete gidiyordu)
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat } from './veri3.mjs';

const { mtfKurulum } = motoruYukle();
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
export const FILTRE2 = {
  yok: null,
  uyumsuz: (x) => !(x.trendler['1H'] === x.yon && x.trendler['4H'] === x.yon),
  duzeltme: (x) => x.trendler['4H'] === x.yon && x.trendler['1H'] !== x.yon
};
export function calistir(T, giris, hedef, fl, minRiskBp) {
  return mtfKurulum({ b5: T.b5, b15: T.b15, b30: T.b30, poi: [{ bars: T.b60, sec: 3600, ad: '1H' }, { bars: T.b240, sec: 14400, ad: '4H' }] },
    { choch: 'son', poiTur: 'OB', giris, hedef, minRiskBp, filtre: FILTRE2[fl] || undefined }).islemler;
}
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
if (process.argv[1] && process.argv[1].endsWith('gelistirme_btc.mjs')) {
  const D = veri3({ bas: Y[0], son: Y[3] });
  const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
  for (const giris of ['0.5', '0.618']) for (const hedef of ['2R', 'kismi']) for (const r of [20, 40]) for (const fl of Object.keys(FILTRE2)) {
    const tr = calistir(T, giris, hedef, fl, r), s = istat(tr);
    const yy = [0, 1, 2].map((k) => istat(tr.filter((x) => x.t >= Y[k] && x.t < Y[k + 1])));
    console.log(`${giris.padEnd(5)} ${hedef.padEnd(5)} risk≥${r} ${fl.padEnd(8)} | n ${String(s.n).padStart(3)} ${f(s.ort)} t ${f(s.t, 2)} | ${yy.map((q) => f(q.ort) + ' (' + q.n + ')').join('  ')}`);
  }
}
