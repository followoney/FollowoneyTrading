// ATR İz Stop (Vervoort) kalibrasyonu — motorun kendi atrIz hesabıyla, geleceğe bakmadan, maliyet dahil.
// Kural: kapanmış mumda yön dönerse SONRAKİ mumun açılışında ters pozisyona geçilir (hep piyasada: AL ↔ SAT).
// Maliyet: taraf başına 5 bp alıcı ücreti + 1 bp kayma (dönüş = 2 taraf = 12 bp).
// Doğrulama: zaman ikiye bölünür. 1. yarıda seçilen ayar 2. yarıda (hiç görmediği veri) sınanır.
// Seçim tek coine göre değil, bütün coinlerin 1. yarı ortanca Sharpe'ına göre yapılır (aşırı uydurmayı azaltır).
// Kullanım: node arastirma/atr_iz/kalibre.mjs [ara-dizin]   → arastirma/atr_iz/sonuc.json
//   ara-dizin verilirse her coin×dilim sonucu oraya yazılır ve yeniden çalıştırınca atlanır (uzun koşu parça parça biter).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motoruYukle } from '../../aggr/engine/birlestir.mjs';

const BURASI = dirname(fileURLToPath(import.meta.url)), HAVUZ = join(BURASI, '..', '..', 'veri', 'havuz');
globalThis.WebSocket = class { send() {} close() {} }; globalThis.fetch = async () => { throw new Error('ağ yok'); };
const L = motoruYukle(); L.durdur();
const TARAF_BP = 6, DILIMLER = { '15m': 900, '1h': 3600 }, YIL = 365 * 86400;
const N_L = [3, 5, 7, 10, 14, 20, 30], K_L = [1.5, 2, 2.5, 3, 3.5, 4, 5, 6], Y_L = ['wilder', 'ema'];
const ARA = process.argv[2] || null, SURE = +process.argv[3] || Infinity, BAS = Date.now();
if (ARA) mkdirSync(ARA, { recursive: true });
const coinler = JSON.parse(readFileSync(join(HAVUZ, 'liste.json'), 'utf8'));

function oku(sem, d) {
  const f = join(HAVUZ, `${sem}_${d}.bin`); if (!existsSync(f)) return null;
  const b = readFileSync(f), n = Math.floor(b.length / 56), o = new Array(n);
  for (let k = 0; k < n; k++) { const q = k * 56; o[k] = { t: b.readDoubleLE(q), o: b.readDoubleLE(q + 8), h: b.readDoubleLE(q + 16), l: b.readDoubleLE(q + 24), c: b.readDoubleLE(q + 32) }; }
  return o;
}
/** [a, b) aralığında strateji getirisi: bar başına log getiri dizisi + işlem sayısı */
function sina(B, yon, a, b) {
  const r = []; let poz = 0, islem = 0;
  for (let j = Math.max(a, 1); j < b; j++) {
    const hedef = yon[j - 1] || 0; // j-1 kapanışında bilinen yön, j açılışında uygulanır
    let g = poz * Math.log(B[j].o / B[j - 1].c);
    if (hedef !== poz) { g -= (Math.abs(hedef - poz) * TARAF_BP) / 1e4; if (hedef) islem++; poz = hedef; }
    g += poz * Math.log(B[j].c / B[j].o);
    r.push(g);
  }
  return { r, islem };
}
function olc(r, islem, sn) {
  const n = r.length; if (!n) return null;
  let s = 0, s2 = 0, tepe = 0, birik = 0, dd = 0;
  for (const x of r) { s += x; s2 += x * x; birik += x; tepe = Math.max(tepe, birik); dd = Math.min(dd, birik - tepe); }
  const ort = s / n, sd = Math.sqrt(Math.max(1e-18, s2 / n - ort * ort)), yilBar = YIL / sn;
  return { getiri: Math.expm1(s), yillik: Math.expm1(ort * yilBar), sharpe: (ort / sd) * Math.sqrt(yilBar), maxDD: Math.expm1(dd), islem, bpIslem: islem ? (s / islem) * 1e4 : 0 };
}
const ortanca = (l) => { const a = l.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : NaN; };

const sonuc = { tarih: new Date().toISOString(), maliyetTarafBp: TARAF_BP, dilim: {} };
for (const [d, sn] of Object.entries(DILIMLER)) {
  const tablo = {}; // anahtar → {is:[sharpe/coin], oos:[...], btcIS, btcOOS}
  const tutVeAl = { is: [], oos: [] };
  let coinSay = 0;
  for (const sem of coinler) {
    const af = ARA && join(ARA, `${d}_${sem}.json`);
    let P = af && existsSync(af) ? JSON.parse(readFileSync(af, 'utf8')) : null;
    if (!P) {
      if (Date.now() - BAS > SURE) { console.log('\nsüre doldu, yeniden çalıştır'); process.exit(3); }
      const B = oku(sem, d); if (!B || B.length < 5000) continue;
      const yari = Math.floor(B.length / 2);
      const bh = (a, b) => olc(B.slice(Math.max(a, 1), b).map((x, i) => Math.log(x.c / B[Math.max(a, 1) + i - 1].c)), 0, sn);
      P = { bhIS: bh(0, yari).sharpe, bhOOS: bh(yari, B.length).sharpe, gun: (B[yari].t - B[200].t) / 86400, ilk: B[0].t, son: B[B.length - 1].t, r: {} };
      for (const y of Y_L) for (const n of N_L) for (const k of K_L) {
        const yon = L.atrIz(B, n, k, y).yon;
        const a1 = sina(B, yon, 200, yari), a2 = sina(B, yon, yari, B.length);
        P.r[`${y}|${n}|${k}`] = [olc(a1.r, a1.islem, sn), olc(a2.r, a2.islem, sn)];
      }
      if (af) writeFileSync(af, JSON.stringify(P));
      process.stdout.write(d + ' ' + sem + ' ');
    }
    coinSay++;
    if (sem === 'BTCUSDT') sonuc.btcAralik = [new Date(P.ilk * 1000).toISOString().slice(0, 10), new Date(P.son * 1000).toISOString().slice(0, 10)];
    tutVeAl.is.push(P.bhIS); tutVeAl.oos.push(P.bhOOS);
    for (const key in P.r) {
      const [m1, m2] = P.r[key], [y, n, k] = key.split('|');
      const T = tablo[key] || (tablo[key] = { y, n: +n, k: +k, is: [], oos: [], isBp: [], oosBp: [], isIslemGun: [] });
      T.is.push(m1.sharpe); T.oos.push(m2.sharpe); T.isBp.push(m1.bpIslem); T.oosBp.push(m2.bpIslem); T.isIslemGun.push(m1.islem / P.gun);
      if (sem === 'BTCUSDT') { T.btcIS = m1; T.btcOOS = m2; }
    }
  }
  const satir = Object.values(tablo).map((T) => ({ y: T.y, n: T.n, k: T.k, isOrt: ortanca(T.is), oosOrt: ortanca(T.oos), isBp: ortanca(T.isBp), oosBp: ortanca(T.oosBp), islemGun: ortanca(T.isIslemGun), oosArti: T.oos.filter((v) => v > 0).length / T.oos.length, btcIS: T.btcIS, btcOOS: T.btcOOS }));
  satir.sort((a, b) => b.isOrt - a.isOrt);
  // 1. yarıda en iyi ayar ve komşuluğu (plato): komşu n/k ayarlarının ortalaması da yüksek mi?
  const komsu = (s) => satir.filter((x) => x.y === s.y && Math.abs(N_L.indexOf(x.n) - N_L.indexOf(s.n)) <= 1 && Math.abs(K_L.indexOf(x.k) - K_L.indexOf(s.k)) <= 1);
  satir.forEach((s) => { const kl = komsu(s); s.platoIS = kl.reduce((a, x) => a + x.isOrt, 0) / kl.length; });
  const plato = satir.slice().sort((a, b) => b.platoIS - a.platoIS)[0];
  const varsayilan = ['wilder|5|3.5', 'ema|10|3.5'].map((k) => satir.find((s) => `${s.y}|${s.n}|${s.k}` === k));
  sonuc.dilim[d] = { coin: coinSay, tutVeAl: { isOrt: ortanca(tutVeAl.is), oosOrt: ortanca(tutVeAl.oos) }, enIyiIS: satir.slice(0, 10), plato, varsayilan, hepsi: satir };
  console.log('\n' + d, 'coin', coinSay, '| en iyi IS', JSON.stringify(satir[0]), '\nplato', JSON.stringify(plato));
}
writeFileSync(join(BURASI, 'sonuc.json'), JSON.stringify(sonuc));
console.log('yazıldı: sonuc.json');
