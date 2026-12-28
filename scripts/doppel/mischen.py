"""Zweite, aufgehellt gerechnete Masken (Ordner 2b, Bilder 163-182 und 257-309) in die Masken von Clip 2 einrechnen: dunkle Ärmel vor dunklem Himmel

python3 mischen.py <Ordner mit 2/ und 2b/>
"""
import sys

import cv2
import numpy as np

A = sys.argv[1]
L = [*range(163, 183), *range(257, 310)]
R = {}
for n, i in enumerate(L, 1):
    a, b = (cv2.imread(f"{A}/{q}.png", 0).astype(np.float32) / 255 for q in (f"2/m/{i:04d}", f"2b/m/{n:04d}"))
    m = np.maximum(a, b)
    if 276 <= i <= 300:  # erhobene Faust: schwachen Ärmel unterhalb des Kopfes verstärken und schließen
        v = cv2.morphologyEx(np.clip(m * 2.2, 0, 1), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
        m = np.maximum(m, v * np.clip((np.arange(576)[:, None] - 345) / 30, 0, 1))
    if i >= 257:  # Reste der eingebrannten Wörter: nur zusammenhängende große Teile behalten
        m[:225] = 0
        k, l, s, _ = cv2.connectedComponentsWithStats((m > 0.3).astype(np.uint8))
        m = m * cv2.dilate(np.isin(l, [c for c in range(1, k) if s[c, 4] > 900]).astype(np.uint8), np.ones((9, 9)))
    R[i] = m
for i, m in R.items():
    k = [R[x] for x in (i - 1, i, i + 1) if x in R]
    cv2.imwrite(f"{A}/2/m/{i:04d}.png", (np.median(k, 0) * 255).astype(np.uint8))
