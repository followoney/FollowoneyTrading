// Sohbet odaları: sunucu (aggr/sunucu/sohbet-sunucu.mjs) iki gerçek istemciyle; davet anahtarı, geçmiş, mesaj ve işlem paylaşımı,
// arkadaş kodu çözme, kayıttan geri yükleme; motor tarafında davet kodu, kimlik ve yerel mesaj akışı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { motoruYukle } from '../aggr/engine/birlestir.mjs';

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
function sunucuAc(port, dosya) {
  const p = spawn(process.execPath, ['aggr/sunucu/sohbet-sunucu.mjs'], { env: { ...process.env, PORT: String(port), SOHBET_DOSYA: dosya }, stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((ok, red) => { p.stdout.on('data', (d) => { if (/ws:\/\//.test(String(d))) ok(p); }); p.on('exit', (c) => red(new Error('sunucu kapandı ' + c))); setTimeout(() => red(new Error('sunucu açılmadı')), 8000); });
}
function istemci(port) {
  const ws = new WebSocket('ws://127.0.0.1:' + port), gelen = [];
  ws.onmessage = (e) => gelen.push(JSON.parse(e.data));
  const k = { ws, gelen, gonder: (o) => ws.send(JSON.stringify(o)), bekle: async (f, ms = 3000) => { for (let t = 0; t < ms; t += 25) { const x = gelen.find(f); if (x) return x; await bekle(25); } throw new Error('gelmedi'); } };
  return new Promise((ok, red) => { ws.onopen = () => ok(k); ws.onerror = () => red(new Error('bağlanamadı')); });
}
const U = (h) => 'u_' + h.repeat(20).slice(0, 20), ODA = 'r_abcde12345', DAVET = 'k'.repeat(16);

test('sohbet sunucusu: davet anahtarı, geçmiş, mesaj ve işlem paylaşımı iki istemci arasında; arkadaş kodu; kayıttan geri yükleme', { timeout: 30000 }, async () => {
  const kl = mkdtempSync(join(tmpdir(), 'lie-sohbet-')), dosya = join(kl, 'odalar.json'), port = 18700 + Math.floor(Math.random() * 200);
  let s = await sunucuAc(port, dosya);
  try {
    const A = await istemci(port), B = await istemci(port);
    A.gonder({ tur: 'katil', oda: ODA, davet: DAVET }); assert.match((await A.bekle((x) => x.tur === 'hata')).m, /merhaba/);
    A.gonder({ tur: 'merhaba', uid: U('a'), kod: 'LIE-AAAA-AAAA', ad: 'Ayşe' }); B.gonder({ tur: 'merhaba', uid: U('b'), kod: 'LIE-BBBB-BBBB', ad: 'Bora' });
    A.gonder({ tur: 'katil', oda: ODA, davet: DAVET, odaAd: 'Sabah grubu' });
    await A.bekle((x) => x.tur === 'gecmis' && x.oda === ODA);
    B.gonder({ tur: 'katil', oda: ODA, davet: 'x'.repeat(16) }); assert.match((await B.bekle((x) => x.tur === 'hata' && /davet/.test(x.m))).m, /yanlış/);
    B.gonder({ tur: 'mesaj', m: { id: 'm_1', oda: ODA, tip: 'metin', metin: 'girmeden yazamam' } }); await B.bekle((x) => x.tur === 'hata' && /odada/.test(x.m));
    B.gonder({ tur: 'katil', oda: ODA, davet: DAVET });
    await B.bekle((x) => x.tur === 'uyeler' && x.l.some((u) => u.uid === U('a') && u.rol === 'kurucu')); await A.bekle((x) => x.tur === 'uye' && x.uid === U('b'));
    A.gonder({ tur: 'mesaj', m: { id: 'm_selam', oda: ODA, tip: 'metin', metin: 'Selam', uid: U('z'), ad: 'Sahte' } });
    const m1 = await B.bekle((x) => x.tur === 'mesaj' && x.m.id === 'm_selam');
    assert.equal(m1.m.uid, U('a'), 'gönderen kimliği sunucuda belirlenir (istemcinin yazdığı değil)'); assert.equal(m1.m.ad, 'Ayşe');
    B.gonder({ tur: 'mesaj', m: { id: 'm_is', oda: ODA, tip: 'islem', metin: 'LONG BTC', islem: { yon: 5, giris: '59000', stop: 58500, hedef: 60500, sem: 'BTC', fazla: 'x' } } });
    const m2 = await A.bekle((x) => x.tur === 'mesaj' && x.m.id === 'm_is');
    assert.deepEqual(m2.m.islem, { yon: 1, giris: 59000, stop: 58500, hedef: 60500, sem: 'BTC', pazar: '', zd: 0 }, 'işlem temizlenir');
    A.gonder({ tur: 'bul', kod: 'LIE-BBBB-BBBB' }); const b = await A.bekle((x) => x.tur === 'bulundu'); assert.equal(b.uid, U('b')); assert.equal(b.ad, 'Bora');
    A.ws.close(); B.ws.close(); await bekle(700);
    s.kill(); await bekle(300);
    s = await sunucuAc(port, dosya); // kayıttan geri yükleme
    const C = await istemci(port); C.gonder({ tur: 'merhaba', uid: U('c'), kod: 'LIE-CCCC-CCCC', ad: 'Cem' }); C.gonder({ tur: 'katil', oda: ODA, davet: DAVET, son: 0 });
    const g = await C.bekle((x) => x.tur === 'gecmis'); assert.deepEqual(g.l.filter((x) => x.tip !== 'sistem').map((x) => x.id), ['m_selam', 'm_is']);
    C.ws.close();
  } finally { s.kill(); await bekle(200); rmSync(kl, { recursive: true, force: true }); }
});

test('sohbet yönetimi: kurucu/yönetici yetkisi, sustur, duyuru odası, yavaş mod, özel mesaj yalnız iki kişiye, at ve yasakla, takma ad, ayrıl', { timeout: 30000 }, async () => {
  const kl = mkdtempSync(join(tmpdir(), 'lie-sohbet-')), dosya = join(kl, 'odalar.json'), port = 18900 + Math.floor(Math.random() * 90), s = await sunucuAc(port, dosya);
  try {
    const [K, Y, M] = await Promise.all([istemci(port), istemci(port), istemci(port)]);
    K.gonder({ tur: 'merhaba', uid: U('k'), kod: 'LIE-KKKK-KKKK', ad: 'Kurucu' }); Y.gonder({ tur: 'merhaba', uid: U('y'), kod: 'LIE-YYYY-YYYY', ad: 'Yeliz' }); M.gonder({ tur: 'merhaba', uid: U('m'), kod: 'LIE-MMMM-MMMM', ad: 'Mert' });
    K.gonder({ tur: 'katil', oda: ODA, davet: DAVET, odaAd: 'Grup' }); await K.bekle((x) => x.tur === 'oda');
    Y.gonder({ tur: 'katil', oda: ODA, davet: DAVET }); M.gonder({ tur: 'katil', oda: ODA, davet: DAVET }); await M.bekle((x) => x.tur === 'gecmis'); await Y.bekle((x) => x.tur === 'gecmis');
    const hata = (I, re) => I.bekle((x) => x.tur === 'hata' && re.test(x.m));
    M.gonder({ tur: 'yonet', oda: ODA, eylem: 'konu', deger: 'sızma' }); await hata(M, /yönetici olmalısın/);
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'yetkiVer', hedef: 'Mert' }); await hata(Y, /yönetici olmalısın/);
    K.gonder({ tur: 'yonet', oda: ODA, eylem: 'yetkiVer', hedef: 'yeliz' }); await Y.bekle((x) => x.tur === 'oda' && x.roller[U('y')] === 'yonetici');
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'at', hedef: 'Kurucu' }); await hata(Y, /yetkindeki ya da üstündeki/);
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'konu', deger: 'BTC 4s kırılım takibi' }); await M.bekle((x) => x.tur === 'oda' && x.konu === 'BTC 4s kırılım takibi');
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'sustur', hedef: 'Mert', deger: 5 }); await M.bekle((x) => x.tur === 'oda' && x.sustur[U('m')] > Date.now());
    M.gonder({ tur: 'mesaj', m: { id: 'm_s1', oda: ODA, tip: 'metin', metin: 'susturuldum mu?' } }); await hata(M, /susturuldun/);
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'susturKaldir', hedef: 'Mert' }); Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'duyuru', deger: true }); await M.bekle((x) => x.tur === 'oda' && x.duyuru);
    M.gonder({ tur: 'mesaj', m: { id: 'm_s2', oda: ODA, tip: 'metin', metin: 'yazabilir miyim' } }); await hata(M, /duyuru odası/);
    K.gonder({ tur: 'mesaj', m: { id: 'm_d1', oda: ODA, tip: 'metin', metin: 'Duyuru: yarın canlı yayın' } }); await M.bekle((x) => x.tur === 'mesaj' && x.m.id === 'm_d1');
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'duyuru', deger: false }); Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'yavas', deger: 30 }); await M.bekle((x) => x.tur === 'oda' && x.yavas === 30 && !x.duyuru);
    M.gonder({ tur: 'mesaj', m: { id: 'm_y1', oda: ODA, tip: 'metin', metin: 'ilk' } }); await K.bekle((x) => x.tur === 'mesaj' && x.m.id === 'm_y1');
    M.gonder({ tur: 'mesaj', m: { id: 'm_y2', oda: ODA, tip: 'metin', metin: 'ikinci hemen' } }); await hata(M, /yavaş mod/);
    K.gonder({ tur: 'mesaj', m: { id: 'm_oz', oda: ODA, tip: 'ozel', hedef: 'Yeliz', metin: 'sadece sana' } });
    const oz = await Y.bekle((x) => x.tur === 'mesaj' && x.m.id === 'm_oz'); assert.equal(oz.m.hedef, U('y')); await bekle(400);
    assert.ok(!M.gelen.some((x) => x.tur === 'mesaj' && x.m.id === 'm_oz'), 'özel mesaj üçüncü kişiye gitmemeli');
    M.gonder({ tur: 'nick', ad: 'MertCan' }); await K.bekle((x) => x.tur === 'uyeler' && x.l.some((u) => u.ad === 'MertCan'));
    Y.gonder({ tur: 'yonet', oda: ODA, eylem: 'yasakla', hedef: 'mertcan' }); await M.bekle((x) => x.tur === 'atildi' && x.yasak);
    M.gonder({ tur: 'mesaj', m: { id: 'm_x', oda: ODA, tip: 'metin', metin: 'geri döndüm' } }); await hata(M, /odada değilsin/);
    M.gonder({ tur: 'katil', oda: ODA, davet: DAVET }); await hata(M, /yasaklandın/);
    Y.gonder({ tur: 'ayril', oda: ODA }); await K.bekle((x) => x.tur === 'uyeler' && !x.l.some((u) => u.uid === U('y')));
    [K, Y, M].forEach((I) => I.ws.close());
  } finally { s.kill(); await bekle(200); rmSync(kl, { recursive: true, force: true }); }
});

test('sohbet motoru: davet kodu Türkçe oda adıyla gidip gelir; kimlik ve kod biçimi; yerel mesaj akışı; bilinmeyen oda yok sayılır', () => {
  globalThis.window = globalThis; const L = motoruYukle(), S = L.sohbet;
  const ben = S.kimlik('Çağrı'); assert.match(ben.uid, /^u_[a-z0-9]{20}$/); assert.match(ben.kod, /^LIE-[A-Z0-9]{4}-[A-Z0-9]{4}$/); assert.equal(ben.ad, 'Çağrı');
  const o = S.odaAc('Şükrü\'nün odası · ğüşiöç'), kod = S.davet(o), c = S.coz(kod);
  assert.deepEqual(c, { id: o.id, davet: o.davet, ad: 'Şükrü\'nün odası · ğüşiöç' }); assert.equal(S.coz('LIE-ODA:yanlis'), null);
  S.gonder(o.id, 'metin', 'merhaba'); assert.equal(S.mesajlar(o.id).length, 1); assert.equal(S.mesajlar(o.id)[0].ad, 'Çağrı');
  S.al({ tur: 'mesaj', m: { id: 'm_x', oda: 'r_yokyokyok1', uid: 'u_' + 'q'.repeat(20), t: 1, tip: 'metin', metin: 'sızma' } }); assert.equal(S.mesajlar('r_yokyokyok1').length, 0);
  S.al({ tur: 'mesaj', m: S.mesajlar(o.id)[0] }); assert.equal(S.mesajlar(o.id).length, 1, 'aynı mesaj iki kez eklenmez');
  assert.match(S.paylas(o.id), /Paylaşılacak işlem yok/);
  const oz = L.veriOzet(); assert.equal(typeof oz.zaman, 'string'); assert.ok('turev' in oz && 'akis' in oz && 'defter' in oz);
  const sg = L.veriSaglik(); assert.ok(sg.length >= 10 && sg.every((x) => ['ok', 'gec', 'yok'].includes(x.durum)));
  L.durdur && L.durdur();
});
