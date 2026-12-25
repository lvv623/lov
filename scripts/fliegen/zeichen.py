"""Blendet das eingebrannte Logo aus Bild (b), Maske (m) und Hintergrund (h) aus.

python3 zeichen.py <Arbeitsordner> <Ziel> i n   (nach bilder.py, Teil i von n; merkt sich fertige Bilder)
"""
import os
import sys
import cv2
import numpy as np

A, Z, teil, teile = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cv2.setNumThreads(1)
# Felder in Bildpunkten der Aufnahme (576x1024): x0, y0, x1, y1
L, R = (0, 430, 170, 600), (430, 740, 576, 920)
# Logo, Schriftzug, Name
T = (((20, 464, 70, 516), (6, 516, 84, 540), (6, 538, 128, 560)), ((508, 770, 558, 824), (494, 821, 572, 847), (450, 844, 575, 868)))
if not os.path.exists(f"{A}/zeichen.npz"):
    G = [cv2.imread(f"{A}/f/{i:04d}.png") for i in range(1, len(os.listdir(f"{A}/f")) + 1)]
    kante = lambda g, q: cv2.Laplacian(g[q[1] : q[3], q[0] : q[2]].min(2).astype(np.float32), cv2.CV_32F).ravel()
    ref = kante(G[20], L)
    an = [np.corrcoef(kante(g, L), ref)[0, 1] > 0.5 for g in G]
    wechsel = max(i for i, a in enumerate(an) if a) + 1
    M = []
    for q, F, ka in ((L, G[:wechsel], T[0]), (R, G[wechsel:], T[1])):
        S = np.array([g[q[1] : q[3], q[0] : q[2]] for g in F[:: max(1, len(F) // 120)]]).astype(np.float32)
        # Logo steht still: hohe mittlere Kantenstaerke und geringe Schwankung gegenueber der Umgebung
        k = np.abs(np.median([s - cv2.GaussianBlur(s, (0, 0), 12) for s in S], 0)).max(2)
        m = (k > 14).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5)))
        e = np.zeros_like(m)
        for a, b, c, d in ka:
            e[b - q[1] : d - q[1], a - q[0] : c - q[0]] = 1
        M.append(m * e)
    np.savez(f"{A}/zeichen.tmp.npz", l=M[0], r=M[1], w=wechsel)
    os.replace(f"{A}/zeichen.tmp.npz", f"{A}/zeichen.npz")
D = np.load(f"{A}/zeichen.npz")
w = int(D["w"])


def scheren(t, m, ya, yb):
    """Streifen ueber dem Aermel neu aufbauen: Zeilen darueber und darunter entlang der Aermelkante ueberblenden"""
    ka, kb = (int(np.argmax(m[y] > 127)) for y in (ya, yb))
    aus, x = t.astype(np.float32).copy(), np.arange(t.shape[1])
    oben, unten = t[ya - 5 : ya + 1].astype(np.float32).mean(0), t[yb : yb + 6].astype(np.float32).mean(0)
    for y in range(ya, yb + 1):
        k = (y - ya) / (yb - ya)
        d = x - (ka + (kb - ka) * k)
        zug = lambda z, e: np.stack([np.interp(e + d, x, z.reshape(len(x), -1)[:, c]) for c in range(z.size // len(x))], -1).reshape(z.shape)
        aus[y] = zug(oben, ka) * (1 - k) + zug(unten, kb) * k
    return aus


os.makedirs(f"{A}/ohne", exist_ok=True)
rng = np.random.default_rng(1)
for n in range(teil, 1440, teile):
    if os.path.exists(f"{A}/ohne/{n}"):
        continue
    p = n / 60 * 25
    B = {o: cv2.imread(f"{Z}/{o}/{n:04d}.jpg", 0 if o == "m" else 1) for o in "bmh"}
    for q, m, da in ((L, D["l"], p < w), (R, D["r"], p > w - 1)):
        if not da:
            continue
        mask = B["m"][int(q[1] * 1.875) : int(q[3] * 1.875), int(q[0] * 1.875) : int(q[2] * 1.875)].copy()
        for o, b in B.items():
            if o == "m" and q is R:
                continue
            f = b.shape[1] / 576
            x0, y0, x1, y1 = (int(round(v * f)) for v in q)
            t = b[y0:y1, x0:x1]
            k = cv2.resize(m * 255, (t.shape[1], t.shape[0]), interpolation=cv2.INTER_LINEAR)
            r = int(3.2 * f) | 1
            k = cv2.dilate((k > 60).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
            if o == "h":
                k = cv2.dilate(k, np.ones((11, 11)))
            if o != "h" and q is L:
                g = cv2.resize(mask, (t.shape[1], t.shape[0]))
                neu = scheren(t, g, int((534 - q[1]) * f), int((566 - q[1]) * f))
            else:
                neu = t.astype(np.float32)
            h = (t.shape[1] // 3, t.shape[0] // 3)
            zu = cv2.resize(cv2.inpaint(cv2.resize(t, h, interpolation=cv2.INTER_AREA), cv2.dilate(cv2.resize(k, h, interpolation=cv2.INTER_NEAREST), np.ones((3, 3))), 5, cv2.INPAINT_TELEA), (t.shape[1], t.shape[0]), interpolation=cv2.INTER_CUBIC).astype(np.float32)
            if o != "h" and q is L:
                # Logo und Schriftzug liegen auf der dunklen Wand, nur der Name reicht auf den Aermel
                x = np.clip((np.arange(t.shape[1]) / f - 84) / 5, 0, 1).reshape((1, -1) + (1,) * (t.ndim - 2))
                neu = neu * x + zu * (1 - x)
            else:
                neu = zu
            if o != "m":
                neu = neu + cv2.GaussianBlur(rng.standard_normal(t.shape[:2]).astype(np.float32), (0, 0), 1.6)[..., None] * 5
            s = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 1.2 * f / 2)
            s = s if t.ndim == 2 else s[..., None]
            b[y0:y1, x0:x1] = (t * (1 - s) + neu * s).clip(0, 255).astype(np.uint8)
    for o, b in B.items():
        cv2.imwrite(f"{Z}/{o}/{n:04d}.jpg", b, [cv2.IMWRITE_JPEG_QUALITY, 92])
    open(f"{A}/ohne/{n}", "w").close()
print("Teil", teil, "fertig")
