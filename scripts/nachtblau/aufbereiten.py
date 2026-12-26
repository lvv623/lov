"""python3 aufbereiten.py auszug <Ordner> <Video> | hoch <Ordner> i n"""
import json
import os
import sys

import cv2
import numpy as np
from plan import L

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
if modus == "auszug":
    os.makedirs(f"{A}/f", exist_ok=True)
    os.makedirs(f"{A}/up", exist_ok=True)
    c, Z = cv2.VideoCapture(sys.argv[3]), {}
    for s in sorted(L, key=lambda s: s["q"][0]):
        a, b = s["q"]
        x, y, w = s["aus"]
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
            if alt is not None:
                d = np.abs(k - alt).mean()
                if d < 0.25:
                    continue
                if d > 22:
                    print("Sprung", s["id"], round(t, 2), round(d))
            alt = k
            cv2.imwrite(f"{A}/f/{s['id']}_{len(z):03d}.png", f)
            z.append(round(t, 4))
        Z[s["id"]] = z
    json.dump(Z, open(f"{A}/zeiten.json", "w"))
    print({k: len(v) for k, v in Z.items()}, sum(map(len, Z.values())))
else:
    import onnxruntime as ort

    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    for f in sorted(os.listdir(f"{A}/f"))[int(sys.argv[3]) :: int(sys.argv[4])]:
        p = f"{A}/up/{f[:-4]}.jpg"
        if os.path.exists(p):
            continue
        a = cv2.imread(f"{A}/f/{f}")
        x = cv2.resize(a, (480, 272), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = s.run(None, {"x": x})[0][0].transpose(1, 2, 0)
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1920, 1080), interpolation=cv2.INTER_AREA) * 255
        g = cv2.resize(a, (1920, 1080), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        cv2.imwrite(p + ".t.jpg", (y * 0.72 + g * 0.28).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
        os.replace(p + ".t.jpg", p)
