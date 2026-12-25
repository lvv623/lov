"""Roentgenbild aus echten Knochenmodellen auf die Figur legen: python3 knochen.py <stl-Ordner> <teile.txt> <Ziel>

Knochen: BodyParts3D, (c) The Database Center for Life Science, CC BY-SA 2.1 JP.
Dichte = Flaeche der Knochenschale je Bildpunkt, wie bei einer echten Aufnahme (Raender heller).
Ergebnis: <Ziel>/x/<Bild>.jpg fuer die Bilder in ZEITEN.
"""
import json
import os
import sys
import cv2
import numpy as np

STL, TEILE, Z = sys.argv[1:4]
W, H, REF = 1080, 1920, 1200
ZEITEN = [*range(248, 262), *range(74, 86), *range(1178, 1194), *range(1322, 1338)]
rng = np.random.default_rng(2)
namen = dict(z.rstrip("\r\n").split("\t")[:2] for z in open(TEILE) if "\t" in z)


def punkte(worte, ohne=(), dichte=22):
    """Punkte gleichmaessig auf der Oberflaeche aller Knochen, deren Name passt (mm)"""
    P = []
    for i, n in namen.items():
        f = f"{STL}/{i}.stl"
        if not os.path.exists(f) or not any(w in n for w in worte) or any(w in n for w in ohne):
            continue
        r = open(f, "rb").read()
        k = int(np.frombuffer(r[80:84], "<u4")[0])
        if 84 + 50 * k == len(r):
            t = np.frombuffer(r[84:], np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")]))["v"].astype(float)
        else:
            t = np.array([z.split()[1:4] for z in r.decode("latin1").splitlines() if z.strip().startswith("vertex")], float).reshape(-1, 3, 3)
        fl = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2
        if fl.sum() <= 0:
            continue
        w = rng.choice(len(t), int(fl.sum() * dichte), p=fl / fl.sum())
        a, b = np.sqrt(rng.random(len(w))), rng.random(len(w))
        q = t[w]
        P.append(q[:, 0] * (1 - a)[:, None] + q[:, 1] * (a * (1 - b))[:, None] + q[:, 2] * (a * b)[:, None])
    return np.concatenate(P)


def malen(xy, g):
    h, _, _ = np.histogram2d(xy[:, 1], xy[:, 0], bins=(H, W), range=((0, H), (0, W)))
    return cv2.GaussianBlur(h.astype(np.float32), (0, 0), 0.8) * g


def strecke(p, a, b, A, B, breit):
    """Knochenachse a->b (mm, x/z) auf die Bildstrecke A->B legen; Breite mit eigenem Massstab"""
    a, b, A, B = (np.array(q, float) for q in (a, b, A, B))
    u, U = (b - a) / np.linalg.norm(b - a), (B - A) / np.linalg.norm(B - A)
    d = np.stack([p[:, 0], -p[:, 2]], 1) - a
    l, s = d @ u, d @ np.array([-u[1], u[0]])
    return A + np.outer(l * np.linalg.norm(B - A) / np.linalg.norm(b - a), U) + np.outer(s * breit, [-U[1], U[0]])


mm = lambda p: np.array([p[:, 0].mean(), -p[:, 2].mean()])
K = punkte(["occipital bone", "frontal bone", "sphenoid bone", "ethmoid", "vomer", "mandible", "temporal bone", "parietal bone", "zygomatic bone", "lacrimal bone", "nasal bone", "maxilla", "palatine bone", "tooth"], dichte=16)
R = punkte([" rib", "thoracic vertebra", "lumbar vertebra", "cervical vertebra", "atlas", "axis", "sacrum", "manubrium", "body of sternum", "xiphoid", "costal cartilage", "clavicle", "scapula", "hip bone"], ["disk"], 16)
print("Kopf", K.min(0), K.max(0), "Rumpf", R.min(0), R.max(0))
G = {s: [punkte([f"{s} humerus"], dichte=40), punkte([f"{s} radius", f"{s} ulna"], dichte=40), punkte([f"of {s} {f}" for f in ("thumb", "index", "middle", "ring", "little")] + [f"{s} {k}" for k in ("scaphoid", "lunate", "triquetral", "pisiform", "trapezium", "trapezoid", "capitate", "hamate", "first metacarpal", "second metacarpal", "third metacarpal", "fourth metacarpal", "fifth metacarpal")], dichte=60)] for s in ("right", "left")}
oben = lambda p: np.array([p[p[:, 2] > np.quantile(p[:, 2], 0.985)][:, 0].mean(), -np.quantile(p[:, 2], 0.985)])
unten = lambda p: np.array([p[p[:, 2] < np.quantile(p[:, 2], 0.015)][:, 0].mean(), -np.quantile(p[:, 2], 0.015)])
seite = 1 if mm(G["left"][0])[0] > mm(G["right"][0])[0] else -1  # linke Koerperhaelfte erscheint rechts
if seite < 0:
    for p in (K, R, *G["left"], *G["right"]):
        p[:, 0] *= -1
# Rumpf: Schultergelenke auf die Schultern der Figur
sr, sl = oben(G["right"][0]), oben(G["left"][0])
SR, SL = np.array([318, 838.0]), np.array([742, 836.0])
f = np.linalg.norm(SL - SR) / np.linalg.norm(sl - sr)
rumpf = np.stack([R[:, 0], -R[:, 2]], 1)
xy = (rumpf - (sr + sl) / 2) * [f, f * 0.98] + (SR + SL) / 2
bild = malen(xy, 0.8)
for s, A, E, HG, F in (("right", SR, (222, 1096), (398, 1240), (590, 1345)), ("left", SL, (848, 1080), (628, 1250), (455, 1345))):
    o, u, h = G[s]
    bild += malen(strecke(o, oben(o), unten(o), A, E, f), 0.34) + malen(strecke(u, oben(u), unten(u), E, HG, f), 0.34) + malen(strecke(h, oben(h), unten(h), HG, F, f * 1.05), 0.5)
# Schaedel: Augenhoehle etwa auf 47 % der Schaedelhoehe
kx, kz = (K[:, 0].min() + K[:, 0].max()) / 2, K[:, 2]
hoch = kz.max() - kz.min()
kf = 240 / hoch
kopf = malen(np.stack([(K[:, 0] - kx) * kf * 1.02, -(kz - (kz.min() + hoch * 0.55)) * kf], 1) + [508, 531], 0.55)
ton = lambda b, k: 1 - np.exp(-b / np.quantile(b[b > 0.01], 0.9) * k)
bild, kopf = ton(bild, 1.5), ton(kopf, 1.3)

e = json.load(open("src/fliegen/augen.json"))
grau = lambda n: cv2.GaussianBlur(cv2.resize(cv2.imread(f"{Z}/b/{n:04d}.jpg", 0), (540, 960), interpolation=cv2.INTER_AREA), (0, 0), 2)
os.makedirs(f"{Z}/x", exist_ok=True)
r0, maske = grau(REF), np.zeros((960, 540), np.uint8)
maske[370:640, 90:450] = 255
for n in ZEITEN:
    a, b = e[REF], e[n]
    M = np.array([[1, 0, (b[0] - a[0]) * 540], [0, 1, (b[1] - a[1]) * 960]], np.float32)
    try:
        g, M = cv2.findTransformECC(r0, grau(n), M, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 80, 1e-5), maske, 5)
    except cv2.error:
        g = -1
    M = M.copy()
    M[:, 2] *= 2
    wa, wb = (np.array([(q[2] - q[0]) * W, (q[3] - q[1]) * H]) for q in (a, b))
    w = np.arctan2(wb[1], wb[0]) - np.arctan2(wa[1], wa[0])
    c, s, m0, m1 = np.cos(w), np.sin(w), np.array([(a[0] + a[2]) / 2 * W, (a[1] + a[3]) / 2 * H]), np.array([(b[0] + b[2]) / 2 * W, (b[1] + b[3]) / 2 * H])
    D = np.array([[c, -s], [s, c]])
    o = np.maximum(cv2.warpAffine(bild, M, (W, H)), cv2.warpAffine(kopf, np.hstack([D, (m1 - D @ m0)[:, None]]), (W, H)))
    cv2.imwrite(f"{Z}/x/{n:04d}.jpg", (cv2.resize(o, (720, 1280), interpolation=cv2.INTER_AREA) * 255).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
    if n % 6 == 0:
        print(n, round(g, 3), end=" | ")
