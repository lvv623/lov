"""Entfernt das helle Deckenfeld an der linken Schulter aus der Maske: python3 schulter.py <Ziel> (nach bilder.py, genau einmal)"""
import sys
from concurrent.futures import ThreadPoolExecutor
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

Z, VON, BIS, N = sys.argv[1], 1066, 1172, 1440  # nur die dunkle Suchlicht-Szene, sonst faellt das Feld nicht auf
Y0, Y1, X0, X1 = 600, 900, 140, 440


def such(n):
    c = cv2.resize(cv2.imread(f"{Z}/b/{n:04d}.jpg"), (1080, 1920), interpolation=cv2.INTER_AREA)[Y0:Y1, X0:X1]
    k, _, st, ce = cv2.connectedComponentsWithStats(cv2.dilate((c.min(2) > 224).astype(np.uint8), np.ones((3, 3))))
    b = [(st[i, 4], *ce[i]) for i in range(1, k) if st[i, 4] > 120 and st[i, 2] < 100 and st[i, 3] > 12]
    # das Feld liegt immer ueber den Streifen der Jacke
    return min(b, key=lambda q: q[2]) if b else (0, np.nan, np.nan)


with ThreadPoolExecutor(4) as p:
    q = np.array(list(p.map(such, range(VON, BIS))), float)
N = len(q)
da = ~np.isnan(q[:, 1])
bahn = [gaussian_filter1d(median_filter(np.interp(np.arange(N), np.flatnonzero(da), q[da, i]), 21), 4) for i in (1, 2)]
an = np.clip(gaussian_filter1d(median_filter(da.astype(float), 21), 4) * 1.5, 0, 1)
print("gefunden in", int(da.sum()), "Bildern")


def weg(n):
    if an[n] < 0.02:
        return
    p = f"{Z}/m/{VON + n:04d}.jpg"
    m = cv2.imread(p, 0)
    s = np.zeros((Y1 - Y0, X1 - X0), np.float32)
    cv2.ellipse(s, ((bahn[0][n] + 2, bahn[1][n] + 3), (88, 38), -22), 1.0, -1, cv2.LINE_AA)
    yy, xx = np.mgrid[0 : Y1 - Y0, 0 : X1 - X0]
    s[(yy - bahn[1][n]) + (xx - bahn[0][n]) * 0.42 > 21] = 0  # Schulterkante bleibt stehen
    s = cv2.GaussianBlur(s, (0, 0), 1.5) * an[n]
    m[Y0:Y1, X0:X1] = (m[Y0:Y1, X0:X1] * (1 - s)).astype(np.uint8)
    cv2.imwrite(p, m, [cv2.IMWRITE_JPEG_QUALITY, 92])


with ThreadPoolExecutor(4) as p:
    list(p.map(weg, range(N)))
