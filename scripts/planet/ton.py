"""Lied im Vordergrund, dazu wenige leise Akzente zum Text:  python3 ton.py -> public/planet/mix.mp3"""
import os
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

R, L = 44100, 27.6
D = f"{os.path.dirname(os.path.abspath(__file__))}/../../public/planet"
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{D}/song.mp3", "-t", str(L), "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
z = np.random.default_rng(4)
fx = np.zeros_like(x)
T = lambda d: np.arange(int(d * R)) / R
f = lambda s, a, b: sosfilt(butter(2, [a, b], "band", fs=R, output="sos"), s)


def rein(t, s, g):
    j = int(t * R)
    s = s[: len(fx) - j]
    fx[j : j + len(s)] += (s * g)[:, None]


r = lambda k: z.normal(size=len(k))
k = T(0.9)  # Planet steigt auf
rein(4.45, f(r(k), 60, 400) * np.sin(np.pi * k / 0.9) ** 2, 0.14)
k = T(0.35)  # eingeschnappt
rein(12.94, np.sin(2 * np.pi * 70 * k) * np.exp(-k * 18) + 0.6 * f(r(k), 900, 5000) * np.exp(-k * 60), 0.13)
for i in range(3):  # Narben
    k = T(0.16)
    rein(13.5 + 0.07 * i, f(r(k), 2500, 9000) * np.exp(-k * 26) * np.minimum(1, k * 90), 0.05)
k = T(1.1)  # eingebrannt
rein(14.44, f(r(k), 500, 3500) * (r(k) > 2.2) * np.exp(-k * 1.8) * 6 + f(r(k), 200, 900) * np.exp(-k * 3), 0.05)
k = T(0.5)  # Tuch
rein(23.1, f(r(k), 500, 3000) * np.sin(np.pi * k / 0.5) ** 3, 0.07)
for t in (24.38, 24.5, 24.66):  # Leuchtreklame springt an
    k = T(0.09)
    rein(t, np.sign(np.sin(2 * np.pi * 100 * k)) * np.exp(-k * 30) * 0.5 + f(r(k), 3000, 9000) * np.exp(-k * 70), 0.035)
print("Akzente gegen Song (dB):", round(20 * np.log10(0.5 * np.abs(fx).max() / np.abs(x).max()), 1))
y = x + fx * 0.5
y = np.tanh(y) / np.tanh(max(1, np.abs(y).max())) * 0.88
y[-int(0.35 * R) :] *= np.linspace(1, 0, int(0.35 * R))[:, None]
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "320k", f"{D}/mix.mp3"], input=y.astype(np.float32).tobytes(), check=True)
