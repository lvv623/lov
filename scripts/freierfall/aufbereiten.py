"""Aufnahme (576x1024, 24 Bilder/s) aufbereiten

python3 aufbereiten.py sauber <Ordner> i n   r/ -> f/  Logo ausblenden
python3 aufbereiten.py maske  <Ordner> i n   f/ -> m/  beide Personen freistellen (Abschnitt i von n)
python3 aufbereiten.py hoch   <Ordner> i n   g/ -> up/ auf 1080x1920 hochrechnen
"""
import os
import sys

import cv2
import numpy as np

modus, A, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
cv2.setNumThreads(1)
N = 770  # danach folgt nur noch der Abspann
# Logo links bis Bild WE, danach rechts; Felder x0, y0, x1, y1 und darin Logo, Schriftzug, Name
WE = 121
FELD = ((0, 440, 130, 590), (450, 750, 576, 890))
TEIL = (((22, 464, 68, 516), (6, 516, 82, 540), (6, 538, 108, 560)), ((510, 772, 558, 824), (496, 821, 572, 846), (472, 844, 575, 868)))


def onnx(p):
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    return ort.InferenceSession(f"{A}/{p}.onnx", o)


if modus == "sauber":
    M = []
    for (x0, y0, x1, y1), T, F in zip(FELD, TEIL, (range(1, WE, 2), range(WE, N, 9))):
        S = np.array([cv2.imread(f"{A}/r/{i:04d}.png")[y0:y1, x0:x1] for i in F]).astype(np.float32)
        # das Logo steht still: hell oder farbig gegen die unscharfe Umgebung, in fast jedem Bild
        k = np.abs(np.median([s - cv2.GaussianBlur(s, (0, 0), 12) for s in S], 0)).max(2)
        m = cv2.morphologyEx((k > 14).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
        e = np.zeros_like(m)
        for a, b, c, d in T:
            e[b - y0 : d - y0, a - x0 : c - x0] = 1
        M.append(cv2.dilate(m * e, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))))
    z = np.random.default_rng(i0)
    for i in range(1 + i0, N + 1, n):
        b = cv2.imread(f"{A}/r/{i:04d}.png")
        for j in [0 if i < WE else 1]:
            x0, y0, x1, y1 = FELD[j]
            t = b[y0:y1, x0:x1]
            neu = cv2.inpaint(t, M[j], 6, cv2.INPAINT_TELEA).astype(np.float32) + cv2.GaussianBlur(z.standard_normal(t.shape[:2]).astype(np.float32), (0, 0), 0.8)[..., None] * 3
            w = cv2.GaussianBlur(M[j].astype(np.float32), (0, 0), 0.8)[..., None]
            b[y0:y1, x0:x1] = (t * (1 - w) + neu * w).clip(0, 255).astype(np.uint8)
        cv2.imwrite(f"{A}/f/{i:04d}.png", b)
elif modus == "maske":
    r = onnx("rvm")
    a, e = 1 + N * i0 // n, 1 + N * (i0 + 1) // n
    B = {i: cv2.imread(f"{A}/f/{i:04d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in range(max(1, a - 8), min(N, e + 8) + 1)}
    K, R = sorted(B), {i: 0 for i in B}
    for folge in (K, K[::-1]):
        st = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        for i in [folge[0]] * 4 + folge:
            q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.5], np.float32)))
            st, m = q[2:], q[1][0, 0]
            B.setdefault((i, folge is K), m)
            B[(i, folge is K)] = m
    for i in range(a, e):
        cv2.imwrite(f"{A}/m/{i:04d}.png", ((B[(i, True)] + B[(i, False)]) * 127.5).clip(0, 255).astype(np.uint8))
else:
    s = onnx("esr")
    B, H = 360, 640
    for i in range(1 + i0, N + 1, n)[:: -1 if "zurueck" in sys.argv else 1]:
        p = f"{A}/up/{i:04d}.jpg"
        if os.path.exists(p):
            continue
        a = cv2.imread(f"{A}/g/{i:04d}.png")
        x = cv2.resize(a, (B, H), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = np.zeros((H * 4, B * 4, 3), np.float32)
        for t in range(0, H, 160):
            u, v = max(0, t - 16), min(H, t + 176)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4 : (t + 160) * 4] = q[(t - u) * 4 : (t + 160 - u) * 4]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1080, 1920), interpolation=cv2.INTER_AREA) * 255
        cv2.imwrite(p + ".t.jpg", (y * 0.72 + cv2.resize(a, (1080, 1920), interpolation=cv2.INTER_CUBIC) * 0.28).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
