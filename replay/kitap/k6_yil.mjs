// gemideki çekirdekle son tablo: BTC ETH SOL, dilim × yıl × coin; ayrıca üst üste kayıp, düşüş, eğri (json)
import { UC, seri } from './kitap.mjs';
import { topla } from './pa_sina.mjs';
import { FyAlSat } from './k6_es.mjs';
import { kume } from './kitap_kume.mjs';
import { writeFileSync } from 'node:fs';
const m = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), out = {};
for (const k of [5, 10, 15, 30, 45, 60, 120, 240]) for (const cikis of ['ic', 'ana']) {
  const hep = []; for (const c of UC) { const l5 = seri(c, ['m5g', 'm5e', 'm5']), l = topla(l5, k * 60), z = new FyAlSat({ sn: k * 60, cikis }), q = z.kapat; z.kapat = function (r, i) { hep.push({ R: r.R, bp: r.bp, t: l[r.gi].t, tc: l[r.ci].t, c, y: r.yon, yl: r.yildiz, sure: r.ci - r.gi }); q.call(this, r, i); }; l.forEach((b) => z.ekle(b)); }
  hep.sort((a, b) => a.t - b.t); out[k + cikis] = hep; const x = hep.map((r) => r.R), R2 = hep.map((r) => ({ ...r, o: { ad: r.c } })), yil = {}; hep.forEach((r) => { const y = new Date(r.t * 1000).getUTCFullYear(); (yil[y] = yil[y] || []).push(r.R); });
  let kk = 0; for (const c of UC) { let s = 0; hep.filter((r) => r.c === c).forEach((r) => { if (r.R <= 0) { s++; kk = Math.max(kk, s); } else s = 0; }); } let e = 0, t = 0, dd = 0; hep.forEach((r) => { e += r.R; t = Math.max(t, e); dd = Math.max(dd, t - e); });
  console.log(String(k).padStart(3) + 'dk ' + cikis.padEnd(3), String(x.length).padStart(4), '%' + (100 * x.filter((v) => v > 0).length / x.length).toFixed(0), m(x).toFixed(3), 't' + kume(R2).toFixed(1), UC.map((c) => c + ' ' + m(hep.filter((r) => r.c === c).map((r) => r.R)).toFixed(2)).join(' '), '| yıllar', Object.entries(yil).map(([y, a]) => y.slice(2) + ':' + m(a).toFixed(2)).join(' '), '| üst üste kayıp', kk, 'düşüş ' + dd.toFixed(0) + 'R toplam ' + e.toFixed(0) + 'R', 'AL ' + m(hep.filter((r) => r.y > 0).map((r) => r.R)).toFixed(2) + ' SAT ' + m(hep.filter((r) => r.y < 0).map((r) => r.R)).toFixed(2), 'süre ' + hep.map((r) => r.sure).sort((a, b) => a - b)[hep.length >> 1] + ' mum');
}
writeFileSync(process.argv[2] + '/k6.json', JSON.stringify(out));
