"""Clips aufbereiten: Szenen trennen, Einblendung entfernen, Figur freistellen, hochrechnen

python3 aufbereiten.py auszug <Ordner> <Video>
python3 aufbereiten.py maske  <Ordner> <Szene…>
python3 aufbereiten.py hoch   <Ordner> i n
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
SZENEN = dict(zeig=(0, 10), geh=(10, 33), fahrt=(33, 65), nacht=(65, 93), wand=(93, 131), zwei=(131, 181), kueche=(181, 246))
if modus == "auszug":
    for d in ("f", "m", "up"):
        os.makedirs(f"{A}/{d}", exist_ok=True)
    c = cv2.VideoCapture(sys.argv[3])
    B = [c.read()[1] for _ in range(246)]
    Z = {}
    for n, (a, b) in SZENEN.items():
        alt, z = None, []
        for i in range(a, b):
            k = cv2.cvtColor(cv2.resize(B[i], (256, 144), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
            if alt is not None and np.abs(k - alt).mean() < 0.3:
                continue
            alt = k
            x = B[i]
            m = np.zeros(x.shape[:2], np.uint8)
            if i < 149:
                m[4:100, 4:112] = 1
            if i > 146:
                m[476:574, 912:1022] = 1
            # nur helle Schrift und deren Rand ersetzen
            hell = (x.min(2) > cv2.GaussianBlur(x.min(2), (0, 0), 14).astype(int) + 14) | (x.min(2) > 200)
            m = cv2.dilate((m & hell).astype(np.uint8), np.ones((7, 7)))
            y = cv2.inpaint(x, m, 5, cv2.INPAINT_TELEA)
            cv2.imwrite(f"{A}/f/{n}_{len(z):03d}.png", y)
            z.append(round(i / 30, 4))
        Z[n] = z
        print(n, len(z))
    json.dump(Z, open(f"{A}/zeiten.json", "w"))
elif modus == "maske":
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    for name in sys.argv[3:]:
        N = len(json.load(open(f"{A}/zeiten.json"))[name])
        B = [cv2.imread(f"{A}/f/{name}_{i:03d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in range(N)]
        if name in ("fahrt", "nacht"):  # dunkle Aufnahmen vor dem Erkennen aufhellen
            B = [b**0.6 for b in B]
        M = 0
        for folge in (range(N), range(N - 1, -1, -1)):
            st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * N
            for i in [folge[0]] * 4 + list(folge):
                q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.55], np.float32)))
                st, R[i] = q[2:], q[1][0, 0]
            M = M + np.array(R) / 2
        for i, m in enumerate(M):
            n, l, s, _ = cv2.connectedComponentsWithStats((m > 0.4).astype(np.uint8))
            if n > 2:  # kleine Inseln entfernen
                gross = s[1:, 4].max()
                weg = np.isin(l, [k for k in range(1, n) if s[k, 4] < 0.25 * gross])
                m = m * (1 - cv2.dilate(weg.astype(np.uint8), np.ones((5, 5))))
            cv2.imwrite(f"{A}/m/{name}_{i:03d}.png", (m * 255).clip(0, 255).astype(np.uint8))
        print(name, "fertig", flush=True)
else:
    import onnxruntime as ort

    i0, nn = int(sys.argv[3]), int(sys.argv[4])
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    for f in sorted(os.listdir(f"{A}/f"))[i0::nn]:
        p = f"{A}/up/{f[:-4]}.jpg"
        if os.path.exists(p):
            continue
        a = cv2.imread(f"{A}/f/{f}")
        x = cv2.resize(a, (640, 360), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = np.zeros((1440, 2560, 3), np.float32)
        for t in (0, 180):
            u, v = max(0, t - 16), min(360, t + 196)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4 : t * 4 + 720] = q[(t - u) * 4 : (t - u) * 4 + 720]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1920, 1080), interpolation=cv2.INTER_AREA) * 255
        g = cv2.resize(a, (1920, 1080), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        cv2.imwrite(p + ".t.jpg", (y * 0.7 + g * 0.3).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
