// JS motoru = ölçülen Python motoru mu? (gerçek veri, aynı başlangıç) + ısınma bağımsızlığı
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const SP = process.argv[2], D = SP + '/uufuk/3 Arastirma testleri/';
const src = readFileSync('C:/Users/follo/Desktop/Trading/Followoney/aggr-native/engine/fy-cekirdek.js', 'utf8');
export const { Followoney } = new Function('function clamp(x,a,b){return x<a?a:x>b?b:x}\n' + src + '\nreturn { Followoney, fyOnce };')();
export function npy(f) { const b = readFileSync(f), hl = b.readUInt16LE(8), bas = 10 + hl, n = (b.length - bas) / 48, o = []; for (let i = 0; i < n; i++) { const r = (k) => b.readDoubleLE(bas + (i * 6 + k) * 8); o.push({ t: r(0), o: r(1), h: r(2), l: r(3), c: r(4), v: r(5) }); } return o; }
if (process.argv[3] === 'kontrol') {
  writeFileSync(D + 'fy_dok.py', `import json,sys
from yp_esdeger import pine
from fy3 import durum
from fy2 import *
R={}
for f in ('BTCUSDT_1h','SOLUSDT_15m','y_DOGEUSDT_1h','eski_ADAUSDT_1h'):
    X=np.load(f+'.npy')[:20000]; a=atrp(X); at=rma(tr_(X),14); r={}
    for k in (5,2):
        pv,ev=pine(X,a,k); r['pv%d'%k]=[[int(p[0]),p[1],int(p[2]),float(p[3]),float(p[4]),int(p[5])] for p in pv]; r['ev%d'%k]=[[int(e[0]),int(e[1]),e[2],int(e[3])] for e in ev]
    B,Dw,ARD,SB,Q=durum(X,a,at); r['Q']=[None if q!=q else float(q) for q in Q]
    ev,B2=motor(X,a,at,2,kural='son'); P=dcp(X,a,2); r['itis']=[int(q['t']) for q in ozellik(X,a,at,ev,B,P,2) if q['govde']>=1.8 and q['rvol']>=2]
    R[f]=r
json.dump(R,open('fy_dok.json','w'))
`);
  const p = spawnSync('python', ['-X', 'utf8', 'fy_dok.py'], { cwd: D, encoding: 'utf8' }); if (p.status) { console.log(p.stderr.slice(-800)); process.exit(1); }
  const R = JSON.parse(readFileSync(D + 'fy_dok.json'));
  for (const f in R) {
    const l = npy(D + f + '.npy').slice(0, 20000), o = new Followoney({ bas: 200, donus: 0 }), uc = { 5: [], 2: [] }, kr = { 5: [], 2: [] }; let dF = 0, itis = [];
    const ekle = o.olcek; o.olcek = function (z, i) { const r = ekle.call(this, z, i), k = z.kat; if (r.uc) { const s = r.uc < 0 ? z.ust : z.alt; uc[k].push([i, r.uc < 0 ? 'H' : 'L', s.i, s.p, s.f, s.fi]); } if (r.k) { kr[k].push([i, r.kir, r.k.choch ? 'C' : 'B', r.k.sevI]); if (k === 2 && r.k.itis) itis.push(i); } return r; };
    l.forEach((b, i) => { o.ekle(b); const q = R[f].Q[i]; if (i > 400 && q !== null && o.aralik) { const d = q > 1 ? 1 : q < 0 ? -1 : 0; if (d !== o.durum) dF++; } });
    const es = (a, b) => JSON.stringify(a) === JSON.stringify(b), yak = (a, b) => a.length === b.length && a.every((x, i) => x[0] === b[i][0] && x[1] === b[i][1] && x[2] === b[i][2] && Math.abs(x[3] - b[i][3]) < 1e-9 * x[3] && Math.abs(x[4] - b[i][4]) < 1e-9 * x[4] && x[5] === b[i][5]);
    const iS = new Set(R[f].itis); let iF = 0; itis.filter((i) => i > 400).forEach((i) => { if (!iS.has(i)) iF++; }); const iE = R[f].itis.filter((i) => i > 400 && !itis.includes(i)).length;
    console.log(f, 'uç5', yak(uc[5], R[f].pv5), uc[5].length, 'uç2', yak(uc[2], R[f].pv2), uc[2].length, 'kır5', es(kr[5], R[f].ev5), 'kır2', es(kr[2], R[f].ev2), 'durum farkı', dF, 'itiş farkı', iF, iE, 'itiş', itis.length);
  }
  // ısınma
  let ay = 0, top = 0; for (const f of ['BTCUSDT_1h', 'ETHUSDT_15m', 'SOLUSDT_1h', 'XRPUSDT_15m']) { const l = npy(D + f + '.npy').slice(0, 9000), tam = new Followoney({}), im = []; const im1 = (o, k) => [o.ana.yapi, o.ic.yapi, o.durum, o.aralik && [o.aralik.ustI + k, o.aralik.altI + k], o.seviyeler().ust && o.seviyeler().ust.i + k, o.seviyeler().alt && o.seviyeler().alt.i + k].join(); l.forEach((b) => { tam.ekle(b); im.push(im1(tam, 0)); }); for (const N of [1000, 1500, 3000]) { let a = 0, t = 0; for (let son = 7000; son < 9000; son += 80) { const o = new Followoney({}); for (let i = son - N + 1; i <= son; i++) o.ekle(l[i]); t++; if (im1(o, son - N + 1) === im[son]) a++; } console.log(f, 'ısınma', N, a + '/' + t); } }
  const l = npy(D + 'BTCUSDT_1h.npy').slice(0, 6000), t0 = performance.now(), o = new Followoney({}); l.forEach((b) => o.ekle(b)); console.log('6000 mum', (performance.now() - t0).toFixed(0) + ' ms', JSON.stringify(o.karne), JSON.stringify(o.akisOzet()), JSON.stringify(o.tuzakSay), 'durum geçişi', o.gecisler.length);
}
