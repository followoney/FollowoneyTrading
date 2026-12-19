// ALPHA PANELİ · ÖZET BÖLÜMÜ — bütün panonun tek sayfalık özeti: üstte sekiz özet kutucuğu, altında konu başına bir kutu.
// Her kutunun başlığı ne gösterdiğini düz Türkçeyle söyler, altındaki satır tanımını verir; sağ üstteki bağlantı ilgili bölümü açar.
// Kutular: AL sinyalleri · açık AL işlemleri · canlı akış · sinyal karnesi · AL'a en yakın adaylar · son patlamalar · sinyal kalitesi · en çok
// yükselenler / düşenler · hacmi en çok artanlar · piyasa genişliği · şu an hareketli · en çok işlem görenler · yeni listelenenler.
// Hesap ozet.js ve sinyal.js'tedir; burada yalnız çizim var. Renk yalnız yönü ve durumu taşır (artı / hedef: yeşil, eksi / stop:
// kırmızı, açık işlem: mavi, "süre doldu": gri ve içi boş); tek serili grafikler (patlama günleri, hacim çubukları) yansız gridir.
// Her grafiğin üstüne gelince ayrıntısı, "Tablo" düğmesiyle de sayıları görünür; sütunlar klavyeyle de gezilir.
import { $, h, svg, bosalt, bolmeli, odakKoru } from './dom.js';
import { fiyatYaz, yuzdeYaz, usdYaz, katYaz, oranYaz, sayiYaz, gunYaz, dakikaMetni, saatMetni, gunSaatMetni, onceMetni, bolunmez, BOS } from './kolonlar.js';
import { INCE_USD, KURAL_AD, DURUM_UZUN, ISLEM_BOS, suzgecNotu, sinyalAnahtar, kapanisAni, grup, acikMi, yeniSuz, buSaat, ozetle, duzeyler, sureMetni, kalanSaat } from './sinyal.js';
import { islemGoren, enCok, degisimDagilimi, tekille, adaylar, k1Esik, acikIslemler, haftalik, kuralKarne, pompaGunleri, akisBirlestir, sonKapananlar, eksen } from './ozet.js';
import { bicimSvg } from './sinyalGor.js';
import { kivilcimSvg } from './grafik.js';
import { HAZIR_MAP } from './tarama.js';
import { DERECE_AD, YAN_AD, grupAdi, kaliteSatirlari } from './kalite.js';
import { kaliteImi, kaliteAnlatim } from './kaliteGor.js';

const yon = (v) => (v > 0 ? 'art' : v < 0 ? 'eks' : '');
const GUN_B = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' }), GUN_SAYI = new Intl.DateTimeFormat('tr-TR', { day: 'numeric' });
/** yerel takvim gününün başı (sn) */
const yerelGunBasi = (t) => { const d = new Date(t * 1000); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); };
/** üstü yuvarlak, tabanı düz sütun (taban çizgisinden büyür) */
const sutunYolu = (x, y, w, yuk, r = 4) => { const q = Math.min(r, w / 2, yuk); return `M${x} ${y + yuk}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + w - q}Q${x + w} ${y} ${x + w} ${y + q}V${y + yuk}Z`; };
const OLAY_IM = { al: 'AL', hacim: '≫', ivme: '≫', yukari: '↑', asagi: '↓', yeni: '+', kapandi: '×', cex: 'B', sicak: '!', carpan: '×', tarama: '◎' };
const DURUM_SIRA = [['hedef', 'Hedefe ulaştı'], ['stop', 'Stop oldu'], ['sure', 'Süre doldu'], ['acik', 'Açık']];

export function ozetBolumu(K) {
  const { S, BOLUM } = K;
  const satir = () => S.satir, meta = () => S.veri.meta, kural = () => meta().kural, islem = () => kural().islem || ISLEM_BOS;
  const TABLO = {}, DURUM = { acikSira: 'kazanan' }, W = new Map();
  const kutucuk = (et, dg, alt, ipucu, sinif, tik) => h(tik ? 'button' : 'div', { class: 'kutucuk', type: tik ? 'button' : null, onclick: tik || null, title: ipucu || null }, h('span', { class: 'et', text: et }), h('span', { class: 'dg ' + (sinif || ''), ...(typeof dg === 'string' ? { text: dg } : {}) }, typeof dg === 'string' ? null : dg), h('span', { class: 'alt' }, ...(Array.isArray(alt) ? alt : [alt])));
  const anahtarSvg = (g) => h('i', { class: 'sw sw-' + g, 'aria-hidden': 'true' });

  // ───────────── üstüne gelince çıkan ayrıntı (grafik sütunları) ─────────────
  let ipucuSahip = null;
  const ipucuKonum = (x, y) => { const e = $('ipucu'), w = e.offsetWidth, yuk = e.offsetHeight; e.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px'; e.style.top = Math.max(8, Math.min(window.innerHeight - yuk - 8, y + 16)) + 'px'; };
  const ipucuGizle = () => { $('ipucu').hidden = true; ipucuSahip = null; };
  /** öğeye fareyle gelince ya da klavyeyle odaklanınca `icerik()` düğümlerini gösterir */
  function ipucuBagla(el, icerik) {
    const goster = (x, y) => { const e = bosalt($('ipucu')); e.append(...icerik()); e.hidden = false; ipucuSahip = el; ipucuKonum(x, y); };
    el.addEventListener('pointerenter', (ev) => goster(ev.clientX, ev.clientY)); el.addEventListener('pointermove', (ev) => { if (ipucuSahip === el) ipucuKonum(ev.clientX, ev.clientY); });
    el.addEventListener('pointerleave', ipucuGizle); el.addEventListener('blur', ipucuGizle);
    el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); goster(r.left + r.width / 2, r.top + 8); });
    return el;
  }

  // ───────────── kutu iskeleti ─────────────
  /** k: kutunun kimliği, sinif: ızgaradaki genişliği (g3 … g12). bas = { baslik, sayi?, alt, eylem?: [ad, işlev, ipucu], arac?: () => düğümler }.
   *  Gövde yalnız `imza` değişince yeniden kurulur; klavye odağı (data-k ile) yerinde kalır. */
  function kutu(k, sinif, bas, imza, kur) {
    let w = W.get(k);
    if (!w) { w = { ust: h('div', { class: 'w-ust' }), ic: h('div', { class: 'w-ic' }), imza: null, basImza: null }; w.el = h('section', { class: 'w ' + sinif, 'data-w': k, 'aria-label': bas.baslik }, w.ust, w.ic); W.set(k, w); $('ozetIc').append(w.el); }
    const bi = JSON.stringify([bas.baslik, bas.sayi, bas.alt, bas.eylem && bas.eylem[0], bas.aracImza]);
    if (w.basImza !== bi) {
      w.basImza = bi;
      odakKoru(w.ust, () => bosalt(w.ust).append(
        h('div', { class: 'w-bas' }, h('h3', {}, bas.baslik, bas.sayi !== undefined && bas.sayi !== null ? h('span', { class: 'w-say', text: bas.sayi }) : null), h('p', { text: bolunmez(bas.alt) })),
        h('div', { class: 'w-arac' }, bas.arac ? bas.arac() : null, bas.eylem ? h('button', { class: 'baglanti', type: 'button', 'data-k': k + ':eylem', title: bas.eylem[2] || null, onclick: bas.eylem[1] }, bas.eylem[0], h('span', { 'aria-hidden': 'true', text: ' →' })) : null)));
    }
    if (w.imza !== imza) { w.imza = imza; odakKoru(w.ic, () => bosalt(w.ic).append(...[].concat(kur(w.ic)).flat(3).filter((x) => x !== null && x !== undefined && x !== false))); }
  }
  const tabloDugme = (k) => h('button', { class: 'dugme kucuk', type: 'button', 'data-k': k + ':tablo', 'aria-pressed': TABLO[k] ? 'true' : 'false', title: 'Grafiğin sayılarını tablo olarak gösterir', onclick: () => { TABLO[k] = !TABLO[k]; ciz(); } }, 'Tablo');
  const bosNot = (baslik, metin) => h('div', { class: 'w-bos' }, h('b', { text: baslik }), metin || null);
  const genislik = (kap) => Math.max(240, Math.floor((kap.clientWidth || 0) - 28));   // svg.gr yan boşluğu 14 + 14

  // ───────────── coin satırları (sıralı listeler) ─────────────
  const hc = (sinif, ...ic) => h('span', { class: 'hc ' + (sinif || '') }, ...ic);
  const cubuk = (oran, sinif) => h('span', { class: 'cb2 ' + (sinif || ''), 'aria-hidden': 'true' }, h('i', { style: `width:${(100 * Math.max(0, Math.min(1, oran || 0))).toFixed(1)}%` }));
  const basliklar = (sinif, ...A) => h('div', { class: 'cs cs-bas ' + sinif, 'aria-hidden': 'true' }, A.map((a) => h('span', { text: a })));
  const kiv = (r) => { const N = S.kiv.K[r.id]; return N ? kivilcimSvg(N, 60, 20) : h('span', { class: 'soluk', text: BOS }); };
  /** coin satırı: tıklanınca coinin ayrıntısı açılır. İlk hücre her zaman simge ve addır. */
  function cs(k, r, sinif, hucreler, okunus) {
    return h('button', { class: 'cs ' + sinif, type: 'button', 'data-k': k + ':' + r.id, onclick: () => K.cekmeceAc(r.id), 'aria-label': okunus + ' Ayrıntıyı aç.' }, h('span', { class: 'cs-ad' }, h('b', { text: r.s }), r.sIs === 'acik' ? h('span', { class: 'al kucuk', text: 'AL', title: 'Bu coinde açık AL işlemi var (ayrıntı için tıkla)' }) : null, h('small', { text: r.ad || '' })), ...hucreler);
  }

  // ───────────── üst şerit: sekiz özet kutucuğu ─────────────
  function seritCiz() {
    const o = S.veri.ozet, m = meta(), G = S.veri.sinyaller, V = S.sinyal.veri, kap = $('ozetSerit');
    const bu = G.filter((s) => buSaat(s, m.sonSaat)), g24 = yeniSuz(G, { saat: 24, kural: 'hepsi' }, m.sonSaat), O = V ? ozetle(V.sinyaller, satir()) : null, top = o.yukselen + o.dusen || 1, acikCoin = V ? new Set(V.sinyaller.filter((s) => s.is === 'acik').map((s) => s.id)).size : 0;
    const kalanDk = Math.max(0, Math.ceil((m.sonSaat + 7200 - K.simdi()) / 60));
    const imza = JSON.stringify([kalanDk, bu.length, g24.length, g24.filter((s) => s.kod === 'AR-K1').length, O && [O.n, O.acik, acikCoin, O.acikArti, yuzdeYaz(O.acikOrt), O.hedef, O.stop, O.sure, O.sonuclanan, yuzdeYaz(O.ortE), yuzdeYaz(O.medE)], o.yukselen, o.dusen, yuzdeYaz(o.medyan24), usdYaz(o.hacim24), o.coin, m.baglam.pompa7g, m.sonSaat, kural().sinyalGun]);
    if (kap.dataset.imza === imza) return; kap.dataset.imza = imza;
    const gun = kural().sinyalGun || 45, bekle = 'yükleniyor…';
    const pay = (n) => (O && O.n ? (100 * n / O.n).toFixed(1) + '%' : '0%');
    bosalt(kap).append(
      kutucuk('Bu saat AL sinyali', sayiYaz(bu.length), `${dakikaMetni(m.sonSaat + 3600)} kapanışı · sıradaki ${kalanDk} dk sonra`, 'Son kapanan saatlik mumda AL sinyali veren coin sayısı. Sinyaller saat başında, mum kapanınca oluşur. Tıkla: yeni sinyaller.', bu.length ? 'art' : '', () => K.gorunumSec('yeni')),
      kutucuk('Son 24 saatte AL sinyali', sayiYaz(g24.length), `K1 ${g24.filter((s) => s.kod === 'AR-K1').length} · AR-M ${g24.filter((s) => s.kod === 'AR-M').length}`, 'Son 24 saatte kapanan mumlarda oluşan AL sinyalleri. Tıkla: yeni sinyaller.', '', () => K.gorunumSec('yeni')),
      kutucuk('Açık AL işlemi', O ? sayiYaz(O.acik) : BOS, O ? (O.acik ? `${acikCoin} coinde · ${O.acikArti} artıda · ${O.acik - O.acikArti} ekside` : 'açık işlem yok') : bekle, 'AL sinyali verilmiş, henüz hedefe, stopa ya da 14 günlük süreye ulaşmamış kâğıt işlemler. Tıkla: açık işlemleri listele.', '', () => K.gecmisAc({ durum: 'acik' })),
      h('button', { class: 'kutucuk genis', type: 'button', title: `Son ${gun} günde verilen AL sinyallerinin kâğıt işlemleri nasıl bitti. Hedefe ulaşan payı yalnız sonuçlanan işlemlerden hesaplanır. Tıkla: geçmiş sinyaller.`, onclick: () => K.gecmisAc({}) },
        h('span', { class: 'et', text: `${gun} günlük karne` }), h('span', { class: 'dg' }, O ? (O.isabet === null ? BOS : oranYaz(O.isabet)) : BOS, O && O.isabet !== null ? h('small', { text: ' hedefe ulaştı' }) : null),
        O ? h('span', { class: 'yigin', role: 'img', 'aria-label': `Hedefe ulaştı ${O.hedef}, stop oldu ${O.stop}, süre doldu ${O.sure}, açık ${O.acik}` }, DURUM_SIRA.filter(([g]) => O[g] > 0).map(([g, ad]) => h('i', { class: 'yg-' + g, style: `width:${pay(O[g])}`, title: `${ad}: ${O[g]}` }))) : h('span', { class: 'alt', text: bekle }),
        O ? h('span', { class: 'yg-lejant' }, DURUM_SIRA.map(([g, ad]) => h('span', { title: ad }, bicimSvg(g, 9), String(O[g])))) : null),
      h('button', { class: 'kutucuk cift', type: 'button', title: 'Sonuçlanan kâğıt işlemlerin sonucu (%0,3 maliyet düşülmüş). Ortalama birkaç büyük kazançla yükselir; medyan "ortadaki işlem"dir: işlemlerin yarısı bundan kötü bitti. Emir defteri fiyatlarıyla; İNCE coinlerde bu fiyatlar bulunamayabilir. Tıkla: geçmiş sinyaller.', onclick: () => K.gecmisAc({}) },
        h('span', { class: 'et', text: O ? `Biten ${O.sonuclanan} işlemin sonucu (${gun} gün)` : `Biten işlemlerin sonucu (${gun} gün)` }),
        O && O.ortE !== null ? h('span', { class: 'cift-ic' }, h('span', {}, h('b', { class: yon(O.ortE), text: yuzdeYaz(O.ortE) }), h('small', { text: 'ort.' })), h('span', {}, h('b', { class: yon(O.medE), text: yuzdeYaz(O.medE) }), h('small', { text: 'medyan' }))) : h('span', { class: 'dg', text: BOS }),
        h('span', { class: 'alt', text: O ? (O.ortE === null ? 'sonuçlanan işlem yok' : `${O.hedef} hedef · ${O.stop} stop · ${O.sure} süre doldu`) : bekle })),
      kutucuk('Yükselen / düşen coin', `${o.yukselen} / ${o.dusen}`, [h('span', { class: 'denge', 'aria-hidden': 'true' }, h('i', { class: 'a', style: `width:${(100 * o.yukselen / top).toFixed(1)}%` }), h('i', { class: 'e', style: `width:${(100 * o.dusen / top).toFixed(1)}%` })), 'medyan ' + yuzdeYaz(o.medyan24)], '24 saatlik değişimi artı ve eksi olan coin sayısı; medyan değişim. Tıkla: bütün coinler (Manuel tarama).', '', () => K.taramaAc('tumu')),
      kutucuk('24 saatlik hacim', usdYaz(o.hacim24), `${sayiYaz(o.coin)} coin işlem görüyor`, 'İşlem gören kripto coinlerin Binance Alpha listesindeki 24 saatlik hacimlerinin toplamı. Tıkla: bütün coinler (Manuel tarama).', '', () => K.taramaAc('tumu')),
      kutucuk('Son 7 günde patlayan coin', sayiYaz(m.baglam.pompa7g), 'fiyatı dibinin 2 katına çıkanlar', 'Son 7 günde kapanışı 14 günlük dibinin 2 katına ilk kez çıkan Alpha coini sayısı: piyasanın ne kadar hareketli olduğunu gösterir. Ayrıntısı "Son patlamalar" kutusunda.'),
    );
  }

  // ───────────── AL sinyalleri ─────────────
  function alCiz() {
    const m = meta(), G = S.veri.sinyaller, su = K.simdi(); let L = yeniSuz(G, { saat: 24, kural: 'hepsi' }, m.sonSaat), pencere = 24;
    if (!L.length) { L = yeniSuz(G, { saat: kural().yeniSaat || 72, kural: 'hepsi' }, m.sonSaat); pencere = kural().yeniSaat || 72; }
    const T = tekille(L), gor = T.slice(0, 6).map((t) => ({ ...t.x, kodlar: t.kodlar })), imza = JSON.stringify([gor.map((s) => { const t = BOLUM.tam(s), r = satir().get(s.id); return [sinyalAnahtar(s), s.kodlar.join(), t.is, yuzdeYaz(BOLUM.simdiFiyat(t, r) / t.c - 1), t.tepe, t.dip]; }), T.length, pencere, Math.floor(su / 60), m.mum.ilkHesap, BOLUM.kalite.imza()]);
    kutu('al', 'g5', { baslik: 'AL sinyalleri', sayi: T.length || null, alt: pencere === 24 ? 'Son 24 saatte AL veren coinler · en yenisi üstte' : `Son 24 saatte yok · son ${pencere} saattekiler gösteriliyor`, eylem: ['Tümü', () => K.gorunumSec('yeni'), 'Yeni sinyaller bölümünü aç'] }, imza, () => {
      if (!gor.length) return bosNot(`Son ${pencere} saatte AL sinyali yok`, !m.mum.ilkHesap ? 'Mum izleri iniyor; hesap bitince sinyaller burada belirir.' : `Sinyaller saatlik mum kapandığında oluşur. Sonraki kapanış ${dakikaMetni(m.sonSaat + 7200)}.`);
      return [gor.map((s) => BOLUM.sinyalSatiri(s, 'al')), T.length > gor.length ? h('button', { class: 'baglanti w-daha', type: 'button', 'data-k': 'al:daha', onclick: () => K.gorunumSec('yeni') }, `+${T.length - gor.length} coin daha`) : null];
    });
  }

  // ───────────── açık AL işlemleri ─────────────
  function acikCiz() {
    const V = S.sinyal.veri, m = meta(), su = K.simdi();
    const A = V ? acikIslemler(V.sinyaller, satir(), DURUM.acikSira === 'kaybeden' ? 1 : -1) : null; if (A && DURUM.acikSira === 'biten') A.sort((a, b) => a.s.t - b.s.t);
    const gor = A ? tekille(A, (x) => x.s).slice(0, 10).map((t) => ({ ...t.x, kodlar: t.kodlar })) : [], O = A ? { n: A.length, arti: A.filter((x) => x.getiri > 0).length, ort: A.length ? A.reduce((t, x) => t + x.getiri, 0) / A.length : null } : null;
    const imza = JSON.stringify([!!V, S.sinyal.hata, DURUM.acikSira, gor.map((x) => [sinyalAnahtar(x.s), x.kodlar.join(), yuzdeYaz(x.getiri), x.s.tepe, x.s.dip]), O && [O.n, O.arti, yuzdeYaz(O.ort)], Math.floor(su / 300), BOLUM.kalite.imza()]);
    kutu('acik', 'g4', { baslik: 'Açık AL işlemleri', sayi: O ? O.n : null, alt: O && O.n ? `${new Set(A.map((x) => x.s.id)).size} coinde ${O.n} işlem · ${O.arti} artıda, ${O.n - O.arti} ekside · ortalama ${yuzdeYaz(O.ort)}` : 'AL verilmiş, henüz sonuçlanmamış kâğıt işlemler', aracImza: DURUM.acikSira,
      arac: () => bolmeli([['kazanan', 'En iyi', 'Şu anki getirisi en yüksek olanlar'], ['kaybeden', 'En kötü', 'Şu anki getirisi en düşük olanlar'], ['biten', 'Süresi dolan', '14 günlük süresinin dolmasına en az kalanlar']], DURUM.acikSira, (v) => { DURUM.acikSira = v; ciz(); }, 'Açık işlemleri sırala'),
      eylem: ['Tümü', () => K.gecmisAc({ durum: 'acik' }), 'Açık işlemlerin hepsini Geçmiş sinyaller bölümünde listele'] }, imza, () => {
      if (!V) return bosNot(S.sinyal.hata ? 'Sinyal geçmişi alınamadı' : 'Sinyal geçmişi yükleniyor…', S.sinyal.hata ? 'Kendiliğinden yeniden denenir.' : null);
      if (!gor.length) return bosNot('Açık AL işlemi yok', !m.mum.ilkHesap ? 'Mum izleri iniyor; hesap bitince dolacak.' : 'Verilen bütün sinyaller sonuçlandı.');
      return [basliklar('c-acik', 'Coin · kalite', 'Giriş', 'Şimdi', 'Girişten beri', 'Stop · hedef arası', 'Kalan süre'),
        gor.map(({ s, getiri, kodlar }) => { const r = satir().get(s.id), D = duzeyler(s, islem()); return h('button', { class: 'cs c-acik', type: 'button', 'data-k': 'acik:' + sinyalAnahtar(s), onclick: () => K.cekmeceAc(s.id), title: `${s.s}${s.ad && s.ad !== s.s ? ' · ' + s.ad : ''}\nAL · giriş ${fiyatYaz(D.giris)} · hedef ${fiyatYaz(D.hedef)} · stop ${fiyatYaz(D.stop)}\n${gunSaatMetni(kapanisAni(s))} kapanışında açıldı, ${onceMetni(su - kapanisAni(s))} önce (${kodlar.map((k) => KURAL_AD[k] || k).join(' ve ')}).`, 'aria-label': `${s.s}: AL işlemi açık, giriş ${fiyatYaz(D.giris)}, şimdi ${yuzdeYaz(getiri)}, hedef ${fiyatYaz(D.hedef)}, stop ${fiyatYaz(D.stop)}. Ayrıntıyı aç.` },
          h('span', { class: 'cs-ad' }, h('b', { text: s.s }), BOLUM.kalite.rozet(s, 'kucuk'), s.likit < INCE_USD ? h('span', { class: 'rz i', text: 'İNCE', title: `Sinyal anında olağan günlük hacim ${usdYaz(s.likit)}: bu fiyattan alınıp satılamayabilir.` }) : null),
          hc('sayi', fiyatYaz(D.giris)), hc('sayi', fiyatYaz(BOLUM.simdiFiyat(s, r))), hc('sayi guclu ' + yon(getiri), yuzdeYaz(getiri)), hc('orta', BOLUM.menzil(s, getiri)), hc('soluk', sureMetni(kalanSaat(s, (kural().ufukGun || 14) * 24)))); })];
    });
  }

  // ───────────── canlı akış (Özet kutusu ve Manuel tarama bölümünün yan sütunu) ─────────────
  function akisCiz(kap, n = 120) {
    const m = meta(), su = K.simdi(), O = akisBirlestir(S.veri.olaylar, S.yerelOlay, yeniSuz(S.veri.sinyaller, { saat: 24, kural: 'hepsi' }, m.sonSaat), n);
    const imza = O.length + ':' + (O[0] ? (O[0].no || O[0].anahtar || 'y' + O[0].yerel) + ':' + O[0].an : '') + ':' + Math.floor(su / 3600);
    if (kap.dataset.imza === imza) return; kap.dataset.imza = imza;
    odakKoru(kap, () => {
      bosalt(kap);
      if (!O.length) { kap.append(h('div', { class: 'yan-bos' }, h('b', { text: 'Henüz olay yok' }), 'Panel açık kaldıkça burada birikir: yeni AL sinyalleri, 5 dakikalık hacim ivmesi (≥ ×8 ve ≥ 5 bin dolar), 5 dakikada en az %6 fiyat hareketi, saatlik hacim patlaması (≥ ×5), listeye giren ve kapanan coinler, taramana yeni girenler.')); return; }
      const zaman = (an) => (su - an < 20 * 3600 ? saatMetni(an).replace(/:00$/, (x) => (an % 3600 === 0 ? '' : x)) : gunSaatMetni(an));
      for (const o of O) {
        const al = o.tur === 'al', D = al ? duzeyler({ c: o.fiyat }, islem()) : null;
        kap.append(h('button', { class: 'olay ' + (al ? 'sinyal-al' : o.tur), type: 'button', 'data-k': 'olay:' + (o.no || o.anahtar || 'y' + o.yerel), onclick: () => K.cekmeceAc(o.id) }, h('span', { class: 'im', 'aria-hidden': 'true', text: OLAY_IM[o.tur] || '•' }), h('span', { class: 'bs', text: o.s }), h('span', { class: 'zm', text: zaman(o.an) }),
          h('span', { class: 'mt', text: al ? `AL sinyali · giriş\u00a0${fiyatYaz(D.giris)} · hedef\u00a0${fiyatYaz(D.hedef)} · stop\u00a0${fiyatYaz(D.stop)}` : o.metin + (o.fiyat ? ' · ' + fiyatYaz(o.fiyat) : '') })));
      }
    });
  }
  function akisKutu() {
    kutu('akis', 'g3', { baslik: 'Canlı akış', alt: 'Olay günlüğü: AL sinyalleri, hacim ve fiyat sıçramaları · en yenisi üstte' }, 'sabit', () => h('div', { class: 'w-akis', id: 'ozetAkis' }));
    akisCiz($('ozetAkis'), 40);
  }

  // ───────────── son kapanan işlemler ─────────────
  function kapananCiz() {
    const V = S.sinyal.veri, su = K.simdi(), L = V ? sonKapananlar(V.sinyaller, 10) : null;
    const son7 = V ? V.sinyaller.filter((s) => !acikMi(s) && Number.isFinite(s.isSaat) && kapanisAni(s) + s.isSaat * 3600 > su - 7 * 86400) : [], say = (g) => son7.filter((s) => grup(s) === g).length;
    const imza = JSON.stringify([!!V, S.sinyal.hata, L && L.map((x) => [sinyalAnahtar(x.s), x.s.is, x.s.E]), son7.length, Math.floor(su / 600)]);
    kutu('kapanan', 'g3', { baslik: 'Son kapanan işlemler', sayi: V ? son7.length : null, alt: V ? `Son 7 günde biten ${son7.length} işlem: ${say('hedef')} hedef · ${say('stop')} stop · ${say('sure')} süre doldu` : 'Hedefe, stopa ya da süre sonuna ulaşan kâğıt işlemler', eylem: ['Tümü', () => K.gecmisAc({}), 'Bütün sinyalleri Geçmiş sinyaller bölümünde gör'] }, imza, () => {
      if (!V) return bosNot(S.sinyal.hata ? 'Sinyal geçmişi alınamadı' : 'Sinyal geçmişi yükleniyor…', S.sinyal.hata ? 'Kendiliğinden yeniden denenir.' : null);
      if (!L.length) return bosNot('Henüz kapanan işlem yok', 'AL sinyalleri hedefe, stopa ya da 14 günlük süreye ulaşınca burada listelenir.');
      return [basliklar('c-kapanan', 'Coin · nasıl bitti', 'Sonuç', 'Bitti'),
        L.map(({ s, bitis, kodlar }) => { const g = grup(s), D = duzeyler(s, islem()); return h('button', { class: 'cs c-kapanan', type: 'button', 'data-k': 'kapanan:' + sinyalAnahtar(s), onclick: () => K.cekmeceAc(s.id), title: `AL · giriş ${fiyatYaz(D.giris)} · hedef ${fiyatYaz(D.hedef)} · stop ${fiyatYaz(D.stop)}\n${gunSaatMetni(kapanisAni(s))} kapanışında açıldı (${kodlar.map((k) => KURAL_AD[k] || k).join(' ve ')}), ${sureMetni(s.isSaat)} sürdü.`, 'aria-label': `${s.s}: AL işlemi ${DURUM_UZUN[s.is]}, sonuç ${yuzdeYaz(s.E)}, ${onceMetni(su - bitis)} önce bitti. Ayrıntıyı aç.` },
          h('span', { class: 'cs-ad' }, bicimSvg(g, 11), h('b', { text: s.s }), h('small', { text: DURUM_UZUN[s.is] })), hc('sayi guclu ' + yon(s.E), yuzdeYaz(s.E)), hc('soluk', onceMetni(su - bitis) + ' önce')); })];
    });
  }

  // ───────────── sinyal karnesi: haftalık sütunlar + kural başına tablo ─────────────
  function karneGrafik(H, kap) {
    const Wd = genislik(kap), Yk = 172, sol = 28, sag = 6, ust = 18, alt = 22, plot = Yk - ust - alt, EK = eksen(Math.max(...H.map((x) => x.n), 1)), enb = EK.ust, slot = (Wd - sol - sag) / H.length, bw = Math.min(24, Math.max(10, slot * 0.5));
    const e = svg('svg', { class: 'gr', viewBox: `0 0 ${Wd} ${Yk}`, width: Wd, height: Yk, role: 'img', 'aria-label': `Haftalara göre AL sinyali sayısı ve sonuçları. ${H.map((x) => `${GUN_B.format(new Date(x.bas * 1000))} haftası ${x.n} sinyal`).join(', ')}.` });
    for (let v = 0; v <= enb; v += EK.adim) { const y = ust + plot * (1 - v / enb); e.append(svg('line', { class: 'gr-izgara' + (v ? '' : ' taban'), x1: sol, x2: Wd - sag, y1: y, y2: y }), svg('text', { class: 'gr-et', x: sol - 6, y: y + 3.5, 'text-anchor': 'end', text: sayiYaz(v) })); }
    H.forEach((x, i) => {
      const x0 = sol + slot * i + (slot - bw) / 2; let y = ust + plot;
      const P = DURUM_SIRA.filter(([g]) => x[g] > 0);
      P.forEach(([g], j) => {
        const yuk = Math.max(3, plot * x[g] / enb), son = j === P.length - 1, bosluk = j ? 2 : 0; y -= yuk;
        const yy = y, hh = yuk - bosluk;                                                    // parçalar arasında 2 px zemin boşluğu
        if (g === 'sure') e.append(svg('path', { class: 'gr-p gr-sure', d: son ? sutunYolu(x0 + 0.75, yy + 0.75, bw - 1.5, hh - 1.5, 3) : `M${x0 + 0.75} ${yy + 0.75}h${bw - 1.5}v${Math.max(0.5, hh - 1.5)}h${-(bw - 1.5)}Z` }));
        else e.append(svg('path', { class: 'gr-p gr-' + g, d: son ? sutunYolu(x0, yy, bw, hh) : `M${x0} ${yy}h${bw}v${hh}h${-bw}Z` }));
      });
      if (x.n) e.append(svg('text', { class: 'gr-et guclu', x: x0 + bw / 2, y: y - 5, 'text-anchor': 'middle', text: String(x.n) }));
      const bit = new Date((x.bit - 1) * 1000), ad = `${GUN_SAYI.format(new Date(x.bas * 1000))}–${GUN_B.format(bit)}`;
      e.append(svg('text', { class: 'gr-et', x: x0 + bw / 2, y: Yk - 6, 'text-anchor': 'middle', text: ad + (x.gun < 7 ? ` (${x.gun} gün)` : '') }));
      const alan = svg('rect', { class: 'gr-alan', x: sol + slot * i, y: ust - 12, width: slot, height: plot + 12, tabindex: 0, role: 'img', 'aria-label': `${ad}: ${x.n} AL sinyali. ${DURUM_SIRA.map(([g, a]) => `${a} ${x[g]}`).join(', ')}.` });
      ipucuBagla(alan, () => [h('b', { text: `${ad}${x.gun < 7 ? ` (${x.gun} gün)` : ''}` }), h('span', { text: `${x.n} AL sinyali` }), ...DURUM_SIRA.map(([g, a]) => h('span', { class: 'ip-satir' }, anahtarSvg(g), a, h('b', { text: String(x[g]) })))]);
      e.append(alan);
    });
    return e;
  }
  function karneCiz() {
    const V = S.sinyal.veri, gun = kural().sinyalGun || 45;
    const H = V ? haftalik(V.sinyaller, V.sonSaat, gun) : null, R = V ? kuralKarne(V.sinyaller, satir()) : null;
    const imza = JSON.stringify([!!V, S.sinyal.hata, H && H.map((x) => [x.n, x.hedef, x.stop, x.sure, x.acik]), R && R.map((x) => [x.n, x.hedef, x.stop, x.sure, x.acik, yuzdeYaz(x.ortE)]), TABLO.karne, S.ayar.tema, S.en]);
    kutu('karne', 'g5', { baslik: 'Sinyal karnesi', alt: `Son ${gun} günde verilen AL sinyalleri nasıl sonuçlandı · kâğıt işlem: ${BOLUM.hedefMetni()} hedef, ${BOLUM.stopMetni()} stop, 14 gün`, aracImza: TABLO.karne, arac: () => tabloDugme('karne'), eylem: ['Geçmiş sinyaller', () => K.gecmisAc({}), 'Bütün sinyalleri tabloda ve grafikte gör'] }, imza, (kap) => {
      if (!V) return bosNot(S.sinyal.hata ? 'Sinyal geçmişi alınamadı' : 'Sinyal geçmişi yükleniyor…', S.sinyal.hata ? 'Kendiliğinden yeniden denenir.' : null);
      if (!R[2].n) return bosNot(`Son ${gun} günde AL sinyali yok`, 'Mum geçmişi indikçe sinyaller hesaplanır; ilk açılışta birkaç dakika sürer.');
      const lejant = h('div', { class: 'gr-lejant' }, DURUM_SIRA.map(([g, a]) => h('span', {}, anahtarSvg(g), a)), h('span', { class: 'soluk', text: 'sütun = o hafta verilen AL sinyalleri' }));
      const ustTablo = h('table', { class: 'kucuk karne' }, h('thead', {}, h('tr', {}, ['Hafta', 'AL sinyali', ...DURUM_SIRA.map(([, a]) => a)].map((x) => h('th', { text: x })))), h('tbody', {}, [...H].reverse().map((x) => h('tr', {}, h('td', { text: `${GUN_SAYI.format(new Date(x.bas * 1000))}–${GUN_B.format(new Date((x.bit - 1) * 1000))}${x.gun < 7 ? ` (${x.gun} gün)` : ''}` }), h('td', { text: String(x.n) }), DURUM_SIRA.map(([g]) => h('td', { text: String(x[g]) }))))));
      const kuralTablo = h('table', { class: 'kucuk karne' }, h('thead', {}, h('tr', {}, h('th', { text: 'Kural' }), h('th', { text: 'AL sinyali' }), DURUM_SIRA.map(([g, a]) => h('th', { title: a }, h('span', { class: 'th-im' }, bicimSvg(g, 9), a.split(' ')[0]))), h('th', { text: 'Hedef oranı', title: 'Sonuçlanan işlemlerden hedefe ulaşanların payı (açık işlemler paydada yok)' }), h('th', { text: 'Ort. sonuç', title: 'Sonuçlanan işlemlerin ortalama sonucu (%0,3 maliyet düşülmüş)' }))),
        h('tbody', {}, R.map((x) => h('tr', { class: x.kod ? null : 'toplam' }, h('td', { text: x.ad }), h('td', { text: String(x.n) }), DURUM_SIRA.map(([g]) => h('td', { text: String(x[g]) })), h('td', { text: x.isabet === null ? BOS : oranYaz(x.isabet) }), h('td', { class: 'guclu ' + yon(x.ortE), text: x.ortE === null ? BOS : yuzdeYaz(x.ortE) })))));
      return [TABLO.karne ? h('div', { class: 'w-tablo' }, ustTablo) : [lejant, karneGrafik(H, kap)], h('div', { class: 'w-tablo' }, kuralTablo),
        h('p', { class: 'w-not', text: 'Geriye dönük kâğıt hesaptır; emir defteri fiyatlarıyla. ' + (suzgecNotu(meta().borsa) || `Sinyallerin %${Math.round(100 * R[2].ince / R[2].n)} kadarı İNCE coinlerdedir (olağan günlük hacim 10 bin doların altında): bu fiyatlardan alım satım yapılamayabilir.`) })];
    });
  }

  // ───────────── sinyal kalitesi ─────────────
  // Her satır bir "benzer sinyal" grubudur (kural × sinyal anındaki olağan hacim); bir sinyalin kalitesi kendi grubunun satırıdır.
  // Ortalama sonuç sütununda nokta ortalamayı, yatay bant güven aralığını gösterir; ortadaki dikey çizgi sıfırdır (başabaş).
  function kaliteCiz() {
    const KL = BOLUM.kalite, T = KL.tablo(), gun = KL.gun(), R = T ? kaliteSatirlari(T) : [], hepsi = T && T.gruplar['*'];
    const imza = JSON.stringify([KL.imza(), R.map((g) => [yuzdeYaz(g.ortE), yuzdeYaz(g.alt), yuzdeYaz(g.ust)]), S.ayar.tema]);
    kutu('kalite', 'g12', { baslik: 'Sinyal kalitesi', alt: `Bir AL sinyaline benzeyen geçmiş sinyaller nasıl sonuçlandı · son ${gun} gün · grup: sinyali veren kural ve sinyal anındaki olağan günlük hacim`, eylem: ['Geçmiş sinyaller', () => K.gecmisAc({}), 'Her sinyalin kalitesini Geçmiş sinyaller tablosunda gör'] }, imza, () => {
      if (!T) return bosNot('Kalite hesaplanıyor…', 'Mum geçmişi indikçe sinyaller ve sonuçları hesaplanır.');
      if (!hepsi || !(hepsi.n + hepsi.acik)) return bosNot(`Son ${gun} günde AL sinyali yok`, 'Mum geçmişi indikçe sinyaller hesaplanır; ilk açılışta birkaç dakika sürer.');
      // ortak ölçek: bütün satırların güven aralığını kapsar (en az ±%20, en çok ±%60); taşan uç kenara sıkışır
      const olc = Math.min(0.6, Math.max(0.2, Math.ceil(10 * Math.max(0, ...R.filter((g) => g.n >= T.enAz && g.alt !== null).map((g) => Math.max(Math.abs(g.alt), Math.abs(g.ust)))) - 1e-9) / 10)), yer = (v) => (50 + 50 * Math.max(-1, Math.min(1, v / olc))).toFixed(1) + '%';
      const aralik = (g) => (g.n < 2 || g.alt === null ? h('span', { class: 'soluk', text: BOS }) : h('span', { class: 'ka' + (g.n < T.enAz ? ' az' : ''), role: 'img', 'aria-label': `Ortalama ${yuzdeYaz(g.ortE)}, güven aralığı ${yuzdeYaz(g.alt)} ile ${yuzdeYaz(g.ust)} arası`, title: `Nokta: ortalama sonuç ${yuzdeYaz(g.ortE)}.\nBant: güven aralığı ${yuzdeYaz(g.alt)} … ${yuzdeYaz(g.ust)} (gerçek ortalamanın büyük olasılıkla bulunduğu yer).\nDikey çizgi: sıfır (başabaş). Bant sıfırın sağındaysa sonuç şansla açıklanamaz.` },
        h('i', { class: 'ka-bant', style: `left:${yer(g.alt)};width:calc(${yer(g.ust)} - ${yer(g.alt)})` }), h('i', { class: 'ka-0' }), h('i', { class: 'ka-n ' + (yon(g.ortE) || 'notr'), style: `left:${yer(g.ortE)}` })));
      const ad = (g) => (g.tur === 'hepsi' ? 'Bütün sinyaller' : g.tur === 'kural' ? `${KURAL_AD[g.kod] || g.kod} · tamamı` : g.tur === 'yan' ? `${g.kod ? KURAL_AD[g.kod] || g.kod : 'Bütün kurallar'} · hacmi ${YAN_AD[g.yan]}` : grupAdi(g));
      const tablo = h('table', { class: 'kucuk karne kalite', 'aria-label': 'Sinyal kalitesi tablosu' },
        h('thead', {}, h('tr', {}, h('th', { class: 'sol', text: 'Benzer sinyal grubu' }), h('th', { class: 'sol', text: 'Kalite', title: 'İyi: ortalama artıda ve güven aralığı sıfırın üstünde · Orta: ortalama artıda ama aralık sıfırı içeriyor · Zayıf: ortalama sıfır ya da eksi · Veri az: ' + T.enAz + ' sonuçlanmış işlemden az' }),
          h('th', { text: 'Sonuçlanan', title: 'Sonuçlanan kâğıt işlem sayısı (açık işlemler sayılmaz)' }), DURUM_SIRA.slice(0, 3).map(([g, a]) => h('th', { title: a }, h('span', { class: 'th-im' }, bicimSvg(g, 9), a.split(' ')[0]))),
          h('th', { text: 'Kârla biten', title: 'Sonucu artıda olan işlemler: hedefe ulaşanlar ve süresi artıda dolanlar' }), h('th', { text: 'Hedef oranı', title: 'Sonuçlanan işlemlerden +%100 hedefe ulaşanların payı' }), h('th', { text: 'Ort. sonuç', title: 'Sonuçlanan işlemlerin ortalama sonucu (%0,3 maliyet düşülmüş)' }),
          h('th', { class: 'orta', text: `Ortalama ve güven aralığı (ölçek ±${oranYaz(olc)})`, title: 'Nokta ortalama sonuç, bant güven aralığı, dikey çizgi sıfır (başabaş)' }), h('th', { text: 'Açık', title: 'Henüz sonuçlanmamış işlemler (sayılmadı)' }))),
        h('tbody', {}, R.map((g) => h('tr', { class: g.tur === 'hepsi' ? 'toplam' : g.tur === 'kural' || g.tur === 'yan' ? 'ara' : null, title: kaliteAnlatim({ ...g, duzey: 2, dar: null }, gun) },
          h('td', { class: 'sol', text: ad(g) }), h('td', { class: 'sol' }, h('span', { class: 'kl kl-' + g.derece }, kaliteImi(g.derece), h('b', { text: DERECE_AD[g.derece] }))),
          h('td', { text: String(g.n) }), h('td', { text: String(g.hedef) }), h('td', { text: String(g.stop) }), h('td', { text: String(g.sure) }), h('td', { text: g.n ? `${g.arti} (${oranYaz(g.arti / g.n)})` : BOS }),
          h('td', { text: g.isabet === null ? BOS : oranYaz(g.isabet) }), h('td', { class: 'guclu ' + yon(g.ortE), text: g.ortE === null ? BOS : yuzdeYaz(g.ortE) }), h('td', { class: 'orta' }, aralik(g)), h('td', { class: 'soluk', text: String(g.acik) })))));
      const lejant = h('div', { class: 'gr-lejant kl-lejant' }, [['iyi', 'ortalama artıda ve güven aralığı sıfırın üstünde'], ['orta', 'ortalama artıda ama fark şansla da açıklanabilir'], ['zayif', 'ortalama sıfır ya da eksi'], ['az', `${T.enAz} sonuçlanmış işlemden az`]].map(([d, a]) => h('span', {}, h('span', { class: 'kl kl-' + d }, kaliteImi(d), h('b', { text: DERECE_AD[d] })), a)));
      return [h('div', { class: 'w-tablo' }, tablo), lejant,
        h('p', { class: 'w-not', text: `Bir sinyalin kalitesi kendi grubunun satırıdır; grupta ${T.enAz} sonuçlanmış işlemden azı varsa önce kuralın, sonra bütün kuralların aynı yandaki (hacmi 10 bin $ üstü ya da altı) sinyallerine bakılır; hacimli sinyale hacimsiz coinlerin sonucuyla derece verilmez. Uydurma puan değildir: geriye dönük kâğıt hesaptır (${BOLUM.hedefMetni()} hedef, ${BOLUM.stopMetni()} stop, 14 gün, %0,3 maliyet), emir defteri fiyatlarıyla; geleceği garanti etmez. ${suzgecNotu(meta().borsa)}` })];
    });
  }

  // ───────────── AL'a en yakın adaylar ─────────────
  function adayCiz() {
    const E = k1Esik(kural().k1), A = adaylar(S.veri.satirlar, 8, E), toplam = S.veri.ozet.evren;
    const imza = JSON.stringify([A.map((a) => [a.r.id, oranYaz(a.r.tepe90), katYaz(a.r.vk72), yuzdeYaz(a.r.d24)]), toplam, E]);
    const olcer = (oran, tamam, metin) => h('span', { class: 'olc2' + (tamam ? ' tamam' : '') }, h('span', { class: 'olc2-iz', 'aria-hidden': 'true' }, h('i', { style: `width:${(100 * oran).toFixed(1)}%` })), h('span', { class: 'olc2-dg' }, metin), h('span', { class: 'im-ok', 'aria-label': tamam ? 'koşul tutuyor' : null, 'aria-hidden': tamam ? null : 'true', text: tamam ? '✓' : '' }));
    kutu('aday', 'g4', { baslik: "AL'a en yakın adaylar", sayi: toplam || null, alt: `Dipte bekleyen ${toplam} coinden K1 kuralına en yakın olanlar · iki koşul da tutunca AL verir`, eylem: ['Tüm adaylar', () => K.taramaAc('evren'), 'Dipte bekleyen coinleri Manuel tarama bölümünde listele'] }, imza, () => {
      if (!A.length) return bosNot('Şu an aday yok', !meta().mum.ilkHesap ? 'Mum izleri iniyor; hesap bitince dolacak.' : 'Dipte bekleyen ve henüz sinyal vermemiş coin yok.');
      return [basliklar('c-aday', 'Coin', `Fiyat: zirveye oran ≤ ${oranYaz(E.tepe)}`, `Hacim: olağanın ≥ ${katYaz(E.hacim).replace('×', '')} katı`, '24 sa'),
        A.map((a) => cs('aday', a.r, 'c-aday', [hc('', olcer(a.fiyat, a.fiyatTamam, oranYaz(a.r.tepe90))), hc('', olcer(a.hacim, a.hacimTamam, katYaz(a.r.vk72))), hc('sayi ' + yon(a.r.d24), yuzdeYaz(a.r.d24))], `${a.r.s}: aday. Fiyatı 90 günlük zirvesinin ${oranYaz(a.r.tepe90)}'i (${a.fiyatTamam ? 'koşul tutuyor' : 'koşul tutmuyor'}), 72 saatlik hacmi olağanın ${katYaz(a.r.vk72)} katı (${a.hacimTamam ? 'koşul tutuyor' : 'koşul tutmuyor'}).`)),
        h('p', { class: 'w-not', text: 'Çubuk dolunca o koşul tutar (✓). Aday, sinyal değildir: iki koşul da tutup saatlik mum kapanınca AL sinyali oluşur.' })];
    });
  }

  // ───────────── son patlamalar ─────────────
  function patlamaCiz() {
    const m = meta(), P = m.baglam.pompalar || [], gun = m.baglam.pompaGun || 14, G = pompaGunleri(P, K.simdi(), gun, yerelGunBasi), su = K.simdi();
    const gorulen = new Set(), son = P.filter(([id]) => !gorulen.has(id) && gorulen.add(id)).slice(0, 6), imza = JSON.stringify([G.map((g) => g.n), son.map(([id, t]) => { const r = satir().get(id); return [id, t, r && yuzdeYaz(r.d24)]; }), Math.floor(su / 3600), TABLO.patlama, S.en]);
    const adlar = (idler) => idler.slice(0, 8).map((id) => (satir().get(id) || {}).s || id).join(', ') + (idler.length > 8 ? ` +${idler.length - 8}` : '');
    kutu('patlama', 'g3', { baslik: 'Son patlamalar', sayi: P.length || null, alt: `Kapanışı 14 günlük dibinin 2 katına çıkan coinler · son ${gun} gün`, aracImza: TABLO.patlama, arac: () => tabloDugme('patlama') }, imza, (kap) => {
      if (!P.length) return bosNot(`Son ${gun} günde patlama yok`, !m.mum.ilkHesap ? 'Mum izleri iniyor; hesap bitince dolacak.' : null);
      const Wd = genislik(kap), Yk = 104, sol = 22, sag = 4, ust = 14, alt = 20, plot = Yk - ust - alt, enb = eksen(Math.max(...G.map((g) => g.n), 1)).ust, slot = (Wd - sol - sag) / G.length, bw = Math.min(24, Math.max(6, slot - 6));
      const e = svg('svg', { class: 'gr', viewBox: `0 0 ${Wd} ${Yk}`, width: Wd, height: Yk, role: 'img', 'aria-label': `Günlere göre patlama başlangıcı sayısı, son ${gun} gün. Toplam ${P.length}.` });
      for (const v of [0, enb]) { const y = ust + plot * (1 - v / enb); e.append(svg('line', { class: 'gr-izgara' + (v ? '' : ' taban'), x1: sol, x2: Wd - sag, y1: y, y2: y }), svg('text', { class: 'gr-et', x: sol - 5, y: y + 3.5, 'text-anchor': 'end', text: String(v) })); }
      G.forEach((g, i) => {
        const x0 = sol + slot * i + (slot - bw) / 2, yuk = g.n ? Math.max(3, plot * g.n / enb) : 0, bugun = i === G.length - 1, tarih = GUN_B.format(new Date(g.t * 1000));
        if (g.n) e.append(svg('path', { class: 'gr-p gr-notr', d: sutunYolu(x0, ust + plot - yuk, bw, yuk) }));
        if (bugun || (G.length - 1 - i) % 3 === 0) e.append(svg('text', { class: 'gr-et', x: x0 + bw / 2, y: Yk - 5, 'text-anchor': bugun ? 'end' : 'middle', dx: bugun ? bw / 2 : 0, text: bugun ? 'bugün' : (G.length - 1 - i) % 6 === 0 || i < 3 ? GUN_B.format(new Date(g.t * 1000)) : GUN_SAYI.format(new Date(g.t * 1000)) }));
        const alan = svg('rect', { class: 'gr-alan', x: sol + slot * i, y: ust - 10, width: slot, height: plot + 10, tabindex: 0, role: 'img', 'aria-label': `${tarih}: ${g.n} patlama başlangıcı${g.n ? ': ' + adlar(g.idler) : ''}.` });
        ipucuBagla(alan, () => [h('b', { text: bugun ? `${tarih} (bugün)` : tarih }), h('span', { text: `${g.n} patlama başlangıcı` }), g.n ? h('span', { class: 'soluk', text: adlar(g.idler) }) : null].filter(Boolean));
        e.append(alan);
      });
      const tablo = h('table', { class: 'kucuk karne' }, h('thead', {}, h('tr', {}, ['Gün', 'Patlama', 'Coinler'].map((x) => h('th', { text: x })))), h('tbody', {}, [...G].reverse().filter((g) => g.n).map((g) => h('tr', {}, h('td', { text: GUN_B.format(new Date(g.t * 1000)) }), h('td', { text: String(g.n) }), h('td', { class: 'sol sar', text: adlar(g.idler) })))));
      return [TABLO.patlama ? h('div', { class: 'w-tablo' }, tablo) : e, basliklar('c-patlama', 'Coin', 'Başladı', '24 sa'),
        son.map(([id, t]) => { const r = satir().get(id); return r ? cs('patlama', r, 'c-patlama', [hc('soluk', onceMetni(su - (t + 3600)) + ' önce'), hc('sayi ' + yon(r.d24), yuzdeYaz(r.d24))], `${r.s}: patlama ${onceMetni(su - (t + 3600))} önce başladı, 24 saatte ${yuzdeYaz(r.d24)}.`) : null; })];
    });
  }

  // ───────────── sıralı listeler ─────────────
  function listeKutu(k, sinif, bas, R, sutunlar, satirYap, bos) {
    const imza = JSON.stringify([R.map((r) => satirYap(r, true)), S.kiv.surum]);
    kutu(k, sinif, bas, imza, () => (R.length ? [basliklar(...sutunlar), R.map((r) => satirYap(r, false))] : bosNot(bos[0], bos[1])));
  }
  function degisimCiz(k, yonu) {
    const hz = HAZIR_MAP[yonu > 0 ? 'yukselen' : 'dusen'], A = islemGoren(S.veri.satirlar).filter((r) => r.hacim24 >= 10000 && (yonu > 0 ? r.d24 > 0 : r.d24 < 0)), R = enCok(A, 'd24', -yonu, 7), enb = Math.max(...R.map((r) => Math.abs(r.d24)), 1e-9);
    listeKutu(k, 'g3', { baslik: yonu > 0 ? 'En çok yükselenler' : 'En çok düşenler', alt: '24 saatlik değişim · hacmi en az 10 bin dolar olanlar', eylem: ['Tümü', () => K.taramaAc(hz.id), hz.acik] }, R, ['c-degisim', 'Coin', '7 gün', 'Fiyat', '24 sa', ''],
      (r, im) => (im ? [r.id, fiyatYaz(r.fiyat), yuzdeYaz(r.d24)] : cs(k, r, 'c-degisim', [hc('kv', kiv(r)), hc('sayi', fiyatYaz(r.fiyat)), hc('sayi guclu ' + yon(r.d24), yuzdeYaz(r.d24)), cubuk(Math.abs(r.d24) / enb, yon(r.d24))], `${r.s}: fiyat ${fiyatYaz(r.fiyat)}, 24 saatte ${yuzdeYaz(r.d24)}.`)),
      [yonu > 0 ? 'Yükselen coin yok' : 'Düşen coin yok', 'Hacmi 10 bin doların üstünde, bu yönde hareket eden coin yok.']);
  }
  function hacimArtanCiz() {
    const hz = HAZIR_MAP.uyanan, R = enCok(islemGoren(S.veri.satirlar).filter((r) => r.medHacim >= 1000), 'vk24', -1, 7), enb = Math.max(...R.map((r) => Math.log10(Math.max(1, r.vk24))), 1e-9);
    listeKutu('hacim', 'g3', { baslik: 'Hacmi en çok artanlar', alt: 'Son 24 saatin hacmi olağanın kaç katı · olağan hacmi en az 1.000 dolar', eylem: ['Tümü', () => K.taramaAc(hz.id), hz.acik] }, R, ['c-hacim', 'Coin', '24 sa', 'Olağan / gün', 'Artış', ''],
      (r, im) => (im ? [r.id, katYaz(r.vk24), usdYaz(r.medHacim), yuzdeYaz(r.d24)] : cs('hacim', r, 'c-hacim', [hc('sayi ' + yon(r.d24), yuzdeYaz(r.d24)), hc('sayi soluk', usdYaz(r.medHacim)), hc('sayi guclu', katYaz(r.vk24)), cubuk(Math.log10(Math.max(1, r.vk24)) / enb, 'notr')], `${r.s}: son 24 saatin hacmi olağanın ${katYaz(r.vk24)} katı, olağan günlük hacim ${usdYaz(r.medHacim)}, 24 saatte ${yuzdeYaz(r.d24)}.`)),
      ['Henüz veri yok', 'Mum izleri iniyor; hesap bitince dolacak.']);
  }
  function hareketliCiz() {
    const hz = HAZIR_MAP.hareket, T = islemGoren(S.veri.satirlar).filter(hz.f), R = enCok(T, 'ivme5', -1, 7).concat(), eksik = meta().anlikGecmis < 330;
    if (R.length < 7) for (const r of enCok(islemGoren(S.veri.satirlar).filter((x) => hz.f(x) && !R.includes(x)), 'hiz', -1, 7 - R.length)) R.push(r);
    listeKutu('hareket', 'g3', { baslik: 'Şu an hareketli', sayi: T.length || null, alt: eksik ? `5 dakikalık ölçüm birikiyor (${Math.min(5, Math.floor(meta().anlikGecmis / 60))}/5 dk) · şimdilik bu saatin hacim hızına göre` : 'Son dakikalarda hacmi ya da fiyatı öne çıkan coinler', eylem: ['Tümü', () => K.taramaAc(hz.id), hz.acik] }, R, ['c-hareket', 'Coin', 'Fiyat', '5 dk', '5 dk hacim hızı', 'Bu saat hacim hızı'],
      (r, im) => (im ? [r.id, fiyatYaz(r.fiyat), yuzdeYaz(r.dk5), katYaz(r.ivme5), katYaz(r.hiz)] : cs('hareket', r, 'c-hareket', [hc('sayi', fiyatYaz(r.fiyat)), hc('sayi guclu ' + yon(r.dk5), yuzdeYaz(r.dk5)), hc('sayi', katYaz(r.ivme5)), hc('sayi', katYaz(r.hiz))], `${r.s}: 5 dakikada ${yuzdeYaz(r.dk5)}, 5 dakikalık hacim hızı olağanın ${katYaz(r.ivme5)} katı, bu saatin hacim hızı ${katYaz(r.hiz)}.`)),
      eksik ? ['Dakikalık değişimler birikiyor', 'Panel açıldıktan yaklaşık 5 dakika sonra dolar.'] : ['Şu an öne çıkan coin yok', 'Hacim ivmesi ≥ ×3, bu saatin hacim hızı ≥ ×3 ya da 5 dakikada en az %2 hareket olunca burada görünür.']);
  }
  function hacimliCiz() {
    const R = enCok(islemGoren(S.veri.satirlar), 'hacim24', -1, 7), enb = Math.max(...R.map((r) => r.hacim24), 1e-9);
    listeKutu('hacimli', 'g3', { baslik: 'En çok işlem görenler', alt: '24 saatlik hacme göre (Binance Alpha listesi)', eylem: ['Tümü', () => K.taramaAc('tumu'), 'Bütün coinleri hacme göre listele'] }, R, ['c-hacimli', 'Coin', '7 gün', 'Fiyat', '24 sa', 'Hacim', ''],
      (r, im) => (im ? [r.id, fiyatYaz(r.fiyat), yuzdeYaz(r.d24), usdYaz(r.hacim24)] : cs('hacimli', r, 'c-hacimli', [hc('kv', kiv(r)), hc('sayi', fiyatYaz(r.fiyat)), hc('sayi ' + yon(r.d24), yuzdeYaz(r.d24)), hc('sayi guclu', usdYaz(r.hacim24)), cubuk(r.hacim24 / enb, 'notr')], `${r.s}: 24 saatlik hacim ${usdYaz(r.hacim24)}, fiyat ${fiyatYaz(r.fiyat)}, 24 saatte ${yuzdeYaz(r.d24)}.`)),
      ['Liste bekleniyor', null]);
  }
  function yeniListeCiz() {
    const hz = HAZIR_MAP.yeni, R = enCok(islemGoren(S.veri.satirlar).filter((r) => r.yas <= 90), 'yas', 1, 7);
    listeKutu('yeniL', 'g3', { baslik: 'Yeni listelenenler', alt: "Alpha'ya son 90 günde eklenen coinler · en yenisi üstte", eylem: ['Tümü', () => K.taramaAc(hz.id), hz.acik] }, R, ['c-yeni', 'Coin', 'Listeleneli', 'Fiyat', '24 sa', 'Hacim'],
      (r, im) => (im ? [r.id, gunYaz(r.yas), fiyatYaz(r.fiyat), yuzdeYaz(r.d24), usdYaz(r.hacim24)] : cs('yeniL', r, 'c-yeni', [hc('soluk', gunYaz(r.yas)), hc('sayi', fiyatYaz(r.fiyat)), hc('sayi ' + yon(r.d24), yuzdeYaz(r.d24)), hc('sayi', usdYaz(r.hacim24))], `${r.s}: ${gunYaz(r.yas)} önce listelendi, fiyat ${fiyatYaz(r.fiyat)}, 24 saatte ${yuzdeYaz(r.d24)}, hacim ${usdYaz(r.hacim24)}.`)),
      ['Son 90 günde listelenen coin yok', null]);
  }

  // ───────────── piyasa genişliği: 24 saatlik değişimin dağılımı ─────────────
  function genislikCiz() {
    const D = degisimDagilimi(islemGoren(S.veri.satirlar)), imza = JSON.stringify([D.kutular.map((k) => k.n), D.sifir, TABLO.genislik, S.en]);
    const ad = (k) => (k.ust === null ? `${k.yon < 0 ? '−' : '+'}%${100 * k.alt} ve ötesi` : k.alt === 0 ? `0 ile ${k.yon < 0 ? '−' : '+'}%${100 * k.ust} arası` : `${k.yon < 0 ? '−' : '+'}%${100 * k.alt} ile ${k.yon < 0 ? '−' : '+'}%${100 * k.ust} arası`);
    kutu('genislik', 'g3', { baslik: 'Piyasa genişliği', alt: `${D.dusen} coin düştü · ${D.yukselen} coin yükseldi${D.sifir ? ` · ${D.sifir} değişmedi` : ''} (24 saat)`, aracImza: TABLO.genislik, arac: () => tabloDugme('genislik') }, imza, (kap) => {
      if (!D.dolu) return bosNot('Liste bekleniyor', null);
      if (TABLO.genislik) return h('div', { class: 'w-tablo' }, h('table', { class: 'kucuk karne' }, h('thead', {}, h('tr', {}, ['24 saatlik değişim', 'Coin', 'Pay'].map((x) => h('th', { text: x })))), h('tbody', {}, D.kutular.map((k) => h('tr', {}, h('td', { text: ad(k) }), h('td', { text: String(k.n) }), h('td', { text: oranYaz(k.n / D.dolu) }))))));
      const Wd = genislik(kap), Yk = 190, sol = 24, sag = 6, ust = 12, alt = 34, plot = Yk - ust - alt, EK = eksen(D.enCok), enb = EK.ust, n = D.kutular.length, slot = (Wd - sol - sag) / n, bw = Math.min(24, Math.max(8, slot - 6));
      const e = svg('svg', { class: 'gr', viewBox: `0 0 ${Wd} ${Yk}`, width: Wd, height: Yk, role: 'img', 'aria-label': `Coinlerin 24 saatlik değişime göre dağılımı: ${D.kutular.map((k) => `${ad(k)} ${k.n}`).join(', ')}.` });
      for (let v = 0; v <= enb; v += EK.adim) { const y = ust + plot * (1 - v / enb); e.append(svg('line', { class: 'gr-izgara' + (v ? '' : ' taban'), x1: sol, x2: Wd - sag, y1: y, y2: y }), svg('text', { class: 'gr-et', x: sol - 5, y: y + 3.5, 'text-anchor': 'end', text: sayiYaz(v) })); }
      D.kutular.forEach((k, i) => {
        const x0 = sol + slot * i + (slot - bw) / 2, yuk = k.n ? Math.max(3, plot * k.n / enb) : 0;
        if (k.n) e.append(svg('path', { class: 'gr-p ' + (k.yon < 0 ? 'gr-stop' : 'gr-hedef'), d: sutunYolu(x0, ust + plot - yuk, bw, yuk) }));
        const alan = svg('rect', { class: 'gr-alan', x: sol + slot * i, y: ust - 8, width: slot, height: plot + 8, tabindex: 0, role: 'img', 'aria-label': `${ad(k)}: ${k.n} coin.` });
        ipucuBagla(alan, () => [h('b', { text: ad(k) }), h('span', { text: `${k.n} coin · ${oranYaz(k.n / D.dolu)}` })]);
        e.append(alan);
      });
      // sınır etiketleri sütunların arasında durur: −%20 … 0 … +%20
      const S2 = [-0.2, -0.1, -0.05, -0.02, 0, 0.02, 0.05, 0.1, 0.2];
      S2.forEach((v, i) => { const x = sol + slot * (i + 1); e.append(svg('line', { class: 'gr-cent' + (v ? '' : ' sifir'), x1: x, x2: x, y1: ust + plot, y2: ust + plot + (v ? 4 : 8) }), svg('text', { class: 'gr-et' + (v ? '' : ' guclu'), x, y: ust + plot + (v ? 15 : 19), 'text-anchor': 'middle', text: v ? (v < 0 ? '−' : '+') + '%' + Math.abs(100 * v) : '0' })); });
      e.append(svg('text', { class: 'gr-et', x: sol, y: Yk - 3, text: '← düşenler' }), svg('text', { class: 'gr-et', x: Wd - sag, y: Yk - 3, 'text-anchor': 'end', text: 'yükselenler →' }));
      const uc = (ad2, deger, sinif, tanim) => h('div', { class: 'w-uc', title: tanim }, h('small', { text: ad2 }), h('b', { class: sinif || null, text: deger }));
      return [e, h('div', { class: 'w-ucler' }, uc('Medyan değişim', yuzdeYaz(D.medyan), yon(D.medyan), 'Coinlerin yarısı bundan iyi, yarısı bundan kötü (24 saat)'), uc('Yükselenlerin payı', oranYaz(D.yukselen / D.dolu), null, 'İşlem gören coinler içinde 24 saatte yükselenlerin oranı'), uc('%10 ve üstü oynayan', D.buyuk + ' coin', null, '24 saatte en az %10 yükselen ya da düşen coinler'))];
    });
  }

  // ───────────── bölümün tamamı ─────────────
  function ciz() {
    if (!S.veri) return;
    if (ipucuSahip && !ipucuSahip.isConnected) ipucuGizle();
    const en = $('ozetIc').clientWidth; if (en && Math.abs(en - (S.en || 0)) > 8) S.en = en;       // genişlik değişince grafikler yeniden çizilir (imzada S.en var)
    seritCiz(); alCiz(); acikCiz(); kapananCiz(); karneCiz(); adayCiz(); patlamaCiz(); kaliteCiz(); degisimCiz('yukselen', 1); degisimCiz('dusen', -1); hacimArtanCiz(); genislikCiz(); hareketliCiz(); hacimliCiz(); yeniListeCiz(); akisKutu();
    if (!S.ozetGozlem && 'ResizeObserver' in window) { S.ozetGozlem = new ResizeObserver(() => { if (S.gorunum === 'ozet' && S.veri && Math.abs($('ozetIc').clientWidth - (S.en || 0)) > 8) ciz(); }); S.ozetGozlem.observe($('ozetIc')); }
  }

  return { ciz, akisCiz };
}
