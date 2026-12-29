"""Echte 60 Bilder/s nach dem Schnittplan (src/doppel/plan.json) rechnen: RIFE liefert die Bewegung zwischen zwei Aufnahmebildern

python3 zwischen.py <Ordner> <Ziel> <Name> i n [Bilder…]   f/ m/ ../rife.onnx -> <Ziel>/<Name>/f, m
"""
import json
import os
import sys

import cv2
import numpy as np
import onnx
import onnxruntime as ort

A, Z, NAME, i0, n = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
P = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/doppel/plan.json")))[NAME]
b, h, K = P["breit"], P["hoch"], 1.5
if P.get("zeiten"):  # Aufnahme mit eigenen Zeitstempeln (Bildschirmaufnahme): <Ordner>/zeiten.json
    TAKT = json.load(open(f"{A}/zeiten.json"))
    P["schnitte"] = TAKT["schnitte"]
B, H = int(b * K), int(h * K)
cv2.setNumThreads(1)
m = onnx.load(f"{A}/../rife.onnx")
for k in ("/Add_6_output_0", "/Sigmoid_output_0"):
    m.graph.output.append(onnx.helper.make_tensor_value_info(k, 1, None))
o = ort.SessionOptions()
o.intra_op_num_threads = 1
s = ort.InferenceSession(m.SerializeToString(), o, providers=["CPUExecutionProvider"])
for q in "fm":
    os.makedirs(f"{Z}/{NAME}/{q}", exist_ok=True)
lager, stufen = {}, {}


def stufe(i):
    """Tonwerte je Einstellung angleichen: dunkelste und hellste Stellen über mehrere Bilder"""
    k = sum(i >= c for c in P["schnitte"])
    if k not in stufen:
        g = [1, *P["schnitte"], P["schnitte"][-1] + 26]
        q = [np.percentile(cv2.imread(f"{A}/f/{x:04d}.png", 0)[70:500, 125:900], (4, 96)) for x in np.linspace(g[k] + 1, g[k + 1] - 2, 5).astype(int)]
        stufen[k] = np.median(q, 0)
    return stufen[k]


def lade(i):
    if i not in lager:
        while len(lager) > 3:
            lager.pop(next(iter(lager)))
        g = cv2.imread(f"{A}/f/{i:04d}.png", 0).astype(np.float32)
        if P.get("angleichen"):
            u, o_ = stufe(i)
            g = np.maximum(0, (g - u) * min(170 / (o_ - u), 2.6) + 8).clip(0, 255).astype(np.float32)
        v = cv2.bilateralFilter(g, 5, 9, 2)  # Blockmuster der Aufnahme glätten, Kanten nachschärfen
        v = v + 0.9 * (v - cv2.GaussianBlur(v, (0, 0), 1.3))
        a = cv2.imread(f"{A}/m/{i:04d}.png", 0)
        lager[i] = (g / 255, v.clip(0, 255), (np.zeros_like(g) if a is None else a.astype(np.float32)))
    return lager[i]


def bild(j):
    z = j / 60
    if P.get("folge"):  # [ab, Zeit in der Aufnahme, Tempo]: andere Reihenfolge oder Zeitlupe
        t0, q0, v = [x for x in P["folge"] if x[0] <= z + 1e-6][-1]
        z = q0 + (z - t0) * v
    if P.get("zeiten"):
        f = float(np.interp(z, TAKT["zeiten"], np.arange(1, len(TAKT["zeiten"]) + 1)))
    else:
        t0, q0, v = [x for x in P["stuecke"] if x[0] <= z + 1e-6][-1]
        f = min(q0 + (z - t0) * v, P["ende"])  # danach kommt nur noch der Abspann
    i, t = int(f), f - int(f)
    if t < 0.03 or i + 1 > len(P.get("zeiten") and TAKT["zeiten"] or range(10**6)) or i + 1 in P["schnitte"]:
        return [cv2.resize(x, (B, H), interpolation=cv2.INTER_CUBIC) for x in lade(i)[1:]]
    if t > 0.97:
        return [cv2.resize(x, (B, H), interpolation=cv2.INTER_CUBIC) for x in lade(i + 1)[1:]]
    # Bewegung in halber Größe schätzen (viermal schneller, gleiche Güte)
    ton = [np.repeat(cv2.resize(1 - np.exp(-lade(k)[0] * 4), (b // 2, h // 2), interpolation=cv2.INTER_AREA)[None], 3, 0) for k in (i, i + 1)]
    g, w = s.run(["/Add_6_output_0", "/Sigmoid_output_0"], {"input": np.concatenate([*ton, np.full((1, h // 2, b // 2), t, np.float32)])[None]})
    g = g if g.shape[1] == 2 else g.transpose(0, 3, 1, 2)
    if g.shape[2] != h // 2:
        g = g.transpose(0, 1, 3, 2)
    w = cv2.resize(w[0, 0], (B, H), interpolation=cv2.INTER_LINEAR)
    G = [[(cv2.resize(g[k, c], (B, H), interpolation=cv2.INTER_CUBIC) + 1) * (d // 2 - 1) + 0.5 for c, d in ((0, b), (1, h))] for k in (0, 1)]
    aus = []
    for q in (1, 2):
        p, r = (cv2.remap(lade(i + k)[q], *G[k], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) for k in (0, 1))
        aus.append(p * w + r * (1 - w))
    return aus


if __name__ == "__main__":
    for j in [int(x) for x in sys.argv[6:]] or range(i0, round(P["dauer"] * 60) + 1, n):
        z = f"{Z}/{NAME}/m/{j:04d}.jpg"
        if os.path.exists(z) and len(sys.argv) < 7:  # einzeln genannte Bilder immer neu
            continue
        x, y = bild(j)
        cv2.imwrite(f"{Z}/{NAME}/f/{j:04d}.jpg", x.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
        cv2.imwrite(z, cv2.GaussianBlur(y, (0, 0), 1.1).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90])
