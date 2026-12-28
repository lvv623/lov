"""Zwischenbilder: aus 24 echten Bildern/s werden 60. Das RIFE-Modell liefert nur Bewegung und Überblendung,
gewarpt werden damit die hochgerechneten Bilder und die Masken.

python3 zwischen.py <Ordner> <Ziel> <T0> <Anzahl> i n [von bis]   up/ g/ m/ rife.onnx -> <Ziel>/f60, m60
"""
import os
import sys

import cv2
import numpy as np
import onnx
import onnxruntime as ort

A, Z, T0, ANZ, i0, n = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6])
von, bis = (int(sys.argv[7]), int(sys.argv[8])) if len(sys.argv) > 8 else (0, ANZ)
FPS, B, H = 24000 / 1001, 1080, 1920
cv2.setNumThreads(1)
m = onnx.load(f"{A}/rife.onnx")
for k in ("/Add_6_output_0", "/Sigmoid_output_0"):
    m.graph.output.append(onnx.helper.make_tensor_value_info(k, 1, None))
o = ort.SessionOptions()
o.intra_op_num_threads = 1
s = ort.InferenceSession(m.SerializeToString(), o, providers=["CPUExecutionProvider"])
for q in ("f60", "m60"):
    os.makedirs(f"{Z}/{q}", exist_ok=True)


def ton(i):
    a = cv2.imread(f"{A}/g/{i:04d}.png", 0).astype(np.float32) / 255
    return np.repeat((1 - np.exp(-a * 5))[None], 3, 0)


def gross(i):
    return [cv2.imread(f"{Z}/{q}/{i:04d}.jpg", 0).astype(np.float32) for q in "fm"]


def zwischen(i, t):
    x = np.concatenate([ton(i), ton(i + 1), np.full((1, 1024, 576), t, np.float32)])[None]
    g, w = s.run(["/Add_6_output_0", "/Sigmoid_output_0"], {"input": x})
    g = g if g.shape[1] == 2 else g.transpose(0, 3, 1, 2)
    if g.shape[2] == 576:
        g = g.transpose(0, 1, 3, 2)
    w = cv2.resize(w[0, 0], (B, H), interpolation=cv2.INTER_LINEAR)
    a, aus = [gross(i), gross(i + 1)], []
    K = []
    for k in (0, 1):
        # Raster (-1..1, Ecken bündig) auf die großen Bilder übertragen
        gx, gy = (cv2.resize(g[k, c], (B, H), interpolation=cv2.INTER_CUBIC) for c in (0, 1))
        K.append(((gx + 1) / 2 * (B - 1), (gy + 1) / 2 * (H - 1)))
    for q in (0, 1):
        p, r = (cv2.remap(a[k][q], K[k][0], K[k][1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) for k in (0, 1))
        aus.append((p * w + r * (1 - w)).clip(0, 255).astype(np.uint8))
    return aus


if __name__ == "__main__":
    for j in range(von + i0, bis, n):
        z = f"{Z}/m60/{j:04d}.jpg"
        if os.path.exists(z):
            continue
        f = (T0 + j / 60) * FPS
        i, t = int(f) + 1, f - int(f)
        if t > 0.98:
            i, t = i + 1, 0
        i = min(i, 764)  # danach blendet schon der Abspann ein
        a, b = [x.astype(np.uint8) for x in gross(i)] if t < 0.02 else zwischen(i, t)
        cv2.imwrite(f"{Z}/f60/{j:04d}.jpg", a, [cv2.IMWRITE_JPEG_QUALITY, 92])
        cv2.imwrite(z, b, [cv2.IMWRITE_JPEG_QUALITY, 90])
