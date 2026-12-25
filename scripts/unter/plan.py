"""Schnittplan auf Takt und Tempo-Verläufe -> src/unter/plan.json:  python3 plan.py <Ordner>

Ein Takt = 0,7084 s, Takt 0 = 4,87 s im Lied. Verlauf: aus = schnell nach langsam, ein = langsam nach schnell, s = schnell-langsam-schnell, fest = Standbild
"""
import json
import math
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

A = sys.argv[1]
T0, TAKT, AB = 4.87, 0.7084, 4.87 - 0.7084
S = [
    (-1, "n3", 1.14, 1.7, "lin", "schnitt"), (0, "n4", 2.2, 3.05, "aus", "weiss"), (1.5, "vorn", 7.42, 7.8, "ein", "zoom"), (2, "fahrt", 3.3, 4.5, "aus", "wisch"), (2.78, "n2", 0.56, 1.06, "aus", "zoom"), (4, "n2", 1.06, 1.06, "fest", "weiss"),
    (4.5, "lauf", 0.6, 1.9, "ein", "wisch"), (5, "weit", 4.97, 5.9, "aus", "schwarz"), (6, "ruecken", 23.2, 25.0, "s", "zoom"), (7, "n1", 0.02, 0.3, "aus", "weiss"), (7.5, "n6", 5.03, 6.0, "aus", "wisch"), (9, "nah", 25.25, 26.6, "aus", "zoom"),
    (10.5, "nacht", 17.15, 18.2, "s", "schwarz"), (11.5, "n7", 6.1, 7.2, "aus", "wisch"), (13, "n7", 7.3, 8.1, "aus", "weiss"), (14, "kueche", 14.3, 15.0, "s", "schwarz"), (15, "wand", 10.25, 11.2, "aus", "wisch"), (16, "wand", 11.2, 11.2, "fest", "weiss"),
    (16.5, "auto", 11.5, 13.3, "ein", "wisch"), (17, "n5", 3.15, 4.3, "aus", "schwarz"), (18, "nacht", 18.1, 18.85, "aus", "weiss"), (18.75, "kueche", 16.25, 17.0, "aus", "zoom"), (19.5, "brust", 19.0, 20.4, "s", "wisch"), (21, "n4", 3.03, 2.2, "aus", "weiss"),
    (22, "fahrt", 2.6, 3.3, "aus", "wisch"), (22.75, "n5", 3.6, 4.3, "aus", "zoom"), (23.5, "n3", 1.65, 2.13, "lin", "schwarz"), (24.18, "vorn", 7.8, 8.48, "aus", "weiss"), (25.5, "ruecken", 22.8, 23.6, "ein", "wisch"), (26.25, "n6", 5.3, 5.95, "aus", "schwarz"),
    (27, "nah", 26.65, 27.45, "s", "zoom"), (28.5, "nacht", 17.2, 17.95, "aus", "weiss"), (29.25, "n7", 6.5, 7.7, "aus", "wisch"), (30.25, "brust", 20.4, 21.4, "aus", "zoom"), (31, "n2", 0.56, 0.95, "aus", "weiss"),
    (31.5, "n1", 0.05, 0.15, "lin", "schwarz"), (31.625, "nacht", 18.3, 18.45, "lin", "schnitt"), (31.75, "n7", 7.8, 7.95, "lin", "weiss"), (31.875, "fahrt", 3.9, 4.05, "lin", "schnitt"), (32, "n2", 1.0, 1.06, "aus", "weiss"),
]
ENDE = 33.6
V = dict(lin=lambda x: x, aus=lambda x: 1 - (1 - x) ** 2.6, ein=lambda x: x**2.4, s=lambda x: x + 0.86 * math.sin(2 * math.pi * x) / (2 * math.pi), fest=lambda x: 0)
Z = json.load(open(f"{A}/zeiten.json"))
augen = json.load(open(f"{A}/augen.json")) if os.path.exists(f"{A}/augen.json") else {}
lage = {}
for c in {s[1] for s in S}:
    L = []
    for i in range(len(Z[c])):
        m = cv2.imread(f"{A}/m/{c}_{i:03d}.png", 0)
        if m is None:
            sys.exit(f"Maske fehlt: {c}_{i:03d}")
        m = m > 120
        z, s = m.sum(1), m.sum(0)
        y = np.flatnonzero(z > 25)
        x = np.flatnonzero(s > 40)
        L.append([(s * np.arange(len(s))).sum() / max(1, s.sum()) / m.shape[1], (y[0] if len(y) else 200) / m.shape[0], (x[0] if len(x) else 0) / m.shape[1], (x[-1] if len(x) else 959) / m.shape[1]])
    lage[c] = gaussian_filter1d(np.array(L), 2.5, axis=0, mode="nearest")
f = lambda t: round((T0 + t * TAKT - AB) * 60)
spuren = []
for i, (t, c, a, b, v, u) in enumerate(S):
    f0, f1 = f(t), f(S[i + 1][0] if i + 1 < len(S) else ENDE)
    q = [round(a + (b - a) * V[v](k / (f1 - f0)), 4) for k in range(f1 - f0)]
    o = dict(id=f"s{i:02d}", clip=c, von=f0, art=v, uebergang=u, q=q, lage=[[round(float(np.interp(x, Z[c], lage[c][:, j])), 4) for j in range(4)] for x in q])
    A_ = [(z, augen[f"{c}_{k:03d}.jpg"]) for k, z in enumerate(Z[c]) if augen.get(f"{c}_{k:03d}.jpg")]
    if A_ and any(min(abs(z - x) for z, _ in A_) < 0.09 for x in q):
        W = gaussian_filter1d(np.array([e[:4] for _, e in A_]), 0.8, axis=0, mode="nearest")
        o["augen"] = [[round(float(np.interp(x, [z for z, _ in A_], W[:, j])), 4) for j in range(4)] for x in q]
    spuren.append(o)
json.dump(dict(ab=AB, takt=TAKT, bilder=f(ENDE), mosh=[], spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/unter/plan.json", "w"), separators=(",", ":"))
json.dump(sorted({f"{s['clip']}_{k:03d}.jpg" for s in spuren if s["id"] in ("s04", "s05", "s11", "s14", "s17", "s21", "s34", "s39") for k, z in enumerate(Z[s["clip"]]) if min(s["q"]) - 0.05 < z < max(s["q"]) + 0.05}), open(f"{A}/suche.json", "w"))
print(len(S), "Einstellungen,", f(ENDE), "Bilder,", round(f(ENDE) / 60, 1), "s")
