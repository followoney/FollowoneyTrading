// Örüntü makinesinin Node tarafı ortak parçaları: motoru yükleme, veri havuzunu okuma, üst dilim yönü, BTC bağlamı,
// bir seriyi makineden geçirme ve ileriye kayıt defteri (mühürlü, yalnız eklenir). sina.mjs (geçmiş sınavı) ve
// ileri_kayit.mjs (ileriye kayıt) aynı yerden çalışır: iki yerde ayrı kod olmasın diye.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const BU = dirname(fileURLToPath(import.meta.url));
export const MOTOR = join(BU, '..', '..', 'aggr-native', 'engine'), HAVUZ = join(BU, '..', '..', 'data', 'havuz');
export const DILIM = { '5m': 300, '15m': 900, '1h': 3600 }, ALAN = 7;
const kaynak = () => readFileSync(join(MOTOR, 'merdiven.js'), 'utf8') + '\n' + readFileSync(join(MOTOR, 'oruntu.js'), 'utf8');
export const { OruntuMakinesi, Merdiven, ORUNTU_MODELLER } = new Function(kaynak() + '; return { OruntuMakinesi, Merdiven, ORUNTU_MODELLER };')();
/** motor kodunun parmak izi (yapı + örüntü dosyaları) — her kayıt hangi kodla hesaplandığını taşır */
export const kodIzi = () => createHash('sha256').update(kaynak()).digest('hex').slice(0, 16);

/** havuzdan bir seri: [{t, o, h, l, c, v, a}] (a = agresif alıcı USD); yoksa null */
export function oku(sem, d) {
  const f = join(HAVUZ, `${sem}_${d}.bin`); if (!existsSync(f)) return null;
  const b = readFileSync(f), n = Math.floor(b.length / (ALAN * 8)), l = new Array(n);
  for (let k = 0; k < n; k++) { const o = k * ALAN * 8; l[k] = { t: b.readDoubleLE(o), o: b.readDoubleLE(o + 8), h: b.readDoubleLE(o + 16), l: b.readDoubleLE(o + 24), c: b.readDoubleLE(o + 32), v: b.readDoubleLE(o + 40), a: b.readDoubleLE(o + 48) }; }
  return l;
}
export const topla = (l, sn) => { const o = []; for (const b of l) { const t = Math.floor(b.t / sn) * sn, s0 = o[o.length - 1]; if (s0 && s0.t === t) { s0.h = Math.max(s0.h, b.h); s0.l = Math.min(s0.l, b.l); s0.c = b.c; } else o.push({ t, o: b.o, h: b.h, l: b.l, c: b.c }); } return o; };
export const biasSerisi = (u, sn) => { const m = new Merdiven({ kirilim: 'kapanis', choch: 'son' }), K = []; u.forEach((b) => { m.ekle(b); K.push({ kapan: b.t + sn, b1: m.b[1].trend }); }); return K; };
export const biasAl = (K, t) => { let a = 0, z = K.length - 1, r = null; while (a <= z) { const q = (a + z) >> 1; if (K[q].kapan <= t) { r = K[q]; a = q + 1; } else z = q - 1; } return r; };
/** BTC bağlamı (masa.js ile aynı): 1 saatlik kapanış son 1200 saatin ortalamasının üstünde mi → t ↦ ±1 (yetersiz geçmişte 0) */
export function btcBt(B) { const M = new Map(); let s0 = 0; (B || []).forEach((b, i) => { s0 += b.c; if (i >= 1200) s0 -= B[i - 1200].c; M.set(b.t, i >= 1199 ? (b.c > s0 / 1200 ? 1 : -1) : 0); }); return M; }
/** üst dilim yönü serileri (kullanıcının eşlemesi: 5d ← 1s, 15d ← 4s, 1s ← 1g), 1 saatlik seriden; mum ancak kapanınca okunur */
export const ustSeriler = (h1) => ({ '5m': biasSerisi(h1, 3600), '15m': biasSerisi(topla(h1, 14400), 14400), '1h': biasSerisi(topla(h1, 86400), 86400) });
/** bir seriyi makineden geçirir (geçmiş sınavı ve ileriye kayıt aynı çağrıyı kullanır) */
export function seriKos(l, d, ustS, BT, tuz, secenek) {
  const sn = DILIM[d], mak = new OruntuMakinesi(secenek);
  for (const b of l) { const k = biasAl(ustS[d], b.t + sn); mak.ekle(b, { ust: k ? k.b1 : 0, dilim: sn, tuz, btc: { bt: BT.get(b.t) || 0 } }); }
  return mak;
}
export const ozet = (A, al = 'net') => { const R = A.map((x) => x[al]), n = R.length; if (!n) return { n: 0 }; const m = R.reduce((a, b) => a + b, 0) / n, v = n > 1 ? R.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0; return { n, ort: m, t: v > 0 ? m / Math.sqrt(v) * Math.sqrt(n) : NaN, kaz: R.filter((x) => x > 0).length / n, top: m * n }; };

/** makinenin bütün kurulumlarını durumlarıyla verir: kapandı (sonuçlu) / açık (dolu) / bekliyor (limit dolmadı) / iptal */
export function kurulumDurumlari(mak, l, c, d) {
  const anah = (model, i, g, s, h) => [model, i, g, s, h].join('|'), A = new Map(), K = new Map();
  for (const e of mak.emirler) A.set(anah(e.model, e.kur, e.giris, e.stop, e.hedef), e);
  for (const s of mak.sonuclar) K.set(anah(s.model, s.kur, s.giris, s.stop, s.hedef), s);
  return mak.kurulumlar.map((k) => {
    const a = anah(k.model, k.i, k.giris, k.stop, k.hedef), s = K.get(a), e = A.get(a);
    // piyasadan girişte kurulum kaydı giriş = kapanış fiyatıdır; emir de aynı fiyatı taşır
    const x = { id: [k.model, c, d, k.t, k.yon, k.giris].join('|'), model: k.model, c, d, t: k.t, kapanisT: k.t + DILIM[d], yon: k.yon, n: k.n, giris: k.giris, stop: k.stop, hedef: k.hedef, rr: k.rr };
    if (s) x.sonuc = { R: s.R, net: s.net, kapT: l[s.kap].t }, x.durum = 'kapandi';
    else if (e) x.durum = e.dolu ? 'acik' : 'bekliyor';
    else x.durum = 'iptal';
    return x;
  });
}

/** İLERİ DEFTER (mühürlü, yalnız eklenir). defter = {bas, capa, liste, modelBas: {kod: sn}, kayitlar: [], kosular: []}.
 *  kurulumlar: bu koşuda baştan yeniden hesaplanan bütün kurulumlar (kurulumDurumlari çıktısı). Kurallar:
 *  · bir modelin kaydı, o model deftere girdikten SONRA kapanan mumlardan başlar (kapanisT > modelBas[kod]);
 *  · defterdeki her kayıt aynı kimlik ve aynı fiyatlarla yeniden üretilmeli; kesinleşmiş durum (kapandı / iptal) değişmemeli —
 *    tutmazsa kayıt SİLİNMEZ, 'uyumsuz' işaretlenir (kod ya da veri değişmiştir, o modelin karnesi ayrıca gösterilir);
 *  · açık / bekleyen kayıtlar yeni duruma ilerler; yeni kurulumlar eklenir. */
export function defterGuncelle(defter, kurulumlar, simdi, kod, modeller) {
  defter.modelBas = defter.modelBas || {};
  for (const m of modeller) if (defter.modelBas[m] === undefined) defter.modelBas[m] = simdi;
  const ileri = kurulumlar.filter((k) => defter.modelBas[k.model] !== undefined && k.kapanisT > defter.modelBas[k.model]);
  const Y = new Map(ileri.map((k) => [k.id, k])), say = { eklenen: 0, kapanan: 0, iptal: 0, uyumsuz: 0 };
  const isaretle = (x, neden) => { if (!x.uyumsuz) { x.uyumsuz = neden; x.uyumsuzZaman = simdi; say.uyumsuz++; } };
  for (const x of defter.kayitlar) {
    const y = Y.get(x.id); Y.delete(x.id);
    if (!y) { isaretle(x, 'yeniden üretilmedi'); continue; }
    if (y.giris !== x.giris || y.stop !== x.stop || y.hedef !== x.hedef) { isaretle(x, 'fiyatlar değişti'); continue; }
    if (x.durum === 'kapandi' || x.durum === 'iptal') {
      if (y.durum !== x.durum || (x.sonuc && (y.sonuc.R !== x.sonuc.R || y.sonuc.kapT !== x.sonuc.kapT))) isaretle(x, 'kesin sonuç değişti');
      continue;
    }
    if (y.durum === 'kapandi') { x.sonuc = y.sonuc; x.durum = 'kapandi'; x.kesin = simdi; say.kapanan++; }
    else if (y.durum === 'iptal') { x.durum = 'iptal'; x.kesin = simdi; say.iptal++; }
    else x.durum = y.durum;
  }
  for (const y of Y.values()) { defter.kayitlar.push({ ...y, ilk: simdi, kod, ...(y.durum === 'kapandi' || y.durum === 'iptal' ? { kesin: simdi } : {}) }); say.eklenen++; }
  defter.kosular.push({ zaman: simdi, kod, ...say });
  return say;
}
