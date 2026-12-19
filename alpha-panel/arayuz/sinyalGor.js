// ALPHA PANELİ · SİNYAL BÖLÜMLERİ — "Yeni sinyaller" (kartlar) ve "Geçmiş sinyaller" (özet, dağılım grafiği, tablo) ile bütün
// bölümlerin paylaştığı sinyal parçaları (AL rozeti, durum, fiyat düzeyleri, stop · hedef çubuğu, fiyat yolu). Hesap ve süzme
// sinyal.js'tedir; burada yalnız çizim var.
// YÖN: bu tarayıcının bütün sinyalleri AL (alım) yönündedir; her sinyalin yanında dolu yeşil "AL" rozeti durur ve giriş, hedef, stop
// fiyatı açık yazılır. Renk yalnız durumu taşır (artı ve hedef: yeşil, eksi ve stop: kırmızı, açık işlem: mavi); işlemin nasıl bittiği
// ayrıca BİÇİMLE gösterilir (✓ hedef, ✕ stop, □ süre doldu, ● açık), böylece renk ayırt edilemese de okunur. Biçimlerde yukarı / aşağı
// ok YOKTUR: ok yön (al / sat) sanılır. "Süre doldu" yansızdır: gri ve içi boş çizilir (dolu gri, yeşil ve maviyle renk körlüğü
// benzetiminde karışıyor). Her grafiğin tablo karşılığı aynı sayfadadır.
import { $, h, svg, bosalt, bolmeli, odakKoru } from './dom.js';
import { fiyatYaz, yuzdeYaz, usdYaz, katYaz, oranYaz, zYaz, sayiYaz, gunSaatMetni, dakikaMetni, onceMetni, zincirKisa, bolunmez, BOS } from './kolonlar.js';
import { YENI_SECENEK, GECMIS_SECENEK, INCE_USD, suzgecNotu, DURUM_AD, DURUM_UZUN, KURAL_AD, KURAL_UZUN, KURAL_ACIK, duzeyYuzde, YON, ISLEM_BOS, MENZIL, sinyalAnahtar, kapanisAni, grup, acikMi, canliGetiri, sonuc, kalanSaat, duzeyler, yeniSuz, buSaat, gecmisSuz, gecmisSirala, ozetle, menzilKonum, sureMetni, dagilimOlcek, gecmisPano } from './sinyal.js';
import { DERECE_AD } from './kalite.js';
import { kaliteYardim } from './kaliteGor.js';

const yon = (v) => (v > 0 ? 'art' : v < 0 ? 'eks' : '');
/** durum biçimleri, 10 × 10'luk kutuda yol. hedef: onay imi, stop: çarpı (ikisi de çizgi), süre: içi boş kare, açık: dolu daire */
export const BICIM = { hedef: 'M1.5 5.5 L4 8 L8.6 2.4', stop: 'M2.1 2.1 L7.9 7.9 M7.9 2.1 L2.1 7.9', sure: 'M1.4 1.4 H8.6 V8.6 H1.4 Z', acik: 'M5 0.8 A4.2 4.2 0 1 0 5 9.2 A4.2 4.2 0 1 0 5 0.8 Z' };
export const bicimSvg = (g, boy = 10) => svg('svg', { class: 'bc bc-' + g, viewBox: '0 0 10 10', width: boy, height: boy, 'aria-hidden': 'true' }, svg('path', { d: BICIM[g] }));
/** yön rozeti: her sinyalin yanında durur. boy: '' (satır içi), 'orta', 'buyuk' */
export const alRozet = (boy) => h('span', { class: 'al' + (boy ? ' ' + boy : ''), text: YON, title: 'AL sinyali: alım yönünde (yükseliş beklentisi). Bu tarayıcı SAT sinyali üretmez; çıkış hedefte, stopta ya da süre sonunda olur.' });

export function sinyalBolumleri(K) {
  const { S } = K;
  const satir = () => S.satir, sonSaat = () => (S.veri ? S.veri.meta.sonSaat : 0), kural = () => (S.veri ? S.veri.meta.kural : {});
  const ufukSaat = () => (kural().ufukGun || 14) * 24, islem = () => kural().islem || ISLEM_BOS, maliyet = () => islem().maliyet;
  /** emir defterindeki şimdiki fiyat: canlı satır varsa onun fiyatı, yoksa sinyalin son kapanışa göre oranından */
  const simdiFiyat = (s, r) => (r && r.defterFiyat > 0 && !r.mumEski ? r.defterFiyat : s.c > 0 && s.simdi > 0 ? s.c * s.simdi : null);
  const hedefMetni = () => duzeyYuzde(islem().hedef), stopMetni = () => duzeyYuzde(islem().stop);
  /** durumdaki (taze) kayda geçmiş ucundan gelen fiyat yolunu ekler; yol henüz gelmediyse kayıt olduğu gibi döner */
  const tam = (s) => { const t = S.sinyal.harita.get(sinyalAnahtar(s)); return t ? { ...s, yol: t.yol, giris: t.giris, adim: t.adim } : s; };
  /** sinyal kalitesi: benzer sinyallerin gerçekleşen sonucu (kalite.js); tablo sunucudan gelir (meta.kalite) */
  const KL = kaliteYardim(S), klImza = (s) => { const q = KL.kalite(s); return q ? q.derece + q.n + q.anahtar : ''; };

  // ───────────── ortak parçalar ─────────────
  /** sinyali hangi kuralın verdiği: yansız, küçük rozet (yön rozeti AL'dır; kural ikincil bilgidir) */
  const kuralRozet = (s) => h('span', { class: 'pl kr', text: KURAL_AD[s.kod] || s.kod, title: `Sinyali veren kural: ${KURAL_UZUN[s.kod] || s.kod} (${KURAL_ACIK[s.kod] || ''})` });
  /** kuralın sinyal anındaki gerekçesi, tek satır */
  const gerekce = (s) => (s.kod === 'AR-K1' ? `zirveye oran ${oranYaz(s.tepe90)} · hacim olağanın ${katYaz(s.vk72).replace('×', '')} katı` : `puan ${zYaz(s.p)} · eşik ${zYaz(kural().armEsik)}`);
  /** "Neden AL" satırı: kuralın adı, düz anlatımı ve sinyal anındaki sayıları */
  const neden = (s) => `${KURAL_AD[s.kod] || s.kod}: ${KURAL_ACIK[s.kod] || ''} (${gerekce(s)})`;
  function coinRozetleri(s) {
    const r = satir().get(s.id), R = [];
    if (s.zincir && s.zincir !== 'BSC') R.push(h('span', { class: 'rz', text: zincirKisa(s.zincir), title: 'Zincir: ' + s.zincir }));
    if (s.vadeli === 1) R.push(h('span', { class: 'rz v', text: 'VADELİ', title: 'Vadeli kontratı var: gölge defterin evreni dışında. Araştırmada vadelisi olan Alpha coinlerinde kâr kanıtı çıkmadı.' }));
    if (s.likit < INCE_USD) R.push(h('span', { class: 'rz i', text: 'İNCE', title: `Sinyal anında olağan günlük hacim ${usdYaz(s.likit)}: bu fiyattan alınıp satılamayabilir.` }));
    if (r && K.farkli(r)) R.push(h('span', { class: 'rz f', text: 'FİYAT FARKI', title: `Bu coinin iki fiyatı var: Binance Alpha liste fiyatı ${fiyatYaz(r.fiyat)}, Alpha emir defterindeki son fiyat ${fiyatYaz(r.defterFiyat)} (fark ${yuzdeYaz(r.fark)}). Sinyal, giriş, hedef, stop ve kâr zarar emir defteri fiyatıyla hesaplanır.` }));
    if (s.kapali) R.push(h('span', { class: 'rz', text: 'İŞLEME KAPALI', title: 'Coin Binance Alpha listesinde işleme kapatılmış; kâğıt işlem son fiyatla izlenir' }));
    return R;
  }
  function durumRozet(s, kisa) {
    const g = grup(s), ek = kisa ? '' : s.is === 'hedef' ? ' ' + hedefMetni() : s.is === 'stop' ? ' ' + stopMetni() : '';
    const ipucu = { acik: `AL işlemi açık: hedef ya da stop bekleniyor; ${sureMetni(kalanSaat(s, ufukSaat()))} sonra süresi dolar.`, hedef: `${hedefMetni()} hedefe ${sureMetni(s.isSaat)} sonra ulaştı: kârla kapandı.`, stop: `${stopMetni()} stopa ${sureMetni(s.isSaat)} sonra değdi: zararla kapandı.`, sure: '14 gün doldu; hedef de stop da görülmedi, son kapanıştan çıkıldı.', bitti: 'Coinin emir defteri kapandı; son mumdan çıkıldı sayılır.' }[s.is];
    return h('span', { class: 'drm drm-' + g, title: ipucu }, bicimSvg(g), DURUM_AD[s.is] + ek);
  }
  /** menzil çubuğu: stop (−%30) … giriş … hedef (+%100); gri bant sinyalden beri görülen dip–tepe aralığı, nokta şimdiki yer */
  function menzil(s, deger) {
    const a = menzilKonum(s.dip - 1), b = menzilKonum(s.tepe - 1), n = menzilKonum(deger), yuzde = (v) => (100 * v).toFixed(1) + '%';
    return h('span', { class: 'menzil', role: 'img', 'aria-label': `Stop ile hedef arasında yer: ${yuzdeYaz(deger)}. Dip ${yuzdeYaz(s.dip - 1)}, tepe ${yuzdeYaz(s.tepe - 1)}.`, title: `Sol uç stop (−%30), sağ uç hedef (+%100), dikey çizgi giriş.\nGri bant: sinyalden beri görülen aralık (${yuzdeYaz(s.dip - 1)} … ${yuzdeYaz(s.tepe - 1)}).\nNokta: ${acikMi(s) ? 'şimdi' : 'sonuç'} ${yuzdeYaz(deger)}.` },
      a !== null && b !== null ? h('i', { class: 'mz-ar', style: `left:${yuzde(a)};width:${yuzde(Math.max(0.012, b - a))}` }) : null,
      h('i', { class: 'mz-u', style: `left:${yuzde(menzilKonum(MENZIL.stop))}` }), h('i', { class: 'mz-u', style: `left:${yuzde(menzilKonum(MENZIL.hedef))}` }), h('i', { class: 'mz-0', style: `left:${yuzde(menzilKonum(0))}` }),
      n !== null ? h('i', { class: 'mz-n ' + (acikMi(s) ? 'acik' : yon(deger) || 'notr'), style: `left:${yuzde(n)}` }) : null);
  }
  /** fiyat yolu: sinyalden önceki bölüm soluk, sonrası yön renginde; kesikli çizgi giriş düzeyi, halka sinyal anı */
  function yolSvg(s, w, yuk) {
    const Y = s.yol, e = svg('svg', { class: 'yol', viewBox: `0 0 ${w} ${yuk}`, width: w, height: yuk, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    if (!Y || Y.length < 2) return e;
    let en = 1, dus = 1; for (const v of Y) { if (v > en) en = v; if (v < dus) dus = v; }
    const pay = (en - dus || 0.02) * 0.12, a = dus - pay, b = en + pay, X = (i) => 4 + (i / (Y.length - 1)) * (w - 9), Yk = (v) => 4 + ((b - v) / (b - a)) * (yuk - 8), nokta = (i) => X(i).toFixed(1) + ',' + Yk(Y[i]).toFixed(1);
    const g = Math.min(Y.length - 1, Math.max(0, s.giris | 0)), sonV = Y[Y.length - 1], sinif = sonV >= 1 ? 'art' : 'eks';
    e.girisY = Yk(1) / yuk;                                                                  // giriş çizgisinin yeri (0 üst … 1 alt): etiket buna göre konur
    e.append(svg('line', { class: 'yl-giris', x1: 0, x2: w, y1: Yk(1).toFixed(1), y2: Yk(1).toFixed(1) }));
    if (g > 0) e.append(svg('polyline', { class: 'yl-once', points: Y.slice(0, g + 1).map((_, i) => nokta(i)).join(' ') }));
    if (g < Y.length - 1) e.append(svg('polyline', { class: 'yl-sonra ' + sinif, points: Y.slice(g).map((_, i) => nokta(g + i)).join(' ') }));
    // noktalar sıfır boylu, yuvarlak uçlu çizgidir: grafik genişliğe yayılınca da daire kalır (vector-effect: non-scaling-stroke)
    const benek = (sinif2, x, y) => svg('path', { class: sinif2, d: `M${x.toFixed(1)} ${y.toFixed(1)}l0 0` });
    e.append(benek('yl-an-dis', X(g), Yk(1)), benek('yl-an', X(g), Yk(1)), benek('yl-son ' + sinif, X(Y.length - 1), Yk(sonV)));
    return e;
  }
  /** fiyat düzeyi kutusu: etiket, büyük değer, altında küçük not */
  const duzey = (et, dg, alt, sinif, ipucu) => h('div', { class: 'dz ' + (sinif || ''), title: ipucu || null }, h('span', { class: 'et', text: et }), h('span', { class: 'dg', text: dg }), h('span', { class: 'alt', text: alt || '' }));
  /** giriş · hedef · stop fiyatları, tek satırda (tablo hücresi ve dar yerler için) */
  function duzeyMetni(s) { const D = duzeyler(s, islem()); return h('small', { class: 'dz-kisa', title: `Hedef fiyatı ${fiyatYaz(D.hedef)} (${hedefMetni()}), stop fiyatı ${fiyatYaz(D.stop)} (${stopMetni()})` }, h('span', { class: 'dzk-h', text: 'hedef ' + fiyatYaz(D.hedef) }), ' · ', h('span', { class: 'dzk-s', text: 'stop ' + fiyatYaz(D.stop) })); }
  const olcu = (et, dg, sinif, ipucu) => h('div', { class: 'olcu', title: ipucu || null }, h('span', { class: 'et', text: et }), h('span', { class: 'dg ' + (sinif || ''), text: dg }));
  const kutucuk = (et, dg, alt, ipucu, sinif, tik) => h(tik ? 'button' : 'div', { class: 'kutucuk', type: tik ? 'button' : null, onclick: tik || null, title: ipucu || null }, h('span', { class: 'et', text: et }), h('span', { class: 'dg ' + (sinif || ''), ...(typeof dg === 'string' ? { text: dg } : {}) }, typeof dg === 'string' ? null : dg), h('span', { class: 'alt' }, ...(Array.isArray(alt) ? alt : [alt])));

  // ───────────── yeni sinyaller ─────────────
  function kart(s0) {
    const s = tam(s0), r = satir().get(s.id), canli = canliGetiri(s, r), bu = buSaat(s, sonSaat()), yol = s.yol ? yolSvg(s, 320, 74) : null, gy = yol && yol.girisY !== undefined ? yol.girisY : 0.5;
    const D = duzeyler(s, islem()), sv = sonuc(s, r, maliyet()), acik = acikMi(s), once = onceMetni(K.simdi() - kapanisAni(s));
    const e = h('button', { class: 'kart' + (bu ? ' bu' : ''), type: 'button', 'data-k': sinyalAnahtar(s), onclick: () => K.cekmeceAc(s.id), 'aria-label': `${s.s}: AL sinyali, ${once} önce, giriş ${fiyatYaz(D.giris)}, hedef ${fiyatYaz(D.hedef)}, stop ${fiyatYaz(D.stop)}, ${DURUM_UZUN[s.is]}, şimdi ${yuzdeYaz(canli)}, kalite ${(KL.kalite(s) ? DERECE_AD[KL.kalite(s).derece] : 'hesaplanıyor')}. Ayrıntıyı aç.` });
    e.append(
      h('div', { class: 'kt-ust' }, alRozet('buyuk'), h('div', { class: 'kt-ad' }, h('b', { text: s.s }), h('span', { text: s.ad || '' })), durumRozet(s, true)),
      h('div', { class: 'kt-alt' }, h('span', { class: 'kt-zaman' }, bu ? h('span', { class: 'canli-nokta', 'aria-hidden': 'true' }) : null, `${once} önce · ${gunSaatMetni(kapanisAni(s))} kapanışı`), h('span', { class: 'sn' }, kuralRozet(s), coinRozetleri(s))),
      KL.satir(s),
      h('div', { class: 'kt-duzey' },
        duzey(acik ? 'Girişten beri' : 'Sonuç', yuzdeYaz(acik ? canli : sv), acik ? 'şimdi ' + fiyatYaz(simdiFiyat(s, r)) : 'şimdi ' + yuzdeYaz(canli), 'ana ' + yon(acik ? canli : sv), acik ? 'Girişten bu yana değişim: emir defterindeki son fiyat ÷ giriş − 1. Altında şimdiki fiyat.' : 'Kâğıt işlemin sonucu (%0,3 maliyet düşülmüş); altında coinin girişe göre şimdiki yeri'),
        duzey('Giriş', fiyatYaz(D.giris), 'AL fiyatı', '', 'AL fiyatı: sinyal mumunun Alpha emir defterindeki kapanışı'),
        duzey('Hedef', fiyatYaz(D.hedef), hedefMetni(), 'hedef', 'Fiyat buraya çıkarsa işlem kârla kapanır'),
        duzey('Stop', fiyatYaz(D.stop), stopMetni(), 'stop', 'Fiyat buraya inerse işlem zararla kapanır')),
      h('div', { class: 'kt-menzil' }, h('span', { class: 'uc', text: 'stop' }), menzil(s, sv), h('span', { class: 'uc', text: 'hedef' })),
      h('div', { class: 'kt-grafik', title: 'Sinyalden 24 saat öncesinden bugüne saatlik kapanışlar. Kesikli çizgi giriş düzeyi, halka sinyal anı.' }, yol || h('span', { class: 'soluk', text: 'grafik yükleniyor…' }), h('span', { class: 'kt-gr-not', style: gy > 0.4 ? `bottom:calc(${(100 * (1 - gy)).toFixed(1)}% + 3px)` : `top:calc(${(100 * gy).toFixed(1)}% + 3px)`, text: 'giriş' })),
      h('div', { class: 'kt-baglam' }, olcu('En yüksek', yuzdeYaz(s.tepe - 1), '', 'Sinyalden sonra görülen en yüksek ÷ giriş − 1'), olcu('En düşük', yuzdeYaz(s.dip - 1), '', 'Sinyalden sonra görülen en düşük ÷ giriş − 1'), acik ? olcu('Kalan süre', sureMetni(kalanSaat(s, ufukSaat())), '', '14 günlük kâğıt işlem süresinden kalan') : olcu('Sürdü', sureMetni(s.isSaat), '', 'Girişten sonuca kadar geçen süre'), olcu('Olağan hacim', usdYaz(s.likit) + '/gün', s.likit < INCE_USD ? 'dikkat' : '', 'Sinyal anında olağan günlük emir defteri hacmi. 10 bin doların altı: alınabilirlik düşük.')),
      h('p', { class: 'kt-neden' }, h('b', { text: 'Neden AL: ' }), neden(s)));
    return e;
  }
  function yeniCiz() {
    if (!S.veri) return; const F = S.ayar.yeni, m = S.veri.meta, o = S.veri.ozet, G = S.veri.sinyaller, L = yeniSuz(G, F, m.sonSaat), su = K.simdi();
    // araç çubuğu (yalnız seçim değişince yeniden kurulur)
    const arac = $('yeniArac'), aImza = JSON.stringify([F, S.ayar.sinyalBildir]);
    if (arac.dataset.imza !== aImza) {
      arac.dataset.imza = aImza; odakKoru(arac, () => bosalt(arac).append(
        h('span', { class: 'et', text: 'Dönem' }), bolmeli(YENI_SECENEK.map((v) => [v, v === 1 ? 'Bu saat' : `Son ${v} sa`, v === 1 ? 'Yalnız son kapanan saatlik mumda oluşan sinyaller' : null]), F.saat, (v) => { F.saat = v; K.ayarYaz(); yeniCiz(); }, 'Zaman penceresi'),
        h('span', { class: 'et', text: 'Kural' }), bolmeli([['hepsi', 'Tümü'], ['AR-K1', 'K1'], ['AR-M', 'AR-M']], F.kural, (v) => { F.kural = v; K.ayarYaz(); yeniCiz(); }, 'Kural'),
        h('span', { class: 'bosluk' }),
        h('button', { class: 'dugme', type: 'button', 'data-k': 'sesli', 'aria-pressed': S.ayar.sinyalBildir ? 'true' : 'false', title: 'Yeni bir sinyal oluşunca sesle ve tarayıcı bildirimiyle haber verir', onclick: K.sinyalBildirDegistir }, 'Sesli bildir')));
    }
    // özet kutuları
    const bu = G.filter((s) => buSaat(s, m.sonSaat)), g24 = yeniSuz(G, { saat: 24, kural: 'hepsi' }, m.sonSaat), kalan = Math.max(0, m.sonSaat + 7200 - su), mumEksik = m.mum.ciftli - m.mum.guncel;
    const tutan = S.veri.satirlar.filter((r) => !r.kapali && r.tur === 'kripto' && (r.k1 || r.armGecti)), bekleyen = tutan.filter((r) => (r.k1 && r.k1T) || (r.armGecti && r.armT)).length;
    const ozet = $('yeniOzet'), oImza = [bu.length, g24.length, o.k1, o.arm, tutan.length, bekleyen, m.sonSaat, mumEksik > 3].join();
    if (ozet.dataset.imza !== oImza) {
      ozet.dataset.imza = oImza; const kalanEl = h('span', { class: 'sayi' });
      bosalt(ozet).append(
        kutucuk('Bu saat AL sinyali', sayiYaz(bu.length), `${dakikaMetni(m.sonSaat + 3600)} kapanışında oluşan`, 'Son kapanan saatlik mumda oluşan AL sinyali sayısı.', bu.length ? 'art' : ''),
        kutucuk('Son 24 saatte AL sinyali', sayiYaz(g24.length), `K1 ${g24.filter((s) => s.kod === 'AR-K1').length} · AR-M ${g24.filter((s) => s.kod === 'AR-M').length}`, 'Son 24 saatte kapanan mumlarda oluşan AL sinyalleri.'),
        kutucuk('Koşulu şu an tutan coin', sayiYaz(tutan.length), tutan.length ? (bekleyen === tutan.length ? 'hepsi son 7 günde AL verdi: yeniden vermez' : `${bekleyen} tanesi son 7 günde AL verdi · ${tutan.length - bekleyen} tanesi sıradaki kapanışta verebilir`) : 'şu an koşulu tutan coin yok', `Kural koşulu son kapanan saatte tutan coin sayısı (K1 ${o.k1}, AR-M ${o.arm}). Bir coin aynı kuraldan 7 gün içinde yeniden AL sinyali vermez; o yüzden bu sayı yeni sinyal sayısından büyüktür. Tıkla: bu coinleri Manuel tarama bölümünde listele.`, '', () => K.taramaAc('k1')),
        kutucuk('Sonraki kapanış', kalanEl, mumEksik > 3 ? `mumlar iniyor: ${m.mum.guncel}/${m.mum.ciftli}` : `${dakikaMetni(m.sonSaat + 7200)} · sinyaller 2–3 dk içinde belirir`, 'Sinyaller saatlik mum kapandığında oluşur. Kapanıştan sonra bütün coinlerin yeni mumu 2–3 dakikada iner.'));
      ozet._kalan = kalanEl;
    }
    if (ozet._kalan) ozet._kalan.textContent = kalan >= 60 ? `${Math.floor(kalan / 60)} dk ${String(Math.floor(kalan % 60)).padStart(2, '0')} sn` : `${Math.floor(kalan)} sn`;
    // kartlar
    const liste = $('yeniListe'), imza = JSON.stringify([F, L.map((s) => { const t = tam(s), r = satir().get(s.id); return [sinyalAnahtar(s), t.yol ? t.yol.length : 0, t.is, yuzdeYaz(canliGetiri(t, r)), t.tepe, t.dip, r ? K.farkli(r) : 0, klImza(s)]; }), Math.floor(su / 60)]);
    if (liste.dataset.imza === imza) return; liste.dataset.imza = imza; odakKoru(liste, () => kartlariKur(liste, L, F, m, o));
  }
  function kartlariKur(liste, L, F, m, o) {
    bosalt(liste);
    if (!L.length) {
      liste.append(h('div', { class: 'bos-kutu' }, h('b', { text: F.saat === 1 ? 'Bu saatte yeni AL sinyali yok' : `Son ${F.saat} saatte AL sinyali yok` }),
        !m.mum.ilkHesap ? 'Mum izleri iniyor; hesap bitince sinyaller burada belirir.' : `Sinyaller saatlik mum kapandığında oluşur. Sonraki kapanış ${dakikaMetni(m.sonSaat + 7200)}. ` + (o.k1 > 0 ? `Şu an ${o.k1} coin K1 koşulunu sağlıyor, ama hepsi son 7 günde sinyal verdiği için soğumada.` : 'Şu an K1 koşulunu sağlayan coin yok.'),
        h('div', { class: 'bos-dugme' }, F.saat < 72 ? h('button', { class: 'dugme', type: 'button', onclick: () => { F.saat = 72; K.ayarYaz(); yeniCiz(); } }, 'Son 72 saate bak') : null, h('button', { class: 'dugme', type: 'button', onclick: () => K.gorunumSec('gecmis') }, 'Geçmiş sinyalleri aç'))));
      return;
    }
    const simdiki = L.filter((s) => buSaat(s, m.sonSaat)), onceki = L.filter((s) => !buSaat(s, m.sonSaat));
    const grupla = (ad, alt, A) => (A.length ? [h('h3', { class: 'grup-baslik' }, ad, h('small', { text: alt })), h('div', { class: 'kartlar' }, A.map(kart))] : []);
    liste.append(...grupla('Bu saat', `${dakikaMetni(m.sonSaat + 3600)} kapanışı · ${simdiki.length} sinyal`, simdiki), ...grupla(simdiki.length ? 'Önceki saatler' : F.saat === 1 ? 'Bu saat' : `Son ${F.saat} saat`, `${onceki.length} sinyal · yeniden eskiye`, onceki));
    liste.append(h('p', { class: 'dipnot', text: `Bütün sinyaller AL yönündedir; SAT sinyali yoktur. Kurallar deneme aşamasındadır (mühürlenmemiş öneri). Giriş, sinyal mumunun Alpha emir defterindeki kapanışıdır; İNCE rozetli coinlerde o fiyattan alım satım yapılamayabilir. Kâğıt işlem gerçek emir değildir: ${hedefMetni()} hedef, ${stopMetni()} stop, 14 gün. Kalite, sinyale benzeyen (aynı kural, aynı olağan hacim grubu) geçmiş sinyallerin son ${KL.gun()} gündeki gerçekleşen sonucudur; uydurma puan değildir ve geleceği garanti etmez. ${suzgecNotu(m.borsa)}` }));
  }

  // ───────────── geçmiş sinyaller ─────────────
  // [sıralama anahtarı, başlık, ipucu, hücre sınıfı]. Sınıftaki d1, d1b, d2, d3 dar ekranda gizlenme basamağıdır (panel.css): tablo yana taşmasın diye sütunlar bu sırayla çekilir.
  const SUTUN = [
    ['s', 'Coin', 'Yön (bütün sinyaller AL), simge, sinyali veren kural ve rozetler', 'sol'], ['t', 'Sinyal zamanı', 'Sinyal mumunun kapanışı (yerel saat)', ''], ['c', 'Giriş fiyatı', 'AL fiyatı: sinyal mumunun Alpha emir defterindeki kapanışı. Altında hedef ve stop fiyatı.', 'd3'],
    ['is', 'Durum', 'Kâğıt işlemin durumu: +%100 hedef, −%30 stop, 14 gün', 'sol'], ['sonuc', 'Sonuç', 'Biten işlemde kâğıt işlemin sonucu (%0,3 maliyet düşülmüş); açık işlemde girişten bu yana değişim', ''],
    ['kalite', 'Kalite', 'Sinyale benzeyen (aynı kural, aynı olağan hacim grubu) geçmiş sinyallerin gerçekleşen sonucu: derece ve benzerlerin ortalama sonucu. Sıralama ortalama sonuca göredir; verisi yetmeyenler sonda kalır.', 'sol d3'],
    ['simdi', 'Coin şimdi', 'Coinin girişe göre bugünkü yeri: emir defterindeki son fiyat ÷ giriş − 1 (işlem kapanmış olsa da)', 'd1b'], ['tepe', 'En yüksek', '14 gün içinde görülen en yüksek ÷ giriş − 1', 'd1b'], ['dip', 'En düşük', '14 gün içinde görülen en düşük ÷ giriş − 1', 'd1b'],
    [null, 'Stop · hedef arası', 'Sol uç stop (−%30), sağ uç hedef (+%100), dikey çizgi giriş; gri bant görülen aralık, nokta sonuç', 'orta'], [null, 'Seyir', 'Sinyalden 24 saat öncesinden 14 günün sonuna kadar kapanışlar; kesikli çizgi giriş, halka sinyal anı', 'orta d2'],
    ['likit', 'Olağan günlük hacim', 'Sinyal anında olağan günlük emir defteri hacmi. 10 bin doların altı: alınabilirlik düşük', 'd3'], ['tepe90', 'Zirveye oran', 'Sinyal anında kapanış ÷ 90 günlük zirve', 'd1'], ['vk72', 'Hacim artışı 3 gün', 'Sinyal anında 72 saatlik hacim ÷ olağan', 'd1'],
    ['sure', 'Süre', 'Sonuca kadar geçen süre; açık işlemde girişten bu yana', 'd2'],
  ];
  const SINIF = SUTUN.map((x) => x[3]);
  function dagilimGrafik(G, kap) {
    bosalt(kap); const W = Math.max(320, kap.clientWidth || 900), Hh = 244, sol = 46, sag = 14, ust = 26, alt = 26, F = S.ayar.gecmis, t1 = sonSaat() + 3600, t0 = t1 - F.gun * 86400;
    const N = G.map((s) => ({ s, v: sonuc(s, satir().get(s.id), maliyet()), g: grup(s) })), olc = dagilimOlcek(N.map((n) => n.v));
    const X = (t) => sol + ((t - t0) / (t1 - t0)) * (W - sol - sag), Yk = (v) => ust + ((olc.ust - Math.min(olc.ust, Math.max(olc.alt, v))) / (olc.ust - olc.alt)) * (Hh - ust - alt);
    const e = svg('svg', { class: 'dagilim', viewBox: `0 0 ${W} ${Hh}`, width: W, height: Hh, role: 'img', 'aria-label': `Sinyal zamanına göre kâğıt işlem sonucu: ${N.length} sinyal. Aynı veriler aşağıdaki tabloda.` });
    // yatay kılavuzlar: stop, giriş, +%50, hedef
    for (const [v, ad, sinif] of [[-0.3, 'stop −%30', 'stop'], [0, 'giriş', 'sifir'], [0.5, '+%50', ''], [1, 'hedef +%100', 'hedef']]) { if (v < olc.alt || v > olc.ust) continue; e.append(svg('line', { class: 'dg-kilavuz ' + sinif, x1: sol, x2: W - sag, y1: Yk(v), y2: Yk(v) }), svg('text', { class: 'dg-et', x: sol - 6, y: Yk(v) + 3.5, 'text-anchor': 'end', text: ad.replace(/^(stop|hedef) /, '') })); }
    // zaman ekseni: gün çizgileri
    const adimGun = F.gun <= 7 ? 1 : F.gun <= 14 ? 2 : F.gun <= 30 ? 5 : 7, gunB = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
    for (let t = Math.ceil(t0 / 86400) * 86400; t <= t1; t += 86400) { const d = Math.round((t1 - t) / 86400); if (d % adimGun) continue; e.append(svg('line', { class: 'dg-gun', x1: X(t), x2: X(t), y1: Hh - alt, y2: Hh - alt + 4 }), svg('text', { class: 'dg-et', x: X(t), y: Hh - 8, 'text-anchor': 'middle', text: gunB.format(new Date(t * 1000)) })); }
    // 14 günlük ufuk: bundan eski sinyallerin sonucu kesin
    const tu = t1 - ufukSaat() * 3600; if (tu > t0) { const sagda = X(tu) > W - 250; e.append(svg('line', { class: 'dg-ufuk', x1: X(tu), x2: X(tu), y1: 6, y2: Hh - alt }), svg('text', { class: 'dg-et', x: X(tu) + (sagda ? -6 : 6), y: 13, 'text-anchor': sagda ? 'end' : 'start', text: sagda ? '14 günden eski: sonuç kesin' : '14 günden yeni: işlem hâlâ açık olabilir' })); }
    const ipucu = h('div', { class: 'dg-ipucu', hidden: true });
    for (const n of N.sort((a, b) => a.s.t - b.s.t)) {
      const x = X(n.s.t + 3600), y = Yk(n.v), sinif = n.g === 'acik' ? 'acik' : n.g === 'sure' ? 'notr' : n.g === 'hedef' ? 'art' : 'eks';
      // işaret = zemin renginde hale (üst üste binen işaretleri ayırır) + biçim
      const m = svg('g', { class: 'dg-im ' + sinif, transform: `translate(${(x - 5.5).toFixed(1)},${(y - 5.5).toFixed(1)}) scale(1.1)` }, svg('path', { class: 'dg-hale', d: BICIM[n.g] }), svg('path', { class: 'dg-sekil', d: BICIM[n.g] }));
      const hedefAlan = svg('circle', { class: 'dg-alan', cx: x.toFixed(1), cy: y.toFixed(1), r: 9 });
      const goster = () => { const q = KL.kalite(n.s); bosalt(ipucu).append(h('b', {}, 'AL · ', n.s.s, ' (', KURAL_AD[n.s.kod], ')'), h('span', { text: gunSaatMetni(kapanisAni(n.s)) + ' kapanışı · giriş ' + fiyatYaz(n.s.c) }), h('span', {}, DURUM_UZUN[n.s.is], ' · ', h('b', { class: yon(n.v), text: yuzdeYaz(n.v) })), h('span', { class: 'soluk', text: `tepe ${yuzdeYaz(n.s.tepe - 1)} · dip ${yuzdeYaz(n.s.dip - 1)} · olağan hacim ${usdYaz(n.s.likit)}` }), q ? h('span', { class: 'soluk', text: `kalite ${DERECE_AD[q.derece]}${q.n ? ` · benzerlerin ortalaması ${yuzdeYaz(q.ortE)}` : ''}` }) : null); ipucu.hidden = false; const sola = x > W * 0.62; ipucu.style.left = sola ? '' : x + 12 + 'px'; ipucu.style.right = sola ? W - x + 12 + 'px' : ''; ipucu.style.top = Math.max(4, Math.min(Hh - 96, y - 30)) + 'px'; m.classList.add('uzerinde'); };
      const gizle = () => { ipucu.hidden = true; m.classList.remove('uzerinde'); };
      hedefAlan.addEventListener('pointerenter', goster); hedefAlan.addEventListener('pointerleave', gizle); hedefAlan.addEventListener('click', () => K.cekmeceAc(n.s.id));
      e.append(m, hedefAlan);
    }
    kap.append(e, ipucu);
  }
  function gecmisCiz(zorla) {
    if (!S.veri) return; const F = S.ayar.gecmis, V = S.sinyal.veri, su = K.simdi(), ic = $('gecmisIc');
    // araç çubuğu
    const arac = $('gecmisArac'), aImza = JSON.stringify([F.gun, F.kural, F.durum, F.vadeli, F.likit]);
    if (arac.dataset.imza !== aImza) {
      arac.dataset.imza = aImza; const degis = (k, v) => { F[k] = v; K.ayarYaz(); gecmisCiz(true); };
      const sec = (k, A) => { const e = h('select', { 'data-k': 'sec:' + k, onchange: () => degis(k, e.value) }, A.map(([v, ad]) => h('option', { value: v, text: ad }))); e.value = F[k]; return e; };
      const ara = h('input', { type: 'search', id: 'gecmisAra', placeholder: 'Coin ara', autocomplete: 'off', spellcheck: 'false', value: F.ara || '', 'aria-label': 'Geçmiş sinyallerde coin ara' }); let sayac; ara.addEventListener('input', () => { clearTimeout(sayac); sayac = setTimeout(() => { F.ara = ara.value.trim(); K.ayarYaz(); gecmisCiz(true); }, 150); });
      odakKoru(arac, () => bosalt(arac).append(
        h('span', { class: 'et', text: 'Dönem' }), bolmeli(GECMIS_SECENEK.map((v) => [v, `${v} gün`]), F.gun, (v) => degis('gun', v), 'Dönem'),
        h('span', { class: 'et', text: 'Kural' }), bolmeli([['hepsi', 'Tümü'], ['AR-K1', 'K1'], ['AR-M', 'AR-M']], F.kural, (v) => degis('kural', v), 'Kural'),
        h('label', { class: 'secim' }, h('span', { text: 'Durum' }), sec('durum', [['hepsi', 'Tümü'], ['acik', 'Açık'], ['hedef', 'Hedef'], ['stop', 'Stop'], ['sure', 'Süre doldu']])),
        h('label', { class: 'secim' }, h('span', { text: 'Vadeli' }), sec('vadeli', [['hepsi', 'Tümü'], ['yok', 'Vadelisi yok'], ['var', 'Vadelisi var']])),
        h('label', { class: 'kutu', title: 'Sinyal anında olağan günlük hacmi 10 bin doların altında olan (İNCE) coinleri gizler' }, h('input', { type: 'checkbox', 'data-k': 'likit', checked: !!F.likit, onchange: (ev) => degis('likit', ev.target.checked) }), h('span', { text: 'Olağan hacim ≥ $10.000' })),
        h('label', { class: 'ara' }, ara), h('span', { class: 'bosluk' }), h('span', { class: 'sayac', id: 'gecmisSayac', role: 'status' }),
        h('button', { class: 'dugme', type: 'button', title: 'Görünen sinyalleri panoya kopyalar (Excel’e yapıştırılabilir)', onclick: async () => { const metin = gecmisPano(S.gecmisGorunen || [], satir(), gunSaatMetni, islem(), KL.kalite, DERECE_AD); try { await navigator.clipboard.writeText(metin); K.bildirim(`${(S.gecmisGorunen || []).length} sinyal panoya kopyalandı.`); } catch (e) { K.bildirim('Panoya yazılamadı. Tarayıcı izin vermedi.', 6000); } } }, 'Kopyala')));
    }
    $('gecmisAciklama').textContent = bolunmez(`Son ${F.gun} günde verilen AL sinyalleri ve kâğıt işlem sonuçları: ${hedefMetni()} hedef, ${stopMetni()} stop, 14 gün. Satıra tıkla: coinin ayrıntısı açılır.`);
    if (!V) { const durum = S.sinyal.hata ? 'hata' : 'bekle'; if (ic.dataset.bos !== durum) { ic.dataset.bos = durum; delete ic.dataset.imza; bosalt(ic).append(h('div', { class: 'bos-kutu' }, h('b', { text: S.sinyal.hata ? 'Sinyal geçmişi alınamadı' : 'Sinyal geçmişi yükleniyor…' }), S.sinyal.hata ? `Panel sunucusu yanıt vermedi (${S.sinyal.hata}). Kendiliğinden yeniden denenir.` : 'Mum izleri indikçe sinyaller burada listelenir.')); } return; }
    const G0 = gecmisSuz(V.sinyaller, F, V.sonSaat), G = gecmisSirala(G0, F.sirala, satir(), KL.kalite), imza = JSON.stringify([F, V.an, G.length, Math.floor(su / 20), S.ayar.tema, KL.imza()]);
    if (!zorla && ic.dataset.imza === imza) return; ic.dataset.imza = imza; delete ic.dataset.bos; S.gecmisGorunen = G;
    const kaydirma = ic.scrollTop, O = ozetle(G, satir()), oe = document.activeElement, odak = oe && ic.contains(oe) && oe.dataset ? oe.dataset.k : null; bosalt(ic);
    $('gecmisSayac').textContent = `${G.length} sinyal`;
    if (!G.length) { ic.append(h('div', { class: 'bos-kutu' }, h('b', { text: 'Bu süzgece uyan sinyal yok' }), V.sinyaller.length ? 'Dönemi uzatmayı ya da süzgeçleri gevşetmeyi deneyebilirsin.' : 'Mum geçmişi indikçe sinyaller hesaplanır; ilk açılışta birkaç dakika sürer.')); return; }
    // özet
    const pay = (n) => (O.n ? (100 * n / O.n).toFixed(1) + '%' : '0%');
    const cubuk = h('span', { class: 'yigin', role: 'img', 'aria-label': `Hedef ${O.hedef}, stop ${O.stop}, süre doldu ${O.sure}, açık ${O.acik}` }, [['hedef', O.hedef], ['stop', O.stop], ['sure', O.sure], ['acik', O.acik]].filter(([, n]) => n > 0).map(([g, n]) => h('i', { class: 'yg-' + g, style: `width:${pay(n)}`, title: `${DURUM_AD[g]}: ${n}` })));
    const lejant = h('span', { class: 'yg-lejant' }, [['hedef', O.hedef], ['stop', O.stop], ['sure', O.sure], ['acik', O.acik]].map(([g, n]) => h('span', {}, bicimSvg(g, 9), `${DURUM_AD[g]} ${n}`)));
    ic.append(h('section', { class: 'ozet alti', 'aria-label': 'Geçmiş sinyallerin özeti' },
      kutucuk('AL sinyali', sayiYaz(O.n), `K1 ${O.k1} · AR-M ${O.arm}`, 'Seçili dönemde ve süzgeçte oluşan AL sinyali sayısı.'),
      h('div', { class: 'kutucuk genis', title: 'Kâğıt işlemlerin nasıl bittiği: +%100 hedef, −%30 stop, 14 günde süre dolar. Açık işlemler henüz sonuçlanmadı.' }, h('span', { class: 'et', text: 'Sonuç dağılımı' }), cubuk, lejant),
      kutucuk('Hedefe ulaşan', O.isabet === null ? BOS : oranYaz(O.isabet), O.sonuclanan ? `${O.hedef} / ${O.sonuclanan} sonuçlanan işlem` : 'sonuçlanan işlem yok', 'Sonuçlanan kâğıt işlemlerden +%100 hedefe ulaşanların payı. Açık işlemler paydada yoktur.'),
      kutucuk('Ortalama sonuç', O.ortE === null ? BOS : yuzdeYaz(O.ortE), O.medE === null ? '' : `medyan ${yuzdeYaz(O.medE)} · stop ${oranYaz(O.stopOran)}`, 'Sonuçlanan kâğıt işlemlerin ortalama sonucu (%0,3 maliyet düşülmüş). Emir defteri fiyatlarıyla; ince coinlerde bu fiyatlar bulunamayabilir.', yon(O.ortE)),
      kutucuk('Açık işlemler', sayiYaz(O.acik), O.acik ? `${O.acikArti} artıda · ${O.acik - O.acikArti} ekside · ort. ${yuzdeYaz(O.acikOrt)}` : 'hepsi sonuçlandı', 'Henüz hedefe, stopa ya da 14 günlük süreye ulaşmamış işlemler ve şu anki ortalama getirileri.'),
      kutucuk('Olağan hacim', O.medLikit === null ? BOS : usdYaz(O.medLikit) + '/gün', `10 bin doların altında: %${O.n ? Math.round(100 * O.ince / O.n) : 0}`, 'Sinyal anındaki olağan günlük emir defteri hacminin medyanı. Araştırmada kâğıttaki kazancın tamamı günde 10 bin doların altında işlem gören coinlerden geldi: o coinlerde bu fiyatlardan alım satım yapılamayabilir.', O.medLikit < INCE_USD ? 'dikkat' : '')));
    // dağılım grafiği
    const grKap = h('div', { class: 'dg-kap' });
    ic.append(h('section', { class: 'panel-kutu' }, h('div', { class: 'pk-ust' }, h('h3', {}, 'Sinyal zamanına göre sonuç', h('small', { text: 'her işaret bir sinyal · üstüne gel: ayrıntı · tıkla: coini aç' })), h('span', { class: 'yg-lejant' }, [['hedef', 'Hedefe ulaştı'], ['stop', 'Stop oldu'], ['sure', 'Süre doldu'], ['acik', 'Açık (şu anki değer)']].map(([g, ad]) => h('span', {}, bicimSvg(g, 9), ad)))), grKap));
    // tablo
    const [sk, sy] = F.sirala, bas = h('tr', {}, SUTUN.map(([k, ad, ipucu, sinif]) => h('th', { scope: 'col', class: sinif || null, title: ipucu, 'aria-sort': k && sk === k ? (sy > 0 ? 'ascending' : 'descending') : null }, k ? h('button', { type: 'button', 'data-k': 'sirala:' + k, onclick: () => { F.sirala = sk === k ? [k, -sy] : [k, k === 's' ? 1 : -1]; K.ayarYaz(); gecmisCiz(true); } }, ad, h('span', { class: 'ok', 'aria-hidden': 'true', text: sk === k && sy > 0 ? '▲' : '▼' })) : ad)));
    const govde = h('tbody'), td = (i, ek, ...ic) => h('td', { class: (SINIF[i] + ' ' + ek).trim() || null }, ...ic);
    for (const s of G.slice(0, 400)) {
      const r = satir().get(s.id), sv = sonuc(s, r, maliyet()), cv = canliGetiri(s, r), kq = KL.kalite(s);
      govde.append(h('tr', { tabindex: '0', 'data-k': sinyalAnahtar(s), onclick: () => K.cekmeceAc(s.id), onkeydown: (ev) => { if (ev.target !== ev.currentTarget) return; if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); K.cekmeceAc(s.id); } else if (ev.key === 'ArrowDown' && ev.currentTarget.nextElementSibling) { ev.preventDefault(); ev.currentTarget.nextElementSibling.focus(); } else if (ev.key === 'ArrowUp' && ev.currentTarget.previousElementSibling) { ev.preventDefault(); ev.currentTarget.previousElementSibling.focus(); } } },
        td(0, '', h('span', { class: 'gc-coin' }, alRozet(), h('b', { text: s.s }), kuralRozet(s), coinRozetleri(s))),
        td(1, '', gunSaatMetni(kapanisAni(s)), h('small', { text: onceMetni(su - kapanisAni(s)) + ' önce' })),
        td(2, '', fiyatYaz(s.c), duzeyMetni(s)), td(3, '', durumRozet(s)),
        td(4, 'guclu ' + yon(sv), yuzdeYaz(sv)), td(5, '', KL.rozet(s), kq && kq.n ? h('small', { class: 'kl-alt', title: 'Benzer sinyallerin ortalama sonucu' }, 'benzerler ', h('span', { class: yon(kq.ortE), text: yuzdeYaz(kq.ortE) })) : null),
        td(6, yon(cv), yuzdeYaz(cv)), td(7, '', yuzdeYaz(s.tepe - 1)), td(8, '', yuzdeYaz(s.dip - 1)),
        td(9, '', menzil(s, sv)), td(10, '', yolSvg(s, 104, 26)),
        td(11, s.likit < INCE_USD ? 'dikkat' : '', usdYaz(s.likit)), td(12, '', oranYaz(s.tepe90)), td(13, '', katYaz(s.vk72)),
        td(14, 'soluk', sureMetni(acikMi(s) ? s.saat : s.isSaat))));
    }
    ic.append(h('section', { class: 'panel-kutu tablo' }, h('table', { class: 'gecmis', 'aria-label': 'Geçmiş sinyaller' }, h('thead', {}, bas), govde), G.length > 400 ? h('p', { class: 'dipnot', text: `İlk 400 sinyal gösteriliyor (${G.length} sinyalden). Süzgeçle daraltabilir ya da Kopyala ile hepsini alabilirsin.` }) : null));
    ic.append(h('p', { class: 'dipnot', text: `Bütün sinyaller AL yönündedir. Geriye dönük hesap: bu dönem kuralların geliştirildiği veriyi de içerir, ileriye dönük kanıt değildir; kurallar deneme aşamasındadır (mühürlenmemiş öneri). Fiyatlar Alpha emir defterindendir; İNCE coinlerde bu fiyatlardan alım satım yapılamayabilir. Kâğıt işlem araştırmadaki tanımdır: sinyal mumunun kapanışından giriş, +%100 hedef, −%30 stop (aynı mumda ikisi de görülürse stop), 14 gün, %0,3 maliyet. Kural başına aynı coinde 7 gün soğuma vardır. Bu liste mühürlü gölge defterin kendisi değildir. Kalite sütunu, sinyale benzeyen (aynı kural, aynı olağan hacim grubu) sinyallerin son ${KL.gun()} gündeki gerçekleşen sonucudur; bugünkü tabloya göre yazılır, sinyal verildiği gün bilinen değer değildir. ${suzgecNotu(S.veri.meta.borsa)}` }));
    dagilimGrafik(G, grKap); ic.scrollTop = kaydirma;
    if (odak) for (const e of ic.querySelectorAll('[data-k]')) if (e.dataset.k === odak) { e.focus({ preventScroll: true }); break; }   // yeniden çizimde klavye odağı yerinde kalır
    if (!S.gecmisGozlem && 'ResizeObserver' in window) { let en = 0; S.gecmisGozlem = new ResizeObserver(() => { const k = $('gecmisIc').querySelector('.dg-kap'); if (!k || !S.gecmisGorunen || !k.clientWidth) return; if (Math.abs(k.clientWidth - en) > 8) { en = k.clientWidth; dagilimGrafik(S.gecmisGorunen, k); } }); S.gecmisGozlem.observe(ic); }
  }

  // ───────────── öteki bölümlerin kullandığı tek satırlık sinyal (Özet) ─────────────
  /** AL rozeti, coin, zaman, giriş → şimdi, getiri, stop · hedef çubuğu ve durum; tıklayınca coinin ayrıntısı açılır */
  function sinyalSatiri(s0, ek) {
    const s = tam(s0), r = satir().get(s.id), canli = canliGetiri(s, r), sv = sonuc(s, r, maliyet()), D = duzeyler(s, islem()), acik = acikMi(s), bu = buSaat(s, sonSaat()), once = onceMetni(K.simdi() - kapanisAni(s));
    return h('button', { class: 'ss' + (bu ? ' bu' : ''), type: 'button', 'data-k': (ek || 'ss') + ':' + sinyalAnahtar(s), onclick: () => K.cekmeceAc(s.id), 'aria-label': `${s.s}: AL sinyali, ${once} önce, giriş ${fiyatYaz(D.giris)}, hedef ${fiyatYaz(D.hedef)}, stop ${fiyatYaz(D.stop)}, ${DURUM_UZUN[s.is]}, ${acik ? 'şimdi' : 'sonuç'} ${yuzdeYaz(acik ? canli : sv)}. Ayrıntıyı aç.` },
      h('span', { class: 'ss-ust' }, h('span', { class: 'ss-kim' }, alRozet('orta'), h('span', { class: 'ss-ad' }, h('b', { text: s.s }), h('small', {}, bu ? h('span', { class: 'canli-nokta', 'aria-hidden': 'true' }) : null, `${once} önce · `, (s0.kodlar || [s.kod]).map((k) => KURAL_AD[k] || k).join(' + ')), s.likit < INCE_USD ? h('span', { class: 'rz i', text: 'İNCE', title: `Sinyal anında olağan günlük hacim ${usdYaz(s.likit)}: bu fiyattan alınıp satılamayabilir.` }) : null, r && K.farkli(r) ? h('span', { class: 'rz f', text: 'FİYAT FARKI', title: `Liste fiyatı ${fiyatYaz(r.fiyat)}, emir defteri fiyatı ${fiyatYaz(r.defterFiyat)} (fark ${yuzdeYaz(r.fark)}). Buradaki sayılar emir defteri fiyatıyladır.` }) : null, KL.rozet(s, 'kucuk'))),
      h('span', { class: 'ss-gt', title: acik ? 'Girişten bu yana değişim: emir defterindeki son fiyat ÷ giriş − 1' : 'Kâğıt işlemin sonucu (%0,3 maliyet düşülmüş)' }, h('small', { text: acik ? 'girişten beri' : 'sonuç' }), h('b', { class: 'ss-getiri ' + yon(acik ? canli : sv), text: yuzdeYaz(acik ? canli : sv) })),
        h('span', { class: 'ss-durum' }, durumRozet(s, true), h('small', { text: acik ? sureMetni(kalanSaat(s, ufukSaat())) + ' kaldı' : sureMetni(s.isSaat) + ' sürdü' }))),
      h('span', { class: 'ss-alt' },
        h('span', { class: 'ss-fiyat' }, h('span', { class: 'ss-gs' }, h('small', { text: 'giriş' }), fiyatYaz(D.giris)), h('span', { class: 'ss-ok', 'aria-hidden': 'true', text: '→' }), h('span', { class: 'ss-gs' }, h('small', { text: acik ? 'şimdi' : 'son' }), fiyatYaz(simdiFiyat(s, r)))),
        h('span', { class: 'ss-menzil' }, h('span', { class: 'uc stop' }, h('small', { text: 'stop' }), fiyatYaz(D.stop)), menzil(s, sv), h('span', { class: 'uc hedef' }, h('small', { text: 'hedef' }), fiyatYaz(D.hedef)))));
  }

  return { yeniCiz, gecmisCiz, durumRozet, menzil, kuralRozet, coinRozetleri, sinyalSatiri, duzeyMetni, gerekce, neden, simdiFiyat, hedefMetni, stopMetni, tam, kalite: KL };
}
