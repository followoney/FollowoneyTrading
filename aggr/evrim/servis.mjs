// Canlı evrim servisi (Avida + Tierra): birleşik defterde yaşayan hücre popülasyonu.
// Hücreler varsayılan olarak v3 (aggr/hucre/hucre3.js: ilkellerden kurulmuş organeller), istenirse v2 (hucre.js).
// Evrim aggr/hucre/evrim.js. Popülasyon bu süreçte yaşar: sayfa kapansa da evrim sürer; durum her dakika diske yazılır
// (hücre türü başına ayrı dosya), servis yeniden başlarsa kaldığı yerden devam eder. Ayrıca her çerçeve saatlik dosyalara
// kaydedilir (veri/defter_kayit/cerceveler_canli_*.jsonl.gz): uzun, çok rejimli doğrulama verisi birikir.
//   node aggr/evrim/servis.mjs [--hucre v3|v2] [--port 8771] [--kaynak http://127.0.0.1:8767/akis] [--sifirla] [--kayitsiz]
//   /akis   SSE: 'ozet' (bağlanınca), 'anlik' (2/sn: hücreler ve görev karnesi), 'olay' (doğum, ölüm, biçilen, göçmen, kesinti)
//   /hucre?id=N   bir hücrenin tamamı (genom, görev sinapsları, fizyoloji)
//   /durum  özet JSON
// Emir göndermez; yalnız okur, hesaplar, kaydeder.
import http from 'node:http';
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, createWriteStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cerceveYazici } from '../defter/cerceve_yazici.mjs';

const KOK = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (ad, v) => { const i = process.argv.indexOf('--' + ad); return i > 0 ? process.argv[i + 1] : v; };
const PORT = +arg('port', 8771), KAYNAK = arg('kaynak', 'http://127.0.0.1:8767/akis');
const yukle = (d, ad) => new Function(readFileSync(join(KOK, 'aggr', 'hucre', d), 'utf8') + ';return ' + ad + ';')();
const ILKEL = yukle('ilkeller.js', 'ILKEL'), HUCRE = yukle('hucre.js', 'HUCRE'), HUCRE3 = yukle('hucre3.js', 'HUCRE3'), EVRIM = yukle('evrim.js', 'EVRIM');
HUCRE3.bagla(ILKEL);
const TUR = arg('hucre', 'v3'), H = TUR === 'v2' ? HUCRE : HUCRE3;
const OZ_AD = ['logit(taban)'].concat(TUR === 'v2' ? EVRIM.OZ_AD : HUCRE3.OZ_AD); // Bayesçi okumanın girdi adları
const GOREV = EVRIM.GOREVLER.map((g) => g.kod);
const KLASOR = join(KOK, 'veri', 'evrim_kayit'); mkdirSync(KLASOR, { recursive: true });
const DURUM = join(KLASOR, TUR === 'v2' ? 'populasyon.json' : 'populasyon_' + TUR + '.json');
const YAZICI = process.argv.includes('--kayitsiz') ? null : cerceveYazici(join(KOK, 'veri', 'defter_kayit'));

const P = EVRIM.Populasyon(H, { kip: 'evrim', tohum: Date.now() % 1e9, kayitEn: 60000 });
let baslangic = 'yeni popülasyon (rastgele genomlar)';
if (existsSync(DURUM) && !process.argv.includes('--sifirla')) {
  try { const d = JSON.parse(readFileSync(DURUM, 'utf8')); EVRIM.geriYukle(P, d); baslangic = `kayıttan sürdü (${new Date(d.kaydedildi).toLocaleString('tr-TR')}, ${d.noron.length} hücre, en çok nesil ${d.nesilEn})`; }
  catch (e) { baslangic = 'kayıt okunamadı, yeni popülasyon: ' + e.message; }
}
console.log('evrim:', TUR, '·', baslangic);

/* ---------- özetler ---------- */
let mid = null, cerceveSay = 0, bagli = false, sonCerceveT = 0;
const gecmis = []; // her 10 sn: görev sayıları ve son bilgi kazancı
function gorevKarnesi() {
  const k = P.kayitlar, son = k.slice(-6000), o = {};
  for (const g of GOREV) {
    const x = son.filter((r) => r[1] === g), n = x.length, m = n ? x.reduce((s, r) => s + r[2], 0) / n : null;
    o[g] = { say: P.org.noron.filter((h) => h.ev.gorev === g).length, n, bit: m, toplamN: P.gercek[g].n, toplamBit: P.gercek[g].n ? P.gercek[g].bit / P.gercek[g].n : null };
  }
  return o;
}
function anlik() {
  return {
    tur: 'anlik', t: Date.now(), V: P.org.V, mid, N: P.org.noron.length, nesilEn: P.nesilEn, sayac: P.sayac, bagli, gorev: gorevKarnesi(),
    hucre: P.org.noron.map((n) => { const e = n.ev; return [e.id, e.gorev, +e.enerji.toFixed(3), e.nesil, +n.g.H.toFixed(1), n.g.b0, n.g.b1, +e.p.toFixed(3), +e.sonBit.toFixed(3), +(P.org.V - e.dogumV).toFixed(0), e.ebeveyn, e.puan, +(e.puan ? e.bitGercek / e.puan : 0).toFixed(4)]; })
  };
}
function hucreDetay(id) {
  const n = P.org.noron.find((x) => x.ev.id === id); if (!n) return null;
  const e = n.ev, gorev = EVRIM.GOREVLER.find((g) => g.kod === e.gorev);
  return { id, gorev: e.gorev, gorevAd: gorev.ad, aciklama: gorev.aciklama, nesil: e.nesil, ebeveyn: e.ebeveyn, enerji: e.enerji, puan: e.puan, bitGercekOrt: e.puan ? e.bitGercek / e.puan : null, taban: e.taban, esik: e.med,
    genom: { b0: n.g.b0, b1: n.g.b1, H: n.g.H, eta: n.g.eta, hill: n.g.hill, tauM: n.g.tauM, tauCa: n.g.tauCa, kappa: n.g.kappa, duyar: n.g.duyar, kitap: n.g.kitap, akis: n.g.akis },
    sinaps: OZ_AD.map((ad, i) => ({ ad, w: e.kf ? e.kf.w[i] || 0 : 0 })).filter((s) => s.ad !== 'sabit'), p: e.p, yasBTC: P.org.V - e.dogumV, tur: TUR,
    fizyoloji: { durum: n.durum, pYukari: n.p, V: n.V, Ca: n.Ca, ATP: n.mito.ATP, ROS: n.mito.ROS, hasar: n.mito.hasar, emilim: n.mekano.A },
    v3: TUR === 'v3' ? {
      organel: HUCRE3.organelKatkisi(n),
      saglik: { ece: e.puan >= 100 ? ILKEL.ece(n.saglik) : null /* az tahminle ECE yanıltır */, sapmaAlarmi: n.saglik.alarmSay, bozukDuyu: n.sonsuzDuyu, okumaSifirlama: e.kf ? e.kf.sifirla : 0 },
      organ: { rejimEtkin: ILKEL.sig(n.rejim.L), bellek: n.anahtar.z, ffl: n.ffl.Z, hayaletPayi: n.ham[12], dogrulanmisDengesizlik: n.ham[11], ofi: n.ham[10], endojenlik: n.ham[9], dallar: n.den.a }
    } : null };
}

/* ---------- SSE ---------- */
const istemci = new Set(), gonder = (m) => { if (!istemci.size) return; const v = 'data: ' + JSON.stringify(m) + '\n\n'; for (const r of istemci) r.write(v); };
setInterval(() => gonder(anlik()), 500);
setInterval(() => { gecmis.push({ t: Date.now(), V: P.org.V, gorev: gorevKarnesi() }); if (gecmis.length > 720) gecmis.shift(); }, 10000);

http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*' }, url = new URL(req.url, 'http://x');
  if (url.pathname === '/akis') {
    res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('data: ' + JSON.stringify({ tur: 'ozet', baslangic, gecmis, gorevler: EVRIM.GOREVLER, ozAd: OZ_AD, hucreTur: TUR, ayar: P.a }) + '\n\n');
    res.write('data: ' + JSON.stringify(anlik()) + '\n\n');
    istemci.add(res); req.on('close', () => istemci.delete(res)); return;
  }
  if (url.pathname === '/hucre') { const d = hucreDetay(+url.searchParams.get('id')); res.writeHead(d ? 200 : 404, { ...cors, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(d || { hata: 'hücre yok (ölmüş olabilir)' })); return; }
  if (url.pathname === '/durum') { const a = anlik(); delete a.hucre; res.writeHead(200, { ...cors, 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ ...a, tur: TUR, baslangic, cerceve: cerceveSay, kayit: YAZICI ? YAZICI.durum : null })); return; }
  res.writeHead(200, { ...cors, 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Evrim servisi · /akis (SSE) · /hucre?id= · /durum\n');
}).listen(PORT, '127.0.0.1', () => console.log(`evrim → http://127.0.0.1:${PORT}  (kaynak ${KAYNAK})`));

/* ---------- kalıcılık: durum her dakika; geçmiş her 10 sn bir satır ---------- */
const gunluk = createWriteStream(join(KLASOR, 'evrim_' + new Date().toISOString().slice(0, 10) + '.jsonl'), { flags: 'a' });
setInterval(() => { const g = gecmis[gecmis.length - 1]; if (g) gunluk.write(JSON.stringify({ ...g, N: P.org.noron.length, nesilEn: P.nesilEn, sayac: P.sayac }) + '\n'); }, 10000);
function kaydet() { try { const gecici = DURUM + '.tmp'; writeFileSync(gecici, JSON.stringify(EVRIM.durumAl(P))); renameSync(gecici, DURUM); } catch (e) { console.log('kayıt hatası:', e.message); } }
setInterval(kaydet, 60000);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { kaydet(); if (YAZICI) YAZICI.kapat(() => process.exit(0)); else process.exit(0); });

/* ---------- birleşik defter akışı (dayanıklı) ---------- */
for (;;) {
  const kes = new AbortController(); let bekci = null;
  try {
    const r = await fetch(KAYNAK, { signal: kes.signal }); if (!r.ok || !r.body) throw new Error('akış ' + r.status);
    bagli = true; sonCerceveT = Date.now(); console.log('birleşik defter akışına bağlandı');
    bekci = setInterval(() => { if (Date.now() - sonCerceveT > 12000) kes.abort(); }, 2000);
    const coz = new TextDecoder(); let tampon = '';
    for await (const parca of r.body) {
      tampon += coz.decode(parca, { stream: true }); let i;
      while ((i = tampon.indexOf('\n\n')) >= 0) {
        const blok = tampon.slice(0, i); tampon = tampon.slice(i + 2);
        const satir = blok.split('\n').filter((x) => x.startsWith('data: ')).map((x) => x.slice(6)).join('');
        if (!satir) continue; let c; try { c = JSON.parse(satir); } catch { continue; }
        sonCerceveT = Date.now(); cerceveSay++; if (c.mid > 0) mid = c.mid;
        if (YAZICI) YAZICI.yaz(c);
        const olay = EVRIM.cerceve(P, c); if (olay.length) gonder({ tur: 'olay', liste: olay });
      }
    }
  } catch (e) { if (bagli) console.log('akış koptu:', e.message || e); }
  finally { clearInterval(bekci); bagli = false; }
  await new Promise((r) => setTimeout(r, 2000));
}
