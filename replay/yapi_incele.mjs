// Canlı OKX BTC-USDT-SWAP mumlarında yapı incelemesi: LIE Yapı (ana + iç) ve LuxAlgo (salınım 50 / iç 5) aynı mumlarda.
// Her tepe/dip ve kırılımı zamanıyla listeler; "kaçırılan kırılım" ve "gecikme" ölçer.
// Kullanım: node replay/yapi_incele.mjs [15m|5m|1H] [mum sayısı, varsayılan 600]
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
const { Yapi } = motoruYukle();
const { SMC } = await import('./eski/smc.mjs');
const BAR = process.argv[2] || '15m', ADET = +(process.argv[3] || 600);
const SN = { '1m': 60, '3m': 180, '5m': 300, '15m': 900, '30m': 1800, '1H': 3600, '4H': 14400 }[BAR];

async function mumlar() {
  let out = [], sonra = '';
  while (out.length < ADET) {
    const url = `https://www.okx.com/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar=${BAR}&limit=100${sonra ? '&after=' + sonra : ''}`;
    const j = await (await fetch(url)).json();
    if (!j.data || !j.data.length) break;
    const rows = j.data.map((x) => ({ t: +x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], kapali: x[8] === '1' }));
    out = out.concat(rows);
    sonra = j.data[j.data.length - 1][0];
  }
  return out.filter((b) => b.kapali).sort((a, b) => a.t - b.t).slice(-ADET);
}
const saat = (t) => new Date((t + 3 * 3600) * 1000).toISOString().slice(5, 16).replace('T', ' '); // İstanbul
const f = (p) => p.toFixed(1);

const bars = await mumlar();
console.log(`OKX BTC-USDT-SWAP ${BAR}: ${bars.length} kapanmış mum, ${saat(bars[0].t)} → ${saat(bars.at(-1).t)} (İstanbul)\n`);
const ana = new Yapi({ k: 2, choch: 'guclu' }), ic = new Yapi({ k: 1, choch: 'son' });
const lux = new SMC(), lo = lux.opts({ smcSwingUzunluk: 50, smcIc: true, smcSwing: true });
for (const b of bars) { ana.step(b); ic.step(b); lux.step(b, lo); }

function yaz(ad, y) {
  const sw = y.tepeler.concat(y.dipler).sort((a, b) => a.sira - b.sira).slice(-14);
  console.log(`— ${ad}: trend ${y.trend > 0 ? 'YUKARI' : y.trend < 0 ? 'AŞAĞI' : 'yok'} · güçlü ${y.korunan ? (y.korunan.yon > 0 ? 'dip ' : 'tepe ') + f(y.korunan.p) : '-'} · ATR ${f(y.atr)}`);
  console.log('  salınımlar: ' + sw.map((s) => `${s.tag} ${f(s.p)} @${saat(s.t).slice(6)} (onay +${s.onayI - s.i} mum)`).join(' | '));
  console.log('  kırılımlar: ' + y.kirilimlar.slice(-8).map((k) => `${k.yon > 0 ? '▲' : '▼'}${k.tag} ${f(k.p)} @${saat(k.t2).slice(6)}`).join(' | '));
}
yaz('LIE ana (k=2, güçlü CHoCH)', ana);
yaz('LIE iç (k=1, son tepe/dip CHoCH)', ic);
console.log(`— LuxAlgo: salınım trendi ${lux.swingTrend > 0 ? 'YUKARI' : lux.swingTrend < 0 ? 'AŞAĞI' : 'yok'}, iç trend ${lux.internalTrend > 0 ? 'YUKARI' : 'AŞAĞI'}`);
console.log('  salınım kırılımları: ' + lux.structures.filter((s) => !s.internal).slice(-6).map((s) => `${s.bull ? '▲' : '▼'}${s.tag} ${f(s.price)} @${saat(s.t2).slice(6)}`).join(' | '));
console.log('  iç kırılımlar: ' + lux.structures.filter((s) => s.internal).slice(-8).map((s) => `${s.bull ? '▲' : '▼'}${s.tag} ${f(s.price)} @${saat(s.t2).slice(6)}`).join(' | '));

// Kaçırılan kırılım denetimi: kapanış son 20 mumun en yüksek tepesini aşınca, ana yapıda o mumdan sonraki 10 mum içinde
// yukarı kırılım (ya da zaten yukarı trend) var mı? (tersi aşağı için)
let toplam = 0, kacan = 0;
const yeni = new Yapi({ k: 2 }), olay = [];
bars.forEach((b, i) => {
  yeni.step(b);
  if (i < 21) return;
  const hh = Math.max(...bars.slice(i - 20, i).map((x) => x.h)), ll = Math.min(...bars.slice(i - 20, i).map((x) => x.l));
  if (b.c > hh) olay.push({ i, yon: 1 }); else if (b.c < ll) olay.push({ i, yon: -1 });
});
const trendler = []; { const y2 = new Yapi({ k: 2 }); bars.forEach((b) => { y2.step(b); trendler.push(y2.trend); }); }
for (const o of olay) { toplam++; const ok = trendler.slice(o.i, o.i + 11).some((t) => t === o.yon); if (!ok) kacan++; }
console.log(`\nDenetim: kapanışın 20 mumluk tepe/dibi aştığı ${toplam} anın ${kacan} tanesinde ana yapı 10 mum içinde o yöne dönmedi.`);
