"""Zwischenbilder auf 60 fps -> <Ziel>/b und <Ziel>/m:  python3 film.py <Ordner> <Ziel> i n   (PROBE=Bild,Bild… für einzelne)"""
import json
import os
import sys

import cv2
import numpy as np

A, Z, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cv2.setNumThreads(1)
BILDER, FW, FH = 1704, 360, 640
for d in "bm":
    os.makedirs(f"{Z}/{d}", exist_ok=True)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
X = {g: np.meshgrid(np.arange(g[0], dtype=np.float32), np.arange(g[1], dtype=np.float32)) for g in ((1080, 1920), (576, 1024))}
lager, fluss, W = {}, {}, json.load(open(f"{A}/weg.json"))


def hol(i):
    if i not in lager:
        while len(lager) > 3:
            lager.pop(next(iter(lager)))
        p = f"{A}/up/{i:04d}.jpg"
        x, y, b0 = W[i - 1]
        aus = lambda q, b: cv2.warpAffine(q, np.array([[b / b0, 0, (0.5 - x) * b / b0 - 0.5], [0, b / b0, (0.5 - y) * b / b0 - 0.5]]), (b, b * 16 // 9), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        b = cv2.imread(p) if os.path.exists(p) else aus(cv2.imread(f"{A}/f/{i:04d}.png"), 1080)
        lager[i] = b, aus(cv2.imread(f"{A}/p/{i:04d}.png", 0), 576), cv2.cvtColor(cv2.resize(b, (FW, FH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    return lager[i]


def zieh(b, f, k):
    g = b.shape[1::-1]
    f = cv2.resize(f, g) * (g[0] / FW) * k
    return cv2.remap(b, X[g][0] - f[..., 0], X[g][1] - f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


L = [int(x) for x in os.environ["PROBE"].split(",")] if os.environ.get("PROBE") else range(BILDER)[BILDER * i0 // n : BILDER * (i0 + 1) // n]
for f in L:
    if os.path.exists(f"{Z}/m/{f:04d}.jpg"):
        continue
    t = f / 60 * 24
    i, k = int(t) + 1, t - int(t)
    a = hol(i)
    if k < 0.04:
        r = a[:2]
    else:
        b = hol(i + 1)
        if i not in fluss:
            fluss.clear()
            fluss[i] = dis.calc(a[2], b[2], None), dis.calc(b[2], a[2], None)
        v, w = fluss[i]
        P = [(zieh(a[j], v, k), zieh(b[j], w, 1 - k)) for j in (0, 1)]
        # wo die beiden gezogenen Bilder nicht zusammenpassen (schnelle Hände), nur das nähere nehmen
        d = cv2.resize(np.abs(P[0][0].astype(np.int16) - P[0][1]).max(2).astype(np.float32), (FW, FH), interpolation=cv2.INTER_AREA)
        u = np.clip((cv2.GaussianBlur(d, (0, 0), 3) - 9) / 12, 0, 1)
        q = k * (1 - u) + float(k > 0.5) * u
        r = []
        for x0, x1 in P:
            z = cv2.resize(q, x0.shape[1::-1])
            z = z[..., None] if x0.ndim == 3 else z
            r.append((x0 * (1 - z) + x1 * z).astype(np.uint8))
    for o, x in zip("bm", r):
        cv2.imwrite(f"{Z}/{o}/{f:04d}.jpg", x, [cv2.IMWRITE_JPEG_QUALITY, 93])
