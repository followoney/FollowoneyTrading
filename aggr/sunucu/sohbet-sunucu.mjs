// LIE sohbet sunucusu (temel): odalar, davet anahtarı, mesaj geçmişi, arkadaş kodu çözme. Bağımlılık yok (saf Node WebSocket).
// Çalıştır:  node aggr/sunucu/sohbet-sunucu.mjs   (varsayılan ws://127.0.0.1:8787; PORT ve HOST ortam değişkenleriyle değişir)
// Kayıt: data/sohbet/odalar.json (odalar ve son 400 mesaj). Kişi başına kimlik doğrulaması YOK (temel sürüm):
// davet anahtarını bilen odaya girer. İnternete açmadan önce TLS (wss, örn. ters vekil) ve hesap doğrulaması eklenmeli.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOSYA = process.env.SOHBET_DOSYA || join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'veri', 'sohbet', 'odalar.json'), KOK = dirname(DOSYA);
const PORT = +process.env.PORT || 8787, HOST = process.env.HOST || '127.0.0.1', AZAMI = 64 * 1024;
let durum = { odalar: {}, kisiler: {} };
try { if (existsSync(DOSYA)) durum = JSON.parse(readFileSync(DOSYA, 'utf8')); } catch (e) { console.error('kayıt okunamadı, boş başlıyor', e.message); }
let yazBekle = null;
function kaydet() { clearTimeout(yazBekle); yazBekle = setTimeout(() => { try { mkdirSync(KOK, { recursive: true }); writeFileSync(DOSYA, JSON.stringify(durum)); } catch (e) { console.error('kayıt yazılamadı', e.message); } }, 500); }
const istemci = new Set();

// ---- en küçük WebSocket (RFC 6455): metin çerçeveleri, ping/pong, kapanış
function cerceve(metin) {
  const v = Buffer.from(metin, 'utf8'), n = v.length;
  const bas = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x81; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
  return Buffer.concat([bas, v]);
}
function gonder(k, o) { try { k.soket.write(cerceve(JSON.stringify(o))); } catch (e) { /* */ } }
function coz(k) {
  for (;;) {
    const b = k.tampon; if (b.length < 2) return;
    const op = b[0] & 15, maskeli = b[1] & 128; let n = b[1] & 127, i = 2;
    if (n === 126) { if (b.length < 4) return; n = b.readUInt16BE(2); i = 4; } else if (n === 127) { if (b.length < 10) return; n = Number(b.readBigUInt64BE(2)); i = 10; }
    if (n > AZAMI) { k.soket.destroy(); return; }
    const mi = i; if (maskeli) i += 4; if (b.length < i + n) return;
    const veri = Buffer.from(b.subarray(i, i + n)); if (maskeli) for (let q = 0; q < n; q++) veri[q] ^= b[mi + (q & 3)];
    k.tampon = b.subarray(i + n);
    if (op === 8) { try { k.soket.end(Buffer.from([0x88, 0])); } catch (e) { /* */ } return; }
    if (op === 9) { try { k.soket.write(Buffer.concat([Buffer.from([0x8a, veri.length]), veri])); } catch (e) { /* */ } continue; }
    if (op === 1) { let o = null; try { o = JSON.parse(veri.toString('utf8')); } catch (e) { continue; } isle(k, o); }
  }
}
const temiz = (s, n) => String(s == null ? '' : s).slice(0, n);
const ROL = { kurucu: 3, yonetici: 2, uye: 1 };
function rol(r, uid) { return (r.roller && r.roller[uid]) || (r.sahip === uid ? 'kurucu' : 'uye'); }
function odaDurum(r) { return { tur: 'oda', oda: r.id, ad: r.ad, konu: r.konu || '', kurallar: r.kurallar || '', yavas: r.yavas || 0, duyuru: !!r.duyuru, sabit: r.sabit || '', roller: Object.assign({ [r.sahip]: 'kurucu' }, r.roller || {}), sustur: r.sustur || {}, yasakSay: Object.keys(r.yasak || {}).length }; }
function cevrimici(uid) { for (const k of istemci) if (k.uid === uid) return true; return false; }
function uyeListe(r) { return Object.entries(r.uyeler).map(([u, x]) => ({ uid: u, ad: x.ad, rol: rol(r, u), cevrimici: cevrimici(u) })); }
function sistem(r, metin) { const m = { id: 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), oda: r.id, uid: '', ad: 'sistem', t: Date.now(), tip: 'sistem', metin: temiz(metin, 300) }; r.m.push(m); if (r.m.length > 400) r.m.splice(0, r.m.length - 400); yay(r.id, { tur: 'mesaj', m }, null); }
function hedefBul(r, h) { h = String(h || '').trim().toLowerCase(); if (!h) return null; for (const [u, x] of Object.entries(r.uyeler)) if (u === h || x.ad.toLowerCase() === h) return u; for (const [u, x] of Object.entries(r.uyeler)) if (x.ad.toLowerCase().startsWith(h)) return u; return null; }
function gorebilir(m, uid) { return m.tip !== 'ozel' || m.uid === uid || m.hedef === uid; }
function isle(k, o) {
  if (!o || typeof o !== 'object') return;
  if (o.tur === 'merhaba') {
    if (!/^u_[a-z0-9]{20}$/.test(o.uid)) return gonder(k, { tur: 'hata', m: 'kimlik biçimi geçersiz' });
    k.uid = o.uid; k.ad = temiz(o.ad, 24) || 'trader'; durum.kisiler[o.uid] = { ad: k.ad, kod: temiz(o.kod, 14), t: Date.now() }; kaydet(); return;
  }
  if (!k.uid) return gonder(k, { tur: 'hata', m: 'önce merhaba' });
  if (o.tur === 'katil') {
    if (!/^r_[a-z0-9]{10}$/.test(o.oda) || !/^[a-z0-9]{16}$/.test(o.davet)) return gonder(k, { tur: 'hata', m: 'davet geçersiz' });
    let r = durum.odalar[o.oda];
    if (!r) r = durum.odalar[o.oda] = { id: o.oda, ad: temiz(o.odaAd, 40) || 'Oda', davet: o.davet, sahip: k.uid, uyeler: {}, m: [], roller: {}, yasak: {}, sustur: {} };
    if (r.davet !== o.davet) return gonder(k, { tur: 'hata', oda: o.oda, m: 'davet anahtarı yanlış' });
    if (r.yasak && r.yasak[k.uid]) return gonder(k, { tur: 'hata', oda: o.oda, m: 'bu odadan yasaklandın' });
    const yeni = !r.uyeler[k.uid]; r.uyeler[k.uid] = { ad: k.ad }; k.odalar.add(o.oda); kaydet();
    gonder(k, odaDurum(r)); gonder(k, { tur: 'uyeler', oda: r.id, l: uyeListe(r) });
    yay(r.id, { tur: 'uye', oda: r.id, uid: k.uid, ad: k.ad, rol: rol(r, k.uid), cevrimici: true }, k);
    gonder(k, { tur: 'gecmis', oda: r.id, l: r.m.filter((m) => m.t > (+o.son || 0) && gorebilir(m, k.uid)).slice(-200) });
    if (yeni && Object.keys(r.uyeler).length > 1) sistem(r, k.ad + ' odaya katıldı');
    return;
  }
  const odaAl = (id) => { const r = durum.odalar[id]; if (!r || !k.odalar.has(r.id)) { gonder(k, { tur: 'hata', oda: id, m: 'odada değilsin' }); return null; } return r; };
  if (o.tur === 'mesaj' && o.m) {
    const r = odaAl(o.m.oda); if (!r) return;
    const yon = ROL[rol(r, k.uid)] >= 2;
    if (r.sustur && r.sustur[k.uid] > Date.now()) return gonder(k, { tur: 'hata', oda: r.id, m: 'susturuldun: ' + Math.ceil((r.sustur[k.uid] - Date.now()) / 60000) + ' dk' });
    if (r.duyuru && !yon) return gonder(k, { tur: 'hata', oda: r.id, m: 'duyuru odası: yalnız yöneticiler yazar' });
    if (r.yavas && !yon) { const s0 = (r.sonM || (r.sonM = {}))[k.uid] || 0; if (Date.now() - s0 < r.yavas * 1000) return gonder(k, { tur: 'hata', oda: r.id, m: 'yavaş mod: ' + Math.ceil((r.yavas * 1000 - (Date.now() - s0)) / 1000) + ' sn bekle' }); r.sonM[k.uid] = Date.now(); }
    const tip = ['metin', 'islem', 'islemKapat', 'eylem', 'ozel'].includes(o.m.tip) ? o.m.tip : 'metin';
    const m = { id: temiz(o.m.id, 20), oda: r.id, uid: k.uid, ad: k.ad, t: Date.now(), tip, metin: temiz(o.m.metin, 1000) };
    if (tip === 'islem' && o.m.islem && typeof o.m.islem === 'object') { const x = o.m.islem; m.islem = { yon: x.yon > 0 ? 1 : -1, giris: +x.giris || 0, stop: +x.stop || null, hedef: +x.hedef || null, sem: temiz(x.sem, 16), pazar: temiz(x.pazar, 60), zd: +x.zd || 0 }; }
    if (tip === 'islemKapat') m.ref = temiz(o.m.ref, 20);
    if (tip === 'ozel') { const h = hedefBul(r, o.m.hedef); if (!h) return gonder(k, { tur: 'hata', oda: r.id, m: 'özel mesaj: kişi bulunamadı' }); m.hedef = h; m.hedefAd = r.uyeler[h].ad; }
    if (r.m.some((x) => x.id === m.id)) return;
    r.m.push(m); if (r.m.length > 400) r.m.splice(0, r.m.length - 400); kaydet();
    if (tip === 'ozel') { for (const x of istemci) if (x.odalar.has(r.id) && (x.uid === m.uid || x.uid === m.hedef)) gonder(x, { tur: 'mesaj', m }); } else yay(r.id, { tur: 'mesaj', m }, null);
    return;
  }
  if (o.tur === 'yonet') {
    const r = odaAl(o.oda); if (!r) return;
    const ben = rol(r, k.uid), e = String(o.eylem || ''), kisiyle = ['at', 'yasakla', 'yasakKaldir', 'sustur', 'susturKaldir', 'yetkiVer', 'yetkiAl'].includes(e);
    if (ROL[ben] < 2) return gonder(k, { tur: 'hata', oda: r.id, m: 'bu işlem için yönetici olmalısın' });
    let h = null;
    if (kisiyle) {
      h = hedefBul(r, o.hedef);
      if (!h && e === 'yasakKaldir') h = Object.keys(r.yasak || {}).find((u) => ((durum.kisiler[u] || {}).ad || '').toLowerCase() === String(o.hedef || '').toLowerCase()) || null;
      if (!h) return gonder(k, { tur: 'hata', oda: r.id, m: 'kişi bulunamadı: ' + temiz(o.hedef, 24) });
      if (e !== 'yasakKaldir' && e !== 'susturKaldir' && ROL[rol(r, h)] >= ROL[ben]) return gonder(k, { tur: 'hata', oda: r.id, m: 'kendi yetkindeki ya da üstündeki birine bunu yapamazsın' });
    }
    const hAd = h ? ((r.uyeler[h] || durum.kisiler[h] || {}).ad || '?') : '';
    if (e === 'konu') { r.konu = temiz(o.deger, 160); sistem(r, k.ad + ' konuyu değiştirdi: ' + r.konu); }
    else if (e === 'kurallar') { r.kurallar = temiz(o.deger, 1200); sistem(r, k.ad + ' oda kurallarını güncelledi'); }
    else if (e === 'yavas') { r.yavas = Math.max(0, Math.min(3600, +o.deger || 0)); sistem(r, r.yavas ? 'Yavaş mod: ' + r.yavas + ' sn' : 'Yavaş mod kapandı'); }
    else if (e === 'duyuru') { r.duyuru = !!o.deger; sistem(r, r.duyuru ? 'Duyuru odası: yalnız yöneticiler yazabilir' : 'Herkes yazabilir'); }
    else if (e === 'sabitle') { const m = r.m.find((x) => x.id === o.deger && x.tip !== 'ozel'); if (!m) return; r.sabit = m.id; sistem(r, k.ad + ' bir mesajı sabitledi'); }
    else if (e === 'sabitKaldir') { r.sabit = ''; }
    else if (e === 'sil') { const i = r.m.findIndex((x) => x.id === o.deger); if (i < 0) return; r.m.splice(i, 1); yay(r.id, { tur: 'silindi', oda: r.id, id: o.deger }, null); }
    else if (e === 'at' || e === 'yasakla') { delete r.uyeler[h]; if (e === 'yasakla') (r.yasak || (r.yasak = {}))[h] = Date.now(); for (const x of istemci) if (x.uid === h) { x.odalar.delete(r.id); gonder(x, { tur: 'atildi', oda: r.id, yasak: e === 'yasakla', m: (e === 'yasakla' ? 'odadan yasaklandın' : 'odadan atıldın') + ' (' + k.ad + ')' }); } sistem(r, hAd + (e === 'yasakla' ? ' yasaklandı' : ' odadan atıldı') + ' (' + k.ad + ')'); yay(r.id, { tur: 'uyeler', oda: r.id, l: uyeListe(r) }, null); }
    else if (e === 'yasakKaldir') { if (r.yasak) delete r.yasak[h]; sistem(r, hAd + ' yasağı kaldırıldı'); }
    else if (e === 'sustur') { const dk = Math.max(1, Math.min(10080, +o.deger || 10)); (r.sustur || (r.sustur = {}))[h] = Date.now() + dk * 60000; sistem(r, hAd + ' ' + dk + ' dk susturuldu'); }
    else if (e === 'susturKaldir') { if (r.sustur) delete r.sustur[h]; sistem(r, hAd + ' artık yazabilir'); }
    else if (e === 'yetkiVer' || e === 'yetkiAl') { if (ben !== 'kurucu') return gonder(k, { tur: 'hata', oda: r.id, m: 'yetkiyi yalnız kurucu verir ya da alır' }); (r.roller || (r.roller = {}))[h] = e === 'yetkiVer' ? 'yonetici' : 'uye'; sistem(r, hAd + (e === 'yetkiVer' ? ' artık yönetici' : ' artık üye')); yay(r.id, { tur: 'uyeler', oda: r.id, l: uyeListe(r) }, null); }
    else if (e === 'davetYenile') { if (ben !== 'kurucu') return gonder(k, { tur: 'hata', oda: r.id, m: 'daveti yalnız kurucu yeniler' }); if (!/^[a-z0-9]{16}$/.test(o.deger)) return; r.davet = o.deger; sistem(r, 'Davet kodu yenilendi; eski kod artık çalışmaz'); }
    else return gonder(k, { tur: 'hata', oda: r.id, m: 'bilinmeyen işlem' });
    kaydet(); yay(r.id, odaDurum(r), null); return;
  }
  if (o.tur === 'ayril') { const r = odaAl(o.oda); if (!r) return; delete r.uyeler[k.uid]; k.odalar.delete(r.id); kaydet(); sistem(r, k.ad + ' odadan ayrıldı'); yay(r.id, { tur: 'uyeler', oda: r.id, l: uyeListe(r) }, null); return; }
  if (o.tur === 'nick') { const a = temiz(o.ad, 24).trim(); if (!a) return; const eski = k.ad; k.ad = a; if (durum.kisiler[k.uid]) durum.kisiler[k.uid].ad = a; for (const id of k.odalar) { const r = durum.odalar[id]; if (!r) continue; if (r.uyeler[k.uid]) r.uyeler[k.uid].ad = a; sistem(r, eski + ' artık ' + a); yay(r.id, { tur: 'uyeler', oda: r.id, l: uyeListe(r) }, null); } kaydet(); return; }
  if (o.tur === 'kim') { const r = odaAl(o.oda); if (r) gonder(k, { tur: 'uyeler', oda: r.id, l: uyeListe(r) }); return; }
  if (o.tur === 'bul') { const v = temiz(o.kod, 14); for (const [u, x] of Object.entries(durum.kisiler)) if (x.kod === v) return gonder(k, { tur: 'bulundu', kod: v, uid: u, ad: x.ad }); return gonder(k, { tur: 'hata', m: 'kod bulunamadı (arkadaşın en az bir kez bağlanmış olmalı)' }); }
}
function yay(oda, o, haric) { for (const k of istemci) if (k !== haric && k.odalar.has(oda)) gonder(k, o); }

const sunucu = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); r.end('LIE sohbet sunucusu çalışıyor. WebSocket ile bağlanın.'); });
sunucu.on('upgrade', (q, soket) => {
  const anahtar = q.headers['sec-websocket-key'];
  if (!anahtar || String(q.headers.upgrade).toLowerCase() !== 'websocket') { soket.destroy(); return; }
  const kabul = createHash('sha1').update(anahtar + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  soket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + kabul + '\r\n\r\n');
  const k = { soket, tampon: Buffer.alloc(0), uid: '', ad: '', odalar: new Set() }; istemci.add(k);
  soket.on('data', (d) => { k.tampon = Buffer.concat([k.tampon, d]); if (k.tampon.length > 4 * AZAMI) { soket.destroy(); return; } coz(k); });
  const bitti = () => { if (!istemci.has(k)) return; istemci.delete(k); for (const id of k.odalar) yay(id, { tur: 'uye', oda: id, uid: k.uid, ad: k.ad, cevrimici: cevrimici(k.uid) }, null); }; soket.on('close', bitti); soket.on('error', bitti);
});
sunucu.listen(PORT, HOST, () => console.log('LIE sohbet sunucusu: ws://' + HOST + ':' + PORT));
