"""Aus dem Kameraschwenk ein breites Hintergrundbild ohne Personen zusammensetzen

python3 breit.py <Ordner>   g/ m/ -> breit.png, lage.json (Lage jedes Bildes im breiten Bild)
"""
import json
import sys

import cv2
import numpy as np

A = sys.argv[1]
N, REF, B, HO, X0, Y0 = 770, 420, 1500, 1200, 330, 90
G = {i: cv2.imread(f"{A}/g/{i:04d}.png") for i in range(1, N + 1)}
M = {i: cv2.dilate(cv2.imread(f"{A}/m/{i:04d}.png", 0), np.ones((21, 21))) > 12 for i in G}
C = {i: cv2.createCLAHE(4, (8, 8)).apply(cv2.cvtColor(G[i], cv2.COLOR_BGR2GRAY)) for i in G}


def paar(i, j):
    p = cv2.goodFeaturesToTrack(C[i], 600, 0.01, 7, mask=(~M[i]).astype(np.uint8) * 255)
    if p is None or len(p) < 12:
        return np.eye(3)
    q, ok, _ = cv2.calcOpticalFlowPyrLK(C[i], C[j], p, None, winSize=(25, 25), maxLevel=4)
    r, ok2, _ = cv2.calcOpticalFlowPyrLK(C[j], C[i], q, None, winSize=(25, 25), maxLevel=4)
    g = (ok[:, 0] == 1) & (ok2[:, 0] == 1) & (np.abs(r - p).max((1, 2)) < 0.7)
    h, _ = cv2.estimateAffinePartial2D(p[g], q[g], method=cv2.RANSAC, ransacReprojThreshold=1.2) if g.sum() >= 8 else (None, None)
    return np.eye(3) if h is None else np.vstack([h, [0, 0, 1]])


T = {REF: np.array([[1, 0, X0], [0, 1, Y0], [0, 0, 1]], float)}
for i in range(REF - 1, 0, -1):
    T[i] = T[i + 1] @ paar(i, i + 1)
for i in range(REF + 1, N + 1):
    T[i] = T[i - 1] @ np.linalg.inv(paar(i - 1, i))
S = []
for i in range(1, N + 1, 6):
    b = cv2.warpAffine(G[i], T[i][:2], (B, HO), flags=cv2.INTER_LANCZOS4).astype(np.float32)
    u = cv2.warpAffine((~M[i]).astype(np.uint8), T[i][:2], (B, HO), flags=cv2.INTER_NEAREST)
    u = cv2.erode(u, np.ones((7, 7)))
    b[u == 0] = np.nan
    S.append(b[:, :, 1])
import warnings

warnings.simplefilter("ignore")
S = np.stack(S)
P = np.concatenate([np.nanmedian(S[:, y : y + 100], 0) for y in range(0, HO, 100)])
np.save(f"{A}/breit.npy", P.astype(np.float32))
Z = (~np.isnan(S)).sum(0)
cv2.imwrite(f"{A}/breit_roh.png", np.nan_to_num(P).clip(0, 255).astype(np.uint8))
cv2.imwrite(f"{A}/breit_zahl.png", (Z * 2).clip(0, 255).astype(np.uint8))
json.dump({i: [round(float(v), 5) for v in T[i][:2].ravel()] for i in T}, open(f"{A}/lage.json", "w"))
