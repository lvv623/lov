"""Bilder und Masken für das Projekt ablegen, Kopf verfolgen, breites Gebäudebild fertigstellen

python3 bilder.py bilder <Ordner> <Ziel> i n | python3 bilder.py spur <Ordner> <Ziel> | python3 bilder.py breit <Ordner> <Ziel>
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A, Z = sys.argv[1:4]
N = 770


def maske(i):
    m = cv2.imread(f"{A}/m/{i:04d}.png", 0)
    if i < 262:
        return m
    if os.path.exists(f"{A}/m2/{i:04d}.png"):  # verfeinert mit finger.py
        return cv2.imread(f"{A}/m2/{i:04d}.png", 0)
    # ab hier steht nur noch eine Person im Vordergrund, Vorbeigehende weglassen
    k, l, s, _ = cv2.connectedComponentsWithStats((m > 90).astype(np.uint8))
    if k > 2:
        g = 1 + int(np.argmax(s[1:, 4]))
        m = m * cv2.dilate((l == g).astype(np.uint8), np.ones((9, 9)))
    return m


if modus == "bilder":
    i0, n = int(sys.argv[4]), int(sys.argv[5])
    cv2.setNumThreads(1)
    for q in "fm":
        os.makedirs(f"{Z}/{q}", exist_ok=True)
    for i in range(1 + i0, N + 1, n):
        a = cv2.imread(f"{A}/up/{i:04d}.jpg", 0)
        if a is None:
            a = cv2.resize(cv2.imread(f"{A}/g/{i:04d}.png", 0), (1080, 1920), interpolation=cv2.INTER_CUBIC)
        cv2.imwrite(f"{Z}/f/{i:04d}.jpg", a, [cv2.IMWRITE_JPEG_QUALITY, 92])
        m = cv2.GaussianBlur(cv2.resize(maske(i), (1080, 1920), interpolation=cv2.INTER_CUBIC), (0, 0), 1.6)
        cv2.imwrite(f"{Z}/m/{i:04d}.jpg", m, [cv2.IMWRITE_JPEG_QUALITY, 90])
elif modus == "spur":
    P = []
    for i in range(1, N + 1):
        m = maske(i) > 128
        z = np.nonzero(m.sum(1) > 22)[0]
        y = int(z[0]) if len(z) else 250
        x = np.nonzero(m[y : y + 110])[1]
        P.append((float(np.median(x)) / 576 if len(x) else 0.5, y / 1024))
    P = np.array(P)
    g = np.exp(-0.5 * (np.arange(-24, 25) / 8) ** 2)
    g /= g.sum()
    P = np.stack([np.convolve(np.pad(P[:, k], 24, mode="edge"), g, "valid") for k in (0, 1)], 1)
    T = json.load(open(f"{A}/lage.json"))
    json.dump(dict(kopf=np.round(P, 4).tolist(), lage=[T[str(i)] for i in range(1, N + 1)]), open(f"{Z}/spur.json", "w"))
    print(P[::60].round(2).tolist())
else:
    import onnxruntime as ort

    p = np.load(f"{A}/breit.npy")[94:1106, 334:1298]
    X, Y = 334, 94
    p = np.nan_to_num(p, nan=-1)
    p[690 - Y : 858 - Y, 478 - X : 562 - X] = -1  # Rest einer vorbeigehenden Person
    H, B = p.shape
    # Loch rechts unten: Stufen nach rechts verlängern, Mauer nach unten
    for y in range(H):
        z = np.nonzero(p[y] < 0)[0]
        for a in np.split(z, np.nonzero(np.diff(z) > 1)[0] + 1) if len(z) else ():
            l, r = a[0] - 1, a[-1] + 1
            if Y + y < 742 and l > 500:
                continue
            for x in a:
                if l > 500 and X + x < 1092:
                    p[y, x] = p[y, max(0, 2 * (l - 3) - x)]
                elif r < B:
                    p[y, x] = p[y, min(B - 1, 2 * (r + 4) - x)] if l > 500 else p[y, l - 2] * (1 - (x - l) / (r - l)) + p[y, r + 2] * (x - l) / (r - l)
                else:
                    p[y, x] = p[y, max(0, l - 3)]
    for x in range(B):
        z = np.nonzero(p[: 745 - Y, x] < 0)[0]
        if len(z):
            p[z, x] = p[max(0, z[0] - 14) : max(1, z[0] - 4), x].mean()
    p = cv2.medianBlur(p.astype(np.float32), 3).clip(0, 255)
    o = ort.SessionOptions()
    o.intra_op_num_threads = 2
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    f = np.pad(p, 16, mode="reflect")
    y = np.zeros((H * 2, B * 2), np.float32)
    for a in range(0, H, 160):
        for b in range(0, B, 240):
            c = f[a : a + 192, b : b + 272]
            c = np.pad(c, ((0, 192 - c.shape[0]), (0, 272 - c.shape[1])), mode="edge") / 255
            q = s.run(None, {"x": np.repeat(c[None, None], 3, 1).astype(np.float32)})[0][0].mean(0)[64:-64, 64:-64]
            q = cv2.resize(q, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA) * 255
            u = y[a * 2 : a * 2 + 320, b * 2 : b * 2 + 480]
            u[:] = q[: u.shape[0], : u.shape[1]]
    y = y * 0.75 + cv2.resize(p, (B * 2, H * 2), interpolation=cv2.INTER_CUBIC) * 0.25
    cv2.imwrite(f"{Z}/breit.jpg", y.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
    print(B, H, X, Y)
