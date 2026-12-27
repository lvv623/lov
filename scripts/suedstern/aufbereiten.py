"""python3 aufbereiten.py auszug <Ordner> <Video> | maske <Ordner> [Szene…] | hoch <Ordner> i n"""
import json
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort
from plan import S

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
o = ort.SessionOptions()
o.intra_op_num_threads = 1
if modus == "auszug":
    c, Z = cv2.VideoCapture(sys.argv[3]), {}
    for n, _, a, b, (x, y, w), _ in S:
        c.set(cv2.CAP_PROP_POS_MSEC, (a - 0.3) * 1000)
        z, alt = [], None
        while True:
            ok, f = c.read()
            t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
            if not ok or t > b:
                break
            if t < a:
                continue
            f = f[y : y + w * 9 // 16, 184 + x : 184 + x + w]
            k = cv2.cvtColor(cv2.resize(f, (160, 90), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
            d = 99 if alt is None else np.abs(k - alt).mean()
            if d < 0.25:
                continue
            if alt is not None and d > 20:
                print("Sprung", n, round(t, 2), round(d))
            alt = k
            cv2.imwrite(f"{A}/f/{n}_{len(z):03d}.png", f)
            z.append(round(t, 4))
        Z[n] = z
    json.dump(Z, open(f"{A}/zeiten.json", "w"))
    print({k: len(v) for k, v in Z.items()})
elif modus == "maske":
    Z, r = json.load(open(f"{A}/zeiten.json")), ort.InferenceSession(f"{A}/rvm.onnx", o)
    for name, *_, art in S:
        if art == "-" or (sys.argv[3:] and name not in sys.argv[3:]):
            continue
        N = len(Z[name])
        B = [cv2.resize(cv2.imread(f"{A}/f/{name}_{i:03d}.png"), (1024, 576), interpolation=cv2.INTER_CUBIC) for i in range(N)]
        if art == "h":
            M = []
            for b in B:
                g = cv2.GaussianBlur(b, (0, 0), 1.5).astype(int)
                if name == "schild":
                    h = (g[..., 0] - g[..., 2] > 60).astype(np.uint8)
                elif name == "berg":  # alles hinter der grünen Hügelkette
                    v = np.full((576, 1024), cv2.GC_PR_FGD, np.uint8)
                    v[:90], v[90:148], v[205:] = cv2.GC_BGD, cv2.GC_PR_BGD, cv2.GC_FGD
                    cv2.grabCut(b, v, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
                    h = np.isin(v, (cv2.GC_BGD, cv2.GC_PR_BGD)).astype(np.uint8)
                else:  # Horizontlinie
                    e = cv2.GaussianBlur(b, (0, 0), 2.2).astype(np.float32)
                    e = np.abs(cv2.Sobel(e, cv2.CV_32F, 0, 1, ksize=3)).sum(2)
                    y0, y1 = 318, 350
                    e = np.minimum(e, 60)[y0:y1] - np.linspace(0, 14, y1 - y0)[:, None]
                    k, w = e.copy(), np.zeros(e.shape, int)  # glatter Pfad mit der stärksten Kante, obere bevorzugt
                    for x in range(1, 1024):
                        q = np.stack([np.roll(k[:, x - 1], d) - 3 * abs(d) for d in range(-3, 4)])
                        q[:, :3], q[:, -3:] = q[:, :3] - 99, q[:, -3:] - 99
                        w[:, x] = q.argmax(0) - 3
                        k[:, x] += q.max(0)
                    y, h = int(k[:, -1].argmax()), np.zeros((576, 1024), np.uint8)
                    for x in range(1023, -1, -1):
                        h[: y0 + y, x] = 1
                        y = int(np.clip(y - w[y, x], 0, len(e) - 1))
                h = cv2.morphologyEx(h, cv2.MORPH_OPEN, np.ones((3, 3)))
                if name == "schild":  # nur Schild und Häuser behalten
                    h[:, :250] = 1
                M.append(cv2.GaussianBlur(1 - h.astype(np.float32), (0, 0), 1.0))
        else:
            T = [b[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for b in B]
            if T[0].mean() < 0.25:
                T = [t**0.45 for t in T]
            M = 0
            for folge in (range(N), range(N - 1, -1, -1)):
                st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * N
                for i in [folge[0]] * 4 + list(folge):
                    q = r.run(None, dict(src=T[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.55], np.float32)))
                    st, R[i] = q[2:], q[1][0, 0]
                M = M + np.array(R) / 2
        if name == "berg":
            M = [np.mean(M[max(0, i - 2) : i + 3], 0) for i in range(N)]
        for i, m in enumerate(M):
            cv2.imwrite(f"{A}/m/{name}_{i:03d}.png", (m * 255).clip(0, 255).astype(np.uint8))
else:
    i0, nn = int(sys.argv[3]), int(sys.argv[4])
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
