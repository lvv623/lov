"""Musikvideo-Ausschnitt fürs Querformat aufbereiten

python3 aufbereiten.py auszug <Ordner> <Video>   Szenen als Bilder (Zeit = Liedzeit)
python3 aufbereiten.py maske  <Ordner> <Szene…>  Figur freistellen
python3 aufbereiten.py hoch   <Ordner> i n       auf 1920x1080 hochrechnen
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
# Schnitte der Aufnahme; bis 7,2 s liegt oben eine Einblendung, dort wird enger beschnitten
SCHNITT = [0.1, 3.77, 4.42, 5.088, 5.455, 6.138, 6.622, 7.055, 8.088, 9.738, 10.423, 10.857, 11.257, 12.423, 13.09, 13.942, 15.093, 15.777, 18.262, 19.413, 20.063, 22.498, 25.1, 27.937, 28.888, 29.422, 30.455, 31.088, 31.94, 32.773, 33.742, 34.408, 35.26, 37.41, 38.06, 38.565]
if modus == "auszug":
    c = cv2.VideoCapture(sys.argv[3])
    alt, zeiten, n = None, {}, -1
    while True:
        ok, x = c.read()
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not ok or t >= SCHNITT[-1] - 0.005:
            break
        if t < SCHNITT[0]:
            continue
        neu = sum(t >= s - 0.004 for s in SCHNITT) - 1
        if x.shape[0] > x.shape[1]:
            x = cv2.rotate(x, cv2.ROTATE_90_CLOCKWISE)
        x = x[94:588, 201:1079] if t < 7.25 else x[2:590, 118:1163]
        k = cv2.cvtColor(cv2.resize(x, (262, 148), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if neu == n and np.abs(k - alt).mean() < 0.12:
            continue
        if neu == n + 1 and t < SCHNITT[neu] + 0.001 and alt is not None and np.abs(k - alt).mean() < 3:
            continue
        n, alt = neu, k
        z = zeiten.setdefault(f"c{n:02d}", [])
        cv2.imwrite(f"{A}/f/c{n:02d}_{len(z):03d}.png", x)
        z.append(round(t, 4))
    json.dump(zeiten, open(f"{A}/zeiten.json", "w"))
    print({k: len(v) for k, v in zeiten.items()}, sum(map(len, zeiten.values())))
elif modus == "maske":
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    for name in sys.argv[3:]:
        z = json.load(open(f"{A}/zeiten.json"))[name]
        B = []
        for i in range(len(z)):
            b = cv2.resize(cv2.imread(f"{A}/f/{name}_{i:03d}.png"), (960, 540), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 255
            if b.mean() < 0.2:  # dunkle Szenen für die Erkennung aufhellen
                b = b ** 0.6
            B.append(b.transpose(2, 0, 1)[None])
        M = 0
        for folge in (range(len(z)), range(len(z) - 1, -1, -1)):
            st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * len(z)
            for i in [folge[0]] * 4 + list(folge):
                q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.5], np.float32)))
                st, R[i] = q[2:], q[1][0, 0]
            M = M + np.array(R) / 2
        for i, m in enumerate(M):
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
        for t in range(0, 360, 180):
            u, v = max(0, t - 16), min(360, t + 196)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4 : (t + 180) * 4] = q[(t - u) * 4 : (t + 180 - u) * 4]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1920, 1080), interpolation=cv2.INTER_AREA) * 255
        b = cv2.resize(a, (1920, 1080), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
        cv2.imwrite(p + ".t.jpg", (y * 0.65 + b * 0.35).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
