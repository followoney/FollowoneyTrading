// Emir akışı → fiyat: üç sınama (birleşik defter kaydı üzerinde, geleceği görmeden).
// E1 eşzamanlı açıklama (veri sağlığı) · E2 ön-kayıtlı yön öngörüsü + özellik grubu ablasyonu · E3 TD(λ) hücreleri ve asistan eylem katmanı
// Kullanım: node arastirma/orderflow/deney.mjs [kayit.jsonl.gz]
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tekrarOynat, hedefEkle, OZELLIKLER } from './tekrar.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const yol = process.argv[2] || join(KOK, 'veri', 'defter_kayit', readdirSync(join(KOK, 'veri', 'defter_kayit')).filter((f) => f.endsWith('.gz')).sort().pop());
const ADIM = 2, UFUK = [10, 50, 200];
const idx = (adlar) => adlar.map((a) => OZELLIKLER.indexOf(a));
const GRUP = {
  G0_momentum: idx(['momentum', 'oynaklik']),
  G1_islem: idx(['momentum', 'oynaklik', 'akis', 'balina', 'tasfiye']),
  G2_defter_akisi: idx(['momentum', 'oynaklik', 'akis', 'balina', 'tasfiye', 'ofi_0_2', 'ofi_2_10', 'ofi_10_50', 'iptal_yakin', 'hayalet', 'yenile']),
  G3_derinlik: idx(OZELLIKLER)
};

/* ---------- küçük doğrusal cebir ---------- */
function coz(A, b) { // Gauss-Jordan (simetrik pozitif tanımlı, küçük boyut)
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]]; const d = M[c][c] || 1e-12;
    for (let k = c; k <= n; k++) M[c][k] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r) => r[n]);
}
/** sırt (ridge) regresyonu; özellikler eğitim istatistiğiyle ölçeklenir */
function ridge(X, y, lam = 1) {
  const d = X[0].length, mu = new Array(d).fill(0), sd = new Array(d).fill(0), n = X.length;
  for (const x of X) for (let j = 0; j < d; j++) mu[j] += x[j] / n;
  for (const x of X) for (let j = 0; j < d; j++) sd[j] += (x[j] - mu[j]) ** 2 / n;
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  const ym = y.reduce((a, b) => a + b, 0) / n, A = Array.from({ length: d }, () => new Array(d).fill(0)), b = new Array(d).fill(0);
  for (let i = 0; i < n; i++) { const z = X[i].map((v, j) => Math.max(-5, Math.min(5, (v - mu[j]) / sd[j]))); for (let j = 0; j < d; j++) { b[j] += z[j] * (y[i] - ym); for (let k = 0; k < d; k++) A[j][k] += z[j] * z[k]; } }
  for (let j = 0; j < d; j++) A[j][j] += lam * n * 0.01;
  const w = coz(A, b);
  return (x) => ym + x.reduce((s, v, j) => s + w[j] * Math.max(-5, Math.min(5, (v - mu[j]) / sd[j])), 0);
}
function kor(a, b) { const n = a.length; let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0; for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; } const va = saa - sa * sa / n, vb = sbb - sb * sb / n; return va > 0 && vb > 0 ? (sab - sa * sb / n) / Math.sqrt(va * vb) : NaN; }

/* ---------- E1: eşzamanlı açıklama ---------- */
function e1(S) {
  const sonuc = {};
  for (const pencere of [1, 10, 50]) {
    const X = [], y = [], ad = ['akis', 'ofi_0_2', 'ofi_2_10', 'ofi_10_50'], ix = idx(ad);
    for (let i = pencere; i < S.length; i += pencere) {
      const x = ix.map(() => 0); for (let k = i - pencere + 1; k <= i; k++) ix.forEach((j, m) => { x[m] += S[k].x[j]; });
      X.push(x); y.push(S[i].lm - S[i - pencere].lm);
    }
    if (X.length < 50) continue;
    const tekli = {}; ad.forEach((a, m) => { tekli[a] = kor(X.map((x) => x[m]), y) ** 2; });
    const f = ridge(X, y, 0.01), yh = X.map(f), ym = y.reduce((a, b) => a + b, 0) / y.length;
    const r2 = 1 - y.reduce((s, v, i) => s + (v - yh[i]) ** 2, 0) / y.reduce((s, v) => s + (v - ym) ** 2, 0);
    sonuc[(pencere * ADIM) + ' BTC'] = { n: X.length, r2_birlikte: r2, r2_tekli: tekli };
  }
  return sonuc;
}

/* ---------- E2: ön-kayıtlı öngörü (yalnız sonucu bilinen geçmişle eğit) ---------- */
function e2(S, onek = 'y') {
  const sonuc = {};
  for (const H of UFUK) {
    sonuc[H + ' BTC'] = {};
    for (const [g, ix] of Object.entries(GRUP)) {
      const P = [], Y = [], basla = Math.floor(S.length * 0.25);
      let model = null;
      for (let i = basla; i < S.length; i++) {
        const yi = S[i][onek + H]; if (!isFinite(yi)) continue;
        if (!model || (i - basla) % 150 === 0) {
          const X = [], y = [];
          for (let j = 0; j < i; j++) { if (S[j].V + H > S[i].V) break; const v = S[j][onek + H]; if (isFinite(v)) { X.push(ix.map((k) => S[j].x[k])); y.push(v); } }
          if (X.length < 200) continue;
          model = ridge(X, y, 1);
        }
        P.push(model(ix.map((k) => S[i].x[k]))); Y.push(yi);
      }
      if (P.length < 100) continue;
      const ortusme = H / ADIM, nEtkin = P.length / ortusme, ic = kor(P, Y);
      let isabet = 0, say = 0; for (let i = 0; i < P.length; i++) if (Y[i] !== 0 && P[i] !== 0) { say++; if (Math.sign(P[i]) === Math.sign(Y[i])) isabet++; }
      const y0 = 1 - Y.reduce((s, v, i) => s + (v - P[i]) ** 2, 0) / Y.reduce((s, v) => s + v * v, 0);
      sonuc[H + ' BTC'][g] = { n: P.length, n_etkin: Math.round(nEtkin), ic, ic_t: ic * Math.sqrt(Math.max(1, nEtkin - 2)) / Math.sqrt(Math.max(1e-12, 1 - ic * ic)), isabet: isabet / say, r2_sifira_gore: y0 };
    }
  }
  return sonuc;
}

/** ötelemeli hedefte eğitim de yalnız sonucu tamamen bilinen satırlarla: V_j + bos + H ≤ V_i */
function e2o(S, onek, bos) {
  const sonuc = {};
  for (const H of UFUK) {
    sonuc[H + ' BTC'] = {};
    for (const [g, ix] of Object.entries(GRUP)) {
      const P = [], Y = [], basla = Math.floor(S.length * 0.25); let model = null;
      for (let i = basla; i < S.length; i++) {
        const yi = S[i][onek + H]; if (!isFinite(yi)) continue;
        if (!model || (i - basla) % 150 === 0) { const X = [], y = []; for (let j = 0; j < i; j++) { if (S[j].V + bos + H > S[i].V) break; const v = S[j][onek + H]; if (isFinite(v)) { X.push(ix.map((k) => S[j].x[k])); y.push(v); } } if (X.length < 200) continue; model = ridge(X, y, 1); }
        P.push(model(ix.map((k) => S[i].x[k]))); Y.push(yi);
      }
      if (P.length < 100) continue;
      const nE = P.length / (H / ADIM), ic = kor(P, Y); let is = 0, say = 0;
      for (let i = 0; i < P.length; i++) if (Y[i] !== 0 && P[i] !== 0) { say++; if (Math.sign(P[i]) === Math.sign(Y[i])) is++; }
      sonuc[H + ' BTC'][g] = { n: P.length, n_etkin: Math.round(nE), ic, ic_t: ic * Math.sqrt(Math.max(1, nE - 2)) / Math.sqrt(Math.max(1e-12, 1 - ic * ic)), isabet: is / say, r2_sifira_gore: 1 - Y.reduce((s, v, i) => s + (v - P[i]) ** 2, 0) / Y.reduce((s, v) => s + v * v, 0) };
    }
  }
  return sonuc;
}

/* ---------- E3: TD(λ) hücreleri (sonsuz ufuk, hacim zamanında iskonto) ve asistan eylem katmanı ---------- */
function e3(S) {
  const ix = GRUP.G3_derinlik, d = ix.length + 1, sonuc = {};
  // çevrimiçi ölçekleme (yalnız geçmiş)
  const mu = new Array(d).fill(0), m2 = new Array(d).fill(1); let n0 = 0;
  const olcek = (x) => { const z = [1]; for (let j = 0; j < x.length; j++) z.push(Math.max(-5, Math.min(5, (x[j] - mu[j + 1]) / Math.sqrt(m2[j + 1] + 1e-12)))); return z; };
  const guncelle = (x) => { n0++; const a = Math.max(0.002, 1 / n0); for (let j = 0; j < x.length; j++) { const dlt = x[j] - mu[j + 1]; mu[j + 1] += a * dlt; m2[j + 1] += a * (dlt * dlt - m2[j + 1]); } };
  for (const tau of [20, 100]) {
    const gam = Math.exp(-ADIM / tau), lam = 0.8, alfa = 0.002;
    const w = new Array(d).fill(0), e = new Array(d).fill(0), Vt = [], G = [];
    mu.fill(0); m2.fill(1); n0 = 0;
    let zOnce = null, vOnce = 0;
    for (let i = 0; i < S.length; i++) {
      guncelle(S[i].x.filter((_, j) => ix.includes(j)));
      const z = olcek(ix.map((k) => S[i].x[k])), v = z.reduce((s, x, j) => s + w[j] * x, 0);
      if (zOnce) {
        const r = S[i].lm - S[i - 1].lm, dl = Math.max(-50, Math.min(50, r + gam * v - vOnce));
        for (let j = 0; j < d; j++) { w[j] += alfa * dl * e[j]; }
        for (let j = 0; j < d; j++) e[j] = gam * lam * e[j] + z[j];
      } else for (let j = 0; j < d; j++) e[j] = z[j];
      Vt.push(v); zOnce = z; vOnce = v;
    }
    // gerçekleşen iskontolu getiri (5τ'da kesilir)
    for (let i = 0; i < S.length; i++) { let g = 0, f = 1; for (let k = i + 1; k < S.length && S[k].V - S[i].V < 5 * tau; k++) { f *= gam; g += f / gam * (S[k].lm - S[k - 1].lm); } G.push(g); }
    const bas = Math.floor(S.length * 0.25), son = S.length - Math.ceil(5 * tau / ADIM);
    const a = Vt.slice(bas, son), b = G.slice(bas, son), ic = kor(a, b), nE = a.length / (tau / ADIM);
    sonuc['TD(λ) τ=' + tau + ' BTC'] = { n: a.length, ic, ic_t: ic * Math.sqrt(Math.max(1, nE - 2)) / Math.sqrt(Math.max(1e-12, 1 - ic * ic)) };
  }
  // asistan eylem katmanı: E2 tarzı ön-kayıtlı tahmin ŷ (50 BTC); |ŷ| > eşik ise yukarı/aşağı, değilse bekle. Ödül = işaretli getiri − eşik
  const H = 50, P = [], Y = [], basla = Math.floor(S.length * 0.25); let model = null;
  for (let i = basla; i < S.length; i++) {
    const yi = S[i]['y' + H]; if (!isFinite(yi)) continue;
    if (!model || (i - basla) % 150 === 0) { const X = [], y = []; for (let j = 0; j < i; j++) { if (S[j].V + H > S[i].V) break; const v = S[j]['y' + H]; if (isFinite(v)) { X.push(ix.map((k) => S[j].x[k])); y.push(v); } } if (X.length < 200) continue; model = ridge(X, y, 1); }
    P.push(model(ix.map((k) => S[i].x[k]))); Y.push(yi);
  }
  sonuc.asistan = {};
  for (const c of [0.5, 1, 2, 4]) {
    let top = 0, aktif = 0; for (let i = 0; i < P.length; i++) if (Math.abs(P[i]) > c) { aktif++; top += Math.sign(P[i]) * Y[i] - c; }
    sonuc.asistan['eşik ' + c + ' bp'] = { aktif_pay: aktif / P.length, ort_odul_bp: aktif ? top / aktif : null, n_aktif: aktif };
  }
  return sonuc;
}

const t0 = performance.now();
const r = await tekrarOynat(yol, { adim: ADIM });
hedefEkle(r.satirlar, UFUK);
hedefEkle(r.satirlar, UFUK, 'lmH', 'h');
hedefEkle(r.satirlar, UFUK, 'lmB', 'b');
const S = r.satirlar;
// ötelemeli hedef: sinyalden sonraki ilk 'bos' BTC'lik hareket atılır (işlem akışının defter akışından önce gelmesi ve
// gecikmeli yansıma yapaylığını ayırmak için); hedef = fiyat(V + bos + H) − fiyat(V + bos)
function otele(alan, onek, bos) {
  for (const H of UFUK) { let j0 = 0, j1 = 0; for (let i = 0; i < S.length; i++) {
    while (j0 < S.length && S[j0].V < S[i].V + bos) j0++; while (j1 < S.length && S[j1].V < S[i].V + bos + H) j1++;
    S[i][onek + H] = j1 < S.length ? S[j1][alan] - S[j0][alan] : NaN; } }
}
otele('lmB', 'o', 4); otele('lmB', 'p', 20);
// referansların birbirine göre gecikmesi: birleşik medyanın 1 adımlık değişimi, hızlı referansın geçmiş değişimiyle ne kadar ilişkili
function gecikmeKor(a, b, lag) { const x = [], y = []; for (let i = lag + 1; i < S.length; i++) { const u = S[i][a] - S[i - 1][a], v = S[i - lag][b] - S[i - lag - 1][b]; if (isFinite(u) && isFinite(v)) { x.push(u); y.push(v); } } return kor(x, y); }
const sonuc = { kayit: yol.split(/[\\/]/).pop(), okunan_satir: r.okunan, hacim_btc: Math.round(r.hacim), ornek: S.length, adim_btc: ADIM, sure_dk: S.length ? (S[S.length - 1].t - S[0].t) / 60000 : 0,
  E1_eszamanli: e1(S), E2_ongoru: e2(S), E2_hizli_referans: e2(S, 'h'), E2_binance_vadeli: e2(S, 'b'), E2_binance_oteli_4: e2o(S, 'o', 4), E2_binance_oteli_20: e2o(S, 'p', 20),
  referans_gecikme: Object.fromEntries([0, 1, 2, 3, 5].map((l) => ['birlesik_t ↔ hizli_t-' + l, gecikmeKor('lm', 'lmH', l)])),
  E3_pekistirmeli: e3(S), hesap_sn: 0 };
sonuc.hesap_sn = (performance.now() - t0) / 1000;
mkdirSync(join(KOK, 'arastirma', 'orderflow', 'sonuclar'), { recursive: true });
writeFileSync(join(KOK, 'arastirma', 'orderflow', 'sonuclar', 'deney1.json'), JSON.stringify(sonuc, null, 1));
console.log(JSON.stringify(sonuc, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v, 1));
