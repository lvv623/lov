"""Aufnahmen für den Street Edit vorbereiten

python3 aufbereiten.py auszug <Ordner> <Video>           neue Szenen ausschneiden (Logo liegt außerhalb des Ausschnitts)
python3 aufbereiten.py alt    <Ordner> <Musso-Ordner> i n  vorhandene Szenen auf 1920x1080 bringen
python3 aufbereiten.py maske  <Ordner> <Szene…>
python3 aufbereiten.py hoch   <Ordner> i n
"""
import json
import os
import sys

import cv2
import numpy as np

HIER = os.path.dirname(os.path.abspath(__file__))
modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
# Anfang, Ende, Ausschnitt (links, oben) bei 906 x 510 Bildpunkten
NEU = dict(n1=(0, 0.32, 118, 0), n2=(0.55, 1.08, 118, 0), n3=(1.12, 2.15, 118, 40), n4=(2.19, 3.08, 118, 30), n5=(3.12, 4.35, 118, 40), n6=(5.02, 6.01, 0, 20), n7=(6.05, 8.17, 0, 0))
if modus == "auszug":
    c, zeiten, alt = cv2.VideoCapture(sys.argv[3]), {}, None
    while True:
        ok, x = c.read()
        t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if not ok or t > 8.3:
            break
        for n, (a, b, l, o) in NEU.items():
            if a <= t < b:
                y = x[o : o + 510, l : l + 906]
                k = cv2.resize(y, (227, 128), interpolation=cv2.INTER_AREA).astype(np.float32)
                z = zeiten.setdefault(n, [])
                if z and np.abs(k - alt).mean() < 0.25:
                    break
                cv2.imwrite(f"{A}/f/{n}_{len(z):03d}.png", y)
                z.append(round(t, 4))
                alt = k
    json.dump(zeiten, open(f"{A}/zeiten.json", "w"))
    print({k: len(v) for k, v in zeiten.items()})
elif modus == "alt":
    sys.path.insert(0, f"{HIER}/../musso")
    from quer import ausschnitt

    B, i0, nn = sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
    R, H = json.load(open(f"{B}/rahmen.json")), 1080
    for p in sorted(x[:-4] for x in os.listdir(f"{B}/up") if x.endswith(".jpg"))[i0::nn]:
        c, i = p.rsplit("_", 1)
        r, q = R[c], ausschnitt(R[c], c, int(i))
        k, g = H / q[2], R[c]["hoch"] / 1920
        T = np.float32([[1 / k, 0, q[0]], [0, 1 / k, q[1]]])
        w = lambda b, M, G=(1920, 1080), a=cv2.INTER_LINEAR: cv2.warpAffine(b, M, G, flags=a | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        a = w(cv2.imread(f"{B}/f/{p}.png"), T, a=cv2.INTER_LANCZOS4).astype(np.float32)
        a += 0.6 * (a - cv2.GaussianBlur(a, (0, 0), 1.6))
        V = np.float32([[1 / k / g, 0, (q[0] - r["x"][int(i)]) / g], [0, 1 / k / g, (q[1] - r["oben"]) / g]])
        m = np.zeros((1920, 1080), np.float32)
        m[:, 70:-70] = 1
        m = cv2.warpAffine(cv2.GaussianBlur(m, (0, 0), 24), V, (1920, 1080), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)[..., None]
        u = w(cv2.GaussianBlur(cv2.imread(f"{B}/up/{p}.jpg"), (0, 0), 0.7), V).astype(np.float32)
        cv2.imwrite(f"{A}/up/{p}.jpg", (a * (1 - m) + u * m).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        cv2.imwrite(f"{A}/m/{p}.png", w(cv2.imread(f"{B}/m/{p}.png", 0), T @ np.diag([2, 2, 1]).astype(np.float32), (960, 540), cv2.INTER_CUBIC))
else:
    os.execv(sys.executable, [sys.executable, f"{HIER}/../blau/aufbereiten.py", *sys.argv[1:]])
