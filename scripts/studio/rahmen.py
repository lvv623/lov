"""Nur die Hauptperson behalten und den Ausschnitt um sie führen

python3 rahmen.py trennen <Ordner> i n   m/ + s/ -> p/   Nachbarn über Lage und Helligkeit abziehen
python3 rahmen.py weg     <Ordner>       s/ -> weg.json  Ausschnitt je Bild (x, y, Breite), weich geführt
python3 rahmen.py hoch    <Ordner> i n   f/ -> up/       Ausschnitt auf 1080x1920 hochrechnen (Real-ESRGAN)
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1:3]
i0, n = (int(x) for x in (sys.argv[3:5] or (0, 1)))
N = 685
K = sorted({*range(1, N + 1, 8), N})
cv2.setNumThreads(1)
# Kopf des Nachbarn dahinter: Bild, x, y, Radius
NB = np.array([[1, 207, 512, 24], [17, 206, 511, 24], [33, 219, 506, 25], [49, 232, 506, 27], [65, 234, 500, 29], [81, 225, 505, 31], [97, 207, 505, 32], [113, 200, 505, 34], [129, 192, 523, 38], [145, 190, 536, 40], [161, 190, 528, 40], [177, 198, 532, 36], [193, 207, 528, 34], [209, 211, 523, 31], [225, 217, 523, 30], [241, 219, 515, 29], [257, 225, 523, 27], [273, 219, 519, 27], [289, 217, 515, 27], [305, 232, 509, 25], [321, 234, 513, 24], [337, 240, 509, 24], [353, 242, 505, 24], [369, 242, 500, 24], [385, 236, 500, 24], [401, 236, 500, 23], [417, 250, 500, 23], [433, 255, 498, 23], [449, 246, 496, 23], [465, 234, 502, 24], [481, 226, 500, 24], [497, 211, 500, 25], [513, 202, 494, 26], [529, 196, 494, 28], [545, 196, 494, 27], [569, 186, 494, 29], [593, 173, 504, 33], [617, 163, 513, 36], [641, 159, 519, 38], [665, 158, 527, 37], [685, 172, 521, 35]], float)
# Kopf der Hauptperson, wird nie angeschnitten
HP = np.array([[5, 269, 475, 27], [27, 273, 461, 29], [49, 298, 456, 33], [71, 317, 448, 38], [93, 323, 442, 48], [115, 288, 436, 52], [137, 330, 442, 73], [159, 349, 436, 92], [181, 294, 486, 63], [203, 288, 484, 50], [225, 298, 481, 44], [247, 298, 481, 42], [269, 311, 475, 38], [291, 298, 475, 35], [313, 288, 486, 29], [335, 288, 477, 27], [357, 294, 467, 25], [379, 294, 475, 25], [401, 307, 467, 25], [423, 311, 477, 25], [445, 298, 475, 23], [467, 288, 475, 25], [489, 292, 471, 27], [511, 292, 448, 29], [533, 265, 465, 33], [555, 269, 461, 38], [577, 298, 461, 52], [599, 234, 452, 63], [621, 255, 436, 67], [643, 269, 467, 86], [665, 269, 481, 77]], float)
X, Y = np.meshgrid(np.arange(576, dtype=np.float32), np.arange(1024, dtype=np.float32))
if modus == "trennen":
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    grau = {}

    def g(i):
        if i not in grau:
            grau[i] = cv2.cvtColor(cv2.imread(f"{A}/f/{i:04d}.png"), cv2.COLOR_BGR2GRAY)
        return grau[i]

    for i in range(1 + N * i0 // n, 1 + N * (i0 + 1) // n):
        a = max(k for k in K if k <= i)
        b = min(k for k in K if k >= i)
        s = np.zeros((1024, 576), np.float32)
        for k in {a, b}:
            f = dis.calc(g(i), g(k), None) if k != i else np.zeros((1024, 576, 2), np.float32)
            s = np.maximum(s, cv2.remap(cv2.imread(f"{A}/s/{k:04d}.png", 0), X + f[..., 0], Y + f[..., 1], cv2.INTER_LINEAR) / 255.0)
        x_, y_, r = (np.interp(i, NB[:, 0], NB[:, j]) for j in (1, 2, 3))
        B = cv2.imread(f"{A}/f/{i:04d}.png").astype(np.float32) / 255
        m = cv2.imread(f"{A}/m/{i:04d}.png", 0) / 255.0
        zeilen = np.where((s > 0.5).any(1))[0]
        oben, unten = zeilen[0], zeilen[-1]
        # alles rechts von Jacke und Bein gehört anderen
        re = np.array([np.where(s[y] > 0.5)[0].max() if (s[y] > 0.5).any() else 0 for y in range(1024)], np.float32)
        re[unten:] = re[unten]
        re[: oben + 1] = re[oben : oben + 12].max()
        re = cv2.GaussianBlur(cv2.dilate(re[:, None], np.ones((31, 1))), (1, 61), 10)[:, 0]
        hx, hy, hr = (np.interp(i, HP[:, 0], HP[:, j]) for j in (1, 2, 3))
        weg = np.clip((X - re[:, None] - 8) / 5, 0, 1)
        weg = np.maximum(weg, np.clip((oben - 40 - Y) / 5, 0, 1) * (X > x_ + 2 * r))
        # links vom Nachbarn: in den weiten Einstellungen nur andere Leute und der Tisch
        if r < 26:
            weg = np.maximum(weg, np.clip((x_ - 1.6 * r - X) / 5, 0, 1))
        # der Nachbar selbst: dunkle Kleidung und Kopf weg, helle Hände und Ärmel davor bleiben
        L = cv2.GaussianBlur(B.max(2), (0, 0), 1.5)
        haut = cv2.GaussianBlur(B[..., 2] - B[..., 0], (0, 0), 2)
        kopf = np.clip((1.45 - np.hypot((X - x_) / r, (Y - y_) / (1.2 * r))) / 0.2, 0, 1)
        leib = (Y > y_ - 1.4 * r) * np.clip((y_ + 8 * r - Y) / (2.5 * r), 0, 1) * (X < x_ + 3.4 * r)
        nah = cv2.GaussianBlur(cv2.dilate(s, np.ones((9, 9))), (0, 0), 2)
        hell = np.clip((L - 0.17) / 0.06, 0, 1)
        heller = np.clip((L - 0.5) / 0.1, 0, 1) * np.clip((haut - 0.08) / 0.05, 0, 1)
        if 58 <= i <= 81:  # die Hand geht vor dem Kopf des Nachbarn vorbei: nur sein Gesicht bleibt weg
            hand = np.clip((L - 0.27) / 0.06, 0, 1) * np.clip((haut - 0.045) / 0.03, 0, 1)
            gross = 0.45 if 61 <= i <= 67 or 72 <= i <= 78 else 1
            gesicht = np.clip((1 - np.hypot((X - x_ - 0.1 * r) / (0.95 * r * gross), (Y - y_ - 0.1 * r) / (0.7 * r * gross))) / 0.2, 0, 1)
            heller = np.maximum(heller, cv2.morphologyEx((hand * (1 - gesicht)).astype(np.float32), cv2.MORPH_CLOSE, np.ones((7, 7))))
        weg = np.maximum(weg, leib * (1 - nah) * (1 - np.where(kopf > 0.5, heller, hell)))
        weg *= 1 - np.clip((1.12 - np.hypot((X - hx) / (0.8 * hr), (Y - hy) / (1.25 * hr))) / 0.15, 0, 1)
        q = m * (1 - weg)
        # nur Flecken behalten, die mit der Person zusammenhängen
        c, Z, st, _ = cv2.connectedComponentsWithStats((q > 0.25).astype(np.uint8))
        gut = np.zeros(c)
        for k in range(1, c):
            gut[k] = st[k, 4] > 150 and (s[Z == k] > 0.5).any() or (st[k, 4] > 0.75 * r * r and haut[Z == k].mean() > 0.07 and L[Z == k].mean() > 0.3 and st[k, 1] > hy - 1.8 * hr and not (i < 131 and st[k, 0] + st[k, 2] / 2 < x_ - 1.1 * r and st[k, 1] + st[k, 3] / 2 > y_ + 3 * r))
        q *= cv2.GaussianBlur(gut[Z].astype(np.float32), (0, 0), 1)
        # kleine Löcher schließen
        q = np.maximum(q, m * cv2.morphologyEx(q.astype(np.float32), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))))
        cv2.imwrite(f"{A}/{os.environ.get('ZIEL', 'p')}/{i:04d}.png", (q * 255).clip(0, 255).astype(np.uint8))
        for k in [k for k in grau if k < a]:
            del grau[k]
elif modus == "weg":
    from scipy.ndimage import gaussian_filter1d, median_filter

    v = []
    for k in K:
        s = cv2.imread(f"{A}/s/{k:04d}.png", 0) > 127
        y = np.where(s.any(1))[0]
        o = y[0]
        q = s[o : o + max(60, int(0.5 * (y[-1] - o)))]
        x = np.where(q.sum(0) > 0.12 * q.shape[0])[0]
        v.append([o, x[-1], x[-1] - x[0]])
    v = median_filter(np.array(v, float), (3, 1))
    o, r, b = (gaussian_filter1d(np.interp(np.arange(1, N + 1), K, v[:, j]), 9, mode="nearest") for j in range(3))
    b = gaussian_filter1d(b, 14, mode="nearest")
    B = (b * 3.35).clip(326, 576)
    x = (r - 0.5 * b - 0.03 * B - B / 2).clip(0, 576 - B)
    y = (o - 0.345 * B * 16 / 9).clip(0, 1024 - B * 16 / 9)
    json.dump([[round(float(q), 2) for q in z] for z in zip(x, y, B)], open(f"{A}/weg.json", "w"))
    print([(k, [round(float(q)) for q in (x[k - 1], y[k - 1], B[k - 1])]) for k in K[::4]])
else:
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    W = json.load(open(f"{A}/weg.json"))
    for i in range(1 + i0, N + 1, n):
        p = f"{A}/up/{i:04d}.jpg"
        if os.path.exists(p):
            continue
        x0, y0, b0 = W[i - 1]
        a = cv2.imread(f"{A}/f/{i:04d}.png")
        aus = lambda b: cv2.warpAffine(a, np.array([[b / b0, 0, (0.5 - x0) * b / b0 - 0.5], [0, b / b0, (0.5 - y0) * b / b0 - 0.5]]), (b, b * 16 // 9), flags=cv2.INTER_CUBIC if b >= b0 else cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
        k = 360 if b0 < 440 else 432
        q = (cv2.GaussianBlur(aus(k), (0, 0), 0.35) if b0 > k else aus(k))[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        H = k * 16 // 9
        y = np.zeros((H * 4, k * 4, 3), np.float32)
        for t in range(0, H, 160):
            u, v = max(0, t - 16), min(H, t + 176)
            z = s.run(None, {"x": q[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4 : (t + 160) * 4] = z[(t - u) * 4 : (min(H, t + 160) - u) * 4]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1080, 1920), interpolation=cv2.INTER_AREA) * 255
        cv2.imwrite(p + ".t.jpg", (y * 0.75 + aus(1080) * 0.25).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
