"""Durchgehende Hochkant-Aufnahme aufbereiten: Einblendung entfernen, Figuren freistellen, hochrechnen

python3 aufbereiten.py auszug <Ordner> <Video>
python3 aufbereiten.py maske  <Ordner> i n
python3 aufbereiten.py hoch   <Ordner> i n
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
ENDE = 335  # danach reißt die Kamera weg
if modus == "auszug":
    for d in ("f", "m", "up"):
        os.makedirs(f"{A}/{d}", exist_ok=True)
    c = cv2.VideoCapture(sys.argv[3])
    fps = c.get(cv2.CAP_PROP_FPS)
    alt, z = None, []
    for i in range(ENDE):
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
        x = c.read()[1]
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000 if i else 0.0
        k = cv2.cvtColor(cv2.resize(x, (144, 256), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if alt is not None and np.abs(k - alt).mean() < 0.25:
            continue
        alt = k
        m = np.zeros(x.shape[:2], np.uint8)
        if t < 5.3:
            m[462:560, 2:114] = 1
        if t > 5.0:
            m[768:872, 466:574] = 1
        # nur helle Schrift und deren Rand ersetzen
        n = x.min(2)
        hell = (n > cv2.GaussianBlur(n, (0, 0), 14).astype(int) + 14) | (n > 215)
        m = cv2.dilate((m & hell).astype(np.uint8), np.ones((7, 7)))
        cv2.imwrite(f"{A}/f/film_{len(z):03d}.png", cv2.inpaint(x, m, 5, cv2.INPAINT_TELEA))
        z.append(round(t, 4))
    json.dump(dict(film=z), open(f"{A}/zeiten.json", "w"))
    print(len(z), "Bilder", z[:3], z[-1], round(fps, 2))
elif modus == "maske":
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    N = len(json.load(open(f"{A}/zeiten.json"))["film"])
    j, n = int(sys.argv[3]), int(sys.argv[4])
    von, bis = N * j // n, N * (j + 1) // n
    # etwas Vorlauf auf beiden Seiten, damit die Teile gleich aussehen
    v0, b0 = max(0, von - 12), min(N, bis + 12)
    name, ab, N = "film", v0, b0 - v0
    B = [cv2.imread(f"{A}/f/{name}_{i + ab:03d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in range(N)]
    M = 0
    for folge in (range(N), range(N - 1, -1, -1)):
        st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * N
        for i in [folge[0]] * 4 + list(folge):
            q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.55], np.float32)))
            st, R[i] = q[2:], q[1][0, 0]
        M = M + np.array(R) / 2
    for i, m in enumerate(M):
        if not von <= i + ab < bis:
            continue
        n, l, s, _ = cv2.connectedComponentsWithStats((m > 0.4).astype(np.uint8))
        if n > 2:  # kleine Inseln entfernen
            gross = s[1:, 4].max()
            weg = np.isin(l, [k for k in range(1, n) if s[k, 4] < 0.06 * gross])
            m = m * (1 - cv2.dilate(weg.astype(np.uint8), np.ones((5, 5))))
        cv2.imwrite(f"{A}/m/{name}_{i + ab:03d}.png", (m * 255).clip(0, 255).astype(np.uint8))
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
        x = cv2.resize(a, (360, 640), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = np.zeros((2560, 1440, 3), np.float32)
        for t in (0, 320):
            u, v = max(0, t - 16), min(640, t + 336)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4 : t * 4 + 1280] = q[(t - u) * 4 : (t - u) * 4 + 1280]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1080, 1920), interpolation=cv2.INTER_AREA) * 255
        g = cv2.resize(a, (1080, 1920), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        cv2.imwrite(p + ".t.jpg", (y * 0.7 + g * 0.3).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
