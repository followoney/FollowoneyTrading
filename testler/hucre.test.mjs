// Hücre anatomisi (aggr/hucre/hucre.js): iptal ≠ işlem, durum ayrımı (sakin / denge / yukarı / emilim), duyarsızlaşma, sınırlar.
// Çalıştır: node --test testler/hucre.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const H = new Function(readFileSync(new URL('../aggr/hucre/hucre.js', import.meta.url), 'utf8') + ';return HUCRE;')();
const D = 50;
function rng(s) { let x = s >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
/** sentetik servis çerçevesi: o = {al, sat, ekleB, ekleA, iptalB, iptalA, dolumB, dolumA, hayalet, derinlik, dP} */
function cer(t, mid, o, r) {
  const z = () => new Array(D).fill(0), c = { t, mid, D, H: { b: z(), a: z() }, olay: {}, islem: [] };
  for (const k of ['ekle', 'iptal', 'dolum', 'hayalet', 'yenile']) c.olay[k] = { b: z(), a: z() };
  for (let k = 0; k < D; k++) {
    c.H.b[k] = (o.derinlik ?? 10) * (0.8 + 0.4 * r()); c.H.a[k] = (o.derinlik ?? 10) * (0.8 + 0.4 * r());
    if (k < 10) {
      c.olay.ekle.b[k] = (o.ekleB ?? 1) * r(); c.olay.ekle.a[k] = (o.ekleA ?? 1) * r();
      c.olay.iptal.b[k] = (o.iptalB ?? 1) * r(); c.olay.iptal.a[k] = (o.iptalA ?? 1) * r();
      c.olay.hayalet.b[k] = Math.min(c.olay.iptal.b[k], (o.hayalet ?? 0.2) * r()); c.olay.hayalet.a[k] = Math.min(c.olay.iptal.a[k], (o.hayalet ?? 0.2) * r());
    }
    if (k < 2) { c.olay.dolum.b[k] = (o.dolumB ?? 0.2) * r(); c.olay.dolum.a[k] = (o.dolumA ?? 0.2) * r(); }
  }
  if (o.al) c.islem.push([t, 'x', mid, o.al * (0.7 + 0.6 * r()), 0]);
  if (o.sat) c.islem.push([t, 'x', mid, -o.sat * (0.7 + 0.6 * r()), 0]);
  return c;
}
function calis(org, n, o, st) { const r = rng(st.tohum++); for (let i = 0; i < n; i++) { st.t += 250; st.mid *= Math.exp((o.dP ?? 0) * 1e-4 + (o.gurultu ?? 0.3) * 1e-4 * (r() - 0.5)); H.cerceve(org, cer(st.t, st.mid, o, r)); } }
const NORMAL = { al: 2, sat: 2, dolumB: 0.3, dolumA: 0.3 };
const noron = (org, ad) => org.noron.find((n) => n.ad === ad);

test('iptal hiçbir zaman işlem sayılmaz: yalnız iptal olan çerçevede saldırgan akış ve dolum alıcıları sıfır', () => {
  const org = H.Organizma(), st = { t: 1e12, mid: 60000, tohum: 1 };
  calis(org, 40, { al: 0, sat: 0, dolumB: 0, dolumA: 0, iptalB: 50, iptalA: 50, ekleB: 0, ekleA: 0 }, st);
  for (const n of org.noron) for (const i of [0, 1, 2, 3]) assert.equal(n.R[i].ligand, 0, n.ad + ' reseptör ' + H.RESEPTOR[i].ad);
});

test('bölücü normalizasyon: sakin, denge, yukarı ve emilim ayrı durumlardır', () => {
  const org = H.Organizma(), st = { t: 1e12, mid: 60000, tohum: 2 };
  calis(org, 600, NORMAL, st); // ölçekler oturur
  const Y = noron(org, 'Yakın');
  calis(org, 60, { al: 0.05, sat: 0.05, ekleB: 0.02, ekleA: 0.02, iptalB: 0.02, iptalA: 0.02, dolumB: 0, dolumA: 0, hayalet: 0 }, st);
  assert.equal(Y.durum, 'SAKİN', 'düşük etkinlik → SAKİN (G ' + Y.G.toFixed(2) + ', durum ' + Y.durum + ', hasar ' + Y.mito.hasar.toFixed(2) + ', A ' + Y.mekano.A.toFixed(2) + ', Grel ' + (Y.G / Y.Gort).toFixed(2) + ')');
  calis(org, 600, NORMAL, st);
  calis(org, 60, { al: 8, sat: 8, ekleB: 4, ekleA: 4, iptalB: 4, iptalA: 4, dolumB: 1.5, dolumA: 1.5 }, st);
  assert.equal(Y.durum, 'DENGE', 'yüksek ama dengeli etkinlik → DENGE (V ' + Y.V.toFixed(2) + ')');
  calis(org, 600, NORMAL, st);
  calis(org, 60, { al: 8, sat: 0.5, ekleB: 3, ekleA: 0.3, iptalB: 0.3, iptalA: 3, dolumB: 0.05, dolumA: 2, dP: 0.4 }, st);
  assert.equal(Y.durum, 'YUKARI', 'tek yönlü alış baskısı → YUKARI (V ' + Y.V.toFixed(2) + ')');
  const E = noron(org, 'Emilim');
  calis(org, 400, { ...NORMAL, al: 3, sat: 1, dP: 0.25, gurultu: 0.05 }, st); // akış fiyatı itiyor: λ > 0 öğrenilir
  calis(org, 400, { ...NORMAL, al: 1, sat: 3, dP: -0.25, gurultu: 0.05 }, st);
  calis(org, 60, { al: 10, sat: 1, dolumA: 2, dP: 0, gurultu: 0.02 }, st); // yoğun alış, fiyat kıpırdamıyor
  assert.ok(E.mekano.lambda > 0, 'fiyat tepkisi öğrenildi λ = ' + E.mekano.lambda);
  assert.equal(E.durum, 'EMİLİM', 'saldırgan alışa rağmen fiyat yerinde → EMİLİM (A ' + E.mekano.A.toFixed(2) + ', durum ' + E.durum + ', hasar ' + E.mito.hasar.toFixed(2) + ', F ' + E.mekano.F.toFixed(1) + ', Fort ' + E.mekano.Fort.toFixed(1) + ', Grel ' + (E.G / E.Gort).toFixed(2) + ')');
});

test('zar reseptörü duyarsızlaşır ve uyaran kalkınca toparlanır (Tsodyks–Markram)', () => {
  const org = H.Organizma(), st = { t: 1e12, mid: 60000, tohum: 3 }, A = noron(org, 'Akış');
  calis(org, 400, NORMAL, st);
  calis(org, 120, { ...NORMAL, al: 30 }, st);
  const dusuk = A.R[0].rho;
  assert.ok(dusuk < 0.6, 'sürekli yüksek alış saldırısında yoğunluk ' + dusuk.toFixed(2));
  calis(org, 240, { ...NORMAL, al: 0.01 }, st);
  assert.ok(A.R[0].rho > dusuk + 0.25, 'toparlandı ' + A.R[0].rho.toFixed(2));
});

test('gürültü ortamı: hayalet maruziyeti ROS ve gürültü TF\'sini yükseltir, dolum reseptörlerinin ifadesi artar', () => {
  const org = H.Organizma(), st = { t: 1e12, mid: 60000, tohum: 4 }, B = noron(org, 'Bağışıklık');
  calis(org, 400, { ...NORMAL, hayalet: 0 }, st);
  const once = { ros: B.mito.ROS, tf: B.cekirdek.TF.gurultu, ifade: B.cekirdek.ifade.guvenDolum };
  calis(org, 600, { ...NORMAL, iptalB: 6, iptalA: 6, ekleB: 6, ekleA: 6, hayalet: 6 }, st);
  assert.ok(B.cekirdek.TF.gurultu > once.tf + 0.1, 'gürültü TF ' + once.tf.toFixed(2) + ' → ' + B.cekirdek.TF.gurultu.toFixed(2));
  assert.ok(B.cekirdek.ifade.guvenDolum > once.ifade, 'dolum reseptörü ifadesi arttı');
});

test('sınırlar: uç, sıfır ve bozuk girdiyle bütün hücre değişkenleri tanımlı aralıkta kalır', () => {
  const org = H.Organizma(), r = rng(5); let t = 1e12, mid = 60000;
  for (let i = 0; i < 3000; i++) {
    t += 250; mid *= Math.exp((r() - 0.5) * 0.01);
    const o = { al: r() < 0.1 ? 1e6 : r() * 5, sat: r() < 0.1 ? NaN : r() * 5, ekleB: r() * 100, iptalA: r() < 0.05 ? Infinity : r() * 50, derinlik: r() < 0.05 ? 0 : r() * 1e4, hayalet: r() * 50 };
    H.cerceve(org, cer(t, r() < 0.01 ? NaN : mid, o, r));
  }
  for (const n of org.noron) {
    assert.ok(n.V >= -1 && n.V <= 1 && n.p >= 0.02 && n.p <= 0.98, n.ad + ' V/p');
    assert.ok(n.mito.ATP >= 0 && n.mito.ATP <= 2 && n.mito.hasar >= 0 && n.mito.hasar <= 1 && n.mito.ROS >= 0, n.ad + ' mitokondri');
    assert.ok(n.R.every((x) => x.rho >= 0.05 && x.rho <= 1 && isFinite(x.a)), n.ad + ' reseptör');
    assert.ok(n.sinaps.w.every((w) => isFinite(w) && Math.abs(w) <= 4), n.ad + ' sinaps');
    assert.ok(H.DURUMLAR.includes(n.durum));
  }
  for (const s of ['b', 'a']) for (const c of org.doku[s]) assert.ok(isFinite(c.q) && c.gerceklik >= 0 && c.gerceklik <= 1 && c.tutunma >= 0 && c.tutunma <= 1);
});
