// ALPHA PANELİ · ARAYÜZ — yerel sunucudan (sunucu.mjs) 5 saniyede bir durum çeker. Dört bölüm vardır: Özet (bütün panonun tek
// sayfalık özeti; ozetGor.js), Yeni sinyaller (kartlar) ve Geçmiş sinyaller (özet, dağılım grafiği, tablo; sinyalGor.js) ile Manuel
// tarama (bütün coinlerin canlı tablosu; hazır taramalar, süzgeçler, açıkta duran koşul satırı, canlı akış; bu dosya). Coin ayrıntısı her bölümden sağdan çekmece olarak açılır.
// Bütün sinyaller AL yönündedir: her yerde "AL" rozeti, giriş, hedef ve stop fiyatıyla birlikte gösterilir.
// Binance'ten gelen her metin (coin adı, simge) güvenilmez sayılır: DOM'a yalnız textContent ile girer, hiçbir yerde innerHTML kullanılmaz.
import { KOLONLAR, KOLON, GRUPLAR, ustGrup, BORSA_AD, hucreYaz, fiyatYaz, yuzdeYaz, usdYaz, katYaz, sayiYaz, zYaz, oranYaz, gunYaz, fonYaz, dakikaMetni, saatMetni, gunSaatMetni, tarihMetni, utcSaat, onceMetni, zincirKisa, BOS } from './kolonlar.js';
import { HAZIR, HAZIR_MAP, hazirTarama, uygula, degismis, HIZLI_BOS, KOSUL_ALANLARI, ISLECLER, girdiCoz, degerYaz, kosulAdi, kosulMetni, taramaAdi, birim, ornekDeger, tanimKisa, dagilim, panoMetni } from './tarama.js';
import { MumGrafik, kivilcimSvg } from './grafik.js';
import { $, h, bosalt } from './dom.js';
import { YENI_SECENEK, GECMIS_SECENEK, YENI_BOS, GECMIS_BOS, KURAL_UZUN, DURUM_UZUN, ISLEM_BOS, duzeyYuzde, sinyalAnahtar, kapanisAni, acikMi, kalanSaat, sureMetni, duzeyler, satirDurum, yeniSuz, buSaat, canliGetiri, sonuc } from './sinyal.js';
import { sinyalBolumleri, alRozet, bicimSvg } from './sinyalGor.js';
import { ozetBolumu } from './ozetGor.js';
import { DERECE_AD, BANTLAR } from './kalite.js';
import { kaliteImi, kaliteRozet, kaliteSatiri } from './kaliteGor.js';

// ───────────────────────────── yardımcılar ─────────────────────────────
const ANAHTAR = 'alphaPanel.v1';
const GORUNUMLER = ['ozet', 'yeni', 'gecmis', 'tarama'], GORUNUM_AD = { ozet: 'Özet', yeni: 'Yeni sinyaller', gecmis: 'Geçmiş sinyaller', tarama: 'Manuel tarama' }, GORUNUM_KAP = { ozet: 'gorOzet', yeni: 'gorYeni', gecmis: 'gorGecmis', tarama: 'gorTarama' }, GORUNUM_GEZ = { ozet: 'gezOzet', yeni: 'gezYeni', gecmis: 'gezGecmis', tarama: 'gezTarama' };
/** kayıtlı ayarların düzen sürümü: değişince sütun seçimi ve yan sütun yeni varsayılana döner (taramalar ve izleme listesi kalır) */
const DUZEN = 3;
const VARSAYILAN_SUTUN = KOLONLAR.filter((c) => c.vars).map((c) => c.k);
function ayarOku() {
  let a = {}; try { a = JSON.parse(localStorage.getItem(ANAHTAR) || '{}') || {}; } catch (e) { a = {}; }
  const T = a.tarama && Array.isArray(a.tarama.kosul) ? a.tarama : hazirTarama('tumu');
  T.hizli = { ...HIZLI_BOS, ...(T.hizli || {}) }; T.kosul = T.kosul.filter((k) => KOLON[k.k] && Number.isFinite(k.v)); if (T.hazir && !HAZIR_MAP[T.hazir]) T.hazir = null; if (!Array.isArray(T.sirala) || !(KOLON[T.sirala[0]] || T.sirala[0] === 's')) T.sirala = ['hacim24', -1];
  // sinyal bölümlerinin süzgeçleri: bozuk ya da eski kayıt varsayılana döner
  const secim = (v, A, vars) => (A.includes(v) ? v : vars), y = a.yeni || {}, g = a.gecmis || {};
  const yeni = { saat: secim(y.saat, YENI_SECENEK, YENI_BOS.saat), kural: secim(y.kural, ['hepsi', 'AR-K1', 'AR-M'], 'hepsi') };
  const gecmis = { gun: secim(g.gun, GECMIS_SECENEK, GECMIS_BOS.gun), kural: secim(g.kural, ['hepsi', 'AR-K1', 'AR-M'], 'hepsi'), durum: secim(g.durum, ['hepsi', 'acik', 'hedef', 'stop', 'sure'], 'hepsi'), vadeli: secim(g.vadeli, ['hepsi', 'yok', 'var'], 'hepsi'), likit: !!g.likit, ara: '', sirala: Array.isArray(g.sirala) && typeof g.sirala[0] === 'string' && (g.sirala[1] === 1 || g.sirala[1] === -1) ? [g.sirala[0], g.sirala[1]] : [...GECMIS_BOS.sirala] };
  const eski = a.duzen !== DUZEN;      // önceki düzenden kalan kayıt: tablo yeni, sade sütun kümesiyle ve yan sütun kapalı açılır; geçmiş dönemi Özet ile aynı (45 gün)
  if (eski) gecmis.gun = GECMIS_BOS.gun;
  return { duzen: DUZEN, tema: a.tema === 'light' ? 'light' : 'dark', sutun: !eski && Array.isArray(a.sutun) && a.sutun.length ? a.sutun.filter((k) => KOLON[k]) : [...VARSAYILAN_SUTUN], tarama: T, kayitli: Array.isArray(a.kayitli) ? a.kayitli.filter((k) => k && k.ad && k.T) : [], izleme: Array.isArray(a.izleme) ? a.izleme : [], bildir: !!a.bildir, sinyalBildir: !!a.sinyalBildir, yeni, gecmis, yanKapali: eski ? true : !!a.yanKapali, rehberKapali: !!a.rehberKapali, kayitliSecili: a.kayitliSecili || null };
}
function ayarYaz() { try { localStorage.setItem(ANAHTAR, JSON.stringify(S.ayar)); } catch (e) { /* depolama kapalı olabilir: panel yine çalışır */ } }

const S = { tara: { d: null, istek: false, izliyor: false, hata: null, imza: null }, ayar: ayarOku(), gorunum: 'ozet', veri: null, surum: 0, satir: new Map(), kiv: { surum: 0, K: {}, an: 0 }, saatFarki: 0, sonBasari: 0, hataSay: 0, secili: null, duraklat: false, gorunen: [], kolonImza: '', eslesme: null, eslesmeImza: '', yerelOlay: [], yerelNo: 0, cekmece: null,
  /** sinyal geçmişi (/api/sinyaller): veri = son yanıt, harita = anahtar → fiyat yollu kayıt, an = son istek (ms) */
  sinyal: { veri: null, harita: new Map(), an: 0, istek: false, hata: null }, gorulen: null };
const TR = new Map();
/** liste fiyatı ile emir defteri fiyatı arasındaki sapma bu oranı geçerse satırda FARK rozeti çıkar */
const FARK_ESIK = 0.05, farkli = (r) => typeof r.fark === 'number' && Math.abs(r.fark) >= FARK_ESIK;
/** sunucu saatine göre "şimdi" (sn) */
const simdi = () => Date.now() / 1000 - S.saatFarki;

/** kısa süreli ileti; `eylem` = [ad, işlev] verilirse iletinin içinde bir düğme çıkar */
function bildirim(metin, sure = 4000, eylem) { const b = h('div', { class: 'bildirim' }, h('span', { text: metin }), eylem ? h('button', { type: 'button', onclick: () => { b.remove(); eylem[1](); } }, eylem[0]) : null); $('bildirimler').append(b); setTimeout(() => b.remove(), sure); }
function yanUygula() { document.body.classList.toggle('yan-kapali', S.ayar.yanKapali); $('dugmeYan').setAttribute('aria-pressed', S.ayar.yanKapali ? 'false' : 'true'); }
function temaUygula() { document.documentElement.dataset.theme = S.ayar.tema; $('dugmeTema').textContent = S.ayar.tema === 'dark' ? '☀' : '☾'; if (S.cekmece && S.cekmece.grafik) S.cekmece.grafik.ciz(); }

const taramaAc = (id) => { taramaSec(id); gorunumSec('tarama'); };
/** Geçmiş sinyaller bölümünü verilen süzgeçle açar (ör. yalnız açık işlemler); verilmeyen süzgeçler sıfırlanır, dönem en uzuna çekilir */
const gecmisAc = (F) => { Object.assign(S.ayar.gecmis, { kural: 'hepsi', durum: 'hepsi', vadeli: 'hepsi', likit: false, ara: '', gun: GECMIS_SECENEK[GECMIS_SECENEK.length - 1] }, F || {}); ayarYaz(); gorunumSec('gecmis'); };
const BOLUM = sinyalBolumleri({ S, simdi, cekmeceAc: (id) => cekmeceAc(id), bildirim, ayarYaz, farkli, gorunumSec: (g) => gorunumSec(g), sinyalBildirDegistir: () => sinyalBildirDegistir(), taramaAc });
const OZET = ozetBolumu({ S, BOLUM, simdi, cekmeceAc: (id) => cekmeceAc(id), gorunumSec: (g) => gorunumSec(g), taramaAc, gecmisAc });

// ───────────────────────────── veri çekme ─────────────────────────────
async function cekBir() {
  try {
    const izle = [...new Set([S.secili, ...S.ayar.izleme].filter(Boolean))].slice(0, 60).join(',');
    const r = await fetch(`/api/durum?v=${S.surum}&izle=${izle}`, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j.degismedi && S.veri) S.veri.meta = j.meta; else if (!j.degismedi) { S.veri = j; S.surum = j.meta.surum; S.satir = new Map(j.satirlar.map((x) => [x.id, x])); }
    S.saatFarki = Date.now() / 1000 - j.meta.an; S.sonBasari = Date.now(); S.hataSay = 0;
    if (!S.tara.izliyor && !S.tara.istek) { S.tara.d = j.meta.tara || null; if (S.tara.d && !S.tara.d.bitis) taraIzle(); }   // başka bir sekmeden başlatılan tarama da görünür
    if (j.meta.kivSurum !== S.kiv.surum && Date.now() - S.kiv.an > (S.kiv.surum ? 30000 : 0)) cekKivilcim();
    if (S.veri) { yeniSinyalDenetle(); sinyalGerekli(); }
    ciz();
  } catch (e) { S.hataSay++; durumCiz(); }
}
async function cek() { await cekBir(); setTimeout(cek, document.hidden ? 15000 : 5000); }
async function cekKivilcim() {
  S.kiv.an = Date.now();
  try { const j = await (await fetch('/api/kivilcim', { cache: 'no-store' })).json(); S.kiv.K = j.K || {}; S.kiv.surum = j.surum; for (const e of TR.values()) e.kivImza = null; ciz(); } catch (e) { /* bir sonraki turda yeniden denenir */ }
}
/** Sinyal geçmişi (fiyat yollarıyla). Yalnız bir sinyal bölümü açıkken istenir; yanıt ~0,5 MB olabildiği için 5 sn'den sık sorulmaz. */
async function sinyalCek() {
  const G = S.sinyal; if (G.istek || Date.now() - G.an < 5000) return; G.istek = true; G.an = Date.now();
  try { const r = await fetch('/api/sinyaller', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); G.veri = j; G.harita = new Map(j.sinyaller.map((s) => [sinyalAnahtar(s), s])); G.hata = null; }
  catch (e) { G.hata = String((e && e.message) || e); }
  G.istek = false; if (S.gorunum !== 'tarama') ciz();
}
/** geçmiş bayatladıysa yeniler: saat döndüyse, durumda geçmişte olmayan bir sinyal varsa, ya da süre dolduysa (mumlar inerken 20 sn, sonra 60 sn) */
function sinyalGerekli() {
  if (S.gorunum === 'tarama' || !S.veri || document.hidden) return; const G = S.sinyal, m = S.veri.meta, sure = m.mum.ilkHesap && m.mum.tam >= m.mum.ciftli ? 60000 : 20000;
  if (!G.veri || G.veri.sonSaat !== m.sonSaat || Date.now() - G.an > sure || (Date.now() - G.an > 15000 && S.veri.sinyaller.some((s) => !G.harita.has(sinyalAnahtar(s))))) sinyalCek();
}
/** Yeni oluşan sinyal: ekranda iletiyle, "Sesli bildir" açıksa ses ve tarayıcı bildirimiyle haber verilir. İlk yüklemede ve mum
 *  geçmişi inerken (eski sinyaller o sırada hesaplanır) susar; yalnız son iki kapanışın sinyalleri haber sayılır. */
function yeniSinyalDenetle() {
  const G = S.veri.sinyaller, m = S.veri.meta, hepsi = new Set(G.map(sinyalAnahtar));
  if (!S.gorulen || !m.mum.ilkHesap) { S.gorulen = hepsi; return; }
  const yeni = G.filter((s) => !S.gorulen.has(sinyalAnahtar(s)) && s.t >= m.sonSaat - 3600); for (const k of hepsi) S.gorulen.add(k);
  if (!yeni.length || yeni.length > 12) return;
  const metin = (yeni.length === 1 ? 'Yeni AL sinyali: ' : `${yeni.length} yeni AL sinyali: `) + yeni.slice(0, 5).map((s) => `${s.s} (giriş ${fiyatYaz(s.c)})`).join(', ') + (yeni.length > 5 ? ' +' + (yeni.length - 5) : '');
  bildirim(metin, 12000, S.gorunum === 'yeni' ? null : ['Göster', () => gorunumSec('yeni')]);
  if (S.ayar.sinyalBildir) { ses(); try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Alpha Tarama Paneli', { body: metin, tag: 'alpha-sinyal' }); } catch (e) { /* bildirim izni yoksa yalnız ekranda gösterilir */ } }
}
function ciz() {
  if (!S.veri) return; durumCiz(); evrenCiz(); gezCiz(); rehberCiz();
  if (S.gorunum === 'tarama') { hazirCiz(); taraYaz(); if (!S.duraklat) tabloCiz(); yanCiz(); }
  else { eslesmeDenetle(uygula(S.veri.satirlar, S.ayar.tarama, new Set(S.ayar.izleme))); if (S.gorunum === 'ozet') OZET.ciz(); else if (S.gorunum === 'yeni') BOLUM.yeniCiz(); else BOLUM.gecmisCiz(); }   // tarama bildirimi öteki bölümlerde de çalışır
  cekmeceCanli();
}

// ───────────────────────────── Taramayı başlat ─────────────────────────────
// Tablo zaten canlıdır (koşul değişince anında süzülür). Bu düğme taranan bütün coinlerin verisini sırasını beklemeden ŞİMDİ yeniden
// çektirir; yanında ilerleme çubuğu ve son taramanın sonucu yazar. Sunucu ucu: POST /api/tara (başlat), GET /api/tara (durum).
const sureYaz = (sn) => (sn < 60 ? Math.max(1, sn) + ' sn' : Math.floor(sn / 60) + ' dk ' + (sn % 60) + ' sn');
function taraYaz() {
  const d = S.tara.d, m = S.veri && S.veri.meta, suruyor = S.tara.istek || !!(d && !d.bitis), b = $('dugmeTara'), kap = $('taraDurum');
  const imza = JSON.stringify([d, S.tara.istek, S.tara.hata, m ? m.sonSaat : 0]); if (S.tara.imza === imza) return; S.tara.imza = imza;
  b.disabled = suruyor; b.textContent = suruyor ? 'Taranıyor…' : 'Taramayı başlat'; b.setAttribute('aria-busy', suruyor ? 'true' : 'false');
  bosalt(kap).classList.toggle('hata', !suruyor && !!S.tara.hata);
  if (suruyor) {
    const n = d ? d.biten : 0, t = d ? d.toplam : 0;
    kap.append(h('span', { class: 'tara-cubuk', role: 'progressbar', 'aria-label': 'Tarama ilerlemesi', 'aria-valuemin': 0, 'aria-valuemax': t || 1, 'aria-valuenow': n }, h('i', { style: `width:${t ? Math.round((100 * n) / t) : 0}%` })),
      h('span', { class: 'td' }, h('b', { text: t ? `${sayiYaz(n)} / ${sayiYaz(t)} coin` : 'Başlıyor' }), !t ? '' : n >= t ? ' verisi yenilendi, sonuç hesaplanıyor' : ' verisi yenilendi'));
    return;
  }
  if (S.tara.hata) return void kap.append('Tarama yapılamadı: ' + S.tara.hata);
  if (!d) return void kap.append('Bütün coinlerin verisini şimdi baştan çeker ve sonucu buraya yazar. Tablo zaten canlıdır: filtre ya da koşul değiştirdiğin an kendiliğinden süzülür.');
  const yeni = d.yeni || [], P = [h('span', { class: 'td' }, h('b', { text: 'Tarama bitti' }), ' ' + saatMetni(d.bitis))];
  P.push(h('span', { class: 'td', title: 'Taranan evrende emir defteri açık olan her coinin mumu yeniden çekildi; parantezdeki, taramanın süresi. Hisse tokenlarının ve emir defteri kapalı coinlerin mumu yoktur, onlar sayılmaz.' }, d.toplam ? `${sayiYaz(d.biten - d.hata)} coinin verisi yenilendi (${sureYaz(d.bitis - d.bas)})` : 'taranacak coin yok'));
  if (d.hata) P.push(h('span', { class: 'td', title: 'Binance bu coinlerin mumunu vermedi; panel kısa süre sonra kendiliğinden yeniden dener' }, `${sayiYaz(d.hata)} coinin verisi alınamadı`));
  if (d.biten < d.toplam) P.push(h('span', { class: 'td', title: 'Bu coinler zaman sınırı içinde yanıt vermedi; eldeki veriyle kaldılar' }, `${sayiYaz(d.toplam - d.biten)} coin yanıt vermedi`));
  P.push(yeni.length ? h('span', { class: 'td' }, h('b', { text: `${yeni.length} yeni AL sinyali` }), ': ' + [...new Set(yeni.map((x) => x.s))].slice(0, 6).join(', '), h('button', { class: 'dugme duz kucuk', type: 'button', onclick: () => gorunumSec('yeni') }, 'Yeni sinyalleri aç'))
    : h('span', { class: 'td', title: 'Bu taramada, tarama başlamadan önce olmayan bir AL sinyali çıkmadı' }, 'yeni AL sinyali yok'));
  if (m) P.push(h('span', { class: 'td', title: 'AL sinyali saatlik mumun kapanışında oluşur. Tarama veriyi tazeler; yeni bir sinyal ancak yeni bir saat kapanınca çıkabilir.' }, `sıradaki saat kapanışı ${dakikaMetni(m.sonSaat + 7200)}`));
  kap.append(...P);
}
async function taraBaslat() {
  if (S.tara.istek || (S.tara.d && !S.tara.d.bitis)) return; S.tara.istek = true; S.tara.hata = null; taraYaz();
  try {
    const r = await fetch('/api/tara', { method: 'POST', headers: { 'X-Alpha-Panel': '1' } }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.hata || 'HTTP ' + r.status);
    S.tara.d = j.tara || null;
  } catch (e) { S.tara.hata = e instanceof TypeError ? 'panel sunucusuna ulaşılamıyor (sunucu penceresi kapanmış olabilir).' : String((e && e.message) || e); }
  S.tara.istek = false; taraYaz(); if (S.tara.d && !S.tara.d.bitis) taraIzle(true);
}
/** süren taramayı saniyede bir yoklar; bitince tabloyu hemen yeniler ve (bu sayfadan başlatıldıysa) sonucu bildirir */
async function taraIzle(benim) {
  if (S.tara.izliyor) return; S.tara.izliyor = true; let kopuk = 0;
  while (S.tara.d && !S.tara.d.bitis && kopuk < 8) {
    await new Promise((c) => setTimeout(c, 800));
    try { const r = await fetch('/api/tara', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); S.tara.d = (await r.json()).tara || null; kopuk = 0; } catch (e) { kopuk++; }
    taraYaz();
  }
  S.tara.izliyor = false;
  if (kopuk >= 8) { S.tara.d = null; S.tara.hata = 'panel sunucusuna ulaşılamıyor (sunucu penceresi kapanmış olabilir).'; return taraYaz(); }
  await cekBir(); taraYaz();
  const d = S.tara.d; if (benim && d && d.bitis && S.veri) bildirim(`Tarama bitti: ${sayiYaz(d.biten - d.hata)} coinin verisi yenilendi, ${sayiYaz(uygula(S.veri.satirlar, S.ayar.tarama, new Set(S.ayar.izleme)).length)} coin taramana uyuyor.`, 7000);
}

// ───────────────────────────── bölümler arası gezinme ─────────────────────────────
/** adres çubuğundaki iz: (boş) Özet, #yeni, #gecmis, #tarama; açık coin: #ALPHA_12 (Özet'te), #tarama:ALPHA_12 */
const izYaz = (g, id) => { const m = (g === 'ozet' ? '' : g) + (id ? (g === 'ozet' ? '' : ':') + id : ''); return m ? '#' + m : location.pathname + location.search; };
function izOku() { const m = /^#(ozet|tarama|yeni|gecmis)?:?(ALPHA_\d+)?$/.exec(location.hash); return { g: (m && m[1]) || 'ozet', id: (m && m[2]) || null }; }
function gorunumUygula(g) {
  S.gorunum = GORUNUMLER.includes(g) ? g : 'ozet'; document.body.dataset.gorunum = S.gorunum; document.title = (S.gorunum === 'ozet' ? '' : GORUNUM_AD[S.gorunum] + ' · ') + 'Alpha Tarama Paneli';
  for (const k of GORUNUMLER) { $(GORUNUM_KAP[k]).hidden = k !== S.gorunum; if (k === S.gorunum) $(GORUNUM_GEZ[k]).setAttribute('aria-current', 'page'); else $(GORUNUM_GEZ[k]).removeAttribute('aria-current'); }
  if (S.gorunum !== 'tarama') sinyalGerekli();
  ciz();
}
/** bölüm değiştirir ve tarayıcı geçmişine yazar (Geri tuşu önceki bölüme döner) */
function gorunumSec(g) { if (g === S.gorunum) return; history.pushState(null, '', izYaz(g, S.secili)); gorunumUygula(g); }
function gezCiz() {
  const m = S.veri.meta, G = S.veri.sinyaller, n24 = yeniSuz(G, { saat: 24, kural: 'hepsi' }, m.sonSaat).length, bu = G.filter((s) => buSaat(s, m.sonSaat)).length, rz = $('yeniRozet');
  rz.hidden = false; rz.textContent = n24; rz.className = 'sayi-rozet' + (bu ? ' var' : ''); rz.title = `Son 24 saatte ${n24} AL sinyali` + (bu ? `; ${bu} tanesi son kapanan saatte` : '');
}
async function sinyalBildirDegistir() {
  S.ayar.sinyalBildir = !S.ayar.sinyalBildir; ayarYaz();
  if (S.ayar.sinyalBildir) { ses(); let izin = 'yok'; try { if ('Notification' in window) izin = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; } catch (e) { izin = 'yok'; } bildirim(izin === 'granted' ? 'Yeni bir AL sinyali oluşunca sesle ve bildirimle haber verilecek.' : 'Yeni bir AL sinyali oluşunca sesle ve ekranda haber verilecek. Tarayıcı bildirimine izin verilmedi.', 6000); }
  if (S.gorunum === 'yeni') BOLUM.yeniCiz();
}

// ───────────────────────────── üst şerit ─────────────────────────────
function cip(sinif, ...ic) { return h('span', { class: 'cip ' + (sinif || '') }, ...ic); }
function durumCiz() {
  const kap = bosalt($('durumlar')), bag = bosalt($('baglanti')), uy = $('uyari');
  const kopuk = S.hataSay >= 2 || (S.sonBasari && Date.now() - S.sonBasari > 20000);
  if (!S.veri) { bag.append(cip(kopuk ? 'kotu' : '', h('i', { class: 'nokta' }), kopuk ? 'Sunucuya ulaşılamıyor' : 'Bağlanıyor…')); uy.hidden = !kopuk; if (kopuk) uy.textContent = 'Panel sunucusuna ulaşılamıyor. Depo klasöründe "npm run alpha:panel" komutunun çalıştığından emin olun; sayfa kendiliğinden yeniden dener.'; return; }
  const m = S.veri.meta, su = simdi();
  bag.append(Object.assign(kopuk ? cip('kotu', h('i', { class: 'nokta' }), 'Bağlantı koptu') : cip('iyi', h('i', { class: 'nokta' }), 'Canlı'), { title: kopuk ? 'Panel sunucusu yanıt vermiyor; ekrandaki sayılar eskiyor.' : 'Panel sunucusuna bağlı; ekran 5 saniyede bir yenilenir. Veri kaynaklarının durumu alttaki çubuktadır.' }));
  const lYas = su - m.listeAn;
  kap.append(Object.assign(cip(m.listeHata ? 'kotu' : lYas > 180 ? 'uyar' : '', 'Fiyatlar ', h('b', { text: m.listeAn ? onceMetni(lYas) + ' önce' : BOS })), { title: m.listeHata ? 'Liste alınamadı: ' + m.listeHata : 'Binance Alpha listesinin üretildiği an. Liste Binance tarafında en çok 60 saniye önbellekte tutulur; panel 20 saniyede bir sorar.' }));
  const mm = m.mum, eksik = mm.ciftli - mm.guncel;
  kap.append(Object.assign(cip(eksik > Math.max(3, mm.ciftli * 0.05) ? 'uyar' : '', 'Mumlar ', h('b', { text: dakikaMetni(m.sonSaat + 3600) + ' kapanışı' }), eksik > 0 ? h('span', { class: 'ilerleme' }, h('i', { style: `width:${(100 * mm.guncel / Math.max(1, mm.ciftli)).toFixed(0)}%` })) : null, eksik > 0 ? `${mm.guncel}/${mm.ciftli}` : `${mm.ciftli} coin`), { title: `İzler son KAPANMIŞ saatlik mumdan hesaplanır (${utcSaat(m.sonSaat + 3600)} UTC kapanışı). ${mm.guncel} / ${mm.ciftli} coinin mumu güncel. ${mm.mumsuz} coinin Alpha emir defteri yok (hisse tokenları ve yalnız zincir üstü işlem görenler).` }));
  if (mm.tam < mm.hazir || mm.hazir < mm.ciftli) kap.append(Object.assign(cip('uyar', 'Geçmiş iniyor ', h('b', { text: `${mm.tam}/${mm.ciftli}` })), { title: 'Her coinin geçmişi listelemeye kadar indiriliyor. Tamamlanana kadar "önceki pompa" ve AR-M puanı o coinlerde eksik geçmişle hesaplanır.' }));
  const al = m.kaynak[0];
  if (al.durak > 0) kap.append(cip('uyar', 'Binance hız sınırı: ', h('b', { text: al.durak + ' sn' }), ' bekleniyor'));
  else kap.append(Object.assign(cip('', 'İstek ', h('b', { text: al.dakikada + '/dk' })), { title: `Binance Alpha'ya son 1 dakikada giden istek. Toplam ${al.toplam}, hata ${al.hata}${al.sonHata ? ' · son hata: ' + al.sonHata : ''}.` }));
  const v = m.vadeli;
  kap.append(Object.assign(cip(v.durum === 'canli' ? '' : 'uyar', v.durum === 'canli' ? 'Vadeli bağlam açık' : v.durum === 'yerel' ? 'Vadeli: yerel liste' : v.durum === 'bekliyor' ? 'Vadeli bağlam bekleniyor' : 'Vadeli verisi yok'), { title: v.durum === 'canli' ? `${v.kontrat} kontrat. BTC bağlamı: ${m.btc.var ? 'var' : 'bekleniyor'}.` : `Vadeli ucu: ${v.neden || 'henüz sorulmadı'}. ${v.durum === 'yerel' ? 'Vadelisi olan coinler depodaki veri/patlama/liste.json dosyasından okundu (tarihli olabilir).' : 'Vadeli sütunları ve "vadelisi var / yok" süzgeci boş kalır.'} BTC bağlamı olmadığında AR-M'in iki BTC izi depodaki varsayılanla (0 ve 1) hesaplanır.` }));
  const BK = (m.borsa && m.borsa.kaynak) || [], bSorun = BK.filter((k) => k.durum !== 'canli');
  if (BK.length && !bSorun.length) kap.append(Object.assign(cip('', 'Borsa listeleri ', h('b', { text: BK.map((k) => k.ad).join(' · ') })), { title: BK.map((k) => `${k.ad}: ${k.adet} USDT çifti, ${onceMetni(su - k.an)} önce alındı${k.neden ? ' (' + k.neden + ')' : ''}.`).join('\n') + '\nBinance bilgisi Alpha listesinden ve vadeli listesinden gelir. Listeler 5 dakikada bir yenilenir.' }));
  for (const k of bSorun) kap.append(Object.assign(cip('uyar', k.durum === 'bekliyor' ? `${k.ad} listesi bekleniyor` : k.durum === 'eski' ? `${k.ad} listesi eski` : `${k.ad} verisi yok`), { title: `${k.ad}: ${k.neden || 'henüz sorulmadı'}.` + (k.durum === 'yok' ? ` ${k.ad} listesi bilinmediği için evren yalnız öteki borsalara göre kurulur. Başka adres denenmez.` : k.durum === 'eski' ? ` Son alınan liste kullanılıyor (${onceMetni(su - k.an)} önce).` : '') }));
  if (m.anlikGecmis < 900) kap.append(Object.assign(cip('', 'Dakikalık değişimler birikiyor ', h('b', { text: onceMetni(m.anlikGecmis) })), { title: '1, 5, 15 ve 60 dakikalık değişimler panelin kendi kayıtlarından hesaplanır; panel açık kaldıkça dolar.' }));
  const sorun = m.diskHata ? 'Mum önbelleği diske yazılamadı: ' + m.diskHata : m.listeHata && !m.listeAn ? 'Binance Alpha listesi alınamadı (' + m.listeHata + '). İnternet bağlantısını denetleyin; panel 20 saniyede bir yeniden dener.' : kopuk ? 'Panel sunucusuyla bağlantı koptu; ekrandaki sayılar eskiyor. "npm run alpha:panel" penceresi açık mı?' : '';
  uy.hidden = !sorun; uy.textContent = sorun;
}
/** Üstteki "Evren" düğmesi: panelin neyi taradığını söyler ve süzgeci açıp kapatır */
function evrenCiz() {
  const b = $('evrenDugme'), B = S.veri.meta.borsa; if (!B) { b.hidden = true; return; }
  const acik = B.suzgec.borsa || B.suzgec.ince, adlar = B.borsalar.map((x) => x.ad).join(', '), imza = [acik, B.listeli, B.acik].join(); if (b.dataset.imza === imza) return; b.dataset.imza = imza;
  b.hidden = false; b.setAttribute('aria-pressed', acik ? 'true' : 'false');
  bosalt(b).append(h('span', { class: 'ed-et', text: 'Evren' }), h('b', { text: acik ? 'Borsada listeli' : 'Bütün Alpha' }), h('span', { class: 'ed-say', text: `${acik ? B.listeli : B.acik} coin` }));
  b.title = acik ? `Yalnız ${adlar} borsalarından en az birinde de listeli coinler taranıyor: işlem gören ${B.acik} Alpha coininden ${B.listeli} tanesi. Olağan günlük hacmi ${usdYaz(B.inceUsd)} altındaki (hacimsiz) coine AL sinyali verilmiyor.\nTıkla: bütün Alpha coinlerini göster.` : 'Süzgeç kapalı: bütün Alpha coinleri taranıyor; borsada listeli olmayan ve hacimsiz coinlerin sinyalleri de görünüyor.\nTıkla: yalnız borsada listeli, hacimli coinler.';
}
async function evrenDegistir() {
  const B = S.veri && S.veri.meta.borsa; if (!B) return; const acik = B.suzgec.borsa || B.suzgec.ince, b = $('evrenDugme'); b.disabled = true;
  try {
    const r = await fetch('/api/evren?mod=' + (acik ? 'tum' : 'listeli'), { method: 'POST', headers: { 'X-Alpha-Panel': '1' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
    S.gorulen = null; S.surum = 0; S.sinyal.an = 0; await cekBir(); sinyalCek();        // süzgeç değişince görünen sinyaller "yeni sinyal" diye bildirilmez
    bildirim(acik ? 'Süzgeç kapatıldı: bütün Alpha coinleri taranıyor.' : 'Süzgeç açıldı: yalnız borsada listeli, hacimli coinler taranıyor.', 6000);
  } catch (e) { bildirim('Evren değiştirilemedi: ' + String((e && e.message) || e), 8000); }
  b.disabled = false;
}
function saatCiz() { const d = new Date(); bosalt($('saat')).append(h('b', { text: d.toLocaleTimeString('tr-TR') }), 'UTC ' + d.toISOString().slice(11, 19)); }

// ───────────────────────────── sinyal rehberi ─────────────────────────────
/** Her bölümün üstündeki tek satır: sinyalin yönü ve imlerin anlamı. Kapatılabilir; aynı bilgi Sözlük'tedir.
 *  Maddeler ayrı bir kapta (rh-ic) durur: satıra sığmayan madde yarım kesilmez, bütün olarak düşer; SAT notu ve kapatma düğmesi
 *  her genişlikte ve her yazı tipinde sağda kalır. */
function rehberCiz() {
  const kap = $('rehber'), isl = S.veri ? S.veri.meta.kural.islem : ISLEM_BOS, imza = [S.ayar.rehberKapali, isl.hedef, isl.stop].join(); if (kap.dataset.imza === imza) return; kap.dataset.imza = imza;
  kap.hidden = !!S.ayar.rehberKapali; if (kap.hidden) return;
  const madde = (...ic) => h('span', { class: 'rh' }, ...ic);
  bosalt(kap).append(h('b', { class: 'rh-bas', text: 'Nasıl okunur' }), h('div', { class: 'rh-ic' },
    madde(alRozet(), 'alım sinyali: yükseliş beklenir'), madde(h('b', { text: 'Giriş' }), 'sinyal saatinin kapanışı'),
    madde(bicimSvg('hedef'), h('b', { text: 'Hedef' }), `${duzeyYuzde(isl.hedef)}: kârla kapanır`), madde(bicimSvg('stop'), h('b', { text: 'Stop' }), `${duzeyYuzde(isl.stop)}: zararla kapanır`),
    madde(bicimSvg('sure'), h('b', { text: 'Süre doldu' }), '14 günde ikisi de olmadı'), madde(bicimSvg('acik'), h('b', { text: 'Açık' }), 'işlem sürüyor'),
    h('span', { class: 'rh', title: 'Kalite, sinyale benzeyen (aynı kural, aynı olağan hacim grubu) geçmiş sinyallerin gerçekleşen sonucudur; uydurma puan değildir. Üç dolu basamak iyi, iki orta, bir zayıf; boş çubuk: veri az. Ayrıntısı Özet bölümündeki "Sinyal kalitesi" tablosunda.' }, h('b', { text: 'Kalite' }), h('span', { class: 'kl kl-iyi' }, kaliteImi('iyi')), 'iyi', h('span', { class: 'kl kl-zayif' }, kaliteImi('zayif')), 'zayıf'),
    h('span', { class: 'rh rh-cubuk', title: 'Çubuk, işlemin stop ile hedef arasında nerede olduğunu gösterir. Sol uç stop, sağ uç hedef, uzun dikey çizgi giriş fiyatı, nokta şimdiki yer, gri bant sinyalden beri görülen en düşük ve en yüksek arası.' }, h('b', { text: 'Çubuk' }), h('small', { text: 'stop' }), h('span', { class: 'menzil ornek', 'aria-hidden': 'true' }, h('i', { class: 'mz-ar', style: 'left:16%;width:38%' }), h('i', { class: 'mz-u', style: 'left:4.2%' }), h('i', { class: 'mz-u', style: 'left:95.8%' }), h('i', { class: 'mz-0', style: 'left:25.4%' }), h('i', { class: 'mz-n acik', style: 'left:46%' })), h('small', { text: 'hedef' }))),
    h('span', { class: 'rh-not', text: 'Bu panel SAT sinyali üretmez.' }),
    h('button', { class: 'dugme duz simge', type: 'button', 'aria-label': 'Bu satırı gizle', title: 'Gizle (Sözlük’ten yeniden okunabilir)', onclick: () => { S.ayar.rehberKapali = true; ayarYaz(); rehberCiz(); } }, '✕'));
}

// ───────────────────────────── hazır taramalar ve süzgeçler ─────────────────────────────
function taramaSec(id) { S.ayar.tarama = hazirTarama(id); S.ayar.kayitliSecili = null; S.eslesme = null; ayarYaz(); formDoldur(); hazirCiz(); tabloCiz(true); }
function hazirCiz() {
  const kap = $('hazir'), T = S.ayar.tarama, izl = new Set(S.ayar.izleme), satirlar = S.veri ? S.veri.satirlar : [], imza = JSON.stringify([T.hazir, S.ayar.kayitliSecili, degismis(T) && [T.hizli, T.kosul], S.ayar.kayitli.map((k) => k.ad), S.surum, S.ayar.izleme.length]);
  if (kap.dataset.imza === imza) return; kap.dataset.imza = imza; bosalt(kap);
  for (const hz of HAZIR) {
    const secili = T.hazir === hz.id && !S.ayar.kayitliSecili, deg = secili && degismis(T), n = satirlar.length ? uygula(satirlar, deg ? T : hazirTarama(hz.id), izl).length : null;   // eklenen filtre ve koşullarla: ad ve sayı sonuç çubuğuyla aynı
    kap.append(h('button', { class: 'hz', type: 'button', role: 'tab', 'aria-selected': secili ? 'true' : 'false', title: hz.acik + (deg ? '\nÜstüne filtre ya da koşul ekledin. Tıkla: hazır taramanın kendi haline döner.' : ''), onclick: () => taramaSec(hz.id) }, deg ? taramaAdi(T) : hz.ad, n === null ? null : h('span', { class: 'ad', text: n })));
  }
  if (S.ayar.kayitli.length) kap.append(h('span', { class: 'ayrac', 'aria-hidden': 'true' }));
  S.ayar.kayitli.forEach((k, i) => {
    const n = satirlar.length ? uygula(satirlar, k.T, izl).length : null;
    kap.append(h('button', { class: 'hz', type: 'button', role: 'tab', 'aria-selected': S.ayar.kayitliSecili === k.ad ? 'true' : 'false', title: 'Kayıtlı tarama: ' + (k.T.kosul.map(kosulMetni).join(' · ') || 'koşulsuz'), onclick: () => { S.ayar.tarama = JSON.parse(JSON.stringify(k.T)); S.ayar.kayitliSecili = k.ad; S.eslesme = null; ayarYaz(); formDoldur(); hazirCiz(); tabloCiz(true); } }, k.ad, n === null ? null : h('span', { class: 'ad', text: n }),
      h('span', { class: 'sil', role: 'button', tabindex: '0', 'aria-label': k.ad + ' taramasını sil', title: 'Sil', onclick: (e) => { e.stopPropagation(); S.ayar.kayitli.splice(i, 1); if (S.ayar.kayitliSecili === k.ad) S.ayar.kayitliSecili = null; ayarYaz(); hazirCiz(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } } }, '×')));
  });
}
function formDoldur() {
  const H = S.ayar.tarama.hizli; $('ara').value = H.ara; $('tur').value = H.tur; $('vadeli').value = H.vadeli; $('sinyal').value = H.sinyal; $('kapali').checked = H.kapali; $('zincir').value = H.zincir[0] || '';
  const kap = bosalt($('kosullar')), KS = S.ayar.tarama.kosul;
  if (KS.length) kap.append(h('span', { class: 'kosul-et', text: KS.length === 1 ? 'Etkin koşul' : `Etkin ${KS.length} koşul (hepsi birlikte)` }));
  KS.forEach((k, i) => kap.append(h('span', { class: 'ks', title: KOLON[k.k] ? KOLON[k.k].uzun + '\n' + KOLON[k.k].tanim : null }, kosulMetni(k), h('button', { type: 'button', 'aria-label': kosulMetni(k) + ' koşulunu kaldır', title: 'Bu koşulu kaldır', onclick: () => { S.ayar.tarama.kosul.splice(i, 1); taramaDegisti(); } }, '✕'))));
  sonucYaz();
  $('dugmeBildir').setAttribute('aria-pressed', S.ayar.bildir ? 'true' : 'false');
}
/** Sonuç çubuğu: hangi taramanın uygulandığı (ad + düz Türkçe tanım) ve "Sıfırla" düğmesi. Coin sayısını tabloCiz yazar. */
function sonucYaz() {
  const T = S.ayar.tarama, kay = S.ayar.kayitliSecili, hz = kay ? null : HAZIR_MAP[T.hazir], deg = degismis(T), sade = hz && !deg;
  const evB = S.veri && S.veri.meta.borsa, evNot = evB && evB.suzgec.borsa ? ' Yalnız borsada listeli coinler taranıyor (sağ üstteki Evren düğmesi).' : '';
  const tanim = kay ? 'Kayıtlı taraman' + (T.kosul.length ? ': ' + T.kosul.map(kosulMetni).join(' · ') + '.' : '.') : sade ? hz.acik : hz && hz.id !== 'tumu' ? hz.acik + ' Eklediğin filtre ve koşullar da birlikte uygulanıyor.' : 'Seçtiğin filtrelerin ve koşulların hepsini birlikte sağlayan coinler.';
  bosalt($('aciklama')).append(h('b', { text: kay || taramaAdi(T) }), tanim + evNot);
  $('dugmeSifirla').hidden = !kay && T.hazir === 'tumu' && !deg;
}
function taramaDegisti() { S.eslesme = null; ayarYaz(); formDoldur(); hazirCiz(); tabloCiz(true); }
function zincirDoldur() {
  const sec = $('zincir'); if (!S.veri || sec.dataset.dolu === String(S.veri.satirlar.length)) return; sec.dataset.dolu = String(S.veri.satirlar.length);
  const say = new Map(); for (const r of S.veri.satirlar) if (!r.kapali) say.set(r.zincir, (say.get(r.zincir) || 0) + 1);
  const deger = sec.value; bosalt(sec).append(h('option', { value: '', text: 'Tümü' }), ...[...say.entries()].sort((a, b) => b[1] - a[1]).map(([z, n]) => h('option', { value: z, text: `${z} (${n})` }))); sec.value = deger;
}

// ───────────────────────────── tablo ─────────────────────────────
/** görünen sütunlar: katalog sırasıyla; kural durumu her zaman coin adının hemen yanında */
const gorunenKolonlar = () => { const K = KOLONLAR.filter((c) => S.ayar.sutun.includes(c.k)); return [...K.filter((c) => c.k === 'sinyal'), ...K.filter((c) => c.k !== 'sinyal')]; };
function baslikCiz(K) {
  const tr = bosalt($('baslik')), [sk, sy] = S.ayar.tarama.sirala;
  const th = (c, ek) => h('th', { class: ek || null, scope: 'col', 'aria-sort': sk === c.k ? (sy > 0 ? 'ascending' : 'descending') : null, title: `${c.uzun}\n${c.tanim}` },
    c.siralanmaz ? c.ad : h('button', { type: 'button', onclick: () => { const T = S.ayar.tarama; T.sirala = T.sirala[0] === c.k ? [c.k, -T.sirala[1]] : [c.k, c.k === 's' ? 1 : -1]; ayarYaz(); baslikCiz(gorunenKolonlar()); tabloCiz(); } }, c.ad, h('span', { class: 'ok', 'aria-hidden': 'true', text: sk === c.k ? (sy > 0 ? '▲' : '▼') : '▼' })));
  tr.append(th({ k: 's', ad: 'Coin', uzun: 'Coin', tanim: 'Simge, ad ve rozetler. Yıldız: izleme listesine ekler.' }, 'coin'), ...K.map((c, i) => th(c, (c.k === 'sinyal' ? 'sol ' : '') + (i && ustGrup(K[i - 1]) !== ustGrup(c) ? 'grup-bas' : ''))));
  // üst satır: ardışık aynı gruptaki sütunların ortak başlığı (Fiyat · Hacim · Konum …)
  const ust = bosalt($('grupBaslik')); ust.append(h('th', { class: 'coin', scope: 'col' }));
  for (let i = 0; i < K.length;) { let j = i; while (j < K.length && ustGrup(K[j]) === ustGrup(K[i])) j++; ust.append(h('th', { class: 'grup' + (i ? ' grup-bas' : ''), scope: 'colgroup', colspan: j - i, text: j - i === 1 && ustGrup(K[i]).toLocaleLowerCase('tr-TR') === K[i].ad.toLocaleLowerCase('tr-TR') ? '' : ustGrup(K[i]) })); i = j; }
}
const DURUM_KISA = { hedef: 'hedef', stop: 'stop', sure: 'süre doldu' };
function rozetler(r) {
  const R = [];
  if (r.zincir && r.zincir !== 'BSC') R.push(h('span', { class: 'rz zincir', text: zincirKisa(r.zincir), title: 'Zincir: ' + r.zincir }));
  if (r.tur === 'hisse') R.push(h('span', { class: 'rz', text: 'HİSSE', title: 'Tokenlaştırılmış hisse: Alpha emir defteri mumu yok' }));
  if (r.vadeli === 1) R.push(h('span', { class: 'rz v', text: 'VADELİ', title: 'USDT-M vadeli kontratı var (' + (r.vSembol || '') + '). Gölge defterin evreni vadelisi olmayan coinlerdir.' }));
  if (r.parite && r.parite !== 'USDT') R.push(h('span', { class: 'rz', text: '/' + r.parite, title: 'Mumlar ' + r.parite + ' paritesinden (USDT paritesi işlem görmüyor)' }));
  if (r.yas !== undefined && r.yas !== null && r.yas < 14) R.push(h('span', { class: 'rz y', text: 'YENİ LİSTE', title: 'Listeleneli 14 günden az: henüz AL adayı olamaz' }));
  if (farkli(r)) R.push(h('span', { class: 'rz f', text: 'FİYAT FARKI', title: `Bu coinin iki fiyatı var: Binance Alpha liste fiyatı ${fiyatYaz(r.fiyat)}, Alpha emir defterindeki son fiyat ${fiyatYaz(r.defterFiyat)} (fark ${yuzdeYaz(r.fark)}). Emir defteri seyrek işlem görüyor; sinyal, giriş, hedef, stop ve mum izleri emir defteri fiyatıyla hesaplanır.` }));
  if (r.kapali) R.push(h('span', { class: 'rz', text: 'İŞLEME KAPALI', title: 'Coin Binance Alpha listesinde işleme kapatılmış' }));
  else if (r.mumEski) R.push(h('span', { class: 'rz', text: 'DEFTER YOK', title: 'Alpha emir defteri kapalı; mum izleri hesaplanmaz' }));
  return R;
}
function satirOlustur(r) {
  const tr = h('tr', { tabindex: '0', 'data-id': r.id }), e = { tr, td: new Map(), imza: new Map(), kivImza: null, fiyat: null, grupBas: S.grupBas };
  const yildiz = h('button', { class: 'yildiz', type: 'button', 'aria-pressed': 'false', title: 'İzleme listesi', onclick: (ev) => { ev.stopPropagation(); izlemeDegistir(r.id); } }, '★');
  e.yildiz = yildiz; e.sm = h('span', { class: 'sm' }); e.adi = h('span', { class: 'adi' }); e.rz = h('span', { class: 'sn' });
  e.coin = h('td', { class: 'coin' }, h('div', { class: 'ic' }, yildiz, e.sm, e.adi, e.rz)); tr.append(e.coin);
  tr.addEventListener('click', () => cekmeceAc(r.id));
  tr.addEventListener('keydown', (ev) => { if (ev.target !== tr) return; if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cekmeceAc(r.id); } else if (ev.key === 'ArrowDown' && tr.nextElementSibling) { ev.preventDefault(); tr.nextElementSibling.focus(); } else if (ev.key === 'ArrowUp' && tr.previousElementSibling) { ev.preventDefault(); tr.previousElementSibling.focus(); } });
  return e;
}
/** Sinyal sütunu: coin AL sinyali verdiyse dolu "AL" rozeti ve kâğıt işlemin durumu; vermediyse aday olup olmadığı.
 *  metin = true: hücrenin imzası (içerik değişmediyse hücre yeniden kurulmaz) */
function sinyalHucre(r, metin) {
  const d = satirDurum(r, S.veri ? S.veri.meta.sonSaat : 0), isl = S.veri ? S.veri.meta.kural.islem : ISLEM_BOS;
  const kq = d.kod ? BOLUM.kalite.bul(d.kod, r.sL) : null, kl = () => (kq ? kaliteRozet(kq, BOLUM.kalite.gun(), 'im') : null);
  if (metin) return [d.tur, d.t, d.kod, d.tur === 'acik' || d.tur === 'yeni' ? yuzdeYaz(d.getiri) : d.E, d.kosul, kq ? kq.derece : ''].join();
  if (d.tur === 'yok') return h('span', { class: 'soluk', text: BOS });
  if (d.tur === 'aday') { const n = (d.kosul & 1 ? 1 : 0) + (d.kosul & 2 ? 1 : 0); return h('span', { class: 'sd', title: `Aday: "dipte bekleyen" evreninde, henüz AL sinyali vermedi.\nK1 kuralının iki koşulundan ${n} tanesi tutuyor (fiyat koşulu ${d.kosul & 1 ? 'tutuyor' : 'tutmuyor'}, hacim koşulu ${d.kosul & 2 ? 'tutuyor' : 'tutmuyor'}).` }, h('span', { class: 'pl aday', text: 'Aday' }), h('span', { class: 'sd-not', text: `K1 ${n}/2` })); }
  const D = duzeyler({ c: d.c }, isl), ne = gunSaatMetni(d.t + 3600), ortak = `AL sinyali · ${KURAL_UZUN[d.kod] || d.kod} · ${ne} kapanışı\nGiriş ${fiyatYaz(D.giris)} · hedef ${fiyatYaz(D.hedef)} (${duzeyYuzde(isl.hedef)}) · stop ${fiyatYaz(D.stop)} (${duzeyYuzde(isl.stop)})` + (kq ? `\nKalite: ${DERECE_AD[kq.derece]}` + (kq.n ? ` (benzer ${kq.n} işlemin ortalaması ${yuzdeYaz(kq.ortE)})` : '') : '');
  if (d.tur === 'yeni') return h('span', { class: 'sd', title: ortak + '\nSon kapanan saatte oluştu.' }, alRozet(), h('span', { class: 'sd-yeni', text: 'yeni' }), h('span', { class: 'sd-dg ' + (d.getiri > 0 ? 'art' : d.getiri < 0 ? 'eks' : ''), text: yuzdeYaz(d.getiri) }), kl());
  if (d.tur === 'acik') return h('span', { class: 'sd', title: ortak + `\nİşlem açık: girişten bu yana ${yuzdeYaz(d.getiri)}.` }, alRozet(), h('span', { class: 'sd-not', text: 'açık' }), h('span', { class: 'sd-dg ' + (d.getiri > 0 ? 'art' : d.getiri < 0 ? 'eks' : ''), text: yuzdeYaz(d.getiri) }), kl());
  return h('span', { class: 'sd bitti', title: ortak + `\nİşlem bitti: ${DURUM_UZUN[d.tur]}${d.E === null ? '' : ', sonuç ' + yuzdeYaz(d.E)}.` }, alRozet('soluk'), bicimSvg(d.tur), h('span', { class: 'sd-not', text: DURUM_KISA[d.tur] }), d.E === null ? null : h('span', { class: 'sd-dg ' + (d.E > 0 ? 'art' : d.E < 0 ? 'eks' : ''), text: yuzdeYaz(d.E) }));
}
function hucreGuncelle(e, c, r) {
  let td = e.td.get(c.k); if (!td) { td = h('td', { class: c.tip === 'kiv' ? 'kv' : c.tip === 'sinyal' ? 'sol' : null }); if (e.grupBas && e.grupBas.has(c.k)) td.classList.add('grup-bas'); e.td.set(c.k, td); }
  if (c.tip === 'kiv') { const N = S.kiv.K[r.id], imza = N ? N.length + ':' + N[N.length - 1] + ':' + N[0] : ''; if (e.kivImza !== imza) { e.kivImza = imza; bosalt(td); if (N) td.append(kivilcimSvg(N)); else td.textContent = BOS; } return td; }
  const v = r[c.k], metin = c.tip === 'sinyal' ? sinyalHucre(r, true) : hucreYaz(c, r), imza = metin + (c.tip === 'cubuk' ? '|' + v : '');
  if (e.imza.get(c.k) === imza) return td; const once = e.imza.get(c.k); e.imza.set(c.k, imza);
  if (c.tip === 'sinyal') { bosalt(td).append(sinyalHucre(r)); return td; }
  if (c.tip === 'cubuk') { bosalt(td); if (typeof v !== 'number') td.textContent = BOS; else td.append(h('span', { class: 'olcer' }, metin, h('span', { class: 'iz' + (v <= 0.25 ? ' k1' : ''), 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, 100 * v).toFixed(1)}%` })))); return td; }
  td.textContent = metin;
  if (c.tip === 'yuzde' || c.tip === 'fon') { td.classList.toggle('art', v > 0); td.classList.toggle('eks', v < 0); }
  if (c.k === 'fiyat' && once !== undefined && typeof v === 'number' && typeof e.fiyat === 'number' && v !== e.fiyat) { td.classList.remove('yan-y', 'yan-d'); void td.offsetWidth; td.classList.add(v > e.fiyat ? 'yan-y' : 'yan-d'); }
  if (c.k === 'fiyat') e.fiyat = v;
  return td;
}
function tabloCiz(basaDon) {
  if (!S.veri) return; zincirDoldur();
  const K = gorunenKolonlar(), imza = K.map((c) => c.k).join() + '|' + S.ayar.tarama.sirala.join(), tbody = $('satirlar'), izl = new Set(S.ayar.izleme);
  if (S.kolonImza !== imza) { const kolDegisti = S.kolonImza.split('|')[0] !== imza.split('|')[0]; S.kolonImza = imza; S.grupBas = new Set(K.filter((c, i) => i && ustGrup(K[i - 1]) !== ustGrup(c)).map((c) => c.k)); baslikCiz(K); if (kolDegisti) { TR.clear(); bosalt(tbody); } }
  const rows = uygula(S.veri.satirlar, S.ayar.tarama, izl); S.gorunen = rows; const gorunen = new Set();
  let onceki = null;
  for (const r of rows) {
    let e = TR.get(r.id); if (!e) { e = satirOlustur(r); TR.set(r.id, e); for (const c of K) e.tr.append(hucreGuncelle(e, c, r)); }
    gorunen.add(r.id);
    const kimlik = r.s + '|' + r.ad + '|' + [r.zincir, r.tur, r.vadeli, r.parite, r.kapali, r.mumEski, r.yas < 14, farkli(r) ? yuzdeYaz(r.fark) : ''].join();
    if (e.kimlik !== kimlik) { e.kimlik = kimlik; const R = rozetler(r); e.sm.textContent = r.s; e.sm.title = r.ad && r.ad !== r.s ? `${r.s} · ${r.ad}` : r.s; e.adi.textContent = r.ad; e.adi.title = r.ad; e.adi.classList.toggle('sigmaz', String(r.s).length + R.reduce((t, x) => t + x.textContent.length + 3, 0) > 22); bosalt(e.rz).append(...R); e.tr.classList.toggle('kapali', !!r.kapali); }
    const yz = izl.has(r.id) ? 'true' : 'false'; if (e.yildiz.getAttribute('aria-pressed') !== yz) { e.yildiz.setAttribute('aria-pressed', yz); e.yildiz.setAttribute('aria-label', r.s + (yz === 'true' ? ' izleme listesinden çıkar' : ' izleme listesine ekle')); }
    for (const c of K) hucreGuncelle(e, c, r);
    e.tr.classList.toggle('secili', r.id === S.secili);
    const beklenen = onceki ? onceki.nextSibling : tbody.firstChild; if (e.tr !== beklenen) tbody.insertBefore(e.tr, beklenen); onceki = e.tr;
  }
  for (const [id, e] of TR) if (!gorunen.has(id)) { e.tr.remove(); TR.delete(id); }
  const bos = $('bos'); bos.hidden = rows.length > 0;
  if (!rows.length) { bosalt(bos).append(h('b', { text: S.ayar.tarama.hazir === 'izleme' && !S.ayar.izleme.length ? 'İzleme listen boş' : 'Bu taramaya uyan coin yok' }), S.ayar.tarama.hazir === 'izleme' && !S.ayar.izleme.length ? 'Tablodaki bir coinin yanındaki yıldıza basarak listene ekleyebilirsin.' : !S.veri.meta.mum.hazir ? 'Mum izleri henüz inmedi; birkaç dakika içinde dolacak.' : 'Koşulları gevşetmeyi ya da başka bir hazır taramayı deneyebilirsin. Kapalı coinler ve hisse tokenları varsayılan olarak gizlidir.'); }
  sayacYaz(rows.length);
  if ($('kosulIpucu').dataset.imza !== $('kAlan').value + ':' + S.surum && !$('kosulIpucu').classList.contains('hata')) kosulIpucu();
  if (basaDon) $('tabloKap').scrollTop = 0;
  eslesmeDenetle(rows);
}
/** sonuç çubuğundaki sayı: taramaya uyan coin */
function sayacYaz(n) { const e = bosalt($('sayac')); e.append(h('b', { text: sayiYaz(n) }), ' coin uyuyor'); if (S.duraklat) e.append(h('span', { class: 'sayac-not', text: 'duraklatıldı' })); e.title = S.veri ? `Bu taramaya uyan coin sayısı. Listede toplam ${S.veri.satirlar.length} kayıt var (kapalılar ve hisse tokenları dahil).` : ''; }
function izlemeDegistir(id) { const i = S.ayar.izleme.indexOf(id); if (i >= 0) S.ayar.izleme.splice(i, 1); else S.ayar.izleme.push(id); ayarYaz(); hazirCiz(); tabloCiz(); if (S.cekmece && S.cekmece.id === id) cekmeceBaslik(); }

// taramaya yeni giren coinler: akışa yazılır, "Bildir" açıksa ses ve bildirim verilir
function eslesmeDenetle(rows) {
  const T = S.ayar.tarama, imza = JSON.stringify([T.hazir, T.hizli, T.kosul, S.ayar.kayitliSecili]), simdiki = new Set(rows.map((r) => r.id));
  if (S.eslesmeImza !== imza || !S.eslesme) { S.eslesmeImza = imza; S.eslesme = simdiki; return; }
  const yeni = rows.filter((r) => !S.eslesme.has(r.id)); S.eslesme = simdiki;
  if (!yeni.length || yeni.length > 25 || T.hazir === 'tumu' && !T.kosul.length) return;
  const ad = S.ayar.kayitliSecili || (T.hazir && !degismis(T) ? HAZIR_MAP[T.hazir].ad : 'Taraman');
  for (const r of yeni.slice(0, 8)) S.yerelOlay.push({ tur: 'tarama', id: r.id, s: r.s, an: Math.floor(simdi()), metin: `"${ad}" taramasına girdi`, yerel: ++S.yerelNo });
  if (S.yerelOlay.length > 100) S.yerelOlay.splice(0, S.yerelOlay.length - 100);
  if (S.ayar.bildir) { ses(); const metin = `${ad}: ${yeni.slice(0, 5).map((r) => r.s).join(', ')}${yeni.length > 5 ? ' +' + (yeni.length - 5) : ''}`; bildirim(metin, 8000); try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Alpha Tarama Paneli', { body: metin, tag: 'alpha-tarama' }); } catch (e) { /* bildirim izni yoksa yalnız ekranda gösterilir */ } }
}
let sesBaglam = null;
function ses() { try { sesBaglam = sesBaglam || new (window.AudioContext || window.webkitAudioContext)(); const o = sesBaglam.createOscillator(), g = sesBaglam.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, sesBaglam.currentTime); g.gain.exponentialRampToValueAtTime(0.12, sesBaglam.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, sesBaglam.currentTime + 0.35); o.connect(g).connect(sesBaglam.destination); o.start(); o.stop(sesBaglam.currentTime + 0.4); } catch (e) { /* ses açılamazsa sessiz kalır */ } }

// ───────────────────────────── yan sütun ─────────────────────────────
/** Manuel tarama bölümünün sağındaki canlı akış (Özet bölümündeki kutuyla aynı içerik; çizimi ozetGor.js'te) */
function yanCiz() { if (!S.ayar.yanKapali) OZET.akisCiz($('akis'), 120); }

// ───────────────────────────── coin ayrıntısı ─────────────────────────────
const ARALIKLAR = [['1m', '1 dk', 60, 5000], ['5m', '5 dk', 300, 10000], ['15m', '15 dk', 900, 20000], ['1h', '1 sa', 3600, 15000], ['4h', '4 sa', 14400, 60000], ['1d', '1 gün', 86400, 120000]];
const IZ_AD = { lv1g: '24 sa hacim (log kat)', lv3g: '72 sa hacim (log kat)', lv7g: '7 gün hacim (log kat)', ln3g: '72 sa işlem (log kat)', lsz3g: 'işlem boyu (log kat)', dar7g: '7 günlük aralık', sik: 'sıkışma', tabanSaat: 'dipten beri (saat)', yukDip: 'yükselen dip', tepe90: 'kapanış ÷ 90 g zirve', dip30: 'kapanış ÷ 30 g dip', r24: '24 sa getiri', r72: '72 sa getiri', r7g: '7 gün getiri', r30: '30 gün getiri', oyn: 'oynaklık oranı', lyas: 'yaş (log gün)', llik: 'olağan hacim (log $)', oncekiPompa: 'önceki pompa sayısı', sonPompaGun: 'son pompadan beri (gün)', alphaIsi: 'Alpha ısısı (7 g pompa)', piyasaDip: 'dipteki coin payı', btc72: 'BTC 72 sa getiri', btcTepe30: 'BTC ÷ 30 g zirve', hacimEgim: 'hacim eğimi', sabit: 'sabit terim' };
function gezgin(r) {
  const a = r.adres; if (!a) return null; const z = String(r.zincir).toLowerCase();
  const adr = { bsc: 'https://bscscan.com/token/', ethereum: 'https://etherscan.io/token/', base: 'https://basescan.org/token/', arbitrum: 'https://arbiscan.io/token/', solana: 'https://solscan.io/token/', linea: 'https://lineascan.build/token/', sonic: 'https://sonicscan.org/token/', tron: 'https://tronscan.org/#/token20/', sui: 'https://suiscan.xyz/mainnet/coin/' }[z];
  return adr ? adr + encodeURIComponent(a) : null;
}
function cekmeceKapat() { const c = S.cekmece; if (!c) return; for (const t of c.sayac) clearInterval(t); if (c.grafik) c.grafik.yokEt(); S.cekmece = null; S.secili = null; $('cekmece').hidden = true; bosalt($('cekmece')); history.replaceState(null, '', izYaz(S.gorunum, null)); for (const e of TR.values()) e.tr.classList.remove('secili');
  // odak, ayrıntıyı açan satıra ya da karta döner (sinyal bölümleri yeniden çizildiği için öğe data-k ile bulunur)
  if (S.gorunum === 'tarama') { const tr = c.odak && TR.get(c.odak); if (tr) tr.tr.focus(); } else if (c.acan) for (const e of $(GORUNUM_KAP[S.gorunum]).querySelectorAll('[data-k]')) if (e.dataset.k === c.acan) { e.focus({ preventScroll: true }); break; }
}
function cekmeceAc(id) {
  if (S.cekmece && S.cekmece.id === id) return; if (S.cekmece) { const o = S.cekmece; for (const t of o.sayac) clearInterval(t); if (o.grafik) o.grafik.yokEt(); }
  const kap = bosalt($('cekmece')); kap.hidden = false; S.secili = id; history.replaceState(null, '', izYaz(S.gorunum, id));
  for (const [k, e] of TR) e.tr.classList.toggle('secili', k === id);
  const acan = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
  const c = S.cekmece = { id, odak: id, acan, sayac: [], aralik: '1h', tablo: false, coin: null, canli: null, mum: null, el: {} };
  c.el.ust = h('div', { class: 'ck-ust' }); c.el.ic = h('div', { class: 'ck-ic' }); kap.append(c.el.ust, c.el.ic);
  c.el.durum = h('section', { class: 'bolum' }); c.el.grafikBolum = h('section', { class: 'bolum' }); c.el.kural = h('section', { class: 'bolum' }); c.el.canli = h('section', { class: 'bolum' }); c.el.izler = h('section', { class: 'bolum' }); c.el.liste = h('section', { class: 'bolum' }); c.el.sinyal = h('section', { class: 'bolum' }); c.el.dugme = h('div', { class: 'ck-dugmeler' });
  c.el.ic.append(c.el.dugme, c.el.durum, c.el.grafikBolum, c.el.kural, c.el.canli, c.el.izler, c.el.sinyal, c.el.liste);
  cekmeceBaslik(); grafikKur();
  const coinCek = async () => { try { const j = await (await fetch('/api/coin?id=' + id, { cache: 'no-store' })).json(); if (S.cekmece !== c || j.hata) return; c.coin = j; durumKutusu(); cekmeceGovde(); grafikVeri(); } catch (e) { /* sonraki turda */ } };
  const canliCek = async () => { if (document.hidden) return; try { const j = await (await fetch('/api/canli?id=' + id, { cache: 'no-store' })).json(); if (S.cekmece !== c) return; c.canli = j; canliCiz(); } catch (e) { /* sonraki turda */ } };
  coinCek(); canliCek(); mumCek();
  c.sayac.push(setInterval(coinCek, 20000), setInterval(canliCek, 4000));
  c.mumSayac = setInterval(mumCek, 15000); c.sayac.push(c.mumSayac);
  kap.focus?.();
}
function cekmeceBaslik() {
  const c = S.cekmece; if (!c) return; const r = S.satir.get(c.id), ust = bosalt(c.el.ust); if (!r) return;
  const izl = S.ayar.izleme.includes(c.id);
  ust.append(h('div', { class: 'kimlik' }, h('h2', {}, r.s, h('small', { text: r.ad })), h('div', { class: 'rozetler' }, h('span', { class: 'rz', text: r.zincir || '?' }), ...(Array.isArray(r.borsa) ? r.borsa : []).map((k) => h('span', { class: 'rz b', text: (BORSA_AD[k] || k).toUpperCase(), title: (BORSA_AD[k] || k) + ' borsasında da listeli' })), ...rozetler(r).filter((x) => !x.classList.contains('zincir')), r.sIs === 'acik' ? h('span', { class: 'rozet-al' }, alRozet(), 'işlemi açık') : null, r.evren ? h('span', { class: 'pl aday', text: r.sIs === 'acik' ? 'Dipte bekleyen' : 'Aday · dipte bekleyen', title: 'Tarayıcının evreninde: dibe yakın ve henüz yükselmemiş' }) : null, r.k1 ? h('span', { class: 'pl kr', text: 'K1 koşulu tutuyor' }) : null, r.armGecti ? h('span', { class: 'pl kr', text: 'AR-M eşiği üstü' }) : null)),
    h('div', { class: 'fiyat' }, h('b', { class: 'sayi', text: fiyatYaz(r.fiyat) }), h('span', { class: r.d24 > 0 ? 'art' : r.d24 < 0 ? 'eks' : '', text: yuzdeYaz(r.d24) + ' · 24 sa' }),
      farkli(r) ? h('small', { class: 'fy-iki', title: 'Bu coinde iki fiyat ayrışıyor. Üstteki, Binance Alpha liste fiyatıdır (zincir üstü işlemleri de yansıtır). Sinyal, giriş, hedef, stop ve kâr zarar Alpha emir defteri fiyatıyla hesaplanır.' }, `liste fiyatı · emir defteri ${fiyatYaz(r.defterFiyat)}`) : null),
    h('button', { class: 'dugme simge', type: 'button', 'aria-label': 'Ayrıntıyı kapat', title: 'Kapat (Esc)', onclick: cekmeceKapat }, '✕'));
  const g = gezgin(r), d = bosalt(c.el.dugme);
  d.append(h('button', { class: 'dugme', type: 'button', 'aria-pressed': izl ? 'true' : 'false', onclick: () => izlemeDegistir(c.id) }, izl ? '★ İzleniyor' : '☆ İzle'),
    r.adres ? h('a', { class: 'dugme', href: `https://www.binance.com/tr/alpha/${encodeURIComponent(String(r.zincir).toLowerCase())}/${encodeURIComponent(r.adres)}`, target: '_blank', rel: 'noopener noreferrer' }, 'Binance Alpha’da aç') : null,
    g ? h('a', { class: 'dugme', href: g, target: '_blank', rel: 'noopener noreferrer' }, 'Zincir gezgini') : null,
    r.adres ? h('a', { class: 'dugme', href: 'https://dexscreener.com/search?q=' + encodeURIComponent(r.adres), target: '_blank', rel: 'noopener noreferrer' }, 'DexScreener') : null,
    r.adres ? h('button', { class: 'dugme', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(r.adres); bildirim('Sözleşme adresi kopyalandı'); } catch (e) { bildirim('Kopyalanamadı: ' + r.adres, 9000); } } }, 'Sözleşmeyi kopyala') : null);
}
function cekmeceCanli() { const c = S.cekmece; if (!c) return; cekmeceBaslik(); durumKutusu(); }
/** Ayrıntının en üstündeki "Sinyal durumu": bu coinde açık bir AL işlemi var mı, varsa giriş · şimdi · hedef · stop; yoksa son sinyal ve adaylık */
function durumKutusu() {
  const c = S.cekmece; if (!c || !c.coin) return; const j = c.coin, r = S.satir.get(c.id) || j.satir, kap = c.el.durum; if (!r) return;
  const m = S.veri ? S.veri.meta : null, isl = m ? m.kural.islem : ISLEM_BOS, ufuk = (m ? m.kural.ufukGun : 14) * 24, gun = m ? m.kural.sinyalGun : 45, son = j.sinyal.length ? j.sinyal[j.sinyal.length - 1] : null, su = simdi();
  const imza = JSON.stringify([son && [sinyalAnahtar(son), son.is, yuzdeYaz(canliGetiri(son, r)), son.tepe, son.dip], r.evren, r.k1Kosul, j.mumYok, r.mumEski, !!j.izler, r.ince, j.suzgec, Math.floor(su / 60), BOLUM.kalite.imza()]); if (kap.dataset.imza === imza) return; kap.dataset.imza = imza;
  bosalt(kap).append(h('h3', {}, 'Sinyal durumu', h('small', { text: 'bu tarayıcı yalnız AL sinyali üretir' })));
  const dz = (et, dg, alt, sinif) => h('div', { class: 'dz ' + (sinif || '') }, h('span', { class: 'et', text: et }), h('span', { class: 'dg', text: dg }), h('span', { class: 'alt', text: alt || '' }));
  const SZ = j.suzgec || {}, suzNot = () => [
    SZ.ince && r.ince ? h('p', { class: 'not sari', text: `HACİMSİZ: olağan günlük hacim şu an ${usdYaz(SZ.likit)} (eşik ${usdYaz(SZ.inceUsd)}). Süzgeç açıkken bu coine yeni AL sinyali verilmez ve coin aday sayılmaz.` + (son && son.likit >= SZ.inceUsd ? ` Son AL sinyali verildiği anda olağan hacim ${usdYaz(son.likit)} idi, yani eşiğin üstündeydi; o sinyal bu yüzden görünür.` : '') }) : null,
    SZ.gizlenen > 0 ? h('p', { class: 'not', text: `Süzgeç bu coinin son ${gun} gündeki ${SZ.gizlenen} sinyalini gizliyor (sinyal anında hacimsizdi ya da coin büyük bir borsada listeli değil). Görmek için üstteki "Evren" düğmesiyle süzgeci kapat.` }) : null];
  if (j.mumYok || r.mumEski) { kap.append(h('div', { class: 'sk yok' }, h('b', { text: 'Bu coinde sinyal hesaplanmaz' }), h('p', { text: r.mumEski ? 'Alpha emir defteri kapalı; güncel mum yok.' : 'Alpha emir defteri mumu yok (hisse tokenı ya da yalnız zincir üstü).' }))); return; }
  if (son && acikMi(son)) {
    const D = duzeyler(son, isl), cv = canliGetiri(son, r), sv = sonuc(son, r, isl.maliyet);
    kap.append(h('div', { class: 'sk acik' },
      h('div', { class: 'sk-ust' }, alRozet('buyuk'), h('div', {}, h('b', { text: 'AL işlemi açık' }), h('p', { text: `AL sinyali ${onceMetni(su - kapanisAni(son))} önce verildi (${gunSaatMetni(kapanisAni(son))} kapanışı) · neden: ${BOLUM.neden(son)}` })), BOLUM.durumRozet(son, true)),
      BOLUM.kalite.satir(son),
      h('div', { class: 'kt-duzey' }, dz('Girişten beri', yuzdeYaz(cv), 'şimdi ' + fiyatYaz(BOLUM.simdiFiyat(son, r)), 'ana ' + (cv > 0 ? 'art' : cv < 0 ? 'eks' : '')), dz('Giriş', fiyatYaz(D.giris), 'AL fiyatı'), dz('Hedef', fiyatYaz(D.hedef), duzeyYuzde(isl.hedef), 'hedef'), dz('Stop', fiyatYaz(D.stop), duzeyYuzde(isl.stop), 'stop'), dz('Kalan süre', sureMetni(kalanSaat(son, ufuk)), '14 günlük süreden')),
      h('div', { class: 'kt-menzil' }, h('span', { class: 'uc', text: 'stop' }), BOLUM.menzil(son, sv), h('span', { class: 'uc', text: 'hedef' })),
      son.likit < 10000 ? h('p', { class: 'not sari', text: `İNCE: sinyal anında olağan günlük hacim ${usdYaz(son.likit)}. Bu fiyatlardan alım satım yapılamayabilir.` }) : null,
      farkli(r) ? h('p', { class: 'not sari', text: `FİYAT FARKI: bu coinin iki fiyatı var. Liste fiyatı ${fiyatYaz(r.fiyat)}, emir defteri fiyatı ${fiyatYaz(r.defterFiyat)} (fark ${yuzdeYaz(r.fark)}). Buradaki giriş, hedef, stop ve "girişten beri" emir defteri fiyatıyla hesaplanır; yukarıdaki büyük fiyat liste fiyatıdır.` }) : null));
    kap.append(...suzNot().filter(Boolean)); return;
  }
  const iz = j.izler, k1 = r.k1Kosul || 0, aday = !!r.evren;
  // aday coinde: şimdi K1 sinyali verse hangi kalite grubuna gireceği (coinin bugünkü olağan hacmiyle)
  const adayKalite = aday && Number.isFinite(r.medHacim) ? BOLUM.kalite.bul('AR-K1', r.medHacim) : null;
  kap.append(h('div', { class: 'sk' },
    h('div', { class: 'sk-ust' }, h('div', {}, h('b', { text: 'Şu an açık AL işlemi yok' }),
      h('p', {}, son ? ['Son AL sinyali ', gunSaatMetni(kapanisAni(son)), ' kapanışında verildi: ', BOLUM.durumRozet(son), son.E === undefined || son.E === null ? null : ` (sonuç ${yuzdeYaz(son.E)}, ${sureMetni(son.isSaat)} sürdü). Ayrıntısı aşağıda, "Sinyal geçmişi"nde.`] : `Son ${gun} günde bu coin AL sinyali vermedi.`))),
    adayKalite ? kaliteSatiri(adayKalite, BOLUM.kalite.gun(), r.medHacim < BANTLAR[0], 'Şimdi AL verse kalitesi') : son ? BOLUM.kalite.satir(son) : null,
    !iz ? h('p', { class: 'soluk', text: 'Mumlar iniyor; adaylık birazdan hesaplanacak.' })
      : aday ? h('p', {}, h('span', { class: 'pl aday', text: 'Aday' }), ` Dipte bekliyor. K1 kuralının iki koşulundan ${(k1 & 1 ? 1 : 0) + (k1 & 2 ? 1 : 0)} tanesi tutuyor: fiyat koşulu ${k1 & 1 ? 'tutuyor' : 'tutmuyor'} (zirveye oran ${oranYaz(iz.tepe90)}), hacim koşulu ${k1 & 2 ? 'tutuyor' : 'tutmuyor'} (olağanın ${katYaz(iz.vk72)} katı). İkisi de tutup saatlik mum kapanınca AL sinyali oluşur${son ? '; aynı kuraldan 7 gün içinde yeniden sinyal verilmez' : ''}.`)
        : h('p', { class: 'soluk', text: SZ.ince && r.ince ? 'Aday değil: hacimsiz coin (aşağıdaki not).' : 'Aday değil: "dipte bekleyen" evreninin dışında. Koşulların dökümü aşağıda, "Kural denetimi"nde.' })), ...suzNot().filter(Boolean));
}
function grafikKur() {
  const c = S.cekmece, b = c.el.grafikBolum; bosalt(b);
  c.el.ipucu = h('div', { class: 'gr-ipucu', 'aria-live': 'off' }); c.el.grKap = h('div', { class: 'gr-kap' }); c.el.grTablo = h('div', { class: 'gr-tablo', hidden: true }); c.el.grNot = h('p', { class: 'gr-not' });
  c.el.aralik = h('div', { class: 'aralik', role: 'group', 'aria-label': 'Mum aralığı' }, ARALIKLAR.map(([k, ad]) => h('button', { type: 'button', 'aria-pressed': k === c.aralik ? 'true' : 'false', onclick: () => { c.aralik = k; for (const x of c.el.aralik.children) x.setAttribute('aria-pressed', x.textContent === ad ? 'true' : 'false'); c.mum = null; clearInterval(c.mumSayac); c.mumSayac = setInterval(mumCek, ARALIKLAR.find((a) => a[0] === k)[3]); c.sayac.push(c.mumSayac); mumCek(); } }, ad)));
  c.el.tabloDugme = h('button', { class: 'dugme', type: 'button', 'aria-pressed': 'false', onclick: () => { c.tablo = !c.tablo; c.el.tabloDugme.setAttribute('aria-pressed', c.tablo ? 'true' : 'false'); c.el.grKap.hidden = c.tablo; c.el.grTablo.hidden = !c.tablo; grafikVeri(); } }, 'Tablo olarak göster');
  b.append(h('h3', {}, 'Fiyat ve hacim', h('small', { text: 'fare tekerleği: yakınlaş · sürükle: kaydır · çift tık: sıfırla' })), h('div', { class: 'gr-ust' }, c.el.aralik, c.el.tabloDugme), c.el.ipucu, c.el.grKap, c.el.grTablo, c.el.grNot);
  c.grafik = new MumGrafik(c.el.grKap, c.el.ipucu);
}
async function mumCek() {
  const c = S.cekmece; if (!c || document.hidden) return; const aralik = c.aralik;
  try { const j = await (await fetch(`/api/mum?id=${c.id}&aralik=${aralik}&adet=600`, { cache: 'no-store' })).json(); if (S.cekmece !== c || c.aralik !== aralik) return; c.mum = j; grafikVeri(); } catch (e) { /* sonraki turda */ }
}
function grafikVeri() {
  const c = S.cekmece; if (!c || !c.mum) return; const j = c.mum, M = [...(j.mum || [])]; if (j.acik) M.push(j.acik);
  // açık bir AL işlemi varsa onun düzeyleri (giriş, hedef, stop); yoksa tarayıcının baktığı düzeyler (zirve, K1 sınırı, dip) çizilir
  const iz = c.coin && c.coin.izler, sonS = c.coin && c.coin.sinyal.length ? c.coin.sinyal[c.coin.sinyal.length - 1] : null, acikS = sonS && acikMi(sonS) ? sonS : null, isl = S.veri ? S.veri.meta.kural.islem : ISLEM_BOS, DZ = acikS ? duzeyler(acikS, isl) : null;
  const cizgiler = DZ ? [{ ad: `Hedef (${duzeyYuzde(isl.hedef)})`, deger: DZ.hedef }, { ad: 'AL girişi', deger: DZ.giris }, { ad: `Stop (${duzeyYuzde(isl.stop)})`, deger: DZ.stop }] : iz ? [{ ad: '90 g zirve', deger: iz.y90 }, { ad: 'K1 sınırı (zirvenin %25’i)', deger: 0.25 * iz.y90 }, { ad: '30 g dip', deger: iz.d30 }] : [];
  const isaretler = c.coin ? c.coin.sinyal.map((s) => ({ t: s.t, ad: 'AL' })) : [], sn = ARALIKLAR.find((a) => a[0] === c.aralik)[2];
  c.grafik.bosMetin = j.yok ? 'Bu coinin Alpha emir defteri mumu yok' : j.hata ? 'Mumlar alınamadı: ' + j.hata : 'Bu aralıkta mum yok';
  c.grafik.veri(M, { aralik: sn, cizgiler, isaretler, yarim: !!j.acik, koru: true });
  c.el.grNot.textContent = j.yok ? '' : `${j.parite || ''} paritesi · emir defteri işlemleri · ${M.length} mum · zaman yerel saatle. Kesikli çizgiler ${DZ ? 'açık AL işleminin giriş, hedef ve stop düzeyleridir' : 'tarayıcının izlerindeki düzeylerdir'}; yeşil üçgenler son ${S.veri ? S.veri.meta.kural.sinyalGun : 45} günün AL sinyalleridir.`;
  if (c.tablo) {
    const govde = h('tbody'); for (const m of M.slice(-120).reverse()) { const d = m[1] > 0 ? m[4] / m[1] - 1 : null; govde.append(h('tr', {}, h('td', { text: gunSaatMetni(m[0]) }), h('td', { text: fiyatYaz(m[1]) }), h('td', { text: fiyatYaz(m[2]) }), h('td', { text: fiyatYaz(m[3]) }), h('td', { text: fiyatYaz(m[4]) }), h('td', { class: d > 0 ? 'art' : d < 0 ? 'eks' : '', text: yuzdeYaz(d) }), h('td', { text: usdYaz(m[5]) }), h('td', { text: sayiYaz(m[6]) }))); }
    bosalt(c.el.grTablo).append(h('table', { class: 'kucuk' }, h('thead', {}, h('tr', {}, ['Zaman', 'Açılış', 'Yüksek', 'Düşük', 'Kapanış', 'Değişim', 'Hacim', 'İşlem'].map((x) => h('th', { text: x })))), govde));
  }
}
const oz = (et, dg, ipucu, sinif) => h('div', { class: 'oz', title: ipucu || null }, h('div', { class: 'et', text: et }), h('div', { class: 'dg ' + (sinif || ''), text: dg }));
const ozK = (r, k) => { const c = KOLON[k], v = r[k]; return oz(c.ad, hucreYaz(c, r), c.uzun + '\n' + c.tanim, (c.tip === 'yuzde' || c.tip === 'fon') && typeof v === 'number' ? (v > 0 ? 'art' : v < 0 ? 'eks' : '') : ''); };
function cekmeceGovde() {
  const c = S.cekmece, j = c.coin, r = S.satir.get(c.id) || j.satir; if (!j || !r) return;
  // ── kural denetimi ──
  const K = bosalt(c.el.kural); K.append(h('h3', {}, 'Kural denetimi', h('small', { text: r.mumT ? `${dakikaMetni(r.mumT + 3600)} kapanışına göre (${utcSaat(r.mumT + 3600)} UTC)` : '' })));
  if (j.mumYok || r.mumEski) K.append(h('p', { class: 'not', text: r.mumEski ? 'Bu coinin Alpha emir defteri kapalı; son mum ' + tarihMetni(r.mumT) + ' tarihli. Kurallar güncel mum olmadan hesaplanmaz. Fiyat ve liste bilgileri canlıdır.' : 'Bu coinin Alpha emir defteri mumu yok (hisse tokenı ya da yalnız zincir üstü). Kurallar hesaplanamaz; fiyat ve liste bilgileri canlıdır.' }));
  else if (!j.izler) K.append(h('p', { class: 'not', text: 'Mumlar iniyor; izler birazdan hesaplanacak.' }));
  else {
    const iz = j.izler, ek = iz.evrenKosul, im = (b) => h('span', { class: b == null ? 'im-yok' : b ? 'im-ok' : 'im-hayir', 'aria-label': b == null ? 'bilinmiyor' : b ? 'sağlanıyor' : 'sağlanmıyor', text: b == null ? '–' : b ? '✓' : '✗' }), olc = (v, f) => (typeof v === 'number' ? f(v) : null);
    const kosul = (b, ad, dg, es) => h('div', { class: 'kosul' }, im(b), h('span', { text: ad }), h('span', { class: 'dg', text: dg }), h('span', { class: 'es', text: es }));
    K.append(h('div', { class: 'kural' }, h('div', { class: 'kb' }, 'Evren: dipte bekleyen', h('span', { class: 'dr ' + (j.evren ? 'art' : 'soluk'), text: j.evren ? 'evrende' : 'evren dışı' })),
      kosul(ek.mum, 'En az 30 günlük mum', sayiYaz(iz.mumSay) + ' mum', '≥ 721'), kosul(ek.yas, 'Listelemeden bu yana', gunYaz(iz.yas), '≥ 14 g'), kosul(ek.hacim, 'Olağan günlük hacim ve işlem', usdYaz(iz.medHacim), '> 0'),
      kosul(ek.dip, 'Kapanış ÷ 30 günlük dip', katYaz(iz.dip30), '≤ ×1,25'), kosul(ek.r72, '72 saatlik getiri', yuzdeYaz(iz.r72), '≤ +%15')));
    for (const kr of j.kural) {
      const kutu = h('div', { class: 'kural' });
      if (kr.tip === 'esik') {
        const k1Evrensiz = !j.evren;
        kutu.append(h('div', { class: 'kb' }, 'K1 · Uyanan Alpha', h('span', { class: 'dr ' + (kr.gecti ? 'art' : 'soluk'), text: kr.gecti ? 'sağlanıyor' : k1Evrensiz ? 'evren dışı' : 'sağlanmıyor' })),
          kosul(olc(iz.tepe90, (v) => v <= 0.25), 'Kapanış ÷ 90 günlük zirve', oranYaz(iz.tepe90), '≤ %25'), kosul(olc(iz.vk72, (v) => v >= 1.5), '72 saatlik hacim ÷ olağan', katYaz(iz.vk72), '≥ ×1,5'));
        if (k1Evrensiz && olc(iz.tepe90, (v) => v <= 0.25) && olc(iz.vk72, (v) => v >= 1.5)) kutu.append(h('p', { class: 'not', style: 'margin:8px 10px', text: 'İki koşul da tutuyor, ama coin evrende olmadığı için kural sinyal vermez.' }));
      } else {
        kutu.append(h('div', { class: 'kb' }, 'AR-M · model puanı', h('span', { class: 'dr ' + (kr.gecti ? 'art' : 'soluk'), text: kr.p == null ? `${j.evren ? 'hesaplanamadı' : 'evren dışı'} · eşik ${zYaz(kr.esik)}` : `${zYaz(kr.p)} · eşik ${zYaz(kr.esik)}` })));
        if (kr.dokum) {
          const D = kr.dokum.filter((d) => d.ad !== 'sabit').sort((a, b) => Math.abs(b.katki) - Math.abs(a.katki)), enb = Math.max(0.05, ...D.map((d) => Math.abs(d.katki))), dok = h('div', { class: 'dokum' });
          for (const d of D.slice(0, 12)) dok.append(h('div', { class: 'dk', title: `${d.ad}: ham değer ${d.deger == null ? 'yok' : d.deger.toPrecision(4)}, ölçekli ${d.z.toFixed(2)}, katkı ${d.katki.toFixed(3)}${d.bos ? ' (eksik: ortalama sayıldı)' : ''}` }, h('span', { class: 'ad', text: IZ_AD[d.ad] || d.ad }), h('span', { class: 'cb', 'aria-hidden': 'true' }, h('i', { class: d.katki < 0 ? 'n' : '', style: `width:${(50 * Math.abs(d.katki) / enb).toFixed(1)}%` })), h('span', { class: 'dg', text: zYaz(d.katki) })));
          const sabit = kr.dokum.find((d) => d.ad === 'sabit'), kalan = D.slice(12).reduce((s, d) => s + d.katki, 0);
          kutu.append(h('div', { class: 'lejant' }, h('span', {}, h('i'), 'puanı artırıyor'), h('span', {}, h('i', { class: 'n' }), 'puanı azaltıyor'), h('span', { text: `sabit ${zYaz(sabit.katki)} · öteki ${D.length - 12 > 0 ? D.length - 12 : 0} iz ${zYaz(kalan)}` })), dok);
        }
      }
      K.append(kutu);
    }
    if (farkli(r)) K.append(h('p', { class: 'not sari', style: 'margin-top:8px', text: `Liste fiyatı ${fiyatYaz(r.fiyat)}, emir defterindeki son fiyat ${fiyatYaz(r.defterFiyat)}: fark ${yuzdeYaz(r.fark)}. Bu coinin emir defteri seyrek işlem görüyor. Kurallar emir defteri mumlarıyla hesaplanır; buradaki sinyal fiyatı piyasada bulunabilen fiyat olmayabilir.` }));
    const notlar = [];
    if (!j.gecmis.tam) notlar.push('Geçmiş henüz listelemeye kadar inmedi: "önceki pompa" izleri ve AR-M puanı eksik geçmişle hesaplandı.');
    if (r.parite && r.parite !== 'USDT') notlar.push(`Mumlar ${r.parite} paritesinden. Kurallar USDT paritesinde sınandı.`);
    if (r.vadeli === 1) notlar.push('Bu coinin vadeli kontratı var. Gölge defterin evreni vadelisi olmayan coinlerdir; araştırmada vadelisi olan Alpha coinlerinde kâr kanıtı çıkmadı.');
    if (!j.baglam.btc) notlar.push('BTC bağlamı yok: AR-M’in iki BTC izi depodaki varsayılanla (0 ve 1) hesaplandı.');
    notlar.push('Alpha ısısı ve dipteki coin payı panelde bütün coinlerin Alpha mumlarından hesaplanır (araştırmada vadelisi olanlar için vadeli mumları kullanıldı); AR-M puanı bu yüzden yaklaşıktır. K1 birebirdir.');
    K.append(h('p', { class: 'not', style: 'margin-top:8px', text: notlar.join(' ') }));
  }
  // ── izler ──
  const I = bosalt(c.el.izler);
  if (j.izler && !r.mumEski) {
    I.append(h('h3', {}, 'İzler', h('small', { text: 'son kapanan saat ve canlı değerler; ayrıntı için üzerine gelin' })));
    const grup = (ad, anahtarlar) => [h('h3', { style: 'margin:10px 0 6px', text: ad }), h('div', { class: 'izgara2' }, anahtarlar.filter((k) => KOLON[k]).map((k) => ozK(r, k)))];
    I.append(...grup('Fiyat', ['fiyat', 'defterFiyat', 'fark', 'dk1', 'dk5', 'dk15', 'dk60', 'saatIci', 'r1', 'r3', 'd24', 'r24', 'r72', 'r7g', 'r30', 'konum24']), ...grup('Hacim', ['hacim24', 'islem24', 'islemBoy24', 'ivme5', 'hacim5', 'islemIvme5', 'hiz', 'vk1', 'vk3', 'vk24', 'vk72', 'vk7g', 'nk72', 'szKat', 'vz72', 'nz72', 'medHacim', 'mhacim24', 'sessiz', 'hacimEgim', 'hl', 'hm']), ...grup('Konum', ['zirveOran', 'tepe90', 'dipOran', 'dip30', 'dar7g', 'sik', 'tabanSaat', 'yukDip', 'oyn']));
    I.append(h('h3', { style: 'margin:10px 0 6px', text: 'Geçmiş ve bağlam' }), h('div', { class: 'izgara2' }, ozK(r, 'oncekiPompa'), ozK(r, 'sonPompaGun'), oz('Son pompa başlangıcı', j.izler.sonPompaT ? tarihMetni(j.izler.sonPompaT) : 'yok', 'Kapanışın 14 günlük dibin 2 katına ilk kez çıktığı son an'), oz('90 günlük zirve', fiyatYaz(j.izler.y90), 'Son 2160 saatin en yüksek fiyatı'), oz('30 günlük dip', fiyatYaz(j.izler.d30), 'Son 720 saatin en düşük fiyatı'), oz('Alpha ısısı', sayiYaz(j.izler.alphaIsi), 'Son 7 günde başka Alpha coinlerinde başlayan pompa sayısı'), oz('Dipteki coin payı', oranYaz(j.izler.piyasaDip), 'Kapanışı 30 günlük dibinin en çok %5 üstünde olan Alpha coinlerinin payı'), oz('BTC 72 sa', yuzdeYaz(j.izler.btc72), 'BTCUSDT vadeli 72 saatlik getiri (vadeli bağlam açıksa)'), oz('BTC ÷ 30 g zirve', oranYaz(j.izler.btcTepe30), 'BTC kapanışı ÷ 30 günlük en yüksek (vadeli bağlam açıksa)')));
  }
  // ── sinyal geçmişi ──
  const G = bosalt(c.el.sinyal);
  if (j.sinyal.length) {
    const govde = h('tbody'), mly = S.veri ? S.veri.meta.kural.islem.maliyet : 0.003;
    for (const s of [...j.sinyal].reverse()) { const cv = canliGetiri(s, r), sv = sonuc(s, r, mly); govde.append(h('tr', {}, h('td', {}, h('span', { class: 'gc-coin' }, alRozet(), BOLUM.kuralRozet(s))), h('td', { text: gunSaatMetni(s.t + 3600) }), h('td', {}, fiyatYaz(s.c), BOLUM.duzeyMetni(s)), h('td', {}, BOLUM.durumRozet(s)), h('td', { class: 'guclu ' + (sv > 0 ? 'art' : sv < 0 ? 'eks' : ''), text: yuzdeYaz(sv) }), h('td', { class: cv > 0 ? 'art' : cv < 0 ? 'eks' : '', text: yuzdeYaz(cv) }), h('td', { text: yuzdeYaz(s.tepe - 1) }), h('td', { text: yuzdeYaz(s.dip - 1) }), h('td', { class: 'orta' }, BOLUM.menzil(s, sv)))); }
    G.append(h('h3', {}, 'Sinyal geçmişi', h('small', { text: `son ${S.veri ? S.veri.meta.kural.sinyalGun : 45} günün AL sinyalleri · kural başına 7 gün soğuma · kâğıt işlem: +%100 hedef, −%30 stop, 14 gün` })), h('div', { class: 'gr-tablo' }, h('table', { class: 'kucuk' }, h('thead', {}, h('tr', {}, [['Sinyal', 'Yön (AL) ve sinyali veren kural'], ['Zaman', 'Sinyal mumunun kapanışı'], ['Giriş fiyatı', 'AL fiyatı: sinyal mumunun emir defterindeki kapanışı; altında hedef ve stop fiyatı'], ['Durum', 'Kâğıt işlemin durumu'], ['Sonuç', 'Kâğıt işlemin sonucu (%0,3 maliyet düşülmüş); açık işlemde şu anki değer'], ['Şimdi', 'Emir defterindeki son fiyat ÷ giriş − 1'], ['En yüksek', 'Sinyalden sonra 14 gün içinde görülen en yüksek ÷ giriş − 1'], ['En düşük', 'Sinyalden sonra 14 gün içinde görülen en düşük ÷ giriş − 1'], ['Stop · hedef arası', 'Sol uç stop, sağ uç hedef; gri bant görülen aralık, nokta sonuç']].map(([x, ip]) => h('th', { text: x, title: ip || null })))), govde)));
  }
  // ── liste bilgileri ──
  const L = j.liste, B = bosalt(c.el.liste), P = j.pariteler || {};
  B.append(h('h3', { text: 'Liste bilgileri' }), h('div', { class: 'izgara2' }, ozK(r, 'likidite'), ozK(r, 'mcap'), ozK(r, 'fdv'), ozK(r, 'dolasim'), ozK(r, 'sahip'), ozK(r, 'lm'), ozK(r, 'yas'), oz('Listelenme', L.bas ? gunSaatMetni(L.bas) : BOS), oz('Toplam arz', sayiYaz(L.toplamArz)), oz('Dolaşımdaki arz', sayiYaz(L.dolasimArz)), oz('24 sa en yüksek', fiyatYaz(L.yuksek24)), oz('24 sa en düşük', fiyatYaz(L.dusuk24)), ozK(r, 'carpan'), oz('Airdrop / TGE', (L.airdrop ? 'airdrop ' : '') + (L.tge ? 'TGE' : '') || 'yok', 'Binance Alpha etkinlik işaretleri'), oz('Borsada listeli', L.cex ? 'evet' + (L.cexAd ? ' (' + L.cexAd + ')' : '') : 'hayır', 'Binance borsasında (spot) listelendi işareti'), oz('Pariteler', ['USDT', 'USDC', 'U'].filter((q) => P[q]).map((q) => q + (P[q] === 'TRADING' ? '' : ' (kapalı)')).join(' · ') || 'yok', 'Alpha emir defterindeki işlem çiftleri'),
    oz('Borsalar', Array.isArray(r.borsa) && r.borsa.length ? r.borsa.map((k) => BORSA_AD[k] || k).join(' · ') : 'listeli değil', 'Alpha dışında işlem gördüğü büyük borsalar (Binance, OKX, Bybit)' + ((j.borsa || []).length ? ':\n' + j.borsa.map((e) => `${BORSA_AD[e.kod] || e.kod} ${e.tur === 'spot' ? 'spot' : e.tur === 'vadeli' ? 'vadeli' : 'listesi'}${e.fiyat ? ' · fiyat ' + fiyatYaz(e.fiyat) : ''}${e.hacim ? ' · 24 sa hacim ' + usdYaz(e.hacim) : ''}`).join('\n') : '')), r.bHacim ? ozK(r, 'bHacim') : null,
    j.vadeli && !j.vadeli.yok ? oz('Vadeli kontrat', j.vadeli.sembol + (j.vadeli.durum === 'TRADING' ? '' : ' (' + j.vadeli.durum + ')')) : oz('Vadeli kontrat', j.vadeli ? 'yok' : 'bilinmiyor', 'Vadeli ucu bu konumdan kapalıysa bilinmez'),
    j.vadeli && j.vadeli.fon !== undefined ? oz('Fonlama', fonYaz(j.vadeli.fon), 'Son fonlama oranı', j.vadeli.fon > 0 ? 'art' : j.vadeli.fon < 0 ? 'eks' : '') : null, j.vadeli && j.vadeli.hacim24 ? oz('Vadeli 24 sa hacim', usdYaz(j.vadeli.hacim24)) : null,
    oz('Mum geçmişi', j.gecmis ? `${sayiYaz(j.gecmis.mumSay)} mum · ${j.gecmis.tam ? 'tam' : 'iniyor'}` : 'yok', j.gecmis ? `İlk mum ${tarihMetni(j.gecmis.ilkT)}, son mum ${gunSaatMetni(j.gecmis.sonT)}` : '')),
    L.adres ? h('p', { class: 'not', style: 'margin-top:8px' }, 'Sözleşme: ', h('span', { class: 'adres', text: L.adres }), ' · Alpha kimliği: ', h('span', { class: 'adres', text: L.id })) : null);
  canliCiz();
}
function canliCiz() {
  const c = S.cekmece; if (!c) return; const j = c.canli, B = bosalt(c.el.canli); if (!j || j.yok) return;
  B.append(h('h3', {}, 'Alpha emir defteri', h('small', { text: `${j.parite} paritesi · 4 saniyede bir yenilenir` })));
  if (!j.ozet && !j.tahta && !j.islemler) { B.append(h('p', { class: 'not', text: 'Emir defteri bilgisi alınamadı' + (j.hata ? ': ' + j.hata : '') + '.' })); return; }
  const o = j.ozet || {}, t = j.tahta || {};
  const sol = h('div', { class: 'izgara2' }, oz('Son işlem', fiyatYaz(o.son)), oz('En iyi alış', fiyatYaz(t.alis), t.alisAdet ? 'Adet: ' + sayiYaz(t.alisAdet) : ''), oz('En iyi satış', fiyatYaz(t.satis), t.satisAdet ? 'Adet: ' + sayiYaz(t.satisAdet) : ''), oz('Makas', oranYaz(t.makas), '(satış − alış) ÷ orta fiyat'), oz('24 sa parite hacmi', usdYaz(o.hacim), 'Bu paritedeki emir defteri hacmi; listedeki toplam hacimden küçüktür'), oz('24 sa işlem', sayiYaz(o.islem)), oz('24 sa değişim', yuzdeYaz(o.degisim), '', o.degisim > 0 ? 'art' : o.degisim < 0 ? 'eks' : ''), oz('Ağırlıklı ort. fiyat', fiyatYaz(o.ortFiyat)));
  const govde = h('tbody'); for (const x of (j.islemler || []).slice(0, 30)) govde.append(h('tr', {}, h('td', { text: new Date(x.t).toLocaleTimeString('tr-TR') }), h('td', { text: fiyatYaz(x.fiyat) }), h('td', { text: usdYaz(x.usd) })));
  const sag = h('div', { class: 'gr-tablo', style: 'max-height:232px' }, h('table', { class: 'kucuk' }, h('thead', {}, h('tr', {}, h('th', { text: 'Son işlemler' }), h('th', { text: 'Fiyat' }), h('th', { text: 'Tutar' }))), govde));
  B.append(h('div', { class: 'iki' }, sol, sag));
}

// ───────────────────────────── pencereler ─────────────────────────────
function pencereAc(baslik, ic, alt, dar) {
  const p = bosalt($('pencere')); p.className = dar ? 'dar' : '';
  p.append(h('div', { class: 'pencere-ust' }, h('h2', { id: 'pencereBaslik', text: baslik }), h('button', { class: 'dugme simge', type: 'button', 'aria-label': 'Kapat', onclick: () => p.close() }, '✕')), h('div', { class: 'pencere-ic' }, ic));
  if (alt) p.append(h('div', { class: 'pencere-alt' }, alt));
  if (!p.open) p.showModal(); return p;
}
function sozlukAc() {
  const m = S.veri ? S.veri.meta : null, kay = { liste: 'Binance Alpha listesi (canlı)', anlik: 'panelin anlık görüntü geçmişi', yarim: 'içinde bulunulan saat (canlı)', mum: 'son kapanan saatlik mum', kural: 'kural', vadeli: 'vadeli ucu', borsa: 'borsa listeleri (Binance, OKX, Bybit)' };
  const ic = [
    h('section', {}, h('h3', { text: 'Sinyal nasıl okunur' }), h('ul', {},
      h('li', {}, h('strong', {}, alRozet(), ' = alım sinyali. '), 'Bu panel yalnız AL (alım) yönünde sinyal üretir: dibe yakın bekleyen bir coinde hacim uyandığında fiyatın yükselmesi beklenir. SAT (açığa satış) sinyali yoktur. Yeşil "AL" rozeti her sinyalin yanında durur.'),
      h('li', {}, h('strong', { text: 'Giriş, hedef, stop: ' }), 'giriş fiyatı sinyal saatinin kapanış fiyatıdır. Hedef, girişin 2 katıdır (+%100): fiyat oraya çıkarsa işlem kârla kapanır. Stop, girişin %30 altıdır: fiyat oraya inerse işlem zararla kapanır. 14 günde ikisi de olmazsa süre dolar ve son fiyattan çıkılır.'),
      h('li', {}, h('strong', { text: 'Durum imleri: ' }), bicimSvg('hedef'), ' hedefe ulaştı · ', bicimSvg('stop'), ' stop oldu · ', bicimSvg('sure'), ' süre doldu · ', bicimSvg('acik'), ' açık (işlem sürüyor). İmlerde yukarı ya da aşağı ok kullanılmaz; ok yön sanılabilir.'),
      h('li', {}, h('strong', { text: 'Kalite: ' }), h('span', { class: 'kl kl-iyi' }, kaliteImi('iyi')), ' iyi · ', h('span', { class: 'kl kl-orta' }, kaliteImi('orta')), ' orta · ', h('span', { class: 'kl kl-zayif' }, kaliteImi('zayif')), ' zayıf · ', h('span', { class: 'kl kl-az' }, kaliteImi('az')), ` veri az. Bir sinyalin kalitesi uydurma bir puan değildir: ona benzeyen (aynı kural, sinyal anında aynı olağan hacim grubu) sinyallerin son ${m && m.kalite ? m.kalite.gun : 120} günde kâğıt üstünde nasıl sonuçlandığıdır. Yanında benzer işlem sayısı, hedef oranı (hedefe ulaşanların payı) ve ortalama sonuç yazar. İyi: ortalama artıda ve güven aralığı sıfırın üstünde. Orta: ortalama artıda ama fark şansla da açıklanabilir. Zayıf: ortalama sıfır ya da eksi. Veri az: ${m && m.kalite ? m.kalite.enAz : 20} sonuçlanmış işlemden az. Grupta yeterli işlem yoksa önce kuralın, sonra bütün kuralların aynı yandaki (hacmi 10 bin $ üstü ya da altı) sinyallerine bakılır; hacimli bir sinyale hacimsiz coinlerin sonucuyla derece verilmez. Geçmişin sonucu geleceği garanti etmez. Bütün gruplar Özet bölümündeki "Sinyal kalitesi" tablosundadır.`),
      h('li', {}, h('strong', { text: 'Aday: ' }), 'henüz sinyal vermemiş ama "dipte bekleyen" evrenindeki coin. Yanındaki "K1 1/2" K1 kuralının iki koşulundan (fiyat ve hacim) kaçının tuttuğunu gösterir; ikisi de tutup saatlik mum kapanınca AL sinyali oluşur.'),
      h('li', {}, h('strong', { text: 'Çubuk (stop · hedef arası): ' }), 'sol uç stop, sağ uç hedef, uzun dikey çizgi giriş fiyatı, nokta şimdiki yer; gri bant sinyalden beri görülen en düşük ve en yüksek arasıdır.'),
      h('li', {}, h('strong', { text: 'Kurallar: ' }), 'K1 (Uyanan Alpha): dipte bekleyen coinde hacim uyandı. AR-M (puan modeli): hacim, fiyat ve konum izlerinden hesaplanan puan eşiği aştı. İkisi de deneme aşamasındadır (mühürlenmemiş öneri).'),
      h('li', {}, h('strong', { text: 'Evren (üstteki düğme): ' }), 'panelin taradığı coinler. "Borsada listeli" açıkken yalnız Binance (spot ya da vadeli), OKX ya da Bybit\'te de işlem gören coinler taranır; ötekiler hiçbir bölümde görünmez. Ayrıca olağan günlük hacmi 10 bin doların altındaki (hacimsiz) coine AL sinyali verilmez ve böyle coin aday sayılmaz. OKX ve Bybit eşleşmesi ad ve fiyatla yapılır (fiyatlar %20 içinde tutmalı). Borsa listesi bugünkü duruma göredir; geçmiş sinyaller de bugünkü listeyle süzülür. Düğmeye tıklayınca süzgeç kapanır ve bütün Alpha coinleri görünür. Süzgeç kuralları değiştirmez: kuralın ürettiği sinyallerden hangilerinin gösterileceğini seçer.'),
      h('li', {}, h('strong', { text: 'Rozetler: ' }), 'İNCE: coinin olağan günlük hacmi 10 bin doların altında, bu fiyatlardan alınıp satılamayabilir. FİYAT FARKI: liste fiyatı ile emir defteri fiyatı en az %5 ayrışıyor; sinyal sayıları emir defteri fiyatıyladır. YENİ LİSTE: 14 günden yeni listelenmiş. İŞLEME KAPALI: Alpha listesinde kapatılmış. VADELİ: vadeli kontratı var.'),
      h('li', {}, h('strong', { text: 'Kâğıt üzerindedir. ' }), 'Hiçbir emir gönderilmez; sonuçlar sinyalden sonraki fiyatlarla hesaplanan kâğıt işlemlerdir. Alım satım önerisi değildir.'))),
    h('section', {}, h('h3', { text: 'Bölümler' }), h('ul', {},
      h('li', {}, h('strong', { text: 'Özet: ' }), 'bütün panonun tek sayfası. AL sinyalleri, açık AL işlemleri, son kapanan işlemler, sinyal karnesi, AL’a en yakın adaylar, son patlamalar, en çok yükselen ve düşenler, hacmi artanlar, piyasa genişliği, canlı akış. Her kutunun sağ üstündeki bağlantı ilgili bölümü açar.'),
      h('li', {}, h('strong', { text: 'Yeni sinyaller ve Geçmiş sinyaller: ' }), 'verilen AL sinyallerinin kartları, sonuç grafiği ve tablosu.'),
      h('li', {}, h('strong', { text: 'Manuel tarama: ' }), 'bütün coinlerin canlı tablosu ve kendi taraman. Üç satırla kurulur: hazır bir tarama seç, filtreyle daralt (zincir, tür, vadeli, sinyal), "Koşul ekle" satırından istediğin sütuna en az ya da en çok koşulu koy. Koşulların hepsi birlikte uygulanır; tablo anında süzülür. "Taramayı başlat" düğmesi taranan bütün coinlerin verisini o an yeniden çeker (panel bunu zaten kendiliğinden yapar: öndeki coinler dakikada, ötekiler 10 dakikada bir yenilenir), ilerlemeyi gösterir ve bitince kaç coin tarandığını, yeni AL sinyali çıkıp çıkmadığını yazar. Tablonun üstündeki çubuk kaç coinin uyduğunu söyler; oradan taramayı kaydedebilir, taramaya yeni giren coin için sesli bildirim açabilir, sütunları seçebilirsin. "Sinyal" sütunu coinin AL verip vermediğini ve işlemin durumunu gösterir.'),
      h('li', {}, h('strong', { text: 'Kısayollar: ' }), '1 Özet · 2 Yeni sinyaller · 3 Geçmiş sinyaller · 4 Manuel tarama · / arama · Esc ayrıntıyı kapatır.'))),
    h('section', {}, h('h3', { text: 'Bu panel ne yapar' }), h('ul', {}, h('li', {}, h('strong', { text: 'Yalnız okur. ' }), 'Binance’in herkese açık uçlarından veri çeker; anahtar, imza ve emir yoktur. Mühürlere ve defterlere dokunmaz.'), h('li', {}, h('strong', { text: 'İki fiyat kaynağı vardır. ' }), 'Liste fiyatı Binance Alpha listesinden gelir ve zincir üstü işlemleri de yansıtır. Emir defteri fiyatı Alpha emir defterindeki işlemlerden gelir; mumlar, izler ve kurallar bu fiyatla hesaplanır. Seyrek işlem gören coinlerde ikisi ayrışır: o zaman satırda FİYAT FARKI rozeti çıkar ve "Defter farkı" sütunu sapmayı gösterir. Panel iki kaynağı tek bir oranda karıştırmaz.'), h('li', {}, h('strong', { text: 'İki tür sayı gösterir. ' }), 'Canlı değerler (fiyat, 24 saatlik hacim, likidite, dakikalık değişimler, bu saatin hacim hızı) ve son KAPANMIŞ saatlik mumdan hesaplanan tarayıcı izleri. Her sütunun kaynağı bu sözlüğün "Sütunlar" bölümünde yazar.'), h('li', {}, h('strong', { text: 'İzler depodaki tanımlarla birebirdir. ' }), 'Evren ve kurallar için depodaki fonksiyonların kendisi çağrılır (dipten_oz.mjs, ileri_alpha_radar.mjs). Kural durumu her saat başında, yeni mum kapandığında değişir.'))),
    h('section', {}, h('h3', { text: 'Kurallar ve dürüstlük notu' }), h('ul', {}, h('li', {}, h('strong', { text: 'Evren (dipte bekleyen): ' }), 'en az 30 günlük mum, listelemeden en az 14 gün, kapanış ≤ 1,25 × 30 günlük dip, 72 saatlik getiri ≤ +%15.'), h('li', {}, h('strong', { text: 'K1 · Uyanan Alpha: ' }), 'evrendeki coinde kapanış ≤ 0,25 × 90 günlük zirve ve 72 saatlik hacim ≥ 1,5 × olağan.'), h('li', {}, h('strong', { text: 'AR-M: ' }), '25 izli lojistik model; eşik öğrenme döneminin üst %1’i. ' + (m ? m.kural.oneri + '.' : '') + ' Asıl aday değil, ikincil adaydır.'),
      h('li', {}, h('strong', { text: 'Araştırmanın hükmü (2026-12-16): ' }), 'K1 hiç görülmemiş zincir üstü coinlerde tabanın 3,5 katı isabet verdi (14 günde ×2: %20,1; taban %5,7), ama kâğıttaki kazancın tamamı günde 10 bin doların altında işlem gören coinlerden geldi. Günlük hacmi bunun üstündeki coinlerde iki kuralın da beklenen getirisi eksi. Vadelisi olan Alpha coinlerinde kâr kanıtı yok. Sinyallerin dörtte biri ile üçte biri önce %30 düştü.'), h('li', {}, 'Bu panel bir izleme aracıdır; alım satım önerisi değildir. "Olağan hacim" sütunu alınabilirliği gösterir.'))),
    h('section', {}, h('h3', { text: 'Sinyal bölümleri ve kâğıt işlem' }), h('ul', {},
      h('li', {}, h('strong', { text: 'Sinyal: ' }), 'bir kuralın, bir coinin saatlik mumu KAPANDIĞINDA sağlanmasıdır. Aynı coin aynı kuraldan 7 gün içinde yeniden sinyal vermez (soğuma); bu yüzden "şu an kuralı sağlayan" coin sayısı yeni sinyal sayısından büyüktür.'),
      h('li', {}, h('strong', { text: 'Yeni sinyaller: ' }), `son ${m ? m.kural.yeniSaat : 72} saatte oluşanlar, kart olarak. Karttaki çizgi sinyalden 24 saat öncesinden bugüne kapanışlardır; kesikli çizgi giriş düzeyi, halka sinyal anıdır.`),
      h('li', {}, h('strong', { text: 'Geçmiş sinyaller: ' }), `son ${m ? m.kural.sinyalGun : 45} günün sinyalleri; özet, dağılım grafiği ve sıralanabilir tablo. Grafikteki her işaretin karşılığı tablodadır.`),
      h('li', {}, h('strong', { text: 'Kâğıt işlem: ' }), 'araştırmadaki tanımdır. Sinyal mumunun kapanışından giriş, +%100 hedef, −%30 stop (aynı mumda ikisi de görülürse stop sayılır), 14 gün sonunda son kapanıştan çıkış, %0,3 maliyet. Gerçek emir değildir.'),
      h('li', {}, h('strong', { text: 'Biçimler: ' }), '✓ hedefe ulaştı, ✕ stop oldu, □ süre doldu (gri, içi boş), ● işlem açık. Renk yalnız durumu taşır; biçim, renk ayırt edilemese de okunur.'),
      h('li', {}, h('strong', { text: 'Stop · hedef çubuğu: ' }), 'sol uç −%30 stop, sağ uç +%100 hedef, dikey çizgi giriş. Gri bant sinyalden beri görülen dip–tepe aralığı, nokta şu anki yer ya da sonuçtur.'),
      h('li', {}, h('strong', { text: 'İNCE rozeti: ' }), 'sinyal anında coinin olağan günlük emir defteri hacmi 10 bin doların altındadır. Bu coinlerde ekrandaki fiyattan alım satım yapılamayabilir; araştırmada kâğıttaki kazancın tamamı bu coinlerden geldi.'),
      h('li', {}, h('strong', { text: 'Geriye dönük hesap: ' }), 'geçmiş sinyaller kuralların geliştirildiği dönemi de içerir; ileriye dönük kanıt değildir. Bu liste mühürlü gölge defterin kendisi değildir.'))),
    h('section', {}, h('h3', { text: 'Veri ve sınırlar' }), h('ul', {}, h('li', {}, 'Fiyat ve liste alanları Binance tarafında en çok 60 saniye önbellekte tutulur; panel 20 saniyede bir sorar. Ayrıntı çekmecesindeki emir defteri bilgileri 4 saniyede bir yenilenir.'), h('li', {}, 'Mumlar Alpha emir defterinin USDT paritesinden alınır (yoksa USDC, o da yoksa U). Listedeki 24 saatlik hacim zincir üstü işlemleri de içerdiği için mum hacminden büyüktür.'), h('li', {}, 'Sıcak coinlerin (hacimde ilk 30, hareketli olanlar, izleme listen, açık ayrıntı) yarım mumu dakikada bir, ötekilerinki 10 dakikada bir yenilenir. Saat başında bütün coinlerin yeni mumu 2 ile 3 dakikada iner.'), h('li', {}, 'Hisse tokenlarının ve emir defteri kapalı coinlerin mumu yoktur; onlarda yalnız liste alanları görünür.'), h('li', {}, 'Vadeli bilgileri resmi vadeli ucundan gelir. Uç bu konumdan kapalıysa o sütunlar boş kalır; başka adres denenmez.'), h('li', {}, 'Vadelisi olan / olmayan ayrımı coin adıyla yapılır; aynı adı taşıyan başka bir kontrat varsa yanılabilir.'))),
    h('section', {}, h('h3', { text: 'Sütunlar' }), ...GRUPLAR.map((g) => [h('h3', { style: 'margin-top:10px;color:var(--metin-2)', text: g }), h('dl', { class: 'szl' }, KOLONLAR.filter((c) => c.grup === g).map((c) => [h('dt', {}, c.uzun), h('dd', {}, c.tanim, c.kaynak ? h('small', { class: 'szl-kay', text: ' Kaynak: ' + kay[c.kaynak] + '.' }) : null)]))])),
  ];
  pencereAc('Sözlük ve veri kaynakları', ic);
}
function sutunAc() {
  const kutular = new Map(), ic = GRUPLAR.map((g) => h('section', {}, h('h3', { text: g }), h('div', { class: 'sutun-grup' }, KOLONLAR.filter((c) => c.grup === g).map((c) => { const k = h('input', { type: 'checkbox', checked: S.ayar.sutun.includes(c.k), id: 'st_' + c.k }); kutular.set(c.k, k); k.addEventListener('change', () => { S.ayar.sutun = KOLONLAR.filter((x) => kutular.get(x.k).checked).map((x) => x.k); ayarYaz(); tabloCiz(); }); return h('label', { title: c.tanim, for: 'st_' + c.k }, k, h('span', { text: c.uzun })); }))));
  pencereAc('Sütunlar', ic, [h('button', { class: 'dugme', type: 'button', onclick: () => { S.ayar.sutun = [...VARSAYILAN_SUTUN]; for (const [k, e] of kutular) e.checked = S.ayar.sutun.includes(k); ayarYaz(); tabloCiz(); } }, 'Varsayılana dön'), h('button', { class: 'dugme vurgulu', type: 'button', onclick: () => $('pencere').close() }, 'Tamam')]);
}
// ───────────── manuel tarama: koşul satırı ─────────────
// Koşul kurma eskiden bir düğmenin açtığı penceredeydi ve bulunmuyordu; artık bölümün içinde, açıkta durur: sütun · karşılaştırma ·
// değer · Ekle. Altındaki ipucu seçilen sütunun ne olduğunu ve şu anki değerlerin nerede toplandığını söyler (eşik seçmeye yarar).
function kosulIpucu(hata) {
  const c = KOLON[$('kAlan').value], kap = bosalt($('kosulIpucu')); if (!c) return;
  $('kBirim').textContent = birim(c) === '×' ? 'kat' : birim(c); $('kDeger').placeholder = 'örn. ' + ornekDeger(c); kap.classList.toggle('hata', !!hata); kap.title = hata ? '' : c.tanim;
  if (hata) { kap.textContent = hata; return; }
  const D = S.veri ? dagilim(c, S.veri.satirlar) : null;
  kap.append(tanimKisa(c), ' ', h('span', { class: 'ki-dagilim', text: !D ? '' : D.n ? `Şu an coinlerin yarısında ${degerYaz(c, D.alt)} ile ${degerYaz(c, D.ust)} arasında; tipik değer ${degerYaz(c, D.orta)}.` : 'Şu an hiçbir coinde bu değer yok.' }));
  kap.dataset.imza = c.k + ':' + S.surum;
}
function kosulEkle() {
  const c = KOLON[$('kAlan').value], d = $('kDeger'), op = $('kIslec').value, v = girdiCoz(c, d.value);
  if (v === null) { kosulIpucu((d.value.trim() ? 'Bu bir sayı değil. ' : 'Önce değer kutusuna bir sayı yaz. ') + 'Örnek: 3 · 2,5 · 10 bin · 1,2 Mn' + (birim(c) === '%' ? ' (yüzde olarak: 5 = %5)' : '')); d.focus(); return; }
  S.ayar.tarama.kosul = S.ayar.tarama.kosul.filter((k) => !(k.k === c.k && k.op === op)); S.ayar.tarama.kosul.push({ k: c.k, op, v }); S.ayar.kayitliSecili = null; d.value = '';
  // koşulun baktığı sütun tabloda gizliyse açılır: süzülen değer görünmeden koşul anlaşılmaz
  if (!S.ayar.sutun.includes(c.k)) { S.ayar.sutun.push(c.k); bildirim(`"${kosulAdi(c)}" sütunu tabloya eklendi.`); }
  kosulIpucu(); taramaDegisti();
}
function kosulKur() {
  const alan = $('kAlan');
  alan.append(...GRUPLAR.map((g) => { const A = KOSUL_ALANLARI.filter((c) => c.grup === g); return A.length ? h('optgroup', { label: g }, A.map((c) => h('option', { value: c.k, text: kosulAdi(c), title: c.uzun }))) : null; }).filter(Boolean)); alan.value = 'vk24';
  $('kIslec').append(...ISLECLER.map(([v, ad]) => h('option', { value: v, text: ad === '≥' ? '≥ en az' : '≤ en çok' })));
  alan.addEventListener('change', () => kosulIpucu()); $('dugmeKosul').addEventListener('click', kosulEkle);
  $('kDeger').addEventListener('input', () => { if ($('kosulIpucu').classList.contains('hata')) kosulIpucu(); });
  $('kDeger').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); kosulEkle(); } });
  kosulIpucu();
}
function kaydetAc() {
  const ad = h('input', { id: 'tAd', type: 'text', maxlength: '40', autocomplete: 'off', placeholder: 'Taramanın adı' }), hata = h('p', { class: 'form-hata', role: 'alert' }), T = S.ayar.tarama;
  const kaydet = () => { const a = ad.value.trim(); if (!a) { hata.textContent = 'Bir ad yazın.'; ad.focus(); return; } S.ayar.kayitli = S.ayar.kayitli.filter((k) => k.ad !== a); S.ayar.kayitli.push({ ad: a, T: JSON.parse(JSON.stringify(T)) }); S.ayar.kayitliSecili = a; ayarYaz(); $('pencere').close(); formDoldur(); hazirCiz(); bildirim(`"${a}" kaydedildi`); };
  ad.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); kaydet(); } });
  pencereAc('Taramayı kaydet', [h('p', { text: 'Şu anki filtreler, koşullar ve sıralama bu adla saklanır; hazır taramaların yanında görünür. Yalnız bu tarayıcıda durur.' }), h('p', {}, h('strong', { text: 'Koşullar: ' }), T.kosul.map(kosulMetni).join(' · ') || 'yok'), h('div', { class: 'form-satir' }, h('span', { text: 'Ad' }), ad), hata], [h('button', { class: 'dugme', type: 'button', onclick: () => $('pencere').close() }, 'Vazgeç'), h('button', { class: 'dugme vurgulu', type: 'button', onclick: kaydet }, 'Kaydet')], true);
  ad.focus();
}

// ───────────────────────────── başlangıç ─────────────────────────────
function hizliDegisti() { const H = S.ayar.tarama.hizli; H.ara = $('ara').value.trim(); H.tur = $('tur').value; H.vadeli = $('vadeli').value; H.sinyal = $('sinyal').value; H.kapali = $('kapali').checked; H.zincir = $('zincir').value ? [$('zincir').value] : []; S.ayar.kayitliSecili = null; S.eslesme = null; ayarYaz(); sonucYaz(); hazirCiz(); tabloCiz(true); }
function basla() {
  temaUygula(); yanUygula(); kosulKur(); formDoldur(); rehberCiz(); saatCiz(); setInterval(saatCiz, 1000); setInterval(() => { if (S.veri) durumCiz(); }, 1000);
  for (const id of ['tur', 'vadeli', 'sinyal', 'kapali', 'zincir']) $(id).addEventListener('change', hizliDegisti);
  let araSayac; $('ara').addEventListener('input', () => { clearTimeout(araSayac); araSayac = setTimeout(hizliDegisti, 150); });
  $('dugmeTema').addEventListener('click', () => { S.ayar.tema = S.ayar.tema === 'dark' ? 'light' : 'dark'; ayarYaz(); temaUygula(); });
  $('dugmeSozluk').addEventListener('click', sozlukAc); $('dugmeSutun').addEventListener('click', sutunAc); $('dugmeKaydet').addEventListener('click', kaydetAc); $('dugmeSifirla').addEventListener('click', () => taramaSec('tumu'));
  $('dugmeDuraklat').addEventListener('click', () => { S.duraklat = !S.duraklat; $('dugmeDuraklat').setAttribute('aria-pressed', S.duraklat ? 'true' : 'false'); $('dugmeDuraklat').textContent = S.duraklat ? 'Tabloyu sürdür' : 'Tabloyu duraklat'; document.body.classList.toggle('duraklat', S.duraklat); if (!S.duraklat) tabloCiz(); else sayacYaz(S.gorunen.length); });
  $('dugmeBildir').addEventListener('click', async () => { S.ayar.bildir = !S.ayar.bildir; ayarYaz(); $('dugmeBildir').setAttribute('aria-pressed', S.ayar.bildir ? 'true' : 'false'); if (S.ayar.bildir) { ses(); let izin = 'yok'; try { if ('Notification' in window) izin = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; } catch (e) { izin = 'yok'; } bildirim(izin === 'granted' ? 'Bu taramaya yeni bir coin girince sesle ve bildirimle haber verilecek.' : 'Bu taramaya yeni bir coin girince sesle ve ekranda haber verilecek. Tarayıcı bildirimine izin verilmedi.', 6000); } });
  $('dugmeKopyala').addEventListener('click', async () => { const metin = panoMetni(S.gorunen, gorunenKolonlar()); try { await navigator.clipboard.writeText(metin); bildirim(`${S.gorunen.length} satır panoya kopyalandı. Excel’e yapıştırabilirsin.`); } catch (e) { bildirim('Panoya yazılamadı. Tarayıcı izin vermedi.', 6000); } });
  $('evrenDugme').addEventListener('click', evrenDegistir); $('dugmeTara').addEventListener('click', taraBaslat); taraYaz();
  $('dugmeYan').addEventListener('click', () => { S.ayar.yanKapali = !S.ayar.yanKapali; ayarYaz(); yanUygula(); if (S.veri) yanCiz(); });
  for (const g of GORUNUMLER) $(GORUNUM_GEZ[g]).addEventListener('click', () => gorunumSec(g));
  document.querySelector('.atla').addEventListener('click', (e) => { e.preventDefault(); $({ ozet: 'ozetIc', tarama: 'tabloKap', yeni: 'yeniListe', gecmis: 'gecmisIc' }[S.gorunum]).focus(); });
  // kısayollar: Esc ayrıntıyı kapatır · "/" aramaya gider · 1, 2, 3, 4 bölüm değiştirir (yazı alanında ya da pencere açıkken çalışmaz)
  document.addEventListener('keydown', (e) => {
    const yazida = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName), pencere = $('pencere').open;
    if (e.key === 'Escape' && !pencere && S.cekmece) { e.preventDefault(); cekmeceKapat(); }
    else if (yazida || pencere || e.ctrlKey || e.metaKey || e.altKey) return;
    else if (e.key === '/') { e.preventDefault(); if (S.gorunum === 'gecmis' && $('gecmisAra')) $('gecmisAra').focus(); else { if (S.gorunum !== 'tarama') gorunumSec('tarama'); $('ara').focus(); } }
    else if (e.key >= '1' && e.key <= '4' && e.key.length === 1) { e.preventDefault(); gorunumSec(GORUNUMLER[+e.key - 1]); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.veri) { sinyalGerekli(); ciz(); } });
  // Geri / İleri: adres izindeki bölüme ve coine dön
  window.addEventListener('popstate', () => { const { g, id } = izOku(); if (g !== S.gorunum) gorunumUygula(g); if (id && S.satir.has(id)) cekmeceAc(id); else if (!id && S.cekmece) cekmeceKapat(); });
  setInterval(() => { if (S.veri && S.gorunum === 'yeni' && !document.hidden) BOLUM.yeniCiz(); }, 1000);   // "sonraki kapanış" geri sayımı
  const iz = izOku(); gorunumUygula(iz.g);
  cek().then(() => { if (iz.id && S.satir.has(iz.id)) cekmeceAc(iz.id); });
}
basla();
