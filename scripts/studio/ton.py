"""Lied im Vordergrund, dazu wenige leise Akzente zum Text:  python3 ton.py -> public/studio/mix.mp3"""
import os
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

R, L = 44100, 28.4
D = f"{os.path.dirname(os.path.abspath(__file__))}/../../public/studio"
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
k = T(0.5)  # Röhren zünden
rein(0.32, np.sign(np.sin(2 * np.pi * 100 * k)) * (np.floor(k * 22) % 3 == 0) * np.exp(-k * 5) * 0.4, 0.03)
k = T(0.7)  # Glas bricht
rein(13.42, f(r(k), 2500, 11000) * np.exp(-k * 14) + sum(np.sin(2 * np.pi * w * k + i) * np.exp(-k * (9 + 3 * i)) * (k > 0.03 * i) for i, w in enumerate((3100, 4270, 5230, 6890))) * 0.12, 0.09)
k = T(0.75)  # Wagen zieht vorbei
h = 95 + 60 * np.exp(-(((k - 0.25) / 0.3) ** 2))
p = 2 * np.pi * np.cumsum(h) / R
rein(16.5, (sum(np.sin(p * n) / n for n in (1, 2, 3, 4, 6)) * 0.5 + f(r(k), 300, 2500) * 0.8) * np.sin(np.pi * k / 0.75) ** 2, 0.09)
for i in range(7):  # Münzen
    k = T(0.3)
    rein(25.95 + 0.17 * i + 0.05 * z.random(), sum(np.sin(2 * np.pi * w * (1 + 0.02 * i) * k) * np.exp(-k * 22) for w in (4200, 6350, 8100)) * 0.3, 0.035)
print("Akzente gegen Song (dB):", round(20 * np.log10(0.5 * np.abs(fx).max() / np.abs(x).max()), 1))
y = x + fx * 0.5
y = np.tanh(y) / np.tanh(max(1, np.abs(y).max())) * 0.88
y[-int(0.22 * R) :] *= np.linspace(1, 0, int(0.22 * R))[:, None]
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "320k", f"{D}/mix.mp3"], input=y.astype(np.float32).tobytes(), check=True)
