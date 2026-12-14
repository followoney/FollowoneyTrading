// ORGANİZMA v2 — gerçek BTC işlem günü üzerinde ön-kayıtlı (prequential) tekrar oynatma.
// Veri: Binance spot BTCUSDT 2026-11-29 (3,86 M işlem; yalnız işlemler, defter yok → defter alıcıları sıfır).
// Her tahmin, sonucu bilinmeden verilir ve hacim ufku dolunca puanlanır: dışarıda tutulmuş veri gerekmez, sızıntı yoktur.
// Kullanım: node arastirma/living_market/deneyler/organizma_replay.mjs [tohum]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { organizmaKaynagi } from '../../../aggr/build-organizma.mjs';
import { kucult } from '../../../aggr/build-template.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const DOSYA = join(KOK, 'veri/btc_trades/cache/replay_f64.bin');
if (!existsSync(DOSYA)) { console.error('Önce veri hazırlanmalı: ' + DOSYA); process.exit(1); }
const tohum = Number(process.argv[2] || 20261201);
// isteğe bağlı ayar (ablasyon): node organizma_replay.mjs 7 GUVEN_TAVAN=0.08,SONUM=0.01 [etiket]
const ayar = Object.fromEntries((process.argv[3] || '').split(',').filter(Boolean).map((x) => { const [k, v] = x.split('='); return [k, Number(v)]; }));
const etiket = process.argv[4] || '';
delete globalThis.ORGANIZMA; new Function(kucult(organizmaKaynagi()))();
const O = globalThis.ORGANIZMA;
for (const k in ayar) { if (!(k in O.ORG)) throw new Error('bilinmeyen ayar ' + k); O.ORG[k] = ayar[k]; }
const buf = readFileSync(DOSYA), a = new Float64Array(buf.buffer, buf.byteOffset, buf.length / 8), N = a.length / 3;
const cek = O.cekirdekYap({ tohum });
const TIK = O.ORG.TIK;
let sonraki = Math.ceil(a[0] / TIK) * TIK, ihlal = 0, saat = [], durumSay = {}, gecis = 0, onceki = 'belirsiz', saatBas = a[0], tik = 0;
const t0 = performance.now();
function ozet(t) {
  const d = cek.durum(t);
  return { saat: +((t - a[0]) / 3.6e6).toFixed(2), V: Math.round(d.V), N: d.N, oyVeren: d.oyVeren, kusak: d.kusak, havuz: +d.havuz.toFixed(2), org_n: d.org.n, org_ort: d.org.ort, org_ew: d.org.ew, durum: d.karar.durum, saglik: +d.karar.saglik.toFixed(3), Hm: Math.round(d.karar.Hm) };
}
for (let i = 0; i < N; i++) {
  const t = a[3 * i], p = a[3 * i + 1], q = a[3 * i + 2];
  while (sonraki <= t) {
    ihlal += cek.tik(sonraki).length; tik++;
    const k = cek.karar().durum; durumSay[k] = (durumSay[k] || 0) + 1; if (k !== onceki) { gecis++; onceki = k; }
    if (sonraki - saatBas >= 3.6e6) { saatBas = sonraki; saat.push(ozet(sonraki)); }
    sonraki += TIK;
    if (tik % 2000 === 0) cek.bosalt();
  }
  cek.islem('BINANCE:btcusdt', t, p, Math.abs(q), q > 0 ? 1 : -1, false, t);
}
const son = cek.durum(sonraki);
const n = son.org.n, ort = son.org.ort, sd = son.org.sd, ortusme = 4, se = sd / Math.sqrt(Math.max(1, n / ortusme));
const sonuc = {
  tohum, ayar, veri: 'Binance spot BTCUSDT 2026-11-29, ' + N + ' işlem, ' + Math.round(son.V) + ' BTC', sure_sn: +((performance.now() - t0) / 1000).toFixed(1), tik,
  anayasa_ihlali: ihlal, sayac: son.sayac, hesap: son.hesap,
  organizma: { n, log_skor_ort: ort, log_skor_sd: sd, se_ortusme_duzeltilmis: se, z: se > 0 ? ort / se : null, brier: son.org.brier, durum_istatistik: son.org.durumIst },
  durum_payi: Object.fromEntries(Object.entries(durumSay).map(([k, v]) => [k, +(v / tik).toFixed(4)])), durum_gecisi: gecis, gecis_saat_basina: +(gecis / ((a[3 * (N - 1)] - a[0]) / 3.6e6)).toFixed(2),
  saatlik: saat, son: ozet(sonraki)
};
const cikis = join(KOK, 'arastirma/living_market/sonuclar/organizma_replay_' + tohum + (etiket ? '_' + etiket : '') + '.json');
writeFileSync(cikis, JSON.stringify(sonuc, null, 1));
console.log(JSON.stringify({ tohum, ayar, odenen: +son.hesap.odenen.toFixed(1), kayip: +son.hesap.kayip.toFixed(1), bolunme: son.sayac.bolunme, sure_sn: sonuc.sure_sn, ihlal, n, ort, se, z: sonuc.organizma.z, durum_payi: sonuc.durum_payi, gecis_saat: sonuc.gecis_saat_basina, son: sonuc.son, durumIst: son.org.durumIst }, null, 0));
