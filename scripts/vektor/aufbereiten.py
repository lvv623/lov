"""Figuren freistellen und als harte Schwarz-Weiß-Schablone speichern:  python3 aufbereiten.py <Ordner> <Video> <Ziel> [Figur…]"""
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort

A, V, Z = sys.argv[1:4]
# Name: von, bis, Anteil heller Flächen
F = dict(rad=(65.35, 67.0, 90), kopf=(68.85, 69.65, 90), rap=(239.2, 239.62, 93), gruppe=(42.3, 42.95, 95), buehne=(222.6, 223.9, 95), laden=(278.8, 279.45, 95), steht=(294.3, 295.2, 93), ruecken=(40.0, 40.95, 97))
cv2.setNumThreads(2)
o = ort.SessionOptions()
o.intra_op_num_threads = 2
r = ort.InferenceSession(f"{A}/rvm.onnx", o)
os.makedirs(Z, exist_ok=True)
for name in sys.argv[4:] or F:
    a, b, hell = F[name]
    c = cv2.VideoCapture(V)
    c.set(cv2.CAP_PROP_POS_MSEC, (a - 0.3) * 1000)
    B, T = [], []
    while True:
        ok, f = c.read()
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not ok or t > b:
            break
        f = f[:, 184:776]
        if t >= a and (not B or np.abs(f.astype(int) - B[-1]).mean() > 0.4):
            B.append(f)
            T.append(round(t - a, 3))
    X = [cv2.resize(f, (896, 672), interpolation=cv2.INTER_CUBIC)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for f in B]
    if X[0].mean() < 0.3:
        X = [x**0.6 for x in X]
    M = 0
    for folge in (range(len(B)), range(len(B) - 1, -1, -1)):
        st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * len(B)
        for i in [folge[0]] * 4 + list(folge):
            q = r.run(None, dict(src=X[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.5], np.float32)))
            st, R[i] = q[2:], q[1][0, 0]
        M = M + np.array(R) / 2
    # gemeinsame Schwelle über die Szene, damit nichts flackert; glatte Kanten durch Weichzeichnen vor der Schwelle
    G = [cv2.GaussianBlur(cv2.resize(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), (1440, 1080), interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 3.0) for f in B]
    s = np.percentile(np.concatenate([g[::9, ::9][cv2.resize(m, (1440, 1080))[::9, ::9] > 0.7] for g, m in zip(G, M)]), hell)
    for i, (g, m) in enumerate(zip(G, M)):
        m = np.clip((cv2.GaussianBlur(cv2.resize(m, (1440, 1080), interpolation=cv2.INTER_CUBIC), (0, 0), 3) - 0.42) * 7, 0, 1)
        l = np.clip((g - s) / 5 + 0.5, 0, 1) * 255
        grau = np.clip(g / max(s, 1), 0, 1) ** 2 * 26  # das Schwarz behält einen Hauch Zeichnung
        l = np.maximum(l, grau).astype(np.uint8)
        cv2.imwrite(f"{Z}/{name}_{i:02d}.png", np.dstack([l, l, l, (m * 255).astype(np.uint8)]), [cv2.IMWRITE_PNG_COMPRESSION, 4])
    json.dump(T, open(f"{Z}/{name}.json", "w"))
    print(name, len(B), round(float(s)))
