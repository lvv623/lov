"""Fotobogen (Rose, Blütenblätter, Glasherz, Seidentuch) hochrechnen und einzeln freistellen, Planet berechnen

python3 dinge.py <Ordner>      braucht <Ordner>/foto/bogen.jpg und die Saturn-Oberflächen -> public/planet/d/*.png
"""
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort

A = sys.argv[1]
Z = f"{os.path.dirname(os.path.abspath(__file__))}/../../public/planet/d"
os.makedirs(Z, exist_ok=True)
b = cv2.imread(f"{A}/foto/bogen.jpg")
h, w = b.shape[:2]
if not os.path.exists(f"{A}/foto/gross.png"):
    s = ort.InferenceSession(f"{A}/esr.onnx")
    g = np.zeros((h * 4, w * 4, 3), np.float32)
    x = cv2.copyMakeBorder(b, 0, (-h) % 192, 0, (-w) % 256, cv2.BORDER_REPLICATE)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
    for v in range(0, h, 192):
        for u in range(0, w, 256):
            v0, u0 = max(0, v - 16), max(0, u - 16)
            q = s.run(None, {"x": x[:, :, v0 : v + 208, u0 : u + 272]})[0][0].transpose(1, 2, 0)[(v - v0) * 4 :, (u - u0) * 4 :][:768, :1024]
            t = g[v * 4 : v * 4 + 768, u * 4 : u * 4 + 1024]
            t[:] = q[: t.shape[0], : t.shape[1]]
    cv2.imwrite(f"{A}/foto/gross.png", (g[:, :, ::-1].clip(0, 1) * 255).astype(np.uint8))
g = cv2.imread(f"{A}/foto/gross.png")
H, W = g.shape[:2]


def frei(x0, y0, x1, y1, schwelle, breite, loecher=True):
    """Umriss aus der Helligkeit gegen Schwarz, Löcher füllen, weicher Rand"""
    t = g[int(y0 * H) : int(y1 * H), int(x0 * W) : int(x1 * W)]
    l = cv2.GaussianBlur(t.max(2), (0, 0), 3)
    m = cv2.morphologyEx((l > schwelle).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (21, 21)))
    n, L, st, _ = cv2.connectedComponentsWithStats(m)
    aus = []
    for k in np.argsort(-st[1:, 4]) + 1:
        if st[k, 4] < 12000:
            break
        k_ = (L == k).astype(np.uint8)
        c, _ = cv2.findContours(k_, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if loecher:
            cv2.drawContours(k_, c, -1, 1, -1)
        else:  # nur kleine dunkle Stellen schließen
            n_, L_, s_, _ = cv2.connectedComponentsWithStats(1 - k_)
            for q in range(1, n_):
                if s_[q, 4] < 9000:
                    k_[L_ == q] = 1
        a = cv2.GaussianBlur(cv2.erode(k_, np.ones((5, 5))).astype(np.float32), (0, 0), 2)
        x, y, B, h_ = cv2.boundingRect(c[0])
        x, y = max(0, x - 8), max(0, y - 8)
        q = np.dstack([t.astype(np.float32), a * 255])[y : y + h_ + 16, x : x + B + 16]
        f = min(1, breite / max(q.shape[:2]))
        q[..., :3] *= q[..., 3:] / 255
        q = cv2.resize(q, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
        q[..., :3] /= np.maximum(q[..., 3:] / 255, 1e-3)
        aus.append(q.clip(0, 255).astype(np.uint8))
    return aus


cv2.imwrite(f"{Z}/rose.png", frei(0.02, 0, 0.45, 0.4965, 20, 1400, False)[0])
for i, q in enumerate(frei(0.5, 0, 1, 0.49, 26, 420)[:12]):
    cv2.imwrite(f"{Z}/blatt{i}.png", q)
cv2.imwrite(f"{Z}/tuch.png", frei(0.5, 0.495, 1, 1, 22, 1700)[0])
# Herz: der Schein auf dem Tisch gehört nicht dazu, deshalb Umriss von Hand (Bildpunkte im Bogen)
U = np.array([[131, 385], [133, 352], [145, 324], [165, 306], [190, 299], [215, 302], [238, 314], [254, 331], [267, 344], [283, 334], [305, 327], [330, 328], [352, 338], [368, 355], [375, 378], [372, 402], [360, 428], [340, 455], [310, 482], [275, 508], [245, 526], [226, 533], [213, 527], [198, 508], [180, 480], [160, 449], [142, 418]], float) * W / w
E = np.concatenate([[(2 * U[i] + (U[(i + 1) % len(U)] - U[i - 1]) * k + (2 * U[i - 1] - 5 * U[i] + 4 * U[(i + 1) % len(U)] - U[(i + 2) % len(U)]) * k * k + (3 * U[i] - U[i - 1] - 3 * U[(i + 1) % len(U)] + U[(i + 2) % len(U)]) * k**3) / 2 for k in np.linspace(0, 1, 12, False)] for i in range(len(U))])
a = np.zeros((H, W), np.uint8)
cv2.fillPoly(a, [E.astype(np.int32)], 255)
a = cv2.GaussianBlur(cv2.erode(a, np.ones((5, 5))), (0, 0), 3)
x, y, B, h_ = cv2.boundingRect(E.astype(np.int32))
cv2.imwrite(f"{Z}/herz.png", np.dstack([g, a])[y - 8 : y + h_ + 8, x - 8 : x + B + 8])

# Planet: Kugel und Ringe je Bildpunkt berechnet, mit Schatten in beide Richtungen
N = 1800
ob, ri, mu = cv2.imread(f"{A}/foto/saturnmap.jpg").astype(np.float32) / 255, cv2.imread(f"{A}/foto/saturnringcolor.jpg").astype(np.float32)[20] / 255, cv2.cvtColor(cv2.VideoCapture(f"{A}/foto/saturnringpattern.gif").read()[1], cv2.COLOR_BGR2GRAY)[20].astype(np.float32) / 255
y, x = np.mgrid[1:-1:N * 1j, -1:1:N * 1j] * 2.42
nk, ro = np.radians(17), np.radians(-19)
x, y = x * np.cos(ro) - y * np.sin(ro), x * np.sin(ro) + y * np.cos(ro)
N_ = np.array([0, np.cos(nk), np.sin(nk)])  # Ringachse
li = np.array([-0.72, 0.38, 0.58])
li /= np.linalg.norm(li)
r2 = x * x + y * y
k = r2 < 1
z = np.sqrt(np.maximum(0, 1 - r2))
P = np.stack([x, y, z], -1)
br = np.arcsin((P @ N_).clip(-1, 1))
e1 = np.array([1.0, 0, 0])
e2 = np.cross(N_, e1)
la = np.arctan2(P @ e2, P @ e1)
q = cv2.remap(ob, ((la / 6.2832 + 0.5) * (ob.shape[1] - 1)).astype(np.float32), ((0.5 - br / 3.1416) * (ob.shape[0] - 1)).astype(np.float32), cv2.INTER_LINEAR)
rad = lambda R: ((R - 1.28) / (2.3 - 1.28)).clip(0, 1) * (len(ri) - 1)
nimm = lambda f, R: np.stack([np.interp(rad(R), np.arange(len(f)), c) for c in (f.T if f.ndim == 2 else [f])], -1)
drin = lambda R: ((R - 1.28) / 0.01).clip(0, 1) * ((2.3 - R) / 0.01).clip(0, 1)
if mu.mean() > 0.5 and mu[0] > mu[len(mu) // 2]:
    mu = 1 - mu
d = (P @ li).clip(0, 1)
# Ringschatten auf der Kugel
tt = -(P @ N_) / (li @ N_)
S = P + tt[..., None] * li
Rs = np.linalg.norm(S, axis=-1)
sch = np.where(tt > 0, drin(Rs) * nimm(mu, Rs)[..., 0], 0)
ku = q * (d**0.8 * (1 - 0.78 * sch) + 0.012)[..., None]
ku += np.array([0.9, 0.62, 0.4]) * (((1 - z) ** 4) * d**0.5 * 0.7)[..., None]
# Ringe
zr = -(y * N_[1]) / N_[2]
R = np.sqrt(r2 + zr * zr)
Q = np.stack([x, y, zr], -1)
s_ = Q @ li
imS = (s_ < 0) & (np.linalg.norm(Q - s_[..., None] * li, axis=-1) < 1)
al = drin(R) * nimm(mu, R)[..., 0] * 0.95
fr = nimm(ri, R) * np.where(imS, 0.03, 0.95)[..., None]
kal = np.array([1.42, 0.98, 0.88])
kante = ((1 - np.sqrt(r2)) * N / 2.42 / 2 / 1.2).clip(0, 1)
vor = zr > z
c, a = ku * kante[..., None], kante
hin = np.where(vor & k, 1, 0)
al_v, al_h = al * np.where(k, hin, 1), al * np.where(k, 0, 1)
A_ = kante + al_h * (1 - kante)
c = c + fr * (al_h * (1 - kante))[..., None]
c = fr * al_v[..., None] * k[..., None] + c * (1 - al_v * k)[..., None]
A_ = np.maximum(A_, al_v)
c = (c / np.maximum(A_, 1e-3)[..., None] * kal * 1.15).clip(0, 1) ** 0.9
cv2.imwrite(f"{Z}/planet.png", cv2.resize((np.dstack([c, A_]) * 255).astype(np.uint8), (1500, 1500), interpolation=cv2.INTER_AREA))
o = []
for n in ("rose", "blatt0", "blatt5", "herz", "tuch", "planet"):
    q = cv2.imread(f"{Z}/{n}.png", -1).astype(np.float32)
    f = 480 / max(q.shape[:2])
    q = cv2.resize(q, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
    p = np.full((480, 480, 3), (90, 60, 30), np.float32)
    p[: q.shape[0], : q.shape[1]] = p[: q.shape[0], : q.shape[1]] * (1 - q[..., 3:] / 255) + q[..., :3] * q[..., 3:] / 255
    o.append(p)
cv2.imwrite(f"{A}/d.png", np.vstack([np.hstack(o[:3]), np.hstack(o[3:])]))
print(sorted(os.listdir(Z)))
