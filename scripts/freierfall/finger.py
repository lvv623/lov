"""Masken verfeinern: Bild gegen das leere Gebäudebild vergleichen, damit Hände und Finger dazugehören

python3 finger.py <Ordner> <Ziel> i n [Bilder…]   g/ m/ lage.json <Ziel>/breit.jpg -> m2/
"""
import json
import os
import sys

import cv2
import numpy as np

A, Z, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
L = [int(x) for x in sys.argv[5:]] or list(range(262 + i0, 771, n))
cv2.setNumThreads(1)
os.makedirs(f"{A}/m2", exist_ok=True)
P = cv2.resize(cv2.imread(f"{Z}/breit.jpg", 0), (964, 1012), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
T = json.load(open(f"{A}/lage.json"))
ton = lambda a: 1 - np.exp(-a * 5)
E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


def fein(p, i, r, e):
    """geführter Filter: Maske an die Bildkanten legen"""
    b = lambda x: cv2.blur(x, (2 * r + 1, 2 * r + 1))
    mi, mp = b(i), b(p)
    a = (b(i * p) - mi * mp) / (b(i * i) - mi * mi + e)
    return b(a) * i + b(mp - a * mi)


for i in L:
    g = ton(cv2.imread(f"{A}/g/{i:04d}.png", 0).astype(np.float32) / 255)
    m = cv2.imread(f"{A}/m/{i:04d}.png", 0).astype(np.float32) / 255
    M = np.array(T[str(i)], np.float64).reshape(2, 3)
    M[:, 2] -= (334, 94)
    p = cv2.warpAffine(P, M, (576, 1024), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    k, l, s, _ = cv2.connectedComponentsWithStats((m > 0.5).astype(np.uint8))
    kern = (l == 1 + int(np.argmax(s[1:, 4]))).astype(np.uint8)
    p = ton(p)
    frei = cv2.dilate(kern, E(61)) == 0
    # Helligkeit des leeren Bildes angleichen
    a, b = p[frei][::17], g[frei][::17]
    q = np.polyfit(a, b, 1)
    for _ in range(5):  # Vorbeigehende als Ausreißer weglassen
        u = np.abs(a * q[0] + q[1] - b)
        u = u <= max(0.03, np.quantile(u, 0.7))
        q = np.polyfit(a[u], b[u], 1)
    p = p * q[0] + q[1]
    # kleinster Unterschied im Umkreis von 3 Punkten: verzeiht kleine Lagefehler an Kanten
    hi, lo = cv2.dilate(p, E(7)), cv2.erode(p, E(7))
    d = np.maximum(g - hi, lo - g)
    f = (cv2.GaussianBlur(d, (0, 0), 1.2) > 0.062).astype(np.uint8)
    f = cv2.morphologyEx(f, cv2.MORPH_OPEN, E(7))
    f = cv2.morphologyEx(f, cv2.MORPH_CLOSE, E(13))
    nah = cv2.dilate(kern, E(151))
    nah[560:] = cv2.dilate(kern, E(7))[560:]  # unten nur dicht am Körper, sonst kommen Vorbeigehende dazu
    v = ((f & nah) | (m > 0.85) & (kern > 0)).astype(np.uint8)
    k, l, s, _ = cv2.connectedComponentsWithStats(v)
    if 545 <= i <= 576:  # jemand geht links direkt hinter der Person vorbei: auf die Haltung danach begrenzen
        r = (cv2.imread(f"{A}/m2/0580.png", 0) > 128).astype(np.uint8)
        kopf = lambda x: np.array([np.median(np.nonzero(x[(y := int(np.nonzero(x.sum(1) > 22)[0][0])) : y + 60])[1]), y], np.float64)
        r = cv2.warpAffine(r, np.array([[1, 0, 0], [0, 1, 0]], float) + np.outer(kopf(kern) - kopf(r), (0, 0, 1)), (576, 1024), flags=cv2.INTER_NEAREST, borderMode=cv2.BORDER_REPLICATE)
        v[380:, :300] &= cv2.dilate(r, E(13))[380:, :300]
    if i < 346:  # noch keine Hand am Rand: Grundmaske genügt, sonst bleiben Säulenkanten hängen
        v &= cv2.dilate(kern, E(5))
    if i > 735:
        v[:, :105] &= kern[:, :105]
    k, l, s, _ = cv2.connectedComponentsWithStats(v)
    # nur Teile, die an der Person hängen
    an = np.unique(l[(cv2.dilate(kern, E(9)) > 0) & (v > 0)])
    v = np.isin(l, an[an > 0]).astype(np.uint8)
    v = cv2.morphologyEx(v, cv2.MORPH_CLOSE, E(9))
    # kleine Löcher füllen
    k, l, s, _ = cv2.connectedComponentsWithStats(1 - v)
    for c in range(1, k):
        if s[c, 4] < 300:
            v[l == c] = 1
    v = cv2.morphologyEx(v, cv2.MORPH_OPEN, E(5)).astype(np.float32)
    w = fein(v, g, 4, 0.0012)
    w = np.clip((w - 0.5) * 1.7 + 0.5, 0, 1)
    w = cv2.GaussianBlur(w, (0, 0), 0.7)
    cv2.imwrite(f"{A}/m2/{i:04d}.png", (w * 255).astype(np.uint8))
