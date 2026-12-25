"""Zwischenbilder auf 60 fps und Datamosh-Übergänge

python3 film.py <Ordner> <Ziel> i n        (PROBE=Bild,Bild… für einzelne Bilder)
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from quer import ausschnitt  # noqa: E402

A, Z, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cv2.setNumThreads(1)
QUER = bool(os.environ.get("QUER"))
W, H, FW, FH = (1920, 1080, 640, 360) if QUER else (1080, 1920, 360, 640)
MG, BL = (W // 2, H // 2), (40, 23) if QUER else (23, 40)
rahmen = json.load(open(f"{A}/rahmen.json"))
plan = json.load(open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/musso/plan.json"))
zeiten = json.load(open(f"{A}/zeiten.json"))
for d in "bm":
    os.makedirs(f"{Z}/{d}", exist_ok=True)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gitter = {}
lager, fluss = {}, {}


def quer(c, i, p):
    """Volle Breite: Mitte aus dem hochgerechneten Hochkantbild, Seiten aus der Aufnahme"""
    r, q = rahmen[c], ausschnitt(rahmen[c], c, i)
    k = H / q[2]
    T = np.float32([[1 / k, 0, q[0]], [0, 1 / k, q[1]]])
    a = cv2.warpAffine(cv2.imread(f"{A}/f/{p}.png"), T, (W, H), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    a += 0.6 * (a - cv2.GaussianBlur(a, (0, 0), 1.6))
    u = cv2.GaussianBlur(cv2.imread(f"{A}/up/{p}.jpg"), (0, 0), 0.7)
    g = r["hoch"] / 1920
    V = np.float32([[1 / k / g, 0, (q[0] - r["x"][i]) / g], [0, 1 / k / g, (q[1] - r["oben"]) / g]])
    w = np.zeros((1920, 1080), np.float32)
    w[:, 70:-70] = 1
    w = cv2.GaussianBlur(w, (0, 0), 24)[..., None] * np.ones(3, np.float32)
    w = cv2.warpAffine(w, V, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    b = a * (1 - w) + cv2.warpAffine(u, V, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP).astype(np.float32) * w
    m = cv2.warpAffine(cv2.imread(f"{A}/m/{p}.png", 0), T @ np.diag([2, 2, 1]).astype(np.float32), MG, flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    return b.clip(0, 255).astype(np.uint8), m


def hol(c, i):
    k = (c, i)
    if k not in lager:
        if len(lager) > 5:
            lager.pop(next(iter(lager)))
        p = f"{c}_{i:03d}"
        if QUER:
            b, m = quer(c, i, p)
        elif os.environ.get("PROBE") and not os.path.exists(f"{A}/up/{p}.jpg"):
            r = rahmen[c]
            x, y = int(r["x"][i]), r["oben"]
            b, m = [cv2.resize(cv2.imread(f"{A}/{o}/{p}.png", art)[y : y + r["hoch"], x : x + int(r["breit"])], g, interpolation=cv2.INTER_CUBIC) for o, art, g in (("f", 1, (W, H)), ("m", 0, MG))]
        else:
            b, m = cv2.imread(f"{A}/up/{p}.jpg"), cv2.imread(f"{A}/mu/{p}.png", 0)
        lager[k] = b, m, cv2.cvtColor(cv2.resize(b, (FW, FH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    return lager[k]


def zieh(b, f, k):
    h, w = b.shape[:2]
    if (w, h) not in gitter:
        gitter[w, h] = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    x, y = gitter[w, h]
    g = cv2.resize(f, (w, h)) * (w / FW) * k
    return cv2.remap(b, x - g[..., 0], y - g[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def bild(c, t):
    z = zeiten[c]
    t = min(max(t, z[0]), z[-1] - 1e-4)
    i = min(max(0, int(np.searchsorted(z, t, "right")) - 1), len(z) - 2)
    k = (t - z[i]) / (z[i + 1] - z[i])
    a = hol(c, i)
    if k < 0.04:
        return a[:2]
    b = hol(c, i + 1)
    if k > 0.96:
        return b[:2]
    if (c, i) not in fluss:
        fluss.clear()
        d = cv2.absdiff(a[2], b[2]).mean()
        fluss[c, i] = None if d > 26 else (dis.calc(a[2], b[2], None), dis.calc(b[2], a[2], None))
    if fluss[c, i] is None:  # harter Schnitt in der Szene
        return a[:2] if k < 0.5 else b[:2]
    v, r = fluss[c, i]
    return [cv2.addWeighted(zieh(a[j], v, k), 1 - k, zieh(b[j], r, 1 - k), k, 0) for j in (0, 1)]


def datamosh(s, vor, f):
    """Letztes Bild der alten Szene wird vom Bewegungsfeld der neuen blockweise weitergeschoben"""
    b, mv = bild(vor["clip"], vor["q"][-1])
    klein = lambda x: cv2.cvtColor(cv2.resize(x, (FW, FH), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
    ziel, m = bild(s["clip"], s["q"][f])
    alt = klein(bild(s["clip"], s["q"][0])[0])
    for k in range(1, f + 1):
        neu = klein(bild(s["clip"], s["q"][0] + (s["q"][24] - s["q"][0]) * k / 10)[0])
        v = dis.calc(alt, neu, None)
        v = cv2.resize(cv2.resize(v, BL, interpolation=cv2.INTER_AREA), (FW, FH), interpolation=cv2.INTER_NEAREST)
        b, mv, alt = zieh(b, v, 2.6), zieh(mv, v, 2.6), neu
    # nach und nach springen Blöcke auf das neue Bild
    z = np.random.default_rng(7).random(BL[::-1]).astype(np.float32)
    w = cv2.resize((z < (f / 14) ** 1.6).astype(np.float32), (W, H), interpolation=cv2.INTER_NEAREST)[..., None]
    return (b * (1 - w) + ziel * w).astype(np.uint8), np.where(cv2.resize(w, MG, interpolation=cv2.INTER_NEAREST) > 0.5, m, mv).astype(np.uint8)


auftrag = [(j, f) for j, s in enumerate(plan["spuren"]) for f in range(len(s["q"]))]
if os.environ.get("PROBE"):
    w = {int(x) for x in os.environ["PROBE"].split(",")}
    auftrag, i0, n = [(j, f) for j, f in auftrag if plan["spuren"][j]["von"] + f in w], 0, 1
for j, f in auftrag[len(auftrag) * i0 // n:len(auftrag) * (i0 + 1) // n]:
    s = plan["spuren"][j]
    p = f"{s['id']}_{f:04d}.jpg"
    if os.path.exists(f"{Z}/m/{p}"):
        continue
    b, m = datamosh(s, plan["spuren"][j - 1], f) if s["id"] in plan["mosh"] and f < 14 else bild(s["clip"], s["q"][f])
    cv2.imwrite(f"{Z}/b/{p}", b, [cv2.IMWRITE_JPEG_QUALITY, 93])
    cv2.imwrite(f"{Z}/m/{p}", m, [cv2.IMWRITE_JPEG_QUALITY, 93])
