// DEĞERLENDİRME — kural listesini bir dönemde bütün kontratlar üzerinde ölçer.
// Her kural için: sinyal (aynı kontratta 72 saat soğuma), isabet = 7 günde ikiye katlanma, kaç kat taban (rastgele saat),
// 3 günde +%50, olası en yüksek kazanç ve 3 gündeki en derin düşüş (medyan), iki işlem kuralı (ön kayıtlı, maliyet %0,3):
// A) 7 gün tut; B) +%50 hedef / −%20 stop / 7 gün. Yakalama = dönemdeki patlama olaylarının kaçında, hâlâ ikiye katlanabilecek
// bir saatte kural doğruydu; "kalan kat" = o ilk saatten sonra fiyatın ulaştığı en yüksek / o saatin kapanışı.
import { liste, oku, hesapla, btcHarita, islemB, islemC, islemD, islemGeri, isiHazirla, yaris, MALIYET } from '../../tarama/ortak.mjs';
import { gunlukSinyaller } from './gunluk.mjs';
const SOGUMA = 72 * 3600;
const md = (a) => { const s = a.filter(isFinite).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const ort = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
// haftaya öbeklenmiş t: aynı haftadaki sinyaller tek gözlem sayılır (piyasa çapında dalgalar güveni şişirmesin)
const haftaT = (S, k) => { const G = new Map(); for (const x of S) { const w = Math.floor(x.t / 604800), g = G.get(w) || [0, 0]; g[0] += x[k]; g[1]++; G.set(w, g); } return tstat([...G.values()].map((g) => g[0] / g[1])); };
const tstat = (a) => { const n = a.length, m = ort(a); if (n < 3) return NaN; const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); return v > 0 ? m / Math.sqrt(v / n) : NaN; };

/** kurallar: [{ ad, f: (x) => bool }] · donem: { bas, son } (sn) · haric: Set (sayıma girmeyen kontratlar) */
// G1: ateş hareketinin yarısı geri gelince al, stop ateş tabanı (3 saat önceki kapanış) × 0,97, hedef 3 R · G2: −%10'da al, stop −%25, hedef +%50
function geriIslem(D, x) {
  const i = x.i, c = D.c[i], taban = D.c[i - 3], lim1 = c - 0.5 * (c - taban), st1 = taban * 0.97;
  const G1 = lim1 > st1 && lim1 < c ? islemGeri(D, i, lim1, st1, lim1 + 3 * (lim1 - st1)) : null, l2 = c * 0.9;
  return { G1, G2: islemGeri(D, i, l2, l2 * 0.75, l2 * 1.5) };
}
export function degerlendir(kurallar, donem, haric = new Set()) {
  const BTC = btcHarita(), L = liste(), ISI = isiHazirla();
  const K = kurallar.map((k) => ({ ...k, sin: [], olayYak: 0, kalan: [] }));
  let saat = 0, poz = 0, olaySay = 0, kont = 0; const tabanA = [], tabanB = [], tabanC = [];
  for (const m of L) {
    if (haric.has(m.s)) continue;
    const D = oku(m.s); if (!D) continue;
    const X = hesapla(D, m, BTC, ISI).filter((x) => x.t >= donem.bas && x.t <= donem.son && isFinite(x.y168)); if (!X.length) continue; kont++;
    const GS = gunlukSinyaller(D); for (const x of X) { const g = GS.get(x.i); x.abdullah = g ? g.abdullah : false; x.abdullahOrj = g ? g.abdullahOrj : false; x.ust1a = g ? g.ust1a : false; x.profesor = g ? g.profesor : false; }
    // olaylar: ardışık (≤ 24 saat boşluklu) katlanır saatler
    const olay = new Int32Array(X.length).fill(-1); let no = -1, sonT = -Infinity;
    X.forEach((x, j) => { if (x.y168 >= 2) { if (x.t - sonT > 24 * 3600) { no++; olaySay++; } olay[j] = no; sonT = x.t; } });
    for (const x of X) { saat++; if (x.y168 >= 2) poz++; if (x.t % (24 * 3600) === 0) { tabanA.push(x.k168 - 1 - MALIYET); tabanB.push(islemB(D, x.i)); tabanC.push(islemC(D, x.i)); } }
    for (const k of K) {
      let son = -Infinity; const yak = new Set();
      X.forEach((x, j) => {
        if (!k.f(x)) return;
        if (olay[j] >= 0 && !yak.has(olay[j])) { yak.add(olay[j]); k.kalan.push(x.y168); }
        if (x.t - son < SOGUMA) return; son = x.t;
        k.sin.push({ s: m.s, t: x.t, y168: x.y168, y72: x.y72, d72: x.d72, A: x.k168 - 1 - MALIYET, B: islemB(D, x.i), C: islemC(D, x.i), Dx: islemD(D, x.i), yr: yaris(D, x.i), yr24: yaris(D, x.i, 1.2, 24), ...geriIslem(D, x) });
      });
      k.olayYak += yak.size;
    }
  }
  const taban = poz / saat;
  const satir = (ad, S, olayYak, kalan) => {
    const n = S.length, isabet = S.filter((x) => x.y168 >= 2).length / n, A = S.map((x) => x.A), B = S.map((x) => x.B), C = S.map((x) => x.C);
    const coin = new Set(S.map((x) => x.s)).size, isabetCoin = new Set(S.filter((x) => x.y168 >= 2).map((x) => x.s)).size;
    const Dd = S.map((x) => x.Dx), g1 = S.filter((x) => x.G1 !== null), g2 = S.filter((x) => x.G2 !== null);
    const yu = S.filter((x) => x.yr === 1).length, ya = S.filter((x) => x.yr === -1).length, yu2 = S.filter((x) => x.yr24 === 1).length, ya2 = S.filter((x) => x.yr24 === -1).length;
    return { ad, n, coin, isabet, yon: yu / (yu + ya), yonN: yu + ya, yon24: yu2 / (yu2 + ya2), yon24N: yu2 + ya2, cokus: ya / n, kat: isabet / taban, isabetCoin, y50: S.filter((x) => x.y72 >= 1.5).length / n, enYuk: md(S.map((x) => x.y168)), dusus: md(S.map((x) => x.d72)),
      Aort: ort(A), Amd: md(A), Akaz: A.filter((x) => x > 0).length / n, Bort: ort(B), Bt: haftaT(S, 'B'), Bkaz: B.filter((x) => x > 0).length / n, Cort: ort(C), Ct: haftaT(S, 'C'), Ckaz: C.filter((x) => x > 0).length / n, Cmd: md(C), G1d: g1.length / n, G1o: ort(g1.map((x) => x.G1)), G1t: haftaT(g1, 'G1'), G2d: g2.length / n, G2o: ort(g2.map((x) => x.G2)), G2t: haftaT(g2, 'G2'), Dort: ort(Dd), Dt: haftaT(S, 'Dx'), Dkaz: Dd.filter((x) => x > 0).length / n, yakala: olayYak / olaySay, kalanKat: md(kalan) };
  };
  return { kont, saat, taban, olaySay, tabanA: ort(tabanA), tabanB: ort(tabanB), tabanC: ort(tabanC), sonuc: K.map((k) => (k.sin.length ? satir(k.ad, k.sin, k.olayYak, k.kalan) : { ad: k.ad, n: 0 })), sinyaller: Object.fromEntries(K.map((k) => [k.ad, k.sin])) };
}
export function tablo(R) {
  const p = (x, d = 1) => (isFinite(x) ? (100 * x).toFixed(d) : '-'), f = (x, d = 2) => (isFinite(x) ? x.toFixed(d) : '-');
  const S = [`${R.kont} kontrat · ${R.saat} saat · taban: rastgele saatte 7 günde ×2 = %${p(R.taban, 3)} · patlama olayı ${R.olaySay} · rastgele gün başı alım: A ${p(R.tabanA)}% B ${p(R.tabanB)}% C ${p(R.tabanC)}%`, '',
    'kural                               sinyal  coin  isabet%  ×taban  isb.coin  3g+50%  enYük(md) düşüş3g(md) | A:7g tut ort% md% kaz% | B:+50/−20 ort% tH  kaz% | C:iz süren ort% tH kaz% md% | yakalama% kalanKat | YÖN: önce×1.5 %  (karar n) önce÷1.5 olan% | D:+50/−33 ort% tH kaz% | 24s: önce×1.2 % (n) | G1 dolum% ort% tH | G2 dolum% ort% tH'];
  for (const r of R.sonuc) {
    if (!r.n) { S.push(`${r.ad.padEnd(36)} sinyal yok`); continue; }
    S.push(`${r.ad.padEnd(36)}${String(r.n).padStart(6)}${String(r.coin).padStart(6)}${p(r.isabet, 2).padStart(9)}${f(r.kat, 1).padStart(8)}${String(r.isabetCoin).padStart(10)}${p(r.y50).padStart(8)}${f(r.enYuk).padStart(11)}${f(r.dusus).padStart(12)} |${p(r.Aort).padStart(13)}${p(r.Amd).padStart(5)}${p(r.Akaz, 0).padStart(5)} |${p(r.Bort).padStart(14)}${f(r.Bt, 1).padStart(5)}${p(r.Bkaz, 0).padStart(6)} |${p(r.Cort).padStart(15)}${f(r.Ct, 1).padStart(5)}${p(r.Ckaz, 0).padStart(5)}${p(r.Cmd).padStart(5)} |${p(r.yakala).padStart(10)}${f(r.kalanKat).padStart(9)} |${p(r.yon).padStart(9)}${('(' + r.yonN + ')').padStart(9)}${p(r.cokus).padStart(8)} |${p(r.Dort).padStart(10)}${f(r.Dt, 1).padStart(5)}${p(r.Dkaz, 0).padStart(5)} |${p(r.yon24).padStart(8)}${('(' + r.yon24N + ')').padStart(8)} |${p(r.G1d, 0).padStart(5)}${p(r.G1o).padStart(6)}${f(r.G1t, 1).padStart(5)} |${p(r.G2d, 0).padStart(5)}${p(r.G2o).padStart(6)}${f(r.G2t, 1).padStart(5)}`);
  }
  return S.join('\n');
}
