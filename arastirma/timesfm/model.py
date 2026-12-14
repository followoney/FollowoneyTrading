"""TimesFM-fin'i (pfnet/timesfm-1.0-200m-fin, paxml/JAX) Google'ın resmî PyTorch kod çözücüsüne yükler.

Neden: resmî JAX yolu (timesfm[pax]) lingvo ister; lingvo'nun Windows sürümü yok. Google'ın
pytorch_patched_decoder.py dosyası aynı 1.0-200m mimarisinin PyTorch karşılığıdır; ağırlıkları
paxml adlarından PyTorch adlarına çeviriyoruz.

Belirsiz tek nokta normalizasyon ölçeği kuralı: praxis LayerNorm/RmsNorm ölçeği ya doğrudan (γ)
ya da (1+γ) olarak uygular. Bunu tahmin etmek yerine `oz_sinama()` dört kombinasyonu sentetik
serilerde (sinüs, doğrusal eğilim) dener; doğru dönüşüm bu kolay serileri neredeyse kusursuz sürdürür,
yanlışlar sürdüremez. Bu seçim BTC verisine hiç bakmadan yapılır.

Kullanım (venv: veri/timesfm/venv, Python 3.10 + torch CPU):
  veri/timesfm/venv/Scripts/python.exe -I arastirma/timesfm/model.py      # öz sınama
"""
import importlib.util, os, sys, time

import numpy as np
import torch

KOK = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
AGIRLIK = os.path.join(KOK, 'veri', 'timesfm', 'agirlik', 'timesfm_fin_params.npz')
KOD = os.path.join(KOK, 'veri', 'timesfm', 'tfm_kod', 'pytorch_patched_decoder.py')

_spec = importlib.util.spec_from_file_location('tfm_ppd', KOD)
ppd = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ppd)


def durum_sozlugu(W, rms_arti1, ln_arti1, katman=20):
    t = lambda x: torch.from_numpy(np.ascontiguousarray(x, dtype=np.float32))
    p = 'params/core_layer/'
    s = {}
    for blok in ('input_ff_layer', 'horizon_ff_layer'):
        for pax, th in (('hidden_layer', 'hidden_layer.0'), ('output_layer', 'output_layer'), ('residual_layer', 'residual_layer')):
            s[f'{blok}.{th}.weight'] = t(W[f'{p}{blok}/{pax}/linear/w'].T)
            s[f'{blok}.{th}.bias'] = t(W[f'{p}{blok}/{pax}/bias/b'])
    s['freq_emb.weight'] = t(W[f'{p}freq_emb/emb_var'])
    for i in range(katman):
        q = f'{p}stacked_transformer_layer/x_layers_{i}/'
        o = f'stacked_transformer.layers.{i}.'
        D = W[q + 'self_attention/query/w'].shape[0]
        s[o + 'self_attn.scaling'] = t(W[q + 'self_attention/per_dim_scale/per_dim_scale'])
        s[o + 'self_attn.qkv_proj.weight'] = t(np.concatenate([W[q + f'self_attention/{k}/w'].reshape(D, -1).T for k in ('query', 'key', 'value')], 0))
        s[o + 'self_attn.qkv_proj.bias'] = t(np.concatenate([W[q + f'self_attention/{k}/b'].reshape(-1) for k in ('query', 'key', 'value')]))
        s[o + 'self_attn.o_proj.weight'] = t(W[q + 'self_attention/post/w'].reshape(D, -1))
        s[o + 'self_attn.o_proj.bias'] = t(W[q + 'self_attention/post/b'])
        s[o + 'input_layernorm.weight'] = t(W[q + 'layer_norm/scale'] + (1.0 if rms_arti1 else 0.0))
        s[o + 'mlp.gate_proj.weight'] = t(W[q + 'ff_layer/ffn_layer1/linear/w'].T)
        s[o + 'mlp.gate_proj.bias'] = t(W[q + 'ff_layer/ffn_layer1/bias/b'])
        s[o + 'mlp.down_proj.weight'] = t(W[q + 'ff_layer/ffn_layer2/linear/w'].T)
        s[o + 'mlp.down_proj.bias'] = t(W[q + 'ff_layer/ffn_layer2/bias/b'])
        s[o + 'mlp.layer_norm.weight'] = t(W[q + 'ff_layer/layer_norm/scale'] + (1.0 if ln_arti1 else 0.0))
        s[o + 'mlp.layer_norm.bias'] = t(W[q + 'ff_layer/layer_norm/bias'])
    return s


_W = None


def yukle(rms_arti1, ln_arti1):
    global _W
    if _W is None:
        _W = dict(np.load(AGIRLIK))
    m = ppd.PatchedTimeSeriesDecoder(ppd.TimesFMConfig())
    m.load_state_dict(durum_sozlugu(_W, rms_arti1, ln_arti1), strict=True)
    return m.eval()


def varsayilan():
    """Öz sınamanın seçtiği dönüşüm: RmsNorm doğrudan γ (ağırlık ort. ≈ 1,08), LayerNorm (1+γ) (ort. ≈ 0).
    Sentetik sınamada (2026-12-01): sinüs MSE/naif 0,002 · eğilim 0,161 · sinüs+eğilim 0,010; diğer üç kombinasyon 0,18–152."""
    return yukle(rms_arti1=False, ln_arti1=True)


@torch.no_grad()
def tahmin(model, baglamlar, h, toplu=64):
    """baglamlar: eşit uzunlukta (32'nin katı) 1-B diziler. Dönen: ortalama [n,h], nicelikler [n,h,10]."""
    ort, tam = [], []
    for k in range(0, len(baglamlar), toplu):
        x = torch.tensor(np.stack(baglamlar[k:k + toplu]), dtype=torch.float32)
        pad = torch.zeros(x.shape[0], x.shape[1] + h)
        f = torch.zeros(x.shape[0], 1, dtype=torch.long)
        m, q = model.decode(x, pad, f, h)
        ort.append(m.numpy()); tam.append(q.numpy())
    return np.concatenate(ort), np.concatenate(tam)


def oz_sinama():
    """Sentetik seriler: dönüşüm doğruysa model naif son-değerden çok daha iyi sürdürür."""
    sys.stdout.reconfigure(encoding='utf-8')
    W = np.load(AGIRLIK)
    rms = [W[f'params/core_layer/stacked_transformer_layer/x_layers_{i}/layer_norm/scale'] for i in range(20)]
    ln = [W[f'params/core_layer/stacked_transformer_layer/x_layers_{i}/ff_layer/layer_norm/scale'] for i in range(20)]
    print(f'RmsNorm ölçeği ort {np.mean(rms):+.3f} (sd {np.std(rms):.3f}) · LayerNorm ölçeği ort {np.mean(ln):+.3f} (sd {np.std(ln):.3f})')
    rng = np.random.default_rng(0)
    T, h, n = 512, 64, 16
    seriler = {}
    t = np.arange(T + h)
    seriler['sinüs(24)'] = [np.sin(2 * np.pi * (t + rng.uniform(0, 24)) / 24) * rng.uniform(1, 5) + rng.uniform(-10, 10) for _ in range(n)]
    seriler['eğilim'] = [rng.uniform(-0.2, 0.2) * t + rng.normal(0, 0.3, len(t)) + rng.uniform(-50, 50) for _ in range(n)]
    seriler['sinüs+eğilim'] = [0.05 * t + 3 * np.sin(2 * np.pi * t / 48) + rng.normal(0, 0.2, len(t)) for _ in range(n)]
    sonuc = {}
    for r1 in (False, True):
        for l1 in (False, True):
            m = yukle(r1, l1)
            t0 = time.time(); satir = []
            for ad, S in seriler.items():
                S = np.array(S)
                p, q = tahmin(m, list(S[:, :T]), h)
                gercek = S[:, T:]
                naif = np.mean((gercek - S[:, T - 1:T]) ** 2)
                oran = float(np.mean((p - gercek) ** 2) / naif)
                sirali = float(np.mean(np.all(np.diff(q[:, :, 1:], axis=-1) >= -1e-6, axis=-1)))
                satir.append(f'{ad} MSE/naif {oran:.3f} nicelik-sıralı {sirali:.2f}')
                sonuc[(r1, l1, ad)] = oran
            print(f'rms+1={int(r1)} ln+1={int(l1)} | ' + ' | '.join(satir) + f' | {time.time() - t0:.1f} sn')
    return sonuc


if __name__ == '__main__':
    oz_sinama()
