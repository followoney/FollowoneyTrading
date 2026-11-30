// 4H OTE (grafikteki mor strateji) — kuralı DEĞİŞTİRMEDEN 3 yıl BTC + ETH + SOL'da (motorun kendi SMC + OTE sınıfları,
// bolgeHesapla ile aynı kurulum: LuxAlgo iç yapı kırılımı, %70,5 limit, stop köken − %5 bacak, hedef bacak tepesi).
// Önceki ölçüm yalnız BTC 12 ay (2025-11..2026-10). Y1, Y2 ve ETH / SOL hiç bakılmamış veri.
// Kullanım: node --max-old-space-size=6144 replay/ote3.mjs
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../aggr-native/engine/birlestir.mjs';
import { veri3, mumlar, istat, AKIS } from './veri3.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SMC, OTE } = await import('./eski/smc.mjs');
const Y = [Date.UTC(2023, 10, 1) / 1000, Date.UTC(2024, 10, 1) / 1000, Date.UTC(2025, 10, 1) / 1000, Date.UTC(2026, 10, 1) / 1000];
const f = (x, d = 3) => (isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '  -  ');
for (const [S, dir] of [['BTCUSDT', AKIS], ['ETHUSDT', join(KOK, 'data', 'history', 'sembol', 'ETHUSDT')], ['SOLUSDT', join(KOK, 'data', 'history', 'sembol', 'SOLUSDT')]]) {
  const D = veri3({ bas: Y[0], son: Y[3], dir });
  for (const dk of [240, 60]) {
    const bars = mumlar(D, dk);
    for (const hedef of ['tepe', 'uzanti']) {
      const s = new SMC(), so = s.opts({ smcSwingUzunluk: 50 }), ote = new OTE({ yapi: 'ic', hedef });
      bars.forEach((b0, i) => { const b = { t: b0.t, o: b0.o, h: b0.h, l: b0.l, c: b0.c, tf: dk * 60 }; ote.oncesi(b, i); s.step(b, so); ote.sonrasi(b, i, s); });
      const tr = ote.trades.map((x) => ({ t: x.t, R: x.Rnet }));
      const st = istat(tr), yy = [0, 1, 2].map((k) => istat(tr.filter((x) => x.t >= Y[k] && x.t < Y[k + 1])));
      console.log(`${S} ${dk === 240 ? '4H' : '1H'} OTE hedef ${hedef.padEnd(6)} | n ${String(st.n).padStart(3)} ortR ${f(st.ort)} t ${f(st.t, 2)} isabet ${(100 * st.isabet || 0).toFixed(0)}% | yıllar ${yy.map((q) => f(q.ort) + ' (' + q.n + ')').join('  ')}`);
    }
  }
}
