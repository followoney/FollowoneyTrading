// SINAV v2 — ön kayıtlı puan formülü kuralları (belgeler/muhurler/on_kayit_v2.json) sınav döneminde (2026-06-01 → bugün − 7 gün) BİR KEZ ölçülür.
// Kural dosyasının parmak izi ve sonuç veri/patlama/sinav_kayit.json'a eklenir (silinmez). Kullanıcının örnekleri (EVAA, FIGHT)
// geliştirme sırasında görüldüğü için ayrı bir satırda dışarıda bırakılarak da ölçülür.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { degerlendir, tablo } from './degerlendir.mjs';
import { SINAV_BAS, KOK, GORULEN } from '../../tarama/ortak.mjs';
import { puanla } from '../../tarama/puan_oz.mjs';
const BU = dirname(fileURLToPath(import.meta.url)), OKF = join(BU, '..', '..', 'belgeler', 'muhurler', 'on_kayit_v2.json');
if (!existsSync(OKF)) { console.log('ön kayıt yok: önce on_kayit.json yazılmalı'); process.exit(1); }
const ham = readFileSync(OKF, 'utf8'), iz = createHash('sha256').update(ham).digest('hex').slice(0, 16), OK = JSON.parse(ham);
const Mo = OK.model, M1 = { AD: Mo.AD, mu: Mo.mu, sd: Mo.sd, w: Mo.w1 }, M2 = { AD: Mo.AD, mu: Mo.mu, sd: Mo.sd, w: Mo.w2 };
const H = (x) => x.alpha === 1 || x.yas < 250, E = (x) => H(x) && x.vk3 >= 2;
const kurallar = OK.kurallar.map((k) => ({ ad: k.ad, f: k.tip === 'hep' ? () => true : k.tip === 'r2' ? (x) => H(x) && x.vk3 >= 5 && x.r3 >= 0.02 && x.r3 <= 0.15 : k.tip === 'p1' ? (x) => E(x) && puanla(M1, x) >= Mo.esik1[k.q] : (x) => E(x) && puanla(M2, x) >= Mo.esik2[k.q] }));
const son = Math.floor(Date.now() / 1000) - 8 * 86400, donem = { bas: SINAV_BAS, son };
const R1 = degerlendir(kurallar, donem), R2 = degerlendir(kurallar, donem, GORULEN);
const T = [`SINAV · ön kayıt ${OK.tarih} · parmak izi ${iz} · dönem ${new Date(SINAV_BAS * 1000).toISOString().slice(0, 10)} → ${new Date(son * 1000).toISOString().slice(0, 10)}`, '',
  'A) bütün kontratlar', tablo(R1), '', 'B) EVAA ve FIGHT hariç (geliştirmede görüldüler)', tablo(R2)].join('\n');
writeFileSync(join(KOK, 'sinav_v2.txt'), T + '\n');
const KF = join(KOK, 'sinav_kayit.json'), K = existsSync(KF) ? JSON.parse(readFileSync(KF, 'utf8')) : [];
K.push({ zaman: new Date().toISOString(), iz, donem, sonuc: R2.sonuc, sonucTum: R1.sonuc, taban: R2.taban });
writeFileSync(KF, JSON.stringify(K, null, 1));
console.log(T);
