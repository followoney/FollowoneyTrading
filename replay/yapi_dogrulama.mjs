// Ana trend tanımlarını 12 ay gerçek veride karşılaştırır (Binance BTCUSDT 1m → 5m/15m/1H/4H).
// Tanımlar:
//   guclu : LIE Yapı k=2, CHoCH = güçlü dip/tepe kırılımı (mevcut ana yapı)
//   son   : LIE Yapı k=2, CHoCH = son karşı salınım kırılımı
//   dow   : İÇ yapı (k=1, son) önce CHoCH, sonra AYNI yönde BOS verince ana trend döner (Dow onayı)
//   lux50 : LuxAlgo salınım (50)
// Ölçüler:
//   dönüş/1000 mum (gürültü); sağlık = dönüşten sonra 1 ATR ilerleme, kapanış dönüş seviyesinin gerisine dönmeden;
//   uyum = her mumda trendin, GERİYE BAKINCA belli olan bacak yönüyle (k=3 zigzag, geleceği bilerek) aynı olma oranı;
//   gecikme = bacağın başladığı uçtan trendin o yöne dönmesine kadar geçen mum (ortanca).
// Kullanım: node --max-old-space-size=4096 replay/yapi_dogrulama.mjs
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { dakikaVerisi, cubuklar } from './setup_fabrikasi.mjs';
const { Yapi } = motoruYukle();
const { SMC } = await import('./eski/smc.mjs');

function atrDizi(bars, N = 50) { const out = []; let atr = 0, top = 0, pc = null; bars.forEach((b, i) => { const tr = pc === null ? b.h - b.l : Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc)); pc = b.c; if (i < N) { top += tr; atr = top / (i + 1); } else atr = (atr * (N - 1) + tr) / N; out.push(atr); }); return out; }

/** geriye bakınca bacaklar: k=3 zigzag (tamamlanmış salınımlar), her mumun bacak yönü */
function bacaklar(bars) {
  const y = new Yapi({ k: 3 }); bars.forEach((b) => y.step(b));
  const s = y.tepeler.concat(y.dipler).sort((a, b) => a.sira - b.sira);
  const yon = new Int8Array(bars.length), baslangic = [];
  for (let k = 0; k + 1 < s.length; k++) { const d = s[k].tur > 0 ? -1 : 1; for (let i = s[k].i; i < s[k + 1].i; i++) yon[i] = d; baslangic.push({ i: s[k].i, yon: d, bitis: s[k + 1].i }); }
  return { yon, baslangic };
}
function seriler(bars) {
  const ana = new Yapi({ k: 2, choch: 'guclu' }), son = new Yapi({ k: 2, choch: 'son' }), ic = new Yapi({ k: 1, choch: 'son' });
  const lux = new SMC(), lo = lux.opts({ smcSwingUzunluk: 50, smcIc: false, smcSwing: true });
  const T = { guclu: [], son: [], dow: [], lux50: [] }, olay = { guclu: [], son: [], dow: [], lux50: [] };
  let dow = 0, bekleyen = 0, onceki = {};
  bars.forEach((b, i) => {
    ana.step(b); son.step(b); ic.step(b); lux.step(b, lo);
    const k = ic.sonKirilim;
    if (k && k.i === i) {
      if (k.tag === 'CHoCH') bekleyen = k.yon;
      else if (k.tag === 'BOS' && bekleyen === k.yon && dow !== k.yon) { dow = k.yon; olay.dow.push({ i, yon: dow, p: k.p }); bekleyen = 0; }
    }
    const v = { guclu: ana.trend, son: son.trend, dow, lux50: lux.swingTrend };
    for (const ad in v) {
      if (ad !== 'dow' && onceki[ad] !== undefined && v[ad] !== onceki[ad] && v[ad] !== 0) {
        const kk = ad === 'guclu' ? ana.sonKirilim : ad === 'son' ? son.sonKirilim : null;
        olay[ad].push({ i, yon: v[ad], p: kk ? kk.p : b.c });
      }
      onceki[ad] = v[ad]; T[ad].push(v[ad]);
    }
  });
  return { T, olay };
}
function main() {
  const D = dakikaVerisi();
  console.log('TF   tanım  | dönüş/1000 | sağlıklı | uyum   | gecikme (mum, ortanca)');
  for (const dk of [5, 15, 60, 240]) {
    const bars = cubuklar(D, dk), atr = atrDizi(bars), { yon, baslangic } = bacaklar(bars), { T, olay } = seriler(bars);
    for (const ad of ['guclu', 'son', 'dow', 'lux50']) {
      const tr = T[ad];
      let uy = 0, n = 0;
      for (let i = 0; i < bars.length; i++) if (yon[i] && tr[i]) { n++; if (tr[i] === yon[i]) uy++; }
      let iyi = 0; for (const o of olay[ad]) { const c = bars[o.i].c, hedef = c + o.yon * atr[o.i]; for (let j = o.i + 1; j < Math.min(bars.length, o.i + 51); j++) { if (o.yon > 0 ? bars[j].h >= hedef : bars[j].l <= hedef) { iyi++; break; } if (o.yon > 0 ? bars[j].c < o.p : bars[j].c > o.p) break; } }
      const gec = [];
      for (const L of baslangic) { if (L.bitis - L.i < 10) continue; let g = null; for (let i = L.i; i < L.bitis; i++) if (tr[i] === L.yon) { g = i - L.i; break; } gec.push(g === null ? L.bitis - L.i : g); }
      gec.sort((a, b) => a - b);
      console.log(`${String(dk).padStart(3)}m ${ad.padEnd(6)} | ${((olay[ad].length / bars.length) * 1000).toFixed(1).padStart(10)} | ${olay[ad].length ? (100 * iyi / olay[ad].length).toFixed(1).padStart(7) + '%' : '    -   '} | ${(100 * uy / Math.max(1, n)).toFixed(1).padStart(5)}% | ${gec.length ? gec[gec.length >> 1] : '-'}`);
    }
  }
}
main();
