// Motor kaynağını tek betik hâline getirir: lie-engine.js içindeki yer tutucuların yerine engine klasöründeki dosyalar gelir.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BURASI = dirname(fileURLToPath(import.meta.url));

export function motorKaynagi() {
  const ana = readFileSync(join(BURASI, 'lie-engine.js'), 'utf8');
  const yapi = readFileSync(join(BURASI, 'yapi-cekirdek.js'), 'utf8');
  const mtfk = readFileSync(join(BURASI, 'mtf-cekirdek.js'), 'utf8');
  const EK = { TEMA: 'tema.js', ZAMAN: 'zaman.js', STIL: 'stil.js', VERI: 'veri.js', DOGRULAMA: 'dogrulama.js', FORMUL_CEKIRDEK: 'formul-cekirdek.js', AKIS_CEKIRDEK: 'akis-cekirdek.js', KADEME_CEKIRDEK: 'kademe-cekirdek.js', KADEME: 'kademe.js', CIZIM_AYAR: 'cizim-ayar.js', CIZIM_ARAC: 'cizim-arac.js', WIDGET: 'widget.js', KUTUPHANE: 'kutuphane.js', EDITOR: 'editor.js', PENCERE: 'pencere.js', BORSA: 'borsa.js', MUMDEPO: 'mumdepo.js', EKDEFTER: 'ekdefter.js', TARAMA_CEKIRDEK: 'tarama-cekirdek.js', RADAR_CEKIRDEK: 'radar-cekirdek.js', PRO_CEKIRDEK: 'pro-cekirdek.js', RADAR: 'radar.js', PRO: 'pro.js', MIKRO: 'mikro.js', ZIL: 'zil.js', POZISYON: 'pozisyon.js', KABUK: 'kabuk.js', CIZIM: 'cizim.js', DEFTER: 'defter.js', OTO_CEKIRDEK: 'oto-cekirdek.js', OTO: 'oto.js', MERDIVEN: 'merdiven.js', ORUNTU: 'oruntu.js', FY_CEKIRDEK: 'fy-cekirdek.js', FY: 'fy.js', FY_BOLGE: 'fy-bolge.js', IZ_CEKIRDEK: 'iz-cekirdek.js', IZ: 'iz.js', ALSAT_CEKIRDEK: 'alsat-cekirdek.js', ALSAT: 'alsat.js', TC_CEKIRDEK: 'tc-cekirdek.js', TC: 'tc.js', YARDIMCI: 'yardimci.js', SOHBET: 'sohbet.js', OYNAT: 'oynat.js', KAGIT: 'kagit.js', TAKIP: 'takip.js', MASA: 'masa.js', LWC: 'lwc.js', MERKEZ_HIKAYE: 'merkez-hikaye.js', MERKEZ: 'merkez.js', EFEKT: 'efekt.js', IPUCU: 'ipucu.js', GOSTERGE: 'gosterge.js', KARNE: 'karne.js' };
  let govde = ana;
  for (const [ad, dosya] of Object.entries(EK)) {
    const yer = '/*__' + ad + '__*/';
    if (!govde.includes(yer)) throw new Error('lie-engine.js içinde ' + ad + ' yer tutucusu yok');
    const icerik = readFileSync(join(BURASI, dosya), 'utf8');
    govde = govde.replace(yer, () => icerik);
  }
  if (!ana.includes('/*__YAPI_CEKIRDEK__*/')) throw new Error('lie-engine.js içinde YAPI yer tutucusu yok');
  if (!ana.includes('/*__MTF_CEKIRDEK__*/')) throw new Error('lie-engine.js içinde MTF yer tutucusu yok');
  // kütüphaneler JSON olarak gömülür (aggr/kutuphane: uufuk.json üretilir, seckin.json elle yazılır)
  const kut = (f) => JSON.stringify(JSON.parse(readFileSync(join(BURASI, '..', 'kutuphane', f), 'utf8')));
  govde = govde.replace('/*__UUFUK_JSON__*/[]', () => kut('uufuk.json')).replace('/*__SECKIN_JSON__*/[]', () => kut('seckin.json'));
  return govde.replace('/*__YAPI_CEKIRDEK__*/', () => yapi).replace('/*__MTF_CEKIRDEK__*/', () => mtfk);
}

/** Node içinde motoru yükler (DOM'a dokunmaz) ve window.LIE nesnesini döndürür */
export function motoruYukle() {
  delete globalThis.LIE;
  new Function(motorKaynagi())();
  return globalThis.LIE;
}
