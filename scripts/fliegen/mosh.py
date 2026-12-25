"""Datamosh: die Bewegung der folgenden Filmbilder verschiebt die Bildpunkte eines stehen gebliebenen Bildes.

python3 mosh.py <Ziel>; schreibt <Ziel>/mosh/{b,m}/<Bild>.jpg fuer FENSTER (wie fehlende Vollbilder in einem Videostrom).
"""
import os
import sys
import cv2
import numpy as np

Z = sys.argv[1]
W, H, B = 1080, 1920, 24
# erstes Bild, letztes Bild, Verstaerkung der Bewegung, uebernommenes Startbild (None = dasselbe)
FENSTER = [(342, 369, 1.25, None), (777, 798, 1.0, None), (1298, 1321, 5.0, None)]
rng = np.random.default_rng(5)
bild = lambda o, n: cv2.resize(cv2.imread(f"{Z}/{o}/{n:04d}.jpg", 1 if o == "b" else 0), (W, H), interpolation=cv2.INTER_AREA)
grau = lambda b: cv2.resize(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
gross = lambda k: cv2.resize(k, (W, H), interpolation=cv2.INTER_NEAREST)
for o in "bm":
    os.makedirs(f"{Z}/mosh/{o}", exist_ok=True)
for a, e, gain, start in FENSTER:
    sb, sm, vor = bild("b", start or a), bild("m", start or a), grau(bild("b", a - 1))
    for n in range(a, e + 1):
        b, m = bild("b", n), bild("m", n)
        g = grau(b)
        f = cv2.calcOpticalFlowFarneback(g, vor, None, 0.5, 3, 19, 3, 5, 1.1, 0) * 4 * gain
        vor = g
        # ein Vektor je Makroblock, auf ganze Bildpunkte gerundet
        k = cv2.resize(f, (W // B, H // B), interpolation=cv2.INTER_AREA)
        k = np.round(k + rng.normal(0, 0.5, k.shape) * (np.abs(k) > 0.8))
        q = gross(k.astype(np.float32))
        sb = cv2.remap(sb, gx + q[..., 0], gy + q[..., 1], cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
        sm = cv2.remap(sm, gx + q[..., 0], gy + q[..., 1], cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
        # einzelne Bloecke bekommen frische Daten, am Ende fast alle
        neu = 0.025 if n < e - 4 else 0.3 + 0.12 * (n - e + 4)
        r = gross((rng.random((H // B // 2, W // B // 2)) < neu).astype(np.uint8)).astype(bool)
        sb[r], sm[r] = b[r], m[r]
        cv2.imwrite(f"{Z}/mosh/b/{n:04d}.jpg", sb, [cv2.IMWRITE_JPEG_QUALITY, 93])
        cv2.imwrite(f"{Z}/mosh/m/{n:04d}.jpg", sm, [cv2.IMWRITE_JPEG_QUALITY, 95])
    print(a, e)
