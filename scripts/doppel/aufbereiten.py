"""Aufnahme für einen Doppelbild-Edit aufbereiten

python3 aufbereiten.py sauber <Ordner> <Anzahl> <Logowechsel> i n   r/ -> f/  Logo ausblenden (hochkant, 576x1024)
python3 aufbereiten.py maske  <Ordner> <Anzahl> <Schnitte,…> i n    f/ -> m/  Personen freistellen, je Einstellung getrennt
"""
import os
import sys

import cv2
import numpy as np

modus, A, N, X, i0, n = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], int(sys.argv[5]), int(sys.argv[6])
cv2.setNumThreads(1)
if modus == "sauber":
    WE = int(X)
    FELD = ((0, 440, 130, 590), (450, 750, 576, 890))
    TEIL = (((22, 464, 68, 516), (6, 516, 82, 540), (6, 538, 108, 560)), ((510, 772, 558, 824), (496, 821, 572, 846), (472, 844, 575, 868)))
    M = []
    for (x0, y0, x1, y1), T, F in zip(FELD, TEIL, (range(1, WE, 2), range(WE, N, 5))):
        S = np.array([cv2.imread(f"{A}/r/{i:04d}.png")[y0:y1, x0:x1] for i in F]).astype(np.float32)
        k = np.abs(np.median([s - cv2.GaussianBlur(s, (0, 0), 12) for s in S], 0)).max(2)
        m = cv2.morphologyEx((k > 14).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
        e = np.zeros_like(m)
        for a, b, c, d in T:
            e[b - y0 : d - y0, a - x0 : c - x0] = 1
        M.append(cv2.dilate(m * e, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))))
    for i in range(1 + i0, N + 1, n):
        b = cv2.imread(f"{A}/r/{i:04d}.png")
        j = 0 if i < WE else 1
        x0, y0, x1, y1 = FELD[j]
        t = b[y0:y1, x0:x1]
        neu = cv2.inpaint(t, M[j], 6, cv2.INPAINT_TELEA).astype(np.float32)
        w = cv2.GaussianBlur(M[j].astype(np.float32), (0, 0), 0.8)[..., None]
        b[y0:y1, x0:x1] = (t * (1 - w) + neu * w).clip(0, 255).astype(np.uint8)
        cv2.imwrite(f"{A}/f/{i:04d}.png", b)
else:
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/../rvm.onnx", o, providers=["CPUExecutionProvider"])
    G = [1] + [int(x) for x in X.split(",") if x != "0"] + [N + 1]
    T = []  # Abschnitte höchstens 60 Bilder lang, mit Anlauf innerhalb der Einstellung
    for a, b in zip(G, G[1:]):
        for c in range(a, b, 60):
            T.append((c, min(c + 60, b), a, b))
    for a, e, ga, ge in T[i0::n]:
        if os.path.exists(f"{A}/m/{e - 1:04d}.png"):
            continue
        K = list(range(max(ga, a - 6), min(ge, e + 6)))
        B = {i: cv2.imread(f"{A}/f/{i:04d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in K}
        Q = {i: 0 for i in K}
        for folge in (K, K[::-1]):
            st = [np.zeros((1, 1, 1, 1), np.float32)] * 4
            for k, i in enumerate([folge[0]] * 3 + folge):
                q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.5], np.float32)))
                st = q[2:]
                if k >= 3:
                    Q[i] = Q[i] + q[1][0, 0]
        for i in range(a, e):
            cv2.imwrite(f"{A}/m/{i:04d}.png", (Q[i] * 127.5).clip(0, 255).astype(np.uint8))
