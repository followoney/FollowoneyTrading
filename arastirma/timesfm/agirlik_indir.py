"""pfnet/timesfm-1.0-200m-fin ağırlıklarını indirir — yalnız model parametreleri.

Hugging Face'teki paxml denetim noktası tek bir flax-msgpack dosyası (1,63 GB):
  {"flattened_state": [adım, mdl_vars yaprakları (333), optimizer durumu ...], ...}
Tahmin için yalnız adım + 333 parametre yaprağı (≈814 MB) gerekir; akış o noktada kesilir,
optimizer durumu (eğitime ait) hiç indirilmez. Yaprak sırası, metadata ağacının jax düzleştirme
sırasıdır (sözlük anahtarları sıralı); her yaprağın şekli metadata ile tek tek doğrulanır.

Kullanım: python -I arastirma/timesfm/agirlik_indir.py
Çıktı:    veri/timesfm/agirlik/timesfm_fin_params.npz  (anahtar: params/... yolu)
"""
import json, math, os, sys, time, urllib.request

import numpy as np

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
DEPO = 'https://huggingface.co/pfnet/timesfm-1.0-200m-fin/resolve/main/checkpoints/checkpoint_6101'
META = os.path.join(KOK, 'veri', 'timesfm', 'indirilen', 'hf_meta', 'metadata')
CIKIS = os.path.join(KOK, 'veri', 'timesfm', 'agirlik', 'timesfm_fin_params.npz')


def yapraklar(d, yol=''):
    if isinstance(d, dict) and d.get('_array_metadata_tag'):
        yield yol.lstrip('/'), d
        return
    if isinstance(d, dict):
        for k in sorted(d):
            yield from yapraklar(d[k], yol + '/' + k)
    elif isinstance(d, list):
        for i, x in enumerate(d):
            yield from yapraklar(x, yol + '/' + str(i))


class Akis:
    """HTTP gövdesini sırayla okuyan küçük tampon."""

    def __init__(self, cevap):
        self.c, self.okunan, self.t0 = cevap, 0, time.time()

    def oku(self, n):
        parcalar, kalan = [], n
        while kalan:
            p = self.c.read(min(kalan, 1 << 22))
            if not p:
                raise EOFError('akış erken bitti')
            parcalar.append(p)
            kalan -= len(p)
            self.okunan += len(p)
        return b''.join(parcalar)

    def u(self, n):
        return int.from_bytes(self.oku(n), 'big')


def nesne(a):
    """Gerekli msgpack alt kümesi: fixmap/fixarray/array16, fixstr/str8, uint, bin, ext."""
    b = a.u(1)
    if b <= 0x7f:
        return b
    if 0x80 <= b <= 0x8f:
        return {nesne(a): nesne(a) for _ in range(b & 0x0f)}
    if 0x90 <= b <= 0x9f:
        return [nesne(a) for _ in range(b & 0x0f)]
    if 0xa0 <= b <= 0xbf:
        return a.oku(b & 0x1f).decode()
    if b == 0xd9:
        return a.oku(a.u(1)).decode()
    if b == 0xcc: return a.u(1)
    if b == 0xcd: return a.u(2)
    if b == 0xce: return a.u(4)
    if b == 0xc4: return a.oku(a.u(1))
    if b == 0xc5: return a.oku(a.u(2))
    if b == 0xc6: return a.oku(a.u(4))
    if b in (0xc7, 0xc8, 0xc9):
        n = a.u({0xc7: 1, 0xc8: 2, 0xc9: 4}[b])
        tip = a.u(1)
        if tip != 1:  # flax: 1 = ndarray
            raise ValueError(f'beklenmeyen ext tipi {tip}')
        return ('ndarray', n)
    if b == 0xdc:
        return ('dizi', a.u(2))
    if b == 0xdd:
        return ('dizi', a.u(4))
    raise ValueError(f'desteklenmeyen msgpack baytı {b:#x}')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    meta = json.load(open(META, encoding='utf-8'))
    P = list(yapraklar(meta['train_state_metadata']['mdl_vars']))
    toplam = sum(4 * math.prod(x['unpadded_shape']) for _, x in P)
    print(f'parametre yaprağı {len(P)}, ham boyut {toplam / 1e6:.1f} MB')
    istek = urllib.request.Request(DEPO + '/state/checkpoint', headers={'User-Agent': 'arastirma/1.0', 'Range': 'bytes=0-'})
    cevap = urllib.request.urlopen(istek, timeout=60)
    a = Akis(cevap)
    if a.u(1) & 0xf0 != 0x80:
        raise ValueError('kök fixmap değil')
    if nesne(a) != 'flattened_state':
        raise ValueError('ilk anahtar flattened_state değil')
    d = nesne(a)
    print('flattened_state öğe sayısı', d[1])

    def ndarray():
        ust = nesne(a)
        assert isinstance(ust, tuple) and ust[0] == 'ndarray', ust
        govde = nesne(a)  # fixarray başlığı nesne() içinde açılır: [şekil, dtype, ham]
        sekil, dtype, ham = govde
        return np.frombuffer(ham, dtype=np.dtype(dtype)).reshape(sekil)

    adim = ndarray()
    print('eğitim adımı', int(adim))
    cikti = {}
    for i, (yol, m) in enumerate(P):
        x = ndarray()
        if list(x.shape) != m['unpadded_shape'] or str(x.dtype) != m['dtype']:
            raise ValueError(f'{yol}: şekil {x.shape}/{x.dtype} ≠ metadata {m["unpadded_shape"]}/{m["dtype"]}')
        cikti[yol] = x.copy()
        if i % 40 == 0 or i == len(P) - 1:
            sn = time.time() - a.t0
            print(f'  {i + 1}/{len(P)}  {a.okunan / 1e6:7.1f} MB  {a.okunan / 1e6 / max(sn, 1e-9):5.1f} MB/sn', flush=True)
    cevap.close()
    os.makedirs(os.path.dirname(CIKIS), exist_ok=True)
    np.savez(CIKIS, **cikti)
    print(f'indirilen {a.okunan} bayt; yazıldı {CIKIS} ({os.path.getsize(CIKIS) / 1e6:.1f} MB)')


if __name__ == '__main__':
    main()
