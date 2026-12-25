"""Musikvideo-Ausschnitt aufbereiten: Szenen ausschneiden, Figur freistellen, Hochkant-Ausschnitt führen, hochrechnen

python3 aufbereiten.py auszug <Ordner> <Video>
python3 aufbereiten.py maske  <Ordner> <Szene…>
python3 aufbereiten.py rahmen <Ordner>
python3 aufbereiten.py hoch   <Ordner> i n
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
# Name: Anfang, Ende, ungefähre Mitte der Figur (0–1), Oberkante des Ausschnitts, Höhe (Bildpunkte)
SZENEN = dict(
    lauf=(0.3, 2.42, 0.55, 92, 496), fahrt=(2.5, 4.84, 0.2, 0, 588), weit=(4.95, 5.92, 0.46, 170, 418), vorn=(7.4, 8.52, 0.49, 60, 528), wand=(10.2, 11.27, 0.44, 0, 588),
    auto=(11.35, 13.52, 0.48, 100, 488), kueche=(13.62, 17.03, 0.52, 0, 588), nacht=(17.1, 18.88, 0.6, 60, 528), brust=(18.97, 21.48, 0.55, 0, 588), ruecken=(22.72, 25.1, 0.47, 0, 588), nah=(25.22, 27.5, 0.42, 0, 588),
)
if modus == "auszug":
    zeiten = {}
    for n, (a, b, *_) in SZENEN.items():
        c = cv2.VideoCapture(sys.argv[3])
        c.set(cv2.CAP_PROP_POS_MSEC, max(0, a - 0.3) * 1000)
        alt, z, sprung = None, [], []
        while True:
            ok, x = c.read()
            t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
            if not ok or t > b:
                break
            if t < a:
                continue
            x = x[2:590, 118:1163]
            k = cv2.cvtColor(cv2.resize(x, (262, 148), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
            d = 99 if alt is None else np.abs(k - alt).mean()
            if d < 0.12:
                continue
            if z and d > 14:
                sprung.append((round(t, 2), round(float(d), 1)))
            cv2.imwrite(f"{A}/f/{n}_{len(z):03d}.png", x)
            z.append(round(t, 4))
            alt = k
        zeiten[n] = z
        print(n, len(z), "Sprünge:", sprung)
    json.dump(zeiten, open(f"{A}/zeiten.json", "w"))
elif modus == "maske":
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    for name in sys.argv[3:]:
        z = json.load(open(f"{A}/zeiten.json"))[name]
        B = [cv2.imread(f"{A}/f/{name}_{i:03d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in range(len(z))]
        M = 0
        for folge in (range(len(z)), range(len(z) - 1, -1, -1)):
            st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * len(z)
            for i in [folge[0]] * 4 + list(folge):
                q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.6], np.float32)))
                st, R[i] = q[2:], q[1][0, 0]
            M = M + np.array(R) / 2
        for i, m in enumerate(M):
            # nur die Figur in der Nähe der erwarteten Mitte behalten
            n, l, s, c = cv2.connectedComponentsWithStats((m > 0.4).astype(np.uint8))
            if n > 2:
                X = SZENEN[name][2] * m.shape[1]
                w = [s[k, 4] / (1 + (abs(c[k][0] - X) / 160) ** 2) for k in range(1, n)]
                h = 1 + int(np.argmax(w))
                weg = cv2.dilate(((l != h) & (l > 0)).astype(np.uint8), np.ones((7, 7)))
                m = m * (1 - weg * (l != h))
            cv2.imwrite(f"{A}/m/{name}_{i:03d}.png", (m * 255).clip(0, 255).astype(np.uint8))
        print(name, "fertig", flush=True)
elif modus == "rahmen":
    import scipy.ndimage as nd

    R = {}
    for n, z in json.load(open(f"{A}/zeiten.json")).items():
        _, _, mitte, oben, hoch = SZENEN[n]
        X = []
        for i in range(len(z)):
            m = cv2.imread(f"{A}/m/{n}_{i:03d}.png", 0).astype(np.float32)[: 330 if hoch == 588 else 588]
            m[m < 90] = 0
            p = m.sum(0)
            X.append((p * np.arange(len(p))).sum() / max(1, p.sum()) if p.sum() > 1e5 else np.nan)
        X = np.array(X)
        X[np.isnan(X)] = np.nanmedian(X)
        X = nd.gaussian_filter1d(X, 7, mode="nearest")
        b = hoch * 9 / 16
        R[n] = dict(oben=oben, hoch=hoch, breit=b, x=[round(float(np.clip(x - b / 2, 0, 1045 - b)), 2) for x in X])
        print(n, "Mitte", round(X.min()), "bis", round(X.max()))
    json.dump(R, open(f"{A}/rahmen.json", "w"))
else:
    import onnxruntime as ort

    i0, nn = int(sys.argv[3]), int(sys.argv[4])
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    R = json.load(open(f"{A}/rahmen.json"))
    os.makedirs(f"{A}/mu", exist_ok=True)
    for f in open(f"{A}/brauch.txt").read().split()[i0::nn]:
        p = f"{A}/up/{f}.jpg"
        if os.path.exists(p):
            continue
        n, i = f.rsplit("_", 1)
        r = R[n]
        T = np.float32([[r["breit"] / 1080, 0, r["x"][int(i)]], [0, r["hoch"] / 1920, r["oben"]]])
        g = lambda b, B, H: cv2.warpAffine(b, T @ np.diag([1080 / B, 1920 / H, 1]).astype(np.float32), (B, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        a = cv2.imread(f"{A}/f/{f}.png")
        k = g(a, 324, 576)
        x = k[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = np.zeros((2304, 1296, 3), np.float32)
        for t in range(0, 576, 192):
            e, u, v = t + 192, max(0, t - 16), min(576, t + 208)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4:e * 4] = q[(t - u) * 4:(e - u) * 4]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1080, 1920), interpolation=cv2.INTER_AREA) * 255
        cv2.imwrite(f"{A}/mu/{f}.png", g(cv2.imread(f"{A}/m/{f}.png", 0), 540, 960))
        cv2.imwrite(p + ".t.jpg", (y * 0.75 + g(a, 1080, 1920).astype(np.float32) * 0.25).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
