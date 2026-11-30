# aggr-native/pine/kirilim_sinyali.pine'ın satır satır Python karşılığı; replay/kirilim_kontrol.mjs çıktısıyla karşılaştırır.
# Kullanım: node replay/kirilim_kontrol.mjs [küme ...] && python -I -X utf8 replay/kirilim_pine_kontrol.py
import json, os

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADLAR = ['guclu', 'net', 'hacim', 'uc', 'er', 'donus', 'onay', 'buyuk']

def pine(B, acik):
    f1, f2, f3, f4, f5, f6, f7, f8 = (a in acik for a in ADLAR)
    n = len(B); H = [x[2] for x in B]; L = [x[3] for x in B]; C = [x[4] for x in B]; V = [x[5] for x in B]
    atr = [0.0] * n; s = 0; bekY = 0; bekV = None; out = []
    for i in range(n):
        h1 = H[i-1] if i >= 1 else H[i]; l1 = L[i-1] if i >= 1 else L[i]
        tr = H[i] - L[i] if i == 0 else max(H[i] - L[i], abs(H[i] - C[i-1]), abs(L[i] - C[i-1]))
        atr[i] = tr if i == 0 else atr[i-1] + (tr - atr[i-1]) / min(14, i + 1)
        atr1 = atr[i-1] if i >= 1 else atr[i]
        boy = H[i] - L[i]
        g1L = boy > 0 and (C[i] - L[i]) / boy >= 2.0 / 3.0
        g1S = boy > 0 and (H[i] - C[i]) / boy >= 2.0 / 3.0
        g2L = C[i] - h1 >= 0.25 * atr1
        g2S = l1 - C[i] >= 0.25 * atr1
        g3 = i >= 20 and V[i] > sum(V[i-20:i]) / 20
        g4L = i >= 3 and C[i] > max(H[i-1], H[i-2], H[i-3])
        g4S = i >= 3 and C[i] < min(L[i-1], L[i-2], L[i-3])
        if i >= 14:
            yol = sum(abs(C[k] - C[k-1]) for k in range(i - 13, i + 1))
            g5 = yol > 0 and abs(C[i] - C[i-14]) / yol >= 0.3
        else:
            g5 = False
        if i >= 20:
            tep5 = max(H[i-4:i+1]); tep20 = max(H[i-19:i+1]); dip5 = min(L[i-4:i+1]); dip20 = min(L[i-19:i+1])
            dip20_1 = min(L[i-20:i]); tep20_1 = max(H[i-20:i])
            g6S = tep5 >= tep20 or C[i] < dip20_1
            g6L = dip5 <= dip20 or C[i] > tep20_1
        else:
            g6S = g6L = False
        if i >= 49:
            orta = (max(H[i-49:i+1]) + min(L[i-49:i+1])) / 2
            g8L = C[i] > orta; g8S = C[i] < orta
        else:
            g8L = g8S = False
        gecL = (not f1 or g1L) and (not f2 or g2L) and (not f3 or g3) and (not f4 or g4L) and (not f5 or g5) and (not f6 or g6L) and (not f8 or g8L)
        gecS = (not f1 or g1S) and (not f2 or g2S) and (not f3 or g3) and (not f4 or g4S) and (not f5 or g5) and (not f6 or g6S) and (not f8 or g8S)
        aday = (1 if C[i] > h1 else -1 if C[i] < l1 else 0) if i >= 1 else 0
        gec = gecL if aday == 1 else gecS if aday == -1 else False
        yon = 0
        if f7:
            if bekY != 0 and (C[i] > bekV if bekY > 0 else C[i] < bekV):
                yon = bekY
            if aday != 0 and gec:
                bekY = aday; bekV = h1 if aday > 0 else l1
            else:
                bekY = 0
        elif aday != 0 and gec:
            yon = aday
        if yon != 0:
            s = yon
        out.append(s)
    return out

def main():
    k = json.load(open(os.path.join(KOK, 'data', 'results', 'kirilim-kontrol.json')))
    tam = True
    for ad, v in k.items():
        satir = []
        for kume, js in v['sonuc'].items():
            p = pine(v['bars'], [] if kume == 'temel' else kume.split('+'))
            ayni = sum(1 for a, b in zip(p, js) if a == b)
            don = sum(1 for i in range(1, len(p)) if p[i] != p[i-1] and p[i-1] != 0)
            tam &= ayni == len(js)
            satir.append(f"{kume}: %{100 * ayni / len(js):.1f} ({don} ok)")
        print(ad, len(v['bars']), 'mum ·', ' · '.join(satir))
    print('SONUÇ:', 'Pine mantığı test koduyla BİREBİR aynı' if tam else 'FARK VAR')

if __name__ == '__main__':
    main()
