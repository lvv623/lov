"""Hintergründe für die Doppelbild-Edits: lichter.jpg (unscharfe Lichter der Stadt bei Nacht), perlen.jpg (aufsteigende Champagnerperlen), tarn.jpg (Tarnstoff)

python3 kacheln.py <Ziel>
"""
import sys

import cv2
import numpy as np

Z, G = sys.argv[1], 1600
r = np.random.default_rng(7)
Y, X = np.mgrid[0:G, 0:G].astype(np.float32)


def scheibe(b, x, y, d, f, rand):
    """unscharfe Blende: Sechseck mit weichem Rand und hellerem Saum"""
    a = int(d * 1.3) + 3
    x0, x1, y0, y1 = max(0, int(x) - a), min(G, int(x) + a), max(0, int(y) - a), min(G, int(y) + a)
    if x1 <= x0 or y1 <= y0:
        return
    u, v = X[y0:y1, x0:x1] - x, Y[y0:y1, x0:x1] - y
    w = np.max([np.abs(u * np.cos(k) + v * np.sin(k)) for k in (0.2, 0.2 + np.pi / 3, 0.2 + 2 * np.pi / 3)], 0) * 0.45 + np.hypot(u, v) * 0.55
    m = np.clip((d - w) / rand, 0, 1)
    b[y0:y1, x0:x1] += (m * (0.62 + 0.5 * np.clip(w / d, 0, 1) ** 6))[..., None] * np.array(f, np.float32)


b = np.zeros((G, G, 3), np.float32) + np.array([0.075, 0.028, 0.02], np.float32)  # BGR
b += (np.exp(-(((Y / G - 0.62) / 0.22) ** 2)) * 0.10)[..., None] * np.array([1.0, 0.45, 0.55], np.float32)
FARBEN = [(0.25, 0.62, 1.0), (0.18, 0.45, 1.0), (0.55, 0.85, 1.0), (1.0, 0.92, 0.85), (0.22, 0.16, 1.0), (1.0, 0.55, 0.28)]
for n, d0, d1, h in ((220, 9, 22, 0.55), (110, 26, 58, 0.42), (34, 70, 120, 0.20)):
    for _ in range(n):
        f = np.array(FARBEN[r.choice(6, p=[0.32, 0.2, 0.16, 0.14, 0.1, 0.08])]) * h * r.uniform(0.35, 1.25)
        d = r.uniform(d0, d1)
        scheibe(b, r.uniform(0, G), G * np.clip(r.normal(0.55, 0.26), 0, 1), d, f, 1.5 + d * 0.05)
b = 1 - np.exp(-b * 1.55)
b = cv2.GaussianBlur(b, (0, 0), 1.2)
cv2.imwrite(f"{Z}/lichter.jpg", (b * 255 + r.normal(0, 1.2, b.shape)).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])

g = Y / G
b = np.stack([0.05 + 0.10 * (1 - g), 0.30 + 0.26 * (1 - g), 0.62 + 0.26 * (1 - g)], 2)
b *= (0.78 + 0.32 * np.exp(-(((X / G - 0.42) / 0.3) ** 2)))[..., None]


def perle(x, y, d, s):
    a = int(d * 1.25) + 3
    x0, x1, y0, y1 = max(0, int(x) - a), min(G, int(x) + a), max(0, int(y) - a), min(G, int(y) + a)
    if x1 <= x0 or y1 <= y0:
        return
    u, v = (X[y0:y1, x0:x1] - x) / d, (Y[y0:y1, x0:x1] - y) / d
    q = np.hypot(u, v)
    m = np.clip((1 - q) * d / 1.5, 0, 1)
    saum, innen = np.clip((q - 0.72) / 0.28, 0, 1) ** 2.2, 0.16 * (1 - q) + 0.22 * np.clip(v, 0, 1)
    glanz = np.exp(-(((u + 0.38) / 0.17) ** 2 + ((v + 0.42) / 0.13) ** 2)) * 1.1 + 0.45 * np.exp(-(((u - 0.36) / 0.2) ** 2 + ((v - 0.44) / 0.13) ** 2))
    t = b[y0:y1, x0:x1]
    neu = t * (1 - 0.42 * saum * (v < 0.2))[..., None] + (innen + glanz)[..., None] * np.array([0.72, 0.93, 1.0], np.float32) + (saum * np.clip(0.25 + v, 0, 1) * 0.7)[..., None] * np.array([0.6, 0.88, 1.0], np.float32)
    w = (m * s)[..., None]
    b[y0:y1, x0:x1] = t * (1 - w) + neu * w


for _ in range(46):  # Perlenschnüre
    x, y, d = r.uniform(0, G), G * r.uniform(0.75, 1.1), r.uniform(2.2, 4)
    ph = r.uniform(0, 6)
    while y > -20:
        perle(x + 5 * np.sin(y / 90 + ph), y, d, 0.85)
        y -= d * r.uniform(3.2, 6.5)
        d *= 1.022
for _ in range(260):
    perle(r.uniform(0, G), G * r.beta(1.0, 1.5), r.uniform(5, 17), 0.95)
for _ in range(16):
    perle(r.uniform(0, G), r.uniform(0, G), r.uniform(36, 74), 0.8)
b = cv2.GaussianBlur(b, (0, 0), 0.8)
cv2.imwrite(f"{Z}/perlen.jpg", (b * 255 + r.normal(0, 1.2, b.shape)).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])


# tarn.jpg: Tarnstoff bei wenig Licht, leicht unscharf, mit Falten und Webstruktur
def flecken(saat, w):
    k = np.random.default_rng(saat)
    o = np.zeros((G, G), np.float32)
    for s, a in ((w, 1.0), (w * 0.4, 0.42), (w * 0.16, 0.16)):
        n = cv2.GaussianBlur(k.standard_normal((G, G)).astype(np.float32), (0, 0), sigmaX=s * 1.35, sigmaY=s * 0.8, borderType=cv2.BORDER_REFLECT)
        o += a * n / n.std()
    return o


b = np.zeros((G, G, 3), np.float32) + np.array([0.115, 0.235, 0.205], np.float32)  # BGR
for saat, w, s, f in ((21, 62, 0.25, (0.060, 0.135, 0.085)), (22, 56, 0.72, (0.075, 0.130, 0.190)), (23, 44, 0.95, (0.030, 0.045, 0.036))):
    m = np.clip((flecken(saat, w) - s) / 0.10 + 0.5, 0, 1)[..., None]
    b = b * (1 - m) + np.array(f, np.float32) * m
falten = cv2.GaussianBlur(np.random.default_rng(5).standard_normal((G, G)).astype(np.float32), (0, 0), sigmaX=170, sigmaY=48, borderType=cv2.BORDER_REFLECT)
falten /= falten.std()
b *= np.clip(1 + 0.42 * np.gradient(falten, axis=0) / np.gradient(falten, axis=0).std() * 0.6 + 0.12 * falten, 0.25, 2)[..., None]
b *= (1 + 0.05 * np.sin(X * 1.25) * np.sin(Y * 1.25))[..., None]
b = cv2.GaussianBlur(b, (0, 0), 2.2) * 1.55
cv2.imwrite(f"{Z}/tarn.jpg", (b * 255 + r.normal(0, 1.2, b.shape)).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
