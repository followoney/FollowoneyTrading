// BİRLEŞİK DEFTER SERVİSİ — aggr.trade'in desteklediği CEX + DEX BTC defterleri ve işlemleri tek yerde.
// Yalnız herkese açık okuma; emir gönderilmez. Bağımlılık yok (Node ≥ 22: küresel WebSocket ve fetch).
// Kullanım:
//   node aggr/defter/servis.mjs                      → http://127.0.0.1:8767  (/durum JSON, /akis SSE çerçeveleri)
//   node aggr/defter/servis.mjs --kayit --sure 60    → 60 dk ham olay kaydı: veri/defter_kayit/*.jsonl.gz
//   node aggr/defter/servis.mjs --yoklama 40         → 40 sn çalış, borsa sağlık raporu yaz, çık
//   --borsa binance_f,okx_f                          → yalnız seçilen borsalar
import http from 'node:http';
import zlib from 'node:zlib';
import { mkdirSync, createWriteStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Kitap, Ayirici, goruntuFarki } from './kitap.mjs';
import { BORSALAR, BAGLANMAYAN } from './borsalar.mjs';
import { cerceve } from './birlesik.mjs';
import os from 'node:os';
// yük altında da 250 ms'de bir çerçeve üretilsin: süreç önceliği "normalin üstü" (yetki yoksa sessizce olduğu gibi kalır)
try { os.setPriority(0, os.constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* */ }

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARG = process.argv.slice(2), arg = (k, v) => { const i = ARG.indexOf('--' + k); return i < 0 ? v : (ARG[i + 1] && !ARG[i + 1].startsWith('--') ? ARG[i + 1] : true); };
const PORT = +arg('port', 8767), KAYIT = !!arg('kayit', false), SURE = +arg('sure', 0), YOKLAMA = +arg('yoklama', 0), SECIM = arg('borsa', ''), DOGRULA = +arg('dogrula', 0);
const CERCEVE_MS = 250, BALINA_USD = 250000;
const simdi = () => Date.now();

/* ---------- kayıt (gzip JSONL) ---------- */
let kayit = null, kayitSatir = 0;
if (KAYIT) {
  mkdirSync(join(KOK, 'veri', 'defter_kayit'), { recursive: true });
  const yol = join(KOK, 'veri', 'defter_kayit', 'kayit_' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + '.jsonl.gz');
  const gz = zlib.createGzip({ level: 6 }); gz.pipe(createWriteStream(yol)); kayit = { gz, yol };
}
// kayıt kuyruğu 32 MB'ı aşarsa satır atılır (canlı sistemi korumak için) ve sayılır
let kayitAtilan = 0;
function yaz(x) { if (!kayit) return; if (kayit.gz.writableLength > 32 * 1024 * 1024) { kayitAtilan++; return; } kayit.gz.write(JSON.stringify(x) + '\n'); kayitSatir++; }

/* ---------- borsa durumu ---------- */
class Borsa {
  constructor(cfg) {
    this.cfg = cfg; this.id = cfg.id; this.mod = cfg.mod;
    this.kitap = new Kitap(cfg.kap || Infinity); this.ay = new Ayirici({ yenileme: cfg.mod === 'artimli' });
    this.tazeMs = cfg.tazeMs || (cfg.mod === 'rest' ? 9000 : 5000); this.baslaT = Date.now();
    this.olaylar = []; this.islemler = []; this.sayaclar = { mesaj: 0, defter: 0, islem: 0, tasfiye: 0, bosluk: 0, saglama: 0, saglamaOk: 0, yeniden: 0, capraz: 0, hata: 0 };
    this.denetimT = 0; this.budamaT = 0; this.gecikme = NaN; this.sonHata = ''; this.hacim = { al: 0, sat: 0 }; this.sonMesaj = 0; this.socks = [];
    this.ctx = this._ctx();
  }
  _ctx() {
    const B = this;
    return {
      kitap: B.kitap,
      yukle(bids, asks, te) {
        B.kitap.temizle();
        for (const [p, q] of bids) if (p > 0 && q > 0) B.kitap.b.set(p, (B.kitap.b.get(p) || 0) + q);
        for (const [p, q] of asks) if (p > 0 && q > 0) B.kitap.a.set(p, (B.kitap.a.get(p) || 0) + q);
        B.kitap._en = null; B.kitap.ok = true; B.kitap.t = simdi(); B.sayaclar.defter++;
        yaz(['s', B.kitap.t, B.id, [...B.kitap.b], [...B.kitap.a]]);
      },
      sifirla() { if (B.kitap.ok) B.sayaclar.yeniden++; B.kitap.temizle(); },
      seviye(yan, p, q, te) {
        if (!(p > 0) || !isFinite(q)) return;
        const eski = B.kitap.ayarla(yan, p, q > 0 ? q : 0);
        if (B.kitap.ok) { B.ay.degisim(yan, p, eski, q > 0 ? q : 0, simdi(), B.olaylar); yaz(['d', simdi(), B.id, yan, p, q > 0 ? q : 0]); }
      },
      bitti(te) {
        const su = simdi(); B.kitap.t = su; B.sayaclar.defter++;
        if (te > 1e12) { const g = su - te; if (g > -10000 && g < 120000) B.gecikme = isFinite(B.gecikme) ? B.gecikme + 0.05 * (g - B.gecikme) : g; }
        if (B.cfg.kirp) for (const yan of ['b', 'a']) { const m = yan === 'b' ? B.kitap.b : B.kitap.a; if (m.size > B.cfg.kirp) { const s = [...m.keys()].sort((x, y) => yan === 'b' ? y - x : x - y); for (const p of s.slice(B.cfg.kirp)) m.delete(p); B.kitap._en = null; } }
        // en iyi fiyat / çapraz denetimi ve uzak seviye budaması mesaj başına değil, en çok 200 ms'de bir (büyük defterlerde pahalı)
        if (su - B.denetimT > 200) {
          B.denetimT = su; const e = B.kitap.enIyi(); if (e.capraz) B.sayaclar.capraz++;
          if (su - B.budamaT > 2000 && e.mid > 0) { B.budamaT = su; const lo = e.mid * (1 - 0.03), hi = e.mid * (1 + 0.03); for (const p of B.kitap.b.keys()) if (p < lo) B.kitap.b.delete(p); for (const p of B.kitap.a.keys()) if (p > hi) B.kitap.a.delete(p); }
        }
      },
      anlik(bids, asks, te) {
        const ilk = !B.kitap.ok, once = ilk ? 0 : B.kitap.ufukBp(), m0 = B.kitap.enIyi().mid;
        const fark = goruntuFarki(B.kitap, bids, asks), su = simdi();
        B.kitap.ok = true;
        if (!ilk) {
          const sinir = Math.min(once, B.kitap.ufukBp()) - 0.5, mm = B.kitap.enIyi().mid || m0;
          for (const f of fark) {
            if (Math.abs(f.p - mm) / mm * 1e4 >= sinir) continue;
            B.ay.degisim(f.yan, f.p, f.eski, f.yeni, su, B.olaylar);
            yaz(['d', su, B.id, f.yan, f.p, f.yeni]);
          }
        } else yaz(['s', su, B.id, [...B.kitap.b], [...B.kitap.a]]);
        this.bitti(te);
      },
      islem(te, p, q, yon, tasfiye) {
        if (!(p > 0) || !(q > 0) || !isFinite(q)) return;
        const su = simdi();
        if (!tasfiye) { B.ay.islem(yon, p, q, su); if (yon > 0) B.hacim.al += q; else B.hacim.sat += q; B.sayaclar.islem++; } else B.sayaclar.tasfiye++;
        B.islemler.push({ t: su, te, p, q, yon, tasfiye });
        yaz(['T', su, B.id, p, yon * q, tasfiye ? 1 : 0, te || 0]);
      },
      async rest(url) {
        const ctl = new AbortController(), z = setTimeout(() => ctl.abort(), 10000);
        try { const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'followoney-arastirma/1.0' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(z); }
      },
      hata(msg) { B.sayaclar.hata++; B.sonHata = String(msg).slice(0, 160); },
      sayac(ad) { B.sayaclar[ad] = (B.sayaclar[ad] || 0) + 1; }
    };
  }
  baslat() {
    for (const s of this.cfg.soketler || []) this._soket(s, 0);
    if (this.cfg.rest) this._rest();
  }
  _soket(s, deneme) {
    const B = this; let ws, pz, bekci, son = simdi();
    try { ws = new WebSocket(typeof s.url === 'function' ? s.url() : s.url); } catch (e) { this.ctx.hata(e.message); setTimeout(() => this._soket(s, deneme + 1), 5000); return; }
    ws.binaryType = 'arraybuffer';
    let acilis = null, bitti = false;
    const kayitli = { ws, kapat: () => { clearInterval(pz); clearInterval(bekci); clearTimeout(acilis); try { ws.close(); } catch { /* */ } } };
    this.socks.push(kayitli);
    // yeniden kurulum tek yoldan ve bir kez: ağ yarı ölüyken close el sıkışması hiç bitmeyebilir (onclose gelmez),
    // bu yüzden bekçi kapatmayı dener ve 5 sn içinde kapanmazsa soketi bırakıp yenisini kurar
    const yenidenKur = () => {
      if (bitti) return; bitti = true;
      kayitli.kapat(); this.socks = this.socks.filter((x) => x !== kayitli);
      if (!durdu) setTimeout(() => this._soket(s, deneme + 1), Math.min(60000, 2000 * Math.pow(1.7, deneme)));
    };
    acilis = setTimeout(() => { if (ws.readyState !== 1) { B.ctx.hata('soket 15 sn içinde açılmadı, yeniden deneniyor'); yenidenKur(); } }, 15000);
    ws.onopen = () => {
      deneme = 0; clearTimeout(acilis);
      try { if (s.ac) s.ac(ws, B.ctx); } catch (e) { B.ctx.hata('açılış: ' + e.message); }
      if (s.ping) pz = setInterval(() => { try { ws.send(typeof s.ping === 'function' ? s.ping() : s.ping); } catch { /* */ } }, s.aralik || 20000);
      bekci = setInterval(() => {
        if (simdi() - son > 30000) { B.ctx.hata('30 sn sessiz, yeniden bağlanılıyor'); try { ws.close(); } catch { /* */ } setTimeout(yenidenKur, 5000); }
      }, 10000);
    };
    ws.onmessage = (ev) => {
      if (bitti) return; // bırakılmış eski soket geç canlanırsa deftere yazmasın
      son = simdi(); B.sonMesaj = son; B.sayaclar.mesaj++;
      let metin = ev.data;
      if (typeof metin !== 'string') { try { metin = (s.gz ? zlib.gunzipSync(Buffer.from(metin)) : Buffer.from(metin)).toString('utf8'); } catch { return; } }
      if (metin === 'pong' || metin === 'Pong') return;
      let m = metin; if (metin !== 'Ping') { try { m = JSON.parse(metin); } catch { return; } }
      try { s.mesaj(m, B.ctx, ws); } catch (e) { B.ctx.hata('mesaj: ' + e.message); }
    };
    ws.onclose = yenidenKur;
    ws.onerror = () => { };
  }
  _rest() {
    const R = this.cfg.rest, B = this;
    const al = async () => { try { const j = await B.ctx.rest(R.url); const d = R.ayrist(j); B.sayaclar.mesaj++; B.sonMesaj = simdi(); B.ctx.anlik(d.b, d.a, simdi()); } catch (e) { B.ctx.hata('rest: ' + e.message); } };
    al(); this.restZam = setInterval(al, R.aralik);
  }
  durdur() { this.socks.forEach((x) => x.kapat()); clearInterval(this.restZam); }
}

let durdu = false;
const secim = SECIM ? new Set(String(SECIM).split(',')) : null;
const borsalar = BORSALAR.filter((c) => !secim || secim.has(c.id)).map((c) => new Borsa(c));
borsalar.forEach((B) => B.baslat());

/* ---------- olay döngüsü gecikmesi (servisin yetişip yetişmediği) ---------- */
const dongu = { gecikme: 0, son: performance.now() };
setInterval(() => { const su = performance.now(); dongu.gecikme = Math.max(0, Math.round(su - dongu.son - 500)); dongu.son = su; }, 500);

/* ---------- çerçeve döngüsü ve SSE ---------- */
const istemci = new Set();
let sonCerceve = null, cerceveSay = 0;
setInterval(() => {
  const su = simdi();
  for (const B of borsalar) B.ay.tik(su, B.olaylar);
  const c = cerceve(borsalar, su, { D: 50 });
  c.balina = c.islem.filter((x) => Math.abs(x[3]) * x[2] >= BALINA_USD);
  for (const B of borsalar) { B.olaylar = []; B.islemler = []; }
  sonCerceve = c; cerceveSay++;
  if (isFinite(c.mid)) yaz(['F', su, c.mid, c.kullanilan.length]);
  if (istemci.size) { const v = 'data: ' + JSON.stringify(c) + '\n\n'; for (const r of istemci) r.write(v); }
}, CERCEVE_MS);
setInterval(() => { for (const B of borsalar) { B.hacim.al *= 0.9; B.hacim.sat *= 0.9; } }, 6000);

function durumRaporu() {
  const su = simdi(), c = sonCerceve;
  return {
    t: su, mid: c ? c.mid : null, kullanilan: c ? c.kullanilan.length : 0, borsaSayisi: borsalar.length, kayit: kayit ? { yol: kayit.yol, satir: kayitSatir, atilan: kayitAtilan, kuyrukMB: +(kayit.gz.writableLength / 1048576).toFixed(1) } : null,
    bellekMB: Math.round(process.memoryUsage().rss / 1048576), olayDongusuMs: dongu.gecikme,
    borsalar: borsalar.map((B) => {
      const d = c && c.borsa[B.id];
      return { id: B.id, ad: B.cfg.ad, aggr: B.cfg.aggr, tur: B.cfg.tur, urun: B.cfg.urun, para: B.cfg.para, mod: B.mod,
        taze: !!(d && d.taze), sapik: !!(d && d.sapik), mid: d ? d.mid : null, farkBp: d && c.mid ? Math.log(d.mid / c.mid) * 1e4 : null,
        seviye: B.kitap.b.size + B.kitap.a.size, ufukBp: B.kitap.ufukBp(), gecikmeMs: isFinite(B.gecikme) ? Math.round(B.gecikme) : null,
        sessizMs: B.sonMesaj ? su - B.sonMesaj : null, sayac: B.sayaclar,
        hata: B.sonHata || (!B.sayaclar.mesaj && su - B.baslaT > 20000 ? 'bu ağdan erişilemiyor (soket açılamadı); yeniden deneniyor' : '') };
    }),
    baglanmayan: BAGLANMAYAN
  };
}

const sunucu = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url.startsWith('/akis')) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n'); istemci.add(res); req.on('close', () => istemci.delete(res)); return;
  }
  if (req.url.startsWith('/durum')) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(durumRaporu())); return; }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Birleşik defter servisi · /durum · /akis (SSE)\n');
});
if (!YOKLAMA && !DOGRULA) sunucu.listen(PORT, '127.0.0.1', () => console.log('birleşik defter: http://127.0.0.1:' + PORT + ' · ' + borsalar.length + ' borsa' + (kayit ? ' · kayıt → ' + kayit.yol : '')));

function bitir() {
  durdu = true; borsalar.forEach((B) => B.durdur()); for (const r of istemci) r.end();
  sunucu.close();
  if (kayit) { kayit.gz.end(() => { console.log('kayıt kapandı:', kayit.yol, kayitSatir, 'satır'); process.exit(0); }); } else process.exit(0);
}
if (YOKLAMA) setTimeout(() => {
  const r = durumRaporu();
  console.log('birleşik orta fiyat', r.mid && r.mid.toFixed(1), '· kullanılan', r.kullanilan, '/', r.borsaSayisi, '· bellek', r.bellekMB, 'MB · olay döngüsü gecikmesi', r.olayDongusuMs, 'ms');
  for (const b of r.borsalar) console.log([b.taze ? 'OK ' : '-- ', b.id.padEnd(11), b.mod.padEnd(7), (b.mid ? b.mid.toFixed(1) : '—').padStart(9), (b.farkBp !== null && isFinite(b.farkBp) ? b.farkBp.toFixed(2) : '—').padStart(7) + 'bp',
    ('sev ' + b.seviye).padEnd(9), ('ufuk ' + (isFinite(b.ufukBp) ? b.ufukBp.toFixed(0) : '∞')).padEnd(9), ('gec ' + (b.gecikmeMs ?? '—')).padEnd(9),
    'msj ' + b.sayac.mesaj, 'işl ' + b.sayac.islem, 'tas ' + b.sayac.tasfiye, 'boş ' + b.sayac.bosluk, 'sağ ' + b.sayac.saglama + '/' + b.sayac.saglamaOk, 'yen ' + b.sayac.yeniden, 'çap ' + b.sayac.capraz, b.sapik ? 'SAPIK' : '', b.hata].join(' '));
  bitir();
}, YOKLAMA * 1000);
if (SURE) setTimeout(bitir, SURE * 60000);

/** defter doğrulaması: akıştan kurulan defterin ilk 20 seviyesi, aynı anda alınan REST anlık görüntüsüyle karşılaştırılır.
 *  eşleşme = REST'teki ilk 20 seviyeden, bizim defterde aynı fiyatta ±%1 (ya da 1e-6 BTC) içinde bulunanların payı */
async function dogrula() {
  const sonuc = [];
  for (const B of borsalar) {
    const D = B.cfg.dogrula; if (!D || !B.kitap.ok) continue;
    for (let deneme = 0; deneme < 3; deneme++) {
      try {
        const j = await B.ctx.rest(D.url), r = D.ayrist(j); let es = 0, top = 0;
        for (const [l, m] of [[r.b.slice().sort((x, y) => y[0] - x[0]), B.kitap.b], [r.a.slice().sort((x, y) => x[0] - y[0]), B.kitap.a]]) {
          for (const [p, q] of l.slice(0, 20)) { top++; const v = m.get(p); if (v !== undefined && Math.abs(v - q) <= Math.max(1e-6, 0.01 * q)) es++; }
        }
        const e = B.kitap.enIyi(), rb = Math.max(...r.b.map((x) => x[0])), ra = Math.min(...r.a.map((x) => x[0]));
        sonuc.push({ id: B.id, eslesme: es / top, enIyiAyni: e.bid === rb && e.ask === ra, bizim: [e.bid, e.ask], rest: [rb, ra] });
        break;
      } catch (err) { if (deneme === 2) sonuc.push({ id: B.id, hata: err.message }); }
    }
  }
  console.log('DEFTER DOĞRULAMASI (ilk 20 seviye, akış ↔ REST):');
  for (const x of sonuc) console.log(' ', x.id.padEnd(11), x.hata ? 'hata ' + x.hata : ('eşleşme %' + (x.eslesme * 100).toFixed(0)).padEnd(14) + (x.enIyiAyni ? 'en iyi fiyat aynı' : 'en iyi fiyat farklı: ' + x.bizim.join('/') + ' ↔ ' + x.rest.join('/')));
  bitir();
}
if (DOGRULA) setTimeout(dogrula, DOGRULA * 1000);

process.on('SIGINT', bitir);
