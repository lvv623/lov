"""Reste vom Hintergrund (Schild, Laterne) am Kopf aus den Masken nehmen: kantige Ansätze oberhalb der Kopfmitte wegöffnen

python3 kopfsauber.py <Ordner mit m/ und kopf.json> <Ziel> i n [Bilder…]
"""
import json
import os
import sys

import cv2
import numpy as np

A, Z, I, N = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
K = json.load(open(f"{A}/kopf.json"))
os.makedirs(Z, exist_ok=True)
for j in [int(x) for x in sys.argv[5:]] or range(I, len(K), N):
    m = cv2.imread(f"{A}/m/{j:04d}.jpg", 0)
    h, b = m.shape
    q = h / 576
    x, y = K[j][0] * b, K[j][1] * h
    e = lambda d: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(d * q) | 1,) * 2)
    # im kleinen Maßstab öffnen, ist schneller
    kl = cv2.resize(m, (b // 2, h // 2), interpolation=cv2.INTER_AREA)
    o = cv2.dilate(cv2.morphologyEx((kl > 110).astype(np.uint8), cv2.MORPH_OPEN, e(60)), e(3)).astype(np.float32)
    o = cv2.GaussianBlur(cv2.resize(o, (b, h), interpolation=cv2.INTER_LINEAR), (0, 0), 1.2 * q)
    yy, xx = np.mgrid[:h, :b]
    zone = np.clip((y + 10 * q - yy) / (14 * q), 0, 1) * np.clip((130 * q - abs(xx - x)) / (20 * q), 0, 1)
    cv2.imwrite(f"{Z}/{j:04d}.jpg", (m * (1 - zone * (1 - np.clip(o * 1.3, 0, 1)))).astype(np.uint8), [1, 92])
