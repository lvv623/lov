"""Clips aus dem Musikvideo aufbereiten

python3 aufbereiten.py auszug <Ordner> <Video>
python3 aufbereiten.py maske  <Ordner> <Szene…>   (Figur freistellen oder Himmel vom Vordergrund trennen)
python3 aufbereiten.py hoch   <Ordner> i n
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
# Name: von, bis (Sekunden im Video), Maske: f = Figur, h = Himmel, - = keine
SZENEN = dict(
    auto=(15.74, 16.42, "f"), rot=(16.5, 17.6, "f"), zimmer=(2.6, 3.74, "-"), schuh=(3.93, 4.42, "-"), spiegel=(10.37, 10.65, "-"), fahr=(19.5, 20.2, "-"), kueste=(20.55, 20.93, "h"), palme=(21.24, 21.8, "h"),
    paar=(8.86, 9.39, "h"), tank=(22.2, 23.12, "f"), sie=(23.18, 23.85, "f"), tacho=(23.9, 24.5, "-"), ruecken=(24.92, 25.88, "f"), lift=(13.12, 13.7, "f"), ampel=(28.33, 28.96, "h"), tunnel=(11.1, 11.62, "-"),
    lenk=(29.42, 30.24, "-"), arm=(30.3, 31.07, "f"), zeig=(5.02, 5.56, "f"), maut=(9.45, 10.31, "h"), alpen=(33.0, 33.64, "h"), radio=(33.95, 34.48, "-"), blau=(34.92, 35.58, "h"), huegel=(35.65, 35.99, "h"),
)
if modus == "auszug":
    for d in ("f", "m", "up"):
        os.makedirs(f"{A}/{d}", exist_ok=True)
    c = cv2.VideoCapture(sys.argv[3])
    Z, alt = {n: [] for n in SZENEN}, {}
    while True:
        ok, x = c.read()
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not ok or t > 37:
            break
        for n, (a, b, _) in SZENEN.items():
            if a <= t <= b:
                y = cv2.resize(x[2:590, 118:1162], (1024, 576), interpolation=cv2.INTER_AREA)
                k = cv2.cvtColor(cv2.resize(y, (256, 144), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
                if n in alt and np.abs(k - alt[n]).mean() < 0.2:
                    continue
                if n in alt and np.abs(k - alt[n]).mean() > 24:
                    print("Sprung", n, round(t, 2))
                alt[n] = k
                cv2.imwrite(f"{A}/f/{n}_{len(Z[n]):03d}.png", y)
                Z[n].append(round(t, 4))
    json.dump(Z, open(f"{A}/zeiten.json", "w"))
    print({n: len(z) for n, z in Z.items()}, sum(map(len, Z.values())))
elif modus == "maske":
    Z = json.load(open(f"{A}/zeiten.json"))
    r = None
    for name in sys.argv[3:]:
        N, art = len(Z[name]), SZENEN[name][2]
        B = [cv2.imread(f"{A}/f/{name}_{i:03d}.png") for i in range(N)]
        if art == "-":
            M = [np.zeros((576, 1024), np.float32)] * N
        elif art == "h":
            M = []
            for b in B:
                # Himmel: hängt am oberen Rand zusammen und ist glatt und heller als der Vordergrund
                l = cv2.GaussianBlur(b, (0, 0), 1.2).max(2)
                s, _ = cv2.threshold(l, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
                if name in ("palme", "ampel"):  # Himmel hat einen Verlauf: feste Schwelle im Blau
                    l, s = (b[:, :, 0], 120) if name == "ampel" else (np.maximum(b[:, :, 0].astype(int) - b[:, :, 2], b[:, :, 1].astype(int) - 60), 52)
                h = (l > s * 0.92).astype(np.uint8)
                n, k, st, _ = cv2.connectedComponentsWithStats(h)
                gross = [j for j in range(1, n) if st[j, 1] < 260 and st[j, 4] > 700]
                h = cv2.morphologyEx(np.isin(k, gross).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3) if name != "palme" else (1, 1)))
                M.append(cv2.GaussianBlur(1 - h.astype(np.float32), (0, 0), 1.1))
            M = [np.mean(M[max(0, i - 1) : i + 2], 0) for i in range(N)]
        else:
            if r is None:
                import onnxruntime as ort

                o = ort.SessionOptions()
                o.intra_op_num_threads = 1
                r = ort.InferenceSession(f"{A}/rvm.onnx", o)
            T = [b[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for b in B]
            if T[0].mean() < 0.25:
                T = [t**0.55 for t in T]
            M = 0
            for folge in (range(N), range(N - 1, -1, -1)):
                st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * N
                for i in [folge[0]] * 4 + list(folge):
                    q = r.run(None, dict(src=T[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.55], np.float32)))
                    st, R[i] = q[2:], q[1][0, 0]
                M = M + np.array(R) / 2
        for i, m in enumerate(M):
            cv2.imwrite(f"{A}/m/{name}_{i:03d}.png", (m * 255).clip(0, 255).astype(np.uint8))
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
