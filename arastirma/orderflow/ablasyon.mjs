// Hücre organellerinin ablasyonu: aynı gerçek kayıt (yeniden üretilmiş servis çerçeveleri) üzerinde her organel tek tek kapatılır.
// Ölçüler (hepsi geleceği görmeden; hücrenin çıktısı t anında, sonuç t'den sonraki hacimde):
//   karne    : hücrenin kendi ön-kayıtlı log-skoru (‰), kendi hacim ufkunda
//   IC_öt    : corr(p − 0,5, fiyat(V+20+H) − fiyat(V+20)); ilk 20 BTC atılır (işlem→defter gecikmesi yapaylığı ayrılır)
//   durumlar : YUKARI/AŞAĞI sonrası yön işaretli getiri, EMİLİM sonrası dönüş (akışın tersi), DENGE+SAKİN'de |getiri| oranı
// Kullanım: node arastirma/orderflow/ablasyon.mjs [cerceveler.jsonl.gz]
import { createReadStream, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), KLASOR = join(KOK, 'veri', 'defter_kayit');
const yol = process.argv[2] || join(KLASOR, readdirSync(KLASOR).filter((f) => f.startsWith('cerceveler_')).sort().pop());
const HUCRE = new Function(readFileSync(join(KOK, 'aggr', 'hucre', 'hucre.js'), 'utf8') + ';return HUCRE;')();
const BOS = 20, HE = 50;

const cer = [];
for await (const l of createInterface({ input: createReadStream(yol).pipe(zlib.createGunzip()), crlfDelay: Infinity })) { try { cer.push(JSON.parse(l)); } catch { /* */ } }

const VARYANT = {
  tam: {}, gerceklik_yok: { gerceklik: false }, duyarsizlasma_yok: { duyarsizlasma: false }, sant_yok: { sant: false },
  mekano_yok: { mekano: false }, kalsiyum_yok: { kalsiyum: false }, mitokondri_yok: { mitokondri: false }, gen_yok: { gen: false },
  ogrenme_yok: { ogrenme: false },
  ciplak: { gerceklik: false, duyarsizlasma: false, sant: false, mekano: false, kalsiyum: false, mitokondri: false, gen: false }
};
function kor(a, b) { const n = a.length; let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; } const va = saa - sa * sa / n, vb = sbb - sb * sb / n; return va > 0 && vb > 0 ? (sab - sa * sb / n) / Math.sqrt(va * vb) : NaN; }
function ileri(V, L, i, bos, H) { // V artan; i'den sonra V+bos ve V+bos+H'ye ulaşan ilk indeksler
  let j0 = i; while (j0 < V.length && V[j0] < V[i] + bos) j0++; let j1 = j0; while (j1 < V.length && V[j1] < V[i] + bos + H) j1++;
  return j1 < V.length ? L[j1] - L[j0] : NaN;
}

function kos(ad, ayar) {
  for (const k in HUCRE.ayar) HUCRE.ayar[k] = true;
  Object.assign(HUCRE.ayar, ayar);
  const org = HUCRE.Organizma(), N = org.noron.length, V = [], L = [], P = org.noron.map(() => []), S = org.noron.map(() => []), F = org.noron.map(() => []);
  for (const c of cer) {
    HUCRE.cerceve(org, c);
    if (!isFinite(org.lm)) continue;
    V.push(org.V); L.push(org.lm);
    org.noron.forEach((n, j) => { P[j].push(n.p); S[j].push(n.durum); F[j].push(Math.sign(n.mekano.F)); });
  }
  const ortDV = (V[V.length - 1] - V[0]) / V.length, bas = Math.floor(V.length * 0.2);
  const noron = org.noron.map((n, j) => {
    const H = n.g.H, a = [], b = [];
    for (let i = bas; i < V.length; i++) { const r = ileri(V, L, i, BOS, H); if (isFinite(r)) { a.push(P[j][i] - 0.5); b.push(r); } }
    const ic = kor(a, b), nE = a.length * ortDV / (H + BOS);
    return { ad: n.ad, H, karne_promil: n.karne.n ? n.karne.top / n.karne.n * 1000 : null, karne_n: n.karne.n, ic_otele: ic, ic_t: ic * Math.sqrt(Math.max(1, nE - 2)) / Math.sqrt(Math.max(1e-12, 1 - ic * ic)) };
  });
  // durum bilgisi: bütün nöronlar birlikte, ortak ufuk HE ve öteleme BOS
  const st = {}, gelecek = [];
  for (let i = 0; i < V.length; i++) gelecek.push(i >= bas ? ileri(V, L, i, BOS, HE) : NaN);
  const mutlakOrt = (() => { let s = 0, k = 0; for (const r of gelecek) if (isFinite(r)) { s += Math.abs(r); k++; } return s / k; })();
  for (let j = 0; j < N; j++) for (let i = bas; i < V.length; i++) {
    const r = gelecek[i]; if (!isFinite(r)) continue;
    const d = S[j][i], x = st[d] || (st[d] = { n: 0, yonlu: 0, yonlu2: 0, mutlak: 0 });
    const yon = d === 'YUKARI' ? 1 : d === 'AŞAĞI' ? -1 : d === 'EMİLİM' ? -F[j][i] : 0, y = yon * r;
    x.n++; x.yonlu += y; x.yonlu2 += y * y; x.mutlak += Math.abs(r);
  }
  const durum = {};
  for (const d in st) {
    const x = st[d], m = x.yonlu / x.n, sd = Math.sqrt(Math.max(0, x.yonlu2 / x.n - m * m)), nE = x.n * ortDV / (HE + BOS) / N;
    durum[d] = { pay: x.n / (N * (V.length - bas)), n: x.n, yonlu_getiri_bp: d === 'DENGE' || d === 'SAKİN' || d === 'BELİRSİZ' ? null : m, t: d === 'DENGE' || d === 'SAKİN' || d === 'BELİRSİZ' ? null : m / (sd / Math.sqrt(Math.max(1, nE))), mutlak_oran: x.mutlak / x.n / mutlakOrt };
  }
  const ort = (k) => { const v = noron.map((x) => x[k]).filter((x) => x !== null && isFinite(x)); return v.reduce((s, x) => s + x, 0) / v.length; };
  return { ad, ayar, ornek: V.length, ort_karne_promil: ort('karne_promil'), ort_ic_otele: ort('ic_otele'), noron, durum };
}

const t0 = performance.now(), sonuc = { cerceve_dosyasi: yol.split(/[\\/]/).pop(), cerceve: cer.length, sure_dk: (cer[cer.length - 1].t - cer[0].t) / 60000, oteleme_btc: BOS, durum_ufku_btc: HE, varyant: {} };
for (const [ad, ayar] of Object.entries(VARYANT)) sonuc.varyant[ad] = kos(ad, ayar);
sonuc.hesap_sn = (performance.now() - t0) / 1000;
mkdirSync(join(KOK, 'arastirma', 'orderflow', 'sonuclar'), { recursive: true });
writeFileSync(join(KOK, 'arastirma', 'orderflow', 'sonuclar', 'ablasyon.json'), JSON.stringify(sonuc, null, 1));
const f = (x, k = 2) => x === null || x === undefined || !isFinite(x) ? '—' : x.toFixed(k);
console.log('çerçeve', cer.length, 'süre dk', sonuc.sure_dk.toFixed(1), 'hesap sn', sonuc.hesap_sn.toFixed(1));
for (const v of Object.values(sonuc.varyant)) {
  const d = v.durum, g = (k) => d[k] ? (d[k].yonlu_getiri_bp !== null ? f(d[k].yonlu_getiri_bp) + 'bp t' + f(d[k].t, 1) : 'oran ' + f(d[k].mutlak_oran)) + ' %' + Math.round(d[k].pay * 100) : '—';
  console.log(v.ad.padEnd(18), 'karne', f(v.ort_karne_promil), '‰ · IC_öt', f(v.ort_ic_otele, 3), '| YUK', g('YUKARI'), '| AŞA', g('AŞAĞI'), '| EMİ', g('EMİLİM'), '| DEN', g('DENGE'), '| SAK', g('SAKİN'), '| BEL', g('BELİRSİZ'));
}
