"""Bildmitten der beiden Hälften je Einstellung aus den fertigen Masken messen und in satz.json eintragen

python3 sicht.py <Ziel> <Name>   <Ziel>/<Name>/m, f, schnitte.json, satz.json
"""
import json
import sys

import cv2
import numpy as np

O = f"{sys.argv[1]}/{sys.argv[2]}"
S, C = json.load(open(f"{O}/satz.json")), json.load(open(f"{O}/schnitte.json"))
ENDE = len(json.load(open(f"{O}/kopf.json"))) / 60
G = sorted({0.0, *C, ENDE})
B, H = 256, 144


def lies(q, j):
    b = cv2.imread(f"{O}/{q}/{j:04d}.jpg", 0)
    return None if b is None else cv2.resize(b, (B, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def lage(a, e):
    """Zoom und feste Mitte (links, rechts, Höhe); ohne Mitte folgt das Bild der Person"""
    J = np.unique(np.linspace(a * 60 + 1, e * 60 - 2, 5).round().astype(int).clip(a * 60, ENDE * 60 - 2))
    m = np.mean([x for x in (lies("m", int(j)) for j in J) if x is not None], 0)
    k, l, s, z = cv2.connectedComponentsWithStats((m > 0.5).astype(np.uint8))
    P = sorted((q for q in range(1, k) if s[q, 4] > 0.022 * B * H), key=lambda q: -s[q, 4])
    P = [q for q in P if s[q, 4] > 0.25 * s[P[0], 4]][:2]
    if len(P) == 2:
        x = sorted(float(z[q][0]) / B for q in P)
        oben = min(s[q, 1] for q in P) / H
        return [0.96, [round(x[0], 3), round(x[1], 3), round(float(np.clip(oben + 0.42, 0.45, 0.6)), 3)]] if x[1] - x[0] > 0.16 else [0.95]
    if P:
        hoch = s[P[0], 3] / H
        return [round(float(np.clip(hoch * 1.3, 0.66, 0.95)), 3)] if s[P[0], 2] < 0.75 * B else [0.96, [0.36, 0.64, 0.5]]
    # niemand zu sehen: die beiden Stellen mit den meisten Einzelheiten
    f = np.mean([x for x in (lies("f", int(j)) for j in J) if x is not None], 0)
    d = np.abs(cv2.GaussianBlur(f, (0, 0), 1) - cv2.GaussianBlur(f, (0, 0), 6)).sum(0)
    d = np.convolve(d, np.ones(97) / 97, "same") + 1e-4
    x = np.linspace(0, 1, B)
    li, re = (x > 0.24) & (x < 0.48), (x > 0.52) & (x < 0.76)
    return [0.96, [round(float(x[li][d[li].argmax()]), 3), round(float(x[re][d[re].argmax()]), 3), 0.5]]


L = [(a, e, lage(a, e)) for a, e in zip(G, G[1:]) if e - a > 0.03]
for s, n in zip(S, [*S[1:], {"ab": ENDE}]):
    s["sicht"] = []
    for a, e, q in L:
        if e <= s["ab"] + 0.02 or a >= n["ab"] - 0.01:
            continue
        s["sicht"].append([0 if not s["sicht"] else round(a - 0.004, 4), *q])
json.dump(S, open(f"{O}/satz.json", "w"), ensure_ascii=False)
print(sys.argv[2], len(L), [(round(a, 2), *q) for a, _, q in L])
