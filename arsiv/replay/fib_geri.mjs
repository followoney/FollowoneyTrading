// FİBONACCİ GERİ ÇEKİLME — kullanıcının kuralı. ÖN KAYIT (2026-11-22, sonuç görmeden yazıldı; ayrı md dosyası yok):
//  SHORT sinyal mumu K: kapanış < önceki mumun açılışı VE < önceki mumun dibi. K'nin tepesi = 1, dibi = 0.
//  K'den sonraki her mumda fiyat 0,618–0,705 bölgesine değerse → SAT (limit, bölgenin alt kenarı 0,618'de dolar).
//  Trend, tam tersi LONG sinyal mumu (kapanış > önceki açılış VE > önceki tepe) gelene kadar izlenir; o mumun kapanışında tüm
//  açık işlemler kapanır, long tarafı aynası başlar (long mumunun dibi = 1, tepesi = 0; 0,618–0,705'e inişte AL).
//  "Her temas" = fiyat bölgeye yeni girdi (bir önceki mum bölgeye değmemişti). Aynı mumda temas + ters sinyal → aynı mumda kapanır.
//  Belirsiz nokta iki türevle ölçülür: çapa 'ilk' = Fibonacci trendi başlatan ilk mumda kalır; 'her' = trend içindeki her yeni
//  kırılım mumuna taşınır. Kıyas: G0 hemen gir (sinyal mumunun kapanışında piyasa emri), ve komşu bölgeler 0,382–0,5 / 0,5–0,618 /
//  0,705–0,786 / 0,786–1 (Fibonacci bölgesi özel mi?). Maliyet: limit giriş 2 bp + piyasa çıkış 6 bp; G0 6 + 6 bp.
//  Veri: geliştirme 9 coin 2023-11..2026-10 (5m, 15m, 30m, 1H, 4H, 1D); sınav 9 coin 2020-01..2023-10 + yeni 10 coin
//  2020-01..2026-10 (1H, 4H, 1D).
//  KARAR (kullanıcının türevi 0,618–0,705, iki çapa ayrı): "tutar" = işlem başı ortalama net getiri > 0 hem geliştirmede hem sınavda
//  VE geliştirmede en az 6/9, sınavda en az 13/19 coin artı. "Bölge özel" = 0,618–0,705 ortalaması iki komşusundan (0,5–0,618 ve
//  0,705–0,786) iki dönemde de yüksek. Her zaman dilimi ayrı karar.
// Kullanım: node --max-old-space-size=4096 replay/fib_geri.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { veri3, mumlar } from './veri3.mjs';
import { DOKUZ, dizin } from './bar_trend.mjs';
import { arsivBarQ } from './kirilim_filtre.mjs';
import { YENI10 } from './trend_puani.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..');

/** b: mumlar; dönüş: işlemler [{yon, t, gir, cik, net, mae, sure}] ve sinyal mumu sayısı */
export function fibIslemler(b, { alt = 0.618, ust = 0.705, capa = 'ilk', hemen = false } = {}) {
  const n = b.length, out = [], MAL = hemen ? 12e-4 : 8e-4;
  let s = 0, K = null, acik = [], oncekiTemas = false, ilkMum = true;
  const kapat = (i, fiyat) => { for (const a of acik) { const net = a.yon * (fiyat / a.gir - 1) - MAL; out.push({ yon: a.yon, t: b[a.i].t, gir: a.gir, cik: fiyat, net, mae: a.mae, sure: i - a.i }); } acik = []; };
  for (let i = 1; i < n; i++) {
    const x = b[i], p = b[i - 1];
    const asg = x.c < p.o && x.c < p.l, yuk = x.c > p.o && x.c > p.h;
    // açık işlemlerin en kötü ters gidişi (bu mum dahil, mum içi sıra bilinmediği için ihtiyatlı)
    for (const a of acik) a.mae = Math.max(a.mae, a.yon < 0 ? x.h / a.gir - 1 : 1 - x.l / a.gir);
    // 1) mevcut çapanın bölgesine temas (çapa bu mumdan ÖNCE oluştu)
    if (K && !hemen && s !== 0) {
      const R = K.h - K.l;
      if (R > 0) {
        let temas, gir;
        if (s < 0) { const a1 = K.l + alt * R, u1 = K.l + ust * R; temas = x.h >= a1 && x.l <= u1; gir = Math.max(x.o, a1); }
        else { const a1 = K.h - alt * R, u1 = K.h - ust * R; temas = x.l <= a1 && x.h >= u1; gir = Math.min(x.o, a1); }
        if (temas && (!oncekiTemas || ilkMum)) {
          const mae = s < 0 ? x.h / gir - 1 : 1 - x.l / gir;
          acik.push({ yon: s, i, gir, mae });
        }
        oncekiTemas = temas; ilkMum = false;
      }
    }
    // 2) ters sinyal → kapat ve dön; aynı yönde yeni kırılım → çapa 'her' ise taşınır
    const yeni = s === 0 ? (asg ? -1 : yuk ? 1 : 0) : s < 0 && yuk ? 1 : s > 0 && asg ? -1 : 0;
    if (yeni) {
      kapat(i, x.c); s = yeni; K = { h: x.h, l: x.l }; oncekiTemas = false; ilkMum = true;
      if (hemen) acik.push({ yon: s, i, gir: x.c, mae: 0 });
    } else if (capa === 'her' && ((s < 0 && asg) || (s > 0 && yuk))) { K = { h: x.h, l: x.l }; oncekiTemas = false; ilkMum = true; }
  }
  return out; // trend sonu gelmeden veri biterse açık işlemler sayılmaz
}

const BOLGE = [[0.382, 0.5], [0.5, 0.618], [0.618, 0.705], [0.705, 0.786], [0.786, 1.0]];
export const TUREV = [['G0 hemen gir', { hemen: true }]];
for (const capa of ['ilk', 'her']) for (const [a, u] of BOLGE) TUREV.push([`${capa === 'ilk' ? 'ilk mum' : 'her kırılım'} ${a}–${u}${a === 0.618 ? ' ★' : ''}`, { alt: a, ust: u, capa }]);

const yeniTop = () => ({ net: [], mae: [], sure: [], coin: [], mum: 0, yil: 0, kaz: 0 });
function ekle(T, isl, b, bas, son) {
  const v = isl.filter((x) => x.t >= bas && x.t < son); let top = 0;
  for (const x of v) { T.net.push(x.net); T.mae.push(x.mae); T.sure.push(x.sure); top += x.net; if (x.net > 0) T.kaz++; }
  let m = 0; for (const x of b) if (x.t >= bas && x.t < son) m++;
  T.mum += m; T.yil += (Math.min(son, b[b.length - 1].t) - Math.max(bas, b[0].t)) / 86400 / 365; if (v.length) T.coin.push(top);
}
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const medyan = (a) => { if (!a.length) return NaN; const s = Float64Array.from(a).sort(); return s[Math.floor(s.length / 2)]; };
function ozet(T) {
  const n = T.net.length, o = ort(T.net); let q = 0; for (const x of T.net) q += (x - o) ** 2;
  return { n, sinyal200: (200 * n) / Math.max(1, T.mum), kazanan: T.kaz / Math.max(1, n), ort: o, med: medyan(T.net), t: o / (Math.sqrt(q / Math.max(1, n - 1)) / Math.sqrt(n)), mae: medyan(T.mae), maeOrt: ort(T.mae), sure: medyan(T.sure), arti: T.coin.filter((x) => x > 0).length, coin: T.coin.length, yillik: (o * n) / Math.max(1e-9, T.yil) };
}
const yz = (x, d = 2) => (isFinite(x) ? (x >= 0 ? '+' : '') + (100 * x).toFixed(d) + '%' : '-');
const tfAd = (dk) => (dk >= 1440 ? '1D' : dk >= 60 ? dk / 60 + 'H' : dk + 'm');

if (process.argv[1] && process.argv[1].endsWith('fib_geri.mjs')) {
  const G0 = Date.UTC(2023, 10, 1) / 1000, G1 = Date.UTC(2026, 10, 1) / 1000, A0 = Date.UTC(2020, 0, 1) / 1000;
  const DEV = [5, 15, 30, 60, 240, 1440], SIN = [60, 240, 1440];
  const yap = (TF) => { const o = {}; for (const dk of TF) { o[dk] = {}; for (const [ad] of TUREV) o[dk][ad] = yeniTop(); } return o; };
  const dev = yap(DEV), sin = yap(SIN);
  const isle = (H, b, dk, bas, son) => { for (const [ad, opt] of TUREV) ekle(H[dk][ad], fibIslemler(b, opt), b, bas, son); };
  for (const S of DOKUZ) { const D = veri3({ bas: G0, son: G1, dir: dizin(S) }); for (const dk of DEV) isle(dev, mumlar(D, dk), dk, G0, G1); console.error(S, 'geliştirme bitti'); }
  for (const S of DOKUZ) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G0); }
  for (const S of YENI10) for (const dk of SIN) { const b = arsivBarQ(S, dk); if (b && b.length > 300) isle(sin, b, dk, A0, G1); }
  console.error('sınav bitti');
  const sonuc = { gelistirme: {}, sinav: {} };
  const yaz = (baslik, H, TF, kap) => {
    console.log(`\n######## ${baslik} ########`);
    for (const dk of TF) {
      console.log(`\n=== ${tfAd(dk)} ===`);
      console.log('türev                     | işlem   | 200 mumda | kazanan | ort. net  | medyan net | t     | ters gidiş med/ort | süre | artı coin | coin başı yıllık toplam');
      kap[tfAd(dk)] = {};
      for (const [ad] of TUREV) {
        const s = (kap[tfAd(dk)][ad] = ozet(H[dk][ad]));
        console.log(`${ad.padEnd(26)}| ${String(s.n).padStart(7)} | ${s.sinyal200.toFixed(1).padStart(6)}    | ${(100 * s.kazanan).toFixed(0).padStart(3)}%    | ${yz(s.ort, 3).padStart(8)}  | ${yz(s.med, 3).padStart(8)}   | ${s.t.toFixed(1).padStart(5)} | ${yz(s.mae, 1).padStart(6)} / ${yz(s.maeOrt, 1).padStart(6)}   | ${String(s.sure).padStart(3)}  | ${s.arti}/${s.coin}      | ${yz(s.yillik, 0)}`);
      }
    }
  };
  yaz('GELİŞTİRME 9 coin 2023-11..2026-10', dev, DEV, sonuc.gelistirme);
  yaz('SINAV 9 coin 2020-01..2023-10 + yeni 10 coin 2020-01..2026-10', sin, SIN, sonuc.sinav);
  writeFileSync(join(KOK, 'data', 'results', 'fib-geri-latest.json'), JSON.stringify(sonuc, null, 1));
}
