  /* =========================== İPUCU LAMBASI =========================== */
  // Her indikatörün küçük bir dersi vardır: nedir, nasıl kullanılır, neye dikkat edilir. İlk eklenişte bir kez kendiliğinden açılır;
  // sonra yalnız lambaya basınca. "Bir daha gösterme" hepsini kapatır (üst çubuktaki indikatör penceresinden yeniden açılır).
  var IPUCU = {
    fy: {
      ne: 'Fiyatın tepe ve diplerini bulur, yapının yönünü ve içinde kaldığı aralığı çizer. Uçlar ancak fiyat yeterince dönünce onaylanır ve bir daha değişmez.',
      nasil: ['Önce iki kapı çizgisine bak. Fiyat arasındaysa piyasa yatay: bekle.', 'Mum bir kapının dışında KAPANIRSA itki başlar. Tablo İTKİ ▲ ya da ▼ yazar.', 'BOS: yapı aynı yönde sürdü. CHoCH: yapı yön değiştirdi. Yanındaki ● büyük gövde ve yüksek hacim demek.', 'Sağdaki "bozulma" seviyesi, yapının hangi kapanışta bozulacağını söyler.', 'Renkli bantlar talep ve arz bölgeleridir. Parlak kenar: içeride çok alıcı / satıcı ya da büyük duvar bekliyor (dolu blok). Kesik ve taralı: içi boş. Sağdaki çubuklar bekleyen emirler, × karşı tarafa göre kaç kat olduğudur.', 'Tablo satırına basınca açılır ve o anı cümleyle anlatır; × ile gizlenir.'],
      dikkat: '11 coin serisinde ölçtük: yön bilgisi yalnız kapıların DIŞINDA var, içinde yok. 1 saatlikte ücret sonrası artı çıktı ama işlemlerin yalnız dörtte biri kazanıyor; 15 dakika ve altında ücret bütün etkiyi yiyor. "Ucuz yarıda al" işe yaramadı; OB ve boşluk geçmişte yazı-tura; dolu blokların daha iyi tutup tutmadığı sınanmadı, bu yüzden indikatör canlı karnesini kendisi tutar.',
      sekil: '<rect x="62" y="34" width="112" height="46" rx="3" fill="var(--l-s)" opacity=".14"/><path d="M62 34h112M62 80h112" stroke="var(--l-s)" stroke-dasharray="3 3"/><path d="M6 96l26-44 20 22 24-36 26 38 26-34 22 26 26-34" stroke="var(--l-i)"/><path d="M176 34l22-20 14 10 22-16" stroke="var(--l-b)" stroke-width="2"/><text x="118" y="61">aralık: bekle</text><text x="206" y="44" fill="var(--l-b)">itki ▲</text>'
    },
    alsat: {
      ne: 'Al ve sat sinyalini Followoney yapısından üretir. Kuralları yüz yıllık kitaplardan alındı, matematiğe çevrildi ve BTC, ETH, SOL üzerinde 2020–2026 arasında sınandı. Tutmayanlar atıldı.',
      nasil: ['Wyckoff: 28 günlük akıntı. Sinyal yalnız bu yönde aranır.', 'Livermore: kendi dilim ve 1 saat birlikte itkide; hiçbir dilim ters değil; geri çekilme %50\'den sığ.', 'Tetik: iç tepe ya da dip kapanışla kırılır. Kesik çizgi o fiyatı gösterir. ★ = Gann\'ın "ikinci geçiş"i ya da derin nefes.', 'Turuncu risk, yeşil ilk hedef (1R). 1R\'de yarısı alınır, stop girişe çekilir; kalanı ana dip korur.', 'Sağdaki Sinyal Masası üç coini beş dilimde izler; altında Kitaplık var.'],
      dikkat: 'BTC ETH SOL 2020–26, ücret sonrası işlem başına: 5 dk ★ +0,25R, 15 dk +0,27R, 30 dk +0,42R, 1 saat +0,47R; kazanan %57–60. Kazancın çoğu az sayıda büyük işlemden gelir; üst üste 9 kayıp görüldü. 2021 ve 2024 zayıftı. Geçmiş sonuç geleceği garanti etmez; kâğıt üzerinde dene, tavsiye değildir.',
      sekil: '<path d="M8 84 34 58 48 68 76 34 92 48 104 40 140 14" stroke="var(--l-i)" stroke-width="1.6"/><path d="M92 48h52" stroke="var(--l-b)" stroke-dasharray="3 3"/><rect x="104" y="20" width="42" height="20" fill="var(--l-b)" opacity=".16" stroke="none"/><rect x="104" y="40" width="42" height="12" fill="var(--l-r)" opacity=".16" stroke="none"/><circle cx="104" cy="40" r="4" fill="var(--l-b)" stroke="none"/><text x="104" y="66" fill="var(--l-b)">AL ★</text><text x="128" y="16" fill="var(--l-i)">1R</text>'
    },
    tcizgi: {
      ne: 'Trend çizgisini matematikle çizer: fitil uçlarının üstüne bir lastik bant gerilmiş gibi düşün. Çizgi, son 200 mumun en büyük tepesinden (ya da en derin dibinden) bu banda değen teğettir; hiçbir fitil onu delmez. Kurulunca kilitlenir, bir daha oynamaz.',
      nasil: ['Kırmızı ince çizgi üstten düşen direnç, yeşil ince çizgi alttan yükselen destektir. Daha ince ve soluk olanlar kısa vadeli çizgilerdir.', 'Çizgi tepeden başlarken soluktur, kurulduğu yerden sonra tam renktir. Noktalar fitilin çizgiye değdiği yerlerdir; 3 ve üstü dokunuş sağlıklı sayılır.', 'Canlı mum çizginin ötesindeyse uç sarı titrer: KIRILIYOR ama mum kapanmadan sayılmaz.', 'Kapanış çizginin ötesine geçince çizgi kırılır: kırılan yerden sonra kayan neon kesiklerle devam eder. Aynı tepeden daha yatık yeni çizgi aranır.', 'Çizgiye tıkla: kırılınca (ya da dokununca) alarm kur. Başka coine geçsen de çalışır.'],
      dikkat: 'Ölçüm (10 coin, 2020–2026): kapanışla kırılımdan sonra fiyat 4 saatte 100 kırılımdan 53–55 tanesinde, 1 saatte 51–53 tanesinde önce kırılım yönüne 1 ATR gitti (rastgele 50). Fark gerçek ama küçük; üstten çizginin yukarı kırılımı neredeyse yazı-tura, kırılımların üçte biri 5 mum içinde geri döner. Tek başına işlem sebebi değil; harita olarak kullan.',
      sekil: '<path d="M8 30L26 50 44 36 62 62 82 47 102 74 124 58 144 82 162 69 180 90 198 66 214 52 228 40" stroke="var(--l-i)" stroke-width="1.2"/><path d="M8 26L190 77" stroke="var(--l-r)" stroke-width="1.2"/><path d="M190 77L232 89" stroke="var(--l-r)" stroke-dasharray="4 4"/><circle cx="8" cy="26" r="2.4" fill="var(--l-r)"/><circle cx="82" cy="47" r="2" fill="none" stroke="var(--l-r)"/><circle cx="162" cy="69" r="2.4" fill="var(--l-r)"/><text x="40" y="20" fill="var(--l-r)">en büyük tepeden teğet</text><text x="168" y="46" fill="var(--l-b)">▲ kapanışla kırılım</text><text x="150" y="100">kayan neon kesik</text>'
    },
    oto: {
      ne: 'Trend kanalını kendisi bulur. Kanal sınavı geçerse kilitler ve bir daha oynatmaz.',
      nasil: ['Noktalı soluk çizgi ADAYDIR: değişebilir, işlem sebebi değildir.', 'Düz çizgi KİLİTLİ kanaldır. Kesikli bölüm geçmişe uydurulan, düz bölüm sonradan yaşanan kısımdır.', '▲ ▼ kapanışla onaylı kırılım, ✕ kanala geri dönüş (tuzak).', '"Yön · günlük" panelin en sağlam satırıdır.'],
      dikkat: 'Son ölçümde kırılım yönü yazı-tura (%49,8; 574 olay). Sınırda ters işlem açmak da çalışmadı. Kanalı harita gibi kullan.',
      sekil: '<path d="M8 84L120 44" stroke="var(--l-i)" stroke-dasharray="5 4"/><path d="M8 50L120 10" stroke="var(--l-i)" stroke-dasharray="5 4"/><path d="M120 44l100-36M120 80" stroke="var(--l-b)" stroke-width="2"/><path d="M8 66l18-12 16 18 22-34 18 24 22-34 18 20 24-30 20 18 24-28" stroke="var(--l-s)"/><text x="46" y="98">uydurulan</text><text x="160" y="60" fill="var(--l-b)">gerçek sınav</text>'
    },
    iz: {
      ne: 'Fiyatın arkasından gelen stop çizgisi. Yalnız kâr yönünde ilerler, geri gevşemez. Genişliği her grafiğin oynaklığına göre kendisi ayarlanır.',
      nasil: ['Noktalı soluk çizgi BEKLE demektir: stop yön seçmiş ama fiyat hâlâ aralığın içinde.', '▲ ya da ▼ ve parlak düz çizgi: fiyat aralıktan aynı yönde çıktı, takip başladı.', 'Çizgiyi takip et. Kapanış ortalaması çizgiyi geçince takip biter (○ ve sonucu yazılır).', 'Panelde "Korunan" artıysa stop girişin ilerisine geçmiş demektir.', 'Genişlik: dar = sık işlem, çok ücret; geniş = az işlem, uzun nefes.'],
      dikkat: 'Görülmemiş 11 coin serisinde (1 saat) sınavı geçti: ücret sonrası işlem başına +1,0 ve +3,0 ATR. Ama işlemlerin yalnız %38–45\'i kazanır, kazanç birkaç uzun hareketten gelir, 11 kayıp üst üste görüldü, 2025 sıfıra yakındı. 15 dakika ve altında etki küçük.',
      sekil: '<path d="M6 92l20-14 14 8 16-20 14 10 18-28 14 12 20-30 16 14 16-18" stroke="var(--l-i)"/><path d="M26 98h14v-8h18v-8h16v-12h18v-14h16v-12h24v-6h16" stroke="var(--l-b)" stroke-width="2"/><path d="M154 26l14 22 12-8 16 30 14-10 18 24" stroke="var(--l-i)"/><circle cx="172" cy="46" r="4" fill="var(--l-z)" stroke="var(--l-m)" stroke-width="2"/><text x="66" y="30" fill="var(--l-b)">stop arkadan gelir</text><text x="206" y="40">çıkış</text>'
    },
    bolge: { ne: 'Emir blokları (OB) ve fiyat boşlukları (FVG): büyük hareketin başladığı yerler.', nasil: ['Fiyat uzaktayken bölge gizlidir, yaklaşınca sağdan açılır.', 'Üst zaman dilimiyle çakışan bölge daha önemlidir.', 'Bölgeye değmek yetmez; küçük dilimde yapının dönmesini bekle.'], dikkat: 'Ölçümde OB dokunuşu %50 civarı: tek başına giriş sebebi değil.' },
    likidite: { ne: 'Stopların biriktiği eşit tepe ve dipler (BSL / SSL) ile bunların süpürüldüğü yerler.', nasil: ['Fiyat bu seviyelere mıknatıs gibi çekilebilir: hedef olarak düşün.', '✕ işareti, fitilin seviyeyi geçip geri döndüğünü gösterir.'], dikkat: 'Süpürmeden hemen sonra ters işlem ölçümde kaybettirdi (%48). Yapının dönmesini bekle.' },
    seviye: { ne: 'Önceki günün, haftanın ve ayın tepe ve dipleri (PDH, PDL, PWH, PWL, PMH, PML).', nasil: ['Çok kişi bu seviyelere baktığı için tepki sık olur.', 'Üstünde / altında KAPANIŞ, dokunuştan daha anlamlıdır.'], dikkat: 'Seviye yön söylemez; yalnız nerede dikkatli olacağını söyler.' },
    trend: { ne: 'Bu ve üst zaman dilimlerinin yapı yönünü küçük tabloda gösterir.', nasil: ['Oklar aynı yöndeyse piyasa hizalı, karışıksa kararsızdır.', 'Üst dilim ANA yönü, alt dilim giriş zamanını söyler.'], dikkat: 'Followoney panelindeki şerit aynı işi yeni motorla yapar.' },
    kurulum: { ne: 'Üst dilim emir bloğu + 5 dakikada CHoCH + %61,8 limit + 2R hedef kurulumu.', nasil: ['Sarı bekleme çizgisi limit fiyatıdır; stop ve hedef yanında yazar.', '"dar stop" uyarısı varsa ücret riskin büyük kısmını yer.'], dikkat: '3 yıllık test: BTC −0,10R/işlem. Kanıt yok; öğrenme amaçlı.' },
    ote: { ne: '4 saatlikte iç yapı kırılınca %70,5 geri çekilmeye limit koyan kural.', nasil: ['Mor çizgi giriş, altı stop, önceki uç hedeftir.', 'Kurulum 40 mum içinde dolmazsa iptal olur.'], dikkat: 'Kendi motorumuzla 15 coin serisi, 1.179 işlem: +0,08R/işlem, t≈1,9. Zayıf kanıt.' },
    duvar: { ne: 'Emir defterindeki en büyük bekleyen emirler (duvarlar).', nasil: ['Uzun süre duran ve fiyatı tutan duvar (◆) daha güvenilirdir.', 'Fiyat gelmeden kaybolan duvar sahte olabilir.'], dikkat: 'Duvar her an çekilebilir; tek başına destek sayma.' },
    gunprofil: { ne: 'Bugünün en çok işlem gören fiyatı (POC), değer alanı (VAH / VAL) ve VWAP.', nasil: ['Değer alanının içinde fiyat gidip gelir, dışında ilerler.', 'POC çoğu zaman geri dönülen fiyattır.'], dikkat: 'Veri Binance\'tendir; OKX fiyatından birkaç dolar sapabilir.' },
    buyukislem: { ne: 'Büyük piyasa emirleri ve likidasyonlar, balon olarak.', nasil: ['Balon büyüdükçe işlem büyür.', 'Büyük alım geldiği hâlde fiyat çıkmıyorsa karşıda pasif satıcı vardır.'], dikkat: 'Yalnız ekran açıkken görülen işlemler çizilir.' },
    hacim: { ne: 'Her mumda işlem gören miktar.', nasil: ['Kırılımda hacmin 2 katına çıkması hareketi destekler.', 'Hacimsiz kırılım daha sık geri döner.'], dikkat: 'OKX\'ten tamamlanan eski mumlarda alış / satış ayrımı yoktur.' },
    cvd: { ne: 'Piyasa emriyle alınan eksi satılan miktarın toplamı.', nasil: ['Fiyat yeni tepe yapıp CVD yapmıyorsa alım zayıflamıştır.', 'CVD yükselip fiyat durursa karşıda büyük pasif satıcı olabilir.'], dikkat: 'Yalnız canlı mumlarda güvenilir; eski mumlarda uyarı çıkar.' },
    ema: { ne: 'Son fiyatlara daha çok ağırlık veren ortalama.', nasil: ['20 kısa, 50 orta, 200 uzun yönü gösterir.', 'Yatay piyasada sık sık yanıltır; yapıyla birlikte oku.'], dikkat: 'Ortalama gecikmelidir; dönüşü önceden bilmez.' },
    sma: { ne: 'Son N kapanışın düz ortalaması.', nasil: ['Fiyat uzun ortalamanın üstünde kaldıkça trend yukarıdır.'], dikkat: 'Gecikmelidir; yatayda yanıltır.' },
    vwap: { ne: 'Gün başından beri ortalama işlem fiyatı (hacim ağırlıklı).', nasil: ['Üstünde alıcılar, altında satıcılar kârdadır.', '±2 sapma dışı gerilmiş fiyattır.'], dikkat: 'Trend gününde fiyat bant dışında uzun süre kalabilir.' },
    bb: { ne: 'Ortalama ± sapma bandı.', nasil: ['Bant daralması oynaklığın düştüğünü, genişlemesi hareketin başladığını söyler.'], dikkat: 'Banda değmek tek başına dönüş demek değildir.' },
    st: { ne: 'ATR\'ye göre iz süren çizgi.', nasil: ['Fiyat çizginin üstündeyken yön yukarı, altındayken aşağıdır.', 'Takip eden stop gibi kullanılabilir.'], dikkat: 'Yatayda sık yön değiştirir.' },
    rsi: { ne: 'Fiyatın son dönemdeki gücü (0–100).', nasil: ['50 üstü güçlü, altı zayıf.', '70 üstü "sat" demek değildir; güçlü trendde uzun süre orada kalır.'], dikkat: 'Uyumsuzluklar ölçümde yazı-tura çıktı.' },
    macd: { ne: 'Hızlı ve yavaş ortalamanın farkı.', nasil: ['Histogramın büyümesi hareketin hızlandığını gösterir.'], dikkat: 'Gecikmelidir; yön teyidi olarak kullan.' }
  };
  if (!ui.ipucu || typeof ui.ipucu !== 'object') ui.ipucu = { kapali: false, gorulen: {} };
  if (!ui.ipucu.gorulen) ui.ipucu.gorulen = {};
  var ipKart = null, ipBekle = '';
  function ipucuKapat() { if (!ipKart) return; var k = ipKart; ipKart = null; k.classList.add('cik'); setTimeout(function () { k.remove(); }, 260); }
  /** lambaya basınca: aç / kapat */
  function ipucuAc(tur) {
    var p = IPUCU[tur], G = GST[tur]; if (!p || !G || typeof document === 'undefined' || !document.body) return;
    if (ipKart && ipKart.__tur === tur) { ipucuKapat(); return; }
    if (ipKart) { ipKart.remove(); ipKart = null; }
    ui.ipucu.gorulen[tur] = 1; uiKaydet();
    var e = el('div', 'lie-ipkart'); e.__tur = tur;
    e.innerHTML = '<div class="ib"><span class="il">' + svg(IKON.lamba) + '</span><b>' + kac(G.kisa) + '</b><button class="kp" title="Kapat">' + svg(IKON.carpi) + '</button></div>' +
      '<div class="ig">' + (p.sekil ? '<svg class="is" viewBox="0 0 240 104">' + p.sekil + '</svg>' : '') + '<p>' + kac(p.ne) + '</p><h5>Nasıl kullanılır</h5><ol>' + p.nasil.map(function (s) { return '<li>' + kac(s) + '</li>'; }).join('') + '</ol><h5 class="dk">Dikkat</h5><p>' + kac(p.dikkat) + '</p></div>' +
      '<div class="ia"><button class="bd">' + (ui.ipucu.kapali ? 'Yeni eklenince göster' : 'Bir daha gösterme') + '</button><button class="ta">Anladım</button></div>';
    e.querySelector('.kp').onclick = ipucuKapat;
    e.querySelector('.ta').onclick = ipucuKapat;
    e.querySelector('.bd').onclick = function () { ui.ipucu.kapali = !ui.ipucu.kapali; uiKaydet(); ipucuKapat(); };
    e.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    document.body.appendChild(e); ipKart = e;
  }
  /** ilk kez eklenen indikatörün ipucu: pencere açıksa kapanınca gösterilir */
  function ipucuIlk(tur) { if (ui.ipucu.kapali || ui.ipucu.gorulen[tur] || !IPUCU[tur]) return; ipBekle = tur; ipucuSira(); }
  function ipucuSira() { if (!ipBekle || (typeof modal !== 'undefined' && modal) || typeof document === 'undefined' || !document.body || typeof document.body.appendChild !== 'function') return; var t = ipBekle; ipBekle = ''; if (gstVar(t)) ipucuAc(t); }
