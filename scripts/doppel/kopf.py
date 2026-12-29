"""Lage des Kopfes je Bild im fertigen 60er-Takt aus den Masken, weich geglättet

python3 kopf.py <Ordner> <Ziel> <Name>   m/ -> <Ziel>/<Name>/kopf.json
"""
import json
import os
import sys

import cv2
import numpy as np

A, Z, NAME = sys.argv[1:4]
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/doppel/plan.json")))[NAME]
b, h = P["breit"], P["hoch"]
if P.get("zeiten"):
    TAKT = json.load(open(f"{A}/zeiten.json"))
    P["schnitte"] = TAKT["schnitte"]


def kopf(i):
    m = cv2.imread(f"{A}/m/{i:04d}.png", 0)
    if m is None or (m > 128).sum() < 0.01 * b * h:
        return None
    v = (m > 128).astype(np.uint8)
    k, l, s, _ = cv2.connectedComponentsWithStats(v)
    v = np.isin(l, [c for c in range(1, k) if s[c, 4] > 0.35 * s[1:, 4].max()])
    z = np.nonzero(v.sum(1) > b * 0.035)[0]
    y = int(z[0]) if len(z) else int(h * 0.2)
    x = np.nonzero(v[y : y + int(h * 0.4)])[1]
    return [float(np.mean(x)) / b, y / h]


# Blitzlicht und Reißschwenks zählen Bild für Bild als Schnitt: Stücke unter 5 Bildern teilen sich einen Ausschnitt
G = [0, *P["schnitte"], 10**6]
lang = [b - a >= 5 for a, b in zip(G, G[1:])]
SCHNITTE = [G[n] for n in range(1, len(lang)) if lang[n] or lang[n - 1]]
L, C = [], {}
for j in range(round(P["dauer"] * 60) + 2):
    z = j / 60
    if P.get("zeiten"):
        k, q = 0, z
        if P.get("folge"):
            k, (t0, q0, v) = [(k, x) for k, x in enumerate(P["folge"]) if x[0] <= z + 1e-6][-1]
            q = q0 + (z - t0) * v
        i = int(np.interp(q, TAKT["zeiten"], np.arange(1, len(TAKT["zeiten"]) + 1)))
    else:
        k, (t0, q0, v) = [(k, x) for k, x in enumerate(P["stuecke"]) if x[0] <= z + 1e-6][-1]
        i = int(q0 + (z - t0) * v)
    if i not in C:
        C[i] = kopf(i)
    L.append((C[i], (k, sum(i >= c for c in SCHNITTE))))
aus = np.zeros((len(L), 2))
a = 0
while a < len(L):  # je Einstellung für sich glätten
    e = a
    while e < len(L) and L[e][1] == L[a][1]:
        e += 1
    g = [x for x, _ in L[a:e] if x]
    W = np.array([x or (np.mean(g, 0) if g else [0.5, 0.15]) for x, _ in L[a:e]])
    k = np.exp(-0.5 * (np.arange(-45, 46) / 15) ** 2)
    aus[a:e] = np.stack([np.convolve(np.pad(W[:, c], 45, mode="edge"), k / k.sum(), "valid") for c in (0, 1)], 1)
    a = e
json.dump([round(j / 60, 4) for j in range(1, len(L)) if L[j][1] != L[j - 1][1]], open(f"{Z}/{NAME}/schnitte.json", "w"))
json.dump(np.round(aus, 4).tolist(), open(f"{Z}/{NAME}/kopf.json", "w"))
print(NAME, len(aus), aus[::90].round(2).tolist())
