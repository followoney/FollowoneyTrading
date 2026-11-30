// BALİNA İZİ ÖRNEKLEMİ — olaylar: katalogdaki büyük patlamalar (listeleme hariç, ×3 ve üstü, 2025-03 sonrası; kontrat başına en çok 2),
// pencere dipten 7 gün önce → 2 gün sonra. Kontroller: dipten.mjs örneğindeki "dipte bekleyen" ama 14 günde en çok %20 yükselen anlar
// (kontrat başına en çok 2), pencere 7 gün önce → o gün. Çıktı: veri/patlama/derinlik/_is.json ve _ornek.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { KOK, liste } from '../../tarama/ortak.mjs';
const DK = join(KOK, 'derinlik'); mkdirSync(DK, { recursive: true });
const BAS = Date.parse('2025-03-01') / 1000, SON = Date.now() / 1000 - 4 * 86400, N = 130;
const hash = (s, t) => { let x = (t / 3600) * 2654435761 ^ (s.length * 97); for (let k = 0; k < s.length; k++) x = Math.imul(x ^ s.charCodeAt(k), 16777619); return (x >>> 0) / 4294967296; };
const var_ = new Set(liste().map((m) => m.s));
const K = JSON.parse(readFileSync(join(KOK, 'katalog.json'), 'utf8')).filter((o) => !o.listelemeMi && o.kat >= 3 && o.dipT >= BAS && o.dipT <= SON && var_.has(o.s));
const say = {}, olay = []; for (const o of K.sort((a, b) => hash(a.s, a.dipT) - hash(b.s, b.dipT))) { if ((say[o.s] || 0) >= 2 || olay.length >= N) continue; say[o.s] = (say[o.s] || 0) + 1; olay.push({ s: o.s, t: o.dipT, kat: o.kat, ates: o.atesT, tur: 'olay' }); }
const { ORN } = JSON.parse(readFileSync(join(KOK, 'dipten_ornek.json'), 'utf8'));
const say2 = {}, kont = []; for (const r of ORN.filter((r) => !r.y && r.kat < 1.2 && r.t >= BAS && r.t <= SON).sort((a, b) => hash(a.s, a.t) - hash(b.s, b.t))) { if ((say2[r.s] || 0) >= 2 || kont.length >= N) continue; say2[r.s] = (say2[r.s] || 0) + 1; kont.push({ s: r.s, t: r.t, kat: r.kat, tur: 'kontrol' }); }
const gun = (t) => new Date(t * 1000).toISOString().slice(0, 10), IS = {};
// patlama sonrası günler (işlem arşivi çok büyük) yalnız grafikteki örnekler için: en büyük 6 olay + AKE (Tem 2026) + EVAA ilk patlama (Eki 2025)
const GRAFIK = [...olay.slice().sort((p, q) => q.kat - p.kat).slice(0, 6), { s: 'AKEUSDT', t: Date.parse('2026-07-12T00:00:00Z') / 1000, kat: 18, tur: 'grafik' }, { s: 'EVAAUSDT', t: Date.parse('2025-10-11T23:00:00Z') / 1000, kat: 7, tur: 'grafik' }];
for (const x of [...olay, ...kont, ...GRAFIK]) { const a = GRAFIK.includes(x) ? 3 : 0; for (let d = -7; d <= a; d++) (IS[x.s] = IS[x.s] || new Set()).add(gun(x.t + d * 86400)); }
// işlem dökümü (büyük): olay ve kontrollerde yalnız son 4 gün (−3 … 0), grafik örneklerinde bütün pencere
const ISI = {}; for (const x of [...olay, ...kont, ...GRAFIK]) { const g0 = GRAFIK.includes(x) ? -7 : -3, a = GRAFIK.includes(x) ? 3 : 0; for (let d = g0; d <= a; d++) (ISI[x.s] = ISI[x.s] || new Set()).add(gun(x.t + d * 86400)); }
writeFileSync(join(DK, '_is_islem.json'), JSON.stringify(Object.entries(ISI).map(([s, g]) => ({ s, gunler: [...g].sort() }))));
writeFileSync(join(DK, '_is.json'), JSON.stringify(Object.entries(IS).map(([s, g]) => ({ s, gunler: [...g].sort() }))));
writeFileSync(join(DK, '_ornek.json'), JSON.stringify({ olay, kont, grafik: GRAFIK }));
console.log('olay', olay.length, '· kontrol', kont.length, '· kontrat', Object.keys(IS).length, '· gün', Object.values(IS).reduce((s, g) => s + g.size, 0));
