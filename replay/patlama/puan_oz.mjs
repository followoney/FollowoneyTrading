// Puan formülünün izleri (dönüşümler). puan.mjs (öğrenme) ve sınav aynı tanımı kullanır.
const kirp = (x, a, b) => (isFinite(x) ? Math.min(b, Math.max(a, x)) : 0), lg = (x) => Math.log(Math.max(1e-3, x || 1e-3));
export const OZ = {
  lv1: (x) => lg(x.vk1), lv3: (x) => lg(x.vk3), lv24: (x) => lg(x.vk24), ln1: (x) => lg(x.nk1), lsz: (x) => kirp(lg(x.sz), -2, 2),
  r1: (x) => kirp(x.r1, -0.5, 0.5), r3: (x) => kirp(x.r3, -0.5, 0.5), r24: (x) => kirp(x.r24, -0.8, 1), r72: (x) => kirp(x.r72, -0.9, 2),
  buy3: (x) => kirp(x.buy3, 0.2, 0.8), buy24: (x) => kirp(x.buy24, 0.3, 0.7), lses: (x) => kirp(lg(x.sessiz), -3, 3), tepe90: (x) => kirp(x.tepe90, 0, 1),
  ldip: (x) => kirp(lg(x.dip30), 0, 3), ldar: (x) => kirp(lg(x.dar72), -5, 1), lyas: (x) => Math.log(1 + Math.max(0, x.yas)), llik: (x) => lg(x.likit),
  alpha: (x) => x.alpha, meme: (x) => x.meme, btc24: (x) => kirp(x.btc24, -0.2, 0.2), luyku: (x) => kirp(lg(x.uyku + 0.1), -3, 6), r7g: (x) => kirp(x.r7g, -0.9, 2), isiO: (x) => kirp(x.isiO, 0, 5),
  fon: (x) => kirp(1e4 * x.fon, -50, 50), fon7g: (x) => kirp(1e4 * x.fon7g, -50, 50), fonMin7g: (x) => kirp(1e4 * x.fonMin7g, -100, 50),
};

/** dondurulmuş model ile puan: model = { AD, mu, sd, w } */
export function puanla(M, x) { let s = M.w[0]; for (let k = 0; k < M.AD.length; k++) s += M.w[k + 1] * ((OZ[M.AD[k]](x) - M.mu[k]) / M.sd[k]); return s; }
