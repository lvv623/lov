"""Schnittplan auf den Bass -> src/italien/plan.json:  python3 plan.py <Ordner aus aufbereiten.py>"""
import json
import os
import sys

import cv2
import numpy as np

AB, BIS = 14.6, 37.7
A = sys.argv[1]
# Kennung, Szene, ab (Lied), Ausschnitt der Szene (0–1, rückwärts möglich), Bildmitte x/y (von oben), Zoom
S = [
    ("s0", "zimmer", 14.6, 0, 1, 0.5, 0.5, 1.02), ("s1", "tank", 15.58, 0, 0.5, 0.52, 0.5, 1.02), ("s2", "rot", 16.43, 0.9, 0.05, 0.6, 0.5, 1.02), ("s3", "fahr", 17.35, 0, 0.75, 0.55, 0.5, 1.1), ("s4", "schuh", 17.92, 0, 1, 0.45, 0.5, 1.08),
    ("s5", "tunnel", 18.67, 0, 1, 0.5, 0.5, 1.05), ("s6", "palme", 19.13, 0.4, 1, 0.5, 0.5, 1.04), ("s7", "paar", 20.2, 0, 1, 0.55, 0.5, 1.02), ("s8", "kueste", 20.84, 0, 1, 0.5, 0.5, 1.02), ("s9", "sie", 21.83, 0, 1, 0.45, 0.5, 1.1),
    ("s10", "tank", 22.85, 0.5, 1, 0.52, 0.45, 1.1), ("s11", "ruecken", 23.84, 0, 1, 0.42, 0.5, 1.04), ("s12", "zeig", 24.88, 0, 0.6, 0.55, 0.45, 1.12), ("s13", "ampel", 25.21, 0, 0.35, 0.5, 0.5, 1.0), ("s14", "auto", 25.56, 0, 0.7, 0.55, 0.45, 1.12),
    ("s15", "spiegel", 26.06, 0, 1, 0.52, 0.5, 1.05), ("s16", "lift", 26.42, 0, 1, 0.52, 0.5, 1.03), ("s17", "palme", 27.5, 0.75, 0.35, 0.5, 0.45, 1.12), ("s18", "tacho", 28.28, 0, 0.6, 0.42, 0.6, 1.1), ("s19", "lenk", 29.26, 0, 1, 0.55, 0.5, 1.12),
    ("s20", "fahr", 30.12, 0.2, 1, 0.55, 0.45, 1.04), ("s21", "ruecken", 31.0, 0.3, 1, 0.42, 0.55, 1.2), ("s22", "maut", 32.4, 0, 1, 0.5, 0.5, 1.03), ("s23", "alpen", 33.1, 0, 1, 0.5, 0.5, 1.02), ("s24", "radio", 33.7, 0, 1, 0.45, 0.5, 1.06),
    ("s25", "blau", 34.6, 0, 1, 0.5, 0.5, 1.02), ("s26", "huegel", 35.6, 0, 1, 0.5, 0.5, 1.03),
]
Z = json.load(open(f"{A}/zeiten.json"))
spuren, licht = [], {}
for j, (id, clip, a, p, q, x, y, z) in enumerate(S):
    f0, f1 = round((a - AB) * 60), round(((S[j + 1][2] if j + 1 < len(S) else BIS) - AB) * 60)
    u, v = Z[clip][0], Z[clip][-1]
    n = f1 - f0
    spuren.append(dict(id=id, clip=clip, von=f0, aus=[x, round(1 - y, 3), z], q=[round(u + (v - u) * (p + (q - p) * f / (n - 1)), 4) for f in range(n)]))
    if clip not in licht:  # Szenen auf eine gemeinsame Helligkeit bringen
        i = len(Z[clip]) // 2
        b, m = cv2.imread(f"{A}/f/{clip}_{i:03d}.png")[:, :, ::-1] / 255, cv2.imread(f"{A}/m/{clip}_{i:03d}.png", 0) / 255
        L = b @ [0.3, 0.59, 0.11]
        g, k = (L * (1 - m)).sum() / (1 - m).sum(), (L * m).sum() / max(1, m.sum())
        himmel = clip in ("kueste", "palme", "paar", "ampel", "maut", "alpen", "blau", "huegel")
        ziel = 0.3 if m.mean() < 0.01 else 0.2
        licht[clip] = [round(float(np.clip(ziel / max(g, 0.01) ** 1.1, 0.62, 2.2)), 2), round(float(np.clip(0.4 / max(k, 0.01), 0.6, 2.1 if himmel else 2.4)), 2)]
json.dump(dict(ab=AB, bilder=round((BIS - AB) * 60), mosh=["s2", "s16"], licht=licht, spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/italien/plan.json", "w"), separators=(",", ":"))
print(round((BIS - AB) * 60), "Bilder", licht)
