"""Tonspur: Sprache aus den Szenen, gedämpftes Lied als Unterlage, Explosion und Drop

python3 ton.py <Arbeitsordner> <Ziel.wav>    (a.wav: Vorlage mit Lied, b.wav: Szenen)
"""
import json
import os
import sys

import numpy as np
import scipy.io.wavfile as w
import scipy.signal as g

A, Z = sys.argv[1:3]
plan = json.load(open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/zwei/plan.json"))
R, B, T0 = 44100, plan["schlag"], plan["start"]


def lade(p):
    r, x = w.read(p)
    x = x.astype(np.float64) / 32768
    x = x if x.ndim > 1 else np.stack([x, x], 1)
    return g.resample_poly(x, R, r, axis=0) if r != R else x


filt = lambda x, art, f, n=4: g.sosfiltfilt(g.butter(n, f, art, fs=R, output="sos"), x, axis=0)
lied, szene = lade(f"{A}/a.wav"), lade(f"{A}/b.wav")
N = int(plan["bilder"] / 60 * R)
aus = np.zeros((N, 2))


def drauf(x, t, laut=1.0, ein=0.01, ab=0.02):
    x = x.copy() * laut
    a, b = int(ein * R), int(ab * R)
    if a:
        x[:a] *= np.linspace(0, 1, a)[:, None]
    if b:
        x[-b:] *= np.linspace(1, 0, b)[:, None]
    i = round(t * R)
    n = min(len(x), N - i)
    aus[i:i + n] += x[:n]


s = lambda x, a, b: x[int(a * R):int(b * R)]
# Sprache: Rumpeln weg, jede Stelle auf gleiche Lautheit, leise Stellen anheben
for (t, a, b), ziel in zip(plan["ton"][:4], (0.13, 0.14, 0.14, 0.15)):
    x = filt(s(szene, a, b), "high", 85)
    h = np.sqrt(g.fftconvolve((x**2).mean(1), np.ones(2205) / 2205, "same").clip(1e-12))
    laut = np.sqrt(np.mean(h[h > h.max() * 0.25] ** 2))
    x *= (ziel / laut) * ((np.maximum(h, laut * 0.35) / laut) ** -0.35)[:, None]
    drauf(x, t, 1, 0.03, 0.06)
    # kurzer Nachhall auf dem letzten Wort jedes Satzes
    hall = np.random.default_rng(1).standard_normal((int(1.1 * R), 2)) * np.exp(-np.arange(int(1.1 * R)) / R * 5)[:, None]
    e = filt(g.fftconvolve(x[-int(0.7 * R):], hall, axes=0), "bandpass", [300, 5000], 2)
    drauf(e, t + b - a - 0.7, 0.05 / max(1e-9, np.sqrt(np.mean(e**2))) * 0.5, 0.05, 0.1)
# Unterlage: Lied dumpf aus der Ferne, taktgenau auf den Drop zulaufend, vor dem Wurf Stille
satz = s(lied, 13.51, 13.51 + 16 * B)
unter = filt(np.concatenate([satz] * 3), "low", 210)
L = int((T0 - 0.72) * R)
versatz = len(satz) * 2 - int(T0 * R)
u = unter[versatz:versatz + L] * np.linspace(0.25, 0.62, L)[:, None]
drauf(u, 0, 0.5, 0.6, 0.12)
# Sog in den Drop: rückwärts laufender Ausklang der Explosion
knall = s(szene, 11.58, 14.2)
sog = filt(knall[: int(1.5 * R)][::-1], "high", 160) * (np.linspace(0, 1, int(1.5 * R)) ** 2.2)[:, None]
drauf(sog, T0 - 1.5, 0.85, 0, 0.004)
drauf(knall * np.exp(-np.arange(len(knall)) / R * 0.9)[:, None], T0, 0.75, 0.002, 0.8)
# Lied: vom ersten Bass bis zum Ausklang
l = s(lied, 13.5, 29.6)
drauf(l, T0 - 0.01, 0.92, 0.004, 1.2)
aus = np.tanh(aus * 1.25) / np.tanh(1.25)
aus[-int(0.4 * R):] *= np.linspace(1, 0, int(0.4 * R))[:, None]
aus *= 0.86 / np.abs(aus).max()
w.write(Z, R, (aus * 32767).astype(np.int16))
for a, b in ((0, 4.4), (4.4, 6), (6, 8.6), (8.6, 11.4), (11.4, T0), (T0, T0 + 4), (T0 + 8, T0 + 14)):
    print(f"{a:.1f}-{b:.1f}s RMS {np.sqrt(np.mean(s(aus, a, b) ** 2)):.3f}")
