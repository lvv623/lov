"""Zwischenbilder auf 60 fps:  python3 film.py <Ordner> <Ziel> i n   (PROBE=Bild,Bild… für einzelne Bilder)"""
import json
import os
import sys

import cv2
import numpy as np

A, Z, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cv2.setNumThreads(1)
W, H, FW, FH = 1920, 1080, 640, 360
plan = json.load(open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/nachtblau/plan.json"))
zeiten = json.load(open(f"{A}/zeiten.json"))
os.makedirs(f"{Z}/b", exist_ok=True)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
lager, fluss = {}, {}


def hol(c, i):
    if (c, i) not in lager:
        if len(lager) > 5:
            lager.pop(next(iter(lager)))
        g = f"{A}/up/{c}_{i:03d}.jpg"
        if os.path.exists(g):
            b = cv2.imread(g)
        elif os.environ.get("PROBE"):
            b = cv2.resize(cv2.imread(f"{A}/f/{c}_{i:03d}.png"), (W, H), interpolation=cv2.INTER_CUBIC)
        else:
            sys.exit(f"fehlt: {g}")
        lager[c, i] = b, cv2.cvtColor(cv2.resize(b, (FW, FH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    return lager[c, i]


def zieh(b, f, k):
    g = cv2.resize(f, (W, H)) * (W / FW) * k
    return cv2.remap(b, X - g[..., 0], Y - g[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def bild(c, t):
    z = zeiten[c]
    t = min(max(t, z[0]), z[-1] - 1e-4)
    i = min(max(0, int(np.searchsorted(z, t, "right")) - 1), len(z) - 2)
    k = (t - z[i]) / (z[i + 1] - z[i])
    a = hol(c, i)
    if k < 0.04:
        return a[0]
    b = hol(c, i + 1)
    if k > 0.96:
        return b[0]
    if (c, i) not in fluss:
        fluss.clear()
        d = cv2.absdiff(a[1], b[1]).mean()
        fluss[c, i] = None if d > 26 else (dis.calc(a[1], b[1], None), dis.calc(b[1], a[1], None))
    if fluss[c, i] is None:  # Bilder zu verschieden: nicht mischen
        return a[0] if k < 0.5 else b[0]
    v, r = fluss[c, i]
    return cv2.addWeighted(zieh(a[0], v, k), 1 - k, zieh(b[0], r, 1 - k), k, 0)


auftrag = [(s, f) for s in plan["spuren"] for f in range(len(s["q"]))]
if os.environ.get("PROBE"):
    w = {int(x) for x in os.environ["PROBE"].split(",")}
    auftrag, i0, n = [(s, f) for s, f in auftrag if s["von"] + f in w], 0, 1
for s, f in auftrag[len(auftrag) * i0 // n:len(auftrag) * (i0 + 1) // n]:
    p = f"{Z}/b/{s['id']}_{f:04d}.jpg"
    if not os.path.exists(p):
        cv2.imwrite(p, bild(s["clip"], s["q"][f]), [cv2.IMWRITE_JPEG_QUALITY, 93])
