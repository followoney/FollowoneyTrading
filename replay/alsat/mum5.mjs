// OKX resmî kapanmış 5 dk mumları (herkese açık), 2 yıl. Float64 dizi: t o h l c v
import { writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
const D = process.argv[2] + '/m5/'; mkdirSync(D, { recursive: true });
const COIN = ['BTC', 'ETH', 'SOL', 'XRP', 'SUI', 'ARB', 'OP', 'DOT', 'BCH', 'UNI', 'APT', 'FIL'];
const SON = Date.UTC(2026, 10, 24), BAS = Date.UTC(2024, 10, 24), bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let sonraki = 0; async function sira() { const t = Date.now(), b = Math.max(t, sonraki); sonraki = b + 135; if (b > t) await bekle(b - t); }
async function cek(c, after) { for (let k = 0; k < 8; k++) { await sira(); try { const r = await fetch(`https://www.okx.com/api/v5/market/history-candles?instId=${c}-USDT-SWAP&bar=5m&limit=300&after=${after}`); const j = await r.json(); if (j.code === '0') return j.data; } catch (e) { /* */ } await bekle(800 * (k + 1)); } throw new Error(c + ' ' + after); }
async function coin(c) {
  const f = D + c + '.bin'; if (existsSync(f)) return; const m = new Map();
  // zamanı 4 parçaya böl, paralel
  const P = 4, w = (SON - BAS) / P;
  await Promise.all([...Array(P).keys()].map(async (p) => { let a = BAS + (p + 1) * w; const b = BAS + p * w; while (a > b) { const d = await cek(c, a); if (!d.length) break; for (const x of d) if (+x[0] >= BAS) m.set(+x[0], [+x[0] / 1000, +x[1], +x[2], +x[3], +x[4], +x[7] || +x[5]]); a = +d[d.length - 1][0]; } }));
  const k = [...m.keys()].sort((x, y) => x - y), o = new Float64Array(k.length * 6); k.forEach((t, i) => o.set(m.get(t), i * 6)); writeFileSync(f, Buffer.from(o.buffer)); console.log(c, k.length, new Date(k[0]).toISOString().slice(0, 10), new Date(k[k.length - 1]).toISOString().slice(0, 10));
}
const q = COIN.slice(); await Promise.all([0, 1].map(async () => { while (q.length) { const c = q.shift(); try { await coin(c); } catch (e) { console.log('HATA', e.message); } } }));
console.log('bitti');
