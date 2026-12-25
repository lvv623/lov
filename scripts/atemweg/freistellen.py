"""Pistole und Auto freistellen: python3 freistellen.py pistole.webp auto.jpg isnet.onnx EDSR_x3.pb zielordner

Schreibt je Bild ein PNG mit Alphakanal; Relief und Silhouette berechnet AnimatedObject daraus selbst.
"""
import sys
import cv2
import numpy as np
from scipy import ndimage as nd

pist, auto, netz, gross, ziel = sys.argv[1:]


def sichern(name, rgb, a):
    # Farbe an der Kante nach aussen ziehen, damit kein Hintergrund durchscheint
    idx = nd.distance_transform_edt(a < 0.97, return_distances=False, return_indices=True)
    rgb = rgb[idx[0], idx[1]]
    cv2.imwrite(f"{ziel}/{name}.png", np.dstack([rgb[..., ::-1], (a * 255).astype(np.uint8)]))
    print(name, rgb.shape)


# ---- Pistole: Hintergrund ist einfarbig grau, der Schatten gruen ----
im = cv2.imread(pist)[..., ::-1].astype(np.float32)
bg = np.median(im[:40, :40].reshape(-1, 3), 0)
diff = np.abs(im - bg).max(2)
gruen = im[..., 1] - np.maximum(im[..., 0], im[..., 2])
m = (diff > 16) & (gruen < 45)
m = nd.binary_opening(m, iterations=1)
l, n = nd.label(m)
m = l == 1 + np.argmax(nd.sum(m, l, range(1, n + 1)))
klein, n = nd.label(~m)  # nur echte Oeffnungen (Abzug) behalten
for i, g in enumerate(nd.sum(~m, klein, range(1, n + 1)), 1):
    if g < 900:
        m |= klein == i
m = nd.binary_erosion(m, iterations=1)
# Farbflaechen sind nur Markierungen: zu dunklem Metall umfaerben, Struktur bleibt
hsv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_RGB2HSV)
hue, v = hsv[..., 0], hsv[..., 2].astype(np.float32) / 255
griff = cv2.GaussianBlur(((hue > 6) & (hue < 25) & (hsv[..., 1] > 90)).astype(np.float32), (0, 0), 2)
schl = cv2.GaussianBlur((((hue <= 6) | (hue > 165)) & (hsv[..., 1] > 90)).astype(np.float32), (0, 0), 2)
rahm = np.clip(1 - griff - schl, 0, 1)
grau = im.mean(2) / 255


def norm(w):
    q = grau[m & (w > 0.5)]
    a, b = np.percentile(q, [2, 98])
    return np.clip((grau - a) / (b - a), 0, 1.25)


metall = norm(schl)[..., None] * np.array([150, 154, 165]) * 0.8 + 26
rahmen = norm(rahm)[..., None] * np.array([92, 96, 106]) + 12
grip = norm(griff)[..., None] * np.array([120, 26, 28]) + np.array([18, 6, 7])
neu = np.clip(metall * schl[..., None] + rahmen * rahm[..., None] + grip * griff[..., None], 0, 255)
g = cv2.resize(neu.astype(np.uint8), None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
a = cv2.resize(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.8), None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
ys, xs = np.where(a > 0.3)
s = np.s_[max(0, ys.min() - 60) : ys.max() + 60, max(0, xs.min() - 60) : xs.max() + 60]
g = np.pad(g, ((60, 60), (60, 60), (0, 0)), mode="edge")
a = np.pad(np.clip(a, 0, 1), 60)
ys, xs = np.where(a > 0.3)
s = np.s_[ys.min() - 50 : ys.max() + 50, xs.min() - 50 : xs.max() + 50]
sichern("pistole", g[s], a[s])

# ---- Auto: erst hochrechnen, dann mit einem Segmentierungsnetz freistellen ----
im = cv2.imread(auto)
try:
    sr = cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(gross)
    sr.setModel("edsr", 3)
    im = sr.upsample(im)
except Exception as e:
    print("ohne Hochrechnen mit Netz:", str(e)[:80])
    im = cv2.resize(im, None, fx=3, fy=3, interpolation=cv2.INTER_LANCZOS4)
    im = cv2.addWeighted(im, 1.6, cv2.GaussianBlur(im, (0, 0), 2.2), -0.6, 0)
import onnxruntime as ort

rgb = im[..., ::-1].copy()
x = cv2.resize(rgb, (1024, 1024)).astype(np.float32) / 255 - 0.5
ses = ort.InferenceSession(netz)
y = ses.run(None, {ses.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0][0, 0]
y = (y - y.min()) / (y.max() - y.min())
a = cv2.resize(y, (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_CUBIC)
a = np.clip((a - 0.35) / 0.4, 0, 1)
l, n = nd.label(a > 0.3)
a *= l == 1 + np.argmax(nd.sum(a > 0.3, l, range(1, n + 1)))
a = cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1)
rgb, a = np.pad(rgb, ((60, 60), (60, 60), (0, 0)), mode="edge"), np.pad(a, 60)
ys, xs = np.where(a > 0.3)
s = np.s_[ys.min() - 50 : ys.max() + 50, xs.min() - 50 : xs.max() + 50]
sichern("auto", rgb[s], a[s])
