"""Auto, Schuh, Straßenschild und Skyline aus Standbildern ausschneiden:  python3 ausschnitte.py <Ordner mit esr.onnx> <Video> <Ziel>"""
import sys

import cv2
import numpy as np
import onnxruntime as ort

A, V, Z = sys.argv[1:4]
s = ort.InferenceSession(f"{A}/esr.onnx")
c = cv2.VideoCapture(V)


def still(t):
    c.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    a = c.read()[1][:, 184:776]
    x = cv2.resize(a, (592, 448))[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
    y = s.run(None, {"x": x})[0][0].transpose(1, 2, 0).clip(0, 1)[:, :, ::-1]
    return a, cv2.resize((y * 255).astype(np.uint8), (1480, 1110), interpolation=cv2.INTER_AREA)


def schnitt(a, poly, rand=9, oben=None):
    m = np.full(a.shape[:2], cv2.GC_BGD, np.uint8)
    p = np.zeros_like(m)
    cv2.fillPoly(p, [np.array(poly)], 1)
    k = np.ones((rand * 2 + 1,) * 2, np.uint8)
    m[cv2.dilate(p, k) > 0] = cv2.GC_PR_BGD
    m[p > 0] = cv2.GC_PR_FGD
    m[cv2.erode(p, k, borderValue=1) > 0] = cv2.GC_FGD
    cv2.grabCut(a, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    g = np.isin(m, (1, 3)).astype(np.uint8)
    n, l, st, _ = cv2.connectedComponentsWithStats(g)
    return (l == 1 + st[1:, 4].argmax()).astype(np.float32)


def glatt(m):
    return np.clip((cv2.GaussianBlur(cv2.resize(m, (1480, 1110), interpolation=cv2.INTER_CUBIC), (0, 0), 3) - 0.5) * 5 + 0.5, 0, 1)


def stufen(b, farben, grenzen, weich=5):
    g = cv2.GaussianBlur(cv2.cvtColor(b, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.6)
    o = np.full(b.shape, farben[0][::-1], np.float32)
    for f, s in zip(farben[1:], grenzen):
        w = np.clip((g - s) / weich + 0.5, 0, 1)[..., None]
        o = o * (1 - w) + np.array(f[::-1], np.float32) * w
    return o


def speicher(n, o, m, kasten=None):
    x = np.dstack([o, m * 255]).clip(0, 255).astype(np.uint8)
    if kasten:
        a, b, c, d = kasten
        x = x[b:d, a:c]
    cv2.imwrite(f"{Z}/{n}.png", x)
    print(n, x.shape)


a, b = still(130.45)
m = glatt(schnitt(a, [(2, 152), (28, 146), (42, 160), (62, 112), (105, 72), (160, 44), (240, 30), (330, 27), (440, 22), (592, 26), (592, 444), (172, 444), (45, 320), (40, 336), (10, 325), (0, 235), (0, 190)], 7))
speicher("auto", stufen(b, [(26, 6, 34), (140, 28, 130), (240, 150, 226), (255, 226, 250)], [52, 98, 172]), m)
r = np.zeros_like(m)  # Rasterrand um das Auto
d = cv2.distanceTransform((m < 0.5).astype(np.uint8), cv2.DIST_L2, 5)
for y in range(0, 1110, 18):
    for x in range((y // 18 % 2) * 9, 1480, 18):
        if 4 < d[y, x] < 74:
            cv2.circle(r, (x, y), 0, 1, max(1, int(17 * (1 - d[y, x] / 78))), cv2.LINE_AA)
speicher("autorand", np.full(b.shape, (90, 10, 110), np.float32), r)
a, b = still(163.0)
m = glatt(schnitt(a, [(138, 252), (170, 236), (225, 222), (236, 200), (290, 176), (305, 140), (355, 130), (366, 85), (378, 8), (470, 0), (538, 60), (520, 200), (470, 212), (445, 258), (432, 292), (345, 328), (250, 356), (200, 348), (150, 308)], 8))
speicher("schuh", stufen(b, [(20, 4, 30), (110, 10, 130), (226, 120, 240), (255, 246, 255)], [44, 84, 150]), m, (300, 0, 1400, 930))
a, b = still(211.35)
i = a.astype(int)
m = ((i[..., 0] - i[..., 2]) < 70).astype(np.float32)
m[:60], m[:, :172], m[:, 500:] = 0, 0, 0
m[190:, :384], m[190:, 464:] = 0, 0
m[115:, 470:] = 0
speicher("schild", stufen(b, [(14, 8, 60), (84, 60, 230), (206, 200, 255), (255, 255, 255)], [60, 110, 165]), glatt(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3)))), (420, 140, 1260, 1110))
a, b = still(60.3)
m = np.full(a.shape[:2], cv2.GC_PR_FGD, np.uint8)
m[:196], m[196:232], m[250:] = cv2.GC_BGD, cv2.GC_PR_BGD, cv2.GC_FGD
cv2.grabCut(a, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
speicher("stadt", stufen(b, [(40, 6, 84), (128, 20, 190), (214, 70, 240), (255, 214, 255)], [58, 96, 150]), glatt(np.isin(m, (1, 3)).astype(np.float32)), (0, 480, 1480, 1110))
