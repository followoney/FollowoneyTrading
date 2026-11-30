// Maliyet analizi (KEŞİF — kanıt değil): seçilen Aile A varyantlarında brüt R, ortalama risk (bp), maliyetin R içindeki payı,
// çıkış türleri ve yön / yıl dağılımı. Kullanım: node --max-old-space-size=6144 replay/maliyet_analizi.mjs "0.618 2R yok" ...
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat } from './veri3.mjs';

const { mtfKurulum } = motoruYukle();
const BP = { limit: 2, hedef: 2, stop: 6 };
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const D = veri3({ bas: Y[0], son: Y[3] });
const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
const P1 = { bars: T.b60, sec: 3600, ad: '1H' }, P4 = { bars: T.b240, sec: 14400, ad: '4H' };
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '-');
const argv = process.argv.slice(2).length ? process.argv.slice(2) : ['0.618 2R'];
for (const a of argv) {
  const [giris, hedef] = a.split(' ');
  const tr = mtfKurulum({ b5: T.b5, b15: T.b15, b30: T.b30, poi: [P1, P4] }, { choch: 'son', poiTur: 'OB', giris, hedef }).islemler;
  // brüt: maliyetsiz R (kısmi kâr ayrıntısı olmadan yaklaşık: giriş 2 bp + çıkış bp geri eklenir)
  const brut = tr.map((x) => ({ ...x, Rb: x.R + (BP.limit + (x.tur.includes('hedef') ? BP.hedef : BP.stop)) / x.riskBp }));
  const s = istat(tr), sb = istat(brut.map((x) => ({ R: x.Rb })));
  const riskOrt = tr.reduce((q, x) => q + x.riskBp, 0) / tr.length;
  const turler = {}; for (const x of tr) turler[x.tur] = (turler[x.tur] || 0) + 1;
  console.log(`\n${giris} ${hedef}: n ${s.n}  net ${f(s.ort)}R  brüt ${f(sb.ort)}R  ortalama risk ${riskOrt.toFixed(0)} bp → maliyet ≈ ${f(s.ort - sb.ort)}R / işlem`);
  console.log('  çıkış türleri', JSON.stringify(turler));
  for (const yon of [1, -1]) { const q = istat(tr.filter((x) => x.yon === yon)); console.log(`  ${yon > 0 ? 'LONG ' : 'SHORT'} n ${q.n} ortR ${f(q.ort)} t ${f(q.t, 2)}`); }
  for (const [lo, hi] of [[20, 35], [35, 50], [50, 80], [80, 1e9]]) { const q = istat(tr.filter((x) => x.riskBp >= lo && x.riskBp < hi)); console.log(`  risk ${String(lo).padStart(2)}–${hi > 1e8 ? '∞' : hi} bp: n ${String(q.n).padStart(3)} net ${f(q.ort)} t ${f(q.t, 2)}`); }
  for (const ad of ['1H', '4H']) { const q = istat(tr.filter((x) => x.poi && x.poi.ad === ad)); console.log(`  POI ${ad}: n ${q.n} ortR ${f(q.ort)} t ${f(q.t, 2)}`); }
}
