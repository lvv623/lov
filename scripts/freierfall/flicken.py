"""Hinter dem Logo die Linien des Gebäudes durchziehen: links Säule und Tür senkrecht, rechts die Stufen waagerecht

python3 flicken.py <Ordner>   r/ f/ m/ -> g/
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

A, N, WE = sys.argv[1], 770, 121


def zieh(b, w, frei):
    """je Zeile die Lücke w aus den freien Bildpunkten links und rechts davon füllen"""
    aus, ok = b.copy(), np.zeros(w.shape, bool)
    for y in np.nonzero(w.any(1))[0]:
        xs = np.nonzero(w[y])[0]
        a, e = xs[0], xs[-1]
        l = [x for x in range(max(0, a - 9), a) if frei[y, x]]
        r = [x for x in range(e + 1, min(w.shape[1], e + 10)) if frei[y, x]]
        L = b[y, l].mean(0) if len(l) > 3 else None
        Q = b[y, r].mean(0) if len(r) > 3 else None
        if L is None and Q is None:
            continue
        t = ((xs - a + 1) / (e - a + 2))[:, None]
        aus[y, xs] = L if Q is None else Q if L is None else L * (1 - t) + Q * t
        ok[y, xs] = True
    return aus, ok


def bild(i):
    cv2.setNumThreads(1)
    r, f = (cv2.imread(f"{A}/{q}/{i:04d}.png").astype(np.float32) for q in "rf")
    m = cv2.dilate(cv2.imread(f"{A}/m/{i:04d}.png", 0), np.ones((5, 5))) > 30
    w = cv2.dilate((np.abs(r - f).max(2) > 0).astype(np.uint8), np.ones((3, 3))) > 0
    s = i < WE
    q = (lambda x: np.swapaxes(x, 0, 1)) if s else (lambda x: x)
    n, ok = zieh(q(f), q(w), q(~m & ~w))
    k = np.random.default_rng(i).standard_normal(w.shape).astype(np.float32)
    n = q(n) + cv2.GaussianBlur(k, (0, 0), 0.8)[..., None] * 4
    g = cv2.GaussianBlur((q(ok) & w & ~m).astype(np.float32), (0, 0), 1.0)[..., None] * w[..., None]
    cv2.imwrite(f"{A}/g/{i:04d}.png", (f * (1 - g) + n * g).clip(0, 255).astype(np.uint8))


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as p:
        list(p.map(bild, range(1, N + 1), chunksize=20))
