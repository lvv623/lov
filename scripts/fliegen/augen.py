"""Augenoeffnungen der Maske verfolgen: python3 augen.py <Arbeitsordner> -> src/fliegen/augen.json

Je Bild (60 fps): linkes x, y, rechtes x, y (0-1 von oben links) oder null, wenn die Hand davor ist.
"""
import json
import sys
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

A, N, F = sys.argv[1], 601, 2.5
bild = lambda i: cv2.imread(f"{A}/up/{i + 1:04d}.jpg")
K = lambda b: cv2.resize(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY), (720, 1280), interpolation=cv2.INTER_AREA)
v = K(bild(60))[355:415, 315:395]  # Logo auf der Maske
P = np.full((N, 5), np.nan)
for i in list(range(0, 132)) + list(range(322, N)):
    b = bild(i)
    r = cv2.matchTemplate(K(b)[240:560, 220:500], v, cv2.TM_CCOEFF_NORMED)
    _, g, _, (x, y) = cv2.minMaxLoc(r)
    if g < 0.6:
        continue
    cx, cy = (220 + x + 40) * 2, (240 + y + 30) * 2
    q = [cx, cy]
    for dx, dy, w, h in ((-76, -95, 34, 42), (60, -92, 24, 22)):
        f = b[cy + dy - h : cy + dy + h, cx + dx - w : cx + dx + w].astype(float)
        s = np.clip(f.mean(2) - 48, 0, 60)
        yy, xx = np.mgrid[-h:h, -w:w]
        s *= np.exp(-(xx**2) / (w * w) - yy**2 / (h * h))
        q += [cx + dx + (s * xx).sum() / (s.sum() + 300), cy + dy + (s * yy).sum() / (s.sum() + 300)]
    P[i] = [q[2], q[3], q[4], q[5], g]
ok = ~np.isnan(P[:, 0])
t = np.arange(1440) / 60 * 25
aus = []
for k, g in ((0, 1440), (1, 2560), (2, 1440), (3, 2560)):
    z = np.interp(np.arange(N), np.flatnonzero(ok), P[ok, k])
    aus.append(np.interp(t, np.arange(N), gaussian_filter1d(median_filter(z, 5), 1.0)) / g)
gut = np.interp(t, np.arange(N), ok.astype(float)) > 0.99
json.dump([[round(float(a[n]), 4) for a in aus] if gut[n] else None for n in range(1440)], open("src/fliegen/augen.json", "w"), separators=(",", ":"))
print("gefunden", int(ok.sum()), "Guete min", np.nanmin(P[:, 4]))
