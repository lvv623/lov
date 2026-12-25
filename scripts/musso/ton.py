"""Song plus wenige leise Akzente (Herz bricht, Kameras, Münzen, Steine):  python3 ton.py -> public/musso/mix.mp3"""
import os
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

R, AB = 44100, 0.6
D = f"{os.path.dirname(os.path.abspath(__file__))}/../../public/musso"
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f"{D}/song.mp3", "-t", "28.8", "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float) * 1.3
z = np.random.default_rng(3)
fx = np.zeros_like(x)


def f(y, a, b):
    return sosfilt(butter(2, [a, b], "band", fs=R, output="sos"), y)


def rein(t, y, g, pan=0.0):
    i = int((t - AB) * R)
    y = y[: len(fx) - i]
    fx[i : i + len(y), 0] += y * g * (1 - max(0, pan))
    fx[i : i + len(y), 1] += y * g * (1 + min(0, pan))


T = lambda d: np.arange(int(d * R)) / R
k = T(0.5)
rein(3.24, f(z.normal(size=len(k)), 1800, 9000) * (np.exp(-k * 28) + 0.5 * np.exp(-np.maximum(0, k - 0.05) * 30) * (k > 0.05)), 0.16)
for t, p in ((2.2, 0.5), (7.75, 0.5), (11.55, 0.5), (15.6, 0.5), (20.35, 0.5)):
    k = T(0.12)
    rein(t, f(z.normal(size=len(k)), 2500, 8000) * (np.exp(-k * 160) + 0.7 * np.exp(-np.maximum(0, k - 0.055) * 160) * (k > 0.055)), 0.1, p)
for i in range(9):
    k = T(0.5)
    h = z.uniform(3800, 6400)
    rein(11.0 + 0.11 * i + z.uniform(0, 0.05), sum(np.sin(2 * np.pi * h * m * k) * np.exp(-k * (13 + 5 * m)) for m in (1, 1.47, 2.09)), 0.016, z.uniform(-0.7, 0.7))
for t, g in ((14.3, 0.16), (14.42, 0.11), (14.57, 0.2), (14.72, 0.09)):
    k = T(0.4)
    rein(t, np.sin(2 * np.pi * (52 * k + 1.1 * (1 - np.exp(-k * 40)))) * np.exp(-k * 13) + 0.5 * f(z.normal(size=len(k)), 200, 1400) * np.exp(-k * 32), g)
y = x + fx
print("Akzente gegen Song (dB):", round(20 * np.log10(np.abs(fx).max() / np.abs(x).max()), 1))
s = np.abs(y).max(1)
y = np.tanh(y * 0.9) / np.tanh(0.9 * max(1, s.max())) * 0.86
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "320k", f"{D}/mix.mp3"], input=y.astype(np.float32).tobytes(), check=True)
