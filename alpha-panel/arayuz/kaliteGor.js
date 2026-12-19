// ALPHA PANELİ · KALİTE ÇİZİMİ — sinyal kalitesinin ekrandaki parçaları. Hesap kalite.js'tedir; burada yalnız çizim ve metin var.
// Derece üç basamaklı yatay çubukla VE sözle gösterilir (İyi ▮▮▮ · Orta ▮▮▯ · Zayıf ▮▯▯ · Veri az ▯▯▯). Çubukta ok ya da üçgen yoktur
// (ok yön sanılır) ve basamaklar eş boydadır (yükselen basamak "artış" sanılabilir). Renk tek başına anlam taşımaz: söz her zaman
// yanındadır. Sayılar metin rengindedir; yalnız ortalama sonuç, panelin her yerindeki gibi artı / eksi rengini alır.
import { h, svg } from './dom.js';
import { yuzdeYaz, oranYaz, BOS } from './kolonlar.js';
import { DERECE_AD, DERECE_PUAN, DERECE_ACIK, BANT_AD, grupAdi, kaliteSec, bantNo } from './kalite.js';

const yon = (v) => (v > 0 ? 'art' : v < 0 ? 'eks' : '');
const say = (n) => Number(n).toLocaleString('tr-TR');

/** üç basamaklı çubuk; dolu basamak sayısı dereceyi verir */
export function kaliteImi(d) {
  const n = DERECE_PUAN[d] || 0;
  return svg('svg', { class: 'kl-im', viewBox: '0 0 20 8', width: 20, height: 8, 'aria-hidden': 'true' }, [0, 1, 2].map((i) => svg('rect', { class: i < n ? 'dolu' : 'bos', x: i * 7 + 0.5, y: 0.5, width: 5, height: 7, rx: 1.5 })));
}

/** Bir sinyalin kalitesinin düz anlatımı (ipucu ve ekran okuyucu için). q = kaliteSec çıktısı, gun = pencere (gün). */
export function kaliteAnlatim(q, gun) {
  if (!q) return 'Kalite hesaplanıyor.';
  const S = [`Kalite: ${DERECE_AD[q.derece]} (${DERECE_ACIK[q.derece]}).`];
  S.push(`Benzer sinyaller: ${grupAdi(q)} · son ${gun} gün.`);
  if (q.n) {
    S.push(`Sonuçlanan ${say(q.n)} işlem: ${q.hedef} hedef, ${q.stop} stop, ${q.sure} süre doldu (kârla biten ${q.arti}).`);
    S.push(`Hedef oranı ${oranYaz(q.isabet)} · ortalama sonuç ${yuzdeYaz(q.ortE)}` + (q.alt !== null ? ` (güven aralığı ${yuzdeYaz(q.alt)} … ${yuzdeYaz(q.ust)}).` : '.'));
  } else S.push('Sonuçlanmış benzer işlem yok.');
  if (q.acik) S.push(`${q.acik} benzer işlem hâlâ açık; onlar sayılmadı.`);
  if (q.dar && q.duzey < 2 && q.dar.anahtar !== q.anahtar) S.push(`Bu sinyalin kendi grubunda (${grupAdi(q.dar)}) yalnız ${q.dar.n} sonuçlanmış işlem var; karar için az olduğundan daha geniş gruba bakıldı.`);
  if (!q.dar && q.duzey < 2 && q.yan) S.push('Bu sinyalin kendi grubunda sonuçlanmış işlem yok; daha geniş gruba bakıldı.');
  if (q.yan === '-') S.push(`Dikkat: olağan hacmi ${BANT_AD[0]} olan coinlerde ekrandaki fiyattan alınıp satılamayabilir; kâğıttaki sonuç gerçekte tutmayabilir.`);
  S.push('Kalite uydurma bir puan değildir: geçmişte gerçekleşen kâğıt işlem sonucudur ve geleceği garanti etmez.');
  return S.join('\n');
}

/** derece rozeti: çubuk + söz. kisa: yalnız çubuk ve söz (tablo, dar yer). */
export function kaliteRozet(q, gun, ek) {
  if (!q) return h('span', { class: 'kl kl-az' + (ek ? ' ' + ek : ''), title: 'Kalite hesaplanıyor.' }, kaliteImi('az'), h('b', { text: BOS }));
  return h('span', { class: `kl kl-${q.derece}` + (ek ? ' ' + ek : ''), title: kaliteAnlatim(q, gun) }, kaliteImi(q.derece), h('b', { text: DERECE_AD[q.derece] }));
}

/** kalitenin sayıları, tek satır: "89 benzer işlem · hedef oranı %4,5 · ort. sonuç −%5,4" */
export function kaliteSayilar(q) {
  if (!q || !q.n) return h('span', { class: 'kl-sayi soluk', text: 'sonuçlanmış benzer işlem yok' });
  return h('span', { class: 'kl-sayi' }, `${say(q.n)} benzer işlem · hedef oranı `, h('b', { text: oranYaz(q.isabet) }), ' · ort. sonuç ', h('b', { class: yon(q.ortE), text: yuzdeYaz(q.ortE) }));
}

/** kart ve çekmece satırı: "Kalite [▮▯▯ Zayıf] 89 benzer işlem · hedef oranı %4,5 · ort. sonuç −%5,4" */
export function kaliteSatiri(q, gun, ince = false, etiket = 'Kalite') {
  const K = [h('span', { class: 'et', text: etiket }), kaliteRozet(q, gun), kaliteSayilar(q)];
  // hacimsiz coinde derece ne olursa olsun görünür uyarı: o sonuç ekrandaki fiyattan alınıp satılabildiği varsayımıyla hesaplanmıştır
  if (ince) K.push(h('span', { class: 'kl-kagit', text: 'Hacimsiz coin: bu sonuç kâğıt üstündedir, ekrandaki fiyattan alınıp satılamayabilir.' }));
  return h('div', { class: 'kt-kalite' + (ince ? ' ince' : ''), title: kaliteAnlatim(q, gun) }, ...K);
}

/** bölümlerin ortak yardımcısı: K = panel bağlamı ({ S }). kalite(s) → sinyalin kalitesi; gun() → pencere */
export function kaliteYardim(S) {
  const tablo = () => (S.veri && S.veri.meta ? S.veri.meta.kalite : null);
  const gun = () => { const T = tablo(); return T ? T.gun : 120; };
  const bul = (kod, likit) => kaliteSec(tablo(), kod, likit);
  /** tablonun imzası: değişince kalite gösteren parçalar yeniden çizilir */
  const imza = () => { const T = tablo(); return T ? Object.values(T.gruplar).map((g) => g.anahtar + ':' + g.n + g.derece + g.acik).join() : ''; };
  return { tablo, gun, imza, kalite: (s) => (s ? bul(s.kod, s.likit) : null), bul, rozet: (s, ek) => kaliteRozet(s ? bul(s.kod, s.likit) : null, gun(), ek), satir: (s) => kaliteSatiri(s ? bul(s.kod, s.likit) : null, gun(), !!s && bantNo(s.likit) === 0) };
}
