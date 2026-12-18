// ALPHA PANELİ · DEPO — saatlik mumların disk önbelleği. Panel her açılışta yüzlerce coinin geçmişini yeniden indirmesin diye.
//   Yazdığı tek yer : veri/alpha_panel/   (.gitignore'daki /veri/* kuralıyla GitHub'a gitmez)
//     mum/<ALPHA_n>_<PARİTE>_1h.bin = Float64 [t (sn), o, h, l, c, hacim (USD), işlem sayısı, 0] × mum — veri/alpha ile aynı kayıt biçimi
//     durum.json                    = coin başına { parite, tam } (tam: geçmiş listelemeye kadar indirildi)
//   Yalnız OKUDUĞU yer: veri/alpha/<ALPHA_n>_1h.bin (tarama/veri_alpha.mjs'in araştırma verisi; USDT paritesi, listelemeden başlar).
//     Varsa tohum olarak kullanılır; panel o klasöre asla yazmaz. Mühürlere ve defterlere (veri/defterler, belgeler/muhurler) dokunmaz.
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync, appendFileSync, statSync, truncateSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { MumDizi, SAAT } from './motor.mjs';

const KAYIT = 64;
/** .bin içeriği → mum satırları; zaman sırası bozulan, saat başına oturmayan ya da h < l olan İLK kayıtta durur (veri_patlama.mjs onarım kuralı) */
export function binCoz(b) {
  const n = Math.floor(b.length / KAYIT), R = []; let son = -Infinity;
  for (let k = 0; k < n; k++) {
    const o = k * KAYIT, m = [0, 1, 2, 3, 4, 5, 6].map((q) => b.readDoubleLE(o + q * 8));
    if (!(m[0] > son) || m[0] % SAAT !== 0 || !(m[2] >= m[3]) || !(m[3] > 0)) break;
    son = m[0]; R.push(m);
  }
  return R;
}
export function binYap(satirlar) {
  const b = Buffer.alloc(satirlar.length * KAYIT);
  satirlar.forEach((m, i) => { for (let q = 0; q < 7; q++) b.writeDoubleLE(m[q], i * KAYIT + q * 8); });
  return b;
}

export class Depo {
  /** kok = veri/alpha_panel ; tohum = veri/alpha (olmayabilir) */
  constructor(kok, tohum) {
    this.kok = kok; this.mumKok = join(kok, 'mum'); this.tohum = tohum; this.durumYol = join(kok, 'durum.json');
    mkdirSync(this.mumKok, { recursive: true });
    this.durum = { surum: 1, coin: {} };
    try { if (existsSync(this.durumYol)) { const j = JSON.parse(readFileSync(this.durumYol, 'utf8')); if (j && j.coin) this.durum = j; } } catch (e) { /* bozuk dosya: baştan */ }
    this._kirli = false;
  }
  _yol(id, parite) { return join(this.mumKok, `${id}_${parite}_1h.bin`); }
  /** Bir coinin önbellekteki mumları: { M, tam, kaynak: 'panel' | 'tohum' } ya da null. Bozuk kuyruk kesilir. */
  yukle(id, parite) {
    const f = this._yol(id, parite), kayit = this.durum.coin[id]; let M = null, tam = false, kaynak = null;
    if (existsSync(f)) {
      const b = readFileSync(f), R = binCoz(b);
      if (R.length * KAYIT !== b.length) { try { truncateSync(f, R.length * KAYIT); } catch (e) { /* salt okunur olabilir */ } }
      if (R.length) { M = new MumDizi(R.length + 256); M.ekle(R); tam = !!(kayit && kayit.parite === parite && kayit.tam); kaynak = 'panel'; }
    }
    // araştırma verisi (yalnız USDT): listelemeden başladığı için geçmişi tamdır; panelinkinden eskiye uzanıyorsa onu esas al
    if (parite === 'USDT' && this.tohum) {
      const t = join(this.tohum, `${id}_1h.bin`);
      if (existsSync(t) && !tam) {
        let R = []; try { R = binCoz(readFileSync(t)); } catch (e) { R = []; }
        if (R.length && (!M || R[0][0] < M.ilkT)) { const Y = new MumDizi(R.length + 256); Y.ekle(R); if (M) Y.ekle(M.satirlar()); M = Y; tam = true; kaynak = 'tohum'; this._tohumlu = (this._tohumlu || new Set()).add(id); }
      }
    }
    return M ? { M, tam, kaynak } : null;
  }
  /** tohumdan yüklenen coin henüz panel önbelleğine yazılmadıysa true */
  tohumBekliyor(id) { return !!(this._tohumlu && this._tohumlu.has(id)); }
  /** yeni kapanan mumları dosyanın sonuna ekler. Dönüş: yazıldı mı (dosya yoksa ya da sonu uymuyorsa false: tumYaz gerekir) */
  sonaYaz(id, parite, satirlar) {
    if (!satirlar.length) return true; const f = this._yol(id, parite);
    if (!existsSync(f) || this.tohumBekliyor(id)) return false;
    const boy = statSync(f).size; if (boy < KAYIT || boy % KAYIT !== 0) return false;
    const son = Buffer.alloc(8), fd = openSync(f, 'r'); try { readSync(fd, son, 0, 8, boy - KAYIT); } finally { closeSync(fd); }
    if (!(son.readDoubleLE(0) < satirlar[0][0])) return false;
    appendFileSync(f, binYap(satirlar)); return true;
  }
  /** bütün diziyi yazar (önce .yeni, sonra adını değiştirir: yarım dosya kalmaz) */
  tumYaz(id, parite, M) {
    const f = this._yol(id, parite); writeFileSync(f + '.yeni', binYap(M.satirlar())); renameSync(f + '.yeni', f);
    if (this._tohumlu) this._tohumlu.delete(id);
  }
  isaretle(id, parite, tam) { const e = this.durum.coin[id]; if (e && e.parite === parite && !!e.tam === !!tam) return; this.durum.coin[id] = { parite, tam: !!tam }; this._kirli = true; }
  /** durum.json'u (değiştiyse) diske yazar */
  durumYaz() { if (!this._kirli) return; this._kirli = false; try { writeFileSync(this.durumYol + '.yeni', JSON.stringify(this.durum)); renameSync(this.durumYol + '.yeni', this.durumYol); } catch (e) { this._kirli = true; } }
}
