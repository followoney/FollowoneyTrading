// RADAR PRİMİTİFLERİ — radar sinyal işlemenin temel taşları, taramanın diline çevrilmiş saf (yan etkisiz) fonksiyonlar.
// Sözlük: hücre = (coin, saat); örnek = hücrenin ölçüsü (log hacim, log işlem sayısı…); kargaşa = coinin olağan davranışı;
// hedef = 14 günde ×2 olacak hücre; Doppler = ölçünün değişim hızı. D = { t (sn), o, h, l, c, v (USD), n (işlem), say } saatlik, kapanmış.
// GELECEĞE BAKMAZ: her çıktının i. değeri yalnız 0…i mumlarından hesaplanır (testler/primitif.test.mjs önek testiyle denetler).
// Öğrenilen parçalar (SPRT kayması, şablonlar, HMM) parametreyi DIŞARIDAN alır; burada öğrenme yoktur.
export const GUN = 86400, SAAT = 3600;
const medyan = (a) => { const s = Float64Array.from(a).sort(), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const ortSap = (a) => { const n = a.length; if (!n) return [NaN, NaN]; let m = 0; for (const x of a) m += x; m /= n; let v = 0; for (const x of a) v += (x - m) ** 2; return [m, Math.sqrt(v / Math.max(1, n - 1))]; };
const kum = (x) => { const r = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) r[i + 1] = r[i] + x[i]; return r; };
const L1 = (x) => Math.log(1 + Math.max(0, x));

/** UTC günlük toplamlar: gun[i] = i. mumun gün dizini, GV / GN = günlük hacim ve işlem sayısı */
export function gunluk(D) {
  const N = D.say, g0 = Math.floor(D.t[0] / GUN), gun = new Int32Array(N), GV = [], GN = [];
  for (let i = 0; i < N; i++) { const g = Math.floor(D.t[i] / GUN) - g0; gun[i] = g; GV[g] = (GV[g] || 0) + D.v[i]; GN[g] = (GN[g] || 0) + D.n[i]; }
  for (let g = 0; g < GV.length; g++) { GV[g] = GV[g] || 0; GN[g] = GN[g] || 0; }
  return { g0, gun, GV, GN };
}

/** 1) CFAR — ZAMAN EKSENİ. Sınanan hücre: son w saatin ortalama saatlik değerinin log'u. Eğitim hücreleri: koruma (⌈w/24⌉ gün) öncesindeki
 *  30 TAM günün günlük ortalamalarının (÷24) log'u. Çıktı, eşik çarpanından bağımsız "kaç gürültü birimi" değeridir; tespit = değer ≥ α.
 *    ca: (x − ortalama) / sapma          os: (x − medyan) / (1,4826 × MAD)   (sıra istatistiği: aykırı günlere dayanıklı)
 *    go: (x − büyük yarı ortalaması) / sapma   so: (x − küçük yarı ortalaması) / sapma   (eğitim penceresinin eski ve yeni 15 günü)
 *  alan: 'v' (hacim) ya da 'n' (işlem sayısı). Sapmalara taban 0,15 (log) konur: ölü coinlerde sıfıra bölünmesin. */
export function cfarZaman(D, G, w, alan = 'v') {
  const N = D.say, K = kum(D[alan]), A = alan === 'v' ? G.GV : G.GN, kg = Math.ceil(w / 24), nG = A.length;
  const ca = new Float64Array(N).fill(NaN), os = new Float64Array(N).fill(NaN), go = new Float64Array(N).fill(NaN), so = new Float64Array(N).fill(NaN), S = new Array(nG);
  for (let g = 30 + kg; g < nG; g++) {
    const R = []; for (let k = g - kg - 30; k < g - kg; k++) R.push(L1(A[k] / 24));
    const [m, s] = ortSap(R), md = medyan(R), mad = 1.4826 * medyan(R.map((y) => Math.abs(y - md))), [m1] = ortSap(R.slice(0, 15)), [m2] = ortSap(R.slice(15));
    S[g] = { m, s: Math.max(0.15, s), md, mad: Math.max(0.15, mad), buyuk: Math.max(m1, m2), kucuk: Math.min(m1, m2) };
  }
  for (let i = w - 1; i < N; i++) { const st = S[G.gun[i]]; if (!st) continue; const x = L1((K[i + 1] - K[i + 1 - w]) / w); ca[i] = (x - st.m) / st.s; os[i] = (x - st.md) / st.mad; go[i] = (x - st.buyuk) / st.s; so[i] = (x - st.kucuk) / st.s; }
  return { ca, os, go, so };
}
/** Neyman–Pearson: istenen yanlış alarm olasılığı için normal gürültüde eşik çarpanı α = Φ⁻¹(1 − Pfa) (Acklam yaklaşımı) */
export function cfarAlfa(pfa) {
  const p = 1 - pfa, a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q; return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
/** 1b / 10) KESİT: aynı saatteki bütün coinlerin değerleri (sıralı dizi) içinde x'in yeri. z = (x − medyan) / (1,4826 × MAD, taban 0,3);
 *  sira = x'ten küçük olanların payı; genis = değeri ≥ 2 olan coinlerin payı (herkes uyanıyorsa hedef değil, piyasa olayıdır). */
export function kesitOzet(sirali) {
  const n = sirali.length; if (n < 5) return null; const md = n % 2 ? sirali[n >> 1] : (sirali[n / 2 - 1] + sirali[n / 2]) / 2;
  const sap = Float64Array.from(sirali, (y) => Math.abs(y - md)).sort(), mad = 1.4826 * (n % 2 ? sap[n >> 1] : (sap[n / 2 - 1] + sap[n / 2]) / 2);
  let a = 0, b = n; while (a < b) { const q = (a + b) >> 1; if (sirali[q] < 2) a = q + 1; else b = q; }
  return { n, md, mad: Math.max(0.3, mad), genis: (n - a) / n };
}
export function kesitYer(sirali, ozet, x) { if (!ozet || !isFinite(x)) return { z: NaN, sira: NaN }; let a = 0, b = sirali.length; while (a < b) { const q = (a + b) >> 1; if (sirali[q] < x) a = q + 1; else b = q; } return { z: (x - ozet.md) / ozet.mad, sira: a / sirali.length }; }

/** 2) KARGAŞA HARİTASI: haftanın saati (168 hücre) başına log(1+değer)'in yavaş güncellenen ortalaması ve mutlak sapması (üstel, yarı ömür
 *  `yariHafta` hafta). z[i] = (bu saat − haritadaki ortalama) / sapma; harita ANCAK z hesaplandıktan sonra bu saatle güncellenir.
 *  Hücre 3 kez görülmeden z = NaN. Sürekli tekrarlayan (puan avı, gün içi düzen) hacim haritaya girer ve sinyal üretmez. */
export function kargasaZ(D, alan = 'v', yariHafta = 2) {
  const N = D.say, x = D[alan], z = new Float64Array(N).fill(NaN), mu = new Float64Array(168), sp = new Float64Array(168), say = new Int32Array(168), a = 1 - Math.pow(2, -1 / yariHafta);
  for (let i = 0; i < N; i++) {
    const hc = ((Math.floor(D.t[i] / SAAT) % 168) + 168) % 168, y = L1(x[i]);
    if (say[hc] >= 3) z[i] = (y - mu[hc]) / Math.max(0.3, 1.2533 * sp[hc]);
    if (say[hc] === 0) { mu[hc] = y; sp[hc] = 0; } else { const f = Math.max(a, 1 / (say[hc] + 1)), e = Math.abs(y - mu[hc]); mu[hc] += f * (y - mu[hc]); sp[hc] += f * (e - sp[hc]); }
    say[hc]++;
  }
  return z;
}
/** son w saatte z'nin ortalaması (NaN atlanır; yarısından azı varsa NaN) */
export function kayanOrt(z, w) { const N = z.length, r = new Float64Array(N).fill(NaN); let s = 0, k = 0; for (let i = 0; i < N; i++) { if (isFinite(z[i])) { s += z[i]; k++; } if (i >= w && isFinite(z[i - w])) { s -= z[i - w]; k--; } if (i >= w - 1 && k >= w / 2) r[i] = s / k; } return r; }

/** 3) MTI / DOPPLER: x'in gecikmeli farkları. tek = x[i] − x[i−k] (iki darbeli iptalci: kalıcı seviye silinir, hız kalır),
 *  cift = tek[i] − tek[i−k] = x[i] − 2x[i−k] + x[i−2k] (üç darbeli: sabit hız da silinir, ivme kalır). */
export function mti(x, k) { const N = x.length, tek = new Float64Array(N).fill(NaN), cift = new Float64Array(N).fill(NaN); for (let i = k; i < N; i++) { tek[i] = x[i] - x[i - k]; if (i >= 2 * k) cift[i] = x[i] - 2 * x[i - k] + x[i - 2 * k]; } return { tek, cift }; }
/** son w saatin ortalama saatlik değerinin log'u (MTI'nin girdisi) */
export function logOrt(D, w, alan = 'v') { const N = D.say, K = kum(D[alan]), r = new Float64Array(N).fill(NaN); for (let i = w - 1; i < N; i++) r[i] = L1((K[i + 1] - K[i + 1 - w]) / w); return r; }

/** 5) M-of-N (izlemeden önce tespit): son N saatte z ≥ esik olan saatlerin payı (M/N). Tespit = pay ≥ M/N. */
export function mOfN(z, N_, esik) { const N = z.length, r = new Float64Array(N).fill(NaN); let s = 0; for (let i = 0; i < N; i++) { if (z[i] >= esik) s++; if (i >= N_ && z[i - N_] >= esik) s--; if (i >= N_ - 1) r[i] = s / N_; } return r; }

/** 6) WALD SPRT (tekrarlı): H0: z ~ N(0,1) (normal), H1: z ~ N(δ,1) (patlama öncesi). Saatlik artış = Σ_kanal (δ·z − δ²/2), z ±4'e kırpılır.
 *  Λ alt sınır B = ln(β/(1−α))'ya inince 0'dan yeniden başlar (CUSUM'un genellemesi: tek kanalda k = δ/2 olan CUSUM'dur);
 *  üst sınır A = ln((1−β)/α) geçilince "tespit" olur, Λ en çok 3A'da tutulur. kanallar = [z dizileri], delta = [δ'lar] (öğrenmeden gelir).
 *  Çıktı: lam (birikimli kanıt), gec (son tespitten bu yana saat; hiç yoksa NaN). */
export function sprt(kanallar, delta, alfa = 0.01, beta = 0.2) {
  const N = kanallar[0].length, A = Math.log((1 - beta) / alfa), B = Math.log(beta / (1 - alfa)), lam = new Float64Array(N), gec = new Float64Array(N).fill(NaN); let L = 0, son = -1;
  for (let i = 0; i < N; i++) {
    let d = 0; for (let q = 0; q < kanallar.length; q++) { const z = kanallar[q][i]; if (isFinite(z)) d += delta[q] * Math.max(-4, Math.min(4, z)) - (delta[q] * delta[q]) / 2; }
    L += d; if (L <= B) L = 0; if (L >= A) son = i; if (L > 3 * A) L = 3 * A; lam[i] = L; if (son >= 0) gec[i] = i - son;
  }
  return { lam, gec, A, B };
}

/** 4) UYUMLU SÜZGEÇ — günlük iz penceresi. g. gün için (g dahil DEĞİL: önceki `uz` TAM gün) üç kanal: log günlük hacim, log günlük işlem
 *  sayısı, log gün sonu kapanışı. Her kanal pencere içinde ortalaması 0, normu 1 yapılır (yalnız BİÇİM kalır); düz kanal 0 olur.
 *  Dönüş: Float32Array(3·uz) ya da pencere yetmiyorsa null. kap[g] = g. günün son kapanışı. */
export function gunPencere(G, kap, g, uz = 14) {
  if (g - uz < 0) return null; const P = new Float32Array(3 * uz);
  [G.GV, G.GN, kap].forEach((A, q) => { let m = 0; const y = []; for (let k = g - uz; k < g; k++) { const v = q === 2 ? Math.log(Math.max(1e-12, A[k] || 1e-12)) : L1(A[k]); y.push(v); m += v; } m /= uz; let nr = 0; for (let k = 0; k < uz; k++) { y[k] -= m; nr += y[k] * y[k]; } nr = Math.sqrt(nr); for (let k = 0; k < uz; k++) P[q * uz + k] = nr > 1e-9 ? y[k] / nr : 0; });
  return P;
}
/** gün sonu kapanışları (o gün mum yoksa önceki günün değeri) */
export function gunKapanis(D, G) { const kap = new Array(G.GV.length).fill(NaN); for (let i = 0; i < D.say; i++) kap[G.gun[i]] = D.c[i]; for (let g = 1; g < kap.length; g++) if (!isFinite(kap[g])) kap[g] = kap[g - 1]; return kap; }
/** normalleştirilmiş çapraz korelasyon (iki pencere de kanal başına birim normlu → kanal ortalaması; −1…1) */
export function ncc(P, S) { let s = 0; for (let k = 0; k < P.length; k++) s += P[k] * S[k]; return s / 3; }

/** 7) REJİM TAKİBİ — köşegen Gauss gizli Markov modeli, yalnız İLERİ süzgeç (düzeltme yok). M = { pi[K], A[K][K], mu[K][d], sd[K][d] }.
 *  gozlem[g] = d boyutlu vektör ya da null (eksik gün: yalnız geçiş uygulanır). Dönüş: post[g] = P(durum | 0…g gözlemleri). */
export function hmmSuz(M, gozlem) {
  const K = M.pi.length, T = gozlem.length, post = new Array(T); let a = M.pi.slice();
  for (let g = 0; g < T; g++) {
    if (g) { const y = new Array(K).fill(0); for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) y[j] += a[i] * M.A[i][j]; a = y; }
    const o = gozlem[g];
    if (o) { let top = 0; const b = hmmOlab(M, o); for (let k = 0; k < K; k++) { a[k] *= b[k]; top += a[k]; } if (top > 0) for (let k = 0; k < K; k++) a[k] /= top; else a = new Array(K).fill(1 / K); }
    post[g] = a.slice();
  }
  return post;
}
export function hmmOlab(M, o) { const K = M.pi.length, b = new Array(K); let enb = -Infinity; for (let k = 0; k < K; k++) { let l = 0; for (let q = 0; q < o.length; q++) { const s = M.sd[k][q], e = (o[q] - M.mu[k][q]) / s; l += -0.5 * e * e - Math.log(s); } b[k] = l; if (l > enb) enb = l; } for (let k = 0; k < K; k++) b[k] = Math.exp(b[k] - enb); return b; }
/** HMM günlük gözlemi (g. TAM gün): [log hacim − önceki 30 günün log medyanı, aynısı işlem sayısı, günlük log getiri (±0,7), log(gün aralığı ÷ kapanış)] */
export function hmmGozlem(D, G, kap) {
  const nG = G.GV.length, yuk = new Array(nG).fill(-Infinity), dus = new Array(nG).fill(Infinity), O = new Array(nG).fill(null);
  for (let i = 0; i < D.say; i++) { const g = G.gun[i]; if (D.h[i] > yuk[g]) yuk[g] = D.h[i]; if (D.l[i] < dus[g]) dus[g] = D.l[i]; }
  for (let g = 31; g < nG; g++) {
    if (!isFinite(yuk[g]) || !(kap[g] > 0) || !(kap[g - 1] > 0)) continue; const rv = [], rn = []; for (let k = g - 30; k < g; k++) { rv.push(L1(G.GV[k])); rn.push(L1(G.GN[k])); }
    O[g] = [Math.max(-6, Math.min(6, L1(G.GV[g]) - medyan(rv))), Math.max(-6, Math.min(6, L1(G.GN[g]) - medyan(rn))), Math.max(-0.7, Math.min(0.7, Math.log(kap[g] / kap[g - 1]))), Math.max(-7, Math.min(1, Math.log(Math.max(1e-6, (yuk[g] - dus[g]) / kap[g]))))];
  }
  return O;
}

/** 8) HAWKES çekirdeği: olaylar (zamana göre sıralı t dizisi) üzerinde Σ exp(−(t − t_i)/τ), yalnız t_i ≤ t; `haric` = bu coinin kendi olay zamanları kümesi */
export function hawkesCok(T, t, tau, haric) { let a = 0, b = T.length - 1; while (a <= b) { const q = (a + b) >> 1; if (T[q] <= t) a = q + 1; else b = q - 1; } let s = 0; for (let k = b; k >= 0 && T[k] > t - 10 * tau; k--) if (!haric || !haric.has(T[k])) s += Math.exp(-(t - T[k]) / tau); return s; }
/** dal oranı (kritikliğe yakınlık) — Hardiman–Bouchaud moment kestirimi: pencerelerdeki olay sayılarının ortalaması m, varyansı v için
 *  n ≈ 1 − √(m / v) (v ≤ m ise 0: Poisson'dan farksız). sayim = t'den ÖNCEKİ tam günlerin olay sayıları. */
export function dalOrani(sayim) { const [m, s] = ortSap(sayim), v = s * s; return m > 0 && v > m ? 1 - Math.sqrt(m / v) : 0; }

/** 11) LİKİDASYON HARİTASI (yaklaşım; gerçek likidasyon kaydı yok). Açık pozisyon (adet) arttıkça, artışın yarısı o saatin tipik fiyatından
 *  ((h+l+c)/3) açılmış SHORT sayılır ve kaldıraç karışımına dağıtılır; her dilimin likidasyon fiyatı p·(1 + 1/L)/(1 + bakım + komisyon).
 *  Mumun en yükseği bir dilimin likidasyon fiyatını geçince o dilim silinir; açık pozisyon düşünce bütün dilimler aynı oranda küçülür.
 *  oi[i] = i. saatin sonundaki açık pozisyon (adet) ya da NaN. Çıktı: yakin10 / yakin20 = kapanışın %10 / %20 üstüne kadar olan short
 *  likidasyon kümesi ÷ açık pozisyon (0…1). */
export function likidasyonHaritasi(D, oi, karisim = [[5, 0.2], [10, 0.35], [20, 0.3], [50, 0.15]], bakim = 0.01, kom = 0.0005) {
  const N = D.say, yakin10 = new Float64Array(N).fill(NaN), yakin20 = new Float64Array(N).fill(NaN); let dilim = [], onceki = NaN;
  for (let i = 0; i < N; i++) {
    const o = oi[i]; if (dilim.length) dilim = dilim.filter((d) => d.p > D.h[i]);
    if (isFinite(o) && isFinite(onceki)) {
      const fark = o - onceki;
      if (fark > 0) { const p = (D.h[i] + D.l[i] + D.c[i]) / 3; for (const [L, a] of karisim) { const lp = (p * (1 + 1 / L)) / (1 + bakim + kom); if (lp > D.h[i]) dilim.push({ p: lp, q: 0.5 * fark * a }); } }
      else if (fark < 0 && onceki > 0) { const k = Math.max(0, o / onceki); for (const d of dilim) d.q *= k; }
      if (dilim.length > 4000) dilim = dilim.filter((d) => d.q > 1e-9 * o).slice(-4000);
    }
    if (isFinite(o)) { onceki = o; let a = 0, b = 0; for (const d of dilim) { if (d.p <= 1.1 * D.c[i]) a += d.q; if (d.p <= 1.2 * D.c[i]) b += d.q; } yakin10[i] = o > 0 ? Math.min(1, a / o) : NaN; yakin20[i] = o > 0 ? Math.min(1, b / o) : NaN; }
  }
  return { yakin10, yakin20 };
}
