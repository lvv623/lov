"""Bereitet das Ausgangsvideo auf: Maske, Zwischenbilder auf 60 fps, Hintergrund ohne Figur.

python3 bilder.py maske <Arbeitsordner>            Freistellen (Robust Video Matting)
python3 bilder.py bilder <Arbeitsordner> <Ziel> i n   Teil i von n rechnen
Arbeitsordner: f/0001.png (25 fps), up/0001.jpg (hochgerechnet, 1440x2560), rvm.onnx
"""
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
N = len(os.listdir(f"{A}/f"))
if modus == "maske":
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 2
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    B = [cv2.imread(f"{A}/f/{i + 1:04d}.png") for i in range(N)]
    M = np.zeros((N, *B[0].shape[:2]), np.float32)
    for ds in (0.5, 0.75):
        for folge in (range(N), range(N - 1, -1, -1)):  # vorwaerts und rueckwaerts: ruhigere Kanten
            st = [np.zeros((1, 1, 1, 1), np.float32)] * 4
            for i in folge:
                x = B[i][:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
                q = r.run(None, dict(src=x, r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([ds], np.float32)))
                st = q[2:]
                M[i] += q[1][0, 0] / 4
    # Boden zwischen haengendem Arm und Hose: warmer Ton trennt ihn von Jacke, Hose und Hand
    for i in range(160, 316):
        c = cv2.medianBlur(B[i][540:940, :265], 5).astype(np.float32)
        d, l = c[..., 2] - c[..., 0], c.mean(2)
        d = cv2.GaussianBlur(d, (0, 0), 2)
        w = np.clip((d - 1) / 5, 0, 1) * np.clip((34 - d) / 8, 0, 1) * np.clip((l - 90) / 12, 0, 1)
        w = cv2.morphologyEx(w, cv2.MORPH_OPEN, np.ones((5, 5)))
        w = cv2.GaussianBlur(cv2.dilate(w, np.ones((3, 3))), (0, 0), 0.8)
        w[:12] *= np.linspace(0, 1, 12)[:, None]
        w[:, -10:] *= np.linspace(1, 0, 10)
        M[i][540:940, :265] *= 1 - w * min(1, (i - 159) / 8, (316 - i) / 8)
    np.save(f"{A}/maske.npy", (M * 255).astype(np.uint8))
    print("Maske fertig", M.shape)
    sys.exit()

Z, teil, teile = sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
cv2.setNumThreads(1)
for d in "mbh":
    os.makedirs(f"{Z}/{d}", exist_ok=True)
M = np.load(f"{A}/maske.npy")
W, H = 1440, 2560
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
lager = {}


def laden(i):
    if i not in lager:
        for k in [k for k in lager if k < i - 1]:
            del lager[k]
        c = cv2.imread(f"{A}/up/{i + 1:04d}.jpg")
        m = cv2.resize(M[i], (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
        lager[i] = c, m, cv2.cvtColor(cv2.imread(f"{A}/f/{i + 1:04d}.png"), cv2.COLOR_BGR2GRAY)
    return lager[i]


def zieh(b, f, k):
    return cv2.remap(b, gx - f[..., 0] * k, gy - f[..., 1] * k, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def fuellen(c, w):
    """Loch der Figur aus der Umgebung auffuellen (Pyramide)"""
    c, w = c.astype(np.float32) * w[..., None], w.astype(np.float32)
    P = [(c, w)]
    while min(P[-1][1].shape) > 4:
        a, b = P[-1]
        g = (max(1, b.shape[1] // 2), max(1, b.shape[0] // 2))
        P.append((cv2.resize(a, g, interpolation=cv2.INTER_AREA), cv2.resize(b, g, interpolation=cv2.INTER_AREA)))
    a, b = P[-1]
    x = a / np.maximum(b, 1e-3)[..., None]
    for a, b in P[-2::-1]:
        x = cv2.resize(x, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_LINEAR)
        k = np.clip(b, 0, 1)[..., None]
        x = a / np.maximum(b, 1e-3)[..., None] * k + x * (1 - k)
    return x


ges = 1440
flusslager = (-1, None, None)
for n in range(ges * teil // teile, ges * (teil + 1) // teile):
    if os.path.exists(f"{Z}/h/{n:04d}.jpg"):
        continue
    p = min(n / 60 * 25, N - 1.001)
    i, k = int(p), p - int(p)
    c0, m0, g0 = laden(i)
    if k > 0.01:
        c1, m1, g1 = laden(i + 1)
        if flusslager[0] != i:
            fl = [cv2.resize(dis.calc(a, b, None), (W, H), interpolation=cv2.INTER_LINEAR) * 2.5 for a, b in ((g0, g1), (g1, g0))]
            flusslager = (i, *fl)
        vor, rueck = flusslager[1:]
        c = zieh(c0, vor, k) * (1.0 - k) + zieh(c1, rueck, 1 - k) * k
        m = zieh(m0, vor, k) * (1.0 - k) + zieh(m1, rueck, 1 - k) * k
    else:
        c, m = c0.astype(np.float32), m0
    kante = np.clip((m - 0.12) / 0.76, 0, 1)
    kante = kante * kante * (3 - 2 * kante)
    cv2.imwrite(f"{Z}/b/{n:04d}.jpg", c.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
    cv2.imwrite(f"{Z}/m/{n:04d}.jpg", (cv2.resize(kante, (1080, 1920), interpolation=cv2.INTER_AREA) * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
    kl, ma = cv2.resize(c.astype(np.float32), (1080, 1920), interpolation=cv2.INTER_AREA), cv2.resize(m, (1080, 1920), interpolation=cv2.INTER_AREA)
    frei = 1 - cv2.GaussianBlur(cv2.dilate((ma > 0.03).astype(np.float32), np.ones((25, 25))), (0, 0), 4)
    frei[frei < 0.02] = 0
    x = fuellen(kl, frei)
    cv2.imwrite(f"{Z}/h/{n:04d}.jpg", x.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
print("Teil", teil, "fertig")
