// İLERİYE KAYIT — örüntü makinesinin temiz sınavı. Geçmiş sınavları "görülmüş veri" üzerindeydi; asıl kanıt, mühürden
// SONRA oluşan kurulumların kâğıt üzerinde birikmesidir. Her koşuda:
//   1. veri havuzuna yeni kapanan mumlar iner (veri_havuzu.mjs, artımlı);
//   2. her coin × dilim, sabit çapadan (mühür − 120 gün) bugüne makineden BAŞTAN geçirilir (kayıt yeniden üretilebilir olsun);
//   3. mühürden sonra kapanan mumlarda kurulan her işlem deftere EKLENİR; eski kayıtlar aynen yeniden üretilmeli
//      (tutmazsa silinmez, 'uyumsuz' işaretlenir); açıklar sonuçlanınca yazılır;
//   4. model başına ileri karne ve açık işlemler veri/defterler/oruntu/karne.txt'ye yazılır.
// Gerçek emir yok: yalnız kayıt (kâğıt). Kullanım: node tarama/oruntu/ileri_kayit.mjs [--surekli [dakika=15]]
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { HAVUZ, DILIM, oku, btcBt, ustSeriler, seriKos, ozet, kurulumDurumlari, defterGuncelle, kodIzi, ORUNTU_MODELLER } from './ortak.mjs';

const BU = dirname(fileURLToPath(import.meta.url)), KOK = join(BU, '..', '..', 'veri', 'defterler', 'oruntu'), DF = join(KOK, 'defter.json'), CAPA_GUN = 120;
mkdirSync(KOK, { recursive: true });
const ad = Object.fromEntries(ORUNTU_MODELLER.map((M) => [M.kod, M.ad]));
const yaz = (o) => o.n ? `${o.ort >= 0 ? '+' : ''}${o.ort.toFixed(3)}R t ${isFinite(o.t) ? o.t.toFixed(2) : ' -  '} · ${o.n} işlem · kazanma %${(100 * o.kaz).toFixed(0)}` : 'henüz kapanan işlem yok';
const tarih = (t) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');

function kos() {
  const simdi = Math.floor(Date.now() / 1000), t0 = Date.now();
  // 1. veri: yeni kapanan mumlar (indirme kendi kilidini tutar; başarısızsa eldeki veriyle sürer)
  try { execFileSync(process.execPath, [join(BU, 'veri_havuzu.mjs')], { stdio: 'ignore', timeout: 20 * 60000 }); } catch (e) { console.log('uyarı: veri güncellenemedi, eldeki veriyle sürüyor'); }
  // 2. defter (yoksa mühür burada vurulur: başlangıç, çapa, coin listesi)
  let D;
  if (existsSync(DF)) D = JSON.parse(readFileSync(DF, 'utf8'));
  else { D = { surum: 1, bas: simdi, capa: simdi - CAPA_GUN * 86400, liste: JSON.parse(readFileSync(join(HAVUZ, 'liste.json'), 'utf8')), modelBas: {}, kayitlar: [], kosular: [], not: 'mühür: kurallar ve kod bu andan önce donduruldu; yalnız bundan sonra kapanan mumlardaki kurulumlar sayılır' }; console.log('MÜHÜR vuruldu:', tarih(simdi), 'UTC'); }
  const kod = kodIzi(), BT = btcBt(oku('BTCUSDT', '1h')), tum = [], son = {};
  for (const c of D.liste) {
    const h1t = oku(c, '1h'); if (!h1t) continue;
    const h1 = h1t.filter((b) => b.t >= D.capa), ustS = ustSeriler(h1);
    for (const d of Object.keys(DILIM)) {
      const l = d === '1h' ? h1 : (oku(c, d) || []).filter((b) => b.t >= D.capa); if (l.length < 500) continue;
      const mak = seriKos(l, d, ustS, BT, D.liste.indexOf(c));
      tum.push(...kurulumDurumlari(mak, l, c, d)); son[c + '|' + d] = l[l.length - 1];
    }
  }
  const say = defterGuncelle(D, tum, simdi, kod, ORUNTU_MODELLER.map((M) => M.kod));
  // atomik yazım: önce geçici dosya, sonra yer değiştir (yarıda kesilirse defter bozulmasın)
  writeFileSync(DF + '.yeni', JSON.stringify(D)); renameSync(DF + '.yeni', DF);
  // 3. karne
  const S = [`İLERİYE KAYIT · mühür ${tarih(D.bas)} UTC · son koşu ${tarih(simdi)} UTC · kod ${kod} · ${D.liste.length} coin`,
    `Bu koşu: ${say.eklenen} yeni kurulum, ${say.kapanan} işlem sonuçlandı, ${say.iptal} emir iptal, ${say.uyumsuz} uyumsuz · ${((Date.now() - t0) / 1000).toFixed(0)} sn`, ''];
  for (const m of Object.keys(D.modelBas)) {
    const K = D.kayitlar.filter((x) => x.model === m && !x.uyumsuz), kap = K.filter((x) => x.durum === 'kapandi').map((x) => x.sonuc), u = D.kayitlar.filter((x) => x.model === m && x.uyumsuz).length;
    S.push(`${(ad[m] || m).padEnd(44)} ${yaz(ozet(kap))} · açık ${K.filter((x) => x.durum === 'acik').length} · bekleyen ${K.filter((x) => x.durum === 'bekliyor').length} · iptal ${K.filter((x) => x.durum === 'iptal').length}${u ? ' · UYUMSUZ ' + u : ''} · kayıt başı ${tarih(D.modelBas[m])}`);
  }
  const acik = D.kayitlar.filter((x) => !x.uyumsuz && (x.durum === 'acik' || x.durum === 'bekliyor'));
  S.push('', `AÇIK / BEKLEYEN (${acik.length}):`);
  for (const x of acik.sort((a, b) => b.t - a.t).slice(0, 60)) {
    const p = son[x.c + '|' + x.d], R = p && x.durum === 'acik' ? (p.c - x.giris) * x.yon / Math.abs(x.giris - x.stop) : null;
    S.push(`  ${tarih(x.kapanisT)} ${x.c.padEnd(12)} ${x.d.padEnd(3)} ${(ad[x.model] || x.model).slice(0, 30).padEnd(30)} ${x.yon > 0 ? 'AL ' : 'SAT'} ${x.durum === 'acik' ? 'açık ' : 'limit'} giriş ${x.giris.toPrecision(6)} stop ${x.stop.toPrecision(6)} hedef ${x.hedef.toPrecision(6)}${R !== null ? ' · şimdi ' + (R >= 0 ? '+' : '') + R.toFixed(2) + 'R' : ''}`);
  }
  writeFileSync(join(KOK, 'karne.txt'), S.join('\n') + '\n');
  console.log(S.slice(0, 2 + Object.keys(D.modelBas).length + 1).join('\n'));
  return say;
}

const i = process.argv.indexOf('--surekli');
if (i < 0) kos();
else {
  const dk = +process.argv[i + 1] || 15;
  console.log(`sürekli kip: her ${dk} dakikada bir (mum kapanışından 40 sn sonra). Durdurmak: Ctrl+C`);
  for (;;) {
    try { kos(); } catch (e) { console.log('koşu hatası:', e && e.message); }
    const ms = dk * 60000, bekle = ms - (Date.now() % ms) + 40000;
    console.log(`sonraki koşu ${new Date(Date.now() + bekle).toISOString().slice(11, 16)} UTC\n`);
    await new Promise((r) => setTimeout(r, bekle));
  }
}
