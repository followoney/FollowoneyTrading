// Sahte AL/SAT sinyali ölçümü (v53): ATR İz (Vervoort) yön dönüşleri, 1 yıllık BTC / ETH / SOL mumlarında.
// Sahte sinyal = yön dönüşünden sonra fiyat yeni yönde 1 ATR bile gitmeden ters dönüş gelmesi (testere).
// Süzgeçler ilk yarıda seçilir, ikinci yarıda (görülmemiş veri) sınanır. Ücret: 10 bp gidiş-dönüş.
// Kullanım: node arastirma/sahte_sinyal/olc.mjs <veri klasörü>
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { motoruYukle } from '../../aggr/engine/birlestir.mjs';

const KLASOR = process.argv[2] || 'veri/havuz';
const L = motoruYukle(); L.durdur();
const atrIz = L.atrIz;

function oku(f) {
  const b = readFileSync(f), n = Math.floor(b.length / 56), o = [];
  for (let i = 0; i < n; i++) { const k = i * 56; o.push({ t: b.readDoubleLE(k), o: b.readDoubleLE(k + 8), h: b.readDoubleLE(k + 16), l: b.readDoubleLE(k + 24), c: b.readDoubleLE(k + 32), v: b.readDoubleLE(k + 40), va: b.readDoubleLE(k + 48) }); }
  return o;
}
function ema(d, n) { const a = 2 / (n + 1), o = new Float64Array(d.length); let m = d[0]; for (let i = 0; i < d.length; i++) { m = i ? m + a * (d[i] - m) : d[i]; o[i] = m; } return o; }
// Kaufman verimlilik oranı: |net yol| / toplam yol (1 = düz trend, 0 = testere)
function er(B, i, n) { if (i < n) return NaN; let s = 0; for (let k = i - n + 1; k <= i; k++) s += Math.abs(B[k].c - B[k - 1].c); return s ? Math.abs(B[i].c - B[i - n].c) / s : 0; }

/** sinyalleri üretir: süzgeç f(i, yon) false dönerse o dönüş atlanır (pozisyon eski yönde kalır) */
function sinyaller(B, Z, f) {
  const S = []; let poz = 0;
  for (let i = 1; i < B.length; i++) {
    const y = Z.yon[i]; if (!y || y === poz) continue;
    if (f && !f(i, y)) continue; // süzgeç geçmezse beklenir; yön sürdükçe sonraki mumlarda yeniden bakılır (onay gecikmesi)
    S.push({ i, y, p: B[i].c, atr: Z.atr[i] }); poz = y;
  }
  return S;
}
/** her sinyal bir sonrakine kadar tutulur (her zaman piyasada); sahte = yeni yönde 1 ATR gitmeden ters sinyal */
function karne(B, S, i0, i1) {
  const T = S.filter((s) => s.i >= i0 && s.i < i1);
  let n = 0, sahte = 0, net = 0, kaz = 0;
  for (let k = 0; k + 1 < T.length; k++) {
    const a = T[k], b = T[k + 1]; let en = 0;
    for (let i = a.i + 1; i <= b.i; i++) en = Math.max(en, a.y > 0 ? B[i].h - a.p : a.p - B[i].l);
    const r = a.y * (b.p - a.p) / a.p * 1e4 - 10; n++; net += r; if (r > 0) kaz++;
    if (en < a.atr) sahte++;
  }
  return { n, sahte: n ? +(sahte / n * 100).toFixed(1) : 0, bp: n ? +(net / n).toFixed(1) : 0, kazanan: n ? +(kaz / n * 100).toFixed(1) : 0, toplam: Math.round(net) };
}

const DOSYA = ['BTCUSDT_15m', 'ETHUSDT_15m', 'SOLUSDT_15m', 'BTCUSDT_1h', 'BTCUSDT_5m'];
const SUZ = {
  yok: () => () => true,
  // 1) iki kapanış onayı: art arda iki mum yeni yönde kapanmalı (sinyal 1 mum gecikir, geleceğe bakmaz)
  ikiKapanis: (B, Z) => (i, y) => Z.yon[i - 1] === y,
  // 2) ATR tamponu: kapanış iz çizgisini 0,25 ATR aşmalı
  tampon: (B, Z) => (i, y) => y * (B[i].c - Z.iz[i]) >= 0.25 * Z.atr[i],
  // 3) ana eğilim: EMA 200 yönünde
  ema200: (B) => { const e = ema(B.map((b) => b.c), 200); return (i, y) => y * (B[i].c - e[i]) > 0; },
  // 4) yatay piyasa süzgeci: 20 mum verimlilik oranı ≥ 0,25
  verim: (B) => (i) => er(B, i, 20) >= 0.25,
  // 5) hacim onayı: dönüş mumunun hacmi son 50 mum ortancasının üstünde ve akış yönü uyumlu
  hacim: (B) => (i, y) => { if (i < 50) return false; const v = B.slice(i - 50, i).map((b) => b.v).sort((a, b) => a - b)[25]; const al = B[i].v > 0 ? B[i].va / B[i].v : 0.5; return B[i].v > v && (y > 0 ? al > 0.5 : al < 0.5); },
  // 6) birleşik: verim + ema200
  verimEma: (B) => { const e = ema(B.map((b) => b.c), 200); return (i, y) => er(B, i, 20) >= 0.25 && y * (B[i].c - e[i]) > 0; }
};

const sonuc = {};
for (const d of DOSYA) {
  const f = join(KLASOR, d + '.bin'); if (!existsSync(f)) continue;
  const B = oku(f), Z = atrIz(B, 5, 3.5, 'wilder'), yari = Math.floor(B.length / 2);
  sonuc[d] = {};
  for (const [ad, mk] of Object.entries(SUZ)) {
    const S = sinyaller(B, Z, mk(B, Z));
    sonuc[d][ad] = { ilk: karne(B, S, 200, yari), ikinci: karne(B, S, yari, B.length) };
  }
}
console.log(JSON.stringify(sonuc, null, 1));
