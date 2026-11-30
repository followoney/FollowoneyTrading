// BAĞIMSIZ SINAMA — ETHUSDT ve SOLUSDT vadeli, 3 yıl (2023-11 .. 2026-10), Binance resmî arşivi 1m.
// ÖNCEDEN KAYIT (2026-11-22): aşağıdaki 4 hipotez ETH / SOL verisi İNDİRİLMEDEN ve hiç bakılmadan sabitlendi.
// Kaynakları: BTC 3 yıl strateji2 (84 varyant) + gelistirme_btc (24 varyant) — yani BTC'de seçildiler, BTC kanıt sayılmaz.
//   H0  0.618 giriş · 2R · stop ≥ 20 bp · filtre yok        (asıl strateji, tekrar üretilebilir mi?)
//   H1  0.5 giriş · kısmi kâr · stop ≥ 40 bp · düzeltme     (BTC geliştirmede en iyi; 3 yılın üçünde de artı)
//   H2  0.618 giriş · 2R · stop ≥ 20 bp · uyumsuz
//   H3  0.5 giriş · kısmi kâr · stop ≥ 20 bp · uyumsuz
//   düzeltme = 4H trend işlem yönünde, 1H değil; uyumsuz = 1H ve 4H ikisi birden işlem yönünde değil.
// BAŞARI ÖLÇÜTÜ (önceden): bir hipotez "tutar" ⇔ ETH VE SOL ikisinde de ortalama R > 0 VE birleşik t > 2,5
//   (4 hipotez × 2 sembol = 8 sınama için Bonferroni tek yönlü %5 ≈ 2,5). Maliyet BTC ile aynı (OKX VIP0).
// Kullanım: node --max-old-space-size=6144 replay/sinama_eth_sol.mjs
import { writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar, istat } from './veri3.mjs';
import { calistir } from './gelistirme_btc.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const H = [
  { ad: 'H0', giris: '0.618', hedef: '2R', risk: 20, fl: 'yok' },
  { ad: 'H1', giris: '0.5', hedef: 'kismi', risk: 40, fl: 'duzeltme' },
  { ad: 'H2', giris: '0.618', hedef: '2R', risk: 20, fl: 'uyumsuz' },
  { ad: 'H3', giris: '0.5', hedef: 'kismi', risk: 20, fl: 'uyumsuz' }
];
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
const sonuc = {};
for (const S of ['ETHUSDT', 'SOLUSDT']) {
  const dir = join(KOK, 'data', 'history', 'sembol', S);
  if (!existsSync(join(dir, 'klines'))) { console.error('Önce: node replay/akis_indir.mjs --gun 1100 --sembol ' + S + ' --yalniz-mum'); process.exit(1); }
  const D = veri3({ bas: Y[0], son: Y[3], dir });
  const T = { b5: mumlar(D, 5), b15: mumlar(D, 15), b30: mumlar(D, 30), b60: mumlar(D, 60), b240: mumlar(D, 240) };
  console.log(`\n${S}: ${new Date(T.b5[0].t * 1000).toISOString().slice(0, 10)} .. ${new Date(T.b5.at(-1).t * 1000).toISOString().slice(0, 10)}`);
  for (const h of H) {
    const tr = calistir(T, h.giris, h.hedef, h.fl, h.risk), s = istat(tr);
    const yy = [0, 1, 2].map((k) => istat(tr.filter((x) => x.t >= Y[k] && x.t < Y[k + 1])));
    (sonuc[h.ad] = sonuc[h.ad] || {})[S] = tr.map((x) => ({ t: x.t, R: x.R, riskBp: x.riskBp, tur: x.tur, yon: x.yon }));
    console.log(`  ${h.ad} ${h.giris} ${h.hedef} ≥${h.risk}bp ${h.fl.padEnd(8)} | n ${String(s.n).padStart(3)} ortR ${f(s.ort)} t ${f(s.t, 2)} isabet ${(100 * s.isabet || 0).toFixed(0)}% riskOrt ${(tr.reduce((q, x) => q + x.riskBp, 0) / Math.max(1, tr.length)).toFixed(0)}bp | yıllar ${yy.map((q) => f(q.ort) + ' (' + q.n + ')').join('  ')}`);
  }
}
console.log('\nKARAR (önceden kayıtlı ölçüt: ETH ve SOL ikisinde ortR > 0 ve birleşik t > 2,5):');
const karar = {};
for (const h of H) {
  const e = istat(sonuc[h.ad].ETHUSDT), s = istat(sonuc[h.ad].SOLUSDT), b = istat([...sonuc[h.ad].ETHUSDT, ...sonuc[h.ad].SOLUSDT]);
  const tutar = e.ort > 0 && s.ort > 0 && b.t > 2.5;
  karar[h.ad] = { eth: e, sol: s, birlesik: b, tutar };
  console.log(`  ${h.ad}: ETH ${f(e.ort)} (${e.n})  SOL ${f(s.ort)} (${s.n})  birleşik ${f(b.ort)} t ${f(b.t, 2)} → ${tutar ? 'TUTTU' : 'tutmadı'}`);
}
writeFileSync(join(KOK, 'data', 'results', 'sinama-eth-sol-latest.json'), JSON.stringify({ uretildi: new Date().toISOString(), hipotezler: H, karar }, null, 1));
