"""Lied im Vordergrund, dazu nur wenige leise Akzente:  python3 ton.py -> public/unter/mix.mp3"""
import os
import subprocess

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

R, AB, TAKT, L = 44100, 4.87 - 0.7084, 0.7084, 24.52
D = f"{os.path.dirname(os.path.abspath(__file__))}/../../public"
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-ss", str(AB), "-i", f"{D}/atemweg/song.mp3", "-t", str(L), "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
z = np.random.default_rng(2)
n = len(x)
T = lambda d: np.arange(int(d * R)) / R
i = int(33 * TAKT * R) + int(0.16 * R)  # nach dem letzten Schlag stoppt das Lied und hallt aus
k = T(1.0)
h = sosfilt(butter(2, 1800, "low", fs=R, output="sos"), z.normal(size=(len(k), 2)) * np.exp(-k * 5)[:, None], axis=0)
h /= np.sqrt((h**2).sum(0))
hall = np.stack([fftconvolve(x[i - R // 3 : i, c], h[:, c]) for c in (0, 1)], 1)[R // 3 :][: n - i] * 0.7
y = x.copy()
y[i:] = 0
y[i : i + len(hall)] += hall
g = int(0.01 * R)
y[i - g : i] *= np.linspace(1, 0.4, g)[:, None]
fx = np.zeros_like(x)


def rein(takt, s, g):
    j = int((takt + 1) * TAKT * R)
    s = s[: n - j]
    fx[j : j + len(s)] += (s * g)[:, None]


f = lambda s, a, b: sosfilt(butter(2, [a, b], "band", fs=R, output="sos"), s)
for t in (4, 16, 32):  # Standbild: Auslöser
    k = T(0.12)
    rein(t, f(z.normal(size=len(k)), 2500, 8000) * (np.exp(-k * 160) + 0.7 * np.exp(-np.maximum(0, k - 0.055) * 160) * (k > 0.055)), 0.1)
for t in (1.72, 11.22, 21.72):  # Reißschwenk
    k = T(0.32)
    rein(t, f(z.normal(size=len(k)), 400, 2600) * np.sin(np.pi * k / 0.32) ** 3, 0.07)
print("Akzente gegen Song (dB):", round(20 * np.log10(np.abs(fx).max() / np.abs(x).max()), 1))
y = (y + fx) * 1.35
y = np.tanh(y * 0.95) / np.tanh(0.95 * max(1, np.abs(y).max())) * 0.86
y[: int(0.15 * R)] *= np.linspace(0, 1, int(0.15 * R))[:, None]
y[-int(0.2 * R) :] *= np.linspace(1, 0, int(0.2 * R))[:, None]
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "320k", f"{D}/unter/mix.mp3"], input=y.astype(np.float32).tobytes(), check=True)
